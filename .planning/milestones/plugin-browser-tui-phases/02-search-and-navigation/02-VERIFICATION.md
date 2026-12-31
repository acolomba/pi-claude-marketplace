---
phase: 02-search-and-navigation
verified: 2026-12-31T14:31:46Z
status: passed
score: 13/13 must-haves verified
covered_files:
  - ".planning/phases/02-search-and-navigation/02-01-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-01-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-02-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-02-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-03-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-03-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-04-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-04-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-05-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-05-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-06-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-06-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-07-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-07-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-08-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-08-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-09-PLAN.md"
  - ".planning/phases/02-search-and-navigation/02-09-SUMMARY.md"
  - ".planning/phases/02-search-and-navigation/02-CASES.md"
  - ".planning/phases/02-search-and-navigation/02-UAT.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/interactive-tui-harness.md"
  - "extensions/pi-claude-marketplace/domain/search-match.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-list.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-text.ts"
  - "extensions/pi-claude-marketplace/edge/browser/footer-hints.ts"
  - "extensions/pi-claude-marketplace/edge/browser/info-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/market-forms.ts"
  - "extensions/pi-claude-marketplace/edge/browser/open-pages.ts"
  - "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
  - "extensions/pi-claude-marketplace/edge/browser/pointer.ts"
  - "extensions/pi-claude-marketplace/edge/browser/selection.ts"
  - "extensions/pi-claude-marketplace/edge/browser/tab-strip.ts"
  - "extensions/pi-claude-marketplace/edge/browser/text-editor.ts"
  - "extensions/pi-claude-marketplace/edge/browser/viewport.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "features/lib/path-marketplace.ts"
  - "features/lib/plugin-picker.ts"
  - "features/plugin/tui/add-marketplace.feature"
  - "features/plugin/tui/browse.feature"
  - "features/plugin/tui/configure.feature"
  - "features/plugin/tui/filters.feature"
  - "features/plugin/tui/install-results.feature"
  - "features/plugin/tui/install-scope.feature"
  - "features/plugin/tui/pending.feature"
  - "features/plugin/tui/plugin-info.feature"
  - "features/plugin/tui/pointer.feature"
  - "features/plugin/tui/search.feature"
  - "features/plugin/tui/selection.feature"
  - "features/plugin/tui/terminal.feature"
  - "features/plugin/tui/text-editing.feature"
  - "features/plugin/tui/view-state.feature"
  - "features/step_definitions/command.steps.ts"
  - "features/step_definitions/marketplace/publishing.steps.ts"
  - "features/step_definitions/plugin/picker-input.steps.ts"
  - "features/step_definitions/plugin/picker.steps.ts"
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
  - "test/edge/browser/browser-text.test.ts"
  - "test/edge/browser/footer-hints.test.ts"
  - "test/edge/browser/info-rows.test.ts"
  - "test/edge/browser/plugin-browser.test.ts"
  - "test/edge/browser/pointer.test.ts"
  - "test/edge/browser/text-editor.test.ts"
  - "test/edge/browser/viewport.test.ts"
  - "test/edge/handlers/plugin/browse.test.ts"
  - "test/edge/register.test.ts"
covered_digest: "v5:sha256:e5ceaaafa6d3984d97c02b95523233bd8f198cd958596db6abd07d546da431c0"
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
    - "SF-01: Info is read again after an action from Browse or Installed (3260de90..c687cd2b, review of the server facts)"
    - "SF-02: the server of a plugin with a colon in its name has the right name"
    - "SF-03: the scenario runner gives each installed server its own state"
resolved_deferrals:
  - truth: "Messages, Settings and Pending are reachable by keyboard and pointer (rest of PBN-03)"
    addressed_in: "Phase 3 and Phase 7"
    evidence: "Phase 3 criteria 3 and 5: Messages and Settings join the tab strip. Phase 7 criterion 1: Pending completes the tab strip."
  - truth: "The Source field takes the editing commands (rest of PBN-07)"
    addressed_in: "Phase 6"
    evidence: "Phase 6 criterion 2: its Source field takes the editing commands of the search fields."
  - truth: "Install checkboxes keep their selection through filters and paging"
    addressed_in: "Phase 4"
    evidence: "Phase 4 criterion 3: selections survive paging, filters and tab changes."
  - truth: "A footer that is too wide drops its hints in the order of TUI-S87"
    addressed_in: "Phase 4"
    evidence: "Phase 4 criterion 5: TUI-S87 has its scenario."
