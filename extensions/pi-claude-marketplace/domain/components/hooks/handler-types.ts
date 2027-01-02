// domain/components/hooks/handler-types.ts
//
// HTYP-01, D-RG1-02: the closed table of the hook handler types that Claude
// Code runs on each admitted event, and the types that this extension runs.
// `docs/research/claude-hook-handler-types.md` holds the upstream evidence.
//
// A type mismatch leaves the plugin installable. An unknown type needs
// `--partial` because the extension cannot run it.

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
  PostToolBatch: EVERY_TYPE,
  Interrupt: NO_MODEL_TYPES,
  PermissionRequest: [...NO_MODEL_TYPES, "prompt"],
  Notification: NO_MODEL_TYPES,
  FileChanged: NO_MODEL_TYPES,
  InstructionsLoaded: NO_MODEL_TYPES,
  PreSkillShellCommand: NO_MODEL_TYPES,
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
 * Checks whether Claude Code runs the handler type on this event.
 */
export function classifyHandler(
  event: BucketAEvent,
  type: string,
): "runs" | "type-mismatch" | "unknown-type" {
  if (!isClaudeHandlerType(type)) {
    return "unknown-type";
  }

  if (!EVENT_HANDLER_TYPES[event].includes(type)) {
    return "type-mismatch";
  }

  return "runs";
}
