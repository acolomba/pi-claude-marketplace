---
phase: 03-fetch-messages-and-reload
verified: 2026-12-31T14:31:46Z
status: passed
score: 13/13 must-haves verified
covered_files:
  - ".planning/phases/03-fetch-messages-and-reload/03-01-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-01-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-02-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-02-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-03-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-03-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-04-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-04-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-05-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-05-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-06-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-06-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-07-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-07-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-08-PLAN.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-08-SUMMARY.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-CASES.md"
  - ".planning/phases/03-fetch-messages-and-reload/03-UAT.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/interactive-tui-harness.md"
  - "extensions/pi-claude-marketplace/edge/browser/browser-list.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-session.ts"
  - "extensions/pi-claude-marketplace/edge/browser/change-outcome.ts"
  - "extensions/pi-claude-marketplace/edge/browser/market-command.ts"
  - "extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts"
  - "extensions/pi-claude-marketplace/edge/browser/message-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/notice-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/open-pages.ts"
  - "extensions/pi-claude-marketplace/edge/browser/operation.ts"
  - "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
  - "extensions/pi-claude-marketplace/edge/browser/pointer.ts"
  - "extensions/pi-claude-marketplace/edge/browser/retry.ts"
  - "extensions/pi-claude-marketplace/edge/browser/shown-command.ts"
  - "extensions/pi-claude-marketplace/edge/browser/tab-strip.ts"
  - "extensions/pi-claude-marketplace/edge/browser/viewport.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/fetch.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/reload.ts"
  - "extensions/pi-claude-marketplace/edge/register.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts"
  - "features/lib/browser-install.ts"
  - "features/lib/pi-tui.ts"
  - "features/lib/picker-inspection.ts"
  - "features/lib/plugin-picker.ts"
  - "features/plugin/tui/catalog-text.feature"
  - "features/plugin/tui/fetch-many.feature"
  - "features/plugin/tui/fetch.feature"
  - "features/plugin/tui/install-configuration.feature"
  - "features/plugin/tui/install-results.feature"
  - "features/plugin/tui/install-scope.feature"
  - "features/plugin/tui/install.feature"
  - "features/plugin/tui/installed.feature"
  - "features/plugin/tui/messages.feature"
  - "features/plugin/tui/navigation.feature"
  - "features/plugin/tui/operations.feature"
  - "features/plugin/tui/pending.feature"
  - "features/plugin/tui/plugin-info.feature"
  - "features/plugin/tui/pointer.feature"
  - "features/plugin/tui/prune.feature"
  - "features/plugin/tui/reinstall.feature"
  - "features/plugin/tui/reload-now.feature"
  - "features/plugin/tui/retry.feature"
  - "features/plugin/tui/search.feature"
  - "features/plugin/tui/uninstall.feature"
  - "features/step_definitions/command.steps.ts"
  - "features/step_definitions/plugin/messages.steps.ts"
  - "features/step_definitions/plugin/operations.steps.ts"
  - "features/step_definitions/plugin/picker.steps.ts"
  - "features/step_definitions/plugin/reload-now.steps.ts"
  - "features/step_definitions/scope-state.steps.ts"
  - "features/support/pi-process.ts"
  - "features/support/world.ts"
  - "scripts/tui-browser-cases.mjs"
  - "scripts/tui-browser-evidence.json"
  - "scripts/tui-case-proof.mjs"
  - "scripts/tui-compare.mjs"
  - "scripts/tui-reference.mjs"
  - "scripts/tui-scenarios.mjs"
  - "scripts/tui-verify.mjs"
  - "test/architecture/plugin-picker.test.ts"
  - "test/edge/browser/browser-list.test.ts"
  - "test/edge/browser/browser-session.test.ts"
  - "test/edge/browser/info-rows.test.ts"
  - "test/edge/browser/message-rows.test.ts"
  - "test/edge/browser/notice-rows.test.ts"
  - "test/edge/browser/open-pages.test.ts"
  - "test/edge/browser/operation.test.ts"
  - "test/edge/browser/plugin-browser.test.ts"
  - "test/edge/browser/retry.test.ts"
  - "test/edge/browser/shown-command.test.ts"
  - "test/edge/browser/tab-strip.test.ts"
  - "test/edge/browser/viewport.test.ts"
  - "test/edge/handlers/plugin/browse.test.ts"
  - "test/edge/handlers/plugin/fetch.test.ts"
  - "test/edge/handlers/plugin/reload.test.ts"
  - "test/edge/register.test.ts"
  - "test/orchestrators/plugin/fetch.test.ts"
  - "test/orchestrators/plugin/list-flow.test.ts"
