import assert from "node:assert/strict";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import {
  pathSource,
  type ParsedSource,
} from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { listPlugins } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts";
import {
  createSearchPlugins,
  type SearchPluginsOptions,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/search.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  createCompletionCache,
  type CompletionCache,
} from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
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
import type { MarketplaceRows } from "../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type SearchRow = Exclude<ListMsg, { status: "failed" }>;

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

function catalog(
  mpName: string,
  entries: readonly {
    readonly name: string;
    readonly displayName?: string;
    readonly description?: string;
  }[],
): MarketplaceManifest {
  return {
    name: mpName,
    plugins: entries.map((entry) => ({ ...entry, source: `./${entry.name}` })),
  };
}

/** The row of an installed plugin that its loaded catalog declares. */
function declaredInstalled(name: string): SearchRow {
  return {
    status: "installed",
    name,
    version: "1.0.0",
    severity: "info",
    needsReload: false,
    dependencies: [],
  };
}

function installed(name: string): SearchRow {
  return { ...declaredInstalled(name), reasons: ["not in manifest"] };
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
  const displayNameOf = (entry: { readonly displayName?: unknown } | undefined) =>
    typeof entry?.displayName === "string" ? { displayName: entry.displayName } : {};
  return [
    ...installedNames.map((name) => {
      const entry = entries.find((candidate) => candidate.name === name);
      return { name, ...displayNameOf(entry), description: entry?.description, installed: true };
    }),
    ...entries
      .filter((entry) => !installedNames.includes(entry.name))
      .map((entry) => ({
        name: entry.name,
        ...displayNameOf(entry),
        description: entry.description,
        installed: false,
      })),
  ];
}

const FILTER_FLAGS = ["installed", "available", "unavailable", "partial", "remote"] as const;

type FilterFlag = (typeof FILTER_FLAGS)[number];

interface RowRequest {
  readonly cwd: string;
  readonly scope?: Scope;
  readonly mcpImplementation: string;
  /** The status filters that the call sets, when it sets any. */
  readonly filters?: readonly FilterFlag[];
}

/** Stands in for `list`'s status filters: with any flag set, a row passes the flag named like its status. */
function keptBy(filters: readonly FilterFlag[], row: SearchRow): boolean {
  return filters.length === 0 || filters.some((flag) => flag === row.status);
}

/**
 * Stands in for `list`'s row source: on each call it asks the selection once
 * per record, records the names the selection answers in one array per call,
 * composes the given rows of the selected names that the call's filters keep,
 * and appends `failed`.
 */
function createRowSource(
  records: readonly SeededRecord[],
  failed: readonly MarketplaceRows<SearchRow>[] = [],
): {
  readonly loadRows: typeof loadPluginListPayload;
  readonly requests: RowRequest[];
  readonly picks: ReadonlySet<string>[][];
} {
  const requests: RowRequest[] = [];
  const picks: ReadonlySet<string>[][] = [];
  const loadRows: typeof loadPluginListPayload = async (opts) => {
    const filters = FILTER_FLAGS.filter((flag) => opts[flag] === true);
    requests.push({
      cwd: opts.cwd,
      ...(opts.scope !== undefined && { scope: opts.scope }),
      mcpImplementation: opts.mcpImplementation,
      ...(filters.length > 0 && { filters }),
    });
    const select = opts.select;
    if (select === undefined) {
      throw new Error("the search must pass a selection");
    }

    const callPicks: ReadonlySet<string>[] = [];
    picks.push(callPicks);
    const blocks: MarketplaceRows<SearchRow>[] = [];
    for (const seeded of records) {
      const picked = await select({
        pluginScope: seeded.pluginScope,
        mpName: seeded.mpName,
        candidates: candidatesOf(seeded),
      });
      callPicks.push(picked);
      blocks.push({
        name: seeded.mpName,
        scope: seeded.pluginScope,
        plugins: seeded.rows.filter((row) => picked.has(row.name) && keptBy(filters, row)),
      });
    }

    return [...blocks, ...failed];
  };

  return { loadRows, requests, picks };
}

type SearchInput = Omit<SearchPluginsOptions, "limit"> & { readonly limit?: number };

