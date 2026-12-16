---
phase: 06-shared-status-cache
verified: 2026-12-16T06:12:55Z
status: human_needed
score: 7/7 must-haves verified
covered_files:
  - ".planning/phases/06-shared-status-cache/06-01-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-01-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-02-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-02-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-03-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-03-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-04-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-04-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-05-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-05-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-06-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-06-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-07-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-07-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-08-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-08-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-09-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-09-SUMMARY.md"
  - ".planning/phases/06-shared-status-cache/06-10-PLAN.md"
  - ".planning/phases/06-shared-status-cache/06-10-SUMMARY.md"
  - "extensions/pi-claude-marketplace/domain/manifest-cache.ts"
  - "extensions/pi-claude-marketplace/domain/manifest.ts"
  - "extensions/pi-claude-marketplace/edge/completions/data.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/tools.ts"
  - "extensions/pi-claude-marketplace/edge/register.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-row.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/plugin-state-classifier.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/search.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/README.md"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/reset.ts"
  - "extensions/pi-claude-marketplace/persistence/locations.ts"
  - "extensions/pi-claude-marketplace/shared/atomic-json.ts"
  - "extensions/pi-claude-marketplace/shared/completion-cache.ts"
  - "extensions/pi-claude-marketplace/shared/errors.ts"
  - "extensions/pi-claude-marketplace/shared/file-identity.ts"
  - "extensions/pi-claude-marketplace/shared/notification-dispatch.ts"
  - "features/plugin/linked-cache.feature"
  - "features/plugin/status-freshness.feature"
  - "features/step_definitions/completion.steps.ts"
  - "features/step_definitions/scope-state.steps.ts"
  - "test/integration/plugin-status-freshness.test.ts"
  - "test/live-uat/search-timing.mjs"
covered_digest: "v4:sha256:4c8942a1c4a5e828236546c8069fbb0d8342dc123333228c119660729d739780"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Confirm or reverse D-PS-13 (P6-DC-01, High, open): the cache holds what a plugin's files say, and each run composes the row from that and the install record"
    expected: "Either the maintainer accepts the change to the answer of 2026-12-15 (\"the cache holds the whole row\"), or asks for whole rows in the cache, which each install, enable, or disable would then empty. The same review can settle P6-DC-02 to P6-DC-10, which are also open"
    why_human: "The autonomous run changed an answer that the maintainer gave. The behavior that the maintainer asked for holds in every check below, but no test can accept a changed decision."
---

# Phase 6: Shared Status Cache Verification Report

**Phase Goal:** `list`, `search`, and the completions compose a plugin's row from one cache of plugin facts for each scope and marketplace, the next read after every command is right, and a search with a status filter meets a time budget.
**Verified:** 2026-12-16, at HEAD `3abb1228`
**Status:** human_needed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | One module below the edge layer fills the cache, and `list`, `search`, and the completions read through it (SCACHE-01) | VERIFIED | `orchestrators/plugin/candidate-facts.ts` is the only caller of `openPluginFacts`. `list-flow.ts` uses it for `list`, `search`, the browser, and the LLM tool, and `orchestrators/edge-deps.ts` uses it for the completions. `index.ts` makes one cache and passes it to all of them |
| 2 | With a current cache, `list` and `search` read no file of a plugin they print or count, and the rows equal those before (SCACHE-02, SPD-01) | VERIFIED | Read trace and row comparison below. A local-folder marketplace is read each time, as D-PS-15 says |
| 3 | For each command of SCACHE-03, a test shows that a `list` or a `search` right after it prints the new status | VERIFIED | `test/integration/plugin-status-freshness.test.ts` has 24 command cases that cover the whole list of SCACHE-03, the background autoupdate and a load with autoapply among them. Run here: 26 of 26 pass. The own matrix below agrees in both scopes |
| 4 | A changed catalog, a cache file that does not load, and a cache of another format each give a fresh read with no error (SCACHE-04, SCACHE-05) | VERIFIED | Broken-file run below. The test file and the random run below cover a catalog edited by hand. A scenario covers a repaired catalog |
| 5 | With `cache/` or a folder under it a link, no command writes or removes a file outside the extension root (SCACHE-06) | VERIFIED | Linked-folder run below: content and time of every file behind the link are the same after all commands. The three scenarios of `linked-cache.feature` fail on the code before this phase |
| 6 | The timing script's recorded run meets the budgets, with a budget for a filtered search (SPD-02) | VERIFIED | `06-MEASUREMENT.md` records `search e --available` at 113.4 ms (budget 150). It measured `5c10c21d`, before seven later fixes, so the script ran again here at HEAD: every budget met |
| 7 | Scenarios cover a `list` and a `search` after a status change, and the documents describe the search and the cache as they stand (SCMD-05, SDOC-04) | VERIFIED | 64 scenarios of the three feature files pass. Each of the 10 new ones fails without its change (below). Documents checked below |