covered_digest: "v5:sha256:42764446cd7271fe7b0bc507256e403a9a7380b23e26268729b52399d544fbe9"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 13/13
  gaps_closed: []
  gaps_remaining: []
  regressions: []
prior_gap_closure:
  gaps_closed:
    - "SC1 and D-03: after a fetch, the plugin's page and Info show what the fetched plugin contains"
accepted_human_verification:
  - test: "If Pi refuses or fails a reload, is it enough that the browser keeps the line 'Changes applied. Reload now ^R', with Pi's own error and /reload as the way out?"
    expected: "The line stays, nothing claims that a reload happened, and the user can recover."
    why_human: "Tested: a busy Pi that refuses, in a real Pi; a reload that rejects or does nothing, in unit tests. Unknown: what a reload that fails halfway leaves behind, because Pi offers no way to force one."
  - test: "Can any message or document lead a user to restart Pi in order to recover?"
    expected: "No. They name Reload now and /reload."
    why_human: "Tested: the browser texts, the reload refusal, both READMEs and the changelog were read. Unknown: what Pi's own error text says when its reload fails."
  - test: "Can a password, token or private folder path appear in Messages, or can the message history reach the disk or a log?"
    expected: "No."
    why_human: "Tested: unit tests, and one real refused fetch whose whole terminal output was searched. The browser code has no file or log call. Unknown: the removal of secrets works by pattern, so a secret of an unusual shape could pass."
  - test: "Can a failure disappear before the user was able to read all of it?"
    expected: "No. A cut or replaced result is still in Messages in full until the user removes it."
    why_human: "Tested: the error mark comes first, an error has no timer, the message is stored before the result is drawn. This is a judgment over every screen size and order of events."
  - test: "Is it right that the message history goes only through Clear (which asks first), Dismiss, a reload or the end of Pi, and that it has no size limit?"
    expected: "Yes."
    why_human: "Tested: one key never clears it, it survives closing the browser, a reload empties it, a frame formats only visible messages. Unknown: the memory use of a very long session."
  - test: "Does the browser ever run the command line that it shows in a message?"
    expected: "Never. Open plugin and Retry use stored typed values."
    why_human: "Tested: only the drawing code reads the shown command. This is a statement that no code path exists."
  - test: "Is Retry as careful as the first attempt: the same scope and configuration, and a new question with Cancel selected before a removal?"
    expected: "Yes."
    why_human: "Tested: the arguments of both attempts in unit tests for each operation, and scenarios for install and removal. This is a judgment about all operations and states."
  - test: "Is it acceptable that another Pi can change the plugin in the instant between Retry's last check and the command?"
    expected: "Yes, the command decides again under its own lock."
    why_human: "Tested: another Pi that settles the failure before Retry is chosen. Unknown: a change inside that instant was not tried."
  - test: "While an operation runs and the user goes elsewhere, does the finished result ever move them, change what they typed, or start something that changes a plugin?"
    expected: "No. After the result the browser only reads an open plugin page again."
    why_human: "Tested: unit tests and scenarios with another tab, a search field, a moved marker, a closed browser and a read that ends late. It depends on timing that tests choose."
  - test: "Does the browser ever say that something was canceled when it had finished, or say it about an install or removal?"
    expected: "No."
    why_human: "Tested: stops before, between, inside and after the downloads. Known limit: a download that fails for its own reason just after Ctrl+X is also reported as canceled, because the error does not say which it was."
  - test: "Is it acceptable that only Fetch can be canceled, and that some steps still finish after Ctrl+X? When one browser is open above another, Ctrl+X in the upper one stops the fetch that its row names, also one that the lower one started."
    expected: "Yes."
    why_human: "Tested: other git commands run to their end, and the stop took about two seconds with one git version, on Linux, with a local host. Closing a browser ends only the fetch that it started (unit tests, and one scenario in a real Pi). Unknown: other git versions, systems and remote hosts. The ssh check (3 seconds at most) and a local git command are not stopped."
  - test: "Does the typed command /claude:plugin fetch behave as it did before, and is it the only code that fetches for the browser?"
    expected: "Yes."
    why_human: "Tested: the older tests of the typed command pass unchanged here, and the browser calls the same handler. A claim that no output changed anywhere is a judgment."
  - test: "Does the browser offer Fetch only where there is something to get, never for a folder plugin or for a pinned plugin that is already here?"
    expected: "Yes."
    why_human: "Tested: unit tables of source kinds and one scenario. New kinds of source would need a new look."
  - test: "Is it acceptable that the local, uncommitted test reports contain the path of this checkout, which includes your home folder name?"
    expected: "You accept it, or you ask for the runs to be repeated from a checkout outside the home folder, or for the folder names to leave the record."
    why_human: "Tested: 03-CASES.md records that no path outside the checkout and no real credential or token was found; committed files of this phase hold no home path. The rule said that the evidence holds no real home folder, so only you can narrow it (T-03-31, open)."
  - test: "A fetch works, but the browser then cannot read the plugin again. Info keeps its old text ('Status: remote') under '✓ Fetched <name>.', and the plugin page shows the new status without its components. Nothing says that the read failed. Is that acceptable?"
    expected: "Yes, or you ask for a line that says so."
    why_human: "Tested: with a read that rejects, fails or returns nothing, the old Info stays whole and the result row shows. Unknown: whether a real fetched plugin can produce this. It is a choice about wording, not a fault that a test can judge."
