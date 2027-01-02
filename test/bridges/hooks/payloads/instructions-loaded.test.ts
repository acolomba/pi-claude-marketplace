import assert from "node:assert/strict";
import { test } from "node:test";

import { translateInstructionsLoaded } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/instructions-loaded.ts";

for (const { file, owner, reason } of [
  { file: "/agent/AGENTS.md", owner: "User", reason: "session_start" },
  { file: "/work/AGENTS.override.md", owner: "Project", reason: "compact" },
] as const) {
  test(`reports the ${owner} file for ${reason} without sending its text`, () => {
    // arrange
    const context = { sessionId: "s", transcriptPath: "/logs/s.jsonl", cwd: "/work" };
    const instructions = {
      file_path: file,
      memory_type: owner,
      load_reason: reason,
      content: "private",
    };

    // act
    const payload = translateInstructionsLoaded(instructions, context);

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "s",
      transcript_path: "/logs/s.jsonl",
      cwd: "/work",
      hook_event_name: "InstructionsLoaded",
      file_path: file,
      memory_type: owner,
      load_reason: reason,
    });
  });
}