/** The search, showing at most 20 rows unless a case sets its own limit. */
function withDefaultLimit(
  searchPlugins: ReturnType<typeof createSearchPlugins>,
): (opts: SearchInput) => Promise<void> {
  return (opts) => searchPlugins({ limit: 20, ...opts });
}

test("SCAN-01 / SPD-01: ranks each loaded catalog entry and selects only the matches", async () => {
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "○ code-review@tools [user] v1.0.0 (available)\n\nPlugin search: 1 matched" },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(["code-review"])]]);
  verifyBoundary();
});

test("SCAN-01: ranks every loaded catalog entry by its name and description", async () => {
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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

test("SCAN-01: --scope user selects nothing in the project scope and passes the run's MCP implementation", async () => {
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));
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
  assert.deepStrictEqual(requests, [
    { cwd: WORKSPACE, scope: "user", mcpImplementation: "builtin" },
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  verifyBoundary();
});

test("SCAN-01: selects nothing from a record whose catalog did not load", async () => {
  // arrange
  const { loadRows } = createRowSource([
    { pluginScope: "project", mpName: "tools", manifest: undefined, rows: [] },
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["reviews code"],
  });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  assert.deepStrictEqual(picks, [[new Set()]]);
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● code-review@tools [project] v1.0.0 (installed) {not in manifest}\n\nPlugin search: 1 matched",
    },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(["code-review"])]]);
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
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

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

/** `count` names of one stem, in name order: `<stem>-01`, `<stem>-02`, and so on. */
function reviewNames(count: number, stem = "review"): string[] {
  return Array.from(
    { length: count },
    (_, index) => `${stem}-${String(index + 1).padStart(2, "0")}`,
  );
}

/** The user record of `tools`, whose catalog offers `offered` and whose rows are `composed`. */
function toolsOffering(
  offered: readonly string[],
  composed: readonly string[] = offered,
): SeededRecord {
  return {
    pluginScope: "user",
    mpName: "tools",
    manifest: catalog(
      "tools",
      offered.map((name) => ({ name })),
    ),
    rows: composed.map((name) => available(name)),
  };
}

const GLYPHS = { available: "○", installed: "●" } as const;

/** Pi's terminal lines of the `tools` rows of `names`, each of the one status. */
function toolsLines(names: readonly string[], status: keyof typeof GLYPHS = "available"): string[] {
  return names.map((name) => `${GLYPHS[status]} ${name}@tools [user] v1.0.0 (${status})`);
}

function remote(name: string): SearchRow {
  return { status: "remote", name, version: "1.0.0", severity: "info" };
}

/** The user record of `tools` with `installedNames` installed and the not-installed `others`. */
function toolsWithInstalled(
  installedNames: readonly string[],
  others: readonly SearchRow[],
): SeededRecord {
  return {
    pluginScope: "user",
    mpName: "tools",
    manifest: catalog(
      "tools",
      [...installedNames, ...others.map((row) => row.name)].map((name) => ({ name })),
    ),
    installed: installedNames,
    rows: [...installedNames.map((name) => declaredInstalled(name)), ...others],
  };
}

test("SRCH-09: counts every match of a catalog too large to pass as the arguments of one call", async () => {
  // arrange
  const names = reviewNames(200_000);
  const { loadRows } = createRowSource([toolsOffering(names, names.slice(0, 1))]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 1,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(names.slice(0, 1)),
        "",
        "Plugin search: 200000 matched, 199999 not shown",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

test("SRCH-09: of 25 matches, selects and composes only the first 20 and counts the 5 it leaves out", async () => {
  // arrange
  const names = reviewNames(25);
  const { loadRows, picks } = createRowSource([toolsOffering(names)]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 20,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(names.slice(0, 20)),
        "",
        "Plugin search: 25 matched, 5 not shown",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(names.slice(0, 20))]]);
  verifyBoundary();
});

test("SRCH-09 / SPD-02: from a catalog in mixed order, selects the first 20 matches in rank and name order", async () => {
  // arrange
  const names = reviewNames(25);
  const mixed = names.map((_, index) => names[(index * 7) % names.length] ?? "");
  const { loadRows, picks } = createRowSource([toolsOffering(mixed)]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 20,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(names.slice(0, 20)),
        "",
        "Plugin search: 25 matched, 5 not shown",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(names.slice(0, 20))]]);
  verifyBoundary();
});

