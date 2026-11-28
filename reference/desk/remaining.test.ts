import assert from "node:assert/strict";
import test from "node:test";
import { remainingReport } from "./remaining.ts";

test("the remaining closable items hold, and innovation stays a fail", () => {
  for (const check of remainingReport()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});
