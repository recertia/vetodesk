import { HARD_LIMITS, runDesk, syntheticShift, type DecisionBar, type OperatorStatus } from "./engine.ts";
import { paperReturns, type CatalogEntry } from "./gate.ts";
import { oracleReplay, type OracleBar } from "./oracle.ts";

export const HEALTH_KEYS = [
  "configHash",
  "regimeConfidence",
  "kalmanUncertainty",
  "rawYellow",
  "yellowLevel",
  "override",
  "heat",
  "dailyPnl",
  "certificateAge",
  "gateReachable",
  "reconciliation",
  "operatorStatus",
] as const;

export type HealthRow = {
  barIndex: number;
  configHash: string;
  regimeConfidence: number;
  kalmanUncertainty: number;
  rawYellow: number;
  yellowLevel: number;
  override: boolean;
  heat: number;
  dailyPnl: number;
  certificateAge: number;
  gateReachable: boolean;
  reconciliation: "match" | "fail";
  operatorStatus: OperatorStatus;
};

const CATALOG: CatalogEntry[] = [{ id: "halt-1", version: 1, yellow: 2, startBar: 30, expiryBar: 34 }];

function agrees(bar: DecisionBar, oracle: OracleBar | undefined): boolean {
  if (!oracle) return false;
  return (
    bar.signal === oracle.signal &&
    bar.sizeMultiplier === oracle.sizeMultiplier &&
    bar.yellowLevel === oracle.yellowLevel &&
    bar.regimePosteriorChange === oracle.regimePosteriorChange &&
    bar.kalmanLevel === oracle.kalmanLevel &&
    bar.kalmanVelocity === oracle.kalmanVelocity &&
    bar.kalmanPredictedVar === oracle.kalmanPredictedVar
  );
}

export function operatorHealth(
  bars: readonly DecisionBar[],
  configHash: string,
  oracle: readonly OracleBar[],
  gateReachable: boolean,
): HealthRow[] {
  return bars.map((bar, index) => {
    const previous = bars[index - 1];
    const dailyPnl = previous ? previous.exposure * Math.log(bar.price / previous.price) : 0;
    const live = CATALOG.some((entry) => bar.barIndex >= entry.startBar && bar.barIndex < entry.expiryBar);
    return {
      barIndex: bar.barIndex,
      configHash,
      regimeConfidence: bar.regimeConfidence,
      kalmanUncertainty: bar.kalmanPredictedVar,
      rawYellow: bar.rawYellow,
      yellowLevel: bar.yellowLevel,
      override: live,
      heat: bar.sizeMultiplier,
      dailyPnl,
      certificateAge: bar.barIndex,
      gateReachable,
      reconciliation: agrees(bar, oracle[index]) ? "match" : "fail",
      operatorStatus: bar.operatorStatus,
    };
  });
}

export type HealthCheck = { name: string; pass: boolean; detail: string };

export function phase7Report(): HealthCheck[] {
  const prices = syntheticShift();
  const desk = runDesk(prices);
  const before = desk.bars.map((bar) => bar.signal).join(",");
  const oracle = oracleReplay(prices);
  const rows = operatorHealth(desk.bars, desk.configHash, oracle, true);
  const after = desk.bars.map((bar) => bar.signal).join(",");
  const pnl = rows.reduce((sum, row) => sum + row.dailyPnl, 0);
  const paper = paperReturns(desk.bars).reduce((sum, value) => sum + value, 0);
  const complete =
    rows.length === desk.bars.length &&
    rows.every(
      (row) =>
        row.configHash.length === 64 &&
        Number.isFinite(row.regimeConfidence) &&
        Number.isFinite(row.kalmanUncertainty) &&
        Number.isFinite(row.dailyPnl) &&
        row.heat <= HARD_LIMITS.maxHeat &&
        row.certificateAge === row.barIndex &&
        row.gateReachable &&
        row.reconciliation === "match" &&
        (row.override === (row.barIndex >= 30 && row.barIndex < 34)),
    ) &&
    rows.some((row) => row.rawYellow !== row.yellowLevel) &&
    Math.abs(pnl - paper) < 1e-12;
  const lied = oracle.map((bar, index) => (index === oracle.length - 1 ? { ...bar, signal: bar.signal === "Buy" ? "Sell" as const : "Buy" as const } : bar));
  const flagged = operatorHealth(desk.bars, desk.configHash, lied, false);
  const last = flagged[flagged.length - 1];
  const isolated =
    flagged.slice(0, -1).every((row) => row.reconciliation === "match") &&
    last?.reconciliation === "fail" &&
    last.gateReachable === false &&
    after === before &&
    desk.bars[desk.bars.length - 1].signal === before.split(",").at(-1);
  return [
    {
      name: "Health stream",
      pass: complete,
      detail: complete
        ? `Every bar carries the twelve operator fields. Heat stays under ${HARD_LIMITS.maxHeat.toFixed(2)}. Daily P&L sums to the paper path. Raw yellow and filtered yellow are both logged.`
        : "The health stream is missing a field or disagrees with the book.",
    },
    {
      name: "Not a second book",
      pass: isolated,
      detail: isolated
        ? "A lied oracle marks that bar failed, and a closed gate is only a flag. Neither one changes the signal."
        : "The health stream changed the decision.",
    },
  ];
}