test("SRCH-09: a list exactly as long as the limit has no not-shown part", async () => {
  // arrange
  const names = reviewNames(3);
  const { loadRows } = createRowSource([toolsOffering(names)]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 3,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    { message: [...toolsLines(names), "", "Plugin search: 3 matched"].join("\n") },
  ]);
  verifyBoundary();
});

/**
 * The user record of `tools`, in mixed catalog order: two plugins that match
 * `review` by name, then three of equal rank that match by description, one
 * of them in two catalog entries with one name.
 */
function toolsWithRankTies(): SeededRecord {
  return {
    pluginScope: "user",
    mpName: "tools",
    manifest: catalog("tools", [
      { name: "lint", description: "Review gate" },
      { name: "review-b" },
      { name: "beta", description: "Review gate" },
      { name: "review-a" },
      { name: "audit", description: "Review gate" },
      { name: "beta", description: "Review gate" },
    ]),
    rows: [
      { ...available("lint"), description: "Review gate" },
      available("review-b"),
      { ...available("beta"), description: "Review gate" },
      available("review-a"),
      { ...available("audit"), description: "Review gate" },
      { ...available("beta"), version: "2.0.0", description: "Review gate" },
    ],
  };
}

const RANK_TIE_LINES = [
  "○ review-a@tools [user] v1.0.0 (available)",
  "○ review-b@tools [user] v1.0.0 (available)",
  "○ audit@tools [user] v1.0.0 (available)",
  "    Review gate",
  "○ beta@tools [user] v1.0.0 (available)",
  "    Review gate",
  "○ beta@tools [user] v2.0.0 (available)",
  "    Review gate",
  "○ lint@tools [user] v1.0.0 (available)",
  "    Review gate",
];

for (const { limit, lines, chosen, tally } of [
  {
    limit: 3,
    lines: RANK_TIE_LINES.slice(0, 4),
    chosen: ["review-a", "review-b", "audit"],
    tally: "6 matched, 3 not shown",
  },
  {
    limit: 4,
    lines: RANK_TIE_LINES.slice(0, 6),
    chosen: ["review-a", "review-b", "audit", "beta"],
    tally: "6 matched, 2 not shown",
  },
  {
    limit: 6,
    lines: RANK_TIE_LINES,
    chosen: ["review-a", "review-b", "audit", "beta", "lint"],
    tally: "6 matched",
  },
  {
    limit: 7,
    lines: RANK_TIE_LINES,
    chosen: ["review-a", "review-b", "audit", "beta", "lint"],
    tally: "6 matched",
  },
  {
    limit: 1e20,
    lines: RANK_TIE_LINES,
    chosen: ["review-a", "review-b", "audit", "beta", "lint"],
    tally: "6 matched",
  },
]) {
  test(`SRCH-09 / RANK-01: with --limit ${limit} of 6 matches with rank ties, selects and shows the first in rank, name, and catalog order`, async () => {
    // arrange
    const { loadRows, picks } = createRowSource([toolsWithRankTies()]);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const searchPlugins = createSearchPlugins(loadRows);

    // act
    await searchPlugins({
      ctx,
      run: runWithNothingLoaded(),
      cwd: WORKSPACE,
      terms: ["review"],
      limit,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      { message: [...lines, "", `Plugin search: ${tally}`].join("\n") },
    ]);
    assert.deepStrictEqual(picks, [[new Set()], [new Set(chosen)]]);
    verifyBoundary();
  });
}

