---
phase: 01-persistent-browser-and-first-install
verified: 2026-12-22T20:30:13Z
status: gaps_found
score: 31/33 must-haves verified
"covered_files": [
    ".agents/skills/cucumber/rules/layout.md",
    ".fallowrc.json",
    ".planning/phases/01-persistent-browser-and-first-install/01-01-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-01-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-02-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-02-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-03-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-03-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-04-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-04-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-05-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-05-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-06-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-06-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-07-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-07-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-08-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-08-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-09-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-09-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-10-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-10-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-11-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-11-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-12-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-12-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-13-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-13-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-14-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-14-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-15-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-15-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-16-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-16-SUMMARY.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-17-PLAN.md",
    ".planning/phases/01-persistent-browser-and-first-install/01-17-SUMMARY.md",
    "README.es.md",
    "README.md",
    "docs/interactive-tui-harness.md",
    "extensions/pi-claude-marketplace/domain/source.ts",
    "extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts",
    "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts",
    "extensions/pi-claude-marketplace/edge/handlers/plugin/uninstall.ts",
    "extensions/pi-claude-marketplace/edge/register.ts",
    "extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/install-disable-cascade.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/list-orphan-fold.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.messaging.ts",
    "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts",
    "extensions/pi-claude-marketplace/persistence/state-io.ts",
    "extensions/pi-claude-marketplace/platform/pi-api.ts",
    "extensions/pi-claude-marketplace/shared/notification-dispatch.ts",
    "extensions/pi-claude-marketplace/shared/notification-resolve.ts",
    "extensions/pi-claude-marketplace/shared/redact-credentials.ts",
    "features/lib/browser-install.ts",
    "features/lib/pi-registry-probe/extension.ts",
    "features/lib/pi-rpc.ts",
    "features/lib/pi-tui.ts",
    "features/lib/picker-inspection.ts",
    "features/lib/plugin-picker.ts",
    "features/plugin/tui/browse.feature",
    "features/plugin/tui/catalog-text.feature",
    "features/plugin/tui/entry.feature",
    "features/plugin/tui/install-configuration.feature",
    "features/plugin/tui/install-results.feature",
    "features/plugin/tui/install-scope.feature",
    "features/plugin/tui/install.feature",
    "features/plugin/tui/installed.feature",
    "features/plugin/tui/navigation.feature",
    "features/plugin/tui/terminal.feature",
    "features/plugin/tui/uninstall.feature",
    "features/step_definitions/command.steps.ts",
    "features/step_definitions/plugin/picker.steps.ts",
    "features/support/world.ts",
    "scripts/check-features.mjs",
    "scripts/tui-browser-cases.mjs",
    "scripts/tui-browser-evidence.json",
    "scripts/tui-case-audit.mjs",
    "scripts/tui-case-proof.mjs",
    "scripts/tui-compare.mjs",
    "scripts/tui-gherkin.mjs",
    "scripts/tui-reference.mjs",
    "scripts/tui-scenarios.mjs",
    "scripts/tui-verify.mjs",
    "test/architecture/plugin-picker.test.ts",
    "test/edge/browser/marketplace-source.test.ts",
    "test/edge/browser/plugin-browser.test.ts",
    "test/edge/handlers/plugin/browse.test.ts",
    "test/edge/handlers/plugin/uninstall.test.ts",
    "test/edge/handlers/tools.test.ts",
    "test/edge/register.test.ts",
    "test/orchestrators/marketplace/shared.test.ts",
    "test/orchestrators/plugin/info.test.ts",
    "test/orchestrators/plugin/shared.test.ts",
    "test/orchestrators/plugin/uninstall.test.ts",
    "test/persistence/state-io.test.ts",
    "test/platform/pi-api.test.ts",
    "test/shared/notification-dispatch.test.ts"
  ]
"covered_digest": "v4:sha256:415eb02645ca590ae0714eadda425108c2f8fd03f3d500ff3ef6cfed445ab011"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 0
  total: 0
  not_honored: []
