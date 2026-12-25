---
phase: 03-fetch-messages-and-reload
verified: 2026-12-25T15:39:13Z
status: gaps_found
score: 12/13 must-haves verified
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
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/interactive-tui-harness.md"
  - "extensions/pi-claude-marketplace/edge/browser/browser-list.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-session.ts"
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
  - "features/plugin/tui/plugin-info.feature"
  - "features/plugin/tui/pointer.feature"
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
covered_digest: "v4:sha256:2d95b892d4ea438b22ea343371580e8bca8aac657f4d5599b2073023777f5a06"
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "SC1 and D-03: after a fetch, the plugin's page and Info show what the fetched plugin contains"
    status: failed
    reason: "A plugin page or Info page that is opened while the fetch runs keeps the Info that was read before the fetch. After a successful fetch, Info still says 'Status: remote' and 'Compatibility unknown until the source is fetched', or (reopened) lists no components. It stays so until the user leaves the page and opens the plugin again. Reproduced against the real PluginBrowser."
    artifacts:
      - path: "extensions/pi-claude-marketplace/edge/browser/open-pages.ts"
        issue: "Lines 31-33: renewDetail replaces the plugin record of an open page and keeps the old info. A 'document' page (Info) is not renewed at all."
      - path: "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
        issue: "Lines 1466 and 1480-1482: show() reads Info again only when the user still stands where the operation started. Every other open page of the fetched plugin keeps the old info."
    missing:
      - "After a fetch, read Info again for each open page of a fetched plugin (or mark it stale and read it when it is next shown), and redraw an open Info page, without moving the page or the marker"
      - "A unit test and a scenario that open Info, and reopen the plugin page, while the fetch is held"
human_verification:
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
  - test: "While an operation runs and the user goes elsewhere, does the finished result ever move them, change what they typed, or start something?"
    expected: "No."
    why_human: "Tested: unit tests and scenarios with another tab, a search field, a moved marker and a closed browser. It depends on timing that tests choose."
  - test: "Does the browser ever say that something was canceled when it had finished, or say it about an install or removal?"
    expected: "No."
    why_human: "Tested: stops before, between, inside and after the downloads. Known limit: a download that fails for its own reason just after Ctrl+X is also reported as canceled, because the error does not say which it was."
  - test: "Is it acceptable that only Fetch can be canceled, that Cancel stops only that fetch, and that some steps still finish after Ctrl+X?"
    expected: "Yes."
    why_human: "Tested: other git commands run to their end, and the stop took about two seconds with one git version, on Linux, with a local host. Unknown: other git versions, systems and remote hosts. The ssh check (3 seconds at most) and a local git command are not stopped. No test covers that closing a browser on top also cancels a fetch that the browser below started."
  - test: "Does the typed command /claude:plugin fetch behave as it did before, and is it the only code that fetches for the browser?"
    expected: "Yes."
    why_human: "Tested: the older tests of the typed command pass unchanged here, and the browser calls the same handler. A claim that no output changed anywhere is a judgment."
  - test: "Does the browser offer Fetch only where there is something to get, never for a folder plugin or for a pinned plugin that is already here?"
    expected: "Yes."
    why_human: "Tested: unit tables of source kinds and one scenario. New kinds of source would need a new look."
  - test: "Is it acceptable that the local, uncommitted test reports contain the path of this checkout, which includes your home folder name?"
    expected: "You accept it, or you ask for the runs to be repeated from a checkout outside the home folder, or for the folder names to leave the record."
    why_human: "Tested: 03-CASES.md records that no path outside the checkout and no real credential or token was found; committed files of this phase hold no home path. The rule said that the evidence holds no real home folder, so only you can narrow it (T-03-31, open)."
---

# Phase 3: Fetch, Messages and Reload Verification Report

**Phase Goal:** Users can inspect remote plugins, monitor work and recover without restarting Pi.
**Verified:** 2026-12-25T15:39:13Z
**Status:** gaps_found
**Re-verification:** No, initial verification

One gap: Info can stay as it was before a successful fetch. The rest of the phase holds in the code, in the unit tests run here and in the recorded runs. The check ran on `55184202`, the revision of the final evidence. No code, test, feature or script file differs from it.

