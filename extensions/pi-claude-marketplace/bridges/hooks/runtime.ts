import { usesNetwork } from "../../domain/components/hooks/handler-types.ts";
import { activeAgentName, isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { createCallRuns } from "./call-runs.ts";
import { createHookSession, type HookSession } from "./hook-session.ts";
import { findMcpServer, hookMcpServerKey } from "./mcp-server-table.ts";
import { createOpenCalls } from "./open-calls.ts";
import { SessionOutput } from "./session-output.ts";

import type { BucketAEvent } from "../../domain/components/hook-events.ts";
import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ProxiedTool } from "../../domain/components/hooks/proxied-tool-names.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type {
  AssistantMessage,
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
  SessionStartEvent,
} from "../../platform/pi-api.ts";
import type { Scope } from "../../shared/types.ts";
import type { BashCapture } from "./bash-changes.ts";
import type { CallRuns } from "./call-runs.ts";
import type { ChildRootSession } from "./child-root-session.ts";
import type { ChildLike, TimerLadder } from "./exec-timer.ts";
import type { FileEvents } from "./file-events.ts";
import type { McpServerEntry } from "./mcp-server-table.ts";
import type { OpenCalls } from "./open-calls.ts";
import type { BatchInput } from "./payloads/post-tool-batch.ts";
import type { HookMcpServer } from "./payloads/tool-event-facts.ts";
import type {
  CacheEntry,
  PendingFollowUpContext,
  PendingPromptContext,
  RoutingEntry,
  SkillHookShare,
} from "./routing-state.ts";
import type { StreamText } from "./stream-text.ts";

/**
 * STOP-07: the number of consecutive Stop continuations allowed. The next
 * blocking outcome is overridden; settle passes this value to the warning.
 */
const STOP_OVERRIDE_CAP = 8;

function stopBlockCap(): number {
  const raw = process.env.CLAUDE_CODE_STOP_HOOK_BLOCK_CAP?.trim();
  const value = Number(raw);
  return raw && Number.isSafeInteger(value) && value >= 0 ? value : STOP_OVERRIDE_CAP;
}

// Pi reloads the extension modules but keeps the session manager. Weak keys
// let Pi discard a manager even if the new extension fails to load.
const RELOAD_KEY = Symbol.for("pi-claude-marketplace.session-turn.v1");
const host: typeof globalThis & { [RELOAD_KEY]?: WeakMap<object, string> } = globalThis;
const reloadTurns = host[RELOAD_KEY] ?? new WeakMap<object, string>();
host[RELOAD_KEY] = reloadTurns;

/** One runtime's journal identity, fixed at its first child spawn in a session. */
export interface ChildJournalOwner {
  readonly ownerPid: number;
  readonly sessionId: string;
  readonly ownerToken: string;
  readonly loc: ScopedLocations;
}

export interface MainChildIdentity {
  readonly kind: "main";
}

export interface UnavailableChildIdentity {
  readonly kind: "unavailable";
}

export interface KnownChildIdentity {
  readonly kind: "known";
  readonly agentType: string;
  readonly childId: string;
  /** D-PG6-02: the session that launched the child, once one was resolved for it. */
  readonly root?: ChildRootSession;
}

export type ChildIdentity = MainChildIdentity | UnavailableChildIdentity | KnownChildIdentity;

/** The main session that a foreground child belongs to, for what only that session can do. */
export interface HooksHost {
  readonly pi: ExtensionAPI;
  readonly ctx: ExtensionContext;
}

/** D-FCH-04: what a foreground child's own hooks did with its start and its end. */
export interface ChildMarks {
  started: boolean;
  ended: boolean;
}

/**
 * D-FCH-02: what the runtime of a foreground child takes from the main
 * session. Such a child runs in Pi's own process, so no environment variable
 * tells it apart from the main session.
 */
export interface ForegroundChild {
  /** The main session's id, and its session file or `""`. */
  readonly root: ChildRootSession;
  /** The main session's folder, whose project hooks the child runs. */
  readonly projectFolder: string;
  /** Claude Code's name of a fork's agent. */
  readonly claudeAgent: () => string | undefined;
  /** The main session, or `undefined` once it closed. */
  readonly host: () => HooksHost | undefined;
  /** Whether this child runs its own hooks. */
  readonly isOpen: () => boolean;
  readonly marks: ChildMarks;
  /** Aborted once the child's session ends. */
  readonly ended: AbortSignal;
}

/** D-FCH-04: a child that runs its own hooks. Its existence is the `ready` mark. */
export interface ChildReport {
  readonly sessionId: string;
  readonly marks: Readonly<ChildMarks>;
  /** Whether the child's session ended. */
  readonly closed: boolean;
}

/** D-FCH-04: the reports of the children that run their own hooks. */
export interface ChildReports {
  /** Whether a child may still leave a report, by its session id and that of the session that launched it. */
  readonly expected: (child: string, launcher: string) => boolean;
  /** The report of a child by its session id, or of a fork by its agent's name. */
  readonly of: (key: string) => ChildReport | undefined;
}