re_verification:
  previous_status: gaps_found
  previous_score: 27/33
  gaps_closed:
    - "CR-14 masks complete source credentials on valid stored URLs and preserves private identity checks."
    - "CR-15 separates invisible-prefixed catalog prose from trusted terminal markers."
    - "CR-16 preserves short and paged outcomes through ignored input and the first result render."
    - "CR-17 exposes the selected removal choice with inverse styling disabled under D-PBT-06."
    - "WR-02 replays an exact restored refusal folder."
    - "CR-18 keeps rejected hosted and Git sources out of the startup diagnostic."
    - "CR-19 restores the existing order when returning to the same marketplace inside one browser."
    - "WR-03 seeds the declared source kind on the paired production side."
    - "WR-04 identifies the button row when a plugin name contains Cancel."
  gaps_remaining:
    - "CR-20 is an independently reproduced PBV-01 mismatch in the initial marketplace summary of a fresh browser."
  regressions: []
gaps:
  - id: CR-20
    truth: "A fresh browser shows the scoped Installed summary in the same order as the pinned prototype."
    status: failed
    category: parity
    requirements: [PBV-01, PBV-02]
    reason: "Real Pi and the pin started with Project tools containing lib then app. The stored plugins were lib, app. At 100×32 the pin showed lib, app and Pi showed app, lib. The browser creates its initial summary from sorted catalog rows. The existing reentry scenario only covers a browser instance that already observed the installation."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
        issue: "The scoped snapshot carries sorted plugin rows and a count from the persisted record. It omits the persisted record's installed names in iteration order."
      - path: extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
        issue: "The initial marketPages call lacks any previous order. marketPage takes its names from the alphabetical catalog."
      - path: features/plugin/tui/navigation.feature
        issue: "K10-reopen covers reentry inside the same overlay. It does not open a fresh overlay over the saved installs."
    missing:
      - "Use the scoped persisted installation order to populate a fresh marketplace summary while retaining the catalog sort and live refresh behavior."
      - "Add a paired and production case with two nonalphabetical preexisting installs, a fresh browser, and an exact visible summary order assertion. Preserve the saved records and the catalog's independent order."
---

# Phase 1 Verification Report

**Goal**

Users can install a plugin from a local marketplace in a running Pi session and continue browsing.

**Verdict**

`gaps_found`. The local install and continuation path works. One unapproved reference difference remains. A fresh browser alphabetizes the names in a marketplace's Installed summary even though the saved order and the pinned reference agree.

**Scope**

Second re-verification on `features/tui` at `0adea56d6`, with combined build inputs verified at `a01fe7156`. The prior report's 33 truths remain the score denominator. The 12 closure plans are assessed separately below.

## Goal Achievement

### Observable Truths