test("SRCH-09: lists a failed catalog after the rows shown, uncut and uncounted", async () => {
  // arrange
  const names = reviewNames(2);
  const { loadRows } = createRowSource(
    [toolsOffering(names)],
    [{ name: "broken", scope: "user", status: "failed", severity: "error", plugins: [] }],
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 1,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "A marketplace operation has failed.",
        "",
        ...toolsLines(["review-01"]),
        "",
        "⊘ broken [user] (failed)",
        "",
        "Plugin search: 1 failure, 2 matched, 1 not shown",
      ].join("\n"),
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("SRCH-09 / WR-02: selects two matching catalog entries of one name by that name, shows the better one, and counts both", async () => {
  // arrange
  const { loadRows, picks } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "beta", description: "Reviews code" },
        { name: "beta", description: "Review gate" },
      ]),
      rows: [
        { ...available("beta"), description: "Reviews code" },
        { ...available("beta"), version: "2.0.0", description: "Review gate" },
      ],
    },
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 1,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ beta@tools [user] v2.0.0 (available)",
        "    Review gate",
        "",
        "Plugin search: 2 matched, 1 not shown",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(["beta"])]]);
  verifyBoundary();
});

test("SRCH-09: when fewer rows compose than were chosen, shows the rows it has and counts the matches left unchosen", async () => {
  // arrange
  const names = reviewNames(25);
  const { loadRows } = createRowSource([toolsOffering(names, names.slice(0, 15))]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 20,
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(names.slice(0, 15)),
        "",
        "Plugin search: 20 matched, 5 not shown",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

test("SRCH-09: when no chosen row composes, counts no match and no row left out", async () => {
  // arrange
  const names = reviewNames(3);
  const { loadRows } = createRowSource([toolsOffering(names, [])]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    limit: 1,
  });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  verifyBoundary();
});

test("SRCH-09: with no match, loads the rows once and reports the failed catalogs of that load", async () => {
  // arrange
  const { loadRows, requests } = createRowSource(
    [toolsOffering(["deploy"])],
    [{ name: "broken", scope: "user", status: "failed", severity: "error", plugins: [] }],
  );
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "A marketplace operation has failed.",
        "",
        "⊘ broken [user] (failed)",
        "",
        "Plugin search: 1 failure",
      ].join("\n"),
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(requests, [{ cwd: WORKSPACE, mcpImplementation: "none" }]);
  verifyBoundary();
});

test("SCAN-01: ranks a record's installed plugins directly", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "code-review" }]),
      installed: ["code-review"],
      rows: [declaredInstalled("code-review")],
    },
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    { message: "● code-review@tools [user] v1.0.0 (installed)\n\nPlugin search: 1 matched" },
  ]);
  verifyBoundary();
});

for (const { kind, installedNames, row, message } of [
  {
    kind: "a catalog entry",
    installedNames: [],
    row: available("deploy"),
    message: "○ deploy@tools [user] v1.0.0 (available)\n\nPlugin search: 1 matched",
  },
  {
    kind: "an installed plugin",
    installedNames: ["deploy"],
    row: declaredInstalled("deploy"),
    message: "● deploy@tools [user] v1.0.0 (installed)\n\nPlugin search: 1 matched",
  },
]) {
  test(`SMF-01: a display name alone selects ${kind}, and its row shows the plugin name`, async () => {
    // arrange
    const { loadRows, picks } = createRowSource([
      {
        pluginScope: "user",
        mpName: "tools",
        manifest: catalog("tools", [{ name: "deploy", displayName: "Review Deployer" }]),
        installed: installedNames,
        rows: [row],
      },
    ]);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

    // act
    await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

    // assert
    assert.deepStrictEqual(notifications, [{ message }]);
    assert.deepStrictEqual(picks, [[new Set()], [new Set(["deploy"])]]);
    verifyBoundary();
  });
}

test("SMF-01 / D-PS-11: a display-name match sorts above a description match whose name sorts first", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "alpha", description: "Review helper" },
        { name: "zeta-deploy", displayName: "Review Deployer" },
      ]),
      rows: [{ ...available("alpha"), description: "Review helper" }, available("zeta-deploy")],
    },
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ zeta-deploy@tools [user] v1.0.0 (available)",
        "○ alpha@tools [user] v1.0.0 (available)",
        "    Review helper",
        "",
        "Plugin search: 2 matched",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

