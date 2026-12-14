// Owner for edge/handlers/plugin/search.ts.
//
// The handler refuses an unknown flag, a `--limit` error, a missing term, and a
// blank term, in that order (SRCH-02, SRCH-03, SRCH-09). A refusal sizes the
// boundary at one emission and no stated `cwd`, so a search that ran would read
// an unstated boundary member and fail where it happens. A delegating case reads `ctx.cwd` once and
// is observed through the rows its one emission carries, because
// `searchPlugins` is reached by direct import. The rank order and the row
// shapes belong to test/orchestrators/plugin/search.test.ts. The no-network
// proof (NFR-5, D-PS-03) is the git-source scenario of
// features/plugin/search.feature, with BLOCK F in eslint.config.js.

import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { pathSource } from "../../../../extensions/pi-claude-marketplace/domain/source.ts";
import { makeSearchHandler } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts";
import { locationsFor } from "../../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../../platform/hermetic-environment.ts";
import { runWithNothingLoaded } from "../../../shared/notification-run-seeds.ts";
import { createNotificationBoundary } from "../../notification-boundary.ts";
import { mergeMarketplaceIntoState } from "../marketplace-seed.ts";

const SEARCH_USAGE =
  "Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]";
const LIMIT_MISSING = "--limit requires a value: a whole number, 1 or more.";

function invalidLimit(value: string): string {
  return `Invalid --limit value: "${value}". Must be a whole number, 1 or more.`;
}

/**
 * Records `tools` in the project scope, offering `code-review`, and `extras`
 * in the user scope, offering `reviewer`. Returns the working directory.
 */
async function seedSearchableScopes(t: TestContext): Promise<string> {
  const { cwd } = await createHermeticEnvironment(t, "plugin-search-handler-");
  for (const [scope, marketplace, plugin] of [
    ["project", "tools", "code-review"],
    ["user", "extras", "reviewer"],
  ] as const) {
    const marketplaceRoot = path.join(cwd, marketplace);
    const manifestPath = path.join(marketplaceRoot, "marketplace.json");
    const manifest = JSON.stringify({
      name: marketplace,
      plugins: [{ name: plugin, source: `./${plugin}`, version: "1.0.0" }],
    });
    await mkdir(path.join(marketplaceRoot, plugin), { recursive: true });
    await writeFile(manifestPath, manifest);
    await mergeMarketplaceIntoState(locationsFor(scope, cwd).extensionRoot, marketplace, {
      name: marketplace,
      scope,
      source: pathSource(`./${marketplace}`),
      addedFromCwd: cwd,
      manifestPath,
      marketplaceRoot,
      lastSuccessfulManifest: manifest,
      plugins: {},
    });
  }

  return cwd;
}

for (const { args, refusal } of [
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
]) {
  test(`SRCH-02 / SRCH-03 / SRCH-09: refuses ${JSON.stringify(args)} with ${JSON.stringify(refusal)} before reading anything`, async () => {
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

for (const { args, rows } of [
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
]) {
  test(`SRCH-04 / SRCH-09 / SRCH-10: searches ${JSON.stringify(args)} and shows the matches it keeps`, async (t) => {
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
