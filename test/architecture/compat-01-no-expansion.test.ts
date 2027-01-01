/**
 * test/architecture/compat-01-no-expansion.test.ts -- the COMPAT-01
 * no-expansion contract gate.
 *
 * COMPAT-01 promises that the manifest-independent lifecycle work introduced NO
 * manifest snapshot, NO orphan field on the persisted record, NO state-schema
 * migration, NO status token, NO reason token, NO glyph, and NO new network
 * path. This one file holds every structural clause of that promise except the
 * network one, which ESLint enforces (see the Network paragraph below).
 *
 * Clause by clause:
 *
 *   Closed sets (COMPAT-01 / D-98-08) -- `Reason`, `StatusToken`,
 *   `PluginStatus`, and `MarketplaceStatus` each equal a hand-written literal
 *   member list, in the vocabulary's own declared order. ENUMERATION equality,
 *   not a count: a count pin catches a member ADDED, but not a member renamed or
 *   swapped for another. Adding, removing, or renaming any member fails here and
 *   forces a deliberate amendment. Each set is stated twice, because the two
 *   halves see different things: the order comes from the declaration read as
 *   data, and the membership from a bidirectional proof against the union the
 *   renderer is actually written against.
 *
 *   Glyphs (COMPAT-01) -- each of the seven glyphs equals its exact code point,
 *   written as an escape so the pin states the code point rather than relying on
 *   the reader to identify a character by eye. Five are exported and pinned
 *   directly; the two that are module-private are pinned through the three rows
 *   that carry them -- their own row renderer each, plus the `info` plugin row,
 *   which reaches both through `pluginInfoStatusGlyph`. There is no COLLECTION
 *   of glyphs, so an EIGHTH glyph cannot be
 *   caught by comparing a tuple; the notification grammar owner's
 *   declaration count is the only way to catch one, and it is one of the two
 *   clauses here that scan source.
 *
 *   Persistence (COMPAT-01) -- the persisted install record's key set is exactly
 *   its pinned eleven fields, and neither a manifest-snapshot-shaped key nor an
 *   orphan-shaped key appears. The public state's version type admits exactly
 *   the three versions the record has had, and the frozen default state
 *   declares the current one. A key joins the record only by one of the two
 *   sanctioned routes (optional with no bump, or required with a bump and a
 *   pre-validation fill, per D-04-03), and a version joins the union only with
 *   such a fill behind it; either lands here deliberately.
 *
 *   Network (COMPAT-01) -- not asserted here. BLOCK F in `eslint.config.js`
 *   lints both info surfaces, with every other network-free module, for git
 *   surface.
 *
 * Rationale -- reading source through the filesystem API (D-98-10):
 *   The two scanning clauses read their targets with `readFile(..., "utf8")`
 *   through the shared helper, never through a `grep`-style subprocess. A
 *   subprocess line tool that classifies a file as binary reports nothing and
 *   exits cleanly, which would green the clause on a file it never inspected.
 *   This guard is general rather than tied to any single file: the plugin
 *   info orchestrator's hook-dedup separator is written
 *   as a `\u0000` ESCAPE with an inline comment saying why, so that file is
 *   ordinary text, and a line tool would read it fine. The RULE stands
 *   regardless -- it is about what a scanner can silently skip, not about one
 *   file -- and it is recorded here so the point is not re-litigated.
 *
 * MUST NOT be added to this file:
 *   - Length pins for the four closed sets. `notify-closed-set-locks.test.ts`
 *     owns those; duplicating them here creates two places to bump.
 *   - Any expected member list DERIVED from the constant under test. A derived
 *     list makes the assertion a tautology that can never fail, which is worse
 *     than no gate: it reports assurance it does not provide.
 *   - Any filesystem write, any subprocess spawn, or any mutation of
 *     process-global state such as the working directory or the environment.
 *     The gate must be safe to run concurrently with every other suite, and
 *     each of those surfaces is negative-grepped in the acceptance criteria --
 *     so this paragraph names them descriptively rather than by their API
 *     spelling, which would defeat the grep it exists to explain.
 *   - An import of any `*.test.ts` module. Under `node:test`, importing a module
 *     that registers cases at its top level runs those cases a second time and
 *     misreports the count.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { DEFAULT_STATE } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  composePluginLines,
  renderPluginInfo,
} from "../../extensions/pi-claude-marketplace/shared/notification-grammar.ts";

import { COMPAT_NO_EXPANSION_TARGETS, SCOPE_FENCE_TARGETS } from "./gate-targets.ts";
import { REPO_ROOT, stripComments } from "./source-scan.ts";

import type { LedgerDegradationSignals } from "../../extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts";
import type { InstallPluginOutcome } from "../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type {
  MarketplaceStatus,
  PluginInfoMessage,
  PluginStatus,
  Reason,
  StatusToken,
} from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

/**
 * The two files this gate reads as data, taken from the registry (D-07-05) so
 * the paths are named once for every gate rather than once per gate. The tuple
 * order is the group's own: grammar owner first, then the catalog it must not
 * outgrow.
 */
