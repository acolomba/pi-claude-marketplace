---
phase: 04-subagent-hooks
plan: 11
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, docs, decisions, backlog, codebase-maps]
requires:
  - phase: 04-01 to 04-10
    provides: the Agent call, the two subagent events in both lanes, the workflow lane, and the companion marker that this plan documents
provides:
  - docs/research/claude-subagent-hooks.md, the evidence of Claude Code 2.1.347 and pi-subagents 0.89.2
  - the "Subagent hooks" section and the corrected child, event, tool, if, and handler type rows of docs/hooks-compatibility.md
  - D-RG4-01 to D-RG4-05 in PROJECT.md
  - SAEVT-01 closed, SAGAP-01 to SAGAP-07 and TUIQUIET-01 drafted, and the HOOKMATCHRUN-01 note in BACKLOG.md
  - HOOK-07b and HOOK-07 closed, the event research and the comparisons updated
  - the codebase maps name the subagent modules
affects: [04-verification]
tech-stack:
  added: []
  patterns:
    - "A pi-subagents gap is a named SAGAP backlog draft, never a request to Pi, and never sent (D-RG-02)"
key-files:
  created:
    - docs/research/claude-subagent-hooks.md
  modified:
    - docs/hooks-compatibility.md
    - docs/research/claude-hook-config-syntax.md
    - docs/research/claude-hooks-vs-pi-events.md
    - docs/prd/parity-gaps-prd.md
    - docs/research/parity-gaps/hooks.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/anthara-pi-claude.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/ROADMAP.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
key-decisions:
  - "The event table marks SubagentStart and SubagentStop as partial (⚠), because the main session only observes a foreground child"
  - "SAGAP-02 keeps only what is still open: the end update holds no text or error, and a child whose end no update shows has no end signal"
requirements-completed: [HMAT-01, HMAT-02, HMAT-03, HEVT-05, HEVT-06, HEVT-07, HEVT-08]
duration: 37min
completed: 2026-12-16
actuals:
  tokens: 79600
  tasks: 3
  commits: 4
plan_head_before: 2388c732668d1cb13f3e105a423c607aa090ef2a
plan_head_after: 570f8a97cb393f2c595fd33b93f019695135e071
---

# Phase 4 Plan 11: Subagent hook documents and records Summary

The evidence file of Claude Code 2.1.347's `Agent` tool and subagent hooks, a "Subagent hooks" section in the compatibility document with the seven pi-subagents gaps, the D-RG4-01 to D-RG4-05 decision rows, the SAGAP drafts, and closed PRD, parity, and comparison rows.

## Performance

- **Duration:** about 37 min (2026-12-16T16:08Z to 16:45Z)
- **Tasks:** 3 of 3, plus one commit that the brief asked for (machine paths)
- **Files:** 1 created, 14 modified

## What was built

- **Evidence file.** `docs/research/claude-subagent-hooks.md` follows the shape of `claude-model-switch-hooks.md`: Source (Claude Code 2.1.347, Pi 1.9.1, pi-subagents 0.89.2, 2026-12-15, and p10 to p13 on 2026-12-16), the `Agent` input and response, `Agent` and `Task` in a matcher and in `if`, the input and output of both events (with the `Stop` and `SubagentStop` texts of p10 to p13), order and count, handler types and time limits, the pi-subagents lanes, the workflow approval (SAGAP-07 source), the updates and results the parent sees, the end of an in-process workflow child (run 8a), "What this extension does" (with the 04-08 follow-ups and the launch wait), "Where this extension departs", and one "Not verified" with both lists. Package files are named as `pi-subagents 0.89.2 <path>`. It holds no machine path.
- **Compatibility document.** The child table gives `SessionStart` and `Stop` their subagent replacements, `StopFailure` runs with the child identity, and two new rows cover the subagent events. The new section "Subagent hooks" states the `Agent` call rule for each tool event, the source proof, the fields and the fields left out, the lanes (background, foreground, in-process workflow, runner workflow), the end rule of an in-process workflow child, the launch wait, the limits (no update before a failure, a child never seen running, 1 MiB, 64 calls), input and matcher, output, the two guard warnings (SAGAP-03 and SAGAP-07, with the allowlist remedy and the starts with no tool call), the `{requires pi-subagents}` marker and the reinstall or update for earlier installs, the seven gaps, and the differences. The event row, the deferred list item, the tool tables, the `if` rows, and the handler type table changed with it.
- **Research, PRD, and comparisons.** The event research qualifies the soft-dep claim, marks the two events ◐, corrects the counts (10, 6, 14), and gains a dated amendment. HOOK-07b ends with `Closed in runtime-gaps by D-RG4-01 to D-RG4-05.`, and HOOK-07 has a status line. The four comparison files say that we run the two events and name what remains (start context for a foreground child, SAGAP-01). The stale `plugin.json` `hooks` field item is closed by D-RG2-01 (to D-RG2-03 in README.md), and the `Agent` and `Task` matchers by D-RG4-01, with `Skill`, `WebFetch`, and `TodoWrite` kept.
- **Records.** PROJECT.md holds D-RG4-01 to D-RG4-05 and a new last-updated line. BACKLOG.md closes SAEVT-01 (0.90.0 `task:subagent:lifecycle` not used, floor 0.89.2, D-CPR-01), adds SAGAP-01 to SAGAP-07, the HOOKMATCHRUN-01 note, and TUIQUIET-01. The roadmap note names `tool_execution_update` and D-RG4-04. ARCHITECTURE.md and STRUCTURE.md name every new module, `child-last-message.ts`, `readFileTail`, the `beforeLaunch` wait, the `tool_execution_update` registration, the event order, and the SubagentStop lane.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 366b898d | docs(hooks): document subagent hooks and the Agent call rule |
| brief | 19ccc2ba | docs(research): drop machine paths from the hook syntax sources |
| 2 | b10ab904 | docs(hooks): close the subagent event gap in the research and PRD |
| 3 | 570f8a97 | docs(planning): record the subagent hook decisions and gaps |

