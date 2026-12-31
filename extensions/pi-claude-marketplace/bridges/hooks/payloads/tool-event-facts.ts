// bridges/hooks/payloads/tool-event-facts.ts
//
// The facts the dispatcher measures about a tool call and adds to the event
// the hooks read, and their stdin members (D-PG6-06, D-PG6-07).

import type { ToolResultEvent } from "../../../platform/pi-api.ts";

/**
 * The MCP server of a tool, as Claude Code names it: its config key and where
 * it came from. The bridge names only a plugin's server (D-PG6-07).
 */
export interface HookMcpServer {
  readonly name: string;
  readonly source: "plugin";
}

/** The facts of one tool call that Pi's event does not carry. */
export interface HookToolFacts {
  /** The whole milliseconds the call ran, without its PreToolUse hooks (D-PG6-06). */
  readonly hookDurationMs?: number;
  /** The plugin MCP server of the call's tool (D-PG6-07). */
  readonly hookMcpServer?: HookMcpServer;
  /**
   * D-RG4-02: set when the call of pi-subagents' own tool starts one child,
   * so the hooks see Claude Code's `Agent` call: `single` for a `subagent`
   * call, `launch` for the `subagent_launch` call that approves one child of
   * a workflow. It adds no stdin member.
   */
  readonly hookAgentCall?: "single" | "launch";
  /** The verified native call behind a translated hook input (D-CPL6-06). */
  readonly hookEquivalentCall?: { readonly piName: string; readonly skillName?: string };
  /** Final request usage and the models the child switched between. */
  readonly hookAgentMetrics?: Readonly<Record<string, unknown>>;
  /** HMAT-01: the id of the call's foreground child, from its session header. */
  readonly hookAgentId?: string;
  /** HMAT-01: the milliseconds the child ran, from its last progress update. */
  readonly hookAgentDurationMs?: number;
  /** HMAT-01: the tool calls the child made, from its last progress update. */
  readonly hookAgentToolCount?: number;
}

/**
 * Returns `event` itself when `facts` sets nothing, and otherwise a shallow
 * copy with the facts that shares the event's input and content.
 */
export function withToolFacts<T extends object>(event: T, facts: HookToolFacts): T {
  return Object.keys(facts).length === 0 ? event : { ...event, ...facts };
}

/** The stdin members of the facts `event` carries; a fact it lacks adds no member. */
export function toolFactFields(event: HookToolFacts): {
  readonly duration_ms?: number;
  readonly mcp_server?: HookMcpServer;
} {
  return {
    ...(event.hookDurationMs === undefined ? {} : { duration_ms: event.hookDurationMs }),
    ...(event.hookMcpServer === undefined ? {} : { mcp_server: event.hookMcpServer }),
  };
}

/** A Skill hook on a staged read still receives and replaces a file result. */
export function fileResultEvent(event: ToolResultEvent & HookToolFacts): ToolResultEvent {
  return event.hookEquivalentCall?.piName === "read" ? { ...event, toolName: "read" } : event;
}