---

# Phase 3: Fetch, Messages and Reload Verification Report

**Phase Goal:** Users can inspect remote plugins, monitor work and recover without restarting Pi.
**Verified:** 2026-12-31T14:31:46Z
**Status:** passed
**Re-verification:** Combined milestone tree at `a67548cec`

## Combined milestone verification

The named tests `PBC-05: Info that opened during the fetch shows what the fetch got` and `PBO-03: closing the upper one stops the fetch that it started` each passed. `PluginBrowser.begin` refuses conflicting work. `track` clears only the matching session work, and `dispose` aborts only owned cancellable work. `renew` updates scoped pages and `showResult` respects a moved cursor. The production paths in `fetch.feature` also cover refresh, previous data on failure, a moved marker and the lower browser’s fetch.

The callback links run from the Pi component through the handler’s `perform` into production commands. Reload is dispatched after the custom component returns. Pending now coexists with the activation notice. The Retry rules include renewed destructive consent and omission of successes (D-PBT-09, D-PBT-12 and D-PBT-13). The two missing literal artifact patterns are obsolete. `tui-compare.mjs` no longer needs `hideTabs` and `publishRepository` in `tui-reference.mjs` constructs the local bare repository URL with `pathToFileURL(bare).href`.

I checked the five roadmap criteria, plan requirements and previous fixes on `a67548cec` with Node v26.15.1. The focused checks used `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern '<title>' test/edge/browser/plugin-browser.test.ts`. Each named run reported one pass and zero failures. No new debt marker, orphan requirement or open review item surfaced. The 15 accepted checks remain in [the UAT record](03-UAT.md) and under `accepted_human_verification` below the fingerprint.

