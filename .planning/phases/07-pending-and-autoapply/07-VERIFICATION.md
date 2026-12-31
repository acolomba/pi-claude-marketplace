---
phase: 07-pending-and-autoapply
verified: 2026-12-31T14:30:52Z
status: passed
score: 36/36 must-haves verified
covered_files: [".planning/phases/07-pending-and-autoapply/07-01-PLAN.md",".planning/phases/07-pending-and-autoapply/07-01-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-02-PLAN.md",".planning/phases/07-pending-and-autoapply/07-02-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-03-PLAN.md",".planning/phases/07-pending-and-autoapply/07-03-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-04-PLAN.md",".planning/phases/07-pending-and-autoapply/07-04-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-05-PLAN.md",".planning/phases/07-pending-and-autoapply/07-05-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-06-PLAN.md",".planning/phases/07-pending-and-autoapply/07-06-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-07-PLAN.md",".planning/phases/07-pending-and-autoapply/07-07-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-08-PLAN.md",".planning/phases/07-pending-and-autoapply/07-08-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-09-PLAN.md",".planning/phases/07-pending-and-autoapply/07-09-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-10-PLAN.md",".planning/phases/07-pending-and-autoapply/07-10-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-11-PLAN.md",".planning/phases/07-pending-and-autoapply/07-11-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-12-PLAN.md",".planning/phases/07-pending-and-autoapply/07-12-SUMMARY.md",".planning/phases/07-pending-and-autoapply/07-CASES.md",".planning/phases/07-pending-and-autoapply/07-CONTEXT.md",".planning/phases/07-pending-and-autoapply/07-REVIEW-FIX.md",".planning/phases/07-pending-and-autoapply/07-SECURITY.md",".planning/phases/07-pending-and-autoapply/07-VALIDATION.md","README.es.md","README.md","docs/interactive-tui-harness.md","docs/json-output.md","docs/output-catalog.md","extensions/pi-claude-marketplace/edge/browser/browser-session.ts","extensions/pi-claude-marketplace/edge/browser/open-pages.ts","extensions/pi-claude-marketplace/edge/browser/operation.ts","extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts","extensions/pi-claude-marketplace/edge/browser/retry.ts","extensions/pi-claude-marketplace/edge/browser/tab-strip.ts","extensions/pi-claude-marketplace/edge/completions/provider.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/apply.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts","extensions/pi-claude-marketplace/edge/register.ts","extensions/pi-claude-marketplace/edge/router.ts","extensions/pi-claude-marketplace/edge/scope-roots-gate.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/persistence/config-write-back.ts","extensions/pi-claude-marketplace/shared/notification-wire.ts","features/lib/plugin-picker.ts","features/plugin/apply-after-promotion.feature","features/plugin/apply.feature","features/plugin/autoapply.feature","features/plugin/command-completion.feature","features/plugin/help.feature","features/plugin/missing-config.feature","features/plugin/shared-scope-roots.feature","features/plugin/state-generation-refusal.feature","features/plugin/tui/add-marketplace.feature","features/plugin/tui/autoapply.feature","features/plugin/tui/bootstrap.feature","features/plugin/tui/bulk.feature","features/plugin/tui/catalog-text.feature","features/plugin/tui/configure.feature","features/plugin/tui/fetch-many.feature","features/plugin/tui/fetch.feature","features/plugin/tui/install-many.feature","features/plugin/tui/install-partial.feature","features/plugin/tui/install-results.feature","features/plugin/tui/install-scope.feature","features/plugin/tui/install.feature","features/plugin/tui/installed.feature","features/plugin/tui/marketplace-autoupdate.feature","features/plugin/tui/marketplace.feature","features/plugin/tui/messages.feature","features/plugin/tui/navigation.feature","features/plugin/tui/operations.feature","features/plugin/tui/pending.feature","features/plugin/tui/plugin-info.feature","features/plugin/tui/pointer.feature","features/plugin/tui/prune.feature","features/plugin/tui/reinstall.feature","features/plugin/tui/reload-now.feature","features/plugin/tui/remove-marketplace.feature","features/plugin/tui/retry.feature","features/plugin/tui/search.feature","features/plugin/tui/terminal.feature","features/plugin/tui/uninstall.feature","features/plugin/tui/update-marketplace.feature","features/plugin/tui/update.feature","features/plugin/usage-errors.feature","features/step_definitions/plugin/autoapply.steps.ts","features/step_definitions/plugin/operations.steps.ts","features/step_definitions/plugin/picker.steps.ts","scripts/tui-browser-cases.mjs","scripts/tui-browser-evidence.json","scripts/tui-case-audit.mjs","scripts/tui-case-proof.mjs","scripts/tui-compare.mjs","scripts/tui-reference.mjs","scripts/tui-scenarios.mjs","test/edge/browser/browser-session.test.ts","test/edge/browser/open-pages.test.ts","test/edge/browser/operation.test.ts","test/edge/browser/plugin-browser.test.ts","test/edge/browser/retry.test.ts","test/edge/browser/tab-strip.test.ts","test/edge/completions/provider.test.ts","test/edge/completions/terminal-menu.test.ts","test/edge/handlers/plugin/apply.test.ts","test/edge/handlers/plugin/autoapply.test.ts","test/edge/handlers/plugin/browse.test.ts","test/edge/handlers/plugin/pending.test.ts","test/edge/register.test.ts","test/edge/router.test.ts","test/edge/scope-roots-gate.test.ts","test/orchestrators/reconcile/apply.test.ts","test/orchestrators/reconcile/autoapply-setting.test.ts","test/orchestrators/reconcile/config-setting.test.ts","test/orchestrators/reconcile/pending.test.ts","test/orchestrators/reconcile/read-pass.test.ts","test/orchestrators/reconcile/types.test.ts","test/persistence/config-write-back.test.ts"]
covered_digest: "v5:sha256:e9dd6c3fafca5efceae6ef7096110bbbde6528e48515e468a9b37933facad18b"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 34/36
  gaps_closed: []
  gaps_remaining: []
  regressions: []
