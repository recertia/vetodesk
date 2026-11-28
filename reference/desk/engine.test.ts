import assert from "node:assert/strict";
import test from "node:test";
import { fiveYearPath, prefixCheck, runDesk, shiftCheck, syntheticShift } from "./engine.ts";

test("sha256 of the certificate is 64 hex and stable", () => {
  const run = runDesk(syntheticShift());
  assert.match(run.configHash, /^[a-f0-9]{64}$/);
  assert.equal(run.configHash, runDesk(syntheticShift()).configHash);
});

test("prefix invariance on a five-year path", () => {
  const check = prefixCheck(fiveYearPath());
  assert.equal(check.pass, true, check.detail);
});

test("synthetic shift yellow is finite and one-directional", () => {
  const shift = shiftCheck();
  assert.equal(shift.pass, true, shift.detail);
});

test("synthetic bars stay finite", () => {
  for (const bar of shiftCheck().run.bars) {
    assert.ok(Number.isFinite(bar.kalmanLevel));
    assert.ok(Number.isFinite(bar.regimePosteriorChange));
    assert.ok(bar.yellowLevel >= 0 && bar.yellowLevel <= 3);
  }
});
