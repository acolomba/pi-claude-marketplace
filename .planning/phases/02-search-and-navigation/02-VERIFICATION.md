---
phase: 02-search-and-navigation
verified: 2026-12-24T11:24:17Z
status: gaps_found
score: 12/13 must-haves verified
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
covered_digest: "v4:sha256:71e3010128099947c4ff5612d1878ab64734ebc4e6c045be22eace9c450de76a"
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "Rows and Info show fresh offline status, version, source, description, components, compatibility, requirements, unset options and explicit unknowns (ROADMAP criterion 3, PBC-04)"
    status: partial
    reason: "Info drops facts that `/claude:plugin info` reports offline about an MCP server: the names of its unset and withheld variables, and its state (needs authentication, project not trusted, disabled, failed, overridden). For a server with an unset token, Info reads `MCP servers · supported` and `Requires mcp` and nothing else, while the typed command reads `(unset PROBE_API_KEY)`. No user decision allows this. CONTEXT says Info shows what the info command knows offline. Plan 02-07 left these facts out as an assumption that it marked unresolved, and cited the [Info] decision, which is about wording only."
    artifacts:
      - path: "extensions/pi-claude-marketplace/edge/browser/info-rows.ts"
        issue: "supportedKinds (lines 37-53) and leftOut (lines 63-83) read only `name` and `unsupportedFeature` of an MCP entry. infoRows (lines 158-184) never reads `unsetVariables`, `withheldVariables` or `status`."
      - path: "scripts/tui-reference.mjs"
        issue: "Line 143 gives every pin fixture `runtimeWarnings: []` and no `mcpImplementation`. So the `Runtime:` and `MCP implementation:` lines of the pinned prototype (support.mjs, supportInfo) were never compared, and no reviewed difference or row of the control inventory owns them."
    missing:
      - "Info lines for the unset and withheld variables of each MCP server that Pi would write"
      - "Info lines for the state of each server of an installed plugin, or a recorded user decision that leaves it out"
      - "Unit tests in info-rows.test.ts and a Cucumber scenario with a server that reads an unset variable"
      - "A comparison rule or a reviewed difference for the new lines, as for `Dependencies:`"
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
---

# Phase 2: Search and Navigation Verification Report

**Phase Goal:** Users can find and inspect any matching plugin offline, even in a large catalog or a small terminal.
**Verified:** 2026-12-24T11:24:17Z
**Status:** gaps_found
**Re-verification:** No, initial verification

Search, filters, paging, the pointer, text editing and the small terminal work in the code and in the runs. One gap remains: Info is not complete (PBC-04).

## Goal Achievement

### Observable Truths

Plan truths that restate a roadmap criterion are merged into it.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: keys and pointer reach Browse, Installed and Marketplaces; Escape clears, returns, closes; views keep search, filters and focus | VERIFIED | `plugin-browser.ts` 1082-1093 (Escape order), 1125-1131 (tabs), 385-433 (focus by id), 846-908 (restore after refresh). N13 run here and passed. |
| 2 | SC2: All, Project, User; a record keeps its scope; editing, cut, restore and paste without submit | VERIFIED | `plugin-browser.ts` 153 and 483-528; `text-editor.ts` 18-30 and 128-161. "A pasted search never submits" run here and passed. |
| 3 | SC3: search agrees with the command, filters, and Rows and Info facts | FAILED | Search and filters hold (`browser-list.ts` 97-127 uses `tokenizeArgs`, `rankMatch`, `compareSearchHits`). Info is incomplete. See Gaps. |
| 4 | SC4: paging, bounds, mouse, range, bounded formatting | VERIFIED | `viewport.ts` 25-98; `pointer.ts`; tests titled `PBC-07` at 100 and 2,000 plugins passed here. P15-mixed run here and passed. |
| 5 | SC5: fits at 60x20 and above; no hidden action; recovery | VERIFIED, with warning W1 | `plugin-browser.ts` 909-932 and 972-978. L6 and P2 run here and passed. A search of about 600 characters pushes the hints off a 60x20 screen. |
| 6 | 02-01: comparison passes again; focus never moves to a plugin by name alone | VERIFIED | `browser-list.ts` 123; `matrix.json` on `cf9772ee`. |
| 7 | 02-02: order and ties, no result limit, hidden source text never matches, empty list has no action | VERIFIED | `browser-list.ts` 113-117 and 247-267; S1 run here; unit tests. |
| 8 | 02-03 and 02-08: Pi matches the pin cell by cell, each scenario has a failing and a passing run | VERIFIED | `matrix.json`: 2,650 of 2,650 passed, 28,173 of 28,173 steps. Adapter 179 green and 179 red, builtin 3 and 3. |
| 9 | 02-04: whole characters, ten cuts in memory only, safe paste | VERIFIED | `text-editor.ts`; unit tests. No file, clipboard or console output in `edge/browser/`. |
| 10 | 02-05: status filters, one box for a duplicate name, empty sentences, dim bulk rows | VERIFIED | `browser-list.ts` 133-222 and 339-367; F19 run here. |
| 11 | 02-06: press and release on one target; drag, wheel, key, resize cancel | VERIFIED | `pointer.ts` 217-238; `plugin-browser.ts` 913-1016; P2 run here. |
| 12 | 02-07 rest: unknown version and description, remote unknowns, companion sentence, no network for Info | VERIFIED | `info-rows.ts` 149-184; D11 run here (no request to the git host). |
| 13 | 02-08: docs in both languages; strip of three tabs; logo from 88 columns | VERIFIED | `README.md`, `README.es.md`, `CHANGELOG.md` diffs; `plugin-browser.ts` 1248-1281. |

