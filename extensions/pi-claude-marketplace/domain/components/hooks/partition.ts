import {
  BUCKET_A_EVENTS,
  closedSetMatcherValues,
  IDLE_NOTIFICATION_TYPE,
  PERMISSION_NOTIFICATION_TYPE,
  MATCHER_RULES,
  NON_TOOL_EVENT_CLOSED_SETS,
  type BucketAEvent,
  type ClosedSetEvent,
} from "../hook-events.ts";

import { CLAUDE_MODEL_NAME_LIST } from "./claude-model-names.ts";
import { classifyHandler, type ClaudeHandlerType } from "./handler-types.ts";
import { parseMatcher, parseNameMatcher } from "./matcher.ts";
import { matchersMatchingNoName } from "./name-verdicts.ts";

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

/**
 * A handler that runs under a matcher that selects none of the names of its
 * event: a model switch matcher that matches no Claude Code model name, so
 * it runs only for a model that Claude Code has no name for (D-RG3-02), or a
 * Notification matcher that matches neither supported type, so it never runs
 * (D-RG9-03).
 */
export interface MatcherMismatchedHook {
  readonly event: "PreModelSwitch" | "PostModelSwitch" | "Notification";
  readonly matcher: string;
}

export interface HooksPartition {
  readonly supported: HooksConfig;
  readonly dropped: readonly DroppedHook[];
  readonly mismatched: readonly MismatchedHook[];
}

type MatcherCondition = Extract<DroppedHook, { kind: "group" }>["cond"];

const BUCKET_A_MEMBERS = new Set<string>(BUCKET_A_EVENTS);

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

function isClosedSetEvent(event: BucketAEvent): event is ClosedSetEvent {
  return MATCHER_RULES[event] === "closed-set";
}

// D-BG-302, CLOSEDLIST-01: a list is kept when one listed value is in the set.
function closedSetMatcherCondition(
  event: ClosedSetEvent,
  rawMatcher: string,
): MatcherCondition | null {
  const closedSet = NON_TOOL_EVENT_CLOSED_SETS[event];
  return closedSetMatcherValues(event, rawMatcher).some((value) => closedSet.has(value))
    ? null
    : "closed-set";
}

function isMatchAll(rawMatcher: string): boolean {
  return rawMatcher === "" || rawMatcher === "*";
}

function matcherCondition(event: BucketAEvent, rawMatcher: string): MatcherCondition | null {
  if (isClosedSetEvent(event)) {
    return isMatchAll(rawMatcher) ? null : closedSetMatcherCondition(event, rawMatcher);
  }

  const rule = MATCHER_RULES[event];
  if (rule === "tool") {
    return toolMatcherCondition(rawMatcher);
  }

  if (isMatchAll(rawMatcher)) {
    return null;
  }

  switch (rule) {
    case "none":
      return null;
    case "name":
      return parseNameMatcher(rawMatcher, event).kind === "invalid-pattern" ? "regex" : null;
    case "model-name":
      // D-RG3-02: Claude Code stages every model-name matcher, an invalid
      // pattern included, and runs it for a model it has no name for.
      return null;
    case "notification-type":
      // D-RG9-03: Claude Code stages every notification-type matcher, an
      // invalid pattern included.
      return null;
  }
}

function admissionFor(event: BucketAEvent, type: string): ReturnType<typeof classifyHandler> {
  const admission = classifyHandler(event, type);
  // A matching model hook blocks a skill shell command without calling a model.
  return event === "PreSkillShellCommand" && admission === "type-mismatch" ? "runs" : admission;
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
    const admission = admissionFor(event, handler.type);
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
    if (admissionFor(event, handler.type) === "type-mismatch") {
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
 * Closed-set patterns select from the event vocabulary here. The resolver
 * separately checks model and notification names in `matcherMismatchedHooks`.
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

// The groups of `event` in `supported` and their matchers, tested against `names`.
function eventMatchers(
  supported: HooksConfig,
  event: MatcherMismatchedHook["event"],
  names: readonly string[],
) {
  const groups = supported[event] ?? [];
  return { event, groups, names, matchers: groups.map((group) => group.matcher ?? "") };
}

/**
 * HEVT-02 / D-RG3-02 / D-RG9-03: each handler of `supported`, the running
 * hooks of a partition, whose matcher selects none of the names of its event:
 * a model switch matcher that matches no Claude Code model name, then a
 * Notification matcher that matches neither supported type, each in declaration
 * order. A prompt handler under the same matcher is not running, so it is not
 * listed. The regular expressions of all three events share one time limit
 * (`matchersMatchingNoName`).
 */
export function matcherMismatchedHooks(supported: HooksConfig): readonly MatcherMismatchedHook[] {
  const lists = matchersMatchingNoName([
    eventMatchers(supported, "PreModelSwitch", CLAUDE_MODEL_NAME_LIST),
    eventMatchers(supported, "PostModelSwitch", CLAUDE_MODEL_NAME_LIST),
    eventMatchers(supported, "Notification", [
      IDLE_NOTIFICATION_TYPE,
      PERMISSION_NOTIFICATION_TYPE,
    ]),
  ]);
  return lists.flatMap(({ event, groups, selectingNoName }) =>
    groups.flatMap((group) => {
      const matcher = group.matcher ?? "";
      return selectingNoName.has(matcher)
        ? group.hooks.map((): MatcherMismatchedHook => ({ event, matcher }))
        : [];
    }),
  );
}
