import assert from "node:assert/strict";
import test from "node:test";
import { acceptClosedBar, bootController, chaosSuite, heatBreach, propose, signCertificate, startingCertificate } from "./controller.ts";

test("chaos suite stays fail-closed", () => {
  for (const check of chaosSuite()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("a valid certificate loads under the previous one", () => {
  const booted = bootController();
  const next = propose(booted, signCertificate(startingCertificate("candidate-2")), true);
  assert.equal(next.accepted, true);
  assert.equal(next.controller.current?.cert.certificateId, "candidate-2");
  assert.equal(next.controller.previous?.cert.certificateId, "phase0-start");
  assert.ok(next.elapsedMs < 50);
});

test("heat inside the cap does not roll back", () => {
  const hit = heatBreach(bootController(), 0.1);
  assert.equal(hit.breached, false);
  assert.equal(hit.controller.status, "live");
});

test("a missing bar is skipped the same way as a late bar", () => {
  const skipped = acceptClosedBar(4, 6, false);
  assert.equal(skipped.take, false);
  assert.equal(skipped.next, 4);
});
