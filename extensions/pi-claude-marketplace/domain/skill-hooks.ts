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

/** D-RG10-03: per-plugin limits from Claude Code's hooks documentation. */
export const SKILL_HOOK_LIMITS = Object.freeze({ hooks: 1024, matcherCharacters: 16384 });

function isMapping(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Counts raw declarations, including known events that never run from a skill. */
export function skillHookCounts(value: unknown): {
  readonly hooks: number;
  readonly matcherCharacters: number;
} {
  let hooks = 0;
  let matcherCharacters = 0;
  if (!isMapping(value)) {
    return { hooks, matcherCharacters };
  }

  for (const [event, groups] of Object.entries(value)) {
    if (!isClaudeHookEvent(event) || !Array.isArray(groups)) {
      continue;
    }

    for (const group of groups) {
      if (!isMapping(group) || !Object.hasOwn(group, "hooks") || !Array.isArray(group.hooks)) {
        continue;
      }

      hooks += group.hooks.length;
      if (Object.hasOwn(group, "matcher") && typeof group.matcher === "string") {
        matcherCharacters += group.matcher.length * group.hooks.length;
      }
    }
  }

  return { hooks, matcherCharacters };
}

// D-RG10-03: Claude Code registers these events from a skill and never runs
// them.
const NEVER_RUN_FROM_A_SKILL: ReadonlySet<string> = new Set([
  "SessionStart",
  "SubagentStart",
  "SubagentStop",
  "Notification",
]);

/** D-RG10-04: unknown names need quoting in the install warning. */
export function skillHookEventClass(name: string): "runs" | "never-runs" | "unknown" {
  if (!isClaudeHookEvent(name)) {
    return "unknown";
  }

  return NEVER_RUN_FROM_A_SKILL.has(name) ? "never-runs" : "runs";
}

/** Filters event maps and leaves other values for the parser to diagnose. */
export function runnableSkillHooks(value: unknown): unknown {
  return isMapping(value)
    ? Object.fromEntries(
        Object.entries(value).filter(([name]) => skillHookEventClass(name) === "runs"),
      )
    : value;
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
  return parseHooksConfigValue(runnableSkillHooks(value), "inline", ctx, compileIf);
}
