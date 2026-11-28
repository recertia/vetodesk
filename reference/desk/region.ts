import {
  bootController,
  propose,
  signCertificate,
  startingCertificate,
  type Certificate,
  type Controller,
} from "./controller.ts";
import { CONTROL_REGION, controlRegions, innovationReport, runDesk, sha256Hex, syntheticShift, type DecisionBar } from "./engine.ts";

export function controlDefinitionHash(def: { maxChange: number; minLength: number } = CONTROL_REGION): string {
  return sha256Hex(JSON.stringify({ maxChange: def.maxChange, minLength: def.minLength }));
}

export function definitionOf(cert: Certificate): { maxChange: number; minLength: number } {
  return { maxChange: cert.controlMaxChange, minLength: cert.controlMinLength };
}

export type RegionCert = { controller: Controller; certifiedHash: string | null };

export function bootRegion(): RegionCert {
  return { controller: bootController(), certifiedHash: controlDefinitionHash() };
}

export function proposeRegion(state: RegionCert, signed: Parameters<typeof propose>[1], gateOpen: boolean): RegionCert {
  const result = propose(state.controller, signed, gateOpen);
  if (!result.accepted || !result.controller.current) return { controller: result.controller, certifiedHash: state.certifiedHash };
  const next = controlDefinitionHash(definitionOf(result.controller.current.cert));
  return { controller: result.controller, certifiedHash: next === state.certifiedHash ? state.certifiedHash : null };
}

export function certify(state: RegionCert, bars: readonly DecisionBar[]): RegionCert {
  const cert = state.controller.current?.cert;
  if (!cert) return state;
  const def = definitionOf(cert);
  const hash = controlDefinitionHash(def);
  if (state.certifiedHash === hash) return state;
  if (!innovationReport([...bars], def).pass) return { ...state, certifiedHash: null };
  return { ...state, certifiedHash: hash };
}

export type RegionCheck = { name: string; pass: boolean; detail: string };

export function phase9Report(): RegionCheck[] {
  const boot = bootRegion();
  const hash = controlDefinitionHash();
  const bars = runDesk(syntheticShift()).bars;
  const regions = controlRegions(bars);
  const stable = hash === controlDefinitionHash() && hash.length === 64 && regions.length >= 1 && boot.certifiedHash === hash;
  const widened = signCertificate({ ...startingCertificate("wider-screen"), controlMaxChange: 0.05 });
  const opened = proposeRegion(boot, widened, true);
  const recert = certify(opened, bars);
  const reopened =
    opened.controller.current?.cert.controlMaxChange === 0.05 &&
    opened.certifiedHash === null &&
    recert.certifiedHash === null &&
    boot.certifiedHash === hash;
  return [
    {
      name: "Definition hash",
      pass: stable,
      detail: stable
        ? `Calm is change below 0.02 for 40 bars. Hash ${hash.slice(0, 12)}. This path has ${regions.length} region${regions.length === 1 ? "" : "s"}.`
        : "The control-region definition is not stable.",
    },
    {
      name: "Gate re-opens",
      pass: reopened,
      detail: reopened
        ? "Threshold 0.05 loaded as a parameter and cleared the certified hash. Innovation still fails, so the new screen stays uncertified."
        : "A definition change did not re-open the gate.",
    },
  ];
}
