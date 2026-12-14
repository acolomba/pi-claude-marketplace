import assert from "node:assert/strict";
import { test } from "node:test";

import { classifyCanaryFailure } from "./canary-marketplace-classification.ts";

test("marketplace canary classifier treats failing non-empty snapshot diff as upstream change", () => {
  assert.equal(classifyCanaryFailure({ failed: true, snapshotDiff: "changed" }), "upstream-change");
});

test("marketplace canary classifier treats failing empty snapshot diff as regression", () => {
  assert.equal(classifyCanaryFailure({ failed: true, snapshotDiff: "" }), "regression");
});

test("marketplace canary classifier treats passing run as pass", () => {
  assert.equal(classifyCanaryFailure({ failed: false, snapshotDiff: "changed" }), "pass");
});
