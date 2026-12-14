import assert from "node:assert/strict";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { listPlugins } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts";
import { createSearchPlugins } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/search.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { searchIndexStore } from "../../../extensions/pi-claude-marketplace/persistence/search-index-io.ts";
import {
  buildInstalledPluginRecord,
  materializeMarketplaceTree,
  mergeMarketplaceIntoState,
} from "../../edge/handlers/marketplace-seed.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../shared/notification-run-seeds.ts";

import type { MarketplaceManifest } from "../../../extensions/pi-claude-marketplace/domain/manifest.ts";
import type { loadPluginListPayload } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts";
import type { ListMsg } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list.messaging.ts";
import type { SearchIndexStore } from "../../../extensions/pi-claude-marketplace/persistence/search-index-io.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { MarketplaceRows } from "../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type SearchRow = Exclude<ListMsg, { status: "failed" }>;
type MarketplaceRecord = ExtensionState["marketplaces"][string];
type InstalledRecord = MarketplaceRecord["plugins"][string];

const WORKSPACE = "/workspace";

interface SeededRecord {
  readonly pluginScope: Scope;
  readonly mpName: string;
  /** Undefined when the record's catalog did not load. */
  readonly manifest: MarketplaceManifest | undefined;
  /** The rows `list` composes for this record when their names are selected. */
  readonly rows: readonly SearchRow[];
  /** The names the record holds as installed. */
  readonly installed?: readonly string[];
}

/** An installed record; the search reads only its name. */
function installedRecord(): InstalledRecord {
  return {
    installedAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    version: "1.0.0",
    enabled: true,
    provenance: "explicit",
    resolvedSource: `${WORKSPACE}/plugin`,
    compatibilityBasis: "neutral",
    compatibility: { installable: true, supported: [], unsupported: [], notes: [] },
    resources: { skills: [], prompts: [], agents: [], hooks: [], mcpServers: [], workflows: [] },
    mcpServerConfigs: [],
    hookEntries: [],
    userConfig: null,
    mcpBundle: false,
    dependencyDisabled: false,
  };
}

function manifestPathOf(scope: Scope, mpName: string): string {
  return `${WORKSPACE}/${scope}/${mpName}/.claude-plugin/marketplace.json`;
}

function recordOf(seeded: SeededRecord): MarketplaceRecord {
  return {
    name: seeded.mpName,
    scope: seeded.pluginScope,
    source: pathSource(`./${seeded.mpName}`),
    addedFromCwd: WORKSPACE,
    manifestPath: manifestPathOf(seeded.pluginScope, seeded.mpName),
    marketplaceRoot: `${WORKSPACE}/${seeded.pluginScope}/${seeded.mpName}`,
    lastSuccessfulManifest: "{}",
    plugins: Object.fromEntries((seeded.installed ?? []).map((name) => [name, installedRecord()])),
  };
}

function catalog(
  mpName: string,
  entries: readonly { readonly name: string; readonly description?: string }[],
): MarketplaceManifest {
  return {
    name: mpName,
    plugins: entries.map((entry) => ({ ...entry, source: `./${entry.name}` })),
  };
}

function installed(name: string): SearchRow {
  return {
    status: "installed",
    name,
    version: "1.0.0",
    severity: "info",
    needsReload: false,
    reasons: ["not in manifest"],
    dependencies: [],
  };
}

function available(name: string, reasons?: SearchRow["reasons"]): SearchRow {
  return {
    status: "available",
    name,
    version: "1.0.0",
    severity: "info",
    ...(reasons !== undefined && { reasons }),
  };
}

type RowCandidates = Parameters<
  NonNullable<Parameters<typeof loadPluginListPayload>[0]["select"]>
>[0]["candidates"];

/** The candidates `list`'s row source names for a seeded record, in compose order. */
function candidatesOf(seeded: SeededRecord): RowCandidates {
  const installedNames = seeded.installed ?? [];
  const entries = seeded.manifest?.plugins ?? [];
  return [
    ...installedNames.map((name) => ({
      name,
      description: entries.find((entry) => entry.name === name)?.description,
      installed: true,
    })),
    ...entries
      .filter((entry) => !installedNames.includes(entry.name))
      .map((entry) => ({ name: entry.name, description: entry.description, installed: false })),
  ];
}

/**
 * Stands in for `list`'s row source: it asks the selection once per record,
 * records the names each call selects, composes the given rows of the
 * selected names, and appends `failed`.
 */
