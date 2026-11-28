import assert from "node:assert/strict";
import test from "node:test";
import { shiftCheck } from "./engine.ts";
import { activeOverride, calibrateNoise, floorYellow, hysteresisStable, onlineFdr, phase2Report, SAMPLE_CATALOG } from "./gate.ts";

test("pure-noise false acceptance stays inside the pre-registered band", () => {
  const noise = calibrateNoise();
  assert.equal(noise.frozen, false);
  assert.ok(noise.bestDeflated < 0.95);
  assert.ok(noise.fdrRate <= 0.12);
});

test("online FDR ignores noise p-values above its budget", () => {
  assert.deepEqual(onlineFdr([0.2, 0.2, 0.2]), [false, false, false]);
  assert.equal(onlineFdr([0.01])[0], true);
  assert.equal(onlineFdr([0.06])[0], false);
});

test("an expired catalog entry does not raise yellow", () => {
  assert.equal(floorYellow(0, SAMPLE_CATALOG, 30), 2);
  assert.equal(floorYellow(0, SAMPLE_CATALOG, 34), 0);
  assert.equal(activeOverride(SAMPLE_CATALOG, 33)?.id, "halt-1");
  assert.equal(activeOverride(SAMPLE_CATALOG, 34), null);
});

test("phase 2 exit on the synthetic desk", () => {
  const run = shiftCheck().run;
  assert.equal(hysteresisStable(run.bars), true);
  for (const check of phase2Report(run.bars, run.configHash).checks) {
    assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
  }
});