/** One live async-rewake child owned by a hooks runtime. */
export interface HooksRuntimeChildEntry {
  readonly dispatchId: string;
  readonly pid: number;
  readonly scope: "user" | "project";
  readonly marketplace: string;
  readonly pluginId: string;
  readonly claudeEvent: BucketAEvent;
  readonly spawnedAt: string;
  readonly rewakeMessage: string | undefined;
  readonly rewakeSummary: string | undefined;
  readonly child: ChildLike;
  readonly ladder: TimerLadder;
  readonly stdout: StreamText;
  readonly stderr: StreamText;
  readonly capturedGeneration: number;
  readonly loc: ScopedLocations;
  readonly persistenceOwner?: ChildJournalOwner;
}

/** Persisted PID-table row derived from a runtime-owned child. */
export interface HooksRuntimePidEntry {
  readonly pid: number;
  readonly dispatchId: string;
  readonly scope: "user" | "project";
  readonly marketplace: string;
  readonly plugin: string;
  readonly spawnedAt: string;
}

/** A call that asks a proxy of pi-mcp-adapter for a tool of a server in memory (D-PO5-04). */
export interface ProxiedCall {
  /** The tools that the call can ask for, one for each server that it can reach. */
  readonly tools: readonly ProxiedTool[];
  /** Whether the call issued a nested call. */
  readonly nested: boolean;
  /**
   * What the hooks gave for the call. A second nested call is a call of its own, such
   * as one that a script makes, so there is no record for it.
   */
  readonly runs?: CallRuns;
}

/** Result of advancing the shared Stop re-entry counter. */
export interface StopReentryTransition {
  readonly reenter: boolean;
  readonly notifyCap: boolean;
}

/** D-RG10-02: changes that the session records for a skill's hooks. */
export type SkillHookChange = {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
} & (
  | { readonly kind: "removed" }
  | {
      readonly kind: "spent";
      readonly skill: string;
      readonly event: BucketAEvent;
      readonly group: number;
      readonly handler: number;
    }
);

/**
 * Owns all mutable state that lives for one hooks extension lifecycle.
 *
 * Operations expose domain values and snapshots rather than mutable state
 * containers. A second runtime therefore starts cold and cannot affect the
 * first runtime's routes, settle state, children, or persistence ordering.
 */