function createRowSource(
  records: readonly SeededRecord[],
  failed: readonly MarketplaceRows<SearchRow>[] = [],
): {
  readonly loadRows: typeof loadPluginListPayload;
  readonly requests: { cwd: string; scope?: Scope; mcpImplementation: string }[];
  readonly picks: ReadonlySet<string>[];
} {
  const requests: { cwd: string; scope?: Scope; mcpImplementation: string }[] = [];
  const picks: ReadonlySet<string>[] = [];
  const loadRows: typeof loadPluginListPayload = async (opts) => {
    requests.push({
      cwd: opts.cwd,
      ...(opts.scope !== undefined && { scope: opts.scope }),
      mcpImplementation: opts.mcpImplementation,
    });
    const select = opts.select;
    if (select === undefined) {
      throw new Error("the search must pass a selection");
    }

    const blocks: MarketplaceRows<SearchRow>[] = [];
    for (const seeded of records) {
      const picked = await select({
        pluginScope: seeded.pluginScope,
        mpName: seeded.mpName,
        mpRecord: recordOf(seeded),
        manifest: seeded.manifest,
        candidates: candidatesOf(seeded),
      });
      picks.push(picked);
      blocks.push({
        name: seeded.mpName,
        scope: seeded.pluginScope,
        plugins: seeded.rows.filter((row) => picked.has(row.name)),
      });
    }

    return [...blocks, ...failed];
  };

  return { loadRows, requests, picks };
}

/** An index whose candidates are `proposals[marketplace]`, or one that never opens. */
function createIndexStore(proposals: Readonly<Record<string, readonly string[]>> | "unopenable"): {
  readonly store: SearchIndexStore;
  readonly opened: string[];
} {
  const opened: string[] = [];
  const store: SearchIndexStore = {
    open: (locations, marketplace, manifestPath) => {
      opened.push(`${locations.scope} ${marketplace} ${manifestPath}`);
      if (proposals === "unopenable") {
        return Promise.reject(new Error("index unreadable"));
      }

      return Promise.resolve({
        entries: [],
        savedIndex: () => null,
        candidates: () =>
          (proposals[marketplace] ?? []).map((name) => ({
            scope: locations.scope,
            marketplace,
            name,
          })),
      });
    },
    refresh: () => Promise.reject(new Error("the search never refreshes an index")),
    drop: () => Promise.reject(new Error("the search never drops an index")),
  };
  return { store, opened };
}

test("SRCH-04 / SPD-01: re-checks each index candidate against the loaded catalog entry and selects only the matches", async () => {
  // arrange
  const { loadRows, picks } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "code-review", description: "Reviews code" },
        { name: "deploy", description: "Ships builds" },
      ]),
      rows: [available("code-review"), available("deploy"), available("ghost")],
    },
  ]);
  const { store } = createIndexStore({ tools: ["code-review", "deploy", "ghost"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "○ code-review@tools [user] v1.0.0 (available)\n\nPlugin search: 1 matched" },
  ]);
  assert.deepStrictEqual(picks, [new Set(["code-review"])]);
  verifyBoundary();
});

test("SRCH-04: checks every loaded entry when the index does not open", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "reviewer" },
        { name: "deploy", description: "Review gate" },
        { name: "lint" },
      ]),
      rows: [
        available("reviewer"),
        { ...available("deploy"), description: "Review gate" },
        available("lint"),
      ],
    },
  ]);
  const { store, opened } = createIndexStore("unopenable");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ reviewer@tools [user] v1.0.0 (available)",
        "○ deploy@tools [user] v1.0.0 (available)",
        "    Review gate",
        "",
        "Plugin search: 2 matched",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(opened, [`user tools ${manifestPathOf("user", "tools")}`]);
  verifyBoundary();
});

test("RANK-01: interleaves the hits of every marketplace and scope in rank order", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "zeta",
      manifest: catalog("zeta", [
        { name: "lint", description: "Lints before a review" },
        { name: "review" },
      ]),
      rows: [{ ...available("lint"), description: "Lints before a review" }, available("review")],
    },
    {
      pluginScope: "project",
      mpName: "zeta",
      manifest: catalog("zeta", [{ name: "review" }]),
      rows: [available("review")],
    },
    {
      pluginScope: "project",
      mpName: "acme",
      manifest: catalog("acme", [{ name: "reviewer" }]),
      rows: [available("reviewer")],
    },
    {
      pluginScope: "user",
      mpName: "acme",
      manifest: catalog("acme", [{ name: "review" }]),
      rows: [available("review")],
    },
  ]);
  const { store } = createIndexStore({
    zeta: ["lint", "review"],
    acme: ["review", "reviewer"],
  });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ review@acme [user] v1.0.0 (available)",
        "○ review@zeta [project] v1.0.0 (available)",
        "○ review@zeta [user] v1.0.0 (available)",
        "○ reviewer@acme [project] v1.0.0 (available)",
        "○ lint@zeta [user] v1.0.0 (available)",
        "    Lints before a review",
        "",
        "Plugin search: 5 matched",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

