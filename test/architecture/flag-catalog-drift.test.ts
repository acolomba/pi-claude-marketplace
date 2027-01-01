// test/architecture/flag-catalog-drift.test.ts
//
// Exact-set drift guard for the per-verb CLI flag catalog
// (edge/flag-catalog.ts). The completion candidate list and the
// list/info/install/update parse gates derive from the catalog BY
// CONSTRUCTION; this guard closes the remaining gaps so the catalog's SSOT
// claim holds for every verb.
//
// Four reconciliations:
//
//   (a) Completion consistency: the labels emitted by `getArgumentCompletions`
//       for `<verb> -` -- every catalog verb (from the independent
//       EXPECTED_CATALOG_VERBS inventory, so a new verb cannot be silently
//       omitted) plus the `ls` alias -- with the global `--scope` excluded,
//       MUST equal the catalog's complete=true names for that verb (exact
//       set, sorted).
//
//   (b) Handler-accepted consistency: the catalog list parse-set MUST carry
//       `--remote` (RSTA-07), and the info parse-set MUST carry `--fetch`
//       (FTCH-03).
//
//   (c) Exact per-verb parse-set pin: verbs whose handlers hard-reject unknown
//       long flags inline instead of consuming the catalog
//       (enable/disable accept only `--local`;
//       fetch/pending/apply/import/bootstrap accept no extra flags) are pinned to
//       the exact sets their handlers accept. install/update/uninstall DO
//       consume the catalog for their long-flag gates, but install/update still
//       name `--partial` literally where they map it to an option field
//       (partial in edge/handlers/plugin/shared.ts), so the pin makes a
//       catalog rename or addition fail here first. Uninstall maps `keepData`
//       and `prune` off the exported `KEEP_DATA_FLAG` and `PRUNE_FLAG` constants
//       instead (WR-01), which the compiler covers; the pin still holds its
//       per-verb set. Each pin row is kept in canonical sorted order; only the
//       catalog side is sorted, so reordering a literal row also fails the
//       equality.
//
//   (d) Help-text consistency: `topLevelUsage` (edge/router.ts) builds the block
//       printed for `help` and for an unrecognized subcommand. The guard reads
//       the form of a host that takes later commands, which lists every verb,
//       `reload` included (RELOADCMD-D1).
//       It documents per-verb extra flags, so it is a flag-documenting surface
//       and can drift from the catalog -- nothing in (a)-(c) reads it. Each
//       verb's complete=true names are partitioned here into the ones its usage
//       line documents and the ones it deliberately omits, one case per verb, so
//       a new flag cannot reach users without a conscious decision about its
//       help text, and a documented flag that leaves the catalog fails here.
//
// Closed-set tripwire: adding a flag to any verb requires updating
// edge/flag-catalog.ts, the handler wiring, and the pin table in the SAME
// change (mirrors the deliberate-bump discipline in
// notify-closed-set-locks.test.ts). RSTA-07 / FTCH-03 / LIST-01 /
// LIST-02 / AG-7 / DATA-01 are the requirements this catalog serves.

import assert from "node:assert/strict";
import test from "node:test";

