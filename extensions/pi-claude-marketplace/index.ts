import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

import {
  createChildHooks,
  createHooksHydration,
  createForkHookObserver,
  createHooksRouting,
  createHooksRuntime,
  idleNotificationDelayMs,
  readHooksJson,
  startUnrefIdleTimer,
} from "./bridges/hooks/index.ts";
import { createHookToolView } from "./bridges/hooks/mcp-tool-view.ts";
import {
  createAgentModelNotice,
  registerAgentDiscovery,
  registerAgentStarts,
  registerBackgroundAgentStarts,
} from "./edge/agent-model.ts";
import { registerAgentNames } from "./edge/agent-names.ts";
import { registerAgentRuntime } from "./edge/agent-runtime.ts";
import { registerChildToolLimits } from "./edge/child-tool-limits.ts";
import { registerCommandInvocation } from "./edge/command-invocation.ts";
import { commandToolPorts, registerCommandTool } from "./edge/command-tool.ts";
import { registerForkOutput } from "./edge/fork-output.ts";
import { registerClaudeMarketplaceTools, registerClaudePluginCommand } from "./edge/register.ts";
import { registerRunSettings, registerRunSettingsEarly } from "./edge/run-settings.ts";
import { registerSecretResults } from "./edge/secret-results.ts";
import { registerSessionEvents } from "./edge/session-events.ts";
import { registerSkillAliases } from "./edge/skill-aliases.ts";
import { registerSkillHookSession } from "./edge/skill-hooks.ts";
import {
  attachWithReadFill,
  defaultSkillReadPorts,
  registerSkillReadFill,
  skillReadFillPorts,
} from "./edge/skill-read.ts";
import { registerTypedRefusal } from "./edge/typed-refusal.ts";
import { localPluginAgent } from "./orchestrators/agent-models/agent-start.ts";
import { invokeStagedCommand } from "./orchestrators/command-invocation.ts";
import { createContentStartDependencies } from "./orchestrators/content-fill.ts";
import { createContentOptions } from "./orchestrators/content-options.ts";
import { aggregateDiscoveredResources } from "./orchestrators/discover.ts";
import {
  isForkChild,
  markForkBindingJudged,
  readForkBinding,
  readForkLaunch,
  withForkRules,
} from "./orchestrators/fork/fork-launch.ts";
import { createAgentGuard } from "./orchestrators/fork/hook-guard.ts";
import { createForkRunner } from "./orchestrators/fork/run-fork.ts";
import { createBackgroundGate } from "./orchestrators/marketplace/background-gate.ts";
import { createBackgroundPass } from "./orchestrators/marketplace/background-pass.ts";
import { createBackgroundUpdate } from "./orchestrators/marketplace/background-update.ts";
import {
  DEFAULT_GIT_OPS,
  defaultPluginTransportContext,
  runWithGitAbortSignal,
} from "./orchestrators/marketplace/shared.ts";
import { updateMarketplace } from "./orchestrators/marketplace/update.ts";
import { agentGrantsAfterLoad, agentGrantsStep } from "./orchestrators/mcp/agent-grants-step.ts";
import {
  builtinRegistrationStep,
  resyncBuiltinRegistrations,
} from "./orchestrators/mcp/builtin-registration-step.ts";
import { readHookMcpOrigins } from "./orchestrators/mcp/hook-origins.ts";
import { recordedMcpServerNames } from "./orchestrators/mcp/recorded-servers.ts";
import { createRuntimeServers } from "./orchestrators/mcp/runtime-servers.ts";
import { createMcpSessionMaterializer } from "./orchestrators/mcp/session-materialize.ts";
import { createOptionSync } from "./orchestrators/option-sync.ts";
import { watchHookNames } from "./orchestrators/plugin/hook-names.ts";
import { createUpdateOperations } from "./orchestrators/plugin/operations.ts";
import { composePackageInstallAbortScope } from "./orchestrators/plugin/package-install.ts";
import { createPluginOptionVariables } from "./orchestrators/plugin-options.ts";
import { recomputePluginPath } from "./orchestrators/plugin-path.ts";
import {
  createApplyReconcile,
  createRebuildScopePass,
  createScopeDependencyInstall,
  reportApplyPasses,
} from "./orchestrators/reconcile/apply.ts";
import { createLoadReconcile } from "./orchestrators/reconcile/load.ts";
import { createResetScopes } from "./orchestrators/reset/reset.ts";
import { sweepScope } from "./orchestrators/reset/sweep.ts";
import { readChildLimits } from "./orchestrators/run-settings/child-limits.ts";
import { createRunRecord } from "./orchestrators/run-settings/run-record.ts";
import { agentStart } from "./orchestrators/run-settings/start-limits.ts";
import { createToolLimitJudge } from "./orchestrators/run-settings/tool-limits.ts";
import { projectScopeLoads, scopeRootsProbe } from "./orchestrators/scope-roots.ts";
import { createSecretValues } from "./orchestrators/secret-values.ts";
import { createPluginNamesCache, loadPluginNames } from "./orchestrators/skill-alias-state.ts";
import { createSkillHookSession, NO_SKILL_HOOK_STARTER } from "./orchestrators/skill-hooks.ts";
import { invokeBridgedSkill, stagedSkillName } from "./orchestrators/skill-invocation.ts";
import {
  createTypedExpansionResolver,
  createTypedRefusalResolver,
} from "./orchestrators/typed-expansion.ts";
import { locationsFor } from "./persistence/locations.ts";
import { readSavedOptions } from "./persistence/saved-options.ts";
import { loadSecretsFile } from "./persistence/secrets-io.ts";
import { loadState } from "./persistence/state-io.ts";
import { workflowDirsRelation } from "./persistence/workflow-dirs.ts";
import { createBuiltinMcpStatusReader } from "./platform/mcp-builtin-status.ts";
import { createMcpStatusTracker } from "./platform/mcp-status.ts";
import { createRequiredChildExtension } from "./platform/required-child-extensions.ts";
import { createSubagentBus } from "./platform/subagent-bus.ts";
import { isSubagentChild } from "./platform/subagent-child.ts";
import {
  offeredReports,
  publishChildHooks,
  withdrawChildHooks,
} from "./shared/child-hooks-slot.ts";
import { createCompletionCache } from "./shared/completion-cache.ts";
import { hookDebugLog } from "./shared/debug-log.ts";
import { errorMessage } from "./shared/errors.ts";
import { notifyPluginPathSkipped, notifyReconcileAborted } from "./shared/notification-dispatch.ts";
import { openNotificationRun, requireNotificationMode } from "./shared/notification-run.ts";
import { createOwnModelSwitches } from "./shared/own-model-switch.ts";
import { applyMcpAdapterEnv, applySessionEnv } from "./shared/session-env.ts";