test("SRCH-02: of three catalog entries with one name, shows only the entry whose own description matches", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "alpha", description: "Ships builds" },
        { name: "alpha", description: "Reviews code" },
        { name: "alpha", description: "Ships tests" },
      ]),
      rows: [
        { ...available("alpha"), description: "Ships builds" },
        { ...available("alpha"), version: "2.0.0", description: "Reviews code" },
        { ...available("alpha"), version: "3.0.0", description: "Ships tests" },
      ],
    },
  ]);
  const { store } = createIndexStore({ tools: ["alpha"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["reviews"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ alpha@tools [user] v2.0.0 (available)",
        "    Reviews code",
        "",
        "Plugin search: 1 matched",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

test("RANK-03: shows and counts every matching catalog entry of one name, each ranked by its own description", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "alpha", description: "A reviewer" },
        { name: "alpha", description: "Code review" },
      ]),
      rows: [
        { ...available("alpha"), description: "A reviewer" },
        { ...available("alpha"), version: "2.0.0", description: "Code review" },
      ],
    },
  ]);
  const { store } = createIndexStore({ tools: ["alpha"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ alpha@tools [user] v2.0.0 (available)",
        "    Code review",
        "○ alpha@tools [user] v1.0.0 (available)",
        "    A reviewer",
        "",
        "Plugin search: 2 matched",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

test("SRCH-08: a catalog that cannot be read follows the matches at error severity", async () => {
  // arrange
  const { loadRows } = createRowSource(
    [
      {
        pluginScope: "user",
        mpName: "tools",
        manifest: catalog("tools", [{ name: "reviewer" }]),
        rows: [available("reviewer")],
      },
    ],
    [{ name: "broken", scope: "user", status: "failed", severity: "error", plugins: [] }],
  );
  const { store } = createIndexStore({ tools: ["reviewer"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "A marketplace operation has failed.",
        "",
        "○ reviewer@tools [user] v1.0.0 (available)",
        "",
        "⊘ broken [user] (failed)",
        "",
        "Plugin search: 1 failure, 1 matched",
      ].join("\n"),
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("--scope user opens no project index, selects nothing there, and passes the run's MCP implementation", async () => {
  // arrange
  const { loadRows, requests } = createRowSource([
    {
      pluginScope: "project",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "reviewer" }]),
      rows: [available("reviewer")],
    },
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "reviewer" }]),
      rows: [available("reviewer")],
    },
  ]);
  const { store, opened } = createIndexStore({ tools: ["reviewer"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);
  const run = runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "builtin",
    workflowEngineLoaded: false,
  });

  // act
  await searchPlugins({ ctx, run, cwd: WORKSPACE, scope: "user", terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "○ reviewer@tools [user] v1.0.0 (available)\n\nPlugin search: 1 matched" },
  ]);
  assert.deepStrictEqual(opened, [`user tools ${manifestPathOf("user", "tools")}`]);
  assert.deepStrictEqual(requests, [
    { cwd: WORKSPACE, scope: "user", mcpImplementation: "builtin" },
  ]);
  verifyBoundary();
});

test("SROW-02: shows the composed row with the reasons list shows", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "project",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "reviewer" }]),
      rows: [available("reviewer", ["lsp"])],
    },
  ]);
  const { store } = createIndexStore({ tools: ["reviewer"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: "○ reviewer@tools [project] v1.0.0 (available) {lsp}\n\nPlugin search: 1 matched",
    },
  ]);
  verifyBoundary();
});

test("drops a hit whose row the row source did not compose, and counts no match", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "reviewer" }]),
      rows: [],
    },
  ]);
  const { store } = createIndexStore({ tools: ["reviewer"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  verifyBoundary();
});

test("opens no index for a record whose catalog did not load", async () => {
  // arrange
  const { loadRows } = createRowSource([
    { pluginScope: "project", mpName: "tools", manifest: undefined, rows: [] },
  ]);
  const { store, opened } = createIndexStore({ tools: ["reviewer"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  assert.deepStrictEqual(opened, []);
  verifyBoundary();
});

test("SRCH-05: matches an installed plugin that the loaded catalog dropped by its name", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "deploy", description: "Ships builds" }]),
      installed: ["code-review"],
      rows: [installed("code-review"), available("deploy")],
    },
  ]);
  const { store } = createIndexStore({ tools: [] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["view"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● code-review@tools [user] v1.0.0 (installed) {not in manifest}\n\nPlugin search: 1 matched",
    },
  ]);
  verifyBoundary();
});

