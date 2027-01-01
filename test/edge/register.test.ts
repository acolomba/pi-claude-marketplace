// Owner suite for `edge/register.ts`: the D-04 registration glue that wires the
// `/claude:plugin` slash command, the TC-7 autocomplete wrapper, and the two
// read-only LLM tools onto the Pi extension API.
//
// Registration is not the behavior. Every callback this module hands to Pi is
// captured off the recorded call and INVOKED, because a callback that is only
// installed leaves its body unexecuted. That covers the suggestion
// pass-through and the file-completion trigger.
//
// Capturing a callback is the one place `It.willCapture` earns its keep: a
// function argument cannot be compared structurally, so the expectation states
// the command name and the event name by hand and captures only the callback
// beside them. A registration under any other name or event has no expectation
// and fails where it happens.
//
// What this pair deliberately leaves to its neighbours: the subcommand dispatch
// matrix and both usage blocks (`test/edge/router.test.ts`), the completion
// candidate sets (`test/edge/completions/provider.test.ts` and
// `.../data.test.ts`), the whitespace collapse itself
// (`test/edge/completions/normalize.test.ts`), and the two tool bodies
// (`test/edge/handlers/tools.test.ts`). This suite owns the wiring only, so the
// router case pins the token it hands over and reads the surrounding usage block
// off the router rather than keeping a second copy of a text its own owner pins.
//
// No exhaustiveness claim: `register.ts` carries no `switch` and no closed-union
// dispatch. The handler record it builds is compile-enforced by
// `SubcommandHandlers`, so a case asserting that record has every key would
// restate a compiler guarantee and is deliberately absent.
//
// NFR-5: every case installs fail-fast replacements of `NODE_GIT_PROCESS.run`,
// which starts every git process, and of `https.request`, Node's in-process
// HTTPS client. NO CASE ASSERTS A CALL COUNT AGAINST THEM. No
// input to this module opens a transport -- the completion path reads the two
// scope roots off disk and the git operations are injected and never invoked --
// so a zero here could not rise, which is why none is asserted. What the
// replacement is, is a hermeticity device: a dial-out reached from any of these
// cases fails where it happens. See `installNetworkTrap`.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import https from "node:https";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";
import { setTimeout } from "node:timers/promises";

import lockfile from "proper-lockfile";
import { It, mock, verify, when } from "strong-mock";
import { Type } from "typebox";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { pathSource } from "../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  registerClaudeMarketplaceTools,
  registerClaudePluginCommand,
} from "../../extensions/pi-claude-marketplace/edge/register.ts";
import {
  MARKETPLACE_SUBCOMMANDS,
  TOP_LEVEL_SUBCOMMANDS,
} from "../../extensions/pi-claude-marketplace/edge/router.ts";
import { createPluginUpdateOperations } from "../../extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts";
import { createApplyReconcile } from "../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { NODE_GIT_PROCESS } from "../../extensions/pi-claude-marketplace/platform/git-process.ts";
import { createCompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { UnsupportedModeError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { pathExists } from "../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import {
  notify,
  notifyUsageInfo,
  notifyUsageError,
  notifyDiagnostic,
} from "../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { openNotificationRun } from "../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import { retryTree } from "../orchestrators/plugin/scope-tree-inventory.ts";
import { createGitOpsFake } from "../platform/git-ops-fake.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { noStatusReaders } from "../platform/mcp-status-seed.ts";
import { adapterCommand, builtinMcpCommand } from "../platform/pi-inventory-seed.ts";

import { buildInstalledPluginRecord, seedAutoupdateConfig } from "./handlers/marketplace-seed.ts";
import { createJsonCapture } from "./json-capture.ts";
import { createNotificationBoundary, expectSoftDepProbes } from "./notification-boundary.ts";

import type { EdgeDeps } from "../../extensions/pi-claude-marketplace/edge/types.ts";
import type { ClaudeImportExecutionResult } from "../../extensions/pi-claude-marketplace/orchestrators/import/index.ts";
import type { UpdatePluginsFn } from "../../extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts";
import type { PluginUpdateOutcome } from "../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ExtensionState } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  ExtensionAPI,
  ExtensionCommandContext,
  ExtensionContext,
  NotificationContext,
  SessionStartEvent,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { CompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import type { NotificationRun } from "../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { Scope } from "../../extensions/pi-claude-marketplace/shared/types.ts";
import type { Notification } from "./notification-boundary.ts";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import type { AutocompleteItem, AutocompleteProvider } from "@earendil-works/pi-tui";

type MarketplaceRecord = ExtensionState["marketplaces"][string];
type ImportDelegate = NonNullable<EdgeDeps["importClaudeSettings"]>;

/** The options bag `registerCommand` receives, derived from the Pi surface. */
type CommandRegistration = Parameters<ExtensionAPI["registerCommand"]>[1];

/** The factory `addAutocompleteProvider` receives, derived from the Pi surface. */
type AutocompleteProviderFactory = Parameters<ExtensionContext["ui"]["addAutocompleteProvider"]>[0];

type NotificationSeverity = Parameters<ExtensionContext["ui"]["notify"]>[1];
type NotificationUi = Omit<ExtensionContext["ui"], "notify"> & {
  readonly notify: (message: string, severity?: NotificationSeverity) => void;
};

/** The listener shape the `session_start` overload accepts. */
type SessionStartListener = (event: SessionStartEvent, ctx: ExtensionContext) => void;

/**
 * The tool definition shape `registerTool` receives, minus the two optional
 * custom renderers, mirroring `test/edge/handlers/tools.test.ts`.
 */
type ToolRegistration = Omit<
  Parameters<ExtensionAPI["registerTool"]>[0],
  "renderCall" | "renderResult"
>;

/**
 * The Pi API with `registerTool` restated as a property. The API declares it as
 * a generic method, whose uninstantiated form no concrete definition matches, so
 * the narrowed shape is what an expectation can name. It is still what both
 * registration entrypoints accept.
 */
type PiRegistrar = Omit<ExtensionAPI, "registerTool"> & {
  readonly registerTool: (tool: ToolRegistration) => void;
};

// RELOADCMD-D1: the usage of a host that takes later commands lists reload.
const EXPECTED_SESSIONFUL_USAGE =
  "Usage: /claude:plugin <bootstrap|install|uninstall|prune|update|fetch|reinstall|list|ls|info|search|pending|apply|reset|autoapply|enable|disable|configure|config|import|browse|manage|errors|reload|marketplace|market|help> ...\n" +
  "  bootstrap                                          add anthropics/claude-plugins-official to user scope\n" +
  "  install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project]\n" +
  "  uninstall <plugin>@<marketplace> [--scope user|project] [--keep-data] [--local] [--prune]\n" +
  "  prune [--scope user|project] [--dry-run]\n" +
  "  update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]\n" +
  "  fetch [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]\n" +
  "  reinstall [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--keep-data]\n" +
  "  list [<marketplace>] [--scope user|project]   (alias: ls)\n" +
  "  info <plugin>@<marketplace> [--scope user|project]\n" +
  "  search <term>... [--scope user|project]\n" +
  "  pending [--scope user|project]\n" +
  "  apply [--scope user|project]\n" +
  "  reset [--scope user|project] [--keep-data]\n" +
  "  autoapply [on|off|inherit] [--scope user|project] [--local]\n" +
  "  enable <plugin>@<marketplace> [--scope user|project] [--local]\n" +
  "  disable <plugin>@<marketplace> | --all [--scope user|project] [--local]\n" +
  "  configure [<plugin>@<marketplace> [KEY=VALUE ...]]   (alias: config)\n" +
  "  import [--scope user|project]\n" +
  "  browse\n  manage\n  errors\n" +
  "  reload                                             activate pending plugin changes in the current session\n" +
  "  marketplace <add|remove|rm|list|ls|info|update|autoupdate|noautoupdate> ...   (alias: market)\n" +
  "  help [marketplace|search]";

// RELOADCMD-D1: the usage of a host that takes no later commands.
const EXPECTED_ONE_SHOT_USAGE =
  "Usage: /claude:plugin <bootstrap|install|uninstall|prune|update|fetch|reinstall|list|ls|info|search|pending|apply|reset|autoapply|enable|disable|configure|config|import|browse|manage|errors|marketplace|market|help> ...\n" +
  "  bootstrap                                          add anthropics/claude-plugins-official to user scope\n" +
  "  install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project]\n" +
  "  uninstall <plugin>@<marketplace> [--scope user|project] [--keep-data] [--local] [--prune]\n" +
  "  prune [--scope user|project] [--dry-run]\n" +
  "  update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]\n" +
  "  fetch [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]\n" +
  "  reinstall [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--keep-data]\n" +
  "  list [<marketplace>] [--scope user|project]   (alias: ls)\n" +
  "  info <plugin>@<marketplace> [--scope user|project]\n" +
  "  search <term>... [--scope user|project]\n" +
  "  pending [--scope user|project]\n" +
  "  apply [--scope user|project]\n" +
  "  reset [--scope user|project] [--keep-data]\n" +
  "  autoapply [on|off|inherit] [--scope user|project] [--local]\n" +
  "  enable <plugin>@<marketplace> [--scope user|project] [--local]\n" +
  "  disable <plugin>@<marketplace> | --all [--scope user|project] [--local]\n" +
  "  configure [<plugin>@<marketplace> [KEY=VALUE ...]]   (alias: config)\n" +
  "  import [--scope user|project]\n" +
  "  browse\n  manage\n  errors\n" +
  "  marketplace <add|remove|rm|list|ls|info|update|autoupdate|noautoupdate> ...   (alias: market)\n" +
  "  help [marketplace|search]";

interface HermeticScope {
  readonly cwd: string;
}

interface CommandUnderTest {
  readonly registration: CommandRegistration;
  readonly sessionStart: SessionStartListener;
  readonly verifyRegistrar: () => void;
}

/**
 * The Pi inventory reads a registered command promises. `runs` is the number
 * of handler invocations: each opens one notification run whose snapshot takes
 * one soft-dependency probe (D-05; `expectSoftDepProbes` states its reads).
 */
interface CommandProbes {
  readonly loadIssues?: readonly string[];
  readonly runs: number;
  readonly capture?: Pick<ReturnType<typeof createJsonCapture>, "entrySink">;
  readonly createInvocationId?: () => string;
  readonly createRecoveryId?: () => string;
  readonly appendAttempts?: number;
  readonly updatePlugins?: UpdatePluginsFn;
  readonly applyReconcile?: EdgeDeps["applyReconcile"];
  /** Replaces the plugin-update run and the missing-dependency step of the dependency bag. */
  readonly cascade?: Pick<EdgeDeps, "beginPluginUpdateRun" | "installMissingDependencies">;
  readonly runForeground?: (command: () => Promise<void>) => Promise<void>;
}

interface WrapperUnderTest {
  readonly wrap: AutocompleteProviderFactory;
  readonly pressKey: (data: string) => void;
  readonly verifyBoundary: () => void;
}

const EXPECTED_COMMAND_DESCRIPTION =
  "Manage Claude plugin marketplaces and plugins. Bootstrap, install, uninstall, prune, reset, list, " +
  "import, update, and reinstall plugins from configured marketplaces.";

const OWN_COMMAND_LINE = "/claude:plugin install  alpha";
const FOREIGN_COMMAND_LINE = "/other-extension  alpha";
const CHOSEN_ITEM: AutocompleteItem = { label: "alpha", value: "install alpha " };
const SESSION_START: SessionStartEvent = { type: "session_start", reason: "startup" };

/**
 * Replace both network doors with fail-fast throws owned by the test context,
 * which restores them after the case.
 *
 * A HERMETICITY DEVICE, not an offline proof, and no case asserts a call count
 * against it. No input to this module opens a transport -- the completion path
 * reads the two scope roots off disk, and the git operations are injected and
 * never invoked -- so a zero here could not rise whatever this module did. The
 * value of the replacement is that a dial-out reached from any of these cases
 * fails where it happens.
 *
 * The doors are `NODE_GIT_PROCESS.run`, which starts every git process the
 * default port runs (D-SG-01), and `https.request`, Node's in-process HTTPS
 * client. `globalThis.fetch` is NOT watched -- its only production caller is
 * the hosted catalog download in `platform/hosted-manifest-fetch.ts`, which no
 * registration or completion enters.
 */
function installNetworkTrap(t: TestContext): void {
  t.mock.method(NODE_GIT_PROCESS, "run", (): Promise<never> =>
    Promise.reject(new Error("the registration glue must not start a git process")),
  );
  t.mock.method(https, "request", (): never => {
    throw new Error("the registration glue must not open a network connection");
  });
}

/**
 * The tool pi-subagents registers. Its name is what the RH-3 soft-dependency
 * probe looks for; the other fields only satisfy the Pi tool shape.
 */
function subagentTool(): ReturnType<ExtensionAPI["getAllTools"]>[number] {
  return {
    name: "subagent",
    description: "test tool subagent",
    parameters: Type.Object({}),
    exposure: "direct",
    sourceInfo: {
      origin: "top-level",
      path: "/test/tools/subagent.ts",
      scope: "temporary",
      source: "test",
    },
  };
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared: `getAgentDir()` reads it before `homedir()`,
 * so an ambient value would defeat a hermetic `HOME` (SC-1). This module holds
 * the one sanctioned read of the process working directory, so the case owns
 * that too -- it moves into its own root and the restore is registered before
 * anything runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const previousCwd = process.cwd();
  t.after(() => {
    process.chdir(previousCwd);
  });
  const { cwd } = await createHermeticEnvironment(t, `register-${label}-`);
  process.chdir(cwd);
  installNetworkTrap(t);
  return { cwd };
}

function marketplaceRecordIn(root: string, marketplaceName: string): MarketplaceRecord {
  const marketplaceRoot = path.join(root, "marketplaces", marketplaceName);
  return {
    name: marketplaceName,
    scope: "project",
    source: { kind: "path", raw: marketplaceRoot },
    addedFromCwd: root,
    manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    marketplaceRoot,
    lastSuccessfulManifest: JSON.stringify({
      name: marketplaceName,
      owner: { name: "fixtures" },
      plugins: [],
    }),
    plugins: {},
  };
}

/** Record project-scope marketplaces under `root`, the completion read path. */
async function seedProjectMarketplaces(
  root: string,
  marketplaceNames: readonly string[],
): Promise<void> {
  const extensionRoot = path.join(root, ".pi", "pi-claude-marketplace");
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: Object.fromEntries(
      marketplaceNames.map((name) => [name, marketplaceRecordIn(root, name)]),
    ),
  });
}

/**
 * Lays out the catalog of the marketplace `marketplaceRecordIn` records: an
 * `events` plugin whose one server is sse, which pi-mcp-adapter runs and Pi's
 * built-in MCP cannot, and a `plain` plugin with no server.
 */
async function seedSseMarketplaceTree(root: string, marketplaceName: string): Promise<void> {
  const record = marketplaceRecordIn(root, marketplaceName);
  await mkdir(path.dirname(record.manifestPath), { recursive: true });
  await writeFile(
    record.manifestPath,
    JSON.stringify({
      name: marketplaceName,
      owner: { name: "fixtures" },
      plugins: [
        { name: "events", source: "./plugins/events", version: "1.0.0" },
        { name: "plain", source: "./plugins/plain", version: "1.0.0" },
      ],
    }),
    "utf8",
  );
  await mkdir(path.join(record.marketplaceRoot, "plugins", "events"), { recursive: true });
  await mkdir(path.join(record.marketplaceRoot, "plugins", "plain"), { recursive: true });
  await writeFile(
    path.join(record.marketplaceRoot, "plugins", "events", ".mcp.json"),
    JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
    "utf8",
  );
}

/** Record one project-scope marketplace under `root`. */
async function seedProjectMarketplace(root: string, marketplaceName: string): Promise<void> {
  await seedProjectMarketplaces(root, [marketplaceName]);
}

