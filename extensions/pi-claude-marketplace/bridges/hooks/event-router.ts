// bridges/hooks/event-router.ts
//
// Hooks-bridge dispatch core: the central routing layer the Pi runtime
// hands events to. It populates and drives four state families owned by the
// HooksRuntime supplied by the extension root:
//
//   - `liveEpoch` (D-59-03): incremented on every registerHooksBridge
//     entry; composite handlers capture the value at registration time and
//     short-circuit on mismatch so a stale handler closure from a prior
//     extension load cannot fire against the live routing tables. Belt-
//     and-suspenders zombie defense -- the load-bearing protection is Pi's
//     own extension-runner swap; the epoch insulates against a future Pi
//     loader change or a setTimeout-queued dispatch that survives reload.
//
//   - `parsedConfigCache` (D-59-02): in-memory `Map<cacheKey, CacheEntry>`
//     populated at factory time by hydrate, mutated by the install / uninstall
//     code paths (wired downstream), and read by rebuildRoutingTables.
//     Cache rebuild is sub-millisecond and performs zero disk I/O on the
//     hot path (DISP-02). Cache key includes marketplace so the same
//     pluginId under two different marketplaces in the same scope occupies
//     two distinct entries.
//
//   - `routingTable`: `Map<BucketAEvent, readonly RoutingEntry[]>` whose
//     keyset stays pinned to `BUCKET_A_EVENTS` -- every bucket is pre-
//     populated to `[]` after each rebuild rather than appearing and
//     disappearing with the cache. Cross-plugin entries are sorted by
//     `compareByNameThenScope` (project before user, alphabetical by
//     pluginId); within-plugin entries preserve declaration order via the
//     monotonic `declarationIndex` carried on RoutingEntry (DISP-04).
//
//   - the pending prompt context buffers: each prompt hook's
//     `additionalContext` waits there until the `before_agent_start` closure
//     drains it into one message after the prompt (D-CF5-13). Cleared at
//     every factory entry so a `/reload` cannot leak the prior session's
//     context. A SessionStart context waits in no buffer: the adapter sends
//     it into the session at once, so it is already there (HKRL-01).
//
// DISP-01 / DISP-02 / DISP-03 / DISP-04 / OBS-01 anchor the contracts this
// module enforces; D-59-01 / D-59-02 / D-59-03 anchor the decisions.
//
// D-LOC-01: both cache writers route a project-scope config only when Pi
// trusts the project (`ctx.isProjectTrusted()`), as Claude Code loads no
// project-scope plugin before the workspace is trusted. The project hydrate
// runs with the session's context and records the answer in the runtime; the
// command-time writer reads that record. The skip is silent; the reason goes
// to the OBS-01 debug log.

import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

import {
  BUCKET_A_EVENTS,
  MATCHER_RULES,
  type BucketAEvent,
} from "../../domain/components/hook-events.ts";
import { hookNameHolders } from "../../domain/components/hooks/name-holder.ts";
import {
  parseHooksConfig,
  parseMatcher,
  parseNameMatcher,
  type HooksConfig,
  type ParsedMatcher,
} from "../../domain/components/hooks.ts";
import { componentPrefix } from "../../domain/name.ts";
import { asAbsolutePluginRoot, type AbsolutePluginRoot } from "../../domain/plugin-root.ts";
import { loadDisableAllHooks } from "../../persistence/config-merge.ts";
import { locationsFor, type ScopedLocations } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { readProjectDisables } from "../../persistence/project-disables.ts";
import { scopeRootsRelation } from "../../persistence/scope-roots.ts";
import {
  DEFAULT_STATE,
  isRecordedButDisabled,
  recordedOptionsOf,
  type ExtensionState,
  type PluginInstallRecord,
} from "../../persistence/state-io.ts";
import { onMcpToolReached } from "../../platform/mcp-approval.ts";
import { subagentParentSessionId } from "../../platform/subagent-child.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { requireNotificationMode } from "../../shared/notification-run.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { settlesWithin } from "../../shared/settles-within.ts";
import { SCOPES } from "../../shared/types.ts";

import {
  reapOrphans,
  REWAKE_CUSTOM_TYPE,
  shutdownInMemoryChildren,
} from "./async-rewake/registry.ts";
import { resolveChildRootSession } from "./child-root-session.ts";
import {
  compositeHandlerFor,
  reachedToolCheckFor,
  TOOL_CONTEXT_CUSTOM_TYPE,
  toolResultCompositeHandler,
  uncheckedCallReporterFor,
} from "./dispatch.ts";
import {
  endsTheWork,
  hookContextPart,
  sendDueFollowUpContext,
  userMessageText,
} from "./event-adapters.ts";
import { createFileEvents } from "./file-events.ts";
import { routeHookHandler } from "./handler-router.ts";
import { FILE_SYSTEM_SWEEP_OPS, sweepHookOutput } from "./hook-output-files.ts";
import { registerIdleNotification } from "./idle-notification.ts";
import { compileIfPredicate, MATCH_ALL_IF } from "./if-field/index.ts";
import {
  createLateSessionStartLedger,
  isMcpToolRoute,
  type LateSessionStartLedger,
} from "./late-session-start.ts";
import {
  mcpServerEntries,
  type McpServerEntry,
  type McpServerNamesReader,
} from "./mcp-server-table.ts";
import { createHookToolView, type HookToolViewSources } from "./mcp-tool-view.ts";
import { modelSelectHandlerFor, resumeModelSwitchFor } from "./model-switch.ts";
import { claudeSessionEndReason } from "./payloads/session-end.ts";
import { claudeSessionStartSource } from "./payloads/session-start.ts";
import { withToolFacts } from "./payloads/tool-event-facts.ts";
import { postToolBatch } from "./post-tool-batch.ts";
import {
  createRoutingStateOperations,
  PLUGIN_HOOK_ORIGIN,
  PROMPT_CONTEXT_EVENTS,
  type CacheEntry,
  type HookOrigin,
  type HooksEntry,
  type PendingPromptContext,
  type PromptContextEvent,
  type RoutingEntry,
  type RoutingStateOperations,
} from "./routing-state.ts";
import { HOOK_CONTEXT_MESSAGE_TYPE } from "./session-start-context.ts";
import {
  agentEndCacheHandler,
  beforeSettleHandlerFor,
  inputResetHandlerFor,
  prepareChildStops,
  resetSettleState,
  settleHandlerFor,
  type StopLane,
} from "./settle.ts";
import {
  dropPluginSkillHooks,
  dropProjectSkillHooks,
  endSkillHookShares,
  skillHookOrigin,
  storeSkillHooks,
  type SkillHooksInput,
  type SkillHooksStartOutcome,
} from "./skill-hook-overlay.ts";
import {
  preSkillShellCommand,
  type SkillShellDecision,
  type SkillShellRequest,
} from "./skill-shell.ts";
import { createSubagentLifecycle } from "./subagent-lifecycle.ts";
import { runSubagentStart } from "./subagent-start.ts";
import { createWorktreeForCall, requestsLocalWorktree } from "./worktree-create.ts";

import type { HookNameClaim } from "../../domain/components/hooks/name-holder.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { MarketplaceOrigin } from "../../persistence/option-owner.ts";
import type { SavedOptions } from "../../persistence/saved-options.ts";
import type { ScopeRootsRelation } from "../../persistence/scope-roots.ts";
import type { McpReachedCall, McpUncheckedCall } from "../../platform/mcp-approval.ts";
import type {
  AgentEndEvent,
  AgentMessage,
  BeforeAgentStartEvent,
  BeforeAgentStartEventResult,
  ExtensionAPI,
  ExtensionContext,
  ExtensionMode,
  InputEvent,
  InputEventResult,
  MessageStartEvent,
  ModelSelectEvent,
  ResourcesDiscoverEvent,
  SessionCompactEvent,
  SessionShutdownEvent,
  SessionStartEvent,
  ToolCallEvent,
  TurnEndEvent,
} from "../../platform/pi-api.ts";
import type { OwnModelSwitches } from "../../shared/own-model-switch.ts";
import type { Scope } from "../../shared/types.ts";
import type { ChildRootSession } from "./child-root-session.ts";
import type {
  CompositeDispatchEvent,
  CompositeEventFor,
  CompositeReturnFor,
  HookExecutor,
} from "./dispatch.ts";
import type { FollowUpTurnEnd } from "./event-adapters.ts";
import type { IdleNotificationOptions } from "./idle-notification.ts";
import type { ClaudeSessionStartEvent, SessionLaunchFacts } from "./payloads/session-start.ts";
import type { HooksRuntime } from "./runtime.ts";
import type { SubagentStart } from "./subagent-start.ts";

// ──────────────────────────────────────────────────────────────────────────
// Cache key helper (D-59-02 + marketplace inclusion)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Cache key composition includes marketplace so two marketplaces declaring
 * the same pluginId in the same scope each get their own entry. The NUL
 * separator is deliberately unlikely to appear in any of the three input
 * fields (assertSafeName rejects control chars upstream).
 */
function cacheKey(scope: Scope, marketplace: string, pluginId: string): string {
  return `${scope}\x00${marketplace}\x00${pluginId}`;
}

type EventRouterRoutingState = Pick<
  RoutingStateOperations,
  | "deleteParsedConfig"
  | "getRoutingBucket"
  | "isProjectTrusted"
  | "parsedConfigEntries"
  | "recordProjectTrust"
  | "setListedHooks"
  | "setMcpServers"
  | "setParsedConfig"
  | "setRoutingBucket"
  | "skillHookChanges"
  | "skillHookShares"
  | "nextSkillHookStart"
  | "pluginHookDrops"
  | "countPluginHookDrop"
>;

type ChildEventOutcome = "dispatch" | "suppress" | "SubagentStart" | "SubagentStop";

const CHILD_EVENT_POLICY = {
  SessionStart: "SubagentStart",
  UserPromptSubmit: "suppress",
  PreToolUse: "dispatch",
  PreSkillShellCommand: "dispatch",
  PostToolUse: "dispatch",
  PostToolUseFailure: "dispatch",
  PreCompact: "suppress",
  PostCompact: "suppress",
  SessionEnd: "suppress",
  Stop: "SubagentStop",
  // HEVT-07: a failed child runs StopFailure with its identity, as Claude
  // Code runs it inside the child.
  StopFailure: "dispatch",
  // D-PG6-18: the event runs in the main session only.
  UserPromptExpansion: "suppress",
  // Claude Code runs the event for the session's model only, never for a
  // subagent's model.
  PreModelSwitch: "suppress",
  PostModelSwitch: "suppress",
  WorktreeCreate: "dispatch",
  // HEVT-05, HEVT-06: the subagent lanes decide where the two events run, so
  // a child does not hide them.
  SubagentStart: "dispatch",
  SubagentStop: "dispatch",
  PostToolBatch: "dispatch",
  Interrupt: "suppress",
  PermissionRequest: "dispatch",
  // D-RG9-01: Claude Code raises idle_prompt in the main terminal session only.
  Notification: "suppress",
  FileChanged: "suppress",
  InstructionsLoaded: "suppress",
} as const satisfies Record<BucketAEvent, ChildEventOutcome>;

const CHILD_IDENTITY_DIAGNOSTIC =
  "Child hook identity unavailable: companion launch metadata is missing or malformed";

// D-PG6-02: the line for a child session whose launching session no source names.
const CHILD_ROOT_DIAGNOSTIC =
  "Child hook root session unavailable: neither the companion's launch variable nor the child's session header names its launching session";

// D-FCH-02: the runtime says whether the session is a child, because the
// companion's marker is absent in a child that runs in Pi's own process.
function dispatchesInCurrentSession(runtime: HooksRuntime, event: BucketAEvent): boolean {
  return !runtime.childSession() || CHILD_EVENT_POLICY[event] === "dispatch";
}

// HEVT-06 / D-RG4-04: a main session's stop boundary runs Stop. A child whose
// identity is known runs SubagentStop as itself, with its own session file
// when Pi keeps one, and any other child runs neither. A context that cannot
// be read runs nothing (NFR-2).
function stopLaneOf(runtime: HooksRuntime, ctx: ExtensionContext): StopLane | undefined {
  if (dispatchesInCurrentSession(runtime, "Stop")) {
    return { event: "Stop" };
  }

  try {
    const sessionId = ctx.sessionManager.getSessionId();
    const identity = runtime.childIdentityFor(sessionId);
    if (identity.kind !== "known") {
      return undefined;
    }

    const file = ctx.sessionManager.getSessionFile();
    return {
      event: "SubagentStop",
      agentId: sessionId,
      agentType: identity.agentType,
      ...(file === undefined ? {} : { agentTranscriptPath: file }),
    };
  } catch (error: unknown) {
    hookDebugLog(`SubagentStop: session read failed: ${errorMessage(error)}`);
    return undefined;
  }
}

const NO_LAUNCH_FACTS: SessionLaunchFacts = { holdsMessages: false, forkedByThisLaunch: false };

// HOOKLATESS-D1: the modes of Claude Code's headless runner, the only one
// that runs a late SessionStart.
const LATE_SESSION_START_MODES: ReadonlySet<ExtensionMode> = new Set(["print", "json", "rpc"]);

// HOOKLATESS-D1: how long Claude Code waits for the late hooks before its turn
// goes ahead (`S5()`).
const LATE_SESSION_START_WAIT_MS = 10_000;

// D-RG14-05: Claude Code's line for the MCP tool hooks that a launch leaves out.
const NO_LAUNCH_MCP_TOOL_HOOKS =
  "mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)";

// D-RG3-05: how long a run start waits for the hooks of the last model switch.
const MODEL_SWITCH_WAIT_MS = 5_000;

