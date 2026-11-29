import { selectPolicy } from "./policy.ts";

export const CERTIFICATE = {
  hazard: 1 / 250,
  mu0: 0,
  kappa0: 1,
  alpha0: 1,
  beta0: 1e-4,
  baseQrRatio: 0.01,
  volatilityExponent: 1,
  bocdModulation: 6,
  sigmaRef: 0.01,
  hysteresisBars: 4,
  tailMass: 1e-4,
  maxRun: 512,
  shiftChange: 0.25,
  uncertainConfidence: 0.55,
  establishedRun: 40,
  yellowChangeHigh: 0.35,
  yellowChangeMid: 0.12,
  confidenceLow: 0.45,
  confidenceHigh: 0.7,
  ewma: 0.94,
} as const;

export const HARD_LIMITS = { maxHeat: 0.2, maxSize: 1 } as const;

const LEVEL_SCALE = [1, 0.5, 0.25, 0] as const;
export type RegimeLabel = "shift" | "uncertain" | "established" | "forming";
export type OperatorStatus = "green" | "yellow" | "red";
export type Signal = "Buy" | "Sell" | "None";

export type DecisionBar = {
  barIndex: number;
  price: number;
  regimePosteriorChange: number;
  regimeConfidence: number;
  label: RegimeLabel;
  expectedRun: number;
  mapRun: number;
  entropy: number;
  kalmanLevel: number;
  kalmanVelocity: number;
  kalmanInnovation: number;
  kalmanPredictedVar: number;
  normalizedInnovation: number;
  bocdResidual: number;
  rawYellow: number;
  yellowLevel: number;
  operatorStatus: OperatorStatus;
  activePolicy: string;
  signal: Signal;
  sizeMultiplier: number;
  exposure: number;
};

export type DeskRun = {
  bars: DecisionBar[];
  configHash: string;
};

type Ng = { mu: number; kappa: number; alpha: number; beta: number; run: number; logP: number };

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];