The full project check (`npm run check`) is **pending**. The caller runs it and completes this line.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: Fetch only for eligible sources; single, marketplace and bulk requests refresh details, filters and selection; a failed request keeps usable data | FAILED | Eligibility, filters, selection and failure hold. Details do not refresh on a page opened during the fetch. See the gap |
| 2 | SC2: progress, free navigation, no second operation, late results, Cancel, honest result | VERIFIED | `begin` refuses while `session.work` is set; `show` checks `isOpen`; `fetchReport` counts only loop events. Unit tests passed here; W1 to W10 and X9 to X12 in the recorded runs |
| 3 | SC3: feedback clears, Messages tab, errors kept, counts, scope, details, safe command, Clear starts on Cancel | VERIFIED | `browser-session.ts`, `report`, `confirmation` (Cancel first). G1 to G13, R13-overflow, R14-long |
| 4 | SC4: Open plugin reads current data; Retry keeps scope, layer and options, skips resolved work, asks again, drops ineligible actions | VERIFIED | `retrySelection`, `askAgain`, `reread` before Retry. Y1 to Y9, G4, G5. See the first note |
| 5 | SC5: notice apart from Pending; Settings; Reload now activates changes; a failed reload has a way out | VERIFIED | `reloadDue` is never cleared; `browse.ts` reloads after `settle`; `reload.ts` checks idle. Z1 to Z5 in a real Pi; `register.test.ts` passed here |
| 6 | 03-01: notice survives closing; Settings last; Ctrl+R and click; busy refusal; only working tabs | VERIFIED | `tab-strip.ts`, Z1 to Z4 |
| 7 | 03-02: history in memory only; no time; bounded formatting; count in the compact strip | VERIFIED | No file or log call in `edge/browser`; the PBC-07 unit test passed here; G7, G8 |
| 8 | 03-03: two rows at most; success ends after ten seconds; no Result page; a failed refresh keeps the lists | VERIFIED | `notice-rows.ts`; G11, G12, R8 |
| 9 | 03-04: the row names the operation; one operation; closing lets an install finish | VERIFIED | `workLine`, `dispose`, `present`; W1 to W10 |
| 10 | 03-05: same handler behind both gates; no request except Fetch; a failed fetch keeps data; no reload notice (its refresh rule is in truth 1) | VERIFIED | `runSelection`, `isMovable`; X1 to X5, X13 |
| 11 | 03-06: fetch of a marketplace, a scope or all; progress; Cancel; groups; closing cancels; held lock | VERIFIED | `startFollowing`, `canceledEnd`; X6 to X12 |
| 12 | 03-07: when Retry shows, what it leaves out, a new question before a removal | VERIFIED | `retry.ts`; its unit tests passed here; Y1 to Y9 |
| 13 | 03-08: one journey, documents in both languages, no rule due in Phase 3 left, evidence on one tree | VERIFIED | Z5; README.md and README.es.md; no `due: 3` rule in `tui-compare.mjs`; logs read, see below |

**Score:** 12/13 truths verified (0 present, behavior-unverified)

### The gap

A scratch program drove the real `PluginBrowser` with a held fetch of a remote plugin.

| Path | What shows after `✓ Fetched ghp.` |
| --- | --- |
| Fetch, then open Info, fetch ends | Info still says `Status: remote` and `Compatibility unknown until the source is fetched.` |
| Then Escape to the plugin page | `available`, version 1.0.0, but no `Components:` row |
| Then open Info again | `available`, but no component lines. The page reuses the old Info |
| Fetch, leave the page, open the plugin again, fetch ends | `available`; Info has no component lines |
| Control: open the plugin after the fetch, or stay on the page during it | Correct (X1) |

D-05 lets users open Info while an operation runs, so this is an ordinary path. It fails the roadmap's "refresh the intended details" and the 03-05 must-have "After a fetch the page, Info, the lists, the filters and the counts show what the fetched plugin contains". The 767 browser unit tests pass with it, so no test covers it. Neither the code review nor `03-CASES.md` names it. No later phase of the roadmap covers it.

An install, enable or disable leaves the same old Info on such a page. The effect there is smaller, mainly the runtime state of MCP servers. That was read in the code and not run.

### Deferred Items

None from the gaps. PBN-03 (Phase 7), PBN-07 (Phase 6) and TUI-S87 (Phase 4) do not belong to this phase. Controls of later phases are hidden on purpose.

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `edge/browser/browser-session.ts` | VERIFIED | One per extension load, made in `register.ts` |
| `edge/browser/{tab-strip,shown-command,message-rows,notice-rows,operation,retry}.ts` | VERIFIED | Each imported and used by the browser or the browse handler |
| `edge/browser/open-pages.ts` | VERIFIED with a gap | Wired; renews records but not Info |
| `edge/browser/plugin-browser.ts`, `edge/handlers/plugin/browse.ts` | VERIFIED with a gap | See truth 1 |
| `orchestrators/plugin/fetch.ts` | VERIFIED | `FetchControl`: progress, stop and `only` |
| Feature files `reload-now`, `messages`, `operations`, `fetch`, `fetch-many`, `retry` | VERIFIED | The scenarios exist and are in the recorded runs |
| `scripts/tui-browser-evidence.json` | VERIFIED | Has `Z5-journey`; audit log: 232 and 6 failing and passing runs |

### Key Link Verification