async function seedPrunableScope(scope: Scope, cwd: string): Promise<ExtensionState> {
  const locations = locationsFor(scope, cwd);
  const marketplaceRoot = path.join(locations.extensionRoot, "sources", "mp");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const pluginRoot = path.join(marketplaceRoot, "plugins", "orphan");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: "mp",
    owner: { name: "fixtures" },
    plugins: [{ name: "orphan", source: "./plugins/orphan" }],
  });
  await writeFile(manifestPath, catalog);
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "orphan", version: "1.0.0" }),
  );
  const skillPath = path.join(locations.skillsTargetDir, "orphan-skill", "SKILL.md");
  await mkdir(path.dirname(skillPath), { recursive: true });
  await writeFile(skillPath, "---\nname: orphan-skill\n---\nbody\n");
  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope,
        source: pathSource("./mp"),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: catalog,
        plugins: {
          orphan: {
            version: "1.0.0",
            resolvedSource: pluginRoot,
            compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
            resources: {
              workflows: [],
              skills: ["orphan-skill"],
              prompts: [],
              agents: [],
              mcpServers: [],
              hooks: [],
            },
            enabled: true,
            provenance: "dependency",
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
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
  await saveState(locations.extensionRoot, state);
  return state;
}

/** Records `facts-mp`, a cloned marketplace that offers `plain`, in the project scope. */
async function seedFactsMarketplace(
  cwd: string,
): Promise<{ readonly cacheFolder: string; readonly pluginRoot: string }> {
  const record = marketplaceRecordIn(cwd, "facts-mp");
  const { extensionRoot } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      "facts-mp": {
        ...record,
        source: { kind: "url", raw: "https://example.com/facts-mp.git" },
      },
    },
  });
  const pluginRoot = path.join(record.marketplaceRoot, "plugins", "plain");
  await mkdir(path.dirname(record.manifestPath), { recursive: true });
  await writeFile(
    record.manifestPath,
    JSON.stringify({
      name: "facts-mp",
      owner: { name: "fixtures" },
      plugins: [{ name: "plain", source: "./plugins/plain", version: "1.0.0" }],
    }),
  );
  await mkdir(pluginRoot, { recursive: true });
  return { cacheFolder: path.join(extensionRoot, "cache", "plugins"), pluginRoot };
}

/**
 * The injected dependency bag. The git operations are a memory-boundary fake and
 * the four orchestrator entrypoints refuse to run: no case here dispatches a
 * subcommand that reaches them, so a call is a defect rather than a fixture gap.
 * The missing-dependency step installs nothing, because the registered
 * `marketplace add` runs it.
 */
function createEdgeDeps(
  completionCache: CompletionCache,
  importClaudeSettings?: ImportDelegate,
  gitOps?: EdgeDeps["gitOps"],
): EdgeDeps {
  const selectedGitOps = gitOps ?? createGitOpsFake({ boundary: "memory" }).gitOps;
  return {
    completionCache,
    mcpStatus: noStatusReaders(),
    gitOps: selectedGitOps,
    beginPluginUpdateRun: () => (): Promise<PluginUpdateOutcome> => {
      throw new Error("the registration glue must not run a plugin update");
    },
    applyReconcile: (): Promise<void> => {
      throw new Error("the registration glue must not run a reconcile apply");
    },
    resetScopes: (): Promise<void> => {
      throw new Error("the registration glue must not run a reset");
    },
    installMissingDependencies: () => Promise.resolve({ rows: [], mcpConfigNotices: [] }),
    importClaudeSettings:
      importClaudeSettings ??
      ((): Promise<ClaudeImportExecutionResult> => {
        throw new Error("the registration glue must not run a settings import");
      }),
  } satisfies EdgeDeps;
}

/**
 * Register the command against a strict Pi handle and hand back both captured
 * callbacks. The command name and the event name are stated by hand; only the
 * two callbacks are captured, because a function has no structural comparison.
 */
function registerCommandWithCache(
  completionCache: CompletionCache,
  hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson }),
  importClaudeSettings?: ImportDelegate,
  probes: CommandProbes = { runs: 0 },
  gitOps?: EdgeDeps["gitOps"],
): CommandUnderTest {
  const pi = mock<PiRegistrar>({ exactParams: true, name: "extension API" });
  const commandOptions = It.willCapture<CommandRegistration>("claude:plugin registration");
  const sessionStartListener = It.willCapture<SessionStartListener>("session start listener");
  when(() => {
    pi.registerCommand("claude:plugin", commandOptions);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_start", sessionStartListener);
  })
    .thenReturn()
    .times(1);
  if (probes.capture !== undefined) {
    const capture = probes.capture;
    function appendEntry(this: PiRegistrar, customType: string, payload: unknown): void {
      assert.strictEqual(this, pi);
      capture.entrySink.appendEntry(customType, payload);
    }

    when(() => pi.appendEntry)
      .thenReturn(appendEntry)
      .times(probes.appendAttempts ?? 1);
  }

  expectSoftDepProbes(pi, probes.runs);

  registerClaudePluginCommand(
    pi,
    {
      ...createEdgeDeps(completionCache, importClaudeSettings, gitOps),
      ...probes.cascade,
      ...(probes.applyReconcile && { applyReconcile: probes.applyReconcile }),
    },
    hooksRouting,
    probes.updatePlugins ??
      createPluginUpdateOperations(hooksRouting, completionCache).updatePlugins,
    {
      ...(probes.loadIssues && { loadIssues: probes.loadIssues }),
      createInvocationId: probes.createInvocationId ?? (() => "run-list-1"),
      ...(probes.createRecoveryId === undefined
        ? {}
        : { createRecoveryId: probes.createRecoveryId }),
      ...(probes.runForeground === undefined ? {} : { runForeground: probes.runForeground }),
    },
  );

  const registration = commandOptions.value;
  const sessionStart = sessionStartListener.value;
  if (registration === undefined || sessionStart === undefined) {
    throw new Error("the registration glue installed no command or no session listener");
  }

  return {
    registration,
    sessionStart,
    verifyRegistrar: (): void => {
      verify(pi);
    },
  };
}

function registerCommandUnderTest(probes: CommandProbes): CommandUnderTest {
  return registerCommandWithCache(createCompletionCache(), undefined, undefined, probes);
}