The diff from `039c81c76` outside planning Markdown was empty and no untracked build input appeared. I reused the [final validation](../08-import-reset-and-command-help/08-VALIDATION.md) and [case index](../08-import-reset-and-command-help/08-CASES.md). The recorded `npm run check:merge` and `npm run test:cucumber` exited 0 with 5,070 adapter and 384 builtin scenarios. Both terminal themes passed. I counted 128,076 matched transitions across 10,904 unique folders in the eight matrix logs and compared the 724-case evidence ledger byte for byte. The earlier results below describe the phase at acceptance. The combined check supersedes their revisions, line references and staging limits.

## Earlier phase acceptance

The gap is closed. Info and the plugin page show what the fetch got, also when they were opened during it. No regression was found. The 13 truths hold. The maintainer accepted the 15 points that need a person on 2026-12-25. [03-UAT.md](03-UAT.md) records them. The check ran on `9fd5ff25`.

The full project check passed on `8730b050`: every part of `npm run check`, run in parts by the caller after this verification.

The caller repeated the full evidence on `8730b050` after this verification, and it passed. "Final evidence" in `03-CASES.md` has the counts.

## Re-check of the final evidence

Done on `6ad386ed`, after the caller added the final evidence to `03-CASES.md`. It is the only covered file that changed since `9fd5ff25`; no code, test or script changed. No test was run for this re-check.

| Claim | Result |
| --- | --- |
| Comparison: 3,562 cells and 41,183 steps on `8730b050` | Matches the six `matrix.json` files and each `run.json`: none missing, twice or failed. 222 cases; six of them lack the default cell, and K10-refuse adds restored cells |
| Cucumber with and without faults | The four streams match: 234 and 6 fail with faults, 234 and 6 pass without, with 5,830 and 119 steps. `revision` says `8730b050` |
| Probe, shared scenarios, self-tests, `test:tui`, audit, ledger | The logs match the counts. The ledger has 240 rows and equals the candidate. `test:modules` passed on `d9d86f5a`, and only documents changed up to `8730b050` |
| Project check | The logs show no failure in any part, and 430 coverage records, all at 100%. They record no revision and no exit status; their times fall while HEAD was `8730b050` |
| Paths, credentials and tokens in the reports | No home path outside the checkout and no token shape. The password URL and the token values are invented fixtures or masked |
| `03-UAT.md` | The 15 questions and expected answers equal `accepted_human_verification` word for word, all `pass` |

One sentence in `03-UAT.md` says more than this report did. It says that the verifier answered every point as expected, except the paths. This report did not answer the 15 points. It left each to a person, with what was tested and what stays unknown. The acceptance is the maintainer's, as that file records it.

## Re-verification

| Item | Result | Evidence |
| --- | --- | --- |
| Info opened during a fetch keeps the old text | Closed | `open-pages.ts` `renewInspection`; `plugin-browser.ts` `inspectOpen` (670) and `show` (1522). Real handlers and real git: Info changed to `available`, 1.0.0, `Skills · supported` while it was open |
| Plugin page left and opened again during a fetch | Closed | Same run: `Components: Skills`, marker stays on `Fetch` |
| User on another tab when it ends | Holds | Screen and tab stay. Reopening reads the plugin anew |
| Failed read after the fetch | Old Info stays, result row shows | Rejected, `failed` and empty reads. See the last human point |
| Second operation before the added read ends | Holds | It starts; the late read changes nothing |
| Browser closed before the added read ends | Holds | No frame, no unhandled rejection, no work or view left |
| Info of a marketplace | Holds | New source text after the lists were read |
| Install consent form | Holds | The form keeps its own offer, and Enter passes exactly that offer |
| No network in the added read | Holds | The read has no `--fetch` and runs outside `runWithGitAbortSignal`. The git log showed one `rev-parse` after the clone |
| Cancel, Escape, closed browser | Hold | Cancel in any browser stops the fetch. Escape releases only the browser's own finished work |
| Toggle whose plugin is still being read | Holds | Closing its browser runs no command; closing another one leaves it running |
| Two browsers, lower or upper closes first | Holds | Each closing cancels only its own fetch; the open one stays the view |