test("SRCH-05: a dropped plugin does not match a term outside its name", async () => {
  // arrange
  const { loadRows, picks } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", []),
      installed: ["code-review"],
      rows: [installed("code-review")],
    },
  ]);
  const { store } = createIndexStore({ tools: [] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["reviews code"],
  });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  assert.deepStrictEqual(picks, [new Set()]);
  verifyBoundary();
});

test("SRCH-05: matches by name the installed plugins of a record whose catalog did not load", async () => {
  // arrange
  const { loadRows, picks } = createRowSource([
    {
      pluginScope: "project",
      mpName: "tools",
      manifest: undefined,
      installed: ["code-review", "deploy"],
      rows: [installed("code-review"), installed("deploy")],
    },
  ]);
  const { store, opened } = createIndexStore({ tools: [] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● code-review@tools [project] v1.0.0 (installed) {not in manifest}\n\nPlugin search: 1 matched",
    },
  ]);
  assert.deepStrictEqual(opened, []);
  assert.deepStrictEqual(picks, [new Set(["code-review"])]);
  verifyBoundary();
});

test("SRCH-05: matches a declared installed plugin by its catalog entry's description", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "code-review", description: "Ships reviews" }]),
      installed: ["code-review"],
      rows: [
        {
          status: "installed",
          name: "code-review",
          version: "1.0.0",
          severity: "info",
          needsReload: false,
          dependencies: [],
          description: "Ships reviews",
        },
      ],
    },
  ]);
  const { store } = createIndexStore({ tools: ["code-review"] });
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(store, loadRows);

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["code", "ships"],
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● code-review@tools [user] v1.0.0 (installed)\n    Ships reviews\n\nPlugin search: 1 matched",
    },
  ]);
  verifyBoundary();
});

async function seedProjectTools(cwd: string): Promise<void> {
  const locations = locationsFor("project", cwd);
  const marketplaceRoot = path.join(cwd, "tools");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const manifest = JSON.stringify(
    catalog("tools", [
      { name: "code-review", description: "Reviews code" },
      { name: "reviewer", description: "Second opinion" },
      { name: "deploy", description: "Ships builds" },
    ]),
  );
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, manifest);
  await materializeMarketplaceTree(marketplaceRoot, {
    installablePluginDirs: ["code-review", "reviewer", "deploy"],
  });
  await mergeMarketplaceIntoState(locations.extensionRoot, "tools", {
    ...recordOf({ pluginScope: "project", mpName: "tools", manifest: undefined, rows: [] }),
    addedFromCwd: cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: manifest,
    plugins: {
      "code-review": buildInstalledPluginRecord(
        { version: "1.0.0" },
        {
          skills: ["code-review"],
          prompts: [],
          agents: [],
          mcpServers: [],
          hooks: [],
          workflows: [],
        },
      ),
    },
  });
}

test("SROW-02 / SRCH-07: shows list's rows of the same tree and writes the index under the scope", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "plugin-search-");
  await seedProjectTools(cwd);
  const listed = createNotificationBoundary(1);
  const searched = createNotificationBoundary(1);
  const searchPlugins = createSearchPlugins(searchIndexStore);

  // act
  await listPlugins({ ctx: listed.ctx, run: runWithNothingLoaded(), cwd, scope: "project" });
  await searchPlugins({ ctx: searched.ctx, run: runWithNothingLoaded(), cwd, terms: ["review"] });

  // assert
  assert.deepStrictEqual(listed.notifications, [
    {
      message: [
        "● tools [project]",
        "  ● code-review v1.0.0 (installed)",
        "    Reviews code",
        "  ○ deploy (available)",
        "    Ships builds",
        "  ○ reviewer (available)",
        "    Second opinion",
        "",
        "Plugin list: 3 successes",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(searched.notifications, [
    {
      message: [
        "● code-review@tools [project] v1.0.0 (installed)",
        "    Reviews code",
        "○ reviewer@tools [project] (available)",
        "    Second opinion",
        "",
        "Plugin search: 2 matched",
      ].join("\n"),
    },
  ]);
  assert.strictEqual(
    (await stat(await locationsFor("project", cwd).searchIndexFile("tools"))).isFile(),
    true,
  );
  listed.verifyBoundary();
  searched.verifyBoundary();
});

test("SRCH-08: a state.json that does not parse rejects the search and emits nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "plugin-search-");
  const { extensionRoot } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(path.join(extensionRoot, "state.json"), "{");
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  const searchPlugins = createSearchPlugins(searchIndexStore);

  // act & assert
  await assert.rejects(
    searchPlugins({ ctx, run: runWithNothingLoaded(), cwd, terms: ["review"] }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(error.cause instanceof SyntaxError);
      return true;
    },
  );
  verifyBoundary();
});