const NOTIFICATION_GRAMMAR_REL = COMPAT_NO_EXPANSION_TARGETS[0];
const OUTPUT_CATALOG_REL = COMPAT_NO_EXPANSION_TARGETS[1];

/**
 * The vocabulary owner the closed-set clauses read as data.
 *
 * D-07-05: the annotation is the membership check -- the literal has to be a
 * member of a registry group or it stops compiling, so this reference cannot
 * drift away from the registry even though the group it belongs to was declared
 * for the scope fence.
 */
const NOTIFICATION_TYPES_REL: (typeof SCOPE_FENCE_TARGETS)[number] =
  "extensions/pi-claude-marketplace/shared/notification-types.ts";

/**
 * The two glyphs whose constants are module-private, written as escapes for the
 * reason the code-point clause gives. Each has two public carriers -- its own
 * row renderer, and the `info` plugin row via `pluginInfoStatusGlyph` -- and the
 * row clause below pins the exact bytes all three emit.
 */
const REMOTE_GLYPH = "\u25CC";
const PARTIALLY_AVAILABLE_GLYPH = "\u2296";

/**
 * The members one closed vocabulary declares, in declaration order.
 *
 * A union carries membership and not order, so the declaration is the only place
 * the ORDER exists. Reading the owner as data is what keeps the order clause
 * below a real assertion rather than a claim about something no caller can
 * obtain.
 *
 * Anchored on the `export type <NAME> =` ... `;` declaration so a mention of the
 * name anywhere else in the module cannot be mistaken for it, and both anchors
 * are asserted present so a renamed or reshaped declaration fails here instead
 * of yielding an empty list that would compare equal to nothing.
 */
function declaredVocabulary(src: string, name: string): readonly string[] {
  const opening = `export type ${name} =`;
  const start = src.indexOf(opening);
  assert.notStrictEqual(
    start,
    -1,
    `COMPAT-01: ${NOTIFICATION_TYPES_REL} declares no ${name} vocabulary, so this clause inspected nothing.`,
  );

  const end = src.indexOf(";", start);
  assert.notStrictEqual(
    end,
    -1,
    `COMPAT-01: the ${name} declaration in ${NOTIFICATION_TYPES_REL} is unterminated, so its members could not be read.`,
  );

  return [...src.slice(start + opening.length, end).matchAll(/"([^"]*)"/g)].map(
    (match) => match[1] ?? "",
  );
}

/** Read the vocabulary owner once per clause, comments stripped. */
async function readVocabulary(name: string): Promise<readonly string[]> {
  return declaredVocabulary(await readStrippedSource(NOTIFICATION_TYPES_REL), name);
}

/** WR-07: every glyph declaration in a module, global so `match` counts them all. */
const GLYPH_DECLARATIONS = /\bconst ICON_[A-Z_]+\b/g;

async function readStrippedSource(rel: string): Promise<string> {
  return stripComments(await readFile(path.join(REPO_ROOT, rel), "utf8"));
}

/**
 * The four closed vocabularies, hand-written here, in the tuple's own declared
 * order. Independent literals: nothing below derives them from the owner, which
 * is what lets both the declaration scan and the union proof compare against
 * them and mean something.
 */
