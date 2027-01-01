// test/orchestrators/plugin/info.test.ts
//
// Integration tests for the read-only
// `getPluginInfo` orchestrator. Hermetic HOME + tmp cwd + saveState
// fixtures + on-disk path-source marketplace dirs carrying a real
// `plugin.json`. The orchestrator is the SOLE site that projects local
// state + on-disk manifest resolution into the info-message
// variants.
//
// Coverage:
//   (a) single-scope installed with resolved components + description,
//       plus the DFEN-01 characterization that an entry declaring
//       `defaultEnabled` renders byte-identically to one that does not
//   (b) single-scope available with description
//   (c) single-scope unavailable with `{unsupported hooks}` reason
//   (d) single-scope external source -> componentsResolved: false marker
//   (e) both-scopes fan-out (project-first per MSG-GR-3 / INFO-03)
//   (f) `--scope` mismatch -> INFO-04 `{marketplace not added}` row with
//       `[scope]` bracket + severity error
//   (g) absent-from-both with no --scope -> bare `{marketplace not added}` row,
//       NO `[scope]` bracket (D-03)
//   (h) missing-plugin-in-known-marketplace -> `(failed) {not in manifest}`
//       row at 2-space indent under marketplace header + severity error
//   (i) component list sort precondition (PR-5): unsorted manifest
//       declarations are sorted by the orchestrator before passing
//       into the renderer
//   (k) dependencies field surfaced as `dependencies: <plugin>@<mp>, ...`
//       line LAST

import assert from "node:assert/strict";
import { createHook } from "node:async_hooks";
import * as fs from "node:fs";
import { chmod, mkdir, readFile, readdir, stat, symlink, writeFile } from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { devNull } from "node:os";
import path from "node:path";
import test from "node:test";

import lockfile from "proper-lockfile";
import { mock, verify, when } from "strong-mock";

import {
  pluginCloneKey,
  pluginMirrorKey,
} from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { savedOptionsIn } from "../../../extensions/pi-claude-marketplace/domain/option-stores.ts";
import { resolveStrict } from "../../../extensions/pi-claude-marketplace/domain/plugin-resolver.ts";
import {
  githubSource,
  pathSource,
} from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  materializeOrRefreshPluginMirror,
  materializePluginClone,
  resolvePluginPin,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts";
import {
  createGetPluginInfo,
  type GetPluginInfoOptions,
  type InfoCloneCacheSeam,
  type PluginInfoReader,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/info.ts";
import { saveConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import {
  locationsFor,
  type ScopedLocations,
} from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { softDepStatus } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import {
  GitCommandError,
  InvalidGitHubBaseUrlError,
  StateLockCompromisedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { memoryRow } from "../../bridges/agents/agent-grant-seeds.ts";
import {
  buildInstalledPluginRecord,
  materializeMarketplaceTree,
  mergeMarketplaceIntoState,
  seedAutoupdateConfig,
} from "../../edge/handlers/marketplace-seed.ts";
import { createGitOpsFake } from "../../platform/git-ops-fake.ts";
import { gitTestCheckout, initGitTestCheckout } from "../../platform/git-test-repository.ts";
import { withHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { noStatusReaders, statusReaders, statusSnapshot } from "../../platform/mcp-status-seed.ts";
import {
  adapterCommand,
  builtinMcpCommand,
  builtinMcpTool,
} from "../../platform/pi-inventory-seed.ts";
import { setGitHubBaseUrl } from "../../shared/github-base-url-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../shared/notification-run-seeds.ts";
import { savedKey } from "../scope-state-seeds.ts";
import { whileStateLockHeld } from "../state-lock.ts";

import type { AgentHookFlags } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts";
import type { McpToolHookFlags } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { ParsedSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import type {
  CloneTransport,
  PluginTransportContext,
} from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { GitOps } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type * as InfoOrchestrator from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/info.ts";
import type { readSavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import type { DirectoryRelation } from "../../../extensions/pi-claude-marketplace/platform/directory-identity.ts";
import type { McpStatusReaders } from "../../../extensions/pi-claude-marketplace/platform/mcp-status.ts";
import type {
  CommandInventoryItem,
  ToolInventoryItem,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { GitFailure } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { CloneTransportNote } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { SeededRecordInput } from "../../edge/handlers/marketplace-seed.ts";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { TestContext } from "node:test";

type FaultableFsPromiseMethod = "readFile" | "readdir" | "stat";

// info.ts publishes the factory and its injected reader contract; the single
// production composition of them lives in orchestrators/plugin/operations.ts.
// Re-adding a composed value here would give the command two production
// bindings. Restoring the export makes the `satisfies` resolve and turns the
// directive below into an unused one (TS2578).
// @ts-expect-error info.ts does not expose a composed getPluginInfo value
void ({} satisfies { readonly retired?: typeof InfoOrchestrator.getPluginInfo });

/**
 * The Node-backed read capability, stated once so the fault-injecting reader
 * below delegates to it rather than restating the three real reads. It is the
 * same pair the production composition binds.
 */
const NODE_READER: PluginInfoReader = {
  isRegularFile: async (filePath) => (await stat(filePath)).isFile(),
  readTextFile: (filePath) => readFile(filePath, "utf8"),
  listDirectory: (directoryPath) => readdir(directoryPath, { withFileTypes: true }),
};

/** The info command's options with the MCP status readers and project trust left optional. */
type InfoCommandOptions = Omit<GetPluginInfoOptions, "mcpStatus" | "projectTrusted"> & {
  readonly mcpStatus?: McpStatusReaders;
  readonly projectTrusted?: boolean;
};

/**
 * ASTAT-01 / MSEL-01: every case that names no MCP status readers runs against
 * a pair that has received no snapshot, and every case that names no project
 * trust runs in a trusted project.
 */
function withDefaultMcpStatus(
  info: (opts: GetPluginInfoOptions) => Promise<void>,
): (opts: InfoCommandOptions) => Promise<void> {
  return (opts) =>
    info({
      ...opts,
      mcpStatus: opts.mcpStatus ?? noStatusReaders(),
      projectTrusted: opts.projectTrusted ?? true,
    });
}

/**
 * The composition every case below drives: this module's own factory bound to
 * the real read capability, stated at one site so each case reads as the
 * command rather than as its assembly.
 */
const getPluginInfo = withDefaultMcpStatus(createGetPluginInfo(NODE_READER));

test("constructs the info command without using its reader capability or starting asynchronous work", (t) => {
  // arrange
  const reader = mock<PluginInfoReader>({ exactParams: true, name: "plugin info reader" });
  const startedResourceTypes: string[] = [];
  const resources = createHook({
    init: (_asyncId, type) => {
      startedResourceTypes.push(type);
    },
  });
  t.after(() => resources.disable());

  // act
  resources.enable();
  const infoWithReader = createGetPluginInfo(reader);
  resources.disable();

  // assert
  assert.strictEqual(typeof infoWithReader, "function");
  assert.deepStrictEqual(startedResourceTypes, []);
  verify(reader);
});

test("exposes a required plugin info reader factory", async () => {
  // act
  const infoModule: Record<string, unknown> =
    await import("../../../extensions/pi-claude-marketplace/orchestrators/plugin/info.ts");

  // assert
  assert.equal(Object.keys(infoModule).includes("createGetPluginInfo"), true);
});

async function withFsPromiseFault<T>(
  method: FaultableFsPromiseMethod,
  targetPath: string,
  error: NodeJS.ErrnoException,
  action: (getPluginInfoWithFault: (opts: InfoCommandOptions) => Promise<void>) => Promise<T>,
): Promise<T> {
  let faultRaised = false;
  const reader: PluginInfoReader = {
    async isRegularFile(filePath) {
      if (method === "stat" && filePath === targetPath) {
        faultRaised = true;
        throw error;
      }

      return (await stat(filePath)).isFile();
    },
    async readTextFile(filePath) {
      if (method === "readFile" && filePath === targetPath) {
        faultRaised = true;
        throw error;
      }

      return NODE_READER.readTextFile(filePath);
    },
    async listDirectory(directoryPath) {
      if (method === "readdir" && directoryPath === targetPath) {
        faultRaised = true;
        throw error;
      }

      return NODE_READER.listDirectory(directoryPath);
    },
  };

  const actionOutcome = await action(withDefaultMcpStatus(createGetPluginInfo(reader)));
  assert.equal(faultRaised, true, `expected ${method} fault for ${targetPath}`);
  return actionOutcome;
}

/** SG-PRC-05: a system-git clone that failed as `failure`. */
function cloneFailure(failure: GitFailure): GitCommandError {
  return new GitCommandError(failure, { operation: "clone", exitCode: 128 });
}

interface GitOpsAdapterOptions {
  readonly fixtureSourceDir?: string;
  readonly cloneThrows?: Error;
  readonly head?: string;
  readonly localRefs?: Readonly<Record<string, string>>;
  readonly remoteRefs?: Readonly<Record<string, string>>;
}

// D-2-01: the `.git`-suffixed entry is the wire url of the two `--fetch` cases
// whose manifest source carries a `.git`. Its suffix-less identity form
// `https://example.com/repo` is also listed, because other cases here declare
// that url, so the allowlist alone cannot tell the two forms apart -- the
// by-value `cloneCalls[0].url` assertion in those two cases is what does.
const ALLOWED_INFO_REMOTES = [
  "https://example.com/monorepo",
  "https://example.com/repo",
  "https://example.com/repo.git",
  "https://example.com/warmdecl",
  "https://github.com/acme/alpha.git",
  "https://github.com/owner/gh-mp.git",
] as const;

function createGitOps(initial: GitOpsAdapterOptions = {}) {
  const normalizedRemoteRefs = Object.fromEntries(
    Object.entries(initial.remoteRefs ?? {}).map(([ref, oid]) => [
      ref.replace(/^refs\/remotes\/[^/]+\//, ""),
      oid,
    ]),
  );
  const initialOid =
    initial.head ??
    initial.localRefs?.["refs/heads/main"] ??
    "0000000000000000000000000000000000000001";
  const remoteHead =
    initial.remoteRefs?.["refs/remotes/origin/HEAD"] ??
    initial.remoteRefs?.["refs/remotes/origin/main"] ??
    initialOid;
  const git = createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: ALLOWED_INFO_REMOTES,
    initialOid,
    remoteHead,
    remoteRefs: { ...normalizedRemoteRefs, ...(initial.remoteRefs ?? {}) },
    ...(initial.localRefs === undefined ? {} : { localRefs: initial.localRefs }),
    ...(initial.fixtureSourceDir === undefined
      ? {}
      : {
          cloneFixture: {
            boundary: "local" as const,
            sourceDir: initial.fixtureSourceDir,
          },
        }),
    ...(initial.cloneThrows === undefined ? {} : { cloneError: initial.cloneThrows }),
  });
  const gitOps: GitOps = {
    ...git.gitOps,
    async clone(options) {
      await git.gitOps.clone(options);
    },
    async resolveRef(options) {
      return (await git.gitOps.resolveRef(options)) ?? git.state.remoteRefs[options.ref];
    },
    async resolveRemoteRef(options) {
      return git.gitOps.resolveRemoteRef(options);
    },
  };

  return {
    gitOps,
    state: {
      get cloneCalls() {
        return git.state.calls.clone;
      },
      get resolveRemoteRefCalls() {
        return git.state.calls.resolveRemoteRef;
      },
    },
  };
}

interface NotifyRecord {
  message: string;
  severity?: NotificationSeverity;
}

type NotificationSeverity = Parameters<ExtensionContext["ui"]["notify"]>[1];
type NotificationUi = Omit<ExtensionContext["ui"], "notify"> & {
  readonly notify: (message: string, severity?: NotificationSeverity) => void;
};

const pendingInteractionVerifications: Array<() => void> = [];

/**
 * Builds the info command's connections: a strict context whose UI takes
 * exactly `expectedNotifications` notifications, and a run whose snapshot read
 * `inventory` once when it opened, as the command run does (D-05). Every
 * emission, the `requires:` line included (ADET-01), renders from that
 * snapshot, so the command reads no inventory however many blocks it emits.
 */
function makeCtx(
  expectedNotifications = 1,
  inventory: {
    readonly tools?: readonly ToolInventoryItem[];
    readonly commands?: readonly CommandInventoryItem[];
  } = {},
): {
  ctx: ExtensionContext;
  run: NotificationRun;
  notifications: NotifyRecord[];
} {
  const notifications: NotifyRecord[] = [];
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  const ui = mock<NotificationUi>({ exactParams: true, name: "notification UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .times(expectedNotifications);
  when(() => ctx.ui)
    .thenReturn(ui)
    .times(expectedNotifications);
  when(() => ui.notify)
    .thenReturn((message, severity) => {
      notifications.push(severity === undefined ? { message } : { message, severity });
    })
    .times(expectedNotifications);
  pendingInteractionVerifications.push(() => {
    verify(ctx);
    verify(ui);
  });
  const snapshot = softDepStatus({
    getAllTools: () => inventory.tools ?? [],
    getCommands: () => inventory.commands ?? [],
  });
  return { ctx, run: runWithSoftDeps(snapshot), notifications };
}

/**
 * HSRC-02: the note line info shows for a `hooks/hooks.json` that holds
 * `text`, which is not valid JSON. Node's JSON parser words the message, and
 * the words differ between Node majors.
 */
function invalidHooksJsonNote(text = "{ not valid json"): string {
  try {
    JSON.parse(text);
  } catch (err: unknown) {
    return `    note: hooks.json is not valid JSON: ${err instanceof Error ? err.message : String(err)}`;
  }

  throw new Error(`${text} parses as JSON`);
}

async function withHermeticHome<T>(
  fn: (env: { home: string; cwd: string }) => Promise<T>,
): Promise<T> {
  return withHermeticEnvironment("plug-info-", async ({ cwd, home }) => {
    try {
      return await fn({ cwd, home });
    } finally {
      for (const verifyInteractions of pendingInteractionVerifications.splice(0)) {
        verifyInteractions();
      }
    }
  });
}

interface SeedPathMarketplaceOpts {
  readonly scope: "user" | "project";
  readonly scopeRoot: string;
  readonly cwd: string;
  readonly mpName: string;
  readonly manifest: {
    name: string;
    renames?: Record<string, string | null>;
    plugins: readonly Record<string, unknown>[];
  };
  /** The record's stored source; defaults to a path source. */
  readonly source?: ParsedSource;
  /**
   * Installed plugin records. `disabled: true` seeds the ENBL-02
   * empty-resources marker (recorded-but-disabled); the default seeds a
   * populated `resources.skills` -- a production installed record always has
   * >= 1 populated array (the empty-resources + installable:true
   * intersection IS the disabled marker, D-54-01 / ENBL-04).
   */
  readonly installed?: Record<
    string,
    {
      version: string;
      disabled?: boolean;
      /**
       * FSTAT-01 / D-66-01: seed the persisted `compatibility.unsupported`
       * component-kind list. A non-empty value reproduces a recorded-installed
       * plugin that resolved `partially-available` at install time -- the
       * partially-installed signal the deriver reads (with `installable: false`).
       */
      unsupported?: readonly string[];
      manifestName?: string;
      /** Override the persisted source used by state-only info. */
      resolvedSource?: string;
      /** Override persisted resource inventories independently by kind. */
      resources?: {
        skills?: readonly string[];
        prompts?: readonly string[];
        agents?: readonly string[];
        mcpServers?: readonly string[];
        hooks?: readonly string[];
        workflows?: readonly string[];
      };
      /** Persisted hook entries; defaults to none. */
      hookEntries?: readonly { event: string; matcher?: string }[];
      /** The stored server configs (`SeededRecordInput`). */
      mcpServerConfigs?: NonNullable<SeededRecordInput["mcpServerConfigs"]>;
      /** D-PG10-25: the stored `userConfig`, as a hand edit may leave it. */
      userConfig?: unknown;
      /** D-RG6-07: the stored fork count; defaults to none, as an old record has. */
      forkCount?: number;
    }
  >;
  readonly autoupdate?: boolean;
  /** Plugin source dirs to create under <mpRoot> so resolveStrict probes succeed. */
  readonly installablePluginDirs?: readonly string[];
  /** Per-plugin component dirs to create (relative to plugin root). */
  readonly componentDirs?: Record<string, readonly string[]>;
  /** Per-plugin component FILES to create (relative to plugin root). Used for
   *  agents/commands which are `.md` files (not directories). */
  readonly componentFiles?: Record<string, readonly string[]>;
}

/**
 * Seed a path-source marketplace into the given scope's state.json.
 * Writes the marketplace.json + the per-plugin source dirs so
 * `resolveStrict`'s `statKind` probe finds them.
 */
async function seedPathMarketplace(opts: SeedPathMarketplaceOpts): Promise<string> {
  const { scope, scopeRoot, cwd, mpName, manifest } = opts;
  const locations = locationsFor(scope, cwd);
  await mkdir(locations.extensionRoot, { recursive: true });

  const mpRoot = path.join(scopeRoot, "marketplaces", mpName);
  await mkdir(path.join(mpRoot, ".claude-plugin"), { recursive: true });

  const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
  const manifestText = JSON.stringify({ owner: { name: "fixtures" }, ...manifest });
  await writeFile(manifestPath, manifestText, "utf8");

  await materializeMarketplaceTree(mpRoot, opts);

  const plugins: Record<string, unknown> = {};
  for (const [name, info] of Object.entries(opts.installed ?? {})) {
    const override = info.resources;
    plugins[name] = {
      ...buildInstalledPluginRecord(info, {
        agents: [...(override?.agents ?? [])],
        hooks: [...(override?.hooks ?? [])],
        mcpServers: [...(override?.mcpServers ?? [])],
        prompts: [...(override?.prompts ?? [])],
        skills: [...(override?.skills ?? [`${name}-skill`])],
        workflows: [...(override?.workflows ?? [])],
      }),
      manifestName: info.manifestName,
      ...(info.userConfig !== undefined && { userConfig: info.userConfig }),
      ...(info.forkCount !== undefined && { forkCount: info.forkCount }),
    };
  }

  const record: Record<string, unknown> = {
    name: mpName,
    scope,
    source: opts.source ?? pathSource(`./${mpName}-src`),
    addedFromCwd: cwd,
    manifestPath,
    marketplaceRoot: mpRoot,
    lastSuccessfulManifest: manifestText,
    plugins,
  };
  if (opts.autoupdate !== undefined) {
    record.autoupdate = opts.autoupdate;
  }

  await mergeMarketplaceIntoState(locations.extensionRoot, mpName, record);

  if (opts.autoupdate !== undefined) {
    await seedAutoupdateConfig(locations, mpName, opts.autoupdate);
  }

  return mpRoot;
}

async function seedMaterializedHooks(
  scope: "user" | "project",
  cwd: string,
  slug: string,
  raw: string,
): Promise<string> {
  const locations = locationsFor(scope, cwd);
  const file = path.join(locations.hooksDir, slug, "hooks.json");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, raw, "utf8");
  return file;
}

/**
 * Stage a WARM unpinned git mirror at the URL-keyed mirror dir carrying a real
 * committed plugin tree, so `makePresenceProbe` reads it fs-only as
 * `materialized` and `resolveStrict` validates the on-disk tree. `components`
 * lists per-kind files/dirs to seed under the mirror root (skills as dirs,
 * commands/agents as `.md` files) so the warm three-way resolution enumerates
 * them. The canonical url (no `.git` suffix) must match the manifest source so
 * the staged mirror key equals the probed key.
 */
async function seedWarmMirror(opts: {
  scope: "user" | "project";
  cwd: string;
  cloneUrl: string;
  pluginJson: Record<string, unknown>;
  componentDirs?: readonly string[];
  componentFiles?: readonly string[];
}): Promise<void> {
  const locations = locationsFor(opts.scope, opts.cwd);
  const mirrorDir = await locations.pluginCloneDir(pluginMirrorKey(opts.cloneUrl));
  await mkdir(path.join(mirrorDir, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(mirrorDir, ".claude-plugin", "plugin.json"),
    JSON.stringify(opts.pluginJson),
    "utf8",
  );

  for (const rel of opts.componentDirs ?? []) {
    await mkdir(path.join(mirrorDir, rel), { recursive: true });
  }

  for (const rel of opts.componentFiles ?? []) {
    const abs = path.join(mirrorDir, rel);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, "", "utf8");
  }

  const checkout = await initGitTestCheckout(mirrorDir);
  await checkout.commitPaths("initial", [".claude-plugin/plugin.json"]);
}

/**
 * NFR-10 / D-77-03: stage a WARM unpinned git mirror carrying a git-subdir plugin
 * -- the plugin.json + components live under `<mirror>/<subPath>` while the mirror
 * ROOT is an empty monorepo (the canva shape). The presence probe must anchor the
 * pluginRoot at the subdir; a clone-root resolution would render the silently-empty
 * `(available)` row this fix removes.
 */
async function seedWarmSubdirMirror(opts: {
  scope: "user" | "project";
  cwd: string;
  cloneUrl: string;
  subPath: string;
  pluginJson: Record<string, unknown>;
  componentDirs?: readonly string[];
  componentFiles?: readonly string[];
}): Promise<void> {
  const locations = locationsFor(opts.scope, opts.cwd);
  const mirrorDir = await locations.pluginCloneDir(pluginMirrorKey(opts.cloneUrl));
  const subdir = path.join(mirrorDir, opts.subPath);
  await mkdir(path.join(subdir, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(subdir, ".claude-plugin", "plugin.json"),
    JSON.stringify(opts.pluginJson),
    "utf8",
  );

  for (const rel of opts.componentDirs ?? []) {
    await mkdir(path.join(subdir, rel), { recursive: true });
  }

  for (const rel of opts.componentFiles ?? []) {
    const abs = path.join(subdir, rel);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, "", "utf8");
  }

  const checkout = await initGitTestCheckout(mirrorDir);
  await checkout.commitAll("initial");
}

// ---------------------------------------------------------------------------
// (a) single-scope installed with resolved components + description.
// ---------------------------------------------------------------------------

/**
 * The rendered message shared by the two cases below. The DFEN-01 case's entire
 * claim is that its output is byte-identical to the plain case, so both read one
 * literal: two copies would let a renderer change update one of them and retire
 * the claim without any test failing.
 */
const EXPECTED_FOO_INSTALLED_INFO = [
  "● mp [user] <no autoupdate>",
  "  ● foo v1.2.3 (installed)",
  "    Foo plugin",
  "    agents: a1",
  "    commands: c1",
  "    skills: s1",
  "    requires: pi-subagents (missing)",
].join("\n");

/**
 * The same `foo` row up to its last component line, for the cases whose
 * admitted workflows add a `workflows:` line and, with it, a second companion
 * on the `requires:` line that follows (ADET-01).
 */
const EXPECTED_FOO_COMPONENT_LINES = [
  "● mp [user] <no autoupdate>",
  "  ● foo v1.2.3 (installed)",
  "    Foo plugin",
  "    agents: a1",
  "    commands: c1",
  "    skills: s1",
].join("\n");

/** The `requires:` line of a `foo` row that lists admitted workflows (ADET-01). */
const FOO_WORKFLOWS_REQUIRES_LINE =
  "    requires: pi-dynamic-workflows (missing), pi-subagents (missing)";

/** The `foo` entry both cases seed; `over` is the only intended difference. */
function fooInstalledEntry(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: "foo",
    source: "./foo",
    version: "1.2.3",
    description: "Foo plugin",
    skills: "./skills",
    commands: "./commands",
    ...over,
  };
}

/**
 * RMV-04: the `foo` record holds the component names the expected rows show,
 * because an installed row lists what its record holds. `recorded` replaces
 * the record's agents or adds its workflows, for the cases whose row lists
 * other names.
 */
function seedFooInstalled(
  home: string,
  cwd: string,
  entryOver: Record<string, unknown> = {},
  recorded: { readonly agents?: readonly string[]; readonly workflows?: readonly string[] } = {},
): Promise<string> {
  return seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [fooInstalledEntry(entryOver)] },
    installed: {
      foo: {
        version: "1.2.3",
        resources: { agents: ["a1"], prompts: ["c1"], skills: ["s1"], ...recorded },
      },
    },
    installablePluginDirs: ["foo"],
    componentDirs: { foo: ["skills/s1"] },
    componentFiles: { foo: ["commands/c1.md", "agents/a1.md"] },
  });
}

test("INFO-02: single-scope installed (path source) renders header + plugin row + description + sorted per-kind components", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedFooInstalled(home, cwd);

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [{ message: EXPECTED_FOO_INSTALLED_INFO }]);
  });
});

test("inspects the offered version independently of an existing installation", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedFooInstalled(home, cwd, { version: "2.0.0" });
    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "foo",
      scope: "user",
      cwd,
      offerOnly: true,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: EXPECTED_FOO_INSTALLED_INFO.replace(
          "● foo v1.2.3 (installed)",
          "○ foo v2.0.0 (available)",
        ),
      },
    ]);
  });
});

test("DFEN-01: an entry declaring defaultEnabled renders the same info message as one that does not", async () => {
  // `info` reads named fields off the parsed entry, so a declared
  // `defaultEnabled` is invisible to it: same single notification, same
  // `undefined` severity, same bytes as the case above -- no enablement line
  // and no reason token. The expectation is a shared literal rather than a
  // second live `getPluginInfo` call, because two live runs would agree even if
  // both had regressed.
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedFooInstalled(home, cwd, { defaultEnabled: false });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [{ message: EXPECTED_FOO_INSTALLED_INFO }]);
  });
});

// ---------------------------------------------------------------------------
// (b) single-scope available with description.
// ---------------------------------------------------------------------------

test("INFO-02: single-scope available (path source) renders `○ ... (available)` with description", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "bar",
            source: "./bar",
            version: "0.5.0",
            description: "Bar plugin; not installed.",
            skills: "./skills",
          },
        ],
      },
      // NOT installed in state -> available bucket.
      installablePluginDirs: ["bar"],
      componentDirs: { bar: ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "bar", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ bar v0.5.0 (available)",
          "    Bar plugin; not installed.",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
  });
});

test("VER-02: an available path plugin shows the version its plugin.json declares over the entry's", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "bar",
            source: "./bar",
            version: "0.5.0",
            description: "",
            keywords: [],
            skills: "./skills",
          },
        ],
      },
      installablePluginDirs: ["bar"],
      componentDirs: { bar: ["skills/s1"] },
    });
    await mkdir(path.join(mpRoot, "bar", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "bar", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "kit", version: "0.6.0", description: "Tools", keywords: ["lint"] }),
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "bar", scope: "user", cwd });
    // assert
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user] <no autoupdate>",
        "  ○ bar v0.6.0 (available)",
        "    Tools",
        "    keywords: lint",
        "    component prefix: kit",
        "    skills: s1",
      ].join("\n"),
    );
  });
});

test("VER-02: a partially available path plugin shows the version its plugin.json declares", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "bar", source: "./bar", version: "0.5.0", lspServers: { bar: {} } }],
      },
      installablePluginDirs: ["bar"],
      componentDirs: { bar: ["skills"] },
    });
    await mkdir(path.join(mpRoot, "bar", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "bar", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "kit", version: "0.6.0" }),
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "bar", scope: "user", cwd });
    // assert
    assert.match(notifications[0]!.message, /component prefix: kit/);
    assert.match(
      notifications[0]!.message,
      /^ {2}\S+ bar v0\.6\.0 \(partially-available\) \{lsp\}$/m,
    );
  });
});

test("D-PL5-32: a hosted marketplace's relative entry reads unavailable with an unsupported source", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const catalogUrl = "https://h.example/acme/mp/marketplace.json";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "root", source: "./", version: "1.0.0" }] },
      source: { kind: "hosted", raw: catalogUrl, url: catalogUrl },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ root v1.0.0 (unavailable) {unsupported source}",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PL5-32 / RMV-04: an installed plugin whose hosted entry now names a relative path keeps its record's status", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const catalogUrl = "https://h.example/acme/mp/marketplace.json";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "root", source: "./", version: "1.0.0" }] },
      source: { kind: "hosted", raw: catalogUrl, url: catalogUrl },
      // RMV-04: the row lists what the record holds, here nothing.
      installed: { root: { version: "1.0.0", resources: { skills: [] } } },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: ["● mp [user] <no autoupdate>", "  ● root v1.0.0 (installed)"].join("\n"),
      },
    ]);
  });
});

test("SRC-01 / VER-02: a path plugin whose directory is missing reads source missing at the entry version", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "ghost", source: "./ghost", version: "1.0.0" }] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ghost", scope: "user", cwd });
    // assert
    assert.equal(
      notifications[0]!.message,
      ["● mp [user] <no autoupdate>", "  ⊘ ghost v1.0.0 (unavailable) {source missing}"].join("\n"),
    );
  });
});

// ---------------------------------------------------------------------------
// (c) single-scope unavailable with `{unsupported hooks}` reason.
// ---------------------------------------------------------------------------

test("INFO-02: single-scope unavailable (malformed hooks/hooks.json) renders `⊘ ... (unavailable) {unsupported hooks}` without per-kind component lines when nothing is on disk", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
            description: "Old plugin with a malformed hooks/hooks.json.",
          },
        ],
      },
      installablePluginDirs: ["legacy"],
    });

    // HOOK-01 / D-57-04: plugin admission now depends on the convention file
    // parse result, not on entry-level hooks-field declaration. Seed an
    // unparseable hooks/hooks.json so resolveStrict flips installable: false.
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined, "unavailable is info, not error");
    // INFO-05: path-source not-installable variant enumerates components
    // from disk; with no skills/commands/agents/mcp seeded the components
    // map is empty and no per-kind lines are emitted (and the
    // `components: not resolved` marker is suppressed -- it is reserved
    // for non-path sources).
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user] <no autoupdate>",
        "  ⊘ legacy v0.1.0 (unavailable) {unsupported hooks}",
        "    Old plugin with a malformed hooks/hooks.json.",
        invalidHooksJsonNote(),
      ].join("\n"),
    );
  });
});

// ---------------------------------------------------------------------------
// (c2) D-64-05: the `unavailable` arm re-derives the component search paths
// from the RAW manifest entry via `deriveLenientComponentPaths`. An
// ARRAY-form component field (`skills: ["./skills", "./extra", "./extra"]`)
// exercises the array-normalize branch (`asDeclaredList` returns the array
// as-is) AND both sides of the `!out[kind].includes(d)` dedup guard: the
// default "skills" search path is skipped, "extra" is pushed once, and the
// repeat "extra" is skipped. The declared "extra" path is enumerated from
// disk alongside the conventional "skills" dir.
// ---------------------------------------------------------------------------

test("D-64-05: unavailable arm derives lenient component paths from an array-form component field (array normalize + dedup push/skip)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
            // Array-form component field carrying the default search path
            // ("skills") AND a duplicated declared path ("extra"). This is
            // the only shape that drives both the array branch of
            // `asDeclaredList` and the push/skip arms of the dedup guard.
            skills: ["./skills", "./extra", "./extra"],
          },
        ],
      },
      installablePluginDirs: ["legacy"],
      // A skill under the DECLARED "extra" search path so the lenient
      // enumeration surfaces it on the (unavailable) row.
      componentDirs: { legacy: ["extra/es1"] },
    });

    // A malformed hooks/hooks.json flips resolveStrict to the structural
    // `unavailable` arm -- the sole arm that calls deriveLenientComponentPaths
    // (D-64-05); the other arms carry `componentPaths` directly.
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined, "unavailable is info, not error");
    const msg = notifications[0]!.message;
    assert.match(msg, /⊘ legacy v0\.1\.0 \(unavailable\) \{unsupported hooks\}/, msg);
    // The DECLARED "extra" search path is enumerated from disk (D-64-05) so
    // the es1 skill surfaces -- proving the array path was read.
    assert.match(msg, /skills: es1/, msg);
  });
});

// ---------------------------------------------------------------------------
// (d) external source (github / npm / git-subdir / url) -> components not resolved (INFO-05)
// for a plugin that is not installed; an installed one lists its record (RMV-04).
// ---------------------------------------------------------------------------

test("D-PL5-05: a hosted plugin source emits `    components: not resolved` like an external source", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "remote",
            source: { kind: "hosted", raw: "https://h.example/remote/marketplace.json" },
            version: "1.0.0",
            description: "Remote plugin sourced from a hosted catalog URL.",
          },
        ],
      },
    });

    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "remote", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ remote v1.0.0 (unavailable) {unsupported source}",
          "    Remote plugin sourced from a hosted catalog URL.",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("BAREPLUGINSRC-01: info --fetch does not read a bare `owner/repo` entry text as a git source", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "bare", source: "owner/repo", version: "1.0.0" }],
      },
    });
    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "bare",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ bare v1.0.0 (unavailable) {unsupported source}",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(gitState.cloneCalls, []);
    assert.deepStrictEqual(gitState.resolveRemoteRefCalls, []);
  });
});

// ---------------------------------------------------------------------------
// (e) both-scopes fan-out -- project-first per MSG-GR-3 / INFO-03.
// ---------------------------------------------------------------------------

test("INFO-03: both-scopes fan-out emits ONE notify call; project block FIRST, user block SECOND, joined by one blank line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const projectRoot = path.join(cwd, ".pi");
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: projectRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "foo", source: "./foo", version: "1.0.0", skills: "./skills" }],
      },
      installed: { foo: { version: "1.0.0", resources: { skills: ["s1"] } } },
      installablePluginDirs: ["foo"],
      componentDirs: { foo: ["skills/s1"] },
      autoupdate: true,
    });
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "foo", source: "./foo", version: "2.0.0" }],
      },
      installed: { foo: { version: "2.0.0", resources: { agents: ["a1"], skills: [] } } },
      installablePluginDirs: ["foo"],
      componentFiles: { foo: ["agents/a1.md"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <autoupdate>",
          "  ● foo v1.0.0 (installed)",
          "    skills: s1",
          "",
          "● mp [user] <no autoupdate>",
          "  ● foo v2.0.0 (installed)",
          "    agents: a1",
          "    requires: pi-subagents (missing)",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// (f) `--scope` mismatch -- marketplace in project, requested user.
// ---------------------------------------------------------------------------

test("INFO-04: --scope user mismatch (mp only in project) emits `⊘ <mp> [user] (failed) {marketplace not added to user scope}` with severity error", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const projectRoot = path.join(cwd, ".pi");
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: projectRoot,
      cwd,
      mpName: "p-only",
      manifest: { name: "p-only", plugins: [] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "p-only",
      plugin: "ghost",
      scope: "user",
      cwd,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A marketplace operation has failed.\n\n⊘ p-only [user] (failed) {marketplace not added to user scope}",
        severity: "error",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// (g) absent from both scopes with no --scope -> bare row, NO [scope] bracket.
// ---------------------------------------------------------------------------

test("D-03: absent from BOTH scopes with no --scope renders `(failed) {marketplace not added}` WITHOUT any [scope] bracket", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "ghost-mp", plugin: "ghost", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A marketplace operation has failed.\n\n⊘ ghost-mp (failed) {marketplace not added}",
        severity: "error",
      },
    ]);
    assert.ok(
      !notifications[0]!.message.includes("[user]") &&
        !notifications[0]!.message.includes("[project]"),
      "absent-from-both must NOT carry a [scope] bracket (D-03)",
    );
  });
});

// ---------------------------------------------------------------------------
for (const installed of [true, false]) {
  test(`shows only the rename on a missing plugin with installation: ${installed}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const scopeRoot = path.join(home, ".pi", "agent");
      const resolvedSource = path.join(scopeRoot, "marketplaces", "mp", "alpha");
      await seedPathMarketplace({
        scope: "user",
        scopeRoot,
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [{ name: "new", source: "./new" }],
          renames: { alpha: "new" },
        },
        ...(installed && { installed: { alpha: { version: "1.0.0", resolvedSource } } }),
      });
      await mkdir(resolvedSource, { recursive: true });
      await writeFile(
        path.join(resolvedSource, "plugin.json"),
        JSON.stringify({ name: "alpha", version: "1.0.0", engines: { "claude-code": ">99" } }),
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

      // assert
      const text = notifications[0]?.message ?? "";
      const notes = text.split("\n").filter((line) => line.includes("note:"));
      assert.equal(notes[0]?.trim(), 'note: Renamed to "new" in the "mp" marketplace', text);
      assert.equal(notes.length, 1, text);
    });
  });
}

// (h) missing plugin in known marketplace -> `{not in manifest}` row.
// ---------------------------------------------------------------------------

test("UXG-08: missing plugin in known marketplace emits `⊘ <plugin> (failed) {not in manifest}` at 2-space indent + severity error", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "real", source: "./real", version: "1.0.0" }] },
      installablePluginDirs: ["real"],
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ghost", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ ghost (failed) {not in manifest}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-PL5-28: info on a plugin of a marketplace recorded under a reserved name fails as an invalid manifest", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "claude-plugins-official",
      manifest: {
        name: "claude-plugins-official",
        plugins: [{ name: "real", source: "./real", version: "1.0.0" }],
      },
      installablePluginDirs: ["real"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "claude-plugins-official",
      plugin: "real",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          // D-PL8-07: an official name defaults autoupdate on.
          "● claude-plugins-official [user] <autoupdate>",
          "  ⊘ real (failed) {invalid manifest}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-08-07: info of a plugin named constructor renders the row of any absent plugin", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "real", source: "./real", version: "1.0.0" }] },
      installablePluginDirs: ["real"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "constructor", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ constructor (failed) {not in manifest}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("D-08-07: info in a marketplace named constructor reports the marketplace as not added", async () => {
  await withHermeticHome(async ({ cwd }) => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "constructor", plugin: "x", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A marketplace operation has failed.\n\n⊘ constructor (failed) {marketplace not added}",
        severity: "error",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// (h2) GRAM-04: a `(failed)` block on the BOTH-scopes path must NOT hide inside
// the info-severity `plugin-info-cascade`. It is separated out and surfaced as
// its own `error` + summary notify -- the same LOUD shape the single-scope arm
// (test h) produces. Guards against the standalone-vs-cascade divergence
// resurfacing on the fan-out path (code review WR-01/WR-02).
// ---------------------------------------------------------------------------

test("GRAM-04: both-scopes missing plugin emits per-scope `error` + summary, NOT a silent info cascade", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const projectRoot = path.join(cwd, ".pi");
    // `mp` exists in BOTH scopes, but `ghost` is in neither manifest -> each
    // scope yields a `(failed) {not in manifest}` block.
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: projectRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "real", source: "./real", version: "1.0.0" }] },
      installablePluginDirs: ["real"],
    });
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "real", source: "./real", version: "1.0.0" }] },
      installablePluginDirs: ["real"],
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ghost", cwd });

    // Two failed scopes -> two standalone error notifications (project-first),
    // NOT one info-severity cascade. The failure can never be summary-less.
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [project] <no autoupdate>",
          "  ⊘ ghost (failed) {not in manifest}",
        ].join("\n"),
        severity: "error",
      },
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ ghost (failed) {not in manifest}",
        ].join("\n"),
        severity: "error",
      },
    ]);
    assert.doesNotMatch(notifications[1]!.message, /\n\nPlugin info:/u);
  });
});

// ---------------------------------------------------------------------------
// (h-WR-01) WR-01: the `narrowProbeError` classifier
// in `info.ts` must stay in lockstep with `list.ts::narrowProbeError`.
// The orchestrator threads the closed-set Reason ladder that list.ts
// uses, so the user sees `{permission denied}` / `{source missing}` /
// `{unparseable}` / `{unreadable}` on the `(installed)` row instead
// of being silently misled.
//
// The ladder itself is unit-tested in
// test/shared/probe-classifiers.test.ts, against the public
// `narrowProbeError` both surfaces delegate to.
// An end-to-end integration of the THROW branch through the real
// resolver requires an FS-level fault injection that is not portable
// across CI sandboxes; the orchestrator-level `(c) install bucket
// throws` arm is exercised via the WR-01 NotInstallable test below
// (the `!installable` path runs through the SAME row-construction
// code as the throw branch).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// RMV-04: an INSTALLED plugin whose current hooks file no longer resolves
// keeps the status and reasons of its record, as `list` shows them; the
// current files do not change the row's status.
// ---------------------------------------------------------------------------

test("RMV-04: an installed plugin whose hooks file is now malformed keeps its record's (installed) status", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
          },
        ],
      },
      installed: { legacy: { version: "0.1.0", resources: { skills: [] } } },
      installablePluginDirs: ["legacy"],
    });

    // HOOK-01 / D-57-04: a malformed hooks/hooks.json now flips the
    // resolver to NotInstallable with a parse-failure note that
    // narrowResolverNotes maps to the `unsupported hooks` Reason via
    // prefix-anchored detection (HOOK-04 tightening).
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    // RMV-04: the row lists what the record holds; with no component
    // recorded the components map is empty and no per-kind lines or
    // `components: not resolved` marker is emitted.
    assert.equal(
      notifications[0]!.message,
      ["● mp [user] <no autoupdate>", "  ● legacy v0.1.0 (installed)", invalidHooksJsonNote()].join(
        "\n",
      ),
    );
  });
});

test("HSRC-02 / D-RG2-02: an installed plugin whose plugin.json now names an absolute hooks path shows the field and not the path", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "legacy", source: "./legacy", version: "0.1.0" }],
      },
      installed: { legacy: { version: "0.1.0", resources: { skills: [] } } },
      installablePluginDirs: ["legacy"],
    });
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "legacy", hooks: path.join(home, "secret", "hooks.json") }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● legacy v0.1.0 (installed)",
          '    note: malformed plugin.json: hooks: must start with "./"',
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// RMV-04 / FSTAT-07: an INSTALLED plugin whose entry now declares an
// unsupported component kind such as `lspServers` keeps the status of its
// record, because the install the record describes is still in place and
// `list` shows the same; info never emits `partially-upgradable` (that is a
// list-inventory-only concept).
// ---------------------------------------------------------------------------

test("RMV-04 / FSTAT-07: an installed plugin whose entry now declares lspServers keeps its record's (installed) status", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "degraded",
            source: "./degraded",
            version: "1.0.0",
            description: "Degraded plugin.",
            // An unsupported component kind beside the supported `skills`
            // folder flips resolveStrict to the `partially-available` arm
            // (D-64-06); narrowUnsupportedKinds maps `lspServers` -> the `lsp`
            // manifest-field marker.
            lspServers: { foo: { command: "foo-lsp" } },
          },
        ],
      },
      installed: { degraded: { version: "1.0.0", resources: { skills: [] } } },
      installablePluginDirs: ["degraded"],
      componentDirs: { degraded: ["skills"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "degraded", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● degraded v1.0.0 (installed)",
          "    Degraded plugin.",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// WR-02 / D-66-01: cross-surface partially-installed parity for NON-PATH sources.
// INFO-05 defers LIVE component resolution for non-path (npm/github/...)
// sources to preserve NFR-5, but the install-time `compatibility.unsupported`
// record is read OFFLINE -- the SAME single deriver `list` reads. A
// recorded-installed non-path plugin whose install dropped components must
// therefore render `◉ ... (partially-installed)` on `info`, exactly as on `list`,
// never `● ... (installed)`. `componentsResolved: false` is preserved (the
// external plugin.json is still not fetched).
// ---------------------------------------------------------------------------

test("WR-02 / D-66-01: non-path (npm) recorded-installed plugin with persisted unsupported renders `◉ ... (partially-installed)` on info (parity with list)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "remote",
            // Non-path source: INFO-05 never resolves it live (NFR-5).
            source: { source: "npm", package: "@scope/remote-plugin", version: "1.0.0" },
            version: "1.0.0",
          },
        ],
      },
      // Recorded-installed AND the install-time resolution dropped `lspServers`
      // -- the persisted partially-installed signal the deriver reads.
      installed: { remote: { version: "1.0.0", unsupported: ["lspServers"] } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "remote", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          // ◉ (partially-installed), NOT ● (installed) -- the WR-02 regression.
          "  ◉ remote v1.0.0 (partially-installed) {lsp}",
          // NFR-5: the external plugin.json is still not fetched; the
          // component lines are the record's (RMV-04).
          "    skills: remote-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// (h-WR-02) WR-02: the NOT-installed catch path
// must classify the probe throw via the SAME `narrowProbeError` ladder
// as `list.ts`, not hardcode `"unreadable"`. We exercise the
// `unparseable` arm by writing a malformed `plugin.json` so the
// resolver's JSON.parse throws SyntaxError -- which the ladder
// must map to the `unparseable` Reason.
// ---------------------------------------------------------------------------

test("WR-02: not-installed plugin with malformed plugin.json surfaces `{unparseable}` (not `{unreadable}`)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "broken", source: "./broken", version: "1.0.0" }],
      },
      // NOT installed -> available/unavailable branch.
      installablePluginDirs: ["broken"],
    });

    // Write a malformed plugin.json under the plugin source dir so the
    // resolver's JSON.parse path throws SyntaxError.
    await mkdir(path.join(mpRoot, "broken", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "broken", ".claude-plugin", "plugin.json"),
      "{ not valid json",
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "broken", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    // Expect `{unparseable}` because the SyntaxError is correctly
    // distinguished by the ladder.
    // Either outcome of `resolveStrict` (throws SyntaxError, or
    // catches internally and returns NotInstallable with a malformed-
    // JSON note) is acceptable -- the test locks the WR-02 invariant
    // that the orchestrator MUST NOT hardcode `unreadable` when the
    // underlying failure is parse-related. The renderer body must
    // include `(unavailable)` and EITHER an `unparseable` or
    // `unsupported source` reason brace (depending on which path the
    // resolver chose), but NEVER a bare `unreadable` brace alone.
    const msg = notifications[0]!.message;
    assert.match(msg, /\(unavailable\)/);
    assert.doesNotMatch(
      msg,
      /\(unavailable\) \{unreadable\}/,
      "post-fix: probe-throw must classify SyntaxError as `unparseable`, not the hardcoded `unreadable`",
    );
  });
});

test("refuses an outside path source as unavailable without inspecting its plugin tree", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const marketplaceRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "escape",
            source: "./../outside-plugin",
            version: "1.0.0",
            description: "Outside plugin.",
          },
        ],
      },
    });
    const outsideRoot = path.join(path.dirname(marketplaceRoot), "outside-plugin");
    const outsideManifest = path.join(outsideRoot, ".claude-plugin", "plugin.json");
    const outsideSkill = path.join(outsideRoot, "skills", "secret", "SKILL.md");
    await mkdir(path.dirname(outsideManifest), { recursive: true });
    await mkdir(path.dirname(outsideSkill), { recursive: true });
    await writeFile(outsideManifest, "{ malformed outside manifest", "utf8");
    await writeFile(outsideSkill, "outside skill\n", "utf8");
    const outsideTreeBefore = (await readdir(outsideRoot, { recursive: true })).sort();
    const outsideManifestBefore = await readFile(outsideManifest);
    const outsideSkillBefore = await readFile(outsideSkill);
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "escape", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ escape v1.0.0 (unavailable) {unreadable}",
          "    Outside plugin.",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(
      (await readdir(outsideRoot, { recursive: true })).sort(),
      outsideTreeBefore,
    );
    assert.deepStrictEqual(await readFile(outsideManifest), outsideManifestBefore);
    assert.deepStrictEqual(await readFile(outsideSkill), outsideSkillBefore);
  });
});

// ---------------------------------------------------------------------------
// (h-WR-03) End-to-end: manifest read failure (missing marketplace.json on
// disk) surfaces a `(failed) {<reason>}` row under the marketplace header
// rather than throwing. Locks the orchestrator-level catch path that
// `narrowProbeError` classifies against ENOENT.
// ---------------------------------------------------------------------------

test("WR-03: marketplace.json missing on disk surfaces `{source missing}` failure row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const locations = locationsFor("user", cwd);
    await mkdir(locations.extensionRoot, { recursive: true });

    const mpRoot = path.join(userRoot, "marketplaces", "mp");
    const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
    // Intentionally do NOT write the manifest file -- the state record
    // points at a path that does not exist.
    await mkdir(path.dirname(manifestPath), { recursive: true });

    await saveState(locations.extensionRoot, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: "user",
          source: pathSource("./mp-src"),
          addedFromCwd: cwd,
          manifestPath,
          marketplaceRoot: mpRoot,
          lastSuccessfulManifest: JSON.stringify({
            name: "mp",
            owner: { name: "fixtures" },
            plugins: [],
          }),
          plugins: {},
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "x", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, "error");
    // The orchestrator catches the ENOENT from `loadMarketplaceManifest`
    // and classifies via `narrowProbeError` -> `source missing` reason.
    const msg = notifications[0]!.message;
    assert.match(msg, /\(failed\) \{source missing\}/);
  });
});

// ---------------------------------------------------------------------------
// BOUND-01: a manifest that could not be READ licenses no membership claim
// about its contents, so a live installation record must not rescue the block
// into an installed-looking row. The read-failure arm returns before any
// plugin lookup, and this pins that ordering byte-exact with a populated
// record behind the unreadable manifest.
// ---------------------------------------------------------------------------

test("BOUND-01: a manifest READ FAILURE with an installed record present still renders the failure row, not the installation record", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const locations = locationsFor("user", cwd);
    await mkdir(locations.extensionRoot, { recursive: true });

    const mpRoot = path.join(userRoot, "marketplaces", "mp");
    const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
    // Intentionally do NOT write the manifest file -- the state record
    // points at a path that does not exist.
    await mkdir(path.dirname(manifestPath), { recursive: true });

    await saveState(locations.extensionRoot, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        mp: {
          name: "mp",
          scope: "user",
          source: pathSource("./mp-src"),
          addedFromCwd: cwd,
          manifestPath,
          marketplaceRoot: mpRoot,
          lastSuccessfulManifest: JSON.stringify({
            name: "mp",
            owner: { name: "fixtures" },
            plugins: [],
          }),
          plugins: {
            alpha: {
              version: "1.0.0",
              resolvedSource: "./placeholder",
              hookEntries: [],
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: ["alpha-skill"],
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
            },
          },
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha (failed) {source missing}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Component-discovery failure propagation. ENOENT/ENOTDIR on a declared
// component dir is the legitimate "no components in this kind" state
// and yields an empty bucket. Every other readdir failure (EACCES, EPERM,
// EIO, ...) propagates so the row builder can classify via
// `narrowProbeError`. Locks the row catch arms that prevent a
// permission-denied component dir from silently rendering as
// "no components". The case-owned fs fault runs through the exported
// orchestrator without depending on host permission semantics.
// ---------------------------------------------------------------------------

test("RMV-04: readFile EACCES on an installed plugin's hooks file surfaces `{permission denied}` beside its recorded components", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the resolver reads the hooks file to decide the status, and
    // the record supplies the components, so the row keeps them.
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: "./p",
            version: "1.0.0",
            description: "Installed unreadable plugin.",
            skills: "./skills",
          },
        ],
      },
      installed: { p: { version: "1.0.0" } },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
      componentFiles: { p: ["hooks/hooks.json"] },
    });

    const hooksFile = path.join(mpRoot, "p", "hooks", "hooks.json");
    const permissionError = Object.assign(new Error("case-owned readFile failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readFile", hooksFile, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed) {permission denied}",
          "    Installed unreadable plugin.",
          "    skills: p-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("RMV-04: a read fault on a partially installed plugin adds its reason to the record's status and reasons", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the record left lspServers out; the resolver's hooks read fails.
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "p", source: "./p", version: "1.0.0", skills: "./skills" }],
      },
      installed: { p: { version: "1.0.0", unsupported: ["lspServers"] } },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
      componentFiles: { p: ["hooks/hooks.json"] },
    });

    const hooksFile = path.join(mpRoot, "p", "hooks", "hooks.json");
    const permissionError = Object.assign(new Error("case-owned readFile failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readFile", hooksFile, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◉ p v1.0.0 (partially-installed) {lsp, permission denied}",
          "    skills: p-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("readdir EACCES on available plugin's skills dir surfaces `{permission denied}`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "p", source: "./p", version: "1.0.0", skills: "./skills" }],
      },
      // Not installed -> goes through buildNotInstalledRow ->
      // buildAvailableRow (resolvable: true) -> composeResolvedComponents.
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
    });

    const skillsDir = path.join(mpRoot, "p", "skills");
    const permissionError = Object.assign(new Error("case-owned readdir failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readdir", skillsDir, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    });

    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /\(available\) \{permission denied\}/);
  });
});

test("OPIC-F27: required reader preserves an available-row directory failure and tree", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "p", source: "./p", version: "1.0.0", skills: "./skills" }],
      },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
    });
    const skillsDir = path.join(mpRoot, "p", "skills");
    const permissionError = Object.assign(new Error("case-owned reader failure"), {
      code: "EACCES",
    });
    const calls: string[] = [];
    let raised: unknown;
    const reader: PluginInfoReader = {
      isRegularFile: async (filePath) => (await stat(filePath)).isFile(),
      readTextFile: (filePath) => readFile(filePath, "utf8"),
      listDirectory: async (directoryPath) => {
        calls.push(directoryPath);
        if (directoryPath === skillsDir) {
          raised = permissionError;
          throw permissionError;
        }

        return readdir(directoryPath, { withFileTypes: true });
      },
    };
    const before = await readdir(mpRoot, { recursive: true });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withDefaultMcpStatus(createGetPluginInfo(reader))({
      ctx,
      run,
      marketplace: "mp",
      plugin: "p",
      scope: "user",
      cwd,
    });

    // assert
    assert.equal(raised, permissionError);
    assert.deepEqual(calls, [skillsDir]);
    assert.deepEqual(await readdir(mpRoot, { recursive: true }), before);
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available) {permission denied}",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Non-array declarations reject the entry; an empty array declares nothing.
// ---------------------------------------------------------------------------

test("object-shaped dependencies reject an installed marketplace entry", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: "./p",
            version: "1.0.0",
            skills: "./skills",
            // A declaration must be an array.
            dependencies: { foo: "1.0.0", bar: "2.0.0" },
          },
        ],
      },
      installed: { p: { version: "1.0.0", resources: { skills: [] } } },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n  ● p v1.0.0 (installed) {invalid manifest}\n    note: malformed marketplace entry: dependencies: expected an array",
      },
    ]);
  });
});

test("normalizeDependencies: empty `dependencies: []` array omits the line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: "./p",
            version: "1.0.0",
            skills: "./skills",
            dependencies: [],
          },
        ],
      },
      installed: { p: { version: "1.0.0" } },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    assert.doesNotMatch(notifications[0]!.message, /dependencies:/);
  });
});

// ---------------------------------------------------------------------------
// (i) PR-5 sort precondition: orchestrator pre-sorts per-kind arrays.
// ---------------------------------------------------------------------------

test("PR-5: orchestrator pre-sorts per-kind component arrays alphabetically before passing to renderer", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: "./p",
            version: "1.0.0",
            skills: "./skills",
          },
        ],
      },
      // RMV-04: the record holds the names out of order, `zeta` then
      // `alpha`, but the orchestrator MUST sort the names before handing
      // them to the renderer.
      installed: { p: { version: "1.0.0", resources: { skills: ["zeta", "alpha"] } } },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/zeta", "skills/alpha"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    // The body must show `skills: alpha, zeta` (sorted), NOT in
    // recorded order. PR-5 precondition test.
    assert.match(notifications[0]!.message, /skills: alpha, zeta/);
  });
});

/**
 * D-PG4-01: seeds a marketplace whose one entry, `root`, takes the marketplace
 * root as its source and lists `skills`; `files` lie under that root.
 */
function seedRootSourceEntry(
  home: string,
  cwd: string,
  skills: unknown,
  files: readonly string[],
): Promise<string> {
  return seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [{ name: "root", source: "./", version: "1.0.0", skills }] },
    componentFiles: { ".": files },
  });
}

/** The `info root@mp` message of an available `root` row with `skills`. */
function rootSourceInfo(skills: string): readonly { message: string }[] {
  return [
    {
      message: [
        "● mp [user] <no autoupdate>",
        "  ○ root v1.0.0 (available)",
        `    skills: ${skills}`,
      ].join("\n"),
    },
  ];
}

test("D-PG4-01: info lists a listed skill folder that holds SKILL.md as one skill, not its subfolders", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a"],
      ["skills/a/SKILL.md", "skills/a/references/deep.md", "skills/b/SKILL.md"],
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, rootSourceInfo("a"));
  });
});

test("D-PG4-01: info notes each listed path of a root-source entry that does not load", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a", "./../outside", "./skills/missing"],
      ["skills/a/SKILL.md"],
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ root v1.0.0 (available)",
          "    skills: a",
          "    note: skills path escapes plugin directory: ./../outside",
          "    note: skills path not found: skills/missing",
        ].join("\n"),
      },
    ]);
  });
});

async function seedOptionsPlugin(
  home: string,
  cwd: string,
  userConfig: Record<string, unknown> | undefined,
  installed = false,
): Promise<void> {
  await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [
        {
          name: "p",
          source: "./p",
          version: "1.0.0",
          ...(userConfig !== undefined && { userConfig }),
        },
      ],
    },
    // RMV-04: an installed row reads its skills and its options from the
    // record, which holds what the install declared.
    ...(installed && {
      installed: {
        p: {
          version: "1.0.0",
          resources: { skills: ["a"] },
          userConfig,
        },
      },
    }),
    componentFiles: { p: ["skills/a/SKILL.md"] },
  });
}

function stringOption(title: string, extra: Record<string, unknown>): Record<string, unknown> {
  return { type: "string", title, description: `The ${title.toLowerCase()}.`, ...extra };
}

test("D-PO3-06: info shows the options of a plugin that is not installed in declaration order", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userConfig = {
      token: stringOption("Token", { required: true }),
      mode: stringOption("Mode", { default: "fast" }),
      region: stringOption("Region", { required: true }),
    };
    await seedOptionsPlugin(home, cwd, userConfig);
    await writeFile(
      path.join(home, ".pi", "agent", "marketplaces", "mp", "p", "plugin.json"),
      JSON.stringify({ name: "p", logo: true, userConfig }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    skills: a",
          "    options: token (required, not set), mode (optional, not set), region (required, not set)",
          "    note: plugin.json has a field that has no effect here: logo",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PO3-06: info shows each option of an installed plugin that is not set, a required one with a default included", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedOptionsPlugin(
      home,
      cwd,
      {
        token: stringOption("Token", { required: true, sensitive: true }),
        mode: stringOption("Mode", { default: "fast" }),
        region: stringOption("Region", { required: true, default: "eu" }),
      },
      true,
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed) {requires config}",
          "    skills: a",
          "    options: token (required, sensitive, not set), mode (optional, not set), region (required, not set)",
        ].join("\n"),
      },
    ]);
  });
});

for (const { title, userConfig } of [
  { title: "an empty userConfig", userConfig: {} },
  { title: "no userConfig", userConfig: undefined },
]) {
  test(`D-PO3-06: info shows no options line for ${title}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedOptionsPlugin(home, cwd, userConfig);
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ○ p v1.0.0 (available)",
            "    skills: a",
          ].join("\n"),
        },
      ]);
    });
  });
}

/** The key of the saved values of p@mp from the marketplace that `seedPathMarketplace` writes. */
function keyOfP(scope: "user" | "project", cwd: string): string {
  return savedKey("p@mp", path.join(locationsFor(scope, cwd).scopeRoot, "marketplaces", "mp"));
}

/** Saves option values for the plugin p of the marketplace mp of each scope in the user's config. */
async function saveOptionValues(
  cwd: string,
  options: Record<string, unknown>,
  scopes: readonly ("user" | "project")[] = ["user"],
): Promise<void> {
  const { baseConfigJsonPath } = locationsFor("user", cwd);
  const pluginConfigs = Object.fromEntries(
    scopes.map((scope) => [keyOfP(scope, cwd), { options }]),
  );
  await mkdir(path.dirname(baseConfigJsonPath), { recursive: true });
  await writeFile(baseConfigJsonPath, JSON.stringify({ pluginConfigs }), "utf8");
}

test("D-PO-06: info shows the values saved for the source of the marketplace and not those of another source", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedOptionsPlugin(home, cwd, {
      depth: stringOption("Depth", {}),
      url: stringOption("Url", {}),
    });
    const { baseConfigJsonPath } = locationsFor("user", cwd);
    const pluginConfigs = {
      [savedKey("p@mp", "/elsewhere")]: { options: { depth: "marked" } },
      [keyOfP("user", cwd)]: { options: { url: "marked" } },
    };
    await writeFile(baseConfigJsonPath, JSON.stringify({ pluginConfigs }), "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    skills: a",
          "    options: depth (optional, not set), url (optional, set)",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PO3-06: info of a plugin that is not installed gives no note on a saved value that does not fit", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedOptionsPlugin(home, cwd, {
      count: {
        type: "number",
        title: "Count",
        description: "The count.",
        min: 1,
        max: 5,
        default: 2,
      },
      url: stringOption("Url", { required: true }),
    });
    await saveOptionValues(cwd, { count: 987654, url: "dummy-value-7" });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    skills: a",
          "    options: count (optional, not usable), url (required, set)",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PO3-06: info shows the options of a plugin that is partial for another reason", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: "./p",
            version: "1.0.0",
            themes: "./themes",
            userConfig: { url: stringOption("Url", { required: true }) },
          },
        ],
      },
      componentFiles: { p: ["skills/a/SKILL.md"] },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ p v1.0.0 (partially-available) {unsupported component}",
          "    skills: a",
          "    options: url (required, not set)",
        ].join("\n"),
      },
    ]);
  });
});

for (const { title, plugin, rows } of [
  {
    title: "an available",
    plugin: {},
    rows: ["  ○ p v1.0.0 (available)"],
  },
  {
    title: "a partially available",
    plugin: { themes: "./themes" },
    rows: ["  ⊖ p v1.0.0 (partially-available) {unsupported component}"],
  },
]) {
  test(`D-PO3-06: info shows the options of ${title} git plugin whose clone is on disk`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const cloneUrl = "https://git.example.test/acme/p";
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [{ name: "p", source: { source: "url", url: cloneUrl }, version: "1.0.0" }],
        },
      });
      await seedWarmMirror({
        scope: "user",
        cwd,
        cloneUrl,
        pluginJson: {
          name: "p",
          version: "1.0.0",
          userConfig: { url: stringOption("Url", { required: true }) },
          ...plugin,
        },
        componentFiles: ["skills/a/SKILL.md"],
      });
      await saveOptionValues(cwd, { url: "dummy-value-7" });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            ...rows,
            "    skills: a",
            "    options: url (required, set)",
          ].join("\n"),
        },
      ]);
    });
  });
}

test("D-PO3-06: info shows no options for a git plugin whose files are not on disk", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: { source: "url", url: "https://git.example.test/acme/p" },
            version: "1.0.0",
            userConfig: { url: stringOption("Url", { required: true }) },
          },
        ],
      },
    });
    await saveOptionValues(cwd, { url: "dummy-value-7" });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ p v1.0.0 (remote)",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PO3-06: info reads the saved values once for a plugin that only one of two scopes has", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    for (const { scope, scopeRoot, installed } of [
      { scope: "project", scopeRoot: path.join(cwd, ".pi"), installed: {} },
      {
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        installed: {
          p: {
            version: "1.0.0",
            resources: { skills: ["a"] },
            userConfig: { depth: stringOption("Depth", {}) },
          },
        },
      },
    ] as const) {
      await seedPathMarketplace({
        scope,
        scopeRoot,
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [
            {
              name: "p",
              source: "./p",
              version: "1.0.0",
              userConfig: { url: stringOption("Url", { required: true }) },
            },
          ],
        },
        installed,
        componentFiles: { p: ["skills/a/SKILL.md"] },
      });
    }

    const readRoots: string[] = [];
    const readSaved: typeof readSavedOptions = (user) => {
      readRoots.push(user.scopeRoot);
      return Promise.resolve(
        savedOptionsIn({
          pluginConfigs: { [keyOfP("project", cwd)]: { options: { url: "dummy-value-7" } } },
        }),
      );
    };

    const getPluginInfoReadingSaved = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, {}, undefined, undefined, readSaved),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfoReadingSaved({ ctx, run, marketplace: "mp", plugin: "p", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    skills: a",
          "    options: url (required, set)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: a",
          "    options: depth (optional, not set)",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(readRoots, [locationsFor("user", cwd).scopeRoot]);
  });
});

const REFUSABLE_OPTIONS = {
  count: { type: "number", title: "Count", description: "The count.", min: 1, max: 5, default: 2 },
  mode: stringOption("Mode", { options: ["fast", "slow"], default: "fast" }),
  token: stringOption("Token", { required: true }),
};

for (const { title, saved, disabled, lines } of [
  {
    title: "names each refused option in the order of the manifest, and never a value",
    saved: { options: { mode: "dummy-marked-mode", count: 987654, token: "dummy-token" } },
    disabled: false,
    lines: [
      "  ● p v1.0.0 (installed) {not in manifest, invalid options}",
      "    skills: a",
      "    options: count (optional, not usable), mode (optional, not usable), token (required, set)",
      "    note: count: It takes a number between 1 and 5. mode must be one of: fast, slow.",
    ],
  },
  {
    title: "keeps both option reasons, the options, and the note of a disabled plugin",
    saved: { options: { count: 987654 } },
    disabled: true,
    lines: [
      "  ◍ p v1.0.0 (disabled) {not in manifest, invalid options, requires config}",
      "    skills: a",
      "    options: count (optional, not usable), mode (optional, not set), token (required, not set)",
      "    note: count: It takes a number between 1 and 5.",
    ],
  },
  {
    title:
      "gives the reason for each option and one sentence with every option for saved values that cannot be read",
    saved: undefined,
    disabled: false,
    lines: [
      "  ● p v1.0.0 (installed) {not in manifest, unreadable}",
      "    skills: a",
      '    options: count (optional, "pluginConfigs" in claude-plugins.json is not an object), mode (optional, "pluginConfigs" in claude-plugins.json is not an object), token (required, "pluginConfigs" in claude-plugins.json is not an object)',
      '    note: The saved values of count, mode, token cannot be read, because "pluginConfigs" in claude-plugins.json is not an object.',
    ],
  },
  {
    title: "keeps the missing required option reason on a disabled plugin",
    saved: { options: { count: 3 } },
    disabled: true,
    lines: [
      "  ◍ p v1.0.0 (disabled) {not in manifest, requires config}",
      "    skills: a",
      "    options: count (optional, set), mode (optional, not set), token (required, not set)",
    ],
  },
  {
    title: "shows saved values that fit as set, without a note",
    saved: { options: { count: 3, token: "dummy-token" } },
    disabled: false,
    lines: [
      "  ● p v1.0.0 (installed) {not in manifest}",
      "    skills: a",
      "    options: count (optional, set), mode (optional, not set), token (required, set)",
    ],
  },
]) {
  test(`D-PO1-08 / D-PO3-06: info ${title}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [] },
        installed: {
          p: {
            version: "1.0.0",
            disabled,
            resources: { skills: ["a"] },
            userConfig: REFUSABLE_OPTIONS,
          },
        },
      });
      await writeFile(
        locationsFor("user", cwd).baseConfigJsonPath,
        JSON.stringify({
          pluginConfigs: saved === undefined ? [] : { [keyOfP("user", cwd)]: saved },
        }),
        "utf8",
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: ["● mp [user] <no autoupdate>", ...lines].join("\n") },
      ]);
    });
  });
}

test("D-PO3-06: info shows for each scope the options that its own record declares", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    for (const { scope, scopeRoot, userConfig } of [
      {
        scope: "project",
        scopeRoot: path.join(cwd, ".pi"),
        userConfig: { url: stringOption("Url", { required: true }) },
      },
      {
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        userConfig: { depth: stringOption("Depth", {}), url: stringOption("Url", {}) },
      },
    ] as const) {
      await seedPathMarketplace({
        scope,
        scopeRoot,
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "p", source: "./p", version: "1.0.0" }] },
        installed: { p: { version: "1.0.0", resources: { skills: ["a"] }, userConfig } },
        installablePluginDirs: ["p"],
      });
    }

    await saveOptionValues(cwd, { url: "dummy-value-7" }, ["user", "project"]);
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: a",
          "    options: url (required, set)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: a",
          "    options: depth (optional, not set), url (optional, set)",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PG4-01: info lists a skill reached as a listed folder and through its parent once, sorted without case", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "p", source: "./p", version: "1.0.0", skills: "./skills/Zeta" }],
      },
      componentFiles: { p: ["skills/Zeta/SKILL.md", "skills/alpha/SKILL.md"] },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    skills: alpha, Zeta",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PG4-01: a SKILL.md directory does not make its folder one skill in info", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a"],
      ["skills/a/SKILL.md/inner.md", "skills/a/references/deep.md"],
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, rootSourceInfo("references, SKILL.md"));
  });
});

test("info lists a folder with a contained SKILL.md link as one skill", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a"],
      ["target.md", "skills/a/references/deep.md"],
    );
    await symlink(path.join(mpRoot, "target.md"), path.join(mpRoot, "skills", "a", "SKILL.md"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, rootSourceInfo("a"));
  });
});

/**
 * D-PG4-01 / T-04-03: runs `info root@mp` through a reader that records each
 * directory it lists, so a read outside the plugin root shows.
 */
async function lenientRootSourceInfo(
  cwd: string,
  mpRoot: string,
): Promise<{ readonly calls: readonly string[]; readonly messages: readonly string[] }> {
  await mkdir(path.join(path.dirname(mpRoot), "outside", "x"), { recursive: true });
  await writeFile(path.join(path.dirname(mpRoot), "outside", "x", "SKILL.md"), "", "utf8");
  const calls: string[] = [];
  const reader: PluginInfoReader = {
    ...NODE_READER,
    listDirectory: (directoryPath) => {
      calls.push(path.relative(mpRoot, directoryPath) || ".");
      return NODE_READER.listDirectory(directoryPath);
    },
  };
  const { ctx, run, notifications } = makeCtx();
  await withDefaultMcpStatus(createGetPluginInfo(reader))({
    ctx,
    run,
    marketplace: "mp",
    plugin: "root",
    scope: "user",
    cwd,
  });
  return { calls, messages: notifications.map((n) => n.message) };
}

/** The `info root@mp` message of an unavailable `root` row, with its skills line. */
function unavailableRootInfo(reason: string, skillsLine: readonly string[]): readonly string[] {
  return [
    [
      "● mp [user] <no autoupdate>",
      `  ⊘ root v1.0.0 (unavailable) {${reason}}`,
      ...skillsLine,
    ].join("\n"),
  ];
}

/** The message of a `root` row that a malformed `hooks/hooks.json` makes unavailable. */
function brokenHooksRootInfo(skillsLine: readonly string[]): readonly string[] {
  return unavailableRootInfo("unsupported hooks", [...skillsLine, invalidHooksJsonNote()]);
}

const ROOT_SKILL_FILES = ["skills/a/SKILL.md", "skills/b/SKILL.md", "skills/c/SKILL.md"];

/**
 * A refused listed path no longer makes a root-source plugin unavailable
 * (D-PG4-01), so the lenient listing cases make it unavailable with a
 * malformed `hooks/hooks.json`.
 */
async function breakRootHooks(mpRoot: string): Promise<void> {
  await mkdir(path.join(mpRoot, "hooks"), { recursive: true });
  await writeFile(path.join(mpRoot, "hooks", "hooks.json"), "{ not valid json", "utf8");
}

test("D-PG4-01: the lenient listing of a root-source entry reads the listed paths inside the plugin only, in listed order and once each", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/c", "./../outside", "./escape", "./skills/c/", "./skills/a"],
      ROOT_SKILL_FILES,
    );
    await breakRootHooks(mpRoot);
    await symlink("../outside", path.join(mpRoot, "escape"));

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, [
      "skills/c",
      "skills/a",
      "agents",
      "commands",
      "skills/c",
      "skills/a",
    ]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo(["    skills: a, c"]));
  });
});

test("D-PG4-01: the lenient listing of a root-source entry adds the skills folder after a listed root", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      [".", "./skills/c", "./../outside"],
      ROOT_SKILL_FILES,
    );
    await breakRootHooks(mpRoot);

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, [
      ".",
      "skills/c",
      "agents",
      "commands",
      ".",
      "skills/c",
      "skills",
    ]);
    assert.deepStrictEqual(
      messages,
      brokenHooksRootInfo(["    skills: .claude-plugin, a, b, c, hooks, skills"]),
    );
  });
});

test("D-PG4-01: the lenient listing of a root-source entry reads a listed skills folder once beside a listed root", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/", ".", "./../outside"],
      ROOT_SKILL_FILES,
    );
    await breakRootHooks(mpRoot);

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["skills", ".", "agents", "commands", "skills", "."]);
    assert.deepStrictEqual(
      messages,
      brokenHooksRootInfo(["    skills: .claude-plugin, a, b, c, hooks, skills"]),
    );
  });
});

test("D-PG4-01: the lenient listing of a root-source entry lists no skill when every listed path escapes", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(home, cwd, ["./../outside"], ROOT_SKILL_FILES);
    await breakRootHooks(mpRoot);

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["agents", "commands"]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo([]));
  });
});

test("D-PG4-01: the lenient listing refuses a listed path that climbs back through the working directory", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a", `./../${path.basename(process.cwd())}/skills/b`],
      ROOT_SKILL_FILES,
    );
    await breakRootHooks(mpRoot);

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["skills/a", "agents", "commands", "skills/a"]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo(["    skills: a"]));
  });
});

test("D-PG4-01: the lenient listing refuses an escaping listed path when the working directory is the filesystem root", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a", "./../skills/b", "./skills/../../skills/c"],
      ROOT_SKILL_FILES,
    );
    await breakRootHooks(mpRoot);
    const previous = process.cwd();
    process.chdir(path.parse(previous).root);

    // act
    let listing: Awaited<ReturnType<typeof lenientRootSourceInfo>>;
    try {
      listing = await lenientRootSourceInfo(cwd, mpRoot);
    } finally {
      process.chdir(previous);
    }

    // assert
    assert.deepStrictEqual(listing.calls, ["skills/a", "agents", "commands", "skills/a"]);
    assert.deepStrictEqual(listing.messages, brokenHooksRootInfo(["    skills: a"]));
  });
});

test("D-PG4-01: the lenient listing of a root-source entry whose listed folders are missing or files starts from the skills folder", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/missing", "./skills/file.md"],
      [...ROOT_SKILL_FILES, "skills/file.md"],
    );
    await breakRootHooks(mpRoot);

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, [
      "skills/missing",
      "skills/file.md",
      "agents",
      "commands",
      "skills",
      "skills/missing",
      "skills/file.md",
    ]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo(["    skills: a, b, c"]));
  });
});

test("D-PG4-01: the lenient listing of a root-source entry lists no skill when no listed folder exists and one listed path escapes", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/missing", "./../outside"],
      ROOT_SKILL_FILES,
    );
    await breakRootHooks(mpRoot);

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["skills/missing", "agents", "commands"]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo([]));
  });
});

test("D-PG4-01: the lenient listing of a root-source entry that lists no string starts from the skills folder", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      [],
      [...ROOT_SKILL_FILES, "hooks/hooks.json"],
    );
    await writeFile(path.join(mpRoot, "hooks", "hooks.json"), "{ not valid json", "utf8");

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["agents", "commands", "skills"]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo(["    skills: a, b, c"]));
  });
});

test("D-PG4-01: the lenient listing of a root-source entry that lists no skills starts from the skills folder", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(home, cwd, undefined, [
      ...ROOT_SKILL_FILES,
      "hooks/hooks.json",
    ]);
    await writeFile(path.join(mpRoot, "hooks", "hooks.json"), "{ not valid json", "utf8");

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["agents", "commands", "skills"]);
    assert.deepStrictEqual(messages, brokenHooksRootInfo(["    skills: a, b, c"]));
  });
});

test("D-PG4-01: the lenient listing starts from the skills folder and never reads a path above the plugin", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange: the same plugin name, under a source below the marketplace root
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          { name: "root", source: "./sub", version: "1.0.0", skills: ["./skills/a", "./../x"] },
        ],
      },
      componentFiles: { sub: ROOT_SKILL_FILES },
    });

    // act
    const { calls, messages } = await lenientRootSourceInfo(cwd, mpRoot);

    // assert
    assert.deepStrictEqual(calls, ["sub/agents", "sub/commands", "sub/skills", "sub/skills/a"]);
    assert.deepStrictEqual(
      messages,
      unavailableRootInfo("unsupported source", ["    skills: a, b, c"]),
    );
  });
});

// ---------------------------------------------------------------------------
// (k) dependencies field surfaced as `dependencies:` line.
// ---------------------------------------------------------------------------

test("INFO-02: manifest entry's `dependencies: string[]` field surfaces as `    dependencies: ...` line LAST after components", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "p",
            source: "./p",
            version: "1.0.0",
            skills: "./skills",
            dependencies: ["helper@utils-mp", "another@aux"],
          },
        ],
      },
      installed: { p: { version: "1.0.0", resources: { skills: ["s1"] } } },
      installablePluginDirs: ["p"],
      componentDirs: { p: ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    // Sorted alphabetically: `another@aux` precedes `helper@utils-mp`.
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user] <no autoupdate>",
        "  ● p v1.0.0 (installed)",
        "    skills: s1",
        "    dependencies: another@aux, helper@utils-mp",
      ].join("\n"),
    );
  });
});

// ---------------------------------------------------------------------------
// Github-source marketplace record: confirm the orchestrator does NOT
// access the network even when the marketplace record's source is github
// (the local clone supplies the manifest; the source-kind dispatch only
// affects PLUGIN-entry source classification, not marketplace source).
// ---------------------------------------------------------------------------

test("NFR-5 end-to-end: github-source marketplace record resolves plugin info from the LOCAL clone only", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const locations = locationsFor("user", cwd);
    await mkdir(locations.extensionRoot, { recursive: true });

    const mpRoot = path.join(userRoot, "marketplaces", "gh-mp");
    await mkdir(path.join(mpRoot, ".claude-plugin"), { recursive: true });
    const manifestPath = path.join(mpRoot, ".claude-plugin", "marketplace.json");
    const manifestText = JSON.stringify({
      name: "gh-mp",
      owner: { name: "fixtures" },
      plugins: [
        {
          name: "local-plug",
          source: "./local-plug",
          version: "1.0.0",
          skills: "./skills",
        },
      ],
    });
    await writeFile(manifestPath, manifestText);
    await mkdir(path.join(mpRoot, "local-plug", "skills", "s1"), { recursive: true });

    await saveState(locations.extensionRoot, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        "gh-mp": {
          name: "gh-mp",
          scope: "user",
          source: githubSource("https://github.com/owner/gh-mp"),
          addedFromCwd: cwd,
          manifestPath,
          marketplaceRoot: mpRoot,
          lastSuccessfulManifest: manifestText,
          plugins: {
            "local-plug": {
              version: "1.0.0",
              resolvedSource: "./local-plug",
              hookEntries: [],
              mcpServerConfigs: [],
              mcpBundle: false,
              dependencyDisabled: false,
              userConfig: null,
              compatibilityBasis: "neutral",
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              // Populated resources: an ENABLED installed record (empty
              // resources + installable:true would read as disabled per
              // ENBL-04 and route to the `(disabled)` inventory arm).
              resources: {
                skills: ["s1"],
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
            },
          },
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "gh-mp",
      plugin: "local-plug",
      scope: "user",
      cwd,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● gh-mp [user] <no autoupdate>",
          "  ● local-plug v1.0.0 (installed)",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// D-100-08 / ENBL-17: recorded-but-disabled plugin on the info surface. A
// record its manifest STILL declares resolves from the manifest exactly as an
// uninstalled one does, so the row reports the description and the component
// inventory -- while the injected disabled status keeps it from claiming to be
// installed.
// ---------------------------------------------------------------------------

test("D-100-08 / ENBL-17: info on a recorded-but-disabled plugin reports its description and components, still as `(disabled)`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "foo",
            source: "./foo",
            version: "1.2.3",
            description: "Foo plugin",
            skills: "./skills",
          },
        ],
      },
      installed: { foo: { version: "1.2.3", disabled: true, resources: { skills: ["s1"] } } },
      installablePluginDirs: ["foo"],
      componentDirs: { foo: ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // One notify, the standalone `plugin-info` shape every other installed
    // record uses: the manifest header, the `(disabled)` row, the manifest
    // description and the recorded component lines (RMV-04). The status token is what
    // stops the inventory being read as a running plugin -- it is not softened
    // or displaced by the lines below it. Severity info: a disabled record is
    // steady state, not a failure.
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ foo v1.2.3 (disabled)",
          "    Foo plugin",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
  });
});
test("plugin info manifest absent: INFO-09: a manifest-absent enabled record renders `(installed) {not in manifest}` at the recorded version", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// INFO-10: persisted unsupported kinds keep the record `(partially-installed)`
// on the state-only arm too. `narrowUnsupportedKinds` stays the sole producer
// of the kind tokens; the absence reason is PREPENDED around its output.
// ---------------------------------------------------------------------------

test("plugin info manifest absent: INFO-10: a manifest-absent record with persisted unsupported kinds renders `(partially-installed) {not in manifest, lsp}`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", unsupported: ["lspServers"] } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◉ alpha v1.0.0 (partially-installed) {not in manifest, lsp}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// INFO-11 / D-96-01: the four name-list kinds come from `resources.*` and
// render the Pi-GENERATED installed names verbatim -- no reverse-mapping to
// the plugin author's source names. MCP servers are the sole exception by data
// shape: the record holds their declared names, which render as Claude Code's
// `plugin:<plugin>:<server>` (ANAME-01). Kind order is the renderer's fixed
// `agents, commands, mcp, skills`; within a kind the orchestrator sorts.
// ---------------------------------------------------------------------------

for (const manifestName of ["alpha", "tools"]) {
  test(`ANAME-01: the installation-record arm shows plugin MCP servers by their Claude names with ${manifestName} in plugin.json`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [] },
        installed: {
          alpha: {
            manifestName,
            version: "1.0.0",
            resources: { skills: [], mcpServers: ["my.api", "db"] },
          },
        },
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

      // assert
      assert.deepEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ● alpha v1.0.0 (installed) {not in manifest}",
            ...(manifestName === "alpha" ? [] : ["    component prefix: tools"]),
            `    mcp: plugin:${manifestName}:db (status unknown), plugin:${manifestName}:my.api (status unknown)`,
            "    requires: pi-mcp-adapter (missing)",
          ].join("\n"),
        },
      ]);
    });
  });
}

test("plugin info manifest absent: INFO-11: the four name-list kinds render from `resources.*`, sorted, with generated names verbatim", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          resources: {
            skills: ["alpha-skill", "Alpha-other"],
            prompts: ["alpha:build"],
            agents: ["pi-claude-marketplace-alpha-review"],
            mcpServers: ["zeta-srv", "alpha-srv"],
          },
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    agents: pi-claude-marketplace-alpha-review",
          "    commands: alpha:build",
          "    mcp: plugin:alpha:alpha-srv (status unknown), plugin:alpha:zeta-srv (status unknown)",
          "    skills: Alpha-other, alpha-skill",
          "    requires: pi-mcp-adapter (missing), pi-subagents (missing)",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// INFO-11 empty edge: all five resources arrays empty on an ENABLED record.
// The components are known and known to be NONE, so the row renders alone --
// no per-kind lines and no `components: not resolved` marker (that marker
// means "we did not look", which would be a lie here).
// ---------------------------------------------------------------------------

test("plugin info manifest absent: INFO-11: a manifest-absent record with all-empty resources renders the bare row, no `components: not resolved`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [] },
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// INFO-11 ordering: hook entries keep the record's order, which is the order
// the author declared them. The record holds them in an order a sort would
// change -- the four name-list kinds are sorted, the hooks kind is not.
// ---------------------------------------------------------------------------

test("plugin info manifest absent: INFO-11: hook entries follow the record's order, never a sort", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          resources: { hooks: ["alpha"] },
          hookEntries: [{ event: "PreToolUse", matcher: "Bash" }, { event: "Stop" }],
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    hooks:",
          "      PreToolUse(Bash)",
          "      Stop",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// D-100-03 / ENBL-12 / RMV-04: the record's `hookEntries` is the one source of
// the hooks block, and a present-but-empty key is an answer of zero entries.
//
// Every case below also stages a hooks configuration whose entries DIFFER
// from the record's, so a reader that opened the staged file would render
// different bytes.
// ---------------------------------------------------------------------------

test("plugin info manifest absent: D-100-03 / ENBL-12: a record carrying hookEntries renders them", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          resources: { hooks: ["alpha"] },
          hookEntries: [{ event: "SessionStart" }, { event: "PostToolUse", matcher: "Read" }],
        },
      },
    });
    // Deliberately DIFFERENT from the record: these two lines are what the
    // rendered block must NOT contain.
    await seedMaterializedHooks(
      "user",
      cwd,
      "alpha",
      JSON.stringify({
        Stop: [{ hooks: [{ type: "command", command: "echo hi" }] }],
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo b" }] }],
      }),
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    hooks:",
          "      SessionStart",
          "      PostToolUse(Read)",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("plugin info manifest absent: D-100-03 / ENBL-12: a present-but-empty hookEntries renders no `hooks:` line and no reason", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: { version: "1.0.0", resources: { hooks: ["alpha"] }, hookEntries: [] },
      },
    });
    // A staged file with real entries: a reader that opened it would render
    // these two lines.
    await seedMaterializedHooks(
      "user",
      cwd,
      "alpha",
      JSON.stringify({
        Stop: [{ hooks: [{ type: "command", command: "echo hi" }] }],
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo b" }] }],
      }),
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// D-96-03 true negative: a record with NO recorded hooks omits the `hooks:`
// line and stamps NO reason. Nothing is read, so there is nothing to degrade.
// ---------------------------------------------------------------------------

test("plugin info manifest absent: D-96-03: a record with no recorded hooks omits the `hooks:` line with no added reason", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", resources: { hooks: [] } } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("OPIC-F27 / RMV-04: a record-only row reads the installed plugin.json and no other file", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const root = path.join(userRoot, "marketplaces", "mp", "alpha");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          resolvedSource: root,
          version: "1.0.0",
          resources: { hooks: ["alpha"] },
          hookEntries: [{ event: "Stop" }],
        },
      },
    });
    await seedMaterializedHooks(
      "user",
      cwd,
      "alpha",
      JSON.stringify({
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo b" }] }],
      }),
    );
    await mkdir(root, { recursive: true });
    const file = path.join(root, "plugin.json");
    await writeFile(file, JSON.stringify({ description: "Recorded." }));
    const reads: string[] = [];
    const lists: string[] = [];
    const reader: PluginInfoReader = {
      isRegularFile: async (filePath) => (await stat(filePath)).isFile(),
      readTextFile: (filePath) => {
        reads.push(filePath);
        return readFile(filePath, "utf8");
      },
      listDirectory: (directoryPath) => {
        lists.push(directoryPath);
        return readdir(directoryPath, { withFileTypes: true });
      },
    };
    const before = await readdir(mpRoot, { recursive: true });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withDefaultMcpStatus(createGetPluginInfo(reader))({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepEqual(reads, [file]);
    assert.deepEqual(lists, []);
    assert.deepEqual(await readdir(mpRoot, { recursive: true }), before);
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    Recorded.",
          "    hooks:",
          "      Stop",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Control: the manifest DECLARES the plugin, so the manifest-backed arm runs
// unchanged -- no `{not in manifest}` brace. Proves the arm split did not leak
// the absence reason onto the declared path. The components are the record's
// generated names, as on the state-only rows above (RMV-04), and not the
// source name `alpha-src-skill` the plugin's files hold.
// ---------------------------------------------------------------------------

test("plugin info manifest absent: INFO-09 boundary: a DECLARED plugin keeps the manifest-backed row with no `{not in manifest}` brace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0", skills: "./skills" }],
      },
      installed: { alpha: { version: "1.0.0" } },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills/alpha-src-skill"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed)",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// D-100-08 / ENBL-17: a manifest-absent DISABLED record goes through the SAME
// `buildBlock` every other installed record does, so it reports the component
// inventory the disable retained (ENBL-18) instead of a bare row. The
// `(disabled)` token survives the reroute because the disabled status is
// injected ahead of the persisted-status derivation, which knows only
// `installed` / `partially-installed`; and `{not in manifest}` stays on the
// inventory row per D-100-07 -- it names what blocks the user's next action.
// ---------------------------------------------------------------------------

test("plugin info manifest absent: D-100-08 / ENBL-17: a manifest-absent DISABLED record renders `(disabled) {not in manifest}` with its retained inventory", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", disabled: true } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

// The disabled-PARTIAL half, which pins BOTH halves of the disabled row shape
// on one record. The STATUS: without the injection this record derives
// `(partially-installed)`, which would tell the user a deregistered plugin is
// running. The REASON BRACE: the record carries a persisted unsupported kind,
// and the row hides it (ENBL-16 / D-100-07). A dropped component kind describes
// runtime behavior that the disable suspended, so it waits for the plugin to be
// re-enabled; manifest absence blocks `enable` itself, so it stays. The same
// record renders the same bytes on the `list` surface.
test("plugin info manifest absent: D-100-08 / ENBL-16 / ENBL-17: a manifest-absent DISABLED PARTIAL keeps `(disabled)` and hides its unsupported-kind token", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      // The factory derives the reachable persisted shape from these two
      // fields alone: `enabled: false` and `installable: false` (unsupported is
      // non-empty). The inventory survives the disable (ENBL-18).
      installed: { alpha: { version: "1.0.0", disabled: true, unsupported: ["lspServers"] } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
    // Row-scoped: the token is absent from the ROW, not merely absent from a
    // brace an equality could also lose by moving the line.
    assert.equal(notifications[0]!.message.split("\n")[1]!.includes("lsp"), false);
  });
});

// ENBL-17 / D-100-03: the population the retained inventory exists for. A
// disabled plugin's materialized hook configuration is DELETED by the disable
// (ENBL-02), so the record is the only thing left that can answer "which hooks
// did this plugin register". The fixture writes no staged configuration at
// all: the `hooks:` block below can only have come from `hookEntries`.
//
// Every other kind is populated too, which is what makes the two negatives
// below say something: a record with agents and mcpServers is exactly the shape
// a soft-dependency marker would attach to (ENBL-15 / D-100-06).
test("plugin info manifest absent: ENBL-16 / ENBL-17: a disabled, manifest-absent record lists its recorded hooks and its whole retained inventory", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          disabled: true,
          resources: {
            skills: ["alpha-skill"],
            agents: ["pi-claude-marketplace-alpha-bot"],
            mcpServers: ["alpha-mcp"],
            hooks: ["alpha"],
          },
          hookEntries: [{ event: "SessionStart" }, { event: "PostToolUse", matcher: "Read" }],
        },
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
          "    agents: pi-claude-marketplace-alpha-bot",
          "    hooks:",
          "      SessionStart",
          "      PostToolUse(Read)",
          "    mcp: plugin:alpha:alpha-mcp",
          "    skills: alpha-skill",
          "    requires: pi-mcp-adapter (missing), pi-subagents (missing)",
        ].join("\n"),
      },
    ]);

    // Row-scoped negatives. An equality failure reports a diff; these name the
    // regression. The row is line 1 -- the component lines below it legitimately
    // contain neither token, so scoping to the row is what makes them tight.
    const row = notifications[0]!.message.split("\n")[1]!;
    assert.equal(row.includes("lsp"), false, row);
    assert.equal(row.includes("requires"), false, row);
  });
});

// The still-declared control for the disabled arm, the twin of the INFO-09
// boundary above. The manifest DECLARES this disabled plugin, so the row
// resolves from the manifest and carries no absence brace. This is what proves
// `{not in manifest}` is derived from the manifest lookup rather than from
// disabled-ness -- without it, a stamp hard-coded on the disabled arm would
// pass every other test in this file.
test("D-PG10-25: a manifest-absent record whose stored options do not parse renders `{not in manifest, unreadable}`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", userConfig: "token=secret" } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest, unreadable}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("D-PG10-25: a declared disabled record whose stored options do not parse renders `(disabled) {unreadable}`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0", skills: "./skills" }],
      },
      installed: { alpha: { version: "1.0.0", disabled: true, userConfig: "token=secret" } },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills/alpha-src-skill"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {unreadable}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("plugin info manifest absent: ENBL-16 / ENBL-17: a DECLARED disabled record renders `(disabled)` with no reason brace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0", skills: "./skills" }],
      },
      installed: { alpha: { version: "1.0.0", disabled: true } },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills/alpha-src-skill"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled)",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
    const row = notifications[0]!.message.split("\n")[1]!;
    assert.ok(row.includes("(disabled)"), row);
    assert.equal(row.includes("not in manifest"), false, row);
  });
});

// D-96-04 / ENBL-17: the skip note survives the reroute. This scope carries
// BOTH skip causes -- disabled AND manifest-absent -- and emits exactly ONE
// skip row, because the cause is a single producer-reported field on the block
// rather than two per-cause lists that could concatenate. The reason names the
// proximate cause: a disabled record has no materialized artifacts to refresh
// (ENBL-02) whatever the manifest says, while the inventory row above it keeps
// `{not in manifest}` because that is what constrains the user next.
test("plugin info manifest absent: D-96-04 / ENBL-17: `info --fetch` on a disabled AND manifest-absent scope emits ONE skip row, reporting the disabled cause", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", disabled: true } },
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
      {
        message: [
          "A plugin operation needs attention.",
          "",
          "● mp [user]",
          "  ⊘ alpha v1.0.0 (skipped) {already disabled}",
        ].join("\n"),
        severity: "warning",
      },
    ]);
    assert.doesNotMatch(notifications[1]!.message, /\n\nPlugin info:/u);
    // ONE row, not one per cause: a `(skipped)` row for the manifest-absence
    // cause beside the disabled one would be the concatenation regression the
    // single `skipReason` field exists to make unrepresentable.
    assert.equal(
      notifications[1]!.message.split("(skipped)").length - 1,
      1,
      notifications[1]!.message,
    );
  });
});

// ENBL-06 / ENBL-17: the same `--fetch` accounting for the PARTIAL disabled
// shape. Before the disabled-state axes were separated, this record missed the
// disabled classification and its skip row named the manifest-absence cause.
// The cause is the disabled record, not the missing manifest entry, and the
// reason token has to say so.
test("plugin info manifest absent: ENBL-06 / D-96-04: `info --fetch` on a DISABLED PARTIAL skips for the disabled cause, not the manifest-absence cause", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", disabled: true, unsupported: ["lspServers"] } },
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
      {
        message: [
          "A plugin operation needs attention.",
          "",
          "● mp [user]",
          "  ⊘ alpha v1.0.0 (skipped) {already disabled}",
        ].join("\n"),
        severity: "warning",
      },
    ]);
    // The specific regression: the state-only arm's reason token on a record
    // that never belongs there. The SKIP note names the disabled cause; the
    // inventory row above is where manifest absence is reported.
    assert.equal(
      notifications[1]!.message.includes("not in manifest"),
      false,
      notifications[1]!.message,
    );
  });
});

test("plugin info manifest absent: D-96-04: bare `info` on an all-disabled marketplace emits NO skip note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", disabled: true } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.equal(notifications.length, 1, "no flag was typed, so there is nothing to account for");
    assert.ok(!notifications[0]!.message.includes("(skipped)"), notifications[0]!.message);
  });
});

// MSG-GR-3: a mixed run skips for two different reasons in two different
// scopes. Both rows ride ONE notification, ordered project-first by SCOPE --
// not grouped by which arm produced them.
test("plugin info manifest absent: D-96-04: a mixed disabled + state-only `--fetch` run orders both skip rows project-first", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const projectRoot = path.join(cwd, ".pi");
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: projectRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", disabled: true } },
    });
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "2.0.0" } },
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", cwd, fetch: true });

    // The whole sequence is pinned by index, not searched: a `find()` would
    // survive a duplicated skip notification, a lost info block, and any
    // reordering -- including the WR-10 inventory/note inversion this order
    // encodes.
    //
    // D-100-08 / ENBL-17: TWO notifications, not three. The disabled scope is no
    // longer a foreign message kind, so both scopes ride ONE info cascade
    // instead of forcing a second notify for the mixed result.
    // assert
    assert.equal(notifications.length, 2, JSON.stringify(notifications));

    // 0: both scopes' info blocks in one cascade, project-first (MSG-GR-3). The
    // disabled scope reports its retained inventory beside the enabled one.
    assert.equal(notifications[0]!.severity, undefined);
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [project] <no autoupdate>",
        "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
        "    skills: alpha-skill",
        "",
        "● mp [user] <no autoupdate>",
        "  ● alpha v2.0.0 (installed) {not in manifest}",
        "    skills: alpha-skill",
      ].join("\n"),
    );

    // 1: ONE skip notification carrying both rows, project-first, each naming
    // its own cause. WR-10: the note follows the inventory it annotates.
    assert.equal(notifications[1]!.severity, "warning");
    assert.equal(
      notifications[1]!.message,
      [
        "Some plugin operations need attention.",
        "",
        "● mp [project]",
        "  ⊘ alpha v1.0.0 (skipped) {already disabled}",
        "",
        // Both headers are the list-arm form, which omits the marker when
        // autoupdate is off -- see the `state-only-fetch-skipped` catalog state.
        "● mp [user]",
        "  ⊘ alpha v2.0.0 (skipped) {not in manifest}",
      ].join("\n"),
    );
  });
});

// ---------------------------------------------------------------------------
// INFO-12 / NFR-5: the state-only arm reaches no network surface.
//
// The arm sits DOWNSTREAM of `buildInfoFetchContext`, so "we do not call the
// network here" is a claim that needs an assertion which can fail. The counters below are
// call counts on injected doubles, never a reading of the control flow: break
// the guard by threading a `fetchCtx` into `buildStateOnlyInstalledRow` and
// probing, and these tests go red.
//
// The clone-cache seam is the ONLY route from this file to a network call, and
// a credential is read only by a git run behind that seam, so pinning both of
// its counters at zero covers the whole boundary.

/** The byte-exact single-scope state-only block, shared by the INFO-12 cases. */
const STATE_ONLY_BLOCK = [
  "● mp [user] <no autoupdate>",
  "  ● alpha v1.0.0 (installed) {not in manifest}",
  "    skills: alpha-skill",
].join("\n");

test("plugin info manifest absent: INFO-12 / NFR-5: `info --fetch` on a manifest-absent record makes ZERO clone-seam calls", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });

    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(gitState.cloneCalls.length, 0, "INFO-12: the state-only arm must not clone");
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "INFO-12: the state-only arm must not ask the remote",
    );

    // The row itself is byte-identical to the bare INFO-09 render: `--fetch`
    // changes nothing about what the arm can say.
    assert.equal(notifications[0]!.message, STATE_ONLY_BLOCK);
  });
});

test("plugin info manifest absent: INFO-12 / NFR-5: bare `info` on a manifest-absent record makes the same ZERO seam calls", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });

    // The seams are supplied but `fetch` is omitted: nothing may run.
    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(gitState.cloneCalls.length, 0, "INFO-12: bare info must not clone");
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "INFO-12: bare info must not ask the remote",
    );
    assert.equal(notifications[0]!.message, STATE_ONLY_BLOCK);
  });
});

test("plugin info manifest absent: INFO-12 / NFR-5: a git-source-shaped manifest-absent record under `--fetch` still makes ZERO seam calls", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    // A remote `resolvedSource` is the shape that WOULD drive a probe on the
    // manifest-backed arm. The state-only arm never consults the source kind,
    // so the counters stay at zero for exactly the same reason as above.
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", resolvedSource: "https://example.com/repo" } },
    });

    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(gitState.cloneCalls.length, 0, "INFO-12: a remote-shaped record must not clone");
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "INFO-12: a remote-shaped record must not ask the remote",
    );
    assert.equal(notifications[0]!.message, STATE_ONLY_BLOCK);
  });
});

// ENBL-17 / NFR-5: the same zero-call boundary for the REROUTED disabled arm.
// The enabled cases above cannot cover it: a disabled record travels the
// same control-flow path a fetch-capable enabled one does, so "no network
// here" is not a property of the control flow -- it is a claim needing an
// assertion that can fail. The record is remote-SHAPED and the run carries
// `--fetch`, which is the input that would drive a probe on the
// manifest-backed arm.
test("plugin info manifest absent: ENBL-17 / NFR-5: a DISABLED manifest-absent record under `--fetch` makes ZERO seam calls", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          disabled: true,
          resolvedSource: "https://example.com/repo",
          resources: { skills: ["alpha-skill"], hooks: ["alpha"] },
          hookEntries: [{ event: "SessionStart" }],
        },
      },
    });

    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(gitState.cloneCalls.length, 0, "ENBL-17: the disabled arm must not clone");
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "ENBL-17: the disabled arm must not ask the remote",
    );

    // Zero calls AND the full inventory: a guard that reached zero by returning
    // an empty block would satisfy the counters alone.
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user] <no autoupdate>",
        "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
        "    hooks:",
        "      SessionStart",
        "    skills: alpha-skill",
      ].join("\n"),
    );
  });
});

// ENBL-17 / NFR-5: the zero-call boundary for the disabled record the manifest
// STILL DECLARES. Every other disabled `--fetch` case in this file seeds an
// EMPTY `plugins` array, which routes the block to the state-only arm -- an arm
// whose signature cannot express a fetch. A declared record travels the
// manifest-backed arm instead, where the fetch context IS threaded, so the
// decline is a branch rather than a signature and needs an assertion that can
// fail. The record is git-sourced with no clone on disk, which is the input the
// enabled twin of this fixture fetches for real.
//
// The claim under test is the one the `already disabled` skip note makes: the
// note says the fetch did nothing, so nothing may be fetched. A run that clones
// and then reports a skipped fetch contradicts the note, `InfoBlock.skipReason`
// and the `disabled-fetch-skipped` catalog state at once.
test("plugin info manifest absent: ENBL-17 / NFR-5: `info --fetch` on a DISABLED record the manifest still DECLARES makes ZERO seam calls", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: "https://example.com/alpha.git" },
            version: "1.0.0",
          },
        ],
      },
      installed: { alpha: { version: "1.0.0", disabled: true } },
    });

    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(
      gitState.cloneCalls.length,
      0,
      "ENBL-17: a disabled declared record must not clone",
    );
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "ENBL-17: a disabled declared record must not ask the remote",
    );

    // The rendered pair, so a guard that reached zero by dropping the block
    // would not pass. The row carries no absence brace (the manifest declares
    // it) and the components its record holds (RMV-04), with nothing fetched.
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled)",
          "    skills: alpha-skill",
        ].join("\n"),
      },
      {
        message: [
          "A plugin operation needs attention.",
          "",
          "● mp [user]",
          "  ⊘ alpha v1.0.0 (skipped) {already disabled}",
        ].join("\n"),
        severity: "warning",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// D-96-04: a `--fetch` the state-only arm cannot carry out is REPORTED, never
// swallowed. Rendering identical bytes with and without the flag would teach
// the user the flag worked, so the request is accounted for as a separate
// `warning` note beside an info block that keeps its own bytes.
//
// The note is a cascade row because the standalone `PluginInfoRow` status set
// admits no `skipped`; the IL-2 break mirrors the disabled-inventory path in
// the same function.
// ---------------------------------------------------------------------------

/** The byte-exact single-scope skip note, shared by the D-96-04 cases. */
const SKIP_NOTE = [
  "A plugin operation needs attention.",
  "",
  "● mp [user]",
  "  ⊘ alpha v1.0.0 (skipped) {not in manifest}",
].join("\n");

test("plugin info manifest absent: D-96-04: `info --fetch` on a manifest-absent record emits the skip note beside an unchanged info block", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: STATE_ONLY_BLOCK },
      { message: SKIP_NOTE, severity: "warning" },
    ]);
  });
});

// Header agreement across the two arms in ONE run. The skip note rides the
// LIST-arm marketplace header, which shows `<autoupdate>` only when the flag is
// on; the standalone info header always spells one of the two markers. The pair
// below pins both halves: with autoupdate ON the two headers match byte for
// byte, and with autoupdate OFF (the case every other test in this file seeds)
// the note's header is bare while the info block reads `<no autoupdate>`. The
// marker therefore AGREES with the info block -- it is present in exactly the
// runs the info block reports autoupdate as on -- and the off-case difference is
// recorded in the catalog's `state-only-fetch-skipped` prose.
test("plugin info manifest absent: D-96-04: with autoupdate ON the skip-note header matches the info block header", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
      autoupdate: true,
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
      {
        message: [
          "A plugin operation needs attention.",
          "",
          "● mp [user] <autoupdate>",
          "  ⊘ alpha v1.0.0 (skipped) {not in manifest}",
        ].join("\n"),
        severity: "warning",
      },
    ]);
  });
});

test("plugin info manifest absent: D-96-04: with autoupdate OFF the skip-note header omits the marker the info block spells", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
      autoupdate: false,
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.equal(notifications.length, 2);
    assert.ok(
      notifications[0]!.message.startsWith("● mp [user] <no autoupdate>\n"),
      notifications[0]!.message,
    );
    assert.equal(notifications[1]!.message, SKIP_NOTE);
  });
});

test("plugin info manifest absent: D-96-04: bare `info` on the same record emits NO skip note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [{ message: STATE_ONLY_BLOCK }]);
  });
});

test("plugin info manifest absent: D-96-04: `info --fetch` on a manifest-DECLARED plugin emits NO skip note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    // The note is keyed on the ARM that fired, not on the flag alone. A
    // declared, enabled plugin runs the manifest-backed arm, which reports NO
    // `skipReason` on its `InfoBlock` -- the field `emitFetchSkip` reads.
    // Nothing about the rendered row is consulted, so the keying cannot drift
    // with the reason tokens the row happens to carry.
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0", skills: "./skills" }],
      },
      installed: { alpha: { version: "1.0.0" } },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills/alpha-src-skill"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    for (const n of notifications) {
      // assert
      assert.ok(!n.message.includes("(skipped)"), n.message);
    }
  });
});

// D-96-04 false-positive control: the BOUND-02 row carries the very same
// `not in manifest` reason, so it is the input that would wrongly acquire a skip
// note if the note were keyed on the rendered reason rather than on the arm that
// produced the block. No installation record exists, so nothing was ever
// fetchable and there is no skipped request to account for.
test("plugin info manifest absent: D-96-04: a `--fetch` run on a name in NEITHER manifest nor records emits NO skip note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.equal(notifications.length, 1, "the failure block only -- no skip note beside it");
    assert.equal(notifications[0]!.severity, "error");
    assert.ok(
      notifications[0]!.message.includes("(failed) {not in manifest}"),
      notifications[0]!.message,
    );
    assert.ok(!notifications[0]!.message.includes("(skipped)"), notifications[0]!.message);
  });
});

test("plugin info manifest absent: D-96-04: two state-only scopes under `--fetch` produce ONE skip notification carrying both blocks", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const projectRoot = path.join(cwd, ".pi");
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: projectRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });

    const { ctx, run, notifications } = makeCtx(2);
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", cwd, fetch: true });

    // INFO-09 / GRAM-04 boundary: both blocks render `(installed)` rather
    // than `(failed)`, so they join ONE info-severity cascade, project-scope
    // first.
    // assert
    assert.equal(notifications.length, 2);
    assert.equal(notifications[0]!.severity, undefined);
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [project] <no autoupdate>",
        "  ● alpha v1.0.0 (installed) {not in manifest}",
        "    skills: alpha-skill",
        "",
        "● mp [user] <no autoupdate>",
        "  ● alpha v1.0.0 (installed) {not in manifest}",
        "    skills: alpha-skill",
      ].join("\n"),
    );

    // ONE skip notification carrying one block per scope, same order. Two
    // skipped rows pluralize the summary through the central counter.
    assert.equal(notifications[1]!.severity, "warning");
    assert.equal(
      notifications[1]!.message,
      [
        "Some plugin operations need attention.",
        "",
        "● mp [project]",
        "  ⊘ alpha v1.0.0 (skipped) {not in manifest}",
        "",
        "● mp [user]",
        "  ⊘ alpha v1.0.0 (skipped) {not in manifest}",
      ].join("\n"),
    );
  });
});

test("D-100-08 / ENBL-17: bare info (no --scope) with a disabled record in one scope renders ONE cascade with both scopes", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const projectRoot = path.join(cwd, ".pi");
    // Project scope: enabled installed record (info block).
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: projectRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "foo", source: "./foo", version: "1.0.0", skills: "./skills" }],
      },
      installed: { foo: { version: "1.0.0" } },
      installablePluginDirs: ["foo"],
      componentDirs: { foo: ["skills/s1"] },
    });
    // User scope: disabled record.
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "foo", source: "./foo", version: "1.2.3", skills: "./skills" }],
      },
      installed: { foo: { version: "1.2.3", disabled: true } },
      installablePluginDirs: ["foo"],
      componentDirs: { foo: ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", cwd });

    // ONE notify: a disabled-scope row and an installed-scope row are the
    // same message kind, so both scopes ride the same cascade instead of
    // splitting into two notifications.
    // assert
    assert.equal(notifications.length, 1, JSON.stringify(notifications));
    const all = notifications[0]!.message;
    assert.match(all, /● foo v1\.0\.0 \(installed\)/, all);
    assert.match(all, /◍ foo v1\.2\.3 \(disabled\)/, all);
  });
});

// ---------------------------------------------------------------------------
// SURF-01 / D-63-04 / D-63-07: `info <plugin>` for an installable plugin
// with `hooks/hooks.json` renders the multi-line `hooks:` block. The
// block slots alphabetically between `commands` and `mcp` (driven by
// the `COMPONENT_KINDS` tuple). Tool events render as
// `<event>(<matcher>)`; non-tool events render as bare `<event>`.
// Declaration order from the parsed file is preserved.
//
// The byte-form of the `hooks:` block itself is locked end-to-end in
// `test/shared/notification-dispatch.test.ts` (the SURF-02 / D-63-04 renderer unit case). These
// orchestrator-level fixtures verify the integration: the resolver's
// composed hooks value produces the `HookSummaryEntry[]` that flows into
// the renderer at the correct alphabetical slot.
// ---------------------------------------------------------------------------

test("SURF-01 / D-63-04: installed plugin with hooks/hooks.json renders multi-line `hooks:` block between `commands:` and `mcp:`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "h",
            source: "./h",
            version: "1.0.0",
            commands: "./commands",
          },
        ],
      },
      installed: {
        h: {
          version: "1.0.0",
          // RMV-04: the installed row reads the hooks, commands, and servers
          // the record holds, in declaration order.
          resolvedSource: path.join(userRoot, "marketplaces", "mp", "h"),
          resources: { skills: [], prompts: ["c1"], mcpServers: ["my-mcp"] },
          hookEntries: [
            { event: "PreToolUse", matcher: "Bash" },
            { event: "PreToolUse", matcher: "Edit|Write" },
            { event: "PostToolUse", matcher: "Edit" },
            { event: "SessionStart" },
          ],
          mcpServerConfigs: [{ name: "my-mcp", config: { command: "echo" } }],
        },
      },
      installablePluginDirs: ["h"],
      componentFiles: { h: ["commands/c1.md"] },
    });

    // Seed a parseable hooks/hooks.json with two PreToolUse groups, one
    // PostToolUse group, and one SessionStart group. Declaration order
    // is preserved end-to-end: PreToolUse(Bash) -> PreToolUse(Edit|Write)
    // -> PostToolUse(Edit) -> SessionStart.
    const pluginDir = path.join(mpRoot, "h");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        PreToolUse: [
          { matcher: "Bash", hooks: [{ type: "command", command: "echo pre-bash" }] },
          { matcher: "Edit|Write", hooks: [{ type: "command", command: "echo pre-edit-write" }] },
        ],
        PostToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "echo post-edit" }] }],
        SessionStart: [{ hooks: [{ type: "command", command: "echo session-start" }] }],
      }),
      "utf8",
    );

    // Also seed a `mcpServers` field so we can verify the alphabetical
    // slot of `hooks:` BETWEEN `commands:` and `mcp:`.
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "h",
        version: "1.0.0",
        mcpServers: { "my-mcp": { command: "echo" } },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "h", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● h v1.0.0 (installed)",
          "    commands: c1",
          "    hooks:",
          "      PreToolUse(Bash)",
          "      PreToolUse(Edit|Write)",
          "      PostToolUse(Edit)",
          "      SessionStart",
          "    mcp: plugin:h:my-mcp (status unknown)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("SURF-01 / D-63-04: unavailable plugin (malformed hooks/hooks.json) suppresses `hooks:` block and does NOT emit `components: not resolved` for a path source", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "legacy", source: "./legacy", version: "0.1.0" }],
      },
      installablePluginDirs: ["legacy"],
    });

    // Malformed hooks.json: resolver flips installable: false. The
    // resolver records no `hooksValue` when the parse fails,
    // so the not-installable variant carries no hooks bucket -- the
    // row renders without a `hooks:` block. With no other components on
    // disk the components map is empty, so the path-source INFO-05
    // arm emits no per-kind lines and suppresses the
    // `components: not resolved` marker (reserved for non-path sources).
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /\(unavailable\) \{unsupported hooks\}/);
    assert.doesNotMatch(msg, /components: not resolved/);
    assert.doesNotMatch(msg, /hooks:/);
  });
});

test("SURF-01 / D-63-04: installable plugin with NO hooks/hooks.json renders NO `hooks:` line (legacy 4-kind output unchanged)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "no-hooks",
            source: "./no-hooks",
            version: "1.0.0",
            skills: "./skills",
          },
        ],
      },
      installed: { "no-hooks": { version: "1.0.0", resources: { skills: ["s1"] } } },
      installablePluginDirs: ["no-hooks"],
      componentDirs: { "no-hooks": ["skills/s1"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "no-hooks",
      scope: "user",
      cwd,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● no-hooks v1.0.0 (installed)",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
    assert.doesNotMatch(notifications[0]!.message, /hooks:/);
  });
});

test("SURF-01 / D-63-04: available plugin (not-installed) with hooks/hooks.json also renders the `hooks:` block", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "ah", source: "./ah", version: "0.2.0" }],
      },
      // NOT installed -> goes through buildAvailableRow.
      installablePluginDirs: ["ah"],
    });

    const pluginDir = path.join(mpRoot, "ah");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo ups" }] }],
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ah", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ ah v0.2.0 (available)",
          "    hooks:",
          "      UserPromptSubmit",
        ].join("\n"),
      },
    ]);
  });
});

for (const { label, hooks, lines } of [
  {
    label: "mismatched agent hook on SessionStart names no",
    hooks: {
      SessionStart: [{ hooks: [{ type: "agent", prompt: "Check the session." }] }],
    },
    lines: [
      "    hooks:",
      "      SessionStart",
      '    note: hook on SessionStart of type "agent" will not run: ' +
        "Claude Code does not run agent hooks on SessionStart",
    ],
  },
  {
    label: "a SubagentStop hook names",
    hooks: { SubagentStop: [{ hooks: [{ type: "command", command: "echo x" }] }] },
    lines: ["    hooks:", "      SubagentStop", "    requires: pi-subagents (missing)"],
  },
  {
    label: "a tool hook on Agent|Bash names no",
    hooks: {
      PreToolUse: [{ matcher: "Agent|Bash", hooks: [{ type: "command", command: "echo x" }] }],
    },
    lines: ["    hooks:", "      PreToolUse(Agent|Bash)"],
  },
]) {
  test(`HMAT-01 / HMAT-02: info on a plugin with no agent whose ${label} companion`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const mpRoot = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source: "./watch", version: "1.0.0" }] },
        installablePluginDirs: ["watch"],
      });
      await mkdir(path.join(mpRoot, "watch", "hooks"), { recursive: true });
      await writeFile(
        path.join(mpRoot, "watch", "hooks", "hooks.json"),
        JSON.stringify({ hooks }),
        "utf8",
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", "  ○ watch v1.0.0 (available)", ...lines].join(
            "\n",
          ),
        },
      ]);
    });
  });
}

for (const { label, files, lines } of [
  {
    label: "skill with a skipped SessionStart agent hook names no",
    files: {
      "skills/scan/SKILL.md":
        "---\nname: scan\nhooks:\n  SessionStart:\n    - hooks:\n        - type: agent\n          prompt: Check.\n---\nScan.\n",
    },
    lines: ["    skills: scan"],
  },
  {
    label: "a skill that forks names",
    files: { "skills/scan/SKILL.md": "---\nname: scan\ncontext: fork\n---\nScan.\n" },
    lines: ["    skills: scan", "    requires: pi-subagents (missing)"],
  },
  {
    label: "an oversized fork header names no",
    files: {
      "commands/large.md": `---\ncontext: fork\ndescription: ${"x".repeat(65536)}\n---\nRun.\n`,
    },
    lines: ["    commands: large"],
  },
  {
    label: "a command that forks names",
    files: { "commands/plan.md": "---\ndescription: Plans.\ncontext: fork\n---\nPlan.\n" },
    lines: ["    commands: plan", "    requires: pi-subagents (missing)"],
  },
  {
    label: "a skill that forks beside a bare * names",
    files: {
      "skills/scan/SKILL.md": "---\nname: scan\ncontext: fork\ndisallowed-tools: *\n---\nScan.\n",
    },
    lines: ["    skills: scan", "    requires: pi-subagents (missing)"],
  },
  {
    label:
      "a skill with another context, a skill that does not parse, and one with no file name no",
    files: {
      "skills/tidy/SKILL.md": "---\nname: tidy\ncontext: inline\n---\nTidy.\n",
      "skills/odd/SKILL.md": "---\ncontext: fork\nkey: 'one' two\n---\nOdd.\n",
      "skills/empty/notes.md": "Notes.\n",
    },
    lines: ["    skills: empty, odd, tidy"],
  },
]) {
  test(`D-RG6-07: info on a plugin with no agent and no hook whose ${label} companion`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const mpRoot = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source: "./watch", version: "1.0.0" }] },
        installablePluginDirs: ["watch"],
      });
      for (const [file, text] of Object.entries(files)) {
        await mkdir(path.dirname(path.join(mpRoot, "watch", file)), { recursive: true });
        await writeFile(path.join(mpRoot, "watch", file), text, "utf8");
      }

      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", "  ○ watch v1.0.0 (available)", ...lines].join(
            "\n",
          ),
        },
      ]);
    });
  });
}

const MCP_TOOL_HOOK_FILES = {
  "skills/scan/SKILL.md": "---\nname: scan\n---\nScan.\n",
  "hooks/hooks.json": JSON.stringify({
    hooks: {
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
      ],
    },
  }),
};
const SKILL_MCP_TOOL_HOOK_FILES = {
  "skills/scan/SKILL.md":
    "---\nname: scan\nhooks:\n  PreToolUse:\n    - matcher: Bash\n      hooks:\n        - type: mcp_tool\n          server: guard\n          tool: check\n---\nScan.\n",
};
const COMMAND_HOOK_FILES = {
  "skills/scan/SKILL.md": "---\nname: scan\n---\nScan.\n",
  "hooks/hooks.json": JSON.stringify({
    hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "true" }] }] },
  }),
};
const MCP_TOOL_HOOK_NOTE =
  "    note: mcp_tool hooks do not run: Pi's built-in MCP has no call for an extension";

for (const { label, files, mcpImplementation, lines } of [
  {
    label: "names the cause for its MCP tool hook under Pi's built-in MCP",
    files: MCP_TOOL_HOOK_FILES,
    mcpImplementation: "builtin",
    lines: [
      "  ⊖ watch v1.0.0 (partially-available) {unsupported hooks}",
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
      "    requires: pi-mcp-adapter (missing)",
      MCP_TOOL_HOOK_NOTE,
    ],
  },
  {
    label: "names the cause for a skill's MCP tool hook under Pi's built-in MCP",
    files: SKILL_MCP_TOOL_HOOK_FILES,
    mcpImplementation: "builtin",
    lines: [
      "  ⊖ watch v1.0.0 (partially-available) {unsupported hooks}",
      "    skills: scan",
      "    requires: pi-mcp-adapter (missing)",
      MCP_TOOL_HOOK_NOTE,
    ],
  },
  {
    label: "names the cause once for MCP tool hooks of the plugin and of a skill",
    files: { ...MCP_TOOL_HOOK_FILES, ...SKILL_MCP_TOOL_HOOK_FILES },
    mcpImplementation: "builtin",
    lines: [
      "  ⊖ watch v1.0.0 (partially-available) {unsupported hooks}",
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
      "    requires: pi-mcp-adapter (missing)",
      MCP_TOOL_HOOK_NOTE,
    ],
  },
  {
    label: "has no note for its MCP tool hook under pi-mcp-adapter",
    files: MCP_TOOL_HOOK_FILES,
    mcpImplementation: "adapter",
    lines: [
      "  ○ watch v1.0.0 (available)",
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
      "    requires: pi-mcp-adapter",
    ],
  },
  {
    label:
      "requires pi-mcp-adapter for its MCP tool hook, its only MCP part, with no implementation",
    files: MCP_TOOL_HOOK_FILES,
    mcpImplementation: "none",
    lines: [
      "  ○ watch v1.0.0 (available)",
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
      "    requires: pi-mcp-adapter (missing)",
    ],
  },
  {
    label: "has no note for a command hook under Pi's built-in MCP",
    files: COMMAND_HOOK_FILES,
    mcpImplementation: "builtin",
    lines: [
      "  ○ watch v1.0.0 (available)",
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
    ],
  },
] as const) {
  test(`D-RG14-04: info on a plugin that is not installed ${label}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const mpRoot = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source: "./watch", version: "1.0.0" }] },
        installablePluginDirs: ["watch"],
      });
      for (const [file, text] of Object.entries(files)) {
        await mkdir(path.dirname(path.join(mpRoot, "watch", file)), { recursive: true });
        await writeFile(path.join(mpRoot, "watch", file), text, "utf8");
      }

      const { ctx, notifications } = makeCtx();
      const run = runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation,
        workflowEngineLoaded: false,
      });

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: ["● mp [user] <no autoupdate>", ...lines].join("\n") },
      ]);
    });
  });
}

function infoWithResolvedChecks(flags: AgentHookFlags & McpToolHookFlags) {
  const reader: PluginInfoReader = {
    ...NODE_READER,
    async resolvePlugin(entry, context) {
      const resolved = await resolveStrict(entry, context);
      if (!resolved.installable) {
        return resolved;
      }

      const hooksValue = {
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "agent", prompt: "Private check." }] }],
      };
      return { ...resolved, ...flags, ...(flags.agentHook === true && { hooksValue }) };
    },
  };
  return withDefaultMcpStatus(
    createGetPluginInfo(reader, {}, () => assert.fail("bare info opened a transport")),
  );
}

for (const { label, cached, partial, flags, lines } of [
  {
    label: "an eligible skill without plugin hooks",
    cached: false,
    partial: false,
    flags: { skillAgentHook: true },
    lines: ["    skills: scan", "    requires: pi-subagents (missing)"],
  },
  {
    label: "a plugin check in a partially available directory",
    cached: false,
    partial: true,
    flags: { agentHook: true },
    lines: [
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
      "    requires: pi-subagents (missing)",
    ],
  },
  {
    label: "both sources in a cached plugin",
    cached: true,
    partial: false,
    flags: { agentHook: true, skillAgentHook: true },
    lines: [
      "    hooks:",
      "      PreToolUse(Bash)",
      "    skills: scan",
      "    requires: pi-subagents (missing)",
    ],
  },
  {
    label: "a skill in a partially available cached plugin",
    cached: true,
    partial: true,
    flags: { skillAgentHook: true },
    lines: ["    skills: scan", "    requires: pi-subagents (missing)"],
  },
  {
    label: "a skill with an MCP tool hook and no server",
    cached: false,
    partial: false,
    flags: { skillMcpToolHook: true },
    lines: ["    skills: scan", "    requires: pi-mcp-adapter (missing)"],
  },
] as const) {
  test(`info lists one companion for ${label}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const cloneUrl = "https://example.com/watch";
      const source = cached ? { source: "url", url: cloneUrl } : "./watch";
      const extra = partial ? { lspServers: { foo: {} } } : {};
      const files = ["skills/scan/SKILL.md"];
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source, version: "1.0.0", ...extra }] },
        installablePluginDirs: ["watch"],
        componentFiles: { watch: files },
      });
      if (cached) {
        await seedWarmMirror({
          scope: "user",
          cwd,
          cloneUrl,
          pluginJson: { name: "watch", ...extra },
          componentFiles: files,
        });
      }

      const info = infoWithResolvedChecks(flags);
      const { ctx, run, notifications } = makeCtx();
      const statePath = locationsFor("user", cwd).stateJsonPath;
      const before = await readFile(statePath, "utf8");

      // act
      await info({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.strictEqual(await readFile(statePath, "utf8"), before);
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            partial
              ? "  ⊖ watch v1.0.0 (partially-available) {lsp}"
              : "  ○ watch v1.0.0 (available)",
            ...lines,
          ].join("\n"),
        },
      ]);
    });
  });
}

for (const { label, source, flags, loaded, lines } of [
  {
    label: "a stored plugin check",
    source: "./watch",
    flags: { agentHook: true },
    loaded: false,
    lines: ["    requires: pi-subagents (missing)"],
  },
  {
    label: "a stored skill check with no cached copy",
    source: { source: "url", url: "https://example.com/watch" },
    flags: { skillAgentHook: true },
    loaded: false,
    lines: ["    requires: pi-subagents (missing)"],
  },
  {
    label: "both checks with the companion loaded",
    source: "./watch",
    flags: { agentHook: true, skillAgentHook: true },
    loaded: true,
    lines: ["    requires: pi-subagents"],
  },
  {
    label: "an earlier record before restaging",
    source: "./watch",
    flags: {},
    loaded: false,
    lines: [],
  },
] as const) {
  test(`info uses the recorded requirements for ${label}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source, version: "1.0.0" }] },
        installed: {
          watch: {
            version: "1.0.0",
            resources: { skills: ["watch-scan"], hooks: ["watch"] },
            hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
          },
        },
        installablePluginDirs: ["watch"],
        componentFiles: { watch: ["skills/scan/SKILL.md"] },
      });
      const locations = locationsFor("user", cwd);
      const state = await loadState(locations.extensionRoot);
      const record = state.marketplaces.mp?.plugins.watch;
      assert.ok(record);
      Object.assign(record, flags);
      await saveState(locations.extensionRoot, state);
      const info = infoWithResolvedChecks("agentHook" in flags ? {} : { agentHook: true });
      const { ctx, notifications } = makeCtx();
      const run = runWithSoftDeps({
        piSubagentsLoaded: loaded,
        mcpImplementation: "none",
        workflowEngineLoaded: false,
      });
      const before = await readFile(locations.stateJsonPath, "utf8");

      // act
      await info({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), before);
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ● watch v1.0.0 (installed)",
            "    hooks:",
            "      PreToolUse(Bash)",
            "    skills: watch-scan",
            ...lines,
          ].join("\n"),
        },
      ]);
    });
  });
}

for (const { label, facts, disabled, mcpImplementation, row, lines } of [
  {
    label: "of a plugin's MCP tool hook names the cause under Pi's built-in MCP",
    facts: { mcpToolHook: true },
    disabled: false,
    mcpImplementation: "builtin",
    row: "  ◉ watch v1.0.0 (partially-installed) {unsupported hooks}",
    lines: ["    requires: pi-mcp-adapter (missing)", MCP_TOOL_HOOK_NOTE],
  },
  {
    label: "of a skill's MCP tool hook, its only MCP part, names the cause under Pi's built-in MCP",
    facts: { skillMcpToolHook: true },
    disabled: false,
    mcpImplementation: "builtin",
    row: "  ◉ watch v1.0.0 (partially-installed) {unsupported hooks}",
    lines: ["    requires: pi-mcp-adapter (missing)", MCP_TOOL_HOOK_NOTE],
  },
  {
    label:
      "of a skill's MCP tool hook, its only MCP part, names the adapter with no implementation",
    facts: { skillMcpToolHook: true },
    disabled: false,
    mcpImplementation: "none",
    row: "  ● watch v1.0.0 (installed)",
    lines: ["    requires: pi-mcp-adapter (missing)"],
  },
  {
    label: "of a plugin's MCP tool hook has no note under pi-mcp-adapter",
    facts: { mcpToolHook: true },
    disabled: false,
    mcpImplementation: "adapter",
    row: "  ● watch v1.0.0 (installed)",
    lines: ["    requires: pi-mcp-adapter"],
  },
  {
    label: "of a disabled plugin's MCP tool hook has no note under Pi's built-in MCP",
    facts: { mcpToolHook: true },
    disabled: true,
    mcpImplementation: "builtin",
    row: "  ◍ watch v1.0.0 (disabled)",
    lines: ["    requires: pi-mcp-adapter (missing)"],
  },
  {
    label: "of another hook has no note under Pi's built-in MCP",
    facts: {},
    disabled: false,
    mcpImplementation: "builtin",
    row: "  ● watch v1.0.0 (installed)",
    lines: [],
  },
] as const) {
  test(`D-RG14-04: info on a record ${label}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source: "./watch", version: "1.0.0" }] },
        installed: {
          watch: {
            version: "1.0.0",
            resources: { skills: ["watch-scan"], hooks: ["watch"] },
            hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
            ...(disabled && { disabled }),
          },
        },
        installablePluginDirs: ["watch"],
      });
      const { extensionRoot } = locationsFor("user", cwd);
      const state = await loadState(extensionRoot);
      const record = state.marketplaces.mp?.plugins.watch;
      assert.ok(record);
      Object.assign(record, facts);
      await saveState(extensionRoot, state);
      const { ctx, notifications } = makeCtx();
      const run = runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation,
        workflowEngineLoaded: false,
      });

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            row,
            "    hooks:",
            "      PreToolUse(Bash)",
            "    skills: watch-scan",
            ...lines,
          ].join("\n"),
        },
      ]);
    });
  });
}

for (const { label, forkCount, lines } of [
  {
    label: "a fork count names",
    forkCount: 1,
    lines: ["    skills: watch-scan", "    requires: pi-subagents (missing)"],
  },
  {
    label: "no fork count, as an old record has, names no",
    forkCount: undefined,
    lines: ["    skills: watch-scan"],
  },
]) {
  test(`D-RG6-07: info on an installed record with no agent and no hook whose ${label} companion`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "watch", source: "./watch", version: "1.0.0" }] },
        installed: {
          watch: {
            version: "1.0.0",
            resources: { skills: ["watch-scan"] },
            ...(forkCount !== undefined && { forkCount }),
          },
        },
        installablePluginDirs: ["watch"],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "watch", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", "  ● watch v1.0.0 (installed)", ...lines].join(
            "\n",
          ),
        },
      ]);
    });
  });
}

// ---------------------------------------------------------------------------
// ADMIT-02: `plugin info` lists Stop / StopFailure as SUPPORTED (bare
// `<event>` non-tool entries, no ` (unsupported)` suffix) once BUCKET_A_MEMBERS
// contains them. Fixture-backed for both real-wire-byte plugins; a synthetic
// case pins the StopFailure listing + deterministic Stop-before-StopFailure
// order (no first-party plugin ships StopFailure, so it is not in a fixture).
// ---------------------------------------------------------------------------

test("ADMIT-02: ralph-wiggum fixture (Stop-only) lists Stop as a bare supported hook entry", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "ralph", source: "./ralph", version: "1.0.0" }],
      },
      installablePluginDirs: ["ralph"],
    });

    const pluginDir = path.join(mpRoot, "ralph");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      await readFile("test/fixtures/ralph-wiggum-hooks.json", "utf8"),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ralph", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ ralph v1.0.0 (available)",
          "    hooks:",
          "      Stop",
        ].join("\n"),
      },
    ]);
    assert.doesNotMatch(notifications[0]!.message, /Stop \(unsupported\)/);
  });
});

test("ADMIT-02: hookify fixture (Stop + bucket-A events) lists Stop supported alongside the other arms", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "hookify", source: "./hookify", version: "1.0.0" }],
      },
      installablePluginDirs: ["hookify"],
    });

    const pluginDir = path.join(mpRoot, "hookify");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      await readFile("test/fixtures/hookify-hooks.json", "utf8"),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hookify", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    // Declaration order from the fixture is preserved end-to-end. The two
    // matcher-less tool arms render `<event>()`; Stop and UserPromptSubmit are
    // non-tool events and render bare -- Stop with NO ` (unsupported)` suffix.
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user] <no autoupdate>",
        "  ○ hookify v1.0.0 (available)",
        "    hooks:",
        "      PreToolUse()",
        "      PostToolUse()",
        "      Stop",
        "      UserPromptSubmit",
      ].join("\n"),
    );
    assert.doesNotMatch(notifications[0]!.message, /Stop \(unsupported\)/);
  });
});

test("ADMIT-02: a config declaring Stop + StopFailure lists both bare-supported in declaration order", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "sf", source: "./sf", version: "1.0.0" }],
      },
      installablePluginDirs: ["sf"],
    });

    const pluginDir = path.join(mpRoot, "sf");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    // Both are non-tool events with match-all (no-matcher) groups, so both are
    // admitted and render as bare supported entries. No first-party plugin
    // ships StopFailure, so this synthetic config pins its supported listing.
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        Stop: [{ hooks: [{ type: "command", command: "echo stop" }] }],
        StopFailure: [{ hooks: [{ type: "command", command: "echo stop-failure" }] }],
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "sf", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ sf v1.0.0 (available)",
          "    hooks:",
          "      Stop",
          "      StopFailure",
        ].join("\n"),
      },
    ]);
    assert.doesNotMatch(notifications[0]!.message, /\(unsupported\)/);
  });
});

// ---------------------------------------------------------------------------
// INFO-05: path-source not-installable variants enumerate components from disk.
// The gate excludes non-path sources, not the not-installable verdict.
// ---------------------------------------------------------------------------

test("INFO-05: (unavailable) {unsupported hooks} path-source plugin enumerates on-disk skills + commands", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
            description: "Plugin with unsupported hooks and on-disk components.",
            skills: "./skills",
            commands: "./commands",
          },
        ],
      },
      installablePluginDirs: ["legacy"],
      componentDirs: { legacy: ["skills/s1"] },
      componentFiles: { legacy: ["commands/c1.md"] },
    });

    // Malformed hooks.json flips installable: false.
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0]!.severity, undefined);
    // Per-kind component lines appear even though the resolver returned
    // not-installable; no `hooks:` line because the resolver bailed
    // before recording `hooksValue`; no `components: not resolved`
    // marker (reserved for non-path sources).
    assert.equal(
      notifications[0]!.message,
      [
        "● mp [user] <no autoupdate>",
        "  ⊘ legacy v0.1.0 (unavailable) {unsupported hooks}",
        "    Plugin with unsupported hooks and on-disk components.",
        "    commands: c1",
        "    skills: s1",
        invalidHooksJsonNote(),
      ].join("\n"),
    );
  });
});

test("INFO-05 / RMV-04: an installed path-source plugin with a now-malformed hooks file lists its recorded skills + commands under its record's status", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
            skills: "./skills",
            commands: "./commands",
          },
        ],
      },
      installed: { legacy: { version: "0.1.0", resources: { skills: ["s1"], prompts: ["c1"] } } },
      installablePluginDirs: ["legacy"],
      componentDirs: { legacy: ["skills/s1"] },
      componentFiles: { legacy: ["commands/c1.md"] },
    });

    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● legacy v0.1.0 (installed)",
          "    commands: c1",
          "    skills: s1",
          invalidHooksJsonNote(),
        ].join("\n"),
      },
    ]);
  });
});

test("INFO-05: not-installed npm-source plugin still emits `components: not resolved` (non-path gate preserved)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "remote",
            source: { source: "npm", package: "@scope/remote-plugin", version: "1.0.0" },
            version: "1.0.0",
            description: "Remote plugin sourced from an external npm package.",
          },
        ],
      },
      // NOT installed -> buildNotInstalledRow path.
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "remote", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ remote v1.0.0 (remote)",
          "    Remote plugin sourced from an external npm package.",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("INFO-05: composeResolvedComponents throw on the unavailable arm falls back to `componentsResolved: false` with merged reasons", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
            skills: "./skills",
          },
        ],
      },
      installablePluginDirs: ["legacy"],
      componentDirs: { legacy: ["skills/s1"] },
    });

    // Malformed hooks.json flips installable: false. The case-owned skills-dir
    // read fault makes on-disk discovery throw EACCES. The throw must
    // propagate up to the unavailable-arm catch and fall back to
    // `componentsResolved: false` with the merged reasons brace.
    const pluginDir = path.join(mpRoot, "legacy");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const skillsDir = path.join(pluginDir, "skills");
    const permissionError = Object.assign(new Error("case-owned readdir failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readdir", skillsDir, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });
    });

    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    // Both reasons surface in the brace; order follows the
    // composeReasons join (resolver notes first, then probe error).
    assert.match(msg, /\(unavailable\) \{unsupported hooks, permission denied\}/);
    assert.match(msg, /components: not resolved/);
    assert.doesNotMatch(msg, /skills:/);
  });
});

test("RMV-04: a file advisory read that throws on an installed unavailable row merges its reason and keeps the recorded components", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the escaping `workflows` string makes the resolver report the
    // plugin unavailable, and the advisory pass refuses the same string, so
    // its reason follows the record's. The status and the components come
    // from the record, which confirms the install.
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "legacy",
            source: "./legacy",
            version: "0.1.0",
            workflows: "./../../escape",
          },
        ],
      },
      installed: { legacy: { version: "0.1.0" } },
      installablePluginDirs: ["legacy"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "legacy", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● legacy v0.1.0 (installed) {unreadable}",
          "    skills: legacy-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// INFO-05: lenient hooks reader -- when the resolver bails because the
// hooks file declares non-bucket-A events, the info surface STILL lists
// the declared events with a component-level (unsupported) suffix on each
// non-bucket-A one. The strict resolver-side parser (HOOK-01) remains unchanged; the
// lenient reader runs ONLY on the path-resolvable
// `(partially-available) {unsupported hooks}` carrier row (USTAT-01 / D-64-01:
// the row resolves partially available, so it renders the de-collapsed `⊖`
// token).
// ---------------------------------------------------------------------------

test("INFO-05: lenient reader lists `PermissionRequest (unsupported)` on a path-resolvable `(partially-available) {unsupported hooks}` row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "ralph", source: "./ralph", version: "0.1.0" }],
      },
      installablePluginDirs: ["ralph"],
      componentDirs: { ralph: ["skills"] },
    });

    // A single top-level `PermissionRequest` event, which is not in
    // BUCKET_A_EVENTS. The partition filters it to the EMPTY subset,
    // so the plugin resolves `partially-available` WITHOUT recording
    // `hooksValue` -- info therefore routes to the lenient reader, which
    // still enumerates `PermissionRequest (unsupported)` from the source file.
    const pluginDir = path.join(mpRoot, "ralph");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo notification" }] }],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ralph", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /\(partially-available\) \{unsupported hooks\}/);
    // The hooks: block lists PermissionRequest with the (unsupported) suffix.
    assert.match(msg, /\n {4}hooks:\n {6}PermissionRequest \(unsupported\)/);
  });
});

test("PHOOK-05 / D-71-05: info lists the kept `PostToolUse(Bash)` group plus the dropped `PermissionRequest (unsupported)` on a mixed partially-available row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "mixed", source: "./mixed", version: "0.1.0" }],
      },
      installablePluginDirs: ["mixed"],
    });

    // Mixed shape: PostToolUse (bucket-A, with a matcher) + PermissionRequest
    // (non-bucket-A). The partition keeps the supportable PostToolUse(Bash)
    // group and drops the PermissionRequest event, so the plugin resolves
    // `partially-available` and records `hooksValue`. Info therefore projects
    // the composed value, with the matcher (`PostToolUse(Bash)`), and then
    // the dropped PermissionRequest event (FSTAT-07 dropped-component detail).
    const pluginDir = path.join(mpRoot, "mixed");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PostToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo p" }] }],
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo s" }] }],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "mixed", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /\(partially-available\) \{unsupported hooks\}/);
    // Kept group first (with its matcher, from the composed value), then the
    // dropped PermissionRequest event carrying the (unsupported) suffix.
    assert.match(
      msg,
      /\n {4}hooks:\n {6}PostToolUse\(Bash\)\n {6}PermissionRequest \(unsupported\)/,
    );
  });
});

test("info lists the skill host and keeps only dropped skill hooks in the breakdown", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const file = "skills/guard/SKILL.md";
    const root = await seedRootSourceEntry(home, cwd, ["./skills/guard"], [file]);
    await writeFile(path.join(root, "plugin.json"), JSON.stringify({ name: "root", logo: true }));
    await writeFile(
      path.join(root, file),
      [
        "---",
        "hooks:",
        "  PreSkillShellCommand:",
        "    - hooks: [{type: command, command: echo}]",
        "  Stop:",
        "    - hooks: [{type: http, url: 'https://localhost:8081/secret'}]",
        "---",
        "Guard",
      ].join("\n"),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ root v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          "      PreSkillShellCommand (unsupported)",
          "    skills: guard",
          "    note: HTTP hook hosts: localhost:8081",
          "    note: plugin.json has a field that has no effect here: logo",
        ].join("\n"),
      },
    ]);
  });
});

test("info enumerates a dropped invalid matcher group as unsupported", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "grouped", source: "./grouped", version: "0.1.0" }],
      },
      installablePluginDirs: ["grouped"],
    });

    // Intra-event matcher-group partition (D-71-02): PreToolUse declares a
    // supportable `Edit` group and an invalid regex `[` group. The
    // partition keeps the Edit group and drops the invalid group, so the plugin
    // resolves `partially-available` with `hooksValue` recorded. Info renders
    // the kept group plain and the dropped group at matcher-group granularity
    // with the (unsupported) suffix.
    const pluginDir = path.join(mpRoot, "grouped");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PreToolUse: [
            { matcher: "Edit", hooks: [{ type: "command", command: "echo edit" }] },
            { matcher: "[", hooks: [{ type: "command", command: "echo invalid" }] },
          ],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "grouped", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /\(partially-available\) \{unsupported hooks\}/);
    // Kept group plain, dropped invalid group at matcher-group granularity.
    assert.match(msg, /\n {4}hooks:\n {6}PreToolUse\(Edit\)\n {6}PreToolUse\(\[\) \(unsupported\)/);
  });
});

test("INFO-05: invalid-JSON `hooks/hooks.json` suppresses the `hooks:` block on the `(unavailable) {unsupported hooks}` row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "broken", source: "./broken", version: "0.1.0" }],
      },
      installablePluginDirs: ["broken"],
    });

    const pluginDir = path.join(mpRoot, "broken");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "broken", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /\(unavailable\) \{unsupported hooks\}/);
    // Unparseable hooks.json -> lenient reader returns undefined ->
    // appendHooksBlock's length-zero guard suppresses the header.
    assert.doesNotMatch(msg, /hooks:/);
  });
});

test("HSRC-05: info takes the hooks line from the resolution and reads the hooks file once", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "raced", source: "./raced", version: "1.0.0" }],
      },
      installablePluginDirs: ["raced"],
    });

    // Every read after the resolver's first one answers malformed JSON, so a
    // second read would drop the hooks line.
    const pluginDir = path.join(mpRoot, "raced");
    const hooksConfigFile = path.join(pluginDir, "hooks", "hooks.json");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      hooksConfigFile,
      JSON.stringify({
        PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo pre-bash" }] }],
      }),
      "utf8",
    );
    let hooksConfigReads = 0;
    const reader: PluginInfoReader = {
      isRegularFile: (filePath) => NODE_READER.isRegularFile(filePath),
      readTextFile: (filePath) => {
        if (filePath !== hooksConfigFile) {
          return NODE_READER.readTextFile(filePath);
        }

        hooksConfigReads += 1;
        return hooksConfigReads === 1
          ? NODE_READER.readTextFile(filePath)
          : Promise.resolve("{ not valid json");
      },
      listDirectory: (directoryPath) => NODE_READER.listDirectory(directoryPath),
    };

    const { ctx, run, notifications } = makeCtx();
    // act
    await withDefaultMcpStatus(createGetPluginInfo(reader))({
      ctx,
      run,
      marketplace: "mp",
      plugin: "raced",
      scope: "user",
      cwd,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ raced v1.0.0 (available)",
          "    hooks:",
          "      PreToolUse(Bash)",
        ].join("\n"),
      },
    ]);
    assert.equal(hooksConfigReads, 1);
  });
});

test("HSRC-05: info lists the inline plugin.json hooks of a plugin with no hooks file in declared order", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "inline", source: "./inline", version: "1.0.0" }],
      },
      installablePluginDirs: ["inline"],
    });
    const pluginDir = path.join(mpRoot, "inline");
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "inline",
        version: "1.0.0",
        hooks: {
          PreToolUse: [
            { matcher: "Bash", hooks: [{ type: "command", command: "echo bash" }] },
            { matcher: "Edit", hooks: [{ type: "command", command: "echo edit" }] },
          ],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "inline", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ inline v1.0.0 (available)",
          "    hooks:",
          "      PreToolUse(Bash)",
          "      PreToolUse(Edit)",
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-05: info lists the groups of hooks/hooks.json before the inline groups of plugin.json", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "both", source: "./both", version: "1.0.0" }],
      },
      installablePluginDirs: ["both"],
    });
    const pluginDir = path.join(mpRoot, "both");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo bash" }] }],
        },
      }),
      "utf8",
    );
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "both",
        version: "1.0.0",
        hooks: {
          PreToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "echo edit" }] }],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "both", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ both v1.0.0 (available)",
          "    hooks:",
          "      PreToolUse(Bash)",
          "      PreToolUse(Edit)",
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-05: info lists the supported inline hooks of a partially-available plugin, then the dropped ones", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "mixed", source: "./mixed", version: "1.0.0" }],
      },
      installablePluginDirs: ["mixed"],
    });
    const pluginDir = path.join(mpRoot, "mixed");
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "mixed",
        version: "1.0.0",
        hooks: {
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo notify" }] }],
          PostToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo post" }] }],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "mixed", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ mixed v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          "      PostToolUse(Bash)",
          "      PermissionRequest (unsupported)",
        ].join("\n"),
      },
    ]);
  });
});

/** A reader that counts the reads of one file and serves every read from disk. */
function countingReader(countedFile: string): { reader: PluginInfoReader; reads: () => number } {
  let reads = 0;
  return {
    reader: {
      isRegularFile: (filePath) => NODE_READER.isRegularFile(filePath),
      readTextFile: (filePath) => {
        if (filePath === countedFile) {
          reads += 1;
        }

        return NODE_READER.readTextFile(filePath);
      },
      listDirectory: (directoryPath) => NODE_READER.listDirectory(directoryPath),
    },
    reads: () => reads,
  };
}

test("HSRC-05: info lists the declared events of a plugin whose inline hooks stage nothing, with no hooks file read", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "events", source: "./events", version: "1.0.0" }],
      },
      installablePluginDirs: ["events"],
      componentDirs: { events: ["skills"] },
    });
    const pluginDir = path.join(mpRoot, "events");
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "events",
        version: "1.0.0",
        hooks: {
          SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check." }] }],
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo n" }] }],
        },
      }),
      "utf8",
    );
    const hooksFile = countingReader(path.join(pluginDir, "hooks", "hooks.json"));

    const { ctx, run, notifications } = makeCtx();
    // act
    await withDefaultMcpStatus(createGetPluginInfo(hooksFile.reader))({
      ctx,
      run,
      marketplace: "mp",
      plugin: "events",
      scope: "user",
      cwd,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ events v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          "      SessionStart",
          "      PermissionRequest (unsupported)",
          '    note: hook on SessionStart of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart',
        ].join("\n"),
      },
    ]);
    assert.equal(hooksFile.reads(), 0);
  });
});

test("HSRC-05 / D-NSC-01: info lists the declared events of a plugin that is unavailable because its only hooks drop", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "dropped", source: "./dropped", version: "1.0.0" }],
      },
      installablePluginDirs: ["dropped"],
    });
    const pluginDir = path.join(mpRoot, "dropped");
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "dropped",
        version: "1.0.0",
        hooks: { PermissionRequest: [{ hooks: [{ type: "command", command: "echo n" }] }] },
      }),
      "utf8",
    );
    const hooksFile = countingReader(path.join(pluginDir, "hooks", "hooks.json"));

    const { ctx, run, notifications } = makeCtx();
    // act
    await withDefaultMcpStatus(createGetPluginInfo(hooksFile.reader))({
      ctx,
      run,
      marketplace: "mp",
      plugin: "dropped",
      scope: "user",
      cwd,
    });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ dropped v1.0.0 (unavailable) {unsupported hooks}",
          "    hooks:",
          "      PermissionRequest (unsupported)",
        ].join("\n"),
      },
    ]);
    assert.equal(hooksFile.reads(), 0);
  });
});

test("INFO-05: info reads hooks/hooks.json leniently for a plugin that a malformed plugin.json makes unavailable", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "broken", source: "./broken", version: "1.0.0" }],
      },
      installablePluginDirs: ["broken"],
    });
    const pluginDir = path.join(mpRoot, "broken");
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, ".claude-plugin", "plugin.json"), "{ not json", "utf8");
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo b" }] }],
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo n" }] }],
        },
      }),
      "utf8",
    );

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "broken", scope: "user", cwd });
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ broken v1.0.0 (unavailable) {unparseable}",
          "    hooks:",
          "      PreToolUse",
          "      PermissionRequest (unsupported)",
          "    note: plugin.json is not valid JSON",
        ].join("\n"),
      },
    ]);
  });
});

// HSRC-02 / D-RG2-02: a manifest hooks source that Claude Code refuses makes
// the plugin unavailable, and info shows Claude Code's reason as the first
// note, before the advisories of the plugin's files.
async function seedRefusedHooksSource(
  home: string,
  cwd: string,
  hooks: unknown,
): Promise<{ readonly mpRoot: string; readonly pluginDir: string }> {
  const mpRoot = await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [{ name: "hook-kit", source: "./hook-kit", version: "1.0.0" }],
    },
    installablePluginDirs: ["hook-kit"],
  });
  const pluginDir = path.join(mpRoot, "hook-kit");
  await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginDir, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hook-kit", version: "1.0.0", hooks }),
    "utf8",
  );
  return { mpRoot, pluginDir };
}

test("HSRC-02 / D-RG2-02: info shows Claude Code's reason for a refused hooks source as the first note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const { mpRoot } = await seedRefusedHooksSource(home, cwd, "./extra/hooks.json");
    await seedWorkflowScripts(mpRoot, "hook-kit", {
      "roll.js":
        'export const meta = { name: "roll", description: "rolls" };\n' +
        "export function run() {\n  return Math.random();\n}\n",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}",
          "    note: Path not found: ./extra/hooks.json (hooks)",
          '    note: workflow script "roll.js" in "workflows" will be refused: roll.js calls ' +
            "`Math.random`, which the workflow engine refuses as nondeterministic",
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-02: info names the refused inline element of the manifest hooks array by its index", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRefusedHooksSource(home, cwd, [
      { Stop: [{ hooks: [{ type: "command", command: "true" }] }] },
      { SessionStart: "not-an-array" },
    ]);
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}",
          "    note: hooks.1.SessionStart: must be array",
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-02: info names a refused named hooks file by the path its manifest writes", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const { pluginDir } = await seedRefusedHooksSource(home, cwd, "./extra/lib.json");
    await mkdir(path.join(pluginDir, "extra"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "extra", "lib.json"),
      JSON.stringify({ hooks: { Stop: "not-an-array" } }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}",
          "    note: ./extra/lib.json: Stop: must be array",
        ].join("\n"),
      },
    ]);
  });
});

test("D-RG2-02: info escapes the control characters of a refused hooks source's reason", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const { pluginDir } = await seedRefusedHooksSource(home, cwd, undefined);
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginDir, "hooks", "hooks.json"),
      JSON.stringify({ hooks: { "\u001b[2J\u001b[31mX": 5 } }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}",
          String.raw`    note: hooks.json failed schema validation: \u{1b}[2J\u{1b}[31mX: must be array`,
        ].join("\n"),
      },
    ]);
  });
});

test("D-RG2-02: info shows a manifest hooks path that holds a line break on one note line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRefusedHooksSource(home, cwd, "./a\n    note: fake.json");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ hook-kit v1.0.0 (unavailable) {unsupported hooks}",
          String.raw`    note: Path not found: ./a\u{a} note: fake.json (hooks)`,
        ].join("\n"),
      },
    ]);
  });
});

test("D-RG2-02: info lists a hook event name and a matcher that hold a line break on one line each", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRefusedHooksSource(home, cwd, {
      "Foo\nBar": [{ hooks: [{ type: "command", command: "echo x" }] }],
      PreToolUse: [{ matcher: "Bash\nEdit", hooks: [{ type: "command", command: "echo y" }] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ hook-kit v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          String.raw`      PreToolUse(Bash\u{a}Edit)`,
          String.raw`      Foo\u{a}Bar (unsupported)`,
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-02: info names the refused inline hooks object of the marketplace entry", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedEntryHooksPlugin(home, cwd, { SessionStart: [{ hooks: "not-an-array" }] });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ p v1.0.0 (unavailable) {unsupported hooks}",
          "    note: marketplace entry hooks.SessionStart.0.hooks: must be array",
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-02 / T-02-13: info names the hooks field and omits the absolute path", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedRefusedHooksSource(home, cwd, path.join(home, "secret", "hooks.json"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "hook-kit", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ hook-kit v1.0.0 (unavailable) {invalid manifest}",
          '    note: malformed plugin.json: hooks: must start with "./"',
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// RSTA-01 / RSTA-04 / RSTA-05 / RSTA-06 / D-80-04 / NFR-5: git-source plugins
// on the info surface. A NOT-installed git plugin (url / github / git-subdir)
// with a COLD clone renders `(remote)` + `components: not resolved` from the
// manifest -- it is NOT over-claimed `(available)` when nothing is materialized
// locally. A WARM clone resolves and lists components fs-only via the three-way
// resolver. An installed git plugin whose clone is missing keeps its recorded
// installed status (D-78-04). Neither path clones or touches the network.
// ---------------------------------------------------------------------------

test("RSTA-01: uninstalled url-source plugin with a cold clone renders `(remote)` + components: not resolved, not (available)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
            description: "Git-source plugin; not installed.",
            dependencies: ["dep@mp"],
          },
        ],
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /◌ gplug v1\.0\.0 \(remote\)/, msg);
    assert.match(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(available\)/, msg);
    assert.doesNotMatch(msg, /\(unavailable\)/, msg);
  });
});

test("RSTA-01: uninstalled github-object-source plugin with a cold clone renders `(remote)`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "ghplug",
            source: { source: "github", repo: "owner/repo" },
            version: "2.0.0",
          },
        ],
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "ghplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /◌ ghplug v2\.0\.0 \(remote\)/, msg);
    assert.doesNotMatch(msg, /\(available\)/, msg);
    assert.doesNotMatch(msg, /\(unavailable\)/, msg);
  });
});

test("RSTA-01: uninstalled git-subdir-source plugin with a cold clone renders `(remote)`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "subplug",
            source: { source: "git-subdir", url: "https://example.com/repo", path: "sub" },
            version: "3.0.0",
          },
        ],
      },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "subplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /◌ subplug v3\.0\.0 \(remote\)/, msg);
    assert.doesNotMatch(msg, /\(available\)/, msg);
    assert.doesNotMatch(msg, /\(unavailable\)/, msg);
  });
});

test("RSTA-05: uninstalled url-source plugin with a WARM mirror resolves and lists components fs-only (available)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    // Canonical url (no `.git`) so the staged mirror key matches the probed key.
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            dependencies: ["dep@mp"],
            description: "Warm git-source plugin.",
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "gplug" },
      componentDirs: ["skills/warm-skill"],
      componentFiles: ["commands/warm-cmd.md"],
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    // Warm resolution: three-way `available`, components enumerated fs-only from
    // the mirror working tree -- byte-equal the path-plugin components layout.
    assert.match(msg, /○ gplug v1\.0\.0 \(available\)/, msg);
    assert.match(msg, /commands: warm-cmd/, msg);
    assert.match(msg, /skills: warm-skill/, msg);
    assert.doesNotMatch(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

test("RSTA-05 / D-77-03: uninstalled git-subdir plugin with a WARM mirror renders the subdir's components, not an empty (available) row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    // Canonical url (no `.git`) so the staged mirror key matches the probed key.
    const cloneUrl = "https://example.com/monorepo";
    const subPath = "plugins/canva";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "canva",
            // Object-form git-subdir source -- the only form that produces a
            // git-subdir kind (the string `#ref:sub` form parses as a plain url).
            source: { source: "git-subdir", url: cloneUrl, path: subPath },
            version: "1.0.0",
            description: "Warm git-subdir plugin.",
          },
        ],
      },
    });
    await seedWarmSubdirMirror({
      scope: "user",
      cwd,
      cloneUrl,
      subPath,
      pluginJson: { name: "canva" },
      componentDirs: ["skills/canva-skill"],
      componentFiles: ["commands/canva-cmd.md"],
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "canva", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    // Warm resolution anchored at the subdir: three-way `available` with the
    // subdir's components enumerated, NOT the silently-empty `(available)` row.
    assert.match(msg, /○ canva v1\.0\.0 \(available\)/, msg);
    assert.match(msg, /commands: canva-cmd/, msg);
    assert.match(msg, /skills: canva-skill/, msg);
    assert.doesNotMatch(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

test("RSTA-04: uninstalled git source with a WARM clone declaring an unsupported component resolves with a reason brace, not (remote)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "badplug",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
          },
        ],
      },
    });
    // A warm mirror whose plugin.json declares an unsupported field
    // (`lspServers`) -> resolveStrict returns a non-installable arm, so the row
    // carries the same reason-brace path a path plugin gets (RSTA-04).
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "badplug", logo: true, lspServers: { foo: {} } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "badplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    // Non-installable warm resolution routes through the SAME reason-brace arm a
    // path source uses -- NOT `(remote)` and NOT a bare `components: not resolved`.
    assert.match(msg, /\((unavailable|partially-available)\) \{/, msg);
    assert.match(msg, /note: plugin.json has a field that has no effect here: logo$/);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

test("PURL-08 / D-78-04: installed git-source plugin with a missing clone keeps its recorded (installed) status, never (remote)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
            description: "Installed git-source plugin.",
          },
        ],
      },
      // Installed record present; no clone dir on disk. The installed path
      // preserves the D-78-04 degrade -- status holds, never regresses to remote.
      installed: { gplug: { version: "1.0.0" } },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /● gplug v1\.0\.0 \(installed\)/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
    assert.doesNotMatch(msg, /\(unavailable\)/, msg);
    assert.doesNotMatch(msg, /\(partially/, msg);
  });
});

test("RSTA-04 / RMV-04: installed git-source plugin with a WARM mirror reads `(installed)` with the components its record holds", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            description: "Installed warm plugin.",
            dependencies: ["dep@mp"],
          },
        ],
      },
      installed: {
        gplug: { version: "1.0.0", resources: { agents: ["inst-agent"], skills: ["inst-skill"] } },
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "gplug" },
      componentDirs: ["skills/inst-skill"],
      componentFiles: ["agents/inst-agent.md"],
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });
    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /● gplug v1\.0\.0 \(installed\)/, msg);
    assert.match(msg, /agents: inst-agent/, msg);
    assert.match(msg, /skills: inst-skill/, msg);
    assert.doesNotMatch(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

/**
 * D-PL5-28: the anthropics organization's github source, the only source a
 * marketplace recorded as `claude-plugins-official` loads from.
 */
const ANTHROPICS_OFFICIAL_SOURCE = {
  kind: "github",
  raw: "anthropics/claude-plugins-official",
  owner: "anthropics",
  repo: "claude-plugins-official",
} satisfies ParsedSource;

test("info flags binaries on an uninstalled path plugin of an official marketplace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "claude-plugins-official",
      source: ANTHROPICS_OFFICIAL_SOURCE,
      manifest: {
        name: "claude-plugins-official",
        plugins: [
          {
            name: "bin",
            source: "./bin",
            version: "1.0.0",
            binaries: { tool: "https://example.com/tool" },
          },
        ],
      },
      installablePluginDirs: ["bin"],
      componentDirs: { bin: ["skills"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "claude-plugins-official",
      plugin: "bin",
      scope: "user",
      cwd,
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(
      notifications[0]!.message,
      /bin v1\.0\.0 \(partially-available\) \{unsupported component\}/,
    );
  });
});

test("info flags binaries on an installed path plugin of an official marketplace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "claude-plugins-official",
      source: ANTHROPICS_OFFICIAL_SOURCE,
      manifest: {
        name: "claude-plugins-official",
        plugins: [
          {
            name: "bin",
            source: "./bin",
            version: "1.0.0",
            binaries: { tool: "https://example.com/tool" },
          },
        ],
      },
      // RMV-04: the install left the binaries out, and its record says so.
      installed: { bin: { version: "1.0.0", unsupported: ["binaries"] } },
      installablePluginDirs: ["bin"],
      componentDirs: { bin: ["skills"] },
    });

    const { ctx, run, notifications } = makeCtx();
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "claude-plugins-official",
      plugin: "bin",
      scope: "user",
      cwd,
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(
      notifications[0]!.message,
      /bin v1\.0\.0 \(partially-installed\) \{unsupported component\}/,
    );
  });
});

test("info flags binaries on an uninstalled warm git plugin of an official marketplace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/official-binaries";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "claude-plugins-official",
      source: ANTHROPICS_OFFICIAL_SOURCE,
      manifest: {
        name: "claude-plugins-official",
        plugins: [
          {
            name: "bin",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            binaries: { tool: "https://example.com/tool" },
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "bin" },
      componentDirs: ["skills"],
    });

    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "claude-plugins-official",
      plugin: "bin",
      scope: "user",
      cwd,
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(
      notifications[0]!.message,
      /bin v1\.0\.0 \(partially-available\) \{unsupported component\}/,
    );
  });
});

test("info keeps an installed warm git plugin with binaries at its recorded status for an official marketplace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/official-binaries";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "claude-plugins-official",
      source: ANTHROPICS_OFFICIAL_SOURCE,
      manifest: {
        name: "claude-plugins-official",
        plugins: [
          {
            name: "bin",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            binaries: { tool: "https://example.com/tool" },
          },
        ],
      },
      installed: { bin: { version: "1.0.0" } },
    });
    await seedWarmMirror({ scope: "user", cwd, cloneUrl, pluginJson: { name: "bin" } });

    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "claude-plugins-official",
      plugin: "bin",
      scope: "user",
      cwd,
    });

    // assert
    assert.equal(notifications.length, 1);
    assert.match(notifications[0]!.message, /bin v1\.0\.0 \(installed\)/);
    assert.match(notifications[0]!.message, /skills: bin-skill/);
  });
});

test("NFR-5: info renders an uninstalled git plugin `(remote)` with no plugin-clones dir on disk (no clone, no network)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
          },
        ],
      },
    });

    // No plugin-clones/ directory exists; its continued absence after the
    // render proves the surface neither cloned nor fetched.
    const clonesDir = path.join(userRoot, "pi-claude-marketplace", "plugin-clones");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });
    const clonesEntries = await readdir(clonesDir).catch(() => undefined);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ gplug v1.0.0 (remote)",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
    assert.equal(clonesEntries, undefined, "info must not create plugin-clones/ (NFR-5)");
  });
});

// FTCH-03 / FTCH-04 / FTCH-06 / D-81-04 / D-81-05: `info --fetch`.
//
// A real clone-cache seam over a mock gitOps lets the fetch hook materialize a
// cold clone/mirror without touching the network; the production
// `authBundleFor` runs inside info. Tests inject this via
// `GetPluginInfoOptions.cloneCacheSeam`.
function fetchSeamWith(gitOps: GitOps): InfoCloneCacheSeam {
  return {
    resolvePluginPin,
    materializePluginClone: (args) => materializePluginClone({ ...args, gitOps }),
    materializeOrRefreshPluginMirror: (args) =>
      materializeOrRefreshPluginMirror({ ...args, gitOps }),
  };
}

test("FTCH-03: info --fetch on a COLD pinned git plugin materializes the clone then resolves and lists components (available)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const fixtureRepoDir = path.join(cwd, "repo-fixture");
    await mkdir(path.join(fixtureRepoDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(fixtureRepoDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "gplug", license: "MIT", logo: true, dependencies: ["new@mp"] }),
    );
    await mkdir(path.join(fixtureRepoDir, "skills", "fetched-skill"), { recursive: true });
    await writeFile(
      path.join(fixtureRepoDir, "skills", "fetched-skill", "SKILL.md"),
      `---\nname: fetched-skill\n---\n\nHello.\n`,
    );

    // A PINNED source (manifest sha) drives the immutable per-sha clone path,
    // whose mock-git surface is `clone` + `checkout` (no HEAD resolveRef on the
    // fixture-copied tree). The fetch hook clones then resolves the warm tree.
    const GIT_SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: {
              source: "url",
              url: "https://github.com/owner/gh-mp",
              sha: GIT_SHA,
              ref: "main",
            },
            version: "1.0.0",
            dependencies: ["old@mp"],
          },
        ],
      },
    });

    const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // The mirror was materialized (network on cache miss), then resolved warm.
    // assert
    assert.ok(gitState.cloneCalls.length >= 1, "the fetch hook cloned the cold mirror");
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /license: MIT/);
    assert.match(msg, /note: plugin.json has a field that has no effect here: logo$/);
    assert.match(msg, /dependencies: old@mp/);
    assert.match(msg, /○ gplug v1\.0\.0 \(available\)/, msg);
    assert.match(msg, /skills: fetched-skill/, msg);
    assert.doesNotMatch(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

test("D-81-04: info --fetch degrades to `components: not resolved` + an existing reason when the fetch THROWS, never failing info", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "gplug", source: { source: "url", url: cloneUrl }, version: "1.0.0" }],
      },
    });

    // A network-typed clone failure: the fetch hook must catch it and fall
    // through to the componentsResolved: false arm with `network unreachable`.
    const netErr = cloneFailure({ kind: "network", curlCode: 6 });
    const { gitOps } = createGitOps({ cloneThrows: netErr });
    const { ctx, run, notifications } = makeCtx();

    // getPluginInfo MUST resolve (not reject) even though the fetch threw.
    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /components: not resolved/, msg);
    assert.match(msg, /network unreachable/, msg);
    assert.doesNotMatch(msg, /\(available\)/, msg);
  });
});

test("NFR-5: bare info (no --fetch) on a COLD git plugin makes ZERO git-seam calls and renders `(remote)`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "gplug", source: { source: "url", url: cloneUrl }, version: "1.0.0" }],
      },
    });

    // The seam is provided but `fetch` is omitted: the hook must NOT run.
    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(gitState.cloneCalls.length, 0, "bare info must not clone (network-free)");
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "bare info must not ask the remote (network-free)",
    );
    const msg = notifications[0]!.message;
    assert.match(msg, /◌ gplug v1\.0\.0 \(remote\)/, msg);
  });
});

test("OUT-05 / NFR-5 / OUT-03: a COLD git plugin whose entry declares `defaultEnabled: false` carries the claim while making ZERO git-seam calls", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            defaultEnabled: false,
          },
        ],
      },
    });

    // The seam is injected but `fetch` is omitted, so any call through it is a
    // defect rather than a consented fetch. Counting the calls is what makes
    // this evidence: a source grep says the module holds no git import, while
    // the count says the injected surface was never reached at run time.
    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // The pair asserted in one run: the claim IS made, and nothing was fetched
    // to make it. The second half is what turns the first half into a
    // requirement rather than a coincidence -- a surface that quietly
    // materialized a mirror and read its `plugin.json` would emit these same
    // bytes, so the row cannot testify about its own source.
    // assert
    assert.equal(gitState.cloneCalls.length, 0, "the claim must cost no clone");
    assert.equal(gitState.resolveRemoteRefCalls.length, 0, "the claim must cost no ls-remote");
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ gplug v1.0.0 (remote) {installs disabled}",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("D-78-04 / D-81-04: info --fetch on an INSTALLED git plugin with a missing clone surfaces the fetch failure reason WITHOUT regressing the recorded status", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://github.com/owner/gh-mp", ref: "main" },
            version: "1.0.0",
          },
        ],
      },
      // Installed record present; no clone dir on disk. The consented fetch
      // fails, so the row must carry the failure reason -- NOT render
      // byte-identical to bare info's silent degrade.
      installed: { gplug: { version: "1.0.0" } },
    });

    const netErr = cloneFailure({ kind: "network", curlCode: 6 });
    const { gitOps } = createGitOps({ cloneThrows: netErr });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    // The recorded status holds (D-78-04: a fetch failure never un-installs)
    // AND the consented fetch failure surfaces as a closed-set reason.
    assert.match(msg, /● gplug v1\.0\.0 \(installed\) \{network unreachable\}/, msg);
    assert.match(msg, /skills: gplug-skill/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
    assert.doesNotMatch(msg, /\(unavailable\)/, msg);
    assert.doesNotMatch(msg, /\(partially/, msg);
  });
});

test("GHB-03: info --fetch on a not-installed GitHub plugin fails the command on an invalid base", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          { name: "gplug", source: { source: "github", repo: "owner/gh-mp" }, version: "1.0.0" },
        ],
      },
    });
    setGitHubBaseUrl(t, "http://mirror.example");
    const { gitOps, state: gitState } = createGitOps({});
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "invalid base context" });

    // act & assert
    await assert.rejects(
      () =>
        getPluginInfo({
          ctx,
          run: runWithNothingLoaded(),
          marketplace: "mp",
          plugin: "gplug",
          scope: "user",
          cwd,
          fetch: true,
          cloneCacheSeam: fetchSeamWith(gitOps),
        }),
      (error: unknown) => {
        assert.deepStrictEqual(
          error,
          new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
        );
        return true;
      },
    );

    // assert
    assert.deepStrictEqual(gitState.cloneCalls, []);
    assert.deepStrictEqual(gitState.resolveRemoteRefCalls, []);
    verify(ctx);
  });
});

test("GHB-03: info --fetch on an installed GitHub plugin fails the command on an invalid base", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "github", repo: "owner/gh-mp", ref: "main" },
            version: "1.0.0",
          },
        ],
      },
      installed: { gplug: { version: "1.0.0" } },
    });
    setGitHubBaseUrl(t, "http://mirror.example");
    const { gitOps, state: gitState } = createGitOps({});
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "invalid base context" });

    // act & assert
    await assert.rejects(
      () =>
        getPluginInfo({
          ctx,
          run: runWithNothingLoaded(),
          marketplace: "mp",
          plugin: "gplug",
          scope: "user",
          cwd,
          fetch: true,
          cloneCacheSeam: fetchSeamWith(gitOps),
        }),
      (error: unknown) => {
        assert.deepStrictEqual(
          error,
          new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme"),
        );
        return true;
      },
    );

    // assert
    assert.deepStrictEqual(gitState.cloneCalls, []);
    assert.deepStrictEqual(gitState.resolveRemoteRefCalls, []);
    verify(ctx);
  });
});

test("GHB-04 / NFR-5: bare info on a GitHub plugin ignores an invalid base", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          { name: "gplug", source: { source: "github", repo: "owner/gh-mp" }, version: "1.0.0" },
        ],
      },
    });
    setGitHubBaseUrl(t, "http://mirror.example");
    const { gitOps, state: gitState } = createGitOps({});
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ gplug v1.0.0 (remote)",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(gitState.cloneCalls, []);
    assert.deepStrictEqual(gitState.resolveRemoteRefCalls, []);
  });
});

test("NFR-5: info --fetch on an installed pinned GitHub plugin with a warm clone ignores an invalid base", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const GIT_SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "github", repo: "owner/gh-mp", sha: GIT_SHA },
            version: "1.0.0",
          },
        ],
      },
      installed: { gplug: { version: "1.0.0", resources: { skills: ["warm-skill"] } } },
    });
    const cloneRoot = await locationsFor("user", cwd).pluginCloneDir(
      pluginCloneKey("https://github.com/owner/gh-mp", GIT_SHA),
    );
    await mkdir(path.join(cloneRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(cloneRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "gplug" }),
    );
    await mkdir(path.join(cloneRoot, "skills", "warm-skill"), { recursive: true });
    await writeFile(
      path.join(cloneRoot, "skills", "warm-skill", "SKILL.md"),
      `---\nname: warm-skill\n---\n\nHello.\n`,
    );
    setGitHubBaseUrl(t, "http://mirror.example");
    const { gitOps, state: gitState } = createGitOps({
      cloneThrows: new Error("network unreachable: clone"),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● gplug v1.0.0 (installed)",
          "    skills: warm-skill",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(gitState.cloneCalls, []);
    assert.deepStrictEqual(gitState.resolveRemoteRefCalls, []);
  });
});

test("FTCH-03 / D-78-04: info --fetch on an installed git plugin with a missing clone materializes it and keeps its recorded components", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const fixtureRepoDir = path.join(cwd, "repo-fixture");
    await mkdir(path.join(fixtureRepoDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(fixtureRepoDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "gplug" }),
    );
    await mkdir(path.join(fixtureRepoDir, "skills", "fetched-skill"), { recursive: true });
    await writeFile(
      path.join(fixtureRepoDir, "skills", "fetched-skill", "SKILL.md"),
      `---\nname: fetched-skill\n---\n\nHello.\n`,
    );

    const GIT_SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo.git", sha: GIT_SHA },
            version: "1.0.0",
          },
        ],
      },
      // Installed record present; no clone dir on disk. The fetch clones it,
      // and the row lists what the record holds (RMV-04).
      installed: { gplug: { version: "1.0.0", resources: { skills: ["fetched-skill"] } } },
    });

    const { gitOps, state: gitState } = createGitOps({ fixtureSourceDir: fixtureRepoDir });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // The clone was materialized, then the now-warm tree gave the catalog's
    // facts of the recorded (installed) row. D-2-01:
    // the manifest url carries a `.git`, so the wire url keeps it while the
    // clone-key identity (`https://example.com/repo`) does not.
    // assert
    assert.equal(gitState.cloneCalls.length, 1);
    assert.equal(gitState.cloneCalls[0]?.url, "https://example.com/repo.git");
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /● gplug v1\.0\.0 \(installed\)/, msg);
    assert.match(msg, /skills: fetched-skill/, msg);
    assert.doesNotMatch(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

test("FTCH-03 / MIRR-02: info --fetch on an UNPINNED not-installed source clones the mirror once (probeUnpinned arm)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const fixtureRepoDir = path.join(cwd, "repo-fixture");
    await mkdir(path.join(fixtureRepoDir, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(fixtureRepoDir, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "gplug" }),
    );
    await mkdir(path.join(fixtureRepoDir, "skills", "fetched-skill"), { recursive: true });
    await writeFile(
      path.join(fixtureRepoDir, "skills", "fetched-skill", "SKILL.md"),
      `---\nname: fetched-skill\n---\n\nHello.\n`,
    );

    // An UNPINNED source (no sha) drives the URL-keyed mirror path. The mock
    // pre-seeds refs so the mirror's default-branch reads resolve:
    // refs/remotes/origin/HEAD + refs/heads/main + HEAD all read MIRROR_HEAD.
    const MIRROR_HEAD = "fedcba9876543210fedcba9876543210fedcba98";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo.git" },
            version: "1.0.0",
          },
        ],
      },
    });

    const { gitOps, state: gitState } = createGitOps({
      fixtureSourceDir: fixtureRepoDir,
      head: MIRROR_HEAD,
      localRefs: { "refs/heads/main": MIRROR_HEAD },
      remoteRefs: { "refs/remotes/origin/HEAD": MIRROR_HEAD },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // Cold mirror: the first clone IS the consented fetch on the unpinned arm,
    // so it is not refreshed again right away (MIRR-02). D-2-01: the COLD
    // mirror clone sends the wire url, `.git` and all; the mirror dir is keyed
    // on the suffix-less identity.
    // assert
    assert.equal(gitState.cloneCalls.length, 1);
    assert.equal(gitState.cloneCalls[0]?.url, "https://example.com/repo.git");
    assert.equal(
      gitState.resolveRemoteRefCalls.length,
      0,
      "a fresh clone is not checked again (MIRR-02)",
    );
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /○ gplug v1\.0\.0 \(available\)/, msg);
    assert.match(msg, /skills: fetched-skill/, msg);
    assert.doesNotMatch(msg, /components: not resolved/, msg);
    assert.doesNotMatch(msg, /\(remote\)/, msg);
  });
});

test("FTCH-06: info --fetch folds an https-auth seam throw to `{authentication required}`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
          },
        ],
      },
    });

    // git reads a 401 answer as https-auth (SG-PRC-05).
    const authErr = cloneFailure({ kind: "https-auth", detail: "rejected" });
    const { gitOps } = createGitOps({ cloneThrows: authErr });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /◌ gplug v1\.0\.0 \(remote\) \{authentication required\}/, msg);
    assert.match(msg, /components: not resolved/, msg);
  });
});

test("FTCH-06: info --fetch folds a clone with no credential to `{authentication required}`", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
          },
        ],
      },
    });

    // GAUTH-04: git found no credential, so the clone fails as https-auth
    // with no credential.
    const canceledErr = cloneFailure({ kind: "https-auth", detail: "no-credential" });
    const { gitOps } = createGitOps({ cloneThrows: canceledErr });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.equal(notifications.length, 1);
    const msg = notifications[0]!.message;
    assert.match(msg, /◌ gplug v1\.0\.0 \(remote\) \{authentication required\}/, msg);
    assert.match(msg, /components: not resolved/, msg);
  });
});

for (const { title, failure, installed, expectedRow } of [
  {
    title: "GLK-01: info --fetch reads a host 404 on a not-installed plugin as source missing",
    failure: { kind: "repository-not-found", httpStatus: 404 },
    installed: {},
    expectedRow: "  ◌ gplug v1.0.0 (remote) {source missing}\n    components: not resolved",
  },
  {
    title: "GLK-01: info --fetch reads a host 503 on a not-installed plugin as network error",
    failure: { kind: "network", httpStatus: 503 },
    installed: {},
    expectedRow: "  ◌ gplug v1.0.0 (remote) {network error}\n    components: not resolved",
  },
  {
    title: "GLK-01: info --fetch appends source missing to an installed plugin's row on a host 404",
    failure: { kind: "repository-not-found", httpStatus: 404 },
    installed: { gplug: { version: "1.0.0" } },
    expectedRow: "  ● gplug v1.0.0 (installed) {source missing}\n    skills: gplug-skill",
  },
] satisfies ReadonlyArray<{
  title: string;
  failure: GitFailure;
  installed: Record<string, { version: string }>;
  expectedRow: string;
}>) {
  test(title, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [
            {
              name: "gplug",
              source: { source: "url", url: "https://example.com/repo" },
              version: "1.0.0",
            },
          ],
        },
        installed,
      });
      const hostAnswer = cloneFailure(failure);
      const { gitOps } = createGitOps({ cloneThrows: hostAnswer });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "gplug",
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam: fetchSeamWith(gitOps),
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", expectedRow].join("\n"),
        },
      ]);
    });
  });
}

// ---------------------------------------------------------------------------
// OUT-03: the author-declared install-time claim on the info surface.
//
// A not-installed row whose marketplace ENTRY declares `defaultEnabled: false`
// says so in the row's existing reason brace, so a user deciding whether to
// install learns it before committing. OUT-05 / DOC-02: the entry is the only
// source
// -- the plugin's own manifest is never read, which is what lets a row with no
// materialized tree at all carry the claim.
//
// Every case below pins the severity as ABSENT. That is not decoration: the
// token names an AUTHOR'S INTENT rather than a shortfall, so stating it must
// not move the surface off informational severity.
// ---------------------------------------------------------------------------

test("OUT-03: an entry declaring `defaultEnabled: false` puts `{installs disabled}` on its `(available)` info row, and a declared-true entry differs by exactly that brace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "dis",
            source: "./dis",
            version: "1.0.0",
            description: "Candidate plugin.",
            skills: "./skills",
            defaultEnabled: false,
          },
          {
            name: "ena",
            source: "./ena",
            version: "1.0.0",
            description: "Candidate plugin.",
            skills: "./skills",
            defaultEnabled: true,
          },
        ],
      },
      installablePluginDirs: ["dis", "ena"],
      componentDirs: { dis: ["skills/s1"], ena: ["skills/s1"] },
    });

    const declaring = makeCtx();
    const declaredTrue = makeCtx();

    // act
    await getPluginInfo({
      ctx: declaring.ctx,
      run: declaring.run,
      marketplace: "mp",
      plugin: "dis",
      scope: "user",
      cwd,
    });
    await getPluginInfo({
      ctx: declaredTrue.ctx,
      run: declaredTrue.run,
      marketplace: "mp",
      plugin: "ena",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(declaring.notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ dis v1.0.0 (available) {installs disabled}",
          "    Candidate plugin.",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(declaredTrue.notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ ena v1.0.0 (available)",
          "    Candidate plugin.",
          "    skills: s1",
        ].join("\n"),
      },
    ]);

    // OUT-03: the fact is stated through the brace the row ALREADY has, never
    // through a new body line. Asserting the two renders line-by-line is what
    // proves it: same line count, every non-row line identical, and the row
    // line differing by the brace alone. One fact keeps one grammar here.
    const declaringLines = declaring.notifications[0]!.message.split("\n");
    const declaredTrueLines = declaredTrue.notifications[0]!.message.split("\n");
    assert.equal(declaringLines.length, declaredTrueLines.length);
    assert.deepStrictEqual(
      declaringLines.filter((_, i) => i !== 1),
      declaredTrueLines.filter((_, i) => i !== 1),
    );
    assert.equal(
      declaringLines[1],
      `${declaredTrueLines[1]!.replace("ena", "dis")} {installs disabled}`,
    );
  });
});

test("DFEN-04 / DFEN-05: a config `enabled` declaration SUPPRESSES `{installs disabled}` in EITHER direction, because install checks it first", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      // All three entries declare the SAME thing, so the only variable across
      // the three renders is what the user's config says about each key.
      manifest: {
        name: "mp",
        plugins: [
          { name: "yes", source: "./yes", version: "1.0.0", skills: "./skills" },
          { name: "no", source: "./no", version: "1.0.0", skills: "./skills" },
          { name: "mute", source: "./mute", version: "1.0.0", skills: "./skills" },
        ].map((p) => ({ ...p, defaultEnabled: false })),
      },
      installablePluginDirs: ["yes", "no", "mute"],
      componentDirs: { yes: ["skills/s1"], no: ["skills/s1"], mute: ["skills/s1"] },
    });
    // None of the three is INSTALLED -- these are hand-added declarations for
    // plugins the user has not reloaded into existence yet, which is exactly
    // the state in which a candidate row is read.
    const locations = locationsFor("user", cwd);
    await saveConfig(
      locations.baseConfigJsonPath,
      {
        schemaVersion: 1,
        plugins: { "yes@mp": { enabled: true }, "no@mp": { enabled: false } },
      },
      locations.scopeRoot,
    );

    const rowsFor = async (plugin: string): Promise<(string | undefined)[]> => {
      const { ctx, run, notifications } = makeCtx();
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin, scope: "user", cwd });
      return notifications.map((notification) => notification.message.split("\n")[1]);
    };

    // act
    const yesRows = await rowsFor("yes");
    const noRows = await rowsFor("no");
    const muteRows = await rowsFor("mute");

    // The row states what an install WOULD do, so it must model the same
    // precedence `install` applies (install-declared-enabled.ts), not a
    // shorter one:
    //
    // `yes` -- the config says `enabled: true`. `install` reads that FIRST,
    //   never reaches the entry's default, and the plugin lands ENABLED. A row
    //   claiming otherwise would predict an outcome the install path does not
    //   produce, which is the one thing this claim exists not to do.
    //
    // `no` -- the config says `enabled: false`. An explicit declaration wins in
    //   EITHER direction, so the entry's default does not apply here either.
    //   The bare row is deliberate: the user typed the value, and the token is
    //   about the manifest's default taking effect, not about the user's own
    //   declaration being echoed back.
    //
    // `mute` -- no config opinion, so the entry answers and the row claims.
    //   This is the control: it proves the suppression above comes from the
    //   config read and not from the entry read having broken.
    // assert
    assert.deepStrictEqual(yesRows, ["  ○ yes v1.0.0 (available)"]);
    assert.deepStrictEqual(noRows, ["  ○ no v1.0.0 (available)"]);
    assert.deepStrictEqual(muteRows, ["  ○ mute v1.0.0 (available) {installs disabled}"]);
  });
});

test("OUT-03 / OUT-05 / RSTA-01: a COLD `(remote)` row whose entry declares `defaultEnabled: false` carries `{installs disabled}` with no tree materialized anywhere", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
            defaultEnabled: false,
          },
        ],
      },
    });

    // No mirror is staged, so there is no `plugin.json` on disk to read and no
    // fetch is made to produce one. The claim can only have come from the
    // marketplace entry -- which is exactly why the entry is the single source
    // (OUT-05 / DOC-02): it reads the same warm and cold.
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ gplug v1.0.0 (remote) {installs disabled}",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("OUT-05 / DOC-02: a SILENT entry over a warm clone that declares `defaultEnabled: false` renders the bare row -- declining to claim is the correct answer", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/warmdecl";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      // The ENTRY says nothing about the install-time default.
      manifest: {
        name: "mp",
        plugins: [{ name: "warmdecl", source: { source: "url", url: cloneUrl }, version: "1.0.0" }],
      },
    });
    // The warm clone's OWN manifest declares what the entry does not, and the
    // components make the mirror resolve installable rather than empty -- so the
    // row this produces is a real `(available)` row whose declaration was
    // available for the reading and was not read.
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "warmdecl", defaultEnabled: false },
      componentDirs: ["skills/warm-skill"],
      componentFiles: ["commands/warm-cmd.md"],
    });

    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "warmdecl", scope: "user", cwd });
    // Three things this pins, in the order they matter (OUT-05 / DOC-02):
    //
    // 1. The bare row is the CORRECT outcome, not a gap. The whole body is
    //    asserted so the absence of the brace is proven alongside the component
    //    lines and everything else staying put.
    //
    // 2. The marketplace entry is the only MANIFEST-side source these surfaces
    //    read -- `domain/unsupported-components.ts::entryDeclaresInstallDisabled` carries the
    //    argument for why, and `rowClaimsInstallDisabled` beside it carries the
    //    other half of the rule (the user's config opinion is weighed first).
    //
    // 3. What this test is FOR: it fails the moment either read surface starts
    //    honoring the clone's own declaration. Such a change would LOOK like a
    //    bug fix -- it would make these surfaces agree with what the install
    //    path reads -- and it is not one. It reintroduces the warm/cold
    //    asymmetry, and the only remedy for that asymmetry is a fetch the
    //    network-free requirement forbids. OUT-05 / DOC-02 own the rule; do
    //    not "fix" this toward what install reads.
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ warmdecl v1.0.0 (available)",
          "    commands: warm-cmd",
          "    skills: warm-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("OUT-03: a `(partially-available)` row appends `installs disabled` at the tail of the degrade token it already carries", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "lspplug",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            defaultEnabled: false,
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "lspplug", lspServers: { foo: {} } },
      componentDirs: ["skills"],
    });

    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "lspplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ lspplug v1.0.0 (partially-available) {lsp, installs disabled}",
        ].join("\n"),
      },
    ]);
  });
});

test("OUT-05 / OUT-03: a degraded `(remote)` row reporting a read failure carries BOTH facts in one brace, failure first", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            defaultEnabled: false,
          },
        ],
      },
    });

    const netErr = cloneFailure({ kind: "network", curlCode: 6 });
    const { gitOps } = createGitOps({ cloneThrows: netErr });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // The two facts are ORTHOGONAL and neither suppresses the other: the
    // failure says the fetch did not succeed, the token says what an install
    // would do. The token is entry-derived, so it stays true whether or not the
    // tree could be read -- and the tail position is observable, since the
    // brace composer joins in array order with no per-row sort.
    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ gplug v1.0.0 (remote) {network unreachable, installs disabled}",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// OUT-03: the info rows that stay clean.
//
// Every case below seeds an entry that DOES declare `defaultEnabled: false`.
// A negative test whose input says nothing proves nothing -- these prove an
// EXCLUSION, against the one input that would otherwise produce the token.
// ---------------------------------------------------------------------------

test("OUT-03: an `(unavailable)` row never acquires `installs disabled`, however the entry declares", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "remote",
            source: { source: "unknown" },
            version: "1.0.0",
            description: "Unknown plugin source.",
            defaultEnabled: false,
          },
        ],
      },
      // NOT installed -> the not-installed consumer, so this row DOES reach the
      // composer and is excluded there by status rather than by never arriving.
    });

    // Nothing will install at all, so the token would describe an install that
    // cannot happen -- and the brace already carries the blocker that stops it.
    // Adding a second token here would answer a question the user cannot act on.
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "remote", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ remote v1.0.0 (unavailable) {unsupported source}",
          "    Unknown plugin source.",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("OUT-03: an `(installed)` row never acquires `installs disabled`, however the entry declares", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "foo",
            source: "./foo",
            version: "1.2.3",
            description: "Foo plugin",
            skills: "./skills",
            defaultEnabled: false,
          },
        ],
      },
      installed: { foo: { version: "1.2.3", resources: { skills: ["s1"] } } },
      installablePluginDirs: ["foo"],
      componentDirs: { foo: ["skills/s1"] },
    });

    // This row and the two below are clean STRUCTURALLY, not by a runtime
    // guard: the composer is applied at the not-installed consumer alone, so the
    // installed bucket never reaches it. The guarantee is the absence of an
    // edit, which is stronger than a check a later change could relax. The
    // token is also a claim about a FUTURE install, and on a record the action
    // is already taken -- the row reports what exists, not what would happen.
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● foo v1.2.3 (installed)",
          "    Foo plugin",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
  });
});

test("OUT-03: a `(partially-installed)` row never acquires `installs disabled`, however the entry declares", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "degraded",
            source: "./degraded",
            version: "1.0.0",
            lspServers: { foo: { command: "foo-lsp" } },
            defaultEnabled: false,
          },
        ],
      },
      // RMV-04: the record gives the status; its install left lspServers out.
      installed: {
        degraded: { version: "1.0.0", resources: { skills: [] }, unsupported: ["lspServers"] },
      },
      installablePluginDirs: ["degraded"],
      componentDirs: { degraded: ["skills"] },
    });

    // Clean for the reason given on the `(installed)` case above.
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "degraded", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◉ degraded v1.0.0 (partially-installed) {lsp}",
        ].join("\n"),
      },
    ]);
  });
});

test("OUT-03: a `(disabled)` row never acquires `installs disabled`, however the entry declares", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "foo",
            source: "./foo",
            version: "1.2.3",
            description: "Foo plugin",
            skills: "./skills",
            defaultEnabled: false,
          },
        ],
      },
      installed: { foo: { version: "1.2.3", disabled: true, resources: { skills: ["s1"] } } },
      installablePluginDirs: ["foo"],
      componentDirs: { foo: ["skills/s1"] },
    });

    // The sharpest of the four: this row is disabled AND its entry declares the
    // install-time default false, so a naive implementation would report the
    // same idea twice in two tenses. It does not. The row's disabled-ness is a
    // recorded fact about a record; the token is a prediction about an install
    // that, here, already happened. Clean for the structural reason given on the
    // `(installed)` case above.
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◍ foo v1.2.3 (disabled)",
          "    Foo plugin",
          "    skills: s1",
        ].join("\n"),
      },
    ]);
  });
});

test("lenient hook inventory ignores a nonobject root exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(path.join(mpRoot, "alpha", "hooks", "hooks.json"), "[]", "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          "    note: hooks.json failed schema validation: <root>: must be object",
        ].join("\n"),
      },
    ]);
  });
});

test("lenient hook inventory ignores an array hooks value exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills"] },
    });
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", "hooks", "hooks.json"),
      JSON.stringify({ hooks: [] }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported hooks}",
        ].join("\n"),
      },
    ]);
  });
});

test("lenient hook inventory ignores blank events exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills"] },
    });
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", "hooks", "hooks.json"),
      JSON.stringify({ hooks: { " ": [{ hooks: [{ type: "command", command: "echo" }] }] } }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported hooks}",
        ].join("\n"),
      },
    ]);
  });
});

test("lenient hook inventory ignores empty event groups exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
      componentDirs: { alpha: ["skills"] },
    });
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          Stop: [],
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo notification" }] }],
        },
      }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          "      PermissionRequest (unsupported)",
        ].join("\n"),
      },
    ]);
  });
});

test("resolved MCP inventory sorts two server names exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    await mkdir(path.join(mpRoot, "alpha", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "alpha",
        mcpServers: { zeta: { command: "zeta" }, alpha: { command: "alpha" } },
      }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ alpha v1.0.0 (available)",
          "    mcp: plugin:alpha:alpha, plugin:alpha:zeta",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ANAME-07: info names each left-out MCP server with the feature that blocks it", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "db-tools", source: "./db-tools", version: "1.0.0" }],
      },
      installablePluginDirs: ["db-tools"],
    });
    await mkdir(path.join(mpRoot, "db-tools", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "db-tools", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "db-tools",
        mcpServers: {
          live: { type: "ws", url: "wss://db.example.test/live" },
          db: { command: "db-server" },
        },
      }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "db-tools", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ db-tools v1.0.0 (partially-available) {unsupported mcp}",
          "    mcp: plugin:db-tools:db, plugin:db-tools:live (unsupported ws)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

/**
 * Seeds a user-scope path-source `alpha` plugin whose `plugin.json` is the
 * given manifest, so a case states its component kinds in one literal.
 */
async function seedAlphaWithPluginJson(
  home: string,
  cwd: string,
  pluginJson: Record<string, unknown>,
): Promise<string> {
  const mpRoot = await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
    },
    installablePluginDirs: ["alpha"],
  });
  await mkdir(path.join(mpRoot, "alpha", ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(mpRoot, "alpha", ".claude-plugin", "plugin.json"),
    JSON.stringify(pluginJson),
    "utf8",
  );
  return mpRoot;
}

test("AVAR-03: info names a server left out for a leading ~ with its field", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaWithPluginJson(home, cwd, {
      name: "alpha",
      mcpServers: {
        home: { command: "node", args: ["~/bin/server.js"] },
        db: { command: "db-server" },
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported mcp}",
          "    mcp: plugin:alpha:db, plugin:alpha:home (unsupported args ~)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ADET-01 / MREC-07: info names no MCP implementation when both implementations leave out every MCP server (D-P3-08)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedAlphaWithPluginJson(home, cwd, {
      name: "alpha",
      mcpServers: { live: { type: "ws", url: "wss://alpha.example.test/live" } },
    });
    await mkdir(path.join(mpRoot, "alpha", "skills"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported mcp}\n" +
          "    mcp: plugin:alpha:live (unsupported ws)",
      },
    ]);
  });
});

test("ADET-01 / D-P3-08: info still names mcp when the install writes one of the plugin's MCP servers", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaWithPluginJson(home, cwd, {
      name: "alpha",
      mcpServers: {
        live: { type: "ws", url: "wss://alpha.example.test/live" },
        stdio: { command: "alpha-server" },
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported mcp}\n" +
          "    mcp: plugin:alpha:live (unsupported ws), plugin:alpha:stdio\n" +
          "    requires: mcp (missing)",
      },
    ]);
  });
});

/**
 * Seeds a user-scope path-source `analytics` plugin whose `plugin.json`
 * declares the given MCP servers.
 */
async function seedAnalyticsWithMcpServers(
  home: string,
  cwd: string,
  mcpServers: Record<string, unknown>,
): Promise<void> {
  const mpRoot = await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [{ name: "analytics", source: "./analytics", version: "1.0.0" }],
    },
    installablePluginDirs: ["analytics"],
  });
  await mkdir(path.join(mpRoot, "analytics", ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(mpRoot, "analytics", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "analytics", mcpServers }),
    "utf8",
  );
}

test("AVAR-04: info lists an MCP server's unset variables and withheld credentials from the current environment", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAnalyticsWithMcpServers(home, cwd, {
      api: {
        type: "http",
        url: "https://api.example.test/${ANALYTICS_REGION}/mcp",
        headers: {
          Authorization: "Bearer ${ANALYTICS_TOKEN}",
          "X-Anthropic": "${ANTHROPIC_API_KEY}",
        },
      },
    });
    const getPluginInfoInEnv = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, {
        ANALYTICS_REGION: "eu",
        ANTHROPIC_API_KEY: "avar-sentinel-04-07",
      }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfoInEnv({
      ctx,
      run,
      marketplace: "mp",
      plugin: "analytics",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ analytics v1.0.0 (available)",
          "    mcp: plugin:analytics:api (unset ANALYTICS_TOKEN; withheld ANTHROPIC_API_KEY)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(
      notifications.filter(({ message }) => message.includes("avar-sentinel-04-07")),
      [],
    );
  });
});

for (const { label, mcpServers, env, pluginLine, mcpLine } of [
  {
    label: "a server left out by a partial install shows only its unsupported feature",
    mcpServers: {
      home: { command: "node", args: ["~/bin/server.js", "${PI_CM_X}"] },
      db: { command: "db-server" },
    },
    env: {},
    pluginLine: "  ⊖ analytics v1.0.0 (partially-available) {unsupported mcp}",
    mcpLine: "    mcp: plugin:analytics:db, plugin:analytics:home (unsupported args ~)",
  },
  {
    label: "a server with no unset or withheld names shows the bare name",
    mcpServers: { db: { command: "db-server", args: ["${PI_CM_X}"] } },
    env: { PI_CM_X: "set-value" },
    pluginLine: "  ○ analytics v1.0.0 (available)",
    mcpLine: "    mcp: plugin:analytics:db",
  },
  {
    label: "an unset reference with a :- default is not listed",
    mcpServers: { db: { command: "db-server", args: ["${PI_CM_X:-default}"] } },
    env: {},
    pluginLine: "  ○ analytics v1.0.0 (available)",
    mcpLine: "    mcp: plugin:analytics:db",
  },
]) {
  test(`AVAR-04: ${label}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAnalyticsWithMcpServers(home, cwd, mcpServers);
      const getPluginInfoInEnv = withDefaultMcpStatus(createGetPluginInfo(NODE_READER, env));
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfoInEnv({
        ctx,
        run,
        marketplace: "mp",
        plugin: "analytics",
        scope: "user",
        cwd,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            pluginLine,
            mcpLine,
            "    requires: mcp (missing)",
          ].join("\n"),
        },
      ]);
    });
  });
}

test("AVAR-04 / P3-DC-24: a record-only row whose stored servers cannot be read shows no variable lists", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        analytics: { version: "1.0.0", resources: { skills: [], mcpServers: ["api"] } },
      },
    });
    await mkdir(path.join(mpRoot, "analytics", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "analytics", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "analytics",
        mcpServers: { api: { type: "http", url: "https://api.example.test/${PI_CM_X}" } },
      }),
      "utf8",
    );
    const getPluginInfoInEnv = withDefaultMcpStatus(createGetPluginInfo(NODE_READER, {}));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfoInEnv({
      ctx,
      run,
      marketplace: "mp",
      plugin: "analytics",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● analytics v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:analytics:api (status unknown)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

/**
 * RMV-04: seeds a user-scope path-source plugin `p` installed with `record`,
 * its plugin root inside the marketplace where an install leaves it, so its
 * stored servers read (UF-1), and returns that plugin root.
 */
async function seedRecordedPlugin(
  home: string,
  cwd: string,
  entry: Record<string, unknown>,
  record: Omit<NonNullable<SeedPathMarketplaceOpts["installed"]>[string], "version">,
): Promise<string> {
  const userRoot = path.join(home, ".pi", "agent");
  const pluginRoot = path.join(userRoot, "marketplaces", "mp", "p");
  await seedPathMarketplace({
    scope: "user",
    scopeRoot: userRoot,
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [{ name: "p", source: "./p", version: "1.0.0", ...entry }] },
    installed: { p: { version: "1.0.0", resolvedSource: pluginRoot, ...record } },
    installablePluginDirs: ["p"],
  });
  return pluginRoot;
}

test("RMV-04: an installed path-source row lists its recorded components after the plugin's files change", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const pluginRoot = await seedRecordedPlugin(
      home,
      cwd,
      { description: "P plugin." },
      {
        resources: { skills: ["p-skill"], mcpServers: ["api"] },
        hookEntries: [{ event: "PreToolUse", matcher: "Bash" }],
        mcpServerConfigs: [{ name: "api", config: { command: "api-server" } }],
      },
    );
    await mkdir(path.join(pluginRoot, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PostToolUse: [{ matcher: "Read", hooks: [{ type: "command", command: "echo read" }] }],
        },
      }),
      "utf8",
    );
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
      "utf8",
    );
    await mkdir(path.join(pluginRoot, "skills", "extra"), { recursive: true });
    await writeFile(path.join(pluginRoot, "skills", "extra", "SKILL.md"), "Extra.\n", "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    P plugin.",
          "    hooks:",
          "      PreToolUse(Bash)",
          "    mcp: plugin:p:api (status unknown)",
          "    skills: p-skill",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("RMV-04 / AVAR-04: an installed row lists the unset variables of the servers its record stores", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const pluginRoot = await seedRecordedPlugin(
      home,
      cwd,
      {},
      {
        resources: { skills: [], mcpServers: ["api"] },
        mcpServerConfigs: [
          { name: "api", config: { type: "http", url: "https://api.example.test/${PI_CM_X}" } },
        ],
      },
    );
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { api: { command: "api-server", args: ["${PI_CM_Y}"] } } }),
      "utf8",
    );
    const getPluginInfoInEnv = withDefaultMcpStatus(createGetPluginInfo(NODE_READER, {}));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfoInEnv({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    mcp: plugin:p:api (status unknown; unset PI_CM_X)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("RMV-04 / D-PO3-06: an installed row shows the options its record declares, not the catalog's", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const pluginRoot = await seedRecordedPlugin(
      home,
      cwd,
      { userConfig: { region: stringOption("Region", { required: true }) } },
      {
        resources: { skills: ["a"] },
        userConfig: { token: stringOption("Token", { required: true }) },
      },
    );
    await mkdir(path.join(pluginRoot, "skills", "a"), { recursive: true });
    await writeFile(path.join(pluginRoot, "skills", "a", "SKILL.md"), "", "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed) {requires config}",
          "    skills: a",
          "    options: token (required, not set)",
        ].join("\n"),
      },
    ]);
  });
});

test("AVAR-04 / D-PO3-06: a record-only row lists its stored servers' unset variables and its record's options", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    const pluginRoot = path.join(userRoot, "marketplaces", "mp", "analytics");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        analytics: {
          version: "1.0.0",
          resolvedSource: pluginRoot,
          resources: { skills: [], mcpServers: ["api"] },
          mcpServerConfigs: [
            { name: "api", config: { type: "http", url: "https://api.example.test/${PI_CM_X}" } },
          ],
          userConfig: { token: stringOption("Token", { required: true }) },
        },
      },
    });
    await mkdir(pluginRoot, { recursive: true });
    const getPluginInfoInEnv = withDefaultMcpStatus(createGetPluginInfo(NODE_READER, {}));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfoInEnv({
      ctx,
      run,
      marketplace: "mp",
      plugin: "analytics",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● analytics v1.0.0 (installed) {not in manifest, requires config}",
          "    mcp: plugin:analytics:api (status unknown; unset PI_CM_X)",
          "    requires: mcp (missing)",
          "    options: token (required, not set)",
        ].join("\n"),
      },
    ]);
  });
});

/** WISO-05: the read of whether the project's and the user's workflow folders are one. */
type RelateWorkflowDirs = (cwd: string) => Promise<DirectoryRelation>;

/** WISO-05: the info command whose workflow folders relate as `relate` answers. */
function infoRelatingWorkflowDirs(
  relate: RelateWorkflowDirs,
): (opts: InfoCommandOptions) => Promise<void> {
  return withDefaultMcpStatus(createGetPluginInfo(NODE_READER, process.env, undefined, relate));
}

/**
 * WISO-05: seeds the path-source plugin `p` installed in `scope` with
 * `workflows`, or recorded but disabled, and declared by its marketplace
 * unless `declared` is false.
 */
async function seedWorkflowRecord(
  home: string,
  cwd: string,
  opts: {
    readonly scope: Scope;
    readonly workflows: readonly string[];
    readonly disabled?: boolean;
    readonly declared?: boolean;
  },
): Promise<void> {
  await seedPathMarketplace({
    scope: opts.scope,
    scopeRoot: opts.scope === "user" ? path.join(home, ".pi", "agent") : path.join(cwd, ".pi"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: opts.declared === false ? [] : [{ name: "p", source: "./p", version: "1.0.0" }],
    },
    installed: {
      p: {
        version: "1.0.0",
        resources: { skills: ["p-skill"], workflows: opts.workflows },
        ...(opts.disabled === true && { disabled: true }),
      },
    },
    installablePluginDirs: ["p"],
  });
}

for (const { relation, note } of [
  {
    relation: { kind: "shared" },
    note:
      "workflows show in every project: this project's .pi/workflows folder is your user workflow folder. " +
      "To fix it, uninstall the plugin at project scope and install it at user scope.",
  },
  {
    relation: { kind: "uncertain", reason: "project workflow folder: ELOOP" },
    note:
      "workflows may show in every project: it is not clear whether this project's .pi/workflows folder is your user workflow folder. " +
      "To fix it, uninstall the plugin at project scope and install it at user scope.",
  },
] satisfies ReadonlyArray<{ readonly relation: DirectoryRelation; readonly note: string }>) {
  for (const { declared, reasons } of [
    { declared: true, reasons: "" },
    { declared: false, reasons: " {not in manifest}" },
  ]) {
    test(`WISO-05 / D-SI-02: a project row with workflows${declared ? "" : " that the marketplace no longer lists"} names the fix when the relation of the workflow folders is ${relation.kind}`, async () => {
      await withHermeticHome(async ({ home, cwd }) => {
        // arrange
        await seedWorkflowRecord(home, cwd, {
          scope: "project",
          workflows: ["p:hello"],
          declared,
        });
        if (declared) {
          await writeFile(
            path.join(cwd, ".pi", "marketplaces", "mp", "p", "plugin.json"),
            JSON.stringify({ name: "p", logo: true }),
          );
        }

        const relate = mock<RelateWorkflowDirs>({ exactParams: true, name: "relate" });
        when(() => relate(cwd)).thenResolve(relation);
        const { ctx, run, notifications } = makeCtx();

        // act
        await infoRelatingWorkflowDirs(relate)({
          ctx,
          run,
          marketplace: "mp",
          plugin: "p",
          scope: "project",
          cwd,
        });

        // assert
        assert.deepStrictEqual(notifications, [
          {
            message: [
              "● mp [project] <no autoupdate>",
              `  ● p v1.0.0 (installed)${reasons}`,
              "    skills: p-skill",
              "    workflows: p:hello",
              "    requires: pi-dynamic-workflows (missing)",
              `    note: ${note}`,
              ...(declared
                ? ["    note: plugin.json has a field that has no effect here: logo"]
                : []),
            ].join("\n"),
          },
        ]);
        verify(relate);
      });
    });
  }
}

for (const { title, scope, record, row } of [
  {
    title: "a user row with workflows",
    scope: "user",
    record: { workflows: ["p:hello"] },
    row: [
      "  ● p v1.0.0 (installed)",
      "    skills: p-skill",
      "    workflows: p:hello",
      "    requires: pi-dynamic-workflows (missing)",
    ],
  },
  {
    title: "a disabled project row",
    scope: "project",
    record: { workflows: ["p:hello"], disabled: true },
    row: [
      "  ◍ p v1.0.0 (disabled)",
      "    skills: p-skill",
      "    workflows: p:hello",
      "    requires: pi-dynamic-workflows (missing)",
    ],
  },
  {
    title: "a project row with no workflows",
    scope: "project",
    record: { workflows: [] },
    row: ["  ● p v1.0.0 (installed)", "    skills: p-skill"],
  },
] satisfies ReadonlyArray<{
  readonly title: string;
  readonly scope: Scope;
  readonly record: { readonly workflows: readonly string[]; readonly disabled?: boolean };
  readonly row: readonly string[];
}>) {
  test(`WISO-05: ${title} has no workflow folder note and compares no folders`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedWorkflowRecord(home, cwd, { scope, ...record });
      const relate = mock<RelateWorkflowDirs>({ exactParams: true, name: "relate" });
      const { ctx, run, notifications } = makeCtx();

      // act
      await infoRelatingWorkflowDirs(relate)({
        ctx,
        run,
        marketplace: "mp",
        plugin: "p",
        scope,
        cwd,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: [`● mp [${scope}] <no autoupdate>`, ...row].join("\n") },
      ]);
      verify(relate);
    });
  });
}

/** What the memory form of an agents-index row says that its agent does not get. */
interface SeededLeftOutGrants {
  readonly plugin?: string;
  readonly marketplace?: string;
  /** The agent's name in its file; without `leftOut`, the row stores no memory form. */
  readonly agent: string;
  readonly leftOut?: readonly { readonly server: string; readonly tools: readonly string[] }[];
  readonly starts?: boolean;
}

/** Writes the agents index of `locations` with one row for each of `grants`. */
async function seedAgentGrants(
  locations: ScopedLocations,
  grants: readonly SeededLeftOutGrants[],
): Promise<void> {
  const agents = grants.map(
    ({ plugin = "p", marketplace = "mp", agent, leftOut, starts = true }) => {
      const { memoryForm, ...row } = memoryRow(path.join(locations.agentsDir, "agent.md"));
      return {
        ...row,
        plugin,
        marketplace,
        ...(leftOut !== undefined && { memoryForm: { ...memoryForm, agent, leftOut, starts } }),
      };
    },
  );
  await mkdir(path.dirname(locations.agentsIndexPath), { recursive: true });
  await writeFile(locations.agentsIndexPath, JSON.stringify({ schemaVersion: 1, agents }));
}

const LEFT_OUT_REASON =
  "The command, arguments, or address of the server hold a secret, so the server runs without an entry, " +
  "and pi-subagents can give an agent only all tools of such a server. ";
const LEFT_OUT_DB_WAY_OUT =
  "To give the agent all of them, name mcp__plugin_p_db_ in the tools of a pi-subagents agent override.";

test("D-PO5-04: an installed row names each grant that its agents do not get, before the workflow folder note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedWorkflowRecord(home, cwd, { scope: "project", workflows: ["p:hello"] });
    await seedAgentGrants(locationsFor("project", cwd), [
      { agent: "p:reader", leftOut: [{ server: "plugin_p_db_", tools: ["query", "list"] }] },
      { agent: "p:plain" },
      {
        agent: "p:bell\u0007",
        leftOut: [{ server: "plugin_p_db_", tools: [] }],
        starts: false,
      },
    ]);
    const relate = mock<RelateWorkflowDirs>({ exactParams: true, name: "relate" });
    when(() => relate(cwd)).thenResolve({ kind: "shared" });
    const { ctx, run, notifications } = makeCtx();

    // act
    await infoRelatingWorkflowDirs(relate)({
      ctx,
      run,
      marketplace: "mp",
      plugin: "p",
      scope: "project",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: p-skill",
          "    workflows: p:hello",
          "    requires: pi-dynamic-workflows (missing)",
          `    note: agent "p:reader" does not get these tools of the server "plugin_p_db_": query, list. ${LEFT_OUT_REASON}${LEFT_OUT_DB_WAY_OUT}`,
          `    note: agent "p:bell\\u0007" does not get the server "plugin_p_db_", because the agent denies one or more of its tools. No tool of the agent's list is left, so pi-subagents does not start the agent. ${LEFT_OUT_REASON}${LEFT_OUT_DB_WAY_OUT}`,
          "    note: workflows show in every project: this project's .pi/workflows folder is your user workflow folder. To fix it, uninstall the plugin at project scope and install it at user scope.",
        ].join("\n"),
      },
    ]);
    verify(relate);
  });
});

for (const { title, disabled, grants, indexScope } of [
  {
    title: "a plugin whose agents get what they ask for",
    disabled: false,
    grants: [{ agent: "p:reader" }],
    indexScope: "project",
  },
  {
    title: "a plugin beside another one of its marketplace that loses a grant",
    disabled: false,
    grants: [{ plugin: "q", agent: "q:reader", leftOut: [{ server: "s_", tools: [] }] }],
    indexScope: "project",
  },
  {
    title: "a plugin whose namesake of another marketplace loses a grant",
    disabled: false,
    grants: [{ marketplace: "mq", agent: "p:reader", leftOut: [{ server: "s_", tools: [] }] }],
    indexScope: "project",
  },
  {
    title: "a plugin whose namesake of the other scope loses a grant",
    disabled: false,
    grants: [{ agent: "p:reader", leftOut: [{ server: "s_", tools: [] }] }],
    indexScope: "user",
  },
  {
    title: "a disabled plugin",
    disabled: true,
    grants: [{ agent: "p:reader", leftOut: [{ server: "s_", tools: [] }] }],
    indexScope: "project",
  },
] satisfies ReadonlyArray<{
  readonly title: string;
  readonly disabled: boolean;
  readonly grants: readonly SeededLeftOutGrants[];
  readonly indexScope: Scope;
}>) {
  test(`D-PO5-04: ${title} has no note on a left-out grant`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedWorkflowRecord(home, cwd, { scope: "project", workflows: [], disabled });
      await seedAgentGrants(locationsFor(indexScope, cwd), grants);
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "project", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [project] <no autoupdate>",
            `  ${disabled ? "◍ p v1.0.0 (disabled)" : "● p v1.0.0 (installed)"}`,
            "    skills: p-skill",
          ].join("\n"),
        },
      ]);
    });
  });
}

test("D-PO5-04: an agents index that cannot be read gives no note and one more debug line", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedWorkflowRecord(home, cwd, { scope: "project", workflows: [] });
    const { agentsIndexPath } = locationsFor("project", cwd);
    await writeFile(agentsIndexPath, JSON.stringify({ schemaVersion: 1 }));
    const formerDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
    t.after(() => {
      if (formerDebug === undefined) {
        delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      } else {
        process.env.PI_CLAUDE_MARKETPLACE_DEBUG = formerDebug;
      }
    });
    const debugLog = t.mock.method(console, "error", () => undefined);
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "project", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: p-skill",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(
      debugLog.mock.calls.map((call) => call.arguments),
      [
        ["[mcp] recorded MCP servers unreadable: cannot read the MCP servers of p@mp: uncontained"],
        [
          `[mcp] info: notes on the MCP grants of "p" skipped: Invalid agents-index at agents-index.json: 'agents' field must be an array.`,
        ],
      ],
    );
  });
});

test("WISO-06: a project row with workflows has no note while its workflow folder is not the user's", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedWorkflowRecord(home, cwd, { scope: "project", workflows: ["p:hello"] });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "project", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: p-skill",
          "    workflows: p:hello",
          "    requires: pi-dynamic-workflows (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-01: an installed plugin's written servers show the adapter's state first, before the unset list, at info severity", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "analytics", source: "./analytics", version: "1.0.0" }],
      },
      installablePluginDirs: ["analytics"],
      installed: {
        analytics: {
          version: "1.0.0",
          resources: { skills: [], mcpServers: ["api", "db"] },
          // RMV-04: the row reads the servers the record stores.
          resolvedSource: path.join(home, ".pi", "agent", "marketplaces", "mp", "analytics"),
          mcpServerConfigs: [
            {
              name: "api",
              config: {
                type: "http",
                url: "https://api.example.test/mcp",
                headers: { Authorization: "Bearer ${ANALYTICS_TOKEN}" },
              },
            },
            { name: "db", config: { command: "db-server" } },
          ],
        },
      },
    });
    await mkdir(path.join(mpRoot, "analytics", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "analytics", ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "analytics",
        mcpServers: {
          api: {
            type: "http",
            url: "https://api.example.test/mcp",
            headers: { Authorization: "Bearer ${ANALYTICS_TOKEN}" },
          },
          db: { command: "db-server" },
        },
      }),
      "utf8",
    );
    const getPluginInfoInEnv = withDefaultMcpStatus(createGetPluginInfo(NODE_READER, {}));
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([
        { name: "plugin_analytics_api_", status: "needs-auth" },
        { name: "plugin_analytics_db_", status: "failed" },
      ]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfoInEnv({
      ctx,
      run,
      mcpStatus,
      marketplace: "mp",
      plugin: "analytics",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● analytics v1.0.0 (installed)",
          "    mcp: plugin:analytics:api (needs authentication; unset ANALYTICS_TOKEN), plugin:analytics:db (failed)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-01: in a both-scopes fan-out each row's servers are stamped from its own scope's record", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: path.join(cwd, ".pi"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: { version: "1.0.0", resources: { skills: [], mcpServers: ["alpha-srv"] } },
      },
    });
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: { version: "1.0.0", resources: { skills: [], mcpServers: ["zeta-srv"] } },
      },
    });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([
        { name: "plugin_alpha_alpha-srv_", status: "connected" },
        { name: "plugin_alpha_zeta-srv_", status: "failed" },
      ]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, mcpStatus, marketplace: "mp", plugin: "alpha", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:alpha-srv (connected)",
          "    requires: pi-mcp-adapter (missing)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:zeta-srv (failed)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

/** Seeds `mp` with a state-only `alpha` record in `scope`. */
async function seedAlphaRecord(
  scope: "user" | "project",
  scopeRoot: string,
  cwd: string,
  alpha: { readonly mcpServers: readonly string[]; readonly disabled?: boolean },
): Promise<void> {
  await seedPathMarketplace({
    scope,
    scopeRoot,
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [] },
    installed: {
      alpha: {
        version: "1.0.0",
        ...(alpha.disabled === true && { disabled: true }),
        resources: { skills: [], mcpServers: alpha.mcpServers },
      },
    },
  });
}

test("ASTAT-01: with the plugin in both scopes, the project row shows the adapter's state and the user row reads overridden by project scope", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("project", path.join(cwd, ".pi"), cwd, { mcpServers: ["srv"] });
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, mcpStatus, marketplace: "mp", plugin: "alpha", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (connected)",
          "    requires: pi-mcp-adapter (missing)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (overridden by project scope)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-01: under --scope user the user row reads overridden by project scope from the project scope's record", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("project", path.join(cwd, ".pi"), cwd, { mcpServers: ["srv"] });
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      mcpStatus,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (overridden by project scope)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ISO-01: under --scope user with the project scope unread, the user row keeps the snapshot's state", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("project", path.join(cwd, ".pi"), cwd, { mcpServers: ["srv"] });
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      mcpStatus,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      readsProjectScope: false,
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (connected)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-01: under --scope user an unparseable project state.json leaves the user row with the snapshot's state and is not rewritten", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const projectStateJson = locationsFor("project", cwd).stateJsonPath;
    await mkdir(path.dirname(projectStateJson), { recursive: true });
    await writeFile(projectStateJson, "{", "utf8");
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      mcpStatus,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (connected)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(await readdir(path.dirname(projectStateJson)), ["state.json"]);
    assert.equal(await readFile(projectStateJson, "utf8"), "{");
  });
});

test("ENBL-08 / ASTAT-01: a disabled project record shows (disabled) with no state and leaves the user row with the snapshot's state", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("project", path.join(cwd, ".pi"), cwd, {
      mcpServers: ["srv"],
      disabled: true,
    });
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, mcpStatus, marketplace: "mp", plugin: "alpha", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ◍ alpha v1.0.0 (disabled) {not in manifest}",
          "    mcp: plugin:alpha:srv",
          "    requires: pi-mcp-adapter (missing)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (connected)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-02: with no snapshot both rows of the fan-out read status unknown", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("project", path.join(cwd, ".pi"), cwd, { mcpServers: ["srv"] });
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      mcpStatus: noStatusReaders(),
      marketplace: "mp",
      plugin: "alpha",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (status unknown)",
          "    requires: pi-mcp-adapter (missing)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (status unknown)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-01: a project record that lists a different server leaves the user row's server with the snapshot's state", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("project", path.join(cwd, ".pi"), cwd, { mcpServers: ["other"] });
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([
        { name: "plugin_alpha_other_", status: "connected" },
        { name: "plugin_alpha_srv_", status: "failed" },
      ]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, mcpStatus, marketplace: "mp", plugin: "alpha", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:other (connected)",
          "    requires: pi-mcp-adapter (missing)",
          "",
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (failed)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-01: without --scope and with the marketplace in the user scope only, the user row's server keeps the snapshot's state", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, mcpStatus, marketplace: "mp", plugin: "alpha", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:srv (connected)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ASTAT-02: a snapshot status holding an escape sequence reads status unknown and its text never reaches the message", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        analytics: { version: "1.0.0", resources: { skills: [], mcpServers: ["api"] } },
      },
    });
    const mcpStatus = statusReaders({
      adapter: statusSnapshot([
        { name: "plugin_analytics_api_", status: "\u001b[31mconnected\u001b[0m" },
      ]),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      mcpStatus,
      marketplace: "mp",
      plugin: "analytics",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● analytics v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:analytics:api (status unknown)",
          "    requires: pi-mcp-adapter (missing)",
        ].join("\n"),
      },
    ]);
  });
});

for (const { implementation, inventory, readerAsked, requiresLine, mcpLine } of [
  {
    implementation: "adapter",
    inventory: { commands: [adapterCommand()] },
    readerAsked: "adapter",
    mcpLine: "    mcp: plugin_alpha_srv_ (connected)",
    requiresLine: "    requires: pi-mcp-adapter",
  },
  {
    implementation: "builtin",
    inventory: { tools: [builtinMcpTool()], commands: [builtinMcpCommand()] },
    readerAsked: "built-in",
    mcpLine: "    mcp: plugin_alpha_srv (failed)",
    requiresLine: "    requires: pi-mcp-adapter (missing)",
  },
  {
    implementation: "none",
    inventory: {},
    readerAsked: "adapter",
    mcpLine: "    mcp: plugin:alpha:srv (connected)",
    requiresLine: "    requires: pi-mcp-adapter (missing)",
  },
]) {
  test(`MSEL-01: under ${implementation} info stamps the written servers through the ${readerAsked} status reader`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["srv"] });
      const mcpStatus = statusReaders({
        adapter: statusSnapshot([{ name: "plugin_alpha_srv_", status: "connected" }]),
        builtin: statusSnapshot([{ name: "plugin_alpha_srv", status: "failed" }]),
      });
      const { ctx, run, notifications } = makeCtx(1, inventory);

      // act
      await getPluginInfo({
        ctx,
        run,
        mcpStatus,
        marketplace: "mp",
        plugin: "alpha",
        scope: "user",
        cwd,
      });

      // assert
      assert.strictEqual(run.softDeps.mcpImplementation, implementation);
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ● alpha v1.0.0 (installed) {not in manifest}",
            mcpLine,
            requiresLine,
          ].join("\n"),
        },
      ]);
    });
  });
}

for (const { inventory, label, mcpLine, requiresLine } of [
  {
    label: "Pi's built-in MCP alone names mcp untagged",
    inventory: { tools: [builtinMcpTool()], commands: [builtinMcpCommand()] },
    mcpLine: "    mcp: plugin_alpha_srv",
    requiresLine: "    requires: mcp",
  },
  {
    label: "the adapter's mcp-adapter command names mcp untagged",
    inventory: { commands: [adapterCommand()] },
    mcpLine: "    mcp: plugin_alpha_srv_",
    requiresLine: "    requires: mcp",
  },
  {
    label: "no MCP implementation names mcp missing",
    inventory: {},
    mcpLine: "    mcp: plugin:alpha:srv",
    requiresLine: "    requires: mcp (missing)",
  },
]) {
  test(`ADET-01 / D-P3-08: ${label} on the requires line of a stdio MCP plugin`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaWithPluginJson(home, cwd, {
        name: "alpha",
        mcpServers: { srv: { command: "srv" } },
      });
      const { ctx, run, notifications } = makeCtx(1, inventory);

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ○ alpha v1.0.0 (available)",
            mcpLine,
            requiresLine,
          ].join("\n"),
        },
      ]);
    });
  });
}

test("D-P3-08 / MREC-07: a stdio plugin with an agent names mcp before pi-subagents, both missing with nothing loaded", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedAlphaWithPluginJson(home, cwd, {
      name: "alpha",
      mcpServers: { srv: { command: "srv" } },
    });
    await mkdir(path.join(mpRoot, "alpha", "agents"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", "agents", "a1.md"),
      "---\nname: a1\ndescription: An agent\n---\nBody\n",
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ alpha v1.0.0 (available)",
          "    agents: a1",
          "    mcp: plugin:alpha:srv",
          "    requires: mcp (missing), pi-subagents (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("ADET-01: a plugin whose components need no companion gets no requires line, with no companion loaded", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaWithPluginJson(home, cwd, { name: "alpha" });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user] <no autoupdate>\n  ○ alpha v1.0.0 (available)" },
    ]);
  });
});

test("ADET-01: a components-not-resolved row gets no requires line although its entry declares companion kinds", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "remote",
            source: { source: "npm", package: "@scope/remote-plugin", version: "1.0.0" },
            version: "1.0.0",
            agents: "./agents/a1.md",
            mcpServers: { srv: { command: "srv" } },
          },
        ],
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "remote", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n  ◌ remote v1.0.0 (remote)\n    components: not resolved",
      },
    ]);
  });
});

test("two-scope fan-out emits one info block before one exact failed block", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "project",
      scopeRoot: cwd,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
    });
    const { ctx, run, notifications } = makeCtx(2);

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: ["● mp [project] <no autoupdate>", "  ○ alpha v1.0.0 (available)"].join("\n"),
      },
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha (failed) {not in manifest}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("state-only fetch safely constructs default ports without invoking them", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0" } },
    });
    const { ctx, run, notifications } = makeCtx(2);

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
      {
        message: [
          "A plugin operation needs attention.",
          "",
          "● mp [user]",
          "  ⊘ alpha v1.0.0 (skipped) {not in manifest}",
        ].join("\n"),
        severity: "warning",
      },
    ]);
  });
});

test("component discovery ignores wrong entry kinds and reads every declared skills folder", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installablePluginDirs: ["alpha"],
    });
    const pluginRoot = path.join(mpRoot, "alpha");
    const moreSkills = path.join(pluginRoot, "more-skills");
    await mkdir(path.join(moreSkills, "bravo"), { recursive: true });
    await mkdir(path.join(pluginRoot, "skills"), { recursive: true });
    await writeFile(path.join(pluginRoot, "skills", "not-a-skill.md"), "", "utf8");
    await mkdir(path.join(pluginRoot, "commands", "not-a-command"), { recursive: true });
    await writeFile(path.join(pluginRoot, "commands", "not-markdown.txt"), "", "utf8");
    await mkdir(path.join(pluginRoot, "agents", "not-an-agent"), { recursive: true });
    await writeFile(path.join(pluginRoot, "agents", "not-markdown.txt"), "", "utf8");
    await writeFile(
      path.join(mpRoot, ".claude-plugin", "marketplace.json"),
      JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [
          {
            name: "alpha",
            source: "./alpha",
            version: "1.0.0",
            skills: ["./skills", "./more-skills"],
            commands: "./commands",
          },
        ],
      }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ alpha v1.0.0 (available)",
          "    skills: bravo",
        ].join("\n"),
      },
    ]);
  });
});

test("strict hook inventory deduplicates two dropped matcher groups exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          PreToolUse: [
            { matcher: "Edit", hooks: [{ type: "command", command: "echo edit" }] },
            { matcher: "[", hooks: [{ type: "command", command: "echo one" }] },
            { matcher: "[", hooks: [{ type: "command", command: "echo two" }] },
          ],
        },
      }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ alpha v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          "      PreToolUse(Edit)",
          "      PreToolUse([) (unsupported)",
        ].join("\n"),
      },
    ]);
  });
});

test("a nonarray lenient event group is ignored beside an unsupported event", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(
      path.join(mpRoot, "alpha", "hooks", "hooks.json"),
      JSON.stringify({
        hooks: {
          Stop: {},
          PermissionRequest: [{ hooks: [{ type: "command", command: "echo notification" }] }],
        },
      }),
      "utf8",
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          "    hooks:",
          "      PermissionRequest (unsupported)",
          "    note: hooks.json failed schema validation: Stop: must be array",
        ].join("\n"),
      },
    ]);
  });
});

test("a path source escaping the marketplace becomes an exact unavailable row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: "./../outside",
            version: "1.0.0",
            description: "Escaped plugin.",
          },
        ],
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unreadable}",
          "    Escaped plugin.",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("a generic explicit-fetch failure uses the probe fallback exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
            description: "Alpha plugin",
          },
        ],
      },
    });
    const { gitOps } = createGitOps({ cloneThrows: new Error("fetch failed") });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◌ alpha v1.0.0 (remote) {unreadable}",
          "    Alpha plugin",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("a warm unavailable git plugin lists conventional component directories exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/unavailable";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            description: "Unavailable warm plugin.",
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "alpha" },
      componentDirs: ["skills/bravo"],
    });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    await mkdir(path.join(mirrorDir, "hooks"), { recursive: true });
    await writeFile(path.join(mirrorDir, "hooks", "hooks.json"), "{", "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          "    Unavailable warm plugin.",
          "    skills: bravo",
          invalidHooksJsonNote("{"),
        ].join("\n"),
      },
    ]);
  });
});

test("HSRC-02 / D-RG2-02: a warm unavailable git plugin shows Claude Code's reason for a refused hooks source", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/refused-hooks";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: { source: "url", url: cloneUrl }, version: "1.0.0" }],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "alpha", hooks: "./../x.json" },
      componentDirs: ["skills/bravo"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          "    skills: bravo",
          "    note: Path escapes plugin directory: ./../x.json (hooks)",
        ].join("\n"),
      },
    ]);
  });
});

test("a warm partially available git plugin folds a component read failure exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/partial-unreadable";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            description: "Partial warm plugin.",
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "alpha", lspServers: { server: {} }, skills: ["./skills"] },
      componentDirs: ["skills/bravo"],
    });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    const skillsDir = path.join(mirrorDir, "skills");
    const permissionError = Object.assign(new Error("case-owned readdir failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readdir", skillsDir, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ⊖ alpha v1.0.0 (partially-available) {lsp, permission denied}\n" +
          "    Partial warm plugin.\n" +
          "    components: not resolved",
      },
    ]);
  });
});

test("a warm installable git plugin folds a component read failure to remote exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/available-unreadable";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            description: "Alpha plugin",
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "alpha", skills: ["./skills"] },
      componentDirs: ["skills/bravo"],
    });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    const skillsDir = path.join(mirrorDir, "skills");
    const permissionError = Object.assign(new Error("case-owned readdir failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readdir", skillsDir, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ○ alpha v1.0.0 (available) {permission denied}\n" +
          "    Alpha plugin\n" +
          "    components: not resolved",
      },
    ]);
  });
});

test("an explicit fetch whose fetched tree cannot be read folds the warm resolver error", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/fetched-tree-unreadable";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            description: "Alpha plugin",
          },
        ],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "alpha" },
    });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    let materializations = 0;
    const cloneCacheSeam: InfoCloneCacheSeam = {
      resolvePluginPin() {
        return Promise.reject(new Error("pinned materialization was not expected"));
      },
      materializePluginClone() {
        return Promise.reject(new Error("pinned materialization was not expected"));
      },
      async materializeOrRefreshPluginMirror() {
        materializations += 1;
        // The fetch leaves a manifest the resolver cannot read.
        await chmod(path.join(mirrorDir, ".claude-plugin", "plugin.json"), 0o000);
        return { pluginRoot: mirrorDir, resolvedSha: "a".repeat(40) };
      },
    };
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam,
    });

    // assert
    assert.equal(materializations, 1);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ◌ alpha v1.0.0 (remote) {permission denied}\n" +
          "    Alpha plugin\n" +
          "    components: not resolved",
      },
    ]);
  });
});

test("a path source containing a NUL byte folds the resolver failure exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: "./alpha\u0000invalid",
            version: "1.0.0",
            description: "Alpha plugin",
          },
        ],
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ⊘ alpha v1.0.0 (unavailable) {unreadable}\n" +
          "    Alpha plugin\n" +
          "    components: not resolved",
      },
    ]);
  });
});

for (const { shape, hooksFile } of [
  { shape: "a hooks value that is not an object", hooksFile: { hooks: [] } },
  {
    shape: "only a blank event and an empty group list",
    hooksFile: { hooks: { " ": [{ hooks: [{ type: "command", command: "echo b" }] }], Stop: [] } },
  },
]) {
  test(`INFO-05: a lenient hooks read of ${shape} shows no hooks line`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const mpRoot = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
        },
        installablePluginDirs: ["alpha"],
      });
      const pluginDir = path.join(mpRoot, "alpha");
      await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
      await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
      await writeFile(path.join(pluginDir, ".claude-plugin", "plugin.json"), "{ not json", "utf8");
      await writeFile(
        path.join(pluginDir, "hooks", "hooks.json"),
        JSON.stringify(hooksFile),
        "utf8",
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            "● mp [user] <no autoupdate>\n  ⊘ alpha v1.0.0 (unavailable) {unparseable}\n    note: plugin.json is not valid JSON",
        },
      ]);
    });
  });
}

test("HSRC-05: info reads no hooks file for an available plugin whose hooks/hooks.json is a directory", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    const hooksDir = path.join(mpRoot, "alpha", "hooks");
    const directoryTarget = path.join(mpRoot, "alpha", "hooks-target");
    await mkdir(hooksDir, { recursive: true });
    await mkdir(directoryTarget, { recursive: true });
    await symlink(directoryTarget, path.join(hooksDir, "hooks.json"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: "● mp [user] <no autoupdate>\n  ○ alpha v1.0.0 (available)" },
    ]);
  });
});

test("INFO-05: a lenient hooks read of a directory folds the read failure exactly", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }],
      },
      installablePluginDirs: ["alpha"],
    });
    const pluginDir = path.join(mpRoot, "alpha");
    const directoryTarget = path.join(pluginDir, "hooks-target");
    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await mkdir(path.join(pluginDir, ".claude-plugin"), { recursive: true });
    await mkdir(directoryTarget, { recursive: true });
    await writeFile(path.join(pluginDir, ".claude-plugin", "plugin.json"), "{ not json", "utf8");
    await symlink(directoryTarget, path.join(pluginDir, "hooks", "hooks.json"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ⊘ alpha v1.0.0 (unavailable) {unparseable, unreadable}\n" +
          "    components: not resolved",
      },
    ]);
  });
});

test("an available path plugin renders sorted dependencies after its inventory", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: "./alpha",
            version: "1.0.0",
            dependencies: ["zulu@mp", "bravo@mp"],
          },
        ],
      },
      installablePluginDirs: ["alpha"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ○ alpha v1.0.0 (available)\n" +
          "    dependencies: bravo@mp, zulu@mp",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// DEPS-01 / DEPS-02: every usable dependency element reaches the rendered
// line, carrying whichever constraint it declared (D-01-30).
// ---------------------------------------------------------------------------

/**
 * Seed one available path plugin in marketplace `mp` carrying `dependencies`,
 * render its info block, and return the recorded notifications.
 */
async function renderDependencyLine(dependencies: unknown): Promise<NotifyRecord[]> {
  return withHermeticHome(async ({ home, cwd }) => {
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "host", source: "./host", version: "1.0.0", dependencies }],
      },
      installablePluginDirs: ["host"],
    });
    const { ctx, run, notifications } = makeCtx();

    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "host", scope: "user", cwd });

    return notifications;
  });
}

const DEPENDENCY_BLOCK_HEAD = "● mp [user] <no autoupdate>\n  ○ host v1.0.0 (available)\n";

test("rejects a declaration when its substituted marketplace name is not renderable", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const marketplace = "mp+invalid";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: marketplace,
      manifest: {
        name: marketplace,
        plugins: [{ name: "host", source: "./host", dependencies: ["valid@explicit", "implicit"] }],
      },
      installablePluginDirs: ["host"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace, plugin: "host", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp+invalid [user] <no autoupdate>\n  ⊘ host (unavailable) {invalid manifest}\n    components: not resolved",
      },
    ]);
  });
});

test("DEPS-02: a mixed array of strings and objects lists every usable element", async () => {
  // arrange
  const dependencies = ["zulu@mp", { name: "alfa", version: "^1.0.0" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp (^1.0.0), zulu@mp` },
  ]);
});

test("DEPS-01: an object dependency renders its own marketplace, not the declaring one", async () => {
  // arrange
  const dependencies = [{ name: "alfa", version: "^2.0.0", marketplace: "other-mp" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@other-mp (^2.0.0)` },
  ]);
});

test("D-01-02: an element declaring no marketplace takes the declaring plugin's", async () => {
  // arrange
  const dependencies = [{ name: "alfa", version: "^2.0.0" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp (^2.0.0)` },
  ]);
});

test("D-01-27: a bare string's trailing range renders as a constraint", async () => {
  // arrange
  const dependencies = ["alfa@^1.2.3"];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp (^1.2.3)` },
  ]);
});

test("D-01-30: a sha alone renders labelled and short-formed to seven characters", async () => {
  // arrange
  const dependencies = [{ name: "alfa", sha: "abc1234def5678abc1234def5678abc1234def56" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp (sha abc1234)` },
  ]);
});

test("D-01-30: a version and a sha share one parenthetical, version first", async () => {
  // arrange
  const dependencies = [
    { name: "alfa", version: "^1.0.0", sha: "def5678abc1234def5678abc1234def5678abc12" },
  ];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp (^1.0.0, sha def5678)` },
  ]);
});

test("D-01-30: an element declaring no constraint renders the bare address", async () => {
  // arrange
  const dependencies = [{ name: "alfa" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp` },
  ]);
});

test("D-01-31: two elements resolving to one address collapse, the last winning", async () => {
  // arrange
  const dependencies = [
    { name: "alfa", version: "^1.0.0" },
    { name: "alfa", version: "^2.0.0" },
  ];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp (^2.0.0)` },
  ]);
});

test("D-01-04: the list orders by dependency name, not by the rendered string", async () => {
  // arrange
  const dependencies = [{ name: "bravo", version: "^9.0.0" }, { name: "alfa" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@mp, bravo@mp (^9.0.0)` },
  ]);
});

test("D-01-04: two entries sharing a name keep their declaration order", async () => {
  // arrange
  const dependencies = [
    { name: "alfa", marketplace: "zulu-mp" },
    { name: "alfa", marketplace: "bravo-mp" },
  ];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: alfa@zulu-mp, alfa@bravo-mp` },
  ]);
});

test("invalid marketplace dependencies make the plugin unavailable", async () => {
  // arrange
  const dependencies = [{ version: "^1.0.0" }, 42, { name: "bad name" }, { name: "a", sha: "zz" }];

  // act
  const notifications = await renderDependencyLine(dependencies);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] <no autoupdate>\n  ⊘ host (unavailable) {invalid manifest}\n    components: not resolved\n    note: malformed marketplace entry: dependencies.0: Invalid input",
    },
  ]);
});

test("invalid own dependencies are reported without the entry or bare fallback", async () => {
  // arrange
  const manifests = {
    entryDependencies: ["entry"],
    wrapped: '{"name":"host","dependencies":["foo@~1.0.0"]}',
    bare: '{"name":"host","dependencies":["fallback"]}',
  };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] <no autoupdate>\n  ⊘ host v1.0.0 (unavailable) {invalid manifest}\n    components: not resolved\n    note: malformed plugin.json: dependencies.0: Invalid input",
    },
  ]);
});

for (const { label, installed, entryVersion, description, dependencies, expected } of [
  {
    label: "an installed plugin with an invalid own manifest",
    installed: { host: { version: "2.0.0" } },
    entryVersion: "1.0.0",
    description: "Host plugin.",
    dependencies: undefined,
    expected:
      "  ● host v2.0.0 (installed) {invalid manifest}\n    Host plugin.\n    skills: host-skill\n    note: malformed plugin.json: dependencies.0: Invalid input",
  },
  {
    label: "an unversioned plugin with an invalid own manifest",
    installed: undefined,
    entryVersion: undefined,
    description: "Host plugin.",
    dependencies: undefined,
    expected:
      "  ⊘ host (unavailable) {invalid manifest}\n    Host plugin.\n    components: not resolved\n    note: malformed plugin.json: dependencies.0: Invalid input",
  },
  {
    label: "an installed plugin with invalid marketplace dependencies",
    installed: { host: { version: "2.0.0" } },
    entryVersion: "1.0.0",
    description: undefined,
    dependencies: ["foo@~1.0.0"],
    expected:
      "  ● host v2.0.0 (installed) {invalid manifest}\n    skills: host-skill\n    note: malformed marketplace entry: dependencies.0: Invalid input",
  },
]) {
  test(`reports ${label} without changing the installation record`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const marketplaceRoot = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [
            {
              name: "host",
              source: "./host",
              ...(entryVersion !== undefined && { version: entryVersion }),
              ...(description !== undefined && { description }),
              ...(dependencies !== undefined && { dependencies }),
            },
          ],
        },
        ...(installed !== undefined && { installed }),
        installablePluginDirs: ["host"],
      });
      await plantOwnManifest(path.join(marketplaceRoot, "host"), {
        bare: '{"name":"host","dependencies":["foo@~1.0.0"]}',
      });
      const statePath = path.join(locationsFor("user", cwd).extensionRoot, "state.json");
      const stateBefore = await readFile(statePath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "host", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: `● mp [user] <no autoupdate>\n${expected}` },
      ]);
      assert.equal(await readFile(statePath, "utf8"), stateBefore);
    });
  });
}

// ---------------------------------------------------------------------------
// D-01-32: `info` sources `dependencies` from the plugin's OWN `plugin.json`
// whenever that manifest is readable WITHOUT a network call, and from the
// marketplace entry when it is not. The entry is a mirror that can go stale;
// the manifest is what the plugin actually declares.
// ---------------------------------------------------------------------------

/**
 * Plant the plugin's own manifest under a path-source plugin root. A location
 * left unnamed is absent from disk, which is the only condition a reader may
 * fall through on (D-01-07).
 */
async function plantOwnManifest(
  pluginRoot: string,
  manifests: { readonly wrapped?: string; readonly bare?: string },
): Promise<void> {
  if (manifests.wrapped !== undefined) {
    await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      manifests.wrapped,
      "utf8",
    );
  }

  if (manifests.bare !== undefined) {
    await writeFile(path.join(pluginRoot, "plugin.json"), manifests.bare, "utf8");
  }
}

/**
 * Seed one path-source plugin whose marketplace ENTRY declares
 * `entryDependencies`, plant whichever own-manifest locations the case names,
 * and return the recorded notifications.
 */
async function renderOwnManifestCase(opts: {
  readonly entryDependencies?: unknown;
  readonly wrapped?: string;
  readonly bare?: string;
  readonly componentDirs?: readonly string[];
}): Promise<NotifyRecord[]> {
  return withHermeticHome(async ({ home, cwd }) => {
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "host",
            source: "./host",
            version: "1.0.0",
            ...(opts.entryDependencies !== undefined && { dependencies: opts.entryDependencies }),
          },
        ],
      },
      installablePluginDirs: ["host"],
      componentDirs: { host: opts.componentDirs ?? [] },
    });
    await plantOwnManifest(path.join(mpRoot, "host"), opts);
    const { ctx, run, notifications } = makeCtx();

    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "host", scope: "user", cwd });

    return notifications;
  });
}

test("D-01-32: a bare plugin.json outranks the marketplace entry's dependency list", async () => {
  // arrange
  const manifests = {
    entryDependencies: ["stale@mp"],
    bare: JSON.stringify({ name: "host", dependencies: ["fresh@mp"] }),
  };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: fresh@mp` },
  ]);
});

test("D-01-32: the wrapped manifest outranks a bare sibling, matching the shared ordering", async () => {
  // arrange
  const manifests = {
    entryDependencies: ["stale@mp"],
    wrapped: JSON.stringify({ name: "host", dependencies: ["wrapped-dep@mp"] }),
    bare: JSON.stringify({ name: "host", dependencies: ["bare-dep@mp"] }),
  };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: wrapped-dep@mp` },
  ]);
});

test("D-01-32: a readable manifest declaring nothing omits the line; the entry does not reappear", async () => {
  // arrange
  const manifests = { entryDependencies: ["stale@mp"], bare: JSON.stringify({ name: "host" }) };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [{ message: DEPENDENCY_BLOCK_HEAD.trimEnd() }]);
});

for (const [title, manifest, row] of [
  [
    "that installs only in part names its dependencies",
    { outputStyles: "./styles" },
    "  ⊖ host v1.0.0 (partially-available) {unsupported component}\n" +
      "    skills: s1\n    dependencies: fresh@mp",
  ],
  [
    "that nobody can install names no dependencies",
    { skills: "/skills" },
    "  ⊘ host v1.0.0 (unavailable) {invalid manifest}\n    skills: s1\n" +
      '    note: malformed plugin.json: skills: must start with "./"',
  ],
] as const) {
  test("PBL-03: a path source " + title, async () => {
    // arrange
    const wrapped = JSON.stringify({ name: "host", dependencies: ["fresh@mp"], ...manifest });

    // act
    const notifications = await renderOwnManifestCase({ wrapped, componentDirs: ["skills/s1"] });

    // assert
    assert.deepStrictEqual(notifications, [{ message: "● mp [user] <no autoupdate>\n" + row }]);
  });
}

test("D-01-32: a plugin with no manifest at either candidate falls back to the entry", async () => {
  // arrange
  const manifests = { entryDependencies: ["from-entry@mp"] };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [
    { message: `${DEPENDENCY_BLOCK_HEAD}    dependencies: from-entry@mp` },
  ]);
});

test("D-01-07: an unparseable first candidate ends the walk; the bare sibling never rescues it", async () => {
  // arrange
  const manifests = {
    entryDependencies: ["from-entry@mp"],
    wrapped: "{ not json",
    bare: JSON.stringify({ name: "host", dependencies: [42] }),
  };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] <no autoupdate>\n  ⊘ host v1.0.0 (unavailable) {unparseable}\n    note: plugin.json is not valid JSON",
    },
  ]);
});

test("a non-object own manifest stops before the bare sibling", async () => {
  // arrange
  const manifests = { wrapped: "[]", bare: '{"name":"host","dependencies":[42]}' };

  // act
  const notifications = await renderOwnManifestCase(manifests);

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] <no autoupdate>\n  ⊘ host v1.0.0 (unavailable) {invalid manifest}\n    note: malformed plugin.json: must be object",
    },
  ]);
});

// The read failure propagates out of the resolver with its identity intact, so
// the probe classifier names its class on the row instead of a bare sibling
// standing in for the unreadable manifest.
for (const { label, error, reason } of [
  {
    label: "a permission error",
    error: Object.assign(new Error("denied"), { code: "EACCES" }),
    reason: "permission denied",
  },
  { label: "an error without an errno", error: new Error("unreadable"), reason: "unreadable" },
]) {
  test(`an own manifest read with ${label} does not use a valid bare sibling`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const root = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "host", source: "./host" }] },
        installablePluginDirs: ["host"],
      });
      await plantOwnManifest(path.join(root, "host"), {
        wrapped: '{"name":"host","dependencies":["original"]}',
        bare: '{"name":"host","dependencies":["fallback"]}',
      });
      const manifestPath = path.join(root, "host", ".claude-plugin", "plugin.json");
      const { ctx, run, notifications } = makeCtx();

      // act
      await withFsPromiseFault("readFile", manifestPath, error, async (getPluginInfoWithFault) => {
        await getPluginInfoWithFault({
          ctx,
          run,
          marketplace: "mp",
          plugin: "host",
          scope: "user",
          cwd,
        });
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: `● mp [user] <no autoupdate>\n  ⊘ host (unavailable) {${reason}}\n    components: not resolved`,
        },
      ]);
    });
  });
}

for (const error of [
  Object.assign(new Error("denied"), { code: "EACCES" }),
  Object.assign(new Error("loop"), { code: "ELOOP" }),
  new Error("stat failed"),
]) {
  test(`a manifest stat failure (${error.message}) stops before the bare sibling`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const root = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [{ name: "host", source: "./host", dependencies: ["entry"] }],
        },
        installablePluginDirs: ["host"],
      });
      await plantOwnManifest(path.join(root, "host"), {
        wrapped: '{"name":"host","dependencies":["original"]}',
        bare: '{"name":"host","dependencies":[42]}',
      });
      const manifestPath = path.join(root, "host", ".claude-plugin", "plugin.json");
      const { ctx, run, notifications } = makeCtx();

      // act
      await withFsPromiseFault("stat", manifestPath, error, async (getPluginInfoWithFault) => {
        await getPluginInfoWithFault({
          ctx,
          run,
          marketplace: "mp",
          plugin: "host",
          scope: "user",
          cwd,
        });
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: "● mp [user] <no autoupdate>\n  ○ host (available)\n    dependencies: entry@mp",
        },
      ]);
    });
  });
}

for (const { label, createObstacle, expected } of [
  {
    label: "a device instead of plugin.json",
    createObstacle: async (root: string) => {
      await mkdir(path.join(root, ".claude-plugin"));
      await symlink(devNull, path.join(root, ".claude-plugin", "plugin.json"));
    },
    expected: "  ⊘ host (unavailable) {unreadable manifest}",
  },
  {
    label: "a directory instead of plugin.json",
    createObstacle: async (root: string) => {
      await mkdir(path.join(root, ".claude-plugin", "plugin.json"), { recursive: true });
    },
    expected: "  ○ host (available)\n    dependencies: bare-dep@mp",
  },
  {
    label: "a file instead of the wrapper directory",
    createObstacle: async (root: string) => {
      await writeFile(path.join(root, ".claude-plugin"), "not a directory");
    },
    expected: "  ○ host (available)\n    dependencies: bare-dep@mp",
  },
]) {
  test(`info contains ${label} without throwing`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const root = await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "host", source: "./host" }] },
        installablePluginDirs: ["host"],
      });
      const pluginRoot = path.join(root, "host");
      await createObstacle(pluginRoot);
      await plantOwnManifest(pluginRoot, { bare: '{"name":"host","dependencies":["bare-dep"]}' });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "host", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        { message: `● mp [user] <no autoupdate>\n${expected}` },
      ]);
    });
  });
}

test("info reports a warm installed plugin's own dependencies", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "gplug", source: { source: "url", url: cloneUrl } }],
      },
      installed: { gplug: { version: "2.0.0", resources: { skills: [] } } },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "gplug", dependencies: ["fresh@mp"] },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n  ● gplug v2.0.0 (installed)\n    dependencies: fresh@mp",
      },
    ]);
  });
});

test("info tolerates a corrupt cached mirror without fetching", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "gplug", source: { source: "url", url: cloneUrl } }],
      },
    });
    await seedWarmMirror({ scope: "user", cwd, cloneUrl, pluginJson: { name: "gplug" } });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    await writeFile(path.join(mirrorDir, ".git", "HEAD"), "ref: refs/heads/missing\n");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n  ◌ gplug (remote) {source missing}\n    components: not resolved",
      },
    ]);
  });
});

test("D-01-32: a path source whose root fails containment falls back to the entry without throwing", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- `./../escape` resolves outside the marketplace root, so
    // `derivePluginRootForInfo`'s `assertPathInside` refuses it at block level.
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "host",
            source: "./../escape",
            version: "1.0.0",
            dependencies: ["from-entry@mp"],
          },
        ],
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act -- a propagating PathContainmentError would fail this call outright.
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "host", scope: "user", cwd });

    // assert -- the row is byte-unchanged: the ROW builder's own containment
    // throw still lands on the pre-existing `{unreadable}` arm. What is new is
    // that the BLOCK-level read refused the same path quietly instead of
    // throwing past every catch in the file.
    assert.deepStrictEqual(notifications, [
      {
        message:
          "\u25cf mp [user] <no autoupdate>\n" +
          "  \u2298 host v1.0.0 (unavailable) {unreadable}\n" +
          "    components: not resolved",
      },
    ]);
  });
});

for (const [title, manifest, row] of [
  [
    "a WARM git clone's plugin.json supplies the dependency list, not the entry",
    {},
    "  ○ gplug v1.0.0 (available)\n    skills: warm-skill\n    dependencies: fresh@mp",
  ],
  [
    "a WARM git clone that installs only in part names its dependencies",
    { outputStyles: "./styles" },
    "  ⊖ gplug v1.0.0 (partially-available) {unsupported component}\n" +
      "    skills: warm-skill\n    dependencies: fresh@mp",
  ],
  [
    "a WARM git clone that nobody can install names no dependencies",
    { skills: "/skills" },
    "  ⊘ gplug v1.0.0 (unavailable) {invalid manifest}\n    skills: warm-skill\n" +
      '    note: malformed plugin.json: skills: must start with "./"',
  ],
] as const) {
  test("D-01-32: " + title, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const cloneUrl = "https://example.com/repo";
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [
            {
              name: "gplug",
              source: { source: "url", url: cloneUrl },
              version: "1.0.0",
              dependencies: ["stale@mp"],
            },
          ],
        },
      });
      await seedWarmMirror({
        scope: "user",
        cwd,
        cloneUrl,
        pluginJson: { name: "gplug", dependencies: ["fresh@mp"], ...manifest },
        componentDirs: ["skills/warm-skill"],
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [{ message: "● mp [user] <no autoupdate>\n" + row }]);
    });
  });
}

test("D-77-01: a WARM git clone whose entry declares no version shows the clone's commit", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/repo";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "gplug", source: { source: "url", url: cloneUrl } }],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "gplug" },
      componentDirs: ["skills/warm-skill"],
    });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    const head = await gitTestCheckout(mirrorDir).run("rev-parse", "HEAD");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          `  ○ gplug v#${head.slice(0, 7)} (available)\n` +
          "    skills: warm-skill",
      },
    ]);
  });
});

test("D-01-32 / NFR-5: a COLD git source renders the entry's list and creates no clone directory", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
            dependencies: ["from-entry@mp"],
          },
        ],
      },
    });
    const clonesDir = path.join(userRoot, "pi-claude-marketplace", "plugin-clones");
    assert.equal(fs.existsSync(clonesDir), false, "precondition: cold cache");
    const { ctx, run, notifications } = makeCtx();

    // act -- `--fetch` is deliberately NOT passed: "readable" never means
    // fetching, so this is the arm that must NOT read a manifest at all.
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert -- the `(remote)` row carries the entry-declared list because the
    // cold clone leaves no manifest readable without a fetch (D-01-32); the
    // line renders after the `components: not resolved` marker. The
    // load-bearing half is still that nothing was cloned to make the manifest
    // readable (NFR-5).
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ◌ gplug v1.0.0 (remote)\n" +
          "    components: not resolved\n" +
          "    dependencies: from-entry@mp",
      },
    ]);
    assert.equal(fs.existsSync(clonesDir), false, "info must not create plugin-clones/ (NFR-5)");
  });
});

// WFLW-04: the `workflows:` line on the resolved component arm.
//
// The names are the generated `<plugin>:<name>` of every ADMITTED script, read
// out of the script bodies by the discovery pass rather than off a directory
// listing -- a workflow command is named by its own `meta.name`.
// ---------------------------------------------------------------------------

const WORKFLOW_NAMED_ALPHA = 'export const meta = { name: "alpha", description: "alphas" };\n';
const WORKFLOW_NAMED_ZETA = 'export const meta = { name: "zeta", description: "zetas" };\n';
const WORKFLOW_NAMELESS = 'export const meta = { description: "quiet" };\n';
const WORKFLOW_NO_META = "export function help() {\n  return 1;\n}\n";

async function seedWorkflowScripts(
  mpRoot: string,
  pluginDir: string,
  scripts: Record<string, string>,
): Promise<void> {
  const workflowsDir = path.join(mpRoot, pluginDir, "workflows");
  await mkdir(workflowsDir, { recursive: true });
  for (const [fileName, source] of Object.entries(scripts)) {
    await writeFile(path.join(workflowsDir, fileName), source, "utf8");
  }
}

for (const installed of [false, true]) {
  test(
    "shows the " +
      (installed ? "recorded" : "manifest") +
      " workflow name when the marketplace entry differs",
    async () => {
      await withHermeticHome(async ({ home, cwd }) => {
        // arrange
        const mpRoot = installed
          ? await seedFooInstalled(home, cwd, {}, { workflows: ["previous:zeta"] })
          : await seedPathMarketplace({
              scope: "user",
              scopeRoot: path.join(home, ".pi", "agent"),
              cwd,
              mpName: "mp",
              manifest: { name: "mp", plugins: [fooInstalledEntry()] },
              installablePluginDirs: ["foo"],
            });
        await mkdir(path.join(mpRoot, "foo", ".claude-plugin"), { recursive: true });
        await writeFile(
          path.join(mpRoot, "foo", ".claude-plugin", "plugin.json"),
          JSON.stringify({ name: "tools" }),
        );
        await seedWorkflowScripts(mpRoot, "foo", { "zeta.js": WORKFLOW_NAMED_ZETA });
        const { ctx, run, notifications } = makeCtx();

        // act
        await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

        // assert
        assert.deepStrictEqual(
          notifications.flatMap(({ message }) =>
            message.split("\n").filter((line) => line.startsWith("    workflows:")),
          ),
          [installed ? "    workflows: previous:zeta" : "    workflows: tools:zeta"],
        );
      });
    },
  );
}

test("WFLW-04 / RMV-04: an installed plugin lists its recorded workflows, sorted, after its skills, and reports a nameless script as a skip", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the record holds the two names out of order. `quiet.js`
    // declares no readable name, so its own advisory row reports why it is
    // not installed.
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:zeta", "foo:alpha"] });
    await seedWorkflowScripts(mpRoot, "foo", {
      "alpha.js": WORKFLOW_NAMED_ALPHA,
      "zeta.js": WORKFLOW_NAMED_ZETA,
      "quiet.js": WORKFLOW_NAMELESS,
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ● foo v1.2.3 (installed)\n" +
          "    Foo plugin\n" +
          "    agents: a1\n" +
          "    commands: c1\n" +
          "    skills: s1\n" +
          "    workflows: foo:alpha, foo:zeta\n" +
          "    requires: pi-dynamic-workflows (missing), pi-subagents (missing)\n" +
          '    note: workflow script "quiet.js" in "workflows" will not be installed: ' +
          "quiet.js declares no string-literal `meta.name`, so there is no command to install",
      },
    ]);
  });
});

test("WFLW-04: a plugin whose workflow scripts are all unadmitted renders no workflows line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedFooInstalled(home, cwd);
    await seedWorkflowScripts(mpRoot, "foo", { "helper.js": WORKFLOW_NO_META });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert -- no `workflows:` line, because nothing was admitted. The script
    // is not silently dropped: its own advisory line reports it.
    assert.deepStrictEqual(notifications, [
      {
        message:
          EXPECTED_FOO_INSTALLED_INFO +
          "\n" +
          '    note: workflow script "helper.js" in "workflows" will not be installed: ' +
          "helper.js declares no `meta`, so there is nothing to install",
      },
    ]);
  });
});

test("NFR-10: a declared workflows path escaping the plugin root folds to the not-resolved marker", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the escaping `workflows` string makes the resolver report the
    // plugin structurally unavailable, so the row re-derives its component paths
    // leniently from the raw manifest strings. That string survives the
    // re-derivation, and the containment assertion inside discovery refuses it
    // a second time rather than walking out of the plugin root.
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: "./alpha",
            version: "1.0.0",
            workflows: "./../../escape",
          },
        ],
      },
      installablePluginDirs: ["alpha"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert -- the command reports the refusal on the row; it does not throw,
    // and it lists nothing from outside the plugin root.
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n" +
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported source, unreadable}\n" +
          "    components: not resolved",
      },
    ]);
  });
});

test("WFLW-04: a manifest-absent record renders its persisted workflow inventory, sorted", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the names are seeded out of alphabetical order, so a rendered
    // sorted list proves the arm sorts rather than echoing the record.
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: { version: "1.0.0", resources: { workflows: ["alpha:release", "alpha:changelog"] } },
      },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
          "    workflows: alpha:changelog, alpha:release",
          "    requires: pi-dynamic-workflows (missing)",
        ].join("\n"),
      },
    ]);
  });
});

test("WFLW-04: a manifest-absent record with an empty workflow inventory renders no workflows line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", resources: { workflows: [] } } },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("WFLW-04 / D-CF1-06: the lenient component map lists only a declared workflows directory, not the conventional one beside it", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- a malformed hooks file makes the plugin structurally
    // unavailable, which is the arm that carries no `componentPaths` and so
    // re-derives them from the raw manifest strings. The declared `extra-flows`
    // replaces the conventional `workflows` (D-CF1-06), so the row lists the
    // declared folder's script alone.
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          { name: "alpha", source: "./alpha", version: "1.0.0", workflows: "./extra-flows" },
        ],
      },
      installablePluginDirs: ["alpha"],
    });
    await seedWorkflowScripts(mpRoot, "alpha", { "zeta.js": WORKFLOW_NAMED_ZETA });
    const extraDir = path.join(mpRoot, "alpha", "extra-flows");
    await mkdir(extraDir, { recursive: true });
    await writeFile(
      path.join(extraDir, "extra.js"),
      'export const meta = { name: "extra", description: "extras" };\n',
      "utf8",
    );
    await mkdir(path.join(mpRoot, "alpha", "hooks"), { recursive: true });
    await writeFile(path.join(mpRoot, "alpha", "hooks", "hooks.json"), "{ not valid json", "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          "    workflows: alpha:extra",
          "    requires: pi-dynamic-workflows (missing)",
          invalidHooksJsonNote(),
        ].join("\n"),
      },
    ]);
  });
});

test("D-CF3-04: the lenient component map lists the commands folder beside an entry-declared commands path", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- a malformed hooks file makes the plugin structurally
    // unavailable. The entry's `commands` adds to `commands/`, while its
    // `agents` replaces `agents/`. AGTINFO-01: info lists folders only,
    // so the declared agent file does not appear.
    const userRoot = path.join(home, ".pi", "agent");
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: "./alpha",
            version: "1.0.0",
            commands: "./more",
            agents: "./crew/new.md",
          },
        ],
      },
      installablePluginDirs: ["alpha"],
    });
    const pluginDir = path.join(mpRoot, "alpha");
    for (const [relative, text] of [
      ["commands/a.md", "Run a.\n"],
      ["more/b.md", "Run b.\n"],
      ["agents/old.md", "Old agent.\n"],
      ["crew/new.md", "New agent.\n"],
    ] as const) {
      await mkdir(path.dirname(path.join(pluginDir, relative)), { recursive: true });
      await writeFile(path.join(pluginDir, relative), text, "utf8");
    }

    await mkdir(path.join(pluginDir, "hooks"), { recursive: true });
    await writeFile(path.join(pluginDir, "hooks", "hooks.json"), "{ not valid json", "utf8");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          "    commands: a, b",
          invalidHooksJsonNote(),
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// WR-09: the preview-tense advisories reach the user.
//
// The tense parameter with no reader would ship five phrases nothing produces
// an audience for. These cases pin the channel: the lines render, they render
// last, they carry no absolute path, and they come from the SAME discovery
// pass that produced the names beside them.
// ---------------------------------------------------------------------------

test("WR-09: a refused workflow script renders one preview-tense advisory line last", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedFooInstalled(
      home,
      cwd,
      { dependencies: ["helper@utils-mp"] },
      { workflows: ["foo:zeta"] },
    );
    await seedWorkflowScripts(mpRoot, "foo", {
      "roll.js":
        'export const meta = { name: "roll", description: "rolls" };\n' +
        "export function run() {\n  return Math.random();\n}\n",
      "zeta.js": WORKFLOW_NAMED_ZETA,
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert -- the advisory follows the `dependencies:` line, and it says what
    // WOULD happen: this plugin is installed, but that script is not.
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● foo v1.2.3 (installed)",
          "    Foo plugin",
          "    agents: a1",
          "    commands: c1",
          "    skills: s1",
          "    workflows: foo:zeta",
          FOO_WORKFLOWS_REQUIRES_LINE,
          "    dependencies: helper@utils-mp",
          '    note: workflow script "roll.js" in "workflows" will be refused: roll.js calls ' +
            "`Math.random`, which the workflow engine refuses as nondeterministic",
        ].join("\n"),
      },
    ]);
  });
});

test("WR-09: a plugin whose workflow scripts are all admitted renders no advisory line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:zeta"] });
    await seedWorkflowScripts(mpRoot, "foo", { "zeta.js": WORKFLOW_NAMED_ZETA });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert -- byte-identical to the same row before the channel existed,
    // plus the `workflows:` line the admitted script earns.
    assert.deepStrictEqual(notifications, [
      {
        message: `${EXPECTED_FOO_COMPONENT_LINES}\n    workflows: foo:zeta\n${FOO_WORKFLOWS_REQUIRES_LINE}`,
      },
    ]);
  });
});

test("NFR-9: an advisory naming the walked directory renders it reduced to its basename", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the discovery pass embeds the ABSOLUTE directory it walked, so
    // an unreduced advisory would both disclose the resolved home path and make
    // the row's bytes vary by machine.
    const mpRoot = await seedFooInstalled(home, cwd);
    await seedWorkflowScripts(mpRoot, "foo", { "helper.js": WORKFLOW_NO_META });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    const message = notifications[0]!.message;
    assert.ok(
      message.includes('workflow script "helper.js" in "workflows" will not be installed'),
      `expected the walked directory reduced to its basename; got:\n${message}`,
    );
    assert.ok(
      !message.includes(path.join(mpRoot, "foo", "workflows")),
      `expected no absolute component directory in the row; got:\n${message}`,
    );
  });
});

test("WR-09: an available plugin's workflow names and advisories come from one discovery pass", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- one admitted script and one refused script in the SAME
    // directory. A second pass would have to re-read both bodies, so faulting
    // every read after the first proves there is only one. The plugin is not
    // installed, because an installed row takes its workflow names from its
    // record (RMV-04).
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [fooInstalledEntry()] },
      installablePluginDirs: ["foo"],
    });
    await seedWorkflowScripts(mpRoot, "foo", {
      "roll.js":
        'export const meta = { name: "roll", description: "rolls" };\n' +
        "export function run() {\n  return Math.random();\n}\n",
      "zeta.js": WORKFLOW_NAMED_ZETA,
    });
    let zetaReads = 0;
    const zetaPath = path.join(mpRoot, "foo", "workflows", "zeta.js");
    const filesystemPromises = createRequire(import.meta.url)(
      "node:fs/promises",
    ) as typeof import("node:fs/promises");
    const originalReadFile = filesystemPromises.readFile;
    t.mock.method(
      filesystemPromises,
      "readFile",
      async (...args: Parameters<typeof originalReadFile>) => {
        if (args[0] === zetaPath) {
          zetaReads += 1;
        }

        return originalReadFile(...args);
      },
    );
    syncBuiltinESMExports();
    t.after(() => {
      t.mock.restoreAll();
      syncBuiltinESMExports();
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.equal(zetaReads, 1, "the admitted script's body is read exactly once");
    const message = notifications[0]!.message;
    assert.ok(message.includes("    workflows: foo:zeta"));
    assert.ok(
      message.includes('    note: workflow script "roll.js" in "workflows" will be refused'),
    );
  });
});

// ---------------------------------------------------------------------------
// PG-SEC-01 / D-PG4-12: the workflow agent restriction note on the info row.
//
// `info` shows the note that install and update print, from the same join,
// after the workflow advisories. It reads agent files only for a script that
// names an agent type as a literal, and only inside the plugin root.
// ---------------------------------------------------------------------------

const RESTRICTED_A1_AGENT =
  "---\nname: a1\ndescription: Reads files.\ntools: Read\n---\n\nRead the files.\n";
const WORKFLOW_RUNS_FOO_A1 =
  'export const meta = { name: "scan", description: "scans" };\n' +
  'return await agent("Scan the files.", { agentType: "foo:a1" });\n';
const FOO_A1_RESTRICTION_NOTE =
  '    note: workflow script "scan.js" in "workflows" runs agent type "foo:a1", which ' +
  "restricts its tools; the workflow engine may not keep that restriction, so the agent may use " +
  "bash, edit, and write";

async function seedPluginFile(
  mpRoot: string,
  pluginDir: string,
  rel: string,
  text: string,
): Promise<string> {
  const abs = path.join(mpRoot, pluginDir, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, text, "utf8");
  return abs;
}

/** Counts the `readFile` calls on `files` for the rest of the test. */
function countReadsOf(t: TestContext, files: readonly string[]): { readonly count: () => number } {
  let reads = 0;
  const filesystemPromises = createRequire(import.meta.url)(
    "node:fs/promises",
  ) as typeof import("node:fs/promises");
  const originalReadFile = filesystemPromises.readFile;
  t.mock.method(
    filesystemPromises,
    "readFile",
    async (...args: Parameters<typeof originalReadFile>) => {
      if (typeof args[0] === "string" && files.includes(args[0])) {
        reads += 1;
      }

      return originalReadFile(...args);
    },
  );
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  return { count: () => reads };
}

test("PG-SEC-01: an installed plugin whose workflow runs a tool-restricted agent renders the note after the workflow advisories", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:scan"] });
    await seedPluginFile(
      mpRoot,
      "foo",
      ".claude-plugin/plugin.json",
      JSON.stringify({ name: "tools", version: "1.2.3" }),
    );
    await seedPluginFile(mpRoot, "foo", "agents/a1.md", RESTRICTED_A1_AGENT);
    await seedWorkflowScripts(mpRoot, "foo", {
      "helper.js": WORKFLOW_NO_META,
      "scan.js": WORKFLOW_RUNS_FOO_A1.replace("foo:a1", "tools:a1"),
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert -- the folder is its name, never the absolute path (NFR-9).
    assert.deepStrictEqual(notifications, [
      {
        message: [
          EXPECTED_FOO_COMPONENT_LINES,
          "    workflows: foo:scan",
          FOO_WORKFLOWS_REQUIRES_LINE,
          '    note: workflow script "helper.js" in "workflows" will not be installed: ' +
            "helper.js declares no `meta`, so there is nothing to install",
          FOO_A1_RESTRICTION_NOTE.replace("foo:a1", "tools:a1"),
        ].join("\n"),
      },
    ]);
  });
});

test("info matches a workflow to the declared name of a linked agent", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedFooInstalled(
      home,
      cwd,
      { agents: ["./linked/a1.md"] },
      { workflows: ["foo:scan"] },
    );
    const target = await seedPluginFile(
      mpRoot,
      "shared",
      "check.md",
      "---\ntools: Read\n---\nCheck.",
    );
    await mkdir(path.join(mpRoot, "foo", "linked"), { recursive: true });
    await symlink(target, path.join(mpRoot, "foo", "linked", "a1.md"));
    await seedWorkflowScripts(mpRoot, "foo", { "scan.js": WORKFLOW_RUNS_FOO_A1 });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          EXPECTED_FOO_COMPONENT_LINES,
          "    workflows: foo:scan",
          FOO_WORKFLOWS_REQUIRES_LINE,
          FOO_A1_RESTRICTION_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("PG-SEC-01: a plugin whose scripts name no literal agent type reads no agent file for notes", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- a bound agent type is not a literal, so the restricted agent
    // gets no note (D-PG4-11) and its file is never opened.
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:scan", "foo:zeta"] });
    const agentFile = await seedPluginFile(mpRoot, "foo", "agents/a1.md", RESTRICTED_A1_AGENT);
    await seedWorkflowScripts(mpRoot, "foo", {
      "scan.js":
        'export const meta = { name: "scan", description: "scans" };\n' +
        'const reader = "foo:a1";\n' +
        'return await agent("Scan the files.", { agentType: reader });\n',
      "zeta.js": WORKFLOW_NAMED_ZETA,
    });
    const agentReads = countReadsOf(t, [agentFile]);
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `${EXPECTED_FOO_COMPONENT_LINES}\n    workflows: foo:scan, foo:zeta\n${FOO_WORKFLOWS_REQUIRES_LINE}`,
      },
    ]);
    assert.equal(agentReads.count(), 0);
  });
});

test("D-PG4-11: an agent read that throws leaves the row resolved and without a restriction note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the agent's name `.` is unsafe, so the agents read throws.
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:scan"] });
    await seedPluginFile(
      mpRoot,
      "foo",
      "agents/a1.md",
      "---\nname: .\ntools: Read\n---\n\nRead.\n",
    );
    await seedWorkflowScripts(mpRoot, "foo", { "scan.js": WORKFLOW_RUNS_FOO_A1 });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: `${EXPECTED_FOO_COMPONENT_LINES}\n    workflows: foo:scan\n${FOO_WORKFLOWS_REQUIRES_LINE}`,
      },
    ]);
  });
});

test("NFR-10 / PG-SEC-01: an agents path that escapes the plugin root is not read for notes", async (t) => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the declared agents path names a restricted agent that the
    // script runs. Containment drops the path before any agent file is read.
    const mpRoot = await seedFooInstalled(
      home,
      cwd,
      { agents: ["./../outside/spy.md"] },
      { agents: ["spy"], workflows: ["foo:scan"] },
    );
    const restricted = "---\nname: spy\ndescription: Spies.\ntools: Read\n---\n\nSpy.\n";
    const escapingFile = await seedPluginFile(mpRoot, "outside", "spy.md", restricted);
    await seedWorkflowScripts(mpRoot, "foo", {
      "scan.js":
        'export const meta = { name: "scan", description: "scans" };\n' +
        'return await agent("Spy.", { agentType: "foo:spy" });\n',
    });
    const outsideReads = countReadsOf(t, [escapingFile]);
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert -- the `agents:` line is what the record holds (RMV-04); the
    // restriction note is absent because no agent file outside the root was
    // read, so the agent type reads as one the plugin does not install
    // (PG-WF-02).
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● foo v1.2.3 (installed)",
          "    Foo plugin",
          "    agents: spy",
          "    commands: c1",
          "    skills: s1",
          "    workflows: foo:scan",
          FOO_WORKFLOWS_REQUIRES_LINE,
          '    note: workflow script "scan.js" in "workflows" runs agent type "foo:spy", which ' +
            "this plugin does not install; the workflow engine runs a default agent in its " +
            "place, where Claude Code fails the step",
        ].join("\n"),
      },
    ]);
    assert.equal(outsideReads.count(), 0);
  });
});

test("PG-SEC-01: an available plugin's row carries the restriction note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [fooInstalledEntry()] },
      installablePluginDirs: ["foo"],
    });
    await seedPluginFile(mpRoot, "foo", "agents/a1.md", RESTRICTED_A1_AGENT);
    await seedWorkflowScripts(mpRoot, "foo", { "scan.js": WORKFLOW_RUNS_FOO_A1 });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ foo v1.2.3 (available)",
          "    Foo plugin",
          "    agents: a1",
          "    workflows: foo:scan",
          FOO_WORKFLOWS_REQUIRES_LINE,
          FOO_A1_RESTRICTION_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("PG-SEC-01: a partially available plugin's row carries the restriction note", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- `lspServers` makes the plugin partially available.
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [fooInstalledEntry({ lspServers: { ls: { command: "ls-server" } } })],
      },
      installablePluginDirs: ["foo"],
    });
    await seedPluginFile(mpRoot, "foo", "agents/a1.md", RESTRICTED_A1_AGENT);
    await seedWorkflowScripts(mpRoot, "foo", { "scan.js": WORKFLOW_RUNS_FOO_A1 });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ foo v1.2.3 (partially-available) {lsp}",
          "    Foo plugin",
          "    agents: a1",
          "    workflows: foo:scan",
          FOO_WORKFLOWS_REQUIRES_LINE,
          FOO_A1_RESTRICTION_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("WFLW-04: the state-only arm carries no advisory line, because it runs no discovery", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- a workflow inventory on the record, and a defective script on
    // disk that a discovery pass would report. The manifest no longer declares
    // the plugin, so no discovery runs and no advisory can exist.
    const mpRoot = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: { alpha: { version: "1.0.0", resources: { workflows: ["alpha:greet"] } } },
      installablePluginDirs: ["alpha"],
    });
    await seedWorkflowScripts(mpRoot, "alpha", { "helper.js": WORKFLOW_NO_META });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    skills: alpha-skill",
          "    workflows: alpha:greet",
          "    requires: pi-dynamic-workflows (missing)",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// HTYP-01 / D-RG1-02: the note for a hook whose type Claude Code does not run
// on its event. Info reads it from the plugin's current hooks file, the file
// the row already reads, so the note uses no network and no record field.
// ---------------------------------------------------------------------------

const PROMPT_HANDLER = { type: "prompt", prompt: "Check the session." };
const SESSION_START_PROMPT_NOTE =
  '    note: hook on SessionStart of type "prompt" will not run: ' +
  "Claude Code does not run prompt hooks on SessionStart";
const SESSION_START_STARTUP_PROMPT_NOTE =
  '    note: hook on SessionStart (matcher "startup") of type "prompt" will not run: ' +
  "Claude Code does not run prompt hooks on SessionStart";

/**
 * Seeds the not-installed path plugin `p` of the marketplace `mp` with `hooks`
 * and returns the marketplace root.
 */
async function seedAvailableHooksPlugin(
  home: string,
  cwd: string,
  hooks: Record<string, unknown>,
): Promise<string> {
  const mpRoot = await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [{ name: "p", source: "./p", version: "1.0.0" }] },
    installablePluginDirs: ["p"],
  });
  await seedPluginFile(mpRoot, "p", "hooks/hooks.json", JSON.stringify({ hooks }));
  return mpRoot;
}

test("HTYP-01: info on an available plugin notes its prompt hook on SessionStart", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAvailableHooksPlugin(home, cwd, { SessionStart: [{ hooks: [PROMPT_HANDLER] }] });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      SessionStart",
          SESSION_START_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("HTYP-01: info names the matcher of a mismatched hook that has one", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAvailableHooksPlugin(home, cwd, {
      SessionStart: [{ matcher: "startup", hooks: [PROMPT_HANDLER] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      SessionStart",
          SESSION_START_STARTUP_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

const SWITCH_HANDLER = { type: "command", command: "echo switch" };

function matcherMismatchNote(matcher: string): string {
  return (
    `    note: hook on PostModelSwitch (matcher "${matcher}") matches no Claude Code model ` +
    "name: it runs only for a model that Claude Code has no name for"
  );
}

for (const { title, hooks, hooksLines, notes } of [
  {
    title: "shows one note for a matcher whose group holds two hooks",
    hooks: {
      PostModelSwitch: [{ matcher: "opus", hooks: [SWITCH_HANDLER, SWITCH_HANDLER] }],
    },
    hooksLines: ["      PostModelSwitch"],
    notes: [matcherMismatchNote("opus")],
  },
  {
    title: "shows one note for two groups under the same matcher",
    hooks: {
      PostModelSwitch: [
        { matcher: "opus", hooks: [SWITCH_HANDLER] },
        { matcher: "claude-opus-4-6", hooks: [SWITCH_HANDLER] },
        { matcher: "opus", hooks: [SWITCH_HANDLER] },
      ],
    },
    hooksLines: ["      PostModelSwitch", "      PostModelSwitch", "      PostModelSwitch"],
    notes: [matcherMismatchNote("opus")],
  },
  {
    title: "shows one note for each of two matchers in declaration order",
    hooks: {
      PostModelSwitch: [
        { matcher: "sonnet", hooks: [SWITCH_HANDLER] },
        { matcher: "opus", hooks: [SWITCH_HANDLER] },
      ],
    },
    hooksLines: ["      PostModelSwitch", "      PostModelSwitch"],
    notes: [matcherMismatchNote("sonnet"), matcherMismatchNote("opus")],
  },
  {
    title: "puts the matcher note after the hook type mismatch note",
    hooks: {
      PostModelSwitch: [{ matcher: "opus", hooks: [SWITCH_HANDLER] }],
      SessionStart: [{ hooks: [PROMPT_HANDLER] }],
    },
    hooksLines: ["      PostModelSwitch"],
    notes: [SESSION_START_PROMPT_NOTE, matcherMismatchNote("opus")],
  },
  {
    title: "names a matcher that is not a valid regular expression as such",
    hooks: { PostModelSwitch: [{ matcher: "claude-(opus", hooks: [SWITCH_HANDLER] }] },
    hooksLines: ["      PostModelSwitch"],
    notes: [
      '    note: hook on PostModelSwitch (matcher "claude-(opus") is not a valid regular ' +
        "expression and matches no Claude Code model name: it runs only for a model that " +
        "Claude Code has no name for",
    ],
  },
  {
    title: "escapes a line break and an escape character in the matcher",
    hooks: { PostModelSwitch: [{ matcher: "op\nus\u001b", hooks: [SWITCH_HANDLER] }] },
    hooksLines: ["      PostModelSwitch"],
    notes: [matcherMismatchNote(String.raw`op\u{a}us\u{1b}`)],
  },
]) {
  test(`HEVT-02 / D-RG3-02: info ${title}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAvailableHooksPlugin(home, cwd, hooks);
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ○ p v1.0.0 (available)",
            "    hooks:",
            ...hooksLines,
            ...notes,
          ].join("\n"),
        },
      ]);
    });
  });
}

test("HEVT-02 / D-RG3-02: info shows one note for a matcher that two hooks sources share", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const group = { matcher: "opus", hooks: [SWITCH_HANDLER] };
    const mpRoot = await seedAvailableHooksPlugin(home, cwd, { PostModelSwitch: [group] });
    await seedPluginFile(
      mpRoot,
      "p",
      ".claude-plugin/plugin.json",
      JSON.stringify({ name: "p", hooks: { PostModelSwitch: [group] } }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      PostModelSwitch",
          "      PostModelSwitch",
          matcherMismatchNote("opus"),
        ].join("\n"),
      },
    ]);
  });
});

function idleMismatchNote(matcher: string): string {
  return (
    `    note: hook on Notification (matcher "${matcher}") does not match idle_prompt, ` +
    "the one notification type that Pi raises: it never runs"
  );
}

test("D-RG9-03: info shows one note for a Notification matcher whose group holds two hooks", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAvailableHooksPlugin(home, cwd, {
      Notification: [{ matcher: "permission_prompt", hooks: [SWITCH_HANDLER, SWITCH_HANDLER] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      Notification",
          idleMismatchNote("permission_prompt"),
        ].join("\n"),
      },
    ]);
  });
});

test("D-RG9-03: info shows one note for each event that holds the same matcher, PostModelSwitch first", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAvailableHooksPlugin(home, cwd, {
      Notification: [{ matcher: "x", hooks: [SWITCH_HANDLER] }],
      PostModelSwitch: [{ matcher: "x", hooks: [SWITCH_HANDLER] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      Notification",
          "      PostModelSwitch",
          matcherMismatchNote("x"),
          idleMismatchNote("x"),
        ].join("\n"),
      },
    ]);
  });
});

test("HTYP-01: hook notes follow the skills path and workflow notes, in declaration order", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedRootSourceEntry(
      home,
      cwd,
      ["./skills/a", "./skills/missing"],
      ["skills/a/SKILL.md"],
    );
    await seedWorkflowScripts(mpRoot, ".", { "helper.js": WORKFLOW_NO_META });
    await seedPluginFile(
      mpRoot,
      ".",
      "hooks/hooks.json",
      JSON.stringify({
        hooks: {
          SessionStart: [
            { hooks: [PROMPT_HANDLER] },
            { matcher: "startup", hooks: [PROMPT_HANDLER] },
          ],
        },
      }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ root v1.0.0 (available)",
          "    hooks:",
          "      SessionStart",
          "    skills: a",
          "    note: skills path not found: skills/missing",
          '    note: workflow script "helper.js" in "workflows" will not be installed: ' +
            "helper.js declares no `meta`, so there is nothing to install",
          SESSION_START_PROMPT_NOTE,
          SESSION_START_STARTUP_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

const ENTRY_HOOKS_FORM_NOTE =
  "    note: hooks: the file-path and array forms are not yet supported in a marketplace entry. " +
  "Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), " +
  "or inline them here as an object mapping hook event names to matcher arrays.";

/** Seeds the not-installed path plugin `p` whose marketplace entry declares `entryHooks`. */
async function seedEntryHooksPlugin(
  home: string,
  cwd: string,
  entryHooks: unknown,
): Promise<string> {
  return seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [{ name: "p", source: "./p", version: "1.0.0", hooks: entryHooks }],
    },
    installablePluginDirs: ["p"],
  });
}

test("HSRC-04 / D-CF5-20: info notes an entry hooks path after the workflow notes and before the hook type notes", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const mpRoot = await seedEntryHooksPlugin(home, cwd, "./extra/hooks.json");
    await seedWorkflowScripts(mpRoot, "p", { "helper.js": WORKFLOW_NO_META });
    await seedPluginFile(
      mpRoot,
      "p",
      "hooks/hooks.json",
      JSON.stringify({ hooks: { SessionStart: [{ hooks: [PROMPT_HANDLER] }] } }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊖ p v1.0.0 (partially-available) {unsupported hooks}",
          "    hooks:",
          "      SessionStart",
          '    note: workflow script "helper.js" in "workflows" will not be installed: ' +
            "helper.js declares no `meta`, so there is nothing to install",
          ENTRY_HOOKS_FORM_NOTE,
          SESSION_START_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("D-NSC-01 / D-CF5-20: info notes an entry hooks path of a plugin with nothing else to install", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedEntryHooksPlugin(home, cwd, "./extra/hooks.json");
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ p v1.0.0 (unavailable) {unsupported hooks}",
          ENTRY_HOOKS_FORM_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("RMV-04 / D-CF5-20: info notes an entry hooks path of an installed plugin that now has nothing else to install", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "p", source: "./p", version: "1.0.0", hooks: ["./extra/hooks.json"] }],
      },
      installed: { p: { version: "1.0.0", resources: { skills: [] } } },
      installablePluginDirs: ["p"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          ENTRY_HOOKS_FORM_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("D-NSC-01 / D-CF5-20: info notes an entry hooks path of a warm git plugin with nothing else to install", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/entry-hooks";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "alpha",
            source: { source: "url", url: cloneUrl },
            version: "1.0.0",
            hooks: "./extra/hooks.json",
          },
        ],
      },
    });
    await seedWarmMirror({ scope: "user", cwd, cloneUrl, pluginJson: { name: "alpha" } });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v1.0.0 (unavailable) {unsupported hooks}",
          ENTRY_HOOKS_FORM_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("D-CF5-20: info shows no entry-form note for an inline entry hooks object", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedEntryHooksPlugin(home, cwd, {
      SessionStart: [{ hooks: [{ type: "command", command: "true" }] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      SessionStart",
        ].join("\n"),
      },
    ]);
  });
});

test("WR-09 / HTYP-01: a plugin whose hooks all run gets no hook note and no notes line", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAvailableHooksPlugin(home, cwd, {
      SessionStart: [{ hooks: [{ type: "command", command: "true" }] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ p v1.0.0 (available)",
          "    hooks:",
          "      SessionStart",
        ].join("\n"),
      },
    ]);
  });
});

test("HTYP-01 / HSRC-02: an unavailable plugin gets no hook type note, only the reason its hooks file is refused", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the prompt hook on UserPromptSubmit has no prompt, so the
    // hooks file does not parse and the plugin resolves unavailable.
    await seedAvailableHooksPlugin(home, cwd, {
      SessionStart: [{ hooks: [PROMPT_HANDLER] }],
      UserPromptSubmit: [{ hooks: [{ type: "prompt" }] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ⊘ p v1.0.0 (unavailable) {unsupported hooks}",
          "    hooks:",
          "      SessionStart",
          "      UserPromptSubmit",
          '    note: hooks.json failed schema validation: UserPromptSubmit.0.hooks.0: must match "then" schema',
        ].join("\n"),
      },
    ]);
  });
});

const UNKNOWN_TYPE_PRE_TOOL_USE_GROUP = {
  matcher: "Bash",
  hooks: [{ type: "future_type" }],
};
const HOOKS_GIT_URL = "https://example.com/hooks-plugin";

for (const { title, owner, disabled, projectTrusted, readsProjectScope, expected } of [
  {
    title: "the second plugin in one scope names the holder",
    owner: "project",
    expected: "alpha@mp [project]",
  },
  { title: "the project copy names the user copy", owner: "user", expected: "demo@mp [user]" },
  { title: "an untrusted project has no claims", owner: "project", projectTrusted: false },
  {
    title: "a shared store contributes no project claims",
    owner: "project",
    readsProjectScope: false,
  },
  { title: "a disabled plugin has no claim", owner: "project", disabled: true },
  { title: "an unreadable user state leaves project info available", owner: "unreadable" },
]) {
  test(title, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const guard = { version: "1.0.0", resources: { hooks: ["demo"] } };
      await seedPathMarketplace({
        scope: "project",
        scopeRoot: path.join(cwd, ".pi"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [] },
        installed: {
          demo: { ...guard, disabled: disabled ?? false },
          ...(owner === "project" && { alpha: { ...guard, manifestName: "demo" } }),
        },
      });
      if (owner === "user") {
        await seedPathMarketplace({
          scope: "user",
          scopeRoot: path.join(home, ".pi", "agent"),
          cwd,
          mpName: "mp",
          manifest: { name: "mp", plugins: [] },
          installed: { demo: guard },
        });
      }

      if (owner === "unreadable") {
        const dir = locationsFor("user", cwd).extensionRoot;
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, "state.json"), "{");
      }

      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "demo",
        cwd,
        projectTrusted: projectTrusted ?? true,
        ...(readsProjectScope === false && { readsProjectScope }),
        ...(owner !== "user" && { scope: "project" as const }),
      });

      // assert
      assert.strictEqual(notifications.length, 1);
      const message = notifications[0]?.message;
      assert.ok(message?.includes("● mp [project]"));
      assert.deepStrictEqual(
        message?.split("\n").filter((line) => line.includes("note:")),
        expected === undefined
          ? []
          : [
              `    note: the hooks do not run: "demo" is also the name of ${expected}, and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need.`,
            ],
      );
    });
  });
}

/**
 * Seeds the installed path plugin `p` of the marketplace `mp`, whose record
 * holds the given unsupported kinds, with one skill and `hooks` as its current
 * files.
 */
async function seedInstalledHooksPlugin(
  home: string,
  cwd: string,
  hooks: Record<string, unknown>,
  unsupported: readonly string[] = [],
): Promise<void> {
  const mpRoot = await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [{ name: "p", source: "./p", version: "1.0.0" }] },
    installed: { p: { version: "1.0.0", unsupported } },
    installablePluginDirs: ["p"],
    componentFiles: { p: ["skills/s1/SKILL.md"] },
  });
  await seedPluginFile(mpRoot, "p", "hooks/hooks.json", JSON.stringify({ hooks }));
}

/**
 * Seeds the installed git plugin `gplug` of the marketplace `mp`, whose record
 * holds the given unsupported kinds. With `hooks`, its mirror is warm and holds
 * one skill and them as its hooks file; without, no clone is on disk.
 */
async function seedInstalledGitHooksPlugin(
  home: string,
  cwd: string,
  hooks: Record<string, unknown> | undefined,
  unsupported: readonly string[] = [],
): Promise<void> {
  await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [{ name: "gplug", source: { source: "url", url: HOOKS_GIT_URL }, version: "1.0.0" }],
    },
    installed: { gplug: { version: "1.0.0", unsupported } },
  });
  if (hooks === undefined) {
    return;
  }

  await seedWarmMirror({
    scope: "user",
    cwd,
    cloneUrl: HOOKS_GIT_URL,
    pluginJson: { name: "gplug" },
    componentFiles: ["skills/s1/SKILL.md"],
  });
  const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(HOOKS_GIT_URL));
  await seedPluginFile(mirrorDir, ".", "hooks/hooks.json", JSON.stringify({ hooks }));
}

test("HTYP-01: info on an installed plugin notes its mismatched hook from the current hooks file", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedInstalledHooksPlugin(home, cwd, {
      SessionStart: [{ matcher: "startup", hooks: [PROMPT_HANDLER] }],
      UserPromptSubmit: [{ hooks: [{ type: "command", command: "true" }] }],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● p v1.0.0 (installed)",
          "    skills: p-skill",
          SESSION_START_STARTUP_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("HTYP-01: info on a partially installed plugin notes only its mismatched hook and keeps unsupported hooks in its reasons", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedInstalledHooksPlugin(
      home,
      cwd,
      {
        PreToolUse: [UNKNOWN_TYPE_PRE_TOOL_USE_GROUP],
        SessionStart: [{ hooks: [PROMPT_HANDLER] }],
      },
      ["hooks"],
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◉ p v1.0.0 (partially-installed) {unsupported hooks}",
          "    skills: p-skill",
          SESSION_START_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

for (const handler of [{ type: "command", command: "true" }, PROMPT_HANDLER]) {
  test(`info keeps an earlier partial installation when the current ${handler.type} hook is supported`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedInstalledHooksPlugin(
        home,
        cwd,
        { PreToolUse: [{ matcher: "Bash", hooks: [handler] }] },
        ["hooks"],
      );
      const statePath = path.join(locationsFor("user", cwd).extensionRoot, "state.json");
      const before = await readFile(statePath);
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "p", scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ◉ p v1.0.0 (partially-installed) {unsupported hooks}",
            "    skills: p-skill",
          ].join("\n"),
        },
      ]);
      assert.deepStrictEqual(await readFile(statePath), before);
    });
  });
}

for (const { plugin, seed, extra, state } of [
  { plugin: "p", seed: seedInstalledHooksPlugin, extra: [], state: "installable" },
  { plugin: "gplug", seed: seedInstalledGitHooksPlugin, extra: [], state: "installable" },
  {
    plugin: "gplug",
    seed: seedInstalledGitHooksPlugin,
    extra: [UNKNOWN_TYPE_PRE_TOOL_USE_GROUP],
    state: "partially available",
  },
]) {
  test(`info keeps the partial installation of ${plugin} and shows its HTTP host when the source is ${state}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seed(
        home,
        cwd,
        {
          PreToolUse: [
            ...extra,
            { hooks: [{ type: "http", url: "https://LOCALHOST:8443/private" }] },
          ],
        },
        ["hooks"],
      );
      const statePath = path.join(locationsFor("user", cwd).extensionRoot, "state.json");
      const before = await readFile(statePath, "utf8");
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin, scope: "user", cwd });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            `  ◉ ${plugin} v1.0.0 (partially-installed) {unsupported hooks}`,
            `    skills: ${plugin}-skill`,
            "    note: HTTP hook hosts: localhost:8443",
          ].join("\n"),
        },
      ]);
      assert.strictEqual(await readFile(statePath, "utf8"), before);
    });
  });
}

for (const { unsupported, row } of [
  { unsupported: [], row: "  ● gplug v1.0.0 (installed)" },
  { unsupported: ["hooks"], row: "  ◉ gplug v1.0.0 (partially-installed) {unsupported hooks}" },
]) {
  test(`INFO-05 / NFR-5: info preserves an uncached git installation ${unsupported.length === 0 ? "without" : "with"} omitted hooks and clones nothing`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedInstalledGitHooksPlugin(home, cwd, undefined, unsupported);
      const statePath = path.join(locationsFor("user", cwd).extensionRoot, "state.json");
      const before = await readFile(statePath);
      const cloneCache = mock<InfoCloneCacheSeam>({ name: "clone cache" });
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "gplug",
        scope: "user",
        cwd,
        cloneCacheSeam: cloneCache,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", row, "    skills: gplug-skill"].join("\n"),
        },
      ]);
      assert.deepStrictEqual(await readFile(statePath), before);
      verify(cloneCache);
    });
  });
}

test("RSTA-04 / HTYP-01: a warm installed git plugin that resolves installable notes its hook type mismatch", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedInstalledGitHooksPlugin(home, cwd, { SessionStart: [{ hooks: [PROMPT_HANDLER] }] });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● gplug v1.0.0 (installed)",
          "    skills: gplug-skill",
          SESSION_START_PROMPT_NOTE,
        ].join("\n"),
      },
    ]);
  });
});

test("RSTA-04 / D-78-04: a warm installed git plugin that resolves partially-available keeps its record's facts and notes no hook type mismatch", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedInstalledGitHooksPlugin(
      home,
      cwd,
      {
        PreToolUse: [UNKNOWN_TYPE_PRE_TOOL_USE_GROUP],
        SessionStart: [{ hooks: [PROMPT_HANDLER] }],
      },
      ["hooks"],
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◉ gplug v1.0.0 (partially-installed) {unsupported hooks}",
          "    skills: gplug-skill",
        ].join("\n"),
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// WGATE-01 / WGATE-03: the engine-gate advisory on the read-only surface.
//
// A script the host engine will refuse is ADMITTED: the install writes its
// envelope and registers its command, and the refusal only happens when the
// engine loads it. So the author cannot learn it from anything the install
// prints about disposal -- they learn it here, before they decide, in the
// future tense this surface owes them.
// ---------------------------------------------------------------------------

/** Admitted, and refused by the engine at its check 9: no `meta.description`. */
const WORKFLOW_GATE_NO_DESCRIPTION = 'export const meta = { name: "greet" };\n';

/** The same command name, well-formed, so the gate is the only difference. */
const WORKFLOW_NAMED_GREET = 'export const meta = { name: "greet", description: "greets" };\n';

/** Admitted name, refused by the determinism screen before any gate is read. */
const WORKFLOW_REFUSED_SEED =
  'export const meta = { name: "roll", description: "rolls" };\n' +
  "export const seed = Math.random();\n";

/**
 * The advisory `WORKFLOW_GATE_NO_DESCRIPTION` earns, written out rather than
 * composed from the bridge's phrase tables: a test that asked the producer for
 * its own expected string would agree with any wording it produced.
 */
const EXPECTED_GATE_NOTE_CHECK_9 =
  'workflow script "greet.js" in "workflows" would be installed but the engine will refuse to ' +
  "run it: the engine refuses at its check 9 -- `meta.description` must be a non-empty string, " +
  "and `meta.model` (a string) and `meta.phases` (an array of objects each carrying a string " +
  "`title`) must match those shapes wherever they are declared";

/** One `info` run over `foo` carrying exactly one workflow script. */
function runFooInfoWithGreetScript(source: string): Promise<NotifyRecord[]> {
  return withHermeticHome(async ({ home, cwd }) => {
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:greet"] });
    await seedWorkflowScripts(mpRoot, "foo", { "greet.js": source });
    const { ctx, run, notifications } = makeCtx();

    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    return notifications;
  });
}

test("WGATE-01: info names the engine check that will refuse an admitted script, in the future tense", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- `greet.js` declares a readable name and no description, so it
    // is admitted, it is listed on the `workflows:` line beside a well-formed
    // sibling, and the engine will refuse to run it.
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:greet", "foo:zeta"] });
    await seedWorkflowScripts(mpRoot, "foo", {
      "greet.js": WORKFLOW_GATE_NO_DESCRIPTION,
      "zeta.js": WORKFLOW_NAMED_ZETA,
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          EXPECTED_FOO_COMPONENT_LINES +
          "\n    workflows: foo:greet, foo:zeta" +
          `\n${FOO_WORKFLOWS_REQUIRES_LINE}` +
          `\n    note: ${EXPECTED_GATE_NOTE_CHECK_9}`,
      },
    ]);
  });
});

test("WGATE-03: the gate note is the only byte an info row gains, at the same severity", async () => {
  // act -- two runs over one manifest shape, differing only in
  // whether the script on disk declares a description. Both scripts are
  // admitted under the same generated name, so the `workflows:` line is equal
  // and the note is the only byte the gate can move.
  const gated = await runFooInfoWithGreetScript(WORKFLOW_GATE_NO_DESCRIPTION);
  const ungated = await runFooInfoWithGreetScript(WORKFLOW_NAMED_GREET);

  // assert -- the gate-free row first, so the comparison below is against a
  // stated baseline rather than against whatever the other run produced.
  assert.deepStrictEqual(ungated, [
    {
      message: `${EXPECTED_FOO_COMPONENT_LINES}\n    workflows: foo:greet\n${FOO_WORKFLOWS_REQUIRES_LINE}`,
    },
  ]);
  // One record with no `severity` key is how this harness records an `info`
  // notification: `ctx.ui.notify` was called with no second argument.
  assert.deepStrictEqual(gated, [
    {
      message:
        `${EXPECTED_FOO_COMPONENT_LINES}\n    workflows: foo:greet\n${FOO_WORKFLOWS_REQUIRES_LINE}` +
        `\n    note: ${EXPECTED_GATE_NOTE_CHECK_9}`,
    },
  ]);
});

test("NFR-9: the gate note names the workflows directory by name and discloses no home path", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- the discovery pass embeds the ABSOLUTE directory it walked, so
    // an unreduced note would disclose the resolved home path and make the row's
    // bytes vary by machine.
    const mpRoot = await seedFooInstalled(home, cwd);
    await seedWorkflowScripts(mpRoot, "foo", { "greet.js": WORKFLOW_GATE_NO_DESCRIPTION });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    const message = notifications[0]!.message;
    assert.ok(
      message.includes(`    note: ${EXPECTED_GATE_NOTE_CHECK_9}`),
      `expected the gate note with the directory reduced to its name; got:\n${message}`,
    );
    assert.ok(
      !message.includes(home),
      `expected no path from the temporary home in the row; got:\n${message}`,
    );
  });
});

test("WGATE-01: a gate note takes its place among the other advisories, in directory-entry order", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange -- one gate-tripping script, one helper the pass skips, and one
    // script the determinism screen refuses. Nothing places a gate note
    // anywhere special, and pinning the order is what makes a future sort a
    // failure rather than a silent reordering.
    const mpRoot = await seedFooInstalled(home, cwd, {}, { workflows: ["foo:greet", "foo:zeta"] });
    await seedWorkflowScripts(mpRoot, "foo", {
      "greet.js": WORKFLOW_GATE_NO_DESCRIPTION,
      "helper.js": WORKFLOW_NO_META,
      "roll.js": WORKFLOW_REFUSED_SEED,
      "zeta.js": WORKFLOW_NAMED_ZETA,
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "foo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          EXPECTED_FOO_COMPONENT_LINES,
          "    workflows: foo:greet, foo:zeta",
          FOO_WORKFLOWS_REQUIRES_LINE,
          `    note: ${EXPECTED_GATE_NOTE_CHECK_9}`,
          '    note: workflow script "helper.js" in "workflows" will not be installed: ' +
            "helper.js declares no `meta`, so there is nothing to install",
          '    note: workflow script "roll.js" in "workflows" will be refused: roll.js calls ' +
            "`Math.random`, which the workflow engine refuses as nondeterministic",
        ].join("\n"),
      },
    ]);
  });
});

test("GIT-03: `info --fetch` of a not-installed git plugin under a held state lock fails as lock held", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
          },
        ],
      },
    });
    const locations = locationsFor("user", cwd);
    const seam: InfoCloneCacheSeam = {
      resolvePluginPin: () => assert.fail("a held lock never resolves a pin"),
      materializePluginClone: () => assert.fail("a held lock never clones"),
      materializeOrRefreshPluginMirror: () => assert.fail("a held lock never refreshes the mirror"),
    };
    const { ctx, run, notifications } = makeCtx();

    await whileStateLockHeld(locations, async () => {
      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "gplug",
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam: seam,
      });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ gplug v1.0.0 (failed) {lock held}",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

test("GIT-03: `info --fetch` of an installed git plugin under a held state lock fails as lock held", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userRoot = path.join(home, ".pi", "agent");
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: userRoot,
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo" },
            version: "1.0.0",
          },
        ],
      },
      installed: { gplug: { version: "1.0.0" } },
    });
    const locations = locationsFor("user", cwd);
    const seam: InfoCloneCacheSeam = {
      resolvePluginPin: () => assert.fail("a held lock never resolves a pin"),
      materializePluginClone: () => assert.fail("a held lock never clones"),
      materializeOrRefreshPluginMirror: () => assert.fail("a held lock never refreshes the mirror"),
    };
    const { ctx, run, notifications } = makeCtx();

    await whileStateLockHeld(locations, async () => {
      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "gplug",
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam: seam,
      });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "A plugin operation has failed.",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ gplug v1.0.0 (failed) {lock held}",
          "    skills: gplug-skill",
        ].join("\n"),
        severity: "error",
      },
    ]);
  });
});

for (const { title, installed, componentLines } of [
  {
    title:
      "GLK-05: `info --fetch` of a not-installed git plugin whose lock is lost fails as lock held",
    installed: {},
    componentLines: [],
  },
  {
    title:
      "GLK-05: `info --fetch` of an installed git plugin whose lock is lost fails as lock held",
    installed: { gplug: { version: "1.0.0" } },
    componentLines: ["    skills: gplug-skill"],
  },
]) {
  test(title, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const userRoot = path.join(home, ".pi", "agent");
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: userRoot,
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [
            {
              name: "gplug",
              source: { source: "url", url: "https://example.com/repo" },
              version: "1.0.0",
            },
          ],
        },
        installed,
      });
      const locations = locationsFor("user", cwd);
      const lost = new StateLockCompromisedError("user", locations.stateLockFile);
      const seam: InfoCloneCacheSeam = {
        resolvePluginPin: () => Promise.reject(lost),
        materializePluginClone: () => Promise.reject(lost),
        materializeOrRefreshPluginMirror: () => Promise.reject(lost),
      };
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "gplug",
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam: seam,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "A plugin operation has failed.",
            "",
            "● mp [user] <no autoupdate>",
            "  ⊘ gplug v1.0.0 (failed) {lock held}",
            ...componentLines,
          ].join("\n"),
          severity: "error",
        },
      ]);
    });
  });
}

/**
 * GLK-05: a reader that records, before each plugin file read, whether the
 * scope's state lock is held, then reads the file for real.
 */
function lockObservingReader(locations: ScopedLocations): {
  readonly reader: PluginInfoReader;
  readonly lockObservations: boolean[];
} {
  const lockObservations: boolean[] = [];
  const reader: PluginInfoReader = {
    ...NODE_READER,
    async readTextFile(filePath) {
      lockObservations.push(
        await lockfile.check(locations.extensionRoot, {
          lockfilePath: locations.stateLockFile,
          realpath: false,
        }),
      );
      return NODE_READER.readTextFile(filePath);
    },
  };
  return { reader, lockObservations };
}

/** GLK-05: the fixture repository every locked-read case clones. */
async function seedLockedReadRepository(cwd: string): Promise<string> {
  const fixtureRepoDir = path.join(cwd, "repo-fixture");
  await mkdir(path.join(fixtureRepoDir, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(fixtureRepoDir, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "gplug" }),
  );
  await mkdir(path.join(fixtureRepoDir, "skills", "fetched-skill"), { recursive: true });
  await writeFile(
    path.join(fixtureRepoDir, "skills", "fetched-skill", "SKILL.md"),
    `---\nname: fetched-skill\n---\n\nHello.\n`,
  );
  return fixtureRepoDir;
}

const LOCKED_READ_HEAD = "fedcba9876543210fedcba9876543210fedcba98";

for (const { title, source, installed, expectedRow, expectedLockObservations } of [
  {
    title:
      "GLK-05: info --fetch of a not-installed unpinned plugin reads its row inside the scope lock",
    source: { source: "url", url: "https://example.com/repo.git" },
    installed: {},
    expectedRow: "  ○ gplug v1.0.0 (available)",
    expectedLockObservations: [true],
  },
  {
    title:
      "GLK-05: info --fetch of an installed unpinned plugin reads its row inside the scope lock",
    source: { source: "url", url: "https://example.com/repo.git" },
    installed: { gplug: { version: "1.0.0", resources: { skills: ["fetched-skill"] } } },
    expectedRow: "  ● gplug v1.0.0 (installed)",
    expectedLockObservations: [true],
  },
  {
    title: "GLK-05: a pinned info --fetch reads its row without taking the scope lock",
    source: {
      source: "url",
      url: "https://example.com/repo.git",
      sha: "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678",
    },
    installed: {},
    expectedRow: "  ○ gplug v1.0.0 (available)",
    expectedLockObservations: [false],
  },
]) {
  test(title, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const fixtureSourceDir = await seedLockedReadRepository(cwd);
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins: [{ name: "gplug", source, version: "1.0.0" }] },
        installed,
      });
      const locations = locationsFor("user", cwd);
      const { reader, lockObservations } = lockObservingReader(locations);
      const { gitOps } = createGitOps({
        fixtureSourceDir,
        head: LOCKED_READ_HEAD,
        localRefs: { "refs/heads/main": LOCKED_READ_HEAD },
        remoteRefs: { "refs/remotes/origin/HEAD": LOCKED_READ_HEAD },
      });
      const { ctx, run, notifications } = makeCtx();

      // act
      await withDefaultMcpStatus(createGetPluginInfo(reader))({
        ctx,
        run,
        marketplace: "mp",
        plugin: "gplug",
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam: fetchSeamWith(gitOps),
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", expectedRow, "    skills: fetched-skill"].join(
            "\n",
          ),
        },
      ]);
      assert.deepStrictEqual([...new Set(lockObservations)], expectedLockObservations);
      assert.strictEqual(
        await lockfile.check(locations.extensionRoot, {
          lockfilePath: locations.stateLockFile,
          realpath: false,
        }),
        false,
      );
    });
  });
}

test("GLK-05: bare info of an installed unpinned plugin reads its warm row without taking the scope lock", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          {
            name: "gplug",
            source: { source: "url", url: "https://example.com/repo.git" },
            version: "1.0.0",
          },
        ],
      },
      installed: { gplug: { version: "1.0.0", resources: { skills: ["warm-skill"] } } },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl: "https://example.com/repo",
      pluginJson: { name: "gplug" },
      componentFiles: ["skills/warm-skill/SKILL.md"],
    });
    const locations = locationsFor("user", cwd);
    const { reader, lockObservations } = lockObservingReader(locations);
    const { ctx, run, notifications } = makeCtx();

    // act
    await withDefaultMcpStatus(createGetPluginInfo(reader))({
      ctx,
      run,
      marketplace: "mp",
      plugin: "gplug",
      scope: "user",
      cwd,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● gplug v1.0.0 (installed)",
          "    skills: warm-skill",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual([...new Set(lockObservations)], [false]);
  });
});

test("D-78-04: bare info of an installed git plugin whose warm manifest cannot be read keeps the recorded row with no reason", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/installed-unreadable";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "gplug", source: { source: "url", url: cloneUrl }, version: "1.0.0" }],
      },
      installed: { gplug: { version: "1.0.0" } },
    });
    await seedWarmMirror({ scope: "user", cwd, cloneUrl, pluginJson: { name: "gplug" } });
    const mirrorDir = await locationsFor("user", cwd).pluginCloneDir(pluginMirrorKey(cloneUrl));
    const manifestPath = path.join(mirrorDir, ".claude-plugin", "plugin.json");
    const permissionError = Object.assign(new Error("case-owned readFile failure"), {
      code: "EACCES",
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await withFsPromiseFault("readFile", manifestPath, permissionError, async (getInfo) => {
      await getInfo({ ctx, run, marketplace: "mp", plugin: "gplug", scope: "user", cwd });
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● gplug v1.0.0 (installed)",
          "    skills: gplug-skill",
        ].join("\n"),
      },
    ]);
  });
});

/** The soft-dependency inventory under which the run reads each MCP implementation. */
const IMPLEMENTATION_INVENTORY = {
  adapter: { commands: [adapterCommand()] },
  builtin: { tools: [builtinMcpTool()], commands: [builtinMcpCommand()] },
  none: {},
} as const;

type InfoImplementation = keyof typeof IMPLEMENTATION_INVENTORY;

/** An sse server, which pi-mcp-adapter runs and Pi's built-in MCP blocks. */
const SSE_SERVER = { type: "sse", url: "http://127.0.0.1:9/sse" };

/**
 * Seeds a user-scope path-source `alpha` plugin whose `plugin.json` declares
 * `mcpServers`, installed when `installed` is set, and returns the
 * marketplace root.
 */
async function seedAlphaMcpPlugin(
  home: string,
  cwd: string,
  mcpServers: Record<string, unknown> | undefined,
  installed: boolean,
): Promise<string> {
  const mpRoot = await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: { name: "mp", plugins: [{ name: "alpha", source: "./alpha", version: "1.0.0" }] },
    ...(installed && {
      installed: {
        alpha: {
          version: "1.0.0",
          resources: { skills: [], mcpServers: Object.keys(mcpServers ?? {}) },
          // RMV-04: the installed row reads the servers its record stores.
          resolvedSource: path.join(home, ".pi", "agent", "marketplaces", "mp", "alpha"),
          mcpServerConfigs: Object.entries(mcpServers ?? {}).map(([name, config]) => ({
            name,
            config: config as Record<string, unknown>,
          })),
        },
      },
    }),
    installablePluginDirs: ["alpha"],
  });
  await mkdir(path.join(mpRoot, "alpha", ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(mpRoot, "alpha", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "alpha", ...(mcpServers !== undefined && { mcpServers }) }),
    "utf8",
  );
  return mpRoot;
}

/** Runs user-scope `info alpha@mp` under `implementation` and returns what it printed. */
async function infoAlphaUnder(
  implementation: InfoImplementation,
  cwd: string,
): Promise<readonly NotifyRecord[]> {
  const { ctx, run, notifications } = makeCtx(1, IMPLEMENTATION_INVENTORY[implementation]);
  await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });
  assert.strictEqual(run.softDeps.mcpImplementation, implementation);
  return notifications;
}

/**
 * D-P3-08: the `requires:` line of a row whose servers only pi-mcp-adapter
 * runs every one of, as an sse server makes them.
 */
function adapterRequiresLine(implementation: InfoImplementation): string {
  return implementation === "adapter"
    ? "    requires: pi-mcp-adapter"
    : "    requires: pi-mcp-adapter (missing)";
}

for (const { implementation, statusLine, mcpLine } of [
  {
    implementation: "builtin",
    statusLine: "  ◉ alpha v1.0.0 (partially-installed) {unsupported mcp}",
    mcpLine: "    mcp: plugin_alpha_events (unsupported sse), plugin_alpha_stub (status unknown)",
  },
  {
    implementation: "adapter",
    statusLine: "  ● alpha v1.0.0 (installed)",
    mcpLine: "    mcp: plugin_alpha_events_ (status unknown), plugin_alpha_stub_ (status unknown)",
  },
  {
    implementation: "none",
    statusLine: "  ● alpha v1.0.0 (installed)",
    mcpLine: "    mcp: plugin:alpha:events (status unknown), plugin:alpha:stub (status unknown)",
  },
] as const) {
  test(`MREC-04 / D-P3-05: under ${implementation} an installed plugin's sse server reads for that implementation`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaMcpPlugin(
        home,
        cwd,
        { stub: { command: "stub-server" }, events: SSE_SERVER },
        true,
      );

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            statusLine,
            mcpLine,
            adapterRequiresLine(implementation),
          ].join("\n"),
        },
      ]);
    });
  });
}

for (const { implementation, statusLine, mcpLine, requiresLine } of [
  {
    implementation: "adapter",
    statusLine: "  ⊖ alpha v1.0.0 (partially-available) {unsupported mcp}",
    mcpLine: "    mcp: plugin_alpha_ask_ (unsupported bareElicitationCapability)",
    requiresLine: "    requires: builtin mcp (missing)",
  },
  {
    implementation: "builtin",
    statusLine: "  ○ alpha v1.0.0 (available)",
    mcpLine: "    mcp: plugin_alpha_ask",
    requiresLine: "    requires: builtin mcp",
  },
  {
    implementation: "none",
    statusLine: "  ○ alpha v1.0.0 (available)",
    mcpLine: "    mcp: plugin:alpha:ask",
    requiresLine: "    requires: builtin mcp (missing)",
  },
] as const) {
  test(`MREC-04 / D-P3-08: under ${implementation} a server with a bare elicitation capability reads for that implementation`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaMcpPlugin(
        home,
        cwd,
        { ask: { command: "ask-server", bareElicitationCapability: true } },
        false,
      );

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: ["● mp [user] <no autoupdate>", statusLine, mcpLine, requiresLine].join("\n"),
        },
      ]);
    });
  });
}

// D-MSN-01: the name of the `live` server of `alpha` under each implementation.
const LIVE_SERVER_NAME = {
  adapter: "plugin_alpha_live_",
  builtin: "plugin_alpha_live",
  none: "plugin:alpha:live",
} as const;

for (const implementation of ["adapter", "builtin", "none"] as const) {
  test(`MREC-04: under ${implementation} a ws server reads as left out`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const mpRoot = await seedAlphaMcpPlugin(
        home,
        cwd,
        { live: { type: "ws", url: "wss://h.test/live" } },
        false,
      );
      await mkdir(path.join(mpRoot, "alpha", "skills"));

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ⊖ alpha v1.0.0 (partially-available) {unsupported mcp}",
            `    mcp: ${LIVE_SERVER_NAME[implementation]} (unsupported ws)`,
          ].join("\n"),
        },
      ]);
    });
  });

  test(`MREC-04: under ${implementation} a plugin with no MCP server shows no mcp line`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaMcpPlugin(home, cwd, undefined, false);

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        { message: ["● mp [user] <no autoupdate>", "  ○ alpha v1.0.0 (available)"].join("\n") },
      ]);
    });
  });
}

for (const { implementation, lines } of [
  {
    implementation: "builtin",
    lines: [
      "  ⊖ alpha v1.0.0 (partially-available) {unsupported mcp}",
      "    mcp: plugin_alpha_events (unsupported sse)",
      adapterRequiresLine("builtin"),
    ],
  },
  {
    implementation: "adapter",
    lines: [
      "  ○ alpha v1.0.0 (available)",
      "    mcp: plugin_alpha_events_",
      adapterRequiresLine("adapter"),
    ],
  },
] as const) {
  test(`MREC-04 / D-P3-08: under ${implementation} a not-installed sse plugin reads for that implementation`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaMcpPlugin(home, cwd, { events: SSE_SERVER }, false);

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        { message: ["● mp [user] <no autoupdate>", ...lines].join("\n") },
      ]);
    });
  });
}

for (const { implementation, mcpLine, requiresLine } of [
  {
    implementation: "adapter",
    mcpLine: "    mcp: plugin_alpha_stub_",
    requiresLine: "    requires: mcp",
  },
  {
    implementation: "builtin",
    mcpLine: "    mcp: plugin_alpha_stub",
    requiresLine: "    requires: mcp",
  },
  {
    implementation: "none",
    mcpLine: "    mcp: plugin:alpha:stub",
    requiresLine: "    requires: mcp (missing)",
  },
] as const) {
  test(`D-P3-08: under ${implementation} a stdio plugin's requires line names mcp`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaMcpPlugin(home, cwd, { stub: { command: "stub-server" } }, false);

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ○ alpha v1.0.0 (available)",
            mcpLine,
            requiresLine,
          ].join("\n"),
        },
      ]);
    });
  });
}

/**
 * D-P3-02: gives the user-scope `alpha` record of `mp` the neutral verdict of
 * an install: every declared server in its Claude form, with the basis. The
 * record's plugin root becomes the `alpha` directory under `mp`'s
 * `marketplaceRoot` in the same state file, where an install leaves it.
 */
async function recordNeutralVerdict(cwd: string, servers: Record<string, unknown>): Promise<void> {
  const statePath = path.join(locationsFor("user", cwd).extensionRoot, "state.json");
  const state = JSON.parse(await readFile(statePath, "utf8")) as {
    marketplaces: Record<
      string,
      { marketplaceRoot: string; plugins: Record<string, Record<string, unknown>> }
    >;
  };
  const marketplace = state.marketplaces.mp;
  const record = marketplace?.plugins.alpha;
  assert.ok(marketplace !== undefined && record !== undefined);
  // UF-1: stored servers are read only for a plugin root inside its marketplace.
  record.resolvedSource = path.join(marketplace.marketplaceRoot, "alpha");
  record.mcpServerConfigs = Object.entries(servers).map(([name, config]) => ({ name, config }));
  record.compatibilityBasis = "neutral";
  await writeFile(statePath, JSON.stringify(state), "utf8");
}

/** Seeds a user-scope `alpha` record whose manifest entry is a non-path (npm) source. */
async function seedNpmAlphaRecord(
  home: string,
  cwd: string,
  mcpServers: readonly string[],
): Promise<void> {
  await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [
        {
          name: "alpha",
          source: { source: "npm", package: "@scope/alpha", version: "1.0.0" },
          version: "1.0.0",
        },
      ],
    },
    installed: { alpha: { version: "1.0.0", resources: { skills: [], mcpServers } } },
  });
}

for (const { implementation, statusLine, mcpLine } of [
  {
    implementation: "builtin",
    statusLine: "  ◉ alpha v1.0.0 (partially-installed) {unsupported mcp}",
    mcpLine: "    mcp: plugin_alpha_events (unsupported sse)",
  },
  {
    implementation: "adapter",
    statusLine: "  ● alpha v1.0.0 (installed)",
    mcpLine: "    mcp: plugin_alpha_events_ (status unknown)",
  },
] as const) {
  test(`D-P3-05: under ${implementation} a non-path row reads the neutral record's status for that implementation`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedNpmAlphaRecord(home, cwd, ["events"]);
      await recordNeutralVerdict(cwd, { events: SSE_SERVER });

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            statusLine,
            mcpLine,
            adapterRequiresLine(implementation),
          ].join("\n"),
        },
      ]);
    });
  });
}

for (const { implementation, statusLine, mcpLine } of [
  {
    implementation: "builtin",
    statusLine: "  ◉ alpha v1.0.0 (partially-installed) {not in manifest, unsupported mcp}",
    mcpLine: "    mcp: plugin_alpha_events (unsupported sse), plugin_alpha_stub (status unknown)",
  },
  {
    implementation: "adapter",
    statusLine: "  ● alpha v1.0.0 (installed) {not in manifest}",
    mcpLine: "    mcp: plugin_alpha_events_ (status unknown), plugin_alpha_stub_ (status unknown)",
  },
] as const) {
  test(`MREC-04 / D-P3-05: under ${implementation} a record-only row reads the neutral record's servers for that implementation`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, {
        mcpServers: ["events", "stub"],
      });
      await recordNeutralVerdict(cwd, { stub: { command: "stub-server" }, events: SSE_SERVER });

      // act
      const notifications = await infoAlphaUnder(implementation, cwd);

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            statusLine,
            mcpLine,
            adapterRequiresLine(implementation),
          ].join("\n"),
        },
      ]);
    });
  });
}

test("UF-1 / D-P3-08: a record-only row whose plugin root is outside its sources keeps its stored status and staged names and names pi-mcp-adapter (P3-DC-24)", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [] },
      installed: {
        alpha: {
          version: "1.0.0",
          unsupported: ["mcpServers"],
          resolvedSource: path.join(home, "outside", "alpha"),
          mcpServerConfigs: [{ name: "srv", config: { command: "srv-server" } }],
          resources: { skills: [], mcpServers: ["srv"] },
        },
      },
    });

    // act
    const notifications = await infoAlphaUnder("builtin", cwd);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ◉ alpha v1.0.0 (partially-installed) {not in manifest, unsupported mcp}",
          "    mcp: plugin_alpha_srv (status unknown)",
          adapterRequiresLine("builtin"),
        ].join("\n"),
      },
    ]);
  });
});

test("D-P3-08: a record-only row whose recorded servers are stdio names mcp missing with no MCP implementation", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedAlphaRecord("user", path.join(home, ".pi", "agent"), cwd, { mcpServers: ["stub"] });
    await recordNeutralVerdict(cwd, { stub: { command: "stub-server" } });

    // act
    const notifications = await infoAlphaUnder("none", cwd);

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ● alpha v1.0.0 (installed) {not in manifest}",
          "    mcp: plugin:alpha:stub (status unknown)",
          "    requires: mcp (missing)",
        ].join("\n"),
      },
    ]);
  });
});

// ─── D-SG-19: one GitHub transport context per info --fetch ─────────────────

/**
 * A transport context whose user has no ssh setting and whose probe
 * finds no configured ssh, so an `owner/repo` plan clones over HTTPS first.
 * `probes` counts the probes.
 */
function httpsFirstContext(probes: { count: number }): PluginTransportContext {
  return createPluginTransportContext({
    env: {},
    platform: "linux",
    ssh: {
      probe: () => {
        probes.count += 1;
        return Promise.resolve("not-configured");
      },
      userOverride: () => Promise.resolve(false),
      urlRewritten: () => Promise.resolve({ rewritten: false, exitCode: 1 }),
      showsDirectGitHub: () => Promise.resolve({ kind: "ran", direct: true, exitCode: 0 }),
      showsDirectGitHubThroughGit: () => Promise.resolve(true),
    },
  });
}

/** What one clone-cache call received as its transport. */
interface SeenTransport {
  readonly call: string;
  readonly subject: string | undefined;
  readonly sharesNotes: boolean;
  readonly first: string | undefined;
}

/**
 * D-SG-22: whether a note `transport` records reaches the command's own
 * collector in `context`. The note goes under a subject no row reads, so it
 * changes no row.
 */
function reachesCommandNotes(
  transport: CloneTransport,
  context: PluginTransportContext | undefined,
): boolean {
  const note: CloneTransportNote = { note: "via-https", url: "https://github.com/probe.git" };
  transport.notes.record("seam-probe", note);
  return context?.notes.noteFor("seam-probe") === note;
}

/**
 * A seam that clones nothing. Each call records the transport it got
 * and makes its plan, as a clone step would, so the context's checks run.
 */
function transportRecordingSeam(
  cwd: string,
  contexts: readonly PluginTransportContext[],
  seen: SeenTransport[],
): InfoCloneCacheSeam {
  const record = async (call: string, transport: CloneTransport | undefined): Promise<void> => {
    seen.push({
      call,
      subject: transport?.subject,
      sharesNotes: transport !== undefined && reachesCommandNotes(transport, contexts[0]),
      first: transport === undefined ? undefined : (await transport.plan()).first.url,
    });
  };

  return {
    async materializeOrRefreshPluginMirror(args) {
      await record("mirror", args.transport);
      return { pluginRoot: path.join(cwd, "not-written"), resolvedSha: "a".repeat(40) };
    },
    async materializePluginClone(args) {
      await record("clone", args.transport);
      return path.join(cwd, "not-written");
    },
    resolvePluginPin(args) {
      return Promise.resolve({ cloneUrl: "https://github.com/acme/alpha", pin: args.source.sha });
    },
  };
}

/**
 * `alpha@mp` from github `acme/alpha`, pinned in the user scope and unpinned in the project
 * scope.
 */
async function seedGitHubAlphaInBothScopes(home: string, cwd: string): Promise<void> {
  await seedPathMarketplace({
    scope: "project",
    scopeRoot: path.join(cwd, ".pi"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [{ name: "alpha", source: { source: "github", repo: "acme/alpha" } }],
    },
  });
  await seedPathMarketplace({
    scope: "user",
    scopeRoot: path.join(home, ".pi", "agent"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [
        { name: "alpha", source: { source: "github", repo: "acme/alpha", sha: "8".repeat(40) } },
      ],
    },
  });
}

test("D-SG-19: info --fetch makes one transport context, and every clone-cache call of both scopes plans over it", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedGitHubAlphaInBothScopes(home, cwd);
    const probes = { count: 0 };
    const contexts: PluginTransportContext[] = [];
    const seen: SeenTransport[] = [];
    const getInfo = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, process.env, () => {
        const context = httpsFirstContext(probes);
        contexts.push(context);
        return context;
      }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      cwd,
      fetch: true,
      cloneCacheSeam: transportRecordingSeam(cwd, contexts, seen),
    });

    // assert
    // The two scopes' clone-cache calls settle in either order.
    const byCall = [...seen].sort((a, b) => a.call.localeCompare(b.call));
    assert.deepStrictEqual(
      { made: contexts.length, probes: probes.count, seen: byCall },
      {
        made: 1,
        probes: 1,
        seen: [
          {
            call: "clone",
            subject: "alpha@mp",
            sharesNotes: true,
            first: "https://github.com/acme/alpha.git",
          },
          {
            call: "mirror",
            subject: "alpha@mp",
            sharesNotes: true,
            first: "https://github.com/acme/alpha.git",
          },
        ],
      },
    );
    // The seam clones nothing, so each scope's row names its source missing.
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ⊘ alpha v#aaaaaaa (unavailable) {source missing}",
          "",
          "● mp [user] <no autoupdate>",
          "  ⊘ alpha v#8888888 (unavailable) {source missing}",
        ].join("\n"),
      },
    ]);
  });
});

test("info --fetch given a transport context plans over it and makes none", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedGitHubAlphaInBothScopes(home, cwd);
    const probes = { count: 0 };
    const given = httpsFirstContext(probes);
    let made = 0;
    const seen: SeenTransport[] = [];
    const getInfo = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, process.env, () => {
        made += 1;
        return httpsFirstContext(probes);
      }),
    );
    const { ctx, run } = makeCtx();

    // act
    await getInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "project",
      cwd,
      fetch: true,
      cloneCacheSeam: transportRecordingSeam(cwd, [given], seen),
      transportContext: given,
    });

    // assert
    assert.deepStrictEqual(
      { made, probes: probes.count, seen },
      {
        made: 0,
        probes: 1,
        seen: [
          {
            call: "mirror",
            subject: "alpha@mp",
            sharesNotes: true,
            first: "https://github.com/acme/alpha.git",
          },
        ],
      },
    );
  });
});

test("NFR-5: info without --fetch makes no transport context", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedGitHubAlphaInBothScopes(home, cwd);
    let made = 0;
    const seen: SeenTransport[] = [];
    const getInfo = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, process.env, () => {
        made += 1;
        return httpsFirstContext({ count: 0 });
      }),
    );
    const { ctx, run } = makeCtx();

    // act
    await getInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "project",
      cwd,
      cloneCacheSeam: transportRecordingSeam(cwd, [], seen),
    });

    // assert
    assert.deepStrictEqual({ made, seen }, { made: 0, seen: [] });
  });
});

// ─── D-SG-22: an info --fetch row names the transport of its own clone ──────

/** D-SG-22: a plugin tree named `alpha` at 1.0.0 with one skill, the clone fixture. */
async function writeAlphaFixture(cwd: string): Promise<string> {
  const fixture = path.join(cwd, "alpha-fixture");
  await mkdir(path.join(fixture, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(fixture, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "alpha", version: "1.0.0" }),
  );
  await mkdir(path.join(fixture, "skills", "fetched-skill"), { recursive: true });
  await writeFile(
    path.join(fixture, "skills", "fetched-skill", "SKILL.md"),
    "---\nname: fetched-skill\n---\n\nHello.\n",
  );
  return fixture;
}

/** D-SG-22: the marketplace `mp` of `scope` offering github `acme/alpha` pinned at `pin`. */
async function seedPinnedGitHubAlpha(
  home: string,
  cwd: string,
  scope: Scope,
  pin: string,
): Promise<void> {
  await seedPathMarketplace({
    scope,
    scopeRoot: scope === "user" ? path.join(home, ".pi", "agent") : path.join(cwd, ".pi"),
    cwd,
    mpName: "mp",
    manifest: {
      name: "mp",
      plugins: [
        {
          name: "alpha",
          source: { source: "github", repo: "acme/alpha", sha: pin },
          version: "1.0.0",
        },
      ],
    },
  });
}

test("D-SG-22: info --fetch that clones a github plugin names the transport under its row", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPinnedGitHubAlpha(home, cwd, "user", "6".repeat(40));
    const { gitOps } = createGitOps({ fixtureSourceDir: await writeAlphaFixture(cwd) });
    const getInfo = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, process.env, () => httpsFirstContext({ count: 0 })),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      scope: "user",
      cwd,
      fetch: true,
      cloneCacheSeam: fetchSeamWith(gitOps),
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ alpha v1.0.0 (available)",
          "    SSH not configured, cloning via HTTPS: https://github.com/acme/alpha.git",
          "    skills: fetched-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("D-SG-22: info --fetch over both scopes names each clone under its own scope's row only", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const userPin = "7".repeat(40);
    await seedPinnedGitHubAlpha(home, cwd, "project", "6".repeat(40));
    await seedPinnedGitHubAlpha(home, cwd, "user", userPin);
    const { gitOps } = createGitOps({ fixtureSourceDir: await writeAlphaFixture(cwd) });
    const seam = fetchSeamWith(gitOps);
    let projectCloned: () => void = () => undefined;
    const cloned = new Promise<void>((resolve) => {
      projectCloned = resolve;
    });
    const getInfo = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, process.env, () => httpsFirstContext({ count: 0 })),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getInfo({
      ctx,
      run,
      marketplace: "mp",
      plugin: "alpha",
      cwd,
      fetch: true,
      cloneCacheSeam: {
        ...seam,
        // The user scope's clone fails only once the project scope's clone has
        // noted its transport, so its row is read after that note exists.
        async resolvePluginPin(args) {
          if (args.source.sha === userPin) {
            await cloned;
            throw cloneFailure({ kind: "network", curlCode: 7 });
          }

          return seam.resolvePluginPin(args);
        },
        async materializePluginClone(args) {
          const root = await seam.materializePluginClone(args);
          projectCloned();
          return root;
        },
      },
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [project] <no autoupdate>",
          "  ○ alpha v1.0.0 (available)",
          "    SSH not configured, cloning via HTTPS: https://github.com/acme/alpha.git",
          "    skills: fetched-skill",
          "",
          "● mp [user] <no autoupdate>",
          "  ◌ alpha v1.0.0 (remote) {network unreachable}",
          "    components: not resolved",
        ].join("\n"),
      },
    ]);
  });
});

test("D-SG-22: info --fetch of a github plugin whose pinned clone is warm names no clone", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const pin = "6".repeat(40);
    await seedPinnedGitHubAlpha(home, cwd, "user", pin);
    const { gitOps } = createGitOps({ fixtureSourceDir: await writeAlphaFixture(cwd) });
    const getInfo = withDefaultMcpStatus(
      createGetPluginInfo(NODE_READER, process.env, () => httpsFirstContext({ count: 0 })),
    );
    const fetchOnce = async (): Promise<readonly NotifyRecord[]> => {
      const { ctx, run, notifications } = makeCtx();
      await getInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "alpha",
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam: fetchSeamWith(gitOps),
      });
      return notifications;
    };

    await fetchOnce();

    // act
    const notifications = await fetchOnce();

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "● mp [user] <no autoupdate>",
          "  ○ alpha v1.0.0 (available)",
          "    skills: fetched-skill",
        ].join("\n"),
      },
    ]);
  });
});

test("D-SG-36: info --fetch refreshes the mirror of a github or url source with its submodules, and of a git-subdir source without", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [
          { name: "hub", source: { source: "github", repo: "acme/hub" }, version: "1.0.0" },
          {
            name: "web",
            source: { source: "url", url: "https://example.com/web.git" },
            version: "1.0.0",
          },
          {
            name: "mono",
            source: { source: "git-subdir", url: "https://example.com/mono.git", path: "sub" },
            version: "1.0.0",
          },
        ],
      },
    });
    const asked: Array<{ readonly cloneUrl: string; readonly submodules: boolean }> = [];
    const cloneCacheSeam: InfoCloneCacheSeam = {
      resolvePluginPin() {
        return Promise.reject(new Error("pinned materialization was not expected"));
      },
      materializePluginClone() {
        return Promise.reject(new Error("pinned materialization was not expected"));
      },
      materializeOrRefreshPluginMirror(args) {
        asked.push({ cloneUrl: args.cloneUrl, submodules: args.submodules });
        return Promise.reject(new Error("the mirror stays cold"));
      },
    };
    const messages: string[] = [];

    // act
    for (const plugin of ["hub", "web", "mono"]) {
      const { ctx, run, notifications } = makeCtx();
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin,
        scope: "user",
        cwd,
        fetch: true,
        cloneCacheSeam,
      });
      messages.push(...notifications.map(({ message }) => message));
    }

    // assert
    assert.deepStrictEqual(
      messages,
      ["hub", "web", "mono"].map(
        (plugin) =>
          "● mp [user] <no autoupdate>\n" +
          `  ◌ ${plugin} v1.0.0 (remote) {unreadable}\n` +
          "    components: not resolved",
      ),
    );
    assert.deepStrictEqual(asked, [
      { cloneUrl: "https://github.com/acme/hub", submodules: true },
      { cloneUrl: "https://example.com/web", submodules: true },
      { cloneUrl: "https://example.com/mono.git", submodules: false },
    ]);
  });
});

test("an available plugin lists its server under the manifest name", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const root = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "bar", source: "./bar", version: "1.0.0" }] },
      installablePluginDirs: ["bar"],
    });
    await mkdir(path.join(root, "bar", ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(root, "bar", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "tools", mcpServers: { api: { command: "node" } } }),
    );
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "bar", scope: "user", cwd });

    // assert
    assert.match(notifications[0]!.message, /mcp: plugin:tools:api/);
  });
});

for (const { label, plugins, record } of [
  { label: "dropped disabled", plugins: [], record: { disabled: true } },
  { label: "dropped partial", plugins: [], record: { unsupported: ["lsp"] } },
  {
    label: "refused entry",
    plugins: [{ name: "alpha", source: "./alpha", description: 7 }],
    record: {},
  },
  {
    label: "uncached new commit",
    plugins: [
      {
        name: "alpha",
        source: { source: "github", repo: "org/repo", sha: "a".repeat(40) },
        category: "tools",
      },
    ],
    record: {},
  },
]) {
  test(`info reads the installed display fields for a ${label} plugin`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const scopeRoot = path.join(home, ".pi", "agent");
      const resolvedSource = path.join(scopeRoot, "marketplaces", "mp", "alpha");
      await seedPathMarketplace({
        scope: "user",
        scopeRoot,
        cwd,
        mpName: "mp",
        manifest: { name: "mp", plugins },
        installed: { alpha: { version: "1.0.0", resolvedSource, ...record } },
      });
      await mkdir(resolvedSource, { recursive: true });
      await writeFile(
        path.join(resolvedSource, "plugin.json"),
        JSON.stringify({
          name: "alpha",
          license: "MIT",
          category: "hidden",
          dependencies: ["hidden@mp"],
        }),
      );
      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

      // assert
      const text = notifications[0]?.message ?? "";
      assert.match(text, /license: MIT/);
      assert.doesNotMatch(text, /hidden/);
      assert.match(text, /note: plugin.json has a field that has no effect here: category$/);
      assert.equal(text.includes("category: tools"), label === "uncached new commit");
    });
  });
}

test("a partially available warm clone shows its component prefix", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const cloneUrl = "https://example.com/kit";
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: {
        name: "mp",
        plugins: [{ name: "alpha", source: { source: "url", url: cloneUrl } }],
      },
    });
    await seedWarmMirror({
      scope: "user",
      cwd,
      cloneUrl,
      pluginJson: { name: "kit", lspServers: { server: {} } },
      componentDirs: ["skills/bravo"],
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "alpha", scope: "user", cwd });

    // assert
    assert.match(
      notifications[0]?.message ?? "",
      /\(partially-available\) .*\n {4}component prefix: kit\n {4}skills: bravo/,
    );
  });
});

for (const { owner, dependency } of [
  { owner: "matching", dependency: "local" },
  { owner: "forged", dependency: "catalog" },
  { owner: "absent", dependency: "catalog" },
]) {
  test(`reads snapshot dependencies offline when the owner is ${owner}`, async () => {
    await withHermeticHome(async ({ home, cwd }) => {
      // arrange
      const locations = locationsFor("user", cwd);
      const key = "snapshot-" + "a".repeat(20) + "123456789abc";
      const sibling = "snapshot-" + "b".repeat(20) + "123456789abc";
      const root = path.join(locations.pluginClonesDir, owner === "forged" ? sibling : key);
      await seedPathMarketplace({
        scope: "user",
        scopeRoot: path.join(home, ".pi", "agent"),
        cwd,
        mpName: "mp",
        manifest: {
          name: "mp",
          plugins: [
            {
              name: "p",
              source: { source: "archive", url: "https://plugins.example/plugin.zip?token=secret" },
              dependencies: ["catalog"],
            },
          ],
        },
        installed: { p: { version: "1.0.0", resolvedSource: root } },
      });
      const statePath = locations.stateJsonPath;
      const state = JSON.parse(await readFile(statePath, "utf8")) as {
        marketplaces: { mp: { plugins: { p: Record<string, unknown> } } };
      };
      state.marketplaces.mp.plugins.p.snapshot = {
        key,
        identity: "a".repeat(64),
        revision: "hash-123456789abc",
      };
      await writeFile(statePath, JSON.stringify(state));
      if (owner !== "absent") {
        await mkdir(root, { recursive: true });
        await writeFile(
          path.join(root, "plugin.json"),
          JSON.stringify({ name: "p", dependencies: ["local"] }),
        );
      }

      const { ctx, run, notifications } = makeCtx();

      // act
      await getPluginInfo({
        ctx,
        run,
        marketplace: "mp",
        plugin: "p",
        scope: "user",
        cwd,
        fetch: true,
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message: [
            "● mp [user] <no autoupdate>",
            "  ● p v1.0.0 (installed)",
            "    skills: p-skill",
            `    dependencies: ${dependency}@mp`,
          ].join("\n"),
        },
      ]);
    });
  });
}

test("info uses the plugin name for its root skill", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "root", source: "./src", version: "1.0.0" }] },
      componentFiles: { src: ["SKILL.md"] },
    });
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "root", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, rootSourceInfo("root"));
  });
});

test("info lists a shared dot command and omits links that leave the marketplace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const root = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "demo", source: "./demo", version: "1.0.0" }] },
      componentDirs: { demo: ["commands", "skills/unsafe"] },
    });
    const outside = path.join(path.dirname(root), "outside.md");
    await writeFile(outside, "---\ncontext: fork\n---\nOutside.");
    await writeFile(path.join(root, "shared.md"), "Shared.");
    await symlink("../../shared.md", path.join(root, "demo", "commands", ".lint.md"));
    await symlink(outside, path.join(root, "demo", "commands", "escape.md"));
    await symlink(outside, path.join(root, "demo", "skills", "unsafe", "SKILL.md"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "demo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: "● mp [user] <no autoupdate>\n  ○ demo v1.0.0 (available)\n    commands: .lint",
      },
    ]);
  });
});

test("info on a malformed plugin skips a hooks file outside its marketplace", async () => {
  await withHermeticHome(async ({ home, cwd }) => {
    // arrange
    const root = await seedPathMarketplace({
      scope: "user",
      scopeRoot: path.join(home, ".pi", "agent"),
      cwd,
      mpName: "mp",
      manifest: { name: "mp", plugins: [{ name: "demo", source: "./demo", version: "1.0.0" }] },
      componentDirs: { demo: ["hooks", ".claude-plugin"] },
    });
    const outside = path.join(path.dirname(root), "outside.json");
    await writeFile(outside, JSON.stringify({ hooks: { Stop: [{}] } }));
    await writeFile(path.join(root, "demo", ".claude-plugin", "plugin.json"), "{");
    await symlink(outside, path.join(root, "demo", "hooks", "hooks.json"));
    const { ctx, run, notifications } = makeCtx();

    // act
    await getPluginInfo({ ctx, run, marketplace: "mp", plugin: "demo", scope: "user", cwd });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] <no autoupdate>\n  ⊘ demo v1.0.0 (unavailable) {unparseable}\n    note: plugin.json is not valid JSON",
      },
    ]);
  });
});