### How the cases were run

- Real extension factory with a stand-in `pi` object, real handlers and real git, a temporary `HOME` and `PI_CODING_AGENT_DIR`. A `git` wrapper on `PATH` logged each call, held the clone and pointed one `url` source at a local bare repository. Covered: Info during the fetch, reopened page, another tab, closing during the fetch.
- Scratch programs against the real `PluginBrowser` with a stand-in command runner that can hold or break a read. Covered: the other rows of the table. The program that showed the gap at `55184202` now passes.
- Real Pi, three Cucumber scenarios: `Info that opened during a fetch ...`, `Closing a browser leaves the fetch of the one below it running` and `A browser below another one ...`; 74 steps pass.

### Threats

| Threat | Result |
| --- | --- |
| T-03-13 Two operations at once | Holds. `begin` still refuses while `session.work` is set. A closing browser now frees only its own work, so it can no longer drop the guard of the one below. The added read takes no lock |
| T-03-14 Late result under the marker | Holds. The added read changes text only, not the actions or the marker; `redraw` ends a press and waits for a frame |
| T-03-15 Old objects on an open page | Holds, and is stronger. Info now follows the new data. Forms keep their offer, and `browse.ts` checks it before the change |
| T-03-16 Work after closing | Holds. The message is still stored before the lists are read. `settle` does not wait for the added read, which changes nothing |
| T-03-23 Git processes after closing | Holds. Every fetch starts in `begin`, and its browser stops it when it closes |

`03-SECURITY.md` named an old line for `begin`. The caller corrected it to `plugin-browser.ts:1405`.

## Goal Achievement

### Observable Truths

Truth 1 was checked in full. The others got a regression check: the diff touches only `open-pages.ts` and `plugin-browser.ts`, and the focused tests pass.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: Fetch only for eligible sources; single, marketplace and bulk requests refresh details, filters and selection; a failed request keeps usable data | VERIFIED | See Re-verification. Unit tests under "pages that are open when an operation ends" and X14-info in a real Pi |
| 2 | SC2: progress, free navigation, no second operation, late results, Cancel, honest result | VERIFIED | `begin`, `show`, `fetchReport`; "browsers above one another"; W10 in a real Pi |
| 3 | SC3: feedback clears, Messages tab, errors kept, counts, scope, details, safe command, Clear starts on Cancel | VERIFIED | `browser-session.ts`, `report`, `confirmation`. Not touched |
| 4 | SC4: Open plugin reads current data; Retry keeps scope, layer and options, skips resolved work, asks again, drops ineligible actions | VERIFIED | `retrySelection`, `askAgain`, `reread`; `retry` unit tests pass. See the first note |
| 5 | SC5: notice apart from Pending; Settings; Reload now activates changes; a failed reload has a way out | VERIFIED | `browse.ts`, `reload.ts`; `register` and `reload` unit tests pass. Not touched |
| 6 | 03-01: notice survives closing; Settings last; Ctrl+R and click; busy refusal; only working tabs | VERIFIED | `tab-strip.ts`. Not touched |
| 7 | 03-02: history in memory only; no time; bounded formatting; count in the compact strip | VERIFIED | No file or log call added |
| 8 | 03-03: two rows at most; success ends after ten seconds; no Result page; a failed refresh keeps the lists | VERIFIED | `notice-rows` unit tests pass |
| 9 | 03-04: the row names the operation; one operation; closing lets an install finish | VERIFIED | `dispose` cancels only a fetch; `present` passes over a closed browser |
| 10 | 03-05: same handler behind both gates; no request except Fetch; a failed fetch keeps data; no reload notice; the page and Info show what the fetched plugin contains | VERIFIED | `runSelection`, `selectedHandler`; `browse` unit tests pass |
| 11 | 03-06: fetch of a marketplace, a scope or all; progress; Cancel; groups; closing cancels; held lock | VERIFIED | `orchestrators/plugin/fetch.ts`; its 66 tests pass |
| 12 | 03-07: when Retry shows, what it leaves out, a new question before a removal | VERIFIED | `retry` unit tests pass |
| 13 | 03-08: one journey, documents in both languages, no rule due in Phase 3 left, evidence on one tree | VERIFIED | Unchanged. The caller repeated the evidence on `8730b050`, and it passed |

