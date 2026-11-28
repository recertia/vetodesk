import assert from "node:assert/strict";
import test from "node:test";
import { classifyProposal } from "./controller.ts";
import { phase9Report } from "./region.ts";

test("phase 9 hashes the screen and re-opens the gate when it changes", () => {
  for (const check of phase9Report()) assert.equal(check.pass, true, `${check.name}: ${check.detail}`);
});

test("a control-region field is a parameter, not a new structure", () => {
  assert.equal(classifyProposal({ certificateId: "x", controlMaxChange: 0.05, controlMinLength: 40 }), "parameter");
  assert.equal(classifyProposal({ certificateId: "x", control_region_definition_hash: "abc" }), "structural");
});
