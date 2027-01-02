import assert from "node:assert/strict";
import test from "node:test";

import { translateWorktreeCreate } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/worktree-create.ts";

test("a worktree request identifies the session and the new worktree", () => {
  // arrange
  const context = {
    sessionId: "parent",
    transcriptPath: "/sessions/parent.jsonl",
    cwd: "/project",
  };

  // act
  const payload = translateWorktreeCreate({ name: "review" }, context);

  // assert
  assert.deepStrictEqual(payload, {
    session_id: "parent",
    transcript_path: "/sessions/parent.jsonl",
    cwd: "/project",
    hook_event_name: "WorktreeCreate",
    name: "review",
  });
});