for (const { order, displayNames } of [
  { order: "the first", displayNames: ["Review Deployer", "Deployer"] },
  { order: "the second", displayNames: ["Deployer", "Review Deployer"] },
]) {
  test(`SMF-01: of two entries with one name and one description, a display-name match of ${order} shows and counts both rows`, async () => {
    // arrange
    const { loadRows, picks } = createRowSource([
      {
        pluginScope: "user",
        mpName: "tools",
        manifest: catalog(
          "tools",
          displayNames.map((displayName) => ({
            name: "deploy",
            displayName,
            description: "Ships builds",
          })),
        ),
        rows: [
          { ...available("deploy"), description: "Ships builds" },
          { ...available("deploy"), version: "2.0.0", description: "Ships builds" },
        ],
      },
    ]);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

    // act
    await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "○ deploy@tools [user] v1.0.0 (available)",
          "    Ships builds",
          "○ deploy@tools [user] v2.0.0 (available)",
          "    Ships builds",
          "",
          "Plugin search: 2 matched",
        ].join("\n"),
      },
    ]);
    assert.deepStrictEqual(picks, [[new Set()], [new Set(["deploy"])]]);
    verifyBoundary();
  });
}

test("SMF-01: two entries with one name and one description rank with the better of their two matching display names", async () => {
  // arrange
  const { loadRows } = createRowSource([
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [
        { name: "alpha", displayName: "Reviewers" },
        { name: "deploy", displayName: "Review Deployer", description: "Ships builds" },
        { name: "deploy", displayName: "Reviewers", description: "Ships builds" },
      ]),
      rows: [
        available("alpha"),
        { ...available("deploy"), description: "Ships builds" },
        { ...available("deploy"), version: "2.0.0", description: "Ships builds" },
      ],
    },
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ deploy@tools [user] v1.0.0 (available)",
        "    Ships builds",
        "○ deploy@tools [user] v2.0.0 (available)",
        "    Ships builds",
        "○ alpha@tools [user] v1.0.0 (available)",
        "",
        "Plugin search: 3 matched",
      ].join("\n"),
    },
  ]);
  verifyBoundary();
});

for (const { limit, lines, expectedPicks } of [
  {
    limit: 20,
    lines: [
      "○ deploy@tools [user] v1.0.0 (available)",
      "    Ships builds",
      "○ deploy@tools [user] v2.0.0 (available)",
      "    Ships builds",
      "○ alpha@tools [user] v1.0.0 (available)",
      "    code review",
      "○ beta@tools [user] v1.0.0 (available)",
      "    code review",
      "",
      "Plugin search: 4 matched",
    ],
    expectedPicks: [[new Set()], [new Set(["deploy", "alpha", "beta"])]],
  },
  {
    limit: 2,
    lines: [
      "○ deploy@tools [user] v1.0.0 (available)",
      "    Ships builds",
      "○ deploy@tools [user] v2.0.0 (available)",
      "    Ships builds",
      "",
      "Plugin search: 4 matched, 2 not shown",
    ],
    expectedPicks: [[new Set()], [new Set(["deploy"])]],
  },
]) {
  test(`SMF-01 / SRCH-09: with a limit of ${limit}, a match through the second entry's display name shows first, and the tally agrees with the rows`, async () => {
    // arrange
    const { loadRows, picks } = createRowSource([
      {
        pluginScope: "user",
        mpName: "tools",
        manifest: catalog("tools", [
          { name: "deploy", displayName: "Deployer", description: "Ships builds" },
          { name: "deploy", displayName: "Review Deployer", description: "Ships builds" },
          { name: "alpha", description: "code review" },
          { name: "beta", description: "code review" },
        ]),
        rows: [
          { ...available("deploy"), description: "Ships builds" },
          { ...available("deploy"), version: "2.0.0", description: "Ships builds" },
          { ...available("alpha"), description: "code review" },
          { ...available("beta"), description: "code review" },
        ],
      },
    ]);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const searchPlugins = createSearchPlugins(loadRows);

    // act
    await searchPlugins({
      ctx,
      run: runWithNothingLoaded(),
      cwd: WORKSPACE,
      terms: ["review"],
      limit,
    });

    // assert
    assert.deepStrictEqual(notifications, [{ message: lines.join("\n") }]);
    assert.deepStrictEqual(picks, expectedPicks);
    verifyBoundary();
  });
}

