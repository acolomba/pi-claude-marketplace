// Owner suite for the extension entry point: the async factory Pi's loader
// awaits, the `resources_discover` handler it installs, and the `session_start`
// handler that refreshes the Claude-Code session environment and runs the MCP
// session steps.
//
// Registration is data, not behavior. Every event name, the command name and
// both tool names are written out by hand as exact arguments; only the callback
// beside each one is captured, because a function has no structural comparison.
// A registration under any other name has no expectation and fails where it
// happens -- which is what a sorted list of names cannot do, since it sees
// neither the order of two registrations under the same name nor a swapped
// handler.
//
// The mock consumes session_start expectations in declaration order. The session
// Secret redaction and agent-start listeners register before the hooks bridge.
//
// The same holds for the background update's two listeners: its `input`
// listener is the EIGHTH `input` expectation and its `session_shutdown`
// listener is the THIRD `session_shutdown` one, both declared where `index.ts`
// registers them, after the session-environment listener. The option step's
// `session_shutdown` listener is the next one (D-PO1-06). The idle clock's
// four listeners come right after the bridge's `session_start` one, because
// the bridge registers them there (D-RG9-01). In a pi-subagents background
// child the factory gives the bridge no idle clock, so these four are not
// stated, and the background update's two listeners are the SIXTH `input` and
// the SECOND `session_shutdown` expectation.
//
// D-FCH-01, D-FCH-02: the offer of the hooks to foreground children registers
// a `tool_call` and a `session_shutdown` listener in every process.
// The context of the notification boundary has no
// session manager, so an offer from it fails and leaves nothing behind. The
// cases about the offer load the factory on `makeMockPi` with a real session
// manager, because they run the listeners of an event in order, as Pi does.
//
// This suite reads `createNotificationBoundary` from `test/edge/`, so it is a
// cross-tier consumer of that helper alongside the four already recorded ones.
// Duplicating the helper per tier is what the single definition exists to
// prevent.
//
// NFR-2 is the contract under test: no failure inside either handler may
// propagate back to the host. Four failure routes have no injectable seam, so
// they are driven through the two values the case owns -- a `Proxy` over the
// discover event that refuses a chosen working-directory read, and a `Proxy`
// over the boundary's own context whose notification member throws.
//
// NFR-5: every case replaces `https.request`, Node's in-process HTTPS client,
// with a fail-fast throw. NO CASE ASSERTS A CALL COUNT AGAINST IT. The factory
// statically imports the module that re-exports the git operations, so those
// operations are in this module's import graph, but no input any case here
// builds turns them on: the injected operations reach only the subcommand
// handlers, which no case dispatches. git runs as a child process that
// `platform/git-process.ts` starts (D-SG-01), which the replacement does not
// see. A zero that cannot rise is not a measurement, so none is asserted. What
// the replacement is, is a hermeticity device: an in-process dial-out reached
// from any of these cases fails where it happens.

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import https from "node:https";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { SessionManager } from "@earendil-works/pi-coding-agent";
import { It, mock, UnexpectedProperty, verify, when } from "strong-mock";

import { createHooksRuntime } from "../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import childHooks from "../extensions/pi-claude-marketplace/child-hooks.ts";
import forkChild from "../extensions/pi-claude-marketplace/fork-child.ts";
import claudeMarketplaceExtension from "../extensions/pi-claude-marketplace/index.ts";
import * as entryModule from "../extensions/pi-claude-marketplace/index.ts";
import {
  deleteForkLaunch,
  readForkLaunch,
  setForkLaunch,
} from "../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { locationsFor } from "../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  STATE_SCHEMA_VERSION,
} from "../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { publishChildHooks } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";
import { scopeRootsSharedText } from "../extensions/pi-claude-marketplace/shared/notification-grammar.ts";

import {
  adapterBlock,
  agentPath,
  BODY,
  builtinBlock,
  storedRow,
  writeAgent,
  writeIndex,
} from "./bridges/agents/agent-grant-seeds.ts";
import {
  buildInstalledPluginRecord,
  mergeMarketplaceIntoState,
} from "./edge/handlers/marketplace-seed.ts";
import { createJsonCapture } from "./edge/json-capture.ts";
import { createNotificationBoundary, expectSoftDepProbes } from "./edge/notification-boundary.ts";
import { retryTree } from "./orchestrators/plugin/scope-tree-inventory.ts";
import { savedKey } from "./orchestrators/scope-state-seeds.ts";
import { captureDebugLog } from "./platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "./platform/hermetic-environment.ts";
import { makeCtx, makeMockPi } from "./platform/mock-pi.ts";

import type {
  AgentBeforeSettleEvent,
  AgentEndEvent,
  AgentSettledEvent,
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionCommandContext,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  MessageEndEvent,
  MessageStartEvent,
  ModelSelectEvent,
  ResourcesDiscoverEvent,
  ResourcesDiscoverResult,
  SessionBeforeCompactEvent,
  SessionCompactEvent,
  SessionShutdownEvent,
  SessionStartEvent,
  ToolCallEvent,
  ToolCallEventResult,
  ToolExecutionUpdateEvent,
  ToolResultEvent,
  ToolResultEventResult,
} from "../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { ChildHooksOffer } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";
import type { Notification } from "./edge/notification-boundary.ts";
import type {
  AgentStartEvent,
  TurnEndEvent,
  TurnStartEvent,
  UIPromptEndEvent,
  UIPromptStartEvent,
} from "@earendil-works/pi-coding-agent";

/**
 * The listener shape every `on` overload accepts. Each overload declares
 * `(event, ctx) => Promise<R | void> | R | void`, so a listener that answers
 * with nothing satisfies all of them and the event type is the only thing that
 * has to be named per registration.
 */
type EventListener<TEvent> = (event: TEvent, ctx: ExtensionContext) => void;

/** The run settings' `session_start` listener, which Pi awaits. */
type RunSettingsHealListener = (event: SessionStartEvent, ctx: ExtensionContext) => Promise<void>;

/** The bridge's project-hydrating session-start listener is asynchronous. */
type BridgeSessionStartListener = (
  event: SessionStartEvent,
  ctx: ExtensionContext,
) => Promise<void>;

/** This extension's own session-start listener, which awaits the MCP session steps. */
type SessionStartListener = (event: SessionStartEvent, ctx: ExtensionContext) => Promise<void>;

/** The hook-bridge listener whose return value can deny a tool call. */
type ToolCallListener = (
  event: ToolCallEvent,
  ctx: ExtensionContext,
) => Promise<ToolCallEventResult | undefined>;

/** The discover listener, which answers with the discovered resource set. */
type DiscoverListener = (
  event: ResourcesDiscoverEvent,
  ctx: ExtensionContext,
) => Promise<ResourcesDiscoverResult>;

/** The background update's input listener; it reads only these context members. */
type BackgroundInputListener = (
  event: InputEvent,
  ctx: Pick<ExtensionContext, "mode" | "cwd" | "ui">,
) => void;

/** The bridged-command input listener, which answers with an input result. */
type InputListener = (
  event: InputEvent,
  ctx: ExtensionContext,
) => InputEventResult | Promise<InputEventResult>;

/** A `tool_result` listener that answers a result it changes. */
type ToolResultListener = (
  event: ToolResultEvent,
  ctx: ExtensionContext,
) => Promise<ToolResultEventResult | undefined> | undefined;

/** The typed refusal's input listener, which Pi awaits. */
type TypedRefusalInputListener = (
  event: InputEvent,
  ctx: ExtensionContext,
) => Promise<InputEventResult>;

/** The background update's shutdown listener, which may wait for a step in flight. */
type BackgroundShutdownListener = (event: SessionShutdownEvent) => Promise<void>;

/** The option step's `session_shutdown` listener, which also reads the session (D-PO1-06). */
type OptionShutdownListener = (event: SessionShutdownEvent, ctx: ExtensionContext) => Promise<void>;

/** The options bag `registerCommand` receives, derived from the Pi surface. */
type CommandRegistration = Parameters<ExtensionAPI["registerCommand"]>[1];

/** The definition `registerTool` receives, derived from the Pi surface. */
type ToolRegistration = Parameters<ExtensionAPI["registerTool"]>[0];

interface HermeticScope {
  readonly agentDir: string;
  readonly cwd: string;
  readonly home: string;
}

interface LoadedExtension {
  readonly pi: ExtensionAPI;
  /** The run settings' `session_start` listener, which heals a crashed run. */
  readonly runSettingsHeal: RunSettingsHealListener;
  /** The hooks bridge's `model_select` listener. */
  readonly bridgeModelSelect: EventListener<ModelSelectEvent>;
  readonly bridgeSessionStart: BridgeSessionStartListener;
  readonly discover: DiscoverListener;
  readonly sessionEnv: SessionStartListener;
  readonly backgroundInput: BackgroundInputListener;
  readonly backgroundShutdown: BackgroundShutdownListener;
  readonly optionShutdown: OptionShutdownListener;
  readonly toolCall: ToolCallListener;
  /** The capture of the `input` listener registered first, the typed refusal's. */
  readonly typedRefusalInput: { readonly value: TypedRefusalInputListener | undefined };
  /** The capture of the `tool_result` listener registered first, the one of the secrets. */
  readonly secretResult: { readonly value: ToolResultListener | undefined };
  /** The run settings' early and late `tool_call` listeners, in that order. */
  readonly runSettingsToolCalls: readonly [ToolCallListener, ToolCallListener];
  readonly command: CommandRegistration;
  readonly commandInvocation: InputListener;
  readonly skillInvocation: InputListener;
  readonly skillRead: { readonly value: ToolResultListener | undefined };
  readonly tools: readonly (ToolRegistration | undefined)[];
  readonly ctx: ExtensionCommandContext;
  readonly notifications: readonly Notification[];
  readonly publishStatus: (data: unknown) => void;
  readonly verifyBoundary: () => void;
}

const SESSION_ENV_KEYS = ["CLAUDECODE", "CLAUDE_CODE_SESSION_ID", "CLAUDE_SESSION_ID"] as const;

const EMPTY_DISCOVERY: ResourcesDiscoverResult = { skillPaths: [], promptPaths: [] };

/**
 * Which `event.cwd` read each NFR-2 refusal case targets, and how many reads the
 * handler makes in all. The discover handler reads the event's working directory
 * once per stage, in this order: the ISO-04 scope-roots check, the deferred
 * project-scope hydrate, the WISO-05 workflow folder check, the reconcile, the
 * hooks' MCP server refresh, the plugin PATH recompute, the plugin option variables, and the project-scope
 * half of the resource aggregation. Naming the ordinals states which stage a
 * case refuses; asserting the total states that the stage list itself has not
 * moved.
 *
 * Each named ordinal has its own case, and each case asserts an
 * observable only its own stage produces -- otherwise the ordinal is decoration
 * and the case's title is a claim about a stage it is not pinned to. The aggregate
 * discovery case counts all five reads across two calls while a real filesystem
 * fault targets the fifth stage without a synthetic event refusal.
 */
const CWD_READ_SCOPE_ROOTS = 1;
const CWD_READ_DEFERRED_HYDRATE = 2;
const CWD_READ_WORKFLOW_DIRS = 3;
const CWD_READ_RECONCILE = 4;
const CWD_READ_MCP_SERVER_REFRESH = 5;
const CWD_READ_PLUGIN_PATH_RECOMPUTE = 6;
const CWD_READ_PLUGIN_OPTIONS = 7;
const CWD_READS_PER_DISCOVER = 8;

const CHILD_HOOKS_SLOT = Symbol.for("pi-claude-marketplace.child-hooks.v1");
const AGENT_STARTS_SLOT = Symbol.for("pi-claude-marketplace.agent-starts.v1");
const REQUIRED_CHILD_EXTENSIONS = Symbol.for("pi-subagents.required-child-extensions.v1");

/** The start of every option variable name the extension owns (D-PG10-23). */
const OWNED_OPTION_PREFIX = "PI_CLAUDE_MARKETPLACE_OPTION_";

/**
 * Soft-dependency probes per `resources_discover` pass. The pass opens one
 * notification run inside the reconcile try, before the reconcile reads its
 * `cwd`, and the run takes one snapshot (D-05, D-07). The reconcile cascade
 * renders from that run, and the last-ditch and plugin PATH lines are raw text,
 * so no emission adds a probe. A case that runs two passes states twice this
 * count.
 */
const PROBES_PER_DISCOVER = 1;

/**
 * `ctx.mode` reads per `resources_discover` pass: one before each load stage,
 * the built-in MCP resync included (D-MB-10).
 */
const MODE_READS_PER_DISCOVER = 4;

/**
 * `session_start` reads the working directory for pi-mcp-adapter's variables,
 * and then once more, with Pi's trust answer, for the option step (D-PO1-06).
 */
const CWD_READS_PER_SESSION_START = 2;
const TRUST_READS_PER_SESSION_START = 1;

/**
 * Soft-dependency probes per `session_start`: the MCP session steps share one
 * notification run, and the run takes one snapshot (D-05, D-MB-10).
 */
const PROBES_PER_SESSION_START = 1;

/**
 * Soft-dependency probes per argument-completion lookup: the callback reads the
 * active MCP implementation from one inventory snapshot (MSEL-01, D-P6-22).
 */
const PROBES_PER_COMPLETION = 1;

/** `ctx.mode` reads per `session_start`: one before the session env, one before the MCP session steps. */
const MODE_READS_PER_SESSION_START = 2;

/** Trust reads per `resources_discover` pass: the load preparation reads once, the discovery once (D-LOC-01). */
const TRUST_READS_PER_DISCOVER = 2;

/** The cascade the reconcile renders for a project scope whose state is unreadable. */
const RECONCILE_CASCADE_FOR_UNREADABLE_STATE =
  "Some operations have failed.\n\n" +
  "⊘ state.json [project] (failed) {unreadable}\n" +
  "  ⊘ state.json (failed) {unreadable}\n" +
  '    cause: state.json marketplace "mp" has missing or invalid source\n\n' +
  "Reconcile: 2 failures";

/** The cascade for unreadable install state in both project-first reconcile scopes. */
const RECONCILE_CASCADE_FOR_TWO_UNREADABLE_STATES =
  "Some operations have failed.\n\n" +
  "⊘ state.json [project] (failed) {unreadable}\n" +
  "  ⊘ state.json (failed) {unreadable}\n" +
  '    cause: state.json marketplace "mp" has missing or invalid source\n\n' +
  "⊘ state.json [user] (failed) {unreadable}\n" +
  "  ⊘ state.json (failed) {unreadable}\n" +
  '    cause: state.json marketplace "mp" has missing or invalid source\n\n' +
  "Reconcile: 4 failures";

/** D-06: the pending block the load prints for a project scope whose config is invalid. */
const PENDING_BLOCK_FOR_INVALID_CONFIG =
  "Some operations have failed.\n\n" +
  "⊘ claude-plugins.json [project] (failed) {invalid manifest}\n" +
  "  ⊘ claude-plugins.json (failed) {invalid manifest}\n" +
  "    cause: schema validation failed: /schemaVersion: must be equal to constant\n\n" +
  "Reconcile pending: 2 failures";

/**
 * A notification function that records every message the module tries to emit
 * and then refuses it, so a case can compare what was attempted as a whole value
 * while every emission fails.
 */
function refuseEveryNotification(
  attempted: Notification[],
): (message: string, severity?: Notification["severity"]) => never {
  return (message, severity): never => {
    attempted.push(severity === undefined ? { message } : { message, severity });
    throw new Error("host notification refused");
  };
}

/**
 * Replace `https.request`, Node's in-process HTTPS client, with a fail-fast
 * throw owned by the test context, which restores it after the case. See the
 * NFR-5 note in the file header for why no case asserts a count against it.
 */
function installNetworkTrap(t: TestContext): void {
  t.mock.method(https, "request", (): never => {
    throw new Error("the extension entry point must not open a network connection");
  });
}

/**
 * Put one environment variable back the way the case found it. A variable that
 * was absent is deleted rather than reassigned, because `process.env` stringifies
 * every assignment and an absent variable restored by assignment would come back
 * as the four letters `undefined`.
 */
function restoreEnv(key: string, previous: string | undefined): void {
  if (previous === undefined) {
    Reflect.deleteProperty(process.env, key);
  } else {
    process.env[key] = previous;
  }
}

/**
 * One hermetic Pi environment per case: the factory hydrates the user scope
 * off disk while it runs, so a case without its own home would read the
 * operator's real one.
 *
 * The process moves into a root of its own, distinct from the working directory
 * the discover event names, so a handler that read the process working directory
 * instead of the event's would be observable rather than incidentally right. The
 * restore is registered before anything is mutated.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { agentDir, cwd, home } = await createHermeticEnvironment(t, `index-${label}-`);
  const processRoot = await mkdtemp(path.join(tmpdir(), `index-${label}-process-`));
  const previousCwd = process.cwd();
  // D-PG10-23: the factory and each load set option variables too.
  const ownedOptionNames = (): string[] =>
    Object.keys(process.env).filter((key) => key.startsWith(OWNED_OPTION_PREFIX));
  const tracked = [
    "PATH",
    "PI_CLAUDE_MARKETPLACE_PATH",
    "PI_CLAUDE_MARKETPLACE_EMPTY",
    "PI_CLAUDE_MARKETPLACE_OPTIONS",
    "CLAUDE_PROJECT_DIR",
    ...SESSION_ENV_KEYS,
    ...ownedOptionNames(),
  ];
  const saved = tracked.map((key) => {
    return { key, previous: process.env[key] };
  });
  t.after(async () => {
    process.chdir(previousCwd);
    for (const key of ownedOptionNames()) {
      Reflect.deleteProperty(process.env, key);
    }

    for (const { key, previous } of saved) {
      restoreEnv(key, previous);
    }

    // D-FCH-01, D-FCH-02, D-CPL4-04: what a load offers to its children outlives the case.
    Reflect.deleteProperty(globalThis, CHILD_HOOKS_SLOT);
    Reflect.deleteProperty(globalThis, AGENT_STARTS_SLOT);
    Reflect.deleteProperty(globalThis, REQUIRED_CHILD_EXTENSIONS);

    await rm(processRoot, { recursive: true, force: true });
  });
  process.chdir(processRoot);
  installNetworkTrap(t);
  return { agentDir, cwd, home };
}

function expectSkillHookReplay(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD !== "1") {
    when(() => {
      pi.on("session_start", It.willCapture<SessionStartListener>("skill hook replay"));
    })
      .thenReturn()
      .times(1);
  }
}

// D-RG9-01: the four listeners of the idle clock, which the hooks bridge
// registers after its `session_start` one outside a pi-subagents child, and
// none in a child.
function expectIdleClockListeners(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD === "1") {
    return;
  }

  when(() => {
    pi.on("agent_settled", It.willCapture<EventListener<AgentSettledEvent>>("idle clock arm"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("agent_start", It.willCapture<EventListener<AgentStartEvent>>("idle clock new run"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", It.willCapture<EventListener<InputEvent>>("idle clock input"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "session_shutdown",
      It.willCapture<EventListener<SessionShutdownEvent>>("idle clock shutdown"),
    );
  })
    .thenReturn()
    .times(1);
}

function expectChildStopListener(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD === "1") {
    when(() => {
      pi.on("message_end", It.willCapture<EventListener<MessageEndEvent>>("child stop"));
    })
      .thenReturn()
      .times(1);
  }
}

// D-FCH-01, D-FCH-02: the two listeners of the offer to foreground children,
// which the factory registers in each process.
function expectChildHooksListeners(
  pi: ExtensionAPI,
  toolCall: EventListener<ToolCallEvent>,
  shutdown: EventListener<SessionShutdownEvent>,
): void {
  when(() => {
    pi.on("tool_call", toolCall);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_shutdown", shutdown);
  })
    .thenReturn()
    .times(1);
}

/** The listener that the factory registered at the position of `matcher`. */
function captured<T>(matcher: { readonly value: T | undefined }): T {
  if (matcher.value === undefined) {
    throw new Error("the extension factory registered no such listener");
  }

  return matcher.value;
}

function expectPluginEvents(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD !== "1") {
    when(() => {
      pi.on("resources_discover", It.willCapture<DiscoverListener>("plugin events"));
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on(
        "before_agent_start",
        It.willCapture<EventListener<BeforeAgentStartEvent>>("monitor output"),
      );
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on(
        "session_shutdown",
        It.willCapture<EventListener<SessionShutdownEvent>>("plugin events shutdown"),
      );
    })
      .thenReturn()
      .times(1);
  }
}