import type { MainSession, SkillReadFillPorts } from "./edge/skill-read.ts";
import type { ForkBinding } from "./orchestrators/fork/fork-launch.ts";
import type { ForkRunner } from "./orchestrators/fork/run-fork.ts";
import type { AgentGrantsNotice } from "./orchestrators/mcp/agent-grants-step.ts";
import type { ScopeRootsRelation } from "./orchestrators/scope-roots.ts";
import type { DirectoryRelation } from "./platform/directory-identity.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ResourcesDiscoverEvent,
  ResourcesDiscoverResult,
} from "./platform/pi-api.ts";
import type { ChildHooksOffer, OfferedReports } from "./shared/child-hooks-slot.ts";

// D-PG6-07 / MREC-01: the hooks bridge names a record's MCP servers through
// the one reader of its stored servers. D-PO1-03: it takes the option values
// that the user saved from their one reader.
const HOOKS_HYDRATION = {
  stagedSkillName,
  loadState,
  readHooksJson,
  readHookMcpOrigins,
  readMcpServerNames: recordedMcpServerNames,
  readSavedOptions,
};

/** D-FCH-01, D-FCH-02: one load's offer of its hooks to the children that run in Pi's process. */
interface ChildHooksOffering {
  /** Offers the hooks for the session of `ctx`, or refreshes the offer. It never throws. */
  readonly offer: (ctx: ExtensionContext) => void;
  /** `launch`, with the offer in front of each call. */
  readonly offeredFirst: <S, R>(
    launch: (subject: S, ctx: ExtensionContext) => R,
  ) => (subject: S, ctx: ExtensionContext) => R;
  /** Whether this load's own offer stands. */
  readonly stands: () => boolean;
  /** What the children of this load did themselves, and those of the load that holds the offer. */
  readonly reports: OfferedReports;
  /** Ends all offers of this load. */
  readonly withdraw: () => void;
}

/**
 * D-FCH-01, D-FCH-02: puts this load's hooks bridge where a child in Pi's
 * process finds it, and names the entry that finds it to pi-subagents.
 * `held` gives the hooks that this load holds, with their option values.
 * D-PO2-01: the offer also carries `readFill`, so a skill that such a child
 * reads shows its variables and option values.
 */
function createChildHooksOffering(
  pi: ExtensionAPI,
  held: Parameters<typeof createChildHooks>[0]["held"],
  readFill: SkillReadFillPorts,
  openLimits: (() => readonly string[]) | undefined,
): ChildHooksOffering {
  const entry = createRequiredChildExtension({
    id: "pi-claude-marketplace",
    path: fileURLToPath(new URL("./child-hooks.ts", import.meta.url)),
  });
  let session: MainSession | undefined;
  let withdrawn = false;

  // A context throws once Pi replaced or disposed of its session.
  function host(): MainSession | undefined {
    try {
      session?.ctx.sessionManager.getSessionId();
      return session;
    } catch {
      return undefined;
    }
  }

  function stands(): boolean {
    return host() !== undefined;
  }

  const children = createChildHooks({
    hydration: HOOKS_HYDRATION,
    host,
    expected: entry.registered,
    guardFor: openLimits && ((extraLimits) => createAgentGuard(openLimits, { extraLimits })),
    held,
    readLaunch: readForkLaunch,
    isFork: isForkChild,
  });
  // The slot tells the loads apart by `attach`, so it is one function per load.
  const attach = attachWithReadFill(children.attach, host, readFill);
  const own: ChildHooksOffer = {
    attach: async (api, lane) => {
      const session = host();
      if (session === undefined) {
        return;
      }

      registerAgentRuntime(api, { lane, projectTrusted: session.ctx.isProjectTrusted() });
      const registerLast =
        lane === "child"
          ? registerChildToolLimits(api, session.ctx, openLimits?.() ?? [])
          : undefined;
      try {
        await attach(api, lane);
      } finally {
        registerLast?.();
      }
    },
    reports: children.reports,
    isOpen: stands,
  };
  const offered = offeredReports();

  // Pi loads the extension again for each session, so a late offer of an
  // ended load would take the place of the new one's. Pi blocks a tool call
  // whose handler throws, so a failure leaves only a debug line.
  function offer(ctx: ExtensionContext): void {
    if (withdrawn) {
      return;
    }

    try {
      const sessionId = ctx.sessionManager.getSessionId();
      if (!publishChildHooks(own)) {
        throw new Error("another open session of this process offers its own");
      }

      session = { pi, ctx };
      entry.refresh(sessionId);
    } catch (error: unknown) {
      hookDebugLog(`this session does not offer its hooks to its children: ${errorMessage(error)}`);
    }
  }

  return {
    offer,
    offeredFirst: (launch) => (subject, ctx) => {
      offer(ctx);
      return launch(subject, ctx);
    },
    stands,
    // D-FCH-04: a load inside a child has its offer refused, so the children
    // that it starts report to the main session. A load's own reports answer
    // first, because pi-subagents can still show a child or end a fork after
    // the withdrawal, and the child's start would run again.
    reports: {
      expected: offered.expected,
      of: (key) => children.reports.of(key) ?? offered.of(key),
    },
    withdraw: () => {
      withdrawn = true;
      session = undefined;
      withdrawChildHooks(own);
      entry.withdraw();
    },
  };
}

