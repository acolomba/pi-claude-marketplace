---
quick_id: 261207-tjc
description: Output catalog entries for reset and generation messages
date: 2026-12-07
mode: quick-batch
phase: quick-261207-tjc
plan: 01
type: execute
wave: 3
depends_on: ["261207-tj7", "261207-tj9"]
files_modified:
  - docs/output-catalog.md
  - test/architecture/catalog-uat/catalog-parser.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/fixture-types.ts
  - test/architecture/catalog-uat/fixture-maps.ts
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/plugin-reset.ts
  - test/architecture/catalog-uat/fixtures/state-generation.ts
autonomous: true
estimate:
  tokens: 200000
  raw_tokens: 200000
  tasks: 3
  confidence: low
must_haves:
  truths:
    - "docs/output-catalog.md has a `/claude:plugin reset` section whose blocks show reset's report: nothing to change, a rebuilt cascade over both scopes, the RST-06 config-written row, a refused scope (a state.json this release cannot read, and a held lock), and rows that end with `data kept` under `--keep-data`"
    - "docs/output-catalog.md has a `state-generation-skipped` section (the load warning) and a `state-generation-refused` section (the command refusal). Each has an earlier-generation state, a newer-or-unknown-generation state, and the both-scopes state whose remedy names the bare `/claude:plugin reset`"
    - "Each new block holds the bytes that the merged code renders for it: the catalog-uat contract test drives each new fixture through the function that the code uses, and checks the bytes and the severity"
    - "Each new state converts to a schema-valid JSON payload under its own origin: `plugin reset` for reset, the load for the skipped warning, and a refused command for the refusal"
    - "The `(uninstalled)` row of the status token table says that `reset --keep-data` stamps `{data kept}` too, not only `uninstall --keep-data`"
    - "No file under `extensions/` changes"
  artifacts:
    - path: "test/architecture/catalog-uat/fixtures/plugin-reset.ts"
      provides: "the reset report fixtures, which enter at reset's outcome seam with RESET_APPLIED_CONTEXT"
      contains: "RESET_APPLIED_CONTEXT"
    - path: "test/architecture/catalog-uat/fixtures/state-generation.ts"
      provides: "the state-generation warning and refusal fixtures, which emit through the raw dispatch helpers"
      contains: "notifyStateGenerationRefused"
    - path: "test/architecture/catalog-uat/fixture-types.ts"
      provides: "the raw-surface fixture member, which presents a ResolvedRawSurface and carries no NotificationMessage"
      contains: "ResolvedRawSurface"
    - path: "test/architecture/catalog-uat/catalog-parser.ts"
      provides: "the section pattern that recognizes the two state-generation headings"
      contains: "state-generation-refused"
    - path: "docs/output-catalog.md"
      provides: "the three new sections and the corrected `(uninstalled)` row"
      contains: "## state-generation-refused"
  key_links:
    - from: "test/architecture/catalog-uat/fixtures/plugin-reset.ts"
      to: "extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts"
      via: "emit calls notifyScopeOutcomes(ctx, run, outcomes, RESET_APPLIED_CONTEXT), the function that reset's report reaches through reportApplyPasses and notifyScopePasses"
      pattern: "notifyScopeOutcomes"
    - from: "test/architecture/catalog-uat/fixtures/state-generation.ts"
      to: "extensions/pi-claude-marketplace/shared/notification-dispatch.ts"
      via: "emit calls notifyStateGenerationSkipped or notifyStateGenerationRefused; present calls resolveRawSurface on the same surface"
      pattern: "notifyStateGeneration"
    - from: "test/architecture/catalog-uat/catalog-parser.ts"
      to: "docs/output-catalog.md"
      via: "CATALOG_SECTION_RE recognizes the new H2 headings, so their blocks enter the byte contract"
      pattern: "state-generation-skipped"
    - from: "test/architecture/catalog-uat/fixture-maps.ts"
      to: "test/architecture/catalog-uat/fixtures/plugin-reset.ts"
      via: "FIXTURE_MAPS lists PLUGIN_RESET_FIXTURES and STATE_GENERATION_FIXTURES, which the contract test and the wire test both read"
      pattern: "PLUGIN_RESET_FIXTURES"
---

<objective>
Add the missing output catalog entries for `/claude:plugin reset` and for the state-generation messages. Each new state gets its contract-test fixture under `test/architecture/catalog-uat`. This closes the P7-9 deferral: "docs/output-catalog.md still has no section for `/claude:plugin reset` output or the state-generation skipped/refused texts".

The states:
- `/claude:plugin reset`: nothing to change, a rebuilt cascade, the config-written row (RST-06), a refused scope (a state.json this release cannot read, and a held lock), and the `data kept` rows of `--keep-data` (D-NBC-02, DATA-01).
- `state-generation-skipped`, the load warning (GEN-02): an earlier generation, a newer or unknown generation, and both scopes of another generation.
- `state-generation-refused`, the command refusal (GEN-03): an earlier generation, a newer or unknown generation, and both scopes of another generation, whose remedy names the bare `/claude:plugin reset` (D-NBC-01).

The item also fixes one stale claim. The `(uninstalled)` row of the status token table says that only `uninstall --keep-data` stamps `{data kept}`. After 261207-tj9, `reset --keep-data` stamps it too.

Purpose: the catalog is the published contract of the output, and its contract test fails when an output changes. Reset and the generation texts have no entry today, so a change to them fails no catalog check.

Output: three catalog sections with 12 states, two fixture modules, a raw-surface fixture member in the harness, two section names in the parser, updated counts, and the corrected `(uninstalled)` row. This item changes docs and tests only.

Render, then copy. This plan runs after 261207-tj7 and 261207-tj9 merge, and both change reset's output. So do not trust any output text in this plan. For each new state, write the fixture, render it on the merged tree, and paste the rendered bytes into the catalog block. The reference shapes in `<context>` are for cross-checks only.

Decisions made in planning (all reversible):
- The two generation texts are raw surfaces, not `NotificationMessage` members. The item asks for catalog-uat fixtures, so the harness gets a raw-surface fixture member. The Out-of-band section locks its raw surfaces with per-surface tests through `test/architecture/catalog-block.ts`. To reverse this decision, move the two sections under Out-of-band and lock them that way.
- The reset fixtures enter at the outcome seam: `notifyScopeOutcomes(ctx, run, outcomes, RESET_APPLIED_CONTEXT)`. The blocks then lock reset's projection (`dataKept`, `config-written`, `invalid-block`) and reset's own row policies. A hand-written message would lock only the renderer.
- State names: `/claude:plugin reset` gets `rebuilt-cascade`, `data-kept`, `config-written`, `refused-unreadable-state`, `refused-lock-held`, and `nothing-to-change`. Each generation section gets `earlier`, `newer-or-unknown`, and `both-scopes`.
- Do not change production code. If a state cannot be rendered through the exported functions without a change under `extensions/`, leave the state out of the catalog and the fixtures, and record the state and the reason in the SUMMARY.