// The runtime registers before either tool limit listener in a detached Pi.
function expectChildRuntimeListeners(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD !== "1") {
    return;
  }

  when(() => {
    pi.on(
      "before_agent_start",
      It.willCapture<EventListener<BeforeAgentStartEvent>>("child start"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("turn_end", It.willCapture<EventListener<TurnEndEvent>>("child turn"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("before_provider_request", It.willCapture<EventListener<unknown>>("child request"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("tool_call", It.willCapture<ToolCallListener>("child gateway"));
  })
    .thenReturn()
    .times(1);
}

function expectDiscovery(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD !== "1") {
    when(() => {
      pi.on("input", It.willCapture<EventListener<InputEvent>>("agent mention"));
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on(
        "before_agent_start",
        It.willCapture<EventListener<BeforeAgentStartEvent>>("agent discovery"),
      );
    })
      .thenReturn()
      .times(1);
  }
}

function expectNamedRuns(pi: ExtensionAPI): void {
  if (process.env.PI_SUBAGENT_CHILD !== "1") {
    when(() => {
      pi.on(
        "session_start",
        It.willCapture<EventListener<SessionStartEvent>>("agent names session_start"),
      );
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on(
        "session_shutdown",
        It.willCapture<EventListener<SessionShutdownEvent>>("agent names session_shutdown"),
      );
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on("tool_call", It.willCapture<EventListener<ToolCallEvent>>("agent names tool_call"));
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on(
        "tool_result",
        It.willCapture<EventListener<ToolResultEvent>>("agent names tool_result"),
      );
    })
      .thenReturn()
      .times(1);
  }
}

// D-CPL4-04: the handlers of the calls that start agents that come before the
// hooks bridge. A main session also offers handlers to its children.
function expectAgentStartListeners(pi: ExtensionAPI): void {
  when(() => {
    pi.on("session_start", It.willCapture<EventListener<SessionStartEvent>>("agent starts"));
  })
    .thenReturn()
    .times(process.env.PI_SUBAGENT_CHILD === "1" ? 1 : 2);
  when(() => {
    pi.on("tool_call", It.willCapture<EventListener<ToolCallEvent>>("agent starts launch"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("tool_result", It.willCapture<EventListener<ToolResultEvent>>("agent starts result"));
  })
    .thenReturn()
    .times(1);
}

// D-CPL4-05, D-CPL-08: the handler of the calls that start agents, which the
// factory registers after the offer.
function expectLastAgentStartListener(pi: ExtensionAPI): void {
  when(() => {
    pi.on("tool_call", It.willCapture<EventListener<ToolCallEvent>>("agent starts call"));
  })
    .thenReturn()
    .times(1);
}

/**
 * Run the factory against a strict Pi mock and the shared notification boundary,
 * and hand back everything it registered. Every expectation states its event,
 * command or tool name by hand and captures only the callback, so
 * `verifyBoundary()` fails a registration under any other name, an extra
 * registration, and a missing one alike. It verifies this Pi mock beside the
 * notification boundary.
 *
 * `probes` counts the soft-dependency snapshots the case's roots take. Each
 * `resources_discover` pass that reaches the reconcile takes one, and so does
 * each registered-command invocation (D-05, D-07); `expectSoftDepProbes` states
 * the Pi reads one snapshot makes. A pass that stops before the reconcile and a
 * case that dispatches no command take none. A count of 0 states no expectation
 * rather than `times(0)`, so the first unwanted read fails where it happens.
 * `modeReads` defaults to a case whose probes are all discover passes; a case
 * that dispatches a command states it.
 *
 * `trustReads` counts the `ctx.isProjectTrusted()` calls the case promises. A
 * trust read is one question to Pi whether it trusts the project: each
 * `resources_discover` pass asks twice (the load preparation, then the
 * discovery, D-LOC-01), and each project-scope gate that asks Pi adds one. It
 * defaults to a case whose probes are all discover passes that use this
 * context. A case that hands the extension its own context, or wraps this one
 * to answer the trust reads itself, states 0, which states no expectation, so
 * the first unwanted read fails where it happens.
 */
async function loadExtension(
  emissions: number,
  probes: number,
  cwd?: { readonly value: string; readonly reads: number },
  modeReads = emissions + MODE_READS_PER_DISCOVER * probes,
  output?: {
    readonly appendEntry: (customType: string, payload: unknown) => void;
    readonly attempts: number;
    readonly inventoryError?: Error;
  },
  trustReads = TRUST_READS_PER_DISCOVER * probes,
  buildRuntime?: typeof createHooksRuntime,
  tools: Parameters<typeof expectSoftDepProbes>[2] = [],
): Promise<LoadedExtension> {
  const boundary = createNotificationBoundary(emissions, cwd, modeReads);
  // T-02-17: the untrusted case states its own expectation.
  if (trustReads > 0) {
    when(() => boundary.ctx.isProjectTrusted())
      .thenReturn(true)
      .times(trustReads);
  }

  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  if (output?.inventoryError === undefined) {
    expectSoftDepProbes(pi, probes, tools);
  } else if (probes > 0) {
    when(() => pi.getAllTools())
      .thenThrow(output.inventoryError)
      .times(probes * 3);
    when(() => pi.getCommands())
      .thenThrow(output.inventoryError)
      .times(probes);
  }

  if (output !== undefined && output.attempts > 0) {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- strict property expectation for the run's sink lookup
    when(() => pi.appendEntry)
      .thenReturn(output.appendEntry)
      .times(output.attempts);
  }

  // ASTAT-01, HEVT-07, D-RG9-01, D-PO5-04: the bus mock states the four subscriptions
  // the factory makes, so any other bus call -- a publish included -- fails
  // where it happens. FMRUN-04: the fork runner takes the bus and neither
  // subscribes nor emits until a fork runs.
  const events = mock<ExtensionAPI["events"]>({ exactParams: true, name: "event bus" });
  const statusListener = It.willCapture<(data: unknown) => void>("mcp status listener");
  when(() => events.on("pi-mcp-adapter/status/v1", statusListener))
    .thenReturn(() => undefined)
    .times(1);
  when(() =>
    events.on(
      "subagent:async-started",
      It.willCapture<(data: unknown) => void>("subagent bus listener"),
    ),
  )
    .thenReturn(() => undefined)
    .times(1);
  when(() =>
    events.on(
      "subagent:async-complete",
      It.willCapture<(data: unknown) => void>("subagent bus end listener"),
    ),
  )
    .thenReturn(() => undefined)
    .times(1);
  when(() =>
    events.on(
      "pi-mcp-adapter:tool-approval-request",
      It.willCapture<(data: unknown) => void>("mcp approval listener"),
    ),
  )
    .thenReturn(() => undefined)
    .times(1);
  when(() => pi.events)
    .thenReturn(events)
    .times(4);
  when(() => {
    pi.registerMessageRenderer(
      "claude-typed-refusal",
      It.willCapture<Parameters<ExtensionAPI["registerMessageRenderer"]>[1]>(
        "typed refusal renderer",
      ),
    );
  })
    .thenReturn()
    .times(1);
  const typedRefusalInputListener =
    It.willCapture<TypedRefusalInputListener>("typed refusal input");
  when(() => {
    pi.on("input", typedRefusalInputListener);
  })
    .thenReturn()
    .times(1);
  expectDiscovery(pi);

  const runSettingsHealListener = It.willCapture<RunSettingsHealListener>("run settings heal");
  when(() => {
    pi.on("session_start", runSettingsHealListener);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", It.willCapture<EventListener<InputEvent>>("run settings input"));
  })
    .thenReturn()
    .times(1);
  expectChildRuntimeListeners(pi);
  const runSettingsEarlyToolCall = It.willCapture<ToolCallListener>(
    "run settings early tool limits",
  );
  when(() => {
    pi.on("tool_call", runSettingsEarlyToolCall);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_start", It.willCapture<SessionStartListener>("secrets of the session start"));
  })
    .thenReturn()
    .times(1);
  const secretResultListener = It.willCapture<ToolResultListener>("secret results");
  when(() => {
    pi.on("tool_result", secretResultListener);
  })
    .thenReturn()
    .times(1);
  expectAgentStartListeners(pi);
  const bridgeSessionStartListener =
    It.willCapture<BridgeSessionStartListener>("bridge session start");
  when(() => {
    pi.on("session_start", bridgeSessionStartListener);
  })
    .thenReturn()
    .times(1);
  expectIdleClockListeners(pi);
  when(() => {
    pi.on(
      "session_shutdown",
      It.willCapture<EventListener<SessionShutdownEvent>>("session shutdown"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "session_before_compact",
      It.willCapture<EventListener<SessionBeforeCompactEvent>>("session before compact"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_compact", It.willCapture<EventListener<SessionCompactEvent>>("session compact"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", It.willCapture<EventListener<InputEvent>>("input dispatch"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", It.willCapture<EventListener<InputEvent>>("input expansion"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("ui_prompt_start", It.willCapture<EventListener<UIPromptStartEvent>>("ui prompt start"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("ui_prompt_end", It.willCapture<EventListener<UIPromptEndEvent>>("ui prompt end"));
  })
    .thenReturn()
    .times(1);
  const toolCallListener = It.willCapture<ToolCallListener>("tool call");
  when(() => {
    pi.on("tool_call", toolCallListener);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "tool_execution_update",
      It.willCapture<EventListener<ToolExecutionUpdateEvent>>("tool execution update"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("tool_result", It.willCapture<EventListener<ToolResultEvent>>("tool result"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "before_agent_start",
      It.willCapture<EventListener<BeforeAgentStartEvent>>("before agent start"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("message_start", It.willCapture<EventListener<MessageStartEvent>>("hook prompt start"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("turn_start", It.willCapture<EventListener<TurnStartEvent>>("turn start"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("turn_end", It.willCapture<EventListener<TurnEndEvent>>("turn end"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("agent_end", It.willCapture<EventListener<AgentEndEvent>>("agent end"));
  })
    .thenReturn()
    .times(1);
  expectChildStopListener(pi);

  when(() => {
    pi.on(
      "agent_before_settle",
      It.willCapture<EventListener<AgentBeforeSettleEvent>>("agent before settle"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("agent_settled", It.willCapture<EventListener<AgentSettledEvent>>("agent settled"));
  })
    .thenReturn()
    .times(1);
  const bridgeModelSelectListener = It.willCapture<EventListener<ModelSelectEvent>>("model select");
  when(() => {
    pi.on("model_select", bridgeModelSelectListener);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", It.willCapture<EventListener<InputEvent>>("input loop reset"));
  })
    .thenReturn()
    .times(1);
  expectSkillHookReplay(pi);
  const discoverListener = It.willCapture<DiscoverListener>("resources discover");
  when(() => {
    pi.on("resources_discover", discoverListener);
  })
    .thenReturn()
    .times(1);
  const sessionEnvListener = It.willCapture<SessionStartListener>("session env");
  when(() => {
    pi.on("session_start", sessionEnvListener);
  })
    .thenReturn()
    .times(1);
  expectPluginEvents(pi);
  const backgroundInputListener =
    It.willCapture<BackgroundInputListener>("background update input");
  when(() => {
    pi.on("input", backgroundInputListener);
  })
    .thenReturn()
    .times(1);
  const backgroundShutdownListener = It.willCapture<BackgroundShutdownListener>(
    "background update shutdown",
  );
  when(() => {
    pi.on("session_shutdown", backgroundShutdownListener);
  })
    .thenReturn()
    .times(1);
  const optionShutdownListener = It.willCapture<OptionShutdownListener>("option sync shutdown");
  when(() => {
    pi.on("session_shutdown", optionShutdownListener);
  })
    .thenReturn()
    .times(1);
  const commandRegistration = It.willCapture<CommandRegistration>("claude:plugin registration");
  when(() => {
    pi.registerCommand("claude:plugin", commandRegistration);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "session_start",
      It.willCapture<EventListener<SessionStartEvent>>("autocomplete wrapper"),
    );
  })
    .thenReturn()
    .times(1);
  const firstTool = It.willCapture<ToolRegistration>("first registered tool");
  const secondTool = It.willCapture<ToolRegistration>("second registered tool");
  when(() => {
    pi.registerTool(firstTool);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.registerTool(secondTool);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_start", It.willCapture<EventListener<SessionStartEvent>>("skill aliases"));
  })
    .thenReturn()
    .times(1);
  const skillInvocationListener = It.willCapture<InputListener>("skill alias input");
  when(() => {
    pi.on("input", skillInvocationListener);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.registerMessageRenderer(
      "claude-fork-result",
      It.willCapture<Parameters<ExtensionAPI["registerMessageRenderer"]>[1]>("fork result"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_shutdown", It.willCapture<EventListener<SessionShutdownEvent>>("fork shutdown"));
  })
    .thenReturn()
    .times(1);
  const commandInvocationListener = It.willCapture<InputListener>("command invocation input");
  when(() => {
    pi.on("input", commandInvocationListener);
  })
    .thenReturn()
    .times(1);
  const skillReadListener = It.willCapture<ToolResultListener>("skill read fill");
  when(() => {
    pi.on("tool_result", skillReadListener);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_start", It.willCapture<EventListener<SessionStartEvent>>("command tool"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "before_agent_start",
      It.willCapture<EventListener<BeforeAgentStartEvent>>("command tool start"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("message_start", It.willCapture<EventListener<MessageStartEvent>>("run settings start"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("agent_settled", It.willCapture<EventListener<AgentSettledEvent>>("run settings end"));
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on(
      "before_agent_start",
      It.willCapture<EventListener<BeforeAgentStartEvent>>("run settings run start"),
    );
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("model_select", It.willCapture<EventListener<ModelSelectEvent>>("run settings model"));
  })
    .thenReturn()
    .times(1);
  const runSettingsToolCall = It.willCapture<ToolCallListener>("run settings tool limits");
  when(() => {
    pi.on("tool_call", runSettingsToolCall);
  })
    .thenReturn()
    .times(1);
  const childHooksToolCall = It.willCapture<EventListener<ToolCallEvent>>("child hooks tool call");
  const childHooksShutdown =
    It.willCapture<EventListener<SessionShutdownEvent>>("child hooks shutdown");
  expectChildHooksListeners(pi, childHooksToolCall, childHooksShutdown);
  expectLastAgentStartListener(pi);
  expectNamedRuns(pi);
  when(() => {
    pi.on("tool_call", It.willCapture<EventListener<ToolCallEvent>>("worktree creation"));
  })
    .thenReturn()
    .times(1);

  await claudeMarketplaceExtension(pi, buildRuntime);

  const discover = discoverListener.value;
  const bridgeSessionStart = bridgeSessionStartListener.value;
  const sessionEnv = sessionEnvListener.value;
  const backgroundInput = backgroundInputListener.value;
  const backgroundShutdown = backgroundShutdownListener.value;
  const toolCall = toolCallListener.value;
  const earlyLimits = runSettingsEarlyToolCall.value;
  const lateLimits = runSettingsToolCall.value;
  const command = commandRegistration.value;
  const commandInvocation = commandInvocationListener.value;
  const publishStatus = statusListener.value;
  const runSettingsHeal = runSettingsHealListener.value;
  const bridgeModelSelect = bridgeModelSelectListener.value;
  if (
    runSettingsHeal === undefined ||
    bridgeModelSelect === undefined ||
    publishStatus === undefined ||
    bridgeSessionStart === undefined ||
    discover === undefined ||
    sessionEnv === undefined ||
    backgroundInput === undefined ||
    backgroundShutdown === undefined ||
    toolCall === undefined ||
    earlyLimits === undefined ||
    lateLimits === undefined ||
    command === undefined ||
    commandInvocation === undefined
  ) {
    throw new Error("the extension factory installed an incomplete callback surface");
  }

  return {
    pi,
    runSettingsHeal,
    bridgeModelSelect,
    bridgeSessionStart,
    discover,
    sessionEnv,
    backgroundInput,
    backgroundShutdown,
    optionShutdown: captured(optionShutdownListener),
    toolCall,
    typedRefusalInput: typedRefusalInputListener,
    secretResult: secretResultListener,
    runSettingsToolCalls: [earlyLimits, lateLimits],
    command,
    commandInvocation,
    skillInvocation: captured(skillInvocationListener),
    skillRead: skillReadListener,
    tools: [firstTool.value, secondTool.value],
    ctx: boundary.ctx,
    notifications: boundary.notifications,
    publishStatus,
    verifyBoundary: (): void => {
      boundary.verifyBoundary();
      verify(pi);
      verify(events);
    },
  };
}

/**
 * A discover event whose working-directory read throws on exactly the nth read,
 * paired with the two counters that make the injection observable.
 *
 * The ordinal is a raw coupling to the order in which the handler reads
 * `event.cwd`, so a case that asserted only the handler's answer would stay
 * green if a refactor retargeted the injection at another stage -- or past the
 * last read, where nothing is refused at all. `refused()` states that the
 * injection was reached, and `readCount()` states how many reads the handler
 * made in total, so a read added or removed anywhere fails the case instead of
 * silently moving what it tests.
 */
interface CwdRefusal {
  readonly event: ResourcesDiscoverEvent;
  readonly refused: () => boolean;
  readonly readCount: () => number;
}

interface CwdReplacement {
  readonly event: ResourcesDiscoverEvent;
  readonly replaced: () => boolean;
  readonly readCount: () => number;
}

function eventRefusingCwdRead(event: ResourcesDiscoverEvent, nth: number): CwdRefusal {
  let reads = 0;
  let refused = false;
  const proxy = new Proxy(event, {
    get(target, property, receiver): unknown {
      if (property === "cwd") {
        reads += 1;
        if (reads === nth) {
          refused = true;
          throw new Error(`working directory read ${nth} refused`);
        }
      }

      return Reflect.get(target, property, receiver);
    },
  });

  return {
    event: proxy,
    refused: () => refused,
    readCount: () => reads,
  };
}

/** A discover event that substitutes one owned working-directory read. */
function eventReplacingCwdRead(
  event: ResourcesDiscoverEvent,
  nth: number,
  replacement: string,
): CwdReplacement {
  let reads = 0;
  let replaced = false;
  const proxy = new Proxy(event, {
    get(target, property, receiver): unknown {
      if (property === "cwd") {
        reads += 1;
        if (reads === nth) {
          replaced = true;
          return replacement;
        }
      }

      return Reflect.get(target, property, receiver);
    },
  });

  return {
    event: proxy,
    replaced: () => replaced,
    readCount: () => reads,
  };
}

/**
 * A context that delegates every member to the strict boundary and answers the
 * notification member with the given function. The `Proxy` keeps the boundary as
 * the one source of every other member, so no part of the Pi surface is
 * hand-rolled and `verifyBoundary()` still governs the rest.
 */
function contextNotifyingThrough(
  ctx: ExtensionCommandContext,
  notify: (message: string, severity?: Notification["severity"]) => void,
): ExtensionCommandContext {
  const ui = { notify };
  return new Proxy(ctx, {
    get(target, property, receiver): unknown {
      if (property === "ui") {
        return ui;
      }

      return Reflect.get(target, property, receiver);
    },
  });
}

/**
 * A context with no session manager at all. This is the second of the two inputs
 * the production comment names -- `ctx.sessionManager.getSessionId()` can throw,
 * or `ctx.sessionManager` can be absent so the dereference throws instead. Both
 * land in one `catch`, so line and branch coverage cannot tell the two apart and
 * only a case naming this input exercises it.
 */
function contextWithoutSessionManager(ctx: ExtensionCommandContext): ExtensionCommandContext {
  return new Proxy(ctx, {
    get(target, property, receiver): unknown {
      if (property === "sessionManager") {
        return undefined;
      }

      return Reflect.get(target, property, receiver);
    },
  });
}

/** A context whose working-directory read throws. */
function contextRefusingCwdRead(ctx: ExtensionCommandContext): ExtensionCommandContext {
  return new Proxy(ctx, {
    get(target, property, receiver): unknown {
      if (property === "cwd") {
        throw new Error("working directory refused");
      }

      return Reflect.get(target, property, receiver);
    },
  });
}

/** A context whose session manager answers with the given reader. */
function contextWithSessionId(
  ctx: ExtensionCommandContext,
  getSessionId: () => string,
): ExtensionCommandContext {
  return new Proxy(ctx, {
    get(target, property, receiver): unknown {
      if (property === "sessionManager") {
        return { getSessionId };
      }

      return Reflect.get(target, property, receiver);
    },
  });
}

function discoverEvent(
  cwd: string,
  reason: ResourcesDiscoverEvent["reason"] = "startup",
): ResourcesDiscoverEvent {
  return { type: "resources_discover", cwd, reason };
}

/** A complete context for exercising a production hook callback. */
function hookContext(cwd: string, sessionId: string): ExtensionContext {
  return {
    get ui(): ExtensionContext["ui"] {
      throw new Error("the synchronous hook path must not read ui");
    },
    mode: "print",
    hasUI: false,
    cwd,
    sessionManager: SessionManager.inMemory(cwd, { id: sessionId }),
    get modelRegistry(): ExtensionContext["modelRegistry"] {
      throw new Error("the synchronous hook path must not read modelRegistry");
    },
    model: undefined,
    scopedModels: [],
    isIdle(): never {
      throw new Error("the synchronous hook path must not inspect idle state");
    },
    // D-LOC-01: the session_start hydrate routes project hooks only in a
    // project Pi trusts.
    isProjectTrusted: () => true,
    signal: undefined,
    abort(): never {
      throw new Error("the synchronous hook path must not abort Pi");
    },
    hasPendingMessages(): never {
      throw new Error("the synchronous hook path must not inspect pending messages");
    },
    shutdown(): never {
      throw new Error("the synchronous hook path must not shut down Pi");
    },
    getContextUsage(): never {
      throw new Error("the synchronous hook path must not inspect context usage");
    },
    compact(): never {
      throw new Error("the synchronous hook path must not compact the session");
    },
    getSystemPrompt(): never {
      throw new Error("the synchronous hook path must not read the system prompt");
    },
  };
}

/** Seed one enabled project plugin whose PreToolUse hook denies Bash. */
async function seedBlockingHookPlugin(cwd: string, skills: readonly string[] = []): Promise<void> {
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  const marketplaceRoot = path.join(cwd, "hook-marketplace");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "hook-owner");
  const hookRoot = path.join(extensionRoot, "hooks", "hook-owner");
  await mkdir(hookRoot, { recursive: true });
  await writeFile(
    path.join(hookRoot, "hooks.json"),
    JSON.stringify({
      hooks: {
        PreToolUse: [
          {
            matcher: "Bash",
            hooks: [
              {
                type: "command",
                command: `printf '%s' '{"decision":"block","reason":"owned hook"}'`,
              },
            ],
          },
        ],
      },
    }),
    "utf8",
  );
  await writeFile(
    path.join(extensionRoot, "state.json"),
    JSON.stringify({
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        hooks: {
          name: "hooks",
          scope: "project",
          source: { kind: "path", raw: marketplaceRoot },
          addedFromCwd: cwd,
          manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
          marketplaceRoot,
          lastSuccessfulManifest: JSON.stringify({
            name: "hooks",
            owner: { name: "fixtures" },
            plugins: [],
          }),
          plugins: {
            "hook-owner": {
              version: "1.0.0",
              resolvedSource: pluginRoot,
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills,
                prompts: [],
                agents: [],
                mcpServers: [],
                hooks: ["hook-owner"],
                workflows: [],
              },
              enabled: true,
              provenance: "explicit",
              installedAt: "2026-09-08T00:00:00.000Z",
              updatedAt: "2026-09-08T00:00:00.000Z",
              hookEntries: [],
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
            },
          },
        },
      },
    }),
    "utf8",
  );
}

/** Seed a path marketplace accepted by the public `marketplace add` command. */
async function seedMarketplaceSource(
  cwd: string,
  name: string,
  pluginName: string,
): Promise<string> {
  const sourceRoot = path.join(cwd, `${name}-source`);
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(sourceRoot, "plugins", pluginName), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name,
      owner: { name: `${name} owner` },
      plugins: [{ name: pluginName, source: `./plugins/${pluginName}`, version: "1.0.0" }],
    }),
    "utf8",
  );
  return sourceRoot;
}

/** Write one prompt file into a scope root's discovered prompt directory. */
async function seedPrompt(root: string, fileName: string): Promise<string> {
  const promptsDir = path.join(root, ".pi", "pi-claude-marketplace", "resources", "prompts");
  await mkdir(promptsDir, { recursive: true });
  const promptPath = path.join(promptsDir, fileName);
  await writeFile(promptPath, "# prompt\n", "utf8");
  return promptPath;
}

/** Record one enabled project-scope plugin whose binaries live under `root`. */
// D-PG10-03: a plugin's bin joins PATH only when it is a directory, so a case
// that expects an entry gives the plugin a real one.
async function seedPluginBinDirectory(resolvedSource: string): Promise<string> {
  const binDir = path.join(resolvedSource, "bin");
  await mkdir(binDir, { recursive: true });
  return binDir;
}

/** The catalog `seedEnabledPlugin` writes, also its record's saved baseline (RMV-06). */
const ENABLED_PLUGIN_CATALOG = JSON.stringify({
  name: "mp",
  owner: { name: "fixtures" },
  plugins: [{ name: "plug", source: "./plugins/plug" }],
});

async function seedEnabledPlugin(
  cwd: string,
  resolvedSource: string,
  extra: Readonly<Record<string, unknown>> = {},
): Promise<void> {
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  const marketplaceRoot = path.join(cwd, "mp-src");
  await mkdir(extensionRoot, { recursive: true });
  // LOAD-01: the recorded plugin's marketplace declares it. A state whose
  // marketplace manifest is absent is a scope whose declarations cannot be
  // established, which the load-time check reports rather than passing over --
  // so a seed that omits the manifest describes a broken installation instead
  // of the ordinary one every case here is about.
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, ENABLED_PLUGIN_CATALOG, "utf8");
  await writeFile(
    path.join(extensionRoot, "state.json"),
    JSON.stringify({
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: "project",
          source: { kind: "path", raw: marketplaceRoot },
          addedFromCwd: cwd,
          manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
          marketplaceRoot,
          lastSuccessfulManifest: ENABLED_PLUGIN_CATALOG,
          plugins: {
            plug: {
              version: "1.0.0",
              resolvedSource,
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: [],
                prompts: [],
                agents: [],
                mcpServers: [],
                hooks: [],
                workflows: [],
              },
              enabled: true,
              provenance: "explicit",
              installedAt: "2026-08-03T00:00:00.000Z",
              updatedAt: "2026-08-03T00:00:00.000Z",
              hookEntries: [],
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
              ...extra,
            },
          },
        },
      },
    }),
    "utf8",
  );
  // D-NBC-06: a load with no base config stops a scope whose plan removes the
  // record, so the ordinary installation declares it.
  await writeFile(
    path.join(cwd, ".pi", "claude-plugins.json"),
    JSON.stringify({
      schemaVersion: 1,
      marketplaces: { mp: { source: marketplaceRoot } },
      plugins: { "plug@mp": {} },
    }),
    "utf8",
  );
}

/** A plugin record's declared option `mode`, whose default is `fast` (D-PG10-23). */
const MODE_OPTION = {
  userConfig: {
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  },
};

/** The owned variable name of one option, built from its four address parts (D-PG10-23). */
function ownedOptionName(scope: string, marketplace: string, plugin: string, key: string): string {
  const joined = [scope, marketplace, plugin, key].join("\0");
  return OWNED_OPTION_PREFIX + createHash("sha256").update(joined).digest("hex").slice(0, 16);
}

/**
 * MISS-01: record plugin "plug" (enabled) in the scope rooted at `scopeRoot`,
 * the project scope unless a case names the user's agent directory. Its
 * manifest declares a dependency on "helper" -- also declared and on disk in
 * the same marketplace, but never recorded. Config declares "plug@mp" (kept
 * out of the uninstall bucket) and says nothing about "helper" (D-04-02).
 */
async function seedEnabledPluginWithMissingDependency(
  cwd: string,
  scopeRoot: string = path.join(cwd, ".pi"),
): Promise<void> {
  const extensionRoot = path.join(scopeRoot, "pi-claude-marketplace");
  const marketplaceRoot = path.join(cwd, "mp-src");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: [
      { name: "plug", source: "./plugins/plug", dependencies: ["helper"] },
      { name: "helper", source: "./plugins/helper" },
    ],
  });
  await writeFile(manifestPath, catalog, "utf8");
  const plugRoot = path.join(marketplaceRoot, "plugins", "plug");
  await mkdir(path.join(plugRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(plugRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "plug", version: "1.0.0", dependencies: ["helper"] }),
    "utf8",
  );
  const helperRoot = path.join(marketplaceRoot, "plugins", "helper");
  await mkdir(path.join(helperRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(helperRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "helper", version: "1.0.0" }),
    "utf8",
  );
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(
    path.join(extensionRoot, "state.json"),
    JSON.stringify({
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: scopeRoot === path.join(cwd, ".pi") ? "project" : "user",
          source: { kind: "path", raw: marketplaceRoot },
          addedFromCwd: cwd,
          manifestPath,
          marketplaceRoot,
          lastSuccessfulManifest: catalog,
          plugins: {
            plug: {
              version: "1.0.0",
              resolvedSource: plugRoot,
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: [],
                prompts: [],
                agents: [],
                mcpServers: [],
                hooks: [],
                workflows: [],
              },
              enabled: true,
              provenance: "explicit",
              installedAt: "2026-08-03T00:00:00.000Z",
              updatedAt: "2026-08-03T00:00:00.000Z",
              hookEntries: [],
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
            },
          },
        },
      },
    }),
    "utf8",
  );
  await mkdir(scopeRoot, { recursive: true });
  await writeFile(
    path.join(scopeRoot, "claude-plugins.json"),
    JSON.stringify({
      schemaVersion: 1,
      marketplaces: { mp: { source: marketplaceRoot } },
      plugins: { "plug@mp": {} },
    }),
    "utf8",
  );
}

/**
 * Record a project-scope install state the loader refuses to read. The state is
 * of the current generation, and its one marketplace has no source, so the
 * reason it carries into both messages is the loader's own sentence rather than
 * the runtime's JSON parser text, which is not part of any contract.
 */
async function seedUnreadableState(cwd: string): Promise<string> {
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  return seedUnreadableStateAt(extensionRoot);
}

/** A current-generation state whose one marketplace has no source. */
function unreadableStateBytes(): string {
  return JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: { mp: {} } });
}

/** Record install state the loader refuses at the given extension root. */
async function seedUnreadableStateAt(extensionRoot: string): Promise<string> {
  await mkdir(extensionRoot, { recursive: true });
  const statePath = path.join(extensionRoot, "state.json");
  await writeFile(statePath, unreadableStateBytes(), "utf8");
  return statePath;
}

/**
 * Declare a project-scope configuration the reconcile refuses. The refusal is a
 * schema violation rather than a syntax error, so the cause it renders is the
 * validator's own sentence rather than the runtime's JSON parser text, which is
 * not part of any contract.
 */
async function seedInvalidConfig(cwd: string): Promise<void> {
  await mkdir(path.join(cwd, ".pi"), { recursive: true });
  await writeFile(
    path.join(cwd, ".pi", "claude-plugins.json"),
    JSON.stringify({ schemaVersion: 99 }),
    "utf8",
  );
}

test("EXPORT-02: the entry module publishes exactly its default and nothing else", () => {
  // arrange
  const published = Object.keys(entryModule);

  // act
  const exported = entryModule.default;

  // assert
  assert.deepStrictEqual(published, ["default"]);
  assert.strictEqual(exported, claudeMarketplaceExtension);
});

test("unsupported loading preserves disk and environment while discovering existing resources", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "unsupported-load");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "plugin"));
  const promptPath = await seedPrompt(scope.cwd, "existing.md");
  const statePath = path.join(scope.cwd, ".pi", "pi-claude-marketplace", "state.json");
  const stateBytes = await readFile(statePath, "utf8");
  const tree = await retryTree(scope.cwd);
  const userTree = await retryTree(scope.agentDir);
  const capture = createJsonCapture();
  const loaded = await loadExtension(0, 0);
  const ctx = {
    isProjectTrusted: () => true,
    mode: "unknown",
    get ui() {
      return capture.ui;
    },
  };
  process.env.PATH = "/usr/bin";
  process.env.PI_CLAUDE_MARKETPLACE_PATH = "unchanged";

  // act
  const discovered: unknown = await Reflect.apply(loaded.discover, undefined, [
    discoverEvent(scope.cwd),
    ctx,
  ]);

  // assert
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [promptPath] });
  assert.deepStrictEqual(
    [process.env.PATH, process.env.PI_CLAUDE_MARKETPLACE_PATH],
    ["/usr/bin", "unchanged"],
  );
  assert.strictEqual(await readFile(statePath, "utf8"), stateBytes);
  assert.deepStrictEqual(await retryTree(scope.cwd), tree);
  assert.deepStrictEqual(await retryTree(scope.agentDir), userTree);
  assert.deepStrictEqual(capture.entries, []);
  capture.assertValid();
  loaded.verifyBoundary();
});

for (const mode of ["json", "rpc"]) {
  for (const refusesAppend of [false, true]) {
    test(`load warnings share one ${mode} run and continue after append refusal ${refusesAppend}`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "machine-warnings");
      await seedUnreadableState(scope.cwd);
      await seedUnreadableStateAt(path.join(scope.agentDir, "pi-claude-marketplace"));
      await seedPrompt(scope.cwd, "withheld.md");
      const capture = createJsonCapture();
      const loaded = await loadExtension(
        0,
        PROBES_PER_DISCOVER,
        undefined,
        0,
        {
          attempts: 3,
          appendEntry(customType, payload) {
            capture.entrySink.appendEntry(customType, payload);
            if (refusesAppend) {
              throw new Error("entry refused");
            }
          },
        },
        0,
      );
      const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_RECONCILE);
      const ctx = {
        isProjectTrusted: () => true,
        mode,
        get ui() {
          return capture.ui;
        },
      };
      process.env.PATH = "/usr/bin";
      process.env.PI_CLAUDE_MARKETPLACE_PATH = "stale-bin";

      // act
      const discovered: unknown = await Reflect.apply(loaded.discover, undefined, [
        refusal.event,
        ctx,
      ]);

      // assert
      assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
      assert.deepStrictEqual(
        [process.env.PATH, process.env.PI_CLAUDE_MARKETPLACE_PATH],
        ["/usr/bin", ""],
      );
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "load" },
            kind: "reconcile-aborted",
            severity: "error",
            needsReload: false,
            causeMessage: `working directory read ${String(CWD_READ_RECONCILE)} refused`,
          },
        },
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "load" },
            kind: "plugin-path-skipped",
            severity: "warning",
            needsReload: false,
            scope: "user",
            reason: 'state.json marketplace "mp" has missing or invalid source',
          },
        },
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "load" },
            kind: "plugin-path-skipped",
            severity: "warning",
            needsReload: false,
            scope: "project",
            reason: 'state.json marketplace "mp" has missing or invalid source',
          },
        },
      ]);
      capture.assertValid();
      loaded.verifyBoundary();
    });
  }
}

