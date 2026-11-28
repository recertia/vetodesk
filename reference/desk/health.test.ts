import assert from "node:assert/strict";
import test from "node:test";
import { HEALTH_KEYS, phase7Report } from "./health.ts";

test("phase 7 health stream stays off the decision path", () => {
  assert.equal(HEALTH_KEYS.length, 12);
  for (const check of phase7Report()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});