**Score:** 13/13 truths verified (0 present, behavior-unverified)

### Deferred Items

None. PBN-03 (Phase 7), PBN-07 (Phase 6) and TUI-S87 (Phase 4) do not belong to this phase.

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `edge/browser/browser-session.ts` | VERIFIED | One per extension load |
| `edge/browser/{tab-strip,shown-command,message-rows,notice-rows,operation,retry}.ts` | VERIFIED | Each imported and used |
| `edge/browser/open-pages.ts` | VERIFIED | `renewPages` and `renewInspection`, both used by the browser |
| `edge/browser/plugin-browser.ts`, `edge/handlers/plugin/browse.ts` | VERIFIED | |
| `orchestrators/plugin/fetch.ts` | VERIFIED | `FetchControl`: progress, stop and `only` |
| Feature files `reload-now`, `messages`, `operations`, `fetch`, `fetch-many`, `retry` | VERIFIED | `fetch.feature` has the two new scenarios |
| `scripts/tui-browser-evidence.json` | VERIFIED as present | Has rows for `X14-info` and `X15-below`; their audit passed in the runs on `8730b050` |

### Key Link Verification

| From | To | Status |
| --- | --- | --- |
| `browse.ts` | reload handler, after `settle()` | WIRED |
| `register.ts` | one `createBrowserSession`, one fetch handler for both paths | WIRED |
| `begin` | `session.work` guard | WIRED |
| `browse.ts` | `runWithGitAbortSignal`, around the fetch handler only | WIRED |
| Fetch handler | `fetchPlugins` with `control` | WIRED |
| Message page and action Retry | `retrySelection` | WIRED |
| Operation result | open pages (`renewPages`, `renewInspection`) | WIRED |

### Data-Flow Trace (Level 4)

| Value | Source | Status |
| --- | --- | --- |
| Lists, counts, marketplace pages and their Info | Records, catalogs and config layers, read again after each result | FLOWING |
| Messages | `report`, from the command's own output | FLOWING |
| Progress row | Events of the fetch loop | FLOWING |
| Plugin page and Info | The `info` command, read again after an operation | FLOWING |

### Behavioral Spot-Checks

Run on `9fd5ff25` with a temporary home.

| File or run | Result | Status |
| --- | --- | --- |
| `test/edge/browser/plugin-browser.test.ts` | 787 of 787 | PASS |
| `test/edge/browser/{open-pages,retry,operation,browser-session,notice-rows}.test.ts` | 11, 62, 31, 6 and 14, all pass | PASS |
| `test/edge/handlers/plugin/{browse,reload}.test.ts` | 120 and 7, all pass | PASS |
| `test/orchestrators/plugin/fetch.test.ts` | 66 of 66 | PASS |
| `test/edge/register.test.ts` | 356 of 356 | PASS |
| Three Cucumber scenarios in a real Pi | 3 scenarios, 74 steps | PASS |
| Scratch programs of "How the cases were run" | All cases as described | PASS |

Not run here: `npm run check`, direct coverage, the full Cucumber suite and the comparison. The fault runs of X14-info and X15-below were not repeated. No remote git host was used.