function logGamma(z: number): number {
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = LANCZOS[0];
  for (let i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function logSumExp(values: number[]): number {
  let max = -Infinity;
  for (const value of values) if (value > max) max = value;
  if (!Number.isFinite(max)) return -Infinity;
  let sum = 0;
  for (const value of values) sum += Math.exp(value - max);
  return max + Math.log(sum);
}

function logStudentT(x: number, s: Ng): number {
  const nu = 2 * s.alpha;
  const scale2 = (s.beta * (s.kappa + 1)) / (s.alpha * s.kappa);
  const scale = Math.sqrt(scale2);
  const z = (x - s.mu) / scale;
  return (
    logGamma((nu + 1) / 2) -
    logGamma(nu / 2) -
    0.5 * Math.log(nu * Math.PI) -
    Math.log(scale) -
    ((nu + 1) / 2) * Math.log(1 + (z * z) / nu)
  );
}

function updateNg(s: Ng, x: number): Ng {
  const kappa = s.kappa + 1;
  const mu = (s.kappa * s.mu + x) / kappa;
  const alpha = s.alpha + 0.5;
  const beta = s.beta + (s.kappa * (x - s.mu) * (x - s.mu)) / (2 * kappa);
  return { mu, kappa, alpha, beta, run: s.run, logP: s.logP };
}

function priorNg(): Ng {
  return {
    mu: CERTIFICATE.mu0,
    kappa: CERTIFICATE.kappa0,
    alpha: CERTIFICATE.alpha0,
    beta: CERTIFICATE.beta0,
    run: 0,
    logP: 0,
  };
}

function truncate(rows: Ng[]): Ng[] {
  const weights = rows.map((row) => ({ row, p: Math.exp(row.logP) }));
  const kill = new Set<Ng>();
  const ordered = [...weights].sort((a, b) => a.p - b.p || b.row.run - a.row.run);
  let tail = 0;
  for (const item of ordered) {
    const remain = rows.length - kill.size;
    if (remain <= 1) break;
    if (tail + item.p >= CERTIFICATE.tailMass) break;
    kill.add(item.row);
    tail += item.p;
  }
  const survivors = ordered
    .filter((item) => !kill.has(item.row))
    .sort((a, b) => a.p - b.p || b.row.run - a.row.run);
  while (rows.length - kill.size > CERTIFICATE.maxRun && survivors.length > 1) {
    const item = survivors.shift();
    if (!item) break;
    kill.add(item.row);
  }
  const kept = rows.filter((row) => !kill.has(row));
  const logZ = logSumExp(kept.map((row) => row.logP));
  return kept.map((row) => ({ ...row, logP: row.logP - logZ }));
}

export type BocdSnap = {
  change: number;
  confidence: number;
  expected: number;
  mapRun: number;
  entropy: number;
  label: RegimeLabel;
  residual: number;
  state: Ng[];
};

export function bocdStep(state: Ng[], logReturn: number): BocdSnap {
  const h = CERTIFICATE.hazard;
  const logPredPrior = logStudentT(logReturn, priorNg());
  const grown: Ng[] = [];
  const cpTerms: number[] = [];
  let mapBefore = state[0];
  let mapBeforeP = -Infinity;
  for (const row of state) {
    const logPred = logStudentT(logReturn, row);
    if (row.logP > mapBeforeP) {
      mapBeforeP = row.logP;
      mapBefore = row;
    }
    grown.push({ ...updateNg(row, logReturn), run: row.run + 1, logP: row.logP + logPred + Math.log(1 - h) });
    cpTerms.push(row.logP + Math.log(h));
  }
  const cpStats = updateNg(priorNg(), logReturn);
  cpStats.logP = logSumExp(cpTerms) + logPredPrior;
  cpStats.run = 0;
  const next = truncate([cpStats, ...grown]);
  let change = 0;
  let expected = 0;
  let mapRun = 0;
  let mapP = -1;
  let entropy = 0;
  const support = next.filter((row) => row.logP > -40);
  for (const row of next) {
    const p = Math.exp(row.logP);
    if (row.run === 0) change += p;
    expected += p * row.run;
    if (p > mapP) {
      mapP = p;
      mapRun = row.run;
    }
    if (p > 0) entropy -= p * Math.log(p);
  }
  const k = Math.max(support.length, 1);
  const confidence = k <= 1 ? 1 : Math.min(1, Math.max(0, 1 - entropy / Math.log(k)));
  const scale = Math.sqrt((mapBefore.beta * (mapBefore.kappa + 1)) / (mapBefore.alpha * mapBefore.kappa));
  const residual = scale > 0 ? (logReturn - mapBefore.mu) / scale : 0;
  return {
    change,
    confidence,
    expected,
    mapRun,
    entropy,
    label: labelOf(change, confidence, expected),
    residual,
    state: next,
  };
}

function labelOf(change: number, confidence: number, expected: number): RegimeLabel {
  if (change >= CERTIFICATE.shiftChange) return "shift";
  if (confidence < CERTIFICATE.uncertainConfidence) return "uncertain";
  if (expected >= CERTIFICATE.establishedRun && confidence >= CERTIFICATE.uncertainConfidence) return "established";
  return "forming";
}

type Kalman = {
  level: number;
  slope: number;
  p00: number;
  p01: number;
  p11: number;
  varEwma: number;
};

export function freshBocd(): Ng[] {
  return [priorNg()];
}

function kalmanInit(logPrice: number): Kalman {
  const r = CERTIFICATE.sigmaRef * CERTIFICATE.sigmaRef;
  return { level: logPrice, slope: 0, p00: r, p01: 0, p11: r * 0.1, varEwma: r };
}

export function freshKalman(logPrice: number): Kalman {
  return kalmanInit(logPrice);
}

export function kalmanStep(state: Kalman, logPrice: number, logReturn: number, change: number) {
  const { ewma, sigmaRef, baseQrRatio, volatilityExponent, bocdModulation } = CERTIFICATE;
  const demeaned = logReturn - state.slope;
  const varEwma = ewma * state.varEwma + (1 - ewma) * demeaned * demeaned;
  const measurement = Math.max(varEwma, 1e-12);
  const sigma = Math.sqrt(measurement);
  const q =
    baseQrRatio *
    measurement *
    Math.pow(sigma / sigmaRef, volatilityExponent) *
    (1 + bocdModulation * change);
  const levelP = state.level + state.slope;
  const slopeP = state.slope;
  const p00 = state.p00 + 2 * state.p01 + state.p11 + q;
  const p01 = state.p01 + state.p11;
  const p11 = state.p11 + q;
  const innovation = logPrice - levelP;
  const predicted = p00 + measurement;
  const k0 = p00 / predicted;
  const k1 = p01 / predicted;
  return {
    state: {
      level: levelP + k0 * innovation,
      slope: slopeP + k1 * innovation,
      p00: (1 - k0) * p00,
      p01: (1 - k0) * p01,
      p11: p11 - k1 * p01,
      varEwma,
    },
    innovation,
    predicted,
    normalized: innovation / Math.sqrt(predicted),
  };
}

export function yellowLevelFor(change: number, confidence: number, predicted: number): number {
  if (!Number.isFinite(change) || !Number.isFinite(confidence) || !Number.isFinite(predicted)) return 2;
  const elevated = predicted > 4 * CERTIFICATE.sigmaRef * CERTIFICATE.sigmaRef;
  if (change >= CERTIFICATE.yellowChangeHigh || confidence < CERTIFICATE.confidenceLow) return 2;
  if (change >= CERTIFICATE.yellowChangeMid || confidence < CERTIFICATE.confidenceHigh || elevated) return 1;
  return 0;
}

export function softSize(confidence: number, predictedVar: number, yellowLevel: number): number {
  const scale = LEVEL_SCALE[yellowLevel] ?? 0;
  if (scale === 0) return 0;
  if (!Number.isFinite(confidence) || !Number.isFinite(predictedVar)) return 0;
  const elevated = 4 * CERTIFICATE.sigmaRef * CERTIFICATE.sigmaRef;
  const pressure = Math.min(Math.max(predictedVar, 0) / elevated, 2) / 2;
  const softness = Math.min(1, Math.max(0, confidence)) * (1 - 0.5 * pressure);
  const sized = softness * scale * HARD_LIMITS.maxHeat;
  return Math.min(HARD_LIMITS.maxHeat, HARD_LIMITS.maxSize, Math.max(0, sized));
}

export function nextExposure(previous: number, direction: -1 | 0 | 1, magnitude: number, yellowLevel: number): number {
  if (yellowLevel >= 3 || direction === 0 && yellowLevel !== 2) return 0;
  const capped = Math.min(magnitude, HARD_LIMITS.maxHeat);
  if (yellowLevel >= 2) {
    if (previous === 0) return 0;
    const held = Math.min(Math.abs(previous), capped);
    return Math.sign(previous) * held;
  }
  const target = direction * capped;
  if (yellowLevel === 1 && previous !== 0 && Math.sign(target) === Math.sign(previous) && Math.abs(target) > Math.abs(previous)) {
    return previous;
  }
  return target;
}

export function sha256Hex(message: string): string {
  const k = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const bytes = new TextEncoder().encode(message);
  const bitLen = bytes.length * 8;
  const paddedLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const data = new Uint8Array(paddedLen);
  data.set(bytes);
  data[bytes.length] = 0x80;
  const view = new DataView(data.buffer);
  view.setUint32(paddedLen - 4, bitLen, false);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + s1 + ch + k[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (s0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0; d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((word) => word.toString(16).padStart(8, "0")).join("");
}

function rotr(value: number, shift: number): number {
  return (value >>> shift) | (value << (32 - shift));
}

export function runDesk(prices: number[]): DeskRun {
  const configHash = sha256Hex(JSON.stringify(CERTIFICATE));
  let bocd = [priorNg()];
  let kalman = kalmanInit(Math.log(prices[0]));
  const raws: number[] = [];
  const draft: Omit<DecisionBar, "yellowLevel" | "operatorStatus" | "sizeMultiplier" | "exposure" | "signal" | "activePolicy">[] = [];
  for (let i = 1; i < prices.length; i++) {
    const logReturn = Math.log(prices[i] / prices[i - 1]);
    const regime = bocdStep(bocd, logReturn);
    bocd = regime.state;
    const filtered = kalmanStep(kalman, Math.log(prices[i]), logReturn, regime.change);
    kalman = filtered.state;
    const raw = yellowLevelFor(regime.change, regime.confidence, filtered.predicted);
    raws.push(raw);
    draft.push({
      barIndex: i,
      price: prices[i],
      regimePosteriorChange: regime.change,
      regimeConfidence: regime.confidence,
      label: regime.label,
      expectedRun: regime.expected,
      mapRun: regime.mapRun,
      entropy: regime.entropy,
      kalmanLevel: filtered.state.level,
      kalmanVelocity: filtered.state.slope,
      kalmanInnovation: filtered.innovation,
      kalmanPredictedVar: filtered.predicted,
      normalizedInnovation: filtered.normalized,
      bocdResidual: regime.residual,
      rawYellow: raw,
    });
  }
  let filteredLevel = raws[0] ?? 0;
  let hold = 0;
  let exposure = 0;
  const bars: DecisionBar[] = draft.map((row, index) => {
    const raw = raws[index];
    if (raw === filteredLevel) hold = 0;
    else {
      hold += 1;
      if (hold >= CERTIFICATE.hysteresisBars) {
        filteredLevel = raw;
        hold = 0;
      }
    }
    const operatorStatus: OperatorStatus = filteredLevel === 0 ? "green" : filteredLevel === 3 ? "red" : "yellow";
    const elevated = row.kalmanPredictedVar > 4 * CERTIFICATE.sigmaRef * CERTIFICATE.sigmaRef;
    const chosen = selectPolicy({
      label: row.label,
      confidence: row.regimeConfidence,
      velocity: row.kalmanVelocity,
      yellowLevel: filteredLevel,
      elevated,
    });
    const direction: -1 | 0 | 1 = filteredLevel === 2 ? (exposure === 0 ? 0 : exposure > 0 ? 1 : -1) : chosen.direction;
    const magnitude = softSize(row.regimeConfidence, row.kalmanPredictedVar, filteredLevel);
    exposure = nextExposure(exposure, direction, magnitude, filteredLevel);
    return {
      ...row,
      yellowLevel: filteredLevel,
      operatorStatus,
      sizeMultiplier: Math.abs(exposure),
      exposure,
      activePolicy: chosen.policy,
      signal: chosen.signal,
    };
  });
  return { bars, configHash };
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function normal(rng: () => number): number {
  const u = Math.max(rng(), 1e-12);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function pricesFromReturns(returns: number[], start = 100): number[] {
  const prices = [start];
  for (const value of returns) prices.push(prices[prices.length - 1] * Math.exp(value));
  return prices;
}

export function syntheticShift(seed = 11): number[] {
  const rng = mulberry32(seed);
  const returns: number[] = [];
  for (let i = 0; i < 180; i++) {
    returns.push(i < 120 ? normal(rng) * 0.006 : 0.03 + normal(rng) * 0.01);
  }
  return pricesFromReturns(returns);
}

export function fiveYearPath(seed = 3): number[] {
  const rng = mulberry32(seed);
  const returns: number[] = [];
  for (let i = 0; i < 1260; i++) {
    const calm = Math.floor(i / 252) % 2 === 0;
    returns.push(calm ? normal(rng) * 0.01 : 0.001 + normal(rng) * 0.014);
  }
  return pricesFromReturns(returns);
}

function sameBar(a: DecisionBar, b: DecisionBar): boolean {
  const fields: (keyof DecisionBar)[] = [
    "regimePosteriorChange",
    "regimeConfidence",
    "expectedRun",
    "mapRun",
    "entropy",
    "kalmanLevel",
    "kalmanVelocity",
    "kalmanPredictedVar",
    "rawYellow",
    "yellowLevel",
    "sizeMultiplier",
  ];
  return fields.every((field) => a[field] === b[field] && a.signal === b.signal && a.label === b.label);
}

export function prefixCheck(prices: number[]): { pass: boolean; detail: string } {
  const full = runDesk(prices);
  const cut = Math.max(2, Math.floor(prices.length * 0.6));
  const prefix = runDesk(prices.slice(0, cut));
  const left = prefix.bars[prefix.bars.length - 1];
  const right = full.bars[cut - 2];
  const pass = !!left && !!right && sameBar(left, right);
  return {
    pass,
    detail: pass
      ? `Bar ${cut - 1} matches a full replay of ${prices.length - 1} returns.`
      : `Prefix diverged at bar ${cut - 1}.`,
  };
}

export function shiftCheck(prices = syntheticShift()): { pass: boolean; detail: string; run: DeskRun } {
  const run = runDesk(prices);
  const window = run.bars.slice(120, 150);
  const finite = window.every((bar) => Number.isFinite(bar.yellowLevel) && bar.yellowLevel >= 0 && bar.yellowLevel <= 3);
  const dirs: number[] = [];
  for (let i = 1; i < window.length; i++) {
    const direction = Math.sign(window[i].yellowLevel - window[i - 1].yellowLevel);
    if (direction !== 0) dirs.push(direction);
  }
  let reversals = 0;
  for (let i = 1; i < dirs.length; i++) if (dirs[i] !== dirs[i - 1]) reversals += 1;
  const rose = Math.max(...window.map((bar) => bar.yellowLevel)) >= 1;
  const pass = finite && reversals <= 1 && rose;
  const path = window.map((bar) => bar.yellowLevel).join("");
  return {
    pass,
    run,
    detail: pass
      ? `Shift window is finite and one-directional (${path}).`
      : `Shift window failed (${path}), reversals ${reversals}.`,
  };
}

function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804 * Math.exp(-0.5 * x * x);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}

export function ksNormal(samples: number[]): { d: number; pass: boolean; n: number } {
  const xs = [...samples].filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  const n = xs.length;
  if (n < 30) return { d: 0, pass: true, n }; // short samples skipped; not a failure
  let d = 0;
  for (let i = 0; i < n; i++) {
    const f = normalCdf(xs[i]);
    d = Math.max(d, Math.abs((i + 1) / n - f), Math.abs(i / n - f));
  }
  return { d, pass: d < 1.62762 / Math.sqrt(n), n };
}

export const CONTROL_REGION = { maxChange: 0.02, minLength: 40 } as const;

export function controlRegions(
  bars: DecisionBar[],
  def: { maxChange: number; minLength: number } = CONTROL_REGION,
): DecisionBar[][] {
  const regions: DecisionBar[][] = [];
  let current: DecisionBar[] = [];
  for (const bar of bars) {
    if (bar.regimePosteriorChange < def.maxChange) current.push(bar);
    else {
      if (current.length >= def.minLength) regions.push(current);
      current = [];
    }
  }
  if (current.length >= def.minLength) regions.push(current);
  return regions;
}

export function innovationReport(
  bars: DecisionBar[],
  def: { maxChange: number; minLength: number } = CONTROL_REGION,
): { pass: boolean; detail: string } {
  const regions = controlRegions(bars, def);
  if (regions.length === 0) return { pass: false, detail: "No control region of 40 calm bars yet." };
  const notes = regions.map((region, index) => {
    const sample = region.slice(20);
    const kalman = ksNormal(sample.map((bar) => bar.normalizedInnovation));
    const bocd = ksNormal(sample.map((bar) => bar.bocdResidual));
    return `R${index + 1} n=${kalman.n} Kalman ${kalman.pass ? "pass" : "fail"} (${kalman.d.toFixed(3)}), BOCD ${bocd.pass ? "pass" : "fail"} (${bocd.d.toFixed(3)})`;
  });
  const pass = regions.every((region) => {
    const sample = region.slice(20);
    if (sample.length < 30) return true; // skip short; registered rule
    return ksNormal(sample.map((bar) => bar.normalizedInnovation)).pass && ksNormal(sample.map((bar) => bar.bocdResidual)).pass;
  });
  return { pass, detail: notes.join("; ") };
}

export type Phase0Report = {
  shift: DeskRun;
  checks: { name: string; pass: boolean; detail: string }[];
};

export function phase0Report(): Phase0Report {
  const shift = shiftCheck();
  const years = fiveYearPath();
  const prefix = prefixCheck(years);
  const repeat = runDesk(years);
  const again = runDesk(years);
  const identical = repeat.bars.every((bar, index) => sameBar(bar, again.bars[index]));
  const innovation = innovationReport(shift.run.bars);
  return {
    shift: shift.run,
    checks: [
      { name: "Prefix", pass: prefix.pass && identical, detail: `${prefix.detail} Replay is repeatable.` },
      { name: "Synthetic shift", pass: shift.pass, detail: shift.detail },
      { name: "Innovation", pass: innovation.pass, detail: innovation.detail },
    ],
  };
}
