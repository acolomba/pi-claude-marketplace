// domain/components/hook-tool-names.ts
//
// TOOL-01 bidirectional Claude <-> Pi tool-name map and the derived
// `PiToolName` literal union. This module is the
// source of truth the matcher parser reads at parse time to translate
// Claude-form matcher tokens (`Edit`, `Bash`, `Glob`, ...) into the
// Pi-form `event.toolName` literals (`edit`, `bash`, `find`, ...) the
// dispatcher compares against, and the inverse map future payload
// translators will read at dispatch time to translate Pi-form events
// back into Claude-form `tool_name` fields.
//
// D-58-04: the file lives at `domain/components/hook-tool-names.ts`
// (NOT at `bridges/hooks/tool-names.ts`) because the table is a
// domain-tier static contract -- pure data, no I/O, no bridge wiring.
//
// D-58-04: the LOAD-BEARING compile-time gate is
// `PI_TO_CLAUDE_TOOL_NAMES satisfies Record<PiToolName, string>` where
// `PiToolName = Exclude<ToolCallEvent["toolName"], string>` drops the
// `CustomToolCallEvent` open-ended `string` arm and leaves only the
// eight literal Pi tool names. Adding a ninth Pi tool literal to the
// peer-dep `@earendil-works/pi-coding-agent` `ToolCallEvent` union
// without adding a matching entry here red-fails `npm run typecheck`.
//
// D-58-05: the `find <-> Glob` mapping is locked. Installed Pi `find`
// searches with glob patterns, so both tools name a glob-pattern file-finder.
//
// The reverse map `CLAUDE_TO_PI_TOOL_NAMES` is hand-written rather than
// computed from `PI_TO_CLAUDE_TOOL_NAMES`. A computed reverse would
// erase its literal key and value information.

import type { ToolCallEvent } from "../../platform/pi-api.ts";

/**
 * The eight Pi-form tool-name literals, derived from the peer-dep
 * `ToolCallEvent` discriminated union by filtering out the
 * `CustomToolCallEvent` arm (the one whose `toolName` is the open-ended
 * `string` type). The literal arms (`bash` | `powershell` | `read` |
 * `edit` | `write` | `grep` | `find` | `ls`) remain.
 *
 * D-58-04: a naive `Exclude<ToolCallEvent["toolName"], string>` would
 * evaluate to `never` because a union `"bash" | ... | string` collapses
 * to `string` at the property-access step. Walking the union arms via
 * `T extends { toolName: infer N }` with `string extends N` filtering
 * the `CustomToolCallEvent` arm preserves the literal `toolName` fields
 * on the eight specific arms.
 */
export type PiToolName = ToolCallEvent extends infer Event
  ? Event extends { toolName: infer Name }
    ? string extends Name
      ? never
      : Name
    : never
  : never;

/**
 * Claude-form spelling of every Pi tool literal. Keys are the eight
 * lowercase Pi tool names; values are the Claude-form PascalCase /
 * uppercase spellings used in `hooks/hooks.json` matcher tokens and
 * Claude tool_call payloads.
 *
 * D-58-05: installed Pi `find` matches glob patterns, as Claude `Glob`
 * does. The table maps the two names so Glob matchers reach Pi events.
 *
 * `powershell -> PowerShell` is an exact match: Claude Code's own
 * permission-rule prefix vocabulary already names `PowerShell`
 * alongside `Bash` (see 61-DISCUSSION-LOG.md).
 *
 * The `satisfies Record<PiToolName, string>` annotation is the
 * load-bearing compile-time exhaustiveness gate -- removing any of the
 * eight entries red-fails `npm run typecheck`.
 */
const PI_TO_CLAUDE_TOOL_NAMES = {
  bash: "Bash",
  powershell: "PowerShell",
  read: "Read",
  edit: "Edit",
  write: "Write",
  grep: "Grep",
  // D-58-05: Pi `find` matches glob patterns.
  find: "Glob",
  ls: "LS",
} as const satisfies Record<PiToolName, string>;

/** Claude names whose operation or source must be checked on each call. */
export const EQUIVALENT_TOOL_NAMES: ReadonlySet<string> = new Set([
  "ToolSearch",
  "Workflow",
  "ListMcpResourcesTool",
  "ReadMcpResourceTool",
  "Skill",
  "TaskStop",
  "SendMessage",
  "CronCreate",
  "CronDelete",
  "CronList",
]);

const PI_TO_CLAUDE_TOOL_NAME_LOOKUP: ReadonlyMap<string, string> = new Map(
  Object.entries(PI_TO_CLAUDE_TOOL_NAMES),
);

/**
 * Inverse of `PI_TO_CLAUDE_TOOL_NAMES`. Keys are the eight Claude-form
 * tool names; values are the corresponding Pi-form literals.
 *
 * Hand-written rather than computed from the forward map so its keys
 * and values retain their literal types.
 */
export const CLAUDE_TO_PI_TOOL_NAMES = {
  Bash: "bash",
  PowerShell: "powershell",
  Read: "read",
  Edit: "edit",
  Write: "write",
  Grep: "grep",
  // D-58-05: Pi `find` matches glob patterns.
  Glob: "find",
  LS: "ls",
} as const satisfies Record<string, PiToolName>;

/**
 * One-way Pi-form -> Claude-form tool-name translation used by the three
 * tool-event payload translators (PreToolUse / PostToolUse /
 * PostToolUseFailure). For the eight literal Pi tool names (`bash`,
 * `powershell`, `read`, `edit`, `write`, `grep`, `find`, `ls`) returns the locked
 * Claude-form spelling from `PI_TO_CLAUDE_TOOL_NAMES`; for any other
 * string returns the input unchanged.
 *
 * D-60-04 / PAYL-01: the three tool translators share one tested call
 * site so the per-translator unit tests do not duplicate the lookup-vs-
 * passthrough decision matrix; TOOL-01 reuse stays anchored at this
 * single helper.
 *
 * The string passthrough arm is the `CustomToolCallEvent` path -- Pi's
 * `ToolCallEvent` union has one open-ended `CustomToolCallEvent { toolName:
 * string }` arm (e.g. `mcp__server__tool`); the `??` fallback emits the
 * supplied tool-name verbatim so MCP-form tool calls flow through Claude's
 * `tool_name` field unchanged.
 *
 * NOTE: this is one-directional. The reverse direction (Claude -> Pi)
 * lives at `CLAUDE_TO_PI_TOOL_NAMES` for the matcher parser; an already-
 * capitalised input here (`"Bash"`) falls through the passthrough arm
 * unchanged rather than round-tripping.
 */
export function mapPiToClaudeToolName(name: string): string {
  return PI_TO_CLAUDE_TOOL_NAME_LOOKUP.get(name) ?? name;
}
