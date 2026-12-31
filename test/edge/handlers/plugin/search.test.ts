// Owner for edge/handlers/plugin/search.ts.
//
// The handler refuses an unknown flag, a `--limit` error, a missing term, a
// blank term, and a term of more than 256 code points, in that order (SRCH-02,
// SRCH-03, SRCH-09, SCAN-03). A refusal sizes the boundary at one emission and
// no stated `cwd`, so a search that ran would read an unstated boundary member
// and fail where it happens. A delegating case reads `ctx.cwd` once and is
// observed through the rows its one emission carries, because `searchPlugins`
// is reached by direct import. The rank order and the row
// shapes belong to test/orchestrators/plugin/search.test.ts. The no-network
// proof (NFR-5, D-PS-03) is the git-source scenario of
// features/plugin/search.feature, with BLOCK F in eslint.config.js.

import assert from "node:assert/strict";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  pathSource,
  type ParsedSource,
} from "../../../../extensions/pi-claude-marketplace/domain/source.ts";
import { makeSearchHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createCompletionCache } from "../../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";
import { mergeMarketplaceIntoState } from "../marketplace-seed.ts";

const SEARCH_USAGE =
  "Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]";
const LIMIT_MISSING = "--limit requires a value: a whole number, 1 or more.";
const TERM_TOO_LONG = "Search term too long: at most 256 characters.";
const EMOJI = "\u{1F600}";

function invalidLimit(value: string): string {
  return `Invalid --limit value: "${value}". Must be a whole number, 1 or more.`;
}

/**
 * Records `tools` in the project scope, offering `code-review`, and `extras`
 * in the user scope, offering `reviewer`, both from local folders unless a case
 * gives a source. Returns the working directory.
 */
async function seedSearchableScopes(t: TestContext, source?: ParsedSource): Promise<string> {
  const { cwd } = await createHermeticEnvironment(t, "plugin-search-handler-");
  for (const [scope, marketplace, plugin] of [
    ["project", "tools", "code-review"],
    ["user", "extras", "reviewer"],
  ] as const) {
    const marketplaceRoot = path.join(cwd, marketplace);
    const manifestPath = path.join(marketplaceRoot, "marketplace.json");
    const manifest = JSON.stringify({
      name: marketplace,
      owner: { name: "fixtures" },
      plugins: [{ name: plugin, source: `./plugins/${plugin}`, version: "1.0.0" }],
    });
    await mkdir(path.join(marketplaceRoot, "plugins", plugin), { recursive: true });
    await writeFile(manifestPath, manifest);
    await mergeMarketplaceIntoState(locationsFor(scope, cwd).extensionRoot, marketplace, {
      name: marketplace,
      scope,
      source: source ?? pathSource(`./${marketplace}`),
      addedFromCwd: cwd,
      manifestPath,
      marketplaceRoot,
      lastSuccessfulManifest: manifest,
      plugins: {},
    });
  }

  return cwd;
}

for (const { label, args, refusal } of [
  { args: "", refusal: "search requires at least one <term>." },
  { args: "--bogus", refusal: 'Unknown flag: "--bogus".' },
  { args: '"--bogus"', refusal: 'Unknown flag: "--bogus".' },
  { args: "review --bogus", refusal: 'Unknown flag: "--bogus".' },
  { args: "'' --bogus", refusal: 'Unknown flag: "--bogus".' },
  { args: "review --bogus --installed", refusal: 'Unknown flag: "--bogus".' },
  { args: "--installed", refusal: "search requires at least one <term>." },
  { args: "'' --installed", refusal: "Search term must not be empty." },
  { args: "''", refusal: "Search term must not be empty." },
  { args: "'  '", refusal: "Search term must not be empty." },
  { args: 'review ""', refusal: "Search term must not be empty." },
  { args: "review --limit", refusal: LIMIT_MISSING },
  { args: "review --limit 0", refusal: invalidLimit("0") },
  { args: "review --limit -1", refusal: invalidLimit("-1") },
  { args: "review --limit 1.5", refusal: invalidLimit("1.5") },
  { args: "review --limit +5", refusal: invalidLimit("+5") },
  { args: "review --limit ten", refusal: invalidLimit("ten") },
  { args: "review --limit ''", refusal: invalidLimit("") },
  { args: "review --limit --available", refusal: invalidLimit("--available") },
  { args: "review --limit 5 --limit ten", refusal: invalidLimit("ten") },
  { args: "--bogus --limit", refusal: 'Unknown flag: "--bogus".' },
  { args: "--limit", refusal: LIMIT_MISSING },
  { args: "--limit 0", refusal: invalidLimit("0") },
  { args: "'' --limit 5", refusal: "Search term must not be empty." },
  { label: "a term of 257 letters", args: "x".repeat(257), refusal: TERM_TOO_LONG },
  {
    label: "a term of 257 astral characters",
    args: EMOJI.repeat(257),
    refusal: TERM_TOO_LONG,
  },
  {
    label: "a term of 257 letters after a short one",
    args: `review ${"x".repeat(257)}`,
    refusal: TERM_TOO_LONG,
  },
  {
    label: "a quoted phrase of 257 code points",
    args: `"${Array.from({ length: 129 }, () => "x").join(" ")}"`,
    refusal: TERM_TOO_LONG,
  },
  {
    label: "a blank term before a term of 257 letters",
    args: `'' ${"x".repeat(257)}`,
    refusal: "Search term must not be empty.",
  },
  {
    label: "a blank term after a term of 257 letters",
    args: `${"x".repeat(257)} ''`,
    refusal: "Search term must not be empty.",
  },
  {
    label: "a term of 257 letters with an unknown flag",
    args: `${"x".repeat(257)} --bogus`,
    refusal: 'Unknown flag: "--bogus".',
  },
  {
    label: "a term of 257 letters with --limit 0",
    args: `${"x".repeat(257)} --limit 0`,
    refusal: invalidLimit("0"),
  },
]) {
  test(`SRCH-02 / SRCH-03 / SRCH-09 / SCAN-03: refuses ${label ?? JSON.stringify(args)} with ${JSON.stringify(refusal)} before reading anything`, async () => {
    // arrange
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const searchHandler = makeSearchHandler();

    // act
    await searchHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [
      { message: `${refusal}\n\n${SEARCH_USAGE}`, severity: "error" },
    ]);
    verifyBoundary();
  });
}

