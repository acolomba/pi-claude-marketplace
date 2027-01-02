// bridges/hooks/skill-hook-overlay.ts
//
// The session overlay of a plugin skill's hooks (D-RG10-03). A start of the
// skill stores its parsed hooks as one share in the hooks runtime, beside the
// plugin cache, and the rebuild of the routing tables flattens the shares
// after every plugin's own hooks, in start order. The shares belong to one
// runtime, so no other extension load sees them (D-RG10-01).

import { homedir } from "node:os";

import { readSkillHooks, SKILL_HOOK_LIMITS, skillHookCounts } from "../../domain/skill-hooks.ts";
import { resolveOptions } from "../../domain/user-config.ts";

import { compileIfPredicate } from "./if-field/index.ts";

import type { HooksConfig } from "../../domain/components/hooks.ts";
import type { AbsolutePluginRoot } from "../../domain/plugin-root.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  HookOrigin,
  RoutingEntry,
  RoutingStateOperations,
  SkillHookShare,
} from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/**
 * D-PO1-04: a skill's hooks get no option of their plugin, as in Claude Code:
 * no variable, and an option reference stays as written.
 */
const NO_OPTIONS = resolveOptions(undefined);

/** One start of a plugin skill's hooks. */
export interface SkillHooksInput {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly pluginId: string;
  readonly skill: string;
  readonly resolvedSource: AbsolutePluginRoot;
  /** The raw `hooks` value of the skill's staged record. */
  readonly hooks: unknown;
  readonly cwd: string;
  /** D-RG10-03: the slots that `once` used up, which a replay restores. */
  readonly spent?: ReadonlySet<string>;
  /** D-RG10-02: the plugin hook drop count that the start took before its state read. */
  readonly drops: number;
}

/**
 * `invalid`: the hooks parser refused the value and wrote its own debug line,
 * so the caller writes none.
 */
export type SkillHooksStartOutcome =
  | { readonly kind: "registered"; readonly handlers: number }
  | { readonly kind: "none"; readonly reason: string }
  | { readonly kind: "invalid"; readonly reason: string };

function shareKey(
  input: Pick<SkillHooksInput, "scope" | "marketplace" | "pluginId" | "skill">,
): string {
  return [input.scope, input.marketplace, input.pluginId, input.skill].join("\x00");
}

function handlerCount(config: HooksConfig): number {
  return Object.values(config)
    .flat()
    .reduce((count, group) => count + group.hooks.length, 0);
}

function exceededLimit(
  shares: Iterable<SkillHookShare>,
  input: SkillHooksInput,
  counts: SkillHookShare["counts"],
): string | undefined {
  let { hooks, matcherCharacters } = counts;
  for (const share of shares) {
    if (
      share.scope === input.scope &&
      share.marketplace === input.marketplace &&
      share.pluginId === input.pluginId
    ) {
      hooks += share.counts.hooks;
      matcherCharacters += share.counts.matcherCharacters;
    }
  }

  if (hooks > SKILL_HOOK_LIMITS.hooks) {
    return "1,024 hooks";
  }

  return matcherCharacters > SKILL_HOOK_LIMITS.matcherCharacters
    ? "16,384 matcher characters"
    : undefined;
}

/**
 * Stores the share of one start of a skill's hooks, last in start order. The
 * skill's earlier share goes first on every path, so a start that registers
 * nothing ends the earlier start too (D-RG10-02). A start that a plugin drop
 * overlapped registers none: its state read may hold a plugin that is gone or
 * changed (D-RG10-02). A project-scope start registers none unless Pi trusts
 * the project, as for the plugin's own hooks (D-RG10-03).
 */
export function storeSkillHooks(
  routingState: Pick<
    RoutingStateOperations,
    "isProjectTrusted" | "skillHookShares" | "nextSkillHookStart" | "pluginHookDrops"
  >,
  input: SkillHooksInput,
): SkillHooksStartOutcome {
  const key = shareKey(input);
  routingState.skillHookShares.delete(key);
  if (input.drops !== routingState.pluginHookDrops()) {
    return { kind: "none", reason: "a plugin's hooks were dropped while the start read its state" };
  }

  if (input.scope === "project" && !routingState.isProjectTrusted(input.cwd)) {
    return { kind: "none", reason: "Pi does not trust the project" };
  }

  if (input.hooks === undefined) {
    return { kind: "none", reason: "the skill's record holds no hooks" };
  }

  const ifCtx = { homedir: homedir(), cwd: input.cwd, projectRoot: input.cwd };
  const read = readSkillHooks(input.hooks, ifCtx, compileIfPredicate);
  if (!read.ok) {
    return { kind: "invalid", reason: `hooks${read.reason}` };
  }

  const handlers = handlerCount(read.value);
  if (handlers === 0) {
    return { kind: "none", reason: "no hook of the value runs from a skill" };
  }

  const counts = skillHookCounts(input.hooks);
  const limit = exceededLimit(routingState.skillHookShares.values(), input, counts);
  if (limit !== undefined) {
    const reason = `the skill registers none of its hooks because the plugin's skills would exceed ${limit}`;
    return { kind: "none", reason };
  }

  routingState.skillHookShares.set(key, {
    counts,
    scope: input.scope,
    marketplace: input.marketplace,
    pluginId: input.pluginId,
    resolvedSource: input.resolvedSource,
    config: read.value,
    ifPredicates: read.ifPredicates,
    options: NO_OPTIONS,
    skill: input.skill,
    start: routingState.nextSkillHookStart(),
    spent: input.spent ?? new Set(),
  });
  return { kind: "registered", handlers };
}