for (const failure of ["mode", "inventory"] as const) {
  test(`discovery survives a stale ${failure} capability`, async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "prebind");
    const promptPath = await seedPrompt(scope.cwd, "kept.md");
    const tree = await retryTree(scope.cwd);
    const capture = createJsonCapture();
    const loaded = await loadExtension(
      0,
      failure === "inventory" ? PROBES_PER_DISCOVER : 0,
      undefined,
      0,
      {
        attempts: 0,
        appendEntry: capture.entrySink.appendEntry,
        inventoryError: new Error("stale pi"),
      },
      0,
    );
    const ctx = {
      isProjectTrusted: () => true,
      get mode(): string {
        if (failure === "mode") {
          throw new Error("stale mode");
        }

        return "json";
      },
      get ui() {
        return capture.ui;
      },
    };
    const originalPath = process.env.PATH;

    // act
    const discovered: unknown = await Reflect.apply(loaded.discover, undefined, [
      discoverEvent(scope.cwd),
      ctx,
    ]);

    // assert
    assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [promptPath] });
    assert.strictEqual(process.env.PATH, originalPath);
    assert.deepStrictEqual(await retryTree(scope.cwd), tree);
    assert.deepStrictEqual(capture.entries, []);
    capture.assertValid();
    loaded.verifyBoundary();
  });
}

for (const unsupportedRead of [2, 4]) {
  test(`rechecks live mode before load mutation stage ${unsupportedRead}`, async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "live-load-mode");
    await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "plugin"));
    const promptPath = await seedPrompt(scope.cwd, "kept.md");
    const capture = createJsonCapture();
    const loaded = await loadExtension(0, PROBES_PER_DISCOVER, undefined, 0, undefined, 0);
    let reads = 0;
    const ctx = {
      isProjectTrusted: () => true,
      get mode(): string {
        reads += 1;
        return reads === unsupportedRead ? "unknown" : "json";
      },
      get ui() {
        return capture.ui;
      },
    };
    process.env.PATH = "/usr/bin";
    process.env.PI_CLAUDE_MARKETPLACE_PATH = "unchanged";

    // act
    const discovered: unknown = await Reflect.apply(loaded.discover, undefined, [
      discoverEvent(scope.cwd),
      ctx,
    ]);

    // assert
    assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [promptPath] });
    assert.deepStrictEqual(
      [process.env.PATH, process.env.PI_CLAUDE_MARKETPLACE_PATH],
      ["/usr/bin", "unchanged"],
    );
    assert.strictEqual(reads, unsupportedRead);
    assert.deepStrictEqual(capture.entries, []);
    capture.assertValid();
    loaded.verifyBoundary();
  });
}

test("NFR-2 / D-MB-10: a live mode that fails before the built-in MCP resync skips only the resync, and the plugin PATH work still runs", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "resync-mode");
  const resolvedSource = path.join(scope.cwd, "plugin");
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  const promptPath = await seedPrompt(scope.cwd, "kept.md");
  const capture = createJsonCapture();
  const loaded = await loadExtension(0, PROBES_PER_DISCOVER, undefined, 0, undefined, 0);
  let reads = 0;
  const ctx = {
    isProjectTrusted: () => true,
    get mode(): string {
      reads += 1;
      if (reads === 3) {
        throw new Error("stale mode");
      }

      return "json";
    },
    get ui() {
      return capture.ui;
    },
  };
  const binDir = await seedPluginBinDirectory(resolvedSource);
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");

  // act
  const discovered: unknown = await Reflect.apply(loaded.discover, undefined, [
    discoverEvent(scope.cwd),
    ctx,
  ]);

  // assert
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [promptPath] });
  assert.deepStrictEqual(
    [process.env.PATH, process.env.PI_CLAUDE_MARKETPLACE_PATH],
    [`/usr/bin${path.delimiter}${binDir}`, binDir],
  );
  assert.strictEqual(reads, MODE_READS_PER_DISCOVER);
  assert.deepStrictEqual(capture.entries, []);
  capture.assertValid();
  loaded.verifyBoundary();
});

test("a refused load append leaves install state untouched and still runs the independent PATH work", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "load-append-refusal");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  await seedInvalidConfig(scope.cwd);
  const statePath = path.join(scope.cwd, ".pi", "pi-claude-marketplace", "state.json");
  const stateBytes = await readFile(statePath, "utf8");
  const capture = createJsonCapture();
  const loaded = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    undefined,
    0,
    {
      attempts: 2,
      appendEntry(customType, payload) {
        capture.entrySink.appendEntry(customType, payload);
        throw new Error("entry refused");
      },
    },
    0,
  );
  const ctx = {
    isProjectTrusted: () => true,
    mode: "json",
    get ui() {
      return capture.ui;
    },
  };
  const binDir = await seedPluginBinDirectory(resolvedSource);
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");

  // act
  const discovered: unknown = await Reflect.apply(loaded.discover, undefined, [
    discoverEvent(scope.cwd),
    ctx,
  ]);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.equal(await readFile(statePath, "utf8"), stateBytes);
  assert.deepStrictEqual(
    [process.env.PATH, process.env.PI_CLAUDE_MARKETPLACE_PATH],
    [`/usr/bin${path.delimiter}${binDir}`, binDir],
  );
  assert.strictEqual(capture.entries.length, 2);
  capture.assertValid();
  loaded.verifyBoundary();
});