// D-PG6-13..15: read from Pi's session manager only, never from a file or
// the command line. A new session already holds setting entries, so only a
// `message` entry marks a continued one. A header timestamp that does not
// parse marks no fork. Claude Code always runs SessionStart, so a read that
// throws keeps Pi's `startup` and the hooks still run (NFR-2).
function readSessionLaunchFacts(
  sessionManager: ExtensionContext["sessionManager"],
  processStartedAt: number,
): SessionLaunchFacts {
  try {
    const header = sessionManager.getHeader();
    return {
      holdsMessages: sessionManager.getEntries().some((entry) => entry.type === "message"),
      forkedByThisLaunch:
        header?.parentSession !== undefined && Date.parse(header.timestamp) >= processStartedAt,
    };
  } catch (err) {
    hookDebugLog(`session_start launch read failed, source stays startup: ${errorMessage(err)}`);
    return NO_LAUNCH_FACTS;
  }
}

/**
 * Read `hooks.json` from disk, parse via `parseHooksConfig`, and
 * populate `parsedConfigCache`. Both failure arms (read-throw / parse-
 * error) are non-fatal: the resolver already validated the file at
 * orchestrator-entry time, so a fresh failure here is defensive only.
 * The detail routes through the OBS-01 debug seam; reconcile rehydrates
 * the cache from disk on the next pass.
 *
 * D-LOC-01: a project-scope call caches nothing unless the last project
 * hydrate found that Pi trusts the project at `cwd`.
 *
 * `logPrefix` distinguishes install / reinstall / update call sites in
 * debug-log lines so the same shared helper can serve all three
 * orchestrators without losing call-site attribution.
 */
export interface ReadAndCachePluginHooksOptions {
  readonly prefix: string;
  readonly installedAt: string;
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
  readonly resolvedSource: AbsolutePluginRoot;
  readonly hooksJsonPath: string;
  readonly cwd: string;
  readonly logPrefix: string;
  /**
   * D-PG10-10 / D-PO1-03: the declared options of the version whose hooks the
   * caller staged, resolved with the saved values.
   */
  readonly options: ResolvedOptions;
}

async function readAndCachePluginHooksWith(
  reader: HooksFileReader,
  routingState: EventRouterRoutingState,
  opts: ReadAndCachePluginHooksOptions,
): Promise<void> {
  if (opts.scope === "project" && !routingState.isProjectTrusted(opts.cwd)) {
    hookDebugLog(
      `${opts.logPrefix}: hooks.json of ${opts.plugin}@${opts.marketplace} skipped: Pi does not trust the project`,
    );
    return;
  }

  let raw: string;
  try {
    raw = await reader.readHooksJson(opts.hooksJsonPath);
  } catch (err) {
    hookDebugLog(
      `${opts.logPrefix}: hooks.json read failed for ${opts.plugin}@${opts.marketplace}: ${errorMessage(err)}`,
    );
    return;
  }

  // MATCH-03 projectRoot fallback: cwd doubles as projectRoot;
  // homedir from `os.homedir()` anchors `~`-prefixed path globs in
  // `if`-field rules.
  const ifCtx = { homedir: homedir(), cwd: opts.cwd, projectRoot: opts.cwd };
  const parsed = parseHooksConfig(raw, ifCtx, compileIfPredicate);
  if (!parsed.ok) {
    hookDebugLog(
      `${opts.logPrefix}: parsed hooks.json failed re-parse for ${opts.plugin}@${opts.marketplace}: ${parsed.reason}`,
    );
    return;
  }

  routingState.setParsedConfig(cacheKey(opts.scope, opts.marketplace, opts.plugin), {
    scope: opts.scope,
    marketplace: opts.marketplace,
    pluginId: opts.plugin,
    prefix: opts.prefix,
    installedAt: opts.installedAt,
    resolvedSource: opts.resolvedSource,
    config: parsed.value,
    ifPredicates: parsed.ifPredicates,
    options: opts.options,
  });
}

// ──────────────────────────────────────────────────────────────────────────
// Hook additionalContext bridge (D-CF5-13)
// ──────────────────────────────────────────────────────────────────────────

function selectedInstructions(event: Partial<BeforeAgentStartEvent>) {
  return event.systemPromptOptions?.contextFiles ?? [];
}

/**
 * Factory: build the `before_agent_start` handler closure registered on
 * Pi at `registerHooksBridge` time. The registration wrapper checks its
 * captured generation and live mode before invoking this closure. A stale
 * registration or rejected mode leaves the live context buffers intact.
 *
 * D-CF5-13: the handler drains the prompt context buffer into one custom
 * message with one text part for each event of `PROMPT_CONTEXT_EVENTS` that
 * buffered a context, labeled with that event (D-PG6-20). Pi places the
 * message after the prompt, persists it in the session, and sends it to the
 * model as a user message. The SessionStart context is already in the
 * session, before the prompt (HKRL-01). The prompt and the system prompt are
 * not changed.
 * `display: false` keeps the message out of the transcript the user reads.
 *
 * With nothing to send, the handler returns undefined. Pi's runner emits
 * `before_agent_start` on every agent turn, so that is the path for every
 * turn after the drain.
 *
 * D-BG-210: before the drain, the handler records whether an async rewake
 * started the run, which Pi tells by starting it with the rewake's own
 * custom message. The Stop hooks at the end of that run see
 * `stop_hook_active: true`; any other run start clears the mark.
 *
 * D-PG6-02: at the first run of a child session whose identity is known, the
 * handler resolves the session that launched it, once, and keeps it in the
 * runtime with the identity. A registration that went stale during that read
 * changes nothing more. A foreground child is told its main session, so
 * nothing is read for it (D-FCH-02).
 *
 * D-RG3-05: a run that no rewake started waits for the hooks of the last
 * model switch, and their context goes first in the run's message. The run
 * start is recorded and the prompt contexts are drained before that wait,
 * because Pi already counts the run as active then: a steer typed during the
 * wait runs the `input` handlers, which empty the buffer. A registration that
 * went stale during the wait sends nothing.
 *
 * HEVT-05 / D-RG4-04: the first run start of a child session whose identity
 * is known, unless a rewake started it, runs the SubagentStart hooks, and
 * their context goes first in the run's message, before the model switch's.
 * The run is claimed before the first wait, so a run start that arrives during
 * the hooks finds the claim taken, and no later run start of the session runs
 * them again.
 */
function createBeforeAgentStartHandler(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  executor: HookExecutor | undefined,
): (
  event: BeforeAgentStartEvent,
  ctx: ExtensionContext,
) => Promise<BeforeAgentStartEventResult | undefined> {
  return async (event, ctx) => {
    const sessionId = ctx.sessionManager.getSessionId();
    runtime.fileEvents?.instructions(selectedInstructions(event));

    runtime.captureChildIdentity(event, sessionId);
    const identity = runtime.childIdentityFor(sessionId);
    if (identity.kind === "unavailable") {
      hookDebugLog(CHILD_IDENTITY_DIAGNOSTIC);
    }

    const startedByRewake =
      event.messageType === "custom" && event.message.customType === REWAKE_CUSTOM_TYPE;
    const start =
      identity.kind === "known" && !startedByRewake && runtime.markSubagentStarted(sessionId)
        ? { agentId: sessionId, agentType: identity.agentType }
        : undefined;
    if (
      identity.kind === "known" &&
      !(await resolveChildRoot(runtime, capturedGeneration, ctx, sessionId))
    ) {
      return undefined;
    }

    runtime.recordRunStart(startedByRewake);
    const promptParts = promptContextParts(runtime.drainPendingPromptContext());
    const startPart =
      start === undefined ? undefined : await subagentStartPart(runtime, pi, ctx, executor, start);
    const switchPart = startedByRewake ? undefined : await takeModelSwitchPart(runtime);
    if (runtime.currentGeneration() !== capturedGeneration) {
      return undefined;
    }

    return hookContextMessage([startPart, switchPart, ...promptParts]);
  };
}

// D-PG6-02: resolves the launching session of a known child once, and answers
// whether the registration is still current after the read.
async function resolveChildRoot(
  runtime: HooksRuntime,
  capturedGeneration: number,
  ctx: ExtensionContext,
  sessionId: string,
): Promise<boolean> {
  if (runtime.childRootResolved(sessionId)) {
    return true;
  }

  const root = await childRootSession(ctx);
  if (runtime.currentGeneration() !== capturedGeneration) {
    return false;
  }

  runtime.recordChildRoot(sessionId, root);
  if (root === undefined) {
    hookDebugLog(CHILD_ROOT_DIAGNOSTIC);
  }

  return true;
}

// D-FCH-02: Pi gives a session no signal before its run starts, so the start
// hooks of a foreground child get the one that its session's end aborts.
function startContext(runtime: HooksRuntime, ctx: ExtensionContext): ExtensionContext {
  const { startSignal } = runtime;
  return startSignal === undefined
    ? ctx
    : (Object.create(ctx, { signal: { value: startSignal } }) as ExtensionContext);
}

// HEVT-05: the context part of a child's SubagentStart hooks. A run that
// rejects gives no part (NFR-2).
async function subagentStartPart(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  executor: HookExecutor | undefined,
  start: SubagentStart,
): Promise<{ readonly type: "text"; readonly text: string } | undefined> {
  try {
    return hookContextPart(
      "SubagentStart",
      await runSubagentStart(runtime, pi, startContext(runtime, ctx), executor, start),
    );
  } catch (error: unknown) {
    hookDebugLog(`SubagentStart: hook run failed: ${errorMessage(error)}`);
    return undefined;
  }
}

// D-RG3-05: the context part of the last model switch. The first run start
// after a switch waits at most `MODEL_SWITCH_WAIT_MS` for its hooks; a later
// run start never waits and takes the part only once the hooks have settled.
// A run that has not settled stays in the slot, so its text goes with the
// first run that starts after it settles. A newer switch keeps its own slot.
async function takeModelSwitchPart(
  runtime: HooksRuntime,
): Promise<{ readonly type: "text"; readonly text: string } | undefined> {
  const slot = runtime.peekModelSwitchSlot();
  if (slot === undefined) {
    return undefined;
  }

  const settled = slot.claimWait()
    ? await settlesWithin(slot.run, MODEL_SWITCH_WAIT_MS)
    : slot.settled();
  if (!settled) {
    hookDebugLog("PostModelSwitch: hooks still running at the run start");
    return undefined;
  }

  if (!runtime.takeModelSwitchSlot(slot)) {
    return undefined;
  }

  return hookContextPart("PostModelSwitch", await slot.run);
}

// D-PG6-02: the launching session's id from pi-subagents' launch variable and
// its file from the child's own session header. A failed read gives no root.
async function childRootSession(ctx: ExtensionContext): Promise<ChildRootSession | undefined> {
  try {
    return await resolveChildRootSession({
      sessionId: subagentParentSessionId(process.env),
      sessionFile: ctx.sessionManager.getHeader()?.parentSession,
    });
  } catch (err) {
    hookDebugLog(`before_agent_start root session read failed: ${errorMessage(err)}`);
    return undefined;
  }
}

// D-PG6-20: one part for each prompt event that buffered a context, in the
// order of `PROMPT_CONTEXT_EVENTS`, each labeled with its own event.
function promptContextParts(
  entries: readonly PendingPromptContext[],
): ({ readonly type: "text"; readonly text: string } | undefined)[] {
  const byEvent = new Map<PromptContextEvent, string[]>();
  for (const entry of entries) {
    byEvent.set(entry.event, [...(byEvent.get(entry.event) ?? []), entry.context]);
  }

  return PROMPT_CONTEXT_EVENTS.map((claudeEvent) =>
    hookContextPart(claudeEvent, byEvent.get(claudeEvent) ?? []),
  );
}

// The hidden message that holds the parts that have text, in order.
function hookContextMessage(
  parts: readonly ({ readonly type: "text"; readonly text: string } | undefined)[],
): BeforeAgentStartEventResult | undefined {
  const content = parts.filter((part) => part !== undefined);
  if (content.length === 0) {
    return undefined;
  }

  return { message: { customType: HOOK_CONTEXT_MESSAGE_TYPE, content, display: false } };
}

// ──────────────────────────────────────────────────────────────────────────
// Rebuild (DISP-02 / DISP-04)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Where the flattened hooks of one config were declared, and the slots
 * (`<event>|<group>|<handler>`) that stay out of the buckets.
 */
interface HookSource {
  readonly originOf: (groupIndex: number, handlerIndex: number) => HookOrigin;
  readonly spent: ReadonlySet<string>;
}

const PLUGIN_HOOK_SOURCE: HookSource = {
  originOf: () => PLUGIN_HOOK_ORIGIN,
  spent: new Set(),
};

/**
 * DISP-02 / DISP-04: rebuild the per-Claude-event buckets from the cached
 * parsed configs. Synchronous, zero disk I/O, sub-ms on realistic catalogs.
 *
 * Cross-scope cache walk: `routingTable` is a single module-global Map,
 * and `parsedConfigCache` is the cross-scope authoritative source
 * (install / uninstall / update / reinstall / disable mutators wire
 * `addPluginConfigToCache` and `removePluginConfigFromCache` into their
 * per-plugin locks, and `hydrateCacheFromDisk` rebuilds the cache from
 * each scope's state at factory time). Rebuild walks the entire cache
 * so sequential per-scope rebuild calls (the registerHooksBridge boot
 * loop and applyReconcile's per-scope loop) do not wipe each other's
 * buckets.
 *
 * Bucket assignment is verbatim against the declared event name (D-58-06):
 * `hooks.json` declares either `PostToolUse` or `PostToolUseFailure`, and
 * the rebuild populates exactly the bucket the declaration named. The
 * `event.isError` split for `tool_result` is a dispatch-time concern in the
 * composite handler, not a rebuild-time concern.
 *
 * Sort order: cross-plugin via `compareByNameThenScope` (project before
 * user, alphabetical by pluginId); within-plugin via `declarationIndex`
 * ascending (preserves source-file order across the
 * (event, group, handler) flattening).
 *
 * Empty buckets get an empty array so the keyset stays pinned to
 * BUCKET_A_EVENTS rather than growing and shrinking with the cache.
 */
