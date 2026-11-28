import assert from "node:assert/strict";
import test from "node:test";
import { classifyProposal } from "./controller.ts";
import { phase8Report } from "./structure.ts";

test("phase 8 separates parameters from structure", () => {
  for (const check of phase8Report()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("the hard heat ceiling is not a certificate field", () => {
  assert.equal(classifyProposal({ certificateId: "x", maxHeat: 1 }), "structural");
  assert.equal(classifyProposal({ certificateId: "x", baseQrRatio: 1e-4 }), "parameter");
});