## Verification

- Task 1 `<verify>`: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/04-11-verify1.txt`), mdformat and markdownlint-cli2 passed.
- Task 2 `<verify>`: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/04-11-verify2.txt`), mdformat and markdownlint-cli2 passed on all seven files.
- Task 3 `<verify>`: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/04-11-verify3.txt`). mdformat and markdownlint-cli2 skip `.planning/`.
- Each commit hook passed on the first try. No build input changed, so `npm-check` did not run. The full `npm run check` was not run, as the brief says.
- `BUCKET_A_EVENTS` holds 14 events, and `event-router.ts` holds 17 `pi.on` calls (counted in the source). The maps had no count before, so none was corrected.
- No ruling number (an R and digits) is in a changed docs file. The evidence file names the pi-subagents runs "run 1" to "run 9" and "run 8a".
- `/home/` search over every docs file that this milestone added or changed (17 files, from the merge base with main): three hits, all in `docs/output-catalog.md` (lines 3104, 3152, 3163), the generic examples `/home/user/marketplaces/...` and `/home/user/src/dev-mp`. They are on main already and name no machine. The three machine links in `docs/research/claude-hook-config-syntax.md` are gone (19ccc2ba).

## The SAGAP-02 change

G2 of 04-RESEARCH.md asked for "one end event per workflow child", which 04-08 solved in part: the end now arrives in a live update. SAGAP-02 keeps only what is still open: "Workflow children pass `subagent_launch` before they start, and a live update of the workflow call shows when an in-process child ends. But that update holds neither the child's final output nor its error, and a child whose end no update shows has no end signal at all. Could pi-subagents emit one end event per workflow child with its session file, final output, and error?" SAGAP-01 and SAGAP-03 to SAGAP-06 carry G1 and G3 to G6 word for word. SAGAP-07 carries the text of the brief.

## Not verified, carried over

Both lists are in the evidence file, every item kept: 13 items of the probe and 10 of the research. Two research items were proved later by `features/hook/agent-tool.feature` (`chain` children passing `subagent_launch`, and a `subagent_launch` block in a run), and the file marks them so.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Stale handler type rows**
- **Found during:** Task 1
- **Issue:** the handler type table said that it follows 2.1.346 for "the 12 events that this bridge admits", and its `prompt` and `agent` rows did not list `SubagentStop`, which takes every type.
- **Fix:** the sentence names 12 of 14 events on 2.1.346 and the two subagent events on 2.1.347, and both rows list `SubagentStop`.
- **Files modified:** docs/hooks-compatibility.md
- **Commit:** 366b898d

**2. [Rule 1 - Bug] The child section intro and the foreground paragraph**
- **Found during:** Task 1
- **Issue:** the intro said that only the three tool events run in a child, and the foreground paragraph named no observer.
- **Fix:** the intro names `StopFailure` and the two subagent events, and the foreground paragraph points to the observer and SAGAP-01.
- **Files modified:** docs/hooks-compatibility.md
- **Commit:** 366b898d

**3. [Rule 2 - Missing] A dated amendment in the event research**
- **Found during:** Task 2
- **Issue:** the plan's edits change the counts and rows, but the note keeps its June 2026 feasibility totals, which count the two events as conditional.
- **Fix:** a short "Amendment 2026-12-16" section and a status-line mention, as the 2026-11-15 amendment does. The feasibility totals stay as dated data.
- **Files modified:** docs/research/claude-hooks-vs-pi-events.md
- **Commit:** b10ab904

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The event row says ⚠, not ✓.** The two events run, but the main session only observes a foreground child. The PostModelSwitch row uses ⚠ for a similar case.
- **SAGAP-02 is not G2 word for word.** The brief asked to keep only what is still open, so the text names the missing text, error, and unreported ends.
- **Two repository links, not the package form.** In `claude-hook-config-syntax.md`, the Pi types file is named `@earendil-works/pi-coding-agent` 0.73.x `dist/core/extensions/types.d.ts`. The version comes from the sources table of `claude-hooks-vs-pi-events.md` of the same date. The two repository files are relative links, because they are files of this repository and not of a package.
- **Run labels.** The research names the pi-subagents runs R1 to R9 and R8a. The evidence file calls them "run 1" to "run 9" and "run 8a", so no text under `docs/` reads like a ruling number.
- **`if: Agent` on another tool.** The `if` row states the bridge behavior (no call of another tool) and says that Claude Code was not probed there.
- **anthara's row.** Its source is not public. The row now reads "Start context and a block for every subagent", because its README claims its own `Agent` tool, and our remaining gap there is SAGAP-01.
- **pi-code-areas "Even".** pi-code's start context reaches each child, and our `SubagentStop` block keeps a background child running, so neither side covers the other.
- **Decision dates.** The D-RG4 rows say "settled autonomously 2026-12-15", as the plan says, while the last-updated line and the SAEVT-01 close are dated 2026-12-16.

## Self-Check: PASSED

- FOUND: docs/research/claude-subagent-hooks.md
- FOUND: docs/hooks-compatibility.md section "Subagent hooks"
- FOUND: 366b898d, 19ccc2ba, b10ab904, 570f8a97 (ancestors of HEAD)
