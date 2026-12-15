---
phase: 03-model-switch-hooks
plan: 09
subsystem: hooks
tags: [hooks, PostModelSwitch, PreModelSwitch, docs, decisions, backlog]

requires:
  - phase: 03-model-switch-hooks
    provides: "The PostModelSwitch bridge, its matcher, its install report, its sources, its cost fields, and its delivery (03-01 to 03-08)"
provides:
  - "`docs/research/claude-model-switch-hooks.md`: the Claude Code 2.1.346 and Pi 1.9.1 evidence for the model switch hooks, with the 289-id appendix and the Not verified list"
  - "A PostModelSwitch passage in `docs/hooks-compatibility.md`, and PreModelSwitch named as a Pi gap"
  - "Decision rows D-RG3-01 to D-RG3-05 in `.planning/PROJECT.md`"
  - "BACKLOG: HKMS-01 closed, HKMS-02 and IMPORTHOOKREASON-01 added"
affects: []

actuals:
  tokens: 37600
  tasks: 3
  commits: 3
plan_head_before: 0ac8ee9fb6447d9c480adf6a743eb7f57afbf047
plan_head_after: 299f00c59c5a45412569ba5ad434fb50c86b277e

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - docs/research/claude-model-switch-hooks.md
  modified:
    - docs/hooks-compatibility.md
    - docs/research/claude-hooks-vs-pi-events.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/anthara-pi-claude.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/competitive-analysis/pi-code.md
    - docs/prd/parity-gaps-prd.md
    - docs/research/parity-gaps/hooks.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/ROADMAP.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/03-model-switch-hooks/03-CONTEXT.md

key-decisions:
  - "D-RG3-04 states the code's behavior for `--model`: a flag equal to the saved selection still runs the resume hook, because Pi does not show the flag. This corrects the research gap list, and `03-CONTEXT.md` records the correction"
  - "HKMS-01 is closed: PostModelSwitch runs, and PreModelSwitch is a named Pi gap with no request to Pi (D-RG-02)"
  - "IMPORTHOOKREASON-01 is filed: import's install row carries neither hook reason, confirmed in `orchestrators/import/execute.ts`"

patterns-established: []

requirements-completed: [HEVT-01, HEVT-02, HEVT-03, HEVT-04]

coverage:
  - id: D1
    description: "The evidence file holds 2.1.346, the inference profile ARN, no machine path, and the Not verified list"
    requirement: "HEVT-01"
    verification:
      - kind: automated
        ref: ".planning/phases/03-model-switch-hooks/03-09-PLAN.md#Task 1 verify"
        status: pass
    human_judgment: false
  - id: D2
    description: "The compatibility document describes PostModelSwitch and names PreModelSwitch as a Pi gap, and the events research no longer says that model_select has no analog"
    requirement: "HEVT-02, HEVT-03, HEVT-04"
    verification:
      - kind: automated
        ref: ".planning/phases/03-model-switch-hooks/03-09-PLAN.md#Task 1 verify"
        status: pass
    human_judgment: false
  - id: D3
    description: "The comparisons, the PRD, and the parity research record PostModelSwitch as closed"
    requirement: "HEVT-01"
    verification:
      - kind: automated
        ref: ".planning/phases/03-model-switch-hooks/03-09-PLAN.md#Task 2 verify"
        status: pass
    human_judgment: false
  - id: D4
    description: "PROJECT.md holds D-RG3-01 to D-RG3-05, the backlog holds HKMS-02, and the roadmap and codebase maps describe the slot and the new modules"
    requirement: "HEVT-01, HEVT-02, HEVT-03, HEVT-04"
    verification:
      - kind: automated
        ref: ".planning/phases/03-model-switch-hooks/03-09-PLAN.md#Task 3 verify"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 9: Documents and records of the model switch hooks Summary

**The model switch hooks now have an evidence file, a compatibility passage, closed parity rows, five decision rows, and backlog entries that say what stays open.**

## Performance

- **Duration:** about 25 min from the recorded start. The reading of the eight summaries, the research, the probe, and the code came before it.
- **Started:** 2026-12-15T21:09Z
- **Completed:** 2026-12-15T21:35Z
- **Tasks:** 3
- **Files modified:** 15 (1 created, 14 modified)

## Accomplishments