| From | To | Status |
| --- | --- | --- |
| `browse.ts` | reload handler, after `settle()` | WIRED |
| `register.ts` | one `createBrowserSession`, one fetch handler for both paths | WIRED |
| `begin` in `plugin-browser.ts` | `session.work` guard | WIRED |
| `browse.ts` | `runWithGitAbortSignal`, around the fetch handler only | WIRED |
| Fetch handler | `fetchPlugins` with `control` | WIRED |
| Message page and action Retry | `retrySelection` | WIRED |
| Operation result | open pages (`renewPages`) | PARTIAL: records only |

### Data-Flow Trace (Level 4)

| Value | Source | Status |
| --- | --- | --- |
| Lists, counts, marketplace pages | Records, catalogs and config layers, read again after each result | FLOWING |
| Messages | `report`, from the command's own output | FLOWING |
| Progress row | Events of the fetch loop | FLOWING |
| Info of a page not at the start of the operation | Kept from before the operation | STATIC (the gap) |

### Behavioral Spot-Checks

Single unit test files, run here with a temporary home.

| File | Result | Status |
| --- | --- | --- |
| `test/edge/browser/plugin-browser.test.ts` | 767 of 767 | PASS |
| `test/edge/browser/{retry,operation,browser-session,notice-rows}.test.ts` | 62, 31, 6 and 14, all pass | PASS |
| `test/edge/handlers/plugin/{browse,reload}.test.ts` | 120 and 7, all pass | PASS |
| `test/orchestrators/plugin/fetch.test.ts` | 66 of 66 | PASS |
| `test/edge/register.test.ts` | 356 of 356 | PASS |
| Scratch program: Info during a fetch | Old Info after success | FAIL |

Recorded runs on `55184202`, whose logs were read and not repeated: 3,530 comparison cells and 40,939 steps matched; adapter 232 and builtin 6 Cucumber scenarios pass, and all 238 fail with their fault; 173 pin scenarios; 44 self-tests; 6 audit tests; 2 `test:tui`; the ledger replay.

### Probe Execution

SKIPPED. The phase declares no `probe-*.sh` script.

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| PBC-05 | BLOCKED | "Refresh details" fails in the case of the gap. The rest holds |
| PBO-02 | SATISFIED | Truths 2 and 9 |
| PBO-03 | SATISFIED, with a human point | Truths 2 and 11 |
| PBO-04 | SATISFIED, with human points | Truths 3, 7 and 8 |
| PBO-05 | SATISFIED, with human points | Truths 4 and 12 |
| PBO-06 | SATISFIED, with a human point | Truths 5 and 6 |

All six IDs are in plan frontmatter. REQUIREMENTS.md maps no other ID to Phase 3.

### Judgment Prohibitions

These verdicts come from an LLM reading code and tests. They are not authoritative. Flag: `unverified-prohibition`, human review recommended.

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
| PBO-04: evidence holds no credential or real home folder | Open (T-03-31) |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` marker is in a file that the phase changed. `package.json` and the lockfile did not change.

### Notes (not gaps)

- A message without Retry does not read the lists when it opens (`plugin-browser.ts` 802). `Open plugin` then shows status and actions from the browser's last read, although Info itself is read at that moment. A change by another Pi since that read shows only after the next operation or a new browser. Read in the code, not run.
- `Actions ^A` needs an installed plugin, as in the prototype. With none installed, a fetch of a whole scope is reachable only by the typed command. README says so.
- 03-REVIEW-FIX.md marks its fixes "requires human verification". Unit tests run here and recorded scenarios exercise them, so they add no human point.
- `03-CASES.md` is modified and `03-SECURITY.md` is untracked in the worktree.

### Human Verification Required

Fourteen questions, each with what was tested and what stays unknown, are in `human_verification` in the frontmatter:

1. Is a kept notice enough when a reload is refused or fails?
2. Can anything lead a user to restart Pi?
3. Can a secret appear in Messages, or the history reach the disk?
4. Can a failure disappear before it was readable in full?
5. Is the unlimited, in-memory history with these ways to remove it right?
6. Does the browser ever run the command line that it shows?
7. Is Retry as careful as the first attempt?
8. Is the instant between Retry's last check and the command acceptable?
9. Can a late result move the user or start something?
10. Can "canceled" be said of work that finished?
11. Are the limits of Cancel acceptable?
12. Is the typed fetch unchanged, and the only fetch path?
13. Is Fetch offered only where there is something to get?
14. Are checkout paths in the local reports acceptable (T-03-31)?

### Gaps Summary

The browser renews its lists after a fetch but keeps the Info of any plugin page other than the one where the fetch started. A user who reads Info while waiting sees the pre-fetch text under a success message, and the plugin's components stay missing until the page is opened anew. The fix is local to `open-pages.ts` and `show` in `plugin-browser.ts`, with a test for Info opened during a held fetch.

---

_Verified: 2026-12-25T15:39:13Z_
_Verifier: Claude (gsd-verifier)_