const EXPECTED_REASONS = [
  "up-to-date",
  "not found",
  "already installed",
  "not installed",
  "not in manifest",
  "invalid manifest",
  "no longer installable",
  "unsupported source",
  "unsupported component",
  "unsupported hooks",
  "lsp",
  "requires pi-subagents",
  "requires pi-mcp-adapter",
  "rollback partial",
  "unreadable",
  "unparseable",
  "unreadable manifest",
  "source mismatch",
  "plugins remain",
  "concurrently uninstalled",
  "concurrently updated",
  "stale clone",
  "duplicate name",
  "lock held",
  "already autoupdate",
  "already no autoupdate",
  "already enabled",
  "already disabled",
  "permission denied",
  "source missing",
  "network unreachable",
  "marketplace not added",
  "marketplace not added to user scope",
  "marketplace not added to project scope",
  "orphan rewake",
  "authentication required",
  "dangling reference",
  "malformed mcp",
  "malformed skill",
  "malformed command",
  "installs disabled",
  "marketplace in user scope",
  "marketplace in project scope",
  // DATA-01 / WR-06: uninstall's data-disposition marker, appended at the
  // tail with its catalog row, its renderer arm and its fixture.
  "data kept",
  // RESV-03: no release tag of the dependency's source falls inside the
  // effective constraint.
  "no matching version",
  // RESV-03 / RESV-05: the effective constraint cannot be satisfied, either by
  // the declarations against each other or by the copy already on disk.
  "version conflict",
  // RESV-03: the declared constraints pass one of the two combination caps.
  "constraint too complex",
  // RESV-03: a declared constraint is not a readable version range.
  "invalid version constraint",
  // RESV-02 / D-03-08: the dependency's marketplace is not added in the target
  // scope. A CONTENT reason -- its subject is the dependency row, not the
  // standalone marketplace row the three structural markers above belong to.
  "dependency marketplace not added",
  // RESV-04: the dependency graph closes on itself.
  "dependency cycle",
  // RESV-06: the requesting plugin's own row, when a dependency is what failed.
  "dependency failed",
  // D-04-07: a recorded dependency the user then installed by name. The
  // record's provenance changed and nothing was materialized, so it rides an
  // `installed` row beside `already installed`.
  "dependency promoted",
  // D-05-11: uninstall's prune marker -- a dependency record nothing
  // installed declared any more, swept out by `--prune` after the named
  // plugin. It rides an ordinary `uninstalled` row.
  "dependency pruned",
  "dependency unsatisfied",
  "dependency version unsatisfied",
  // D-06-06: uninstall's consequence marker for a removal that went through
  // while other installed plugins still declared the target. It rides the
  // success row; the dependents ride the cause line, never the token.
  "dependents unsatisfied",
  // TAGS-02 / D-07-03: no marketplace tag satisfied a path-source
  // dependency's constraint, so the marketplace's current copy installed
  // instead of failing. Rides an `installed` row -- the install succeeded --
  // and is neither idempotent nor a failure reason.
  "dependency current copy",
  // D-08-02: install's already-installed arm and enable's own cascade
  // member row turn on an already-installed, disabled dependency through
  // its record. It rides an `installed` row -- the state changed and
  // nothing was refused, so `already installed` alone cannot carry it.
  "dependency enabled",
  // EDEP-02: disable's refusal marker for an installed and ENABLED plugin
  // in the same scope that still declares the target. It rides a `failed`
  // row -- the command was NOT carried out, unlike its `dependents
  // unsatisfied` neighbour, whose subject is a removal that went through.
  "dependents remain",
  // MISS-01 / D-09-09: the reload dependency-install step's marker for a
  // missing declared dependency it materialized. It rides an `installed`
  // row alone -- an undeclared plugin appearing with no stated reason is
  // the row a user cannot explain, and it is neither idempotent nor a
  // failure reason.
  "dependency installed",
  // UPDT-02 / D-10-09: the update-preflight constraint gate's marker for a
  // plugin held to versions its installed dependents jointly admit.
  "dependents constrain",
  "cross-marketplace",
  "stale workflow command",
  "requires pi-dynamic-workflows",
  "components now supported",
  // ANAME-07: a server needs a Claude Code MCP feature pi-mcp-adapter lacks.
  "unsupported mcp",
  // FIX-03: a declaration in the base layer would name a marketplace only the local
  // config declares.
  "marketplace in local layer only",
  // LAYER-02: a `--local` command names a marketplace only the base config declares.
  "marketplace in base layer only",
  // LAYER-04: a flagless plugin command names a plugin only the local layer declares.
  "plugin in local layer only",
  // LAYER-04: a `--local` plugin command names a plugin only the base layer declares.
  "plugin in base layer only",
  // LAYER-05: an install adds a declaration of a plugin the other layer installed.
  "already installed in base layer",
  "already installed in local layer",
  // LAYER-05: an uninstall keeps a plugin the other layer still declares.
  "still installed in base layer",
  "still installed in local layer",
  // LAYER-04: a flagless enable or disable the local layer overrides is refused.
  "disabled in local layer",
  "enabled in local layer",
  // UPD-11: an update's git host answered with an HTTP status other than 401/403.
  "network error",
  // IMP-06: import's skipped header for a marketplace already recorded with the same source.
  "already added",
  // D-MB-07: the MCP markers naming either implementation, or Pi's built-in MCP alone.
  "requires mcp",
  "requires builtin mcp",
  // D-SG-07: a git-source operation found no usable git on PATH.
  "git missing",
  // D-RG1-02: a hook whose type its event does not take in Claude Code.
  "hook type mismatch",
  // D-RG3-02 / D-RG9-03: a PostModelSwitch matcher that matches no Claude Code
  // model name, or a Notification matcher that cannot match idle_prompt.
  "hook matcher mismatch",
  // D-SI-02 / WISO-01: a project placement refused because the saved workflow folder is, or may
  // be, the user's.
  "workflow folder shared",
  // D-SI-02 / WISO-02: a placement refused because the target name holds a file this
  // installation does not own.
  "workflow name taken",
  // D-SI-02 / WISO-04: a removal kept a workflow file that the other scope also claims.
  "workflow kept",
  // D-CPL5-09
  "removed from marketplace",
  "renamed",
  // D-PO1-08: a saved option value, or in the result of configure a key or a value, that does not
  // fit the options of the plugin.
  "invalid options",
  "requires config",
] as const;

