// Owner suite for `edge/handlers/tools.ts`: the two read-only LLM tools
// (`pi_claude_marketplace_list` and `pi_claude_marketplace_plugin_list`) and the
// complete registered-tool status projection.
//
// Registration is not the behavior. Each rendering case captures the registered
// callback off the recorded `registerTool` call and invokes it against a seeded
// tree, so the tool body runs rather than merely being installed.
//
// The list-surface status vocabulary these tools project is owned by
// `test/orchestrators/plugin/list-flow.test.ts`; every expected status here is a
// written-out literal, never a value this suite derives by re-running the
// production classification it is checking.
//
// D-02 / SC-4: both tools are read-only, so every case replaces
// `NODE_GIT_PROCESS.run` -- the door every git process of the default port
// starts through -- with a counting fail-fast stub and asserts its call count
// is zero. That zero is an NFR-5 regression guard, NOT a discriminated proof:
// the fixture could need git (`remote-mp` declares a git source with no
// clone) but no parameter either tool exposes turns materialization on, so no
// positive control exists. See `trapGitProcess`. The Pi boundary states no
// `ctx.ui` expectation, which is what proves the tools never notify. Each tool's non-empty path
// promises exactly one soft-dependency probe -- the snapshot of its
// notification run (LLMT-01) -- and every other path promises none.

import assert from "node:assert/strict";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  registerListMarketplacesTool,
  registerListPluginsTool,
} from "../../../extensions/pi-claude-marketplace/edge/handlers/tools.ts";
import { otherGenerationScopes } from "../../../extensions/pi-claude-marketplace/orchestrators/state-generation.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { NODE_GIT_PROCESS } from "../../../extensions/pi-claude-marketplace/platform/git-process.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { adapterCommand, builtinMcpCommand } from "../../platform/pi-inventory-seed.ts";
import { expectSoftDepProbes } from "../notification-boundary.ts";

import type { scopeRootsProbe } from "../../../extensions/pi-claude-marketplace/orchestrators/scope-roots.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  CommandInventoryItem,
  ExtensionAPI,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type {
  PluginStatus,
  Reason,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";

/**
 * The tool definition shape `registerTool` receives, minus the two optional
 * custom renderers. Both tools leave those undeclared, and their generic
 * signatures are the only members a definition instantiated at a concrete
 * schema cannot widen into the uninstantiated form, so omitting them keeps the
 * capture derived from the production parameter type rather than hand-written.
 */
type ToolRegistration = Omit<
  Parameters<ExtensionAPI["registerTool"]>[0],
  "renderCall" | "renderResult"
>;

/**
 * The Pi API with `registerTool` restated as a property. The API declares it as
 * a generic method, and a method may not be read as a value, so the recorder
 * could not be installed on a mock of the API itself. The narrowed shape is
 * still what the two registration functions accept.
 */
type ToolRegistrar = Omit<ExtensionAPI, "registerTool"> & {
  readonly registerTool: (tool: ToolRegistration) => void;
};

interface ToolBoundary {
  readonly ctx: ExtensionToolContext;
  readonly pi: ExtensionAPI;
  /** Every tool definition the registration function installed, in call order. */
  readonly registrations: readonly ToolRegistration[];
  readonly verifyBoundary: () => void;
}

interface RegisteredToolBoundary {
  readonly ctx: ExtensionToolContext;
  readonly registration: ToolRegistration;
  readonly verifyBoundary: () => void;
}
type MarketplaceRecord = ExtensionState["marketplaces"][string];
type PluginRecord = MarketplaceRecord["plugins"][string];

interface HermeticScope {
  readonly cwd: string;
  /** How many times the case tried to start a git process itself. */
  gitProcessRuns(): number;
}

interface SeededInstall {
  readonly version: string;
  /** Writes the record's `enabled: false` disabled marker (ENBL-05). */
  readonly disabled?: boolean;
  /** Persisted `compatibility.unsupported` kinds, which make `installable` false. */
  readonly unsupported?: readonly string[];
  /** Persisted agent resources, which make the row depend on pi-subagents. */
  readonly agents?: readonly string[];
}

interface SeededPlugin {
  readonly name: string;
  /** Declare the entry in `marketplace.json` (default true). */
  readonly inManifest?: boolean;
  readonly manifestVersion?: string;
  /**
   * Declare an unsupported component kind on the manifest entry, beside an
   * empty `skills` folder, so the plugin stays partially available.
   */
  readonly declaresUnsupported?: boolean;
  /**
   * The manifest entry's `source`, defaulting to the sibling path form. A git
   * form with nothing materialized under the scope's clone root is what the
   * list orchestrator classifies as the cold `(remote)` bucket, from the
   * filesystem alone -- no network (RSTA-01 / NFR-5).
   */
  readonly source?: { readonly source: "url"; readonly url: string };
  /**
   * Write `defaultEnabled: false` on the manifest entry, which is what makes a
   * not-installed candidate row claim `{installs disabled}` (OUT-02).
   */
  readonly installDisabled?: boolean;
  /** Create the on-disk plugin tree (default true). */
  readonly pluginTree?: boolean;
  /** The text of the plugin's `.mcp.json`; absent means the plugin ships none. */
  readonly mcpJson?: string;
  readonly installed?: SeededInstall;
}

interface SeededMarketplace {
  readonly name: string;
  readonly plugins: readonly SeededPlugin[];
  /** The recorded last-update time; absent means the record carries none. */
  readonly lastUpdatedAt?: string;
  /** The recorded source; absent means the marketplace's local folder. */
  readonly source?: { readonly kind: "url"; readonly raw: string };
}

/** The wire plugin row shape each `details.marketplaces` block carries. */
interface ExpectedPluginRow {
  readonly status: PluginStatus;
  readonly name: string;
  readonly id: string;
  readonly reasons: readonly Reason[];
  readonly version?: string;
  readonly scope?: Scope;
}

/** The wire marketplace block shape `details.marketplaces` carries. */
interface ExpectedMarketplaceBlock {
  readonly name: string;
  readonly scope: Scope;
  readonly plugins: readonly ExpectedPluginRow[];
}

/**
 * SG-TRN-01 / NFR-5: replace `run` of the default git process with a
 * counting fail-fast throw owned by the test context, which restores it after
 * the case. `NODE_GIT_PROCESS.run` is the door because `platform/git.ts`
 * binds the default port's git commands to `NODE_GIT_PROCESS` and reads `run`
 * when one of them starts, so the trap refuses each git process the default
 * port would start before it starts.
 *
 * The zero asserted against this counter is an NFR-5 REGRESSION GUARD WITH NO
 * POSITIVE CONTROL, and the two halves of that are separate facts. The fixture
 * is NOT vacuous: `remote-mp` declares `https://127.0.0.1:9/alpha.git`, a git
 * source with no clone on disk, which is an input that would need git to
 * resolve any further -- the row is projected offline instead. But no
 * parameter either tool exposes turns materialization on, so there is no 0
 * versus non-0 pair to assert, and this zero is not presented as a
 * discriminated proof.
 *
 * The door is not `https.request`: system git is a child process that opens its
 * own connections, so a spy on Node's HTTP client records zero whatever the
 * tools do, as a global-fetch spy would. The instrument itself is known to
 * fire: a default-port `ls-remote` planted in `loadToolPluginPayload` turns red
 * the cases that route through the plugin-list tool body, so the absence of a
 * positive control is a fact about the tool's parameter space, not about the
 * detector.
 */
function trapGitProcess(t: TestContext): () => number {
  const runSpy = t.mock.method(NODE_GIT_PROCESS, "run", (): Promise<never> =>
    Promise.reject(new Error("the read-only tool surface must not start git")),
  );
  return (): number => runSpy.mock.callCount();
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared: `getAgentDir()` reads it before `homedir()`,
 * so an ambient value would defeat a hermetic `HOME` (SC-1). Removal and both
 * environment restores are registered before the tool runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { cwd } = await createHermeticEnvironment(t, `tools-${label}-`);
  const gitProcessRuns = trapGitProcess(t);
  return { cwd, gitProcessRuns };
}

function marketplaceRootIn(cwd: string, marketplaceName: string): string {
  return path.join(cwd, "marketplaces", marketplaceName);
}

function manifestPathIn(cwd: string, marketplaceName: string): string {
  return path.join(marketplaceRootIn(cwd, marketplaceName), ".claude-plugin", "marketplace.json");
}

function pluginRootIn(cwd: string, marketplaceName: string, pluginName: string): string {
  return path.join(marketplaceRootIn(cwd, marketplaceName), "plugins", pluginName);
}

function installedRecord(resolvedSource: string, installed: SeededInstall): PluginRecord {
  const unsupported = installed.unsupported ?? [];
  return {
    version: installed.version,
    resolvedSource,
    compatibility: {
      installable: unsupported.length === 0,
      notes: [],
      supported: [],
      unsupported: [...unsupported],
    },
    resources: {
      skills: [],
      prompts: [],
      agents: [...(installed.agents ?? [])],
      mcpServers: [],
      hooks: [],
      workflows: [],
    },
    enabled: installed.disabled !== true,
    provenance: "explicit",
    installedAt: "2026-06-17T00:00:00.000Z",
    updatedAt: "2026-06-17T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
}

function recordedSourceOf(
  cwd: string,
  marketplace: SeededMarketplace,
): MarketplaceRecord["source"] {
  return marketplace.source ?? { kind: "path", raw: marketplaceRootIn(cwd, marketplace.name) };
}

async function layoutMarketplace(
  cwd: string,
  scope: Scope,
  marketplace: SeededMarketplace,
): Promise<MarketplaceRecord> {
  const marketplaceRoot = marketplaceRootIn(cwd, marketplace.name);
  const manifestPath = manifestPathIn(cwd, marketplace.name);
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const catalog = JSON.stringify({
    name: marketplace.name,
    owner: { name: "fixtures" },
    plugins: marketplace.plugins
      .filter((plugin) => plugin.inManifest !== false)
      .map((plugin) => ({
        name: plugin.name,
        source: plugin.source ?? `./plugins/${plugin.name}`,
        ...(plugin.manifestVersion === undefined ? {} : { version: plugin.manifestVersion }),
        ...(plugin.declaresUnsupported === true ? { lspServers: { ls: {} } } : {}),
        ...(plugin.installDisabled === true ? { defaultEnabled: false } : {}),
      })),
  });
  await writeFile(manifestPath, catalog, "utf8");

  const records: Record<string, PluginRecord> = {};
  for (const plugin of marketplace.plugins) {
    const pluginRoot = pluginRootIn(cwd, marketplace.name, plugin.name);
    if (plugin.pluginTree !== false) {
      await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
      await writeFile(
        path.join(pluginRoot, ".claude-plugin", "plugin.json"),
        JSON.stringify({
          name: plugin.name,
          ...(plugin.manifestVersion === undefined ? {} : { version: plugin.manifestVersion }),
        }),
        "utf8",
      );
      if (plugin.mcpJson !== undefined) {
        await writeFile(path.join(pluginRoot, ".mcp.json"), plugin.mcpJson, "utf8");
      }

      if (plugin.declaresUnsupported === true) {
        await mkdir(path.join(pluginRoot, "skills"));
      }
    }

    if (plugin.installed !== undefined) {
      records[plugin.name] = installedRecord(pluginRoot, plugin.installed);
    }
  }

  return {
    name: marketplace.name,
    scope,
    source: recordedSourceOf(cwd, marketplace),
    addedFromCwd: cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: catalog,
    plugins: records,
    ...(marketplace.lastUpdatedAt === undefined
      ? {}
      : { lastUpdatedAt: marketplace.lastUpdatedAt }),
  };
}

/**
 * Lay out every declared marketplace inside the case's own working directory and
 * write the scope's `state.json` naming them. Everything lives under `cwd`, so
 * the case's removal covers it.
 */
async function seedScope(
  cwd: string,
  scope: Scope,
  marketplaces: readonly SeededMarketplace[],
): Promise<void> {
  const records: Record<string, MarketplaceRecord> = {};
  for (const marketplace of marketplaces) {
    records[marketplace.name] = await layoutMarketplace(cwd, scope, marketplace);
  }

  const locations = locationsFor(scope, cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: records,
  });
}

const FTP_SOURCE_WITH_TOKEN = "ftp://user:ghp_abcdefghijklmnopqrstuv@git.example.com/o/r.git";

/**
 * Write a project `state.json` holding one marketplace recorded with a `url`
 * source. The loaders re-parse `raw` on every load (MURL-01), so a raw that
 * does not parse as a url makes the load throw with the raw in its message.
 */
async function seedUrlSourceMarketplace(cwd: string, name: string, raw: string): Promise<void> {
  const { extensionRoot } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [name]: {
        name,
        scope: "project",
        source: { kind: "url", raw },
        addedFromCwd: cwd,
        manifestPath: manifestPathIn(cwd, name),
        marketplaceRoot: marketplaceRootIn(cwd, name),
        lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
        plugins: {},
      },
    },
  });
}