interface DelegatingCase {
  readonly label?: string;
  readonly args: string;
  readonly rows: readonly string[];
}

const delegatingCases: readonly DelegatingCase[] = [
  {
    args: "review",
    rows: [
      "○ code-review@tools [project] v1.0.0 (available)",
      "○ reviewer@extras [user] v1.0.0 (available)",
      "",
      "Plugin search: 2 matched",
    ],
  },
  {
    args: "Review --scope project",
    rows: ["○ code-review@tools [project] v1.0.0 (available)", "", "Plugin search: 1 matched"],
  },
  {
    args: "review --available",
    rows: [
      "○ code-review@tools [project] v1.0.0 (available)",
      "○ reviewer@extras [user] v1.0.0 (available)",
      "",
      "Plugin search: 2 matched",
    ],
  },
  { args: "review --installed", rows: ["Plugin search: nothing matched."] },
  {
    args: "review --limit 1",
    rows: [
      "○ code-review@tools [project] v1.0.0 (available)",
      "",
      "Plugin search: 2 matched, 1 not shown",
    ],
  },
  ...[
    "review --limit 1 --limit 5",
    "review --limit 007",
    "review --limit 99999999999999999999",
  ].map((args) => ({
    args,
    rows: [
      "○ code-review@tools [project] v1.0.0 (available)",
      "○ reviewer@extras [user] v1.0.0 (available)",
      "",
      "Plugin search: 2 matched",
    ],
  })),
  {
    label: "a term of 256 letters",
    args: "x".repeat(256),
    rows: ["Plugin search: nothing matched."],
  },
  {
    label: "a term of 256 astral characters",
    args: EMOJI.repeat(256),
    rows: ["Plugin search: nothing matched."],
  },
];

for (const { label, args, rows } of delegatingCases) {
  test(`SRCH-04 / SRCH-09 / SRCH-10 / SCAN-03: searches ${label ?? JSON.stringify(args)} and shows the matches it keeps`, async (t) => {
    // arrange
    const cwd = await seedSearchableScopes(t);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const searchHandler = makeSearchHandler();

    // act
    await searchHandler(args, ctx, runWithNothingLoaded());

    // assert
    assert.deepStrictEqual(notifications, [{ message: rows.join("\n") }]);
    verifyBoundary();
  });
}

for (const args of ["review", "review --scope project"]) {
  test(`ISO-01: searches the user scope alone under the read view for ${JSON.stringify(args)}`, async (t) => {
    // arrange
    const cwd = await seedSearchableScopes(t);
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1, {
      value: cwd,
      reads: 1,
    });
    const searchHandler = makeSearchHandler();

    // act
    await searchHandler(args, ctx, runWithNothingLoaded(), { scope: "user" });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message: [
          "○ reviewer@extras [user] v1.0.0 (available)",
          "",
          "Plugin search: 1 matched",
        ].join("\n"),
      },
    ]);
    verifyBoundary();
  });
}

test("SCACHE-01: a search keeps the facts of a cloned marketplace in the cache of its handler, for another handler", async (t) => {
  // arrange
  const url = "https://example.com/tools.git";
  const cwd = await seedSearchableScopes(t, { kind: "url", raw: url, url });
  const first = createNotificationBoundary(1, { value: cwd, reads: 1 });
  const second = createNotificationBoundary(1, { value: cwd, reads: 1 });
  const firstHandler = makeSearchHandler(createCompletionCache());
  const secondHandler = makeSearchHandler(createCompletionCache());

  // act
  await firstHandler("review --available --scope project", first.ctx, runWithNothingLoaded());
  const cacheFiles = await readdir(
    path.join(locationsFor("project", cwd).extensionRoot, "cache", "plugins"),
  );
  await rm(path.join(cwd, "tools", "plugins", "code-review"), { recursive: true });
  await secondHandler("review --available --scope project", second.ctx, runWithNothingLoaded());

  // assert
  const expectedNotifications = [
    {
      message: "○ code-review@tools [project] v1.0.0 (available)\n\nPlugin search: 1 matched",
    },
  ];
  assert.deepStrictEqual(first.notifications, expectedNotifications);
  assert.deepStrictEqual(cacheFiles, ["tools.json"]);
  assert.deepStrictEqual(second.notifications, expectedNotifications);
  first.verifyBoundary();
  second.verifyBoundary();
});

test("SRCH-08: a state.json that does not parse rejects the command instead of showing no match", async (t) => {
  // arrange
  const cwd = await seedSearchableScopes(t);
  await writeFile(locationsFor("project", cwd).stateJsonPath, "{");
  const { ctx, verifyBoundary } = createNotificationBoundary(0, { value: cwd, reads: 1 });
  const searchHandler = makeSearchHandler();

  // act & assert
  await assert.rejects(searchHandler("review", ctx, runWithNothingLoaded()), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.ok(error.cause instanceof SyntaxError);
    return true;
  });
  verifyBoundary();
});
