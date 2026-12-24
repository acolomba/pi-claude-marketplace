---
phase: 02-search-and-navigation
verified: 2026-12-24T15:56:28Z
status: human_needed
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
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/interactive-tui-harness.md"
  - "extensions/pi-claude-marketplace/edge/browser/browser-list.ts"
  - "extensions/pi-claude-marketplace/edge/browser/browser-text.ts"
  - "extensions/pi-claude-marketplace/edge/browser/info-rows.ts"
  - "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts"
  - "extensions/pi-claude-marketplace/edge/browser/pointer.ts"
  - "extensions/pi-claude-marketplace/edge/browser/text-editor.ts"
  - "extensions/pi-claude-marketplace/edge/browser/viewport.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts"
  - "features/lib/path-marketplace.ts"
  - "features/lib/plugin-picker.ts"
  - "features/plugin/tui/browse.feature"
  - "features/plugin/tui/filters.feature"
  - "features/plugin/tui/install-results.feature"
  - "features/plugin/tui/install-scope.feature"
  - "features/plugin/tui/plugin-info.feature"
  - "features/plugin/tui/pointer.feature"
  - "features/plugin/tui/search.feature"
  - "features/plugin/tui/terminal.feature"
  - "features/plugin/tui/text-editing.feature"
  - "features/plugin/tui/view-state.feature"
  - "features/step_definitions/command.steps.ts"
  - "features/step_definitions/marketplace/publishing.steps.ts"
  - "features/step_definitions/plugin/picker-input.steps.ts"
  - "features/step_definitions/plugin/picker.steps.ts"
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
  - "test/edge/browser/info-rows.test.ts"
  - "test/edge/browser/plugin-browser.test.ts"
  - "test/edge/browser/pointer.test.ts"
  - "test/edge/browser/text-editor.test.ts"
  - "test/edge/browser/viewport.test.ts"
  - "test/edge/handlers/plugin/browse.test.ts"
  - "test/edge/register.test.ts"
covered_digest: "v4:sha256:36906797f2d74bebace8edc316b64c94d4da048ff9a4413480473a0a3aedf939"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 12/13
  gaps_closed:
    - "PBC-04: Info and the install form name the unset and withheld variables of each MCP server, and Info of an installed plugin names the state of each server that is not healthy"
    - "W1: a search of any length leaves the field and the hints on a 60x20 screen"
    - "W2: ROADMAP.md Phase 4 criterion 5 names TUI-S87"
  gaps_remaining: []
  regressions: []
deferred:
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
human_verification:
  - test: "PBN-04. Review case N13 and the unit tests titled PBN-04."
    expected: "No action or focus follows from the name alone."
    why_human: "Judgment-tier prohibition. The LLM verdict is not authoritative."
  - test: "PBC-02. Review case S3 and the tests titled TUI-S101."
    expected: "A search never confirms text that the browser hides."
    why_human: "Judgment-tier prohibition."
  - test: "PBC-02. Review browser-list.ts and cases T14, T15, F9 and D11."
    expected: "A search uses no network, writes no file and changes no installation state."
    why_human: "Judgment-tier prohibition."
  - test: "PBN-08. Review the comparison rules of scripts/tui-compare.mjs, with the new nameCompanion."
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
**Verified:** 2026-12-24T15:56:28Z
**Status:** human_needed
**Re-verification:** Yes, after gap closure

No gap and no warning is left. The status is `human_needed` only because the 16 prohibitions of the plans are judgment-tier. A person must accept them.

## Re-verification

The check ran on `a4131847`. Since `84fd8a10`, the revision of the full evidence, only `.planning/` files changed. Since the previous verification, two source files changed: `info-rows.ts` and two lines of `plugin-browser.ts`.

