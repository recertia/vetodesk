import { CERTIFICATE, CONTROL_REGION, HARD_LIMITS, runDesk, sha256Hex } from "./engine.ts";

export { HARD_LIMITS };

export type Certificate = {
  certificateId: string;
  baseQrRatio: number;
  volatilityExponent: number;
  bocdModulation: number;
  hysteresisBars: number;
  heatCap: number;
  controlMaxChange: number;
  controlMinLength: number;
};

export type SignedCertificate = Certificate & { signature: string };

export type Slot = { cert: SignedCertificate; hash: string };

export type Controller = {
  current: Slot | null;
  previous: Slot | null;
  status: "empty" | "live" | "rejected" | "rolled_back";
  reason: string;
};

export const PARAMETER_KEYS = [
  "certificateId",
  "baseQrRatio",
  "volatilityExponent",
  "bocdModulation",
  "hysteresisBars",
  "heatCap",
  "controlMaxChange",
  "controlMinLength",
] as const;

export function classifyProposal(raw: object): "parameter" | "structural" {
  const keys = Object.keys(raw).filter((key) => key !== "signature");
  const allowed = PARAMETER_KEYS as readonly string[];
  return keys.every((key) => allowed.includes(key)) ? "parameter" : "structural";
}

export function canonical(cert: Certificate): string {
  return JSON.stringify({
    certificateId: cert.certificateId,
    baseQrRatio: cert.baseQrRatio,
    volatilityExponent: cert.volatilityExponent,
    bocdModulation: cert.bocdModulation,
    hysteresisBars: cert.hysteresisBars,
    heatCap: cert.heatCap,
    controlMaxChange: cert.controlMaxChange,
    controlMinLength: cert.controlMinLength,
  });
}

export function signCertificate(cert: Certificate): SignedCertificate {
  return { ...cert, signature: sha256Hex(canonical(cert)) };
}

function slot(cert: SignedCertificate): Slot {
  return { cert, hash: sha256Hex(canonical(cert)) };
}

export function startingCertificate(id = "phase0-start"): Certificate {
  return {
    certificateId: id,
    baseQrRatio: CERTIFICATE.baseQrRatio,
    volatilityExponent: CERTIFICATE.volatilityExponent,
    bocdModulation: CERTIFICATE.bocdModulation,
    hysteresisBars: CERTIFICATE.hysteresisBars,
    heatCap: HARD_LIMITS.maxHeat,
    controlMaxChange: CONTROL_REGION.maxChange,
    controlMinLength: CONTROL_REGION.minLength,
  };
}

export function bootController(): Controller {
  return { current: slot(signCertificate(startingCertificate())), previous: null, status: "live", reason: "booted" };
}

function dryRun(): boolean {
  const run = runDesk([100, 100.1, 100.05, 100.2, 99.95, 100.3, 100.15, 100.4]);
  return run.bars.every((bar) => Number.isFinite(bar.kalmanLevel) && Number.isFinite(bar.regimePosteriorChange));
}

export type ProposeResult = { controller: Controller; accepted: boolean; reason: string; elapsedMs: number };

export function propose(controller: Controller, signed: SignedCertificate, gateOpen: boolean, calibrationFrozen = false): ProposeResult {
  const started = performance.now();
  const reject = (reason: string): ProposeResult => ({
    controller: { ...controller, status: "rejected", reason },
    accepted: false,
    reason,
    elapsedMs: performance.now() - started,
  });
  if (!gateOpen) return reject("gate unreachable");
  if (calibrationFrozen) return reject("calibration");
  if (classifyProposal(signed) === "structural") return reject("structural");
  const hash = sha256Hex(canonical(signed));
  if (signed.signature !== hash) return reject("signature");
  if (!(signed.heatCap > 0) || signed.heatCap > HARD_LIMITS.maxHeat) return reject("hard limit");
  if (!(signed.baseQrRatio > 0) || signed.hysteresisBars < 1 || !dryRun()) return reject("dry-run");
  return {
    controller: { current: slot(signed), previous: controller.current, status: "live", reason: "loaded" },
    accepted: true,
    reason: "loaded",
    elapsedMs: performance.now() - started,
  };
}

export function rollback(controller: Controller, reason: string): Controller {
  if (!controller.previous) return { ...controller, status: "rolled_back", reason };
  return { current: controller.previous, previous: controller.current, status: "rolled_back", reason };
}

export function heatBreach(controller: Controller, heat: number): { controller: Controller; yellow: number; position: number; breached: boolean } {
  const cap = Math.min(controller.current?.cert.heatCap ?? HARD_LIMITS.maxHeat, HARD_LIMITS.maxHeat);
  if (heat > cap) return { controller: rollback(controller, "heat breach"), yellow: 3, position: 0, breached: true };
  return { controller, yellow: 0, position: heat, breached: false };
}

export function acceptClosedBar(expected: number, index: number, late: boolean): { take: boolean; next: number; reason: string } {
  if (late || index !== expected) return { take: false, next: expected, reason: "late or missing bar" };
  return { take: true, next: expected + 1, reason: "closed bar" };
}

export type ChaosCheck = { name: string; pass: boolean; detail: string };

export function chaosSuite(): ChaosCheck[] {
  const booted = bootController();
  const liveId = booted.current?.cert.certificateId ?? "";
  const candidate = signCertificate(startingCertificate("candidate-2"));
  const killed = propose(booted, candidate, false);
  const corrupt = propose(booted, { ...candidate, signature: candidate.signature.slice(0, 63) + (candidate.signature.endsWith("a") ? "b" : "a") }, true);
  let clock = acceptClosedBar(1, 1, false);
  const skipped = acceptClosedBar(clock.next, 2, true);
  const resumed = acceptClosedBar(skipped.next, 2, false);
  const loaded = propose(booted, candidate, true);
  const breach = heatBreach(loaded.controller, 0.5);
  return [
    {
      name: "Gate kill",
      pass: !killed.accepted && killed.controller.current?.cert.certificateId === liveId && killed.reason === "gate unreachable",
      detail: killed.accepted ? "A closed gate accepted a certificate." : `Stayed on ${liveId}.`,
    },
    {
      name: "Config corruption",
      pass: !corrupt.accepted && corrupt.controller.current?.cert.certificateId === liveId && corrupt.reason === "signature",
      detail: corrupt.accepted ? "A bad signature loaded." : `Rejected a bad signature. Still on ${liveId}.`,
    },
    {
      name: "Late bar",
      pass: clock.take && !skipped.take && skipped.next === 2 && resumed.take && resumed.next === 3,
      detail: skipped.take ? "A late bar was taken." : "Skipped the late bar. The clock stayed at 2, then the closed bar resumed.",
    },
    {
      name: "Heat breach",
      pass:
        loaded.accepted &&
        loaded.elapsedMs < 50 &&
        breach.breached &&
        breach.yellow === 3 &&
        breach.position === 0 &&
        breach.controller.current?.cert.certificateId === liveId,
      detail: breach.breached
        ? `Rolled back to ${liveId}. Yellow 3, flat. The load stayed under 50 ms.`
        : "Heat above the code cap was allowed.",
    },
  ];
}
