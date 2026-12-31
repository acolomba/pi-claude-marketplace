---
phase: 08-import-reset-and-command-help
verified: 2026-12-31T08:23:11Z
status: human_needed
score: 44/45 must-haves verified
covered_files: [".fallowrc.json",".planning/phases/01-persistent-browser-and-first-install/01-CASES.md",".planning/phases/02-search-and-navigation/02-CASES.md",".planning/phases/03-fetch-messages-and-reload/03-CASES.md",".planning/phases/04-compatibility-and-batch-installs/04-CASES.md",".planning/phases/05-installed-plugin-management/05-CASES.md",".planning/phases/06-marketplace-management/06-CASES.md",".planning/phases/07-pending-and-autoapply/07-CASES.md",".planning/phases/08-import-reset-and-command-help/08-01-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-01-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-02-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-02-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-03-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-03-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-04-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-04-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-05-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-05-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-06-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-06-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-07-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-07-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-08-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-08-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-09-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-09-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-10-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-10-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-11-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-11-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-12-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-12-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-13-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-13-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-14-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-14-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-15-PLAN.md",".planning/phases/08-import-reset-and-command-help/08-15-SUMMARY.md",".planning/phases/08-import-reset-and-command-help/08-CASES.md",".planning/phases/08-import-reset-and-command-help/08-REVIEW-FIX-2.md",".planning/phases/08-import-reset-and-command-help/08-REVIEW-FIX-3.md",".planning/phases/08-import-reset-and-command-help/08-REVIEW-FIX.md",".planning/phases/08-import-reset-and-command-help/08-SECURITY.md",".planning/phases/08-import-reset-and-command-help/08-VALIDATION.md","README.es.md","README.md","docs/interactive-tui-harness.md","extensions/pi-claude-marketplace/bridges/mcp/unstage.ts","extensions/pi-claude-marketplace/edge/browser/browser-session.ts","extensions/pi-claude-marketplace/edge/browser/command-help.ts","extensions/pi-claude-marketplace/edge/browser/footer-hints.ts","extensions/pi-claude-marketplace/edge/browser/open-pages.ts","extensions/pi-claude-marketplace/edge/browser/operation.ts","extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts","extensions/pi-claude-marketplace/edge/browser/retry.ts","extensions/pi-claude-marketplace/edge/completions/provider.ts","extensions/pi-claude-marketplace/edge/flag-catalog.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/import.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts","extensions/pi-claude-marketplace/edge/register.ts","extensions/pi-claude-marketplace/orchestrators/import/execute.ts","extensions/pi-claude-marketplace/orchestrators/import/index.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts","extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts","extensions/pi-claude-marketplace/orchestrators/reset/reset.ts","extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts","extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/persistence/state-io.ts","features/lib/plugin-picker.ts","features/plugin/command-completion.feature","features/plugin/import.feature","features/plugin/reset-upgrade.feature","features/plugin/shared-scope-roots.feature","features/plugin/state-generation-refusal.feature","features/plugin/tui/add-marketplace.feature","features/plugin/tui/autoapply.feature","features/plugin/tui/bootstrap.feature","features/plugin/tui/browse.feature","features/plugin/tui/configure.feature","features/plugin/tui/filters.feature","features/plugin/tui/help.feature","features/plugin/tui/import.feature","features/plugin/tui/install-many.feature","features/plugin/tui/messages.feature","features/plugin/tui/navigation.feature","features/plugin/tui/operations.feature","features/plugin/tui/pending.feature","features/plugin/tui/pointer.feature","features/plugin/tui/reload-now.feature","features/plugin/tui/remove-marketplace.feature","features/plugin/tui/reset.feature","features/plugin/tui/retry.feature","features/plugin/tui/search.feature","features/plugin/tui/selection.feature","features/plugin/tui/terminal.feature","features/plugin/tui/uninstall.feature","features/plugin/tui/update-marketplace.feature","features/step_definitions/mcp-configuration.steps.ts","features/step_definitions/plugin/import.steps.ts","features/step_definitions/plugin/operations.steps.ts","features/step_definitions/plugin/picker.steps.ts","features/step_definitions/plugin/reset.steps.ts","scripts/tui-browser-cases.mjs","scripts/tui-browser-evidence.json","scripts/tui-case-audit.mjs","scripts/tui-case-proof.mjs","scripts/tui-compare.mjs","scripts/tui-gherkin.mjs","scripts/tui-reference.mjs","scripts/tui-scenarios.mjs","test/architecture/flag-catalog-drift.test.ts","test/architecture/plugin-picker.test.ts","test/bridges/mcp/unstage.test.ts","test/edge/browser/browser-session.test.ts","test/edge/browser/command-help.test.ts","test/edge/browser/footer-hints.test.ts","test/edge/browser/operation.test.ts","test/edge/browser/plugin-browser.test.ts","test/edge/browser/retry.test.ts","test/edge/completions/provider.test.ts","test/edge/flag-catalog.test.ts","test/edge/handlers/plugin/browse.test.ts","test/edge/handlers/plugin/import.test.ts","test/edge/handlers/plugin/reset.test.ts","test/edge/register.test.ts","test/orchestrators/import/execute.test.ts","test/orchestrators/import/index.test.ts","test/orchestrators/marketplace/shared.test.ts","test/orchestrators/plugin/install-flow-ledger.test.ts","test/orchestrators/reconcile/apply.test.ts","test/orchestrators/reconcile/read-pass.test.ts","test/orchestrators/reset/legacy/former-workflows.test.ts","test/orchestrators/reset/reset.test.ts","test/orchestrators/reset/sweep-removals.test.ts","test/orchestrators/reset/sweep.test.ts","test/persistence/state-io.test.ts"]
covered_digest: "v5:sha256:5a296156092d811c0d0dbe11aca3658ff109e91b72a0746cdf9b9d4ad853d4c8"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 5, total: 5, not_honored: []}
human_verification:
  - test: "Follow Import in either guide with two scopes and one failed item. Check the compact result and Messages."
    expected: "The difference between immediate selection, cancellation, skipped items and work remaining for Retry is clear."
    why_human: "The tests verify file changes and rows. A reader must judge whether the scope and recovery wording is clear."
  - test: "Use Reset with Keep data on and off. Read the Cancel-first review and an interrupted result before choosing Retry."
    expected: "The targets, exclusions, data loss, completed work and renewed consent are unambiguous. The guide clearly distinguishes immediate typed Reset."
    why_human: "Only a reader can judge whether the warning gives enough information to consent safely."
  - test: "Follow Help from a narrow list to a command and back. Use the guide to choose a layer and activate a change."
    expected: "The shortcut, flags, scope defaults, Back path and Reload guidance are easy to follow in the preferred language."
    why_human: "The terminal comparisons check placement and focus. They cannot establish discoverability or translation clarity."