| Source | Truth | Status | Evidence |
| --- | --- | --- | --- |
| Roadmap 1 | Both aliases, empty guidance, argument errors and existing noninteractive behavior | VERIFIED | Register shares the browse handler. Argument validation precedes the mode guard. A1–A6 and E1–E5 exercise the public contract. A7 adds safe startup refusal. |
| Roadmap 2 | Addable Browse, distinct scoped Installed and inert catalog text | VERIFIED | C2–C7 exercise scoped raw identities and terminal cleanup. C8 and C9 include punctuation and invisible prefixes, with actual terminal columns checked. |
| Roadmap 3 | Scoped local install with trust warning, independent layer, matching effects and safe install cancellation | VERIFIED | I1–I3, I6–I8 and I10 check real artifacts and scope/layer choices. K1 checks untouched files. R5 checks both complete declaration documents. |
| Roadmap 4 | One production call, refreshed rows, accurate outcomes and safe exit | VERIFIED | Busy guard, local notification capture, pending-read result retention and scoped refresh. R1, R14, M3 and K6–K8 prove the transitions and effects. |
| Roadmap 5 | Each interaction is replayable and a changed frame or effect fails its proof | FAILED | All registered runs pass. CR-20 reproduces an unexplained frame difference on a fresh browser with existing installations. |
| 01-01 | Adjacent confirms cause one Project/Base write and result | VERIFIED | Busy guard, named regression and R1 persisted install and lock assertion. |
| 01-01 | Empty or diagnostic-only calls avoid false success and Cancel leaves both scopes intact | VERIFIED | Silent handler tests and K1/K2 footprint checks. |
| 01-01 | Equal-looking rows and diagnostics retain action-local ordering and reload facts in one result | VERIFIED | Capture retains action ordering. R11–R14 and the named paged-result owner confirm that presentation survives refresh. |
| 01-01 | Invalid flags beside surplus text stay invalid and dispatch no action | VERIFIED | Argument-first router path and A3/A6. |
| 01-01 | Both aliases and whitespace agree and noninteractive calls get list guidance | VERIFIED | A1/A2/A4/A5 and E1/E2 exercise the shared registered route. |
| 01-01 | Arguments precede mode refusal and output uses the selected transport | VERIFIED | A6 and the output isolation tests cover print, JSON and RPC. |
| 01-02 | 60×20 and 61×21 work, smaller views are inert and resize restores focus | VERIFIED | Live viewport guards, K4 and the archived resize matrix. |
| 01-02 | Equal-looking adjacent frames remain distinct and a changed focus cell fails | VERIFIED | Comparator checks transition identity and rejects changed style on equal text. |
| 01-02 | Empty fixture yields frames and missing pin, run or side fails | VERIFIED | E1/I1 probe opened independent Pi entries. Comparator controls reject missing evidence. |
| 01-02 | Ordered events and resize acknowledgments reach both hosts and drift fails | VERIFIED | Recorded input order and resize acknowledgments. The comparator self-test rejects missing and reordered transitions. |
| 01-02 | Cell comparison preserves wide cells, combining marks and 79/80 boundaries | VERIFIED | C7, terminal-sized cells and the recorded viewport sweep. |
| 01-03 | Both empty aliases stay open and unreadable catalogs are distinct | VERIFIED | E1–E4 and the empty/broken catalog owner test. |
| 01-03 | Empty, one-offer and empty Installed states remain distinct | VERIFIED | `readScope` supplies real counts. E1/E3/E4 and I1 exercise them. |
| 01-03 | Equal, clipped and canonically similar names retain raw scoped identity | VERIFIED | C2–C4/C6 and exact raw identifiers at dispatch. |
| 01-03 | Empty or control-only prose adds no action and leaves trust visible | VERIFIED | C7 and browser owner tests. |
| 01-03 | Control bytes are cleaned, wide and combining strings fit, and identifiers remain raw | VERIFIED | Control cleanup, terminal cell helpers and C5–C7 plus C9 marker-column assertions. |
| 01-03 | Escape, Ctrl+C and undersized resize leave Pi usable | VERIFIED | K4/K6 and the named late dismissal behavior. |
| 01-04 | Two scoped installations coexist, with Base/Local declaring one per scope | VERIFIED | I7/I8 and R5 exact saved state. |
| 01-04 | User fallback requires absent Project marketplace and unreadable layers refuse | VERIFIED | I3/I5/I9, `readScope` and `checkTarget`. |
| 01-04 | Scope preferences, explicit layers and pending override values survive | VERIFIED | I2/I6/I8 include false enabled and forced Local. |
| 01-04 | Confirmed choices have independent typed-equivalent effects | VERIFIED | I2/I7/I8/I10 check installations and activation, with R5 exact declaration checks. |
| 01-04 | Outcomes are accurate and second-scope install keeps the original page at Info | VERIFIED | I7 checks second-scope Info. R14 covers short and long outcomes after ignored Down during the refresh. |
| 01-04 | Interrupt, disposal and host reload leave no obsolete view or orphaned work | VERIFIED | Epoch invalidation and `settle` drain after disposal. K6–K8 and the named late-dismissal behavior exercise the lifecycle. |
| 01-05 | Every delivered visual interaction has an independent paired comparison | FAILED | The registered matrix is green. Fresh browser admission over existing, nonalphabetically installed plugins exposes CR-20. |
| 01-05 | Similar examples and same-name scope records use distinct assertions | VERIFIED | C2–C4, I7 and independent profile/example ledger keys. |
| 01-05 | Empty IDs/results fail and both production profiles run | VERIFIED | Inventory rejects missing IDs/results. Both production report streams have independent row and step counts. |
| 01-05 | Wrong scope, order, missing artifacts, early close and stale reads fail the respective journeys | VERIFIED | K9 requires the old read to settle. R5 checks the exact config and footprint. Replayed Cucumber fault reports bind each assigned failure to its assertion. |
| 01-05 | Both READMEs describe supported usage and return to the editor | VERIFIED | K10 and the owner tests verify the documented parent path, including after operations. |

