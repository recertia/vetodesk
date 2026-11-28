import assert from "node:assert/strict";
import test from "node:test";
import { bootCadence, noteAccept, phase10Report, rollQuarter } from "./ledger.ts";

test("phase 10 ledger fires on the tenth accept or a new quarter", () => {
  for (const check of phase10Report()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("a same-quarter roll does not invent a row", () => {
  const boot = bootCadence("2026Q4", 0.055);
  const same = rollQuarter(boot, "2026Q4", 0.09);
  assert.equal(same.ledger.length, 1);
  assert.equal(same.frozen, false);
  const nine = Array.from({ length: 9 }, () => 0).reduce((state) => noteAccept(state, "2026Q4", 0.09), boot);
  assert.equal(nine.ledger.length, 1);
  assert.equal(nine.frozen, false);
});