import {
  commandHelp,
  commands,
} from "../../extensions/pi-claude-marketplace/edge/browser/command-help.ts";
import { getArgumentCompletions } from "../../extensions/pi-claude-marketplace/edge/completions/provider.ts";
import {
  isCatalogVerb,
  completionFlagEntries,
  parseFlagNames,
} from "../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import {
  MARKETPLACE_SUBCOMMANDS,
  MARKETPLACE_USAGE,
  TOP_LEVEL_SUBCOMMANDS,
  topLevelUsage,
} from "../../extensions/pi-claude-marketplace/edge/router.ts";
import { createCompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

import type { LocationsResolver } from "../../extensions/pi-claude-marketplace/edge/completions/data.ts";
import type { CatalogVerb } from "../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import type { MarketplaceStateRecordLike } from "../../extensions/pi-claude-marketplace/orchestrators/edge-deps.ts";

// The flag-completion branch never consults the resolver (it returns before any
// state/manifest load), and `configure`, which has no flag, matches nothing in an
// empty one (D-PO3-07), so an empty stub resolver is sufficient.
const EMPTY_RESOLVER: LocationsResolver = {
  loadStateForScope(): Promise<{ marketplaces: Record<string, MarketplaceStateRecordLike> }> {
    return Promise.resolve({ marketplaces: {} });
  },
  pluginRows(): Promise<readonly never[]> {
    return Promise.resolve([]);
  },
  configurableOptions(): Promise<ReadonlyMap<string, readonly string[]>> {
    return Promise.resolve(new Map());
  },
};

// Every independently declared catalog verb (the router inventory check below
// detects any reachable command omitted here). The completion heads below add
// the `ls` aliases, which map to a catalog key: the head is what the user
// types, the key is what governs its per-verb flags.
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

const COMPLETION_HEADS: { head: string; verb: CatalogVerb }[] = [
  ...EXPECTED_CATALOG_VERBS.map((verb) => ({ head: verb, verb })),
  { head: "ls", verb: "list" },
  { head: "config", verb: "configure" },
  { head: "marketplace ls", verb: "marketplace list" },
  { head: "marketplace rm", verb: "marketplace remove" },
  // D-PL5-11: `market` completes exactly as `marketplace`.
  { head: "market help", verb: "marketplace help" },
  { head: "market add", verb: "marketplace add" },
  { head: "market remove", verb: "marketplace remove" },
  { head: "market rm", verb: "marketplace remove" },
  { head: "market info", verb: "marketplace info" },
  { head: "market list", verb: "marketplace list" },
  { head: "market ls", verb: "marketplace list" },
  { head: "market update", verb: "marketplace update" },
  { head: "market autoupdate", verb: "marketplace autoupdate" },
  { head: "market noautoupdate", verb: "marketplace noautoupdate" },
];

function sorted(values: Iterable<string>): string[] {
  return [...values].sort();
}

for (const { head, verb } of COMPLETION_HEADS) {
  test(`catalog vs completion: "${head}" emitted labels equal the ${verb} complete-set (scope excluded)`, async () => {
    // arrange
    const completionCache = createCompletionCache();
    const expectedLabels = sorted(completionFlagEntries(verb).map((entry) => entry.name));

    // act
    const items = await getArgumentCompletions(`${head} -`, EMPTY_RESOLVER, completionCache);

    const referenceFlags = commandHelp(verb)
      .filter((line) => line.startsWith("--"))
      .map((line) => line.replace(/ .*/u, ""));

    // assert
    assert.ok(items !== null, `expected flag completions for "${head} -"`);
    assert.deepStrictEqual(
      sorted(items.map((item) => item.label)),
      referenceFlags.sort(),
      `Browser flags differ from completion for "${head}"`,
    );
    // The global `--scope` base flag is excluded from the emitted side.
    const emittedLabels = sorted(
      items.map((item) => item.label).filter((label) => label !== "--scope"),
    );
    assert.deepStrictEqual(
      emittedLabels,
      expectedLabels,
      `Flag drift for "${head}": completion labels ${JSON.stringify(emittedLabels)} != catalog complete-set ${JSON.stringify(expectedLabels)}. Update edge/flag-catalog.ts in the same change.`,
    );
  });
}

test("catalog vs handler: RSTA-07 list carries --remote; FTCH-03 info carries --fetch", () => {
  // act
  const listFlags = parseFlagNames("list");
  const infoFlags = parseFlagNames("info");

  // assert
  assert.ok(listFlags.has("--remote"), "RSTA-07: list parse-set must include --remote");
  assert.ok(infoFlags.has("--fetch"), "FTCH-03: info parse-set must include --fetch");
});

// Reconciliation (c): the exact flags each handler accepts today. The
// `Record<CatalogVerb, ...>` shape makes a new catalog verb a compile error
// here until its row is added.
const HANDLER_ACCEPTED_PARSE_SETS: Record<CatalogVerb, readonly string[]> = {
  install: ["--config", "--local", "--map-model", "--marketplace", "--partial"],
  update: ["--local", "--map-model", "--partial"],
  list: [
    "--available",
    "--data-size",
    "--disabled",
    "--enabled",
    "--installed",
    "--json",
    "--partial",
    "--remote",
    "--unavailable",
  ],
  info: ["--fetch"],
  search: ["--available", "--installed", "--limit", "--partial", "--remote", "--unavailable"],
  uninstall: ["--keep-data", "--local", "--prune"],
  prune: ["--dry-run"],
  reinstall: ["--keep-data", "--local"],
  fetch: [],
  enable: ["--local"],
  disable: ["--all", "--local"],
  configure: [],
  pending: [],
  apply: [],
  reset: ["--keep-data"],
  autoapply: ["--local"],
  import: [],
  bootstrap: [],
  // The documentation/navigation verbs parse no flag of their own, and
  // completions/provider.ts keeps the global `--scope` off them too. `reload`
  // takes no argument either (RELOADCMD-D1).
  browse: [],
  manage: [],
  errors: [],
  reload: [],
  help: [],
  "marketplace help": [],
  "marketplace add": ["--local", "--sparse"],
  "marketplace remove": ["--local"],
  "marketplace info": [],
  "marketplace list": [],
  "marketplace update": [],
  "marketplace autoupdate": ["--local"],
  "marketplace noautoupdate": ["--local"],
};

for (const verb of EXPECTED_CATALOG_VERBS) {
  test(`catalog parse flags for ${verb} match the independent handler contract`, () => {
    // arrange
    const expected = HANDLER_ACCEPTED_PARSE_SETS[verb];

    // act
    const accepted = parseFlagNames(verb);

    // assert
    assert.deepStrictEqual(sorted(accepted), expected);
  });
}

test("catalog and alias completions cover the complete router inventory", () => {
  // arrange
  const routerHeads = [
    ...TOP_LEVEL_SUBCOMMANDS.filter((verb) => verb !== "marketplace" && verb !== "market"),
    ...MARKETPLACE_SUBCOMMANDS.map((verb) => `marketplace ${verb}`),
    ...MARKETPLACE_SUBCOMMANDS.map((verb) => `market ${verb}`),
  ];

  // act
  const catalogHeads = COMPLETION_HEADS.map(({ head }) => head);
  const references = sorted(commands);

  // assert
  assert.deepStrictEqual(sorted(catalogHeads), sorted(routerHeads));
  assert.deepStrictEqual(references, sorted(EXPECTED_CATALOG_VERBS));
  assert.deepStrictEqual(
    sorted(Object.keys(HANDLER_ACCEPTED_PARSE_SETS)),
    sorted(EXPECTED_CATALOG_VERBS),
  );
  assert.deepStrictEqual(
    EXPECTED_CATALOG_VERBS.map((verb) => isCatalogVerb(verb)),
    Array.from({ length: EXPECTED_CATALOG_VERBS.length }, () => true),
  );
});

// Reconciliation (d): how the top-level help block treats each verb's
// completable flags. `documented` names must appear in that verb's usage line;
// `omitted` names must NOT. The union must be the verb's complete-set exactly,
// which is what makes a newly-catalogued flag a red test until someone decides
// whether the help block should carry it.
//
// WR-02: the `omitted` rows record today's help block. Uninstall documents every
// one of its extra flags (FLAG-01: `--keep-data`, `--local`, `--prune`) because
// tab completion and a usage error are the only other routes an operator has
// to them; the remaining rows stay as the block has them. The marketplace
// lines are built from the same signatures as each verb's own usage line, so
// they document every flag the verb accepts.
const TOP_LEVEL_USAGE_FLAGS: Record<
  CatalogVerb,
  { readonly documented: readonly string[]; readonly omitted: readonly string[] }
> = {
  install: {
    documented: ["--marketplace"],
    omitted: ["--config", "--local", "--map-model", "--partial"],
  },
  update: { documented: [], omitted: ["--local", "--map-model", "--partial"] },
  list: {
    documented: [],
    omitted: [
      "--available",
      "--data-size",
      "--disabled",
      "--enabled",
      "--installed",
      "--json",
      "--partial",
      "--remote",
      "--unavailable",
    ],
  },
  info: { documented: [], omitted: ["--fetch"] },
  search: {
    documented: [],
    omitted: ["--available", "--installed", "--limit", "--partial", "--remote", "--unavailable"],
  },
  uninstall: { documented: ["--keep-data", "--local", "--prune"], omitted: [] },
  prune: { documented: ["--dry-run"], omitted: [] },
  reinstall: { documented: ["--keep-data"], omitted: ["--local"] },
  fetch: { documented: [], omitted: [] },
  enable: { documented: ["--local"], omitted: [] },
  disable: { documented: ["--local", "--all"], omitted: [] },
  configure: { documented: [], omitted: [] },
  pending: { documented: [], omitted: [] },
  apply: { documented: [], omitted: [] },
  reset: { documented: ["--keep-data"], omitted: [] },
  autoapply: { documented: ["--local"], omitted: [] },
  import: { documented: [], omitted: [] },
  bootstrap: { documented: [], omitted: [] },
  browse: { documented: [], omitted: [] },
  manage: { documented: [], omitted: [] },
  errors: { documented: [], omitted: [] },
  reload: { documented: [], omitted: [] },
  help: { documented: [], omitted: [] },
  "marketplace help": { documented: [], omitted: [] },
  "marketplace add": { documented: ["--local", "--sparse"], omitted: [] },
  "marketplace remove": { documented: ["--local"], omitted: [] },
  "marketplace info": { documented: [], omitted: [] },
  "marketplace list": { documented: [], omitted: [] },
  "marketplace update": { documented: [], omitted: [] },
  "marketplace autoupdate": { documented: ["--local"], omitted: [] },
  "marketplace noautoupdate": { documented: ["--local"], omitted: [] },
};

/**
 * The one usage line that describes `verb` -- the indented entry whose first
 * token is the verb itself. A top-level verb reads `topLevelUsage`; a
 * `marketplace <sub>` verb reads `MARKETPLACE_USAGE` by its sub-verb, except
 * `marketplace help`, which that block does not list and which `topLevelUsage`
 * documents on its `help [marketplace|search]` line. The header lines describe no
 * catalog verb, so none can match.
 */
function usageLineFor(verb: CatalogVerb): string {
  const [block, head] =
    verb.startsWith("marketplace ") && verb !== "marketplace help"
      ? [MARKETPLACE_USAGE, verb.slice("marketplace ".length)]
      : [topLevelUsage({ hasUI: true }), verb === "marketplace help" ? "help" : verb];
  const lines = block
    .split("\n")
    .filter((line) => line === `  ${head}` || line.startsWith(`  ${head} `));
  assert.equal(lines.length, 1, `the usage block must hold exactly one "${verb}" line.`);
  return lines[0] ?? "";
}

for (const verb of EXPECTED_CATALOG_VERBS) {
  test(`catalog vs help text: every completable "${verb}" flag is documented or deliberately omitted`, () => {
    // arrange
    const { documented, omitted } = TOP_LEVEL_USAGE_FLAGS[verb];

    // act
    const catalogComplete = completionFlagEntries(verb).map((entry) => entry.name);
    const usageLine = usageLineFor(verb);

    // assert
    assert.deepEqual(
      sorted([...documented, ...omitted]),
      sorted(catalogComplete),
      `Help-text drift for "${verb}": every completable flag must be listed as documented or omitted. Decide which the new flag is, in the same change.`,
    );
    const flagSyntax = new Map([
      ["--all", "| --all"],
      ["--sparse", "[--sparse <paths...>]"],
      ["--marketplace", "[--marketplace <source>]"],
    ]);
    for (const flag of documented) {
      assert.ok(
        usageLine.includes(flagSyntax.get(flag) ?? `[${flag}]`),
        `The top-level usage's "${verb}" line must document ${flag}: ${usageLine}`,
      );
    }

    for (const flag of omitted) {
      assert.ok(
        !usageLine.includes(flag),
        `The top-level usage's "${verb}" line documents ${flag}, which this pin calls omitted: ${usageLine}`,
      );
    }
  });
}
