// bridges/hooks/routing-state.ts
//
// Leaf-ward home for the hooks bridge's routing operations and the record
// shapes those operations use (D-59-02 / D-59-03).
//
// The state lives here rather than in `event-router.ts` so the dispatch
// chain can read it without importing the hub back. `dispatch.ts`,
// `dispatch-exec.ts`, `event-adapters.ts`, `settle.ts`, and
// `async-rewake/registry.ts` all need `RoutingEntry`, `currentEpoch()`, or
// `getRoutingBucket()`, while `event-router.ts` needs handler factories from
// those same files. Pointing the state readers at this leaf leaves every
// remaining edge one-directional, and a one-directional edge cannot cycle.
//
// INVARIANT that keeps it that way: this module imports only `domain/`,
// `shared/`, `runtime.ts`, and the same-zone `if-field/` (itself leaf-ward
// relative to dispatch). It must never import `event-router.ts`, `dispatch.ts`,
// `dispatch-exec.ts`, `event-adapters.ts`, `settle.ts`, or
// `async-rewake/registry.ts` -- any one of those import edges restores the
// cycle knot this module exists to remove. `npm run fallow` gates it.
//
// Every caller binds these operations to an explicit HooksRuntime. No module-
// owned routing lifetime exists here.

import { type BucketAEvent } from "../../domain/components/hook-events.ts";
import {
  type HookHandlerEntry,
  type HooksConfig,
  type ParsedMatcher,
} from "../../domain/components/hooks.ts";
import { type AbsolutePluginRoot } from "../../domain/plugin-root.ts";
import { type ResolvedOptions } from "../../domain/user-config.ts";
import { type Scope } from "../../shared/types.ts";

import { type IfPredicate } from "./if-field/index.ts";
import { type HooksRuntime } from "./runtime.ts";

import type { HookSessionInput } from "./hook-session.ts";

/**
 * Flattened (event, group, handler) routing slot. The dispatch core walks
 * the per-event bucket, runs `dispatchHookExec(entry, event, ctx)` in
 * parallel for every entry whose matcher fires for the incoming Pi event,
 * and folds the results in bucket order (D-CF5-09).
 *
 * `rawMatcher` carries the pre-parse string verbatim so dispatch-time
 * filtering against non-tool events (SessionStart filters on
 * `event.reason`) can compare against the originally-declared value without
 * re-parsing.
 *
 * `declarationIndex` is a monotonic counter assigned during rebuild's
 * (event, group, handler) flattening; it preserves intra-plugin source
 * order across the per-plugin bucket merge (DISP-04).
 */
export interface RoutingEntry {
  /** Present on the invocation only, never in the retained routing table. */
  readonly sessionInput?: HookSessionInput;
  readonly scope: Scope;
  readonly marketplace: string;
  readonly pluginId: string;
  /**
   * Absolute filesystem path of the plugin source dir, mirroring
   * `state.json::marketplaces[mp].plugins[id].resolvedSource`. Dispatch-exec
   * exports this as `CLAUDE_PLUGIN_ROOT` so hook handlers using the standard
   * `${CLAUDE_PLUGIN_ROOT}/...` interpolation resolve to a real path on
   * disk. Carried on RoutingEntry so dispatch does not have to re-read
   * state.json on every event. Branded so the type system blocks
   * unvalidated strings flowing to the subprocess env.
   */
  readonly resolvedSource: AbsolutePluginRoot;
  /**
   * D-60-01 / D-60-04: the Claude-side bucket this entry was flattened
   * into. The translator dispatch in `dispatch-exec.ts` keys on this
   * field to pick `./payloads/<event>.ts` without re-deriving the bucket
   * from the routing table's outer Map key.
   */
  readonly claudeEvent: BucketAEvent;
  readonly matcher: ParsedMatcher;
  readonly rawMatcher: string;
  readonly handlerDecl: HookHandlerEntry;
  readonly declarationIndex: number;
  /**
   * Only an absent `if` resolves to MATCH_ALL_IF. The compiler gives
   * unreadable conditions a predicate that never fires. Populated from the map produced by
   * `parseHooksConfig` at parse time -- never recompiled at flatten
   * time (mirrors the registration-time-translation stance).
   */
  readonly ifPredicate: IfPredicate;
  /**
   * D-PG10-10: the plugin's options, copied from its `CacheEntry`, which
   * `prepareHookEnv` exports as `CLAUDE_PLUGIN_OPTION_<KEY>`.
   */
  readonly options: ResolvedOptions;
  /**
   * D-RG10-03: where the hook was declared. A field of the entry, not a map
   * beside it, because `dedupeHooks` builds new entries and its spread must
   * carry the origin.
   */
  readonly origin: HookOrigin;
}

/**
 * D-RG10-03: where a routed hook was declared, a plugin's hooks files or a
 * skill's frontmatter. A skill hook names the start that made its share, its
 * `group` and its `handler` in the share's config, so a `once` spend reaches
 * only the hook of the start that ran.
 */
export type HookOrigin =
  | { readonly kind: "plugin" }
  | {
      readonly kind: "skill";
      readonly skill: string;
      readonly start: number;
      readonly group: number;
      readonly handler: number;
    };

/** D-RG10-03: the origin of a hook that a plugin's hooks files declare. */
export const PLUGIN_HOOK_ORIGIN = Object.freeze({ kind: "plugin" as const }) satisfies HookOrigin;

