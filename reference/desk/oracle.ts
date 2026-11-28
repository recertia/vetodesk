import {
  CERTIFICATE,
  bocdStep,
  freshBocd,
  freshKalman,
  kalmanStep,
  nextExposure,
  runDesk,
  softSize,
  syntheticShift,
  yellowLevelFor,
  type DecisionBar,
  type Signal,
} from "./engine.ts";
import { selectPolicy } from "./policy.ts";

export const RECONCILE_DAYS = 30;

export type OracleBar = {
  barIndex: number;
  regimePosteriorChange: number;
  regimeConfidence: number;
  expectedRun: number;
  mapRun: number;
  entropy: number;
  kalmanLevel: number;
  kalmanVelocity: number;
  kalmanPredictedVar: number;
  yellowLevel: number;
  signal: Signal;
  sizeMultiplier: number;
};

export function oracleReplay(prices: number[]): OracleBar[] {
  let bocd = freshBocd();
  let kalman = freshKalman(Math.log(prices[0]));
  const rows: Omit<OracleBar, "yellowLevel" | "signal" | "sizeMultiplier">[] = [];
  const raws: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const logReturn = Math.log(prices[i] / prices[i - 1]);
    const regime = bocdStep(bocd, logReturn);
    bocd = regime.state;
    const filtered = kalmanStep(kalman, Math.log(prices[i]), logReturn, regime.change);
    kalman = filtered.state;
    raws.push(yellowLevelFor(regime.change, regime.confidence, filtered.predicted));
    rows.push({
      barIndex: i,
      regimePosteriorChange: regime.change,
      regimeConfidence: regime.confidence,
      expectedRun: regime.expected,
      mapRun: regime.mapRun,
      entropy: regime.entropy,
      kalmanLevel: filtered.state.level,
      kalmanVelocity: filtered.state.slope,
      kalmanPredictedVar: filtered.predicted,
    });
  }
  let level = raws[0] ?? 0;
  let hold = 0;
  let exposure = 0;
  return rows.map((row, index) => {
    const raw = raws[index];
    if (raw === level) hold = 0;
    else {
      hold += 1;
      if (hold >= CERTIFICATE.hysteresisBars) {
        level = raw;
        hold = 0;
      }
    }
    const elevated = row.kalmanPredictedVar > 4 * CERTIFICATE.sigmaRef * CERTIFICATE.sigmaRef;
    const chosen = selectPolicy({
      label: labelFrom(row.regimePosteriorChange, row.regimeConfidence, row.expectedRun),
      confidence: row.regimeConfidence,
      velocity: row.kalmanVelocity,
      yellowLevel: level,
      elevated,
    });
    const direction = level === 2 ? (exposure === 0 ? 0 : exposure > 0 ? 1 : -1) : chosen.direction;
    exposure = nextExposure(exposure, direction, softSize(row.regimeConfidence, row.kalmanPredictedVar, level), level);
    return { ...row, yellowLevel: level, signal: chosen.signal, sizeMultiplier: Math.abs(exposure) };
  });
}

function labelFrom(change: number, confidence: number, expected: number): "shift" | "uncertain" | "established" | "forming" {
  if (change >= CERTIFICATE.shiftChange) return "shift";
  if (confidence < CERTIFICATE.uncertainConfidence) return "uncertain";
  if (expected >= CERTIFICATE.establishedRun && confidence >= CERTIFICATE.uncertainConfidence) return "established";
  return "forming";
}

const FIELDS = [
  "regimePosteriorChange",
  "regimeConfidence",
  "expectedRun",
  "mapRun",
  "entropy",
  "kalmanLevel",
  "kalmanVelocity",
  "kalmanPredictedVar",
  "yellowLevel",
  "signal",
  "sizeMultiplier",
] as const;

export function reconcile(desk: readonly DecisionBar[], oracle: readonly OracleBar[], days = RECONCILE_DAYS): { pass: boolean; compared: number; yellow: number } {
  const left = desk.slice(-days);
  const right = oracle.slice(-days);
  if (left.length < days || right.length < days) return { pass: false, compared: Math.min(left.length, right.length), yellow: 2 };
  let pass = true;
  for (let i = 0; i < days; i++) {
    for (const field of FIELDS) {
      if (left[i][field] !== right[i][field]) pass = false;
    }
  }
  return { pass, compared: days, yellow: pass ? left[left.length - 1].yellowLevel : 2 };
}

export type OracleCheck = { name: string; pass: boolean; detail: string };

export function phase5Report(): OracleCheck[] {
  const prices = syntheticShift();
  const desk = runDesk(prices);
  const oracle = oracleReplay(prices);
  const clean = reconcile(desk.bars, oracle);
  const lied = oracle.map((bar, index) => (index === oracle.length - 1 ? { ...bar, signal: bar.signal === "Buy" ? "Sell" as const : "Buy" as const } : bar));
  const dirty = reconcile(desk.bars, lied);
  return [
    {
      name: "30-day reconcile",
      pass: clean.pass && clean.compared === RECONCILE_DAYS,
      detail: clean.pass
        ? `Last ${RECONCILE_DAYS} bars match the oracle on signal, size, yellow, the posterior summary, and Kalman state.`
        : `Oracle diverged inside the last ${RECONCILE_DAYS} bars.`,
    },
    {
      name: "Mismatch forces yellow 2",
      pass: !dirty.pass && dirty.yellow === 2,
      detail: dirty.yellow === 2 ? "One lied signal in the window forces yellow 2." : "A lied signal did not force yellow 2.",
    },
  ];
}