**Score:** 12/13 truths verified (0 present, behavior-unverified)

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | Messages, Settings and Pending tabs | Phases 3 and 7 | Their success criteria |
| 2 | Source field editing | Phase 6 | Criterion 2 |
| 3 | Install checkboxes | Phase 4 | Criterion 3 |

TUI-S87 belongs to phase 4 by the staging rule and is not a gap. Only `02-CASES.md` carries it. The Phase 4 section of ROADMAP.md does not name it (warning W2).

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `edge/browser/browser-list.ts` | VERIFIED | Imported and used by `plugin-browser.ts` |
| `edge/browser/viewport.ts` | VERIFIED | Used for windows, thumb and pages |
| `edge/browser/text-editor.ts` | VERIFIED | One `CutRing` and one `SearchEditor` for each browser |
| `edge/browser/pointer.ts` | VERIFIED | `browse.ts` 546 passes `handleMouse` on |
| `edge/browser/info-rows.ts` | VERIFIED, incomplete | Wired; leaves out server facts (gap) |
| `features/plugin/tui/{view-state,search,text-editing,filters,pointer,plugin-info,terminal}.feature` | VERIFIED | Present, with the titles that the plans name |

### Key Link Verification

| From | To | Status |
| --- | --- | --- |
| `browse.ts` 86-102 | `loadPluginListPayload` select hook (display names) | WIRED |
| `browser-list.ts` 97-111 | `tokenizeArgs`, `rankMatch`, `compareSearchHits` | WIRED |
| `plugin-browser.ts` 264-278 | list, editor, ring | WIRED |
| `browse.ts` 546 | `PluginBrowser.handleMouse` | WIRED |
| `plugin-browser.ts` 609, 657, 1413 | `infoRows` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Source | Status |
| --- | --- | --- |
| List rows | `loadVisibleMarketplaces`, `loadPluginListPayload`, config layers (`browse.ts` 75-145) | FLOWING |
| Info | The typed info handler through `captureTuiPresentations` | FLOWING, partly read (gap) |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Browser unit tests | `node --test test/edge/browser/*.test.ts test/edge/handlers/plugin/browse.test.ts` | 772 passed, 0 failed | PASS |
| N13, S1, F19, P2, P15-mixed, D11, T14, L6 | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name ...` | 8 scenarios, 235 steps passed | PASS |
| Info with an unset server variable | Temporary test with a temporary home: typed info, then the browser Info page | Typed: `mcp: plugin_app_live_ (unset PROBE_API_KEY)`. Browser: `MCP servers · supported`, `Requires mcp` | FAIL |
| Frame height with a long search | Temporary script on `PluginBrowser` | 22 lines in 20 rows at 629 characters; 50 at 2,000 | FAIL (W1) |

`npm run check`, `tui-compare.mjs --all` and the whole Cucumber profiles were not run again. Their recorded outputs in `/var/tmp/pbt/browser-cases.j9Nx9P` and `/var/tmp/pbt/pi-tui-compare-IyIrCj` were read. Since `cf9772ee` only `.planning/` files changed.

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
| PBN-08 | 02, 03, 05, 08 | SATISFIED, with warning W1 | Truth 5 |
| PBC-02 | 02, 03, 08 | SATISFIED | Truths 3 and 7 |
| PBC-03 | 02, 03, 05, 08 | SATISFIED | Truth 10 |
| PBC-04 | 07, 08 | BLOCKED | Gap |
| PBC-07 | 01, 06, 08 | SATISFIED | Truth 4 |

All ten IDs of the phase are in plan frontmatter. REQUIREMENTS.md maps no other ID to Phase 2. PBN-03 and PBN-07 each have a part that a later phase delivers, so mark them with care.

### Judgment Prohibitions

These verdicts come from an LLM reading code and tests. They are not authoritative. Flag: `unverified-prohibition`, human review recommended.

| Rule | Verdict | Basis |
| --- | --- | --- |
| PBN-04, no focus or action by name alone | Holds | Ids are scope, marketplace and name (`browser-list.ts` 123) |
| PBC-02, search never confirms hidden text | Holds | `isMarketMatch` reads the redacted source (113-117) |
| PBC-02, search uses no network and writes nothing | Holds | `browser-list.ts` has pure imports only |
| PBN-08, no comparison rule takes its cell from Pi | Holds for the rule read | `nameDependencies` in `tui-compare.mjs` writes from the fixture. Self-test 33 of 33 is recorded. Not every rule was read. |
| PBN-07, cuts and search text stay in memory | Holds | `CutRing` has no output |
| PBN-07, a paste never runs an action | Holds | `typedText` (18-30); T14 run here |
| PBC-03, an empty list never hides its cause | Holds, one limit | A search that finds nothing among partly filtered rows names the search only. The count stays on the Filters control. The pin does the same. |
| PBN-05, scope and filters change no record | Holds | Choices are in memory; actions take the scope of the record |
| PBN-06, no action by pointer only | Holds | Each target calls what a key calls |
| PBN-06, a canceled press changes nothing | Holds | P2 run here |
| PBC-04, unknown or unsupported never reads as supported | Holds | `info-rows.ts` 37-53; D11 run here. An unset variable is a different fault (gap). |
| PBC-04, Info never starts a download | Holds | No `--fetch` in `actionArgs` (`browse.ts` 165-168) |
| PBN-08, a small terminal acts on nothing hidden | Holds | L6 run here |
| PBN-08, focus is never color alone | Holds | Markers `❯`, `(x)` and `[x]`. The full tab strip without inverse styling shows no open tab, as on the pin. That is selection and not focus. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| `edge/browser/plugin-browser.ts` | 1718-1721 (text from `browser-list.ts` 347-350) | W1: the empty sentence quotes the whole search with no line limit | Warning | From about 600 characters at 60x20, Pi cuts the frame and the range and hint rows are lost. At 2,000 also `Esc clears the search.` is lost. Esc still works. The pin caps the lines at the list height. The typed search refuses more than 256 characters. |
| `.planning/ROADMAP.md` | Phase 4 section | W2: TUI-S87 has no entry there | Warning | The deferral can be lost in planning |

No `TBD`, `FIXME` or `XXX` marker is in a changed file. The two matches (`mktemp` templates and the text `\uXXXX`) are not markers.

The five review findings are fixed, each with a test that the fix report saw fail first. The tests pass here.

### Human Verification Required

None.

### Gaps Summary

One gap blocks PBC-04 and criterion 3. `info-rows.ts` reads only the name and the unsupported feature of an MCP server. The typed command also reports unset variables, withheld variables and the server state, all offline. A user who inspects a plugin in the browser cannot learn that its server lacks a token.

The fix is small and stays in `info-rows.ts`, its test, one scenario and the comparison rules.

**This may be intentional.** If you read "unset options" as `userConfig` options only, and "runtime requirements" as companion extensions only, add this to the frontmatter:

```yaml
overrides:
  - must_have: "Rows and Info show fresh offline status, version, source, description, components, compatibility, requirements, unset options and explicit unknowns (ROADMAP criterion 3, PBC-04)"
    reason: "Server state and variable names stay in /claude:plugin info. Unset options means userConfig options, and requirements means companion extensions."
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

---

_Verified: 2026-12-24T11:24:17Z_
_Verifier: Claude (gsd-verifier)_