/** Parsed hooks from a plugin file or a skill. */
export interface HooksEntry {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly pluginId: string;
  /**
   * Absolute path of the plugin source dir; flows through to
   * `RoutingEntry.resolvedSource` so dispatch-exec can export
   * `CLAUDE_PLUGIN_ROOT` to a real path. Mirrors
   * `state.json::marketplaces[mp].plugins[id].resolvedSource`. Branded
   * so the type system blocks unvalidated strings.
   */
  readonly resolvedSource: AbsolutePluginRoot;
  readonly config: HooksConfig;
  /**
   * MATCH-03: compiled `if`-field predicates keyed on
   * `${claudeEvent}|${groupIndex}|${handlerIndex}`. Carried alongside
   * the parsed `config` so `flattenPluginIntoBuckets` can populate
   * each `RoutingEntry.ifPredicate` field without re-parsing.
   */
  readonly ifPredicates: ReadonlyMap<string, IfPredicate>;
  /**
   * D-PG10-10: the plugin's options, read from its install record at load,
   * so dispatch reads no manifest and no state.json on an event.
   */
  readonly options: ResolvedOptions;
}

/** Only plugin files compete for a name. */
export interface CacheEntry extends HooksEntry {
  readonly prefix: string;
  readonly installedAt: string;
}

/**
 * D-RG10-03: one start's parsed hooks of a plugin skill. `start` is the
 * number that the runtime gave the start. `spent` holds the slots
 * (`<event>|<group>|<handler>`, the keys of `ifPredicates`) of the handlers
 * that `once` used up, which the rebuild does not route. `options` are those
 * of a plugin that declares none (D-PO1-04).
 */
export interface SkillHookShare extends HooksEntry {
  readonly counts: { readonly hooks: number; readonly matcherCharacters: number };
  readonly skill: string;
  readonly start: number;
  readonly spent: ReadonlySet<string>;
}

/**
 * D-PG6-20: the events whose hooks buffer a prompt's context, in the order
 * their parts reach the model.
 */
export const PROMPT_CONTEXT_EVENTS = [
  "UserPromptSubmit",
  "UserPromptExpansion",
] as const satisfies readonly BucketAEvent[];

export type PromptContextEvent = (typeof PROMPT_CONTEXT_EVENTS)[number];

/**
 * D-CF5-13: a prompt hook's folded `additionalContext`, buffered by the
 * `input` adapter and drained by the `before_agent_start` handler of the
 * same prompt's turn into a message after the prompt. The prompt itself
 * reaches the model unchanged. Provenance is the entry the fold attributes
 * the context to; only the text reaches the message. `event` is the hook's
 * event, which labels the context's text (D-PG6-20).
 */
export interface PendingPromptContext {
  readonly context: string;
  readonly pluginId: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly event: PromptContextEvent;
}

/**
 * D-CF5-13: the context of a follow-up that Pi queued into the running agent,
 * with the follow-up's text. Pi reads a follow-up only when the agent would
 * otherwise stop, so the context waits for the turn end after which the agent
 * reads that text, and goes out then, just before the follow-up.
 */
export interface PendingFollowUpContext extends PendingPromptContext {
  readonly prompt: string;
}

// ──────────────────────────────────────────────────────────────────────────
// Runtime-bound operations
// ──────────────────────────────────────────────────────────────────────────

/**
 * Routing behavior bound to one required hooks runtime. The members it shares
 * with `HooksRuntime` are the runtime's own; the rest rename a runtime member.
 */
export interface RoutingStateOperations extends Pick<
  HooksRuntime,
  | "setParsedConfig"
  | "deleteParsedConfig"
  | "parsedConfigEntries"
  | "getRoutingBucket"
  | "setRoutingBucket"
  | "routingTableEntries"
  | "recordProjectTrust"
  | "isProjectTrusted"
  | "setListedHooks"
  | "setMcpServers"
  | "skillHookChanges"
  | "skillHookShares"
  | "nextSkillHookStart"
  | "pluginHookDrops"
  | "countPluginHookDrop"
> {
  readonly currentEpoch: HooksRuntime["currentGeneration"];
  readonly bumpEpoch: HooksRuntime["advanceGeneration"];
}

/** Binds routing behavior to an explicitly supplied runtime lifetime. */
export function createRoutingStateOperations(runtime: HooksRuntime): RoutingStateOperations {
  return {
    currentEpoch: runtime.currentGeneration,
    bumpEpoch: runtime.advanceGeneration,
    setParsedConfig: runtime.setParsedConfig,
    deleteParsedConfig: runtime.deleteParsedConfig,
    parsedConfigEntries: runtime.parsedConfigEntries,
    getRoutingBucket: runtime.getRoutingBucket,
    setRoutingBucket: runtime.setRoutingBucket,
    routingTableEntries: runtime.routingTableEntries,
    recordProjectTrust: runtime.recordProjectTrust,
    isProjectTrusted: runtime.isProjectTrusted,
    setListedHooks: runtime.setListedHooks,
    setMcpServers: runtime.setMcpServers,
    skillHookChanges: runtime.skillHookChanges,
    skillHookShares: runtime.skillHookShares,
    nextSkillHookStart: runtime.nextSkillHookStart,
    pluginHookDrops: runtime.pluginHookDrops,
    countPluginHookDrop: runtime.countPluginHookDrop,
  };
}
