// bridges/hooks/unchecked-calls.ts
//
// The notice about a call to a server in memory that no `PreToolUse` hook checked just
// before the server got it (D-PO5-04). pi-mcp-adapter asks other extensions about each
// call, and the hooks run on that request. Another extension can answer the request
// first or lock it, and a release of the adapter can change its form. The call then goes
// on, as it does in Pi without this extension, and the user reads what to do. The
// notice names the server and holds no argument and no text of a hook. It shows
// once for each server in a load of the extension, and once for an unknown form.

import { CLAUDE_TO_PI_TOOL_NAMES } from "../../domain/components/hook-tool-names.ts";
import {
  MCP_TOOL_PREFIX,
  memoryServerPrefix,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";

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

const NATIVE_TOOL_NAMES = Object.keys(CLAUDE_TO_PI_TOOL_NAMES);

// Whether `matcher` can name a tool of one of the servers whose tools have the prefixes
// `prefixes`. Nothing tells the names of all their tools, so a pattern counts unless
// it shows that it is about Pi's native tools only.
function canNameTool(matcher: ParsedMatcher, prefixes: readonly string[]): boolean {
  switch (matcher.kind) {
    case "match-all":
      return true;
    case "tool-set":
      return [...matcher.toolNames].some((name) =>
        prefixes.some((prefix) => name.startsWith(prefix)),
      );
    case "regex": {
      const { pattern } = matcher;
      return (
        pattern.source.includes(MCP_TOOL_PREFIX) ||
        !NATIVE_TOOL_NAMES.some((name) => pattern.test(name)) ||
        prefixes.some((prefix) => pattern.test(`${prefix}tool`))
      );
    }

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
  /** The keys of the servers in memory. */
  readonly memoryServers: ReadonlySet<string>;
  /** The name that the user knows a server by, for its key. */
  readonly nameOf: (key: string) => string;
}

/** A notice, and the key by which it shows once in a load. */
export interface UncheckedCallNotice {
  readonly text: string;
  readonly startFailureKey: string;
}

/**
 * The notice about `call`. There is none when the request is unreadable and it names a
 * server that is not in memory, or no hook can be one for a tool of such a server.
 */
export function uncheckedCallNotice(
  { cause, server }: McpUncheckedCall,
  { hooks, memoryServers, nameOf }: UncheckedCallFacts,
): UncheckedCallNotice | undefined {
  if (cause === "answered") {
    return { text: answeredNotice(nameOf(server)), startFailureKey: `mcp-unchecked:${server}` };
  }

  const servers = server === undefined ? [...memoryServers] : [server];
  const prefixes = servers.filter((key) => memoryServers.has(key)).map(memoryServerPrefix);
  return prefixes.length > 0 &&
    hooks.some((hook) => canRunForMcpTool(hook) && canNameTool(hook.matcher, prefixes))
    ? { text: UNREADABLE_NOTICE, startFailureKey: "mcp-unchecked" }
    : undefined;
}