export interface HooksRuntime {
  hookStopped: boolean;
  nestedHookStopped: boolean;
  fileEvents?: FileEvents;
  readonly sessionOutput: SessionOutput;
  readonly hookSession: HookSession;
  readonly backgroundChild: boolean;
  /** D-FCH-02: whether this runtime serves a child that runs in Pi's own process. */
  readonly foregroundChild: boolean;
  /** D-FCH-04: the reports of the children this session observes. */
  readonly childReports: ChildReports | undefined;
  /** D-FCH-02: whether this session is a pi-subagents child, foreground or background. */
  readonly childSession: () => boolean;
  /** D-FCH-02: whether this session runs its hooks. Only a foreground child can be closed. */
  readonly isOpen: () => boolean;
  /**
   * D-FCH-02: the folder of the project whose hooks, lists, and saved output
   * a session at `cwd` uses: the main session's in a foreground child, `cwd`
   * in every other session.
   */
  readonly projectFolder: (cwd: string) => string;
  /**
   * D-FCH-02: the session that shows notices and reaches the MCP adapter:
   * the main session of a foreground child while that is open, else `own`.
   */
  readonly host: (own: HooksHost) => HooksHost;
  /**
   * D-FCH-02: ends the start hooks of a foreground child with its session.
   * Undefined in every other session.
   */
  readonly startSignal: AbortSignal | undefined;
  /**
   * D-FCH-04: records whether a foreground child ran its own end event. A
   * turn that starts later takes the mark back. It does nothing in any other
   * session.
   */
  readonly recordSubagentEnd: (ended: boolean) => void;
  /** One foreground agent check, from registration to release (D-RG13-01). */
  readonly acquireAgentGuard:
    | ((
        name: string,
        ctx: ExtensionContext,
      ) =>
        | {
            readonly tools: readonly string[];
            readonly excludeTools: readonly string[];
            readonly subagentOnlyExtensions: readonly string[];
            readonly current: () => boolean;
            readonly loaded: () => boolean;
            readonly release: () => void;
          }
        | undefined)
    | undefined;
  readonly agentCheckSignal: AbortSignal;
  readonly cancelAgentChecks: () => void;
  readonly currentGeneration: () => number;
  readonly advanceGeneration: () => number;
  readonly setParsedConfig: (key: string, entry: CacheEntry) => void;
  readonly deleteParsedConfig: (key: string) => void;
  readonly parsedConfigEntries: () => ReadonlyMap<string, CacheEntry>;
  /** D-RG10-03: the skill hook shares of this load, in start order. */
  readonly skillHookShares: Map<string, SkillHookShare>;
  /** The session writer listens for changes to skill hooks. */
  readonly skillHookChanges: {
    listen(listener: (change: SkillHookChange) => void): void;
    emit(change: SkillHookChange): void;
  };
  /**
   * D-RG10-03: the start counter of this load. Each registered start takes
   * the next number as its share's identity, so a run of an earlier start
   * never matches a later one.
   */
  readonly nextSkillHookStart: () => number;
  /**
   * D-RG10-02: the count of this load's plugin hook drops. A skill start takes
   * it before its state read, and registers none when a drop moved it since.
   */
  readonly pluginHookDrops: () => number;
  readonly countPluginHookDrop: () => void;
  readonly setHooksDisabled: (disabled: boolean) => void;
  readonly getRoutingBucket: (event: BucketAEvent) => readonly RoutingEntry[];
  readonly setRoutingBucket: (event: BucketAEvent, entries: readonly RoutingEntry[]) => void;
  readonly routingTableEntries: () => ReadonlyMap<BucketAEvent, readonly RoutingEntry[]>;
  /**
   * D-LOC-01: records whether Pi trusts the project at `cwd`, as the last
   * project hydrate read it from the session's context.
   */
  readonly recordProjectTrust: (
    cwd: string,
    trusted: boolean,
    disabled?: ReadonlySet<string>,
  ) => void;
  /**
   * D-LOC-01: whether the last recorded answer says that Pi trusts the
   * project of a session at `cwd` (`projectFolder`). No record, or a record
   * for another directory, is no.
   */
  readonly isProjectTrusted: (cwd: string) => boolean;
  /**
   * D-FCH-04: records the config keys of the plugins that the installation
   * state of `scope` lists with hooks, or `undefined` when it was not read.
   */
  readonly setListedHooks: (scope: Scope, keys: readonly string[] | undefined) => void;
  /**
   * D-FCH-04: whether the installation state was read and lists no hooks of
   * the plugin with config key `key`, because another Pi removed or disabled
   * it. A state that was not read answers no.
   */
  readonly hooksRemoved: (key: string) => boolean;
  /**
   * D-PG6-07: replaces the plugin MCP servers of `scope` with `entries`, as
   * the scope's hydrate read them from its installation state.
   */
  readonly setMcpServers: (scope: Scope, entries: readonly McpServerEntry[]) => void;
  /**
   * D-PG6-07: the plugin MCP server of `tool` among the servers of both
   * scopes, or `undefined` when none or two different servers claim it.
   */
  readonly mcpServerFor: (tool: McpToolIdentity) => HookMcpServer | undefined;
  /** The session's configured servers, for hook input only. */
  configuredMcpServer?: ((tool: McpToolIdentity) => HookMcpServer | "omit" | undefined) | undefined;
  /**
   * D-RG14-05: the name that pi-mcp-adapter knows `server` under, looked up
   * among the servers of both scopes. A hook whose name gives nothing is not
   * connected.
   */
  readonly mcpServerKeyFor: (server: string) => string | undefined;
  readonly appendPendingPromptContext: (entry: PendingPromptContext) => void;
  readonly pendingPromptContextEntries: () => readonly PendingPromptContext[];
  readonly drainPendingPromptContext: () => readonly PendingPromptContext[];
  readonly queueFollowUpContext: (entry: PendingFollowUpContext) => void;
  readonly takeFollowUpContext: (prompt: string) => PendingFollowUpContext | undefined;
  readonly drainFollowUpContext: () => readonly PendingFollowUpContext[];
  /**
   * D-RG3-05: puts the hook run of a model switch in the slot, `run` giving
   * the context values of the switch's hooks. The run of an older switch
   * leaves the slot, so its late values never reach a request. The slot's run
   * never rejects: a rejection of `run` gives no context values, so no
   * waiter throws and no rejection goes unhandled (NFR-2).
   */
  readonly beginModelSwitch: (run: Promise<readonly string[]>) => void;
  /** D-RG3-05: empties the slot, for a switch that starts no hook run. */
  readonly clearModelSwitch: () => void;
  /** D-RG3-05: the slot of the last model switch, or `undefined` when it is empty. */
  readonly peekModelSwitchSlot: () => ModelSwitchSlot | undefined;
  /**
   * D-RG3-05: empties the slot when it still holds `slot`, and answers
   * whether it did. A later switch's slot stays.
   */
  readonly takeModelSwitchSlot: (slot: ModelSwitchSlot) => boolean;
  readonly preparePendingContextForRegistration: () => void;
  readonly prepareSettleForRegistration: () => void;
  readonly recordLastAssistant: (message: AssistantMessage | undefined) => void;
  readonly takeLastAssistant: () => AssistantMessage | undefined;
  /**
   * D-PG5-03: takes the cached last assistant message only when its stop
   * reason is `stop`, for the Stop hooks at the boundary. Any other message
   * stays cached for `agent_settled`, which runs StopFailure on a `length`
   * or `error` ending.
   */
  readonly takeStopEnding: () => AssistantMessage | undefined;
  /**
   * D-PG5-13: keeps the notice of the `stopReason` of a Stop or SubagentStop
   * hook's `continue: false` until the run is known to stop. Pi decides
   * whether the run goes on only after every boundary handler, so the bridge
   * cannot know at its own turn.
   */
  readonly holdStopReason: (reason: string) => void;
  /** D-PG5-13: takes the held notice, or `undefined` when none is held. */
  readonly takeHeldStopReason: () => string | undefined;
  /** D-PG5-06: marks the Stop boundary handler as running its hooks. */
  readonly openStopBoundary: () => void;
  /** D-PG5-06: marks the Stop boundary handler as done with its hooks. */
  readonly closeStopBoundary: () => void;
  /**
   * D-BG-210 / D-PG5-06: records that an async rewake sent its wake. A wake
   * sent while the Stop boundary is open continues the run that is settling,
   * so no run start records the mark; this sets it instead, and the next
   * Stop run sees `stop_hook_active: true`. Outside the boundary it does
   * nothing, and the run start that the wake causes records the mark.
   */
  readonly recordRewakeSent: () => void;
  /**
   * The value of a Stop payload's `stop_hook_active`: true after a Stop
   * re-entry (STOP-07), or in a run that an async rewake started (D-BG-210).
   */
  readonly isStopHookActive: () => boolean;
  readonly stopBlockCap: number;
  readonly recordStopReentry: () => StopReentryTransition;
  /**
   * D-PG5-12: whether this bridge load already showed the notice of a hook
   * that cannot start, keyed by its event and resolved command. Claude Code
   * shows a start failure once.
   */
  readonly startFailureNoticeShown: (key: string) => boolean;
  /** D-PG5-12: records that the start failure notice of `key` was shown. */
  readonly recordStartFailureNotice: (key: string) => void;
  readonly recordStopNonReentry: () => void;
  readonly recordToolCall: () => void;
  /** Suspends tool clocks while Pi waits for a blocking UI prompt. */
  readonly toolPrompt: (active: boolean, now: number) => void;
  /**
   * D-PG6-06: keeps `now`, in milliseconds, as the mark of the call
   * `toolCallId` at the end of its PreToolUse dispatch. A call with no
   * `parentToolCallId` also becomes the last top-level mark: Pi prepares
   * every call of a parallel batch before it runs any of them.
   */
  readonly recordToolCallPrepared: (
    toolCallId: string,
    parentToolCallId: string | undefined,
    now: number,
  ) => void;
  /**
   * D-PG6-06: removes the mark of the call `toolCallId` and returns the whole
   * milliseconds to `now` from the later of its mark and the last top-level
   * mark, never negative, or `undefined` when the call has no mark. So the
   * PreToolUse hooks of the calls prepared after it are not in it, and a
   * call that another tool issued, prepared after every top-level call,
   * counts from its own mark.
   */
  readonly takeToolDuration: (toolCallId: string, now: number) => number | undefined;
  /**
   * D-PO5-04: leaves `milliseconds` out of the durations of the calls `toolCallIds`,
   * which waited for their hooks that long after Pi started them.
   */
  readonly leaveOutOfDurations: (toolCallIds: readonly string[], milliseconds: number) => void;
  /**
   * D-PO5-04: keeps the tools that the call `toolCallId` can ask a proxy for,
   * one for each server in memory that it can reach. The `PreToolUse` hooks judge
   * that call as a call of each of them.
   */
  readonly recordProxiedCall: (toolCallId: string, tools: readonly ProxiedTool[]) => void;
  /** D-PO5-04: notes that the call `toolCallId`, when it is a kept one, issued a nested call. */
  readonly recordNestedCall: (toolCallId: string) => void;
  /** D-PO5-04: what `recordProxiedCall` kept for the call `toolCallId`. */
  readonly proxiedCall: (toolCallId: string) => ProxiedCall | undefined;
  /** The inputs for the current model message, keyed by Pi's tool call id. */
  readonly batchInputs: Map<string, BatchInput>;
  /** D-PO5-04: the MCP tool calls that have not ended, and the hooks that ran for them. */
  readonly bashCaptures: Map<string, BashCapture>;
  readonly openCalls: OpenCalls;
  /**
   * D-PG6-06: drops the mark of every call and the last top-level mark, so a
   * call that never ends keeps none. It drops the tools of `recordProxiedCall`
   * and the calls of `openCalls` too.
   */
  readonly clearToolCallMarks: () => void;
  readonly recordUserInput: () => void;
  /**
   * D-BG-210: records whether the run that starts is one an async rewake
   * started. Claude Code starts the query that a rewake wakes with its Stop
   * guard set and keeps it to that query's end, so the Stop hooks at the end
   * of that run see `stop_hook_active: true`, and the next run start clears
   * the mark. User input that joins the woken run leaves the mark. The mark
   * leaves the Stop re-entry flag and the STOP-07 cap as they are.
   */
  readonly recordRunStart: (startedByRewake: boolean) => void;
  /** Passes a real turn to the next runtime on reload. */
  readonly saveTurnForReload: (
    manager: Pick<ExtensionContext["sessionManager"], "getSessionId">,
  ) => void;
  /** Keeps HTTP SessionEnd hooks offline until this session starts a turn. */
  readonly startSession: (
    manager: Pick<ExtensionContext["sessionManager"], "getSessionId">,
    reason: SessionStartEvent["reason"],
  ) => void;
  readonly resetChildIdentity: () => void;
  readonly captureChildIdentity: (event: BeforeAgentStartEvent, sessionId: string) => void;
  readonly childIdentityFor: (sessionId: string) => ChildIdentity;
  /**
   * D-PG6-02: keeps `root`, or no root, as the launching session of the
   * session the identity was captured for; for another session it does
   * nothing. A reset or a capture for another session drops it.
   */
  readonly recordChildRoot: (sessionId: string, root: ChildRootSession | undefined) => void;
  /** D-PG6-02: whether a root, or no root, was recorded for `sessionId`. */
  readonly childRootResolved: (sessionId: string) => boolean;
  /**
   * HEVT-05: claims the SubagentStart run of the child session `sessionId`.
   * True the first time for an id in a bridge load, false after. The claim
   * sets the start mark of a foreground child (D-FCH-04).
   */
  readonly markSubagentStarted: (sessionId: string) => boolean;
  readonly registerChild: (entry: HooksRuntimeChildEntry) => void;
  readonly takeChild: (dispatchId: string) => HooksRuntimeChildEntry | undefined;
  readonly persistenceOwner: (
    loc: ScopedLocations,
    sessionId: string,
    ownerToken: string,
  ) => ChildJournalOwner;
  readonly persistenceOwners: () => readonly ChildJournalOwner[];
  readonly forgetPersistenceOwners: () => void;
  readonly pidTableEntries: (
    loc: ScopedLocations,
    owner?: ChildJournalOwner,
  ) => readonly HooksRuntimePidEntry[];
  readonly shutdownChildren: () => readonly HooksRuntimeChildEntry[];
  readonly runPidTableOperation: (key: string, operation: () => Promise<void>) => Promise<void>;
}