---

# Phase 8 verification — Import, Reset and Command Help

Users can follow the shipped instructions to import or recover a setup and find every supported action.

Initial verification at 2026-12-31T08:23:11Z. No prior report, overrides, deferred human-check blocks or prohibitions. **human_needed** pending reader judgment on 15.1. The four roadmap criteria below organize the 45 detailed checks. Each check counts once.

## Goal achievement and requirements coverage

| Roadmap criterion | Requirement and plans | Finding |
|---|---|---|
| Import offers All, Project and User directly. All preserves each source scope. The results identify discoveries, additions, skips and failures. Escape before choosing leaves both scopes unchanged. | PBS-05 · 01–04, 14–15 | VERIFIED · SATISFIED. IM1–IM16 cover files, results, Retry and activation. |
| Reset opens one menu on All and offers Keep data. Its preview starts on Cancel and names the targets and data at risk. All selects incompatible scopes when present and both otherwise. The result reports actual rebuilds. Cancel or failure cannot start another reset. | PBS-06 · 05–09, 14–15 | VERIFIED · SATISFIED. RS1–RS20 cover consumption of consent, target drift, omissions, partial failures and fresh reviews. |
| Contextual Help and the command reference describe the current keys, flags and return paths. Each actionable entry reaches its working route. | PBN-09 · 10–15 | VERIFIED · SATISFIED. HP1–HP8 cover read-only references and Back. The command router owns execution. |
| A user following the shipped guide can complete the supported workflows, choose the intended scope and layer, recover from failure and activate the changes. Every route and option has the required comparison and scenario evidence. | PBV-03 · 01, 04, 06, 09–15 | UNCERTAIN · WARNING · NEEDS HUMAN. Route evidence passes. The remaining question is whether readers can follow the guides unaided. |

