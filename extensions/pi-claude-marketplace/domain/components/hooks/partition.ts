import {
  BUCKET_A_EVENTS,
  closedSetMatcherValues,
  NON_TOOL_EVENT_CLOSED_SETS,
  NON_TOOL_EVENT_FIELDS,
  TOOL_EVENTS,
  type BucketAEvent,
  type ToolEvent,
} from "../hook-events.ts";

import { classifyHandler, type ClaudeHandlerType } from "./handler-types.ts";
import { parseMatcher, parseNameMatcher } from "./matcher.ts";

import type { HookHandlerEntry, HooksConfig } from "./schema.ts";

export type DroppedHook =
  | { kind: "event"; event: string }
  | {
      kind: "group";
      event: BucketAEvent;
      matcher: string;
      cond: "regex" | "unmapped-tool" | "no-matcher-support" | "closed-set";
    }
  | { kind: "handler"; event: BucketAEvent; matcher: string; handlerType: string };

/** A handler whose type Claude Code does not run on its event (D-RG1-02). */
export interface MismatchedHook {
  readonly event: BucketAEvent;
  readonly matcher: string;
  readonly handlerType: ClaudeHandlerType;
}

export interface HooksPartition {
  readonly supported: HooksConfig;
  readonly dropped: readonly DroppedHook[];
  readonly mismatched: readonly MismatchedHook[];
}

type MatcherCondition = Extract<DroppedHook, { kind: "group" }>["cond"];

const BUCKET_A_MEMBERS = new Set<string>(BUCKET_A_EVENTS);
const TOOL_EVENT_MEMBERS = new Set<string>(TOOL_EVENTS);

function toolMatcherCondition(rawMatcher: string): MatcherCondition | null {
  const matcher = parseMatcher(rawMatcher);
  if (matcher.kind === "invalid-pattern") {
    return "regex";
  }

  if (matcher.kind === "unmapped") {
    return "unmapped-tool";
  }

  return null;
}

function nonToolMatcherCondition(
  event: Exclude<BucketAEvent, ToolEvent>,
  rawMatcher: string,
): MatcherCondition | null {
  // D-PG6-19: a command name has no closed set; only an invalid pattern drops.
  if (event === "UserPromptExpansion") {
    return parseNameMatcher(rawMatcher).kind === "invalid-pattern" ? "regex" : null;
  }

  if (NON_TOOL_EVENT_FIELDS[event] === null) {
    return null;
  }

  // D-BG-302, CLOSEDLIST-01: a list is kept when one listed value is in the set.
  const closedSet = NON_TOOL_EVENT_CLOSED_SETS[event as keyof typeof NON_TOOL_EVENT_CLOSED_SETS];
  return closedSetMatcherValues(event, rawMatcher).some((value) => closedSet.has(value))
    ? null
    : "closed-set";
}

function matcherCondition(event: BucketAEvent, rawMatcher: string): MatcherCondition | null {
  if (TOOL_EVENT_MEMBERS.has(event)) {
    return toolMatcherCondition(rawMatcher);
  }

  if (rawMatcher === "" || rawMatcher === "*") {
    return null;
  }

  return nonToolMatcherCondition(event as Exclude<BucketAEvent, ToolEvent>, rawMatcher);
}

function partitionHandlers(
  event: BucketAEvent,
  matcher: string,
  group: HooksConfig[string][number],
  dropped: DroppedHook[],
  mismatched: MismatchedHook[],
): HooksConfig[string][number] | undefined {
  const supportedHandlers: HookHandlerEntry[] = [];
  for (const handler of group.hooks) {
    const admission = classifyHandler(event, handler.type);
    if (admission === "runs") {
      supportedHandlers.push(handler);
    } else if (admission === "type-mismatch") {
      // classifyHandler answers type-mismatch only for one of Claude Code's types.
      mismatched.push({ event, matcher, handlerType: handler.type as ClaudeHandlerType });
    } else {
      dropped.push({ kind: "handler", event, matcher, handlerType: handler.type });
    }
  }

  return supportedHandlers.length === 0 ? undefined : { ...group, hooks: supportedHandlers };
}

function dropUnusableGroup(
  event: BucketAEvent,
  matcher: string,
  cond: MatcherCondition,
  group: HooksConfig[string][number],
  dropped: DroppedHook[],
  mismatched: MismatchedHook[],
): void {
  let mismatches = 0;
  for (const handler of group.hooks) {
    if (classifyHandler(event, handler.type) === "type-mismatch") {
      mismatched.push({ event, matcher, handlerType: handler.type as ClaudeHandlerType });
      mismatches += 1;
    }
  }

  // D-RG1-02: an unusable matcher drops its group unless the group holds at
  // least one handler and every handler is a type mismatch. Claude Code never
  // runs a mismatched handler under any matcher, so such a group loses nothing
  // that --partial would have to accept. A group with no mismatched handler,
  // an empty one included, still drops as it did before this rule.
  if (mismatches === 0 || mismatches < group.hooks.length) {
    dropped.push({ kind: "group", event, matcher, cond });
  }
}

function partitionGroups(
  event: BucketAEvent,
  groups: HooksConfig[string],
  dropped: DroppedHook[],
  mismatched: MismatchedHook[],
): HooksConfig[string] {
  const supportedGroups: HooksConfig[string] = [];
  for (const group of groups) {
    const matcher = group.matcher ?? "";
    const condition = matcherCondition(event, matcher);
    if (condition !== null) {
      dropUnusableGroup(event, matcher, condition, group, dropped, mismatched);
      continue;
    }

    const supportedGroup = partitionHandlers(event, matcher, group, dropped, mismatched);
    if (supportedGroup !== undefined) {
      supportedGroups.push(supportedGroup);
    }
  }

  return supportedGroups;
}

/**
 * Separate the hook declarations that run from the dropped ones and from the
 * handlers whose type Claude Code does not run on their event (HTYP-01).
 */
export function partitionHooks(config: HooksConfig): HooksPartition {
  const supported: Record<string, HooksConfig[string]> = {};
  const dropped: DroppedHook[] = [];
  const mismatched: MismatchedHook[] = [];

  for (const [eventName, groups] of Object.entries(config)) {
    if (!BUCKET_A_MEMBERS.has(eventName)) {
      dropped.push({ kind: "event", event: eventName });
      continue;
    }

    const event = eventName as BucketAEvent;
    const supportedGroups = partitionGroups(event, groups, dropped, mismatched);
    if (supportedGroups.length > 0) {
      supported[event] = supportedGroups;
    }
  }

  return { supported, dropped, mismatched };
}
