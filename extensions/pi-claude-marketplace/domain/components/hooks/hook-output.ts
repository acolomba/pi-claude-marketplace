import Type from "typebox";
import { Compile } from "typebox/compile";

import type { BucketAEvent } from "../hook-events.ts";

// The answer schema also names events that Pi never dispatches. A valid
// block for one of those events still counts, unlike an invented name.
const OUTPUT_EVENTS: ReadonlySet<string> = new Set([
  "PreToolUse",
  "UserPromptSubmit",
  "UserPromptExpansion",
  "SessionStart",
  "Setup",
  "PreModelSwitch",
  "PostModelSwitch",
  "PostToolUse",
  "PostToolBatch",
  "PostToolUseFailure",
  "PermissionRequest",
  "PermissionDenied",
  "SubagentStart",
  "Stop",
  "SubagentStop",
  "Notification",
  "CwdChanged",
  "FileChanged",
  "Elicitation",
  "ElicitationResult",
  "WorktreeCreate",
  "MessageDisplay",
  "PreSkillShellCommand",
]);

const HOOK_OUTPUT_SCHEMA = Type.Object({
  continue: Type.Optional(Type.Boolean()),
  suppressOutput: Type.Optional(Type.Boolean()),
  stopReason: Type.Optional(Type.String()),
  decision: Type.Optional(Type.Union([Type.Literal("approve"), Type.Literal("block")])),
  reason: Type.Optional(Type.String()),
  systemMessage: Type.Optional(Type.String()),
  terminalSequence: Type.Optional(Type.String()),
  hookSpecificOutput: Type.Optional(
    Type.Object({
      hookEventName: Type.String(),
      additionalContext: Type.Optional(Type.String()),
    }),
  ),
});
const HOOK_OUTPUT_VALIDATOR = Compile(HOOK_OUTPUT_SCHEMA);

const MODEL_SWITCH_VALIDATOR = Compile(
  Type.Object({
    permissionDecision: Type.Optional(
      Type.Union([Type.Literal("allow"), Type.Literal("deny"), Type.Literal("ask")]),
    ),
    permissionDecisionReason: Type.Optional(Type.String()),
  }),
);

// What Claude Code checks in `hookSpecificOutput` on calls and skill shell commands.
const PERMISSION_VALIDATOR = Compile(
  Type.Object({
    permissionDecision: Type.Optional(
      Type.Union([
        Type.Literal("allow"),
        Type.Literal("deny"),
        Type.Literal("ask"),
        Type.Literal("defer"),
      ]),
    ),
    permissionDecisionReason: Type.Optional(Type.String()),
    updatedInput: Type.Optional(Type.Object({})),
  }),
);

const REQUEST_VALIDATOR = Compile(
  Type.Object({
    decision: Type.Object({
      behavior: Type.Union([Type.Literal("allow"), Type.Literal("deny")]),
      updatedInput: Type.Optional(Type.Object({})),
      interrupt: Type.Optional(Type.Boolean()),
      message: Type.Optional(Type.String()),
    }),
  }),
);

const PROMPT_FIELDS = { suppressOriginalPrompt: Type.Optional(Type.Boolean()) };
const EXPANSION_VALIDATOR = Compile(Type.Object(PROMPT_FIELDS));
const PROMPT_VALIDATOR = Compile(
  Type.Object({
    ...PROMPT_FIELDS,
    sessionTitle: Type.Optional(Type.String()),
  }),
);

const POST_TOOL_VALIDATOR = Compile(
  Type.Object({ classifierContext: Type.Optional(Type.String()) }),
);

const WORKTREE_VALIDATOR = Compile(Type.Object({ worktreePath: Type.String() }));

const WATCH_FIELDS = { watchPaths: Type.Optional(Type.Array(Type.String())) };
const FILE_VALIDATOR = Compile(Type.Object(WATCH_FIELDS));
const START_VALIDATOR = Compile(
  Type.Object({
    sessionTitle: Type.Optional(Type.String()),
    initialUserMessage: Type.Optional(Type.String()),
    reloadSkills: Type.Optional(Type.Boolean()),
    ...WATCH_FIELDS,
  }),
);

function validOutput(output: unknown): output is Type.Static<typeof HOOK_OUTPUT_SCHEMA> {
  if (!HOOK_OUTPUT_VALIDATOR.Check(output)) {
    return false;
  }

  const specific = output.hookSpecificOutput;
  if (specific === undefined) {
    return true;
  }

  switch (specific.hookEventName) {
    case "PreModelSwitch":
      return MODEL_SWITCH_VALIDATOR.Check(specific);
    case "PreSkillShellCommand":
    case "PreToolUse":
      return PERMISSION_VALIDATOR.Check(specific);
    case "PermissionRequest":
      return REQUEST_VALIDATOR.Check(specific);
    case "PostToolUse":
      return POST_TOOL_VALIDATOR.Check(specific);
    case "UserPromptSubmit":
      return PROMPT_VALIDATOR.Check(specific);
    case "UserPromptExpansion":
      return EXPANSION_VALIDATOR.Check(specific);
    case "FileChanged":
      return FILE_VALIDATOR.Check(specific);
    case "SessionStart":
      return START_VALIDATOR.Check(specific);
    case "WorktreeCreate":
      return WORKTREE_VALIDATOR.Check(specific);
    default:
      return OUTPUT_EVENTS.has(specific.hookEventName);
  }
}

/** Checks a parsed answer before a hook can supply a decision or context. */
export function hookOutputStatus(
  output: object,
  event: BucketAEvent,
): "usable" | "invalid" | "wrong-event" | "none" {
  if (!validOutput(output)) {
    return "invalid";
  }

  if (
    output.hookSpecificOutput !== undefined &&
    output.hookSpecificOutput.hookEventName !== event &&
    !(event === "PreSkillShellCommand" && output.hookSpecificOutput.hookEventName === "PreToolUse")
  ) {
    return "wrong-event";
  }

  const fields = Object.keys(output);
  const decides = fields.some(
    (field) => field !== "reason" && Object.hasOwn(HOOK_OUTPUT_SCHEMA.properties, field),
  );
  return decides || fields.length === 0 ? "usable" : "none";
}

/** A line with a valid answer field prevents reading JSON lines as plain text. */
export function isHookAnswerLine(line: unknown): boolean {
  return (
    (validOutput(line) &&
      Object.keys(line).some((field) => Object.hasOwn(HOOK_OUTPUT_SCHEMA.properties, field))) ||
    (typeof line === "object" && line !== null && "async" in line && line.async === true)
  );
}
