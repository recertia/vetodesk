import assert from "node:assert/strict";
import test from "node:test";
import { shiftCheck } from "./engine.ts";
import { POLICIES, phase4Report, selectPolicy } from "./policy.ts";
import { phase2Report } from "./gate.ts";

test("phase 4 table is locked and causal", () => {
  const run = shiftCheck().run;
  assert.deepEqual([...POLICIES], ["trend-follow", "mean-revert", "stand-aside"]);
  for (const check of phase4Report(run.bars.map((bar) => bar.activePolicy))) {
    assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
  }
});

test("a policy name cannot be invented by the selector", () => {
  const choice = selectPolicy({ label: "uncertain", confidence: 0.99, velocity: 1, yellowLevel: 0, elevated: false });
  assert.equal(choice.policy, "stand-aside");
});

test("paper path still sits inside CPCV with the locked table", () => {
  const run = shiftCheck().run;
  const paper = phase2Report(run.bars, run.configHash).checks.find((check) => check.name === "Paper vs CPCV");
  assert.equal(paper?.pass, true, paper?.detail);
});