**Score:** 7/7 truths verified (0 present, behavior-unverified). One decision item stays for the maintainer (below).

## Behavioral Checks

Every run used scratch copies, a temporary home, its own `PI_CODING_AGENT_DIR`, and a network namespace with loopback only. Each "process" is a Node process that loads the real extension through its factory, with a stand-in for the Pi host. The reference builds are the phase base `a961b4dc` with its completion cache bypassed, and, for the random run and the row comparison, also with its in-memory catalog bypassed.

| Check | Result |
| --- | --- |
| Command matrix, user scope | 41 steps, 6,888 comparisons, 0 stale |
| Command matrix, project scope | 41 steps, 6,888 comparisons, 0 stale |
| Control: HEAD with the check of the stamp removed | Reports stale rows from the first install on, so the matrix can see a stale row |
| Random commands in both scopes at once, one process under Pi's built-in MCP | 154 steps, 37 of which changed something, 7,854 comparisons, 0 stale |
| The same, while the other two processes read during each command | 135 steps, 43 of which changed something, 6,885 comparisons, 0 stale |
| `git-subdir` and `url` sources, two entries of one name, a failed marketplace refresh, `reset --keep-data`, `bootstrap` | 0 stale |
| Rows against `a961b4dc`: 260 generated plugins, every status filter, text and JSON mode, the tool, completions, three MCP states, each cold, from memory, and from the file | 1,035 comparisons, 0 differences |

Each matrix step compares about 67 views (`list`, `search` per filter, the tool, and completions, per scope) in the process that ran the command, in a second long-lived process, and in a new one. The marketplaces are a git clone, a second git clone, a commit-pinned clone, a hosted catalog, and a local folder. Three steps moved no row and so prove little: `fetch` in the pinned marketplace, `marketplace update` of the pinned marketplace, and a second `reset`. `apply` after a changed pin moved 27 views and is right.

### Read trace

With a current cache, from memory or from the file in a new process, the traced commands read no plugin file and write nothing. The only contact with a plugin's folder is `lstat` on the folder names that lead to an installed plugin. That is the path check of the install record (NFR-10), and it reads no content. Only the local-folder marketplace has its plugin files read.

### Broken and linked caches

Project scope, 19 states: control, missing, empty, garbage, `null`, `[]`, formats 8 and 10, bad facts, a folder in place of the file, an unreadable file, a read-only folder, a folder with no access, `cache` as a plain file, and links at `cache/`, `cache/plugins/`, and the file, a dangling link, and a link to itself. The state was planted again before each of 19 commands and before the reads after it. User scope: control and six of these states. Each state gives 119 outputs.

- All outputs equal the control, except `reset` with a cache folder that it has no right to delete. It reports `(failed) {permission denied}`. The base prints the same for the read-only folder, because `reset` must delete that folder. This is not a fault of the cache.
- Nothing behind a link changed.
- With a link at `cache/plugins/` or a plain file at `cache`, the old code offers no completion at all. HEAD offers the right ones.

### Timing at HEAD

Run here on a busy machine (load average about 11 to 13):

| Command (5,000 plugins, current cache) | Median ms | Budget ms |
| --- | --- | --- |
| `search quartz relay` | 36.9 | 150 |
| `search zzqxj` | 26.8 | 150 |
| `search e` | 53.9 | 300 |
| `search quartz relay --available` | 41.2 | 300 |
| `search e --available` | 139.5 | 150 |

The first `search e --available` with nothing cached took 16.9 s. It has no budget (P6-DC-06).

### Tests and scenarios run here

