import { mulberry32, normal, type DecisionBar } from "./engine.ts";

export const GATE = {
  skillProbability: 0.95,
  fdrAlpha: 0.1,
  noiseProposals: 400,
  noiseBars: 60,
  targetFalseAccept: 0.05,
  tolerance: 0.02,
  cpcvGroups: 6,
  embargo: 4,
  noiseSeed: 1,
} as const;

const EULER = 0.5772156649015329;

function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804 * Math.exp(-0.5 * x * x);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}

function normInv(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425;
  if (p < plow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - plow) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

export function sampleMoments(values: number[]): { n: number; sharpe: number; skew: number; kurtosis: number } {
  const n = values.length;
  let mean = 0;
  for (const value of values) mean += value;
  mean /= n;
  let m2 = 0;
  let m3 = 0;
  let m4 = 0;
  for (const value of values) {
    const d = value - mean;
    m2 += d * d;
    m3 += d * d * d;
    m4 += d * d * d * d;
  }
  const variance = m2 / n;
  const sd = Math.sqrt(m2 / (n - 1));
  const skew = variance > 0 ? m3 / n / Math.pow(variance, 1.5) : 0;
  const kurtosis = variance > 0 ? m4 / n / (variance * variance) : 3;
  return { n, sharpe: sd > 0 ? mean / sd : 0, skew, kurtosis };
}

export function probabilityOfSkill(values: number[], sharpeStar = 0): number {
  const { n, sharpe, skew, kurtosis } = sampleMoments(values);
  const denom = Math.sqrt(Math.max(1e-12, 1 - skew * sharpe + ((kurtosis - 1) / 4) * sharpe * sharpe));
  return normCdf(((sharpe - sharpeStar) * Math.sqrt(n - 1)) / denom);
}

export function deflatedThreshold(observations: number, trials: number): number {
  const z1 = normInv(1 - 1 / trials);
  const z2 = normInv(1 - 1 / (trials * Math.E));
  return Math.sqrt(1 / (observations - 1)) * ((1 - EULER) * z1 + EULER * z2);
}

function gamma(i: number): number {
  return 1 / (i * (i + 1));
}

export function onlineFdr(pValues: number[], alpha = GATE.fdrAlpha): boolean[] {
  const discoveries: number[] = [];
  return pValues.map((pValue, index) => {
    const t = index + 1;
    let budget = alpha * gamma(t);
    for (const when of discoveries) budget += alpha * gamma(t - when);
    const hit = pValue <= budget;
    if (hit) discoveries.push(t);
    return hit;
  });
}

export type NoiseCalibration = {
  rate: number;
  accepted: number;
  bestDeflated: number;
  frozen: boolean;
  fdrRate: number;
};

export function calibrateNoise(seed = GATE.noiseSeed): NoiseCalibration {
  const rng = mulberry32(seed);
  let accepted = 0;
  let best = -Infinity;
  let bestPath: number[] = [];
  const pValues: number[] = [];
  const star = deflatedThreshold(GATE.noiseBars, GATE.noiseProposals);
  for (let trial = 0; trial < GATE.noiseProposals; trial++) {
    const path: number[] = [];
    for (let bar = 0; bar < GATE.noiseBars; bar++) path.push(normal(rng) * 0.01);
    const skill = probabilityOfSkill(path);
    if (skill >= GATE.skillProbability) accepted += 1;
    pValues.push(1 - skill);
    const { sharpe } = sampleMoments(path);
    if (sharpe > best) {
      best = sharpe;
      bestPath = path;
    }
  }
  const rate = accepted / GATE.noiseProposals;
  const discoveries = onlineFdr(pValues).filter(Boolean).length;
  return {
    rate,
    accepted,
    bestDeflated: probabilityOfSkill(bestPath, star),
    frozen: Math.abs(rate - GATE.targetFalseAccept) > GATE.tolerance,
    fdrRate: discoveries / GATE.noiseProposals,
  };
}

export function paperReturns(bars: DecisionBar[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const change = Math.log(bars[i].price / bars[i - 1].price);
    returns.push(bars[i - 1].exposure * change);
  }
  return returns;
}

export function sharpeRatio(values: number[]): number {
  return sampleMoments(values).sharpe;
}

export function cpcvSharpes(values: number[], groups = GATE.cpcvGroups, embargo = GATE.embargo): number[] {
  const size = Math.floor(values.length / groups);
  if (size <= embargo) return [];
  const bounds = (group: number): [number, number] => [group * size, group === groups - 1 ? values.length : (group + 1) * size];
  const scores: number[] = [];
  for (let left = 0; left < groups; left++) {
    for (let right = left + 1; right < groups; right++) {
      const keep = values.map(() => false);
      for (const group of [left, right]) {
        const [start, end] = bounds(group);
        for (let index = start + embargo; index < end; index++) keep[index] = true;
      }
      const sample = values.filter((_, index) => keep[index]);
      if (sample.length >= 8) scores.push(sharpeRatio(sample));
    }
  }
  return scores;
}

export function hysteresisStable(bars: DecisionBar[], gap = 4): boolean {
  let previous = bars[0]?.operatorStatus;
  let last = -gap;
  for (let index = 1; index < bars.length; index++) {
    if (bars[index].operatorStatus === previous) continue;
    if (index - last < gap) return false;
    last = index;
    previous = bars[index].operatorStatus;
  }
  return bars.length > 0;
}

export type CatalogEntry = {
  id: string;
  version: number;
  yellow: 2 | 3;
  startBar: number;
  expiryBar: number;
};

export function activeOverride(catalog: CatalogEntry[], bar: number): CatalogEntry | null {
  const live = catalog.filter((entry) => bar >= entry.startBar && bar < entry.expiryBar);
  return live.sort((a, b) => b.yellow - a.yellow || b.version - a.version)[0] ?? null;
}

export function floorYellow(level: number, catalog: CatalogEntry[], bar: number): number {
  const override = activeOverride(catalog, bar);
  return override ? Math.max(level, override.yellow) : level;
}

export type HealthRecord = {
  barIndex: number;
  configHash: string;
  regimeConfidence: number;
  kalmanPredictedVar: number;
  yellowLevel: number;
  gateFrozen: boolean;
  overrideId: string | null;
};

export function healthStream(bars: DecisionBar[], configHash: string, frozen: boolean, catalog: CatalogEntry[]): HealthRecord[] {
  return bars.map((bar) => ({
    barIndex: bar.barIndex,
    configHash,
    regimeConfidence: bar.regimeConfidence,
    kalmanPredictedVar: bar.kalmanPredictedVar,
    yellowLevel: floorYellow(bar.yellowLevel, catalog, bar.barIndex),
    gateFrozen: frozen,
    overrideId: activeOverride(catalog, bar.barIndex)?.id ?? null,
  }));
}

export const SAMPLE_CATALOG: CatalogEntry[] = [
  { id: "halt-1", version: 1, yellow: 2, startBar: 30, expiryBar: 34 },
];

export type GateCheck = { name: string; pass: boolean; detail: string };

export function phase2Report(bars: DecisionBar[], configHash: string): { checks: GateCheck[]; health: HealthRecord } {
  const noise = calibrateNoise();
  const returns = paperReturns(bars);
  const paper = sharpeRatio(returns);
  const folds = cpcvSharpes(returns);
  const low = Math.min(...folds);
  const high = Math.max(...folds);
  const inside = folds.length > 0 && paper >= low && paper <= high;
  const stable = hysteresisStable(bars);
  const changes = bars.reduce((count, bar, index) => count + (index > 0 && bar.operatorStatus !== bars[index - 1].operatorStatus ? 1 : 0), 0);
  const during = floorYellow(0, SAMPLE_CATALOG, 30);
  const after = floorYellow(0, SAMPLE_CATALOG, 34);
  const health = healthStream(bars, configHash, noise.frozen, SAMPLE_CATALOG);
  const last = health[health.length - 1];
  return {
    health: last,
    checks: [
      {
        name: "Pure-noise gate",
        pass: !noise.frozen && noise.fdrRate <= GATE.fdrAlpha + GATE.tolerance && noise.bestDeflated < GATE.skillProbability,
        detail: `${noise.accepted} of ${GATE.noiseProposals} noise paths cleared 0.95 (${(noise.rate * 100).toFixed(1)}%, band 3–7%). Online FDR discoveries ${(noise.fdrRate * 100).toFixed(1)}%. Gate ${noise.frozen ? "frozen" : "open"}.`,
      },
      {
        name: "Paper vs CPCV",
        pass: inside,
        detail: inside
          ? `Paper Sharpe ${paper.toFixed(2)} sits inside the purged folds [${low.toFixed(2)}, ${high.toFixed(2)}]. Embargo ${GATE.embargo}.`
          : `Paper Sharpe ${paper.toFixed(2)} is outside [${Number.isFinite(low) ? low.toFixed(2) : "na"}, ${Number.isFinite(high) ? high.toFixed(2) : "na"}].`,
      },
      {
        name: "Hysteresis",
        pass: stable,
        detail: stable ? `Operator status changed ${changes} time${changes === 1 ? "" : "s"}, never twice inside 4 bars.` : "Operator status flickered inside the hysteresis window.",
      },
      {
        name: "Event catalog",
        pass: during === 2 && after === 0 && last.overrideId === null && last.configHash.length === 64 && Number.isFinite(last.regimeConfidence),
        detail: `halt-1 forces yellow 2 on bars 30–33 and is expired by the last bar. Health hash ${configHash.slice(0, 12)}.`,
      },
    ],
  };
}
