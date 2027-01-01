// Owner for edge/flag-catalog.ts (MOD-09).
//
// The catalog's per-verb flag DATA is already pinned exactly by
// test/architecture/flag-catalog-drift.test.ts, which reconciles every verb's
// parse-set and completion labels against the handlers and the completion
// provider. This owner therefore proves the module's DERIVATIONS -- the
// complete-bit filter, the description key carried through, catalog declaration
// order, the fresh parse-set, the scope-target exclusion, and the exported verb
// key list -- and states no claim about which flags a verb carries.
//
// The complete-bit filter has no observable drop today: every catalog entry is
// both `parse: true` and `complete: true`, so nothing reaches the filter that it
// removes. The cases below pin what the filter carries through -- name,
// description, catalog order -- and a future `complete: false` entry is what
// would make the drop arm discriminable again.
//
// A case that names an exported flag constant in its expectation does so on
// purpose: the promise there is the identity relation between two exports (the
// name passThroughFlagNames drops is the one SCOPE_TARGET_FLAG holds; the names
// it keeps for uninstall are the ones KEEP_DATA_FLAG and PRUNE_FLAG hold, which
// the uninstall handler maps onto its `keepData` and `prune` options -- WR-01).
// Writing the literal instead would restate the drift guard's exact per-verb
// pin. parseFlagNames never reads those constants, so the relation is not
// circular.
//
// No exhaustiveness claim: the module holds no switch and no closed-union
// dispatch, so a missing-arm plant has no target here.

import assert from "node:assert/strict";
import test from "node:test";

import {
  completionFlagEntries,
  CONFIG_FLAG,
  DRY_RUN_FLAG,
  isCatalogVerb,
  KEEP_DATA_FLAG,
  holdsConfigFlag,
  isConfigFlag,
  LIMIT_FLAG,
  NO_FLAG_VERBS,
  parseFlagNames,
  passThroughFlagNames,
  PRUNE_FLAG,
  RESET_KEEP_DATA_FLAG,
  SCOPE_TARGET_FLAG,
  type CatalogVerb,
} from "../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";

/**
 * The verbs the catalog indexes, hand-authored so this owner never reads the
 * key set out of the object it is checking. `isCatalogVerb` uses
 * `Object.hasOwn(CATALOG, ...)`; the expected inventory stays independent.
 *
 * `test/architecture/flag-catalog-drift.test.ts` reconciles the same set
 * against its own `Record<CatalogVerb, ...>` pin, but the compiler forces that
 * Record total over the union, so a verb dropped from the catalog AND the union
 * in one change leaves it green. This list is what stays behind to catch that,
 * while the public entry tests retain each verb's completion flag order.
 */
const EXPECTED_CATALOG_VERBS = [
  "install",
  "update",
  "list",
  "info",
  "search",
  "uninstall",
  "prune",
  "reinstall",
  "fetch",
  "enable",
  "disable",
  "configure",
  "pending",
  "apply",
  "reset",
  "autoapply",
  "import",
  "bootstrap",
  "browse",
  "manage",
  "errors",
  "reload",
  "help",
  "marketplace help",
  "marketplace add",
  "marketplace remove",
  "marketplace info",
  "marketplace list",
  "marketplace update",
  "marketplace autoupdate",
  "marketplace noautoupdate",
] as const;

test("only commands that reject scope are exempt from the global flag", () => {
  // arrange
  const expected = [
    "bootstrap",
    "browse",
    "configure",
    "errors",
    "help",
    "manage",
    "marketplace help",
    "reload",
  ];

  // act
  const unscoped = [...NO_FLAG_VERBS].sort();

  // assert
  assert.deepStrictEqual(unscoped, expected);
});

test("completionFlagEntries returns the completable entries in catalog declaration order", () => {
  // arrange
  const expectedEntries = [
    { name: "--installed", description: "Show installed plugins" },
    { name: "--available", description: "Show available plugins" },
    { name: "--unavailable", description: "Show unavailable plugins" },
    { name: "--partial", description: "Show partially available plugins" },
    { name: "--remote", description: "Show remote plugins" },
    { name: "--enabled", description: "Show enabled plugins" },
    { name: "--disabled", description: "Show disabled plugins" },
    { name: "--json", description: "Return one JSON result" },
    { name: "--data-size", description: "Measure saved data with --json" },
  ];

  // act
  const completionEntries = completionFlagEntries("list");

  // assert
  assert.deepStrictEqual(completionEntries, expectedEntries);
});