test("SMF-02 / D-PS-11: a marketplace-name match sorts below a description match whose name sorts after it", async () => {
  // arrange
  const { loadRows, picks } = createRowSource([
    {
      pluginScope: "user",
      mpName: "reviewers",
      manifest: catalog("reviewers", [{ name: "deploy" }]),
      rows: [available("deploy")],
    },
    {
      pluginScope: "user",
      mpName: "tools",
      manifest: catalog("tools", [{ name: "lint", description: "Reviewer tool" }]),
      rows: [{ ...available("lint"), description: "Reviewer tool" }],
    },
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        "○ lint@tools [user] v1.0.0 (available)",
        "    Reviewer tool",
        "○ deploy@reviewers [user] v1.0.0 (available)",
        "",
        "Plugin search: 2 matched",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [
    [new Set(), new Set()],
    [new Set(["deploy"]), new Set(["lint"])],
  ]);
  verifyBoundary();
});

for (const { title, records, message, expectedPicks } of [
  {
    title: "a plugin name in two marketplaces is selected only where the marketplace name matches",
    records: [
      {
        pluginScope: "user",
        mpName: "reviewers",
        manifest: catalog("reviewers", [{ name: "deploy" }]),
        rows: [available("deploy")],
      },
      {
        pluginScope: "user",
        mpName: "tools",
        manifest: catalog("tools", [{ name: "deploy" }]),
        rows: [available("deploy")],
      },
    ],
    message: "○ deploy@reviewers [user] v1.0.0 (available)\n\nPlugin search: 1 matched",
    expectedPicks: [
      [new Set(), new Set()],
      [new Set(["deploy"]), new Set()],
    ],
  },
  {
    title: "an installed plugin that its catalog dropped matches by its marketplace name",
    records: [
      {
        pluginScope: "user",
        mpName: "reviewers",
        manifest: catalog("reviewers", []),
        installed: ["deploy"],
        rows: [installed("deploy")],
      },
    ],
    message:
      "● deploy@reviewers [user] v1.0.0 (installed) {not in manifest}\n\nPlugin search: 1 matched",
    expectedPicks: [[new Set()], [new Set(["deploy"])]],
  },
] satisfies {
  title: string;
  records: SeededRecord[];
  message: string;
  expectedPicks: ReadonlySet<string>[][];
}[]) {
  test(`SMF-02 / D-PS-11: ${title}`, async () => {
    // arrange
    const { loadRows, picks } = createRowSource(records);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

    // act
    await searchPlugins({ ctx, run: runWithNothingLoaded(), cwd: WORKSPACE, terms: ["review"] });

    // assert
    assert.deepStrictEqual(notifications, [{ message }]);
    assert.deepStrictEqual(picks, expectedPicks);
    verifyBoundary();
  });
}

test("SRCH-10 / SCAN-01: with --installed alone, ranks only the installed plugins and cuts them to the limit", async () => {
  // arrange
  const installedNames = reviewNames(30);
  const spares = reviewNames(5, "a-review");
  const { loadRows, requests, picks } = createRowSource([
    toolsWithInstalled(
      installedNames,
      spares.map((name) => available(name)),
    ),
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    filters: { installed: true },
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(installedNames.slice(0, 20), "installed"),
        "",
        "Plugin search: 30 matched, 10 not shown",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(installedNames.slice(0, 20))]]);
  assert.deepStrictEqual(requests, [
    { cwd: WORKSPACE, mcpImplementation: "none", filters: ["installed"] },
    { cwd: WORKSPACE, mcpImplementation: "none", filters: ["installed"] },
  ]);
  verifyBoundary();
});

