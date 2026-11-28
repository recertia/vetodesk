import assert from "node:assert/strict";
import test from "node:test";
import { shiftCheck } from "./engine.ts";
import { phase2Report } from "./gate.ts";
import { phase3Report } from "./sizing.ts";

test("phase 3 levels, soft size, and the heat cap", () => {
  const run = shiftCheck().run;
  for (const check of phase3Report(run.bars)) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("paper path still sits inside CPCV after soft sizing", () => {
  const run = shiftCheck().run;
  const paper = phase2Report(run.bars, run.configHash).checks.find((check) => check.name === "Paper vs CPCV");
  assert.equal(paper?.pass, true, paper?.detail);
});