### Gap Closure Plans and Review Disposition

| Plan or review finding | Status | Evidence |
| --- | --- | --- |
| 01-06, CR-01 | VERIFIED | Left and Right have fixed targets. Tab and reverse Tab cycle. M3-left/arrows/tab/reverse check distinct inputs and the unchanged cancellation footprint. |
| 01-07, CR-02 | VERIFIED | Both M4 races reject a stale removal expectation under the write lock before either mutation branch. Typed uninstall remains covered without the browser expectation. |
| 01-08, CR-03/04 and WR-01 | VERIFIED | C8/C9 cover source and prose display. C10 keeps the component summary at 60×20, and Info exposes the full cleaned text. |
| 01-09, CR-05/09 | VERIFIED | The effective layer uses the explicit Local value or Local-only declaration. M5 and M6 prove the intended layer, retained installation and unchanged reload. |
| 01-10, CR-06/07/08 | VERIFIED | R11–R13 retain ordered diagnostics, distinguish committed disabled state, and page through the last warning under D-PBT-05. |
| 01-11, CR-10/12 | VERIFIED | R9 uses the fresh unavailable reason. K9 verifies the old inspection settles after the newer one before opening Info on the newer selection. |
| 01-12, CR-11 | VERIFIED | K10 installs, removes and refuses on the selected scoped route. Back restores the correct catalog, marketplace and root. |
| 01-13, CR-13 | VERIFIED | Both R5 cases compare the entire changed document and unchanged files. The production audit rejects additional keys and lost declarations. |
| 01-14, CR-14/15 | VERIFIED | Structured labels cover both punctuation cases and preserve the private identity check. `safeProse` handles combining and default-ignorable prefixes after wrapping. C8 and C9 assert source text and terminal columns. |
| 01-15, CR-16 | VERIFIED | `handleInput` preserves pending feedback through ignored keys and the first result render. R14 proves release order, a single write, the full final warning and refreshed focus. A fresh named paged-result test passed. |
| 01-16, CR-17 | VERIFIED | The marker appears when Pi's inverse style leaves the label unchanged. M3-plain proves both visible selections and both file outcomes. D-PBT-06 authorizes the single marker cell. |
| 01-17, WR-02 | VERIFIED | Selector registers the restored folder separately and deduplicates overlap with the parent. A fresh exact replay matched 11 transitions. The full matrix and raw production reports pass for their registered cases. |
| Review CR-18 | VERIFIED | Invalid stored hosted and URL sources throw a typed error with the raw address omitted. Browse uses the actual scope and constructs a fresh public diagnostic. A7 includes both cases and verifies unchanged files and zero requests. |
| Review CR-19 | VERIFIED in the reported route | Snapshots are held by scope and marketplace. K10-reopen preserves order across leaving and reentering the marketplace inside the same browser. Fresh owner test passed. CR-20 concerns the initial snapshot of a newly opened browser. |
| Review WR-03 | VERIFIED | Fixtures record both source kind and raw value. The audit compares them to Gherkin and Pi reads back the stored entry. The hosted relative path is blocked under D-PL5-32. |
| Review WR-04 | VERIFIED | Both readers identify rows with the two complete labels. The CancelTools regression frames passed for marker and inverse cues. |

### Required Artifacts and Key Links

| Plans | Wiring and evidence | Status |
| --- | --- | --- |
| 01-01, 01-03, 01-04 | `register.ts` injects the real handlers into `browse.ts`. The Pi-owned custom component sends raw scoped choices through typed parsing, generation gating and operation-local capture. The public cases send keys to real Pi. | WIRED |
| 01-02, 01-05, 01-13, 01-17 | `tui-reference.mjs` loads the immutable Git tree into its own home. `pi-tui.ts` records both terminals and `tui-compare.mjs` checks independent frames. Case audits bind Cucumber examples and raw messages to production assertions and faults. | WIRED, with CR-20 outside the current matrix |
| 01-06, 01-07, 01-09, 01-16 | Browser choices reach typed layer selection or the locked removal expectation. The removal renderer and cell oracle agree with the key used. | WIRED |
| 01-08, 01-14 | `readScope` passes a structured safe label to marketplace and Source views. Private identity goes to `checkTarget`. The renderer quotes reserved row markers and Cucumber observes terminal cells. | WIRED |
| 01-10, 01-11, 01-12, 01-15 | Production rows yield ordered notice lines. Inspection and refresh rebind the scoped selection, and `feedback` consumes them as inline or paged results. | WIRED |
| Review CR-18 and CR-19 | State readers carry typed failure scope to startup notification. `marketPages` retains scope identity and order across reconciliation. The first call seeds the marketplace Installed field from sorted rows. | WIRED, with initial-order mismatch CR-20 |