/**
 * The boundary one tool case needs, sized to that case exactly.
 *
 * `registerTool` is promised once, so a second registration or none at all
 * fails at `verifyBoundary()`. `ctx.cwd` is promised exactly as often as the
 * case's path reads it: the GEN-03 generation check takes one read on every
 * path, the marketplace existence check and the payload load take one read
 * each, and a path that short-circuits before the load takes one more in
 * total. `probes` soft-dependency probes are promised, each finding no
 * companion loaded: the marketplace tool's notification run takes one on its
 * non-empty path, the plugin tool's run takes one on every path that loads the
 * payload (MREC-03: the run names the MCP implementation the rows follow), and
 * every other path never probes.
 *
 * `ctx.ui` carries no expectation on purpose, so an attempt to notify fails
 * where it happens -- a tool returns its result and never reaches the
 * slash-command notification channel.
 */
function createToolBoundary(
  cwd?: {
    readonly value: string;
    readonly reads: number;
  },
  probes = 0,
  commands: readonly CommandInventoryItem[] = [],
): ToolBoundary {
  const registrations: ToolRegistration[] = [];
  const ctx = mock<ExtensionToolContext>({ exactParams: true, name: "extension context" });
  const pi = mock<ToolRegistrar>({ exactParams: true, name: "extension API" });
  when(() => pi.registerTool)
    .thenReturn((tool) => {
      registrations.push(tool);
    })
    .times(1);
  if (cwd !== undefined) {
    when(() => ctx.cwd)
      .thenReturn(cwd.value)
      .times(cwd.reads);
  }

  expectSoftDepProbes(pi, probes, [], commands);

  return {
    ctx,
    pi,
    registrations,
    verifyBoundary: (): void => {
      verify(ctx);
      verify(pi);
    },
  };
}

/**
 * Register the tool and narrow the recorded definition, for the cases whose act
 * is the tool callback rather than the registration. The guard only narrows;
 * the `times(1)` promise above is what proves exactly one tool was installed.
 */
function registerToolUnderTest(
  register: (pi: ExtensionAPI) => void,
  cwd?: { readonly value: string; readonly reads: number },
  probes = 0,
  commands: readonly CommandInventoryItem[] = [],
): RegisteredToolBoundary {
  const boundary = createToolBoundary(cwd, probes, commands);
  register(boundary.pi);
  const [registration] = boundary.registrations;
  if (registration === undefined) {
    throw new Error("the registration function installed no tool definition");
  }

  return { ctx: boundary.ctx, registration, verifyBoundary: boundary.verifyBoundary };
}