accepted_human_verification:
  - test: "PBN-04. Review case N13 and the unit tests titled PBN-04."
    expected: "No action or focus follows from the name alone."
    why_human: "Judgment-tier prohibition. The LLM verdict is not authoritative."
  - test: "PBC-02. Review case S3 and the tests titled TUI-S101."
    expected: "A search never confirms text that the browser hides."
    why_human: "Judgment-tier prohibition."
  - test: "PBC-02. Review browser-list.ts and cases T14, T15, F9 and D11."
    expected: "A search uses no network, writes no file and changes no installation state."
    why_human: "Judgment-tier prohibition."
  - test: "PBN-08. Review the comparison rules of scripts/tui-compare.mjs, with nameCompanion, and the rule of scripts/tui-reference.mjs for a disabled plugin (case D9-disable)."
    expected: "No rule takes an expected cell from the output of Pi."
    why_human: "Judgment-tier prohibition. Not every rule was read."
  - test: "PBN-07. Review CutRing and case T12."
    expected: "No cut or search text reaches the clipboard, a file or a later browser."
    why_human: "Judgment-tier prohibition."
  - test: "PBN-07. Review cases T14 and T15."
    expected: "A paste never runs an action."
    why_human: "Judgment-tier prohibition."
  - test: "PBC-03. Review cases S20, S20-long and F19 to F21. In Project scope, paste a very long search that finds nothing."
    expected: "The screen still shows that a search, a filter or a scope emptied the list. The cut sentence loses its scope words, and the Scope control shows the choice."
    why_human: "Judgment-tier prohibition. The cut of the sentence is new."
  - test: "PBN-05. Review cases F1, F12 and N12."
    expected: "A scope or a filter changes no record and runs no action in another scope."
    why_human: "Judgment-tier prohibition."
  - test: "PBN-06. Review the tests titled TUI-S83."
    expected: "Every pointer action has a key."
    why_human: "Judgment-tier prohibition."
  - test: "PBN-06. Review case P2 and the tests titled TUI-S81 and TUI-S88."
    expected: "A canceled press changes no installation, configuration or choice."
    why_human: "Judgment-tier prohibition."
  - test: "PBC-04. Review cases D6 and D11."
    expected: "An unknown or unsupported fact never reads as supported."
    why_human: "Judgment-tier prohibition."
  - test: "PBC-04. Review case D11."
    expected: "Info starts no download."
    why_human: "Judgment-tier prohibition."
  - test: "PBC-04. Open Info of a server that reads a variable that has a value and one that has none."
    expected: "Info shows names only, never a value."
    why_human: "Judgment-tier prohibition, new in plan 02-09."
  - test: "PBC-04. Read the three forms of the Runtime line in the install form (case D9-variables)."
    expected: "No Runtime line says that the plugin cannot be installed, and Install stays offered."
    why_human: "Judgment-tier prohibition, new in plan 02-09."
  - test: "PBN-08. Review cases K4 and L6."
    expected: "A terminal below the minimum acts on no hidden control."
    why_human: "Judgment-tier prohibition."
  - test: "PBN-08. Review cases L5 and M3-plain."
    expected: "Focus is never shown by color alone."
    why_human: "Judgment-tier prohibition."
---

# Phase 2: Search and Navigation Verification Report

**Phase Goal:** Users can find and inspect any matching plugin offline, even in a large catalog or a small terminal.
**Verified:** 2026-12-31T14:31:46Z
**Status:** passed
**Re-verification:** Combined milestone tree at `a67548cec`

## Combined milestone verification

The named test `TUI-S23: Escape clears the text, leaves the field, clears the search and then closes` passed. `browser-list.ts` uses `rankMatch` and `compareSearchHits` across the matching records. `PluginBrowser.renew` rebuilds lists from the latest catalog, reconciles checked items and filters, and passes scoped lookups to `renewPages`. These callbacks account for literal key-link misses. `info-rows.ts` filters the supplied reasons in order, including `invalid options`, `requires config` and the standalone `unreadable` case. Ctrl+A goes to line editing while a search is active (D-PBT-15).

All four earlier deferrals are closed. The six live tabs in `tab-strip.ts` share keyboard order and pointer targets. The Source cases in `add-marketplace.feature` exercise shared cuts, Unicode and paste without submission. `selection.feature` covers hidden choices and `footer-hints.test.ts` checks TUI-S87. The former three-tab limit applied only during staging.

I checked the five roadmap criteria, plan requirements and previous fixes on `a67548cec` with Node v26.15.1. The focused checks used `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern '<title>' test/edge/browser/plugin-browser.test.ts`. Each named run reported one pass and zero failures. No new debt marker, orphan requirement or open review item surfaced. The 16 accepted checks remain in [the UAT record](02-UAT.md) and under `accepted_human_verification` below the fingerprint.