The GSD artifact and key-link queries covered all 17 plans. The original `features/plugin/browse.feature` path in 01-01, 01-03 and 01-04 moved to active features under `features/plugin/tui/`. The older 01-08 `redactCredentials` pattern moved into the structured `marketplaceSource` formatter. The literal link checker misses relative imports and test-step bindings. The current imports, injected callbacks and executed scenarios establish the links above.

### Data-Flow Trace

| Surface | Source and consumer | Status |
| --- | --- | --- |
| Browse and Installed rows | Scoped records, configuration and real list payload → `readScope` → browser lists and raw operation identity | FLOWING |
| Marketplace Installed summary | Sorted list payload → `MarketplaceEntry.plugins` → initial `marketPages` → Installed field | FLOWING with ordering defect CR-20 |
| Source display and install authority | Parsed record → public formatter and separate private identity → browser text and fresh target check | FLOWING |
| Outcome, warnings and refresh | Typed handler presentation → one action capture → browser notice → inline or full result, with current rows from refreshed storage | FLOWING |
| Visual parity and production outcomes | Independent fixed pin and running extension → terminal cells; real files and host behavior → Cucumber assertions and raw reports | FLOWING |

### Requirements Coverage

All nine Phase 1 IDs match `REQUIREMENTS.md` and PLAN frontmatter. No orphaned requirement was found.

| Requirement | Status | Evidence |
| --- | --- | --- |
| PBN-01 | SATISFIED | A/E cases prove both entry points and the persistent empty browser with guidance. |
| PBN-02 | SATISFIED | A1–A6 preserve argument precedence and print, JSON and RPC behavior. |
| PBC-01 | SATISFIED | C2–C4/C6 and I7 show addable Browse and distinct scoped Installed records, even with identical names. |
| PBC-06 | SATISFIED | C5–C10 and A7 establish inert text, real terminal marker positions, preserved dispatch identity and safe source presentation. |
| PBO-01 | SATISFIED | R1 and R11–R14 prove one production action, fresh rows and complete outcomes. M3/M4 prove visible and scoped removal choices. |
| PBO-07 | SATISFIED | K4/K6–K8 and the disposed-epoch and late-rejection checks verify return to usable Pi. |
| PBL-02 | SATISFIED | I2/I7/I8/I10 and R5 verify both scopes, layers, activation, companion artifacts and exact saved effects. |
| PBV-01 | BLOCKED | The fresh browser Installed summary diverges from the pinned view with preexisting installs. CR-20. |
| PBV-02 | BLOCKED ON COVERAGE | K10-reopen proves the within-overlay return branch. An independent production scenario for the fresh-overlay ordering boundary is missing. CR-20. |

### Behavioral Spot-Checks and Probe Execution

