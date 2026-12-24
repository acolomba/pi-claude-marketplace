---
phase: 17-close
plan: "10"
subsystem: docs
tags: [closing-states, requirements, reinstall, plugin-data, frontmatter-repair]
requires: ["17-01", "17-02", "17-03", "17-04", "17-05", "17-06", "17-07", "17-08", "17-09"]
provides:
  - The section "Closing states" in REQUIREMENTS.md, one row for each of the 45 requirements
  - The way to bring back the missing parts of a plugin and keep its data folder, with a scenario
  - The decision row D-RG17-09 and its pointers, pending the maintainer's review
affects: [17-close, GAPS-01, milestone-summary]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/REQUIREMENTS.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/STRUCTURE.md
    - docs/hooks-compatibility.md
    - docs/skills-commands-compatibility.md
    - features/plugin/reinstall-earlier-installation.feature
    - README.md
    - README.es.md
    - CHANGELOG.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 24710
  tasks: 2
  commits: 4
plan_head_before: ec0a57056eebba35bcf4e53280b06a3dd805d612
plan_head_after: 1d395b8671ebb7d49c8e8e3bd02ccfe424c465ab
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 10: Closing states and one answer in every document Summary

`.planning/REQUIREMENTS.md` now has the section `## Closing states` with one row for each of the 45 requirements. Each row names the scenario, the decision or the gap that its state stands on. The documents agree with each other and with the code on the five claims of the plan.

No requirement is ticked, and the traceability table did not change. The coordinator does both. The decisions of this phase were settled autonomously and wait for the maintainer's review.

## What was built

- `## Closing states`: 45 rows with the state, the evidence, and the gap or decision. I opened the body of each scenario that a row names and compared it with the text of the requirement.
- `docs/hooks-compatibility.md` has the subsection "Keep a plugin's data". Disable, enable and `/reload` bring back the missing parts, and the data folder stays.
- `features/plugin/reinstall-earlier-installation.feature` has a second scenario that proves it.
- `README.md`, `README.es.md` and the milestone entry of `CHANGELOG.md` say that a reinstall deletes the plugin's data folder.
- `.planning/PROJECT.md` has the row D-RG17-09 (the repair of frontmatter that YAML refuses). The rows that it amends (D-PG7-01, D-PG7-02, D-PG7-03, D-PG7-18, D-PG7-19) point to it. D-SKN-01 names the file that holds the reader now, and D-RG17-01 names the data folder.
- The codebase maps name the shared repair.
- `.planning/BACKLOG.md`: AGTSERVERDENY-01 also covers a single denied tool of the user's own server, and HOOKHEAL-01 has a note on the data folder.

## Rows that hold a 2 or a 3

The milestone summary takes these over.

| Requirement | State | Decision or gap |
| --- | --- | --- |
| HMAT-03 | 1 + 3 | pi-subagents starts some children with no approval call (SAGAP-03, SAGAP-07, `pi-subagents-launch-approval.md`) |
| HEVT-01 | 1 + 3 | Pi has no automatic model switch, so the source `auto` never comes |
| HEVT-04 | 3 | Pi has no event before a model change that a handler can cancel (HKMS-01) |
| HEVT-07 | 1 + 3 | pi-subagents does not report the end of every workflow child, and a delegation names no child session (SAGAP-02, SAGAP-04, `pi-subagents-child-lifecycle-events.md`) |
| HEVT-10 | 2 | D-RG16-01 |
| HTYP-06 | 1 + 3 | A delegation has no turn limit (`pi-subagents-delegation-limits.md`) |
| HTYP-07 | 1 + 3 | Pi's built-in MCP gives an extension no tool call (MCPTOOLHOOK-04). pi-mcp-adapter cannot cancel a call and drops the text of a failed tool (`pi-mcp-adapter-call-cancel.md`, `pi-mcp-adapter-tool-error-text.md`) |
| HVAR-03 | 2 | D-RG1-01 |
| FMRUN-08 | 1 + 3 | Pi has no event for a skill whose file the model reads itself (SKILLMODEL-01) |
| AGFD-01 | 1 + 3 | pi-subagents has no `local` memory scope (AGTMEM-01, `pi-subagents-local-agent-memory.md`) |
| AGFD-02 | 2 + 3 | `isolation`: D-RG15-04. `maxTurns`: no turn limit in pi-subagents (`pi-subagents-delegation-limits.md`) |
| GAPS-05 | 2 | D-RG17-05 |

## Rows that differ from the planner's reading