const EXPECTED_STATUS_TOKENS = [
  "installed",
  "updated",
  "reinstalled",
  "uninstalled",
  "added",
  "removed",
  "available",
  "unavailable",
  "upgradable",
  "skipped",
  "failed",
  "rollback failed",
  "manual recovery",
  "no marketplaces",
  "no plugins",
  "will install",
  "will uninstall",
  "will enable",
  "will disable",
  "will update",
  "will add",
  "will remove",
  "disabled",
  "partially-installed",
  "partially-upgradable",
  "partially-available",
  "remote",
  "configured",
] as const;

const EXPECTED_PLUGIN_STATUSES = [
  "installed",
  "updated",
  "reinstalled",
  "uninstalled",
  "available",
  "unavailable",
  "upgradable",
  "failed",
  "skipped",
  "manual recovery",
  "will install",
  "will uninstall",
  "will enable",
  "will disable",
  "will update",
  "disabled",
  "partially-installed",
  "partially-upgradable",
  "partially-available",
  "remote",
  "configured",
] as const;

const EXPECTED_MARKETPLACE_STATUSES = [
  "added",
  "removed",
  "updated",
  "failed",
  "autoupdate enabled",
  "autoupdate disabled",
  "skipped",
  "will add",
  "will remove",
] as const;

/**
 * WR-11: the ledger degradation signals the `installed` outcome arm actually
 * inherits, computed FROM the production type rather than by restating its
 * exclusion list. Both halves are live: widen the arm (drop an exclusion) or
 * widen the shared shape (add a signal) and this key set grows.
 */
type InstalledOutcome = Extract<InstallPluginOutcome, { status: "installed" }>;
type InstallSignalKey = keyof InstalledOutcome & keyof LedgerDegradationSignals;

test("COMPAT-01: the reason vocabulary holds exactly its inherited members, in order", async () => {
  // arrange
  const expected = [...EXPECTED_REASONS];

  // act
  const declaredReasons = await readVocabulary("Reason");

  // assert
  assert.deepStrictEqual(
    declaredReasons,
    expected,
    "COMPAT-01: no reason token may be renamed. The order is catalog-stable: a new token appends at the tail and arrives with its catalog row, renderer arm, and fixture in the same change. A token may be removed ONLY when its component kind moves from the unsupported set to the supported set, and only when the removal arrives with its catalog rows in the same change.",
  );
});

// The clause above states the declared order; this one states that the public
// union the renderer is written against holds exactly the same members. Both
// halves are needed: the scan cannot see a union that stopped deriving from the
// tuple, and the union cannot see order.
void (true satisfies IsExact<Reason, (typeof EXPECTED_REASONS)[number]>);

test("COMPAT-01: the status-token vocabulary holds exactly its inherited members, in order", async () => {
  // arrange
  const expected = [...EXPECTED_STATUS_TOKENS];

  // act
  const declaredStatusTokens = await readVocabulary("StatusToken");

  // assert
  assert.deepStrictEqual(
    declaredStatusTokens,
    expected,
    "COMPAT-01: no status token may be added, removed, or renamed. The four head-of-tuple state-change tokens drive the reload hint, so their positions are contractual.",
  );
});

