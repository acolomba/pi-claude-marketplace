---
phase: 02-search-and-navigation
plan: "07"
subsystem: ui
tags: [tui, browser, info, compatibility, dependencies]
requires:
  - phase: 02-search-and-navigation
    provides: "The pointer targets, the scrolling Info and the comparison routes of 02-06"
provides:
  - "info-rows.ts: every line of Info and of the offer in the install form, the component row and the note of a plugin's page"
  - "Left-out hooks and servers, reasons, options, companions, dependencies and unknowns in Info"
  - "Six shared scenarios, comparison cases and ledger rows, and the faults false support and missing fact"
  - "Comparison fixtures with a ws server, a hook, a required option and a missing companion"
affects: [02-search-and-navigation, plugin-browser, tui-compare]
actuals:
  tokens: 25461
  tasks: 3
  commits: 4
plan_head_before: 5e925f29bed3080acf9a959c6666d1aacb6aab2d
plan_head_after: 0eb7df9be22ad8fc764a1dc30935ff66d8f0ff11
tech-stack:
  added: []
  patterns:
    - "One module writes what the browser says about a plugin. The class only places the lines"
    - "A part that nobody checked gets no line, so silence never reads as support"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - test/edge/browser/info-rows.test.ts
    - features/plugin/tui/plugin-info.feature
    - .planning/phases/02-search-and-navigation/02-07-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/plugin-browser.test.ts
    - features/plugin/tui/install-results.feature
    - features/step_definitions/command.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "Info shows the reasons of a plugin for every status, not only for an unavailable one."
  - "The install form shows a missing companion. Loaded companions and dependencies stay in Info."
patterns-established:
  - "Info reads the typed row of the info command and parses no printed text"
requirements-completed: [PBC-04]
coverage:
  - id: D1
    description: "A hook or a server that Pi leaves out reads as unsupported on the page and in Info, with each MCP implementation."
    requirement: PBC-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/plugin-info.feature (D6)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/info-rows.test.ts (PBC-04)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Info names the reasons, unset options, companions and dependencies of a plugin."
    requirement: PBC-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/plugin-info.feature (D7, D8, D9, D10)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/info-rows.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A plugin that was not fetched says that its compatibility is unknown, and Info starts no download."
    requirement: PBC-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/plugin-info.feature (D11, the git host receives no request)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBC-04: Info and its page run the offline info command alone)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Info matches the prototype cell by cell, except for two reviewed differences."
    requirement: PBC-04
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C3,I1,... (43 folders, 472 steps)"
        status: pass
    human_judgment: false
duration: 90min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 07: Plugin rows and Info Summary

**Info now says what Pi runs of a plugin, what it leaves out and why, which options are not set, what else the plugin needs, and what is not known before a fetch.**

Before this change Info called a kind supported as soon as it had one entry. A plugin whose only server uses a transport that Pi cannot run read `MCP servers · supported`.

## Flagged assumption

The plan could not classify PBC-04, and this work did not settle it. It assumes that every fact comes from the list and from the offline info command, and that a fact which neither reports is written as unknown or left out. Nothing proves that the list of facts is complete.

I compared the lines of Info with the typed row of `/claude:plugin info`. These facts of the command are not in Info:

- the state of an MCP server, and the names of its unset or withheld variables (known to the plan)
- the names of the skills, commands, agents and workflows; Info names the kind only
- the names and matchers of the hooks that Pi runs, and the names of the servers that Pi runs
- the name under which a server is registered
- the marker that the components of a plugin were not read; Info shows the reason alone, and the sentence about compatibility for a remote plugin
- the autoupdate setting of the marketplace, which the marketplace page shows

One more point for a reader of the prohibition: an unavailable plugin whose files can be read still lists `Skills · supported` for the parts that Pi could run. The reasons and `Partial cannot override this unavailable result.` stand below it. The prototype does the same.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1, scenarios | `6154abd1` | test(browser): describe what Info says about a plugin |
| 1, code | `a7a0bd0c` | feat(browser): name what Pi leaves out of a plugin |
| 2 | `ac6af5fa` | feat(browser): say why a plugin is limited and what it needs |
| 3 | `0eb7df9b` | test(browser): prove Info against the prototype |

## Red results

Folders and logs are in `/var/tmp/pbt`.

| Check | Result |
| --- | --- |
| The six scenarios on the prototype | Exit 0, 6 of 6. Log `0207-pin.log`. |
| The six scenarios in Pi before any change | Exit 1, 6 of 6 failed. Logs `0207-red-pi.log` and `0207-red-pi2.log`. |
| `info-rows.test.ts` before the module | Failed: no module `info-rows.ts`. Log `0207-red-unit1.log`. |
| The unit tests of Task 2 before their code | Exit 1: no export `pageNote`, and 5 tests of `plugin-browser.test.ts` failed. Log `0207-red-unit2.log`. |
| All 175 adapter and 3 builtin scenarios of the browser with their faults | Exit 1 for each profile. Each scenario fails at the step that its case names. Folder `browser-cases.z3nt75`. |

What Pi showed before the change:

| ID | What Pi showed |
| --- | --- |
| D6 | `Components: Skills, Hooks, MCP servers` on the page |
| D7 | The page did not name `source missing` |
| D9 | Info did not name pi-subagents |
| D10, D11 | Info had no line for dependencies. The first run of D11 failed for another reason, see below |
| D8 | Info already printed the note. Its red proof is its fault run |

In the first run D8 and D11 failed only because the scenario pressed `End` where Info is the only item, which draws nothing. After that was corrected, D8 passed (`0207-red-d8.log`) and D11 failed on the missing dependencies.

## Green results

| Check | Result |
| --- | --- |
| D6 with the adapter and the builtin profile | Exit 0, 1 scenario each |
| Cucumber, all of `features/plugin/tui`, faults off | Exit 0, 175 adapter and 3 builtin scenarios. Folder `browser-cases.z3nt75`. |
| Comparison of Task 3 | Exit 0, 43 folders, 472 of 472 steps, `pi-tui-compare-b4JKeq` |
| Comparison of 45 more folders: the new cases and five agent cases at 61 by 21 and 79 by 24, and twelve older cases | Exit 0, 478 of 478 steps, `pi-tui-compare-miBn1S` |
| `tui-compare.mjs --self-test` | Exit 0, 31 of 31 |
| `tui-browser-cases.mjs --test-audit` | Exit 0, 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | Exit 0, 175 adapter rows and 3 builtin rows |
| `tui-scenarios.mjs` | Exit 0, 138 of 138 |
| Direct coverage of info-rows and plugin-browser | Exit 0 for each, 100% |
| `npm run check:static` | Exit 0 on the tree of `0eb7df9b` |
| `npm run test:modules` | Exit 0 on the tree of `0eb7df9b` |

`--all` and `npm run check` were not run here.

## Deviations from Plan

**1. [Rule 3 - Blocking] A step that the plan does not list**

- **Issue:** the name under which a server is registered differs between the two MCP implementations, and D6 runs with both.
- **Fix:** a step in `command.steps.ts` compares every field of the result except the registered server names.
- **Commit:** `6154abd1`

**2. [Rule 1 - Bug] A scenario expected the wrong value of the info command**

- **Issue:** I wrote the field table of D7 by hand and expected `plugin components resolved | false`. The command reads the missing files as an empty list and answers `true`, as `info.ts` documents.
- **Effect:** the first full run in Pi failed on this one step, 174 of 175. The table was corrected and the behavior was not changed.
- **Commit:** `ac6af5fa`

**3. [Process] Two unit tests of Task 1 came after their code**

- **Issue:** the tests of the page and of a cut component row in `plugin-browser.test.ts` were written after the code of the tracer. D6 was seen to fail in Pi on the same row before that. The tests of Task 2 that already passed before the code are the one for an unreadable catalog during a search (D12) and the one that Info runs the offline command alone. Both describe older behavior.

**4. `infoRows` has two forms and not three**

- **Issue:** once Info shows reasons for every status, the blocked result has the same lines as Info.
- **Effect:** the modes are `info` and `install`.

**5. A second fault, `missing fact`**

- **Issue:** the plan names only `false support`. The older faults change rows that say nothing about reasons, options, companions or dependencies.
- **Effect:** D7, D8, D9 and D10 fail with the fact itself removed.

**6. A crowded page of a partial installation**

- **Issue:** the note takes one more row. At 60 by 20 a page without a description could lose its last action below a long refusal.
- **Fix:** the page then packs its fields, as it already did with a description. A unit test covers it.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| The install form shows a missing companion. `Requires` and dependencies stay in Info | Show all of them in both | A few lines, and the short form then scrolls more often |
| The comparison of unset options stops before Info | A comparator rule that rewrites the sentence of the pin | One rule and one self-test |
| Info shows reasons for every status | Only for an unavailable plugin, as before | One condition. A partial plugin then says less than the typed command |
| A hook that nobody checked gets no line | A line that says its support is unknown | One line in `info-rows.ts` and a new sentence that the prototype does not have |
| The state of a server and the names of its variables stay out of Info | Show them as the typed command does | New lines, and a decision about [Info] |
| `Install` on the page of a remote plugin is hidden until Phase 4, because no document names its phase | Offer it now | The install form must then say that an install fetches the plugin |
| 115 older ledger rows still hold a moved line number | Copy `candidate.json` from `browser-cases.z3nt75` | None. The full replay before handoff changes these rows |

## Notes for the next plan

- `browser-cases.z3nt75/candidate.json` holds a full set of proofs from one run of the tree before the ledger commit.
- The rule for dependencies in `tui-compare.mjs` has no end date, because the prototype has no such line.
- The rules `Install`, `Partial note (gap)` and `Partial and Map model (companion)` end with Phase 4, and `Fetch` with Phase 3.
- The pin gets one more `End` on the page of a partial or a remote plugin. `N-info.json` holds that frame.
- The hint that TUI-S87 drops on a narrow row is still not written, because no hint of this work reaches it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-13 is covered by D6 with both MCP implementations, by D11 and by the unit tests titled `PBC-04`. T-02-14 is covered by the unit test of that name, which puts an escape sequence, a line ending and a bidi mark into an event, a matcher, a server name, a feature, an option and a dependency. No package was installed.

## Self-Check: PASSED

The four commits are ancestors of HEAD, and every file listed above exists.