All four Phase 8 traceability rows have plans. No orphaned requirements or later milestone phase.

### Observable truths

| Plan.item | Truth | Status | Evidence |
|---|---|---|---|
| 1.1 | A single unscoped import installs the right records when the two Claude settings name the same marketplace and plugin. | VERIFIED | register.ts 229–278, handlers/plugin/import.ts 72, plugin/import.feature and IM2 scoped files |
| 1.2 | A scoped import leaves every file of the opposite scope unchanged. | VERIFIED | register.ts 229–278, handlers/plugin/import.ts 72, plugin/import.feature and IM2 scoped files |
| 1.3 | Typed output and completion stay intact. Private observations carry scoped facts without copying raw settings into Messages. | VERIFIED | register.ts 229–278, handlers/plugin/import.ts 72, plugin/import.feature and IM2 scoped files |
| 2.1 | Import sits after Autoapply. Escape restores its focus without any settings read for Import or writes. | VERIFIED | plugin-browser.ts 3425–3449 and 3741, browse.ts 173, IM1–IM4 |
| 2.2 | All is initially selected and preserves both source scopes. Project and User limit the run to the selected source. | VERIFIED | plugin-browser.ts 3425–3449 and 3741, browse.ts 173, IM1–IM4 |
| 2.3 | The operation reports the actual additions and leaves Settings and the other tabs usable. | VERIFIED | plugin-browser.ts 3425–3449 and 3741, browse.ts 173, IM1–IM4 |
| 3.1 | Import explains missing, skipped, failed and changed items without revealing private settings. | VERIFIED | browse.ts 207–311 and 1995–2022, execute.ts, IM5–IM16 including manual repairs |
| 3.2 | Retry rechecks the original intent and does not reinstall successful plugins. | VERIFIED | browse.ts 207–311 and 1995–2022, execute.ts, IM5–IM16 including manual repairs |
| 3.3 | Closing during Import preserves progress and the actual result. Only a runtime change requests Reload. | VERIFIED | browse.ts 207–311 and 1995–2022, execute.ts, IM5–IM16 including manual repairs |
| 4.1 | Keyboard and pointer still reach every tab and restore the correct Settings action. | VERIFIED | Settings rootItems, pointer.feature, navigation.feature and Z3-settings |
| 4.2 | Reload now reaches Pi even when there are no changes. | VERIFIED | Settings rootItems, pointer.feature, navigation.feature and Z3-settings |
| 4.3 | Busy input and recovery after resize cannot activate the newly inserted action. | VERIFIED | Settings rootItems, pointer.feature, navigation.feature and Z3-settings |
| 5.1 | All selects incompatible scopes or both current scopes. Explicit scope still targets exactly one. | VERIFIED | reset.ts 506–599, sweep.ts review, sweep-removals.ts and RS5–RS9, RS20 |
| 5.2 | A review makes no changes or network calls. New, replaced and newly eligible targets require a fresh review. | VERIFIED | reset.ts 506–599, sweep.ts review, sweep-removals.ts and RS5–RS9, RS20 |
| 5.3 | A partial sweep or rebuild identifies what actually changed, including data-only changes and work left after a failure. | VERIFIED | reset.ts 506–599, sweep.ts review, sweep-removals.ts and RS5–RS9, RS20 |
| 6.1 | Bare and explicit Browse refuse either incompatible scope before reading the catalog. | VERIFIED | browse.ts 1459, state-generation-refusal.feature, reset-upgrade.feature and shared-scope-roots.feature |
| 6.2 | Typed Reset, reload and reopen restore a readable older scope without touching a healthy sibling. | VERIFIED | browse.ts 1459, state-generation-refusal.feature, reset-upgrade.feature and shared-scope-roots.feature |
| 6.3 | Corrupt or newer records fail closed and shared roots still refuse writes. | VERIFIED | browse.ts 1459, state-generation-refusal.feature, reset-upgrade.feature and shared-scope-roots.feature |
| 7.1 | Reset opens on All with Keep data unchecked. Escape or Cancel leaves every file untouched. | VERIFIED | plugin-browser.ts 3262–3277 and 3455–3469, browse.ts 1964–1993, RS1–RS4 |
| 7.2 | The preview names the actual targets, data consequences and intended rebuild before the first write. | VERIFIED | plugin-browser.ts 3262–3277 and 3455–3469, browse.ts 1964–1993, RS1–RS4 |
| 7.3 | Only an explicit confirmation invokes one gated Reset. Settings and Messages report actual effects. | VERIFIED | plugin-browser.ts 3262–3277 and 3455–3469, browse.ts 1964–1993, RS1–RS4 |
| 8.1 | Generation changes after opening Browse can be recovered from Settings while ordinary writes still refuse. | VERIFIED | retry.ts 370, plugin-browser.ts 3476–3551, RS5–RS12 and RS17–RS18 |
| 8.2 | When scope or destructive contents change, no unreviewed writes occur and earlier successes remain visible. | VERIFIED | retry.ts 370, plugin-browser.ts 3476–3551, RS5–RS12 and RS17–RS18 |
| 8.3 | Retry preserves Keep data, reads fresh targets and returns to Messages. Reload activates actual rebuilt artifacts. | VERIFIED | retry.ts 370, plugin-browser.ts 3476–3551, RS5–RS12 and RS17–RS18 |
| 9.1 | The four Settings entries before Help remain in pinned order with their full notes. | VERIFIED | rootItems, reload-now.feature, navigation.feature and Z3-settings |
| 9.2 | Moving through Settings never starts a rebuild. | VERIFIED | rootItems, reload-now.feature, navigation.feature and Z3-settings |
| 9.3 | Idle and busy Reload routes keep their own effects through compact resize. | VERIFIED | rootItems, reload-now.feature, navigation.feature and Z3-settings |
| 10.1 | Settings ends with Help and every eligible page advertises the working shortcut. Text and secret fields own their input. | VERIFIED | offersHelp at 5321, commandHelp at 239, HP1–HP8 and the paired matrix |
| 10.2 | Help describes real keys, states, commands, flags, activation and recovery. A command opens only its reference. | VERIFIED | offersHelp at 5321, commandHelp at 239, HP1–HP8 and the paired matrix |
| 10.3 | Escape returns to the same command and then the original action after resize. The pin comparison has zero omitted controls. | VERIFIED | offersHelp at 5321, commandHelp at 239, HP1–HP8 and the paired matrix |
| 11.1 | Every reference matches the registered syntax, current flags, destinations and actual scope rules. | VERIFIED | flag-catalog-drift.test.ts 233–245, help.feature 56–217, HP3–HP8 and OC scenarios |
| 11.2 | Resize, scrolling, keyboard and pointer return to the correct command and originating item. | VERIFIED | flag-catalog-drift.test.ts 233–245, help.feature 56–217, HP3–HP8 and OC scenarios |
| 11.3 | Question marks stay in editable fields and no protected value appears in Help, output or history. | VERIFIED | flag-catalog-drift.test.ts 233–245, help.feature 56–217, HP3–HP8 and OC scenarios |
| 12.1 | The five Settings actions and their notes are visible. Reload now remains reachable without invoking Help. | VERIFIED | plugin-browser.ts 5344 and 6737, search.feature, terminal.feature, pointer.feature and N18 |
| 12.2 | A list question mark opens Help and returns to the original list. The same character in a field remains text. | VERIFIED | plugin-browser.ts 5344 and 6737, search.feature, terminal.feature, pointer.feature and N18 |
| 12.3 | Mouse, resize, busy actions and compact footer hints match the archived interaction. | VERIFIED | plugin-browser.ts 5344 and 6737, search.feature, terminal.feature, pointer.feature and N18 |
| 13.1 | Marketplace, install and removal prompts show only available shortcuts. | VERIFIED | add-marketplace.feature, option-status.feature, apply-after-promotion.feature, OC1–OC12 and A8-configure |
| 13.2 | Existing promotion, dependency, Configure and option status journeys still reach the intended actions. | VERIFIED | add-marketplace.feature, option-status.feature, apply-after-promotion.feature, OC1–OC12 and A8-configure |
| 13.3 | Help does not alter typed assignments, prompt eligibility, warning order or protected input. | VERIFIED | add-marketplace.feature, option-status.feature, apply-after-promotion.feature, OC1–OC12 and A8-configure |
| 14.1 | Every changed example and active route maps to real Pi evidence and a pinned journey or a precise Pi-only boundary. | VERIFIED | tui-browser-cases.mjs, tui-case-proof.mjs, tui-compare.mjs and the checks below |
| 14.2 | The comparator rejects missing hints, rows, focus, adjacent cells and transitions and saves raw frames. | VERIFIED | tui-browser-cases.mjs, tui-case-proof.mjs, tui-compare.mjs and the checks below |
| 14.3 | Each selected profile example fails at its intended assertion with a fault, then passes cleanly. Unselected fingerprints still match. | VERIFIED | tui-browser-cases.mjs, tui-case-proof.mjs, tui-compare.mjs and the checks below |
| 15.1 | Users of either guide can find each action, choose scope and layer, repair a failure and activate the changed setup. | UNCERTAIN · WARNING | README.md and README.es.md 520–522 and 800 onward, Help inventory and prior CASES links to 08-CASES |
| 15.2 | The guides distinguish immediate typed Reset from a browser preview, explain Help and match the working commands. | VERIFIED | README.md and README.es.md 520–522 and 800 onward, Help inventory and prior CASES links to 08-CASES |
| 15.3 | The prior inventories show the Phase 8 comparison exceptions as retired, preserving historic evidence. | VERIFIED | README.md and README.es.md 520–522 and 800 onward, Help inventory and prior CASES links to 08-CASES |

