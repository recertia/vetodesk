import { bootController, propose, signCertificate, startingCertificate } from "./controller.ts";
import { calibrateNoise, GATE } from "./gate.ts";

export type LedgerReason = "boot" | "accepts" | "quarter";

export type LedgerEntry = {
  seq: number;
  reason: LedgerReason;
  quarter: string;
  accepts: number;
  rate: number;
  frozen: boolean;
};

export type Cadence = {
  accepts: number;
  since: number;
  quarter: string;
  frozen: boolean;
  ledger: LedgerEntry[];
};

export function outOfBand(rate: number): boolean {
  return Math.abs(rate - GATE.targetFalseAccept) > GATE.tolerance;
}

export function bootCadence(quarter: string, rate: number): Cadence {
  const frozen = outOfBand(rate);
  return {
    accepts: 0,
    since: 0,
    quarter,
    frozen,
    ledger: [{ seq: 1, reason: "boot", quarter, accepts: 0, rate, frozen }],
  };
}

function write(state: Cadence, accepts: number, quarter: string, reason: LedgerReason, rate: number): Cadence {
  const frozen = outOfBand(rate);
  const entry: LedgerEntry = { seq: state.ledger.length + 1, reason, quarter, accepts, rate, frozen };
  return { accepts, since: 0, quarter, frozen, ledger: [...state.ledger, entry] };
}

export function noteAccept(state: Cadence, quarter: string, rate: number | null): Cadence {
  const accepts = state.accepts + 1;
  const since = state.since + 1;
  const quarterRoll = quarter !== state.quarter;
  if (since < 10 && !quarterRoll) return { ...state, accepts, since };
  if (rate == null) return { ...state, accepts, since };
  return write(state, accepts, quarter, quarterRoll ? "quarter" : "accepts", rate);
}

export function rollQuarter(state: Cadence, quarter: string, rate: number): Cadence {
  if (quarter === state.quarter) return state;
  return write(state, state.accepts, quarter, "quarter", rate);
}

export type LedgerCheck = { name: string; pass: boolean; detail: string };

export function phase10Report(): LedgerCheck[] {
  let cadence = bootCadence("2026Q4", 0.055);
  for (let i = 0; i < 9; i++) cadence = noteAccept(cadence, "2026Q4", null);
  const held = cadence.ledger.length === 1 && cadence.since === 9;
  const measured = calibrateNoise();
  cadence = noteAccept(cadence, "2026Q4", measured.rate);
  const tenth = held && cadence.ledger.length === 2 && cadence.ledger[1].reason === "accepts" && cadence.since === 0 && cadence.frozen === outOfBand(measured.rate);
  let quarter = bootCadence("2026Q4", 0.055);
  quarter = noteAccept(quarter, "2026Q4", null);
  quarter = noteAccept(quarter, "2026Q4", null);
  quarter = rollQuarter(quarter, "2027Q1", 0.055);
  const rolled = quarter.ledger.length === 2 && quarter.ledger[1].reason === "quarter" && quarter.ledger[1].accepts === 2 && !quarter.frozen;
  let frozen = bootCadence("2026Q4", 0.09);
  const booted = bootController();
  const liveId = booted.current?.cert.certificateId ?? "";
  const blocked = propose(booted, signCertificate(startingCertificate("while-frozen")), true, frozen.frozen);
  const stayed = frozen.frozen && !blocked.accepted && blocked.reason === "calibration" && blocked.controller.current?.cert.certificateId === liveId;
  const silent = frozen.frozen && frozen.ledger.length === 1;
  frozen = rollQuarter(frozen, "2027Q1", 0.05);
  const cleared = stayed && silent && !frozen.frozen && frozen.ledger.length === 2 && frozen.ledger[1].frozen === false;
  return [
    {
      name: "Cadence",
      pass: tenth && rolled && !outOfBand(measured.rate),
      detail:
        tenth && rolled
          ? `Nine accepts write nothing. The tenth writes ${(measured.rate * 100).toFixed(1)}% and stays inside 3–7%. A quarter roll with 2 accepts writes its own row.`
          : "The calibration cadence did not fire on the tenth accept or the quarter.",
    },
    {
      name: "Ledger freeze",
      pass: cleared,
      detail: cleared
        ? `A 9% boot freezes the gate and blocks the load. Still on ${liveId}. The freeze holds until an in-band row is written.`
        : "The gate froze or cleared without a ledger row.",
    },
  ];
}