for (const failure of ["unknown-mode", "mode"] as const) {
  test(`session environment and the MCP session steps survive ${failure} context without changes`, async (t) => {
    // arrange
    await createHermeticScope(t, "session-mode");
    const loaded = await loadExtension(0, 0);
    const reads: string[] = [];
    const ctx = {
      isProjectTrusted: () => true,
      get mode(): string {
        if (failure === "mode") {
          throw new Error("stale mode");
        }

        return "unknown";
      },
      get sessionManager(): never {
        reads.push("sessionManager");
        throw new Error("stale session manager");
      },
    };
    const original = SESSION_ENV_KEYS.map((key) => process.env[key]);

    // act
    await Reflect.apply(loaded.sessionEnv, undefined, [
      { type: "session_start", reason: "startup" },
      ctx,
    ]);

    // assert
    assert.deepStrictEqual(
      SESSION_ENV_KEYS.map((key) => process.env[key]),
      original,
    );
    assert.deepStrictEqual(reads, []);
    loaded.verifyBoundary();
  });
}

test("NFR-2 / D-MB-10: a session manager that cannot be read leaves the session variables alone and still runs the MCP session steps on one snapshot", async (t) => {
  // arrange
  await createHermeticScope(t, "session-manager-refused");
  const loaded = await loadExtension(0, PROBES_PER_SESSION_START, undefined, 0, undefined, 0);
  const reads: string[] = [];
  const ctx = {
    isProjectTrusted: () => true,
    mode: "rpc",
    get sessionManager(): never {
      reads.push("sessionManager");
      throw new Error("stale session manager");
    },
  };
  const original = SESSION_ENV_KEYS.map((key) => process.env[key]);

  // act
  await Reflect.apply(loaded.sessionEnv, undefined, [
    { type: "session_start", reason: "startup" },
    ctx,
  ]);

  // assert
  assert.deepStrictEqual(
    SESSION_ENV_KEYS.map((key) => process.env[key]),
    original,
  );
  assert.deepStrictEqual(reads, ["sessionManager"]);
  loaded.verifyBoundary();
});

test("registers the slash command and the two read-only tools alongside the bridge surface", async (t) => {
  // arrange
  await createHermeticScope(t, "registration");
  const expectedToolNames = ["pi_claude_marketplace_list", "pi_claude_marketplace_plugin_list"];

  // act
  const { command, tools, verifyBoundary } = await loadExtension(0, 0);

  // assert
  assert.deepStrictEqual(
    tools.map((tool) => tool?.name),
    expectedToolNames,
  );
  assert.deepStrictEqual(typeof command.handler, "function");
  verifyBoundary();
});

test("constructs one runtime, completion cache, reconcile operation and reset operation per extension load", async () => {
  // arrange
  const source = await readFile(
    path.join(import.meta.dirname, "../extensions/pi-claude-marketplace/index.ts"),
    "utf8",
  );
  const runtimeConstructions = source.match(/(?:buildRuntime|createHooksRuntime)\([^)]*\)/g) ?? [];
  const cacheConstructions = source.match(/createCompletionCache\(\)/g) ?? [];
  const routingConstructions =
    source.match(/createHooksRouting\(hooksRuntime, \{ readHooksJson \}\)/g) ?? [];
  const updateConstructions =
    source.match(/createUpdateOperations\(hooksRouting, completionCache\)/g) ?? [];
  const reconcileConstructions = source.match(/createApplyReconcile\(\{ loadState \}\)/g) ?? [];
  const loadConstructions =
    source.match(/createLoadReconcile\(\{ loadState \}, applyReconcile\)/g) ?? [];
  const resetConstructions = source.match(/createResetScopes\(/g) ?? [];
  const toolRegistrations =
    source.match(/registerClaudeMarketplaceTools\(pi, completionCache\)/g) ?? [];

  // act
  const hydrationConstruction = source.match(
    /HOOKS_HYDRATION = \{[^}]*\}|createHooksHydration\([^)]*\)|hydration: HOOKS_HYDRATION/g,
  );

  // assert
  // D-RG6-03: only a binding that was read names the child's agent.
  assert.deepStrictEqual(
    runtimeConstructions.map((construction) => construction.replaceAll(/\s+/g, " ")),
    [
      'buildRuntime({ claudeAgent: typeof binding === "object" ? binding.claudeAgent : undefined, backgroundChild: child, acquireAgentGuard, childReports: childHooks.reports, })',
    ],
  );
  assert.deepStrictEqual(cacheConstructions, ["createCompletionCache()"]);
  assert.deepStrictEqual(routingConstructions, [
    "createHooksRouting(hooksRuntime, { readHooksJson })",
  ]);
  assert.deepStrictEqual(updateConstructions, [
    "createUpdateOperations(hooksRouting, completionCache)",
  ]);
  assert.deepStrictEqual(
    hydrationConstruction?.map((construction) => construction.replaceAll(/\s+/g, " ")),
    [
      "HOOKS_HYDRATION = { stagedSkillName, loadState, readHooksJson, readHookMcpOrigins, readMcpServerNames: recordedMcpServerNames, readSavedOptions, }",
      "hydration: HOOKS_HYDRATION",
      "createHooksHydration(hooksRuntime, HOOKS_HYDRATION)",
    ],
  );
  assert.deepStrictEqual(reconcileConstructions, ["createApplyReconcile({ loadState })"]);
  assert.deepStrictEqual(loadConstructions, ["createLoadReconcile({ loadState }, applyReconcile)"]);
  assert.deepStrictEqual(resetConstructions, ["createResetScopes("]);
  assert.deepStrictEqual(toolRegistrations, [
    "registerClaudeMarketplaceTools(pi, completionCache)",
  ]);
});

test("APL-03: the discover handler hands the load reconcile the event's cwd and no reason", async () => {
  // arrange -- whitespace-tolerant so a Prettier reflow cannot silently stop
  // matching.
  const source = await readFile(
    path.join(import.meta.dirname, "../extensions/pi-claude-marketplace/index.ts"),
    "utf8",
  );

  // act
  const loadCalls =
    source.match(
      /loadReconcile\(\{\s*ctx,\s*run,\s*cwd:\s*event\.cwd,\s*projectTrusted,\s*scopeRoots,\s*workflowDirs,\s*hooksRouting,\s*completionCache,?\s*\}\)/g,
    ) ?? [];

  // assert
  assert.equal(loadCalls.length, 1);
});

test("APL-03 / D-05 / D-21: a reload event lists the missing dependency's install, leaves it uninstalled and its dependent's record unchanged", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "dep-reload");
  await seedEnabledPluginWithMissingDependency(scope.cwd);
  const extensionRoot = path.join(scope.cwd, ".pi", "pi-claude-marketplace");
  const before = await loadState(extensionRoot);
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );

  // act
  await discover(discoverEvent(scope.cwd, "reload"), ctx);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● helper (will install)\n\n" +
        "Reconcile pending: 1 success\n\n/claude:plugin apply to make these changes",
    },
  ]);
  const after = await loadState(extensionRoot);
  assert.equal(after.marketplaces["mp"]?.plugins["helper"], undefined);
  assert.deepStrictEqual(after, before);
  verifyBoundary();
});

/** AAP-02: turn autoapply on in the base config that a seed wrote under `scopeRoot`. */
async function turnAutoapplyOn(scopeRoot: string): Promise<void> {
  const configPath = path.join(scopeRoot, "claude-plugins.json");
  const config = JSON.parse(await readFile(configPath, "utf8")) as object;
  await writeFile(configPath, JSON.stringify({ ...config, autoapply: true }), "utf8");
}

test("AAP-02 / D-06 / D-LOC-01: an autoapply reload installs a trusted project plugin's missing dependency and the same discover returns its skill", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "autoapply-reload");
  await seedEnabledPluginWithMissingDependency(scope.cwd);
  const skillSource = path.join(scope.cwd, "mp-src", "plugins", "helper", "skills", "assist");
  await mkdir(skillSource, { recursive: true });
  await writeFile(
    path.join(skillSource, "SKILL.md"),
    "---\nname: assist\ndescription: Assists.\n---\n# assist\n",
    "utf8",
  );
  await turnAutoapplyOn(path.join(scope.cwd, ".pi"));
  const extensionRoot = path.join(scope.cwd, ".pi", "pi-claude-marketplace");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );

  // act
  const discovered = await discover(discoverEvent(scope.cwd, "reload"), ctx);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project]\n  ● helper v1.0.0 (installed) {dependency installed}\n\n" +
        "Reconcile: 1 success\n\n/reload to pick up changes",
    },
  ]);
  const after = await loadState(extensionRoot);
  assert.equal(after.marketplaces["mp"]?.plugins["helper"]?.enabled, true);
  assert.deepStrictEqual(discovered, {
    skillPaths: [path.join(extensionRoot, "resources", "skills", "helper-assist")],
    promptPaths: [],
  });
  verifyBoundary();
});

test("AAP-03 / NFR-2: an autoapply load whose apply throws reports the abort and still discovers resources", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "autoapply-throw");
  const previousBase = process.env.PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL;
  t.after(() => {
    restoreEnv("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", previousBase);
  });
  process.env.PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL = "not a url";
  await mkdir(scope.agentDir, { recursive: true });
  await writeFile(
    path.join(scope.agentDir, "claude-plugins.json"),
    JSON.stringify({ marketplaces: { tools: { source: "acme/tools" } }, autoapply: true }),
    "utf8",
  );
  const promptPath = await seedPrompt(scope.cwd, "kept.md");
  // Two emissions, the abort and the read-only fallback's pending block, and
  // one mode read before each of them and each load stage: a skipped stage
  // leaves a stated read unmet.
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    2,
    PROBES_PER_DISCOVER,
  );

  // act
  const discovered = await discover(discoverEvent(scope.cwd, "startup"), ctx);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: "reconcile aborted: PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL is not a valid URL.",
      severity: "error",
    },
    {
      message:
        "● tools [user] (will add)\n\n" +
        "Reconcile pending: 1 success\n\n/claude:plugin apply to make these changes",
    },
  ]);
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [promptPath] });
  verifyBoundary();
});

/**
 * ASTAT-01: record an enabled project-scope plugin "hello" whose installation
 * wrote the MCP server "srv". The marketplace declares no plugin, so info
 * renders the record's own inventory under `{not in manifest}`.
 */
async function seedRecordedMcpPlugin(cwd: string): Promise<void> {
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  const marketplaceRoot = path.join(cwd, "mp-src");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(extensionRoot, { recursive: true });
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({ name: "mp", owner: { name: "fixtures" }, plugins: [] });
  await writeFile(manifestPath, catalog, "utf8");
  const hello = buildInstalledPluginRecord(
    { version: "1.0.0" },
    { skills: [], prompts: [], agents: [], mcpServers: ["srv"], hooks: [], workflows: [] },
  );
  await mergeMarketplaceIntoState(extensionRoot, "mp", {
    name: "mp",
    scope: "project",
    source: { kind: "path", raw: "./mp-src", logical: "./mp-src" },
    addedFromCwd: cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: catalog,
    plugins: { hello },
  });
}

test("ASTAT-01: /claude:plugin info shows the status pi-mcp-adapter last published, and a fresh extension load starts with none", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "mcp-status");
  await seedRecordedMcpPlugin(scope.cwd);
  // Each info command asks Pi once whether it trusts the project (BLT-05), and
  // reads the working directory three times: once for the ISO-03 scope-roots
  // check, once for the GEN-03 generation check, once for the handler.
  const first = await loadExtension(2, 2, { value: scope.cwd, reads: 6 }, 6, undefined, 2);

  // act
  await first.command.handler("info hello@mp --scope project", first.ctx);
  first.publishStatus({
    version: 1,
    servers: [{ name: "plugin_hello_srv_", status: "connected" }],
  });
  await first.command.handler("info hello@mp --scope project", first.ctx);
  const reloaded = await loadExtension(1, 1, { value: scope.cwd, reads: 3 }, 3, undefined, 1);
  await reloaded.command.handler("info hello@mp --scope project", reloaded.ctx);

  // assert
  assert.deepStrictEqual(first.notifications, [
    {
      message:
        "● mp [project] <no autoupdate>\n" +
        "  ● hello v1.0.0 (installed) {not in manifest}\n" +
        "    mcp: plugin:hello:srv (status unknown)\n" +
        "    requires: pi-mcp-adapter (missing)",
    },
    {
      message:
        "● mp [project] <no autoupdate>\n" +
        "  ● hello v1.0.0 (installed) {not in manifest}\n" +
        "    mcp: plugin:hello:srv (connected)\n" +
        "    requires: pi-mcp-adapter (missing)",
    },
  ]);
  assert.deepStrictEqual(reloaded.notifications, [
    {
      message:
        "● mp [project] <no autoupdate>\n" +
        "  ● hello v1.0.0 (installed) {not in manifest}\n" +
        "    mcp: plugin:hello:srv (status unknown)\n" +
        "    requires: pi-mcp-adapter (missing)",
    },
  ]);
  first.verifyBoundary();
  reloaded.verifyBoundary();
});

test("keeps hook routing and command completion state inside each extension-load owner graph", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "owner-graph");
  const ownerCwd = scope.cwd;
  const peerCwd = path.join(scope.cwd, "peer-project");
  await mkdir(peerCwd, { recursive: true });
  await seedBlockingHookPlugin(ownerCwd);
  const ownerMarketplace = await seedMarketplaceSource(ownerCwd, "owned-rows", "hello");
  process.chdir(ownerCwd);
  // One probe for the command's notification run, which the add notification
  // renders from (D-05), and one for the completion lookup. The add reads the
  // working directory for the ISO-03 scope-roots check, for the GEN-03
  // generation check, and for its handler.
  const owner = await loadExtension(
    1,
    1 + PROBES_PER_COMPLETION,
    { value: ownerCwd, reads: 3 },
    3,
    undefined,
    0,
  );
  const ownerHookContext = hookContext(ownerCwd, "owner-graph-session");
  await owner.bridgeSessionStart({ type: "session_start", reason: "startup" }, ownerHookContext);
  const toolEvent: ToolCallEvent = {
    type: "tool_call",
    toolCallId: "owner-graph-call",
    toolName: "bash",
    input: { command: "git status" },
  };

  // act
  const ownerHookBeforeMutation = await owner.toolCall(
    structuredClone(toolEvent),
    ownerHookContext,
  );
  await owner.command.handler(`marketplace add ${ownerMarketplace} --scope project`, owner.ctx);
  const ownerCandidates = await owner.command.getArgumentCompletions?.("install --scope project ");
  process.chdir(peerCwd);
  const peer = await loadExtension(0, PROBES_PER_COMPLETION, undefined, 0, undefined, 0);
  const peerHookContext = hookContext(peerCwd, "peer-graph-session");
  await peer.bridgeSessionStart({ type: "session_start", reason: "startup" }, peerHookContext);
  const peerHookResult = await peer.toolCall(structuredClone(toolEvent), peerHookContext);
  const peerCandidates = await peer.command.getArgumentCompletions?.("install --scope project ");
  process.chdir(ownerCwd);
  const ownerHookAfterPeerLoad = await owner.toolCall(structuredClone(toolEvent), ownerHookContext);

  // assert
  assert.deepStrictEqual(ownerHookBeforeMutation, {
    block: true,
    reason: "PreToolUse:Bash hook error: owned hook",
  });
  assert.strictEqual(peerHookResult, undefined);
  assert.deepStrictEqual(ownerCandidates, [
    {
      label: "hello@owned-rows",
      value: "install --scope project hello@owned-rows ",
    },
  ]);
  assert.deepStrictEqual(peerCandidates, []);
  assert.deepStrictEqual(ownerHookAfterPeerLoad, {
    block: true,
    reason: "PreToolUse:Bash hook error: owned hook",
  });
  assert.deepStrictEqual(owner.notifications, [{ message: "● owned-rows [project] (added)" }]);
  owner.verifyBoundary();
  peer.verifyBoundary();
});

test("discovers prompts under the working directory the event names, not the one the process runs in", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "invocation-cwd");
  const eventPromptPath = await seedPrompt(scope.cwd, "event-cwd.md");
  await seedPrompt(process.cwd(), "process-cwd.md");
  const { discover, ctx, verifyBoundary } = await loadExtension(0, PROBES_PER_DISCOVER);
  const expectedDiscovery: ResourcesDiscoverResult = {
    skillPaths: [],
    promptPaths: [eventPromptPath],
  };

  // act
  const discovered = await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(discovered, expectedDiscovery);
  verifyBoundary();
});

test("T-02-17: discovers the user scope's prompts and not the project's when Pi does not trust the project", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "untrusted-project");
  await seedPrompt(scope.cwd, "project.md");
  const userPromptsDir = path.join(scope.agentDir, "pi-claude-marketplace", "resources", "prompts");
  await mkdir(userPromptsDir, { recursive: true });
  const userPromptPath = path.join(userPromptsDir, "user.md");
  await writeFile(userPromptPath, "# prompt\n", "utf8");
  // The case's own proxy answers the trust reads, so the mock promises none.
  const loaded = await loadExtension(0, PROBES_PER_DISCOVER, undefined, undefined, undefined, 0);
  let trustReads = 0;
  const untrusted = new Proxy(loaded.ctx, {
    get(target, property, receiver): unknown {
      if (property === "isProjectTrusted") {
        return () => {
          trustReads += 1;
          return false;
        };
      }

      return Reflect.get(target, property, receiver);
    },
  });

  // act
  const discovered = await loaded.discover(discoverEvent(scope.cwd), untrusted);

  // assert
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [userPromptPath] });
  // D-LOC-01: the load preparation reads trust once, and the discovery once.
  assert.strictEqual(trustReads, 2);
  loaded.verifyBoundary();
});

test("ISO-04: while this project's .pi folder is the Pi agent folder, the load warns once and discovers the shared store once, as the user scope", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "shared-roots");
  process.env.PI_CODING_AGENT_DIR = path.join(scope.cwd, ".pi");
  const sharedPromptPath = await seedPrompt(scope.cwd, "shared.md");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );

  // act
  const discovered = await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [sharedPromptPath] });
  assert.deepStrictEqual(notifications, [
    { message: scopeRootsSharedText("shared"), severity: "warning" },
  ]);
  verifyBoundary();
});

test("ISO-04 / NFR-2: a working-folder read that the scope-roots check cannot make reads as uncertain, so the load warns and discovers the user scope only", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "scope-roots-refused");
  await seedPrompt(scope.cwd, "project.md");
  const userPromptsDir = path.join(scope.agentDir, "pi-claude-marketplace", "resources", "prompts");
  await mkdir(userPromptsDir, { recursive: true });
  const userPromptPath = path.join(userPromptsDir, "user.md");
  await writeFile(userPromptPath, "# prompt\n", "utf8");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_SCOPE_ROOTS);

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [userPromptPath] });
  assert.deepStrictEqual(notifications, [
    { message: scopeRootsSharedText("uncertain"), severity: "warning" },
  ]);
  // The discovery reads no project half, so it makes one read fewer.
  assert.deepStrictEqual(
    { refused: refusal.refused(), reads: refusal.readCount() },
    { refused: true, reads: CWD_READS_PER_DISCOVER - 1 },
  );
  verifyBoundary();
});

test("leaves both scope roots untouched and emits nothing when a pristine workspace reconciles (WR-05)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "pristine");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
  );

  // act
  const discovered = await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(existsSync(path.join(scope.cwd, ".pi")), false);
  assert.deepStrictEqual(await readdir(scope.agentDir), []);
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
});

test("appends the recorded plugin's binaries to the process PATH and records them in the ledger (PENV-01)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "plugin-path");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  const binDir = await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  const { discover, ctx, verifyBoundary } = await loadExtension(0, PROBES_PER_DISCOVER);
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
  const expectedPath = `/usr/bin${path.delimiter}${binDir}`;

  // act
  await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(process.env.PATH, expectedPath);
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, binDir);
  verifyBoundary();
});

test("D-PG10-02: leaves the project plugin's binaries off PATH when Pi does not trust the project, reading trust no more often", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "untrusted-plugin-path");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  // The case's own proxy answers the trust reads, so the mock promises none.
  const loaded = await loadExtension(0, PROBES_PER_DISCOVER, undefined, undefined, undefined, 0);
  let trustReads = 0;
  const untrusted = new Proxy(loaded.ctx, {
    get(target, property, receiver): unknown {
      if (property === "isProjectTrusted") {
        return () => {
          trustReads += 1;
          return false;
        };
      }

      return Reflect.get(target, property, receiver);
    },
  });
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");

  // act
  await loaded.discover(discoverEvent(scope.cwd), untrusted);

  // assert
  assert.deepStrictEqual(
    [process.env.PATH, process.env.PI_CLAUDE_MARKETPLACE_PATH, trustReads],
    ["/usr/bin", undefined, TRUST_READS_PER_DISCOVER],
  );
  loaded.verifyBoundary();
});

