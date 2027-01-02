import assert from "node:assert/strict";
import { test } from "node:test";

import { translateFileChanged } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/file-changed.ts";

for (const event of ["add", "change", "unlink"] as const) {
  test(`reports the absolute path and ${event} event without file contents`, () => {
    // arrange
    const context = { sessionId: "s", transcriptPath: "/logs/s.jsonl", cwd: "/work" };
    const change = { file_path: "/work/nested/.env", event, content: "private" };

    // act
    const payload = translateFileChanged(change, context);

    // assert
    assert.deepStrictEqual(payload, {
      session_id: "s",
      transcript_path: "/logs/s.jsonl",
      cwd: "/work",
      hook_event_name: "FileChanged",
      file_path: "/work/nested/.env",
      event,
    });
  });
}
