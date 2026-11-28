import { acceptClosedBar, bootController, propose, signCertificate, startingCertificate } from "./controller.ts";
import { runDesk, syntheticShift, yellowLevelFor, type Signal } from "./engine.ts";
import { floorYellow, type CatalogEntry } from "./gate.ts";
import { oracleReplay, reconcile } from "./oracle.ts";

export type Halt = { halted: boolean };

export function onLogWrite(ok: boolean, halt: Halt): Halt {
  if (!ok) return { halted: true };
  return halt;
}

export function operatorClear(halt: Halt): Halt {
  return { halted: false };
}

export function overlayBar(
  bar: { yellowLevel: number; signal: Signal },
  mode: { bocdFinite: boolean; reconcileOk: boolean; override: number | null; halted: boolean; late: boolean },
): { yellowLevel: number; signal: Signal; skipped: boolean } {
  if (mode.late) return { yellowLevel: bar.yellowLevel, signal: bar.signal, skipped: true };
  let yellow = bar.yellowLevel;
  if (!mode.bocdFinite || !mode.reconcileOk) yellow = Math.max(yellow, 2);
  if (mode.override != null) yellow = Math.max(yellow, mode.override);
  const signal: Signal = mode.halted ? "None" : bar.signal;
  return { yellowLevel: yellow, signal, skipped: false };
}

export type DegradeCheck = { name: string; pass: boolean; detail: string };

const CATALOG: CatalogEntry[] = [{ id: "halt-1", version: 1, yellow: 2, startBar: 30, expiryBar: 34 }];

export function phase6Report(): DegradeCheck[] {
  const booted = bootController();
  const liveId = booted.current?.cert.certificateId ?? "";
  const candidate = signCertificate(startingCertificate("candidate-6"));
  const down = propose(booted, candidate, false);
  const resumed = propose(down.controller, candidate, true);
  const bad = propose(booted, { ...candidate, signature: "0".repeat(64) }, true);
  const replaced = propose(bad.controller, candidate, true);
  const nan = yellowLevelFor(Number.NaN, 0.9, 1e-4);
  const finite = yellowLevelFor(0, 0.9, 1e-4);
  let halt = onLogWrite(false, { halted: false });
  const held = overlayBar({ yellowLevel: 0, signal: "Buy" }, { bocdFinite: true, reconcileOk: true, override: null, halted: halt.halted, late: false });
  halt = operatorClear(halt);
  const cleared = overlayBar({ yellowLevel: 0, signal: "Buy" }, { bocdFinite: true, reconcileOk: true, override: null, halted: halt.halted, late: false });
  const skipped = acceptClosedBar(2, 2, true);
  const next = acceptClosedBar(skipped.next, 2, false);
  const during = floorYellow(0, CATALOG, 30);
  const after = floorYellow(0, CATALOG, 34);
  const prices = syntheticShift();
  const desk = runDesk(prices);
  const oracle = oracleReplay(prices);
  const clean = reconcile(desk.bars, oracle);
  const lied = oracle.map((bar, index) => (index === oracle.length - 1 ? { ...bar, sizeMultiplier: bar.sizeMultiplier + 1 } : bar));
  const dirty = reconcile(desk.bars, lied);
  const actions =
    !down.accepted &&
    down.controller.current?.cert.certificateId === liveId &&
    nan === 2 &&
    !bad.accepted &&
    bad.controller.current?.cert.certificateId === liveId &&
    held.signal === "None" &&
    !skipped.take &&
    during === 2 &&
    dirty.yellow === 2;
  const recovery =
    resumed.accepted &&
    resumed.controller.current?.cert.certificateId === "candidate-6" &&
    finite === 0 &&
    replaced.accepted &&
    cleared.signal === "Buy" &&
    next.take &&
    after === 0 &&
    clean.pass;
  return [
    {
      name: "Degraded matrix",
      pass: actions,
      detail: actions
        ? "Gate down stays on the last certificate. A NaN, a bad reconcile, and an override force yellow 2. A bad signature is rejected. A log failure halts entries. A late bar is skipped."
        : "A degraded-mode row did not do what the matrix says.",
    },
    {
      name: "Recovery",
      pass: recovery,
      detail: recovery
        ? "The gate returning loads the candidate. Finite BOCD, a valid signature, the next closed bar, and expiry all clear on their own. The log stays halted until an operator clears it."
        : "A recovery path did not clear.",
    },
  ];
}