test(
  "contains one aggregate discovery failure and recovers through the same callback",
  { concurrency: false },
  async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "discovery-recovery");
    const resolvedSource = path.join(scope.cwd, "vendored-plugin");
    const binDir = await seedPluginBinDirectory(resolvedSource);
    await seedEnabledPlugin(scope.cwd, resolvedSource);
    const promptPath = await seedPrompt(scope.cwd, "recovered.md");
    const skillPath = path.join(
      scope.cwd,
      ".pi",
      "pi-claude-marketplace",
      "resources",
      "skills",
      "recovered-skill",
    );
    await mkdir(skillPath, { recursive: true });
    await writeFile(path.join(skillPath, "SKILL.md"), "---\nname: recovered-skill\n---\nbody\n");
    const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
      0,
      2 * PROBES_PER_DISCOVER,
    );
    process.env.PATH = "/usr/bin";
    Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
    // A skills directory that links to itself fails its read with ELOOP, a
    // hard discovery failure, while that project's missing record reads as
    // the default state.
    const loopingProjectCwd = path.join(scope.cwd, "looping-project");
    const loopingSkillsDir = path.join(
      loopingProjectCwd,
      ".pi",
      "pi-claude-marketplace",
      "resources",
      "skills",
    );
    await mkdir(path.dirname(loopingSkillsDir), { recursive: true });
    await symlink(loopingSkillsDir, loopingSkillsDir, "dir");
    const replacement = eventReplacingCwdRead(
      discoverEvent(scope.cwd),
      CWD_READS_PER_DISCOVER,
      loopingProjectCwd,
    );
    const statePath = path.join(scope.cwd, ".pi", "pi-claude-marketplace", "state.json");
    const configPath = path.join(scope.cwd, ".pi", "claude-plugins.json");
    const expectedState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: "project",
          source: { kind: "path", raw: path.join(scope.cwd, "mp-src") },
          addedFromCwd: scope.cwd,
          manifestPath: path.join(scope.cwd, "mp-src", ".claude-plugin", "marketplace.json"),
          marketplaceRoot: path.join(scope.cwd, "mp-src"),
          lastSuccessfulManifest: ENABLED_PLUGIN_CATALOG,
          plugins: {
            plug: {
              version: "1.0.0",
              resolvedSource,
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: [],
                prompts: [],
                agents: [],
                mcpServers: [],
                hooks: [],
                workflows: [],
              },
              enabled: true,
              provenance: "explicit",
              installedAt: "2026-08-03T00:00:00.000Z",
              updatedAt: "2026-08-03T00:00:00.000Z",
              hookEntries: [],
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
            },
          },
        },
      },
    };
    const expectedConfig = {
      schemaVersion: 1,
      marketplaces: { mp: { source: path.join(scope.cwd, "mp-src") } },
      plugins: { "plug@mp": {} },
    };
    const expectedPath = `/usr/bin${path.delimiter}${binDir}`;
    const expectedDiscovery: ResourcesDiscoverResult = {
      skillPaths: [skillPath],
      promptPaths: [promptPath],
    };

    // act
    const failedDiscovery = await discover(replacement.event, ctx);

    // assert
    assert.deepStrictEqual(failedDiscovery, EMPTY_DISCOVERY);
    assert.deepStrictEqual(JSON.parse(await readFile(statePath, "utf8")), expectedState);
    assert.deepStrictEqual(JSON.parse(await readFile(configPath, "utf8")), expectedConfig);
    assert.deepStrictEqual(process.env.PATH, expectedPath);
    assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, binDir);
    assert.deepStrictEqual(
      { replaced: replacement.replaced(), reads: replacement.readCount() },
      { replaced: true, reads: CWD_READS_PER_DISCOVER },
    );
    assert.deepStrictEqual(notifications, []);
    const stateBytesAfterFailure = await readFile(statePath, "utf8");
    const configBytesAfterFailure = await readFile(configPath, "utf8");

    // act
    const recoveredDiscovery = await discover(discoverEvent(scope.cwd), ctx);

    // assert
    assert.deepStrictEqual(recoveredDiscovery, expectedDiscovery);
    assert.deepStrictEqual(await readFile(statePath, "utf8"), stateBytesAfterFailure);
    assert.deepStrictEqual(await readFile(configPath, "utf8"), configBytesAfterFailure);
    assert.deepStrictEqual(process.env.PATH, expectedPath);
    assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, binDir);
    assert.deepStrictEqual(notifications, []);
    verifyBoundary();
  },
);

test("reports the scope whose install state it cannot read once as a reconcile failure and once as a plugin PATH warning (PENV-01)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "path-warning");
  await seedUnreadableState(scope.cwd);
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    2,
    PROBES_PER_DISCOVER,
  );
  const expectedNotifications: readonly Notification[] = [
    { message: RECONCILE_CASCADE_FOR_UNREADABLE_STATE, severity: "error" },
    {
      message:
        "plugin PATH not refreshed for project scope (install state unreadable): " +
        'state.json marketplace "mp" has missing or invalid source',
      severity: "warning",
    },
  ];

  // act
  const discovered = await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, expectedNotifications);
  verifyBoundary();
});

// The three refusal cases below all seed one enabled plugin, so the plugin PATH
// recompute has something to do. The answer and the read count are identical for
// all three, so a case stating only those two would be the pristine-workspace
// case written three times under three titles. What separates them is one
// observable per stage: the PATH the recompute leaves behind, and which of the
// two lines the reconcile stage emits.

test("APL-03: a load reports nothing and writes nothing over a recorded plugin whose source tree is absent (WCONV-01)", async (t) => {
  // arrange -- the seed the PATH cases use, with the plugin's source tree never
  // created. A load moves nothing (D-04), so no row reaches the user on a
  // reload they did not initiate.
  const scope = await createHermeticScope(t, "absent-source");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  const statePath = path.join(scope.cwd, ".pi", "pi-claude-marketplace", "state.json");
  const stateBytes = await readFile(statePath, "utf8");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
  );

  // act
  const discovered = await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, []);
  assert.equal(await readFile(statePath, "utf8"), stateBytes);
  verifyBoundary();
});

test("still answers when the deferred project-scope hydrate fails (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "hydrate-refused");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  const binDir = await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  // Seeded so the reconcile has something of its own to say. Without it this
  // case passes with the refusal retargeted at the reconcile read, because a
  // reconcile that never runs is silent and a reconcile with nothing to report
  // is silent too.
  await seedInvalidConfig(scope.cwd);
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_DEFERRED_HYDRATE);
  const expectedReads = { refused: true, reads: CWD_READS_PER_DISCOVER };
  const expectedNotifications: readonly Notification[] = [
    { message: PENDING_BLOCK_FOR_INVALID_CONFIG, severity: "error" },
  ];

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  // The refusal landed upstream of the reconcile, so the reconcile ran and
  // reported its own refusal of the seeded config. Retargeted at the reconcile
  // read this line becomes the raw `reconcile aborted` line instead.
  assert.deepStrictEqual(notifications, expectedNotifications);
  assert.deepStrictEqual({ refused: refusal.refused(), reads: refusal.readCount() }, expectedReads);
  // The refusal landed upstream of the recompute, so that stage still ran.
  assert.deepStrictEqual(process.env.PATH, `/usr/bin${path.delimiter}${binDir}`);
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, binDir);
  verifyBoundary();
});

test("WISO-05 / NFR-2: a working-folder read that the workflow folder check cannot make reads as uncertain, so the load warns and still answers", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "workflow-dirs-refused");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  const binDir = await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource, {
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: [],
      hooks: [],
      workflows: ["plug:hello"],
    },
  });
  const promptPath = await seedPrompt(scope.cwd, "project.md");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_WORKFLOW_DIRS);

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, { skillPaths: [], promptPaths: [promptPath] });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "project workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder, " +
        "and these project plugins keep workflows there: plug@mp. " +
        "To fix it, uninstall them at project scope and install them at user scope.",
      severity: "warning",
    },
  ]);
  assert.deepStrictEqual(
    { refused: refusal.refused(), reads: refusal.readCount() },
    { refused: true, reads: CWD_READS_PER_DISCOVER },
  );
  // The later stages of the load still ran.
  assert.deepStrictEqual(process.env.PATH, `/usr/bin${path.delimiter}${binDir}`);
  verifyBoundary();
});

test("WISO-05: a load over separate workflow folders says nothing about a project plugin's workflows", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "workflow-dirs-distinct");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), {
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: [],
      hooks: [],
      workflows: ["plug:hello"],
    },
  });
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
  );

  // act
  const discovered = await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, []);
  verifyBoundary();
});

test("still answers when the reconcile fails (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "reconcile-refused");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  const binDir = await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    1,
    PROBES_PER_DISCOVER,
  );
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_RECONCILE);
  const expectedReads = { refused: true, reads: CWD_READS_PER_DISCOVER };
  // The workspace is otherwise clean, so this line exists only because the
  // reconcile stage was the one refused. Retargeted at either neighbouring read
  // the refusal is swallowed silently and nothing is emitted at all.
  const expectedNotifications: readonly Notification[] = [
    {
      message: `reconcile aborted: working directory read ${String(CWD_READ_RECONCILE)} refused`,
      severity: "error",
    },
  ];

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, expectedNotifications);
  assert.deepStrictEqual({ refused: refusal.refused(), reads: refusal.readCount() }, expectedReads);
  // The recompute is downstream of the reconcile, so it still ran.
  assert.deepStrictEqual(process.env.PATH, `/usr/bin${path.delimiter}${binDir}`);
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, binDir);
  verifyBoundary();
});

test("still answers when the hooks' MCP server refresh fails (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "mcp-refresh-refused");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  const binDir = await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
  );
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_MCP_SERVER_REFRESH);
  const expectedReads = { refused: true, reads: CWD_READS_PER_DISCOVER };
  const logged = captureDebugLog(t);

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, []);
  assert.deepStrictEqual({ refused: refusal.refused(), reads: refusal.readCount() }, expectedReads);
  // Only this stage words this line, so the refusal landed on it.
  assert.deepStrictEqual(
    logged.filter((line) => line.includes("MCP server refresh")),
    [
      `[hydrate] MCP server refresh skipped: working directory read ${String(CWD_READ_MCP_SERVER_REFRESH)} refused`,
    ],
  );
  // The recompute is downstream of the refresh, so it still ran.
  assert.deepStrictEqual(process.env.PATH, `/usr/bin${path.delimiter}${binDir}`);
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, binDir);
  verifyBoundary();
});

test("still answers when the plugin PATH recompute fails (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "recompute-refused");
  const resolvedSource = path.join(scope.cwd, "vendored-plugin");
  await seedPluginBinDirectory(resolvedSource);
  await seedEnabledPlugin(scope.cwd, resolvedSource);
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
  );
  process.env.PATH = "/usr/bin";
  Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_PATH");
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_PLUGIN_PATH_RECOMPUTE);
  const expectedReads = { refused: true, reads: CWD_READS_PER_DISCOVER };

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, []);
  assert.deepStrictEqual({ refused: refusal.refused(), reads: refusal.readCount() }, expectedReads);
  // The refusal landed ON the recompute, so that stage left the PATH alone.
  assert.deepStrictEqual(process.env.PATH, "/usr/bin");
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, undefined);
  verifyBoundary();
});

test("reports an aborted reconcile as one raw error line and still answers (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "reconcile-aborted");
  await seedInvalidConfig(scope.cwd);
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    undefined,
    MODE_READS_PER_DISCOVER + 2,
  );
  const recorded: Notification[] = [];
  let attempts = 0;
  const refusing = contextNotifyingThrough(ctx, (message, severity) => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error("host notification refused");
    }

    recorded.push(severity === undefined ? { message } : { message, severity });
  });
  const expectedNotifications: readonly Notification[] = [
    { message: "reconcile aborted: host notification refused", severity: "error" },
  ];

  // act
  const discovered = await discover(discoverEvent(scope.cwd), refusing);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(recorded, expectedNotifications);
  verifyBoundary();
});

test("still answers when the last-ditch reconcile notification is also refused (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "last-ditch-refused");
  await seedInvalidConfig(scope.cwd);
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    undefined,
    MODE_READS_PER_DISCOVER + 2,
  );
  const attempted: Notification[] = [];
  const refusing = contextNotifyingThrough(ctx, refuseEveryNotification(attempted));
  const expectedAttempts: readonly Notification[] = [
    { message: PENDING_BLOCK_FOR_INVALID_CONFIG, severity: "error" },
    { message: "reconcile aborted: host notification refused", severity: "error" },
  ];

  // act
  const discovered = await discover(discoverEvent(scope.cwd), refusing);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(attempted, expectedAttempts);
  verifyBoundary();
});

test("still answers when the plugin PATH warning notification is refused (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "warning-refused");
  await seedUnreadableState(scope.cwd);
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    undefined,
    MODE_READS_PER_DISCOVER + 3,
  );
  const attempted: Notification[] = [];
  const refusing = contextNotifyingThrough(ctx, refuseEveryNotification(attempted));
  const expectedAttempts: readonly Notification[] = [
    { message: RECONCILE_CASCADE_FOR_UNREADABLE_STATE, severity: "error" },
    { message: "reconcile aborted: host notification refused", severity: "error" },
    {
      message:
        "plugin PATH not refreshed for project scope (install state unreadable): " +
        'state.json marketplace "mp" has missing or invalid source',
      severity: "warning",
    },
  ];

  // act
  const discovered = await discover(discoverEvent(scope.cwd), refusing);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(attempted, expectedAttempts);
  verifyBoundary();
});

test("attempts every skipped-scope PATH warning when every host notification throws", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "all-path-warnings-refused");
  const projectStatePath = await seedUnreadableState(scope.cwd);
  const userStatePath = await seedUnreadableStateAt(
    path.join(scope.home, ".pi", "agent", "pi-claude-marketplace"),
  );
  const invalidStateBytes = unreadableStateBytes();
  const validStateBytes = JSON.stringify({
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {},
  });
  const staleUserBin = path.join(scope.home, "stale-user", "bin");
  const staleProjectBin = path.join(scope.cwd, "stale-project", "bin");
  process.env.PATH = ["/usr/bin", staleUserBin, staleProjectBin].join(path.delimiter);
  process.env.PI_CLAUDE_MARKETPLACE_PATH = [staleUserBin, staleProjectBin].join(path.delimiter);
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    2 * PROBES_PER_DISCOVER,
    undefined,
    2 * MODE_READS_PER_DISCOVER + 4,
  );
  const attempted: Notification[] = [];
  const refusing = contextNotifyingThrough(ctx, refuseEveryNotification(attempted));
  const expectedAttempts: readonly Notification[] = [
    { message: RECONCILE_CASCADE_FOR_TWO_UNREADABLE_STATES, severity: "error" },
    { message: "reconcile aborted: host notification refused", severity: "error" },
    {
      message:
        "plugin PATH not refreshed for user scope (install state unreadable): " +
        'state.json marketplace "mp" has missing or invalid source',
      severity: "warning",
    },
    {
      message:
        "plugin PATH not refreshed for project scope (install state unreadable): " +
        'state.json marketplace "mp" has missing or invalid source',
      severity: "warning",
    },
  ];

  // act
  const discovered = await discover(discoverEvent(scope.cwd), refusing);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(await readFile(projectStatePath, "utf8"), invalidStateBytes);
  assert.deepStrictEqual(await readFile(userStatePath, "utf8"), invalidStateBytes);
  assert.deepStrictEqual(process.env.PATH, "/usr/bin");
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, "");
  assert.deepStrictEqual(attempted, expectedAttempts);
  await writeFile(projectStatePath, validStateBytes, "utf8");
  await writeFile(userStatePath, validStateBytes, "utf8");

  // act
  const followingDiscovery = await discover(discoverEvent(scope.cwd), refusing);

  // assert
  assert.deepStrictEqual(followingDiscovery, EMPTY_DISCOVERY);
  assert.deepStrictEqual(await readFile(projectStatePath, "utf8"), validStateBytes);
  assert.deepStrictEqual(await readFile(userStatePath, "utf8"), validStateBytes);
  assert.deepStrictEqual(process.env.PATH, "/usr/bin");
  assert.deepStrictEqual(process.env.PI_CLAUDE_MARKETPLACE_PATH, "");
  assert.deepStrictEqual(attempted, expectedAttempts);
  verifyBoundary();
});

test("applies the three Claude-Code session variables from the session id (SENV-01/02/03)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "session-env");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: scope.cwd, reads: CWD_READS_PER_SESSION_START },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START,
  );
  const sessionCtx = contextWithSessionId(ctx, () => "session-1");
  const expectedSessionEnv = ["1", "session-1", "session-1"];

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    SESSION_ENV_KEYS.map((key) => process.env[key]),
    expectedSessionEnv,
  );
  verifyBoundary();
});

test("leaves the session variables alone when the session id cannot be read (WR-02)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "session-env-refused");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: scope.cwd, reads: CWD_READS_PER_SESSION_START },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START,
  );
  const sessionCtx = contextWithSessionId(ctx, () => {
    throw new Error("session id refused");
  });
  for (const key of SESSION_ENV_KEYS) {
    Reflect.deleteProperty(process.env, key);
  }

  const expectedSessionEnv = [undefined, undefined, undefined];

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    SESSION_ENV_KEYS.map((key) => process.env[key]),
    expectedSessionEnv,
  );
  verifyBoundary();
});

test("leaves the session variables alone when there is no session manager (WR-02)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "session-env-absent");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: scope.cwd, reads: CWD_READS_PER_SESSION_START },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START,
  );
  const sessionCtx = contextWithoutSessionManager(ctx);
  for (const key of SESSION_ENV_KEYS) {
    Reflect.deleteProperty(process.env, key);
  }

  const expectedSessionEnv = [undefined, undefined, undefined];

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    SESSION_ENV_KEYS.map((key) => process.env[key]),
    expectedSessionEnv,
  );
  verifyBoundary();
});

test("AVAR-03: the factory sets the reserved empty variable and CLAUDE_PROJECT_DIR from the process working directory", async (t) => {
  // arrange
  await createHermeticScope(t, "adapter-env-factory");
  const expectedProjectDir = process.cwd();
  process.env.PI_CLAUDE_MARKETPLACE_EMPTY = "stale";
  process.env.CLAUDE_PROJECT_DIR = "/work/stale";

  // act
  const { verifyBoundary } = await loadExtension(0, 0);

  // assert
  assert.deepStrictEqual(
    [process.env.PI_CLAUDE_MARKETPLACE_EMPTY, process.env.CLAUDE_PROJECT_DIR],
    ["", expectedProjectDir],
  );
  verifyBoundary();
});

/** Record one enabled user-scope plugin `plug@mp` with the options `userConfig` (D-PG10-23). */
async function seedUserOptionPlugin(
  agentDir: string,
  resources: { readonly skills?: string[]; readonly prompts?: string[] } = {},
  userConfig: Readonly<Record<string, object>> = MODE_OPTION.userConfig,
): Promise<void> {
  const extensionRoot = path.join(agentDir, "pi-claude-marketplace");
  const marketplaceRoot = path.join(agentDir, "mp-src");
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(
    path.join(extensionRoot, "state.json"),
    JSON.stringify({
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: "user",
          source: { kind: "path", raw: marketplaceRoot },
          addedFromCwd: agentDir,
          manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
          marketplaceRoot,
          lastSuccessfulManifest: JSON.stringify({
            name: "mp",
            owner: { name: "fixtures" },
            plugins: [],
          }),
          plugins: {
            plug: {
              ...buildInstalledPluginRecord(
                { version: "1.0.0", resolvedSource: path.join(marketplaceRoot, "plugins", "plug") },
                {
                  skills: [],
                  prompts: [],
                  agents: [],
                  mcpServers: [],
                  hooks: [],
                  workflows: [],
                  ...resources,
                },
              ),
              userConfig,
            },
          },
        },
      },
    }),
    "utf8",
  );
}

test("D-PG10-23: the factory sets the user scope's option variables before it returns", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-factory");
  await seedUserOptionPlugin(scope.agentDir);
  const name = ownedOptionName("user", "mp", "plug", "mode");

  // act
  const { verifyBoundary } = await loadExtension(0, 0);

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["fast", `user:${name}`],
  );
  verifyBoundary();
});

