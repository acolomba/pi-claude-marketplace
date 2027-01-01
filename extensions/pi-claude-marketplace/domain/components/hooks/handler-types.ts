// domain/components/hooks/handler-types.ts
//
// HTYP-01, D-RG1-02: the closed table of the hook handler types that Claude
// Code runs on each admitted event, and the types that this extension runs.
// `docs/research/claude-hook-handler-types.md` holds the upstream evidence.
//
// A handler has one of three results. Claude Code and this extension both run
// its type on the event: it runs. Claude Code runs the type on the event and
// this extension does not run it yet: it is dropped and the plugin needs
// `--partial`. Claude Code does not run the type on the event: the hook never
// runs here either, and the plugin stays installable. A type that is none of
// Claude Code's types is dropped as a type this extension does not run yet.
//
// When the extension starts to run a type, the type joins
// `RUNNABLE_HANDLER_TYPES` and the hook handler router, and no other module
// gains a branch for it.

import type { BucketAEvent } from "../hook-events.ts";

const CLAUDE_HANDLER_TYPES = ["command", "http", "mcp_tool", "prompt", "agent"] as const;

/** A hook handler type that Claude Code knows. */
export type ClaudeHandlerType = (typeof CLAUDE_HANDLER_TYPES)[number];

const EVERY_TYPE: readonly ClaudeHandlerType[] = CLAUDE_HANDLER_TYPES;
const NO_MODEL_TYPES: readonly ClaudeHandlerType[] = ["command", "http", "mcp_tool"];

const EVENT_HANDLER_TYPES: Readonly<Record<BucketAEvent, readonly ClaudeHandlerType[]>> = {
  SessionStart: ["command", "mcp_tool"],
  UserPromptSubmit: EVERY_TYPE,
  PreToolUse: EVERY_TYPE,
  PostToolUse: EVERY_TYPE,
  PostToolUseFailure: EVERY_TYPE,
  PreCompact: NO_MODEL_TYPES,
  PostCompact: NO_MODEL_TYPES,
  SessionEnd: NO_MODEL_TYPES,
  Stop: EVERY_TYPE,
  StopFailure: NO_MODEL_TYPES,
  UserPromptExpansion: EVERY_TYPE,
  PreModelSwitch: NO_MODEL_TYPES,
  PostModelSwitch: NO_MODEL_TYPES,
  WorktreeCreate: NO_MODEL_TYPES,
  SubagentStart: NO_MODEL_TYPES,
  SubagentStop: EVERY_TYPE,
  Notification: NO_MODEL_TYPES,
};

/** The handler types that this extension runs (HTYP-01). */
export const RUNNABLE_HANDLER_TYPES = [
  "command",
  "http",
  "mcp_tool",
  "prompt",
  "agent",
] as const satisfies readonly ClaudeHandlerType[];

/** A hook handler type that this extension runs. */
export type RunnableHandlerType = (typeof RUNNABLE_HANDLER_TYPES)[number];

// D-RG13-04: no session runs an agent check on SubagentStop. A child runs no
// agent check (D-FCH-05), and the main session sees a child that has already
// ended.
function isRunnable(event: BucketAEvent, type: ClaudeHandlerType): boolean {
  const runnable: readonly ClaudeHandlerType[] = RUNNABLE_HANDLER_TYPES;
  return runnable.includes(type) && !(event === "SubagentStop" && type === "agent");
}

function isClaudeHandlerType(type: string): type is ClaudeHandlerType {
  const known: readonly string[] = CLAUDE_HANDLER_TYPES;
  return known.includes(type);
}

// A record, so the compiler asks for an answer when a type joins the table.
const SERVER_CALLS: Readonly<Record<ClaudeHandlerType, boolean>> = {
  command: false,
  http: true,
  mcp_tool: true,
  prompt: false,
  agent: false,
};

/**
 * D-RG14-05: whether a hook of `type` calls a server that can be remote. An
 * MCP tool counts, because pi-mcp-adapter connects a server when the hook
 * calls it. A session that had no turn and a restored model leave these hooks
 * out, so that they stay offline (NFR-5). A prompt or agent hook calls a model
 * instead, and Claude Code runs neither type at those two moments.
 */
export function usesNetwork(type: string): boolean {
  return isClaudeHandlerType(type) && SERVER_CALLS[type];
}

/**
 * The result of a handler of `type` on `event`: `runs`, `not-yet` when Claude
 * Code runs it and this extension does not, `type-mismatch` when Claude
 * Code does not run it on the event, and `unknown-type` when `type` is none of
 * Claude Code's types.
 */
export function classifyHandler(
  event: BucketAEvent,
  type: string,
): "runs" | "not-yet" | "type-mismatch" | "unknown-type" {
  if (!isClaudeHandlerType(type)) {
    return "unknown-type";
  }

  if (!EVENT_HANDLER_TYPES[event].includes(type)) {
    return "type-mismatch";
  }

  return isRunnable(event, type) ? "runs" : "not-yet";
}