test("SRCH-10: with --available, selects every match that is not installed and counts only the rows the filter keeps", async () => {
  // arrange
  const availableNames = reviewNames(22, "a-review");
  const remoteNames = reviewNames(3, "b-review");
  const { loadRows, requests, picks } = createRowSource([
    toolsWithInstalled(reviewNames(3), [
      ...availableNames.map((name) => available(name)),
      ...remoteNames.map((name) => remote(name)),
    ]),
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    filters: { available: true },
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(availableNames.slice(0, 20)),
        "",
        "Plugin search: 22 matched, 2 not shown",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set([...availableNames, ...remoteNames])]]);
  assert.deepStrictEqual(requests, [
    { cwd: WORKSPACE, mcpImplementation: "none", filters: ["available"] },
    { cwd: WORKSPACE, mcpImplementation: "none", filters: ["available"] },
  ]);
  verifyBoundary();
});

test("SRCH-10: with --installed --available, selects every match and counts the rows composed", async () => {
  // arrange
  const installedNames = reviewNames(2);
  const availableNames = reviewNames(2, "a-review");
  const { loadRows, picks } = createRowSource([
    toolsWithInstalled(installedNames, [
      ...availableNames.map((name) => available(name)),
      remote("b-review-01"),
    ]),
  ]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    filters: { installed: true, available: true },
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message: [
        ...toolsLines(availableNames),
        ...toolsLines(installedNames, "installed"),
        "",
        "Plugin search: 4 matched",
      ].join("\n"),
    },
  ]);
  assert.deepStrictEqual(picks, [
    [new Set()],
    [new Set([...installedNames, ...availableNames, "b-review-01"])],
  ]);
  verifyBoundary();
});

test("SRCH-10: a filter that no match passes counts no match", async () => {
  // arrange
  const names = reviewNames(2, "a-review");
  const { loadRows, picks } = createRowSource([toolsOffering(names)]);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins(loadRows));

  // act
  await searchPlugins({
    ctx,
    run: runWithNothingLoaded(),
    cwd: WORKSPACE,
    terms: ["review"],
    filters: { remote: true },
  });

  // assert
  assert.deepStrictEqual(notifications, [{ message: "Plugin search: nothing matched." }]);
  assert.deepStrictEqual(picks, [[new Set()], [new Set(names)]]);
  verifyBoundary();
});

