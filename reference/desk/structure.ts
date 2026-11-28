import { bootController, propose, signCertificate, startingCertificate } from "./controller.ts";

export type StructureCheck = { name: string; pass: boolean; detail: string };

export function phase8Report(): StructureCheck[] {
  const booted = bootController();
  const liveId = booted.current?.cert.certificateId ?? "";
  const slower = signCertificate({ ...startingCertificate("hysteresis-5"), hysteresisBars: 5 });
  const loaded = propose(booted, slower, true);
  const smuggled = propose(booted, { ...signCertificate(startingCertificate("breakout")), policies: ["breakout"] } as never, true);
  const withAdr = propose(booted, { ...signCertificate(startingCertificate("adr-9")), adr: "ADR-9", oneWay: false } as never, true);
  const parameter =
    loaded.accepted &&
    loaded.reason === "loaded" &&
    loaded.controller.current?.cert.hysteresisBars === 5 &&
    loaded.controller.current.cert.certificateId === "hysteresis-5";
  const locked =
    !smuggled.accepted &&
    smuggled.reason === "structural" &&
    smuggled.controller.current?.cert.certificateId === liveId &&
    !withAdr.accepted &&
    withAdr.reason === "structural" &&
    withAdr.controller.current?.cert.certificateId === liveId;
  return [
    {
      name: "Parameter change",
      pass: parameter,
      detail: parameter ? "Hysteresis 4 to 5 loaded. The live slot is hysteresis-5." : "A parameter change did not load.",
    },
    {
      name: "Structural lock",
      pass: locked,
      detail: locked
        ? `A new policy and an ADR that tries to turn off the one-way rule were both rejected. Still on ${liveId}.`
        : "A structural proposal loaded.",
    },
  ];
}
