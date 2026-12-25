import assert from "node:assert/strict";
import { test } from "node:test";

import { startsNoSubagent } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/subagent-tools.ts";

for (const toolName of [
  "subagent_agents",
  "subagent_status",
  "subagent_stop",
  "subagent_wait",
  "subagent_reply",
  "subagent_spawn_budget",
  "subagent_dismiss",
  "subagent_command",
]) {
  test(`D-RG5-04: no call of ${toolName} starts a child`, () => {
    // act
    const answer = startsNoSubagent(toolName, { op: "anything" });

    // assert
    assert.strictEqual(answer, true);
  });
}

for (const { toolName, noChild, others } of [
  { toolName: "subagent_child_command", noChild: ["status", "yield", "cancel"], others: [] },
  {
    toolName: "subagent_schedule",
    noChild: ["list", "show", "history", "pause", "delete"],
    others: ["create", "resume", "run", "run-due"],
  },
  {
    toolName: "subagent_mission",
    noChild: ["create", "list", "show", "update", "resolve-decision", "attach-run", "close"],
    others: [],
  },
  {
    toolName: "subagent_lane",
    noChild: ["status", "recordMerge", "recordSupersession"],
    others: [],
  },
  { toolName: "subagent_worktree", noChild: ["cleanup", "discard"], others: [] },
  {
    toolName: "subagent_agent_edit",
    noChild: ["create", "update", "delete", "eject", "disable", "enable", "reset"],
    others: [],
  },
  { toolName: "subagent_refine", noChild: ["show", "rollback"], others: ["refine"] },
  {
    toolName: "subagent_watchdog",
    noChild: ["status", "check", "configure", "recommend-model"],
    others: [],
  },
  {
    toolName: "subagent_inspector",
    noChild: ["open", "command", "status", "close"],
    others: [],
  },
  { toolName: "subagent_project", noChild: ["status", "close"], others: ["open"] },
]) {
  test(`D-RG5-04: only the known operations of ${toolName} start no child`, () => {
    // act
    const answers = [...noChild, ...others, "future", 7, undefined].filter((op) =>
      startsNoSubagent(toolName, { op }),
    );

    // assert
    assert.deepStrictEqual(answers, noChild);
  });
}

test("D-RG5-04: a steer starts no child only in a mode that cannot resume the run", () => {
  // act
  const answers = [undefined, "steer", "follow_up", "auto", "future"].filter((mode) =>
    startsNoSubagent("subagent_steer", { mode }),
  );

  // assert
  assert.deepStrictEqual(answers, ["follow_up", "auto"]);
});

test("D-RG5-04: a workflow script starts no child only when the call validates it", () => {
  // act
  const answers = [undefined, false, "true", true].filter((validate) =>
    startsNoSubagent("subagent_workflow", { validate }),
  );

  // assert
  assert.deepStrictEqual(answers, [true]);
});

for (const toolName of ["subagent", "subagent_launch", "subagent_resume", "subagent_future"]) {
  test(`D-RG5-04: a call of ${toolName} can start a child`, () => {
    // act
    const answer = startsNoSubagent(toolName, { op: "list" });

    // assert
    assert.strictEqual(answer, false);
  });
}