for (const mode of ["json", "rpc"]) {
  for (const ending of ["success", "typed-failure", "missing", "throw"] as const) {
    test(`awaits delayed ${ending} output before registered settlement in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "delayed-update");
      const capture = createJsonCapture();
      const events: unknown[] = [];
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      let late!: () => void;
      // GEN-03: the update starts after the asynchronous generation check, so
      // the act waits for its first output.
      let markStarted!: () => void;
      const started = new Promise<void>((resolve) => {
        markStarted = resolve;
      });
      const origin = { kind: "command", commandId: "plugin update", invocationId: "run-list-1" };
      const progress = {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin,
          kind: "diagnostic",
          severity: "warning",
          needsReload: false,
          header: "Waiting.",
          lines: ["Pending."],
        },
      };
      const warning = {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin,
          kind: "prune-committed-warning",
          severity: "warning",
          needsReload: true,
          summary: "Prune committed; finalization needs attention.",
          scope: "project",
          cause: { causeChain: ["Saved."], truncated: false },
        },
      };
      const completion =
        ending === "missing"
          ? commandErrorEntry("plugin update", "run-list-1", "Command returned without an outcome.")
          : ending === "throw"
            ? commandErrorEntry("plugin update", "run-list-1", "Delayed failure.", true)
            : {
                customType: "claude-plugin",
                payload: {
                  schemaVersion: 1,
                  origin,
                  kind: "usage-error",
                  severity: "error",
                  needsReload: false,
                  message: "Update refused.",
                  usage: "Usage: update",
                },
              };
      const expected =
        ending === "success"
          ? [progress, warning]
          : ending === "throw"
            ? [progress, warning, completion]
            : [progress, completion];
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        appendAttempts: expected.length,
        capture: {
          entrySink: {
            appendEntry(customType, payload) {
              capture.entrySink.appendEntry(customType, payload);
              events.push({ customType, payload });
            },
          },
        },
        updatePlugins: async ({ ctx, run }) => {
          late = () => {
            notifyDiagnostic(ctx, run, "Late.", ["Ignored."]);
          };

          notifyDiagnostic(ctx, run, "Waiting.", ["Pending."]);
          markStarted();
          await pending;
          if (ending === "success" || ending === "throw") {
            notify(ctx, run, {
              kind: "prune-committed-warning",
              scope: "project",
              cause: new Error("Saved."),
            });
          }

          if (ending === "typed-failure") {
            notifyUsageError(ctx, run, { message: "Update refused.", usage: "Usage: update" });
          }

          if (ending === "throw") {
            throw new Error("Delayed failure.");
          }
        },
      });
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        cwd,
        get ui() {
          return capture.ui;
        },
      };

      // act
      const command = Promise.resolve(
        Reflect.apply(registration.handler, undefined, ["update", ctx]),
      ).then(() => {
        events.push("settled");
      });
      await started;
      const beforeRelease = [...events];
      release();
      await command;
      ctx.mode = "invalid-mode";
      late();

      // assert
      assert.deepStrictEqual(beforeRelease, [progress]);
      assert.deepStrictEqual(events, [...expected, "settled"]);
      assert.deepStrictEqual(capture.entries, expected);
      capture.assertValid();
      verifyRegistrar();
    });
  }
}

function commandErrorEntry(
  commandId: string,
  invocationId: string,
  message: string,
  needsReload = false,
): object {
  return {
    customType: "claude-plugin",
    payload: {
      schemaVersion: 1,
      kind: "internal-error",
      origin: { kind: "command", commandId, invocationId },
      severity: "error",
      needsReload,
      summary: "Command failed unexpectedly.",
      cause: { causeChain: [message], truncated: false },
    },
  };
}

for (const mode of ["json", "rpc"]) {
  for (const projectSucceeds of [true, false]) {
    test(`registered marketplace info preserves ${projectSucceeds ? "partial" : "total"} scope failures in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "info-failures");
      const records: MarketplaceRecord[] = [];
      for (const scope of ["project", "user"] as const) {
        const locations = locationsFor(scope, cwd);
        const record = { ...marketplaceRecordIn(locations.extensionRoot, "demo"), scope };
        records.push(record);

        await mkdir(path.dirname(record.manifestPath), { recursive: true });

        await writeFile(
          record.manifestPath,
          scope === "project" && projectSucceeds
            ? JSON.stringify({ name: "demo", owner: { name: "fixtures" }, plugins: [] })
            : "{",
        );

        await saveState(locations.extensionRoot, {
          schemaVersion: STATE_SCHEMA_VERSION,
          marketplaces: { demo: record },
        });
      }

      const capture = createJsonCapture();
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        capture,
        appendAttempts: 2,
      });
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        cwd,
        get ui() {
          return capture.ui;
        },
      };
      const origin = { kind: "command", commandId: "marketplace info", invocationId: "run-list-1" };
      const expected = [
        ...(projectSucceeds
          ? [
              {
                customType: "claude-plugin",
                payload: {
                  schemaVersion: 1,
                  origin,
                  kind: "marketplace-info",
                  severity: "info",
                  needsReload: false,
                  name: "demo",
                  scope: "project",
                  details: { autoupdate: false },
                  owner: { name: "fixtures" },
                  source: { sourceKind: "path", absPath: records[0]!.marketplaceRoot },
                },
              },
            ]
          : []),
        ...(projectSucceeds ? ["user"] : ["project", "user"]).map((scope) => ({
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin,
            kind: "plugin-info",
            severity: "error",
            needsReload: false,
            summary: "A plugin operation has failed.",
            marketplaceName: "demo",
            marketplaceScope: scope,
            marketplaceDetails: { autoupdate: false },
            plugin: {
              status: "failed",
              name: "demo",
              id: "demo",
              scope,
              reasons: ["unparseable"],
              componentsResolved: false,
            },
          },
        })),
      ];

      // act
      await Reflect.apply(registration.handler, undefined, ["marketplace info demo", ctx]);

      // assert
      assert.deepStrictEqual(capture.entries, expected);
      capture.assertValid();
      verifyRegistrar();
    });
  }

  test(`settles overlapping silent imports independently of lifecycle output in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "silent-imports");
    const capture = createJsonCapture();
    const events: unknown[] = [];
    const entrySink = {
      appendEntry(customType: string, payload: unknown): void {
        capture.entrySink.appendEntry(customType, payload);
        events.push({ customType, payload });
      },
    };
    let finishFirst!: () => void;
    let finishSecond!: () => void;
    const first = new Promise<void>((resolve) => {
      finishFirst = resolve;
    });
    const second = new Promise<void>((resolve) => {
      finishSecond = resolve;
    });
    // GEN-03: each command reaches its import after the asynchronous
    // generation check, so the two imports can arrive in either order. Each
    // takes the completion of its own invocation: taken by arrival order, the
    // second command could wait on the first's completion, which the act
    // releases only after the second command settles.
    const completions = new Map([
      ["run-a", first],
      ["run-b", second],
    ]);
    const ids = ["run-a", "run-b"];
    const late: Array<() => void> = [];
    const importClaudeSettings: ImportDelegate = async ({ ctx, run }) => {
      late.push(() => {
        notifyUsageInfo(ctx, run, "Too late.");
      });
      const completion =
        run.origin.kind === "command" ? completions.get(run.origin.invocationId) : undefined;
      assert.ok(completion !== undefined);
      await completion;
      return {
        addedMarketplaces: [],
        changedResources: false,
        diagnostics: [],
        installedPlugins: [],
        marketplaceFailures: [],
        skippedExistingMarketplaces: [],
        skippedExistingPlugins: [],
        sourceMismatches: [],
        unexpectedPluginFailures: [],
        warnings: [],
      };
    };

    const { registration, verifyRegistrar } = registerCommandWithCache(
      createCompletionCache(),
      undefined,
      importClaudeSettings,
      {
        runs: 2,
        capture: { entrySink },
        appendAttempts: 2,
        createInvocationId: () => ids.shift()!,
      },
    );
    const ctx = {
      mode,
      hasUI: mode === "tui" || mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };
    const independent = { ...entrySink, getAllTools: () => [], getCommands: () => [] };

    // act
    const firstCommand = Promise.resolve(
      Reflect.apply(registration.handler, undefined, ["import", ctx]),
    ).then(() => {
      events.push("settled-a");
    });
    notifyUsageInfo(ctx, openNotificationRun(independent, { kind: "hook" }), "Independent.");
    const secondCommand = Promise.resolve(
      Reflect.apply(registration.handler, undefined, ["import", ctx]),
    ).then(() => {
      events.push("settled-b");
    });
    notifyUsageInfo(ctx, openNotificationRun(independent, { kind: "load" }), "Independent.");
    finishSecond();
    await secondCommand;
    finishFirst();
    await firstCommand;

    // assert
    const expected = [
      ...["hook", "load"].map((kind) => ({
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind },
          kind: "usage-info",
          severity: "info",
          needsReload: false,
          usage: "Independent.",
        },
      })),
      commandErrorEntry("plugin import", "run-b", "Command returned without an outcome."),
      commandErrorEntry("plugin import", "run-a", "Command returned without an outcome."),
    ];
    assert.deepStrictEqual(capture.entries, expected);
    assert.deepStrictEqual(events, [
      expected[0],
      expected[1],
      expected[2],
      "settled-b",
      expected[3],
      "settled-a",
    ]);
    assert.strictEqual(late.length, 2);
    ctx.mode = "stale";
    for (const callback of late) {
      callback();
    }

    assert.deepStrictEqual(capture.entries, expected);
    assert.deepStrictEqual(ids, []);
    capture.assertValid();
    verifyRegistrar();
  });

  for (const recoveryFails of [false, true]) {
    test(`registered sink recovery ${recoveryFails ? "closes" : "reopens"} delivery in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "root-recovery");
      const attempts: object[] = [];
      const entrySink = {
        appendEntry(customType: string, payload: unknown): void {
          attempts.push({ customType, payload });
          if (attempts.length === 1 || (recoveryFails && attempts.length === 2)) {
            throw new Error("Append failed.");
          }
        },
      };
      let late: () => void = () => {
        throw new Error("Callback not captured");
      };

      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        capture: { entrySink },
        appendAttempts: recoveryFails ? 2 : 4,
        updatePlugins: ({ ctx, run }) => {
          late = () => {
            notifyUsageInfo(ctx, run, "Too late.");
          };

          notifyUsageInfo(ctx, run, "Before.");
          notify(ctx, run, {
            kind: "prune-committed-warning",
            scope: "user",
            cause: new Error("Saved."),
          });
          return Promise.reject(new Error("Later failure."));
        },
      });
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        cwd,
        get ui(): never {
          throw new Error("Unexpected UI");
        },
      };
      const origin = { kind: "command", commandId: "plugin update", invocationId: "run-list-1" };
      const expected = [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin,
            kind: "usage-info",
            severity: "info",
            needsReload: false,
            usage: "Before.",
          },
        },
        commandErrorEntry("plugin update", "run-list-1", "Append failed."),
        ...(recoveryFails
          ? []
          : [
              {
                customType: "claude-plugin",
                payload: {
                  schemaVersion: 1,
                  origin,
                  kind: "prune-committed-warning",
                  severity: "warning",
                  needsReload: true,
                  summary: "Prune committed; finalization needs attention.",
                  scope: "user",
                  cause: { causeChain: ["Saved."], truncated: false },
                },
              },
              commandErrorEntry("plugin update", "run-list-1", "Later failure.", true),
            ]),
      ];

      // act
      await Reflect.apply(registration.handler, undefined, ["update", ctx]);

      // assert
      assert.deepStrictEqual(attempts, expected);
      ctx.mode = "stale";
      late();
      assert.deepStrictEqual(attempts, expected);
      verifyRegistrar();
    });
  }

  for (const startup of [false, true]) {
    test(`registered ${startup ? "allocator" : "missing-outcome"} error cannot restart failed recovery in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "terminal-recovery");
      const attempts: object[] = [];
      const entrySink = {
        appendEntry(customType: string, payload: unknown): never {
          attempts.push({ customType, payload });
          throw new Error("Append failed.");
        },
      };
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: startup ? 0 : 1,
        capture: { entrySink },
        appendAttempts: 2,
        createInvocationId: () => {
          if (startup) {
            throw new Error("ID failed.");
          }

          return "run-list-1";
        },
        createRecoveryId: () => "recovery-a",
        updatePlugins: () => {
          assert.strictEqual(startup, false);
          return Promise.resolve();
        },
      });
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        cwd,
        get ui(): never {
          throw new Error("Unexpected UI");
        },
      };

      // act
      await Reflect.apply(registration.handler, undefined, ["update", ctx]);

      // assert
      const invocationId = startup ? "recovery-a" : "run-list-1";
      assert.deepStrictEqual(attempts, [
        commandErrorEntry(
          "plugin update",
          invocationId,
          startup ? "ID failed." : "Command returned without an outcome.",
        ),
        commandErrorEntry("plugin update", invocationId, "Append failed."),
      ]);
      verifyRegistrar();
    });
  }

  for (const stale of [false, true]) {
    test(`registered completion preserves a live ${stale ? "throwing" : "invalid"} mode failure in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "live-mode");
      const capture = createJsonCapture();
      let finished = false;
      const failure = new Error("Mode getter expired.");
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        updatePlugins: () => {
          finished = true;
          return Promise.resolve();
        },
      });
      const ctx = {
        cwd,
        get mode() {
          if (!finished) {
            return mode;
          }

          if (stale) {
            throw failure;
          }

          return "invalid-mode";
        },
        get ui() {
          return capture.ui;
        },
      };

      // act & assert
      await assert.rejects(
        async () => {
          await Reflect.apply(registration.handler, undefined, ["update", ctx]);
        },
        (error: unknown) => (stale ? error === failure : error instanceof UnsupportedModeError),
      );
      assert.deepStrictEqual(capture.entries, []);
      capture.assertValid();
      verifyRegistrar();
    });
  }

  for (const { name, emit, earlier } of [
    { name: "silent", emit: () => undefined, earlier: [] },
    {
      name: "diagnostic-only",
      emit: (ctx, run) => {
        notifyDiagnostic(ctx, run, "Warning.", ["Detail."]);
      },
      earlier: [
        { kind: "diagnostic", severity: "warning", header: "Warning.", lines: ["Detail."] },
      ],
    },
  ] satisfies Array<{
    name: string;
    emit: (ctx: NotificationContext, run: NotificationRun) => void;
    earlier: object[];
  }>) {
    test(`registered ${name} update completes with an error in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "missing-outcome");
      const capture = createJsonCapture();
      let late: () => void = () => {
        throw new Error("Callback not captured");
      };

      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        capture,
        appendAttempts: earlier.length + 1,
        updatePlugins: ({ ctx, run }) => {
          emit(ctx, run);
          late = () => {
            notifyUsageInfo(ctx, run, "Too late.");
          };

          return Promise.resolve();
        },
      });
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        cwd,
        get ui() {
          return capture.ui;
        },
      };
      const expected = [
        ...earlier.map((payload) => ({
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "command", commandId: "plugin update", invocationId: "run-list-1" },
            needsReload: false,
            ...payload,
          },
        })),
        commandErrorEntry("plugin update", "run-list-1", "Command returned without an outcome."),
      ];

      // act
      await Reflect.apply(registration.handler, undefined, ["update", ctx]);

      // assert
      assert.deepStrictEqual(capture.entries, expected);
      ctx.mode = "stale";
      late();
      assert.deepStrictEqual(capture.entries, expected);
      capture.assertValid();
      verifyRegistrar();
    });
  }

  for (const { args, commandId, payload } of [
    {
      args: "list --scope project",
      commandId: "plugin list",
      payload: { kind: "cascade", marketplaces: [] },
    },
    {
      args: "update --scope project",
      commandId: "plugin update",
      payload: { kind: "cascade", marketplaces: [], noOp: true },
    },
    {
      args: "pending --scope project",
      commandId: "plugin pending",
      payload: { kind: "reconcile-pending-empty" },
    },
    {
      args: "prune --scope project",
      commandId: "plugin prune",
      payload: { kind: "prune-empty", scope: "project" },
    },
    {
      args: "help",
      commandId: "plugin help",
      payload: {
        kind: "usage-info",
        usage: mode === "rpc" ? EXPECTED_SESSIONFUL_USAGE : EXPECTED_ONE_SHOT_USAGE,
      },
    },
  ]) {
    test(`registered ${args} accepts its empty or help outcome in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "valid-empty");
      const capture = createJsonCapture();
      const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1, capture });
      const ctx = {
        mode,
        hasUI: mode === "rpc",
        cwd,
        get ui() {
          return capture.ui;
        },
      };

      // act
      await Reflect.apply(registration.handler, undefined, [args, ctx]);

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            origin: { kind: "command", commandId, invocationId: "run-list-1" },
            severity: "info",
            needsReload: false,
            ...payload,
          },
        },
      ]);
      capture.assertValid();
      verifyRegistrar();
    });
  }

  test(`registered update reports a failed ID allocator before inventory in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "update-id-failure");
    const capture = createJsonCapture();
    const ids = mock<{ primary(): string; recovery(): string }>({
      exactParams: true,
      name: "invocation IDs",
    });
    when(() => ids.primary())
      .thenThrow(new Error("ID failed"))
      .times(1);
    when(() => ids.recovery())
      .thenReturn("recovery-a")
      .times(1);
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 0,
      capture,
      createInvocationId: () => ids.primary(),
      createRecoveryId: () => ids.recovery(),
      updatePlugins: () => {
        throw new Error("Unexpected update");
      },
    });
    const ctx = {
      mode,
      hasUI: mode === "tui" || mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };

    // act
    await Reflect.apply(registration.handler, undefined, ["update", ctx]);

    // assert
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          kind: "internal-error",
          origin: { kind: "command", commandId: "plugin update", invocationId: "recovery-a" },
          severity: "error",
          needsReload: false,
          summary: "Command failed unexpectedly.",
          cause: { causeChain: ["ID failed"], truncated: false },
        },
      },
    ]);
    capture.assertValid();
    verifyRegistrar();
    verify(ids);
  });

  test(`registered update delivers an unexpected failure before output in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "update-failure");
    const capture = createJsonCapture();
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 1,
      capture,
      updatePlugins: () => Promise.reject(new Error("Update failed.")),
    });
    const ctx = {
      mode,
      hasUI: mode === "tui" || mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };

    // act
    const completion = await Promise.resolve()
      .then(async () => {
        await Reflect.apply(registration.handler, undefined, ["update", ctx]);
      })
      .then(
        () => "fulfilled",
        () => "rejected",
      );

    // assert
    assert.strictEqual(completion, "fulfilled");
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          kind: "internal-error",
          origin: { kind: "command", commandId: "plugin update", invocationId: "run-list-1" },
          severity: "error",
          needsReload: false,
          summary: "Command failed unexpectedly.",
          cause: { causeChain: ["Update failed."], truncated: false },
        },
      },
    ]);
    capture.assertValid();
    verifyRegistrar();
  });

  test(`registered update retains equal earlier entries before failure in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "update-partial");
    const capture = createJsonCapture();
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 1,
      capture,
      appendAttempts: 3,
      updatePlugins: ({ ctx, run }) => {
        notifyUsageInfo(ctx, run, "Updated.");
        notifyUsageInfo(ctx, run, "Updated.");
        return Promise.reject(new Error("Update failed."));
      },
    });
    const ctx = {
      mode,
      hasUI: mode === "tui" || mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };
    const earlierEntry = {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        kind: "usage-info",
        origin: { kind: "command", commandId: "plugin update", invocationId: "run-list-1" },
        severity: "info",
        needsReload: false,
        usage: "Updated.",
      },
    };

    // act
    await Reflect.apply(registration.handler, undefined, ["update", ctx]);

    // assert
    assert.deepStrictEqual(capture.entries, [
      earlierEntry,
      earlierEntry,
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          kind: "internal-error",
          origin: { kind: "command", commandId: "plugin update", invocationId: "run-list-1" },
          severity: "error",
          needsReload: false,
          summary: "Command failed unexpectedly.",
          cause: { causeChain: ["Update failed."], truncated: false },
        },
      },
    ]);
    capture.assertValid();
    verifyRegistrar();
  });
}

for (const mode of ["json", "rpc"]) {
  for (const { args, commandId } of [
    { args: "list --scope project", commandId: "plugin list" },
    { args: "ls --scope project", commandId: "plugin list" },
  ]) {
    test(`registered ${JSON.stringify(args)} appends a complete cascade in ${mode} without UI access`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "machine-list");
      await seedProjectMarketplace(cwd, "demo");
      const manifestPath = marketplaceRecordIn(cwd, "demo").manifestPath;
      await mkdir(path.dirname(manifestPath), { recursive: true });
      await writeFile(
        manifestPath,
        JSON.stringify({ name: "demo", owner: { name: "fixtures" }, plugins: [] }),
      );
      const capture = createJsonCapture();
      const ids = mock<{ createInvocationId(): string }>({
        exactParams: true,
        name: "invocation IDs",
      });
      when(() => ids.createInvocationId())
        .thenReturn("run-list-1")
        .times(1);
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        capture,
        createInvocationId: () => ids.createInvocationId(),
      });
      const ctx = {
        mode,
        hasUI: mode === "tui" || mode === "rpc",
        cwd,
        get ui() {
          return capture.ui;
        },
      };

      // act
      try {
        await Reflect.apply(registration.handler, undefined, [args, ctx]);
      } catch {
        // The retained capture ledger below must expose caught delivery failures.
      }

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            kind: "cascade",
            origin: { kind: "command", commandId, invocationId: "run-list-1" },
            severity: "info",
            needsReload: false,
            tally: { label: "Plugin list", success: { count: 0 }, failures: 0, warnings: 0 },
            marketplaces: [{ name: "demo", scope: "project", plugins: [] }],
          },
        },
      ]);
      capture.assertValid();
      verifyRegistrar();
      verify(ids);
    });
  }
}

for (const mode of ["json", "rpc"] as const) {
  for (const args of ["browse", "", " \t "]) {
    test(`registered ${JSON.stringify(args)} refuses each browse invocation in ${mode} without UI access, reading state only for the gate checks`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "browse-refusal");
      const capture = createJsonCapture();
      let cwdReads = 0;
      let invocation = 0;
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 2,
        capture,
        appendAttempts: 2,
        createInvocationId: () => `browse-run-${++invocation}`,
      });
      const ctx = {
        mode,
        hasUI: mode === "rpc",
        // ISO-03, GEN-03: the scope-roots check and the generation check are the
        // readers of the working directory.
        get cwd(): string {
          cwdReads += 1;
          return cwd;
        },
        get ui() {
          return capture.ui;
        },
      };

      // act
      await Reflect.apply(registration.handler, undefined, [args, ctx]);
      await Reflect.apply(registration.handler, undefined, [args, ctx]);

      // assert
      assert.deepStrictEqual(
        capture.entries,
        ["browse-run-1", "browse-run-2"].map((invocationId) => ({
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            kind: "usage-error",
            origin: { kind: "command", commandId: "plugin browse", invocationId },
            severity: "error",
            needsReload: false,
            message: `Browse is unavailable in ${mode} mode. Use /claude:plugin list instead.`,
            usage: "Usage: /claude:plugin browse",
          },
        })),
      );
      assert.strictEqual(cwdReads, 4);
      assert.deepStrictEqual(await retryTree(cwd), []);
      capture.assertValid();
      verifyRegistrar();
    });
  }
}

for (const mode of ["json", "rpc"] as const) {
  for (const { args, commandId, message, usage } of [
    {
      args: "errors extra",
      commandId: "plugin errors",
      message: "errors takes no arguments.",
      usage: "Usage: /claude:plugin errors",
    },
    {
      args: "help marketplace extra",
      commandId: "plugin help",
      message: "Too many arguments.",
      usage: "Usage: /claude:plugin help [marketplace|search]",
    },
    {
      args: "help invalid",
      commandId: "plugin help",
      message: 'Unknown help topic: "invalid".',
      usage: "Usage: /claude:plugin help [marketplace|search]",
    },
    {
      args: "marketplace help extra",
      commandId: "marketplace help",
      message: "marketplace help takes no arguments.",
      usage: "Usage: /claude:plugin marketplace help",
    },
  ]) {
    test(`registered ${args} retains its recognized identity in ${mode}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "help-origin");
      const capture = createJsonCapture();
      const { registration, verifyRegistrar } = registerCommandUnderTest({
        runs: 1,
        capture,
        createInvocationId: () => "help-run",
      });
      const ctx = {
        mode,
        hasUI: mode === "rpc",
        cwd,
        get ui() {
          return capture.ui;
        },
      };

      // act
      await Reflect.apply(registration.handler, undefined, [args, ctx]);

      // assert
      assert.deepStrictEqual(capture.entries, [
        {
          customType: "claude-plugin",
          payload: {
            schemaVersion: 1,
            kind: "usage-error",
            severity: "error",
            needsReload: false,
            origin: { kind: "command", commandId, invocationId: "help-run" },
            message,
            usage,
          },
        },
      ]);
      capture.assertValid();
      verifyRegistrar();
    });
  }

  test(`keeps overlapping import runs and independent roots ordered in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "overlapping-imports");
    const capture = createJsonCapture();
    let finishFirst!: () => void;
    let finishSecond!: () => void;
    const first = new Promise<void>((resolve) => {
      finishFirst = resolve;
    });
    const second = new Promise<void>((resolve) => {
      finishSecond = resolve;
    });
    const completions = [first, second];
    // GEN-03: each command reaches its import after the asynchronous
    // generation check, so the act waits for each import to start.
    const starts: (() => void)[] = [];
    const started = [0, 1].map(
      () =>
        new Promise<void>((resolve) => {
          starts.push(resolve);
        }),
    );
    const invocationIds = ["run-a", "run-b"];
    const importClaudeSettings: ImportDelegate = async ({ ctx, run }) => {
      const completion = completions.shift()!;
      notifyUsageInfo(ctx, run, "same");
      notifyUsageInfo(ctx, run, "same");
      starts.shift()!();
      await completion;
      notifyUsageInfo(ctx, run, "same");
      return {
        addedMarketplaces: [],
        changedResources: false,
        diagnostics: [],
        installedPlugins: [],
        marketplaceFailures: [],
        skippedExistingMarketplaces: [],
        skippedExistingPlugins: [],
        sourceMismatches: [],
        unexpectedPluginFailures: [],
        warnings: [],
      };
    };

    const { registration, verifyRegistrar } = registerCommandWithCache(
      createCompletionCache(),
      undefined,
      importClaudeSettings,
      { runs: 2, capture, appendAttempts: 6, createInvocationId: () => invocationIds.shift()! },
    );
    const ctx = {
      mode,
      hasUI: mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };
    const independentRoot = { ...capture.entrySink, getAllTools: () => [], getCommands: () => [] };

    // act
    const firstCommand: unknown = Reflect.apply(registration.handler, undefined, [
      "import --scope project",
      ctx,
    ]);
    await started[0];
    notifyUsageInfo(ctx, openNotificationRun(independentRoot, { kind: "hook" }), "same");
    const secondCommand: unknown = Reflect.apply(registration.handler, undefined, [
      "import --scope project",
      ctx,
    ]);
    await started[1];
    notifyUsageInfo(ctx, openNotificationRun(independentRoot, { kind: "load" }), "same");
    finishSecond();
    await secondCommand;
    finishFirst();
    await firstCommand;

    // assert
    assert.deepStrictEqual(
      capture.entries,
      [
        { kind: "command", commandId: "plugin import", invocationId: "run-a" },
        { kind: "command", commandId: "plugin import", invocationId: "run-a" },
        { kind: "hook" },
        { kind: "command", commandId: "plugin import", invocationId: "run-b" },
        { kind: "command", commandId: "plugin import", invocationId: "run-b" },
        { kind: "load" },
        { kind: "command", commandId: "plugin import", invocationId: "run-b" },
        { kind: "command", commandId: "plugin import", invocationId: "run-a" },
      ].map((origin) => ({
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          kind: "usage-info",
          severity: "info",
          needsReload: false,
          origin,
          usage: "same",
        },
      })),
    );
    assert.deepStrictEqual(invocationIds, []);
    capture.assertValid();
    verifyRegistrar();
  });

  test(`only a fresh enable attempts a missing optional dependency in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "enable-optional");
    const state = await seedPrunableScope("project", cwd);
    const plugin = state.marketplaces.mp!.plugins.orphan!;
    await writeFile(
      path.join(plugin.resolvedSource, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "orphan", version: "1.0.0", optionalDependencies: ["gone"] }),
    );
    const capture = createJsonCapture();
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 2,
      capture,
      appendAttempts: 2,
    });
    const ctx = {
      mode,
      hasUI: mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };

    // act
    await Reflect.apply(registration.handler, undefined, [
      "disable orphan@mp --scope project",
      ctx,
    ]);
    await Reflect.apply(registration.handler, undefined, ["enable orphan@mp --scope project", ctx]);

    // assert
    assert.doesNotMatch(JSON.stringify(capture.entries[0]), /gone@mp/u);
    assert.match(JSON.stringify(capture.entries[1]), /gone@mp/u);
    capture.assertValid();
    verifyRegistrar();
  });

  test(`keeps the enable origin through delegated installation in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "enable-delegation");
    const state = await seedPrunableScope("project", cwd);
    const plugin = state.marketplaces.mp!.plugins.orphan!;
    plugin.enabled = false;
    const sourceSkill = path.join(plugin.resolvedSource, "skills", "orphan-skill", "SKILL.md");
    await mkdir(path.dirname(sourceSkill), { recursive: true });
    await writeFile(sourceSkill, "---\nname: orphan-skill\ndescription: A skill\n---\nbody\n");
    const locations = locationsFor("project", cwd);
    await rm(path.join(locations.skillsTargetDir, "orphan-skill"), { recursive: true });
    await saveState(locations.extensionRoot, state);
    const capture = createJsonCapture();
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 1,
      capture,
      createInvocationId: () => "enable-run",
    });
    const ctx = {
      mode,
      hasUI: mode === "rpc",
      cwd,
      get ui() {
        return capture.ui;
      },
    };

    // act
    await Reflect.apply(registration.handler, undefined, ["enable orphan@mp --scope project", ctx]);

    // assert
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          kind: "cascade",
          severity: "info",
          needsReload: true,
          origin: { kind: "command", commandId: "plugin enable", invocationId: "enable-run" },
          marketplaces: [
            {
              name: "mp",
              scope: "project",
              plugins: [
                {
                  name: "orphan",
                  id: "orphan@mp",
                  scope: "project",
                  status: "installed",
                  version: "1.0.0",
                  reasons: [],
                },
              ],
            },
          ],
        },
      },
    ]);
    assert.strictEqual(
      await readFile(path.join(locations.skillsTargetDir, "orphan-skill", "SKILL.md"), "utf8"),
      "---\nname: orphan-skill\ndescription: A skill\n" +
        `pi-claude-marketplace: {"names":["orphan:orphan-skill","orphan-skill"],"pluginRoot":"${plugin.resolvedSource}","pluginData":"${path.join(locations.extensionRoot, "data", "mp", "orphan")}"}\n` +
        "---\nbody\n",
    );
    assert.strictEqual(
      (await loadState(locations.extensionRoot)).marketplaces.mp!.plugins.orphan!.enabled,
      true,
    );
    capture.assertValid();
    verifyRegistrar();
  });
}

for (const mode of ["", "JSON", " json", "rpc ", "ｊｓｏｎ", "jsоn", "unknown"]) {
  test(`registered command rejects ${JSON.stringify(mode)} before routing or probing`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "unsupported-mode");
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 0,
      createInvocationId: () => {
        throw new Error("Unexpected ID allocation");
      },
    });
    const work: string[] = [];
    const ctx = {
      mode,
      get cwd() {
        work.push("route");
        return cwd;
      },
    };
    const originalPath = process.env.PATH;

    // act & assert
    assert.throws(
      () => Reflect.apply(registration.handler, undefined, ["install alpha@demo", ctx]),
      (error: unknown) => {
        assert.ok(error instanceof UnsupportedModeError);
        assert.strictEqual(error.mode, mode);
        return true;
      },
    );
    assert.deepStrictEqual(work, []);
    assert.deepStrictEqual(await retryTree(cwd), []);
    assert.strictEqual(process.env.PATH, originalPath);
    verifyRegistrar();
  });
}

test("runs the routed command inside the supplied foreground runner", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "foreground-runner");
  const capture = createJsonCapture();
  const log: string[] = [];
  const { registration, verifyRegistrar } = registerCommandUnderTest({
    runs: 1,
    capture: {
      entrySink: {
        appendEntry: (customType, payload) => {
          log.push("append");
          capture.entrySink.appendEntry(customType, payload);
        },
      },
    },
    createInvocationId: () => "help-run",
    runForeground: async (command) => {
      log.push("enter");
      await command();
      log.push("exit");
    },
  });
  const ctx = {
    mode: "json",
    hasUI: false,
    cwd,
    get ui() {
      return capture.ui;
    },
    // RELOADCMD-D1: only a reload that asked for one runs Pi's reload.
    reload: (): Promise<void> => {
      log.push("reload");
      return Promise.resolve();
    },
  };

  // act
  await Reflect.apply(registration.handler, undefined, ["help", ctx]);

  // assert
  assert.deepStrictEqual(log, ["enter", "append", "exit"]);
  assert.deepStrictEqual(capture.entries, [
    {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        kind: "usage-info",
        severity: "info",
        needsReload: false,
        origin: { kind: "command", commandId: "plugin help", invocationId: "help-run" },
        usage: EXPECTED_ONE_SHOT_USAGE,
      },
    },
  ]);
  capture.assertValid();
  verifyRegistrar();
});

test("refuses an unsupported mode before it enters the foreground runner", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "foreground-mode");
  const log: string[] = [];
  const { registration, verifyRegistrar } = registerCommandUnderTest({
    runs: 0,
    runForeground: async (command) => {
      log.push("enter");
      await command();
    },
  });
  const ctx = { mode: "unknown", cwd };

  // act & assert
  assert.throws(
    () => Reflect.apply(registration.handler, undefined, ["help", ctx]),
    (error: unknown) => {
      assert.ok(error instanceof UnsupportedModeError);
      assert.strictEqual(error.mode, "unknown");
      return true;
    },
  );
  assert.deepStrictEqual(log, []);
  verifyRegistrar();
});

/**
 * RELOADCMD-D1: a plain rpc command context whose `reload` logs and then makes
 * every getter and method throw, as Pi makes the context stale once it reloads.
 */
function reloadingContext(
  cwd: string,
  capture: { readonly ui: unknown },
  idle: boolean,
  log: string[],
): object {
  let stale = false;
  const live = <T>(value: T): T => {
    if (stale) {
      throw new Error("context is stale");
    }

    return value;
  };

  return {
    get mode() {
      return live("rpc");
    },
    get hasUI() {
      return live(true);
    },
    get cwd() {
      return live(cwd);
    },
    get ui() {
      live(undefined);
      return capture.ui;
    },
    isIdle: (): boolean => live(idle),
    reload: (): Promise<void> => {
      live(undefined);
      log.push("reload");
      stale = true;
      return Promise.resolve();
    },
  };
}

/** A terminal Pi that opens the browser of a registration and counts the reloads it is asked for. */
function browserHost(cwd: string, idle: boolean, reload: () => Promise<void>) {
  type Factory = Parameters<ExtensionCommandContext["ui"]["custom"]>[0];
  let reloads = 0;
  const notices: string[] = [];
  const theme = {
    fg: (_color: string, text: string) => text,
    bold: (text: string) => text,
    inverse: (text: string) => text,
  };

  async function open(registration: CommandRegistration) {
    let mounted!: (view: Awaited<ReturnType<Factory>>) => void;
    const mounting = new Promise<Awaited<ReturnType<Factory>>>((resolve) => {
      mounted = resolve;
    });
    const custom = (factory: Factory) =>
      new Promise<null>((resolve, reject) => {
        const tui = { terminal: { columns: 100, rows: 32 }, requestRender: () => undefined };
        const done = () => {
          resolve(null);
        };

        Promise.resolve(
          factory(
            tui as Parameters<Factory>[0],
            theme as unknown as Parameters<Factory>[1],
            {} as unknown as Parameters<Factory>[2],
            done,
          ),
        ).then(mounted, reject);
      });
    const ctx = {
      mode: "tui",
      hasUI: true,
      cwd,
      ui: { custom, notify: (message: string) => notices.push(message) },
      isIdle: () => idle,
      isProjectTrusted: () => true,
      reload: () => {
        reloads++;
        return reload();
      },
    };
    const command = registration.handler("browse", ctx as unknown as ExtensionCommandContext);
    const view = await mounting;
    const screen = () => view.render(100).join("\n");
    async function press(...keys: string[]) {
      for (const key of keys) {
        screen();
        view.handleInput?.(key);
        while (/^ {2}(?:Working|\w+ing .+)…/mu.test(screen())) {
          await setTimeout(5);
        }
      }

      return screen();
    }

    return { command, screen, press };
  }

  return { open, notices, reloads: () => reloads };
}

test("RELOADCMD-D1: a registered reload runs Pi's reload after the foreground runner returned", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reload-rpc");
  const capture = createJsonCapture();
  const log: string[] = [];
  const { registration, verifyRegistrar } = registerCommandUnderTest({
    runs: 1,
    capture: {
      entrySink: {
        appendEntry: (customType, payload) => {
          log.push("append");
          capture.entrySink.appendEntry(customType, payload);
        },
      },
    },
    createInvocationId: () => "reload-run",
    runForeground: async (command) => {
      log.push("enter");
      await command();
      log.push("exit");
    },
  });
  const ctx = reloadingContext(cwd, capture, true, log);

  // act
  await Reflect.apply(registration.handler, undefined, ["reload", ctx]);

  // assert
  assert.deepStrictEqual(log, ["enter", "append", "exit", "reload"]);
  assert.deepStrictEqual(capture.entries, [
    {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        kind: "reload-started",
        severity: "info",
        needsReload: false,
        origin: { kind: "command", commandId: "plugin reload", invocationId: "reload-run" },
      },
    },
  ]);
  capture.assertValid();
  verifyRegistrar();
});

test("RELOADCMD-D1: a registered reload in a busy session refuses and never runs Pi's reload", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reload-busy");
  const capture = createJsonCapture();
  const log: string[] = [];
  const { registration, verifyRegistrar } = registerCommandUnderTest({
    runs: 1,
    capture,
    createInvocationId: () => "reload-run",
  });
  const ctx = reloadingContext(cwd, capture, false, log);

  // act
  await Reflect.apply(registration.handler, undefined, ["reload", ctx]);

  // assert
  assert.deepStrictEqual(log, []);
  assert.deepStrictEqual(capture.entries, [
    {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        kind: "usage-error",
        severity: "error",
        needsReload: false,
        origin: { kind: "command", commandId: "plugin reload", invocationId: "reload-run" },
        message: "The session is busy, so plugins were not reloaded. Ask again once it is idle.",
        usage: "",
      },
    },
  ]);
  capture.assertValid();
  verifyRegistrar();
});

test("RELOADCMD-D1: completions offer reload before any session starts", async (t) => {
  // arrange
  await createHermeticScope(t, "reload-completions");
  // MSEL-01: each lookup takes one inventory snapshot.
  const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });

  // act
  const suggestions = await registration.getArgumentCompletions?.("re");

  // assert
  assert.deepStrictEqual(suggestions, [
    { label: "reinstall", value: "reinstall " },
    { label: "reset", value: "reset " },
    { label: "reload", value: "reload " },
  ]);
  verifyRegistrar();
});

test("a stale command mode getter prevents routing and inventory reads", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "stale-mode");
  const { registration, verifyRegistrar } = registerCommandUnderTest({
    runs: 0,
    createInvocationId: () => {
      throw new Error("Unexpected ID allocation");
    },
  });
  const stale = new Error("context is stale");
  const work: string[] = [];
  const ctx = {
    get mode(): string {
      throw stale;
    },
    get cwd() {
      work.push("route");
      return cwd;
    },
  };

  // act & assert
  assert.throws(
    () => Reflect.apply(registration.handler, undefined, ["install alpha@demo", ctx]),
    (error: unknown) => error === stale,
  );
  assert.deepStrictEqual(work, []);
  assert.deepStrictEqual(await retryTree(cwd), []);
  verifyRegistrar();
});

function createBootstrapGitOps(sourceTree: string): EdgeDeps["gitOps"] {
  const git = createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: ["https://github.com/anthropics/claude-plugins-official.git"],
    cloneFixture: { boundary: "local", sourceDir: sourceTree },
  });
  return {
    ...git.gitOps,
    async clone(cloneOptions) {
      const { auth: _auth, ...transportOptions } = cloneOptions;
      await git.gitOps.clone(transportOptions);
    },
  };
}

/**
 * Drive the captured session-start listener against a strict session context and
 * hand back the provider factory it installed.
 */
function installAutocompleteWrapper(): WrapperUnderTest {
  const { sessionStart, verifyRegistrar } = registerCommandUnderTest({ runs: 0 });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "session UI" });
  const providerFactory = It.willCapture<AutocompleteProviderFactory>("provider factory");
  when(() => {
    ui.addAutocompleteProvider(providerFactory);
  })
    .thenReturn()
    .times(1);
  const listener = It.willCapture<(data: string) => undefined>("terminal input listener");
  when(() => ui.onTerminalInput(listener))
    .thenReturn(() => undefined)
    .times(1);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "session context" });
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(2);

  when(() => ctx.mode)
    .thenReturn("tui")
    .times(1);
  sessionStart(SESSION_START, ctx);

  const wrap = providerFactory.value;
  if (wrap === undefined) {
    throw new Error("the session start listener installed no autocomplete provider");
  }

  return {
    wrap,
    pressKey: (data): void => {
      listener.value?.(data);
    },
    verifyBoundary: (): void => {
      verifyRegistrar();
      verify(ctx);
      verify(ui);
    },
  };
}

describe("registerClaudePluginCommand", () => {
  test("registers the slash command once under its published description (D-04)", async (t) => {
    // arrange
    await createHermeticScope(t, "command-description");
    const expectedDescription = EXPECTED_COMMAND_DESCRIPTION;

    // act
    const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 0 });

    // assert
    assert.deepStrictEqual(registration.description, expectedDescription);
    verifyRegistrar();
  });

  test("hands the argument text and the command context to the subcommand router (D-04)", async (t) => {
    // arrange
    await createHermeticScope(t, "command-handler");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, undefined, 3);
    // RELOADCMD-D1: the unknown-subcommand usage reads the host once.
    when(() => ctx.hasUI)
      .thenReturn(true)
      .times(1);
    const routing = createHooksRouting(createHooksRuntime(), { readHooksJson });
    const claims = t.mock.fn(routing.hookNameClaims);
    const { registration, verifyRegistrar } = registerCommandWithCache(
      createCompletionCache(),
      { ...routing, hookNameClaims: claims },
      undefined,
      { runs: 1 },
    );
    const expectedNotifications: readonly Notification[] = [
      {
        message: `Unknown subcommand: "frobnicate".\n\n${EXPECTED_SESSIONFUL_USAGE}`,
        severity: "error",
      },
    ];

    // act
    await registration.handler("frobnicate", ctx);

    // assert
    assert.strictEqual(claims.mock.callCount(), 1);
    assert.deepStrictEqual(notifications, expectedNotifications);
    verifyBoundary();
    verifyRegistrar();
  });

  for (const { commandLine, scope, untouchedScope } of [
    { commandLine: "prune", scope: "user", untouchedScope: "project" },
    { commandLine: "prune --scope project", scope: "project", untouchedScope: "user" },
  ] as const) {
    test(`registered ${commandLine} removes one orphan only from ${scope} scope`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, `prune-${scope}`);
      const seeded = await seedPrunableScope(scope, cwd);
      await seedPrunableScope(untouchedScope, cwd);
      const selected = locationsFor(scope, cwd);
      const untouched = locationsFor(untouchedScope, cwd);
      const untouchedState = await readFile(untouched.stateJsonPath, "utf8");
      const untouchedTree = await retryTree(untouched.scopeRoot);
      const lockSpy = t.mock.method(lockfile, "lock");
      // ISO-03, GEN-03: the scope-roots check and the generation check read the
      // working directory, then the handler.
      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
        1,
        {
          value: cwd,
          reads: 3,
        },
        3,
      );
      // The one run is the only probe: the prune notification renders from it.
      const { registration, verifyRegistrar } = registerCommandWithCache(
        createCompletionCache(),
        createHooksRouting(createHooksRuntime(), { readHooksJson }),
        undefined,
        { runs: 1 },
      );

      // act
      await registration.handler(commandLine, ctx);

      // assert
      assert.deepStrictEqual(await loadState(selected.extensionRoot), {
        ...seeded,
        marketplaces: { mp: { ...seeded.marketplaces.mp, plugins: {} } },
      });
      await assert.rejects(
        readFile(path.join(selected.skillsTargetDir, "orphan-skill", "SKILL.md")),
      );
      assert.strictEqual(await readFile(untouched.stateJsonPath, "utf8"), untouchedState);
      assert.deepStrictEqual(await retryTree(untouched.scopeRoot), untouchedTree);
      assert.strictEqual(
        await readFile(path.join(untouched.skillsTargetDir, "orphan-skill", "SKILL.md"), "utf8"),
        "---\nname: orphan-skill\n---\nbody\n",
      );
      assert.deepStrictEqual(notifications, [
        {
          message: `● mp [${scope}]\n  ○ orphan v1.0.0 (uninstalled) {dependency pruned}\n\n/reload to pick up changes`,
        },
      ]);
      // The state guard, then separate scope locks for package and clone cleanup.
      assert.strictEqual(lockSpy.mock.callCount(), 3);
      verifyBoundary();
      verifyRegistrar();
    });
  }

  for (const { operand, diagnostic } of [
    { operand: "orphan@mp", diagnostic: "Too many arguments." },
    { operand: "--unknown", diagnostic: 'Unknown flag: "--unknown".' },
    { operand: "--local", diagnostic: 'Unknown flag: "--local".' },
    { operand: "--keep-data", diagnostic: 'Unknown flag: "--keep-data".' },
    { operand: "--prune", diagnostic: 'Unknown flag: "--prune".' },
    { operand: "-y", diagnostic: 'Unknown flag: "-y".' },
  ] as const) {
    test(`registered prune rejects ${operand} before reaching state`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "prune-rejected");
      await seedPrunableScope("user", cwd);
      await seedPrunableScope("project", cwd);
      const user = locationsFor("user", cwd);
      const project = locationsFor("project", cwd);
      const userState = await readFile(user.stateJsonPath, "utf8");
      const projectState = await readFile(project.stateJsonPath, "utf8");
      const userTree = await retryTree(user.scopeRoot);
      const projectTree = await retryTree(project.scopeRoot);
      const lockSpy = t.mock.method(lockfile, "lock");
      // ISO-03, GEN-03: only the scope-roots check and the generation check read the
      // working directory.
      const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
        1,
        { value: cwd, reads: 2 },
        3,
      );
      // One run per invocation, usage errors included; the usage error probes nothing.
      const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });

      // act
      await registration.handler(`prune ${operand}`, ctx);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: `${diagnostic}\n\nUsage: /claude:plugin prune [--scope user|project] [--dry-run]`,
          severity: "error",
        },
      ]);
      assert.strictEqual(await readFile(user.stateJsonPath, "utf8"), userState);
      assert.strictEqual(await readFile(project.stateJsonPath, "utf8"), projectState);
      assert.deepStrictEqual(await retryTree(user.scopeRoot), userTree);
      assert.deepStrictEqual(await retryTree(project.scopeRoot), projectTree);
      assert.strictEqual(lockSpy.mock.callCount(), 0);
      verifyBoundary();
      verifyRegistrar();
    });
  }

  test("shares the supplied lifecycle routing owner with registered import execution", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "import-routing-owner");
    // ISO-03, GEN-03: the scope-roots check and the generation check read the
    // working directory, then the handler.
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
      0,
      {
        value: cwd,
        reads: 3,
      },
      2,
    );
    const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
    let forwardedHooksRouting: unknown;
    let selectedScopes: readonly string[] = [];
    const importClaudeSettings: ImportDelegate = (options) => {
      forwardedHooksRouting = Reflect.get(options, "hooksRouting");
      selectedScopes = options.selectedScopes;
      return Promise.resolve({
        addedMarketplaces: [],
        changedResources: false,
        diagnostics: [],
        installedPlugins: [],
        marketplaceFailures: [],
        skippedExistingMarketplaces: [],
        skippedExistingPlugins: [],
        sourceMismatches: [],
        unexpectedPluginFailures: [],
        warnings: [],
      });
    };

    // The one run is the only probe: import emits nothing here.
    const { registration, verifyRegistrar } = registerCommandWithCache(
      createCompletionCache(),
      hooksRouting,
      importClaudeSettings,
      { runs: 1 },
    );

    // act
    await registration.handler("import --scope project", ctx);

    // assert
    assert.deepStrictEqual(selectedScopes, ["project"]);
    assert.strictEqual(forwardedHooksRouting, hooksRouting);
    assert.deepStrictEqual(notifications, []);
    verifyBoundary();
    verifyRegistrar();
  });

  test("resolves argument completions against the working directory the callback runs in (D-04)", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "completion-cwd");
    const laterRoot = await mkdtemp(path.join(tmpdir(), "register-completion-later-"));
    t.after(async () => {
      await rm(laterRoot, { recursive: true, force: true });
    });
    await seedProjectMarketplace(scope.cwd, "registration-mp");
    await seedProjectMarketplace(laterRoot, "invocation-mp");
    // MSEL-01: the lookup takes one inventory snapshot.
    const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });
    const expectedCandidates = [{ label: "invocation-mp", value: "list invocation-mp " }];
    process.chdir(laterRoot);

    // act
    const candidates = await registration.getArgumentCompletions?.("list ");

    // assert
    assert.deepStrictEqual(candidates, expectedCandidates);
    verifyRegistrar();
  });

  test("a failed argument completion lookup offers no completion instead of rejecting (NFR-2)", async (t) => {
    // arrange
    await createHermeticScope(t, "completion-failure");
    const removedRoot = await mkdtemp(path.join(tmpdir(), "register-completion-removed-"));
    t.after(async () => {
      await rm(removedRoot, { recursive: true, force: true });
    });
    const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 0 });
    // Node keeps the last answer of `process.cwd()`, so nothing may read it
    // between the move and the removal.
    process.chdir(removedRoot);
    await rm(removedRoot, { recursive: true });

    // act
    const candidates = await registration.getArgumentCompletions?.("uninstall ");

    // assert
    assert.strictEqual(candidates, null);
    verifyRegistrar();
  });

  test("classifies install completions for the MCP implementation each lookup reads (D-P6-22, MSEL-01)", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "completion-implementation");
    const marketplace = "sse-mp";
    await seedProjectMarketplace(scope.cwd, marketplace);
    await seedSseMarketplaceTree(scope.cwd, marketplace);
    const completionCache = createCompletionCache();
    const pi = mock<PiRegistrar>({ exactParams: true, name: "extension API" });
    const commandOptions = It.willCapture<CommandRegistration>("claude:plugin registration");
    when(() => {
      pi.registerCommand("claude:plugin", commandOptions);
    })
      .thenReturn()
      .times(1);
    when(() => {
      pi.on("session_start", It.willCapture<SessionStartListener>("session start listener"));
    })
      .thenReturn()
      .times(1);
    const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
    // Registration reads no inventory: the strict handle states no inventory
    // read until registration returns.
    registerClaudePluginCommand(
      pi,
      createEdgeDeps(completionCache),
      hooksRouting,
      createPluginUpdateOperations(hooksRouting, completionCache).updatePlugins,
    );
    const registration = commandOptions.value;
    assert.ok(registration !== undefined, "the registration glue installed no command");
    const expectedAdapterCandidates = [
      { label: "events@sse-mp", value: "install --scope project events@sse-mp " },
      { label: "plain@sse-mp", value: "install --scope project plain@sse-mp " },
    ];
    const expectedBuiltinCandidates = [
      { label: "plain@sse-mp", value: "install --scope project plain@sse-mp " },
    ];

    // act
    expectSoftDepProbes(pi, 1, [], [adapterCommand()]);
    const adapterCandidates = await registration.getArgumentCompletions?.(
      "install --scope project ",
    );
    expectSoftDepProbes(pi, 1, [], [builtinMcpCommand()]);
    const builtinCandidates = await registration.getArgumentCompletions?.(
      "install --scope project ",
    );

    // assert
    assert.deepStrictEqual(adapterCandidates, expectedAdapterCandidates);
    assert.deepStrictEqual(builtinCandidates, expectedBuiltinCandidates);
    verify(pi);
  });

  test("keeps supplied lifecycle completion-cache hits isolated between registrations", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "completion-cache");
    const marketplace = "cache-mp";
    await seedProjectMarketplace(scope.cwd, marketplace);
    await seedSseMarketplaceTree(scope.cwd, marketplace);
    const cachePath = await locationsFor("project", scope.cwd).pluginCacheFile(marketplace);
    const plainRoot = path.join(scope.cwd, "marketplaces", marketplace, "plugins", "plain");
    // MSEL-01: each lookup takes one inventory snapshot.
    const owner = registerCommandUnderTest({ runs: 2 });
    const peer = registerCommandUnderTest({ runs: 1 });
    const expectedOwnerCandidates = [
      { label: "events@cache-mp", value: "install --scope project events@cache-mp " },
      { label: "plain@cache-mp", value: "install --scope project plain@cache-mp " },
    ];
    const expectedPeerCandidates = [
      { label: "events@cache-mp", value: "install --scope project events@cache-mp " },
    ];

    // act
    const firstCandidates = await owner.registration.getArgumentCompletions?.(
      "install --scope project ",
    );
    await rm(cachePath);
    await rm(plainRoot, { recursive: true });
    const ownerCandidates = await owner.registration.getArgumentCompletions?.(
      "install --scope project ",
    );
    const peerCandidates = await peer.registration.getArgumentCompletions?.(
      "install --scope project ",
    );

    // assert
    assert.deepStrictEqual(firstCandidates, expectedOwnerCandidates);
    assert.deepStrictEqual(ownerCandidates, expectedOwnerCandidates);
    assert.deepStrictEqual(peerCandidates, expectedPeerCandidates);
    owner.verifyRegistrar();
    peer.verifyRegistrar();
  });

  for (const { verb, args, message } of [
    {
      verb: "list",
      args: "--scope project",
      message: "● facts-mp [project]\n  ○ plain v1.0.0 (available)\n\nPlugin list: 1 success",
    },
    {
      verb: "search",
      args: "plain --available --scope project",
      message: "○ plain@facts-mp [project] v1.0.0 (available)\n\nPlugin search: 1 matched",
    },
  ]) {
    test(`a registered ${verb} leaves the facts that a ${verb} of another registration reads (SCACHE-01)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, `${verb}-facts`);
      const { cacheFolder, pluginRoot } = await seedFactsMarketplace(cwd);
      const first = registerCommandUnderTest({ runs: 1 });
      const second = registerCommandUnderTest({ runs: 1 });
      // ISO-03, GEN-03: the scope-roots check and the generation check read the
      // working directory, then the handler.
      const firstBoundary = createNotificationBoundary(1, { value: cwd, reads: 3 }, 3);
      const secondBoundary = createNotificationBoundary(1, { value: cwd, reads: 3 }, 3);

      // act
      await first.registration.handler(`${verb} ${args}`, firstBoundary.ctx);
      const cacheFiles = await readdir(cacheFolder);
      await rm(pluginRoot, { recursive: true });
      await second.registration.handler(`${verb} ${args}`, secondBoundary.ctx);

      // assert
      const expectedNotifications = [{ message }];
      assert.deepStrictEqual(firstBoundary.notifications, expectedNotifications);
      assert.deepStrictEqual(cacheFiles, ["facts-mp.json"]);
      assert.deepStrictEqual(secondBoundary.notifications, expectedNotifications);
      firstBoundary.verifyBoundary();
      secondBoundary.verifyBoundary();
      first.verifyRegistrar();
      second.verifyRegistrar();
    });
  }

  test("a corrupt declaration cannot run Apply through the registration", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "refuse-pending");
    await seedFactsMarketplace(cwd);
    const owner = registerCommandUnderTest({
      runs: 1,
      applyReconcile: () => assert.fail("Apply ran on an unreadable scope."),
    });
    const host = browserHost(cwd, true, () => Promise.resolve());

    // act
    const browser = await host.open(owner.registration);
    await writeFile(locationsFor("project", cwd).localConfigJsonPath, '{"private-value": ');
    const plan = await browser.press("\x1b[C", "\x1b[C", "\x1b[C", "\r");
    await browser.press("\x03");
    await browser.command;

    // assert
    assert.match(plan, /invalid manifest/u);
    assert.doesNotMatch(plan, /Apply|No pending changes|private-value/u);
    assert.deepEqual(host.notices, []);
    owner.verifyRegistrar();
  });

  test("Pending applies the declared plugin through the registration", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "pending");
    await seedFactsMarketplace(cwd);
    const { extensionRoot, scopeRoot } = locationsFor("project", cwd);
    await writeFile(
      path.join(scopeRoot, "claude-plugins.json"),
      JSON.stringify({
        marketplaces: { "facts-mp": { source: "https://example.com/facts-mp.git" } },
        plugins: { "plain@facts-mp": {} },
      }),
    );
    const apply = createApplyReconcile({ loadState });
    const scopes: unknown[] = [];
    const owner = registerCommandUnderTest({
      runs: 1,
      applyReconcile: (options) => {
        scopes.push([options.scope, ...options.review!.scopes.keys()]);
        return apply(options);
      },
    });
    const host = browserHost(cwd, true, () => Promise.resolve());

    // act
    const browser = await host.open(owner.registration);
    const plan = await browser.press("\x1b[C", "\x1b[C", "\x1b[C");
    const applied = await browser.press("\r");
    await browser.press("\x03");
    await browser.command;

    // assert
    assert.equal(
      plan.split("\n").some((line) => line.trim() === "❯ Apply Project changes"),
      true,
    );
    assert.match(applied, /No pending changes\.[\s\S]*Reload now/u);
    assert.deepEqual(scopes, [["project", "project"]]);
    assert.equal(
      (await loadState(extensionRoot)).marketplaces["facts-mp"]!.plugins.plain!.enabled,
      true,
    );
    assert.deepEqual(host.notices, []);
    owner.verifyRegistrar();
  });

  test("a registered browser leaves the facts of the marketplace it opens (SCACHE-01)", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "browse-facts");
    const { cacheFolder } = await seedFactsMarketplace(cwd);
    const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });
    const ui = mock<ExtensionCommandContext["ui"]>({ exactParams: true, name: "UI" });
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
    type Factory = Parameters<ExtensionCommandContext["ui"]["custom"]>[0];
    let open!: (factory: Factory) => void;
    let close!: () => void;
    const opened = new Promise<Factory>((resolve) => {
      open = resolve;
    });
    const closed = new Promise<null>((resolve) => {
      close = () => {
        resolve(null);
      };
    });
    const picker = It.matches<Factory>((factory) => {
      open(factory);
      return true;
    });
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(3);
    // ISO-03, GEN-03: the scope-roots check and the generation check read the
    // working directory, then the browser.
    when(() => ctx.cwd)
      .thenReturn(cwd)
      .times(3);
    when(() => ctx.ui).thenReturn(ui);
    type Overlay = NonNullable<Parameters<typeof ui.custom>[1]>;
    const overlay = It.matches<Overlay>((options) => {
      assert.equal(typeof options.onHandle, "function");
      assert.deepStrictEqual(options.overlayOptions, {
        width: "100%",
        maxHeight: "100%",
        anchor: "top-left",
      });
      return options.overlay === true;
    });
    when(() => ui.custom(picker, overlay)).thenReturn(closed);

    // act
    const command = registration.handler("browse", ctx);
    const openPicker = await opened;
    const theme = {
      fg: (_color: string, text: string) => text,
      bold: (text: string) => text,
      inverse: (text: string) => text,
    };
    const browser = await openPicker(
      { terminal: { columns: 100, rows: 32 }, requestRender: () => undefined } as Parameters<
        typeof openPicker
      >[0],
      theme as unknown as Parameters<typeof openPicker>[1],
      {} as unknown as Parameters<typeof openPicker>[2],
      close,
    );
    const offers = browser.render(100);
    browser.handleInput?.("\x1b");
    await command;

    // assert
    assert.equal(offers[6], "  ❯ [ ] ○ plain (available)  @facts-mp  [project]");
    assert.deepStrictEqual(await readdir(cacheFolder), ["facts-mp.json"]);
    verify(ctx);
    verify(ui);
    verifyRegistrar();
  });

  const refusal =
    "The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.";
  for (const [reply, idle, reload, calls, failure, notices] of [
    ["refuses", false, () => Promise.resolve(), 0, undefined, [refusal]],
    ["rejects", true, () => Promise.reject(new Error("no reload")), 1, /no reload/u, []],
    ["resolves without a new load", true, () => Promise.resolve(), 1, undefined, []],
  ] as const) {
    test(`PBO-06: the reload stays due in every browser of its registration when Pi ${reply}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "browse-reload");
      await seedFactsMarketplace(cwd);
      const owner = registerCommandUnderTest({ runs: 3 });
      const other = registerCommandUnderTest({ runs: 1 });
      const host = browserHost(cwd, idle, reload);

      // act
      const first = await host.open(owner.registration);
      const installed = await first.press("\r", "\r", "\r");
      await first.press("\x03");
      await first.command;
      const second = await host.open(owner.registration);
      const due = second.screen();
      const reloaded = failure
        ? assert.rejects(second.command, failure)
        : assert.doesNotReject(second.command);
      await second.press("\x12");
      await reloaded;
      const third = await host.open(owner.registration);
      const still = third.screen();
      await third.press("\x03");
      await third.command;
      const fresh = await host.open(other.registration);
      const none = fresh.screen();
      await fresh.press("\x03");
      await fresh.command;

      // assert
      assert.match(installed, /✓ Installed plain\.[\s\S]*Changes applied\. Reload now \^R/u);
      assert.match(due, /Changes applied\. Reload now \^R/u);
      assert.match(still, /Changes applied\. Reload now \^R/u);
      assert.match(none, /⌕ Search plugins…/u);
      assert.doesNotMatch(none, /Reload now/u);
      assert.equal(host.reloads(), calls);
      assert.deepStrictEqual(host.notices, notices);
      owner.verifyRegistrar();
      other.verifyRegistrar();
    });
  }

  test("runs registered bootstrap through the supplied lifecycle cache and the real add", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "bootstrap-owner");
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-02-03T04:05:06.000Z") });
    const sourceTree = await mkdtemp(path.join(tmpdir(), "register-bootstrap-source-"));
    t.after(async () => {
      await rm(sourceTree, { force: true, recursive: true });
    });
    await mkdir(path.join(sourceTree, ".claude-plugin"), { recursive: true });
    const manifestJson = JSON.stringify({
      name: "claude-plugins-official",
      owner: { name: "registration owner" },
      plugins: [],
    });
    await writeFile(
      path.join(sourceTree, ".claude-plugin", "marketplace.json"),
      manifestJson,
      "utf8",
    );
    const userLocations = locationsFor("user", cwd);
    const projectLocations = locationsFor("project", cwd);
    const marketplaceRoot = await userLocations.sourceCloneDir("claude-plugins-official");
    const pluginCachePath = await userLocations.pluginCacheFile("claude-plugins-official");
    await mkdir(path.dirname(pluginCachePath), { recursive: true });
    await writeFile(pluginCachePath, "stale\n", "utf8");
    const completionCache = createCompletionCache();
    const drop = t.mock.method(completionCache, "dropMarketplaceCache");
    // The one run is the only probe: the add renders from it.
    const owner = registerCommandWithCache(
      completionCache,
      createHooksRouting(createHooksRuntime(), { readHooksJson }),
      undefined,
      { runs: 1 },
      createBootstrapGitOps(sourceTree),
    );
    const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
    const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
    const notifications: Notification[] = [];
    // ISO-03, GEN-03: the scope-roots check and the generation check read the
    // working directory, then the handler.
    when(() => ctx.cwd)
      .thenReturn(cwd)
      .times(3);
    when(() => ctx.mode)
      .thenReturn("tui")
      .times(3);
    when(() => ctx.ui)
      .thenReturn(ui)
      .times(1);
    when(() => ui.notify)
      .thenReturn((message, severity) => {
        notifications.push(severity === undefined ? { message } : { message, severity });
      })
      .times(1);

    // act
    await owner.registration.handler("bootstrap", ctx);
    const userTree = await retryTree(userLocations.scopeRoot);
    const projectTree = await retryTree(projectLocations.scopeRoot);

    // assert
    assert.deepStrictEqual(notifications, [
      // D-SG-22: the run's refusing ssh makes the probe answer not-configured.
      {
        message:
          "● claude-plugins-official [user] (added)\n" +
          "  SSH not configured, cloning via HTTPS: https://github.com/anthropics/claude-plugins-official.git",
      },
    ]);
    assert.deepStrictEqual(await loadState(userLocations.extensionRoot), {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        "claude-plugins-official": {
          addedFromCwd: cwd,
          lastSuccessfulManifest: manifestJson,
          lastUpdatedAt: "2026-02-03T04:05:06.000Z",
          manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
          marketplaceRoot,
          name: "claude-plugins-official",
          plugins: {},
          scope: "user",
          source: {
            kind: "github",
            owner: "anthropics",
            raw: "anthropics/claude-plugins-official",
            repo: "claude-plugins-official",
          },
        },
      },
    });
    assert.deepStrictEqual(JSON.parse(await readFile(userLocations.baseConfigJsonPath, "utf8")), {
      schemaVersion: 1,
      marketplaces: {
        "claude-plugins-official": {
          source: "anthropics/claude-plugins-official",
        },
      },
    });
    // The add's ssh probe of GitHub runs in the neutral directory (SG-SSH-02).
    assert.deepStrictEqual(userTree, [
      "claude-plugins.json",
      "pi-claude-marketplace/",
      "pi-claude-marketplace/cache/",
      "pi-claude-marketplace/cache/plugins/",
      "pi-claude-marketplace/git-neutral/",
      "pi-claude-marketplace/sources/",
      "pi-claude-marketplace/sources/claude-plugins-official/",
      "pi-claude-marketplace/sources/claude-plugins-official/.claude-plugin/",
      "pi-claude-marketplace/sources/claude-plugins-official/.claude-plugin/marketplace.json",
      "pi-claude-marketplace/sources/claude-plugins-official/.git/",
      "pi-claude-marketplace/sources/claude-plugins-official/.git/pi-claude-marketplace.json",
      "pi-claude-marketplace/sources-staging/",
      "pi-claude-marketplace/state.json",
    ]);
    assert.deepStrictEqual(projectTree, []);
    assert.deepStrictEqual(await loadState(projectLocations.extensionRoot), {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {},
    });
    assert.deepStrictEqual(
      drop.mock.calls.map((call) => call.arguments),
      [[pluginCachePath]],
    );
    verify(ctx);
    verify(ui);
    owner.verifyRegistrar();
  });
});

test("a registered marketplace add drops the cache of its marketplace, and the next completion offers the added plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "add-completion-owner");
  const marketplace = "registered-add";
  const sourceRoot = path.join(cwd, "marketplace-source");
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(sourceRoot, "plugins", "hello"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
    "utf8",
  );
  const cachePath = await locationsFor("project", cwd).pluginCacheFile(marketplace);
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, "stale\n", "utf8");
  const completionCache = createCompletionCache();
  const drop = t.mock.method(completionCache, "dropMarketplaceCache");
  // The run takes one probe, and each completion lookup one more (MSEL-01).
  const { registration, verifyRegistrar } = registerCommandWithCache(
    completionCache,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    { runs: 2 },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // ISO-03, GEN-03: the scope-roots check and the generation check read the
  // working directory, then the handler.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(3);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(3);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`marketplace add ${sourceRoot} --scope project`, ctx);
  const cacheFilePresent = await pathExists(cachePath);
  const candidates = await registration.getArgumentCompletions?.("install --scope project ");

  // assert
  assert.deepStrictEqual(notifications, [{ message: "● registered-add [project] (added)" }]);
  assert.deepStrictEqual(
    drop.mock.calls.map((call) => call.arguments),
    [[cachePath]],
  );
  assert.strictEqual(cacheFilePresent, false);
  assert.deepStrictEqual(candidates, [
    {
      label: "hello@registered-add",
      value: "install --scope project hello@registered-add ",
    },
  ]);
  verify(ctx);
  verify(ui);
  verifyRegistrar();
});

test("a registered marketplace remove drops the cache of its marketplace, and a completion reads its catalog once it is recorded again", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "remove-completion-owner");
  const marketplace = "registered-remove";
  const unrelated = "unrelated-marketplace";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(sourceRoot, "plugins", "fresh"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "fresh", source: "./plugins/fresh", version: "2.0.0" }],
    }),
    "utf8",
  );
  await seedProjectMarketplaces(cwd, [marketplace, unrelated]);
  const locations = locationsFor("project", cwd);
  const cachePath = await locations.pluginCacheFile(marketplace);
  const unrelatedCachePath = await locations.pluginCacheFile(unrelated);
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, "stale\n", "utf8");
  await writeFile(unrelatedCachePath, "unrelated\n", "utf8");
  const completionCache = createCompletionCache();
  const drop = t.mock.method(completionCache, "dropMarketplaceCache");
  // The run takes one probe, which the remove notification renders from, and
  // each completion lookup one more (MSEL-01).
  const { registration, verifyRegistrar } = registerCommandWithCache(
    completionCache,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    { runs: 2 },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // ISO-03, GEN-03: the scope-roots check and the generation check read the
  // working directory, then the handler.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(3);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(3);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`marketplace remove ${marketplace} --scope project`, ctx);
  const cacheFilePresent = await pathExists(cachePath);
  const unrelatedText = await readFile(unrelatedCachePath, "utf8");
  await seedProjectMarketplaces(cwd, [marketplace, unrelated]);
  const candidates = await registration.getArgumentCompletions?.("install --scope project ");

  // assert
  assert.deepStrictEqual(notifications, [{ message: "● registered-remove [project] (removed)" }]);
  assert.deepStrictEqual(
    drop.mock.calls.map((call) => call.arguments),
    [[cachePath]],
  );
  assert.strictEqual(cacheFilePresent, false);
  assert.strictEqual(unrelatedText, "unrelated\n");
  assert.deepStrictEqual(candidates, [
    {
      label: "fresh@registered-remove",
      value: "install --scope project fresh@registered-remove ",
    },
  ]);
  verify(ctx);
  verify(ui);
  verifyRegistrar();
});

test("a registered marketplace update drops the cache of its marketplace, and the next completion reads the catalog", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "update-completion-owner");
  const marketplace = "registered-update";
  const unrelated = "unrelated-marketplace";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(sourceRoot, "plugins", "fresh"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "fresh", source: "./plugins/fresh", version: "2.0.0" }],
    }),
    "utf8",
  );
  await seedProjectMarketplaces(cwd, [marketplace, unrelated]);
  const locations = locationsFor("project", cwd);
  const cachePath = await locations.pluginCacheFile(marketplace);
  const unrelatedCachePath = await locations.pluginCacheFile(unrelated);
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, "stale\n", "utf8");
  await writeFile(unrelatedCachePath, "unrelated\n", "utf8");
  const completionCache = createCompletionCache();
  const drop = t.mock.method(completionCache, "dropMarketplaceCache");
  // The run takes one probe, which the update notification renders from, and
  // each completion lookup one more (MSEL-01).
  const { registration, verifyRegistrar } = registerCommandWithCache(
    completionCache,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    { runs: 2 },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // ISO-03, GEN-03: the scope-roots check and the generation check read the
  // working directory, then the handler.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(3);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(3);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`marketplace update ${marketplace} --scope project`, ctx);
  const cacheFilePresent = await pathExists(cachePath);
  const unrelatedText = await readFile(unrelatedCachePath, "utf8");
  const candidates = await registration.getArgumentCompletions?.("install --scope project ");

  // assert
  assert.deepStrictEqual(notifications, [{ message: "● registered-update [project] (updated)" }]);
  assert.deepStrictEqual(
    drop.mock.calls.map((call) => call.arguments),
    [[cachePath]],
  );
  assert.strictEqual(cacheFilePresent, false);
  assert.strictEqual(unrelatedText, "unrelated\n");
  assert.deepStrictEqual(candidates, [
    {
      label: "fresh@registered-update",
      value: "install --scope project fresh@registered-update ",
    },
  ]);
  verify(ctx);
  verify(ui);
  verifyRegistrar();
});

test("D-PL2-10: the registered marketplace update runs the supplied missing-dependency step after its autoupdate", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "update-dependency-step");
  const marketplace = "autoupdated";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
    "utf8",
  );
  const locations = locationsFor("project", cwd);
  const record = marketplaceRecordIn(cwd, marketplace);
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [marketplace]: {
        ...record,
        plugins: {
          hello: {
            version: "1.0.0",
            resolvedSource: path.join(sourceRoot, "plugins", "hello"),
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
            installedAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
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
  });
  await seedAutoupdateConfig(locations, marketplace, true);
  const updates: string[] = [];
  const steps: { readonly scope: Scope; readonly cwd: string }[] = [];
  const owner = registerCommandWithCache(
    createCompletionCache(),
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    {
      runs: 1,
      cascade: {
        beginPluginUpdateRun: () => (plugin) => {
          updates.push(plugin);
          return Promise.resolve({
            partition: "unchanged",
            name: plugin,
            fromVersion: "1.0.0",
            toVersion: "1.0.0",
            declaresAgents: false,
            declaresMcp: false,
            constraint: undefined,
            declaresWorkflows: false,
          });
        },
        installMissingDependencies: (request) => {
          steps.push({ scope: request.scope, cwd: request.cwd });
          return Promise.resolve({ rows: [], mcpConfigNotices: [] });
        },
      },
    },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // ISO-03, GEN-03: the scope-roots check and the generation check read the
  // working directory, then the handler.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(3);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(3);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await owner.registration.handler(`marketplace update ${marketplace} --scope project`, ctx);

  // assert
  assert.deepStrictEqual(updates, ["hello"]);
  assert.deepStrictEqual(steps, [{ scope: "project", cwd }]);
  assert.deepStrictEqual(notifications, [
    { message: "● autoupdated [project] (updated)\n  ⊘ hello (skipped) {up-to-date}" },
  ]);
  verify(ctx);
  verify(ui);
  owner.verifyRegistrar();
});

for (const declaresOptions of [false, true]) {
  test(
    declaresOptions
      ? "typed Enable offers an optional field after its one completion notice"
      : "typed install and Enable keep their single notices for a plugin without options",
    async (t) => {
      // arrange
      const { cwd } = await createHermeticScope(t, "enable-options");
      await seedProjectMarketplace(cwd, "mp");
      await seedSseMarketplaceTree(cwd, "mp");
      if (declaresOptions) {
        const manifest = path.join(cwd, "marketplaces", "mp", "plugins", "plain", ".claude-plugin");
        await mkdir(manifest);
        await writeFile(
          path.join(manifest, "plugin.json"),
          JSON.stringify({
            name: "plain",
            version: "1.0.0",
            userConfig: { name: { type: "string", title: "Name", description: "Your name." } },
          }),
        );
      }

      const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 3 });
      const events: string[] = [];
      const ctx = {
        mode: "tui",
        cwd,
        ui: {
          notify(message: string) {
            events.push(message);
          },
          custom() {
            events.push("Configure");
            return Promise.resolve(null);
          },
        },
      };

      // act
      await Reflect.apply(registration.handler, undefined, [
        "install plain@mp --scope project",
        ctx,
      ]);
      await Reflect.apply(registration.handler, undefined, ["disable plain@mp", ctx]);
      await Reflect.apply(registration.handler, undefined, ["enable plain@mp", ctx]);

      // assert
      assert.deepStrictEqual(events, [
        declaresOptions
          ? "● mp [project]\n  ● plain v1.0.0 (installed)\n\n1 userConfig option not yet set -- run /claude:plugin configure plain@mp KEY=VALUE.\n\n/reload to pick up changes"
          : "● mp [project]\n  ● plain v1.0.0 (installed)\n\n/reload to pick up changes",
        "● mp [project]\n  ◍ plain v1.0.0 (disabled)\n\n/reload to pick up changes",
        "● mp [project]\n  ● plain v1.0.0 (installed)\n\n/reload to pick up changes",
        ...(declaresOptions ? ["Configure"] : []),
      ]);
      verifyRegistrar();
    },
  );
}

test("a registered install drops the cache of its marketplace, and the next completions show the plugin as installed", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "install-completion-owner");
  const marketplace = "registered-install";
  const unrelated = "unrelated-marketplace";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  const pluginRoot = path.join(sourceRoot, "plugins", "hello");
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
    "utf8",
  );
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "1.0.0" }),
    "utf8",
  );
  await seedProjectMarketplaces(cwd, [marketplace, unrelated]);
  const locations = locationsFor("project", cwd);
  const cachePath = await locations.pluginCacheFile(marketplace);
  const unrelatedCachePath = await locations.pluginCacheFile(unrelated);
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, "stale\n", "utf8");
  await writeFile(unrelatedCachePath, "unrelated\n", "utf8");
  const completionCache = createCompletionCache();
  const drop = t.mock.method(completionCache, "dropMarketplaceCache");
  // D-05: the run takes one probe; the install stamps severity and renders
  // its markers from the run's snapshot. Each completion lookup takes one more
  // (MSEL-01).
  const { registration, verifyRegistrar } = registerCommandWithCache(
    completionCache,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    { runs: 3 },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // Both gates, the install handler and its options check read the working directory.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(4);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(4);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`install hello@${marketplace} --scope project`, ctx);
  const cacheFilePresent = await pathExists(cachePath);
  const unrelatedText = await readFile(unrelatedCachePath, "utf8");
  const installCandidates = await registration.getArgumentCompletions?.("install --scope project ");
  const uninstallCandidates = await registration.getArgumentCompletions?.(
    "uninstall --scope project ",
  );

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● registered-install [project]\n  ● hello v1.0.0 (installed)\n\n/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(
    drop.mock.calls.map((call) => call.arguments),
    [[cachePath]],
  );
  assert.strictEqual(cacheFilePresent, false);
  assert.strictEqual(unrelatedText, "unrelated\n");
  assert.deepStrictEqual(installCandidates, []);
  assert.deepStrictEqual(uninstallCandidates, [
    {
      label: "hello@registered-install",
      value: "uninstall --scope project hello@registered-install ",
    },
  ]);
  verify(ctx);
  verify(ui);
  verifyRegistrar();
});

test("one soft-dep snapshot drives both the severity stamp and the markers of a registered install (SC-3, D-08)", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "sc3-one-snapshot");
  const marketplace = "sc3-marketplace";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  const pluginRoot = path.join(sourceRoot, "plugins", "helper");
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "snapshot owner" },
      plugins: [{ name: "helper", source: "./plugins/helper", version: "1.0.0" }],
    }),
    "utf8",
  );
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "helper", version: "1.0.0" }),
    "utf8",
  );
  await writeFile(
    path.join(pluginRoot, "agents", "helper.md"),
    "---\nname: helper\ndescription: Helps.\n---\n\nBody.\n",
    "utf8",
  );
  await seedProjectMarketplace(cwd, marketplace);
  // The inventory answers "no companion" for the three reads one snapshot
  // takes, and "pi-subagents loaded" on every later read. If the severity
  // stamp and the renderer took separate probes, the second probe would see
  // `subagent` loaded: the row would lose its marker while the summary still
  // said "needs attention", or the reverse.
  const getAllTools = t.mock.fn<ExtensionAPI["getAllTools"]>(() => [subagentTool()]);
  getAllTools.mock.mockImplementationOnce(() => [], 0);
  getAllTools.mock.mockImplementationOnce(() => [], 1);
  getAllTools.mock.mockImplementationOnce(() => [], 2);
  const pi = mock<PiRegistrar>({ exactParams: true, name: "extension API" });
  const commandOptions = It.willCapture<CommandRegistration>("claude:plugin registration");
  when(() => {
    pi.registerCommand("claude:plugin", commandOptions);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("session_start", It.willCapture<SessionStartListener>("session start listener"));
  })
    .thenReturn()
    .times(1);
  when(() => pi.getAllTools)
    .thenReturn(getAllTools)
    .atLeast(3);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(1);
  const completionCache = createCompletionCache();
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  registerClaudePluginCommand(
    pi,
    createEdgeDeps(completionCache),
    hooksRouting,
    createPluginUpdateOperations(hooksRouting, completionCache).updatePlugins,
  );
  const registration = commandOptions.value;
  assert.ok(registration !== undefined, "the registration glue installed no command");
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // Both gates, the install handler and its options check read the working directory.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(4);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(4);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`install helper@${marketplace} --scope project`, ctx);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation needs attention.\n\n" +
        "● sc3-marketplace [project]\n" +
        "  ● helper v1.0.0 (installed) {requires pi-subagents}\n\n" +
        "/reload to pick up changes",
      severity: "warning",
    },
  ]);
  // D-05: one probe per command run, three tool reads and one command read.
  assert.strictEqual(getAllTools.mock.callCount(), 3);
  verify(ctx);
  verify(ui);
  verify(pi);
});

test("a registered reinstall drops the cache of its marketplace, and the next completion still shows the plugin as installed", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "reinstall-completion-owner");
  const marketplace = "registered-reinstall";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  const pluginRoot = path.join(sourceRoot, "plugins", "hello");
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
    "utf8",
  );
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "1.0.0" }),
    "utf8",
  );
  await seedProjectMarketplace(cwd, marketplace);
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  const state = await loadState(extensionRoot);
  const record = state.marketplaces[marketplace];
  if (record === undefined) {
    throw new Error("the registered reinstall fixture has no target marketplace");
  }

  record.plugins["hello"] = buildInstalledPluginRecord(
    { version: "1.0.0", resolvedSource: pluginRoot },
    { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
  ) as ExtensionState["marketplaces"][string]["plugins"][string];
  await saveState(extensionRoot, state);
  const cachePath = await locationsFor("project", cwd).pluginCacheFile(marketplace);
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, "stale\n", "utf8");
  const completionCache = createCompletionCache();
  const drop = t.mock.method(completionCache, "dropMarketplaceCache");
  // One run; the reinstall notification renders from it and probes nothing.
  // Each completion lookup takes one probe (MSEL-01).
  const { registration, verifyRegistrar } = registerCommandWithCache(
    completionCache,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    { runs: 2 },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // ISO-03, GEN-03: the scope-roots check and the generation check read the
  // working directory, then the handler.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(3);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(3);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`reinstall hello@${marketplace} --scope project`, ctx);
  const cacheFilePresent = await pathExists(cachePath);
  const candidates = await registration.getArgumentCompletions?.("install --scope project ");

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● registered-reinstall [project]\n  ● hello v1.0.0 (reinstalled)\n\n/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(
    drop.mock.calls.map((call) => call.arguments),
    [[cachePath]],
  );
  assert.strictEqual(cacheFilePresent, false);
  assert.deepStrictEqual(candidates, []);
  verify(ctx);
  verify(ui);
  verifyRegistrar();
});

test("a registered uninstall drops the cache of its marketplace, and the next completions show the plugin as available", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "uninstall-completion-owner");
  const marketplace = "registered-uninstall";
  const unrelated = "unrelated-marketplace";
  const sourceRoot = path.join(cwd, "marketplaces", marketplace);
  const pluginRoot = path.join(sourceRoot, "plugins", "hello");
  await mkdir(path.join(sourceRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: marketplace,
      owner: { name: "registration owner" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
    "utf8",
  );
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "1.0.0" }),
    "utf8",
  );
  await seedProjectMarketplaces(cwd, [marketplace, unrelated]);
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  const state = await loadState(extensionRoot);
  const record = state.marketplaces[marketplace];
  if (record === undefined) {
    throw new Error("the registered uninstall fixture has no target marketplace");
  }

  record.plugins["hello"] = buildInstalledPluginRecord(
    { version: "1.0.0", resolvedSource: pluginRoot },
    { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
  ) as ExtensionState["marketplaces"][string]["plugins"][string];
  await saveState(extensionRoot, state);
  const locations = locationsFor("project", cwd);
  const cachePath = await locations.pluginCacheFile(marketplace);
  const unrelatedCachePath = await locations.pluginCacheFile(unrelated);
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(cachePath, "stale\n", "utf8");
  await writeFile(unrelatedCachePath, "unrelated\n", "utf8");
  const completionCache = createCompletionCache();
  const drop = t.mock.method(completionCache, "dropMarketplaceCache");
  // One run; the uninstall notification renders from it and probes nothing.
  // Each completion lookup takes one probe (MSEL-01).
  const { registration, verifyRegistrar } = registerCommandWithCache(
    completionCache,
    createHooksRouting(createHooksRuntime(), { readHooksJson }),
    undefined,
    { runs: 3 },
  );
  const ctx = mock<ExtensionCommandContext>({ exactParams: true, name: "command context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "command UI" });
  const notifications: Notification[] = [];
  // ISO-03, GEN-03: the scope-roots check and the generation check read the
  // working directory, then the handler.
  when(() => ctx.cwd)
    .thenReturn(cwd)
    .times(3);
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(3);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(1);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(1);

  // act
  await registration.handler(`uninstall hello@${marketplace} --scope project`, ctx);
  const cacheFilePresent = await pathExists(cachePath);
  const unrelatedText = await readFile(unrelatedCachePath, "utf8");
  const installCandidates = await registration.getArgumentCompletions?.("install --scope project ");
  const uninstallCandidates = await registration.getArgumentCompletions?.(
    "uninstall --scope project ",
  );

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● registered-uninstall [project]\n  ○ hello v1.0.0 (uninstalled)\n\n/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(
    drop.mock.calls.map((call) => call.arguments),
    [[cachePath]],
  );
  assert.strictEqual(cacheFilePresent, false);
  assert.strictEqual(unrelatedText, "unrelated\n");
  assert.deepStrictEqual(installCandidates, [
    {
      label: "hello@registered-uninstall",
      value: "install --scope project hello@registered-uninstall ",
    },
  ]);
  assert.deepStrictEqual(uninstallCandidates, []);
  verify(ctx);
  verify(ui);
  verifyRegistrar();
});

describe("registerClaudePluginCommand autocomplete wrapper", () => {
  for (const failure of ["unknown-mode", "mode", "ui", "provider"] as const) {
    test(`contains ${failure} failure during autocomplete setup`, async (t) => {
      // arrange
      await createHermeticScope(t, "autocomplete-failure");
      const { sessionStart, verifyRegistrar } = registerCommandUnderTest({ runs: 0 });
      const work: string[] = [];
      const ctx = {
        get mode(): string {
          if (failure === "mode") {
            throw new Error("stale mode");
          }

          return failure === "unknown-mode" ? "unknown" : "rpc";
        },
        get ui() {
          work.push("ui");
          if (failure === "ui") {
            throw new Error("stale ui");
          }

          return {
            addAutocompleteProvider() {
              work.push("provider");
              throw new Error("stale provider");
            },
          };
        },
      };

      // act
      Reflect.apply(sessionStart, undefined, [SESSION_START, ctx]);

      // assert
      const expected = { "unknown-mode": [], mode: [], ui: ["ui"], provider: ["ui", "provider"] };
      assert.deepStrictEqual(work, expected[failure]);
      verifyRegistrar();
    });
  }

  test("installs exactly one autocomplete provider when the session starts (TC-7)", async (t) => {
    // arrange
    await createHermeticScope(t, "provider-install");

    // act
    const { verifyBoundary } = installAutocompleteWrapper();

    // assert
    verifyBoundary();
  });

  test("keeps the menu closed on a command line that can run as typed (TC-10)", async (t) => {
    // arrange
    await createHermeticScope(t, "suggestions");
    const { wrap, pressKey, verifyBoundary } = installAutocompleteWrapper();
    const menu = { items: [{ label: "hub", value: "list hub " }], prefix: "list" };
    const current = {
      getSuggestions: () => Promise.resolve(menu),
      applyCompletion: () => {
        throw new Error("a suggestion request must not apply a completion");
      },
      shouldTriggerFileCompletion: () => {
        throw new Error("a suggestion request must not test the file trigger");
      },
    } satisfies AutocompleteProvider;
    const wrapper = wrap(current);
    const { signal } = new AbortController();

    // act
    const typed = await wrapper.getSuggestions(["/claude:plugin list"], 0, 19, { signal });
    pressKey("\t");
    const asked = await wrapper.getSuggestions(["/claude:plugin list"], 0, 19, {
      signal,
      force: true,
    });

    // assert
    assert.deepStrictEqual([typed, asked], [null, menu]);
    verifyBoundary();
  });

  test("collapses the whitespace run a completion left on its own command line (TC-7)", async (t) => {
    // arrange
    await createHermeticScope(t, "apply-own-line");
    const { wrap, verifyBoundary } = installAutocompleteWrapper();
    const underlyingApplication = { lines: [OWN_COMMAND_LINE], cursorLine: 0, cursorCol: 23 };
    const applications: [string[], number, number, AutocompleteItem, string][] = [];
    const current = {
      getSuggestions: () => {
        throw new Error("the completion application must not request suggestions");
      },
      applyCompletion: (lines, cursorLine, cursorCol, item, prefix) => {
        applications.push([lines, cursorLine, cursorCol, item, prefix]);
        return underlyingApplication;
      },
      shouldTriggerFileCompletion: () => {
        throw new Error("the completion application must not test the file trigger");
      },
    } satisfies AutocompleteProvider;
    const wrapper = wrap(current);
    const expectedApplication = {
      lines: ["/claude:plugin install alpha"],
      cursorLine: 0,
      cursorCol: 23,
    };
    const expectedApplications = [[[OWN_COMMAND_LINE], 0, 23, CHOSEN_ITEM, "al"]];

    // act
    const application = wrapper.applyCompletion([OWN_COMMAND_LINE], 0, 23, CHOSEN_ITEM, "al");

    // assert
    assert.deepStrictEqual(application, expectedApplication);
    assert.deepStrictEqual(applications, expectedApplications);
    verifyBoundary();
  });

  test("leaves another extension's command line exactly as the underlying provider left it (TC-7)", async (t) => {
    // arrange
    await createHermeticScope(t, "apply-foreign-line");
    const { wrap, verifyBoundary } = installAutocompleteWrapper();
    const underlyingApplication = { lines: [FOREIGN_COMMAND_LINE], cursorLine: 0, cursorCol: 17 };
    const current = {
      getSuggestions: () => {
        throw new Error("the foreign line must not request suggestions");
      },
      applyCompletion: () => underlyingApplication,
      shouldTriggerFileCompletion: () => {
        throw new Error("the foreign line must not test the file trigger");
      },
    } satisfies AutocompleteProvider;
    const wrapper = wrap(current);
    const expectedApplication = {
      lines: [FOREIGN_COMMAND_LINE],
      cursorLine: 0,
      cursorCol: 17,
    };

    // act
    const application = wrapper.applyCompletion([FOREIGN_COMMAND_LINE], 0, 17, CHOSEN_ITEM, "al");

    // assert
    assert.deepStrictEqual(application, expectedApplication);
    verifyBoundary();
  });

  test("leaves the result untouched when the cursor names a line the buffer does not hold (TC-7)", async (t) => {
    // arrange
    await createHermeticScope(t, "apply-absent-line");
    const { wrap, verifyBoundary } = installAutocompleteWrapper();
    const underlyingApplication = { lines: [OWN_COMMAND_LINE], cursorLine: 0, cursorCol: 23 };
    const current = {
      getSuggestions: () => {
        throw new Error("the absent line must not request suggestions");
      },
      applyCompletion: () => underlyingApplication,
      shouldTriggerFileCompletion: () => {
        throw new Error("the absent line must not test the file trigger");
      },
    } satisfies AutocompleteProvider;
    const wrapper = wrap(current);
    const expectedApplication = {
      lines: [OWN_COMMAND_LINE],
      cursorLine: 0,
      cursorCol: 23,
    };

    // act
    const application = wrapper.applyCompletion([OWN_COMMAND_LINE], 2, 23, CHOSEN_ITEM, "al");

    // assert
    assert.deepStrictEqual(application, expectedApplication);
    verifyBoundary();
  });

  test("defers the file-completion trigger to the underlying provider that answers it (TC-7)", async (t) => {
    // arrange
    await createHermeticScope(t, "trigger-delegate");
    const { wrap, verifyBoundary } = installAutocompleteWrapper();
    const triggerTests: [string[], number, number][] = [];
    const current = {
      getSuggestions: () => {
        throw new Error("the file trigger must not request suggestions");
      },
      applyCompletion: () => {
        throw new Error("the file trigger must not apply a completion");
      },
      shouldTriggerFileCompletion: (lines, cursorLine, cursorCol) => {
        triggerTests.push([lines, cursorLine, cursorCol]);
        return false;
      },
    } satisfies AutocompleteProvider;
    const wrapper = wrap(current);
    const expectedTriggerTests = [[[OWN_COMMAND_LINE], 0, 23]];

    // act
    const triggersFileCompletion = wrapper.shouldTriggerFileCompletion?.([OWN_COMMAND_LINE], 0, 23);

    // assert
    assert.deepStrictEqual(triggersFileCompletion, false);
    assert.deepStrictEqual(triggerTests, expectedTriggerTests);
    verifyBoundary();
  });

  test("permits the file-completion trigger when the underlying provider does not answer it (TC-7)", async (t) => {
    // arrange
    await createHermeticScope(t, "trigger-fallback");
    const { wrap, verifyBoundary } = installAutocompleteWrapper();
    const current = {
      getSuggestions: () => {
        throw new Error("the trigger fallback must not request suggestions");
      },
      applyCompletion: () => {
        throw new Error("the trigger fallback must not apply a completion");
      },
    } satisfies AutocompleteProvider;
    const wrapper = wrap(current);
    const expectedTrigger = true;

    // act
    const triggersFileCompletion = wrapper.shouldTriggerFileCompletion?.([OWN_COMMAND_LINE], 0, 23);

    // assert
    assert.deepStrictEqual(triggersFileCompletion, expectedTrigger);
    verifyBoundary();
  });
});

describe("registerClaudeMarketplaceTools", () => {
  test("registers the two read-only tools in order and nothing else (D-04)", async (t) => {
    // arrange
    await createHermeticScope(t, "tools");
    const pi = mock<PiRegistrar>({ exactParams: true, name: "extension API" });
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
    const expectedToolNames = ["pi_claude_marketplace_list", "pi_claude_marketplace_plugin_list"];

    // act
    registerClaudeMarketplaceTools(pi, createCompletionCache());

    // assert
    assert.deepStrictEqual([firstTool.value?.name, secondTool.value?.name], expectedToolNames);
    verify(pi);
  });

  test("the registered plugin list tool leaves the facts of the marketplace it lists (SCACHE-01)", async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "tool-facts");
    const { cacheFolder } = await seedFactsMarketplace(cwd);
    const tools: ToolRegistration[] = [];
    const pi = mock<PiRegistrar>({ exactParams: true, name: "extension API" });
    when(() => pi.registerTool)
      .thenReturn((tool) => {
        tools.push(tool);
      })
      .times(2);
    expectSoftDepProbes(pi, 1);
    const ctx = mock<ExtensionToolContext>({ exactParams: true, name: "extension context" });
    when(() => ctx.cwd)
      .thenReturn(cwd)
      .times(2);
    registerClaudeMarketplaceTools(pi, createCompletionCache());

    // act
    await tools[1]?.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(await readdir(cacheFolder), ["facts-mp.json"]);
    verify(ctx);
    verify(pi);
  });
});

/**
 * Verbs that reject `--scope` itself, so the empty-scope rejection below has no
 * valid spelling to exercise on them.
 */
const SCOPELESS_VERBS = new Set([
  "bootstrap",
  "configure",
  "browse",
  "manage",
  "errors",
  "reload",
  "help",
  "marketplace help",
]);

// ISO-03, GEN-03: help and reload run with no gate check, so they read no
// working directory. Every other verb's scope-roots check reads it once before
// the handler runs, and so does its generation check, which reset skips.
const UNGATED_VERBS = new Set(["errors", "reload", "help", "marketplace help"]);

function gateChecksCwd(verb: string, cwd: string): { value: string; reads: number } {
  if (UNGATED_VERBS.has(verb)) {
    return { value: cwd, reads: 0 };
  }

  return { value: cwd, reads: verb === "reset" ? 1 : 2 };
}

/** Complete public spellings with independently stated argument and error contracts. */
const COMMAND_ARGUMENT_CASES = [
  {
    verb: "bootstrap",
    operand: "",
    usage: "bootstrap",
    surplus: "bootstrap takes no arguments.",
  },
  {
    verb: "install",
    operand: "alpha@official",
    usage:
      "install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]",
  },
  {
    verb: "uninstall",
    operand: "alpha@official",
    usage:
      "uninstall <plugin>@<marketplace> [--scope user|project] [--keep-data] [--local] [--prune]",
  },
  {
    verb: "prune",
    operand: "",
    usage: "prune [--scope user|project] [--dry-run]",
    unknown: 'Unknown flag: "--bogus".',
  },
  {
    verb: "update",
    operand: "alpha@official",
    usage:
      "update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--map-model] [--partial] [--local]",
  },
  {
    verb: "fetch",
    operand: "alpha@official",
    usage: "fetch [<plugin>@<marketplace> | @<marketplace>] [--scope user|project]",
  },
  {
    verb: "reinstall",
    operand: "alpha@official",
    usage:
      "reinstall [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--keep-data] [--local]",
  },
  {
    verb: "list",
    aliases: ["ls"],
    operand: "official",
    usage:
      "list [<marketplace>] [--installed] [--available] [--unavailable] [--partial] [--remote] [--enabled] [--disabled] [--json [--data-size [plugin@marketplace]]] [--scope user|project]",
  },
  {
    verb: "info",
    operand: "alpha@official",
    usage: "info <plugin>@<marketplace> [--fetch] [--scope user|project]",
  },
  {
    verb: "search",
    operand: "review",
    usage:
      "search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]",
    surplus: "Search term must not be empty.",
    // A further word is another term, so a search has no surplus positional.
    variadic: true,
  },
  {
    verb: "pending",
    operand: "",
    usage: "pending [--scope user|project]",
  },
  {
    verb: "apply",
    operand: "",
    usage: "apply [--scope user|project]",
  },
  {
    verb: "reset",
    operand: "",
    usage: "reset [--scope user|project] [--keep-data]",
  },
  {
    verb: "autoapply",
    operand: "on",
    usage: "autoapply [on|off|inherit] [--scope user|project] [--local]",
  },
  {
    verb: "enable",
    operand: "alpha@official",
    usage: "enable <plugin>@<marketplace> [--scope user|project] [--local]",
  },
  {
    verb: "disable",
    operand: "alpha@official",
    usage: "disable <plugin>@<marketplace> [--scope user|project] [--local]",
  },
  {
    // D-PO1-09: configure repeats no argument, so its sentences are its own.
    verb: "configure",
    aliases: ["config"],
    operand: "alpha@official mode=slow",
    usage: "configure [<plugin>@<marketplace> [KEY=VALUE ...]]",
    surplus:
      "Each argument after the plugin reference must be a KEY=VALUE pair. " +
      "Put quotes around a value with spaces.",
    unknown:
      "configure takes no flags. Put the plugin reference first, then one or more KEY=VALUE pairs.",
  },
  {
    verb: "import",
    operand: "",
    usage: "import [--scope user|project]",
    surplus: "import does not accept positional arguments.",
  },
  {
    verb: "manage",
    operand: "",
    usage: "browse",
    surplus: "browse takes no arguments.",
  },
  {
    verb: "errors",
    operand: "",
    usage: "errors",
    surplus: "errors takes no arguments.",
  },
  {
    verb: "browse",
    operand: "",
    usage: "browse",
    surplus: "browse takes no arguments.",
  },
  {
    // RELOADCMD-D1: reload reads the host once, before its arguments.
    verb: "reload",
    operand: "",
    usage: "reload",
    surplus: "reload takes no arguments.",
    hostReads: 1,
  },
  {
    // `help` takes one topic, so a token after a valid topic is surplus.
    verb: "help",
    operand: "marketplace",
    usage: "help [marketplace|search]",
  },
  {
    verb: "marketplace help",
    aliases: ["market help"],
    operand: "",
    usage: "marketplace help",
    surplus: "marketplace help takes no arguments.",
  },
  {
    verb: "marketplace add",
    aliases: ["market add"],
    operand: "./fixture-marketplace",
    usage: "marketplace add <source> [--scope user|project] [--local] [--sparse <paths...>]",
  },
  {
    verb: "marketplace remove",
    aliases: ["marketplace rm", "market remove", "market rm"],
    operand: "official",
    usage: "marketplace <remove|rm> <name> [--scope user|project] [--local]",
  },
  {
    verb: "marketplace list",
    aliases: ["marketplace ls", "market list", "market ls"],
    operand: "",
    usage: "marketplace <list|ls> [--scope user|project]",
  },
  {
    verb: "marketplace info",
    aliases: ["market info"],
    operand: "official",
    usage: "marketplace info <name> [--scope user|project]",
  },
  {
    verb: "marketplace update",
    aliases: ["market update"],
    operand: "official",
    usage: "marketplace update [<name>] [--scope user|project]",
  },
  {
    verb: "marketplace autoupdate",
    aliases: ["market autoupdate"],
    operand: "official",
    usage: "marketplace autoupdate [<name>] [--scope user|project] [--local]",
  },
  {
    verb: "marketplace noautoupdate",
    aliases: ["market noautoupdate"],
    operand: "official",
    usage: "marketplace noautoupdate [<name>] [--scope user|project] [--local]",
  },
];

test("argument rejection cases cover every routed command and alias", () => {
  // arrange
  const exercised = COMMAND_ARGUMENT_CASES.flatMap(({ verb, aliases = [] }) => [verb, ...aliases]);
  const routed = [
    ...TOP_LEVEL_SUBCOMMANDS.filter((verb) => verb !== "marketplace" && verb !== "market"),
    ...MARKETPLACE_SUBCOMMANDS.map((verb) => `marketplace ${verb}`),
    ...MARKETPLACE_SUBCOMMANDS.map((verb) => `market ${verb}`),
  ];

  // act & assert
  assert.deepStrictEqual(exercised.sort(), routed.sort());
});

for (const {
  verb,
  aliases = [],
  operand,
  usage,
  surplus,
  unknown,
  hostReads = 0,
  variadic = false,
} of COMMAND_ARGUMENT_CASES) {
  for (const spelling of [verb, ...aliases]) {
    for (const { kind, invalid, diagnostic } of [
      {
        kind: "unknown flag",
        invalid: "--bogus",
        diagnostic: unknown ?? 'Unknown flag: "--bogus".',
      },
      {
        kind: "surplus positional",
        invalid: "surplus",
        diagnostic: surplus ?? "Too many arguments.",
      },
      {
        kind: "empty double-quoted surplus",
        invalid: '""',
        diagnostic: surplus ?? "Too many arguments.",
      },
      {
        kind: "empty single-quoted surplus",
        invalid: "''",
        diagnostic: surplus ?? "Too many arguments.",
      },
    ].filter(({ kind }) => !(variadic && kind === "surplus positional"))) {
      test(`registered ${spelling} rejects ${kind} before its handler reads runtime context`, async (t) => {
        // arrange
        const { cwd } = await createHermeticScope(t, "reject-arguments");
        const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
          1,
          gateChecksCwd(verb, cwd),
          3,
        );
        if (hostReads > 0) {
          when(() => ctx.hasUI)
            .thenReturn(true)
            .times(hostReads);
        }

        // One run per invocation, usage errors included; the usage error probes nothing.
        const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });

        // act
        await registration.handler(`${spelling} ${operand} ${invalid}`, ctx);

        // assert
        assert.deepStrictEqual(notifications, [
          {
            message: `${diagnostic}\n\nUsage: /claude:plugin ${usage}`,
            severity: "error",
          },
        ]);
        assert.deepStrictEqual(await retryTree(cwd), []);
        verifyBoundary();
        verifyRegistrar();
      });
    }
  }
}

// D-PO3-03 / D-PO1-09: the router ends the line of a command that does not take
// `--config` at the flag. No such command runs, and no text repeats the value.
// A search term may hold the text of the flag, so a quote may hide it there.
for (const { form, taking, argumentsAfter } of [
  {
    form: "alone before its pair",
    taking: ["install", "configure"],
    argumentsAfter: (operand: string) => `${operand} --config token=marked`,
  },
  {
    form: "joined with its pair",
    taking: ["install", "configure"],
    argumentsAfter: (operand: string) => `${operand} --config=token=marked`,
  },
  {
    form: "in quotes with its pair",
    taking: ["install", "configure"],
    argumentsAfter: (operand: string) => `${operand} '--config token=marked'`,
  },
  {
    form: "in the quotes of its argument",
    taking: ["install", "configure", "search"],
    argumentsAfter: (operand: string) => `"${operand} --config token=marked"`,
  },
  {
    form: "in an open quote of its argument",
    taking: ["install", "configure", "search"],
    argumentsAfter: (operand: string) => `'${operand} --config=token=marked`,
  },
]) {
  for (const { verb, aliases = [], operand, usage, hostReads = 0 } of COMMAND_ARGUMENT_CASES.filter(
    ({ verb }) => !taking.includes(verb),
  )) {
    for (const spelling of [verb, ...aliases]) {
      test(`registered ${spelling} refuses the option flag of install ${form} and repeats nothing after it`, async (t) => {
        // arrange
        const { cwd } = await createHermeticScope(t, "reject-config-flag");
        const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
          1,
          gateChecksCwd(verb, cwd),
          3,
        );
        if (hostReads > 0) {
          when(() => ctx.hasUI)
            .thenReturn(true)
            .times(hostReads);
        }

        const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });

        // act
        await registration.handler(`${spelling} ${argumentsAfter(operand)} --local`, ctx);

        // assert
        assert.deepStrictEqual(notifications, [
          {
            message: `Unknown flag: "--config".\n\nUsage: /claude:plugin ${usage}`,
            severity: "error",
          },
        ]);
        assert.deepStrictEqual(await retryTree(cwd), []);
        verifyBoundary();
        verifyRegistrar();
      });
    }
  }
}