describe("registerListMarketplacesTool", () => {
  test("registers pi_claude_marketplace_list with its scope parameter", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-registration");
    const { pi, registrations, verifyBoundary } = createToolBoundary();
    const expectedDefinition = {
      name: "pi_claude_marketplace_list",
      label: "Claude Marketplace List",
      description: "List configured Claude plugin marketplaces.",
      promptSnippet:
        "Use pi_claude_marketplace_list to inspect configured Claude plugin marketplaces.",
      parameters: {
        type: "object",
        properties: {
          scope: {
            anyOf: [
              { type: "string", const: "user" },
              { type: "string", const: "project" },
            ],
            description:
              'Scope whose marketplaces to list: "user" or "project". Default: both scopes.',
          },
        },
      },
    };

    // act
    registerListMarketplacesTool(pi);

    // assert
    assert.deepStrictEqual(
      registrations.map((tool) => Object.keys(tool)),
      [["name", "label", "description", "promptSnippet", "parameters", "execute"]],
    );
    assert.deepStrictEqual(
      registrations.map((tool) => ({
        name: tool.name,
        label: tool.label,
        description: tool.description,
        promptSnippet: tool.promptSnippet,
        parameters: tool.parameters,
      })),
      [expectedDefinition],
    );
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("reports no marketplaces configured when neither scope holds a record", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-empty");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      {
        value: scope.cwd,
        reads: 2,
      },
    );
    const expectedResult = {
      content: [{ type: "text", text: "No marketplaces configured." }],
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("renders one line per marketplace and details of the list command's blocks", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-populated");
    await seedScope(scope.cwd, "project", [
      {
        name: "proj-mp",
        plugins: [{ name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
    ]);
    await seedScope(scope.cwd, "user", [{ name: "user-mp", plugins: [] }]);
    const projectRoot = marketplaceRootIn(scope.cwd, "proj-mp");
    const userRoot = marketplaceRootIn(scope.cwd, "user-mp");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [
        {
          type: "text",
          text: `[project] proj-mp -- 1 available • 1 installed -- ${projectRoot}\n[user] user-mp -- 0 available -- ${userRoot}`,
        },
      ],
      details: {
        marketplaces: [
          { name: "proj-mp", scope: "project", plugins: [] },
          { name: "user-mp", scope: "user", plugins: [] },
        ],
      },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  for (const { requestedScope, marketplace } of [
    { requestedScope: "project", marketplace: "proj-mp" },
    { requestedScope: "user", marketplace: "user-mp" },
  ] as const satisfies readonly { requestedScope: Scope; marketplace: string }[]) {
    test(`narrows the list to the ${requestedScope} scope when the scope parameter is set`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, `list-scope-${requestedScope}`);
      await seedScope(scope.cwd, "project", [
        {
          name: "proj-mp",
          plugins: [
            { name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
            { name: "bravo", manifestVersion: "1.0.0" },
          ],
        },
      ]);
      await seedScope(scope.cwd, "user", [
        {
          name: "user-mp",
          plugins: [
            { name: "charlie", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
            { name: "delta", manifestVersion: "1.0.0" },
          ],
        },
      ]);
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        registerListMarketplacesTool,
        { value: scope.cwd, reads: 2 },
        1,
      );
      const expectedResult = {
        content: [
          {
            type: "text",
            text: `[${requestedScope}] ${marketplace} -- 2 available • 1 installed -- ${marketplaceRootIn(scope.cwd, marketplace)}`,
          },
        ],
        details: { marketplaces: [{ name: marketplace, scope: requestedScope, plugins: [] }] },
      };

      // act
      const listed = await registration.execute(
        "call-1",
        { scope: requestedScope },
        undefined,
        undefined,
        ctx,
      );

      // assert
      assert.deepStrictEqual(listed, expectedResult);
      assert.strictEqual(scope.gitProcessRuns(), 0);
      verifyBoundary();
    });
  }

  test("reports no marketplaces configured when the named scope holds no record", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-empty-scope");
    await seedScope(scope.cwd, "project", [
      {
        name: "proj-mp",
        plugins: [{ name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      { value: scope.cwd, reads: 2 },
    );
    const expectedResult = {
      content: [{ type: "text", text: "No marketplaces configured." }],
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { scope: "user" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("carries a recorded last-update time in the block details", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-dated");
    await seedScope(scope.cwd, "user", [
      { name: "dated-mp", plugins: [], lastUpdatedAt: "2026-05-25T00:00:00Z" },
    ]);
    const datedRoot = marketplaceRootIn(scope.cwd, "dated-mp");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: `[user] dated-mp -- 0 available -- ${datedRoot}` }],
      details: {
        marketplaces: [
          {
            name: "dated-mp",
            scope: "user",
            details: { autoupdate: false, lastUpdatedAt: "2026-05-25T00:00:00Z" },
            plugins: [],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("redacts the credential of a url source on its marketplace line", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-url-credential");
    await seedUrlSourceMarketplace(
      scope.cwd,
      "url-mp",
      "https://user:ghp_abcdefghijklmnopqrstuv@git.example.com/o/r.git",
    );
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      { value: scope.cwd, reads: 2 },
      1,
    );
    const expectedResult = {
      content: [
        {
          type: "text",
          text: "[project] url-mp -- https://***@git.example.com/o/r",
        },
      ],
      details: { marketplaces: [{ name: "url-mp", scope: "project", plugins: [] }] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("leaves the available count out of the line of a marketplace whose catalog cannot be read", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-unreadable-catalog");
    await seedScope(scope.cwd, "project", [
      {
        name: "torn-mp",
        plugins: [{ name: "echo", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
    ]);
    await writeFile(manifestPathIn(scope.cwd, "torn-mp"), "{ not json", "utf8");
    const tornRoot = marketplaceRootIn(scope.cwd, "torn-mp");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      { value: scope.cwd, reads: 2 },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: `[project] torn-mp -- 1 installed -- ${tornRoot}` }],
      details: { marketplaces: [{ name: "torn-mp", scope: "project", plugins: [] }] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("returns a redacted tool error instead of throwing when the load fails", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "list-load-failure");
    await seedUrlSourceMarketplace(scope.cwd, "list-mp", FTP_SOURCE_WITH_TOKEN);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListMarketplacesTool,
      { value: scope.cwd, reads: 2 },
    );
    const expectedResult = {
      content: [
        {
          type: "text",
          text: 'Failed to load marketplace list: state.json marketplace "list-mp" has an invalid url source: ftp://***@git.example.com/o/r.git',
        },
      ],
      isError: true,
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });
});

interface VersionCase {
  /** Names the seeded shape and doubles as the marketplace and directory label. */
  readonly marketplace: string;
  readonly title: string;
  readonly plugin: SeededPlugin;
  readonly line: string;
  readonly row: ExpectedPluginRow;
}

const versionCases = [
  {
    marketplace: "installed-mp",
    title: "carries the recorded version of an installed row",
    plugin: { name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
    line: "  [installed] alpha  1.0.0",
    row: {
      status: "installed",
      name: "alpha",
      id: "alpha@installed-mp",
      reasons: [],
      version: "1.0.0",
      scope: "project",
    },
  },
  {
    marketplace: "upgradable-mp",
    title: "carries the installed version, not the candidate, on an upgradable row",
    plugin: { name: "alpha", manifestVersion: "2.0.0", installed: { version: "1.0.0" } },
    line: "  [installed] alpha  1.0.0",
    row: {
      status: "upgradable",
      name: "alpha",
      id: "alpha@upgradable-mp",
      reasons: [],
      version: "1.0.0",
      scope: "project",
    },
  },
  {
    marketplace: "partially-installed-mp",
    title: "carries the recorded version of a partially installed row",
    plugin: {
      name: "alpha",
      manifestVersion: "1.0.0",
      installed: { version: "1.0.0", unsupported: ["lspServers"] },
    },
    line: "  [installed] alpha  1.0.0  (lsp)",
    row: {
      status: "partially-installed",
      name: "alpha",
      id: "alpha@partially-installed-mp",
      reasons: ["lsp"],
      version: "1.0.0",
      scope: "project",
    },
  },
  {
    marketplace: "partially-upgradable-mp",
    title: "carries the installed version of a partially upgradable row",
    plugin: {
      name: "alpha",
      manifestVersion: "2.0.0",
      declaresUnsupported: true,
      installed: { version: "1.0.0" },
    },
    line: "  [installed] alpha  1.0.0  (lsp)",
    row: {
      status: "partially-upgradable",
      name: "alpha",
      id: "alpha@partially-upgradable-mp",
      reasons: ["lsp"],
      version: "1.0.0",
      scope: "project",
    },
  },
  {
    marketplace: "disabled-mp",
    title: "keeps the pinned version of a disabled row",
    plugin: {
      name: "alpha",
      manifestVersion: "1.0.0",
      installed: { version: "1.0.0", disabled: true },
    },
    line: "  [disabled] alpha  1.0.0",
    row: {
      status: "disabled",
      name: "alpha",
      id: "alpha@disabled-mp",
      reasons: [],
      version: "1.0.0",
      scope: "project",
    },
  },
  {
    marketplace: "available-mp",
    title: "carries the plain version of an available row",
    plugin: { name: "alpha", manifestVersion: "\x1b[31m3.0.0\n" },
    line: "  [available] alpha  3.0.0",
    row: {
      status: "available",
      name: "alpha",
      id: "alpha@available-mp",
      reasons: [],
      version: "3.0.0",
    },
  },
  {
    marketplace: "unversioned-available-mp",
    title: "omits the version of an available row that declares none",
    plugin: { name: "alpha" },
    line: "  [available] alpha",
    row: {
      status: "available",
      name: "alpha",
      id: "alpha@unversioned-available-mp",
      reasons: [],
    },
  },
  {
    // CR-01: a cold git-source candidate. The list orchestrator gates this
    // bucket behind its own `remote` filter, so the row only appears here
    // because the tool forwards no filter at all when the caller sets none.
    marketplace: "remote-mp",
    title: "carries the declared version of a cold git-source row",
    plugin: {
      name: "alpha",
      manifestVersion: "4.0.0",
      source: { source: "url", url: "https://127.0.0.1:9/alpha.git" },
      pluginTree: false,
    },
    line: "  [available] alpha  4.0.0",
    row: {
      status: "remote",
      name: "alpha",
      id: "alpha@remote-mp",
      reasons: [],
      version: "4.0.0",
    },
  },
  {
    // CR-01: the second bucket with no tool parameter of its own, gated by the
    // orchestrator's `partial` filter.
    marketplace: "partially-available-mp",
    title: "carries the declared version of a partially available row",
    plugin: { name: "alpha", manifestVersion: "5.0.0", declaresUnsupported: true },
    line: "  [unavailable] alpha  5.0.0  (lsp)",
    row: {
      status: "partially-available",
      name: "alpha",
      id: "alpha@partially-available-mp",
      reasons: ["lsp"],
      version: "5.0.0",
    },
  },
  {
    marketplace: "unavailable-mp",
    title: "carries the declared version of an unavailable row",
    plugin: { name: "alpha", manifestVersion: "3.0.0", pluginTree: false },
    line: "  [unavailable] alpha  3.0.0  (source missing)",
    row: {
      status: "unavailable",
      name: "alpha",
      id: "alpha@unavailable-mp",
      reasons: ["source missing"],
      version: "3.0.0",
    },
  },
  {
    marketplace: "unversioned-unavailable-mp",
    title: "omits the version of an unavailable row that declares none",
    plugin: { name: "alpha", pluginTree: false },
    line: "  [unavailable] alpha  (source missing)",
    row: {
      status: "unavailable",
      name: "alpha",
      id: "alpha@unversioned-unavailable-mp",
      reasons: ["source missing"],
    },
  },
] as const satisfies readonly VersionCase[];

/**
 * One plugin per bucket the list orchestrator can put in this tool's payload:
 * an installed record, an installable candidate, a structurally uninstallable
 * candidate, a cold git-source candidate, a partially available candidate, and
 * a disabled record, which the tool lists under `disabled` (D-BG-1011).
 *
 * The last two carry the CR-01 weight. The orchestrator gates them behind its
 * own `remote` and `partial` filters, and the tool declares neither parameter,
 * so they appear in a narrowed result only if the tool sends each one alongside
 * the coarse bucket it folds into.
 */
const mixedMarketplace = {
  name: "mixed-mp",
  plugins: [
    { name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
    { name: "bravo", manifestVersion: "2.0.0" },
    { name: "charlie", manifestVersion: "3.0.0", pluginTree: false },
    {
      name: "delta",
      manifestVersion: "4.0.0",
      source: { source: "url", url: "https://127.0.0.1:9/delta.git" },
      pluginTree: false,
    },
    { name: "echo", manifestVersion: "5.0.0", declaresUnsupported: true },
    { name: "foxtrot", manifestVersion: "6.0.0", installed: { version: "6.0.0", disabled: true } },
  ],
} as const satisfies SeededMarketplace;

const installedRow = {
  status: "installed",
  name: "alpha",
  id: "alpha@mixed-mp",
  reasons: [],
  version: "1.0.0",
  scope: "project",
} as const satisfies ExpectedPluginRow;

const availableRow = {
  status: "available",
  name: "bravo",
  id: "bravo@mixed-mp",
  reasons: [],
  version: "2.0.0",
} as const satisfies ExpectedPluginRow;

const unavailableRow = {
  status: "unavailable",
  name: "charlie",
  id: "charlie@mixed-mp",
  reasons: ["source missing"],
  version: "3.0.0",
} as const satisfies ExpectedPluginRow;

const remoteRow = {
  status: "remote",
  name: "delta",
  id: "delta@mixed-mp",
  reasons: [],
  version: "4.0.0",
} as const satisfies ExpectedPluginRow;

const partiallyAvailableRow = {
  status: "partially-available",
  name: "echo",
  id: "echo@mixed-mp",
  reasons: ["lsp"],
  version: "5.0.0",
} as const satisfies ExpectedPluginRow;

const disabledRow = {
  status: "disabled",
  name: "foxtrot",
  id: "foxtrot@mixed-mp",
  reasons: [],
  version: "6.0.0",
  scope: "project",
} as const satisfies ExpectedPluginRow;

const INSTALLED_LINE = "  [installed] alpha  1.0.0";
const AVAILABLE_LINE = "  [available] bravo  2.0.0";
const UNAVAILABLE_LINE = "  [unavailable] charlie  3.0.0  (source missing)";
const REMOTE_LINE = "  [available] delta  4.0.0";
const PARTIALLY_AVAILABLE_LINE = "  [unavailable] echo  5.0.0  (lsp)";
const DISABLED_LINE = "  [disabled] foxtrot  6.0.0";

interface FilterCase {
  readonly title: string;
  readonly params: {
    readonly installed?: boolean;
    readonly available?: boolean;
    readonly unavailable?: boolean;
    readonly disabled?: boolean;
  };
  readonly lines: readonly string[];
  readonly rows: readonly ExpectedPluginRow[];
}

const filterCases = [
  {
    title: "renders every bucket when no filter is set",
    params: {},
    lines: [
      INSTALLED_LINE,
      AVAILABLE_LINE,
      UNAVAILABLE_LINE,
      REMOTE_LINE,
      PARTIALLY_AVAILABLE_LINE,
      DISABLED_LINE,
    ],
    rows: [
      installedRow,
      availableRow,
      unavailableRow,
      remoteRow,
      partiallyAvailableRow,
      disabledRow,
    ],
  },
  {
    title: "narrows to the installed bucket when only installed is set",
    params: { installed: true },
    lines: [INSTALLED_LINE],
    rows: [installedRow],
  },
  {
    // CR-01: the cold git-source row rides the `available` parameter, because
    // that is the tool bucket its status projects onto.
    title: "narrows to the available bucket when only available is set",
    params: { available: true },
    lines: [AVAILABLE_LINE, REMOTE_LINE],
    rows: [availableRow, remoteRow],
  },
  {
    // CR-01: the partially available row rides the `unavailable` parameter, on
    // the same rule. A disabled record has its own bucket (D-BG-1011).
    title: "narrows to the unavailable bucket when only unavailable is set",
    params: { unavailable: true },
    lines: [UNAVAILABLE_LINE, PARTIALLY_AVAILABLE_LINE],
    rows: [unavailableRow, partiallyAvailableRow],
  },
  {
    title: "narrows to the disabled bucket when only disabled is set",
    params: { disabled: true },
    lines: [DISABLED_LINE],
    rows: [disabledRow],
  },
  {
    title: "unions the available and unavailable buckets when both are set",
    params: { available: true, unavailable: true },
    lines: [AVAILABLE_LINE, UNAVAILABLE_LINE, REMOTE_LINE, PARTIALLY_AVAILABLE_LINE],
    rows: [availableRow, unavailableRow, remoteRow, partiallyAvailableRow],
  },
  {
    title: "unions the unavailable and disabled buckets when both are set",
    params: { unavailable: true, disabled: true },
    lines: [UNAVAILABLE_LINE, PARTIALLY_AVAILABLE_LINE, DISABLED_LINE],
    rows: [unavailableRow, partiallyAvailableRow, disabledRow],
  },
] as const satisfies readonly FilterCase[];

/**
 * CR-02: `PluginAvailableMessage.reasons` and `PluginRemoteMessage.reasons` are
 * both optional and both admit the single author-declared `installs disabled`
 * token (OUT-02 / OUT-05). The two rows differ only in whether the candidate's
 * source is a local path or an unfetched git one, so one seed shape drives both
 * and the source is the only column that varies.
 */
const installDisabledCases = [
  {
    marketplace: "installs-disabled-mp",
    title: "forwards the install-time claim of an available row that declares it",
    source: undefined,
    status: "available",
    line: "  [available] alpha  1.0.0  (installs disabled)",
  },
  {
    marketplace: "installs-disabled-remote-mp",
    title: "forwards the install-time claim of a cold git-source row that declares it",
    source: { source: "url", url: "https://127.0.0.1:9/alpha.git" },
    status: "remote",
    line: "  [available] alpha  1.0.0  (installs disabled)",
  },
] as const satisfies readonly {
  marketplace: string;
  title: string;
  source: { source: "url"; url: string } | undefined;
  status: "available" | "remote";
  line: string;
}[];

describe("registerListPluginsTool", () => {
  test("registers pi_claude_marketplace_plugin_list with its filter parameters", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "plugin-registration");
    const { pi, registrations, verifyBoundary } = createToolBoundary();
    const expectedDefinition = {
      name: "pi_claude_marketplace_plugin_list",
      label: "Marketplace Plugin List",
      description:
        "List plugins in a Claude marketplace, showing compatibility and install status.",
      promptSnippet: "Use pi_claude_marketplace_plugin_list to inspect plugins in a marketplace.",
      parameters: {
        type: "object",
        properties: {
          marketplace: { type: "string", description: "Marketplace name to list plugins for." },
          scope: {
            anyOf: [
              { type: "string", const: "user" },
              { type: "string", const: "project" },
            ],
            description: 'Scope to look in: "user" or "project". Default: both scopes.',
          },
          installed: {
            type: "boolean",
            description: "Include installed plugins that are enabled.",
          },
          available: {
            type: "boolean",
            description:
              "Include manifest-declared plugins that are not installed but are installable.",
          },
          unavailable: {
            type: "boolean",
            description:
              "Include manifest-declared plugins that are not installable on this system.",
          },
          disabled: {
            type: "boolean",
            description: "Include installed plugins that are disabled.",
          },
        },
      },
    };

    // act
    registerListPluginsTool(pi);

    // assert
    assert.deepStrictEqual(
      registrations.map((tool) => Object.keys(tool)),
      [["name", "label", "description", "promptSnippet", "parameters", "execute"]],
    );
    assert.deepStrictEqual(
      registrations.map((tool) => ({
        name: tool.name,
        label: tool.label,
        description: tool.description,
        promptSnippet: tool.promptSnippet,
        parameters: tool.parameters,
      })),
      [expectedDefinition],
    );
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  for (const { marketplace, title, plugin, line, row } of versionCases) {
    test(title, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, marketplace);
      await seedScope(scope.cwd, "project", [{ name: marketplace, plugins: [plugin] }]);
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        registerListPluginsTool,
        { value: scope.cwd, reads: 2 },
        1,
      );
      const expectedBlock: ExpectedMarketplaceBlock = {
        name: marketplace,
        scope: "project",
        plugins: [row],
      };
      const expectedResult = {
        content: [{ type: "text", text: `Marketplace ${marketplace} (project)\n${line}` }],
        details: { marketplaces: [expectedBlock] },
      };

      // act
      const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

      // assert
      assert.deepStrictEqual(listed, expectedResult);
      assert.strictEqual(scope.gitProcessRuns(), 0);
      verifyBoundary();
    });
  }

  for (const { title, params, lines, rows } of filterCases) {
    test(title, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "filters");
      await seedScope(scope.cwd, "project", [mixedMarketplace]);
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        registerListPluginsTool,
        { value: scope.cwd, reads: 2 },
        1,
      );
      const expectedBlock: ExpectedMarketplaceBlock = {
        name: "mixed-mp",
        scope: "project",
        plugins: rows,
      };
      const expectedResult = {
        content: [{ type: "text", text: ["Marketplace mixed-mp (project)", ...lines].join("\n") }],
        details: { marketplaces: [expectedBlock] },
      };

      // act
      const listed = await registration.execute("call-1", params, undefined, undefined, ctx);

      // assert
      assert.deepStrictEqual(listed, expectedResult);
      assert.strictEqual(scope.gitProcessRuns(), 0);
      verifyBoundary();
    });
  }

  test("SCACHE-01: a row comes from the cache that another registration left after its plugin's folder is gone", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "cached-rows");
    await seedScope(scope.cwd, "project", [
      {
        name: "cloned-mp",
        source: { kind: "url", raw: "https://example.com/cloned-mp.git" },
        plugins: [{ name: "alpha", manifestVersion: "1.0.0" }],
      },
    ]);
    const registerWithOwnCache = (): RegisteredToolBoundary =>
      registerToolUnderTest(
        (pi) => {
          registerListPluginsTool(pi, createCompletionCache());
        },
        { value: scope.cwd, reads: 2 },
        1,
      );
    await writeFile(
      path.join(pluginRootIn(scope.cwd, "cloned-mp", "alpha"), ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "alpha",
        version: "1.0.0",
        displayName: "Alpha Tools",
        description: "Checks files.",
      }),
    );
    const first = registerWithOwnCache();
    const second = registerWithOwnCache();
    const expectedResult = {
      content: [
        { type: "text", text: "Marketplace cloned-mp (project)\n  [available] alpha  1.0.0" },
      ],
      details: {
        marketplaces: [
          {
            name: "cloned-mp",
            scope: "project",
            plugins: [
              {
                status: "available",
                name: "alpha",
                id: "alpha@cloned-mp",
                displayName: "Alpha Tools",
                description: "Checks files.",
                reasons: [],
                version: "1.0.0",
              },
            ],
          },
        ],
      },
    };

    // act
    const firstListed = await first.registration.execute(
      "call-1",
      {},
      undefined,
      undefined,
      first.ctx,
    );
    const cacheFiles = await readdir(
      path.join(locationsFor("project", scope.cwd).extensionRoot, "cache", "plugins"),
    );
    await rm(pluginRootIn(scope.cwd, "cloned-mp", "alpha"), { recursive: true });
    const listed = await second.registration.execute(
      "call-2",
      {},
      undefined,
      undefined,
      second.ctx,
    );

    // assert
    assert.deepStrictEqual(firstListed, expectedResult);
    assert.deepStrictEqual(cacheFiles, ["cloned-mp.json"]);
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    first.verifyBoundary();
    second.verifyBoundary();
  });

  test("skips a row whose bucket the filter excludes instead of rendering it", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "skip-bucket");
    await seedScope(scope.cwd, "project", [
      {
        name: "skip-mp",
        plugins: [
          { name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
          {
            name: "delta",
            manifestVersion: "1.0.0",
            installed: { version: "1.0.0", disabled: true },
          },
        ],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [
        { type: "text", text: "Marketplace skip-mp (project)\n  [installed] alpha  1.0.0" },
      ],
      details: {
        marketplaces: [
          {
            name: "skip-mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "alpha",
                id: "alpha@skip-mp",
                reasons: [],
                version: "1.0.0",
                scope: "project",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { installed: true },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("forwards the absence reason of an installed record the manifest omits", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "manifest-absent");
    await seedScope(scope.cwd, "project", [
      {
        name: "absent-mp",
        plugins: [{ name: "alpha", inManifest: false, installed: { version: "1.0.0" } }],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [
        {
          type: "text",
          text: "Marketplace absent-mp (project)\n  [installed] alpha  1.0.0  (not in manifest)",
        },
      ],
      details: {
        marketplaces: [
          {
            name: "absent-mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "alpha",
                id: "alpha@absent-mp",
                reasons: ["not in manifest"],
                version: "1.0.0",
                scope: "project",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("forwards the absence reason of a disabled record the manifest omits", async (t) => {
    // arrange
    // CR-02: `PluginDisabledMessage.reasons` is optional, and the one member it
    // takes is the manifest-absence token a disabled record earns once its
    // marketplace stops declaring it (ENBL-16 / D-100-07). The installed
    // counterpart above differs from this fixture by the disabled marker alone.
    const scope = await createHermeticScope(t, "disabled-manifest-absent");
    await seedScope(scope.cwd, "project", [
      {
        name: "absent-disabled-mp",
        plugins: [
          { name: "alpha", inManifest: false, installed: { version: "1.0.0", disabled: true } },
        ],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [
        {
          type: "text",
          text: "Marketplace absent-disabled-mp (project)\n  [disabled] alpha  1.0.0  (not in manifest)",
        },
      ],
      details: {
        marketplaces: [
          {
            name: "absent-disabled-mp",
            scope: "project",
            plugins: [
              {
                status: "disabled",
                name: "alpha",
                id: "alpha@absent-disabled-mp",
                reasons: ["not in manifest"],
                version: "1.0.0",
                scope: "project",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("adds the requires marker of a missing companion to details but not to the line", async (t) => {
    // arrange
    // LLMT-01 / D-09: the list command composes `{requires pi-subagents}` on an
    // installed row whose record carries agents when pi-subagents is not
    // loaded. The details carry that marker; the content line keeps the
    // three-bucket projection, which shows content reasons only.
    const scope = await createHermeticScope(t, "requires-marker");
    await seedScope(scope.cwd, "project", [
      {
        name: "agents-mp",
        plugins: [
          {
            name: "alpha",
            manifestVersion: "1.0.0",
            installed: { version: "1.0.0", agents: ["helper.md"] },
          },
        ],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      { value: scope.cwd, reads: 2 },
      1,
    );
    const expectedResult = {
      content: [
        { type: "text", text: "Marketplace agents-mp (project)\n  [installed] alpha  1.0.0" },
      ],
      details: {
        marketplaces: [
          {
            name: "agents-mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "alpha",
                id: "alpha@agents-mp",
                reasons: ["requires pi-subagents"],
                version: "1.0.0",
                scope: "project",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  for (const { marketplace, title, source, status, line } of installDisabledCases) {
    test(title, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, marketplace);
      await seedScope(scope.cwd, "project", [
        {
          name: marketplace,
          plugins: [
            {
              name: "alpha",
              manifestVersion: "1.0.0",
              installDisabled: true,
              pluginTree: source === undefined,
              ...(source === undefined ? {} : { source }),
            },
          ],
        },
      ]);
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        registerListPluginsTool,
        {
          value: scope.cwd,
          reads: 2,
        },
        1,
      );
      const expectedResult = {
        content: [{ type: "text", text: `Marketplace ${marketplace} (project)\n${line}` }],
        details: {
          marketplaces: [
            {
              name: marketplace,
              scope: "project",
              plugins: [
                {
                  status,
                  name: "alpha",
                  id: `alpha@${marketplace}`,
                  reasons: ["installs disabled"],
                  version: "1.0.0",
                },
              ],
            },
          ],
        },
      };

      // act
      const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

      // assert
      assert.deepStrictEqual(listed, expectedResult);
      assert.strictEqual(scope.gitProcessRuns(), 0);
      verifyBoundary();
    });
  }

  test("renders the no-plugins body for a marketplace whose rows the filter empties", async (t) => {
    // arrange
    // D-BG-1008: a block that keeps no rows reads "(no plugins)", whether the
    // payload loader returned none or the tool's bucket filter dropped them.
    // A disabled record under the `installed` filter is a row that reaches the
    // tool's filter and is dropped there: the payload loader files it as
    // installed inventory, and the tool files it under the `disabled` bucket
    // (D-BG-1011).
    const scope = await createHermeticScope(t, "filtered-empty");
    await seedScope(scope.cwd, "project", [
      {
        name: "filtered-mp",
        plugins: [
          {
            name: "alpha",
            manifestVersion: "1.0.0",
            installed: { version: "1.0.0", disabled: true },
          },
        ],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: "Marketplace filtered-mp (project)\n  (no plugins)" }],
      details: { marketplaces: [{ name: "filtered-mp", scope: "project", plugins: [] }] },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { installed: true },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("renders the no-plugins body for a marketplace that declares none", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "no-plugins");
    await seedScope(scope.cwd, "project", [{ name: "bare-mp", plugins: [] }]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: "Marketplace bare-mp (project)\n  (no plugins)" }],
      details: { marketplaces: [{ name: "bare-mp", scope: "project", plugins: [] }] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("reports no marketplaces configured when neither scope holds a record", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "plugin-empty");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: "No marketplaces configured." }],
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("narrows to the named marketplace when the marketplace parameter is set", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "marketplace-narrowing");
    await seedScope(scope.cwd, "project", [
      {
        name: "first-mp",
        plugins: [{ name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
      {
        name: "second-mp",
        plugins: [{ name: "bravo", manifestVersion: "2.0.0", installed: { version: "2.0.0" } }],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 3,
      },
      1,
    );
    const expectedResult = {
      content: [
        { type: "text", text: "Marketplace second-mp (project)\n  [installed] bravo  2.0.0" },
      ],
      details: {
        marketplaces: [
          {
            name: "second-mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "bravo",
                id: "bravo@second-mp",
                reasons: [],
                version: "2.0.0",
                scope: "project",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { marketplace: "second-mp" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("narrows to the named scope when the scope parameter is set", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "scope-narrowing");
    await seedScope(scope.cwd, "project", [
      {
        name: "proj-mp",
        plugins: [{ name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
    ]);
    await seedScope(scope.cwd, "user", [
      {
        name: "user-mp",
        plugins: [{ name: "bravo", manifestVersion: "2.0.0", installed: { version: "2.0.0" } }],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: "Marketplace user-mp (user)\n  [installed] bravo  2.0.0" }],
      details: {
        marketplaces: [
          {
            name: "user-mp",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "bravo",
                id: "bravo@user-mp",
                reasons: [],
                version: "2.0.0",
                scope: "user",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { scope: "user" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("looks for the named marketplace in the named scope alone", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "marketplace-in-scope");
    await seedScope(scope.cwd, "project", [
      {
        name: "proj-mp",
        plugins: [{ name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(registerListPluginsTool, {
      value: scope.cwd,
      reads: 2,
    });
    const expectedResult = {
      content: [{ type: "text", text: 'Marketplace "proj-mp" not found.' }],
      isError: true,
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { marketplace: "proj-mp", scope: "user" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("reports a marketplace that no scope declares as a not-found tool error", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "marketplace-absent");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(registerListPluginsTool, {
      value: scope.cwd,
      reads: 2,
    });
    const expectedResult = {
      content: [{ type: "text", text: 'Marketplace "ghost-mp" not found.' }],
      isError: true,
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { marketplace: "ghost-mp" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("carries the plugin's own scope when it differs from the marketplace scope", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "orphan-fold");
    await seedScope(scope.cwd, "user", [
      { name: "shared-mp", plugins: [{ name: "alpha", manifestVersion: "1.0.0" }] },
    ]);
    await seedScope(scope.cwd, "project", [
      {
        name: "shared-mp",
        plugins: [{ name: "alpha", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
      },
    ]);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [{ type: "text", text: "Marketplace shared-mp (user)\n  [installed] alpha  1.0.0" }],
      details: {
        marketplaces: [
          {
            name: "shared-mp",
            scope: "user",
            plugins: [
              {
                status: "installed",
                name: "alpha",
                id: "alpha@shared-mp",
                reasons: [],
                version: "1.0.0",
                scope: "project",
              },
            ],
          },
        ],
      },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("redacts a credential in the load failure it reports", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "plugin-load-credential");
    await seedUrlSourceMarketplace(scope.cwd, "payload-mp", FTP_SOURCE_WITH_TOKEN);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(
      registerListPluginsTool,
      {
        value: scope.cwd,
        reads: 2,
      },
      1,
    );
    const expectedResult = {
      content: [
        {
          type: "text",
          text: 'Failed to load plugin list: state.json marketplace "payload-mp" has an invalid url source: ftp://***@git.example.com/o/r.git',
        },
      ],
      isError: true,
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("redacts a credential in the marketplace name it reports as not found", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "not-found-credential");
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(registerListPluginsTool, {
      value: scope.cwd,
      reads: 2,
    });
    const expectedResult = {
      content: [{ type: "text", text: 'Marketplace "https://***@git.example.com/o/r" not found.' }],
      isError: true,
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { marketplace: "https://user:ghp_abcdefghijklmnopqrstuv@git.example.com/o/r" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  test("returns a redacted tool error instead of throwing when the marketplace lookup fails", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "lookup-failure");
    await seedUrlSourceMarketplace(scope.cwd, "lookup-mp", FTP_SOURCE_WITH_TOKEN);
    const { ctx, registration, verifyBoundary } = registerToolUnderTest(registerListPluginsTool, {
      value: scope.cwd,
      reads: 2,
    });
    const expectedResult = {
      content: [
        {
          type: "text",
          text: 'Failed to load plugin list: state.json marketplace "lookup-mp" has an invalid url source: ftp://***@git.example.com/o/r.git',
        },
      ],
      isError: true,
      details: { marketplaces: [] },
    };

    // act
    const listed = await registration.execute(
      "call-1",
      { marketplace: "lookup-mp" },
      undefined,
      undefined,
      ctx,
    );

    // assert
    assert.deepStrictEqual(listed, expectedResult);
    assert.strictEqual(scope.gitProcessRuns(), 0);
    verifyBoundary();
  });

  // MREC-03: the list tool's rows follow the MCP implementation its own
  // soft-dependency snapshot names, not a fixed one.
  const sseServerPlugin = {
    name: "alpha",
    manifestVersion: "1.0.0",
    mcpJson: JSON.stringify({
      mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } },
    }),
  } as const satisfies SeededPlugin;

  const sseImplementationCases = [
    {
      title: "lists a plugin with an sse server as partially available under Pi's built-in MCP",
      commands: [builtinMcpCommand()],
      line: "  [unavailable] alpha  1.0.0  (unsupported mcp)",
      row: {
        status: "partially-available",
        name: "alpha",
        id: "alpha@sse-mp",
        reasons: ["unsupported mcp"],
        version: "1.0.0",
      },
    },
    {
      title: "lists a plugin with an sse server as available under pi-mcp-adapter",
      commands: [adapterCommand()],
      line: "  [available] alpha  1.0.0",
      row: {
        status: "available",
        name: "alpha",
        id: "alpha@sse-mp",
        reasons: [],
        version: "1.0.0",
      },
    },
  ] as const satisfies readonly {
    readonly title: string;
    readonly commands: readonly CommandInventoryItem[];
    readonly line: string;
    readonly row: ExpectedPluginRow;
  }[];

  for (const { title, commands, line, row } of sseImplementationCases) {
    test(`MREC-03: ${title}`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "sse-implementation");
      await seedScope(scope.cwd, "project", [{ name: "sse-mp", plugins: [sseServerPlugin] }]);
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        registerListPluginsTool,
        { value: scope.cwd, reads: 2 },
        1,
        commands,
      );
      const expectedResult = {
        content: [{ type: "text", text: `Marketplace sse-mp (project)\n${line}` }],
        details: { marketplaces: [{ name: "sse-mp", scope: "project", plugins: [row] }] },
      };

      // act
      const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

      // assert
      assert.deepStrictEqual(listed, expectedResult);
      assert.strictEqual(scope.gitProcessRuns(), 0);
      verifyBoundary();
    });
  }
});

// GEN-03: the generation a newer release writes, one past this build's.
const OTHER_GENERATION = STATE_SCHEMA_VERSION + 1;

/** The refusal of `scope`, whose remedy names `reset`. */
function refusalLine({ scope, reset }: { readonly scope: Scope; readonly reset: string }): string {
  return `${scope} scope refused: this release does not read its state.json (schema version ${OTHER_GENERATION}), so nothing was changed. A newer or unknown release wrote it: move state.json aside, then run ${reset} to rebuild it.`;
}

async function writeOtherGeneration(cwd: string, scope: Scope): Promise<void> {
  const { extensionRoot, stateJsonPath } = locationsFor(scope, cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(
    stateJsonPath,
    JSON.stringify({ schemaVersion: OTHER_GENERATION, marketplaces: {} }),
    "utf8",
  );
}

describe("GEN-03: the tools refuse while a scope is of another generation", () => {
  for (const { tool, register, probes } of [
    { tool: "pi_claude_marketplace_list", register: registerListMarketplacesTool, probes: 0 },
    {
      tool: "pi_claude_marketplace_plugin_list",
      register: (pi: ExtensionAPI, probe?: typeof otherGenerationScopes): void => {
        registerListPluginsTool(pi, undefined, probe);
      },
      probes: 1,
    },
  ]) {
    // D-NBC-01: while both scopes are of another generation, the project
    // refusal names the reset of both scopes.
    for (const refusals of [
      [{ scope: "project", reset: "/claude:plugin reset --scope project --keep-data" }],
      [{ scope: "user", reset: "/claude:plugin reset --scope user --keep-data" }],
      [
        { scope: "project", reset: "/claude:plugin reset --keep-data" },
        { scope: "user", reset: "/claude:plugin reset --scope user --keep-data" },
      ],
    ] as const) {
      const scopes = refusals.map((refusal) => refusal.scope);
      test(`${tool} returns the refusal of each scope of another generation, project first: ${scopes.join(" and ")}`, async (t) => {
        // arrange
        const scope = await createHermeticScope(t, "other-generation");
        await Promise.all(scopes.map((other) => writeOtherGeneration(scope.cwd, other)));
        const { ctx, registration, verifyBoundary } = registerToolUnderTest(register, {
          value: scope.cwd,
          reads: 1,
        });
        const expectedResult = {
          content: [{ type: "text", text: refusals.map(refusalLine).join("\n") }],
          isError: true,
          details: { marketplaces: [] },
        };

        // act
        const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

        // assert
        assert.deepStrictEqual(listed, expectedResult);
        assert.strictEqual(scope.gitProcessRuns(), 0);
        verifyBoundary();
      });
    }

    test(`${tool} loads as before when the generation check throws (NFR-2)`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "generation-check-throws");
      const probe: typeof otherGenerationScopes = () => Promise.reject(new Error("probe failed"));
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        (pi) => {
          register(pi, probe);
        },
        { value: scope.cwd, reads: 2 },
        probes,
      );
      const expectedResult = {
        content: [{ type: "text", text: "No marketplaces configured." }],
        details: { marketplaces: [] },
      };

      // act
      const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

      // assert
      assert.deepStrictEqual(listed, expectedResult);
      assert.strictEqual(scope.gitProcessRuns(), 0);
      verifyBoundary();
    });
  }
});

// ISO-01: the warning line each tool call opens with while the scope roots
// are not two folders, word for word as the commands send it.
const SCOPE_ROOTS_WAY_OUT =
  "Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder.";
const SHARED_LINE = `project scope read as the user scope: this project's .pi folder is also the Pi agent folder, so its plugins show once, under the user scope, and commands that change plugins are refused. ${SCOPE_ROOTS_WAY_OUT}`;
const UNCERTAIN_LINE = `project scope skipped: it is not clear whether this project's .pi folder is also the Pi agent folder, so only the user scope is read, and commands that change plugins are refused. ${SCOPE_ROOTS_WAY_OUT}`;

type RootsProbe = typeof scopeRootsProbe;

/** A scope-roots probe that answers each call with the next relation of `kinds`. */
function relationsInTurn(...kinds: readonly ("distinct" | "shared")[]): RootsProbe {
  const answers = [...kinds];
  return () => {
    const kind = answers.shift();
    if (kind === undefined) {
      throw new Error("the scope-roots probe ran more often than the case expected");
    }

    return Promise.resolve({ kind });
  };
}

const failingRootsProbe: RootsProbe = () => Promise.reject(new Error("roots probe failed"));

/** Seeds `proj-mp` in the project scope and `user-mp` in the user scope, neither with a plugin. */
async function seedOneMarketplacePerScope(cwd: string): Promise<void> {
  await seedScope(cwd, "project", [{ name: "proj-mp", plugins: [] }]);
  await seedScope(cwd, "user", [{ name: "user-mp", plugins: [] }]);
}

describe("ISO-01: the tools read a shared store once, as the user scope", () => {
  for (const { tool, register, userText } of [
    {
      tool: "pi_claude_marketplace_list",
      register: (
        pi: ExtensionAPI,
        probe: typeof otherGenerationScopes,
        rootsProbe: RootsProbe,
      ): void => {
        registerListMarketplacesTool(pi, probe, rootsProbe);
      },
      userText: (cwd: string): string =>
        `[user] user-mp -- 0 available -- ${marketplaceRootIn(cwd, "user-mp")}`,
    },
    {
      tool: "pi_claude_marketplace_plugin_list",
      register: (
        pi: ExtensionAPI,
        probe: typeof otherGenerationScopes,
        rootsProbe: RootsProbe,
      ): void => {
        registerListPluginsTool(pi, undefined, probe, rootsProbe);
      },
      userText: (): string => "Marketplace user-mp (user)\n  (no plugins)",
    },
  ]) {
    for (const { relation, rootsProbe, line } of [
      { relation: "shared", rootsProbe: relationsInTurn("shared"), line: SHARED_LINE },
      { relation: "uncertain", rootsProbe: failingRootsProbe, line: UNCERTAIN_LINE },
    ]) {
      test(`${tool} reads the user scope alone and opens with the ${relation} line when asked for the project scope`, async (t) => {
        // arrange
        const scope = await createHermeticScope(t, `roots-${relation}`);
        await seedOneMarketplacePerScope(scope.cwd);
        const { ctx, registration, verifyBoundary } = registerToolUnderTest(
          (pi) => {
            register(pi, otherGenerationScopes, rootsProbe);
          },
          { value: scope.cwd, reads: 2 },
          1,
        );

        // act
        const listed = await registration.execute(
          "call-1",
          { scope: "project" },
          undefined,
          undefined,
          ctx,
        );

        // assert
        assert.deepStrictEqual(listed, {
          content: [
            { type: "text", text: line },
            { type: "text", text: userText(scope.cwd) },
          ],
          details: { marketplaces: [{ name: "user-mp", scope: "user", plugins: [] }] },
        });
        assert.strictEqual(scope.gitProcessRuns(), 0);
        verifyBoundary();
      });
    }

    test(`${tool} refuses only for the user scope's generation while the roots are shared, after the shared line (GEN-03)`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "roots-generation");
      await writeOtherGeneration(scope.cwd, "project");
      await writeOtherGeneration(scope.cwd, "user");
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        (pi) => {
          register(pi, otherGenerationScopes, relationsInTurn("shared"));
        },
        { value: scope.cwd, reads: 1 },
      );

      // act
      const listed = await registration.execute("call-1", {}, undefined, undefined, ctx);

      // assert
      assert.deepStrictEqual(listed, {
        content: [
          { type: "text", text: SHARED_LINE },
          {
            type: "text",
            text: refusalLine({
              scope: "user",
              reset: "/claude:plugin reset --scope user --keep-data",
            }),
          },
        ],
        isError: true,
        details: { marketplaces: [] },
      });
      verifyBoundary();
    });

    test(`${tool} follows each call's own relation, so the next call sees a change of the roots`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "roots-per-call");
      await seedOneMarketplacePerScope(scope.cwd);
      const { ctx, registration, verifyBoundary } = registerToolUnderTest(
        (pi) => {
          register(pi, otherGenerationScopes, relationsInTurn("shared", "distinct"));
        },
        { value: scope.cwd, reads: 4 },
        2,
      );

      // act
      const shared = await registration.execute("call-1", {}, undefined, undefined, ctx);
      const distinct = await registration.execute(
        "call-2",
        { scope: "user" },
        undefined,
        undefined,
        ctx,
      );

      // assert
      assert.deepStrictEqual(shared, {
        content: [
          { type: "text", text: SHARED_LINE },
          { type: "text", text: userText(scope.cwd) },
        ],
        details: { marketplaces: [{ name: "user-mp", scope: "user", plugins: [] }] },
      });
      assert.deepStrictEqual(distinct, {
        content: [{ type: "text", text: userText(scope.cwd) }],
        details: { marketplaces: [{ name: "user-mp", scope: "user", plugins: [] }] },
      });
      verifyBoundary();
    });
  }
});