The diff from `039c81c76` outside planning Markdown was empty and no untracked build input appeared. I reused the [final validation](../08-import-reset-and-command-help/08-VALIDATION.md) and [case index](../08-import-reset-and-command-help/08-CASES.md). The recorded `npm run check:merge` and `npm run test:cucumber` exited 0 with 5,070 adapter and 384 builtin scenarios. Both terminal themes passed. I counted 128,076 matched transitions across 10,904 unique folders in the eight matrix logs and compared the 724-case evidence ledger byte for byte. The earlier results below describe the phase at acceptance. The combined check supersedes their revisions, line references and staging limits.

## Earlier phase acceptance

No gap and no warning is left. The 16 prohibitions of the plans are judgment-tier. The maintainer accepted all 16 findings on 2026-12-24. [02-UAT.md](02-UAT.md) records them.

## Re-verification

The check ran on `ce58e64f`. Since `1e685d35`, the revision of the full evidence, only `.planning/` files changed. Since the previous verification (`a4131847`), two source files changed: `info-rows.ts` and `plugin-browser.ts` (commits `3260de90`, `ed315a96`, `c687cd2b`).

| Item | Result | Evidence |
| --- | --- | --- |
| SF-01: Info was stale after an action from a list | Closed | `plugin-browser.ts` `reconcile` (865) now always reads Info through `inspect` (352), on the path from a list and from a catalog. The unit tests titled "PBC-04: Info shows what the typed command reads after ..." and the builtin scenario "Disabling a plugin takes the state of its server out of Info" passed here. |
| SF-02: wrong server name for a plugin with a colon | Closed | `info-rows.ts` 64-66 cuts the prefix `plugin:<name>:`. The info command builds the name with the same plugin name (`mcpServerDisplayName`). The unit test passed here. |
| SF-03: the scenario runner gave each server the state of `api` | Closed | `tui-scenarios.mjs` `writtenServer` writes the state line with the server's own name. The case D9-disable is in the matrix and the ledger. |

### The changed `reconcile`

A temporary script drove `PluginBrowser` through each path below. It was deleted after the run.

| Path | Result |
| --- | --- |
| Enable, disable and install from a marketplace catalog | The page is read again. The marker is on the first action, or on Info after an install. Escape returns to the catalog. |
| Uninstall from a catalog | No second read. The catalog shows with the result. |
| Layered removal that keeps the other layer | The page is read again, and the marker stays on Uninstall. |
| Failed install from Browse | The page of the offer shows again with the result. Escape returns to the list on the same plugin. |
| One name in two scopes | The action and the read keep the scope of the record. The other record does not change. |
| Install in Project from a User installation | The User page is read again, with the marker on Info. |
| Failed read after an action | The reason shows above the result. Escape returns to the list, and Enter opens the page again. |
| Keys during the read | Ignored, except Escape and Ctrl+C. |
| Escape during the read | Returns to the list or the catalog. The late answer changes nothing. |
| Ctrl+C during the read, or Escape in a small terminal | The browser closes, and the late answer draws nothing. |
| Close during the write | The command waits for the write and starts no read. |
| A result of more than two rows | It opens its own page after the read. Escape returns to the plugin page. |
| Space on Installed | One read and one write. The list stays. |

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: keys and pointer reach Browse, Installed and Marketplaces; Escape clears, returns, closes; views keep search, filters and focus | VERIFIED | Regression: 802 unit tests, N13, navigation scenarios |
| 2 | SC2: All, Project, User; a record keeps its scope; editing, cut, restore and paste without submit | VERIFIED | Regression: unit tests, "A pasted search never submits" |
| 3 | SC3: search agrees with the command, filters, and Rows and Info facts | VERIFIED | Info now reads fresh facts after each action. D9-disable, D9-state, D9-variables, D6, D9 and D11 passed here |
| 4 | SC4: paging, bounds, mouse, range, bounded formatting | VERIFIED | Regression: unit tests; `viewport.ts` and `pointer.ts` unchanged |
| 5 | SC5: fits at 60x20 and above; no hidden action; recovery | VERIFIED | The long-search, small-terminal and canceled-press scenarios passed here. A failed or slow read after an action leaves a way back |
| 6 | 02-01: comparison passes; focus never moves to a plugin by name alone | VERIFIED | `matrix.json` on `1e685d35`; N13 and the two-scope actions passed here |
| 7 | 02-02: order and ties, no result limit, hidden source text never matches, empty list has no action | VERIFIED | Unit tests; `browser-list.ts` unchanged |
| 8 | 02-03 and 02-08: Pi matches the pin cell by cell, each scenario has a failing and a passing run | VERIFIED | 2,714 of 2,714 cells, 28,869 of 28,869 steps. Adapter 181 and builtin 6, green and red. The ledger (187 rows) equals the new recording |
| 9 | 02-04: whole characters, ten cuts in memory only, safe paste | VERIFIED | Unit tests; source unchanged |
| 10 | 02-05: status filters, one box for a duplicate name, empty sentences, dim bulk rows | VERIFIED | Unit tests; source unchanged |
| 11 | 02-06: press and release on one target; drag, wheel, key, resize cancel | VERIFIED | Unit tests, P2 |
| 12 | 02-07: unknown version and description, remote unknowns, companion sentence, no network for Info | VERIFIED | Unit tests, D11. The read after an action sends no `--fetch` |
| 13 | 02-08: docs in both languages; three original tabs and later additions, logo from 88 columns | VERIFIED | Six tabs in `tab-strip.ts` and paired terminal comparisons |