for (const { verb, aliases = [], operand, usage } of COMMAND_ARGUMENT_CASES.filter(
  ({ verb }) => !SCOPELESS_VERBS.has(verb),
)) {
  for (const spelling of [verb, ...aliases]) {
    for (const emptyValue of ['""', "''"]) {
      test(`registered ${spelling} rejects the empty scope ${emptyValue} before a valid-looking token`, async (t) => {
        // arrange
        const { cwd } = await createHermeticScope(t, "reject-empty-scope");
        const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
          1,
          gateChecksCwd(verb, cwd),
          3,
        );
        // One run per invocation, usage errors included; the usage error probes nothing.
        const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 1 });

        // act
        await registration.handler(`${spelling} ${operand} --scope ${emptyValue} project`, ctx);

        // assert
        assert.deepStrictEqual(notifications, [
          {
            message: `Invalid --scope value: "". Must be "user" or "project".\n\nUsage: /claude:plugin ${usage}`,
            severity: "error",
          },
        ]);
        assert.deepStrictEqual(await retryTree(cwd), []);
        verifyBoundary();
        verifyRegistrar();
      });
    }
  }
}

test("dismissing the browser leaves source approval to a direct terminal install", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "source-consent");
  const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 4 });
  const command = `echo run >> "${cwd}/runs" && echo "$HOME/missing"`;
  const { manifestPath } = marketplaceRecordIn(cwd, "local");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(
    manifestPath,
    JSON.stringify({
      name: "local",
      owner: { name: "fixtures" },
      plugins: [{ name: "hello", source: { source: "command", command } }],
    }),
  );
  await seedProjectMarketplaces(cwd, ["local"]);
  const prompts: string[][] = [];
  const notices: string[] = [];
  const ctx = {
    mode: "tui",
    hasUI: true,
    cwd,
    ui: {
      notify: (message: string) => {
        notices.push(message);
      },
      confirm: (title: string, message: string) => {
        prompts.push([title, message]);
        return Promise.resolve(prompts.length === 1);
      },
      custom: () => Promise.resolve(null),
    },
  } as unknown as ExtensionCommandContext;

  // act
  await registration.handler("install hello@local --scope project", ctx);
  await registration.handler("browse", ctx);
  assert.equal(notices.length, 1);
  await registration.handler("install hello@local --scope project", { ...ctx, hasUI: false });
  await registration.handler("install hello@local --scope project", ctx);

  // assert
  const title = "Run this command for hello@local?";
  const warning = "It runs with your permissions and can access files and the network.";
  assert.deepStrictEqual(prompts, [[title, command + "\n" + warning]]);
  assert.strictEqual(await readFile(path.join(cwd, "runs"), "utf8"), "run\nrun\n");
  assert.strictEqual(notices.length, 3);
  assert.strictEqual(notices.join("").includes(command), false);
  verifyRegistrar();
});