| Item | Result | Evidence |
| --- | --- | --- |
| Gap: Info leaves out MCP server facts | Closed | `info-rows.ts` 140-153 writes one `Runtime:` line for each state, list of unset names and list of withheld names. `infoRows` 176-204 puts the lines in Info and in the install form. D9-variables passed here on both profiles, and D9-state on the builtin profile. Both compare the typed command with the same facts. Unit tests cover all 12 states. |
| W1: a long search pushes the hints off the screen | Closed | `plugin-browser.ts` 1718-1723 keeps only the free rows of the sentence. A probe here drew 2,100 frames: five sizes, seven searches up to 20,000 characters (with CJK and emoji), five lists, two scopes, typed and committed, with and without a broken marketplace. Each frame had the height of the terminal and ended with the hints. |
| W2: TUI-S87 has no roadmap entry | Closed | ROADMAP.md Phase 4 criterion 5 names it. |
| Previous missing item: comparison rule for the new lines | Closed | The pin's fixture takes the `Runtime:` text, and `nameCompanion` replaces the one row about the implementation. 02-CASES.md records the difference. |
| Previous missing item: facts of the typed command | Closed | The table in 02-CASES.md agrees with `renderPluginInfo` and `mcpEntryText` in `notification-grammar.ts`. |

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: keys and pointer reach Browse, Installed and Marketplaces; Escape clears, returns, closes; views keep search, filters and focus | VERIFIED | Regression: unit tests, N13 |
| 2 | SC2: All, Project, User; a record keeps its scope; editing, cut, restore and paste without submit | VERIFIED | Regression: unit tests, "A pasted search never submits" |
| 3 | SC3: search agrees with the command, filters, and Rows and Info facts | VERIFIED | Previously failed. See Re-verification. S1, F19, D6, D9 and D11 passed here |
| 4 | SC4: paging, bounds, mouse, range, bounded formatting | VERIFIED | Regression: unit tests, P15-mixed |
| 5 | SC5: fits at 60x20 and above; no hidden action; recovery | VERIFIED | W1 closed. The long-search scenario, L6 and P2 passed here |
| 6 | 02-01: comparison passes; focus never moves to a plugin by name alone | VERIFIED | `matrix.json` on `84fd8a10` |
| 7 | 02-02: order and ties, no result limit, hidden source text never matches, empty list has no action | VERIFIED | Unit tests, S1 |
| 8 | 02-03 and 02-08: Pi matches the pin cell by cell, each scenario has a failing and a passing run | VERIFIED | 2,698 of 2,698 cells, 28,643 of 28,643 steps. Adapter 181 and builtin 5, green and red. The ledger equals a new recording (186 rows) |
| 9 | 02-04: whole characters, ten cuts in memory only, safe paste | VERIFIED | Unit tests; source unchanged |
| 10 | 02-05: status filters, one box for a duplicate name, empty sentences, dim bulk rows | VERIFIED | Unit tests, F19 |
| 11 | 02-06: press and release on one target; drag, wheel, key, resize cancel | VERIFIED | Unit tests, P2 |
| 12 | 02-07: unknown version and description, remote unknowns, companion sentence, no network for Info | VERIFIED | Unit tests, D11 |
| 13 | 02-08: docs in both languages; strip of three tabs; logo from 88 columns | VERIFIED | Files unchanged since the previous check |

**Score:** 13/13 truths verified (0 present, behavior-unverified). The four truths of plan 02-09 are part of truths 3 and 5.

### Deferred Items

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
| `edge/browser/info-rows.ts` | VERIFIED | Has `runtimeRows`; used by `plugin-browser.ts` for Info and the install form |
| `edge/browser/plugin-browser.ts` | VERIFIED | `list` cuts the empty sentence to the free rows |
| `02-CASES.md` | VERIFIED | Has "Facts of the typed command" |
| Other browser modules and feature files | VERIFIED | Unchanged, or extended with the three new scenarios |

### Key Link Verification

| From | To | Status |
| --- | --- | --- |
| `info-rows.ts` `runtimeRows` | typed fields of `McpServerSummaryEntry` | WIRED |
| `plugin-browser.ts` | `infoRows` | WIRED |
| `browse.ts` | typed info handler and `PluginBrowser.handleMouse` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Source | Status |
| --- | --- | --- |
| Runtime lines | `scanClaudeServerVariables` and `withMcpServerStatus`, through the typed info handler that the browser captures | FLOWING |
| List rows | Marketplace records, list payload, config layers | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Browser unit tests | `node --test test/edge/browser/*.test.ts test/edge/handlers/plugin/browse.test.ts` | 796 passed, 0 failed | PASS |
| D9-variables, long search, N13, S1, F19, P2, P15-mixed, D11, T14, L6, D6, D9 | Named scenarios, adapter profile | 12 scenarios, 304 steps passed | PASS |
| D9-variables, D9-state, D6 | Named scenarios, builtin profile | 3 scenarios, 55 steps passed | PASS |
| Frame height with long searches | Temporary script on `PluginBrowser` | 2,100 frames, 0 too high | PASS |
| No variable value in Info | Temporary script: set values, a withheld key and a `:-` default go through the scan and `infoRows` | Names only, in both modes | PASS |

`npm run check`, `tui-compare.mjs --all` and the whole Cucumber profiles were not run again. Their records in `/var/tmp/pbt/browser-cases.F2FWzK` and `/var/tmp/pbt/pi-tui-compare-QfvU6E` were read, on revision `84fd8a10`.

