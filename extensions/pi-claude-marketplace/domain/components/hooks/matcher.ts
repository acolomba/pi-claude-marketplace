import { hookDebugLog } from "../../../shared/debug-log.ts";
import {
  CLAUDE_TO_PI_TOOL_NAMES,
  EQUIVALENT_TOOL_NAMES,
  type PiToolName,
} from "../hook-tool-names.ts";

import { AGENT_TOOL_NAME } from "./agent-call.ts";

import type { BucketAEvent } from "../hook-events.ts";

const SAFE_MATCHER_CHARS = /^[A-Za-z0-9_ ,|-]+$/;
const FILE_MATCHER_CHARS = /^[\w|]+$/;
const MCP_SEGMENT = /^[A-Za-z0-9_-]+$/;
const CLAUDE_TO_PI_TOOL_NAME_LOOKUP: ReadonlyMap<string, PiToolName> = new Map(
  Object.entries(CLAUDE_TO_PI_TOOL_NAMES),
);

/**
 * A parsed matcher ready for support checks and runtime dispatch. A tool
 * matcher never holds `name-set`, and a name matcher never holds `tool-set`
 * or `unmapped`.
 */
export type ParsedMatcher =
  | { kind: "match-all" }
  | { kind: "tool-set"; toolNames: ReadonlySet<string> }
  | { kind: "name-set"; names: ReadonlySet<string> }
  | { kind: "regex"; pattern: RegExp }
  | { kind: "invalid-pattern" }
  | { kind: "unmapped"; token: string };

type PatternMatcher = Extract<ParsedMatcher, { kind: "match-all" | "regex" | "invalid-pattern" }>;

function isMcpLiteral(raw: string): boolean {
  if (!raw.startsWith("mcp__")) {
    return false;
  }

  const body = raw.slice("mcp__".length);
  const separatorIndex = body.lastIndexOf("__");
  if (separatorIndex <= 0 || separatorIndex >= body.length - 2) {
    return false;
  }

  return (
    MCP_SEGMENT.test(body.slice(0, separatorIndex)) &&
    MCP_SEGMENT.test(body.slice(separatorIndex + 2))
  );
}

/** D-RG4-01: the two names a matcher may give the tool that starts one subagent. */
export const AGENT_MATCHER_NAMES: readonly string[] = [AGENT_TOOL_NAME, "Task"];

/**
 * Classifies a bare hook condition or an exact-list member after separators and surrounding spaces
 * have been removed. `Agent` and `Task` become the `Agent` literal, which
 * dispatch compares only with a call the source proof made an Agent call.
 */
export function classifyAlternative(
  token: string,
): { readonly kind: "tool"; readonly toolName: string } | { readonly kind: "discarded" } {
  if (AGENT_MATCHER_NAMES.includes(token)) {
    return { kind: "tool", toolName: AGENT_TOOL_NAME };
  }

  if (EQUIVALENT_TOOL_NAMES.has(token)) {
    return { kind: "tool", toolName: token };
  }

  const piTool = CLAUDE_TO_PI_TOOL_NAME_LOOKUP.get(token === "MultiEdit" ? "Edit" : token);
  if (piTool !== undefined) {
    return { kind: "tool", toolName: piTool };
  }

  return isMcpLiteral(token) ? { kind: "tool", toolName: token } : { kind: "discarded" };
}

/**
 * The match-all and pattern states of a whole matcher, before an exact list
 * is split. A text outside the safe characters is a JavaScript RegExp without
 * flags or anchors. An invalid regex has a distinct state so admission can
 * drop only its group. An exact list gives `undefined`.
 */
function parsePattern(
  raw: string,
  listCharacters = SAFE_MATCHER_CHARS,
): PatternMatcher | undefined {
  if (raw === "" || raw === "*") {
    return { kind: "match-all" };
  }

  if (listCharacters.test(raw)) {
    return undefined;
  }

  try {
    return { kind: "regex", pattern: new RegExp(raw) };
  } catch {
    return { kind: "invalid-pattern" };
  }
}

/** The members of an exact list, split on `|` or `,`, trimmed, empty ones dropped. */
export function exactListMembers(raw: string): string[] {
  return raw
    .split(/[|,]/)
    .map((token) => token.trim())
    .filter((token) => token !== "");
}

/**
 * Parses a whole tool matcher before splitting exact-list alternatives, each
 * of which maps to a Pi tool name.
 */
export function parseMatcher(raw: string): ParsedMatcher {
  const pattern = parsePattern(raw);
  if (pattern !== undefined) {
    return pattern;
  }

  const toolNames = new Set<string>();
  let firstDiscarded = "";
  for (const token of exactListMembers(raw)) {
    const alternative = classifyAlternative(token);
    switch (alternative.kind) {
      case "tool":
        toolNames.add(alternative.toolName);
        break;
      case "discarded":
        hookDebugLog(
          `parseMatcher: alternative "${token}" in "${raw}" has no Pi tool mapping; discarding`,
        );
        if (firstDiscarded.length === 0) {
          firstDiscarded = token;
        }

        break;
    }
  }

  if (toolNames.size === 0 && firstDiscarded !== "") {
    return { kind: "unmapped", token: firstDiscarded };
  }

  return { kind: "tool-set", toolNames };
}

/**
 * Parses names without translating them to Pi tool names (D-PG6-19).
 * For FileChanged, a hyphen, space or comma makes the matcher a regular
 * expression. The watcher reads its literal targets from the original text.
 */
export function parseNameMatcher(raw: string, event?: BucketAEvent): ParsedMatcher {
  const listCharacters = event === "FileChanged" ? FILE_MATCHER_CHARS : SAFE_MATCHER_CHARS;
  return (
    parsePattern(raw, listCharacters) ?? { kind: "name-set", names: new Set(exactListMembers(raw)) }
  );
}

/**
 * D-PG6-19 / D-PG2-10 / D-RG3-01: a name matcher selects a name, such as a
 * command name, a canonical model name, an agent type, or a notification
 * type: an exact-list member equals it, a regular expression is
 * tested against it unanchored and case-sensitive, and an empty matcher or
 * `*` selects every name.
 */
export function matcherFiresOnCommandName(matcher: ParsedMatcher, commandName: string): boolean {
  switch (matcher.kind) {
    case "match-all":
      return true;
    case "name-set":
      return matcher.names.has(commandName);
    case "regex":
      return matcher.pattern.test(commandName);
    case "tool-set":
    case "invalid-pattern":
    case "unmapped":
      return false;
  }
}
