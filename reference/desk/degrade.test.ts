import assert from "node:assert/strict";
import test from "node:test";
import { onLogWrite, operatorClear, phase6Report } from "./degrade.ts";

test("phase 6 matrix and recovery", () => {
  for (const check of phase6Report()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("a later log failure halts again after an operator clear", () => {
  const cleared = operatorClear(onLogWrite(false, { halted: false }));
  assert.equal(cleared.halted, false);
  assert.equal(onLogWrite(false, cleared).halted, true);
  assert.equal(onLogWrite(true, { halted: true }).halted, true);
});