async function seedProjectTools(
  cwd: string,
  source: ParsedSource = pathSource("./tools"),
): Promise<void> {
  const locations = locationsFor("project", cwd);
  const marketplaceRoot = path.join(cwd, "tools");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const manifest = JSON.stringify({
    name: "tools",
    plugins: [
      { name: "code-review", description: "Reviews code", source: "./plugins/code-review" },
      { name: "reviewer", description: "Second opinion", source: "./plugins/reviewer" },
      { name: "deploy", description: "Ships builds", source: "./plugins/deploy" },
    ],
  });
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, manifest);
  await materializeMarketplaceTree(marketplaceRoot, {
    installablePluginDirs: ["plugins/code-review", "plugins/reviewer", "plugins/deploy"],
  });
  await mergeMarketplaceIntoState(locations.extensionRoot, "tools", {
    name: "tools",
    scope: "project",
    source,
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

test("SROW-02 / SRCH-07 / SCAN-01 / D-PS-15: shows list's rows of a local folder's tree, writes no file with a cache, and leaves an earlier index file as it was", async (t) => {
  // arrange
  const { cwd, root } = await createHermeticEnvironment(t, "plugin-search-");
  await seedProjectTools(cwd);
  const leftover = path.join(locationsFor("project", cwd).extensionRoot, "cache/search/tools.json");
  await mkdir(path.dirname(leftover), { recursive: true });
  await writeFile(leftover, "{");
  const listed = createNotificationBoundary(1);
  const searched = createNotificationBoundary(1);
  const searchPlugins = withDefaultLimit(createSearchPlugins());
  await listPlugins({ ctx: listed.ctx, run: runWithNothingLoaded(), cwd, scope: "project" });
  const treeBeforeSearch = (await readdir(root, { recursive: true })).sort();

  // act
  await searchPlugins({
    ctx: searched.ctx,
    run: runWithNothingLoaded(),
    cwd,
    terms: ["review"],
    completionCache: createCompletionCache(),
  });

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
  assert.deepStrictEqual((await readdir(root, { recursive: true })).sort(), treeBeforeSearch);
  assert.strictEqual(await readFile(leftover, "utf8"), "{");
  listed.verifyBoundary();
  searched.verifyBoundary();
});

const CLONED_SOURCE = {
  kind: "url",
  raw: "https://example.com/tools.git",
  url: "https://example.com/tools.git",
} satisfies ParsedSource;

/** Runs one search of the project scope and returns the lines it prints. */
async function printedLines(
  opts: Pick<SearchInput, "cwd" | "terms" | "limit" | "filters">,
  completionCache?: CompletionCache,
): Promise<readonly string[]> {
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  await withDefaultLimit(createSearchPlugins())({
    ctx,
    run: runWithNothingLoaded(),
    ...opts,
    completionCache,
  });
  verifyBoundary();
  return notifications.flatMap(({ message }) => message.split("\n"));
}

for (const { label, filters, cachedLines, directLines } of [
  {
    label: "an --available search",
    filters: { available: true },
    cachedLines: [
      "○ deploy@tools [project] (available)",
      "    Ships builds",
      "○ reviewer@tools [project] (available)",
      "    Second opinion",
      "",
      "Plugin search: 2 matched",
    ],
    directLines: ["Plugin search: nothing matched."],
  },
  {
    label: "an --unavailable search",
    filters: { unavailable: true },
    cachedLines: ["Plugin search: nothing matched."],
    directLines: [
      "⊘ deploy@tools [project] (unavailable) {source missing}",
      "    Ships builds",
      "⊘ reviewer@tools [project] (unavailable) {source missing}",
      "    Second opinion",
      "",
      "Plugin search: 2 matched",
    ],
  },
  {
    label: "a search with no filter",
    filters: {},
    cachedLines: [
      "● code-review@tools [project] v1.0.0 (installed)",
      "    Reviews code",
      "○ deploy@tools [project] (available)",
      "    Ships builds",
      "○ reviewer@tools [project] (available)",
      "    Second opinion",
      "",
      "Plugin search: 3 matched",
    ],
    directLines: [
      "● code-review@tools [project] v1.0.0 (installed)",
      "    Reviews code",
      "⊘ deploy@tools [project] (unavailable) {source missing}",
      "    Ships builds",
      "⊘ reviewer@tools [project] (unavailable) {source missing}",
      "    Second opinion",
      "",
      "Plugin search: 3 matched",
    ],
  },
]) {
  test(`SPD-01 / SCACHE-02: ${label} repeats its rows and its tally after the plugins' folders are gone, in a new process`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "plugin-search-");
    await seedProjectTools(cwd, CLONED_SOURCE);
    const search = { cwd, terms: ["s"], filters };
    const firstLines = await printedLines(search, createCompletionCache());
    for (const plugin of ["code-review", "deploy", "reviewer"]) {
      await rm(path.join(cwd, "tools", "plugins", plugin), { recursive: true });
    }

    // act
    const newProcessLines = await printedLines(search, createCompletionCache());
    const uncachedLines = await printedLines(search);

    // assert
    assert.deepStrictEqual(firstLines, cachedLines);
    assert.deepStrictEqual(newProcessLines, cachedLines);
    assert.deepStrictEqual(uncachedLines, directLines);
  });
}

test("SPD-01: a search with a limit of one keeps the fact of the row it shows and of no other match", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "plugin-search-");
  await seedProjectTools(cwd, CLONED_SOURCE);

  // act
  const lines = await printedLines({ cwd, terms: ["review"], limit: 1 }, createCompletionCache());

  // assert
  const cachePath = await locationsFor("project", cwd).pluginCacheFile("tools");
  const { facts } = JSON.parse(await readFile(cachePath, "utf8")) as { facts: object };
  assert.deepStrictEqual(lines, [
    "● code-review@tools [project] v1.0.0 (installed)",
    "    Reviews code",
    "",
    "Plugin search: 2 matched, 1 not shown",
  ]);
  assert.deepStrictEqual(Object.keys(facts), ["0"]);
});

test("SRCH-08: a state.json that does not parse rejects the search and emits nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "plugin-search-");
  const { extensionRoot } = locationsFor("project", cwd);
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(path.join(extensionRoot, "state.json"), "{");
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  const searchPlugins = withDefaultLimit(createSearchPlugins());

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