Ordering: 261207-tj7 (a bare reset resets only the scopes of another generation) and 261207-tj9 (reset rows say `data kept`) change `reset.ts`, `reset.messaging.ts`, `notify.ts`, `apply-outcomes.ts`, and the reset tests and features. Read each of them fresh. The line numbers in this plan come from commit fdd99578 and have moved.

Out of scope:
- Any file under `extensions/`.
- README and CHANGELOG: the output does not change.
- Cucumber scenarios: the AGENTS.md behavioral-test rule covers a change that a user can see, and this item changes no behavior.
</objective>

<execution_context>
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/workflows/execute-plan.md
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
Read these before you edit. The skills are tracked, so these paths resolve in any worktree:
@.agents/skills/committing/SKILL.md
@.agents/skills/local-verification/rules/commands.md
@.agents/skills/local-verification/rules/gates.md
@.agents/skills/typescript-unit-tests/SKILL.md
@.agents/skills/typescript-style/SKILL.md
@test/architecture/catalog-uat/fixture-types.ts
@test/architecture/catalog-uat/fixture-maps.ts
@test/architecture/catalog-uat/catalog-parser.ts

If they exist, read the SUMMARY files of 261207-tj7 and 261207-tj9 too. 261207-tj9 leaves a note for this item.

Precedents in the harness:
- `test/architecture/catalog-uat/fixtures/plugin-update.ts`: `updateNoOpSeam(rows)` returns `{ emit, present }`, and each fixture spreads it beside its `message`. This is the seam-fixture pattern.
- `test/architecture/catalog-uat/fixtures/plugin-apply.ts`: the dispatch fixture `nothing-to-change`, `{ kind: "reconcile-pending-empty", command: "apply" }`.
- `test/architecture/catalog-uat/fixtures/plugin-disable.ts`: one module that fills two sections (`manual-recovery-anchors` too).
- `test/architecture/catalog-uat/mock-pi.ts`: `makeCtx()` is strict. It allows exactly one read each of `ctx.mode`, `ctx.ui`, and `ui.notify`. `openNotificationRun` probes soft dependencies once, and `verifyPi` expects exactly that one probe, so every state needs its own `piWith*()` call.

Interfaces at fdd99578. Re-read them after 261207-tj7 and 261207-tj9 land:

