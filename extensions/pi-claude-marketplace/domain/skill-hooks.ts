// domain/skill-hooks.ts
//
// The reader of a plugin skill's `hooks` frontmatter value. The value is an
// event map, as an inline `hooks` value of a plugin is (D-RG10-03).

import { isClaudeHookEvent } from "./components/hooks/claude-hook-events.ts";
import {
  parseHooksConfigValue,
  type CompileIfCallback,
  type HookConfigParseResult,
  type ResolveHookIfContext,
} from "./components/hooks.ts";

// D-RG10-03: Claude Code registers these events from a skill and never runs
// them.
const NEVER_RUN_FROM_A_SKILL: ReadonlySet<string> = new Set([
  "SessionStart",
  "SubagentStart",
  "SubagentStop",
  "Notification",
]);

function runsFromASkill(event: string): boolean {
  return isClaudeHookEvent(event) && !NEVER_RUN_FROM_A_SKILL.has(event);
}

/**
 * Reads a skill's raw `hooks` value as a hooks config. A mapping keeps only
 * the events that run from a skill: an event that Claude Code does not know
 * drops its entry (D-RG10-04), and the four that a skill never runs drop too
 * (D-RG10-03). Any other value goes to the parser as it is, which refuses it
 * with the reason of an inline value. The parser's partition then drops what
 * this extension cannot run (D-RG10-05).
 */
export function readSkillHooks<P>(
  value: unknown,
  ctx: ResolveHookIfContext,
  compileIf: CompileIfCallback<P>,
): HookConfigParseResult<P> {
  const runnable =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).filter(([event]) => runsFromASkill(event)))
      : value;

  return parseHooksConfigValue(runnable, "inline", ctx, compileIf);
}