test("only a named terminal update reuses the producer approval", async (t) => {
  // arrange
  const { cwd } = await createHermeticScope(t, "update-source");
  const { registration, verifyRegistrar } = registerCommandUnderTest({ runs: 4 });
  const plugin = path.join(cwd, "plugin");
  await mkdir(path.join(plugin, "skills", "tool"), { recursive: true });
  await writeFile(
    path.join(plugin, "skills", "tool", "SKILL.md"),
    "---\nname: tool\n---\n\nSkill.\n",
  );
  const command = `echo run >> "${cwd}/runs" && echo "${plugin}"`;
  const { manifestPath } = marketplaceRecordIn(cwd, "local");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(
    manifestPath,
    JSON.stringify({
      name: "local",
      owner: { name: "fixtures" },
      plugins: [{ name: "hello", version: "1.0.0", source: { source: "command", command } }],
    }),
  );
  await seedProjectMarketplaces(cwd, ["local"]);
  const prompts: string[] = [];
  const ctx = {
    mode: "tui",
    hasUI: true,
    cwd,
    ui: {
      notify: () => undefined,
      confirm: (_title: string, message: string) => {
        prompts.push(message);
        return Promise.resolve(true);
      },
    },
  } as unknown as ExtensionCommandContext;

  // act
  await registration.handler("install hello@local --scope project", ctx);
  await registration.handler("update @local --scope project", ctx);
  await registration.handler("update --scope project", ctx);
  await registration.handler("update hello@local", ctx);

  // assert
  const warning = "It runs with your permissions and can access files and the network.";
  assert.deepStrictEqual(prompts, [command + "\n" + warning]);
  assert.strictEqual(await readFile(path.join(cwd, "runs"), "utf8"), "run\nrun\n");
  verifyRegistrar();
});

for (const loadIssues of [undefined, ["One", "Two"]]) {
  test("errors shows " + (loadIssues ? "both issues" : "a clean load"), async (t) => {
    // arrange
    const { cwd } = await createHermeticScope(t, "load-errors");
    const capture = createJsonCapture();
    const { registration, verifyRegistrar } = registerCommandUnderTest({
      runs: 1,
      capture,
      ...(loadIssues && { loadIssues }),
    });
    const ctx = {
      mode: "json",
      hasUI: false,
      cwd,
      get ui() {
        return capture.ui;
      },
    };

    // act
    await Reflect.apply(registration.handler, undefined, ["errors", ctx]);

    // assert
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          kind: "usage-info",
          severity: "info",
          needsReload: false,
          origin: { kind: "command", commandId: "plugin errors", invocationId: "run-list-1" },
          usage: loadIssues ? "One\n\nTwo" : "No plugin load errors.",
        },
      },
    ]);
    verifyRegistrar();
  });
}
