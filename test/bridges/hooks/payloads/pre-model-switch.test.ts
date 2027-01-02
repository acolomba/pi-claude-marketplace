import assert from "node:assert/strict";
import { test } from "node:test";

import { translatePreModelSwitch } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-model-switch.ts";

test("a pre-switch decision sees the requested model and the cost of changing it", () => {
  // arrange
  const selection = {
    from_model: "first",
    to_model: "second",
    requested_model: "second",
    source: "picker",
    estimated_cache_write_usd: 0.25,
    pricing: "configured",
  } as const;

  // act
  const payload = translatePreModelSwitch(selection, {
    sessionId: "example",
    transcriptPath: "/session.jsonl",
    cwd: "/project",
  });

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "example",
    transcript_path: "/session.jsonl",
    cwd: "/project",
    hook_event_name: "PreModelSwitch",
    ...selection,
  });
});