/** D-RG3-05: the hook run of the last model switch, which a run start waits for. */
export interface ModelSwitchSlot {
  /** The context values of the switch's hooks. It never rejects. */
  readonly run: Promise<readonly string[]>;
  /** Whether `run` has settled. */
  readonly settled: () => boolean;
  /** Answers `true` once: only one run start waits for `run`. */
  readonly claimWait: () => boolean;
}

// A slot whose run never rejects and that grants one wait.
function modelSwitchSlotOf(run: Promise<readonly string[]>): ModelSwitchSlot {
  let settled = false;
  let waited = false;
  const settle = (values: readonly string[]): readonly string[] => {
    settled = true;
    return values;
  };

  return {
    run: run.then(settle, () => settle([])),
    settled: () => settled,
    claimWait: () => {
      const first = !waited;
      waited = true;
      return first;
    },
  };
}

/** One pending context buffer: entries wait in arrival order until a drain. */
interface ContextBuffer<T extends { readonly context: string }> {
  readonly append: (entry: T) => void;
  readonly entries: () => readonly T[];
  readonly drain: () => readonly T[];
  /**
   * Removes and returns the first entry `matches` accepts, with every entry
   * before it, or removes nothing when it accepts none.
   */
  readonly takeThrough: (matches: (entry: T) => boolean) => T | undefined;
}