test("completionFlagEntries offers list's status filters, then the limit flag with the default limit, for search (SCMD-02)", () => {
  // arrange
  const expectedEntries = [
    { name: "--installed", description: "Show installed plugins" },
    { name: "--available", description: "Show available plugins" },
    { name: "--unavailable", description: "Show unavailable plugins" },
    { name: "--partial", description: "Show partially available plugins" },
    { name: "--remote", description: "Show remote plugins" },
    { name: "--limit", description: "Show at most <n> matches (default: 20)" },
  ];

  // act
  const completionEntries = completionFlagEntries("search");

  // assert
  assert.deepStrictEqual(completionEntries, expectedEntries);
});

test("WR-01 / SRCH-09: LIMIT_FLAG is the name search parses for its limit", () => {
  // arrange
  const expectedLimitFlag = "--limit";

  // act
  const parseNames = parseFlagNames("search");

  // assert
  assert.strictEqual(LIMIT_FLAG, expectedLimitFlag);
  assert.ok(parseNames.has(LIMIT_FLAG));
});

for (const { argument, isConfig } of [
  { argument: "--config", isConfig: true },
  { argument: "--config=mode=slow", isConfig: true },
  { argument: "--config mode=slow", isConfig: true },
  { argument: "--config\tmode=slow", isConfig: true },
  { argument: "--configure", isConfig: false },
  { argument: "--config-file=mode", isConfig: false },
  { argument: "mode=--config", isConfig: false },
  { argument: "config", isConfig: false },
]) {
  test(`D-PO3-03: isConfigFlag gives ${isConfig} for ${JSON.stringify(argument)}`, () => {
    // act
    const answer = isConfigFlag(argument);

    // assert
    assert.strictEqual(answer, isConfig);
  });
}

for (const { argument, holds } of [
  { argument: "--config mode=slow", holds: true },
  { argument: "demo@tools --config mode=slow", holds: true },
  { argument: "demo@tools\t--config=mode=slow", holds: true },
  { argument: "demo@tools\n--config", holds: true },
  { argument: "demo@tools--config mode=slow", holds: false },
  { argument: "./my --configs/dir", holds: false },
  { argument: "./my --config-files", holds: false },
  { argument: "./my files", holds: false },
]) {
  test(`D-PO1-09: holdsConfigFlag gives ${holds} for ${JSON.stringify(argument)}`, () => {
    // act
    const answer = holdsConfigFlag(argument);

    // assert
    assert.strictEqual(answer, holds);
  });
}

test("completionFlagEntries carries the description of a single-entry verb through to the candidate", () => {
  // arrange
  const expectedEntries = [
    { name: "--fetch", description: "Warm the plugin cache before showing info" },
  ];

  // act
  const completionEntries = completionFlagEntries("info");

  // assert
  assert.deepStrictEqual(completionEntries, expectedEntries);
});

test("completionFlagEntries offers the scope-target flag of a verb that declares only that flag", () => {
  // arrange
  const expectedEntries = [
    {
      name: SCOPE_TARGET_FLAG,
      description:
        "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)",
    },
  ];

  // act
  const completionEntries = completionFlagEntries("enable");
  const parseNames = parseFlagNames("enable");

  // assert
  assert.deepStrictEqual(completionEntries, expectedEntries);
  assert.deepStrictEqual(parseNames, new Set([SCOPE_TARGET_FLAG]));
});

test("completionFlagEntries offers the uninstall preservation and prune flags ahead of the scope target", () => {
  // arrange
  const expectedEntries = [
    { name: "--keep-data", description: "Preserve the plugin's persistent data directory" },
    {
      name: "--prune",
      description: "Also remove dependency-installed plugins no remaining plugin needs",
    },
    {
      name: SCOPE_TARGET_FLAG,
      description:
        "Write to the local config (claude-plugins.local.json), not the base config (claude-plugins.json)",
    },
  ];

  // act
  const completionEntries = completionFlagEntries("uninstall");
  const parseNames = parseFlagNames("uninstall");

  // assert
  assert.deepStrictEqual(completionEntries, expectedEntries);
  assert.deepStrictEqual(parseNames, new Set(["--keep-data", "--prune", SCOPE_TARGET_FLAG]));
});

test("a verb that declares no flags yields an empty result from every derivation", () => {
  // arrange
  const verb = "fetch";

  // act
  const completionEntries = completionFlagEntries(verb);
  const parseNames = parseFlagNames(verb);
  const passThroughNames = passThroughFlagNames(verb);

  // assert
  assert.deepStrictEqual(completionEntries, []);
  assert.deepStrictEqual(parseNames, new Set<string>());
  assert.deepStrictEqual(passThroughNames, []);
});

test("parseFlagNames returns a fresh set, so a caller's deletion does not reach a later call", () => {
  // arrange
  const parseNames = parseFlagNames("info");

  // act
  parseNames.delete("--fetch");
  const laterParseNames = parseFlagNames("info");

  // assert
  assert.deepStrictEqual(parseNames, new Set<string>());
  assert.deepStrictEqual(laterParseNames, new Set(["--fetch"]));
});