function rebuildRoutingTablesWith(routingState: EventRouterRoutingState): void {
  // Pre-seed every bucket so an empty cache still clears any stale entries
  // from a prior rebuild (e.g. uninstall / disable of the last
  // hooks-declaring plugin across both scopes).
  const buckets = new Map<BucketAEvent, RoutingEntry[]>();
  for (const event of BUCKET_A_EVENTS) {
    buckets.set(event, []);
  }

  // Collect every cache entry across both scopes in cross-plugin sort
  // order; declarationIndex is assigned during flatten.
  const claims = collectAllCachedPlugins(routingState).map((entry) => ({
    ...hookClaim(entry),
    entry,
  }));
  const holders = hookNameHolders(claims);

  for (const claim of claims) {
    if (holders.get(claim.prefix) === claim) {
      flattenPluginIntoBuckets(claim.entry, buckets, PLUGIN_HOOK_SOURCE);
    }
  }

  // D-RG10-03: a skill's hooks run after every plugin's own hooks.
  for (const share of routingState.skillHookShares.values()) {
    flattenPluginIntoBuckets(share, buckets, {
      originOf: skillHookOrigin(share),
      spent: share.spent,
    });
  }

  for (const [event, list] of buckets) {
    routingState.setRoutingBucket(event, list);
  }
}

/** Route mutation operations bound to one extension-lifecycle runtime. */
export interface HooksRouting {
  readonly hookNameClaims: () => readonly HookNameClaim[];
  readonly readAndCachePluginHooks: (opts: ReadAndCachePluginHooksOptions) => Promise<void>;
  readonly removePluginConfigFromCache: (
    scope: Scope,
    marketplace: string,
    pluginId: string,
  ) => void;
  readonly rebuildRoutingTables: () => void;
  /**
   * D-RG10-03: stores one start of a skill's hooks and rebuilds the routing
   * tables after every outcome, so a start that registers nothing also takes
   * the skill's earlier hooks out of the buckets (D-RG10-02). It advances no
   * generation.
   */
  readonly startSkillHooks: (input: SkillHooksInput) => SkillHooksStartOutcome;
  /**
   * D-RG10-02: ends the earlier start of a skill of `scope`, for a start that
   * stops before `startSkillHooks`, and rebuilds the routing tables.
   */
  readonly endSkillHooks: (scope: Scope, skill: string) => void;
  /**
   * D-RG10-02: the count of plugin hook drops, which a start takes before its
   * state read and passes to `startSkillHooks` as `drops`.
   */
  readonly pluginHookDrops: () => number;
}

/**
 * Bind install/uninstall route effects to an explicitly supplied runtime owner
 * and the one required hooks read port.
 */
export function createHooksRouting(runtime: HooksRuntime, reader: HooksFileReader): HooksRouting {
  const routingState = createRoutingStateOperations(runtime);
  function rebuildRoutingTables(): void {
    rebuildRoutingTablesWith(routingState);
    void runtime.fileEvents?.refresh();
  }

  return {
    hookNameClaims: () => Array.from(routingState.parsedConfigEntries().values(), hookClaim),
    async readAndCachePluginHooks(opts: ReadAndCachePluginHooksOptions): Promise<void> {
      await readAndCachePluginHooksWith(reader, routingState, opts);
    },
    /**
     * D-RG10-02: the plugin's skill hooks leave with it, so a disable, an
     * uninstall, an update, or a reset stops them at the caller's rebuild; after
     * an update, the next start of the skill arms the new hooks.
     */
    removePluginConfigFromCache(scope: Scope, marketplace: string, pluginId: string): void {
      routingState.deleteParsedConfig(cacheKey(scope, marketplace, pluginId));
      dropPluginSkillHooks(runtime, scope, marketplace, pluginId);
    },
    rebuildRoutingTables,
    startSkillHooks(input: SkillHooksInput): SkillHooksStartOutcome {
      const outcome = storeSkillHooks(routingState, input);
      rebuildRoutingTables();
      return outcome;
    },
    endSkillHooks(scope: Scope, skill: string): void {
      endSkillHookShares(routingState, scope, skill);
      rebuildRoutingTables();
    },
    pluginHookDrops: runtime.pluginHookDrops,
  };
}

function hookClaim(entry: CacheEntry): HookNameClaim {
  const { scope, marketplace, pluginId, prefix, installedAt } = entry;
  return { scope, prefix, installedAt, key: `${pluginId}@${marketplace}` };
}

/**
 * Collect every cache entry across both scopes for the rebuild walk.
 * Cross-plugin sort by `compareByNameThenScope` -- project before user,
 * alphabetical by pluginId.
 *
 * The cache is the authoritative source for "currently dispatchable
 * hooks plugins": install / uninstall / update / reinstall / disable
 * keep it in lockstep with state.json + on-disk hooks.json, and
 * `hydrateCacheFromDisk` rebuilds it from each scope's state at factory
 * time. A plugin that exists in state.json but not in the cache (the
 * first-install window before install has run `addPluginConfigToCache`,
 * or a parse failure routed through hookDebugLog) is correctly absent
 * from the routing table -- reconcile-apply calls rebuild again after
 * the install path's addPluginConfigToCache lands.
 */
function collectAllCachedPlugins(routingState: EventRouterRoutingState): CacheEntry[] {
  const collected = Array.from(routingState.parsedConfigEntries().values());

  collected.sort((a, b) =>
    compareByNameThenScope(
      { name: a.pluginId, scope: a.scope },
      { name: b.pluginId, scope: b.scope },
    ),
  );

  return collected;
}

/**
 * The routed parse of a group's matcher, by the event's matcher rule: a name
 * for a command name (D-PG6-19), a canonical model name (D-RG3-01), or a
 * notification type (D-RG9-03), none for an event with no upstream matcher,
 * and a tool name for the rest.
 */
function routedMatcher(claudeEvent: BucketAEvent, rawMatcher: string): ParsedMatcher {
  switch (MATCHER_RULES[claudeEvent]) {
    case "tool":
    case "closed-set":
      return parseMatcher(rawMatcher);
    case "none":
      return parseMatcher("");
    case "name":
    case "model-name":
    case "notification-type":
      return parseNameMatcher(rawMatcher, claudeEvent);
  }
}

/**
 * Push one matcher group's handlers into its event bucket, in declaration
 * order. Returns the next `declarationIndex` so the caller's running counter
 * stays continuous across every group and event of one plugin.
 */
function pushGroupHandlers(
  cacheEntry: HooksEntry,
  bucket: RoutingEntry[],
  group: HooksConfig[BucketAEvent] extends readonly (infer G)[] ? G : never,
  position: { readonly claudeEvent: BucketAEvent; readonly groupIndex: number },
  startIndex: number,
  source: HookSource,
): number {
  const { claudeEvent, groupIndex } = position;
  const rawMatcher = group.matcher ?? "";
  const matcher = routedMatcher(claudeEvent, rawMatcher);
  let declarationIndex = startIndex;

  for (let handlerIndex = 0; handlerIndex < group.hooks.length; handlerIndex++) {
    const handlerDecl = group.hooks[handlerIndex];
    // MATCH-03 / D-61-02 always-present-with-sentinel: a missing key means the
    // handler declared no `if` field, so it falls back to MATCH_ALL_IF.
    const key = `${claudeEvent}|${groupIndex}|${handlerIndex}`;
    if (handlerDecl === undefined || source.spent.has(key)) {
      continue;
    }

    bucket.push({
      scope: cacheEntry.scope,
      marketplace: cacheEntry.marketplace,
      pluginId: cacheEntry.pluginId,
      resolvedSource: cacheEntry.resolvedSource,
      claudeEvent,
      matcher,
      rawMatcher,
      handlerDecl,
      declarationIndex,
      origin: source.originOf(groupIndex, handlerIndex),
      ifPredicate: cacheEntry.ifPredicates.get(key) ?? MATCH_ALL_IF,
      options: cacheEntry.options,
    });

    declarationIndex += 1;
  }

  return declarationIndex;
}

/**
 * Flatten a single plugin's HooksConfig into the per-event buckets.
 * declarationIndex is monotonic across the (event, group, handler) walk so
 * within-plugin source order is preserved when the bridge merges multiple
 * plugins' entries into the same bucket.
 */
