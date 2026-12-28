// bridges/hooks/unchecked-calls.ts
//
// The notice about a call to an MCP server that no `PreToolUse` hook checked just
// before the server got it (D-PO5-04). pi-mcp-adapter asks other extensions about each
// call, and the hooks run on that request. Another extension can answer the request
// first or lock it, and a release of the adapter can change its form. The call then goes
// on, as it does in Pi without this extension, and the user reads what to do. The
// notice names the server and holds no argument and no text of a hook. It shows
// once for each server in a load of the extension, and once for an unknown form.

import { CLAUDE_TO_PI_TOOL_NAMES } from "../../domain/components/hook-tool-names.ts";
import {
  claudeToolName,
  MCP_TOOL_PREFIX,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { AGENT_MATCHER_NAMES } from "../../domain/components/hooks/matcher.ts";

import type { ParsedMatcher } from "../../domain/components/hooks.ts";
import type { McpUncheckedCall } from "../../platform/mcp-approval.ts";
import type { RoutingEntry } from "./routing-state.ts";

const UNREADABLE_NOTICE =
  "pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a " +
  "PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update " +
  "pi-claude-marketplace and pi-mcp-adapter, then run /reload.";

function answeredNotice(server: string): string {
  return (
    `A PreToolUse hook did not run for a call to the MCP server "${server}", because another ` +
    "Pi extension answered or locked the approval request of pi-mcp-adapter. The hook did not " +
    "stop the call. Remove that extension, or load it after pi-claude-marketplace, then run /reload."
  );
}

// Claude Code's names of its own tools, and names that hooks for it use for the same tools.
// Most of them have no tool in Pi. A name such as `ListAgents`, `SendMessage`, or
// `ToolSearch` is left out, because MCP tools often start with the same word, and so are
// the names of the tools about MCP servers.
const CLAUDE_TOOL_NAMES = [
  ...Object.keys(CLAUDE_TO_PI_TOOL_NAMES),
  ...AGENT_MATCHER_NAMES,
  "ApplyPatch",
  "AskUserQuestion",
  "BashOutput",
  "CronCreate",
  "CronDelete",
  "CronList",
  "EnterPlanMode",
  "EnterWorktree",
  "ExitPlanMode",
  "ExitWorktree",
  "KillShell",
  "LSP",
  "Monitor",
  "MultiEdit",
  "NotebookEdit",
  "REPL",
  "Skill",
  "SlashCommand",
  "TaskCreate",
  "TaskGet",
  "TaskList",
  "TaskOutput",
  "TaskStop",
  "TaskUpdate",
  "TodoWrite",
  "WebFetch",
  "WebSearch",
  "Workflow",
];

// Whether each word that the pattern `source` writes is a part of the name of a tool of
// Claude Code itself, and one of them starts such a name. A word such as `Create` alone
// can be for an MCP tool too. A set of characters and an escape are no word.
function writesOwnToolsOnly(source: string): boolean {
  const words = source.replaceAll(/\\.|\[[^[\]]*\]/g, " ").match(/[a-z]+/gi) ?? [];
  return (
    words.every((word) => CLAUDE_TOOL_NAMES.some((name) => name.includes(word))) &&
    words.some((word) => CLAUDE_TOOL_NAMES.some((name) => name.startsWith(word)))
  );
}

// Whether `matcher` can name an MCP tool whose name starts with `prefix`. Nothing tells
// the names of all these tools, so a pattern counts unless it shows that it is about
// Claude Code's own tools only.
function canNameTool(matcher: ParsedMatcher, prefix: string): boolean {
  switch (matcher.kind) {
    case "match-all":
      return true;
    case "tool-set":
      return [...matcher.toolNames].some((name) => name.startsWith(prefix));
    case "regex":
      return !writesOwnToolsOnly(matcher.pattern.source) || matcher.pattern.test(`${prefix}tool`);
    case "name-set":
    case "invalid-pattern":
    case "unmapped":
      return false;
  }
}

// Whether the `if` of a hook lets it run for an MCP tool.
function canRunForMcpTool({ ifPredicate }: RoutingEntry): boolean {
  return (
    ifPredicate.kind === "match-all" ||
    ifPredicate.kind === "mcp-literal" ||
    ifPredicate.kind === "mcp-server-prefix"
  );
}

/** What the notice about an unchecked call depends on. */
export interface UncheckedCallFacts {
  /** The `PreToolUse` hooks. */
  readonly hooks: readonly RoutingEntry[];
  /** Claude Code's name of the server with a key. */
  readonly claudeServerName: (key: string) => string;
  /** The name that the user knows a server by, for its key. */
  readonly nameOf: (key: string) => string;
}

/** A notice, and the key by which it shows once in a load. */
export interface UncheckedCallNotice {
  readonly text: string;
  readonly startFailureKey: string;
}

/**
 * The notice about `call`. There is none when the request is unreadable and no hook can
 * be one for a tool of its server, or of any MCP server when it does not give one.
 */
export function uncheckedCallNotice(
  { cause, server }: McpUncheckedCall,
  { hooks, claudeServerName, nameOf }: UncheckedCallFacts,
): UncheckedCallNotice | undefined {
  if (cause === "answered") {
    return { text: answeredNotice(nameOf(server)), startFailureKey: `mcp-unchecked:${server}` };
  }

  const prefix =
    server === undefined ? MCP_TOOL_PREFIX : claudeToolName(claudeServerName(server), "");
  return hooks.some((hook) => canRunForMcpTool(hook) && canNameTool(hook.matcher, prefix))
    ? { text: UNREADABLE_NOTICE, startFailureKey: "mcp-unchecked" }
    : undefined;
}