// Pi runs a tool only after all `tool_call` handlers of the call, so the
// offer is fresh when pi-subagents launches a child for it. Each call that can
// start one counts, whichever of pi-subagents' tools makes it (D-FCH-01).
function registerChildHooksOffering(pi: ExtensionAPI, childHooks: ChildHooksOffering): void {
  pi.on("tool_call", (event, ctx) => {
    if (agentStart(event) !== "none") {
      childHooks.offer(ctx);
    }
  });
  pi.on("session_shutdown", childHooks.withdraw);
}

/**
 * AVAR-01 / AVAR-03: sets pi-mcp-adapter's variables from the given working
 * directory. A throw from `readCwd` is debug-logged and never escapes (NFR-2).
 */
function applyMcpAdapterEnvFrom(readCwd: () => string): void {
  try {
    if (!applyMcpAdapterEnv(readCwd)) {
      hookDebugLog(
        "CLAUDE_PROJECT_DIR removed: the working directory holds a pi-mcp-adapter variable marker",
        "env",
      );
    }
  } catch (err) {
    hookDebugLog(`MCP adapter env apply skipped: ${errorMessage(err)}`, "env");
  }
}

/**
 * D-PG10-23 / D-PO2-01: runs one apply of the plugin option values. A throw is
 * debug-logged and never escapes (NFR-2).
 */
async function applyOptionVariablesWith(apply: () => Promise<void>): Promise<void> {
  try {
    await apply();
  } catch (err) {
    hookDebugLog(`plugin option variables skipped: ${errorMessage(err)}`, "env");
  }
}

/**
 * ISO-04 / D-SI-01: the relation of the two scope roots of the event's working
 * folder, computed once per `resources_discover`. A read that throws is an
 * `uncertain` relation, so the load reads the store once and writes nothing
 * (fail closed, NFR-2).
 */
async function loadScopeRoots(event: ResourcesDiscoverEvent): Promise<ScopeRootsRelation> {
  try {
    return await scopeRootsProbe(event.cwd);
  } catch (err) {
    return { kind: "uncertain", reason: errorMessage(err) };
  }
}

/**
 * WISO-05 / D-SI-02: the relation of the project's and the user's saved
 * workflow folders, for the event's working folder. A read that throws is an
 * `uncertain` relation, so the load still warns (NFR-2).
 */
async function loadWorkflowDirs(event: ResourcesDiscoverEvent): Promise<DirectoryRelation> {
  try {
    return await workflowDirsRelation(event.cwd);
  } catch (err) {
    return { kind: "uncertain", reason: errorMessage(err) };
  }
}

// Capture user mentions before expansion. Resolve names after hooks and limits
// have seen the original tool call. Children use the companion's own tools.
function registerParentAgents(pi: ExtensionAPI, child: boolean): (() => void) | undefined {
  if (child) {
    return undefined;
  }

  const tools = createHookToolView(pi);
  const agentTool = tools.agentTool.bind(tools);
  registerAgentDiscovery(pi, agentTool);
  return () => {
    registerAgentNames(pi, agentTool);
  };
}

/**
 * Registers the extension's Pi hooks, tools, and slash command surface.
 */