- HEVT-05 and HEVT-06 are 1 and not `1 + 3`. The planner gave SAGAP-01 as the gap: a foreground child gets no start context, and a block cannot keep it running. The backlog entry SAGAP-01 says that "the missing part is not a gap of pi-subagents", and the hook guide calls it work that is not built. So it cannot be a state 3. Both requirements ask for the effect only "where the run kind allows it", and a scenario shows it for a background child. The rows name the open work.
- HEVT-07 keeps `1 + 3` without SAGAP-06. The hook guide says that the next step for a child that moves to the background is work of this extension. The row names it as open work.
- HTYP-07 has two more gaps. They belong to pi-mcp-adapter, and each has a draft.
- HEVT-01 also names the scenario for the sources `command` and `picker`.
- HSRC-04, HSRC-05, HTYP-02, HTYP-03, HTYP-04, HTYP-06, HEVT-09, FMRUN-03, FMRUN-05 and AGFD-01 name more scenarios, because a part of each requirement had none in the planner's table. FMRUN-02 and HSRC-06 name the new scenarios of this phase.

## Rows with state 1 and a limit

- HMAT-01: the response of a background launch has no agent id. The requirement asks only for the fields that pi-subagents can supply.
- HTYP-08: the requirement asks for a marker and a notice. A fork has both. The child of an agent hook gets no tool that starts a child, and nothing prints a notice.
- FMRUN-02: a rule for one server that the user configured misses some calls under pi-mcp-adapter (OWNSERVERLIMIT-01, open in this project).
- HVAR-01, HVAR-02: hook commands get the variables, and Bash tool commands do not (D-RG1-03).
- FMRUN-06: a tool call in the same model message as the read of the skill's file runs without the skill's hooks. D-RG10-01 names this, and the requirement does not ask for it.
- GAPS-01: the table is here, and the milestone summary does not exist yet. It comes when the milestone closes.

## Corrections of task 1

- `docs/skills-commands-compatibility.md` said that a reinstall requires `--partial` when Pi cannot run a hook of a skill. It asks for nothing and leaves the hook out (`reinstall-flow.ts` passes `partial: true`).
- No other place of the five claims disagreed with the code. The links, the anchors, the cited scenario lines and the four floors were correct.

## Task commits

1. `790857b9` `docs: say that a reinstall deletes a plugin's data`
2. `2caafddc` `docs: record the repair of frontmatter that YAML refuses`
3. `d97588c6` `test(plugin): prove that disable and enable keep a plugin's data`
4. `1d395b86` `docs: list the closing state of each requirement`

The section on the closing states is one commit that adds the section, changes the last line of the file, and nothing else.

## The new scenario fails without the repair

"Disabling and enabling a plugin restores a hook that an earlier release left out and keeps the plugin's data", adapter profile:

| Variant | Exit code | Result |
| --- | --- | --- |
| As committed, the whole feature file | 0 | 2 scenarios passed, 50 steps passed |
| Without the steps that disable and enable the plugin | 1 | 16 steps passed, 1 failed: no hook run, where the table expects `demo-log` |
| With `reinstall demo@fixtures --scope project` in their place | 1 | 18 steps passed, 1 failed: the data folder does not exist |

## Checks

| Command | Exit code |
| --- | --- |
| Task 1 verify (links, anchors, cited scenario lines, floors, then `npm run test:unpaired`), on the commit before the closing states with that table in the tree | 0 |
| Task 2 verify, first run: the rows of HVAR stood after those of HTYP | 1 |
| Task 2 verify, after the rows moved, and again on the committed text | 0 |
| `npm run check:features` | 0 |
| The commit hook of the feature file, with `npm run check:commit` | 0 |
| The commit hooks of the other commits, whose files are no build inputs | 0 |

## Deviations from Plan

The coordinator gave this plan three pieces of work that the plan does not name: the way that keeps the data, the records of D-RG17-09, and the wrong advice on a reinstall in the guides. So these files changed outside the plan's list: `docs/hooks-compatibility.md` (listed for corrections only), the feature file, `README.md`, `README.es.md`, `CHANGELOG.md`, `.planning/BACKLOG.md` and the three codebase maps.

### Auto-fixed Issues

**1. [Rule 1 - Accuracy] D-SKN-01 named a file that moved**
- **Found during:** the pointers to D-RG17-09.
- **Fix:** the row names `domain/skill-source-frontmatter.ts`.

### For the coordinator

- `AGENTS.md` still says "a connected MCP server". That waits for the maintainer.
- The draft `pi-subagents-hook-lifecycle.md` still asks pi-subagents for the part of SAGAP-01 that this project can build itself. The draft says so. No row of the table cites it.
- `.planning/upstream/` also holds a report on pi-dynamic-workflows and two older reports on pi-subagents. GAPS-02 names only pi-subagents and pi-mcp-adapter as companions. One of the older reports, `pi-subagents-mcp-direct-tools.md`, is about fixes that already shipped in pi-subagents 0.87.0.

## Not verified

- The closing states stand on the text of the scenarios, the decision rows and the backlog. I ran only the scenarios of `features/plugin/reinstall-earlier-installation.feature`. The full suite runs at the wave gate.
- `npm run check` did not run here. The wave gate runs it on the combined tree.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The modified files exist, the commits above are ancestors of `HEAD`, and `git diff` against the base shows no change in `AGENTS.md`, `package.json`, `package-lock.json`, `STATE.md`, `ROADMAP.md` or `test/integration/optional-peer-suite-versions.json`.
