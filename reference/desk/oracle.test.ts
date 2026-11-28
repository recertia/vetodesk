import assert from "node:assert/strict";
import test from "node:test";
import { phase5Report, reconcile, RECONCILE_DAYS } from "./oracle.ts";
import { runDesk, syntheticShift } from "./engine.ts";
import { oracleReplay } from "./oracle.ts";

test("the last 30 bars match the oracle", () => {
  for (const check of phase5Report()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("a short window cannot pass as 30 days", () => {
  const prices = syntheticShift().slice(0, 10);
  const result = reconcile(runDesk(prices).bars, oracleReplay(prices), RECONCILE_DAYS);
  assert.equal(result.pass, false);
  assert.equal(result.yellow, 2);
});