test("passThroughFlagNames leaves nothing for a verb whose only parse-accepted flag is the scope target", () => {
  // arrange
  const expectedPassThroughNames: string[] = [];

  // act
  const passThroughNames = passThroughFlagNames("enable");
  const parseNames = parseFlagNames("enable");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
  assert.deepStrictEqual(parseNames, new Set([SCOPE_TARGET_FLAG]));
});

test("passThroughFlagNames drops the scope target and keeps the uninstall preservation and prune flags", () => {
  // arrange
  const expectedPassThroughNames = ["--keep-data", "--prune"];

  // act
  const passThroughNames = passThroughFlagNames("uninstall");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
});

test("the standalone prune preview flag is the sole consumed prune flag", () => {
  // arrange
  const expectedPassThroughNames = [DRY_RUN_FLAG];

  // act
  const passThroughNames = passThroughFlagNames("prune");
  const parseNames = parseFlagNames("prune");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
  assert.deepStrictEqual(parseNames, new Set([DRY_RUN_FLAG]));
});

test("WR-01 / D-05-10: KEEP_DATA_FLAG and PRUNE_FLAG are the very names uninstall passes through to its handler", () => {
  // arrange
  const expectedPassThroughNames = [KEEP_DATA_FLAG, PRUNE_FLAG];

  // act
  const passThroughNames = passThroughFlagNames("uninstall");
  const parseNames = parseFlagNames("uninstall");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
  assert.deepStrictEqual(parseNames, new Set([KEEP_DATA_FLAG, PRUNE_FLAG, SCOPE_TARGET_FLAG]));
});

test("D-RG17-17: KEEP_DATA_FLAG is the one name reinstall passes through to its handler", () => {
  // arrange
  const expectedPassThroughNames = [KEEP_DATA_FLAG];

  // act
  const passThroughNames = passThroughFlagNames("reinstall");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
});

test("WR-01 / D-NBC-01: RESET_KEEP_DATA_FLAG is the one name reset passes through and completes with reset's wording", () => {
  // arrange
  const expectedPassThroughNames = [RESET_KEEP_DATA_FLAG];
  const expectedEntries = [
    {
      name: RESET_KEEP_DATA_FLAG,
      description: "Keep the scope's plugin data; data/_shared is always kept",
    },
  ];

  // act
  const passThroughNames = passThroughFlagNames("reset");
  const entries = completionFlagEntries("reset");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
  assert.deepStrictEqual(entries, expectedEntries);
});

test("D-PO3-03: install parses and offers CONFIG_FLAG, and passes it to no scanner that update shares", () => {
  // act
  const offered = completionFlagEntries("install").at(-1);
  const verbs = (["install", "update"] as const).map((verb) => ({
    verb,
    parses: parseFlagNames(verb).has("--config"),
    passes: passThroughFlagNames(verb).includes("--config"),
  }));

  // assert
  assert.strictEqual(CONFIG_FLAG, "--config");
  assert.deepStrictEqual(offered, {
    name: "--config",
    description: "Set an option of the plugin, KEY=VALUE",
  });
  assert.deepStrictEqual(verbs, [
    { verb: "install", parses: true, passes: false },
    { verb: "update", parses: false, passes: false },
  ]);
});

test("passThroughFlagNames keeps the remaining parse-accepted flags in catalog declaration order", () => {
  // arrange
  const expectedPassThroughNames = ["--map-model", "--partial"];

  // act
  const passThroughNames = passThroughFlagNames("install");

  // assert
  assert.deepStrictEqual(passThroughNames, expectedPassThroughNames);
});

for (const verb of EXPECTED_CATALOG_VERBS) {
  test(`isCatalogVerb accepts the catalog key "${verb}"`, () => {
    // arrange
    const expectedRecognition = true;

    // act
    const recognized = isCatalogVerb(verb);

    // assert
    assert.strictEqual(recognized, expectedRecognition);
  });
}

for (const { candidate, situation } of [
  { candidate: "marketplace", situation: "a command word the catalog does not index" },
  { candidate: "toString", situation: "an inherited prototype method name" },
  { candidate: "constructor", situation: "an inherited prototype property name" },
]) {
  test(`isCatalogVerb rejects "${candidate}", ${situation}`, () => {
    // arrange
    const expectedRecognition = false;

    // act
    const recognized = isCatalogVerb(candidate);

    // assert
    assert.strictEqual(recognized, expectedRecognition);
  });
}

// A new catalog type member must join this independently written inventory.
void (true satisfies [Exclude<CatalogVerb, (typeof EXPECTED_CATALOG_VERBS)[number]>] extends [never]
  ? true
  : false);