// An entry with an empty context adds nothing, so the buffer drops it.
function createContextBuffer<T extends { readonly context: string }>(): ContextBuffer<T> {
  let pending: T[] = [];
  return {
    append(entry: T): void {
      if (entry.context.length > 0) {
        pending.push(entry);
      }
    },

    entries(): readonly T[] {
      return [...pending];
    },

    drain(): readonly T[] {
      const entries = pending;
      pending = [];
      return entries;
    },

    takeThrough(matches: (entry: T) => boolean): T | undefined {
      const index = pending.findIndex(matches);
      const taken = pending[index];
      if (taken !== undefined) {
        pending = pending.slice(index + 1);
      }

      return taken;
    },
  };
}

/**
 * Creates one isolated owner for a hooks extension lifecycle. D-RG6-03: in a
 * fork's background child, `claudeAgent` is Claude Code's name of the fork's
 * agent, which the child's hooks see in place of the per-fork name in
 * pi-subagents' tag. D-FCH-02: `foreground` makes the runtime that of a child
 * in Pi's own process.
 */
export function createHooksRuntime({
  claudeAgent,
  backgroundChild = false,
  acquireAgentGuard,
  foreground,
  childReports,
}: {
  readonly claudeAgent?: string | undefined;
  readonly backgroundChild?: boolean;
  readonly acquireAgentGuard?: HooksRuntime["acquireAgentGuard"];
  readonly foreground?: ForegroundChild;
  readonly childReports?: HooksRuntime["childReports"];
} = {}): HooksRuntime {
  const hookSession = createHookSession(foreground?.host);
  const parsedConfigCache = new Map<string, CacheEntry>();
  const skillHookShares = new Map<string, SkillHookShare>();
  let skillHookListener: ((change: SkillHookChange) => void) | undefined;
  let skillHookStarts = 0;
  let pluginHookDrops = 0;
  let hooksDisabled = false;
  const routingTable = new Map<BucketAEvent, readonly RoutingEntry[]>();
  const children = new Map<string, HooksRuntimeChildEntry>();
  const childOwners = new Map<string, ChildJournalOwner>();
  const pidTableOperations = new Map<string, Promise<void>>();
  let generation = 0;
  let agentChecks = new AbortController();
  let trustedProject: string | undefined;
  let hiddenPlugins: ReadonlySet<string> = new Set();
  const listedHooks = new Map<Scope, readonly string[] | undefined>();
  const mcpServers = new Map<Scope, readonly McpServerEntry[]>();
  // D-CF5-13: a prompt's context belongs to the turn of that prompt. A
  // SessionStart context waits in no buffer: the adapter sends it into the
  // session at once (HKRL-01).
  const pendingPromptContext = createContextBuffer<PendingPromptContext>();
  // A queued follow-up's context waits, in queue order, for the turn end
  // after which the agent reads that follow-up. Pi reads its follow-ups in
  // order, so the contexts queued before the one it reads are for follow-ups
  // it already read or dropped.
  const pendingFollowUpContext = createContextBuffer<PendingFollowUpContext>();
  // D-RG3-05: the prompt context buffer empties at every `input`, so the
  // context of a model switch waits here for the next run start.
  let modelSwitchSlot: ModelSwitchSlot | undefined;
  let lastAssistant: AssistantMessage | undefined;
  let stopHookActive = false;
  let runStartedByRewake = false;
  let sessionHadTurn = false;
  let stopBoundaryOpen = false;
  let heldStopReason: string | undefined;
  const cap = stopBlockCap();
  let consecutiveBlockCount = 0;
  let capNotifiedThisSession = false;
  const shownStartFailures = new Set<string>();
  let promptStart: number | undefined;
  const batchInputs = new Map<string, BatchInput>();
  const bashCaptures = new Map<string, BashCapture>();
  const toolCallMarks = new Map<string, number>();
  const proxiedCalls = new Map<string, ProxiedCall>();
  const openCalls = createOpenCalls();
  let lastTopLevelMark = Number.NEGATIVE_INFINITY;
  let childIdentity: ChildIdentity = { kind: "unavailable" };
  let childIdentitySessionId: string | undefined;
  let childRoot:
    { readonly sessionId: string; readonly root: ChildRootSession | undefined } | undefined;
  const subagentStarts = new Set<string>();

  // D-FCH-02: the companion's marker names a background child only, so a
  // foreground child is known by its runtime alone.
  function childSession(): boolean {
    return foreground !== undefined || backgroundChild || isSubagentChild(process.env);
  }

  function projectFolder(cwd: string): string {
    return foreground?.projectFolder ?? cwd;
  }

  function childAgentType(event: BeforeAgentStartEvent): string | undefined {
    const forkAgent = foreground?.claudeAgent();
    if (forkAgent !== undefined) {
      return forkAgent;
    }

    const tagged = activeAgentName(event.systemPromptOptions);
    return typeof tagged === "string" ? (claudeAgent ?? tagged) : undefined;
  }

  function finishStopSequence(): void {
    consecutiveBlockCount = 0;
    capNotifiedThisSession = false;
  }

  function clearToolCallMarks(): void {
    toolCallMarks.clear();
    batchInputs.clear();
    bashCaptures.clear();
    promptStart = undefined;
    proxiedCalls.clear();
    openCalls.clear();
    lastTopLevelMark = Number.NEGATIVE_INFINITY;
  }

  function prepareSettleForRegistration(): void {
    lastAssistant = undefined;
    stopHookActive = false;
    runStartedByRewake = false;
    stopBoundaryOpen = false;
    heldStopReason = undefined;
    shownStartFailures.clear();
    clearToolCallMarks();
    finishStopSequence();
  }

  function renewAgentChecks(): void {
    agentChecks.abort();
    agentChecks = new AbortController();
  }

  return {
    hookSession,
    backgroundChild,
    foregroundChild: foreground !== undefined,
    childReports,
    startSignal: foreground?.ended,
    childSession,
    batchInputs,
    bashCaptures,
    openCalls,
    hookStopped: false,
    nestedHookStopped: false,
    sessionOutput: new SessionOutput(),
    isOpen(): boolean {
      return foreground?.isOpen() ?? true;
    },
    projectFolder,
    host(own: HooksHost): HooksHost {
      return foreground?.host() ?? own;
    },
    recordSubagentEnd(ended: boolean): void {
      if (foreground !== undefined) {
        foreground.marks.ended = ended;
      }
    },
    acquireAgentGuard,
    get agentCheckSignal(): AbortSignal {
      return agentChecks.signal;
    },
    cancelAgentChecks(): void {
      agentChecks.abort();
    },
    currentGeneration(): number {
      return generation;
    },

    advanceGeneration(): number {
      generation += 1;
      renewAgentChecks();
      return generation;
    },

    setParsedConfig(key: string, entry: CacheEntry): void {
      parsedConfigCache.set(key, entry);
    },

    deleteParsedConfig(key: string): void {
      parsedConfigCache.delete(key);
    },

    parsedConfigEntries(): ReadonlyMap<string, CacheEntry> {
      return new Map(parsedConfigCache);
    },

    skillHookShares,
    skillHookChanges: {
      listen(listener): void {
        skillHookListener = listener;
      },
      emit(change): void {
        try {
          skillHookListener?.(change);
        } catch {
          hookDebugLog(`could not record skill hook change: ${change.kind}`, "skill-hooks");
        }
      },
    },

    nextSkillHookStart(): number {
      skillHookStarts += 1;
      return skillHookStarts;
    },

    pluginHookDrops(): number {
      return pluginHookDrops;
    },

    countPluginHookDrop(): void {
      pluginHookDrops += 1;
    },

    setHooksDisabled(disabled: boolean): void {
      hooksDisabled = disabled;
    },

    getRoutingBucket(event: BucketAEvent): readonly RoutingEntry[] {
      if (hooksDisabled) {
        return [];
      }

      const entries = (routingTable.get(event) ?? []).filter(
        (entry) =>
          entry.scope !== "user" || !hiddenPlugins.has(`${entry.pluginId}@${entry.marketplace}`),
      );
      if (event === "SessionEnd" && !sessionHadTurn) {
        return entries.filter((entry) => !usesNetwork(entry.handlerDecl.type));
      }

      return [...entries];
    },

    setRoutingBucket(event: BucketAEvent, entries: readonly RoutingEntry[]): void {
      routingTable.set(event, [...entries]);
    },

    routingTableEntries(): ReadonlyMap<BucketAEvent, readonly RoutingEntry[]> {
      return new Map(Array.from(routingTable, ([event, entries]) => [event, [...entries]]));
    },

    recordProjectTrust(
      cwd: string,
      trusted: boolean,
      disabled: ReadonlySet<string> = new Set(),
    ): void {
      hiddenPlugins = disabled;
      trustedProject = trusted ? cwd : undefined;
    },

    isProjectTrusted(cwd: string): boolean {
      return trustedProject === projectFolder(cwd);
    },

    setListedHooks(scope: Scope, keys: readonly string[] | undefined): void {
      listedHooks.set(scope, keys);
    },

    hooksRemoved(key: string): boolean {
      return [...listedHooks].some(
        ([scope, keys]) => key.startsWith(`${scope}\x00`) && keys?.includes(key) === false,
      );
    },

    setMcpServers(scope: Scope, entries: readonly McpServerEntry[]): void {
      mcpServers.set(scope, [...entries]);
    },

    mcpServerFor(tool: McpToolIdentity): HookMcpServer | undefined {
      return findMcpServer([...mcpServers.values()].flat(), tool);
    },

    mcpServerKeyFor(server: string): string | undefined {
      return hookMcpServerKey([...mcpServers.values()].flat(), server);
    },

    appendPendingPromptContext: pendingPromptContext.append,
    pendingPromptContextEntries: pendingPromptContext.entries,
    drainPendingPromptContext: pendingPromptContext.drain,
    queueFollowUpContext: pendingFollowUpContext.append,
    takeFollowUpContext(prompt: string): PendingFollowUpContext | undefined {
      return pendingFollowUpContext.takeThrough((entry) => entry.prompt === prompt);
    },
    drainFollowUpContext: pendingFollowUpContext.drain,

    beginModelSwitch(run: Promise<readonly string[]>): void {
      modelSwitchSlot = modelSwitchSlotOf(run);
    },

    clearModelSwitch(): void {
      modelSwitchSlot = undefined;
    },

    peekModelSwitchSlot(): ModelSwitchSlot | undefined {
      return modelSwitchSlot;
    },

    takeModelSwitchSlot(slot: ModelSwitchSlot): boolean {
      if (modelSwitchSlot !== slot) {
        return false;
      }

      modelSwitchSlot = undefined;
      return true;
    },

    // D-CF5-13 / D-RG3-05: a bridge load empties every buffer and the
    // model-switch slot, so no context reaches a later session.
    preparePendingContextForRegistration(): void {
      pendingPromptContext.drain();
      pendingFollowUpContext.drain();
      modelSwitchSlot = undefined;
    },

    prepareSettleForRegistration,

    recordLastAssistant(message: AssistantMessage | undefined): void {
      lastAssistant = message;
    },

    takeLastAssistant(): AssistantMessage | undefined {
      const message = lastAssistant;
      lastAssistant = undefined;
      return message;
    },

    takeStopEnding(): AssistantMessage | undefined {
      if (lastAssistant?.stopReason !== "stop") {
        return undefined;
      }

      const message = lastAssistant;
      lastAssistant = undefined;
      return message;
    },

    holdStopReason(reason: string): void {
      heldStopReason = reason;
    },

    takeHeldStopReason(): string | undefined {
      const reason = heldStopReason;
      heldStopReason = undefined;
      return reason;
    },

    openStopBoundary(): void {
      stopBoundaryOpen = true;
    },

    closeStopBoundary(): void {
      stopBoundaryOpen = false;
    },

    recordRewakeSent(): void {
      if (stopBoundaryOpen) {
        runStartedByRewake = true;
      }
    },

    isStopHookActive(): boolean {
      return stopHookActive || runStartedByRewake;
    },

    stopBlockCap: cap,
    recordStopReentry(): StopReentryTransition {
      if (cap !== 0 && consecutiveBlockCount === cap) {
        const notifyCap = !capNotifiedThisSession;
        capNotifiedThisSession = true;
        return { reenter: false, notifyCap };
      }

      consecutiveBlockCount += 1;
      stopHookActive = true;
      return { reenter: true, notifyCap: false };
    },

    startFailureNoticeShown(key: string): boolean {
      return shownStartFailures.has(key);
    },

    recordStartFailureNotice(key: string): void {
      shownStartFailures.add(key);
    },

    recordStopNonReentry: finishStopSequence,

    recordToolCall: finishStopSequence,

    recordToolCallPrepared(
      toolCallId: string,
      parentToolCallId: string | undefined,
      now: number,
    ): void {
      toolCallMarks.set(toolCallId, now);
      if (parentToolCallId === undefined) {
        lastTopLevelMark = now;
      }
    },

    toolPrompt(active: boolean, now: number): void {
      if (active) {
        promptStart = now;
        return;
      }

      if (promptStart !== undefined) {
        for (const [id, mark] of toolCallMarks) {
          const start = Math.max(mark, lastTopLevelMark);
          toolCallMarks.set(id, start + Math.max(0, now - Math.max(start, promptStart)));
        }

        promptStart = undefined;
      }
    },

    takeToolDuration(toolCallId: string, now: number): number | undefined {
      const mark = toolCallMarks.get(toolCallId);
      if (mark === undefined) {
        return undefined;
      }

      toolCallMarks.delete(toolCallId);
      return Math.max(0, Math.round(now - Math.max(mark, lastTopLevelMark)));
    },

    leaveOutOfDurations(toolCallIds: readonly string[], milliseconds: number): void {
      for (const toolCallId of toolCallIds) {
        const mark = toolCallMarks.get(toolCallId);
        if (mark !== undefined) {
          toolCallMarks.set(toolCallId, Math.max(mark, lastTopLevelMark) + milliseconds);
        }
      }
    },

    recordProxiedCall(toolCallId: string, tools: readonly ProxiedTool[]): void {
      proxiedCalls.set(toolCallId, { tools, nested: false, runs: createCallRuns() });
    },

    recordNestedCall(toolCallId: string): void {
      const call = proxiedCalls.get(toolCallId);
      if (call !== undefined) {
        const { runs, ...kept } = call;
        proxiedCalls.set(toolCallId, {
          ...kept,
          nested: true,
          ...(!call.nested && runs !== undefined && { runs }),
        });
      }
    },

    proxiedCall(toolCallId: string): ProxiedCall | undefined {
      return proxiedCalls.get(toolCallId);
    },

    clearToolCallMarks,

    recordUserInput(): void {
      stopHookActive = false;
      finishStopSequence();
    },

    recordRunStart(startedByRewake: boolean): void {
      runStartedByRewake = startedByRewake;
      if (!startedByRewake) {
        sessionHadTurn = true;
      }
    },

    saveTurnForReload(manager): void {
      if (sessionHadTurn) {
        reloadTurns.set(manager, manager.getSessionId());
      }
    },

    startSession(manager, reason): void {
      hookSession.start();
      renewAgentChecks();
      const previous = reloadTurns.get(manager);
      reloadTurns.delete(manager);
      sessionHadTurn = reason === "reload" && previous === manager.getSessionId();
    },

    resetChildIdentity(): void {
      childIdentity = { kind: "unavailable" };
      childIdentitySessionId = undefined;
      childRoot = undefined;
      subagentStarts.clear();
    },

    captureChildIdentity(event: BeforeAgentStartEvent, sessionId: string): void {
      if (childRoot?.sessionId !== sessionId) {
        childRoot = undefined;
      }

      childIdentitySessionId = sessionId;
      if (!childSession()) {
        childIdentity = { kind: "main" };
        return;
      }

      const agentType = childAgentType(event);
      childIdentity =
        agentType === undefined
          ? { kind: "unavailable" }
          : { kind: "known", agentType, childId: sessionId };
    },

    childIdentityFor(sessionId: string): ChildIdentity {
      if (!childSession()) {
        return { kind: "main" };
      }

      if (childIdentitySessionId !== sessionId) {
        return { kind: "unavailable" };
      }

      const root = foreground?.root ?? childRoot?.root;
      return childIdentity.kind === "known" && root !== undefined
        ? { ...childIdentity, root }
        : childIdentity;
    },

    recordChildRoot(sessionId: string, root: ChildRootSession | undefined): void {
      if (childIdentitySessionId === sessionId) {
        childRoot = { sessionId, root };
      }
    },

    childRootResolved(sessionId: string): boolean {
      // D-FCH-02: a foreground child is told its root, so nothing reads it.
      return foreground !== undefined || childRoot?.sessionId === sessionId;
    },

    markSubagentStarted(sessionId: string): boolean {
      if (subagentStarts.has(sessionId)) {
        return false;
      }

      subagentStarts.add(sessionId);
      if (foreground !== undefined) {
        foreground.marks.started = true;
      }

      return true;
    },

    registerChild(entry: HooksRuntimeChildEntry): void {
      children.set(entry.dispatchId, entry);
    },

    takeChild(dispatchId: string): HooksRuntimeChildEntry | undefined {
      const entry = children.get(dispatchId);
      children.delete(dispatchId);
      return entry;
    },

    persistenceOwner(
      loc: ScopedLocations,
      sessionId: string,
      ownerToken: string,
    ): ChildJournalOwner {
      const key = `${loc.dataRoot}\0${sessionId}`;
      const existing = childOwners.get(key);
      if (existing !== undefined) {
        return existing;
      }

      const owner: ChildJournalOwner = { ownerPid: process.pid, sessionId, ownerToken, loc };
      childOwners.set(key, owner);
      return owner;
    },

    persistenceOwners(): readonly ChildJournalOwner[] {
      return [...childOwners.values()];
    },

    forgetPersistenceOwners(): void {
      childOwners.clear();
    },

    pidTableEntries(
      loc: ScopedLocations,
      owner?: ChildJournalOwner,
    ): readonly HooksRuntimePidEntry[] {
      const entries: HooksRuntimePidEntry[] = [];
      for (const entry of children.values()) {
        if (
          (entry.loc === loc || entry.loc.extensionRoot === loc.extensionRoot) &&
          entry.persistenceOwner === owner
        ) {
          entries.push({
            pid: entry.pid,
            dispatchId: entry.dispatchId,
            scope: entry.scope,
            marketplace: entry.marketplace,
            plugin: entry.pluginId,
            spawnedAt: entry.spawnedAt,
          });
        }
      }

      return entries;
    },

    shutdownChildren(): readonly HooksRuntimeChildEntry[] {
      const stopped = [...children.values()];
      for (const entry of children.values()) {
        entry.ladder.cancel();
        try {
          entry.child.kill("SIGKILL");
        } catch {
          // Best effort: the child may already have exited.
        }
      }

      children.clear();
      return stopped;
    },

    runPidTableOperation(key: string, operation: () => Promise<void>): Promise<void> {
      const previous = pidTableOperations.get(key) ?? Promise.resolve();
      const operationPromise = previous.then(operation, operation);
      const queueTail = operationPromise
        .catch(() => undefined)
        .finally(() => {
          if (pidTableOperations.get(key) === queueTail) {
            pidTableOperations.delete(key);
          }
        });

      pidTableOperations.set(key, queueTail);
      return operationPromise;
    },
  };
}