**Score:** 13/13 truths verified (0 present, behavior-unverified). The four truths of plan 02-09 are part of truths 3 and 5.

### Deferrals resolved in later phases

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | Messages, Settings and Pending tabs | Phases 3 and 7 | Their success criteria |
| 2 | Source field editing | Phase 6 | Criterion 2 |
| 3 | Install checkboxes | Phase 4 | Criterion 3 |
| 4 | TUI-S87 | Phase 4 | Criterion 5 |

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `edge/browser/info-rows.ts` | VERIFIED | `serverName` (64), `runtimeRows` (143), `infoRows` (175); used by `plugin-browser.ts` for Info and the install form |
| `edge/browser/plugin-browser.ts` | VERIFIED | `reconcile` reads Info on every path to a plugin page; `list` still cuts the empty sentence to the free rows (1708-1710) |
| `02-CASES.md` | VERIFIED | Has case D9-disable and the repeated checks |
| Other browser modules and feature files | VERIFIED | Unchanged, or extended with the new scenario |

### Key Link Verification

| From | To | Status |
| --- | --- | --- |
| `reconcile` | `inspect`, then the typed info handler through `perform` | WIRED |
| `info-rows.ts` `runtimeRows` | typed fields of `McpServerSummaryEntry` | WIRED |
| `browse.ts` | typed info handler and `PluginBrowser.handleMouse` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Source | Status |
| --- | --- | --- |
| Plugin page and Info after an action | A new offline `info` of the record in its scope, with the refreshed list entry | FLOWING |
| Runtime lines | `scanClaudeServerVariables` and the server status, through the typed info handler | FLOWING |
| List rows | Marketplace records, list payload, config layers | FLOWING |

### Behavioral Spot-Checks

All runs were on `ce58e64f`, with `TMPDIR=/var/tmp/pbt`.

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Browser unit tests | `node --test test/edge/browser/*.test.ts test/edge/handlers/plugin/browse.test.ts` | 802 of 802 | PASS |
| Case inventory | `node --test test/architecture/plugin-picker.test.ts` | 93 of 93 | PASS |
| Actions, refusals, two scopes, Info, paste, long search, small terminal, canceled press | 48 named scenarios, adapter profile | 48 of 48, 1,324 steps | PASS |
| Info after Disable, state and variables of a server | 3 named scenarios, builtin profile | 3 of 3, 56 steps | PASS |
| Paths of `reconcile` | Temporary script on `PluginBrowser` | All as in the table above | PASS |

`npm run check`, `tui-compare.mjs --all` and the whole Cucumber profiles were not run again. The records in `/var/tmp/pbt/browser-cases.Go4hjo` and `/var/tmp/pbt/pi-tui-compare-4BcEgV` were read, on revision `1e685d35`.

### Probe Execution

SKIPPED. No plan declares a `probe-*.sh` script.

### Requirements Coverage