```ts
// test/architecture/catalog-uat/fixture-types.ts
interface CatalogFixtureBase { message: NotificationMessage; pi: MockPi; expectedSeverity?: "warning" | "error" }
interface SeamFixture extends CatalogFixtureBase { emit(ctx: MockCtx, run): void; present(run): NotificationPresentation }
interface DispatchFixture extends CatalogFixtureBase { emit?: never; present?: never }
export type CatalogFixture = SeamFixture | DispatchFixture;
export type FixtureMap = Readonly<Record<string, Readonly<Record<string, CatalogFixture>>>>;

// test/architecture/catalog-uat/catalog-parser.ts
const CATALOG_SECTION_RE =
  /^## (`(\/claude:plugin [^`]+)`|Manual recovery anchors|reconcile-applied-cascade)\s*$/;
// resolveSectionName: group 2 for a command heading; otherwise group 1, with
// "Manual recovery anchors" mapped to "manual-recovery-anchors".

// orchestrators/reconcile/read-pass.ts
export function notifyScopeOutcomes(ctx, run, outcomes: readonly PerEntryOutcome[],
  context = RECONCILE_APPLIED_CONTEXT): boolean; // false and no output for no outcome
// orchestrators/reconcile/notify.ts
export function buildReconcileAppliedCascade(outcomes: readonly PerEntryOutcome[]):
  ReconcileAppliedCascadeMessage & { readonly marketplaces: readonly MarketplaceRows<ReconcileAppliedMsg>[] };
// shared/notify-context.ts: notifyReconcileAppliedWithContext adds
//   label: context.Messaging.label, cardinality: "plural", then emits
//   presentReconcileApplied(run, labeled, context.rowPolicies).
// shared/notification-present.ts
export function presentReconcileApplied(run, message: ReconcileAppliedCascadeMessage,
  rowPolicies: RowPolicyMap): ReconcileAppliedPresentation;
// orchestrators/reset/reset.messaging.ts
export const RESET_APPLIED_CONTEXT = { Messaging: { label: "Reset" }, rowPolicies: /* 261207-tj9 gives reset its own uninstalled policy */ };
// orchestrators/reset/reset.ts: with no row, notify(ctx, run, { kind: "reconcile-pending-empty", command: "reset" }).
// Report chain: reportRun -> composition.reportPasses (reportApplyPasses, apply.ts)
//   -> notifyScopePasses -> notifyScopeOutcomes(ctx, run, outcomes, RESET_APPLIED_CONTEXT).

// orchestrators/reconcile/apply-outcomes.ts
interface OutcomeBase { scope: Scope; marketplace: string; mcpConfigNotices?: readonly McpConfigNotice[] }
interface PluginOutcomeBase extends OutcomeBase { plugin: string /* + dataKept?: true from 261207-tj9 */ }
// mp-added, mp-removed (OutcomeBase); plugin-installed { version?, dependencies, dependencyInstalled?: true };
// plugin-uninstalled { version? }; invalid-block { scope, basename, reason: ContentReason, cause?: Error };
// config-written { scope, basename }.

// shared/notification-types.ts
interface StateGenerationFinding { scope: Scope; found: string; bothScopes?: true }
// RawSurface members: { kind: "state-generation-skipped" } & finding, { kind: "state-generation-refused" } & finding.
// shared/notification-dispatch.ts
export function notifyStateGenerationSkipped(ctx, run, finding: StateGenerationFinding): void; // warning
export function notifyStateGenerationRefused(ctx, run, finding: StateGenerationFinding): void; // error
// shared/notification-resolve.ts
export function resolveRawSurface(surface: RawSurface): ResolvedRawSurface;
// orchestrators/state-generation.ts: otherGenerationScopes sets bothScopes on the project
//   finding while the user scope is of another generation too (D-NBC-01).
// Emitters: orchestrators/reconcile/load.ts (skipped, per scope, project first);
//   edge/state-generation-gate.ts (refused, per scope, project first; EXEMPT_COMMAND_IDS).
```

Harness facts at fdd99578. Re-read them:
- `catalog-contract.test.ts`:
  - The constants are `EXPECTED_MODULE_COUNT = 22`, `EXPECTED_SECTION_COUNT = 22`, `EXPECTED_STATE_COUNT = 334`, and `EXPECTED_UTF8_BYTES = 61_244`.
  - `FIXTURE_SECTION_ORDER` lists 22 sections, and `fixtureTupleKeys` skips a section that is not in the list.
  - The main test asserts the counts before the render failures, so a stale count hides the rendered bytes.
  - `renderFailure` opens the run with origin `{ kind: "command", commandId: "plugin", invocationId: "test-run" }`.
- `catalog-parser.test.ts`:
  - "maps the two non-command catalog sections exactly".
  - "parses all 334 independent catalog tuples" asserts 334 examples in 22 sections. The first example is `list::empty` and the last is `manual-recovery-anchors::per-plugin-manual-recovery`.
- `catalog-wire.test.ts`:
  - `CATALOG_COMMANDS` maps a section to a command id, and `catalogOrigin` asserts that each section has one.
  - `RAW_ORIGINS` gives `state-generation-skipped` the load origin and `state-generation-refused` a `plugin install` command origin.
  - `presentExample` uses `fixture.present?.(run) ?? presentNotification(run, catalogMessage(...))`.
  - Assertions: `PRESENTED.length` is 348 (334 tuples and 14 raw samples), and the JOUT-01 count of distinct keys is 334.
  - The WIRE-05 summary test filters out only the `raw surface::` keys.
  - The JOUT-02 control "an emit fixture without its present hook does not type-check" reads `seamFixture.message`.
- `docs/output-catalog.md`:
  - The intro (line 3) says that every fenced block is byte-equal to what `notify()` emits.
  - The `(uninstalled)` row of "Status token reference" is near line 174.
  - `## reconcile-applied-cascade` runs from about line 4020 to 4482, and `## `/claude:plugin marketplace remove <name>`` follows it.
  - "State lock failures" starts near line 5345, Out-of-band near 5351, and the Cross-references line for `catalog-contract.test.ts` is near line 5599.
  - Sections are separated by a line of 70 underscores.

Reference shapes, for cross-checks only. The bytes that you paste are the bytes that the fixture renders on the merged tree:

```text
reset, empty (features/plugin/reset.feature, "Reset of two empty scopes says there is nothing to change and creates no config"):
Reset: nothing to change.

reset, terminal (features/plugin/reset.feature, "Reset in the terminal shows its cascade and the reload hint"):
● fixtures [project] (added)
  ● demo v1.0.0 (installed)

Reset: 2 successes

/reload to pick up changes

reset --keep-data, the expectation of 261207-tj9:
● official [user]
  ○ alpha v1.0.0 (uninstalled) {data kept}

Reset: 1 success

/reload to pick up changes

refused scope (features/plugin/reset-recovery.feature):
  "Reset refuses a scope whose installation record this release cannot read, and changes nothing":
    severity error, summary "Some operations have failed.", tally "Reset" with 2 failures, no reload;
    block state.json [project] (failed) {unreadable}, child state.json (failed) {unreadable}, cause
    "state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again"
  "A reset whose project scope is locked still resets the user scope":
    severity error, 2 failures and 2 successes, reload; fixtures [user] (added) with alpha installed;
    state.json [project] (failed) {lock held}, cause
    "Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes."

generation texts (test/shared/notification-grammar.test.ts):
user scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope user to rebuild it.
user scope skipped: this release does not read its state.json (schema version 5). A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope user to rebuild it.
project scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset to rebuild it.
user scope refused: this release does not read its state.json (schema version none), so nothing was changed. Run /claude:plugin reset --scope user to rebuild it.
project scope refused: this release does not read its state.json (schema version unknown), so nothing was changed. A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope project to rebuild it.
project scope refused: this release does not read its state.json (schema version 3), so nothing was changed. Run /claude:plugin reset to rebuild it.
```
</context>

<tasks>

<task type="tracer">
  <name>Task 1: End to end, a rebuilt reset cascade and an earlier-generation load warning are catalog states that the contract and the wire proof check</name>
  <files>test/architecture/catalog-uat/catalog-parser.ts, test/architecture/catalog-uat/catalog-parser.test.ts, test/architecture/catalog-uat/fixture-types.ts, test/architecture/catalog-uat/fixture-maps.ts, test/architecture/catalog-uat/catalog-contract.test.ts, test/architecture/catalog-uat/catalog-wire.test.ts, test/architecture/catalog-uat/fixtures/plugin-reset.ts, test/architecture/catalog-uat/fixtures/state-generation.ts, docs/output-catalog.md</files>
  <precondition>261207-tj7 and 261207-tj9 are merged into this branch. The command `grep -c otherGenerationScopes extensions/pi-claude-marketplace/orchestrators/reset/reset.ts` and the command `grep -c 'readonly dataKept?: true' extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts` each print at least 1. Both print 0 at fdd99578.</precondition>
  <reversibility rating="reversible">The raw-surface fixture member and the new sections live in test/ and docs/ only. Nothing outside them depends on these files, and the sections can move under Out-of-band with per-surface tests.</reversibility>
  <read_first>
    - All of test/architecture/catalog-uat: catalog-parser.ts, catalog-parser.test.ts, fixture-types.ts, fixture-maps.ts, mock-pi.ts, catalog-contract.test.ts, and catalog-wire.test.ts. In the wire test, read `CATALOG_COMMANDS`, `catalogOrigin`, `RAW_SAMPLES`, `RAW_ORIGINS`, `catalogMessage`, `presentExample`, `presentRawSamples`, `realPayloads`, and the tests WIRE-02 inventory, JOUT-01, JOUT-02, WIRE-05, and WIRE-08: grep for each name.
    - test/architecture/catalog-uat/fixtures/plugin-update.ts (`updateNoOpSeam`) and fixtures/plugin-apply.ts.
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts, which 261207-tj7 and 261207-tj9 changed. Read the whole file: the report path, the empty-run notify, and which scopes a reset with no `--scope` runs on.
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts, and `reportApplyPasses` in orchestrators/reconcile/apply.ts.
    - `notifyScopeOutcomes` and `notifyScopePasses` in orchestrators/reconcile/read-pass.ts. `buildReconcileAppliedCascade` in orchestrators/reconcile/notify.ts.
    - `OutcomeBase`, `PluginOutcomeBase`, `MpAddedOutcome`, `MpRemovedOutcome`, `PluginInstalledOutcome`, `PluginUninstalledOutcome`, `InvalidBlockOutcome`, and `ConfigWrittenOutcome` in orchestrators/reconcile/apply-outcomes.ts.
    - `notifyStateGenerationSkipped`, `notifyStateGenerationRefused`, `emitLoadSurface`, and `emitPresentation` in shared/notification-dispatch.ts. `resolveRawSurface` in shared/notification-resolve.ts. `stateGenerationRefusalText` and `findingRemedy` in shared/notification-grammar.ts. `stateGenerationRemedy` in shared/state-generation-remedy.ts. `storedGeneration` and `STATE_SCHEMA_VERSION` in persistence/state-io.ts. `otherGenerationScopes` in orchestrators/state-generation.ts.
    - test/orchestrators/reset/reset.test.ts and `appliedOutcomeRows()` in test/orchestrators/reconcile/notify.test.ts, for real outcome values.
    - features/plugin/reset.feature: "Reset with no scope resets the project scope and the user scope in one cascade", "Reset reports a row for each plugin and marketplace the config no longer declares", "Reset installs the dependencies of a plugin the config declares", and "Reset in the terminal shows its cascade and the reload hint".
    - docs/output-catalog.md: the intro, the `/claude:plugin apply` section, the start of the `reconcile-applied-cascade` section, and one state block, for the section and state layout.
  </read_first>
  <action>
Tracer for P7-9. Wire one path of each new fixture shape through every layer: the catalog section, the parser, the fixture types, the fixture modules and map, the byte contract, and the wire proof. One reset seam state and one raw generation state prove the two shapes. Change no file under `extensions/`. Never run `pi` or `/claude:plugin` against the real `~/.pi/agent`. These tests read only the repository, and every direct run uses `--import "$PWD/scripts/isolated-pi-home.mjs"`.

Before the first edit, run `git rev-parse HEAD` and record the commit as BASE in your notes. The last check of Task 3 compares `extensions/` against it.

1. Parser. In catalog-parser.ts, add `state-generation-skipped` and `state-generation-refused` to the non-command alternatives of `CATALOG_SECTION_RE`, beside `reconcile-applied-cascade`. `resolveSectionName` returns each of them unchanged. In catalog-parser.test.ts, add one example under each new heading to the test "loadCatalogExamples maps the two non-command catalog sections exactly". Rename the test, because it now maps four sections.

2. Raw-surface fixture member. In fixture-types.ts:
   1. Move `pi` and `expectedSeverity` into a base that every member shares. Keep `message: NotificationMessage` on the seam member and the dispatch member.
   2. Add `RawSurfaceFixture` with these members:
      - `message?: never`.
      - A required `expectedSeverity`, because a raw surface always passes its severity (D-15, PMOD-01).
      - `emit(ctx, run)`, which sends the surface through its public dispatch helper.
      - `present(run)`, which returns the `ResolvedRawSurface` that `resolveRawSurface` gives for the same surface. The JSON strategy then converts the value that the text was formatted from.
   3. Make `CatalogFixture` the union of the three members. In its doc comment, name the new member: a raw surface that is not a `NotificationMessage`, such as the state-generation warning and refusal (GEN-02, GEN-03).
   4. Narrow every read of `fixture.message` first: on `emit` or `present`, which a dispatch fixture lacks, or on `message !== undefined`. Use no cast and no non-null assertion. The readers:
      - The else branch of `renderFailure` in catalog-contract.test.ts.
      - In catalog-wire.test.ts: `catalogMessage`, `presentExample`, and the JOUT-01 catalog loop. In `presentExample`, replace the `present?.() ??` chain with an explicit branch.
      - The test "JOUT-02 control: an emit fixture without its present hook does not type-check". Narrow `seamFixture` so that `message` is defined as well as `emit`. Its `@ts-expect-error` must still cover only the missing `present`.

3. Fixture modules. Create two modules, and give each one exported `FixtureMap`.
   1. Create fixtures/plugin-reset.ts, which exports `PLUGIN_RESET_FIXTURES`. Add a module-private helper, modeled on `updateNoOpSeam`. It takes a list of `PerEntryOutcome` and returns `message`, `emit`, and `present`:
      - `message` is `buildReconcileAppliedCascade(outcomes)` with `label` set to `RESET_APPLIED_CONTEXT.Messaging.label` and `cardinality` set to `"plural"`. This is the message that `notifyReconcileAppliedWithContext` builds.
      - `emit` calls `notifyScopeOutcomes(ctx, run, outcomes, RESET_APPLIED_CONTEXT)`. Reset's report reaches this function through `reportApplyPasses` and `notifyScopePasses`. Confirm in the merged reset.ts and apply.ts that the chain still holds. If 261207-tj7 or 261207-tj9 moved it, enter at the function to which reset's report now hands its outcomes.
      - `present` calls `presentReconcileApplied(run, message, RESET_APPLIED_CONTEXT.rowPolicies)`.
   2. Add one state, `rebuilt-cascade`, with its own `piWithBothLoaded()` call. Its outcomes are a reset over both scopes:
      - The user scope adds a marketplace and installs one plugin.
      - The project scope adds a marketplace, installs one plugin, and installs one dependency (`dependencyInstalled: true`).
      - The project scope removes a marketplace that the config no longer declares, with a `plugin-uninstalled` outcome for its plugin (RST-07).
      Take each outcome field from the outcomes that the merged reset.test.ts and `appliedOutcomeRows()` build. Where you can, use the names of features/plugin/reset.feature.
   3. Create fixtures/state-generation.ts, which exports `STATE_GENERATION_FIXTURES`. Add a module-private helper that takes a `RawSurface` of either state-generation kind and returns a `RawSurfaceFixture` with these members:
      - Its own `piWithBothLoaded()` call.
      - `expectedSeverity`: `"warning"` for skipped and `"error"` for refused, as `RAW_SURFACE_SEVERITY` says.
      - `emit`, which passes the surface's finding to `notifyStateGenerationSkipped` or `notifyStateGenerationRefused`.
      - `present`, which calls `resolveRawSurface` on the surface.
   4. Add the section `state-generation-skipped` with the state `earlier`: the user scope, found `"3"`.
   5. fallow dupes fails on every clone group, test files included. Build the outcomes through small local helpers, and do not repeat object literals.

4. Map and order. In fixture-maps.ts, import the two modules, and list `PLUGIN_RESET_FIXTURES` and then `STATE_GENERATION_FIXTURES` after `RECONCILE_APPLIED_FIXTURES`. In catalog-contract.test.ts, add `"/claude:plugin reset"` and then `"state-generation-skipped"` to `FIXTURE_SECTION_ORDER`, after `"reconcile-applied-cascade"`.

5. Wire origins. In catalog-wire.test.ts:
   - Add `["/claude:plugin reset", "plugin reset"]` to `CATALOG_COMMANDS`.
   - Make `catalogOrigin` return the load origin for `state-generation-skipped`. It does that already for `reconcile-applied-cascade`, and `RAW_ORIGINS` gives the same kind the load origin.
   - Change the WIRE-05 test "a structured payload carries summary exactly when it is warning or error". Keep only the payloads whose presented source is a `NotificationPresentation`, instead of leaving out only the raw-sample keys. Every presentation carries `envelope`, and a `ResolvedRawSurface` carries none. `emitPresentation` in notification-dispatch.ts tells the two apart the same way. A raw surface has no summary at any severity.

6. Catalog sections. In docs/output-catalog.md, after the `reconcile-applied-cascade` section and before the `marketplace remove` section, add two sections. Put a separator line, copied from the file, before each.
   1. Add `## ` + backtick + `/claude:plugin reset` + backtick, with an intro paragraph and the `rebuilt-cascade` state. Copy the heading form of the other command sections.
   2. Add `## state-generation-skipped`, with an intro paragraph and the `earlier` state.
   Each state has these parts, in order: a `###` heading; one paragraph that says what happened, the severity, whether the reload hint shows, and the decision IDs; the `<!-- catalog-state: NAME -->` marker; a blank line; and a fence of type text.
   The reset intro says these things, as the merged code does them:
   - What `reset` does for each scope, and in which order (D-NBC-01, D-NBC-04, D-NBC-05).
   - Which scopes a reset with no `--scope` runs on after 261207-tj7.
   - Reset reports one `reconcile-applied-cascade` under the label `Reset`. Its rows are apply's rows, under reset's own row policies (`RESET_APPLIED_CONTEXT`).
   - A JSON consumer tells a reset report from an apply report by `origin.commandId`.
   - The generation gate lets reset run (GEN-03).
   The skipped intro says these things:
   - The load emits the warning (`orchestrators/reconcile/load.ts`), once for each scope of another generation, project first.
   - The load then leaves every file of that scope as it was (GEN-02).
   - The warning is a raw surface, not a `NotificationMessage`. `notifyStateGenerationSkipped` sends it with severity `warning`.
   - What `found` holds: read `storedGeneration` and `STATE_SCHEMA_VERSION`.
   - The two remedies of `stateGenerationRemedy`.

7. Render, then copy.
   1. In the session scratchpad, outside the repository, write a throwaway render script. Never commit it. It imports these, by absolute paths with the `.ts` extension:
      - `FIXTURE_MAPS` and `mergeFixtureMaps` from fixture-maps.ts.
      - `makeCtx` from mock-pi.ts.
      - `loadCatalogExamples` from catalog-parser.ts.
      - `openNotificationRun` from `shared/notification-run.ts`.
      - `notify` from `shared/notification-dispatch.ts`.
   2. For each tuple of the new sections, the script opens the run as `renderFailure` does. It calls `emit` when the fixture has one, and otherwise `notify` with the fixture's message. It prints the tuple key, the captured message between two marker lines and once more as JSON (so trailing spaces and blank lines show), the argument count, and the severity.
   3. The script also prints the count of examples that `loadCatalogExamples` gives over docs/output-catalog.md, the count of their sections, and their UTF-8 byte total.
   4. Run it from the repository root with `node --import "$PWD/scripts/isolated-pi-home.mjs"` followed by the script path.
   5. Paste each rendered message into its block, byte for byte. Do not edit a rendered block to match this plan or a scenario. If the render differs from a reference shape in `<context>`, check the fixture's outcomes against the merged reset tests and scenarios. If the fixture is right, the rendered text is the catalog text, and the SUMMARY records the difference.

8. Counts. Measure, then set:
   - In the parser test: the example count, the section count, and the title.
   - In the contract test: the four constants and the title.
   - In the wire test: `PRESENTED.length` and the JOUT-01 count of distinct keys.
   After this task, expect 336 states in 24 sections from 24 modules, and 350 presented sources. If a measurement differs, find out why before you change a constant.

9. Run the verify command, and fix what it reports. Run `SKIP=npm-check pre-commit run --files` with the changed files. If a fixer changes a text block, restore the rendered bytes, and record it in the SUMMARY.

10. Commit. Stage the nine files by path, never with `git add -A`. Commit in the foreground through the hook, never with `--no-verify`. Use the message `docs(catalog): catalog a reset cascade and a generation warning`. The message names no plan, phase, wave, or quick ID.

Scope note: this task touches nine files. They land together, because the byte contract fails on a catalog block without its fixture, on a fixture without its block, and on a stale count. Comments and test titles cite durable IDs only, such as GEN-02, GEN-03, RST-07, D-NBC-01, D-15, and PMOD-01. Never cite P7-9 or a plan ID in a comment or a title. The ESLint rule `local/no-legacy-name` (RMV-07) checks test files too. If it fires, change the fixture text. Never disable the rule inline.
  </action>
  <verify>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-parser.test.ts test/architecture/catalog-uat/catalog-contract.test.ts test/architecture/catalog-uat/catalog-wire.test.ts && npm run typecheck</automated>
  </verify>
  <acceptance_criteria>
    - `grep -c '^## ./claude:plugin reset.$' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `grep -c '^## state-generation-skipped$' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `grep -c 'catalog-state: rebuilt-cascade -->' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `grep -v '^\s*//\|^\s*\*' test/architecture/catalog-uat/catalog-parser.ts | grep -c 'state-generation-refused'` prints at least 1 [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -v '^\s*//\|^\s*\*' test/architecture/catalog-uat/fixture-types.ts | grep -c 'ResolvedRawSurface'` prints at least 1 [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -c 'PLUGIN_RESET_FIXTURES\|STATE_GENERATION_FIXTURES' test/architecture/catalog-uat/fixture-maps.ts` prints at least 4 [HEAD=0 EXPECT>=4 @fdd99578]
    - `grep -c 'notifyScopeOutcomes' test/architecture/catalog-uat/fixtures/plugin-reset.ts` prints at least 1 [HEAD=error:2 EXPECT>=1 @fdd99578]
    - `grep -c '"/claude:plugin reset", "plugin reset"' test/architecture/catalog-uat/catalog-wire.test.ts` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - The three catalog-uat tests and `npm run typecheck` pass. The contract test checks both new tuples by bytes and severity. The wire test converts both to schema-valid payloads under their origins.
    - Each new block holds the text that the render script printed for its fixture on the merged tree.
    - The commit hook (`npm run check:commit`) passed on the task commit, with no `--no-verify`.
  </acceptance_criteria>
  <done>The catalog has a `/claude:plugin reset` section with `rebuilt-cascade` and a `state-generation-skipped` section with `earlier`. Each block is the rendered bytes of its fixture: the reset fixture enters at `notifyScopeOutcomes` with `RESET_APPLIED_CONTEXT`, and the generation fixture emits through `notifyStateGenerationSkipped`. The contract test, the wire test, the parser test, and typecheck pass, and the commit landed through the hook.</done>
</task>

<task type="auto">
  <name>Task 2: The other reset states, and the (uninstalled) row names reset --keep-data</name>
  <files>test/architecture/catalog-uat/fixtures/plugin-reset.ts, docs/output-catalog.md, test/architecture/catalog-uat/catalog-contract.test.ts, test/architecture/catalog-uat/catalog-wire.test.ts, test/architecture/catalog-uat/catalog-parser.test.ts</files>
  <read_first>
    - test/architecture/catalog-uat/fixtures/plugin-reset.ts, as Task 1 left it.
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts: `failureRow` and the RST-06 `config-written` push. extensions/pi-claude-marketplace/orchestrators/reset/reset.ts: the `keepData` stamp of 261207-tj9 and the empty-run notify.
    - features/plugin/reset-recovery.feature: "Reset refuses a scope whose installation record this release cannot read, and changes nothing", "A reset whose project scope is locked still resets the user scope", and "Reset writes claude-plugins.json from the installation record when the base config is missing, then installs what it declares".
    - features/plugin/reset-removal.feature: the `--keep-data` scenarios as 261207-tj9 left them.
    - test/orchestrators/reset/reset.test.ts: the `keepData` tests of 261207-tj9.
    - docs/output-catalog.md: the `(uninstalled)` row of "Status token reference", and "State lock failures".
  </read_first>
  <action>
Add the other five reset states (RST-06, RST-07, D-NBC-02, D-NBC-05, DATA-01). Fix the `(uninstalled)` row, and add reset to "State lock failures". Use the render-then-copy method and the scratch script of Task 1. Change no file under `extensions/`. Never touch the real `~/.pi/agent`.

1. In fixtures/plugin-reset.ts, add these states. Each has its own `piWithBothLoaded()` call:
   - `data-kept`: a reset with `--keep-data`. Every plugin outcome carries `dataKept: true`, as the merged reset.ts stamps it (261207-tj9). The outcomes: an installed plugin, an installed dependency (`dependencyInstalled: true`), and an uninstalled plugin under a removed marketplace. Expect its rows to end with `{data kept}`, `{dependency installed, data kept}`, and `{data kept}`. The rendered bytes decide.
   - `config-written`: the RST-06 `config-written` outcome for the project base config, then the project scope's added marketplace and installed plugin.
   - `refused-unreadable-state`: one `invalid-block` outcome for the project scope, with basename `state.json`. It carries the reason and the cause that the merged sweep gives for a state.json that this release cannot read: see `failureRow`, and the cause chain of the first scenario in the read_first list. Set `expectedSeverity` to `"error"`.
   - `refused-lock-held`: a reset over both scopes whose project lock is held. The user scope adds a marketplace and installs a plugin, and the project scope gets an `invalid-block` with the reason `lock held` and the lock cause of the scenario. Set `expectedSeverity` to `"error"`.
   - `nothing-to-change`: a dispatch fixture. Its message is the one that the merged reset.ts sends when the run has no row (RST-07): at fdd99578, `{ kind: "reconcile-pending-empty", command: "reset" }`. Severity is info, with one argument.
   Each cause text is a relative name, as the sweep's redaction leaves it. A cause with an absolute path fails WIRE-08, and it must never reach the catalog. Use the local outcome helpers, so that no clone group forms.

2. In docs/output-catalog.md, add the five states to the reset section, after `rebuilt-cascade`, in this order: `data-kept`, `config-written`, `refused-unreadable-state`, `refused-lock-held`, and `nothing-to-change`. Each state has the parts of Task 1. The paragraphs say these things:
   - `data-kept`: `--keep-data` keeps every plugin's data directory, so every plugin row of the run says so, after its own reasons (D-NBC-02, DATA-01). Reset's `(uninstalled)` rows show their reasons, and apply's do not.
   - `config-written`: when the base config is missing and the record names something to declare, reset writes `claude-plugins.json` from the record before the rebuild (RST-06). The file's block has the status `added`.
   - The two refused states: one failed row, named by the file, with its reason and cause. Reset changes nothing in that scope, and the next scope still runs (D-NBC-05, RST-08). Say when the reload hint shows.
   - `nothing-to-change`: the standalone advisory, in reset's wording, with no reload hint (RST-07). A JSON consumer tells it from apply's advisory by `origin.commandId`.

3. Fix the `(uninstalled)` row of "Status token reference":
   - Name reset's rows: the rows of plugins that the rebuild did not bring back (RST-07).
   - Say that `{data kept}` is stamped by `uninstall --keep-data` (DATA-01 / WR-06) and by `reset --keep-data` (D-NBC-02). Reset stamps it on every plugin row that it reports, `(uninstalled)` included.
   Keep the rest of the cell as it is. mdformat pads the table again.

4. In "State lock failures", add `reset` to the commands that report a held scope lock as `{lock held}`, and point to its `refused-lock-held` state.

5. Render with the scratch script, and paste each message into its block byte for byte. Then measure and set the counts. After this task, expect 341 states in 24 sections from 24 modules, and 355 presented sources. If a measurement differs, find out why before you change a constant.

6. Run the verify command, and fix what it reports. Run `SKIP=npm-check pre-commit run --files` with the changed files. If a fixer changes a text block, restore the rendered bytes, and record it.

7. Commit. Stage the five files by path, never with `git add -A`. Commit in the foreground through the hook, never with `--no-verify`. Use the message `docs(catalog): catalog the other reset report states`.
  </action>
  <verify>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-parser.test.ts test/architecture/catalog-uat/catalog-contract.test.ts test/architecture/catalog-uat/catalog-wire.test.ts && npm run typecheck</automated>
  </verify>
  <acceptance_criteria>
    - `grep -c 'catalog-state: data-kept -->\|catalog-state: config-written -->\|catalog-state: refused-unreadable-state -->\|catalog-state: refused-lock-held -->' docs/output-catalog.md` prints 4 [HEAD=0 EXPECT==4 @fdd99578]
    - `grep -c 'catalog-state: nothing-to-change -->' docs/output-catalog.md` prints 2: apply's state and reset's [HEAD=1 EXPECT==2 @fdd99578]
    - `grep -c '^| .(uninstalled).*reset --keep-data' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `awk '/^## State lock failures/,/^## Out-of-band/' docs/output-catalog.md | grep -c 'reset'` prints at least 1 [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -c 'dataKept: true' test/architecture/catalog-uat/fixtures/plugin-reset.ts` prints at least 1 [HEAD=error:2 EXPECT>=1 @fdd99578]
    - The `data-kept` block shows `data kept` as the last reason of each plugin row, and its dependency row shows `dependency installed, data kept`. If the merged code renders it otherwise, the block holds the rendered text, and the SUMMARY records why.
    - The three catalog-uat tests and `npm run typecheck` pass.
    - The commit hook (`npm run check:commit`) passed on the task commit, with no `--no-verify`.
  </acceptance_criteria>
  <done>The reset section has all six states. Each block is the rendered bytes of its fixture through reset's own projection and row policies, and the contract test checks each block's severity. The `(uninstalled)` row and "State lock failures" name reset. The tests and typecheck pass, and the commit landed through the hook.</done>
</task>

<task type="auto">
  <name>Task 3: The other generation states, the refusal section, and the catalog's description of its own gate</name>
  <files>test/architecture/catalog-uat/fixtures/state-generation.ts, docs/output-catalog.md, test/architecture/catalog-uat/catalog-contract.test.ts, test/architecture/catalog-uat/catalog-wire.test.ts, test/architecture/catalog-uat/catalog-parser.test.ts</files>
  <read_first>
    - test/architecture/catalog-uat/fixtures/state-generation.ts, as Task 1 left it.
    - extensions/pi-claude-marketplace/edge/state-generation-gate.ts: `EXEMPT_COMMAND_IDS`, and the loop that sends one refusal for each scope.
    - extensions/pi-claude-marketplace/orchestrators/state-generation.ts: `otherGenerationScopes`, the `bothScopes` rule.
    - extensions/pi-claude-marketplace/shared/state-generation-remedy.ts, whose JSDoc 261207-tj7 changed, and `stateGenerationRefusalText` in shared/notification-grammar.ts.
    - The state-generation cases of test/shared/notification-grammar.test.ts.
    - docs/output-catalog.md: the intro (line 3), the Out-of-band intro, and the Cross-references list.
  </read_first>
  <action>
Add the other five generation states and the refusal section (GEN-02, GEN-03, D-NBC-01). Then make the catalog's own description of its gate true for the two raw sections. Use the render-then-copy method and the scratch script of Task 1. Change no file under `extensions/`. Never touch the real `~/.pi/agent`.

1. In fixtures/state-generation.ts, add these states with the helper of Task 1:
   - `state-generation-skipped`, `newer-or-unknown`: the user scope, found `"5"`.
   - `state-generation-skipped`, `both-scopes`: the project scope, found `"3"`, `bothScopes: true`.
   - A new section, `state-generation-refused`, with three states:
     - `earlier`: the user scope, found `"none"`.
     - `newer-or-unknown`: the project scope, found `"unknown"`.
     - `both-scopes`: the project scope, found `"3"`, `bothScopes: true`.
   Keep `found` at an earlier generation in both `both-scopes` states. 261207-tj7 left open the remedy for a newer generation in both scopes.

2. In catalog-contract.test.ts, add `"state-generation-refused"` to `FIXTURE_SECTION_ORDER` after `"state-generation-skipped"`. In catalog-wire.test.ts, add `["state-generation-refused", "plugin install"]` to `CATALOG_COMMANDS`. `RAW_ORIGINS` gives the kind the same command origin.

3. In docs/output-catalog.md:
   1. Add the two skipped states to the skipped section, after `earlier`.
   2. Add `## state-generation-refused` after the skipped section and before the `marketplace remove` section, with a separator line before it.
   3. Its intro says these things:
      - The generation gate (`edge/state-generation-gate.ts`) refuses every command except the ones that it exempts: read `EXEMPT_COMMAND_IDS`.
      - It sends one refusal for each scope of another generation, project first, and the command changes nothing (GEN-03).
      - The refusal is a raw surface that `notifyStateGenerationRefused` sends with severity `error`.
      - The LLM tools give the same words through `stateGenerationRefusalText`.
   4. Add its three states, in the order `earlier`, `newer-or-unknown`, `both-scopes`.
   5. Both `both-scopes` paragraphs say why the remedy names the bare `/claude:plugin reset`: a project rebuild reads the user scope (D-NBC-01). They also say that the user scope's own warning or refusal follows as a separate notification with its own remedy. Check this against `otherGenerationScopes` and the emitter loops.

4. Make the catalog's description of its own gate true:
   - In the intro (line 3), keep the claim that each block is byte-equal to what `notify()` emits for its structured fixture. Add that the blocks of the two state-generation sections are byte-equal to what `notifyStateGenerationSkipped` and `notifyStateGenerationRefused` emit. Keep the rest of the paragraph.
   - In the Out-of-band intro, add one sentence. The state-generation warning and refusal are raw surfaces too, but they have their own sections above, and the catalog-uat contract checks those sections.
   - In Cross-references, extend the `catalog-contract.test.ts` line. The test also drives the two state-generation sections through their raw dispatch helpers.

5. Render with the scratch script, and paste each message into its block byte for byte. Then measure and set the counts. After this task, expect 346 states in 25 sections from 24 modules, and 360 presented sources. If a measurement differs, find out why before you change a constant.

6. Run the verify command, and fix what it reports. Run `SKIP=npm-check pre-commit run --files` with the changed files. If a fixer changes a text block, restore the rendered bytes, and record it.

7. Commit. Stage the five files by path, never with `git add -A`. Commit in the foreground through the hook, never with `--no-verify`. Use the message `docs(catalog): catalog the state generation warning and refusal`.

8. Check the item as a whole. Run `git diff --quiet BASE -- extensions/` with the BASE commit of Task 1. It exits 0. Delete the scratch render script.
  </action>
  <verify>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/catalog-parser.test.ts test/architecture/catalog-uat/catalog-contract.test.ts test/architecture/catalog-uat/catalog-wire.test.ts && npm run typecheck && npm run test:unpaired</automated>
  </verify>
  <acceptance_criteria>
    - `grep -c '^## state-generation-refused$' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `grep -c 'catalog-state: earlier -->' docs/output-catalog.md` prints 2 [HEAD=0 EXPECT==2 @fdd99578]
    - `grep -c 'catalog-state: newer-or-unknown -->' docs/output-catalog.md` prints 2 [HEAD=0 EXPECT==2 @fdd99578]
    - `grep -c 'catalog-state: both-scopes -->' docs/output-catalog.md` prints 2 [HEAD=0 EXPECT==2 @fdd99578]
    - `grep -c '"state-generation-refused", "plugin install"' test/architecture/catalog-uat/catalog-wire.test.ts` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `grep -c '^Per-command rendered output.*notifyStateGenerationSkipped' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `awk '/^## Out-of-band notifications/,/^### Autoapply status/' docs/output-catalog.md | grep -c 'state-generation'` prints at least 1 [HEAD=0 EXPECT>=1 @fdd99578]
    - `grep -c '^- \[.test/architecture/catalog-uat/catalog-contract.test.ts.*state-generation' docs/output-catalog.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - `git diff --quiet BASE -- extensions/` exits 0, with BASE from Task 1 [HEAD=0 EXPECT==0 @fdd99578 GUARD MUTATION: an edit to any file under extensions/ after BASE makes it exit 1]
    - The three catalog-uat tests, `npm run typecheck`, and `npm run test:unpaired` pass. `test:unpaired` includes the guards that read the catalog, such as partial-vocabulary-guard.
    - The commit hook (`npm run check:commit`) passed on the task commit, with no `--no-verify`.
  </acceptance_criteria>
  <done>Both generation sections have their three states. Each block is the rendered bytes of a fixture that emits through `notifyStateGenerationSkipped` or `notifyStateGenerationRefused`, checked by bytes and severity, and its payload is schema-valid under its origin. The catalog's intro, Out-of-band intro, and cross-reference describe the gate correctly. No file under `extensions/` changed. The tests pass, and the commit landed through the hook.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| catalog and fixtures to readers and reviewers | The catalog is the published contract of the output. A block that the code does not render shows users and reviewers an output that is false. |
| test and render runs to the developer's real Pi home | A test or script that leaves the sandbox can read or change the developer's real `~/.pi/agent`. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261207-tjc-01 | Tampering | the reset and generation blocks of `docs/output-catalog.md` (integrity of the published output contract) | medium | mitigate | Each block is rendered from its fixture on the merged tree and pasted. The catalog-uat contract test checks each block by bytes and severity, and the wire test checks its JSON payload and origin. No block can pass with text that its fixture does not render. |
| T-261207-tjc-02 | Information disclosure | fixture cause texts and the published catalog | low | mitigate | Each cause uses the relative names that the sweep's `redactAbsolutePaths` leaves, such as `state.json` and `.state-lock`. The WIRE-08 walk fails on an absolute path in any payload whose text does not show it. No real user path, name, or credential enters a fixture. |
| T-261207-tjc-03 | Tampering | test and render runs against the real `~/.pi/agent` | medium | mitigate | The catalog-uat tests and the render script read only the repository. Each direct run uses `--import "$PWD/scripts/isolated-pi-home.mjs"`, and the npm scripts do the same. Nobody runs `pi` or `/claude:plugin reset` by hand. |
| T-261207-tjc-04 | Tampering | production code under `extensions/` | low | mitigate | The plan changes no file under `extensions/`. The last check compares `extensions/` against the commit that the plan started from. A state that needs a production change is left out and recorded, never forced. |
| T-261207-tjc-SC | Tampering | npm/pip/cargo installs | low | accept | The plan installs no package and changes no dependency file. `npm ci` from the existing lockfile runs only when `node_modules` is missing. |
</threat_model>

<verification>
- Each task commit passed the pre-commit hook. The hook runs `check:static` (typecheck, ESLint, fallow, Prettier, pairing, and `check:features`), `test:unpaired` (the architecture tests, the catalog-uat tests included), and the direct coverage of the staged pairs. This item stages no source-test pair.
- After Task 3, `git diff --quiet BASE -- extensions/` exits 0.
- Gate: this item commits build inputs under `test/`. So after its worktree merges, `npm run check` runs once on the combined tree in the main checkout, as the quick-task gate of `.agents/skills/local-verification/rules/gates.md` requires. Record its exit status in the SUMMARY.
</verification>

<success_criteria>
- docs/output-catalog.md has the `/claude:plugin reset`, `state-generation-skipped`, and `state-generation-refused` sections with 12 states. Each block holds the bytes that its fixture renders on the merged tree.
- The catalog-uat contract test checks all 12 states by bytes and severity, and the wire test converts each to a schema-valid payload under its own origin.
- The `(uninstalled)` row names `reset --keep-data`. "State lock failures" names reset. The intro, the Out-of-band intro, and the cross-reference describe the two raw sections.
- No file under `extensions/` changed.
- `npm run check` is green on the combined tree.
</success_criteria>

<output>
Create `.planning/quick/261207-tjc-output-catalog-entries-for-reset-and-generation-messages-add/261207-tjc-SUMMARY.md` when done. Include:
- The BASE commit, and the empty `extensions/` diff.
- The measured counts after each task: states, sections, modules, presented sources, and the UTF-8 byte total.
- Each rendered block that differs from a reference shape in this plan, and why.
- Each state that you left out because it needed a production change, with the reason. Write "none" if there is none.
- Each pre-commit fixer change to a text block that you restored. Write "none" if there is none.
- The exit status of `npm run check` on the combined tree.

The SUMMARY must contain a `## Threat Flags` section, even when the answer is "None -- no security-relevant surface outside the plan's `<threat_model>` was introduced."
</output>