### Probe Execution

SKIPPED. The phase declares no `probe-*.sh` script.

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| PBC-05 | SATISFIED | Truths 1 and 10 |
| PBO-02 | SATISFIED | Truths 2 and 9 |
| PBO-03 | SATISFIED | Truths 2 and 11 |
| PBO-04 | SATISFIED | Truths 3, 7 and 8 |
| PBO-05 | SATISFIED | Truths 4 and 12 |
| PBO-06 | SATISFIED | Truths 5 and 6 |

All six IDs are in plan frontmatter. REQUIREMENTS.md maps no other ID to Phase 3.

### Judgment Prohibitions

The maintainer accepted the judgments below in [03-UAT.md](03-UAT.md).

| Rule | Verdict |
| --- | --- |
| PBO-06: never drop the reload notice; never claim a reload | Holds |
| PBO-06: no text or document asks to restart Pi | Holds |
| PBO-04: no credential in a message; no file or log | Holds |
| PBO-04: a short, timed out or replaced result hides no failure | Holds |
| PBO-04: one key never loses the history | Holds |
| PBO-04 and PBO-05: the shown command never runs | Holds |
| PBO-02: a late result takes no page, focus or text | Holds |
| PBO-03: closing stops no change half way; no false "canceled" | Holds, with the limit of a failure just after Cancel |
| PBO-03: the stop reaches the fetch handler alone | Holds |
| PBC-05: typed fetch unchanged; no second fetch path | Holds |
| PBC-05: no Fetch for a folder plugin or a pinned one that is here | Holds |
| PBO-05: no removal without a question; no other scope or configuration | Holds |
| PBO-04: evidence holds no credential or real home folder | Paths of the checkout accepted by the maintainer on 2026-12-25 (T-03-31) |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` marker is in a file that the two fixes changed.

### Notes (not gaps)

- A message without Retry does not read the lists when it opens (`plugin-browser.ts` 867). `Open plugin` then shows status and actions from the browser's last read, although Info itself is read at that moment. Read in the code, not run.
- With two browsers on top of each other, the lower one keeps its old lists when the upper one showed a result and closed afterwards. A scratch program showed this. It was so before the fixes, needs two browsers opened during one turn of the model, and ends at the next operation.
- `Actions ^A` needs an installed plugin, as in the prototype. With none installed, a fetch of a whole scope is reachable only by the typed command. README says so.
- 03-REVIEW-FIX.md marks its fixes "requires human verification". The unit tests and scenarios run here exercise them.

### Accepted human verification

Fifteen questions, each with what was tested and what stays unknown, are in `accepted_human_verification` in the frontmatter. `03-UAT.md` records that the maintainer accepted all of them:

1. Is a kept notice enough when a reload is refused or fails?
2. Can anything lead a user to restart Pi?
3. Can a secret appear in Messages, or the history reach the disk?
4. Can a failure disappear before it was readable in full?
5. Is the unlimited, in-memory history with these ways to remove it right?
6. Does the browser ever run the command line that it shows?
7. Is Retry as careful as the first attempt?
8. Is the instant between Retry's last check and the command acceptable?
9. Can a late result move the user or start a change?
10. Can "canceled" be said of work that finished?
11. Are the limits of Cancel acceptable?
12. Is the typed fetch unchanged, and the only fetch path?
13. Is Fetch offered only where there is something to get?
14. Are checkout paths in the local reports acceptable (T-03-31)?
15. Is a silent, failed read after a successful fetch acceptable?

### Summary

The browser now reads the plugin of an open page again after an operation, and Info takes its text from that read. A closing browser ends only the fetch that it started. Both behaviors have unit tests and a scenario in a real Pi. No truth failed. The maintainer accepted the fifteen points on 2026-12-25.

---

_Verified: 2026-12-31T14:31:46Z_
_Verifier: Claude (gsd-verifier)_