function flattenPluginIntoBuckets(
  cacheEntry: HooksEntry,
  buckets: Map<BucketAEvent, RoutingEntry[]>,
  source: HookSource,
): void {
  let declarationIndex = 0;

  for (const [eventName, groups] of Object.entries(cacheEntry.config)) {
    const claudeEvent = eventName as BucketAEvent;
    const bucket = buckets.get(claudeEvent);
    if (bucket === undefined) {
      // Unknown event names are filtered by the parser; defensive skip.
      continue;
    }

    for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
      const group = groups[groupIndex];
      if (group !== undefined) {
        declarationIndex = pushGroupHandlers(
          cacheEntry,
          bucket,
          group,
          { claudeEvent, groupIndex },
          declarationIndex,
          source,
        );
      }
    }
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Factory-time hydrate (DISP-02 cold-start path)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Result of the hydrate pass for a single scope: the fully-constructed
 * ScopedLocations. registerHooksBridge needs it to call
 * rebuildRoutingTables() per scope after hydrate completes; the state the
 * pass loaded is consumed inside the pass and not carried back out.
 */
interface HydratedScope {
  readonly loc: ScopedLocations;
}

/** True while awaited work still belongs to the lifecycle that started it. */
type GenerationGuard = () => boolean;

/**
 * Where Pi's agent loop is (HKRL-03): idle, inside a model turn, or between
 * two turns of a run, where the run's next model call is still to come. A
 * turn that ends the work with a message queued counts as `turn`: Pi gives
 * that message the next model call and reads a steer only after it.
 */
type RunPhase = "idle" | "turn" | "between";

/**
 * HKRL-03: whether the next model call of the run reads a context steered at
 * a compaction now, moved by Pi's run events. Pi's `runLoop` reads its
 * steering queue after a turn ends and, when that read finds nothing, again
 * after the preparation that compacts; the retry after an overflow reads it
 * first. So the next call reads the steer when no steer waits ahead of it and,
 * between two turns, no follow-up takes the call.
 */
interface RunPhaseTracker {
  readonly turnStarted: () => void;
  readonly turnEnded: (turn: FollowUpTurnEnd) => void;
  readonly inputQueued: (event: InputEvent) => void;
  readonly runEnded: (stillQueued: boolean) => void;
  readonly nextCallReadsSteer: (willRetry: boolean) => boolean;
}

// HKRL-03: the bridge's tool and prompt context, which waits for the turn
// end; Pi appends it to the session there, so it takes no model call. A
// steered SessionStart context of the same type is read by the next poll
// before any turn end.
function isHeldHookContext(message: AgentMessage): boolean {
  return (
    message.role === "custom" &&
    (message.customType === TOOL_CONTEXT_CUSTOM_TYPE ||
      message.customType === HOOK_CONTEXT_MESSAGE_TYPE)
  );
}

// HKRL-03: the follow-up texts left once each queued message takes one, or
// undefined when a queued message is not a follow-up that an input queued.
// Pi's `pendingMessages` holds the queued steers, else the queued follow-ups,
// with nothing that tells the two apart; a queued text that no follow-up
// input gave, as a steer's or an expanded template's, counts as a steer.
function remainingFollowUps(
  followUps: readonly string[],
  queued: readonly AgentMessage[],
): readonly string[] | undefined {
  let rest = followUps;
  for (const message of queued) {
    const text = userMessageText(message);
    const index = text === undefined ? -1 : rest.indexOf(text);
    if (index < 0) {
      return undefined;
    }

    rest = [...rest.slice(0, index), ...rest.slice(index + 1)];
  }

  return rest;
}

/**
 * HKRL-03: one registration's run phase. At a turn end, a queued message
 * that is not a follow-up waits ahead of a steer, and queued follow-ups take
 * the next call when the turn ends the work, which also reads them; after a
 * tool call the call for its results comes first and reads the steer. A
 * steer input waits ahead of a steer sent after it. A follow-up input keeps
 * its text until the run reads that follow-up or a run ends with no user
 * input queued. A model call that ends in `error` or `aborted` ends the run
 * without reading the follow-up queue, and Pi's retry of that call reads it.
 * The tracker sees only the input that passes the `input` handlers: a typed
 * steer or follow-up, or one that an extension sends with `sendUserMessage`.
 * A custom message that an extension steers with `sendMessage` is hidden
 * from it, and a steer that another extension's `input` handler still holds
 * when a turn ends is not in `pendingMessages` yet.
 */
function createRunPhaseTracker(): RunPhaseTracker {
  let phase: RunPhase = "idle";
  let steerWaits = false;
  let followUps: readonly string[] = [];
  return {
    turnStarted: () => {
      phase = "turn";
    },
    turnEnded: (turn) => {
      const queued = turn.context.pendingMessages.filter((message) => !isHeldHookContext(message));
      const rest = remainingFollowUps(followUps, queued);
      const readsQueued = queued.length > 0 && endsTheWork(turn.message);
      steerWaits = rest === undefined;
      phase = readsQueued ? "turn" : "between";
      if (readsQueued && rest !== undefined) {
        followUps = rest;
      }
    },
    inputQueued: (event) => {
      if (event.streamingBehavior === "followUp") {
        followUps = [...followUps, event.text];
      }

      steerWaits ||= event.streamingBehavior === "steer";
    },
    runEnded: (stillQueued) => {
      phase = "idle";
      if (!stillQueued) {
        followUps = [];
      }
    },
    nextCallReadsSteer: (willRetry) => !steerWaits && (willRetry || phase === "between"),
  };
}

/**
 * The hooks bridge's read port: the one filesystem read both the routing and
 * the hydration chain perform, behind one substitutable object.
 *
 * One member and no more (D-09-05). Widening it into a general filesystem
 * facade would put verbs nothing asked about behind a seam; `mkdir` in
 * `ensureSharedDataDir` keeps calling `fs` directly.
 *
 * The port is REQUIRED at both factories and has no `?` and no `DEFAULT_*`
 * fallback, so a new call site cannot let the obligation go quiet -- the
 * composition root supplies the real implementation and the compiler keeps
 * asking everywhere else.
 *
 * NFR-10: the port replaces the syscall, never the `assertPathInside`
 * containment chokepoint in front of it. Callers still own containment exactly
 * as they did, and an injected reader buys no path authority.
 */
export interface HooksFileReader {
  /**
   * Read `hooksJsonPath` as utf-8. The path arrives already contained; an
   * implementation performs no resolution, joining or normalization of its own.
   */
  readonly readHooksJson: (hooksJsonPath: string) => Promise<string>;
}

/**
 * The hooks read port plus the persisted-state operations hydration
 * additionally needs. The `extends` composes that port's single member into
 * this bundle; it does not claim a dependency bundle is a kind of file reader.
 */
export interface HooksHydrationDeps extends HooksFileReader {
  readonly stagedSkillName?: HookToolViewSources["stagedSkillName"];
  readonly loadState: (extensionRoot: string) => Promise<ExtensionState>;
  /** D-PG6-07: the names of a record's MCP servers, from the one reader of them (MREC-01/02). */
  readonly readMcpServerNames: McpServerNamesReader;
  /** Reads only the server origins the session may disclose in hook inputs. */
  readonly readHookMcpOrigins?: (
    cwd: string,
    trusted: boolean,
    servers: Pick<RegisterHooksBridgeOptions, "memoryServers" | "adapterServerNames">,
  ) => Promise<HooksRuntime["configuredMcpServer"]>;
  /** D-PO1-03: the option values that the user saved, read once for each hydration. */
  readonly readSavedOptions: (user: ScopedLocations) => Promise<SavedOptions>;
}

/**
 * The options every hooks-bridge registration entry point takes.
 *
 * One declaration rather than four matching spellings, so `cwd` and
 * `executor` each resolve every read to a single home. `executor` is the
 * injection seam documented on `registerHooksBridgeWith`: the sole
 * production caller omits it and runs on the `routeHookHandler` default.
 */
/** D-PG6-18 / D-PG6-19: the prompt template or skill a typed line expands, in Claude form. */
export interface TypedExpansion {
  readonly commandName: string;
  readonly commandArgs: string;
  readonly commandSource?: string;
}

/** D-PG6-18: names what a typed line expands, or nothing for a line that expands nothing. */
export type TypedExpansionResolver = (
  text: string,
  ctx: ExtensionContext,
) => Promise<TypedExpansion | undefined>;

export interface RegisterHooksBridgeOptions {
  readonly cwd: string;
  readonly executor?: HookExecutor;
  /**
   * D-PG6-18: the extension factory passes the resolver over Pi's commands
   * and the skill alias table, so a typed line that names a template or a
   * skill runs its UserPromptExpansion hooks. A registration without one
   * runs the event for no line.
   */
  readonly resolveTypedExpansion?: TypedExpansionResolver;
  /**
   * HEVT-07: whether pi-subagents announced a run id as a run in a background
   * runner, whose child runs its own SubagentStart and SubagentStop. The
   * extension factory passes its bus reader; a registration without one
   * treats every run as one in the parent's process.
   */
  readonly isBackgroundRun?: (runId: string) => boolean;
  /**
   * When this Pi process started, in epoch milliseconds; a fork whose header
   * is not older was made by this launch (D-PG6-15). Defaults to
   * `performance.timeOrigin`.
   */
  readonly processStartedAt?: number;
  /**
   * D-RG7-05: the mark of the extension's own model switches. The extension
   * factory passes the one mark that it gives the run record, so a switch to
   * a skill's or a command's model, and the switch back, runs no
   * PostModelSwitch hook. A registration without one skips no switch.
   */
  readonly ownModelSwitches?: OwnModelSwitches;
  /**
   * D-PO5-04: the live set of the keys that this session registered with
   * pi-mcp-adapter in memory. The extension factory passes the one set that it
   * gives the judge of the tool limits, so a hook and a limit place each tool
   * on the same server. A child in Pi's own process has no MCP server and
   * passes none.
   */
  readonly memoryServers?: ReadonlySet<string>;
  /** Includes imported server keys in namespace ambiguity checks. */
  readonly adapterServerNames?: () => readonly string[];
  /**
   * D-RG9-01: the idle clock's delay, timer, and background runs. The
   * extension factory passes them, so a run that ends in the terminal runs the
   * idle Notification hooks after the delay. A registration without them
   * registers no idle site.
   */
  readonly idleNotification?: IdleNotificationOptions;
  /**
   * ISO-04 / D-SI-01: the relation of the two scope roots of a working
   * folder. The factory hydrate takes the project scope of `cwd` only while
   * the roots are distinct, and the `session_start` hydrate only while Pi
   * also trusts the project, since the user scope already reads a shared
   * store. Defaults to `scopeRootsRelation`.
   */
  readonly scopeRootsRelation?: (cwd: string) => Promise<ScopeRootsRelation>;
}

/** Hooks hydration operations bound to one required state reader. */
export interface HooksHydration {
  /** `projectTrusted` is Pi's answer for the project at `cwd` (`ctx.isProjectTrusted()`). */
  readonly hydrateProjectScopeForCwd: (cwd: string, projectTrusted: boolean) => Promise<void>;
  /**
   * D-PG6-07: re-reads both scopes' plugin MCP servers from their state, so a
   * plugin that a load's autoapply installed or enabled after the hydrates
   * names its servers in the same session. `projectTrusted` is Pi's answer for
   * the project at `cwd`; an untrusted project names no server. `scopeRoots`
   * says whether the user's store is this project's too (D-SI-01). It writes no
   * state and reaches no network.
   */
  readonly refreshMcpServers: (
    cwd: string,
    projectTrusted: boolean,
    scopeRoots: ScopeRootsRelation,
  ) => Promise<void>;
  /** Registers the bridge and resolves to what it gives the extension's load (HOOKLATESS-D1). */
  readonly registerHooksBridge: (
    pi: ExtensionAPI,
    opts: RegisterHooksBridgeOptions,
  ) => Promise<HooksBridge>;
}

/**
 * What a registered bridge gives the extension's load. `runLateSessionStart`
 * makes the two SessionStart runs that a load can owe, each once:
 *
 *   - After a load with Pi's `startup` resources reason, in print, json, or
 *     rpc mode, the hooks of the plugins that gained a SessionStart route since
 *     the session's own SessionStart, as Claude Code's headless runner does for
 *     a plugin that loads after the session started (HOOKLATESS-D1).
 *   - After `/new`, a resume in the session, or a fork, in every mode, the MCP
 *     tool hooks, which the session's own SessionStart leaves out (D-RG14-05).
 *
 * Both runs have the source of the session's own SessionStart. The load waits
 * at most 10 seconds for them together; a run that takes longer goes on, and
 * its context waits for the next prompt. It never throws (NFR-2).
 */
export interface HooksBridge {
  /** Register after tool limits and agent checks have had a chance to refuse the launch. */
  readonly registerWorktrees: (
    localAgent: (
      name: string,
      cwd: string,
      trusted: boolean,
    ) => Promise<{ readonly file: string; readonly worktree: boolean } | undefined>,
  ) => void;

  readonly shellPreflight: (
    ctx: ExtensionContext,
    toolCallId?: string,
    signal?: AbortSignal,
  ) => (
    input: Omit<SkillShellRequest, "invokedBy" | "toolCallId"> & { readonly index: number },
  ) => Promise<SkillShellDecision>;

  readonly runLateSessionStart: (
    reason: ResourcesDiscoverEvent["reason"],
    ctx: ExtensionContext,
  ) => Promise<void>;
}

type RegistrationCallbackFactory<Args extends readonly unknown[], Result> = (
  capturedGeneration: number,
) => (...args: Args) => Result;

function bindRegistrationCallback<Args extends readonly unknown[], Result>(
  runtime: HooksRuntime,
  capturedGeneration: number,
  callbackForGeneration: RegistrationCallbackFactory<Args, Result>,
  isOpen: () => boolean,
): (...args: Args) => Result | undefined {
  const callback = callbackForGeneration(capturedGeneration);
  return (...args: Args): Result | undefined => {
    if (runtime.currentGeneration() !== capturedGeneration || !isOpen()) {
      return undefined;
    }

    return callback(...args);
  };
}

/**
 * D-59-02 factory-time hydrate. Walks both scopes (user via
 * `getAgentDir()` indirection through `locationsFor`, project via
 * `opts.cwd`), reads each scope's state, then for every installed plugin
 * whose `resources.hooks` is non-empty reads the on-disk hooks.json (at
 * `<hooksDir>/<generatedName>/hooks.json` -- the same generatedName
 * convention skills/prompts use under their target dirs), parses it via
 * the domain layer, and populates parsedConfigCache.
 *
 * Parse failures (invalid JSON, schema mismatch, supportability trip) are
 * non-fatal: the per-plugin reason is routed through `hookDebugLog` (the
 * OBS-01 seam) and the cache entry is omitted. Reconcile flips the plugin
 * to `(unavailable) {unsupported hooks}` on the next state read, so a
 * silent omission here is the correct factory-time disposition.
 *
 * ISO-04: while the project scope root of `opts.cwd` and the user scope root
 * are not two folders, the project scope is skipped, so a shared store is
 * hydrated, reaped, and swept once, as the user scope.
 *
 * D-PO1-01: the saved option values stand in the user scope only, so one read
 * serves both scopes.
 */
async function hydrateCacheFromDisk(
  opts: RegisterHooksBridgeOptions,
  reader: HooksHydrationDeps,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
): Promise<readonly HydratedScope[]> {
  const hydrated: HydratedScope[] = [];
  const relate = opts.scopeRootsRelation ?? scopeRootsRelation;
  const projectLoads = (await relate(opts.cwd)).kind === "distinct";
  const saved = await reader.readSavedOptions(locationsFor("user", opts.cwd));
  if (!generationIsCurrent()) {
    return hydrated;
  }

  for (const scope of SCOPES) {
    if (scope === "project" && !projectLoads) {
      continue;
    }

    const loc = locationsFor(scope, scope === "project" ? opts.cwd : homedir());

    let state: ExtensionState;
    try {
      // eslint-disable-next-line no-await-in-loop -- each scope's hydrate writes the shared routing table
      state = await reader.loadState(loc.extensionRoot);
      // The project of this read is a guess until the session starts, and so is
      // whether the store is the project's too. The records of the project scope
      // are listed, so a read at the session's start that fails does not make
      // them look removed (D-FCH-04).
      if (scope === "user") {
        const store = { state, loc, cwd: opts.cwd, isShared: true };
        routingState.setListedHooks(scope, listedHookKeys(store));
      }
    } catch (err) {
      // A corrupt state.json should not block the bridge from coming up;
      // route the detail through the OBS-01 seam and use the default state
      // (zero plugins) for this scope so the rebuild step still runs.
      hookDebugLog(
        `hydrate: loadState failed for scope=${scope} extensionRoot=${loc.extensionRoot}: ${errorMessage(err)}`,
      );
      state = { ...DEFAULT_STATE };
    }

    // MATCH-03 projectRoot fallback: pass opts.cwd as cwd +
    // projectRoot for project scope; user-scope hydrate paths use
    // homedir-rooted paths so opts.cwd is the right "current project"
    // anchor for path globs.
    // eslint-disable-next-line no-await-in-loop -- each scope's hydrate writes the shared routing table
    await hydrateScopeFromState(
      { state, loc, cwd: opts.cwd, saved },
      reader,
      routingState,
      generationIsCurrent,
    );
    hydrated.push({ loc });
  }

  return hydrated;
}

/** The installation state of one scope, and where it was read. */
interface ScopeStore {
  readonly state: ExtensionState;
  readonly loc: ScopedLocations;
  readonly cwd: string;
  /**
   * D-SI-01: true for a user store that is known to be the store of the
   * session's project too. Its records then name either scope.
   */
  readonly isShared?: boolean;
}

/** What one scope's hydration reads from. */
interface ScopeHydration extends ScopeStore {
  readonly saved: SavedOptions;
}

/** The marketplace records that belong to a store, by name (D-SI-01). */
function storeMarketplaces({
  state,
  loc,
  isShared = false,
}: Pick<ScopeStore, "state" | "loc" | "isShared">): [
  string,
  ExtensionState["marketplaces"][string],
][] {
  return Object.entries(state.marketplaces).filter(
    ([, marketplace]) => isShared || marketplace.scope === loc.scope,
  );
}

/**
 * Per-scope hydrate: iterate the marketplaces of the store, skip disabled
 * records (ENBL-14), find plugins with declared hook resources, read +
 * parse each hooks.json, and populate the cache. Parse failures are logged
 * through hookDebugLog and skipped (the resolver flips installable: false on
 * the next reconcile). The scope's plugin MCP servers come last, from every
 * enabled record, with hooks or not (D-PG6-07).
 */
async function hydrateScopeFromState(
  { saved, ...store }: ScopeHydration,
  reader: HooksHydrationDeps,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
): Promise<void> {
  for (const { record, origin, ...target } of hydrateTargets(store)) {
    const options = recordedOptionsOf(record, saved.of(optionOwnerOf(target.pluginId, origin)));
    // eslint-disable-next-line no-await-in-loop -- each plugin's hydrate writes the shared routing table
    await tryHydrateOnePlugin(reader, routingState, generationIsCurrent, { ...target, options });
    if (!generationIsCurrent()) {
      return;
    }
  }

  const servers = await storeMcpServers(store, reader);
  if (!generationIsCurrent()) {
    return;
  }

  routingState.setMcpServers(store.loc.scope, servers);
}

/** The plugin MCP servers of a store's enabled records (D-PG6-07). */
function storeMcpServers(
  store: Pick<ScopeStore, "state" | "loc" | "isShared">,
  reader: HooksHydrationDeps,
): Promise<McpServerEntry[]> {
  const marketplaces = storeMarketplaces(store).map(([, marketplace]) => marketplace);
  return mcpServerEntries(marketplaces, store.loc, reader.readMcpServerNames);
}

/** The config keys of every enabled plugin of a store with recorded hooks. */
function listedHookKeys(store: ScopeStore): string[] {
  return hydrateTargets(store).map(({ scope, marketplace, pluginId }) =>
    cacheKey(scope, marketplace, pluginId),
  );
}

/** The hydration targets of every enabled plugin of a store with recorded hooks. */
function hydrateTargets(store: ScopeStore): RecordedHooksTarget[] {
  const { loc, cwd } = store;
  return storeMarketplaces(store).flatMap(([mpName, mpRecord]) =>
    Object.entries(mpRecord.plugins)
      // ENBL-14 / D-100-05: a disabled plugin's hooks must not re-register.
      // ENBL-18 keeps `resources.hooks` populated on a disabled record, so a
      // file restored by any means would hydrate again -- this guard is what
      // stops it. Read through the single predicate so this site cannot
      // drift from ENBL-05.
      .filter(([, plugin]) => !isRecordedButDisabled(plugin))
      // D-57-03: `resources.hooks` carries the per-plugin hooks-container-dir
      // generatedName; the on-disk file is `<hooksDir>/<generatedName>/hooks.json`.
      // Zero or one entry today; iterate defensively for forward-compat.
      .flatMap(([pluginId, pluginRecord]) =>
        pluginRecord.resources.hooks.map((slug) => ({
          scope: loc.scope,
          marketplace: mpName,
          pluginId,
          prefix: componentPrefix(pluginId, pluginRecord),
          installedAt: pluginRecord.installedAt,
          resolvedSource: pluginRecord.resolvedSource,
          record: pluginRecord,
          origin: mpRecord,
          hooksJsonPath: path.join(loc.hooksDir, slug, "hooks.json"),
          hooksDir: loc.hooksDir,
          cwd,
        })),
      ),
  );
}

/**
 * One plugin's hydration target.
 *
 * `resolvedSource` is deliberately a plain `string`, not `AbsolutePluginRoot`:
 * state.json round-trips the field through an unconstrained `Type.String()`,
 * so the brand validation belongs inside this function, at the boundary the
 * corrupted record actually crosses.
 */
interface HydrateOnePluginTarget {
  readonly prefix: string;
  readonly installedAt: string;
  readonly scope: Scope;
  readonly marketplace: string;
  readonly pluginId: string;
  readonly resolvedSource: string;
  readonly options: ResolvedOptions;
  readonly hooksJsonPath: string;
  readonly hooksDir: string;
  readonly cwd: string;
}

/** A hydration target whose options are not resolved yet, with the record that declares them. */
interface RecordedHooksTarget extends Omit<HydrateOnePluginTarget, "options"> {
  readonly record: Pick<PluginInstallRecord, "userConfig">;
  /** The marketplace record, whose source says whose saved values the plugin gets (D-PO-06). */
  readonly origin: MarketplaceOrigin;
}

async function tryHydrateOnePlugin(
  reader: HooksFileReader,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
  target: HydrateOnePluginTarget,
): Promise<void> {
  const { scope, marketplace, pluginId, resolvedSource, options, hooksJsonPath, hooksDir, cwd } =
    target;
  // Defense-in-depth (NFR-10): state.json is normally written only by this
  // extension, but the slug component (`pluginRecord.resources.hooks[i]`) is
  // state-supplied data. A corrupted state record (third-party tampering or
  // future schema mismatch) carrying a traversal slug like `"../../etc"` must
  // not let the hooks.json read escape `loc.hooksDir`. Mirror the WRITE-site
  // guard at this READ site.
  try {
    await assertPathInside(hooksDir, hooksJsonPath, "hooks.json hydrate path");
  } catch (err) {
    hookDebugLog(
      `hydrate: containment violation for ${scope}/${marketplace}/${pluginId} at ${hooksJsonPath}: ${errorMessage(err)}`,
    );
    return;
  }

  if (!generationIsCurrent()) {
    return;
  }

  // `resolvedSource` round-trips through `Type.String()` on state.json,
  // which does not constrain shape. Brand-validate at the hydrate boundary
  // so a corrupted record (empty / relative / traversal) is dropped here
  // instead of silently flowing to `CLAUDE_PLUGIN_ROOT` on dispatch.
  let branded: AbsolutePluginRoot;
  try {
    branded = asAbsolutePluginRoot(resolvedSource);
  } catch (err) {
    hookDebugLog(
      `hydrate: invalid resolvedSource for ${scope}/${marketplace}/${pluginId}: ${errorMessage(err)}`,
    );
    return;
  }

  let raw: string;
  try {
    raw = await reader.readHooksJson(hooksJsonPath);
  } catch (err) {
    hookDebugLog(
      `hydrate: read failed for ${scope}/${marketplace}/${pluginId} at ${hooksJsonPath}: ${errorMessage(err)}`,
    );
    return;
  }

  if (!generationIsCurrent()) {
    return;
  }

  // MATCH-03 projectRoot fallback: cwd doubles as projectRoot;
  // homedir from `os.homedir()` anchors `~`-prefixed path globs.
  const ifCtx = { homedir: homedir(), cwd, projectRoot: cwd };
  const result = parseHooksConfig(raw, ifCtx, compileIfPredicate);
  if (!result.ok) {
    hookDebugLog(`hydrate: parse failed for ${scope}/${marketplace}/${pluginId}: ${result.reason}`);
    return;
  }

  routingState.setParsedConfig(cacheKey(scope, marketplace, pluginId), {
    scope,
    marketplace,
    pluginId,
    prefix: target.prefix,
    installedAt: target.installedAt,
    resolvedSource: branded,
    config: result.value,
    ifPredicates: result.ifPredicates,
    options,
  });
}

// ──────────────────────────────────────────────────────────────────────────
// registerHooksBridge (DISP-01 / DISP-02 / DISP-03)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Project-scope deferred-hydrate entrypoint. The factory at index.ts has no
 * access to a project cwd at extension-load time (Pi's `resources_discover`
 * event is the first signal that delivers `event.cwd`), so the factory's
 * factory-time `registerHooksBridge(pi, { cwd: homedir() })` call hydrates
 * ONLY the user scope correctly -- project hydration uses the wrong cwd
 * (it falls back to homedir) and silently misses real project entries.
 *
 * This helper re-runs project-scope hydrate against the correct cwd at the
 * first `resources_discover` event, BEFORE `applyReconcile` runs its
 * per-scope `rebuildRoutingTables` call. The user scope is untouched (its
 * factory-time hydrate already used homedir correctly).
 *
 * DISP-02: cache mutations only; no pi.on, no epoch bump, no rebuild --
 * the caller's `applyReconcile` rebuilds the routing tables per scope.
 *
 * D-LOC-01: `projectTrusted` is Pi's answer for the project at `cwd`. It is
 * recorded for the command-time writer, and an untrusted project caches no
 * config, as Claude Code loads no project-scope plugin before trust. It keeps
 * no project-scope skill hook either (D-RG10-03).
 */
async function hydrateProjectScopeForCwdWith(
  reader: HooksHydrationDeps,
  cwd: string,
  projectTrusted: boolean,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
): Promise<void> {
  // WR-01: factory-time hydrate ran with `cwd = homedir()` because
  // `resources_discover` had not fired yet, so any project-scope entries
  // in `parsedConfigCache` were hydrated against the wrong project root
  // (i.e. read from `<homedir>/.pi/...` state, not `<cwd>/.pi/...`). Clear
  // all project-scope entries before re-hydrating against the real cwd so
  // those phantom entries cannot leak into the next `rebuildRoutingTables`
  // pass. The user-scope entries are untouched -- their factory-time hydrate
  // used homedir correctly and remains valid across project-cwd changes.
  // Cache-key shape is `<scope>\x00<marketplace>\x00<pluginId>` (per
  // `cacheKey()`); we scope the delete to keys whose first segment is the
  // literal `"project"` token.
  const projectKeyPrefix = "project\x00";
  // WR-04: snapshot the key set BEFORE iterating + deleting.  ECMAScript
  // does specify that a Map iterator skips entries deleted during
  // iteration, so this is not a correctness change today -- it is a
  // contributor-hygiene change.  A casual reader of the original loop
  // would reach for `Array.from(...)` thinking they need a snapshot;
  // hoisting it here removes that cognitive friction.
  for (const key of Array.from(routingState.parsedConfigEntries().keys())) {
    if (key.startsWith(projectKeyPrefix)) {
      routingState.deleteParsedConfig(key);
    }
  }

  // D-PG6-07: an untrusted project and a state that fails to load name no server.
  routingState.setMcpServers("project", []);
  routingState.setListedHooks("project", undefined);
  routingState.recordProjectTrust(
    cwd,
    projectTrusted,
    await readProjectDisables(cwd, projectTrusted),
  );
  if (!projectTrusted) {
    dropProjectSkillHooks(routingState);
    hookDebugLog(`hydrate-project: cwd=${cwd} skipped: Pi does not trust the project`);
    return;
  }

  await hydrateStoreFromDisk(
    { loc: locationsFor("project", cwd), cwd },
    reader,
    routingState,
    generationIsCurrent,
  );
}

/**
 * D-SI-01: hydrates the user scope again for a session whose project has the
 * same scope root. The factory's hydrate knows no project, so it leaves out the
 * records that name the project scope. They belong to this store too, and they
 * run as the user scope's, whether or not Pi trusts the project.
 */
function hydrateSharedStore(
  reader: HooksHydrationDeps,
  cwd: string,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
): Promise<void> {
  return hydrateStoreFromDisk(
    { loc: locationsFor("user", cwd), cwd: homedir(), isShared: true },
    reader,
    routingState,
    generationIsCurrent,
  );
}

/** Reads one store's state and the saved option values, and hydrates its scope from them. */
async function hydrateStoreFromDisk(
  store: Omit<ScopeStore, "state">,
  reader: HooksHydrationDeps,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
): Promise<void> {
  const { loc } = store;
  const saved = await reader.readSavedOptions(locationsFor("user", loc.cwd));
  if (!generationIsCurrent()) {
    return;
  }

  let state: ExtensionState;
  try {
    state = await reader.loadState(loc.extensionRoot);
  } catch (err) {
    hookDebugLog(
      `hydrate-${loc.scope}: loadState failed for cwd=${loc.cwd} extensionRoot=${loc.extensionRoot}: ${errorMessage(err)}`,
    );
    return;
  }

  if (!generationIsCurrent()) {
    return;
  }

  routingState.setListedHooks(loc.scope, listedHookKeys({ ...store, state }));
  await hydrateScopeFromState(
    { ...store, state, saved },
    reader,
    routingState,
    generationIsCurrent,
  );
}

/** D-PG6-07: the plugin MCP servers of a store; a state that fails to load names none. */
async function scopeMcpServers(
  reader: HooksHydrationDeps,
  loc: ScopedLocations,
  isShared: boolean,
): Promise<McpServerEntry[]> {
  let state: ExtensionState;
  try {
    state = await reader.loadState(loc.extensionRoot);
  } catch (err) {
    hookDebugLog(
      `refresh-mcp-servers: loadState failed for scope=${loc.scope} extensionRoot=${loc.extensionRoot}: ${errorMessage(err)}`,
    );
    return [];
  }

  return storeMcpServers({ state, loc, isShared }, reader);
}

/** The session that a refresh of the server tables serves. */
interface McpServerRefresh {
  readonly cwd: string;
  readonly projectTrusted: boolean;
  readonly scopeRoots: ScopeRootsRelation;
}

/**
 * D-PG6-07: replaces both scopes' server tables with the servers their state
 * names now. A project Pi does not trust names none (D-LOC-01). The user scope of
 * a store that this project shares names the servers of every record there
 * (D-SI-01). Nothing changes when the generation goes stale during the reads.
 */
async function refreshMcpServersWith(
  reader: HooksHydrationDeps,
  { cwd, projectTrusted, scopeRoots }: McpServerRefresh,
  routingState: EventRouterRoutingState,
  generationIsCurrent: GenerationGuard,
): Promise<void> {
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  const [userServers, projectServers] = await Promise.all([
    scopeMcpServers(reader, user, scopeRoots.kind === "shared"),
    projectTrusted ? scopeMcpServers(reader, project, false) : [],
  ]);
  if (!generationIsCurrent()) {
    return;
  }

  routingState.setMcpServers("user", userServers);
  routingState.setMcpServers("project", projectServers);
}

/**
 * D-60-06: mkdir-p the per-session `_shared` data dir under `loc.dataRoot`
 * so SessionStart hooks can rely on `CLAUDE_ENV_FILE`'s containing
 * directory existing without the bridge re-checking on every dispatch.
 * Containment-guarded via `assertPathInside` per NFR-10; failures route
 * through `hookDebugLog` and sibling scope preparation continues. Idempotent
 * across `/reload`.
 */
async function ensureSharedDataDir(loc: ScopedLocations): Promise<void> {
  const sharedDir = path.join(loc.dataRoot, "_shared");
  try {
    await assertPathInside(loc.dataRoot, sharedDir, "_shared data dir");
    await mkdir(sharedDir, { recursive: true });
  } catch (err) {
    hookDebugLog(
      `registerHooksBridge: _shared mkdir failed for scope=${loc.scope}: ${errorMessage(err)}`,
    );
  }
}

/** The closure `compositeHandlerFor` returns for one Claude event. */
type CompositeHandler<E extends CompositeDispatchEvent> = (
  event: CompositeEventFor<E>,
  ctx: ExtensionContext,
) => Promise<CompositeReturnFor<E>>;

/**
 * D-PG6-18: the UserPromptExpansion handler of Pi's `input` event. It runs
 * the event's hooks once for a line the user typed, not for `extension`
 * input, when `resolve` names what the line expands and a hook is routed,
 * and only in a main session. Registered right after the UserPromptSubmit
 * handler, so a blocked prompt runs no expansion hook, and before the alias
 * and command handlers, so the hooks see the line as typed. The composite
 * handler checks the generation again after the resolver's await.
 */
function expansionInputHandler(
  runtime: HooksRuntime,
  handler: CompositeHandler<"UserPromptExpansion">,
  resolve: TypedExpansionResolver | undefined,
): (event: InputEvent, ctx: ExtensionContext) => Promise<InputEventResult | undefined> | undefined {
  return (event, ctx) =>
    !dispatchesInCurrentSession(runtime, "UserPromptExpansion") ||
    event.source === "extension" ||
    resolve === undefined ||
    runtime.getRoutingBucket("UserPromptExpansion").length === 0
      ? undefined
      : runTypedExpansion(event, ctx, handler, resolve);
}

// D-PG6-18 / NFR-2: a resolver that rejects runs no hook and lets the line go on.
async function runTypedExpansion(
  event: InputEvent,
  ctx: ExtensionContext,
  handler: CompositeHandler<"UserPromptExpansion">,
  resolve: TypedExpansionResolver,
): Promise<InputEventResult | undefined> {
  let expansion: TypedExpansion | undefined;
  try {
    expansion = await resolve(event.text, ctx);
  } catch (err) {
    hookDebugLog(`input: typed expansion not resolved: ${errorMessage(err)}`);
    return undefined;
  }

  if (expansion === undefined) {
    return undefined;
  }

  return handler(
    {
      command_name: expansion.commandName,
      command_args: expansion.commandArgs,
      ...(expansion.commandSource === undefined ? {} : { command_source: expansion.commandSource }),
      input: event,
    },
    ctx,
  );
}

/**
 * D-60-06: prepares the `_shared` data directory of every scope that has
 * SessionStart entries before a SessionStart dispatch, so `CLAUDE_ENV_FILE`'s
 * directory exists. Scopes are prepared one after the other and each failure
 * stays independent. A foreground child creates none, because it runs no
 * SessionStart hook (D-FCH-02). Returns `false` once the generation goes
 * stale, so the caller dispatches nothing.
 */
async function prepareSessionStartDataDirs(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  generationIsCurrent: GenerationGuard,
): Promise<boolean> {
  const entries = runtime.foregroundChild ? [] : runtime.getRoutingBucket("SessionStart");
  for (const scope of SCOPES) {
    if (entries.some((entry) => entry.scope === scope)) {
      requireNotificationMode(ctx.mode);
      // eslint-disable-next-line no-await-in-loop -- at most two independent scope directories
      await ensureSharedDataDir(locationsFor(scope, ctx.cwd));
      if (!generationIsCurrent()) {
        return false;
      }
    }
  }

  return true;
}

// D-RG14-05: the MCP tool hooks that a session start leaves out run after the
// load that follows it, but not after a launch. Every launch has Pi's reason
// `startup`, with `--continue` and `--resume` too.
function leaveOutMcpToolHooks(
  ledger: LateSessionStartLedger,
  reason: SessionStartEvent["reason"],
  source: ClaudeSessionStartEvent["source"],
  bucket: readonly RoutingEntry[],
): void {
  if (reason !== "startup") {
    ledger.oweMcpToolRun(source);
  } else if (bucket.some(isMcpToolRoute)) {
    hookDebugLog(NO_LAUNCH_MCP_TOOL_HOOKS);
  }
}

// HOOKLATESS-D1: the run for new plugins comes only after a load with Pi's
// `startup` resources reason, because a reload runs no SessionStart
// (D-CF5-03), and only in the modes of Claude Code's headless runner.
// D-RG14-05: the run of the MCP tool hooks has neither condition. Only a
// session start after the launch owes it, and Claude Code makes it in every
// mode. The mode is read last, so a load with nothing owed reads nothing of
// `ctx`.
function takeOwedRuns(
  ledger: LateSessionStartLedger,
  bucket: readonly RoutingEntry[],
  reason: ResourcesDiscoverEvent["reason"],
  ctx: ExtensionContext,
): readonly ClaudeSessionStartEvent[] {
  const late = ledger.takeLateRun(bucket);
  const mcpToolSource = ledger.takeMcpToolRun(bucket);
  const owed: ClaudeSessionStartEvent[] = [];
  if (
    late !== undefined &&
    reason === "startup" &&
    LATE_SESSION_START_MODES.has(requireNotificationMode(ctx.mode))
  ) {
    owed.push({ source: late.source, newPluginsOnly: late.plugins, mcpToolHooks: "left-out" });
  }

  if (mcpToolSource !== undefined) {
    owed.push({ source: mcpToolSource, mcpToolHooks: "only" });
  }

  return owed;
}

/**
 * The late SessionStart runs of one bridge generation (HOOKLATESS-D1,
 * D-RG14-05). It takes the ledger first, so the first load takes it whatever
 * follows. The shared data directories are prepared as for every SessionStart
 * dispatch. Then the owed runs start together, and the load waits at most 10
 * seconds for both, as Claude Code races its late hooks before its first turn.
 * A run that takes longer goes on, and its context waits for the next prompt.
 * A failure before the hooks start, and a failure of the hooks, are
 * debug-logged, and the load goes on (NFR-2).
 */
function lateSessionStartRun(
  ledger: LateSessionStartLedger,
  sessionStartHandler: CompositeHandler<"SessionStart">,
  runtime: HooksRuntime,
  generationIsCurrent: GenerationGuard,
): HooksBridge["runLateSessionStart"] {
  return async (reason, ctx) => {
    try {
      const bucket = runtime.getRoutingBucket("SessionStart");
      await runtime.fileEvents?.refresh();
      const owed = takeOwedRuns(ledger, bucket, reason, ctx);
      if (owed.length === 0) {
        return;
      }

      // The handler checks the generation itself.
      await prepareSessionStartDataDirs(runtime, ctx, generationIsCurrent);
      let wentAhead = false;
      const runs = owed.map((event) =>
        sessionStartHandler({ ...event, heldForNextPrompt: () => wentAhead }, ctx).catch(
          (err: unknown) => {
            hookDebugLog(`late SessionStart failed: ${errorMessage(err)}`);
          },
        ),
      );
      wentAhead = !(await settlesWithin(Promise.all(runs), LATE_SESSION_START_WAIT_MS));
    } catch (err: unknown) {
      hookDebugLog(`late SessionStart skipped: ${errorMessage(err)}`);
    }
  };
}

/**
 * The `session_shutdown` callback: it maps Pi's reason once, with the live
 * session mode, and dispatches the Claude-side SessionEnd event (D-CF5-02).
 * Pi `reload` keeps the session, so it runs no SessionEnd (D-CF5-03). In a
 * pi-subagents child, foreground or background, every shutdown, reload
 * included, drains this runtime's async children, also when the mode check
 * skips dispatch with a debug line. A main session leaves its async hooks
 * running, as Claude Code does; the next load's reap stops what an earlier
 * load left (D-BG-207).
 */
function sessionShutdownCallback(
  sessionEndHandler: CompositeHandler<"SessionEnd">,
  runtime: HooksRuntime,
  stopFollowing: () => void,
): (event: SessionShutdownEvent, ctx: ExtensionContext) => Promise<undefined> {
  return async (event, ctx) => {
    stopFollowing();
    runtime.fileEvents?.close();
    runtime.sessionOutput.close();
    runtime.cancelAgentChecks();
    try {
      let mode: ExtensionMode;
      try {
        // Without a notification mode the user-facing channel is unavailable, so
        // the hook could not report its outcome. The callback is skipped and
        // debug-logged instead; the same skip applies at the other mode checks.
        mode = requireNotificationMode(ctx.mode);
      } catch (error: unknown) {
        hookDebugLog(`hook callback skipped: ${errorMessage(error)}`);
        return undefined;
      }

      if (event.reason === "reload") {
        runtime.saveTurnForReload(ctx.sessionManager);
        return undefined;
      }

      if (!dispatchesInCurrentSession(runtime, "SessionEnd")) {
        return undefined;
      }

      await sessionEndHandler({ reason: claudeSessionEndReason(event.reason, mode) }, ctx);
      return;
    } finally {
      if (runtime.childSession()) {
        await shutdownInMemoryChildren(runtime);
      }

      await runtime.hookSession.close();
    }
  };
}

/**
 * The SessionStart leg of a compaction (D-CF5-04): it prepares the shared
 * data directories, as the `session_start` path does, so the compaction
 * SessionStart gets its `CLAUDE_ENV_FILE` too, then runs the SessionStart
 * composite with `source: "compact"` to completion. `nextCallReadsSteer`
 * says, when the hooks finish, whether the running agent's next model call
 * reads a steer; the adapter then steers the context in, so that call reads
 * it (HKRL-03). A failure is debug-logged and never thrown
 * out of Pi's event (NFR-2). Returns whether the generation is still
 * current, so a stale one stops the compaction's dispatch.
 */
async function runCompactionSessionStart(
  sessionStartHandler: CompositeHandler<"SessionStart">,
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  generationIsCurrent: GenerationGuard,
  nextCallReadsSteer: () => boolean,
): Promise<boolean> {
  try {
    if (!(await prepareSessionStartDataDirs(runtime, ctx, generationIsCurrent))) {
      return false;
    }

    requireNotificationMode(ctx.mode);
    await sessionStartHandler({ source: "compact", nextCallReadsSteer }, ctx);
  } catch (err) {
    hookDebugLog(`session_compact SessionStart skipped: ${errorMessage(err)}`);
  }

  return generationIsCurrent();
}

/**
 * The `session_compact` callback (D-CF5-04, D-CF5-05): one compaction runs
 * SessionStart with `source: "compact"` to completion and then PostCompact,
 * as upstream in main sessions. Child sessions dispatch neither event. Each
 * main-session compaction runs SessionStart again. The
 * SessionStart context is steered into the run when the retry after an
 * overflow compaction (`willRetry`) or the next model call after a
 * compaction between two turns reads the steer first, as
 * `nextCallReadsSteer` decides when the hooks finish (HKRL-03). A context
 * whose mode is not a notification mode is skipped with a debug line before
 * the event is read.
 */
function sessionCompactCallback(
  handlers: {
    readonly sessionStart: CompositeHandler<"SessionStart">;
    readonly postCompact: CompositeHandler<"PostCompact">;
  },
  runtime: HooksRuntime,
  generationIsCurrent: GenerationGuard,
  nextCallReadsSteer: (willRetry: boolean) => boolean,
): (event: SessionCompactEvent, ctx: ExtensionContext) => Promise<undefined> {
  return async (event, ctx) => {
    try {
      requireNotificationMode(ctx.mode);
    } catch (error: unknown) {
      hookDebugLog(`hook callback skipped: ${errorMessage(error)}`);
      return undefined;
    }

    if (!dispatchesInCurrentSession(runtime, "SessionStart")) {
      return undefined;
    }

    if (
      !(await runCompactionSessionStart(
        handlers.sessionStart,
        runtime,
        ctx,
        generationIsCurrent,
        () => nextCallReadsSteer(event.willRetry),
      ))
    ) {
      return undefined;
    }

    runtime.fileEvents?.compact();
    return handlers.postCompact(event, ctx);
  };
}

async function startFileEvents(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  executor: HookExecutor | undefined,
): Promise<void> {
  if (!dispatchesInCurrentSession(runtime, "FileChanged")) {
    return;
  }

  runtime.fileEvents = createFileEvents({
    runtime,
    ctx,
    pi,
    executor: executor ?? routeHookHandler,
    agentDir: locationsFor("user", ctx.cwd).scopeRoot,
  });
  await runtime.fileEvents.refresh();
}

/**
 * D-59-03 / DISP-01 / DISP-02 / DISP-03 hooks-bridge factory.
 *
 * Step order is load-bearing:
 *   1. Advance the runtime generation and capture the new value; every closure registered
 *      below sees the captured value and short-circuits on mismatch
 *      against any future bump.
 *   2. Reset pending-context and settle transitions for the new generation.
 *   3. SIGKILL prior-cycle in-memory async-rewake children (HOOK-06).
 *   4. Hydrate the parsed-config cache from disk, then rebuild routing tables.
 *   5. Reap persisted orphans per scope (D-62-05), then remove the scope's
 *      saved hook output older than 30 days (D-PG5-15). A foreground child
 *      skips this step (D-FCH-02).
 *   6. Register the pi.on call sites -- 7 Bucket-A dispatch surfaces
 *      (DISP-01) plus `tool_execution_update` (the observer of a foreground
 *      pi-subagents child, HEVT-05) plus `before_agent_start` (the drain point for the
 *      prompt `additionalContext` buffer) plus `turn_start` (marks a model
 *      turn, HKRL-03) plus `turn_end` (sends the context of a queued
 *      follow-up, D-CF5-13, and marks the run between two turns unless a
 *      queued message takes the next model call) plus the
 *      three turn-boundary surfaces `agent_end` (caches the run's
 *      last-assistant message and marks the agent idle),
 *      `agent_before_settle` (runs the Stop bucket on a `stop`
 *      ending and continues the run on a block; D-PG5-01), and
 *      `agent_settled` (runs the StopFailure bucket on an `error` or
 *      `length` ending; STOP-01, D-PG5-03) plus `model_select` (starts
 *      the PostModelSwitch bucket, HEVT-01) plus a SECOND `input`
 *      subscription right after the UserPromptSubmit one (the
 *      UserPromptExpansion dispatch for a line `opts.resolveTypedExpansion`
 *      names, D-PG6-18) plus a THIRD `input` subscription (the STOP-07
 *      loop-protection reset, distinct from both dispatch handlers, which
 *      also tells the run phase of a queued steer or follow-up). With
 *      `opts.idleNotification`, the idle clock's four sites (`agent_settled`,
 *      `agent_start`, `input`, `session_shutdown`, D-RG9-01) register right
 *      after `session_start`, through `registerIdleNotification`. The eight
 *      per-Pi-event Claude buckets fan out from 7 Pi event surfaces because
 *      `tool_result` splits on `event.isError` between the PostToolUse and
 *      PostToolUseFailure buckets (D-59-01); the Stop / StopFailure buckets
 *      are driven off the turn-boundary surfaces rather than a per-Pi-event
 *      surface. `input` appears three times among the Pi event names.
 *   7. Return the late SessionStart run of this generation, which the
 *      extension's load calls (HOOKLATESS-D1).
 *
 * `opts.executor` is the hook-execution injection point, forwarded verbatim
 * to every `compositeHandlerFor` / `toolResultCompositeHandler` /
 * `beforeSettleHandlerFor` / `settleHandlerFor` closure registered in step 6.
 * The sole production caller -- the extension factory in `index.ts` -- does
 * NOT pass it, so production
 * always runs on the `routeHookHandler` default; it exists so a test can
 * register the real bridge against a spy and assert on routing without
 * spawning a child process. Per CONVENTIONS.md, injecting the dependency is
 * the sanctioned form: it makes the executor part of this function's public
 * interface, where a `_setExecutorForTest` module seam would instead reach
 * inside `dispatch.ts`.
 */
async function registerHooksBridgeWith(
  runtime: HooksRuntime,
  reader: HooksHydrationDeps,
  pi: ExtensionAPI,
  opts: RegisterHooksBridgeOptions,
): Promise<HooksBridge> {
  const routingState = createRoutingStateOperations(runtime);
  runtime.fileEvents?.close();
  const capturedGeneration = runtime.advanceGeneration();
  const generationIsCurrent = (): boolean => runtime.currentGeneration() === capturedGeneration;
  // What this generation's SessionStart dispatch saw, for the load after it
  // (HOOKLATESS-D1).
  const lateSessionStart = createLateSessionStartLedger();
  function bind<Args extends readonly unknown[], Result>(
    callbackForGeneration: RegistrationCallbackFactory<Args, Result>,
  ): (...args: Args) => Result | undefined {
    return bindRegistrationCallback(
      runtime,
      capturedGeneration,
      callbackForGeneration,
      runtime.isOpen,
    );
  }

  // A foreground child reads its hooks at `session_start`, before it opens, so
  // that handler alone runs while the child is closed (D-FCH-02).
  function bindWhileClosed<Args extends readonly unknown[], Result>(
    callbackForGeneration: RegistrationCallbackFactory<Args, Result>,
  ): (...args: Args) => Result | undefined {
    return bindRegistrationCallback(runtime, capturedGeneration, callbackForGeneration, () => true);
  }

  function bindWithMode<Event, Result>(
    callbackForGeneration: RegistrationCallbackFactory<
      [event: Event, ctx: ExtensionContext],
      Result
    >,
  ): (event: Event, ctx: ExtensionContext) => Result | undefined {
    return bind((generation) => {
      const callback = callbackForGeneration(generation);
      return (event: Event, ctx: ExtensionContext): Result | undefined => {
        try {
          requireNotificationMode(ctx.mode);
        } catch (error: unknown) {
          hookDebugLog(`hook callback skipped: ${errorMessage(error)}`);
          return undefined;
        }

        return callback(event, ctx);
      };
    });
  }

  // /reload re-enters this factory and must not leak a stale
  // additionalContext entry from the prior session into the new buffers.
  // Clearing here makes the invariant explicit: each bridge load starts
  // with the pending prompt buffers empty, which only the prompt adapters
  // can subsequently populate (D-CF5-13). A SessionStart context is already
  // in the session, so a `/reload` keeps it (HKRL-01).
  runtime.preparePendingContextForRegistration();
  runtime.resetChildIdentity();

  // Same epoch hygiene for the settle dispatcher's cached last-assistant
  // message: clear it so a `/reload` cannot leak the prior session's message
  // into the new one's `stopReason` gate.
  resetSettleState(runtime);

  // HOOK-06 / D-62-05: SIGKILL every in-memory async-rewake child of this
  // runtime BEFORE the persisted-orphan reap reads the PID table. Pi builds a
  // new runtime for every load, so in production this walk finds nothing:
  // the user-scope reap below and the project hydrate's reap stop an earlier
  // load's children, on /reload and after a crash alike (D-BG-207).
  await shutdownInMemoryChildren(runtime);

  const hydrated = await hydrateCacheFromDisk(opts, reader, routingState, generationIsCurrent);
  for (const { loc } of hydrated) {
    rebuildRoutingTablesWith(routingState);
    // Awaited so the pi.on registrations below cannot race against an
    // in-flight kill probe.
    // eslint-disable-next-line no-await-in-loop -- at most two scopes, one reap and one sweep each
    await cleanUpAfterEarlierLoad(runtime, loc);
  }

  // D-PO5-04: pi-mcp-adapter's request names no context, so the last check of a
  // call takes the context that this session gave last.
  let lastContext: ExtensionContext | undefined;

  // SessionStart dispatch with lazy project-scope hydrate. Pi fires
  // session_start BEFORE resources_discover (pi docs: resources_discover is
  // "Fired after session_start so extensions can contribute additional
  // skill, prompt, and theme paths"), so the factory-time
  // hydrateCacheFromDisk above -- which ran with cwd=homedir() because no
  // project cwd was available at extension-load time -- could not have
  // populated project-scope entries, and the deferred project hydrate
  // wired into resources_discover (index.ts) has not run yet either.
  // Without this lazy hydrate the SessionStart routing bucket is empty for
  // project scope at dispatch time, so project-scope SessionStart hooks
  // never fire -- they only become reachable once resources_discover
  // rebuilds the tables, by which point the SessionStart event has
  // already passed.
  //
  // The original context authorizes fresh hydration and shared directories.
  // Each eligible scope is prepared before dispatch; mkdir failures remain
  // independent, while stale contexts and output failures stay inside this callback.
  pi.on(
    "session_start",
    bindWhileClosed((generation) => {
      const sessionStartHandler = compositeHandlerFor(
        runtime,
        "SessionStart",
        generation,
        pi,
        opts.executor,
      );
      const resumeModelSwitch = resumeModelSwitchFor(pi, runtime, generation, opts.executor);
      const processStartedAt = opts.processStartedAt ?? performance.timeOrigin;
      const relate = opts.scopeRootsRelation ?? scopeRootsRelation;
      return async (event, ctx) => {
        try {
          runtime.fileEvents?.close();
          runtime.startSession(ctx.sessionManager, event.reason);

          requireNotificationMode(ctx.mode);
          lastContext = ctx;
          let hooksDisabled = false;
          let configuredMcpServer: HooksRuntime["configuredMcpServer"];
          try {
            // ISO-04: a shared store is hydrated once, as the user scope, so
            // its project orphans are not reaped under the project label.
            // D-FCH-02: Pi gives a foreground child the main session's trust
            // answer, so it counts for the main session's project only.
            const projectFolder = runtime.projectFolder(ctx.cwd);
            const { kind: roots } = await relate(projectFolder);
            const trusted = ctx.isProjectTrusted() && roots === "distinct";
            configuredMcpServer = await reader.readHookMcpOrigins?.(projectFolder, trusted, opts);
            hooksDisabled = await loadDisableAllHooks(
              locationsFor("user", projectFolder),
              trusted ? locationsFor("project", projectFolder) : undefined,
            );
            await hydrateProjectScopeForCwdWith(
              reader,
              projectFolder,
              trusted,
              routingState,
              generationIsCurrent,
            );
            if (roots === "shared") {
              await hydrateSharedStore(reader, projectFolder, routingState, generationIsCurrent);
            }

            // D-BG-207: inside the try, so a context the hydrate could not
            // read skips the reap too and never blocks SessionStart.
            await reapProjectOrphans(runtime, projectFolder);
          } catch (err) {
            hookDebugLog(`session_start lazy project hydrate skipped: ${errorMessage(err)}`);
          }

          if (!generationIsCurrent()) {
            return;
          }

          runtime.configuredMcpServer = configuredMcpServer;
          runtime.setHooksDisabled(hooksDisabled);
          rebuildRoutingTablesWith(routingState);
          if (!(await prepareSessionStartDataDirs(runtime, ctx, generationIsCurrent))) {
            return;
          }

          await startFileEvents(runtime, ctx, pi, opts.executor);

          // D-CF5-03: Pi `/reload` keeps the session, as upstream
          // `/reload-plugins`, so it runs no SessionStart; the hydrate, the
          // rebuild, and the shared data directories above still run.
          if (event.reason === "reload") {
            return;
          }

          requireNotificationMode(ctx.mode);
          if (dispatchesInCurrentSession(runtime, "SessionStart")) {
            const launch =
              event.reason === "startup"
                ? readSessionLaunchFacts(ctx.sessionManager, processStartedAt)
                : NO_LAUNCH_FACTS;
            const source = claudeSessionStartSource(event.reason, launch);
            const bucket = routingState.getRoutingBucket("SessionStart");
            lateSessionStart.recordDispatch(source, bucket);
            leaveOutMcpToolHooks(lateSessionStart, event.reason, source, bucket);
            await sessionStartHandler({ source, mcpToolHooks: "left-out" }, ctx);
            // D-RG3-04: Claude Code runs a resumed session's SessionStart
            // hooks first, then the PostModelSwitch hooks of its restored
            // model. Nothing waits for them, so the session start never does.
            if (source === "resume" && dispatchesInCurrentSession(runtime, "PostModelSwitch")) {
              resumeModelSwitch(ctx);
            }
          }

          if (!generationIsCurrent()) {
            return;
          }
        } catch (err) {
          hookDebugLog(`session_start skipped: ${errorMessage(err)}`);
        }
      };
    }),
  );
  // D-RG9-01: the idle arm registers before the settle handler below, so the
  // clock starts at the run's end, before the StopFailure hooks.
  registerIdleNotification(
    pi,
    {
      runtime,
      isCurrent: generationIsCurrent,
      inCurrentSession: () => dispatchesInCurrentSession(runtime, "Notification"),
      executor: opts.executor,
    },
    opts.idleNotification,
  );
  // D-P5-07: both tool handlers of this generation share one view, so they
  // read the proxy rule's implementation at most once together. Creating the
  // view reads nothing (MSEL-01).
  const tools = createHookToolView(pi, {
    memoryServers: opts.memoryServers,
    stagedSkillName: reader.stagedSkillName,
  });
  // HEVT-05, HEVT-06: the observer of this generation's foreground children.
  // A child's updates may start it, and its result ends it before the
  // result's PostToolUse hooks run, so the order is Claude Code's.
  const subagents = createSubagentLifecycle(
    runtime,
    capturedGeneration,
    pi,
    tools,
    opts.executor,
    opts.isBackgroundRun,
  );
  pi.on(
    "session_shutdown",
    bind((generation) =>
      sessionShutdownCallback(
        compositeHandlerFor(runtime, "SessionEnd", generation, pi, opts.executor),
        runtime,
        subagents.stopFollowing,
      ),
    ),
  );
  pi.on(
    "session_before_compact",
    bindWithMode((generation) => {
      const handler = compositeHandlerFor(runtime, "PreCompact", generation, pi, opts.executor);
      return (event, ctx) =>
        dispatchesInCurrentSession(runtime, "PreCompact") ? handler(event, ctx) : undefined;
    }),
  );
  // HKRL-03: where Pi's agent loop is, so a compaction knows whether the
  // run's next model call reads a steer. `turn_start`, `turn_end`,
  // `agent_end`, and the last `input` subscription below move it.
  const runPhase = createRunPhaseTracker();
  pi.on(
    "session_compact",
    bind((generation) =>
      sessionCompactCallback(
        {
          sessionStart: compositeHandlerFor(runtime, "SessionStart", generation, pi, opts.executor),
          postCompact: compositeHandlerFor(runtime, "PostCompact", generation, pi, opts.executor),
        },
        runtime,
        generationIsCurrent,
        runPhase.nextCallReadsSteer,
      ),
    ),
  );
  pi.on(
    "input",
    bindWithMode((generation) => {
      const handler = compositeHandlerFor(
        runtime,
        "UserPromptSubmit",
        generation,
        pi,
        opts.executor,
      );
      return async (event: InputEvent, ctx: ExtensionContext) => {
        await runtime.sessionOutput.beforeInput(event, ctx, pi);
        runtime.hookSession.beginPrompt(ctx);
        return dispatchesInCurrentSession(runtime, "UserPromptSubmit")
          ? handler(event, ctx)
          : undefined;
      };
    }),
  );
  pi.on(
    "input",
    bindWithMode((generation) =>
      expansionInputHandler(
        runtime,
        compositeHandlerFor(runtime, "UserPromptExpansion", generation, pi, opts.executor),
        opts.resolveTypedExpansion,
      ),
    ),
  );
  pi.on(
    "ui_prompt_start",
    bind(() => () => {
      runtime.toolPrompt(true, performance.now());
    }),
  );
  pi.on(
    "ui_prompt_end",
    bind(() => () => {
      runtime.toolPrompt(false, performance.now());
    }),
  );
  const pendingWorktrees = new WeakSet<ToolCallEvent>();
  // HEVT-07: a workflow's `subagent_launch` call waits for the ends in
  // progress of its workflow call before its PreToolUse hooks, so the next
  // child starts after the previous child's end, as in Claude Code.
  pi.on(
    "tool_call",
    bindWithMode((generation) => {
      const handler = compositeHandlerFor(
        runtime,
        "PreToolUse",
        generation,
        pi,
        opts.executor,
        tools,
      );
      return async (event: ToolCallEvent, ctx: ExtensionContext) => {
        lastContext = ctx;
        const ends = subagents.beforeLaunch(event);
        const hasWorktreeHook = runtime.getRoutingBucket("WorktreeCreate").length > 0;
        const decision = await (ends === undefined
          ? handler(event, ctx)
          : ends.then(() => handler(event, ctx)));
        if (
          requestsLocalWorktree(event, true) &&
          (hasWorktreeHook || event.input.worktree === undefined) &&
          (await tools.agentTool(event.toolName))
        ) {
          if (!generationIsCurrent()) {
            return { block: true, reason: "The session changed before WorktreeCreate ran." };
          }

          pendingWorktrees.add(event);
        }

        return decision;
      };
    }),
  );
  if (opts.memoryServers !== undefined) {
    onMcpToolReached(
      pi.events,
      bind((generation) => {
        const checkFor = reachedToolCheckFor(runtime, generation, pi, opts.executor, tools);
        return (call: McpReachedCall) =>
          lastContext === undefined ? undefined : checkFor(call, lastContext);
      }),
      bind((generation) => {
        const report = uncheckedCallReporterFor(runtime, generation, pi, tools);
        return (call: McpUncheckedCall) => {
          if (lastContext !== undefined) {
            report(call, lastContext);
          }
        };
      }),
    );
  }

  pi.on(
    "tool_execution_update",
    bindWithMode(() => (event, ctx) => subagents.onUpdate(event, ctx)),
  );
  pi.on(
    "tool_result",
    bindWithMode((generation) => {
      const handler = toolResultCompositeHandler(runtime, generation, pi, opts.executor, tools);
      return async (event, ctx) => {
        const facts = await subagents.beforeToolResult(event, ctx);
        return handler(withToolFacts(event, facts), ctx);
      };
    }),
  );
  // Hook additionalContext drain (D-CF5-13): every agent turn fires
  // before_agent_start; the handler returns early when both pending
  // buffers are empty.
  pi.on(
    "before_agent_start",
    bindWithMode((generation) =>
      createBeforeAgentStartHandler(runtime, generation, pi, opts.executor),
    ),
  );
  // Queued prompts take effect when Pi reads them, after any intervening tools.
  pi.on(
    "message_start",
    bindWithMode(() => (event: MessageStartEvent) => {
      runtime.hookSession.messageStarted(userMessageText(event.message));
    }),
  );
  // HKRL-03: a model turn has started, so its request may already be built;
  // a compaction inside it (Pi compacts in `prepareRequest` for a virtual
  // model, after the turn's steering poll) holds its context to the turn end.
  // A foreground child that starts another turn has not ended (D-FCH-04).
  pi.on(
    "turn_start",
    bindWithMode(() => () => {
      runtime.sessionOutput.started();
      runPhase.turnStarted();
      runtime.openCalls.clear();
      runtime.recordSubagentEnd(false);
      return undefined;
    }),
  );
  // The context of a queued follow-up goes out at the turn end after which
  // the agent reads that follow-up (D-CF5-13). The run now sits between two
  // turns until the next `turn_start` or `agent_end`, unless a queued
  // message takes the next model call (HKRL-03): Pi reads a steer only after
  // that call, so a context steered now would force one more call, and the
  // context is held to that turn's end instead.
  pi.on(
    "turn_end",
    bindWithMode(() => (event: TurnEndEvent, ctx: ExtensionContext) => {
      runPhase.turnEnded(event);
      sendDueFollowUpContext(event, runtime, pi);
      // Pi honors terminate only when every call in a batch requested it.
      // Let the sibling tools finish, then stop before the next model call.
      if (
        runtime.hookStopped &&
        (runtime.nestedHookStopped || event.toolResults.length > 1) &&
        !ctx.signal?.aborted
      ) {
        ctx.abort();
      }

      return postToolBatch(event, ctx, runtime, pi, opts.executor);
    }),
  );
  // Turn-boundary dispatch: agent_end caches the run's last-assistant
  // message; agent_before_settle runs the Stop bucket on a `stop` ending and
  // agent_settled the StopFailure bucket on an `error` or `length` ending
  // (STOP-01, D-PG5-01, D-PG5-03). A pi-subagents child runs no Stop hook
  // (D-PG3-04): a child whose identity is known runs SubagentStop on the same
  // boundary (HEVT-06), and any other child leaves the cache for agent_settled.
  // A child runs StopFailure as a main session does (HEVT-07).
  // agent_end also marks the agent idle, so a compaction after the run ends
  // holds its context for the next prompt, and keeps the follow-up texts
  // while Pi still queues user input for a retried run (HKRL-03).
  pi.on(
    "agent_end",
    bindWithMode((generation) => {
      const cacheLastAssistant = agentEndCacheHandler(runtime, generation);
      return (event: AgentEndEvent, ctx: ExtensionContext) => {
        cacheLastAssistant(event);
        runPhase.runEnded(ctx.hasPendingMessages());
      };
    }),
  );
  const childStops = prepareChildStops(runtime, capturedGeneration, pi, stopLaneOf, opts.executor);
  if (runtime.childSession()) {
    pi.on(
      "message_end",
      bindWithMode(() => childStops.prepare),
    );
  }

  pi.on(
    "agent_before_settle",
    bind((generation) => {
      const handler = beforeSettleHandlerFor(
        runtime,
        generation,
        pi,
        opts.executor,
        childStops.takePrepared,
      );
      return (event, ctx) => {
        const lane = stopLaneOf(runtime, ctx);
        return lane === undefined ? Promise.resolve(undefined) : handler(event, ctx, lane);
      };
    }),
  );
  pi.on(
    "agent_settled",
    bind((generation) => {
      const handler = settleHandlerFor(runtime, generation, pi, opts.executor);
      return async (event, ctx) => {
        try {
          await handler(event, ctx);
        } finally {
          runtime.hookStopped = false;
          runtime.nestedHookStopped = false;
          runtime.sessionOutput.settled();
        }
      };
    }),
  );
  // Pi waits for the pre-switch decision. PostModelSwitch runs in the background. A
  // pi-subagents child runs none (D-PG3-08).
  pi.on(
    "model_select",
    bindWithMode((generation) => {
      const handler = modelSelectHandlerFor(pi, runtime, generation, opts.executor, {
        ownSwitches: opts.ownModelSwitches,
      });
      return (event: ModelSelectEvent, ctx: ExtensionContext) => {
        return dispatchesInCurrentSession(runtime, "PreModelSwitch")
          ? handler(event, ctx)
          : undefined;
      };
    }),
  );
  // STOP-07 loop-protection reset: a dedicated second `input` subscription
  // (distinct from the UserPromptSubmit dispatch handler above) clears the
  // Stop re-entry flag and resets the consecutive-block counter + one-shot cap
  // latch on a genuine user input. A Stop continuation does NOT pass through
  // `input`, so the flag never self-clears. The woken mark of
  // an async rewake ends at the next run start instead (D-BG-210). The
  // subscription also tells the run phase which steer or follow-up Pi
  // queues next (HKRL-03); it runs last of the bridge's `input` handlers,
  // after the ones that can stop the input.
  pi.on(
    "input",
    bindWithMode((generation) => {
      const resetLoopProtection = inputResetHandlerFor(runtime, generation);
      return (event: InputEvent, ctx) => {
        runtime.hookSession.acceptPrompt(ctx, event.text, event.streamingBehavior !== undefined);
        runPhase.inputQueued(event);
        resetLoopProtection();
      };
    }),
  );
  return {
    registerWorktrees(localAgent) {
      pi.on("tool_call", async (event, ctx) => {
        if (!pendingWorktrees.delete(event)) {
          return undefined;
        }

        if (!generationIsCurrent()) {
          return { block: true, reason: "The session changed before WorktreeCreate ran." };
        }

        const input: Record<string, unknown> = event.input;
        const { agent } = input;
        if (typeof agent !== "string") {
          return undefined;
        }

        const lookup = (cwd: string) => localAgent(agent, cwd, ctx.isProjectTrusted());
        const original = await lookup(ctx.cwd);
        const requested =
          typeof input.cwd === "string" ? await lookup(path.resolve(ctx.cwd, input.cwd)) : original;
        if (!generationIsCurrent()) {
          return { block: true, reason: "The session changed before WorktreeCreate ran." };
        }

        if (original === undefined || requested?.file !== original.file) {
          return undefined;
        }

        if (input.worktree === undefined) {
          if (!original.worktree || !requestsLocalWorktree(event, true)) {
            return undefined;
          }

          input.worktree = true;
        }

        const refusal = await createWorktreeForCall(pi, runtime, event, ctx, opts.executor, {
          sameAgent: async (directory) =>
            (await lookup(directory))?.file === original.file &&
            (await lookup(ctx.cwd))?.file === original.file,
        });
        if (!generationIsCurrent()) {
          return { block: true, reason: "The session changed while WorktreeCreate ran." };
        }

        runtime.recordToolCallPrepared(event.toolCallId, event.parentToolCallId, performance.now());
        return refusal;
      });
    },
    shellPreflight(ctx, toolCallId, signal) {
      const id = toolCallId ?? `${randomUUID()}:inner`;
      return async ({ index, ...input }) => {
        if (signal?.aborted) {
          return { kind: "stop", reason: "The command was cancelled." };
        }

        if (!generationIsCurrent() || !runtime.isOpen()) {
          return { kind: "stop", reason: "The plugin session ended." };
        }

        return preSkillShellCommand(
          runtime,
          pi,
          ctx,
          {
            ...input,
            invokedBy: toolCallId === undefined ? "user" : "claude",
            toolCallId: `${id}:preamble-${index}`,
          },
          opts.executor,
        );
      };
    },
    runLateSessionStart: lateSessionStartRun(
      lateSessionStart,
      compositeHandlerFor(runtime, "SessionStart", capturedGeneration, pi, opts.executor),
      runtime,
      generationIsCurrent,
    ),
  };
}

// EXEC-05 / D-62-05 / D-PG5-15: stops the async hook processes that an earlier
// load of this scope left, then removes its saved hook output past its age.
// Both belong to the main session, so a foreground child leaves them alone
// (D-FCH-02).
async function cleanUpAfterEarlierLoad(runtime: HooksRuntime, loc: ScopedLocations): Promise<void> {
  if (runtime.foregroundChild) {
    return;
  }

  await reapOrphans(runtime, loc);
  await sweepHookOutput(loc, Date.now(), FILE_SYSTEM_SWEEP_OPS);
}

/**
 * D-BG-207: reaps the project scope's PID table for the session's real `cwd`
 * after the project hydrate, so the async hook processes an earlier load of
 * this project left stop on /reload and at the next start after a crash. The
 * factory's reap reads only the home directory's tables. Then it removes the
 * scope's saved hook output older than 30 days (D-PG5-15). A project Pi does
 * not trust runs no hooks (D-LOC-01), so its table and its saved output are
 * left alone. The reap keeps the rows of children this runtime owns, and
 * neither step throws.
 */
async function reapProjectOrphans(runtime: HooksRuntime, cwd: string): Promise<void> {
  if (!runtime.isProjectTrusted(cwd)) {
    return;
  }

  await cleanUpAfterEarlierLoad(runtime, locationsFor("project", cwd));
}

/** Binds every hooks hydration path to one runtime and one required state reader. */
export function createHooksHydration(
  runtime: HooksRuntime,
  reader: HooksHydrationDeps,
): HooksHydration {
  const routingState = createRoutingStateOperations(runtime);
  return {
    async hydrateProjectScopeForCwd(cwd: string, projectTrusted: boolean): Promise<void> {
      const capturedGeneration = runtime.currentGeneration();
      const generationIsCurrent = (): boolean => runtime.currentGeneration() === capturedGeneration;
      await hydrateProjectScopeForCwdWith(
        reader,
        cwd,
        projectTrusted,
        routingState,
        generationIsCurrent,
      );
      await reapProjectOrphans(runtime, cwd);
      if (!generationIsCurrent()) {
        return;
      }
    },
    async refreshMcpServers(
      cwd: string,
      projectTrusted: boolean,
      scopeRoots: ScopeRootsRelation,
    ): Promise<void> {
      const capturedGeneration = runtime.currentGeneration();
      const generationIsCurrent = (): boolean => runtime.currentGeneration() === capturedGeneration;
      await refreshMcpServersWith(
        reader,
        { cwd, projectTrusted, scopeRoots },
        routingState,
        generationIsCurrent,
      );
    },
    registerHooksBridge(pi: ExtensionAPI, opts: RegisterHooksBridgeOptions): Promise<HooksBridge> {
      return registerHooksBridgeWith(runtime, reader, pi, opts);
    },
  };
}