**Score** 44/45 verified. No unexercised state transitions.

### Required artifacts and key link verification

All 43 artifact declarations passed verify.artifacts. The literal target scan in verify.key-links recognized 2 of 43 links. The other 41 reported “Target not referenced in source”. Tracing the actual calls, test fixture bindings and evidence joins resolves these indirect links. The evidence column above maps each plan to its artifacts.

| Plans | Connection | Result |
|---|---|---|
| 01–04 | register.ts shares pluginImport with makeBrowseImport. Settings waits for a scope before runThroughGates. The typed and browser scenarios use scoped Claude settings. The pointer and Reload journeys exercise the shifted menu. | WIRED |
| 05–09 | register.ts shares pluginReset. Browse routes review and confirmation through the gate. prepareReset compares the current plan with a private one-use review. sweepScope rechecks the files. Retry obtains unfinished scopes and asks again. Startup tests exercise typed recovery. | WIRED |
| 10–13 | offersHelp controls both input and hints. The selected verb opens command-help. CatalogVerb and completionFlagEntries supply the reference. The 29 explicit Help examples check flags, unchanged files and return focus. Editor and promotion scenarios exercise existing callers. | WIRED |
| 14–15 | Production cases identify examples by title and tuple. Fault hooks, assertion sites and profile fingerprints join to the evidence ledger. The two guides match the routes. Earlier inventories link to the closure record in 08-CASES. | WIRED |

