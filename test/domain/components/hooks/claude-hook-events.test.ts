import assert from "node:assert/strict";
import { test } from "node:test";

import { BUCKET_A_EVENTS } from "../../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import { isClaudeHookEvent } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts";

for (const name of [
  "SessionStart",
  "Setup",
  "UserPromptSubmit",
  "UserPromptExpansion",
  "PreSkillShellCommand",
  "PreToolUse",
  "PermissionRequest",
  "PermissionDenied",
  "PostToolUse",
  "PostToolUseFailure",
  "PostToolBatch",
  "Notification",
  "MessageDisplay",
  "SubagentStart",
  "SubagentStop",
  "TaskCreated",
  "TaskCompleted",
  "Stop",
  "StopFailure",
  "Interrupt",
  "TeammateIdle",
  "InstructionsLoaded",
  "ConfigChange",
  "CwdChanged",
  "DirectoryAdded",
  "FileChanged",
  "WorktreeCreate",
  "WorktreeRemove",
  "PreCompact",
  "PostCompact",
  "PreModelSwitch",
  "PostModelSwitch",
  "Elicitation",
  "ElicitationResult",
  "SessionEnd",
]) {
  test(`D-RG10-04: knows ${name} as a Claude Code hook event`, () => {
    // arrange

    // act
    const known = isClaudeHookEvent(name);

    // assert
    assert.strictEqual(known, true);
  });
}

for (const event of BUCKET_A_EVENTS) {
  test(`D-RG10-04: knows the admitted event ${event} as a Claude Code hook event`, () => {
    // arrange

    // act
    const known = isClaudeHookEvent(event);

    // assert
    assert.strictEqual(known, true);
  });
}

for (const name of [
  "__proto__",
  "toString",
  "constructor",
  "hasOwnProperty",
  "NotAnEvent",
  "pretooluse",
  "PreToolUse ",
  "",
]) {
  test(`D-RG10-04: does not know ${JSON.stringify(name)} as a Claude Code hook event`, () => {
    // arrange

    // act
    const known = isClaudeHookEvent(name);

    // assert
    assert.strictEqual(known, false);
  });
}