// DISP-01: async factory; Pi's loader awaits this Promise (loader.d.ts
// `loadExtensionFromFactory(...): Promise<Extension>`), so the pi.on call sites
// inside `registerHooksBridge` complete BEFORE the loader
// proceeds to emit any session-lifecycle event. The `void` fire-and-forget
// alternative would race against the first session_start because the loader
// does not see the un-awaited inner Promise.
//
// EXPORT-02: the only consumer of this default is the `pi.extensions` entry in
// package.json, which Pi's loader reads at runtime. That edge lives in a
// manifest, not in any import statement, so no static reachability analysis can
// follow it -- the export is genuinely unreferenced in the source graph and
// genuinely load-bearing. The one-line annotation below records exactly that,
// for exactly this declaration: a sibling named export added to this file is
// still reported, and an unrelated default elsewhere is still reported.
// fallow-ignore-next-line unused-export -- package.json `pi.extensions` loads this default.
export default async function claudeMarketplaceExtension(
  pi: ExtensionAPI,
  buildRuntime = createHooksRuntime,
): Promise<void> {
  // AVAR-03 / NFR-2: pi-mcp-adapter may load first and connect servers from its
  // own `session_start`, so the values must exist before this extension's
  // handlers run.
  applyMcpAdapterEnvFrom(() => process.cwd());
  // D-PG10-23 / D-PO1-06: the user scope's option variables are set here,
  // awaited, for the same reason, and its held-back servers follow the option
  // values. The project scope waits for the trust answer of `session_start`.
  const optionVariables = createPluginOptionVariables({
    loadState,
    readSavedOptions,
    env: process.env,
  });
  const optionSync = createOptionSync({ variables: optionVariables, env: process.env });
  await optionSync.atExtensionStart(process.cwd());
  // D-PO2-01: one holder of the option values that content uses per extension
  // load. Creating it reads nothing.
  const contentOptions = createContentOptions({ loadState, readSavedOptions });
  const contentStart = createContentStartDependencies(
    contentOptions.optionsOf,
    contentOptions.shellDisabled,
  );
  // D-RG5-07: a pi-subagents background child reads the tool limits of the
  // run that started it once, here, and only a child reads them, so a `pi`
  // that a Bash command starts ignores the variable. D-RG6-04: a fork's child
  // reads its fork's binding once, here, too, because an in-process child of
  // a runner holds its bindings in `process.env` only while its extensions
  // load. The binding's rules join the inherited ones.
  const child = isSubagentChild(process.env);
  const binding: ForkBinding | "unreadable" | undefined = child
    ? readForkBinding(process.env)
    : undefined;
  if (child) {
    registerAgentRuntime(pi, {
      lane: "background",
      backgroundAgent: typeof binding === "object" ? binding.claudeAgent : undefined,
    });
  }

  const inheritedLimits = child
    ? withForkRules(readChildLimits(process.env), binding)
    : { kind: "none" as const };
  // FMRUN-01: one run record per extension load. Creating it reads nothing
  // from Pi. FMRUN-03: its session start heal registers before the hooks
  // bridge, so the SessionStart hooks read the healed level. D-RG5-07: a
  // main Pi's record carries its limits to the background children it starts.
  // D-RG7-05: one mark of the extension's own model switches per extension
  // load, which the record holds while it switches the session's model, so
  // its own model_select changes nothing.
  const ownModelSwitches = createOwnModelSwitches();
  const runRecord = createRunRecord(pi, { env: process.env, child, ownSwitches: ownModelSwitches });
  // A background process can host waiting children, but pi-subagents only
  // registers its structured delegation bridge in the main process.
  const openLimits = child ? undefined : runRecord.limits;
  const childHooks = createChildHooksOffering(
    pi,
    heldHooks,
    skillReadFillPorts(contentStart),
    openLimits,
  );
  const acquireAgentGuard = openLimits && childHooks.offeredFirst(createAgentGuard(openLimits));
  // D-RG6-03: a fork's child names its agent to its hooks by Claude Code's name.
  const hooksRuntime = buildRuntime({
    claudeAgent: typeof binding === "object" ? binding.claudeAgent : undefined,
    backgroundChild: child,
    acquireAgentGuard,
    childReports: childHooks.reports,
  });

  // The offer is made before the runtime, and a child asks only later.
  function heldHooks(): ReturnType<typeof hooksRuntime.parsedConfigEntries> {
    return hooksRuntime.parsedConfigEntries();
  }

  const hooksRouting = createHooksRouting(hooksRuntime, { readHooksJson });
  // D-RG10-01: a pi-subagents child starts no skill hook.
  const skillHookSession = child
    ? undefined
    : createSkillHookSession(pi, hooksRouting, hooksRuntime.skillHookChanges);
  const skillHookStarter = skillHookSession?.starter ?? NO_SKILL_HOOK_STARTER;
  const completionCache = createCompletionCache();
  // D-PL8-04: one gate per extension runtime. Every `/claude:plugin` command
  // runs through it, so it waits for the background autoupdate step in flight,
  // for at most the gate's default wait cap (D-PL8-23).
  const backgroundGate = createBackgroundGate();
  // ASTAT-01: one status tracker per extension load. Pi drops its subscription
  // when it invalidates this runtime, and the next load starts empty.
  // MSEL-01 / BLT-05: the built-in reader beside it reads nothing from Pi here,
  // at factory time; info picks one of the pair per command run.
  const mcpStatus = {
    adapter: createMcpStatusTracker(pi.events),
    builtin: createBuiltinMcpStatusReader(pi),
  };
  // HEVT-07: one reader of pi-subagents' background runs per extension load,
  // so the hooks bridge stands aside for a workflow child that runs its own
  // events in a runner.
  const subagentBus = createSubagentBus(pi.events);
  // D-CPL4-05: one memory of the warnings about the models of agents.
  const agentModelNotice = createAgentModelNotice(pi);
  // FMRUN-04: one runner of the typed forks per extension load. Creating it
  // emits nothing and subscribes to nothing. A waiting fork's child judges
  // the tool limits of the skill and of the run open at the fork's start
  // (D-RG6-04). The main session runs the subagent events of a waiting fork
  // (D-RG6-03) that the fork's child did not run itself (D-FCH-04). In a
  // fork's child, a start of the binding's own skill ends refused (D-RG6-06).
  const forkRunner = createForkRunner(pi.events, {
    openLimits: runRecord.limits,
    hooks: createForkHookObserver(hooksRuntime, pi),
    binding,
    offersHooks: childHooks.stands,
    warnFallback: agentModelNotice.warn,
  });
  const forks: ForkRunner = { ...forkRunner, run: childHooks.offeredFirst(forkRunner.run) };
  // D-PG6-18: one plugin name cache, which the bridge's resolver of a typed
  // line, the typed refusal, the skill alias handler, and the tool limit
  // judge share, so all see the same table. Creating it calls nothing on Pi.
  const pluginNames = createPluginNamesCache(pi, loadPluginNames);
  // D-RG8-01: the typed refusal registers before the run settings and the
  // hooks bridge, so Pi runs it before every other `input` handler of the
  // extension and stops at its `handled`: a refused line reaches no run
  // setting, hook, alias, command, or model call.
  registerTypedRefusal(pi, createTypedRefusalResolver(pi, pluginNames));
  const registerNames = registerParentAgents(pi, child);

  // D-PO5-04: the one live set of the keys of the MCP servers that this session
  // registered with pi-mcp-adapter in memory. `runtimeServers` fills it, and the
  // tool limits and the hooks bridge read it. No two keys of the set may have
  // the same namespace in Pi (`adapterProxyName`).
  const memoryServers = new Set<string>();
  const runtimeServers = createRuntimeServers({ keys: memoryServers, env: process.env });
  // FMRUN-02: one judge of the run's tool limits per extension load. Creating
  // it reads nothing from Pi. Its early refusal registers before the hooks
  // bridge, so no PreToolUse hook runs for a limited MCP call.
  const toolLimitJudge = createToolLimitJudge(pi, pluginNames, inheritedLimits, {
    memoryServers,
  });
  registerRunSettingsEarly(pi, runRecord, toolLimitJudge);
  // D-PO5-06: Pi runs the handlers of an event in the order of their
  // registration, and a PostToolUse hook must get the result of an MCP tool
  // without the user's secrets. So this handler registers before the hooks bridge.
  const secretValues = createSecretValues({
    loadState,
    readSavedOptions,
    loadSecretsFile,
    projectScopeLoads,
    env: process.env,
  });
  registerSecretResults(pi, secretValues);

  // D-CPL4-04, D-CPL-08: the hooks see a call that starts agents as the model
  // wrote it, so one part of its handlers comes before the bridge and one after
  // the hooks and the tool limits. A background child shows no warning, because
  // no user reads its notices.
  const registerLastOfAgentCalls = child
    ? registerBackgroundAgentStarts(pi)
    : registerAgentStarts(pi, agentModelNotice);
  const pluginUpdateOperations = createUpdateOperations(hooksRouting, completionCache);
  const hooksHydration = createHooksHydration(hooksRuntime, HOOKS_HYDRATION);
  // RECON-01..05: one reconcile apply operation and one load reconcile step
  // per extension load, both bound to the production state reader.
  // `/claude:plugin apply` (APL-01) drives the apply operation; the
  // `resources_discover` handler below drives the load step, which changes no
  // installation state (APL-03 / D-02) unless the configs turn `autoapply` on,
  // when it runs the same apply operation before resource discovery (AAP-02).
  // Constructing them here keeps each binding at extension lifetime rather
  // than rebuilding it on every event. D-PL2-09: `marketplace add` runs the
  // apply operation's missing-dependency step over its own scope, injected
  // because no marketplace orchestrator may import the apply operation.
  const applyReconcile = createApplyReconcile({ loadState });
  const loadReconcile = createLoadReconcile({ loadState }, applyReconcile);
  // D-NBC-01: `/claude:plugin reset` sweeps a scope, then rebuilds it through
  // apply's step code and reports under its own label. D-MB-10: the built-in
  // MCP resync runs around the rebuild, so Pi's registrations follow the
  // records the reset leaves.
  const resetScopes = createResetScopes({
    loadState,
    pi,
    resyncBuiltin: resyncBuiltinRegistrations,
    sweepScope,
    rebuildScope: createRebuildScopePass({ loadState }),
    reportPasses: reportApplyPasses,
    newTransportContext: defaultPluginTransportContext,
  });
  const installMissingDependencies = createScopeDependencyInstall(
    { loadState },
    { hooksRouting, completionCache },
  );
  // D-PO5-04: what both runs of the agent grants step ask beside their input.
  const agentGrantsOptions = {
    env: process.env,
    memoryServersOf: runtimeServers.memoryServersOf,
  };
  // What the run at `session_start` tells the user, until the load shows it.
  const agentGrantsNotices: AgentGrantsNotice[] = [];
  // D-MB-10: the MCP session steps that `session_start` runs, in this order.
  // Building it reads nothing from Pi (MSEL-01).
  const materializeMcpSession = createMcpSessionMaterializer({
    builtinRegistrationStep,
    runtimeRegistrationStep: runtimeServers.atSessionStart,
    agentGrantsStep: async (input) => {
      agentGrantsNotices.push(...(await agentGrantsStep(input, agentGrantsOptions)));
    },
  });

  // DISP-01 / DISP-02 / D-59-02 / D-59-03: register the hooks bridge at
  // factory time. The bridge's signature requires a `cwd`, which does not
  // exist at extension-load time -- Pi's `resources_discover` event is the
  // first signal that delivers a project `cwd`. So:
  //
  //   1. Pass `homedir()` as cwd: this hydrates the USER scope correctly (the
  //      bridge derefs project cwd via `locationsFor("project", cwd)` and
  //      ignores it for user scope, which uses `getAgentDir()`).
  //   2. Defer project-scope hydrate to event time, where a real `cwd` exists.
  //      There are TWO deferral points, and the ORDER matters: the bridge's own
  //      `session_start` wrapper hydrates against `ctx.cwd` first (Pi emits
  //      `session_start` BEFORE `resources_discover`, so a project-scope
  //      SessionStart hook would otherwise dispatch against an empty bucket),
  //      then `hydrateProjectScopeForCwd(event.cwd)` BELOW re-runs it so the
  //      routing-table rebuild inside `loadReconcile` sees the correct
  //      project cache. Both are idempotent against the same cwd.
  //
  // The `await` is LOAD-BEARING: Pi's loader awaits the factory Promise, so
  // the pi.on call sites + user-scope cache hydrate inside `registerHooksBridge`
  // are guaranteed to complete BEFORE the first Pi event fires.
  //
  // HOOKLATESS-D1: the registration returns the late SessionStart run that the
  // load calls. D-RG7-05: the bridge reads the run record's mark, so the
  // record's own model switches run no PostModelSwitch hook. D-RG9-01,
  // D-RG9-04: the idle clock reads its delay once here and holds while the
  // bus reports a running background child. A pi-subagents background child
  // gets no idle clock at all.
  const hooksBridge = await hooksHydration.registerHooksBridge(pi, {
    cwd: homedir(),
    resolveTypedExpansion: createTypedExpansionResolver(pi, pluginNames),
    isBackgroundRun: subagentBus.isBackgroundRun,
    ownModelSwitches,
    memoryServers,
    adapterServerNames: mcpStatus.adapter.serverNames,
    ...(child
      ? {}
      : {
          idleNotification: {
            delayMs: idleNotificationDelayMs(process.env),
            timer: startUnrefIdleTimer,
            backgroundRuns: subagentBus,
          },
        }),
  });

  // D-RG10-02: the bridge hydrates the plugin cache before replay rebuilds routing.
  if (skillHookSession !== undefined) {
    registerSkillHookSession(pi, skillHookSession);
  }

  async function prepareResources(
    event: ResourcesDiscoverEvent,
    ctx: ExtensionContext,
    scopeRoots: ScopeRootsRelation,
  ): Promise<void> {
    requireNotificationMode(ctx.mode);
    const opened = openNotificationRun(pi, { kind: "load" });
    // D-LOC-01: an untrusted project's hooks are not routed, a load with
    // autoapply on does not apply its scope, its plugins' bin folders stay
    // off PATH (D-PG10-02), and its option variables are not set (D-PG10-23).
    // ISO-04: nor are a trusted project's while its `.pi` folder is, or may
    // be, the Pi agent folder, because the user scope already reads that store.
    const projectTrusted = ctx.isProjectTrusted();
    const projectLoads = projectTrusted && scopeRoots.kind === "distinct";
    try {
      await hooksHydration.hydrateProjectScopeForCwd(event.cwd, projectLoads);
    } catch (err) {
      hookDebugLog(`project-scope hydrate threw unexpectedly: ${errorMessage(err)}`, "hydrate");
    }

    const run = { ...opened, noteRows: watchHookNames(hooksRouting) };
    const workflowDirs = await loadWorkflowDirs(event);
    requireNotificationMode(ctx.mode);
    try {
      await loadReconcile({
        ctx,
        run,
        cwd: event.cwd,
        projectTrusted,
        scopeRoots,
        workflowDirs,
        hooksRouting,
        completionCache,
      });
    } catch (err) {
      try {
        notifyReconcileAborted(ctx, run, err);
      } catch (notifyErr) {
        hookDebugLog(`reconcile-abort notify failed: ${errorMessage(notifyErr)}`, "env");
      }
    }

    // D-PG6-07: a plugin the load's autoapply installed or enabled names its
    // MCP servers to the hooks in this session. NFR-2: a failure here skips
    // only this stage.
    try {
      await hooksHydration.refreshMcpServers(event.cwd, projectLoads, scopeRoots);
    } catch (err) {
      hookDebugLog(`MCP server refresh skipped: ${errorMessage(err)}`, "hydrate");
    }

    // D-MB-10: the built-in MCP registrations follow the records the load
    // reconcile left. NFR-2: a failure here skips only this stage.
    try {
      requireNotificationMode(ctx.mode);
      await resyncBuiltinRegistrations({ pi, ctx, snapshot: run });
    } catch (err) {
      hookDebugLog(`MCP built-in resync skipped: ${errorMessage(err)}`, "mcp");
    }

    requireNotificationMode(ctx.mode);
    try {
      const pathResult = await recomputePluginPath(event.cwd, projectLoads);
      for (const skip of pathResult.skipped) {
        try {
          notifyPluginPathSkipped(ctx, run, skip.scope, skip.reason);
        } catch (notifyErr) {
          hookDebugLog(`plugin PATH warning notify failed: ${errorMessage(notifyErr)}`, "env");
        }
      }
    } catch (err) {
      hookDebugLog(`plugin PATH recompute skipped: ${errorMessage(err)}`, "env");
    }

    // D-PG10-23: the project scope's option variables follow the load's trust
    // answer and its scope-roots relation (ISO-04), read above.
    // D-PO2-01: skills and commands use the values of this load.
    await applyOptionVariablesWith(async () => {
      const { cwd } = event;
      await optionVariables.applyForLoad(cwd, projectLoads);
      await contentOptions.load(cwd, projectLoads);
    });

    // D-PO5-03: the servers in pi-mcp-adapter's memory follow the records the
    // load left, and each one connects, so its tools are there in the first
    // turn. It comes before the late hooks, whose MCP tool hooks can call such
    // a server. NFR-2: a failure here skips only this stage.
    try {
      await runtimeServers.afterLoad({ pi, ctx, snapshot: run });
    } catch (err) {
      hookDebugLog(
        `MCP registration in memory after the load skipped: ${errorMessage(err)}`,
        "mcp",
      );
    }

    // D-PO5-04: the load can take the entry of a server away after the agent
    // files were brought in line at `session_start`, so they follow once more,
    // before the first agent can start. It catches its own failures (NFR-2).
    await agentGrantsAfterLoad(
      { pi, ctx, snapshot: run },
      { ...agentGrantsOptions, earlier: agentGrantsNotices.splice(0) },
    );

    // HOOKLATESS-D1: the plugins that this load's autoapply activated run their
    // SessionStart hooks in print, json, and rpc mode, as Claude Code's headless
    // runner runs a plugin that loads after the session started. D-RG14-05:
    // after `/new`, a resume in the session, or a fork, the SessionStart MCP
    // tool hooks run here too, when pi-mcp-adapter has opened its session. It
    // comes last, so the hooks see this load's plugin PATH and option
    // variables, and it catches its own failure (NFR-2).
    await hooksBridge.runLateSessionStart(event.reason, ctx);
  }

  // The peer's own `ExtensionAPI.on("resources_discover", ...)` overload checks
  // this callback: its parameter and its return are compared against the
  // installed `ExtensionHandler<ResourcesDiscoverEvent, ResourcesDiscoverResult>`
  // declaration. The two annotations name the local `platform/pi-api.ts` mirrors
  // of those upstream shapes, so the compiler -- not a hand-written assertion --
  // is what holds the mirrors to the installed declaration.
  pi.on(
    "resources_discover",
    async (
      event: ResourcesDiscoverEvent,
      ctx: ExtensionContext,
    ): Promise<ResourcesDiscoverResult> => {
      // ISO-04: one scope-roots relation per load, for the load and discovery.
      const scopeRoots = await loadScopeRoots(event);
      // D-05-01/02: initialization and live mode guards cannot block read-only discovery.
      try {
        await prepareResources(event, ctx, scopeRoots);
      } catch (err) {
        hookDebugLog(`load preparation skipped: ${errorMessage(err)}`, "resources");
      }

      // D-FCH-01: at the end of the load, every extension of the session has
      // registered with pi-subagents what it wants to.
      childHooks.offer(ctx);

      try {
        // T-02-17: Pi withholds an untrusted project's own `.pi/skills` and
        // `.pi/prompts`, and Claude Code loads no project-scope plugin
        // component before trust, so an untrusted project's staged skills and
        // prompts are not discovered at all. Pi resolves trust before it
        // emits this event. ISO-04: while this project's `.pi` folder is, or
        // may be, the Pi agent folder, the user scope's discovery already
        // covers that store, so the project scope is not discovered twice.
        const user = locationsFor("user", homedir());
        const project =
          ctx.isProjectTrusted() && scopeRoots.kind === "distinct"
            ? locationsFor("project", event.cwd)
            : undefined;
        const discovered = await aggregateDiscoveredResources(user, project);
        const extra = await hooksRuntime.sessionOutput.discover(pi, user, project);
        await hooksRuntime.sessionOutput.beforeInput(event, ctx, pi);
        return {
          skillPaths: [...discovered.skillPaths, ...extra.skillPaths],
          promptPaths: [...discovered.promptPaths, ...extra.promptPaths],
        };
      } catch (err) {
        hookDebugLog(`resource discovery skipped: ${errorMessage(err)}`, "resources");
        return { skillPaths: [], promptPaths: [] };
      }
    },
  );

  // D-PO1-06 / NFR-2: reading the context can throw, and the step cannot.
  async function syncOptionsAt(ctx: ExtensionContext): Promise<void> {
    try {
      await optionSync.atSessionPoint(ctx.cwd, ctx.isProjectTrusted());
    } catch (err) {
      hookDebugLog(`plugin options sync skipped: ${errorMessage(err)}`, "mcp");
    }
  }

  // AVAR-01: refresh pi-mcp-adapter's variables from the session's cwd first,
  // outside the session id's try, so a session id failure cannot skip them.
  //
  // SENV-01/02/03: reset the Claude-Code session env on every session_start
  // (startup/reload/new/resume/fork). Overwrite is unconditional -- that IS the
  // SENV-02 freshness contract -- so re-registration is harmless (idempotent).
  // The session id lives on `ctx.sessionManager` (D-90-03 keeps this concern
  // separate from the resources_discover PATH recompute). WR-02: `applySessionEnv`'s
  // three string assignments cannot throw, but the argument expression
  // `ctx.sessionManager.getSessionId()` is evaluated first and could throw (or
  // `ctx.sessionManager` be undefined); wrap so a throw never propagates past
  // session_start, matching the NFR-2 boundary discipline of the handlers above.
  //
  // D-PO1-06: then the option values of both scopes are made ready, before
  // pi-mcp-adapter reads them in its own `session_start`.
  //
  // D-MB-10 / MSEL-01: then the MCP session steps run, the built-in
  // registration first and the agent grants last. Pi emits `session_start`
  // only after every extension has loaded, so this is the first point where the
  // inventory the steps read is complete; the factory itself reads none of it.
  // A mode failure skips the steps, and a session id failure does not.
  pi.on("session_start", async (_event, ctx) => {
    applyMcpAdapterEnvFrom(() => ctx.cwd);
    try {
      requireNotificationMode(ctx.mode);
      applySessionEnv(ctx.sessionManager.getSessionId());
    } catch (err) {
      hookDebugLog(`session env apply skipped: ${errorMessage(err)}`, "env");
    }

    await syncOptionsAt(ctx);

    try {
      requireNotificationMode(ctx.mode);
      await materializeMcpSession(pi, ctx);
    } catch (err) {
      hookDebugLog(`MCP session steps skipped: ${errorMessage(err)}`, "mcp");
    }
  });

  const events = registerSessionEvents(pi, child, runtimeServers);
  const skillContent = { ...contentStart, skillStarted: events.skillStarted };

  // AUP-01 / D-PL8-01 / D-PL8-13: the first message arms one background
  // autoupdate pass. It is a separate run, not a load, so `resources_discover`
  // still changes no installation state (APL-D1). The listeners come after
  // `registerHooksBridge`, so a prompt that a UserPromptSubmit hook blocks arms
  // nothing. `Math.random` is passed by reference, not called.
  const backgroundUpdate = createBackgroundUpdate({
    gate: backgroundGate,
    // D-PO2-01: a plugin that the pass updated gets the option values of that moment.
    pass: events.followAfter(
      contentOptions.followAfter(
        createBackgroundPass({
          pi,
          gate: backgroundGate,
          completionCache,
          beginPluginUpdateRun: pluginUpdateOperations.beginPluginUpdateRun,
          updateMarketplace,
          installMissingDependencies,
          runWithAbortSignal: composePackageInstallAbortScope(runWithGitAbortSignal),
        }),
      ),
    ),
    env: process.env,
    random: Math.random,
  });
  pi.on("input", backgroundUpdate.onInput);
  pi.on("session_shutdown", backgroundUpdate.onShutdown);
  // D-PO1-06: while pi-mcp-adapter loads first, only the end of a session is
  // early enough for a value that the user edited by hand. `quit` ends the
  // process and its variables. It comes after the background update, which gives
  // up a scope's lock when it ends.
  pi.on("session_shutdown", async (event, ctx) => {
    if (event.reason !== "quit") {
      await syncOptionsAt(ctx);
    }
  });

  registerClaudePluginCommand(
    pi,
    {
      completionCache,
      mcpStatus,
      gitOps: DEFAULT_GIT_OPS,
      beginPluginUpdateRun: pluginUpdateOperations.beginPluginUpdateRun,
      applyReconcile,
      resetScopes,
      installMissingDependencies,
    },
    hooksRouting,
    pluginUpdateOperations.updatePlugins,
    {
      // D-PG10-11: after every command, whatever its outcome, the option
      // variables are applied again with the last load's working directory and
      // trust answer, so an install is usable before the next `/reload`.
      // D-PO2-01: then a plugin that the command installed or changed gets the
      // option values of that moment for its skills and commands.
      runForeground: (command) =>
        backgroundGate.runForeground(
          events.followAfter(
            contentOptions.followAfter(async () => {
              try {
                await command();
              } finally {
                await applyOptionVariablesWith(optionVariables.applyAgain);
              }
            }),
          ),
        ),
    },
  );
  registerClaudeMarketplaceTools(pi, completionCache);
  const startsFor = (ctx: ExtensionContext, toolCallId?: string, signal?: AbortSignal) => ({
    ...skillContent,
    signal,
    preflight: hooksBridge.shellPreflight(ctx, toolCallId, signal),
  });
  registerSkillAliases(
    pi,
    runRecord,
    forks,
    pluginNames,
    (request, ctx) => invokeBridgedSkill(request, startsFor(ctx)),
    randomUUID,
    skillHookStarter,
  );
  // FMRUN-04: the renderer of a fork's result, and the end of every
  // open fork when the session shuts down.
  registerForkOutput(pi, forks);
  // D-CF1-01 / D-CF1-02: Pi runs input handlers in registration order, so the
  // command invocation handler sees the text after the skill-alias rewrite.
  // FMRUN-04: a typed command that forks runs through the same runner.
  registerCommandInvocation(pi, runRecord, forks, (request, ctx) =>
    invokeStagedCommand(request, startsFor(ctx)),
  );
  // D-CF1-03: a staged `SKILL.md` that the model reads gets its
  // variables filled. The hooks bridge registered its `tool_result` handler
  // first, so PostToolUse hooks see the file as read. D-RG5-05: the read
  // starts the skill's run settings, and D-RG10-01 its hooks. D-RG6-01: a
  // whole read of a skill that forks waits for its child, and PostToolUse
  // hooks still see the file.
  // D-PO2-01: the read shows the option values.
  registerSkillReadFill(
    pi,
    runRecord,
    forks,
    pluginNames,
    defaultSkillReadPorts(skillContent, skillHookStarter),
  );
  // D-CF3-01: the model runs a plugin command through a tool. D-RG6-01: a
  // call for a command that forks waits for its child. D-PO2-01: its text shows
  // the option values.
  registerCommandTool(pi, runRecord, forks, commandToolPorts(startsFor));
  // FMRUN-01 / D-RG5-01: the run record opens at the user message of a typed
  // start and closes at the end of the run. Its `agent_settled` handler comes
  // after the hooks bridge's, so a StopFailure hook still reads the run's level.
  // D-RG5-03: its `tool_call` handler comes after the bridge's PreToolUse
  // handler, so a limit judges the input that the hooks left.
  registerRunSettings(pi, runRecord, toolLimitJudge);
  // D-FCH-01, D-FCH-04: last, so the hooks of a session's end still find what
  // its children reported.
  registerChildHooksOffering(pi, childHooks);

  registerLastOfAgentCalls();
  registerNames?.();
  hooksBridge.registerWorktrees(localPluginAgent);

  // D-RG6-04: in a pi-subagents child, the child entry of a limited fork
  // refuses every tool call until this mark says that the whole extension
  // judges there. It comes last, so a factory that throws leaves no mark.
  if (child) {
    markForkBindingJudged();
  }
}