- `docs/research/claude-model-switch-hooks.md` (new), in the shape of `claude-hook-sources.md`. It has the input fields, the five sources, the matcher with the table of 28 names and the fold rule, the output, the delivery rules, the handler types and the timeout, `PreModelSwitch`, Pi's `model_select` with every emitter, the missing cancellable event, what this extension does, a table of where it departs, the Not verified list (with research assumptions A2, A3, A4, and A8), and the appendix of the 289 probed ids.
- `docs/hooks-compatibility.md`: the events table has a `PostModelSwitch` row (⚠) and a `PreModelSwitch` row (✗, Pi gap). A new `### PostModelSwitch` passage covers the source table, the resume rule and its gaps (no default and no scoped model, the `--model` flag, a fork), the input fields, how the cost fields are computed and when each is left out, the matcher and the `{hook matcher mismatch}` report, the answers, the differences from Claude Code, and the step for a plugin installed before this change. The handler types count is 12 events, the context, label, and notice lists name the event, and the install-time disposition has a sixth response, Matcher mismatch.
- `docs/research/claude-hooks-vs-pi-events.md`: the `model_select` row names `PostModelSwitch` and the source map.
- The comparisons (`README.md`, `anthara-pi-claude.md`, `pi-code-areas.md`, `pi-code.md`), PRD row HOOK-09, and the HOOK-09 research section say that runtime-gaps closed the event.
- `.planning/PROJECT.md`: rows D-RG3-01 to D-RG3-05 and a footer line. `.planning/BACKLOG.md`: HKMS-01 closed with a note, HKMS-02 and IMPORTHOOKREASON-01 added. `.planning/ROADMAP.md`: the Phase 3 note names the slot of D-RG3-05. The codebase maps name `model-switch.ts`, `model-resume.ts`, `model-switch-cost.ts`, the slot, `MATCHER_RULES`, and `claude-model-names.ts`. `03-CONTEXT.md` has the `--model` correction in its D-RG3-04 section.

## Task Commits

1. **Task 1: Evidence file and the compatibility documents** - `55e49673` (docs)
2. **Task 2: Comparisons, PRD, and parity research** - `5ae13649` (docs)
3. **Task 3: Decision rows, backlog, roadmap, and codebase maps** - `299f00c5` (docs)

## Verification

- Task 1 `<verify>` chain (`/tmp/claude-1000/s/146450685420/scratchpad/03-09-verify1.sh`): exit 0 before the commit, and exit 0 again after it (the tracer gate). The first run failed on `does not translate them yet`, which the event classification list still held. I removed it and added `PreModelSwitch` to the Pi list. mdformat then rewrote the tables once, and the next run passed.
- Task 2 `<verify>` chain (`03-09-verify2.sh`): exit 0. A first run failed on the anthara grep, because my added sentence was on the same line as `we do not run:`. I moved it to its own paragraph.
- Task 3 `<verify>` chain (`03-09-verify3.sh`): exit 0.
- `SKIP=npm-check pre-commit run --files` passed on the files of each task. The commit hook passed on all three commits. No build input changed, so `check:commit` did not run.
- This plan changes no code, so it has no cucumber scenario and no red run.
- `requirements.ready-ids` on this plan with HEVT-01 to HEVT-04 returned all four as ready and none as blocked.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `update` does not stage the hooks of an unchanged plugin**
- **Found during:** Task 1
- **Issue:** The plan's truth says that a plugin installed before this change runs its `PostModelSwitch` hooks after `/claude:plugin reinstall` or `update`. An update to the same revision returns `unchanged` (`isSameRevision` in `update-preflight.ts`) and stages nothing.
- **Fix:** The document says that `reinstall` stages the hooks, and that `update` stages them when the marketplace has a new version of the plugin.
- **Files modified:** `docs/hooks-compatibility.md`
- **Commit:** `55e49673`

**Total deviations:** 1. **Impact:** the document states what the code does.

## Questionable decisions

1. **The `--model` truth.** The research gap list said that a resume with a `--model` flag equal to the saved selection runs no hook. The code runs the hook with source `resume` when the fresh model differs, because Pi does not show the flag and the current model then equals the selection. I wrote the code's behavior in D-RG3-04, the documents, and `03-CONTEXT.md`. The other option was to change the code to match the research, which this plan does not ask for.
2. **`PostModelSwitch` is ⚠ in the events table.** The sources `picker` and `auto` and some resume cases are Pi gaps, so I marked it partial, as `SessionEnd` is marked. The other option was ✓.
3. **The pi-code table now says "Us, closer to upstream" for `PostModelSwitch`.** We read Claude Code's model name and send the cost fields. pi-code matches the model id, sends `requested_model: null`, and sends no cost field. The other option was "Even", because both run the event on `model_select`.
4. **Counts in the compatibility document.** "11 events" became 12, and "one of five responses" became six with a new Matcher mismatch response, though the bridge runs such a hook. The other option was to put the matcher mismatch under Type mismatch.
5. **HKMS-01 is closed, not partly closed.** `PreModelSwitch` stays unsupported, but it is a named Pi gap and D-RG-02 leaves nothing to draft, so nothing is left to do in this project. The close note says that the old paragraph about an upstream request is out of date. The other option was to keep the entry open for `PreModelSwitch`.
6. **The `model_select` row stays in the table "Pi events with no Claude analog".** Its text now names `PostModelSwitch`. The plan asks for the row to change, so I did not move it to another table.
7. **IMPORTHOOKREASON-01 is filed although D-RG1-02 names the gap as a known limit.** The prompt asked for the entry when the code confirms it, and it does: `installedRow` builds the install row with no hook reason, and the install outcome type has no hook signal.
8. **The HOOK-09 Status line sits at the end of its section**, as the HOOK-05 Status line does. The plan did not name a place.
9. **No machine data in the evidence file.** The Pi file and line citations come from the research and the probe, and I checked the ones I quote against those files. I did not read the installed Pi packages again.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `docs/research/claude-model-switch-hooks.md` exists.
- Commits `55e49673`, `5ae13649`, and `299f00c5` are ancestors of HEAD, and `git rev-list --count 0ac8ee9f..HEAD` was 3 before this summary.