decision_coverage:
  honored: 9
  total: 9
  not_honored: []
human_verification: []
reviewed_items:
  - test: "In a disposable Pi session, use the PN3-fast and PN12-open/configure fixtures from 07-CASES.md. Check Pending at 80×24 and 60×20. Press Ctrl+S and Enter together. During removal open the affected record, then try moving away from Info and back while the surviving copy loads."
    expected: "Tab labels or compact position, Messages count, logo and focus remain legible. The displayed scope must be confirmed before a write. Removed pages close. A surviving copy keeps Configure when available and respects later keyboard or pointer choices."
    why_human: "CR-01 and all three CR-02 iterations have regression tests. Live input timing and the visibility of the resulting focus need judgment."
  - test: "Use PN13-layer and PN13-dependent from 07-CASES.md to change a disable layer or add a dependent after preview. Review the refusal and refreshed list, then follow a partial failure through Messages and Retry."
    expected: "The new review names the controlling layer and affected dependents before another confirmation. Earlier work and reload remain visible. Retry shows only unfinished scopes."
    why_human: "CR-03 and CR-04 have file assertions. A reviewer must judge whether the consequence and recovery instructions are clear enough to authorize the next action."
  - test: "Follow the README Pending and Autoapply instructions with AA1, AA9-base and AA8-done from 07-CASES.md. Compare Settings with the bare typed command after clearing a Base value during an unrelated edit and after resolving a failed save outside the browser."
    expected: "The edited neighbor survives, the resolved retry disappears and the winning file is clear. Saving a setting is distinct from applying now and from reloading Pi."
    why_human: "CR-05 and WR-01 have deterministic tests. Human review covers the explanations in the guides and the live experience of switching between the two routes."
---

# Phase 7 — Pending and Autoapply verification

Users can reconcile installed state with configuration and control Autoapply from the browser or the typed command.

Initial verification on `features/tui` at `d522107e9` on 2026-12-30T10:21:13Z. **Initial automated verdict, before maintainer review.** All four roadmap behaviors have automated evidence. Two plan claims depend on human judgment about legibility and comprehension. No implementation blocker, untested state transition, override or separate prohibition was found.

## Combined tree verification on 2026-12-31

At `a67548cec`, Node v26.15.1, the diff from `039c81c76` excluding planning Markdown was empty. Only two untracked planning notes were present. I reused the [final gate](../08-import-reset-and-command-help/08-VALIDATION.md) and [case audit](../08-import-reset-and-command-help/08-CASES.md). Both `npm run check:merge` and `npm run test:cucumber` exited 0. The logs in `/var/tmp/pbt/pbt-08-full-tIPhMJ` confirm 594 direct coverage records, 5,070 adapter and 384 builtin scenarios, and three passing reference probes. The final comparison matched 128,076 transitions in 10,904 folders. The 724 paired checks detected each intended fault and passed cleanly. I compared the raw evidence ledger with the tracked copy byte for byte. Earlier test totals and source line numbers below refer to the original phase unless updated here.

The browser and typed routes share handler instances in `edge/register.ts:227–274`. In `edge/handlers/plugin/browse.ts:1857–1933`, the production report supplies affected rows, actionable scopes and review targets. Apply reads those scopes again. The locked check in `orchestrators/reconcile/read-pass.ts:403–407` still refuses new targets independently of Reset's separate rebuild review. The browser retains unfinished scopes and the actual reload signal. Autoapply reads four file identities and project trust through the same gated handler at `browse.ts:1944–1955,2051–2066`. Inherit deletes only an own key at `persistence/config-write-back.ts:172–182`. The completion provider still offers all three operands at the first value position.