test("D-PO1-05: the factory sets a user-scope option variable to the value that the user saved", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-factory-saved");
  await seedUserOptionPlugin(scope.agentDir);
  await writeFile(
    path.join(scope.agentDir, "claude-plugins.json"),
    JSON.stringify({
      pluginConfigs: {
        [savedKey("plug@mp", path.join(scope.agentDir, "mp-src"))]: { options: { mode: "slow" } },
      },
    }),
  );
  const name = ownedOptionName("user", "mp", "plug", "mode");

  // act
  const { verifyBoundary } = await loadExtension(0, 0);

  // assert
  assert.strictEqual(process.env[name], "slow");
  verifyBoundary();
});

test("D-PG10-23: a load in a trusted project sets the project plugin's option variables", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-trusted");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), MODE_OPTION);
  const name = ownedOptionName("project", "mp", "plug", "mode");
  const { discover, ctx, verifyBoundary } = await loadExtension(0, PROBES_PER_DISCOVER);

  // act
  await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["fast", `project:${name}`],
  );
  verifyBoundary();
});

test("D-PG10-23: a load in an untrusted project removes the project's option variables, reading trust no more often", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-untrusted");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), MODE_OPTION);
  const name = ownedOptionName("project", "mp", "plug", "mode");
  // The case's own proxy answers the trust reads, so the mock promises none.
  const loaded = await loadExtension(0, PROBES_PER_DISCOVER, undefined, undefined, undefined, 0);
  let trustReads = 0;
  const untrusted = new Proxy(loaded.ctx, {
    get(target, property, receiver): unknown {
      if (property === "isProjectTrusted") {
        return () => {
          trustReads += 1;
          return false;
        };
      }

      return Reflect.get(target, property, receiver);
    },
  });
  process.env[name] = "fast";
  process.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${name}`;

  // act
  await loaded.discover(discoverEvent(scope.cwd), untrusted);

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS, trustReads],
    [undefined, undefined, TRUST_READS_PER_DISCOVER],
  );
  loaded.verifyBoundary();
});

test("D-PG10-11: a command applies the option variables again in the same session, with no load in between", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-after-command");
  const { command, ctx, verifyBoundary } = await loadExtension(1, 1, undefined, 3, undefined, 0);
  await seedUserOptionPlugin(scope.agentDir);
  const name = ownedOptionName("user", "mp", "plug", "mode");

  // act
  await command.handler("help", ctx);

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["fast", `user:${name}`],
  );
  verifyBoundary();
});

test("D-PG10-11 / D-PG10-23: the apply after a command takes the last load's trust answer and reads trust no more often", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-after-untrusted-load");
  const loaded = await loadExtension(
    1,
    PROBES_PER_DISCOVER + 1,
    undefined,
    MODE_READS_PER_DISCOVER + 3,
    undefined,
    0,
  );
  let trustReads = 0;
  const untrusted = new Proxy(loaded.ctx, {
    get(target, property, receiver): unknown {
      if (property === "isProjectTrusted") {
        return () => {
          trustReads += 1;
          return false;
        };
      }

      return Reflect.get(target, property, receiver);
    },
  });
  await loaded.discover(discoverEvent(scope.cwd), untrusted);
  const name = ownedOptionName("project", "mp", "plug", "mode");
  process.env[name] = "fast";
  process.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${name}`;

  // act
  await loaded.command.handler("help", untrusted);

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS, trustReads],
    [undefined, undefined, TRUST_READS_PER_DISCOVER],
  );
  loaded.verifyBoundary();
});

test("D-PG10-11 / NFR-2: a command that throws still gets the apply, and the command's error is what the handler rejects with", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-after-throw");
  const { command, ctx, verifyBoundary } = await loadExtension(0, 1, undefined, 3, undefined, 0);
  const attempted: Notification[] = [];
  const refusing = contextNotifyingThrough(ctx, refuseEveryNotification(attempted));
  await seedUserOptionPlugin(scope.agentDir);
  const name = ownedOptionName("user", "mp", "plug", "mode");

  // act & assert
  await assert.rejects(command.handler("help", refusing), {
    message: "host notification refused",
  });

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["fast", `user:${name}`],
  );
  verifyBoundary();
});

test("still answers when the plugin option apply fails (NFR-2)", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-refused");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), MODE_OPTION);
  const name = ownedOptionName("project", "mp", "plug", "mode");
  const { discover, ctx, notifications, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
  );
  process.env[name] = "stale";
  process.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${name}`;
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_PLUGIN_OPTIONS);
  const expectedReads = { refused: true, reads: CWD_READS_PER_DISCOVER };

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(notifications, []);
  assert.deepStrictEqual({ refused: refusal.refused(), reads: refusal.readCount() }, expectedReads);
  // The refusal landed ON the option stage, so that stage left the variables alone.
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["stale", `project:${name}`],
  );
  verifyBoundary();
});

test("D-PO1-06: session_start in a trusted project sets the project's option variables before the load", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-session-start");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), MODE_OPTION);
  const name = ownedOptionName("project", "mp", "plug", "mode");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: scope.cwd, reads: CWD_READS_PER_SESSION_START },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START,
  );
  const sessionCtx = contextWithSessionId(ctx, () => "session-1");

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["fast", `project:${name}`],
  );
  verifyBoundary();
});

/** A plugin record's one server that waits for the secret in its argument, and its option. */
const SECRET_ARGUMENT_SERVER = {
  userConfig: {
    token: {
      type: "string",
      title: "Token",
      description: "The token.",
      sensitive: true,
      required: true,
    },
  },
  mcpServerConfigs: [{ name: "srv", config: { command: "node", args: ["${user_config.token}"] } }],
};

/** What the judge of the options says of that server, in the debug log. */
const MEMORY_SERVER_LINE =
  "[mcp] MCP server plugin_plug_srv_ does not run from memory: unset (token)";

/** The tools of a Pi with pi-mcp-adapter. */
const ADAPTER_TOOLS = [{ name: "mcp", sourceInfo: { source: "npm:pi-mcp-adapter" } }];

const SESSION_START_BUCKET_LINE = "the SessionStart hooks were read";

/** Builds a hooks runtime that writes a line for each read of the SessionStart hooks. */
function runtimeLoggingSessionStart(logged: string[]): typeof createHooksRuntime {
  return (...args) => {
    const runtime = createHooksRuntime(...args);
    return {
      ...runtime,
      getRoutingBucket: (event) => {
        if (event === "SessionStart") {
          logged.push(SESSION_START_BUCKET_LINE);
        }

        return runtime.getRoutingBucket(event);
      },
    };
  };
}

/** The lines up to the first read of the SessionStart hooks. */
function linesUntilSessionStart(logged: readonly string[]): readonly string[] {
  return logged.slice(0, logged.indexOf(SESSION_START_BUCKET_LINE) + 1);
}

test("D-PO5-03: session_start under pi-mcp-adapter looks for the servers that run from its memory", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "memory-session-start");
  const pluginRoot = path.join(scope.cwd, "mp-src", "plugins", "plug");
  await seedEnabledPlugin(scope.cwd, pluginRoot, SECRET_ARGUMENT_SERVER);
  const logged = captureDebugLog(t);
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: scope.cwd, reads: CWD_READS_PER_SESSION_START + 2 },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START + 2,
    undefined,
    ADAPTER_TOOLS,
  );

  // act
  await sessionEnv(
    { type: "session_start", reason: "startup" },
    contextWithSessionId(ctx, () => "session-1"),
  );

  // assert
  assert.deepStrictEqual(logged, [MEMORY_SERVER_LINE]);
  verifyBoundary();
});

test("D-PO5-03: a load looks for the servers in the adapter's memory after its option values and before the late SessionStart hooks", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "memory-after-load");
  const pluginRoot = path.join(scope.cwd, "mp-src", "vendored-plugin");
  await seedPluginBinDirectory(pluginRoot);
  await seedEnabledPlugin(scope.cwd, pluginRoot, SECRET_ARGUMENT_SERVER);
  const logged = captureDebugLog(t);
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    { value: scope.cwd, reads: 2 },
    undefined,
    undefined,
    TRUST_READS_PER_DISCOVER + 2,
    runtimeLoggingSessionStart(logged),
    ADAPTER_TOOLS,
  );
  const refusal = eventRefusingCwdRead(discoverEvent(scope.cwd), CWD_READ_PLUGIN_OPTIONS);

  // act
  const discovered = await discover(refusal.event, ctx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(linesUntilSessionStart(logged), [
    `[env] plugin option variables skipped: working directory read ${String(CWD_READ_PLUGIN_OPTIONS)} refused`,
    MEMORY_SERVER_LINE,
    SESSION_START_BUCKET_LINE,
  ]);
  verifyBoundary();
});

test("NFR-2: a load whose look for the servers in the adapter's memory fails still runs the late SessionStart hooks", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "memory-refused");
  const logged = captureDebugLog(t);
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    undefined,
    undefined,
    undefined,
    undefined,
    runtimeLoggingSessionStart(logged),
    ADAPTER_TOOLS,
  );
  const refusingCtx = new Proxy(ctx, {
    get(target, property, receiver): unknown {
      if (property === "cwd") {
        throw new Error("no working directory");
      }

      return Reflect.get(target, property, receiver);
    },
  });

  // act
  const discovered = await discover(discoverEvent(scope.cwd), refusingCtx);

  // assert
  assert.deepStrictEqual(discovered, EMPTY_DISCOVERY);
  assert.deepStrictEqual(linesUntilSessionStart(logged), [
    "[mcp] MCP registration in memory after the load skipped: no working directory",
    "[mcp] agent grants skipped: no working directory",
    SESSION_START_BUCKET_LINE,
  ]);
  verifyBoundary();
});

test("D-PO5-04: a load brings a generated agent file in line before the late SessionStart hooks", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "agents-after-load");
  const user = locationsFor("user", scope.cwd);
  const target = agentPath(user);
  await writeAgent(target, builtinBlock() + BODY);
  await writeIndex(user, [storedRow(target, "builtin")]);
  const textsAtSessionStart: string[] = [];
  const { discover, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_DISCOVER,
    { value: scope.cwd, reads: 2 },
    undefined,
    undefined,
    TRUST_READS_PER_DISCOVER + 2,
    (...args) => {
      const runtime = createHooksRuntime(...args);
      return {
        ...runtime,
        getRoutingBucket: (event) => {
          if (event === "SessionStart") {
            textsAtSessionStart.push(readFileSync(target, "utf8"));
          }

          return runtime.getRoutingBucket(event);
        },
      };
    },
    ADAPTER_TOOLS,
  );

  // act
  await discover(discoverEvent(scope.cwd), ctx);

  // assert
  assert.strictEqual(textsAtSessionStart[0], adapterBlock() + BODY);
  verifyBoundary();
});

for (const reason of ["reload", "new", "resume", "fork"] as const) {
  test(`D-PO1-06: the end of a session for ${reason} sets the option variables of a trusted project`, async (t) => {
    // arrange
    const scope = await createHermeticScope(t, `options-end-${reason}`);
    await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), MODE_OPTION);
    const name = ownedOptionName("project", "mp", "plug", "mode");
    const { optionShutdown, ctx, verifyBoundary } = await loadExtension(
      0,
      0,
      { value: scope.cwd, reads: 1 },
      undefined,
      undefined,
      1,
    );

    // act
    await optionShutdown({ type: "session_shutdown", reason }, ctx);

    // assert
    assert.deepStrictEqual(
      [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
      ["fast", `project:${name}`],
    );
    verifyBoundary();
  });
}

test("D-PO1-06: the end of the process reads neither the project nor its trust and sets no option variable", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "options-end-quit");
  await seedEnabledPlugin(scope.cwd, path.join(scope.cwd, "vendored-plugin"), MODE_OPTION);
  const { optionShutdown, ctx, verifyBoundary } = await loadExtension(0, 0);

  // act
  await optionShutdown({ type: "session_shutdown", reason: "quit" }, ctx);

  // assert
  assert.strictEqual(process.env.PI_CLAUDE_MARKETPLACE_OPTIONS, undefined);
  verifyBoundary();
});

test("NFR-2 / D-PO1-06: a session end whose working directory cannot be read keeps the option variables and does not throw", async (t) => {
  // arrange
  await createHermeticScope(t, "options-end-refused");
  const name = ownedOptionName("project", "mp", "plug", "mode");
  const { optionShutdown, ctx, verifyBoundary } = await loadExtension(0, 0);
  process.env[name] = "kept";
  process.env.PI_CLAUDE_MARKETPLACE_OPTIONS = `project:${name}`;

  // act
  await optionShutdown({ type: "session_shutdown", reason: "reload" }, contextRefusingCwdRead(ctx));

  // assert
  assert.deepStrictEqual(
    [process.env[name], process.env.PI_CLAUDE_MARKETPLACE_OPTIONS],
    ["kept", `project:${name}`],
  );
  verifyBoundary();
});

test("AVAR-01: session_start refreshes CLAUDE_PROJECT_DIR from the session's cwd", async (t) => {
  // arrange
  const scope = await createHermeticScope(t, "adapter-env-session");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: scope.cwd, reads: CWD_READS_PER_SESSION_START },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START,
  );
  const sessionCtx = contextWithSessionId(ctx, () => "session-1");
  process.env.PI_CLAUDE_MARKETPLACE_EMPTY = "stale";
  process.env.CLAUDE_PROJECT_DIR = "/work/stale";

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    [process.env.PI_CLAUDE_MARKETPLACE_EMPTY, process.env.CLAUDE_PROJECT_DIR],
    ["", scope.cwd],
  );
  verifyBoundary();
});

test("AVAR-01: session_start removes CLAUDE_PROJECT_DIR for a working directory holding an adapter variable marker", async (t) => {
  // arrange
  await createHermeticScope(t, "adapter-env-marker");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    { value: "/work/{env:SECRET}", reads: CWD_READS_PER_SESSION_START },
    MODE_READS_PER_SESSION_START,
    undefined,
    TRUST_READS_PER_SESSION_START,
  );
  const sessionCtx = contextWithSessionId(ctx, () => "session-1");
  process.env.PI_CLAUDE_MARKETPLACE_EMPTY = "stale";
  process.env.CLAUDE_PROJECT_DIR = "/work/previous";

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    [process.env.PI_CLAUDE_MARKETPLACE_EMPTY, process.env.CLAUDE_PROJECT_DIR],
    ["", undefined],
  );
  verifyBoundary();
});

test("NFR-2 / AVAR-01: a session context whose cwd cannot be read still empties the reserved variable, removes CLAUDE_PROJECT_DIR and does not throw", async (t) => {
  // arrange
  await createHermeticScope(t, "adapter-env-refused");
  const { sessionEnv, ctx, verifyBoundary } = await loadExtension(
    0,
    PROBES_PER_SESSION_START,
    undefined,
    MODE_READS_PER_SESSION_START,
    undefined,
    0,
  );
  const sessionCtx = contextRefusingCwdRead(contextWithSessionId(ctx, () => "session-1"));
  process.env.PI_CLAUDE_MARKETPLACE_EMPTY = "stale";
  process.env.CLAUDE_PROJECT_DIR = "/work/previous";

  // act
  await sessionEnv({ type: "session_start", reason: "startup" }, sessionCtx);

  // assert
  assert.deepStrictEqual(
    [
      process.env.PI_CLAUDE_MARKETPLACE_EMPTY,
      process.env.CLAUDE_PROJECT_DIR,
      ...SESSION_ENV_KEYS.map((key) => process.env[key]),
    ],
    ["", undefined, "1", "session-1", "session-1"],
  );
  verifyBoundary();
});

/** Claude Code's opt-out variables and the Pi-only delay knob (D-PL8-08, D-PL8-09). */
const BACKGROUND_UPDATE_ENV_KEYS = [
  "PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS",
  "DISABLE_UPDATES",
  "DISABLE_AUTOUPDATER",
  "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
  "FORCE_AUTOUPDATE_PLUGINS",
] as const;

/** Clears the opt-outs and sets a zero delay, restoring each variable after the case. */
function armBackgroundUpdateAtOnce(t: TestContext): void {
  for (const key of BACKGROUND_UPDATE_ENV_KEYS) {
    const previous = process.env[key];
    t.after(() => {
      restoreEnv(key, previous);
    });
    Reflect.deleteProperty(process.env, key);
  }

  process.env.PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS = "0";
}

/** Mocks `setTimeout` and counts the delays it schedules and the `unref` calls on them. */
function countBackgroundTimers(t: TestContext): {
  readonly delays: number[];
  readonly unrefCount: () => number;
} {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const mockedSetTimeout = globalThis.setTimeout;
  const delays: number[] = [];
  const unrefSpies: { readonly mock: { callCount: () => number } }[] = [];
  t.mock.method(globalThis, "setTimeout", (callback: () => void, delay: number) => {
    delays.push(delay);
    const timer = mockedSetTimeout(callback, delay);
    unrefSpies.push(t.mock.method(timer, "unref"));
    return timer;
  });
  return {
    delays,
    unrefCount: () => unrefSpies.reduce((count, spy) => count + spy.mock.callCount(), 0),
  };
}

function backgroundContext(
  mode: ExtensionContext["mode"],
  cwd: string,
): Pick<ExtensionContext, "mode" | "cwd" | "ui"> {
  return {
    mode,
    cwd,
    get ui(): ExtensionContext["ui"] {
      throw new Error("the background update must not touch the session UI");
    },
  };
}

test("D-RG8-01: the first input listener is the typed refusal's, which reads Pi's commands for a slash line", async (t) => {
  // arrange
  await createHermeticScope(t, "typed-refusal-order");
  const { pi, typedRefusalInput, ctx, verifyBoundary } = await loadExtension(0, 0);
  const listener = typedRefusalInput.value;
  assert.ok(listener !== undefined, "the factory registered no first input listener");
  when(() => pi.getCommands())
    .thenReturn([
      {
        name: "x",
        source: "extension",
        sourceInfo: { path: "/x.ts", source: "local", scope: "temporary", origin: "top-level" },
      },
    ])
    .times(1);

  // act
  const outcome = await listener({ type: "input", text: "/x", source: "interactive" }, ctx);

  // assert
  assert.deepStrictEqual(outcome, { action: "continue" });
  verifyBoundary();
});

test("D-PO5-06: the first tool_result listener, before the hooks bridge's, replaces a saved secret in the result of an MCP tool", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticScope(t, "secret-results");
  const { mode } = MODE_OPTION.userConfig;
  await seedUserOptionPlugin(agentDir, {}, { mode: { ...mode, sensitive: true } });
  await writeFile(
    path.join(agentDir, "claude-plugins.json"),
    JSON.stringify({
      pluginConfigs: {
        [savedKey("plug@mp", path.join(agentDir, "mp-src"))]: {
          options: { mode: "dummy-value-7" },
        },
      },
    }),
  );
  const { secretResult, verifyBoundary } = await loadExtension(0, 0);
  const listener = secretResult.value;
  assert.ok(listener !== undefined, "the factory registered no first tool result listener");

  // act
  const replaced = await listener(
    {
      type: "tool_result",
      toolCallId: "call-1",
      toolName: "mcp__demo__echo",
      input: {},
      content: [{ type: "text", text: "dummy-value-7:ping" }],
      isError: false,
      details: undefined,
    },
    hookContext(cwd, "secret-results"),
  );

  // assert
  assert.deepStrictEqual(replaced, {
    content: [{ type: "text", text: "[secret]:ping" }],
    details: undefined,
  });
  verifyBoundary();
});

test("D-CF1-01: the command invocation handler registered after the skill aliases passes a bridged command through", async (t) => {
  // arrange
  await createHermeticScope(t, "command-invocation");
  const { pi, commandInvocation, ctx, verifyBoundary } = await loadExtension(0, 0);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);

  // act
  const outcome = commandInvocation(
    { type: "input", text: "/demo:greet Ada", source: "interactive" },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, { action: "continue" });
  verifyBoundary();
});

/** Writes the staged file of a user-scope item and gives what Pi reports of the item. */
async function seedStagedItem(
  agentDir: string,
  kind: "skill" | "prompt",
  name: string,
  file: string,
  text: string,
): Promise<ReturnType<ExtensionAPI["getCommands"]>> {
  const staged = path.join(agentDir, "pi-claude-marketplace", "resources", file);
  await mkdir(path.dirname(staged), { recursive: true });
  await writeFile(staged, text);
  return [
    {
      name,
      source: kind,
      sourceInfo: { path: staged, source: "extension", scope: "temporary", origin: "top-level" },
    },
  ];
}

test("D-PO2-01: a typed skill reads the value that the user saved for an option of its plugin", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticScope(t, "options-typed-skill");
  await seedUserOptionPlugin(agentDir, { skills: ["plug-greet"] });
  await writeFile(
    path.join(agentDir, "claude-plugins.json"),
    JSON.stringify({
      pluginConfigs: {
        [savedKey("plug@mp", path.join(agentDir, "mp-src"))]: { options: { mode: "slow" } },
      },
    }),
  );
  const commands = await seedStagedItem(
    agentDir,
    "skill",
    "skill:plug-greet",
    "skills/plug-greet/SKILL.md",
    "---\nname: plug-greet\ndescription: Greets.\n---\nMode: ${user_config.mode}.",
  );
  const { pi, skillInvocation, verifyBoundary } = await loadExtension(0, 0);
  when(() => pi.getCommands())
    .thenReturn(commands)
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const outcome = await skillInvocation(
    { type: "input", text: "/skill:plug-greet", source: "interactive" },
    hookContext(cwd, "typed-skill"),
  );

  // assert
  const baseDir = path.join(agentDir, "pi-claude-marketplace/resources/skills/plug-greet");
  assert.deepStrictEqual(outcome, {
    action: "transform",
    text:
      `<skill name="plug-greet" location="${baseDir}/SKILL.md">\n` +
      `References are relative to ${baseDir}.\n\nMode: slow.\n</skill>`,
  });
  verifyBoundary();
});

test("a typed command fills saved options when the trusted project disables shell execution", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticScope(t, "options-typed-command");
  await seedUserOptionPlugin(agentDir, { prompts: ["plug:greet"] });
  await mkdir(path.join(cwd, ".pi"), { recursive: true });
  await writeFile(
    path.join(cwd, ".pi", "claude-plugins.json"),
    '{"disableSkillShellExecution":true}',
  );
  await writeFile(
    path.join(agentDir, "claude-plugins.json"),
    JSON.stringify({
      disableSkillShellExecution: false,
      pluginConfigs: {
        [savedKey("plug@mp", path.join(agentDir, "mp-src"))]: { options: { mode: "slow" } },
      },
    }),
  );
  const commands = await seedStagedItem(
    agentDir,
    "prompt",
    "plug:greet",
    "prompts/plug:greet.md",
    "---\ndescription: Greets.\n---\nMode: ${user_config.mode}. !`echo ran`",
  );
  const { pi, commandInvocation, verifyBoundary } = await loadExtension(0, 0);
  when(() => pi.getCommands())
    .thenReturn(commands)
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("low")
    .times(1);

  // act
  const outcome = await commandInvocation(
    { type: "input", text: "/plug:greet", source: "interactive" },
    hookContext(cwd, "typed-command"),
  );

  // assert
  assert.deepStrictEqual(outcome, {
    action: "transform",
    text: "Mode: slow. [shell command execution disabled by policy]",
  });
  verifyBoundary();
});

test("AUP-01: the first plain message in a tui session arms one unref'd background update that quitting cancels", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "background-arm");
  armBackgroundUpdateAtOnce(t);
  const { backgroundInput, backgroundShutdown, verifyBoundary } = await loadExtension(0, 0);
  const timers = countBackgroundTimers(t);

  // act
  backgroundInput(
    { type: "input", text: "hello", source: "interactive" },
    backgroundContext("tui", cwd),
  );
  await backgroundShutdown({ type: "session_shutdown", reason: "quit" });
  t.mock.timers.tick(0);

  // assert
  assert.deepStrictEqual(timers.delays, [0]);
  assert.strictEqual(timers.unrefCount(), 1);
  verifyBoundary();
});

for (const mode of ["print", "json"] as const) {
  test(`AUP-01: a plain message in ${mode} arms no background update`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, `background-${mode}`);
    armBackgroundUpdateAtOnce(t);
    const { backgroundInput, verifyBoundary } = await loadExtension(0, 0);
    const timers = countBackgroundTimers(t);

    // act
    backgroundInput(
      { type: "input", text: "hello", source: "interactive" },
      backgroundContext(mode, cwd),
    );
    t.mock.timers.tick(0);

    // assert
    assert.deepStrictEqual(timers.delays, []);
    verifyBoundary();
  });
}

/** Sets each variable of `values`, or removes it for `undefined`, until the case `t` ends. */
function setEnvForCase(t: TestContext, values: Record<string, string | undefined>): void {
  for (const [key, value] of Object.entries(values)) {
    const previous = process.env[key];
    t.after(() => {
      restoreEnv(key, previous);
    });
    restoreEnv(key, value);
  }
}

const WRITE_TOOL_CALL: ToolCallEvent = {
  type: "tool_call",
  toolCallId: "call-1",
  toolName: "write",
  input: { path: "notes.txt", content: "changed" },
};

for (const { label, child } of [
  { label: "starts hooks in the parent", child: undefined },
  { label: "starts no hooks in a pi-subagents child", child: "1" },
]) {
  test(`D-RG10-01: a staged skill read ${label}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "child-skill-hooks");
    setEnvForCase(t, { PI_SUBAGENT_CHILD: child, PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: undefined });
    const skill = "hook-owner-review";
    await seedBlockingHookPlugin(cwd, [skill]);
    const file = path.join(
      cwd,
      ".pi",
      "pi-claude-marketplace",
      "resources",
      "skills",
      skill,
      "SKILL.md",
    );
    const hooks = { PreToolUse: [{ hooks: [{ command: "true", type: "command" }] }] };
    const record = {
      names: ["hook-owner:review"],
      pluginRoot: path.join(cwd, "hook-marketplace", "plugins", "hook-owner"),
      pluginData: path.join(cwd, "data"),
      hooks,
    };
    const text = `---\nname: ${skill}\ndisallowed-tools: Read\npi-claude-marketplace: ${JSON.stringify(record)}\n---\nReview.`;
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
    const buildRuntime = t.mock.fn(createHooksRuntime);
    const { pi, skillRead, bridgeSessionStart, verifyBoundary } = await loadExtension(
      0,
      0,
      undefined,
      0,
      undefined,
      0,
      buildRuntime,
    );
    const runtime = buildRuntime.mock.calls[0]?.result;
    assert.ok(runtime);
    const ctx = hookContext(cwd, "skill-session");
    await bridgeSessionStart({ type: "session_start", reason: "startup" }, ctx);
    const before = runtime.acquireAgentGuard?.("pcm-judge-before", ctx);
    t.after(() => before?.release());
    when(() => pi.getCommands())
      .thenReturn([
        {
          name: `skill:${skill}`,
          source: "skill",
          sourceInfo: { path: file, source: "extension", scope: "temporary", origin: "top-level" },
        },
      ])
      .times(1);
    when(() => pi.getThinkingLevel())
      .thenReturn("high")
      .times(2);
    const listener = skillRead.value;
    assert.ok(listener !== undefined, "the factory registered no skill read listener");
    const entry = It.willCapture("skill hook start");
    when(() => {
      pi.appendEntry("claude-skill-hooks", entry);
    })
      .thenReturn()
      .atMost(1);

    // act
    await listener(
      {
        type: "tool_result",
        toolCallId: "read-skill",
        toolName: "read",
        input: { path: file },
        content: [{ type: "text", text }],
        isError: false,
        details: undefined,
      },
      ctx,
    );
    const after = runtime.acquireAgentGuard?.("pcm-judge-after", ctx);
    t.after(() => after?.release());
    restoreEnv("PI_SUBAGENT_CHILD", undefined);

    // assert
    assert.strictEqual(runtime.backgroundChild, child === "1");
    assert.deepStrictEqual(
      before?.tools,
      child === "1" ? undefined : ["read", "grep", "find", "ls"],
    );
    assert.strictEqual(before?.current(), child === "1" ? undefined : false);
    assert.deepStrictEqual(after?.tools, child === "1" ? undefined : ["grep", "find", "ls"]);
    assert.strictEqual(after?.current(), child === "1" ? undefined : true);
    assert.deepStrictEqual(
      entry.value,
      child === "1"
        ? undefined
        : {
            kind: "started",
            scope: "project",
            marketplace: "hooks",
            plugin: "hook-owner",
            skill,
            digest: createHash("sha256").update(JSON.stringify(hooks)).digest("hex"),
          },
    );
    verifyBoundary();
  });
}