| Run | Result |
| --- | --- |
| Ten named unit test files (cache, file identity, atomic write, catalog cache, facts, edge deps, locations, completion data, list, search) | 512 pass, 0 fail |
| `plugin-status-freshness.test.ts` | 26 pass, 0 fail |
| `status-freshness`, `linked-cache`, and `search` features, adapter profile | 64 scenarios pass |
| New scenarios on the code of `a961b4dc` | The 4 completion and the 3 linked-folder scenarios fail, as they should |
| `status-freshness` on HEAD with the stamp check removed | The 3 `list` and `search` scenarios fail, as they should |

`npm run check` was not run by this verification. The caller runs it.

## Accepted limits against the success criteria

None of D-PS-14, D-PS-15, and P6-DC-01 to P6-DC-10 breaks a success criterion.

- **P6-DC-07:** SCMD-05 says that each scenario fails without the change. The `list` and `search` scenarios pass on the old code, which had no cache there. They fail when the check is removed from the new code, which is the change that they guard.
- **P6-DC-03 and D-PS-15:** `list` does not cache a local-folder marketplace. Criterion 2 names this exception.
- **P6-DC-08:** one plugin download empties the cache of the scope. Rows stay right, and only the next run is slow.

## Requirements Coverage

| Requirement | Plans | Status |
| --- | --- | --- |
| SCACHE-01 | 01, 03, 06, 07, 08 | SATISFIED (truth 1) |
| SCACHE-02 | 01, 03, 06 | SATISFIED (truth 2) |
| SCACHE-03 | 05, 08, 09 | SATISFIED (truth 3) |
| SCACHE-04 | 01, 03, 09 | SATISFIED (truth 4) |
| SCACHE-05 | 02, 03, 04, 08 | SATISFIED (truth 4) |
| SCACHE-06 | 02, 04, 08 | SATISFIED (truth 5) |
| SPD-01 | 07 | SATISFIED (truth 2) |
| SPD-02 | 01, 10 | SATISFIED (truth 6) |
| SCMD-05 | 03, 07, 08 | SATISFIED (truth 7) |
| SDOC-04 | 10 | SATISFIED (truth 7) |

No requirement of this phase is missing from the plans.

## Artifacts, links, and prohibitions

`verify.artifacts` and `verify.key-links` pass for nine plans. In plan 06-06, one artifact check fails: it looks for `pluginFactReader(` in `orchestrators/edge-deps.ts`. Plan 06-08 (commit `8102a7ab`) replaced that call with the shared `readCatalogFacts`, which criterion 1 asks for. This is not a gap.

All prohibitions of the plans are of the kind `test`. The runs above cover those on rows, links, failures, and budgets. The plans hold no `<human-check>` block.

## Documents

`README.md`, `README.es.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/output-catalog.md`, and `.planning/codebase/` agree with the code. No current document names the removed plugin index, its old format 7, or the removed note "completion cache refresh". D-PS-01 is marked as reversed, and D-PS-13 says that it changes the maintainer's answer.

## Anti-Patterns

No `TBD`, `FIXME`, `XXX`, `TODO`, or `HACK` in a file that this phase changed. No stub found.

## Notes (no action needed for the goal)

- The margin of `search e --available` is small: 139.5 ms of 150 ms on a busy machine. The slowest of the 20 runs took 174.3 ms, and the budget covers the median.
- `06-MEASUREMENT.md` names a commit that is older than the last seven code fixes. The table above closes that difference.
- The rule for file systems that store whole seconds is proven by unit tests only. No such file system, and no macOS or Windows, was used here.

## Human Verification Required

### 1. Confirm or reverse D-PS-13

**Test:** Read P6-DC-01 in `.planning/DUBIOUS-CHOICES.md` and D-PS-13 in `.planning/PROJECT.md`.
**Expected:** The maintainer accepts that the cache holds what a plugin's files say and not the whole row, or asks for whole rows. With whole rows, each install, enable, or disable would empty the cache. P6-DC-02 to P6-DC-10 are open too and can be settled in the same review.
**Why human:** The autonomous run changed an answer that the maintainer gave on 2026-12-15. The two things asked for, a right row after every command and `list` on the same cache, hold in every check.

## Gaps Summary

No gaps. The phase goal is achieved in the code.

---

_Verified: 2026-12-16_
_Verifier: Claude (gsd-verifier)_