| Check | Result |
| --- | --- |
| Named tests for marketplace reentry, held paged result, rejected hosted startup source, and the CancelTools frame | PASS. `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern …` ran the browser, browse handler and architecture owners. |
| `node scripts/tui-browser-cases.mjs --test-audit` | PASS, six tests including the wrong stored kind and independently keyed proofs. |
| `node scripts/tui-browser-cases.mjs --audit-cases <reports>` on the raw report directory | PASS. The replayed streams contain 124 Adapter and two Builtin assertion failures at their assigned steps. Their clean reruns pass 2,697 and 31 steps. |
| `node .claude/gsd-core/bin/gsd-tools.cjs run-with-timeout 30 -- node scripts/tui-compare.mjs --case K10-refuse-restored-60x20-dark-color` | PASS. One restored folder, 11 matched transitions. |
| Fresh 100×32 paired probe with two existing installations | FAIL. Stored keys and the pinned Installed row show `lib, app`. Actual Pi shows `app, lib`. Reading both views leaves the stored plugins map unchanged. |
| Archived paired and production gates | Verified matrix at `96c43ea61` against `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. All 1,771 distinct folders and 16,876 planned transitions passed. K10-reopen covers 16 folders and 290 transitions. The archived reference probe and 14 comparator tests passed. |
| Retained combined `npm run check` at `a01fe7156` | PASS, Node v26.15.1, `TEST_CONCURRENCY=1`. Adapter passed 2,761 scenarios with seven macOS skips. Builtin passed all 251. Direct coverage passed for 409 records. The compared build inputs match the reviewed head. |

#### Reproduce CR-20

Use the existing `withReference` and `withPair` helpers in `scripts/tui-reference.mjs` with `{ columns: 100, rows: 32, theme: "dark" }`. Pass this fixture.

```js
const plugins = ["lib", "app"].map(name => ({ name, market: "tools", version: "1.0.0" }));
const fixture = {
  markets: [{ name: "tools", scope: "project" }],
  plugins,
  installations: plugins.map(({ name, market }) => ({
    name, market, scope: "project", enabled: true
  })),
  declarations: []
};
```

The production helper installs both through the typed commands, in fixture order. Read the real persisted marketplace with `readMarketplaceRecord(join(actual.sandbox.cwd, ".pi"), "tools")`. Open `/browser-prototype` on the expected side and `/claude:plugin browse` on the actual side. After each browser opens, press Right twice and Enter on `tools [project]`. Compare the Installed rows and read the persisted map again.

```text
Stored: lib, app
/browser-prototype -> Installed:   lib, app
/claude:plugin browse -> Installed:   app, lib
```

`orderPluginListBlocks` sorts names for the list at `orchestrators/plugin/list-orphan-fold.ts:50`. `readScope` maps those rows into the browser at `edge/handlers/plugin/browse.ts:102`. `marketPage` takes its initial names from those rows at `edge/browser/plugin-browser.ts:321`. The pin iterates the scoped installation map at `.planning/spikes/029-plugin-browser-terminal/terminal.mjs:3661`. The current K10-reopen regression reaches the marketplace through a browser that already observed the install. The fresh probe supplies independent evidence for this separate boundary.

### Anti-Patterns and Evidence Classification

| Finding | Severity | Impact |
| --- | --- | --- |
| CR-20, initial Installed summary | BLOCKER · reference difference | An actual terminal mismatch violates PBV-01. The production case inventory lacks this boundary. Saved installation and install behavior remained correct. |
| CR-18, CR-19 in the reported route, WR-03 and WR-04 | RESOLVED | Scoped startup error, live reentry order, fixture kind and removal button identification have substantive fixes and public or harness proof. |

The scan found no unresolved debt marker, stub or disabled test that served as a sole source of proof. The comparator obtains expected frames from the pin in a separate Pi process. State and footprint assertions use real production files. The evidence gate permits CR-20 because it is directly reproducible and the gap-closure round changed the affected browser file.

### Advisory (New Scope, Unevidenced)

None.

### Decision Coverage and Staged Controls

The GSD context coverage query found no trackable decisions in `01-CONTEXT.md`. D-PBT-01, D-PBT-02 and D-PBT-04 require the documented pin comparison and distinct production effect evidence. D-PBT-03 covers Autoapply Inherit in Phase 7. D-PBT-05 permits the full result document until Phase 3. D-PBT-06 permits a selection marker only when inverse styling has no effect. The [staged control inventory](01-CASES.md#controls-that-span-phases) also records the temporary hidden controls and Prune path, with their expiry. No later phase specifically defers the ordering of the already delivered Installed summary.

### Prohibition Review

The 15 plan prohibitions use judgment-tier verification. The source and recorded effects support all 15 provisionally. **unverified-prohibition — human review recommended** for those 15 judgments. Drop-only consent is checked under the lock. Typed scope and layer govern authority. Private identity, inert display, offline empty browsing, authentic production evidence, and action-local feedback remain supported by the scoped checks above. Prior CR-17 is closed by the visible cue and both outcome proofs.

## Gaps Summary

Carry persisted installed names in scoped order into a fresh marketplace browser snapshot. Preserve the independent catalog sort and the working within-browser return path. Prove the first view against the pin and the real saved state in a new regression scenario.

_Verified by gsd-verifier._