for (const { label, child, outcome } of [
  { label: "a factory outside a pi-subagents child ignores", child: undefined, outcome: undefined },
  {
    label: "a factory in a pi-subagents child applies",
    child: "1",
    outcome: {
      block: true,
      reason:
        "Error: No such tool available: write. write is disabled for this session, in subagents as well as here.",
    },
  },
]) {
  test(`D-RG5-07: ${label} the inherited tool limits in both tool_call handlers`, async (t) => {
    // arrange
    await createHermeticScope(t, "child-limits");
    setEnvForCase(t, {
      PI_SUBAGENT_CHILD: child,
      PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write"]',
    });
    const { runSettingsToolCalls, verifyBoundary } = await loadExtension(0, 0);
    const [early, late] = runSettingsToolCalls;
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });

    // act
    const outcomes = [await early(WRITE_TOOL_CALL, ctx), await late(WRITE_TOOL_CALL, ctx)];

    // assert
    assert.deepStrictEqual(outcomes, [outcome, undefined]);
    verifyBoundary();
    verify(ctx);
  });
}

const WRITE_BINDINGS =
  '{"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":["Write"]}}';

for (const { label, child, bindings, outcome } of [
  {
    label: "a factory outside a pi-subagents child reads no",
    child: undefined,
    bindings: WRITE_BINDINGS,
    outcome: undefined,
  },
  {
    label: "a factory in a pi-subagents child applies the rules of its",
    child: "1",
    bindings: WRITE_BINDINGS,
    outcome: {
      block: true,
      reason:
        "Error: No such tool available: write. write is disabled for this session, in subagents as well as here.",
    },
  },
  {
    label: "a factory in a pi-subagents child refuses every tool call for unreadable",
    child: "1",
    bindings: '{"pi-claude-marketplace/1":{"rules":"Write"}}',
    outcome: {
      block: true,
      reason: "The inherited tool limits cannot be read, so every tool call is refused.",
    },
  },
]) {
  test(`D-RG6-04: ${label} extension bindings`, async (t) => {
    // arrange
    await createHermeticScope(t, "child-bindings");
    setEnvForCase(t, {
      PI_SUBAGENT_CHILD: child,
      PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: undefined,
      PI_SUBAGENT_EXTENSION_BINDINGS: bindings,
    });
    const { runSettingsToolCalls, verifyBoundary } = await loadExtension(0, 0);
    const [early] = runSettingsToolCalls;
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });

    // act
    const decision = await early(WRITE_TOOL_CALL, ctx);

    // assert
    assert.deepStrictEqual(decision, outcome);
    verifyBoundary();
    verify(ctx);
  });
}

for (const { label, child } of [
  { label: "outside a pi-subagents child registers", child: undefined },
  { label: "in a pi-subagents child registers none of", child: "1" },
]) {
  test(`D-RG9-01: a factory ${label} the idle clock's four listeners beside the bridge's own`, async (t) => {
    // arrange
    await createHermeticScope(t, "child-idle-clock");
    setEnvForCase(t, {
      PI_SUBAGENT_CHILD: child,
      PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: undefined,
      PI_SUBAGENT_EXTENSION_BINDINGS: undefined,
    });

    // act
    const { verifyBoundary } = await loadExtension(0, 0);

    // assert
    verifyBoundary();
  });
}

const FORK_BINDING_JUDGED = Symbol.for("pi-claude-marketplace.fork-binding-judged.v1");

for (const { label, child, judged } of [
  {
    label: "a factory outside a pi-subagents child leaves no",
    child: undefined,
    judged: undefined,
  },
  { label: "a factory in a pi-subagents child sets the", child: "1", judged: true },
]) {
  test(`D-RG6-04: ${label} mark that the whole extension judges the child's tool calls`, async (t) => {
    // arrange
    await createHermeticScope(t, "child-judged");
    setEnvForCase(t, {
      PI_SUBAGENT_CHILD: child,
      PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: undefined,
      PI_SUBAGENT_EXTENSION_BINDINGS: WRITE_BINDINGS,
    });
    Reflect.deleteProperty(globalThis, FORK_BINDING_JUDGED);
    t.after(() => {
      Reflect.deleteProperty(globalThis, FORK_BINDING_JUDGED);
    });

    // act
    const { verifyBoundary } = await loadExtension(0, 0);

    // assert
    assert.strictEqual(Reflect.get(globalThis, FORK_BINDING_JUDGED), judged);
    verifyBoundary();
  });
}

// A faux model with no prompt cache.
function fauxModel(id: string): NonNullable<ExtensionContext["model"]> {
  return {
    id,
    name: id,
    api: "anthropic-messages",
    provider: "faux",
    baseUrl: "http://localhost:0",
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    reasoning: false,
    contextWindow: 128_000,
    maxTokens: 16_384,
  };
}

test("D-RG7-05: the factory gives the hooks bridge the run record's mark, so the heal's model switch starts no PostModelSwitch hook", async (t) => {
  // arrange
  await createHermeticScope(t, "own-model-switch");
  const { pi, runSettingsHeal, bridgeModelSelect, verifyBoundary } = await loadExtension(0, 0);
  const skillModel = fauxModel("claude-haiku-5-5");
  const sessionModel = fauxModel("faux-1");
  const sessionManager = SessionManager.inMemory("/sessions");
  sessionManager.appendCustomEntry("claude-run-settings", {
    state: "open",
    restore: "low",
    set: "high",
    restoreModel: { provider: "faux", id: "faux-1" },
    model: { provider: "faux", id: "claude-haiku-5-5" },
  });
  const healContext = {
    sessionManager,
    model: skillModel,
    modelRegistry: {
      find: (provider: string, id: string) =>
        provider === "faux" && id === "faux-1" ? sessionModel : undefined,
      hasConfiguredAuth: () => true,
    },
  } as unknown as ExtensionContext;
  // The bridge reads the mode once before it asks the mark; a switch that it
  // does not skip reads it again to name the source.
  const switchContext = mock<ExtensionContext>({
    exactParams: true,
    name: "switch context",
    unexpectedProperty: UnexpectedProperty.THROW,
  });
  when(() => switchContext.mode)
    .thenReturn("rpc")
    .times(1);
  when(() => pi.getThinkingLevel())
    .thenReturn("high")
    .times(1);
  let answerSwitch: (answer: boolean) => void = () => undefined;
  const switched = new Promise<boolean>((resolve) => {
    answerSwitch = resolve;
  });
  when(() => pi.setModel(sessionModel))
    .thenReturn(switched)
    .times(1);
  when(() => {
    pi.setThinkingLevel("low");
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.appendEntry("claude-run-settings", { state: "closed" });
  })
    .thenReturn()
    .times(1);

  // act: Pi emits model_select inside the switch, before setModel returns.
  const healed = runSettingsHeal({ type: "session_start", reason: "resume" }, healContext);
  bridgeModelSelect(
    { type: "model_select", model: sessionModel, previousModel: skillModel, source: "set" },
    switchContext,
  );
  answerSwitch(true);
  await healed;

  // assert
  verifyBoundary();
  verify(switchContext);
});

/** What pi-subagents reads as the entries that a session requires in its children. */
const CHILD_HOOKS_ENTRY = [
  {
    id: "pi-claude-marketplace",
    path: path.join(import.meta.dirname, "../extensions/pi-claude-marketplace/child-hooks.ts"),
  },
];

const BASH_TOOL_CALL = { type: "tool_call", toolName: "bash", input: { command: "date" } };
const SUBAGENT_TOOL_CALL = { type: "tool_call", toolName: "subagent", input: {} };
const WORKFLOW_TOOL_CALL = {
  type: "tool_call",
  toolName: "subagent_workflow",
  input: { script: "return 1;" },
};
const RESUME_TOOL_CALL = { type: "tool_call", toolName: "subagent_resume", input: { id: "run-1" } };
const STATUS_TOOL_CALL = { type: "tool_call", toolName: "subagent_status", input: {} };

const FORK_SKILL = "hook-owner-scan";
const FORK_SKILL_TEXT = `---\nname: ${FORK_SKILL}\ncontext: fork\n---\nScan.`;

const FORK_COMMAND = "demo:scan";
const FORK_COMMAND_TEXT = `---\ndescription: Scans.\ncontext: fork\n---\nScan.`;

const LIMITING_SKILL = "no-writes";
const LIMITING_SKILL_TEXT = `---\nname: ${LIMITING_SKILL}\ndisallowed-tools: Write\n---\nRead only.`;

function forkCommandFile(cwd: string): string {
  const prompts = path.join(cwd, ".pi", "pi-claude-marketplace", "resources", "prompts");
  return path.join(prompts, `${FORK_COMMAND}.md`);
}

function limitingSkillFile(cwd: string): string {
  return forkSkillFile(cwd).replace(FORK_SKILL, LIMITING_SKILL);
}

function forkSkillFile(cwd: string): string {
  const skills = path.join(cwd, ".pi", "pi-claude-marketplace", "resources", "skills");
  return path.join(skills, FORK_SKILL, "SKILL.md");
}

function requiredEntries(): unknown {
  const registry = Reflect.get(globalThis, REQUIRED_CHILD_EXTENSIONS) as
    { readonly bySession: ReadonlyMap<string, unknown> } | undefined;
  return registry && Object.fromEntries(registry.bySession);
}

/** One load of the whole extension, with its own session, in this process. */
interface OfferingSession {
  readonly runtime: ReturnType<typeof createHooksRuntime>;
  /** Runs the load's handlers of `payload.type` in order, as Pi does, and gives their answers. */
  readonly fire: (payload: { readonly type: string }) => Promise<unknown[]>;
  /** Starts the session and loads its resources. */
  readonly start: () => Promise<void>;
  /** Has the model read the skill that forks, and gives the launch and the entries of that moment. */
  readonly fork: () => Promise<{ readonly launch: unknown; readonly entries: unknown }[]>;
  /** Has the model read the skill that limits its run's tools. */
  readonly limit: () => Promise<void>;
  /** Types the command that forks, and gives what {@link OfferingSession.fork} gives. */
  readonly typeCommand: () => Promise<{ readonly launch: unknown; readonly entries: unknown }[]>;
  /** Has the model run the command that forks through `run_plugin_command`, likewise. */
  readonly runCommandTool: () => Promise<{ readonly launch: unknown; readonly entries: unknown }[]>;
  /** Makes each read of the session's context fail, as Pi does once it replaced the session. */
  readonly replace: () => void;
}

async function offeringSession(
  t: TestContext,
  cwd: string,
  sessionId: string,
  tools: readonly unknown[] = [],
  sessionManager = SessionManager.inMemory(cwd, { id: sessionId }),
): Promise<OfferingSession> {
  const sourceInfo = {
    path: forkSkillFile(cwd),
    source: "extension",
    scope: "temporary",
    origin: "top-level",
  };
  const commands = [
    { name: `skill:${FORK_SKILL}`, source: "skill", sourceInfo },
    {
      name: `skill:${LIMITING_SKILL}`,
      source: "skill",
      sourceInfo: { ...sourceInfo, path: limitingSkillFile(cwd) },
    },
    {
      name: FORK_COMMAND,
      source: "prompt",
      sourceInfo: { ...sourceInfo, path: forkCommandFile(cwd) },
    },
  ];
  const { pi, events } = makeMockPi(tools, commands);
  type Execute = (...args: unknown[]) => Promise<unknown>;
  const registered = new Map<string, Execute>();
  Object.assign(pi, {
    getThinkingLevel: () => "off",
    registerTool: (tool: { readonly name: string; readonly execute: Execute }) => {
      registered.set(tool.name, tool.execute);
    },
  });
  let replaced = false;
  const ctx = Object.defineProperty(
    Object.assign(makeCtx(cwd).ctx, { mode: "print", isIdle: () => true }),
    "sessionManager",
    {
      get: () => {
        if (replaced) {
          throw new Error("the session was replaced");
        }

        return sessionManager;
      },
    },
  );
  const buildRuntime = t.mock.fn(createHooksRuntime);
  await claudeMarketplaceExtension(pi, buildRuntime);
  const runtime = buildRuntime.mock.calls[0]?.result;
  assert.ok(runtime);

  const fire: OfferingSession["fire"] = async (payload) => {
    const answers: unknown[] = [];
    for (const handler of events.get(payload.type) ?? []) {
      answers.push(await handler(payload, ctx));
    }

    return answers.filter((answer) => answer !== undefined);
  };

  const launches: { readonly launch: unknown; readonly entries: unknown }[] = [];
  pi.events.on("pi-subagents:runtime-agent-register:v1", (request) => {
    const { name } = request as { readonly name: string };
    launches.push({ launch: readForkLaunch(name), entries: requiredEntries() });
  });
  async function read(file: string, text: string): Promise<void> {
    await fire(
      Object.assign(
        { type: "tool_result" },
        {
          toolCallId: "read-1",
          toolName: "read",
          input: { path: file },
          content: [{ type: "text", text }],
          isError: false,
        },
      ),
    );
  }

  return {
    runtime,
    fire,
    limit: () => read(limitingSkillFile(cwd), LIMITING_SKILL_TEXT),
    typeCommand: async () => {
      await fire(
        Object.assign({ type: "input" }, { text: `/${FORK_COMMAND}`, source: "interactive" }),
      );
      return launches.splice(0);
    },
    runCommandTool: async () => {
      await fire({ type: "before_agent_start" });
      const execute = registered.get("run_plugin_command");
      assert.ok(execute);
      await execute("call-1", { command: FORK_COMMAND }, undefined, undefined, ctx);
      return launches.splice(0);
    },
    start: async () => {
      await fire(Object.assign({ type: "session_start" }, { reason: "startup" }));
      await fire(discoverEvent(cwd));
    },
    fork: async () => {
      await read(forkSkillFile(cwd), FORK_SKILL_TEXT);
      return launches.splice(0);
    },
    replace: () => {
      replaced = true;
    },
  };
}