void (true satisfies IsExact<StatusToken, (typeof EXPECTED_STATUS_TOKENS)[number]>);

test("COMPAT-01: the plugin-status vocabulary holds exactly its inherited members, in order", async () => {
  // arrange
  const expected = [...EXPECTED_PLUGIN_STATUSES];

  // act
  const declaredPluginStatuses = await readVocabulary("PluginStatus");

  // assert
  assert.deepStrictEqual(
    declaredPluginStatuses,
    expected,
    "COMPAT-01: no plugin status may be added, removed, or renamed. Row composers derive their status field from this tuple via Extract<PluginStatus, ...>.",
  );
});

void (true satisfies IsExact<PluginStatus, (typeof EXPECTED_PLUGIN_STATUSES)[number]>);

test("COMPAT-01: the marketplace-status vocabulary holds exactly its inherited members, in order", async () => {
  // arrange
  const expected = [...EXPECTED_MARKETPLACE_STATUSES];

  // act
  const declaredMarketplaceStatuses = await readVocabulary("MarketplaceStatus");

  // assert
  assert.deepStrictEqual(
    declaredMarketplaceStatuses,
    expected,
    "COMPAT-01: no marketplace status may be added, removed, or renamed.",
  );
});

void (true satisfies IsExact<MarketplaceStatus, (typeof EXPECTED_MARKETPLACE_STATUSES)[number]>);

test("COMPAT-01: every row glyph constant holds its inherited code point", () => {
  // arrange
  // Escapes rather than the characters themselves: the pin IS the code point,
  // and several of these render near-identically at a glance.
  const expected = {
    ICON_AVAILABLE: "\u25CB",
    ICON_DISABLED: "\u25CD",
    ICON_INSTALLED: "\u25CF",
    ICON_PARTIALLY_INSTALLED: "\u25C9",
    ICON_UNINSTALLABLE: "\u2298",
  };

  // act
  const glyphs = {
    ICON_AVAILABLE: firstRow(
      composePluginLines({ status: "available", name: "alpha", reasons: [] }, "user"),
    ).slice(2, 3),
    ICON_DISABLED: firstRow(
      composePluginLines(
        { status: "disabled", name: "alpha", reasons: [], severity: "info", needsReload: false },
        "user",
      ),
    ).slice(2, 3),
    ICON_INSTALLED: firstRow(
      composePluginLines(
        { status: "installed", name: "alpha", reasons: [], severity: "info", needsReload: false },
        "user",
      ),
    ).slice(2, 3),
    ICON_PARTIALLY_INSTALLED: firstRow(
      composePluginLines({ status: "partially-installed", name: "alpha", reasons: [] }, "user"),
    ).slice(2, 3),
    ICON_UNINSTALLABLE: firstRow(
      composePluginLines({ status: "unavailable", name: "alpha", reasons: [] }, "user"),
    ).slice(2, 3),
  };

  // assert
  assert.deepStrictEqual(glyphs, expected, "COMPAT-01: every row glyph keeps its named code point");
});

/** The first rendered row of a plugin, which the glyph clauses read the glyph from. */
function firstRow(rows: readonly string[]): string {
  const row = rows[0];
  assert.ok(row !== undefined, "COMPAT-01: the plugin rendered no row.");
  return row;
}

/** The unresolved `info` message one status renders, with no optional field set. */
function infoMessageFor(status: "remote" | "partially-available"): PluginInfoMessage {
  return {
    kind: "plugin-info",
    marketplaceName: "official",
    marketplaceScope: "user",
    marketplaceDetails: { autoupdate: false },
    plugin: { status, name: "alpha", componentsResolved: false },
  };
}