### Data-flow trace

| Value | Source and destination | Status |
|---|---|---|
| Import counts and retries | Claude settings and installation records → scoped execution observations and captured presentations → importReport → session message. pendingImportScopes rechecks manual fixes. | FLOWING |
| Reset preview and result | otherGenerationScopes and inspected files → review → guarded sweep and Apply outcomes → resetReport and Messages. A changed plan returns stale without approval. | FLOWING |
| Help and focus | Current editor and page → offersHelp → footer and dispatch. Selected verb → reference plus catalog flags → document. Escape restores the page stack. | FLOWING |

### Behavioral spot-checks

Node v26.15.1. Each named test ran separately with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '^<prefix>' test/<owner>.test.ts`. Each exited 0 with one pass.

| Owner | Prefixes checked independently | Result |
|---|---|---|
| orchestrators/import/execute | Import retries the missing declarations | PASS |
| orchestrators/reset/reset | a second scope that changes | PASS |
| edge/browser/plugin-browser | Import keeps its focus and accepts just one submission · Reset with All keeps the review private · Reset asks again for only the unfinished scope · Enter before a resized Reset question · Help keeps the selected command | PASS ×5 |

Four direct adapter Cucumber launches reached the nine-second spot-check limit before reporting results (exit 124). I checked their individual green and injected-fault records in `/var/tmp/pbt/pbt-08-evidence-YsZFG6`. Import keeps the scope passed 33 steps, Reset starts with Cancel 44, Reset retries only unresolved recovery work 25 and Help keeps the same command after rewrap 44. Each failed once with its fault. These are recorded passes. The evidence run at caf087709 differs from 6f5a395f3 only in the ledger, and its evidence.json matches that ledger byte for byte.

### Probe execution

No shell probes declared or found. The 30-second wrapper for `node scripts/tui-reference.mjs --probe` exited 124 after two passes. Running the same probe directly finished in 30.3 seconds with exit 0 and all three tests passing. E1 and I1 opened distinct reference and production terminals with separate homes at pin a0b0e3cbfb846f1d7d836abd227ca34d931dd849.

### Test quality audit

| Files | Requirements | Assertion strength and provenance | Verdict |
|---|---|---|---|
| tui/import.feature and tui/reset.feature | PBS-05, PBS-06 | Multi-step scope snapshots, actual writes, activation and remaining actions | PASS |
| tui/help.feature and flag-catalog-drift.test.ts | PBN-09 | Independent signatures, flags, key handling and return identity | PASS |
| tui-browser-evidence.json and tui-compare.mjs | PBV-03 | 694 adapter and 30 builtin active profile proofs. Independent pin plus Pi assertions for differences | PASS |

I parsed both clean reports and counted 16,455 adapter and 703 builtin passing steps, with no skips. The fault runs produced 694 and 30 failures. No disabled requirement cases, circular expectations or insufficient assertions found. The harness writes input fixtures and observations. The archived renderer supplies independent expected frames.

I compared all eight logs in `/var/tmp/pbt/pbt-08-matrix-IIoPGW` with expected.json. The 10,904 unique folder names match exactly, with 128,076 matched transitions. The focus and control negatives show cell differences and the transition negative reports 11 frames against 12. In `/var/tmp/pbt/pbt-08-full-nBTIHz`, the recorded check:merge and test:cucumber passes at 6f5a395f3 include 594 coverage records and 5,070 adapter plus 384 builtin scenarios. The non-planning diff is empty and untracked files are planning Markdown. I reused these results.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts.

### Anti-patterns found

No blocking debt marker or user-visible stub. Empty collections guard unavailable actions and empty pages. The permission-dependent skip in reconcile/apply.test.ts concerns filesystem permissions. It does not disable a Phase 8 scenario. The temporary-directory template and Unicode escape example are literals.

### Human verification required

#### 1. Import

**Test** Follow Import in either guide with two scopes and one failed item. Check the compact result and Messages.

**Expected** The difference between immediate selection, cancellation, skipped items and work remaining for Retry is clear.

**Why human** The tests verify file changes and rows. A reader must judge whether the scope and recovery wording is clear.

#### 2. Reset

**Test** Use Reset with Keep data on and off. Read the Cancel-first review and an interrupted result before choosing Retry.

**Expected** The targets, exclusions, data loss, completed work and renewed consent are unambiguous. The guide clearly distinguishes immediate typed Reset.

**Why human** Only a reader can judge whether the warning gives enough information to consent safely.

#### 3. Help and activation

**Test** Follow Help from a narrow list to a command and back. Use the guide to choose a layer and activate a change.

**Expected** The shortcut, flags, scope defaults, Back path and Reload guidance are easy to follow in the preferred language.

**Why human** The terminal comparisons check placement and focus. They cannot establish discoverability or translation clarity.

### Gaps summary

No implementation blocker. The three questions above concern reader acceptance of the two guides and terminal presentation.

_Verified 2026-12-31T08:23:11Z by gsd-verifier._

## Follow-up on the four timed spot checks

The normal adapter runner passed all four named scenarios and 142 steps on 559f7f869 in 28 seconds. The report is at `/var/tmp/pbt/pbt-08-full-nBTIHz/verify-four`. The terminal and guide judgments remain open.
