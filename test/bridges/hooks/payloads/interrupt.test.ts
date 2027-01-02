import assert from "node:assert/strict";
import test from "node:test";

import { translateInterrupt } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/interrupt.ts";

for (const via of ["terminal", "client"] as const) {
  test(`reports a stop from the ${via}`, () => {
    // arrange
    const extra = via === "terminal" ? { effort: { level: "high" as const } } : {};
    // act
    const input = translateInterrupt(
      { source: "user", via },
      { sessionId: "main", transcriptPath: "/session", cwd: "/project", ...extra },
    );
    // assert
    assert.deepStrictEqual(input, {
      session_id: "main",
      transcript_path: "/session",
      cwd: "/project",
      hook_event_name: "Interrupt",
      reason: "stop",
      source: "user",
      via,
      ...extra,
    });
  });
}

test("a permission denial omits via", () => {
  // arrange
  const ctx = { sessionId: "main", transcriptPath: "/session", cwd: "/project" };
  // act
  const input = translateInterrupt({ source: "system" }, ctx);
  // assert
  assert.deepStrictEqual(input, {
    session_id: "main",
    transcript_path: "/session",
    cwd: "/project",
    hook_event_name: "Interrupt",
    reason: "permission_denied",
    source: "system",
  });
});