test("COMPAT-01: the two module-private glyphs reach the output on their own rows", () => {
  // arrange
  // `◌` and `⊖` are each carried by one dedicated row renderer, so the rendered
  // row IS the pin: the glyph is the row's first token, and the whole line is
  // stated so a glyph swap and a spacing change both fail here.
  const expected = [
    `${REMOTE_GLYPH} alpha v1.0.0 (remote)`,
    `${PARTIALLY_AVAILABLE_GLYPH} alpha v1.0.0 (partially-available) {lsp}`,
  ];

  // act
  const rows = [
    firstRow(
      composePluginLines(
        { status: "remote", name: "alpha", version: "1.0.0", reasons: [] },
        "user",
      ),
    ).slice(2),
    firstRow(
      composePluginLines(
        { status: "partially-available", name: "alpha", version: "1.0.0", reasons: ["lsp"] },
        "user",
      ),
    ).slice(2),
  ];

  // assert
  assert.deepStrictEqual(
    rows,
    expected,
    "COMPAT-01: the remote and partially-available rows keep their named code points and their spacing.",
  );
});

test("COMPAT-01: the two module-private glyphs reach the info row through their second carrier", () => {
  // arrange
  // `pluginInfoStatusGlyph` carries both glyphs to the `info` plugin row, so
  // the rows above are not the whole public contract. This pins that carrier in
  // its own right: an edit that gives the info arm its own literal leaves the
  // two row renderers green and fails here.
  const expected = [
    `  ${REMOTE_GLYPH} alpha (remote)`,
    `  ${PARTIALLY_AVAILABLE_GLYPH} alpha (partially-available)`,
  ];

  // act
  const infoRows = (["remote", "partially-available"] as const).map(
    (status) => renderPluginInfo(infoMessageFor(status)).split("\n")[1],
  );

  // assert
  assert.deepStrictEqual(
    infoRows,
    expected,
    "COMPAT-01: the info plugin row keeps the named code points of the two module-private glyphs.",
  );
});

test("COMPAT-01: the catalog names each glyph the way the code-point pins above name it", async () => {
  // arrange
  // WR-08: the catalog called `◉` "bullseye" (BULLSEYE is U+25CE, a character
  // the codebase does not use) and gave `◉`'s real name, fisheye, to `◍` two
  // rows below -- while the pins above named both correctly. A reader
  // reconciling the two documents had no way to tell which was wrong. The
  // catalog keeps its descriptive register; what is pinned is the pairing.
  const expected: ReadonlyArray<readonly [string, string]> = [
    ["●", "filled circle"],
    ["○", "empty circle"],
    ["⊘", "prohibited symbol"],
    [PARTIALLY_AVAILABLE_GLYPH, "circled minus"],
    ["◉", "fisheye"],
    [REMOTE_GLYPH, "dotted circle"],
    ["◍", "circle with vertical fill"],
  ];

  // act
  const catalog = await readFile(path.join(REPO_ROOT, OUTPUT_CATALOG_REL), "utf8");
  const mismatches = expected
    .filter(([glyph, name]) => !catalog.includes(`- \`${glyph}\` -- ${name}`))
    .map(([glyph, name]) => `${glyph} is not named "${name}" in the catalog's Glyphs section`);

  // assert
  assert.deepStrictEqual(
    mismatches,
    [],
    "COMPAT-01: the catalog's glyph names must agree with the code-point pins. Renaming one is a documentation change that belongs in the same commit as the pin it describes.",
  );
});

test("COMPAT-01: the notification grammar owner declares no eighth glyph", async () => {
  // arrange
  // An eighth glyph cannot be caught by comparing runtime constants, because the
  // glyphs are seven separate declarations with no collection to compare
  // against, and two of them are module-private.
  //
  // The pattern counts the DECLARATION regardless of visibility, so a private
  // eighth glyph is caught exactly like an exported one -- which is what keeps
  // the vocabulary closed at seven rather than closed at "seven exports".
  //
  // WR-07: the pattern anchors on the declaration, not on the spelling that
  // follows the name. Requiring ` = ` immediately after the name and a line
  // start would let an eighth glyph written
  // `const ICON_EIGHTH: string = "..."` -- or pushed off the line start
  // by comment stripping -- slip past the one clause this file calls
  // load-bearing.
  const expectedCount = 7;

  // act
  const declarations = (await readStrippedSource(NOTIFICATION_GRAMMAR_REL)).match(
    GLYPH_DECLARATIONS,
  );

  // assert
  assert.ok(
    COMPAT_NO_EXPANSION_TARGETS.length > 0,
    "D-07-03: an empty target group leaves this clause and the catalog clause reading nothing and reporting success over zero files.",
  );
  assert.strictEqual(
    declarations?.length,
    expectedCount,
    "COMPAT-01: the glyph vocabulary is closed at seven. A new glyph is a rendered-vocabulary expansion and needs its catalog row and renderer arm in the same change.",
  );
});