/**
 * D-RG10-02: drops every skill share of one plugin, matched by the share's own
 * scope, marketplace, and plugin, so the plugin's skill hooks leave with it.
 * It counts the drop whether or not a share went, for the plugin's own hooks
 * leave too.
 */
export function dropPluginSkillHooks(
  runtime: Pick<HooksRuntime, "skillHookChanges" | "skillHookShares" | "countPluginHookDrop">,
  scope: Scope,
  marketplace: string,
  pluginId: string,
): void {
  runtime.countPluginHookDrop();
  for (const [key, share] of Array.from(runtime.skillHookShares)) {
    if (share.scope === scope && share.marketplace === marketplace && share.pluginId === pluginId) {
      runtime.skillHookShares.delete(key);
    }
  }

  runtime.skillHookChanges.emit({ kind: "removed", scope, marketplace, plugin: pluginId });
}

/**
 * D-RG10-02: ends every share of one skill of a scope, matched by the share's
 * own scope and skill. A staged skill name names one directory of the scope's
 * staged skills, so it names one plugin's skill.
 */
export function endSkillHookShares(
  runtime: Pick<HooksRuntime, "skillHookShares">,
  scope: Scope,
  skill: string,
): void {
  for (const [key, share] of Array.from(runtime.skillHookShares)) {
    if (share.scope === scope && share.skill === skill) {
      runtime.skillHookShares.delete(key);
    }
  }
}

/** D-RG10-03: drops every project-scope skill share, as for a project Pi does not trust. */
export function dropProjectSkillHooks(
  runtime: Pick<HooksRuntime, "skillHookChanges" | "skillHookShares" | "countPluginHookDrop">,
): void {
  runtime.countPluginHookDrop();
  for (const share of Array.from(runtime.skillHookShares.values())) {
    if (share.scope === "project") {
      dropPluginSkillHooks(runtime, share.scope, share.marketplace, share.pluginId);
    }
  }
}

/** D-RG10-03: the origin of a routed hook that a skill declares. */
export type SkillHookOrigin = Extract<HookOrigin, { readonly kind: "skill" }>;

/**
 * D-CF5-10: a routed hook after dedupe. A merged entry takes its `origin`,
 * `handlerDecl`, and `options` from its last copy, so `onceCopies` records the
 * origin of every single-use skill copy, including a Stop prompt hook
 * that omits `once`. A merge without such copies has no member.
 */
export type DedupedRoutingEntry = RoutingEntry & {
  readonly onceCopies?: readonly SkillHookOrigin[];
};

/** D-RG10-03: the skill copies of `entry` that a successful run spends. */
export function onceCopiesOf(entry: DedupedRoutingEntry): readonly SkillHookOrigin[] {
  if (entry.onceCopies !== undefined) {
    return entry.onceCopies;
  }

  const { claudeEvent, handlerDecl, origin } = entry;
  const implicit =
    claudeEvent === "Stop" && handlerDecl.type === "prompt" && handlerDecl.once === undefined;
  return origin.kind === "skill" && (handlerDecl.once === true || implicit) ? [origin] : [];
}

function isSameSlot(origin: HookOrigin, spent: SkillHookOrigin): boolean {
  return (
    origin.kind === "skill" &&
    origin.start === spent.start &&
    origin.group === spent.group &&
    origin.handler === spent.handler
  );
}

/**
 * D-RG10-03: removes each single-use skill copy of `entry` after a
 * successful run. A merged entry is spent through its
 * `onceCopies` only, never through its own declaration (D-CF5-10). The slot
 * joins the share's spent set, so a rebuild leaves it out too, and the share
 * keeps its place in the start order. A plugin hook is never removed
 * (D-CF5-17). Only the start whose hook ran is spent: after a later start of
 * the skill, or after the plugin's shares were dropped, no share holds the
 * run's start, and the later start's hook stays armed (D-RG10-03).
 */
export function spendOnceHooks(
  runtime: Pick<
    HooksRuntime,
    "skillHookChanges" | "skillHookShares" | "getRoutingBucket" | "setRoutingBucket"
  >,
  entry: DedupedRoutingEntry,
): void {
  for (const origin of onceCopiesOf(entry)) {
    spendOnceCopy(runtime, entry.claudeEvent, origin);
  }
}

// One start number belongs to one share, so a copy finds its own share by its
// start, whichever install of the plugin the merged entry's fields name.
function spendOnceCopy(
  runtime: Pick<
    HooksRuntime,
    "skillHookChanges" | "skillHookShares" | "getRoutingBucket" | "setRoutingBucket"
  >,
  event: RoutingEntry["claudeEvent"],
  origin: SkillHookOrigin,
): void {
  const found = Array.from(runtime.skillHookShares).find(
    ([, share]) => share.start === origin.start,
  );
  const slot = `${event}|${origin.group}|${origin.handler}`;
  if (found === undefined || found[1].spent.has(slot)) {
    return;
  }

  const [key, share] = found;
  runtime.skillHookShares.set(key, { ...share, spent: new Set([...share.spent, slot]) });
  runtime.setRoutingBucket(
    event,
    runtime.getRoutingBucket(event).filter((routed) => !isSameSlot(routed.origin, origin)),
  );
  runtime.skillHookChanges.emit({
    kind: "spent",
    scope: share.scope,
    marketplace: share.marketplace,
    plugin: share.pluginId,
    skill: share.skill,
    event,
    group: origin.group,
    handler: origin.handler,
  });
}

/** D-RG10-03: the origin of each routed hook of `share`, by its slot. */
export function skillHookOrigin(
  share: Pick<SkillHookShare, "skill" | "start">,
): (groupIndex: number, handlerIndex: number) => HookOrigin {
  return (group, handler) => ({
    kind: "skill",
    skill: share.skill,
    start: share.start,
    group,
    handler,
  });
}