### Probe Execution

SKIPPED. No plan declares a `probe-*.sh` script.

### Requirements Coverage

| Requirement | Plans | Status | Evidence |
| --- | --- | --- | --- |
| PBN-03 | 02, 03, 05, 06, 08 | SATISFIED for this phase | Truth 1. Three more tabs are deferred. |
| PBN-04 | 01, 02, 03, 05, 06, 08 | SATISFIED | Truths 1 and 6 |
| PBN-05 | 05, 06, 08 | SATISFIED | Truths 2 and 10 |
| PBN-06 | 01, 02, 06, 08 | SATISFIED | Truths 4 and 11 |
| PBN-07 | 02, 04, 06, 08 | SATISFIED for the search fields | Truths 2 and 9. Source field deferred. |
| PBN-08 | 02, 03, 05, 08, 09 | SATISFIED | Truth 5. TUI-S87 deferred. |
| PBC-02 | 02, 03, 08 | SATISFIED | Truths 3 and 7 |
| PBC-03 | 02, 03, 05, 08 | SATISFIED | Truth 10 |
| PBC-04 | 07, 08, 09 | SATISFIED | Truths 3 and 12 |
| PBC-07 | 01, 06, 08 | SATISFIED | Truth 4 |

All ten IDs of the phase are in plan frontmatter. REQUIREMENTS.md maps no other ID to Phase 2. PBN-03 and PBN-07 each have a part that a later phase delivers, so mark them with care.

### Judgment Prohibitions

These verdicts come from an LLM reading code and tests. They are not authoritative. Flag: `unverified-prohibition`, human review recommended.

| Rule | Verdict | Basis |
| --- | --- | --- |
| PBN-04, no focus or action by name alone | Holds | Ids are scope, marketplace and name |
| PBC-02, search never confirms hidden text | Holds | Marketplace match reads the redacted source |
| PBC-02, search uses no network and writes nothing | Holds | `browser-list.ts` is unchanged and pure |
| PBN-08, no comparison rule takes its cell from Pi | Holds for the rules read | `nameCompanion` writes a constant from the decision. `writtenServer` builds the fixture from the published file. Self-test 34 of 34 is recorded |
| PBN-07, cuts and search text stay in memory | Holds | `CutRing` has no output |
| PBN-07, a paste never runs an action | Holds | T14 run here |
| PBC-03, an empty list never hides its cause | Holds, two limits | A search among partly filtered rows names the search only. A very long search cuts off the scope words; the Scope control still shows the choice. The pin does the same |
| PBN-05, scope and filters change no record | Holds | Source unchanged |
| PBN-06, no action by pointer only | Holds | Source unchanged |
| PBN-06, a canceled press changes nothing | Holds | P2 run here |
| PBC-04, unknown or unsupported never reads as supported | Holds | `supportedKinds` is unchanged; D11 run here |
| PBC-04, Info never starts a download | Holds | No `--fetch` in `actionArgs` |
| PBC-04, Info never shows a variable value | Holds | The scan returns names only, `info-rows.ts` reads no environment and prints no server config. Probe above |
| PBC-04, a Runtime line never says the plugin cannot be installed | Holds | The lines are a state word, `variables not set:` and `credentials it never gets:`. D9-variables offers Install under them |
| PBN-08, a small terminal acts on nothing hidden | Holds | L6 run here |
| PBN-08, focus is never color alone | Holds | Source markers unchanged |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` marker is in a file changed since the previous verification.

### Notes (not gaps, not warnings)

- Info names the kinds of components and not each skill, command, agent or workflow, which the typed command lists. CONTEXT asks for "components with their support", and the pin does the same. The plan lists this under "Decisions to revisit".
- The state of an installed server has a scenario under the built-in MCP only. With pi-mcp-adapter the unit tests cover the rows, and the data path is the same.
- `02-REVIEW.md` is older than plan 02-09, so its two source changes had no separate code review.
- `deferred-items.md` records a Cucumber harness timeout that can fail any run, also in CI. The code is on `main`.

### Human Verification Required

The 16 items in the frontmatter, one for each prohibition. The new ones are the two PBC-04 rows of plan 02-09 and the cut sentence under PBC-03. No other human test is open.

### Gaps Summary

No gap. Info and the install form now tell a user what an MCP server lacks, and no search hides the hints. The phase goal is met in the code and in the runs. It waits for a person to accept the judgment prohibitions.

---

_Verified: 2026-12-24T15:56:28Z_
_Verifier: Claude (gsd-verifier)_