type IsExact<Actual, Expected> = [Actual] extends [Expected]
  ? [Expected] extends [Actual]
    ? true
    : false
  : false;

// The pinned key set of the persisted install record. A key may join it in one
// of exactly two ways: as an OPTIONAL additive field that needs no schemaVersion
// bump and no migrate fill (the resolvedSha / hookEntries / dependencyDisabled /
// resolvedVersion precedent), or as a REQUIRED field that arrives WITH a schemaVersion bump and
// a migrate fill that runs before validation, so every earlier document loads
// with a truthful default (the enabled / ENBL-02 and provenance / D-04-03
// precedent). Removing one is a migration. MREC-01 adds the optional
// `mcpServerConfigs`, `mcpBundle`, and `compatibilityBasis` the first way, and
// D-PG10-23 adds the optional `userConfig` the same way, and D-RG6-07 the
// optional `forkCount`. D-RG13-04 adds the optional `agentHook` and `skillAgentHook`,
// and D-RG14-04 the optional `mcpToolHook` and `skillMcpToolHook`.
// D-CPL5-12 adds the optional `heldSha`. POPT-01 adds the optional `commandHook`.
void (true satisfies IsExact<
  keyof PluginInstallRecord,
  | "agentHook"
  | "commandHook"
  | "compatibility"
  | "compatibilityBasis"
  | "dependencyDisabled"
  | "enabled"
  | "forkCount"
  | "heldSha"
  | "hookEntries"
  | "installedAt"
  | "mcpBundle"
  | "mcpServerConfigs"
  | "mcpToolHook"
  | "provenance"
  | "resolvedSha"
  | "resolvedSource"
  | "snapshot"
  // D-CPL5-01 allows the installed name to differ from the record key.
  | "manifestName"
  | "resolvedVersion"
  | "resources"
  | "skillAgentHook"
  | "skillMcpToolHook"
  | "updatedAt"
  | "userConfig"
  | "version"
>);

test("COMPAT-01: the install outcome inherits exactly the signals installPlugin populates", () => {
  // arrange
  // WR-11: the `installed` arm inherits the shared ledger-signal shape MINUS the
  // two staged-count verdicts. `Omit` is an EXCLUSION, so a sixth signal added
  // to that shape widens this arm AUTOMATICALLY with a field `installPlugin`
  // never writes -- and a consumer reads the absent field as "none" and believes
  // it. (`Pick` would drift the other way, silently dropping the new signal.)
  //
  // `Record<InstallSignalKey, true>` is bidirectional: a signal added to the
  // shared shape fails to compile here as a MISSING property, and one removed
  // fails as an EXCESS one. Either direction lands the author in this clause,
  // where the choice is explicit -- populate the signal at `installPlugin`'s
  // return, or exclude it in the `Omit`.
  const populated: Record<InstallSignalKey, true> = {
    unsupported: true,
    orphanRewake: true,
    hookTypeMismatch: true,
    hookMatcherMismatch: true,
    degradedKinds: true,
  };
  const expectedCount = 5;

  // act
  // The gate is the object literal's TYPE; this runtime clause reports it. The
  // member names are deliberately not restated as string literals: the D-75-01
  // vocabulary guard forbids the quoted dropped-component key anywhere under
  // test/architecture, and a derived expected list would be a tautology.
  const actualCount = Object.keys(populated).length;

  // assert
  assert.strictEqual(
    actualCount,
    expectedCount,
    "COMPAT-01 / WR-11: the install outcome carries exactly the five ledger signals installPlugin writes.",
  );
});

void (true satisfies IsExact<
  Extract<
    keyof PluginInstallRecord,
    | "manifestSnapshot"
    | "manifest"
    | "manifestEntry"
    | "entry"
    | "orphan"
    | "orphanRewake"
    | "orphaned"
  >,
  never
>);

// GEN-01: a record carries the one generation this build reads and writes.
// Raising it is a deliberate edit here.
void (true satisfies IsExact<ExtensionState["schemaVersion"], 4>);

test("COMPAT-01: the default state declares the current schema version", () => {
  // arrange
  const expected = 4;

  // act
  const declaredSchemaVersion = DEFAULT_STATE.schemaVersion;

  // assert
  assert.strictEqual(
    declaredSchemaVersion,
    expected,
    "COMPAT-01 / GEN-01: a first-load state.json is written at schemaVersion 4, the one generation this build reads and writes.",
  );
});