| Requirement | Plans | Status | Evidence |
| --- | --- | --- | --- |
| PBN-03 | 02, 03, 05, 06, 08 | SATISFIED | Truth 1 and the completed six-tab strip. |
| PBN-04 | 01, 02, 03, 05, 06, 08 | SATISFIED | Truths 1 and 6 |
| PBN-05 | 05, 06, 08 | SATISFIED | Truths 2 and 10 |
| PBN-06 | 01, 02, 06, 08 | SATISFIED | Truths 4 and 11 |
| PBN-07 | 02, 04, 06, 08 | SATISFIED | Truths 2 and 9 plus Source editing in Phase 6. |
| PBN-08 | 02, 03, 05, 08, 09 | SATISFIED | Truth 5. TUI-S87 covered in Phase 4. |
| PBC-02 | 02, 03, 08 | SATISFIED | Truths 3 and 7 |
| PBC-03 | 02, 03, 05, 08 | SATISFIED | Truth 10 |
| PBC-04 | 07, 08, 09 | SATISFIED | Truths 3 and 12 |
| PBC-07 | 01, 06, 08 | SATISFIED | Truth 4 |

All ten IDs of the phase are in plan frontmatter. REQUIREMENTS.md maps no other ID to Phase 2. PBN-03 and PBN-07 each have a part that a later phase delivers, so mark them with care.

### Judgment Prohibitions

The maintainer accepted the judgments below in [02-UAT.md](02-UAT.md).

| Rule | Verdict | Basis |
| --- | --- | --- |
| PBN-04, no focus or action by name alone | Holds | Ids are scope, marketplace and name. The read after an action takes the record of one scope |
| PBC-02, search never confirms hidden text | Holds | Source unchanged |
| PBC-02, search uses no network and writes nothing | Holds | `browser-list.ts` is unchanged and pure |
| PBN-08, no comparison rule takes its cell from Pi | Holds for the rules read | `nameCompanion` writes a constant from the decision. The new rule in `tui-reference.mjs` (175-187) copies the hand-written lines of the offer when a plugin becomes disabled. `writtenServer` derives `not loaded` from the published file. Neither reads output of Pi. 02-CASES.md records the rule, and the scenario in Pi compares the typed command |
| PBN-07, cuts and search text stay in memory | Holds | Source unchanged |
| PBN-07, a paste never runs an action | Holds | T14 run here |
| PBC-03, an empty list never hides its cause | Holds, two limits | A search among partly filtered rows names the search only. A very long search cuts off the scope words; the Scope control still shows the choice. The pin does the same |
| PBN-05, scope and filters change no record | Holds | Source unchanged |
| PBN-06, no action by pointer only | Holds | Source unchanged |
| PBN-06, a canceled press changes nothing | Holds | P2 run here |
| PBC-04, unknown or unsupported never reads as supported | Holds | `supportedKinds` is unchanged; D11 run here |
| PBC-04, Info never starts a download | Holds | `actionArgs` sends no `--fetch`, also for the new read after an action. The info orchestrator is outside `NETWORK_SEAMS` |
| PBC-04, Info never shows a variable value | Holds | Only the server name changed in `info-rows.ts`. It reads no environment and prints no server config |
| PBC-04, a Runtime line never says the plugin cannot be installed | Holds | The text of the lines is unchanged |
| PBN-08, a small terminal acts on nothing hidden | Holds | L6 run here |
| PBN-08, focus is never color alone | Holds | Source markers unchanged |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` marker is in a file changed since the previous verification.

### Notes (not gaps, not warnings)

- Between an action from a list and the end of the new read, the screen shows a page titled `Info` with `Working…` (`plugin-browser.ts` 889-890).
- When that read fails, the page with the actions does not come back by itself. Escape and Enter open it again.
- `settle` (`plugin-browser.ts` 314) waits for a write and not for a read. A close during the read lets the read end after the command. It writes nothing and draws nothing, as every page read before.
- 02-REVIEW-FIX.md marks SF-01 to SF-03 "requires human verification". Unit tests and scenarios exercise each one, so this report adds no human item for them.
- The first faulted adapter run on `1e685d35` failed case I1 for the wrong reason (Pi was not ready within 15 seconds). 02-CASES.md records it and the full repeat.
- Info names the kinds of components and not each skill, command, agent or workflow, which the typed command lists. CONTEXT asks for "components with their support", and the pin does the same.
- The state of an installed server has its scenarios under the built-in MCP only. With pi-mcp-adapter the unit tests cover the rows.
- `deferred-items.md` records the cold-cache timeout as resolved in `cc806850`. `prepareTemporaryDirectory` in `features/support/world.ts` links the warmed jiti cache.

### Accepted human verification

All 16 items passed. Item 4 in `02-UAT.md` includes D9-disable.

### Gaps Summary

No gap. Info now shows fresh facts after an action from any page, and a server keeps its declared name. The phase goal is met in the code and in the runs. The maintainer accepted the judgment prohibitions on 2026-12-24.

---

_Verified: 2026-12-31T14:31:46Z_
_Verifier: Claude (gsd-verifier)_