Two individually selected tests in `test/edge/browser/plugin-browser.test.ts` passed with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern '<title>'`. They were “Help waits for Pending and restores Apply without approving it” and “Autoapply cycles the focused cell and preserves a due reload”. The updated Settings and Pending journeys exercise the additional controls and Help hints.

### Advisory (New Scope, Unevidenced)

None. No outstanding human checks or regressions.

## Goal Achievement

### Roadmap contract

The four roadmap criteria group the 36 plan truths below. Each plan truth counts once. The initial automated score was **34/36**. Maintainer acceptance of 10.1 and 12.3 brings the score to **36/36**. The three human checks include the review sign-off requested in 07-REVIEW-FIX.md.

| Criterion | Result | Supporting truths |
| --- | --- | --- |
| 1. Pending completes the tab strip. It shows read-only differences between merged configuration and actual state from the production planner. Browse checkboxes never change this plan. An empty plan explains that nothing is pending and offers no Apply action. | VERIFIED | 09.1–2, 10.2, 11.1 |
| 2. For a nonempty plan, Apply sits immediately before the list and starts focused. It runs the full plan for the selected scopes. Refresh shows remaining differences, failures and any need to reload. | VERIFIED | 06.1–3, 09.3, 11.2–3 |
| 3. The Autoapply matrix shows User and Project rows and Base and Local columns. Each cell shows On, Off or Inherit. The effective value and its source reflect defaults, precedence and project trust. | VERIFIED | 03.1–3, 04.1–3 |
| 4. The matrix and `/claude:plugin autoapply [on\|off\|inherit] [--scope user\|project] [--local]` agree. Inherit removes only the selected key and does nothing if absent. Omitting the value still reads settings. Completion, help and every result mode reflect the same behavior. | VERIFIED | 01.1–3, 02.1–3, 04.2–3, 05.1–3 |

### Observable Truths

Numbers refer to plan and truth within Phase 7. T numbers identify the individual tests run below. Other IDs are scenario bindings in `scripts/tui-browser-cases.mjs` verified against the raw reports.

| Plan | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 01.1 | A clear cannot write through aliased scope roots or across an incompatible state generation. | VERIFIED | scope-roots-gate.ts:52 classifies inherit as a write. shared-scope-roots.feature and state-generation-refusal.feature exercise flags before and after it. |
| 01.2 | Inherit removes only the selected key, even when its value was false. Missing keys and files stay untouched. | VERIFIED | config-write-back.ts:166–183 copies only for an own key and deletes that key. T1 and T13 verified false, neighboring content and unchanged file identity. |
| 01.3 | Omitting the operand reads settings. On and Off still write booleans. | VERIFIED | autoapply.ts maps on/off to booleans and routes undefined to showAutoapply. autoapply.feature:373–526 tests defaults, filters and writes. |
| 02.1 | Pi offers on, off and inherit only at the Autoapply value position. | VERIFIED | provider.ts:625–637 filters three literals only when autoapply is the sole positional. provider.test.ts:255,1580 checks remaining arguments and eligibility. |
| 02.2 | Enter runs a complete command as typed and a partial value can be completed. | VERIFIED | command-completion.feature:44 completes inh after both flags and verifies Enter, the winner and all files. provider.test.ts:1580 distinguishes complete and partial input. |
| 02.3 | Help and invalid arguments show the same bracketed usage across modes. | VERIFIED | router.ts:199 matches the handler USAGE. help.feature, usage-errors.feature and autoapply.feature:662 check the command surfaces. |
| 03.1 | Autoapply is first in Settings, with the effective summary beside the entry and below the matrix. | VERIFIED | plugin-browser.ts:3196–3207,5672 uses autoapplySummary twice. AA1 checks the Settings order and matrix. T9 verifies handler reuse and readback. |
| 03.2 | The User and Project rows each show Base and Local. The four own values remain distinct from the winner. | VERIFIED | AA1, AA2 and AA5 cover default Off, precedence and trust. T14 checks the actual User fallback. |
| 03.3 | An arrow changes focus and Space or Enter changes a single setting. Escape returns to Settings and Reload remains reachable. | VERIFIED | T6 and AA1 cycle one cell, preserve reload and return to Settings. Z3-settings reaches Reload. |
| 04.1 | Only a completed click on a cell changes that exact setting. Gutters and canceled clicks do nothing. | VERIFIED | autoapplyRows binds each rowOf cell separately. AA3-ub/ul/pb/pl test the four file effects. AA4 tests cancellation and gutters. |
| 04.2 | A lower or untrusted value can be saved successfully while a different file still decides the effective value. | VERIFIED | AA2, AA5 and AA6 distinguish a stored change from the winner and show the reason in Messages. |
| 04.3 | A refusal preserves every file. Reopening after a delayed change shows one result and the actual saved state. | VERIFIED | AA8-invalid/lock/generation/roots and AA9–10 exercise refusals, delayed completion and failed refresh. T8 verifies retired Retry. |
| 05.1 | Text, print, JSON and RPC report the selected unset file and the actual effective setting. | VERIFIED | autoapply.feature:882–959 tests the four transports. T1 checks the exact notification. Pi suppresses successful print notifications, so the print test checks exit 0, empty output and both files. |
| 05.2 | Explicit Off stays false. An inherited file has no stored value or boolean set response. | VERIFIED | autoapply-setting.ts:55–155 omits value for absence and set for inherit. autoapply.feature:550,920,940 checks explicit false against an omitted key. |
| 05.3 | Invalid or inaccessible inputs protect both layers and all neighboring keys. | VERIFIED | config-setting.ts:115–147 validates all inputs and locks the target. T7 and T10 check intervening edits. autoapply.feature:755,797 checks refusal and recovery. |
| 06.1 | A new removal, a different affected installation or an extra disable requires a fresh review. | VERIFIED | read-pass.ts:99–251,400–405 compares scoped operation, source, installation, dependent and layer identities. PN13 includes replacement at equal count and changed dependents. |
| 06.2 | Unchanged reviewed work still runs once and a refusal in a later scope cannot erase earlier effects. | VERIFIED | PN3-both and PN18 check single dispatch. T5 and PN14 preserve a committed Project effect and reload when User cannot finish. |
| 06.3 | Typed Apply keeps the complete production reconciliation and catalog convergence rules. | VERIFIED | handlers/plugin/apply.ts:33–41 forwards the optional browser guard. apply.feature checks matching installs and rerun. PN15-version checks version convergence. |
| 07.1 | An installation or fetch message still opens on the correct operation and scope. | VERIFIED | U3-scope, X6-market and X11-closed follow real operations through Messages. The registry maps the feature and ordered inputs to the observed result. |
| 07.2 | A failed or partial action still exposes the same truthful result and recovery command. | VERIFIED | H1-partial, X12-lock and X33-half check omissions, refusal and recovery. The fault ledger rejects the missing result or recovery action. |
| 07.3 | Existing destructive confirmations and Back destinations survive the tab insertion. | VERIFIED | P30-form, P31-dry, P33-kept and N34-more cover cancellation, retained dependencies and a changed removal. navigation.feature checks the parent page. |
| 08.1 | Marketplace actions still expose their actual outcomes and retained dependencies. | VERIFIED | RM1 and RT1–2 check the scoped outcome and remaining dependency after history changes. MU3-user checks the opposite scope. |
| 08.2 | Retry and Back retain their scope and settings, and Message details reveal no option values. | VERIFIED | V2-rest, V8-user and OC9 check scope, settings and privacy. The OC9 control exposes a dummy secret and fails the assertion. |
| 08.3 | Reload returns to Pi with the expected active resources. | VERIFIED | Z5-journey, V30-journey and PN19-install check the running resources after Reload. PN19-install ran under both profiles. |
| 09.1 | Pending is between Marketplaces and Messages. Its read-only plan is independent of marks and has its own scope. | VERIFIED | T15 and PN1 check separate scopes, marks, scrolling, no writes and no row command. tab-strip.ts:8–15 places Pending fourth. |
| 09.2 | A clean, empty view and a failed read are distinct. Held items stay visible and never authorize Apply. | VERIFIED | T4 and PN2/PN10 show empty, unreadable and held states. browse.ts:1542–1546 requires needsApply and a review before dispatch. |
| 09.3 | One actionable scope offers its own focused Apply button. Two offer one combined action. Both dispatch once, refresh the browser and leave activation separate. | VERIFIED | PN3-user/project/both and T2 show a single focused action immediately above rows. plugin-browser.ts:3297–3358 refreshes and separately flags reload. |
| 10.1 | Each of the six tabs is reachable by keyboard and pointer. Wide labels, compact positions, logo and Messages count stay legible. | VERIFIED | PN5–8 and T12 prove input targets, count and width behavior. The maintainer accepted check 1 on December 30. |
| 10.2 | Escape and Back retain their established meaning in search, detail pages, the Autoapply editor and the root. | VERIFIED | plugin-browser.ts:4873–4946 clears search before Back and resets the stack on tab change. navigation.feature, search.feature and AA1 exercise Escape. T3 checks an intervening choice during delayed inspection. |
| 10.3 | Earlier journeys still test their intended actions and detect a missing transition. | VERIFIED | The independent matrix matched every planned transition. The missing-transition control caught 11 of 12 frames. The final apply-after-promotion.feature uses the repaired Messages route. |
| 11.1 | Held moves, marketplace-only changes, missing Base, failed reads and retained workflow notices cannot masquerade as an empty installation or trigger unintended removal. | VERIFIED | PN10-held/base/invalid/record/retained and PN11–12 check distinct explanations, protected files and marketplace work. T4 confirms held rows cannot authorize Apply. |
| 11.2 | An enlarged destructive set returns to review. A successful scope remains successful if its sibling fails. | VERIFIED | PN13-layer/holder/dependent/swap and T5 exercise preflight and the locked read. PN14 preserves the first scope on failure. |
| 11.3 | Retry rechecks unfinished scopes and reload is due only for actual runtime changes. Apply never opens Configure. | VERIFIED | T11 and PN17 recheck remaining scopes. PN15-config leaves requires config visible. PN16 and PN19 distinguish catalog-only from runtime changes. |
| 12.1 | Every shared example has independent expected and actual frames. Every production behavior has a scenario with an assertion that detects an incorrect result. | VERIFIED | Independent pin and Pi launchers passed their probe. The four report audit reproduced 614 profile proofs covering 591 distinct examples, including intentional failures. |
| 12.2 | Pending and Autoapply are always compared. The last temporary allowances ended in Phase 8. | VERIFIED | The current comparator includes Import, Reset and Help. The Phase 7 matrices included 288 AA and 670 PN folders, with restored variants. |
| 12.3 | Readers can inspect Pending, apply the chosen scopes, clear a value or reload without confusing activation and settings. | VERIFIED | Both READMEs at lines 290–321 and 522–528 explain the steps. AA1, PN3 and PN19 verify them. The maintainer accepted check 3 on December 30. |

### Required Artifacts

The combined tree retains 44 of the 45 original declarations. Plan 03’s temporary comparison helper was deleted in `912413654` after Help shipped. The comparator now checks all Settings rows and hints directly. This fulfills the planned retirement of the exception. Source paths below are relative to `extensions/pi-claude-marketplace/`. The local case record is in the phase directory. The link and flow checks below establish how each artifact is used.

| Plan | Artifacts | Status | Verified function |
| --- | --- | --- | --- |
| 01 | `edge/scope-roots-gate.ts`, `orchestrators/reconcile/autoapply-setting.ts`, `persistence/config-write-back.ts`, `features/plugin/autoapply.feature` | VERIFIED | Mutator classification for inherit. One write and status path for booleans and Inherit. A contained patch that preserves neighboring fields. Observable typed file and result assertions. |
| 02 | `edge/completions/provider.ts`, `edge/router.ts`, `features/plugin/command-completion.feature` | VERIFIED | Position-aware suggestions. Shared command help. Real Pi menu and submission checks. |
| 03 | `features/plugin/tui/autoapply.feature`, `edge/register.ts`, `edge/browser/plugin-browser.ts`, `scripts/tui-compare.mjs` (replaces the temporary helper) | VERIFIED | Pinned shared examples and production file assertions. One handler for the typed and browser routes. Settings entry and keyboard matrix. Autoapply comparison allowance retired. |
| 04 | `edge/browser/plugin-browser.ts`, `edge/browser/browser-session.ts`, `features/plugin/tui/autoapply.feature` | VERIFIED | Cell hit regions, read errors and feedback. Safe scoped history for Autoapply. Public interaction, trust, recovery and persistence examples. |
| 05 | `features/plugin/autoapply.feature`, `docs/json-output.md`, `docs/output-catalog.md` | VERIFIED | Typed surface, no-op and failure coverage. Closed status semantics. Current usage and text examples. |
| 06 | `orchestrators/reconcile/types.ts`, `orchestrators/reconcile/pending.ts`, `orchestrators/reconcile/read-pass.ts`, `orchestrators/reconcile/apply.ts` | VERIFIED | Private reviewed target data for an optional browser guard. Targets drawn from the same production data as the displayed pending report. Final per-scope check before leaving the locked read. Safe review outcome with prior progress retained. |
| 07 | `features/plugin/tui/install-many.feature`, `features/plugin/tui/fetch-many.feature`, `features/plugin/tui/prune.feature` | VERIFIED | Batch message and scope proofs. Partial and failed fetch navigation. Destructive outcome and retry protections. |
| 08 | `features/plugin/tui/messages.feature`, `features/plugin/tui/retry.feature`, `features/plugin/tui/configure.feature`, `features/plugin/tui/marketplace.feature` | VERIFIED | History navigation and safeguards. Scoped, consent-aware retries. Safe Configure results. Retention after history clears. |
| 09 | `edge/browser/tab-strip.ts`, `edge/handlers/plugin/browse.ts`, `edge/browser/plugin-browser.ts`, `features/plugin/tui/pending.feature` | VERIFIED | Six-tab strip with wide and compact cells. Gated scoped Pending and guarded Apply callbacks. Independent Pending root and read-only layout. Public scoped difference and effect assertions. |
| 10 | `features/plugin/tui/navigation.feature`, `features/plugin/tui/pointer.feature`, `scripts/tui-browser-cases.mjs` | VERIFIED | Six-tab order, keyboard and Back cases. Physical wide and compact hits. Updated routes, case IDs, step positions and profile mappings. |
| 11 | `features/plugin/tui/pending.feature`, `edge/handlers/plugin/browse.ts`, `edge/browser/plugin-browser.ts`, `edge/browser/browser-session.ts` | VERIFIED | Scoped failures, changed reviews, lifecycle and real resource assertions. Captured command outcomes and refreshed data. Pending viewport, review and operation handling. Safe scoped history and reload need. |
| 12 | `07-CASES.md`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `docs/interactive-tui-harness.md`, `README.md`, `README.es.md` | VERIFIED | Route, decision, regression and comparison inventory. Complete case, example, profile and step bindings. Reviewed production outcome fingerprints. Current reproduction steps and staging inventory. User procedures. Matching localized instructions. |

### Key Link Verification

The GSD key-link query reported misses on all plans with “Target not referenced in source” for 33/33 links. The check missed relative imports, dependency injection and links expressed through scenarios or a common schema. For example, `plugin-browser.ts:143,5149` imports and calls `tabStrip` directly. The following traces resolve all 33 independently. The two `apply.ts` files are the edge handler and reconciliation orchestrator, respectively.

| Plan | From | To | Status | Direct evidence |
| --- | --- | --- | --- | --- |
| 01 | `autoapply.ts` | `autoapply-setting.ts` | WIRED | makeAutoapplyHandler parses the value and passes the trust, scope and layer options to showAutoapply or setAutoapply. |
| 01 | `autoapply-setting.ts` | `config-setting.ts` | WIRED | setAutoapply calls writeConfigUnderLock. guardedBase returns the checked snapshot to its callback. |
| 01 | `autoapply-setting.ts` | `config-write-back.ts` | WIRED | The callback asserts ownership before writeAutoapplyConfig. Its own-key branch deletes only autoapply, then calls saveConfig. |
| 02 | `provider.ts` | `autoapply.ts` | WIRED | autoapplyValueCompletions emits the exact VALUES keys accepted by the registered handler. command-completion.feature:44 exercises that route. |
| 02 | `router.ts` | `autoapply.ts` | WIRED | router.ts:199,351 publishes the same usage and maps the verb to autoapply. The handler supplies USAGE on parse errors. |
| 03 | `register.ts` | `browse.ts` | WIRED | register.ts:227–270 assigns the same handler to both tables. |
| 03 | `browse.ts` | `plugin-browser.ts` | WIRED | browse.ts:1643–1659 supplies readAutoapply and changeAutoapply to PluginBrowser through the captured status. |
| 03 | `browse.ts` | `autoapply.ts` | WIRED | browse.ts:1596 invokes runThroughGates for both reads and writes, then calls handlers.autoapply. |
| 04 | `plugin-browser.ts` | `browser-session.ts` | WIRED | saveAutoapply stores the absolute value and file in session.add. browser-session.ts:160 retires older same-file retries. |
| 04 | `plugin-browser.ts` | `browse.ts` | WIRED | saveAutoapply awaits a status reread. Opening Settings or its matrix loads again. T9 covers readback. |
| 04 | `tui-browser-cases.mjs` | `autoapply.feature` | WIRED | The registry binds 18 AA examples. Four AA3 faults exercise a wrong file. AA4 covers canceled clicks. |
| 05 | `autoapply.feature` | `autoapply-setting.ts` | WIRED | autoapply.feature:550–640,882–960 exercises the handler, resulting bytes and closed status through real Pi. |
| 05 | `json-output.md` | `notification-wire.ts` | WIRED | json-output.md:458 and notification-wire.ts:718 agree on enabled, files and optional source and set. output-catalog.md:6440 documents the text. |
| 06 | `apply.ts` | `apply.ts` | WIRED | handlers/plugin/apply.ts:35 forwards review only on a browser call to deps.applyReconcile. |
| 06 | `apply.ts` | `read-pass.ts` | WIRED | apply.ts:2520 passes the accepted map to openScopePass. read-pass.ts:400 rechecks it before effects. |
| 06 | `pending.ts` | `types.ts` | WIRED | pending.ts:514–517 uses reviewScope on the settled preview. The same typed PendingReview is used in read-pass.ts. |
| 07 | `install-many.feature` | `tui-scenarios.mjs` | WIRED | U3-scope and the other install-many examples use registry routes and the shared replay driver. |
| 07 | `prune.feature` | `tui-browser-cases.mjs` | WIRED | Nine prune examples retain individual identities and faults including P33-kept. |
| 08 | `messages.feature` | `tui-scenarios.mjs` | WIRED | G3-scope and X31-message replay history navigation. The paired inputs and Pi outcome checks use the same case IDs. |
| 08 | `retry.feature` | `tui-browser-cases.mjs` | WIRED | The registry maps 40 retry examples including V2-rest. The audit checks titles, tuples and assertion indices. |
| 09 | `register.ts` | `browse.ts` | WIRED | register.ts:228–249,267–268 supplies the same pending and pluginApply functions in both places. |
| 09 | `browse.ts` | `pending.ts` | WIRED | browse.ts:1517–1551 captures the gated handler report and private review through handlers/plugin/pending.ts:42. |
| 09 | `browse.ts` | `apply.ts` | WIRED | browse.ts:1554–1594 runs preflight then passes the accepted scopes and review callback to pluginApply. |
| 09 | `plugin-browser.ts` | `tab-strip.ts` | WIRED | PluginBrowser uses tabAfter and tabStrip to open Pending by keys and hit targets. T12 checks compact neighbors. |
| 10 | `navigation.feature` | `tui-browser-cases.mjs` | WIRED | The scenario index maps 12 navigation examples and 12 pointer examples by title and example tuple. |
| 10 | `tui-browser-cases.mjs` | `tui-compare.mjs` | WIRED | tui-compare.mjs captures both sessions, checks each transition against the scheduled input and compares terminal cells. |
| 10 | `tab-strip.ts` | `tab-strip.test.ts` | WIRED | tab-strip.test.ts:36–91 exercises wraps, widths, positions and count labels with real button callbacks. |
| 11 | `plugin-browser.ts` | `browse.ts` | WIRED | applyPending passes the scope map and args to the adapter. Its result supplies reload, lines, failure and remaining scopes. |
| 11 | `plugin-browser.ts` | `browser-session.ts` | WIRED | plugin-browser.ts:3317–3358 calls session.changed on reload, stores one message and amends it on refresh failure. |
| 11 | `plugin-browser.ts` | `retry.ts` | WIRED | retry.ts:440 excludes Apply from generic retries. The browser’s dedicated reviewApply intersects remaining scopes with current actionable plans. T11 checks the second read. |
| 12 | `tui-browser-cases.mjs` | `pending.feature` | WIRED | The registry binds 36 Pending examples. PN3-fast, PN13-layer and PN12-configure verify three review regressions. |
| 12 | `tui-case-proof.mjs` | `tui-browser-cases.mjs` | WIRED | The proof driver selects registered cases and injects the named fault at the nominated outcome. The paired reports reproduced each failure. |
| 12 | `tui-case-audit.mjs` | `tui-browser-evidence.json` | WIRED | runAudit validates the compiled inventory and compares computed report entries against the committed ledger. Both files were byte-identical. |

### Data-Flow Trace (Level 4)

| Value | Production source and use | Status |
| --- | --- | --- |
| Pending rows and permission | The merged Base and Local declarations, state and catalog verdict feed the settled preview in pending.ts:514. needsApply at 634 controls authorization. browse.ts:1517–1551 adds dependent names and removes private identities. pendingRows at 5586 clips visible rows and adds scope. | FLOWING |
| Selection, progress and activation | The filtered scope map in pendingItems feeds applyPending. The review runs again inside read-pass.ts:400. Captured outcomes supply reload, failure and remaining scopes. session.add keeps one result. renewAfterApply and refreshPending reread catalog and plan. | FLOWING |
| Four cells and winner | loadConfigFiles reads Project Local, Project Base, User Local and User Base. effectiveAutoapply uses the first explicit value in the trusted view and defaults to Off. The status retains own values. autoapplyRows renders the matrix and summary from that read. | FLOWING |
| Save and command results | The selected absolute operand and file reach the same gated handler for both routes. writeConfigUnderLock calls the atomic writer with the checked config. A new read supplies the result. notification-dispatch.ts:395 emits the status, notification-grammar.ts:1496 formats it and notification-json.ts:278 maps wire fields. | FLOWING |

### Behavioral Spot-Checks

Each row ran separately with Node v26.15.1 and `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern "<title>" test/<module>.test.ts`. Each printed the named test, one pass, zero skipped, exit 0 in under four seconds. The initial file-only reporter output was insufficient to identify the executed title.

| ID | Module | Exact test title | Result |
| --- | --- | --- | --- |
| T1 | `edge/handlers/plugin/autoapply` | inherit clears the project local file when both flags come first | PASS |
| T2 | `edge/browser/plugin-browser` | Enter waits until Pending shows ❯ Apply Project changes | PASS |
| T3 | `edge/browser/plugin-browser` | Apply follows the User copy and selects Info after clicking away and back | PASS |
| T4 | `edge/handlers/plugin/browse` | Pending keeps advisories without giving held or unreadable work an Apply action | PASS |
| T5 | `orchestrators/reconcile/apply` | reports the committed Project disable when User expands after the preview | PASS |
| T6 | `edge/browser/plugin-browser` | Autoapply cycles the focused cell and preserves a due reload | PASS |
| T7 | `orchestrators/reconcile/config-setting` | a clear sees the setting and other edits made while it waits for the lock | PASS |
| T8 | `edge/browser/plugin-browser` | Opening a failed Autoapply message retires Retry when its file matches | PASS |
| T9 | `edge/handlers/plugin/browse` | Autoapply uses the typed command and reads all files after a write | PASS |
| T10 | `orchestrators/reconcile/config-setting` | Inherit gets the Base edit seen by the guard | PASS |
| T11 | `edge/browser/plugin-browser` | Retry reviews the whole unfinished scope and checks it again before showing Apply | PASS |
| T12 | `edge/browser/tab-strip` | shows only Pending below 80 columns, between arrows to its neighbors | PASS |
| T13 | `persistence/config-write-back` | leaves the same file in place when it has no autoapply key | PASS |
| T14 | `orchestrators/reconcile/autoapply-setting` | inherit reports the user base value when Pi does not trust the project | PASS |
| T15 | `edge/browser/plugin-browser` | Pending reads once and filters scrolled changes without touching marks or running a row | PASS |

### Probe Execution

No shell probes were declared or discovered. The phase designates a JavaScript reference probe and evidence audit.

| Command | Result | Status |
| --- | --- | --- |
| `node scripts/tui-reference.mjs --probe` | Three tests passed, including separate ready PTYs and homes for E1 and I1 against pin `a0b0e3cbf`. The sandbox denied Git spawn. Outside it, two 30-second wrappers expired. The same probe with the phase temporary directory and a 180-second outer limit exited 0. The terminal test took 30.7 seconds. | PASS |
| `node scripts/tui-browser-cases.mjs --audit-cases /var/tmp/pbt/pbt-07-evidence-iglrG5` | The initial nine-second limit expired. With the 30-second probe budget it exited 0 in 13.5 seconds. The replay validated 589 adapter and 25 builtin fault and recovery pairs, 11,515 and 482 clean steps respectively. | PASS |

### Combined checks and test quality

The three recorded head files match `72e6a17d9`. At initial verification the diff to that checkout was empty outside planning Markdown and the only prior untracked files were two planning notes. The following same-input checks were reused under local-verification. The full suites were not rerun.

- `/var/tmp/pbt/pbt-07-full-Edpxot` contains the merge gate with 593 direct coverage records, module log, 4,939 passing adapter and 379 passing builtin scenarios, plus dark and light TUI passes both in the checkout and standalone. The negative controls detected missing focus, a changed control and a lost transition.
- I compared the inventory in `pbt-07-matrix-iEzwSt/expected.json` with all four matrix reports listed in 07-CASES.md. All 9,240 folders occur exactly once, with 108,564 matched transitions and no failed or incomplete folder. At 80×24 PN1 shows the six labels with Apply above the first row. At 60×20 AA1 shows compact navigation, one focus marker and four text values without nested borders. The 59×20 frame requests a resize.
- The regenerated ledger in `pbt-07-evidence-iglrG5` matches the tracked ledger byte for byte. The proof driver changes the observed state or screen before a designated outcome following a real action. The reference launcher verifies the pinned source against Git. Production-only assertions cover effects beyond the shared prefix.

### Test Quality Audit

| Tests | Requirement | Active | Skipped | Circular | Strongest assertion | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| tui/pending.feature | PBS-01, PBS-02 | 36 examples | 0 | 0 | Screen, scoped file effects and runtime activation | PASS |
| tui/autoapply.feature | PBS-03, PBS-04 | 18 examples | 0 | 0 | All four file targets, retained sibling edits and retry lifecycle | PASS |
| tui/navigation.feature, tui/pointer.feature | PBN-03 | 24 examples | 0 | 0 | Keyboard and pointer targets, resize and Back | PASS |
| autoapply.feature, command-completion.feature, help.feature and usage-errors.feature | PBS-04 | Active in combined suite | 0 | 0 | Explicit outputs, file bytes and submission | PASS |
| Changed source pairs and migrated browser features | All five | 22 test modules plus public journeys | 0 | 0 | Identity, ordering, refusal and recovery | PASS |

No disabled requirement tests, circular expectations or insufficient assertions found. File writes in owner tests build inputs and controlled races. The print success assertion deliberately checks silence plus resulting file contents. At the extension boundary the text transport still sends the same notification.

### Requirements Coverage

| ID | Plans | Requirement | Status | Evidence |
| --- | --- | --- | --- | --- |
| PBN-03 | 03, 04, 07–10, 12 | Six roots, pointer, keyboard and contextual Escape | SATISFIED | PN5–8, T3, T12 and migrated journeys |
| PBS-01 | 06, 09–12 | Production read-only difference list, independent marks and empty state | SATISFIED | PN1–2, PN10, T4, T15 |
| PBS-02 | 06, 09, 11, 12 | Focused scoped Apply and refreshed failure and activation state | SATISFIED | PN3, PN13–19, T2, T5, T11 |
| PBS-03 | 03, 04, 10, 12 | Matrix, precedence and trust | SATISFIED | AA1–6, T6, T14 |
| PBS-04 | 01–05, 12 | Shared writes, inheritance, bare read, help, completion and result modes | SATISFIED | T1, T7–10, T13, typed cases and AA3 |

All five IDs assigned in REQUIREMENTS.md are claimed. No orphaned requirement or deferred Phase 7 gap was found. Phase 8 covers Import, Reset, Help and the final guide review.

### Decision Coverage

The parser could not read the unnumbered decisions. Manual coverage is 9/9. I traced the four Pending decisions to 06, 09 and 11, the three Autoapply decisions to 01–05, and the two production-reuse choices to register.ts and browse.ts. Phase 8 removed the final control exceptions.

### Anti-Patterns Found

No blocker. Empty arrays in the changed paths are loading states or accumulators populated from the handler results. The Unicode escape example in plugin-picker.ts and the mktemp templates in the guide are literal syntax. No unresolved implementation debt marker, console-only handler or disconnected data path was found.

The security boundary remains per scope and child operation. A writer outside those locks can edit again after release. Apply preserves earlier committed work when a later scope needs review. The tests verify this boundary without assuming a cross-scope rollback.

### Human verification reviewed on 2026-12-30

#### 1. Scope, focus and layout

**Test** In a disposable Pi session, use the PN3-fast and PN12-open/configure fixtures from 07-CASES.md. Check Pending at 80×24 and 60×20. Press Ctrl+S and Enter together. During removal open the affected record, then try moving away from Info and back while the surviving copy loads.

**Expected** Tab labels or compact position, Messages count, logo and focus remain legible. The displayed scope must be confirmed before a write. Removed pages close. A surviving copy keeps Configure when available and respects later keyboard or pointer choices.

**Why human** CR-01 and all three CR-02 iterations have regression tests. Live input timing and the visibility of the resulting focus need judgment.

#### 2. Changed plan and recovery

**Test** Use PN13-layer and PN13-dependent from 07-CASES.md to change a disable layer or add a dependent after preview. Review the refusal and refreshed list, then follow a partial failure through Messages and Retry.

**Expected** The new review names the controlling layer and affected dependents before another confirmation. Earlier work and reload remain visible. Retry shows only unfinished scopes.

**Why human** CR-03 and CR-04 have file assertions. A reviewer must judge whether the consequence and recovery instructions are clear enough to authorize the next action.

#### 3. Settings, Inherit and activation

**Test** Follow the README Pending and Autoapply instructions with AA1, AA9-base and AA8-done from 07-CASES.md. Compare Settings with the bare typed command after clearing a Base value during an unrelated edit and after resolving a failed save outside the browser.

**Expected** The edited neighbor survives, the resolved retry disappears and the winning file is clear. Saving a setting is distinct from applying now and from reloading Pi.

**Why human** CR-05 and WR-01 have deterministic tests. Human review covers the explanations in the guides and the live experience of switching between the two routes.

### Gaps Summary

No blocking implementation gap. The three checks above cover human acceptance of the terminal presentation, review fixes and guide clarity. No prior report or overrides were present.

_Verified 2026-12-30T10:21:13Z by gsd-verifier._


## Maintainer acceptance

On 2026-12-30 the maintainer chose A for each of the three groups, then authorized Phase 8.

1. Accept compact Pending and the scope and focus safeguards, including the remaining copy after a removal. This resolves truth 10.1 and CR-01 and CR-02.
2. Accept the changed-plan warning and refreshed list. Review the affected dependents and controlling layer before choosing Apply again. Preserve prior effects and retry unfinished scopes. This resolves CR-03 and CR-04.
3. Accept immediate settings saves, the winning file and the distinction between automatic reconciliation, Apply and Reload. This resolves truth 12.3, CR-05 and WR-01.

The initial 34/36 score records automated evidence. The two judgment items are accepted. These decisions are based on the presented examples and test evidence. No separate maintainer terminal run was claimed.