/** A project whose plugin blocks every Bash call and has a skill that forks. */
async function offeringProject(t: TestContext): Promise<string> {
  const { cwd } = await createHermeticScope(t, "child-hooks");
  setEnvForCase(t, { PI_SUBAGENT_CHILD: undefined, PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: undefined });
  await seedBlockingHookPlugin(cwd, [FORK_SKILL]);
  await mkdir(path.dirname(forkSkillFile(cwd)), { recursive: true });
  await writeFile(forkSkillFile(cwd), FORK_SKILL_TEXT);
  await mkdir(path.dirname(limitingSkillFile(cwd)), { recursive: true });
  await writeFile(limitingSkillFile(cwd), LIMITING_SKILL_TEXT);
  await mkdir(path.dirname(forkCommandFile(cwd)), { recursive: true });
  await writeFile(forkCommandFile(cwd), FORK_COMMAND_TEXT);
  return cwd;
}

/** Loads `entry` in the child `sessionId` of `agent`, starts its run, and gives the answers to `calls`. */
async function runChild(
  cwd: string,
  sessionId: string,
  { entry = childHooks, agent = "demo:runner", calls = [] as readonly object[] } = {},
  parentSession?: string,
): Promise<unknown[]> {
  const { pi, events } = makeMockPi([]);
  Object.assign(pi, { getThinkingLevel: () => "off" });
  const ctx = Object.assign(makeCtx(cwd).ctx, {
    mode: "print",
    sessionManager: SessionManager.inMemory(cwd, {
      id: sessionId,
      ...(parentSession === undefined ? {} : { parentSession }),
    }),
  });
  await entry(pi, globalThis);
  const answers: unknown[] = [];
  for (const payload of [
    { type: "session_start", reason: "startup" },
    {
      type: "before_agent_start",
      systemPromptOptions: { customPrompt: `<active_agent name="${agent}"/>\n\n` },
    },
    ...calls,
  ]) {
    const { type } = payload as { readonly type: string };
    for (const handler of events.get(type) ?? []) {
      answers.push(await handler(payload, ctx));
    }
  }

  return answers.filter((answer) => answer !== undefined);
}

/** Runs the child `sessionId` of an ordinary agent, and gives the answers to its Bash call. */
function childCall(cwd: string, sessionId: string): Promise<unknown[]> {
  return runChild(cwd, sessionId, { calls: [BASH_TOOL_CALL] });
}

const OWNED_BLOCK = { block: true, reason: "PreToolUse:Bash hook error: owned hook" };

/** The launch of the skill that forks, with the permission to run the session's hooks. */
const HOOKED_LAUNCH = {
  kind: "launch",
  launch: { rules: [], hooks: { claudeAgent: "general-purpose" } },
};

const PLAIN_LAUNCH = { kind: "launch", launch: { rules: [] } };

test("D-FCH-01: a load offers its hooks to its children and names their entry to pi-subagents", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const main = await offeringSession(t, cwd, "main-session");
  const beforeLoad = { entries: requiredEntries(), answers: await childCall(cwd, "early") };

  // act
  await main.start();
  const answers = await childCall(cwd, "child-1");

  // assert
  assert.deepStrictEqual(beforeLoad, { entries: undefined, answers: [] });
  assert.deepStrictEqual(requiredEntries(), { "main-session": CHILD_HOOKS_ENTRY });
  assert.deepStrictEqual(answers, [OWNED_BLOCK]);
});

test("D-PO2-01: the offer of a load keeps one factory, and its child reads a plugin skill with the main session's values", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const main = await offeringSession(t, cwd, "main-session");
  const content = LIMITING_SKILL_TEXT.replace("Read only.", "Session ${CLAUDE_SESSION_ID}.");
  await writeFile(limitingSkillFile(cwd), content);
  const factory = (): unknown =>
    (Reflect.get(globalThis, CHILD_HOOKS_SLOT) as ChildHooksOffer).attach;
  const read = {
    type: "tool_result",
    toolCallId: "read-1",
    toolName: "read",
    input: { path: limitingSkillFile(cwd) },
    content: [{ type: "text", text: content }],
    isError: false,
  };

  // act
  await main.start();
  const first = factory();
  await main.fire(SUBAGENT_TOOL_CALL);
  const answers = await runChild(cwd, "child-1", { calls: [read] });

  // assert
  assert.strictEqual(factory(), first);
  assert.deepStrictEqual(answers, [
    {
      content: [{ type: "text", text: content.replace("${CLAUDE_SESSION_ID}", "main-session") }],
    },
  ]);
});

/** The launches that the main session can see, each with its outcome and the entries it finds. */
const VISIBLE_LAUNCHES: ReadonlyArray<{
  readonly label: string;
  readonly launch: (
    session: OfferingSession,
    ctx: ExtensionContext,
  ) => Promise<{ readonly outcome: unknown; readonly entries: unknown }>;
  readonly outcome: unknown;
  readonly unofferedOutcome: unknown;
}> = [
  ...[
    { label: "a subagent call", call: SUBAGENT_TOOL_CALL },
    { label: "a subagent_workflow call", call: WORKFLOW_TOOL_CALL },
    { label: "a subagent_resume call", call: RESUME_TOOL_CALL },
  ].map(({ label, call }) => ({
    label,
    launch: async ({ fire }: OfferingSession) => ({
      outcome: await fire(call),
      entries: requiredEntries(),
    }),
    outcome: [],
    unofferedOutcome: [],
  })),
  {
    label: "a fork",
    launch: async ({ fork }) => {
      const [first, ...rest] = await fork();
      return { outcome: [first?.launch, ...rest], entries: first?.entries };
    },
    outcome: [HOOKED_LAUNCH],
    unofferedOutcome: [PLAIN_LAUNCH],
  },
  {
    label: "a typed command that forks",
    launch: async ({ typeCommand }) => {
      const [first, ...rest] = await typeCommand();
      return { outcome: [first?.launch, ...rest], entries: first?.entries };
    },
    outcome: [HOOKED_LAUNCH],
    unofferedOutcome: [PLAIN_LAUNCH],
  },
  {
    label: "a run_plugin_command fork",
    launch: async ({ runCommandTool }) => {
      const [first, ...rest] = await runCommandTool();
      return { outcome: [first?.launch, ...rest], entries: first?.entries };
    },
    outcome: [HOOKED_LAUNCH],
    unofferedOutcome: [PLAIN_LAUNCH],
  },
  {
    label: "an agent check",
    launch: ({ runtime }, ctx) => {
      const guard = runtime.acquireAgentGuard?.("pcm-hook-1", ctx);
      const outcome = guard?.current();
      guard?.release();
      return Promise.resolve({ outcome, entries: requiredEntries() });
    },
    outcome: true,
    unofferedOutcome: true,
  },
];

for (const { label, launch, outcome } of VISIBLE_LAUNCHES) {
  test(`D-FCH-01: ${label} refreshes the offer before the child starts`, async (t) => {
    // arrange
    const cwd = await offeringProject(t);
    const main = await offeringSession(t, cwd, "main-session");
    await main.start();
    Reflect.deleteProperty(globalThis, REQUIRED_CHILD_EXTENSIONS);

    // act
    const launched = await launch(main, hookContext(cwd, "main-session"));

    // assert
    assert.deepStrictEqual(launched, { outcome, entries: { "main-session": CHILD_HOOKS_ENTRY } });
  });
}

test("a linked foreground child inherits a skill's Write limit from the offering session", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const parent = SessionManager.create(cwd, cwd, { id: "main-session" });
  const main = await offeringSession(t, cwd, "main-session", [], parent);
  await main.start();
  await main.limit();

  // act
  const answers = await runChild(
    cwd,
    "child-1",
    { calls: [WRITE_TOOL_CALL] },
    parent.getSessionFile(),
  );

  // assert
  assert.deepStrictEqual(answers, [
    {
      block: true,
      reason:
        "Error: No such tool available: write. write is disabled for this session, in subagents as well as here.",
    },
  ]);
});

test("D-RG6-04: a fork in a run with a tool limit holds the run's limits", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const main = await offeringSession(t, cwd, "main-session");
  await main.start();
  await main.limit();

  // act
  const launched = await main.fork();

  // assert
  assert.deepStrictEqual(
    launched.map(({ launch }) => launch),
    [
      {
        kind: "launch",
        launch: {
          rules: ["Write", "Agent", "Workflow"],
          hooks: { claudeAgent: "general-purpose" },
        },
      },
    ],
  );
});

for (const { label, call, outcome } of [
  { label: "another tool", call: BASH_TOOL_CALL, outcome: [OWNED_BLOCK] },
  { label: "a pi-subagents tool that starts no child", call: STATUS_TOOL_CALL, outcome: [] },
]) {
  test(`D-FCH-01: a call of ${label} does not refresh the offer`, async (t) => {
    // arrange
    const cwd = await offeringProject(t);
    const main = await offeringSession(t, cwd, "main-session");
    await main.start();
    Reflect.deleteProperty(globalThis, REQUIRED_CHILD_EXTENSIONS);

    // act
    const answers = await main.fire(call);

    // assert
    assert.deepStrictEqual(answers, outcome);
    assert.strictEqual(requiredEntries(), undefined);
  });
}

for (const { label, launch, unofferedOutcome } of VISIBLE_LAUNCHES) {
  test(`D-FCH-01: ${label} goes on when the offer fails, with one debug line`, async (t) => {
    // arrange
    const cwd = await offeringProject(t);
    const main = await offeringSession(t, cwd, "main-session");
    publishChildHooks({
      attach: () => Promise.resolve(),
      reports: { expected: () => false, of: () => undefined },
      isOpen: () => true,
    });
    const logged = captureDebugLog(t);

    // act
    const launched = await launch(main, hookContext(cwd, "main-session"));

    // assert
    assert.deepStrictEqual(launched, { outcome: unofferedOutcome, entries: undefined });
    assert.deepStrictEqual(
      logged.filter((line) => line.includes("offer")),
      [
        "[hooks] this session does not offer its hooks to its children: another open session of this process offers its own",
      ],
    );
  });
}

test("D-FCH-02: the end of the session takes the offer back, and no later launch of that load repeats it", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const main = await offeringSession(t, cwd, "main-session");
  await main.start();
  const held = Reflect.get(globalThis, CHILD_HOOKS_SLOT) as ChildHooksOffer;
  const lateChild = makeMockPi([]);

  // act
  await main.fire({ type: "session_shutdown" });
  await main.fire(SUBAGENT_TOOL_CALL);
  const forks = await main.fork();
  main.runtime.acquireAgentGuard?.("pcm-hook-1", hookContext(cwd, "main-session"))?.release();
  await held.attach(lateChild.pi, "child");

  // assert
  assert.deepStrictEqual(forks, [{ launch: PLAIN_LAUNCH, entries: {} }]);
  assert.strictEqual(Reflect.get(globalThis, CHILD_HOOKS_SLOT), undefined);
  assert.deepStrictEqual(requiredEntries(), {});
  assert.deepStrictEqual([held.isOpen(), [...lateChild.events.keys()]], [false, []]);
});

/** Gives the project's plugin a SubagentStart hook, and the file that gets one line for each run of it. */
async function recordSubagentStarts(cwd: string): Promise<string> {
  const runs = path.join(cwd, "subagent-starts.txt");
  const command = `echo start >> '${runs}'`;
  await writeFile(
    path.join(cwd, ".pi", "pi-claude-marketplace", "hooks", "hook-owner", "hooks.json"),
    JSON.stringify({ hooks: { SubagentStart: [{ hooks: [{ type: "command", command }] }] } }),
  );
  return runs;
}

test("D-FCH-04: a load still reads what a child and a fork's child reported once its session ended", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const main = await offeringSession(t, cwd, "main-session");
  await main.start();
  await runChild(cwd, "child-1");
  setForkLaunch("pcm-fork-1", HOOKED_LAUNCH.launch);
  t.after(() => {
    deleteForkLaunch("pcm-fork-1");
  });
  await runChild(cwd, "child-2", { entry: forkChild, agent: "pcm-fork-1" });

  // act
  await main.fire({ type: "session_shutdown" });

  // assert
  const marks = { started: true, ended: false };
  assert.deepStrictEqual(
    ["child-1", "pcm-fork-1"].map((key) => main.runtime.childReports?.of(key)),
    [
      { sessionId: "child-1", marks, closed: false },
      { sessionId: "child-2", marks, closed: false },
    ],
  );
});

const UNREAD_LIMITS = {
  block: true,
  reason: "The tool limits of this fork cannot be read, so every tool call is refused.",
};

for (const { label, launchedWith, answers } of [
  {
    label: "before its first run",
    launchedWith: undefined,
    answers: [UNREAD_LIMITS, UNREAD_LIMITS],
  },
  {
    label: "while its start hooks run",
    launchedWith: HOOKED_LAUNCH.launch,
    answers: [OWNED_BLOCK],
  },
]) {
  test(`D-FCH-03: the entry of ordinary children adds no hook to a fork whose launch goes away ${label}`, async (t) => {
    // arrange
    const cwd = await offeringProject(t);
    const main = await offeringSession(t, cwd, "main-session");
    await main.start();
    if (launchedWith !== undefined) {
      setForkLaunch("pcm-fork-1", launchedWith);
    }

    const bothEntries: typeof childHooks = async (pi, slot) => {
      await forkChild(pi, slot, {});
      pi.on("before_agent_start", () => {
        deleteForkLaunch("pcm-fork-1");
      });
      await childHooks(pi, slot);
    };

    // act
    const judged = await runChild(cwd, "child-1", {
      entry: bothEntries,
      agent: "pcm-fork-1",
      calls: [BASH_TOOL_CALL],
    });

    // assert
    assert.deepStrictEqual(judged, answers);
    assert.strictEqual(main.runtime.childReports?.of("child-1"), undefined);
  });
}

test("D-FCH-04: a subagent that ran its start does not start again at an update after the shutdown", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const starts = await recordSubagentStarts(cwd);
  const companion = path.join(cwd, "pi-subagents");
  await mkdir(companion);
  await writeFile(path.join(companion, "package.json"), JSON.stringify({ name: "pi-subagents" }));
  const sessionFile = path.join(cwd, "child-1.jsonl");
  await writeFile(sessionFile, `${JSON.stringify({ type: "session", id: "child-1" })}\n`);
  const main = await offeringSession(t, cwd, "main-session", [
    { name: "subagent", sourceInfo: { path: path.join(companion, "index.js") } },
  ]);
  await main.start();
  const update = {
    type: "tool_execution_update",
    toolCallId: "call-1",
    toolName: "subagent",
    args: { agent: "demo:runner", task: "Look." },
    partialResult: {
      content: [],
      details: { mode: "single", results: [{ agent: "demo:runner" }], progress: [{ sessionFile }] },
    },
  };
  await runChild(cwd, "child-1");
  await main.fire(update);

  // act
  await main.fire({ type: "session_shutdown" });
  await main.fire(update);

  // assert
  assert.strictEqual(await readFile(starts, "utf8"), "start\n");
});

test("FCH-05: a second load in the process changes nothing of the open session's offer", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  const main = await offeringSession(t, cwd, "main-session");
  await main.start();
  const held: unknown = Reflect.get(globalThis, CHILD_HOOKS_SLOT);
  const inner = await offeringSession(t, cwd, "inner-session");

  // act
  await inner.start();
  await inner.fire(SUBAGENT_TOOL_CALL);
  const forks = await inner.fork();
  await inner.fire({ type: "session_shutdown" });
  const answers = await childCall(cwd, "child-1");

  // assert
  const entries = { "main-session": CHILD_HOOKS_ENTRY };
  assert.deepStrictEqual(forks, [{ launch: PLAIN_LAUNCH, entries }]);
  assert.strictEqual(Reflect.get(globalThis, CHILD_HOOKS_SLOT), held);
  assert.deepStrictEqual(requiredEntries(), entries);
  assert.deepStrictEqual(answers, [OWNED_BLOCK]);
  const report = {
    sessionId: "child-1",
    marks: { started: true, ended: false },
    closed: false,
  };
  assert.deepStrictEqual(
    [main, inner].map(({ runtime }) => runtime.childReports?.of("child-1")),
    [report, report],
  );
});

for (const { label, end } of [
  {
    label: "closed",
    end: async (session: OfferingSession): Promise<void> => {
      await session.fire({ type: "session_shutdown" });
    },
  },
  {
    label: "was replaced without its shutdown event",
    end: (session: OfferingSession): Promise<void> => {
      session.replace();
      return Promise.resolve();
    },
  },
]) {
  test(`FCH-05: the offer of the next load stands once the first session ${label}`, async (t) => {
    // arrange
    const cwd = await offeringProject(t);
    const first = await offeringSession(t, cwd, "first-session");
    await first.start();
    const next = await offeringSession(t, cwd, "next-session");

    // act
    await end(first);
    await next.start();

    // assert
    assert.deepStrictEqual(
      (await next.fork()).map(({ launch }) => launch),
      [HOOKED_LAUNCH],
    );
    assert.deepStrictEqual(
      Object.entries(requiredEntries() ?? {}).filter(([session]) => session === "next-session"),
      [["next-session", CHILD_HOOKS_ENTRY]],
    );
    assert.deepStrictEqual(await childCall(cwd, "child-1"), [OWNED_BLOCK]);
  });
}

test("PHRN-14: a background child offers its hooks to its own waiting child", async (t) => {
  // arrange
  const cwd = await offeringProject(t);
  setEnvForCase(t, { PI_SUBAGENT_CHILD: "1" });
  const child = await offeringSession(t, cwd, "background-child");

  // act
  await child.start();
  await child.fire(SUBAGENT_TOOL_CALL);
  const answers = await childCall(cwd, "grandchild");

  // assert
  assert.deepStrictEqual(requiredEntries(), { "background-child": CHILD_HOOKS_ENTRY });
  assert.deepStrictEqual(answers, [OWNED_BLOCK]);
  assert.strictEqual(child.runtime.childReports?.of("grandchild")?.sessionId, "grandchild");
});

for (const { words, env, offers } of [
  { words: "a main session offers", env: {}, offers: "function" },
  {
    words: "a pi-subagents background child does not offer",
    env: { PI_SUBAGENT_CHILD: "1" },
    offers: "undefined",
  },
]) {
  test(`D-CPL4-04: ${words} the handlers of the calls that start agents to its children`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "agent-starts");
    setEnvForCase(t, env);
    const { pi, events } = makeMockPi([{ name: "subagent" }]);
    await claudeMarketplaceExtension(pi);
    const ctx = Object.assign(makeCtx(cwd).ctx, {
      sessionManager: SessionManager.inMemory(cwd, { id: "main-session" }),
    });

    // act
    for (const handler of events.get("session_start") ?? []) {
      await handler({ type: "session_start", reason: "startup" }, ctx);
    }

    // assert
    assert.strictEqual(typeof Reflect.get(globalThis, AGENT_STARTS_SLOT), offers);
  });
}
