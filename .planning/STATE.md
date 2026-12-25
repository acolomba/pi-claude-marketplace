---
gsd_state_version: "1.0"
milestone: foreground-child-hooks
milestone_name: Foreground Child Hooks
status: completed
stopped_at: Milestone foreground-child-hooks complete — PR #391 waits for the merge
last_updated: "2026-12-25T17:26:54.945Z"
last_activity: 2026-12-25
last_activity_desc: Milestone foreground-child-hooks completed and archived
state_head: bfbad0edb020a92520756af8a20339472da270a3
progress:
  total_phases: 1
  completed_phases: 1
  total_plans: 9
  completed_plans: 9
  percent: 100
current_phase: 01
current_phase_name: hooks-in-foreground-children
---

# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-12-25 after the foreground-child-hooks milestone)

**Core value:** A Pi user can install a Claude plugin and load each supported
component as a working Pi artifact.

**Current focus:** None. PR #391 waits for the maintainer.

## Current Position

Phase: Milestone foreground-child-hooks complete
Plan: —
Status: Awaiting next milestone
Last activity: 2026-12-25 — Milestone foreground-child-hooks completed and archived

## Known Snags for the Next Close

- `phase.complete` drops `current_phase_name`, resets Current Position to
  `Plan: Not started`, and rewrites the historical `Stopped at:` line under an
  older heading. Restore by hand and check with `git diff`.
- `milestone complete` leaves every original-path deletion **unstaged**
  (`git add -u .planning/phases .planning/quick`) and writes 40 verbose
  accomplishment bullets that need a hand rewrite. `.planning/workstreams/` no
  longer exists, so the verb runs; the earlier `--ws` refusal is gone.
- The `audit-open` line parser stops at a frontmatter list item that begins
  with a backtick, so a complete quick task reads `unknown`, and the
  acknowledge writer then **replaces the whole frontmatter** with its marker.
  Quote the scalar instead of acknowledging; restore the file from git if the
  writer already ran.
- A table-shaped deferred item still cannot be acknowledged; convert it to
  bullets with every cell preserved.
- `state.advance-plan` resets `Status:` and rewrites a historical `Stopped at:`
  line; re-read STATE.md after every state verb.
- **Name an archived phase by its directory token (`05/`, `09/`), never
  `Phase 5`.** `/gsd-health`'s W002 archived-phase exemption matches
  `^v\d+.*-phases$` only, so `test-backlog-phases`,
  `refine-unit-tests-phases`, `url-source-phases` and every `ws-*` workstream
  archive are invisible to it: a `Phase N` token from one of those reads as an
  undeclared phase as soon as N leaves ROADMAP.md. The directory form says the
  same thing, more precisely, and the check stays quiet. Do not re-add a phase
  checklist to ROADMAP.md to silence it — that trades each W002 for a W006.
- **Do not zero the `progress:` block between milestones.** The 9/9 phases and
  39/39 plans are workflows-replay's, not root scope's, but 0 routes worse:
  `smart-entry` tests `total_phases <= 0` first and recommends
  `/gsd-discuss-phase` for a phase that does not exist. Measured both ways.

## Deferred Verification

| Phase | State | Resume |
|-------|-------|--------|
| - | none | - |

## Known Risk Worth Revisiting

`IN-03` from the refine-unit-tests `09/` code review. **NFR-10 path containment now rests on an
injected collaborator honoring a prose-only contract that nothing type-enforces.**
`IN-01` and `IN-04` are also open by choice but carry no comparable risk.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first. Rows of
earlier milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Category       | Item                                                                                                                                                                                          | Status          | Deferred At          | Milestone |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------- | --------- |
| verification_override | Phase 01 (identical scope roots): `human_needed`; letter case on macOS or Windows not tested; also predates `7583380a` | acknowledged | 2026-12-19 | scope-isolation |
| verification_override | Phase 02 (shared workflow directories): `human_needed`; hard-link refusal on Android or AFS and letter case on macOS or Windows not tested; also predates `7583380a` | acknowledged | 2026-12-19 | scope-isolation |

## Quick Tasks Completed

Earlier quick tasks are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| # | Description | Date | Commit | Status | Directory |
| --- | --- | --- | --- | --- | --- |
| 261224-o6l | Shard the slow CI jobs | 2026-12-24 | 82b45e44 | — | [261224-o6l-shard-the-slow-ci-jobs](./quick/261224-o6l-shard-the-slow-ci-jobs/) |
| 261224-s48 | Raise the Pi floor to 1.11 and the pi-subagents floor to 0.91 | 2026-12-24 | 73c7d346 | — | [261224-s48-raise-the-pi-floor-to-1-11-and-the-pi-su](./quick/261224-s48-raise-the-pi-floor-to-1-11-and-the-pi-su/) |

## Operator Next Steps

- Review D-RG1-01 to D-RG17-12, D-FCH-01 to D-FCH-05 and the accepted risks,
  then merge PR #391
- Start the next milestone with /new-gsd-milestone <name>

## Performance Metrics

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 28 min | 2 tasks | 37 files |
| Phase 01 P02 | 18 min | 3 tasks | 11 files |
| Phase 01 P03 | 16 min | 2 tasks | 16 files |
| Phase 01 P04 | 21 min | 3 tasks | 16 files |
| Phase 01 P05 | 19 min | 2 tasks | 11 files |
| Phase 01 P10 | 7 min | 2 tasks | 2 files |
| Phase 01 P06 | 29 min | 2 tasks | 15 files |
| Phase 01 P08 | 17 min | 2 tasks | 8 files |
| Phase 01 P11 | 18 min | 2 tasks | 6 files |
| Phase 01 P07 | 25 min | 3 tasks | 17 files |
| Phase 01 P09 | 8 min | 3 tasks | 4 files |
| Phase 02 P01 | 30 min | 2 tasks | 20 files |
| Phase 02 P02 | 30 min | 2 tasks | 12 files |
| Phase 02 P03 | 37 min | 3 tasks | 24 files |
| Phase 02 P04 | 60 min | 2 tasks | 21 files |
| Phase 02 P05 | 80 min | 2 tasks | 20 files |
| Phase 02 P06 | 48 min | 2 tasks | 26 files |
| Phase 02 P07 | 37 min | 2 tasks | 15 files |
| Phase 02 P08 | 25 min | 2 tasks | 10 files |
| Phase 03 P01 | 40 min | 2 tasks | 28 files |
| Phase 03 P02 | 46 min | 2 tasks | 19 files |
| Phase 03 P03 | 47 min | 2 tasks | 12 files |
| Phase 03 P04 | 30 min | 2 tasks | 16 files |
| Phase 03 P05 | 30 min | 2 tasks | 27 files |
| Phase 03 P06 | 50 min | 3 tasks | 31 files |
| Phase 03 P07 | 56 min | 2 tasks | 9 files |
| Phase 03 P08 | 43 min | 2 tasks | 10 files |
| Phase 03 P09 | 25 min | 3 tasks | 15 files |
| Phase 04 P01 | 80min | 4 tasks | 38 files |
| Phase 04 P02 | 33 min | 2 tasks | 10 files |
| Phase 04 P03 | 42 min | 2 tasks | 30 files |
| Phase 04 P04 | 47min | 2 tasks | 12 files |
| Phase 04 P05 | 29min | 2 tasks | 10 files |
| Phase 04 P06 | 85min | 3 tasks | 21 files |
| Phase 04 P07 | 28min | 2 tasks | 14 files |
| Phase 04 P08 | 46min | 3 tasks | 12 files |
| Phase 04 P09 | 32min | 2 tasks | 17 files |
| Phase 04 P10 | 23min | 2 tasks | 11 files |
| Phase 04 P11 | 37min | 3 tasks | 15 files |
| Phase 04 P12 | 35min | 2 tasks | 11 files |
| Phase 05 P01 | 47min | 3 tasks | 32 files |
| Phase 05 P02 | 39min | 3 tasks | 15 files |
| Phase 05 P03 | 63min | 3 tasks | 20 files |
| Phase 05 P04 | 75min | 3 tasks | 12 files |
| Phase 05 P05 | 45min | 3 tasks | 15 files |
| Phase 05 P06 | 77min | 3 tasks | 20 files |
| Phase 05 P07 | 22min | 2 tasks | 14 files |
| Phase 05 P08 | 9min | 3 tasks | 9 files |
| Phase 06 P01 | 75min | 2 tasks | 20 files |
| Phase 06 P02 | 66min | 2 tasks | 20 files |
| Phase 06 P03 | 49min | 3 tasks | 18 files |
| Phase 06 P04 | 54min | 2 tasks | 18 files |
| Phase 06 P05 | 25m | 3 tasks | 20 files |
| Phase 06 P06 | 68m | 4 tasks | 23 files |
| Phase 06 P10 | 13m | 1 tasks | 12 files |
| Phase 06 P07 | 26m | 2 tasks | 24 files |
| Phase 06 P08 | 40m | 2 tasks | 36 files |
| Phase 06 P09 | 39m | 3 tasks | 14 files |
| Phase 07 P01 | 62min | 3 tasks | 21 files |
| Phase 07 P02 | 47min | 3 tasks | 14 files |
| Phase 07 P03 | 25min | 2 tasks | 8 files |
| Phase 07 P04 | 30min | 2 tasks | 13 files |
| Phase 07 P05 | 48min | 2 tasks | 16 files |
| Phase 07 P06 | 15min | 2 tasks | 4 files |
| Phase 07 P07 | 45min | 3 tasks | 22 files |
| Phase 08 P01 | 20min | 2 tasks | 13 files |
| Phase 08 P02 | 47min | 3 tasks | 17 files |
| Phase 08 P03 | 25min | 3 tasks | 5 files |
| Phase 08 P04 | 9min | 3 tasks | 10 files |
| Phase 09 P01 | 17min | 3 tasks | 37 files |
| Phase 09 P02 | 13min | 2 tasks | 4 files |
| Phase 09 P03 | 62min | 3 tasks | 16 files |
| Phase 09 P04 | 35min | 2 tasks | 13 files |
| Phase 09 P05 | 50min | 3 tasks | 8 files |
| Phase 09 P06 | 11min | 3 tasks | 10 files |
| Phase 09 P07 | 25min | 2 tasks | 5 files |
| Phase 10 P01 | 12min | 1 tasks | 21 files |
| Phase 10 P02 | 13min | 1 tasks | 4 files |
| Phase 10 P04 | 25min | 2 tasks | 13 files |
| Phase 10 P03 | 35min | 2 tasks | 14 files |
| Phase 10 P05 | 25min | 2 tasks | 15 files |
| Phase 10 P06 | 70min | 2 tasks | 3 files |
| Phase 10 P07 | 61min | 2 tasks | 8 files |
| Phase 10 P08 | 63min | 2 tasks | 11 files |
| Phase 01 P01 | 24 min | 3 tasks | 12 files |
| Phase 01 P02 | 17 min | 3 tasks | 8 files |
| Phase 01 P03 | 18 min | 3 tasks | 10 files |
| Phase 01 P04 | 30 min | 3 tasks | 6 files |
| Phase 01 P05 | 23 min | 3 tasks | 10 files |
| Phase 01 P06 | 50 min | 3 tasks | 15 files |
| Phase 01 P07 | 55 min | 3 tasks | 10 files |
| Phase 01 P08 | 25 min | 3 tasks | 13 files |

## Decisions

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

- [Phase 01]: HVAR-01/02: prepareHookEnv sets CLAUDE_CODE_CHILD_SESSION, CLAUDE_PID, and CLAUDE_EFFORT (deleted when the session has no Claude level) after the session spread; CLAUDE_CODE_SESSION_ATTENDED stays as inherited (D-RG1-01)
- [Phase 01]: Harness: CLAUDE_PID reads as {pi pid} only for a Pi the scenario started; one-shot Pis report their pid through OneShotLaunch.onPiStarted
- [Phase 01]: A type-mismatch hook handler goes to the partition mismatched list, so the staged hooks value and the dropped list both leave it out (HTYP-01, D-RG1-02)
- [Phase 01]: A hook handler type outside Claude Code five types stays a dropped handler with {unsupported hooks}; flagged for maintainer review
- [Phase 01]: mcp_tool on SessionStart classifies as not yet, not a type mismatch
- [Phase 01]: hook type mismatch is a ContentReason and a command-private reason, not a FailureReason (D-RG1-02)
- [Phase 01]: The info catalog state for a hook type mismatch shows a plugin whose every hook is mismatched, so it has no hooks: line; 01-08 renders it byte for byte
- [Phase 01]: A hook type mismatch never adds hooks to the unsupported kinds; the install row carries one {hook type mismatch} reason at severity info, after {orphan rewake} (HTYP-01, D-RG1-02)
- [Phase 01]: The install hooks phase writes one debug line per mismatched hook before its early return, so install and enable both log it; the line names plugin, event, matcher, and type only (HTYP-01)
- [Phase 01]: The COMPAT-01 install-outcome key-set pin counts hookTypeMismatch; installPlugin fills it once 01-06 adds it to ledgerDegradationSignals
- [Phase 01]: routeHookHandler takes an optional trailing executors record so a unit test can observe the call; production passes none (HTYP-01)
- [Phase 01]: A declared timeout above 1.5 s on a blocking SessionEnd hook stays capped at the budget for every handler type (D-BG-604 kept, HTYP-02)
- [Phase 01]: The launch-environment Given takes a two-column name and value table, fails on a repeated name, and sets no variable in the cucumber worker (HVAR-02, HVAR-03)
- [Phase 01]: The hook type mismatch reason rides every carrier of {orphan rewake} in the install family, right after it, and moves no severity channel (HTYP-01, D-RG1-02)
- [Phase 01]: Apply's dependency-install arm stamps the ledger signals on the root member's row only, as it does for orphanRewake (HTYP-01)
- [Phase 01]: HTYP-01 / D-RG1-02: info notes each hook whose type Claude Code does not run on its event, after the other file notes, in declaration order, with the sentence of the debug line (hookTypeMismatchText)
- [Phase 01]: HTYP-01 / RSTA-04: installed info reads the note from the current hooks file with no state.json field; a warm installed git plugin that resolves partially-available keeps its record facts and gets no hook note (known limit, pinned by a unit test)
- [Phase 01]: buildPayload in bridges/hooks/hook-payload.ts is the one payload builder of both dispatch lanes; it keeps its name and WR-03 debug text, and the async-rewake lane now writes the WR-03 line (HTYP-01)
- [Phase 01]: The enable and update families name {hook type mismatch} right after {orphan rewake} and move no severity channel (HTYP-01, D-RG1-02)
- [Phase 01]: The update parse writes the hook type mismatch debug line before its early return, so a version whose only hooks are of the third result still logs them; reinstall shares that parse (HTYP-01)
- [Phase 01]: The reinstall row names neither {orphan rewake} nor {hook type mismatch}; info names the hook (HTYP-01)
- [Phase 01]: D-RG1-01 (settled autonomously, pending review): the extension never sets CLAUDE_CODE_SESSION_ATTENDED; an inherited value passes through
- [Phase 01]: D-RG1-02 (settled autonomously, pending review): a hook whose type its event does not take never runs, the plugin installs without --partial with {hook type mismatch}, and a known type without its required field makes the hooks file malformed
- [Phase 01]: D-RG1-03 (settled autonomously, pending review; amends D-CF5-16): CLAUDE_CODE_CHILD_SESSION, CLAUDE_PID, and CLAUDE_EFFORT reach hook commands and not Bash tool commands, a named Pi gap
- [Phase 02]: composeHooks puts the groups of hooks/hooks.json first, then each inline element of the plugin.json hooks field in manifest order, per event, with no dedupe at compose time (HSRC-01, D-RG2-01, D-CF5-10)
- [Phase 02]: An inline plugin.json hooks element that fails the hook schema refuses the plugin through the malformed hooks.json note (D-RG2-02)
- [Phase 02]: Install, update, and reinstall stage the resolver's hooksValue with no second read of the hooks file (HSRC-05)
- [Phase 02]: Info takes a plugin's hooks line from the resolver arm (hooksValue, then hooksDeclaredEvents) and reads no hooks file for it; only the stand-in of an unavailable plugin without declared events keeps the INFO-05 lenient read of hooks/hooks.json (HSRC-05)
- [Phase 02]: The resolver carries hooksDeclaredEvents on both arm kinds for a plugin whose composed hooks stage nothing, the D-NSC-01 unavailable arm included (HSRC-05)
- [Phase 02]: Install, enable, and update fill the hook router from the staged copy <hooksDir>/<plugin>/hooks.json through stagedHooksPath (assertSafeName plus assertPathInside), never from the plugin's own hooks file (HSRC-05, NFR-10)
- [Phase 02]: Each router fill builds the staged-copy path inside its post-save try block, so a refused path is a debug line and never fails the command
- [Phase 02]: hooksConfigPath and the composer standardFileRead are removed; hooksValue is the one signal that a plugin has hooks
- [Phase 02]: A plugin.json hooks path loads its file after hooks/hooks.json, in manifest order, beside inline objects; a path to hooks/hooks.json is skipped with a debug line (D-CF5-27), and a file named twice loads once (HSRC-01, HSRC-02)
- [Phase 02]: A named hooks file that escapes the plugin root, is missing, is not JSON, or lacks the hooks/modules wrapper makes the plugin unavailable through the malformed hooks.json note (D-RG2-02); D-CF5-20 now covers only the entry's hooks
- [Phase 02]: The hooks bridge stage checks each named file again with assertPathInside(pluginRoot, ...) after the subtree walk (NFR-10, D-14)
- [Phase 02]: Info shows Claude Code's reason for a refused plugin.json hooks source as the first note, path as written, an absolute path reduced; the reason stays {unsupported hooks} (HSRC-02, D-RG2-02) — Claude Code reports the load error in plugin details; refusal rides on the unavailable arm and is never saved
- [Phase 02]: HSRC-03 / HSRC-04: the marketplace entry's inline hooks object replaces each event it names; with no plugin.json it gives the plugin's hooks alone, and hooks/hooks.json is still read and checked
- [Phase 02]: D-CF5-20 as D-RG2-01 narrows it: an entry hooks path or array is never read; the plugin keeps {unsupported hooks} and info shows Claude Code's sentence
- [Phase 02]: HSRC-04 / D-RG2-03: an entry with its own boolean strict: false, beside a plugin.json, that holds hooks, commands, agents, skills, outputStyles, or themes (any value) makes the plugin unavailable with {invalid manifest} and Claude Code's sentence as the info note; the check runs after the plugin.json read, and both reason classifiers read the note first by its prefix and STRICT_CONFLICT_NOTE_TAIL
- [Phase 02]: HSRC-05: one plugin with hooks in hooks/hooks.json, a named file, inline in plugin.json, and in its marketplace entry runs the same hooks after install, reinstall, disable then enable, and update in the same session, and info lists the same four groups
- [Phase 02]: D-RG2-01 to D-RG2-03 recorded in PROJECT.md (settled autonomously 2026-12-14, pending the maintainer's review); HOOKMERGE-01 closed, five backlog entries added
- [Phase 03]: MATCHER_RULES (tool, closed-set, name, model-name, none) is the one table every matcher reader switches on; NON_TOOL_EVENT_FIELDS is removed and its field table lives in the MATCHER_RULES doc comment
- [Phase 03]: PostModelSwitch is admitted with matcher rule model-name: parsed by parseNameMatcher, never dropped at install (D-RG3-02); it stays out of CompositeDispatchEvent and no handler runs it until its model_select handler lands
- [Phase 03]: PostModelSwitch runs only on an RPC switch (source sdk); a restored model and the other modes run no hook, and model_select registers after agent_settled (16 pi.on sites)
- [Phase 03]: canonicalModelName folds a model id with Claude Code 2.1.346's 28-name table; all 289 observed ids match, and a model with no name runs every PostModelSwitch hook (D-RG3-01)
- [Phase 03]: D-RG3-05: the model-switch slot holds a promise of the context values; model-switch.ts catches every failure, so the slot run never rejects, and a run start takes the slot only while it still holds the run it waited for
- [Phase 03]: HEVT-03: a PostModelSwitch exit 2 shows its stderr as the SessionStart-style hook error; a JSON block decision and continue false give one debug line each and no notice
- [Phase 03]: The info catalog state of the hook matcher mismatch note shows the staged hook with its matcher on the hooks line (PostModelSwitch(opus)), unlike the lenient event line of the hook type mismatch state (D-RG3-02); corrected in 03-05: `info` shows the bare event `PostModelSwitch`, because it keeps a matcher only for a tool event
- [Phase 03]: HEVT-02: a PostModelSwitch matcher that matches no Claude Code model name, or does not compile, installs without --partial with one {hook matcher mismatch} at info, and info shows one note per distinct matcher; the hook is still staged (D-RG3-02)
- [Phase 03]: The cascade member row, apply's install and backfill rows read their hook reasons through ledgerHookReasons, so the order of orphan rewake, hook type mismatch, and hook matcher mismatch is written once (HEVT-02)
- [Phase 03]: Apply's backfill row carries {hook matcher mismatch} like {hook type mismatch}, covered by unit cases and no scenario (D-RG3-02)
- [Phase 03]: A switch and a resume share one run start, startSwitchRun, which reads the PostModelSwitch bucket before it builds the event, so a session with no such hook reads no settings, branch, or scoped model
- [Phase 03]: The resume check counts a settings default only when the registry knows it and has configured auth for it, as Pi's own startup does
- [Phase 03]: The resume run starts after await sessionStartHandler in session_start, for Claude source resume only, and only where PostModelSwitch dispatches in the current session
- [Phase 03]: PostModelSwitch cost fields follow Pi's own rules: PI_CACHE_RETENTION long reads the long lifetime, and the write estimate uses calculateCost's tier rule and twice the input rate for 1h (D-RG3-03)
- [Phase 03]: prompt_cache_warm counts from the saved time of the previous model's last answer or cache_warm usage entry; the branch is read once per switch, only when a PostModelSwitch hook is routed (D-RG3-03)
- [Phase 03]: D-RG3-04 records that a --model flag equal to the saved selection still runs the resume PostModelSwitch hook, because Pi does not show the flag (corrects the research gap list)
- [Phase 03]: HKMS-01 closed; HKMS-02 tracks the refresh of the 28-name table pinned to Claude Code 2.1.346; IMPORTHOOKREASON-01 tracks the hook reasons that import's install row leaves out
- [Phase 04]: Dispatch asks the view's source proof only for a subagent call whose input starts one child; other tool events keep their synchronous path (HMAT-01)
- [Phase 04]: An Agent rewrite replaces only task, agent, async, and model and copies every other key from the original call (D-RG4-03)
- [Phase 04]: The cucumber hook runs table reads UUIDs and the suite uid in an error as tokens (D-RG4-03)
- [Phase 04]: Agent and Task live in one export, AGENT_MATCHER_NAMES in matcher.ts, which the matcher, the dispatch regex arm, and the if compiler share (D-RG4-01)
- [Phase 04]: An if of Agent(<x>) selects an Agent call only when <x> is exactly *; any other argument, a spaced * included, selects no call (D-RG4-01)
- [Phase 04]: matchedName in dispatch.ts reads a table typed Record<NameRuleEvent, field> (command_name for UserPromptExpansion, agent_type for SubagentStart and SubagentStop), not a switch, so no arm sits outside direct coverage (HEVT-08)
- [Phase 04]: A systemMessage of SubagentStart or SubagentStop shows no notice: both stay out of NoticeEvent until Claude Code display is verified; both show non-blocking failures
- [Phase 04]: SubagentStart runs once per child session per bridge load, claimed before the first await of before_agent_start; a run that a rewake started takes no claim (HEVT-05, D-RG4-04)
- [Phase 04]: The exit 2 stderr of a SubagentStart hook shows as a hook error notice, as Claude Code's docs say; a JSON block decision and continue false are ignored with one debug line
- [Phase 04]: The SubagentStart lane tests each matcher with matcherFiresOnCommandName on agent_type and does not read MATCHED_NAME_FIELDS, which only entryFires reads
- [Phase 04]: A known pi-subagents child runs SubagentStop at agent_before_settle on a stop ending through the Stop path with a lane parameter; the held stop notice carries the lane's label (HEVT-06, D-RG4-04)
- [Phase 04]: A pi-subagents child runs StopFailure with agent_type and agent_id and no SubagentStop on an error or length ending (HEVT-07)
- [Phase 04]: A foreground pi-subagents child runs SubagentStart at the first update whose session header reads, and SubagentStop at its result before the Agent call's PostToolUse hooks; a block, stop, or context answer cannot reach it and writes one debug line (HEVT-05, HEVT-06, D-RG4-04)
- [Phase 04]: A failed foreground child runs SubagentStart if not started, then StopFailure with its agent_id and agent_type and the error of its last update, and no SubagentStop; a stopped, interrupted, or detached child runs no end event (HEVT-07, R9)
- [Phase 04]: The foreground Agent response names agentId, totalDurationMs, and totalToolUseCount when the observer has them; totalTokens, usage, and outputFile stay out (HMAT-01, R4)
- [Phase 04]: Each source-proved subagent_launch call is an Agent call for PreToolUse, with hookAgentCall launch; its result runs no PostToolUse or PostToolUseFailure hook (HMAT-03, D-RG4-02)
- [Phase 04]: A launch rewrite may change only prompt, and only for a launch with no resume; any other change shows PreToolUse:Agent ignored input rewrite (field) (HMAT-03)
- [Phase 04]: An in-process workflow child is followed once an update shows it with activity, keyed by the tool call id and its childId, and ends at the results entry whose workflowKey is that key; an error, a non-zero exit code, or a time-out runs StopFailure (HEVT-07, D-RG4-04)
- [Phase 04]: A workflow child whose run id pi-subagents announced on subagent:async-started runs no parent event; the bus keeps only the id, at most 256 (HEVT-07)
- [Phase 04]: The adapter legs ran 254 s and 446 s locally; 1.5 times 446 s is under the 20-minute behavioral timeout, which stays (D-CF1-16)
- [Phase 04]: A plugin needs pi-subagents when it has an agent, or a staged hook on SubagentStart or SubagentStop, or a tool hook whose matcher is an exact list of only Agent and Task; a regular expression never counts (HMAT-01, HMAT-02)
- [Phase 04]: The pi-subagents marker of hooks is derived from the hook entries the record and the install summary already hold; no field is persisted (GEN-01)
- [Phase 04]: An update decides the pi-subagents marker from the hook entries it committed, never from the old record, so a version whose hooks stop needing pi-subagents loses the marker (HMAT-01)
- [Phase 04]: needsPiSubagents reads undefined hook entries as no hook, because a swap's committed entries are undefined when its hooks commit did not run (HMAT-01)
- [Phase 04]: The subagent hook event row is partial (⚠), because the main session only observes a foreground child
- [Phase 04]: SAGAP-02 keeps only what is still open: the end update holds no text or error, and a child whose end no update shows has no end signal
- [Phase 04]: Background workflow children are observed through the run's status.json, read every 500 ms on an unref'd timer; the reads stop after 20 misses, at an end state, at a bridge load, or at the call cap (HEVT-07)
- [Phase 05]: A skill or command effort that the model lacks goes down to the nearest supported level above off; with none, the record sets the effort and Pi's own clamp chooses (D-RG5-02)
- [Phase 05]: The run record keeps the level Pi kept after setThinkingLevel, so the end of the run restores the session level only while that level is current (D-RG5-02)
- [Phase 05]: ${CLAUDE_EFFORT} in a skill or command body is the parsed frontmatter effort, else the session level (FMRUN-01)
- [Phase 05]: The run record writes a claude-run-settings session entry before it sets a level and a closed one when it closes; session_start heals an open last entry while its level is current (D-RG5-02, FMRUN-03)
- [Phase 05]: A later start after the user chose another level takes that level as the one to restore; a model switch takes the level Pi set as the level the record set (D-RG5-02)
- [Phase 05]: The record also closes at the next before_agent_start; an idle input drops pending starts and a queued input keeps them (FMRUN-03)
- [Phase 05]: A limit's tool name is the text before its first parenthesis, so a malformed Bash( limits the whole Bash tool (D-RG5-04)
- [Phase 05]: A rejected source proof of a subagent tool refuses the call with the limit's own text (D-RG4-01, fail closed)
- [Phase 05]: Agent(), Agent(*), and an unclosed Agent( limit every agent type, like a bare Agent (D-RG5-04)
- [Phase 05]: An MCP limit is judged before the PreToolUse hooks, so no hook runs for a refused MCP call, as in Claude Code (FMRUN-02, D-RG5-03)
- [Phase 05]: A proxy call of pi-mcp-adapter under an MCP limit runs only when it shows another server or another tool; a bare name, a non-string tool or server, and a cut form of a limited tool are refused (D-RG5-03)
- [Phase 05]: A path rule refuses before the hooks with Claude Code's R6 text, and a hook's rewrite into a limited path gets the two-line rewrite text naming the called tool (D-RG5-03)
- [Phase 05]: A read of Pi's tools that throws refuses an Agent call under an Agent limit, while the hooks keep their own answer (D-RG4-01)
- [Phase 05]: A command the model runs through run_plugin_command starts its run settings when the tool returns its body (FMRUN-01, D-RG5-01)
- [Phase 05]: A successful read of a staged SKILL.md starts the skill's effort and limits at the read result, whether or not the fill changed the text (D-RG5-05)
- [Phase 05]: Skill, Skill(), and Skill(*) refuse run_plugin_command and a staged SKILL.md read after the PreToolUse hooks; Skill(<name>) refuses the names it matches by the forms of probe run r3 (FMRUN-02, D-RG5-04)
- [Phase 05]: A Skill name limit reads the Claude-form name from the factory's one plugin name table, and a table that fails to load refuses the call (D-PG6-19, D-RG5-04)
- [Phase 05]: While a main Pi's run has tool limits, PI_CLAUDE_MARKETPLACE_RUN_SETTINGS holds their JSON list and is removed at every close and session start; a child's record never touches it (D-RG5-07)
- [Phase 05]: Only a Pi with PI_SUBAGENT_CHILD=1 reads the variable, once in the factory; an inherited rule without a specifier is refused before the PreToolUse hooks with Claude Code's child text, and a rule with a specifier uses the main texts (D-RG5-07)
- [Phase 05]: A value over 65,536 bytes, not JSON, or not a list of strings is unreadable, and the child refuses every tool call; an empty list is no limit (D-RG5-04)
- [Phase 05]: When the run's rules are too large for the variable, the main Pi removes it and refuses every Agent call that starts a child while the record is open (D-RG5-07)
- [Phase 05]: Install no longer names effort or disallowed-tools as dropped fields; the six other fields keep the one dropped-fields line (D-RG5-06, amends D-CF1-05)
- [Phase 05]: Install names an effort value that is not an effort word with [<source>] unknown effort value <value> -- the session's thinking level applies, after the dropped-fields line; a string is cut to 64 characters, then JSON-quoted, and a list or a mapping shows only its kind (D-RG5-06)
- [Phase 05]: In a pi-subagents child, the late judge also refuses a hook's rewrite into a skill start or a child start under an inherited whole Skill or Agent rule, with the child text; an inherited whole built-in tool stays with the early judge (D-RG5-07)
- [Phase 05]: The documents describe the code as built and the summaries of 05-01 to 05-07; where a plan differs from a summary, the summary wins
- [Phase 05]: SAGAP-01 gets a dated note that a child in pi's own process loads none of this extension's code, so a skill's limits do not reach it (D-RG5-07)
- [Phase 05]: SKEFFCHILD-01 is our own open item: a child does not get a skill's effort, because a child session does not show where its level came from (R11, D-RG5-07)
- [Phase 06]: A typed fork waits in a pi-subagents child only for the general-purpose agent, the wait lane, and no tool limits; other forks run in the session with their settings until later plans widen the path
- [Phase 06]: No answer from pi-subagents during the synchronous emit, a malformed registration, or a throwing emit means not loaded: the fork runs in the session with one notice
- [Phase 06]: 06-02: a plugin agent's fork copy takes the generated file's mcp: tool entries as mcpDirectTools, as pi-subagents reads the same file
- [Phase 06]: 06-02: a shutdown during a fork's agent resolution ends the fork as a shutdown before anything goes on the bus (T-06-02)
- [Phase 06]: 06-02: a fork's SubagentStart context cannot reach the started child and writes one debug line, as for a foreground child
- [Phase 06]: 06-02: a fork's child session file is named only for a run id of one path segment (T-06-11)
- [Phase 06]: 06-03: a waiting fork with tool limits runs in its child, which loads fork-child.ts and judges each tool call against the fork's launch (D-RG6-04)
- [Phase 06]: 06-03: a fork's launch rules are the skill's limits, then the open run's, each once, then the whole rule Agent when the list is not empty
- [Phase 06]: 06-03: no Workflow rule is added: a waiting child loads no pi-dynamic-workflows tool, so a Workflow call cannot start a grandchild there
- [Phase 06]: 06-03: a fork with a rule fails when fork-child.ts is missing or its child left no mark; a fork with no rule runs on with one debug line
- [Phase 06]: A read forks only when it is whole: no offset past line 1, no limit, and the returned text equals the file (D-RG6-01).
- [Phase 06]: A stop during a fork's wait wins over a late response; the fork ends as [Request interrupted by user] (T-06-21).
- [Phase 06]: 06-05: a fork binding's namespace entry must have exactly claudeAgent, skill, and rules; any other shape reads as unreadable, so the child refuses every tool call (D-RG6-04)
- [Phase 06]: 06-05: a typed start that ends refused runs the body inline with the child notice; only a tool call gets Claude Code's refusal text (D-RG6-06)
- [Phase 06]: 06-05: open for 06-06 -- a limited background fork on an agent with no tools list can start a pi-dynamic-workflows workflow whose agents run unjudged; options in 06-05-SUMMARY.md
- [Phase 06]: A limited fork's launch rules end with the whole rules Agent and Workflow, because neither a child of the child nor an agent of a workflow loads this extension's judge (D-RG6-04 amendment).
- [Phase 06]: A background fork's launch text names pi-subagents' async id, which has no @, in place of Claude Code's agent id.
- [Phase 06]: A background fork's agent registration is disposed once: at the run's end through a deferred task, at the shutdown, or at once when the launch fails. The shutdown stops no background run.
- [Phase 06]: While a skill's background run is open, a second start of that skill waits for its child. The open runs hold one entry per launch and are emptied at the shutdown.
- [Phase 06]: A limited background fork's agent names the child entry fork-child.ts, which refuses every tool call in a child where the whole extension did not mark on globalThis that it judges; the factory of a pi-subagents child sets the mark last (D-RG6-04).
- [Phase 06]: In print mode a typed fork's result also goes out on the notify path as the raw notice kind fork-result (the typed token as name, the terminal-safe result as text, info); Pi's print mode shows no notice either, a named Pi limit (D-RG6-02).
- [Phase 06]: In Pi's terminal a waiting typed fork shows the footer status claude-fork and a lone Escape stops it with [Request interrupted by user]; RPC, JSON, and print mode show nothing, and nothing stops a typed wait there (D-RG6-02).
- [Phase 06]: Install stops naming context, agent, and background as dropped fields; a set context other than fork gets its own install line, and a plugin whose staged skill or command forks needs pi-subagents (D-RG6-07).
- [Phase 06]: The record keeps the fork count in the optional field forkCount, left out at zero, with no schemaVersion change; an older record shows no fork marker until reinstall or update (GEN-01).
- [Phase 06]: D-RG6-01 to D-RG6-07 recorded in PROJECT.md, settled autonomously and pending the maintainer's review; D-RG6-07 amends D-CF1-05, D-CF3-09, and D-RG5-06, and D-RG6-04 amends D-RG5-07
- [Phase 06]: FORKPLACEHOLDER-01 holds the unbuilt placeholder-task idea, which closes the denyExtensions ceiling and the silently skipped child entry by construction
- [Phase 07]: A failed model switch keeps its target and any level Pi set in the run record, so the end of the run gives the session's model and level back if Pi took the target before it failed
- [Phase 07]: The run record keeps every model that typed starts of one run switched to, and gives back the model from before the first switch
- [Phase 07]: The run record's start returns early for settings with no effort and no limit, so a model-only frontmatter changes nothing on the model's start paths
- [Phase 07]: D-RG7-04: a model switch that the own-switch mark does not hold, during a run whose typed start switched the model, is the user's pick (also a pick back to the skill's model); the end of the run then switches no model and gives the level back by the Phase 5 rule
- [Phase 07]: D-RG7-04: the model to restore is the model the session had when the run's record opened, so a later typed start after a user's pick returns to the model from before the run
- [Phase 07]: D-RG7-04: the open claude-run-settings entry names the model to restore and the last switched model while the switch holds; an entry after a user's pick names neither, so a crash heal keeps the pick
- [Phase 07]: D-RG7-04 / T-07-07: the session_start heal switches back only while the entry's model is the session's and Pi's registry holds the model to restore with a key, then heals the level
- [Phase 07]: D-RG5-01 / D-RG7-04: a pending typed start that runStarting opens switches the model at before_agent_start, and Pi applies it to the run's first request (A2 holds)
- [Phase 07]: D-RG7-05: the hooks bridge skips a model_select only while the own-switch mark holds that event's provider and id, so the extension's typed start, return, and heal run no PostModelSwitch hook and a user's switch to any other model still runs them
- [Phase 07]: D-RG7-05 / T-07-13: an own switch returns before the PostModelSwitch slot is emptied, so the hook run of a user's earlier switch still reaches the next request
- [Phase 07]: D-RG7-03: a typed start whose model cannot run sends one warning diagnostic at its input, in the command-origin run that the fork's notice uses (noticeRunOf), and runs on the session's model; the line names only the author's value through shownValue
- [Phase 07]: D-RG7-03 / NFR-2: a registry read that throws at a typed start gives no warning, only the debug line
- [Phase 07]: D-RG7-06: a fork's child definition names the start's resolved model as <provider>/<id>, over the plugin agent's own model, in the waiting and the background lane; a value that cannot run sets nothing
- [Phase 07]: D-RG7-06 / R9 / R12: each start resolves its model once, before the fork branch; a typed fork that ends in the session starts on that model through record.expect, and a fork that the model starts never switches the session's model
- [Phase 07]: D-RG7-06: the background lane of a fork is proven by a real pi-subagents child (proof path scenario); pi-subagents 0.89.2 runs a background child on its definition's model, and the real child fixture declares claude-haiku-5-5 beside scripted
- [Phase 07]: D-RG7-07: install names only hooks and paths as dropped; a command map's model is staged, and a command that an earlier release installed needs /claude:plugin reinstall (or an update to a new version) to get it
- [Phase 07]: D-RG7-01 to D-RG7-07 are recorded in PROJECT.md as settled autonomously on 2026-12-18 and pending the maintainer's review
- [Phase 08]: D-RG8-03: isUserInvocable runs a skill or command with no own user-invocable key, or whose value is true, 1, or a string that lowercases to true, yes, on, or 1; every other value refuses, an empty one too; a staged file that cannot be read is not listed (settled autonomously, pending the maintainer's review)
- [Phase 08]: D-RG8-04: PluginNames.notUserInvocable lists the Pi names of the refused skills and commands and keeps their aliases in the table; the alias menu leaves those aliases out, and Pi's own /skill: and template rows stay (a Pi limit)
- [Phase 08]: D-RG8-01: an input handler registered before every other input handler of the extension refuses a typed skill or command that the user may not type; it posts one claude-typed-refusal message, /<typed name>, an empty line, and Claude Code's text, with triggerTurn false, and returns handled; no hook, run setting, expansion, ! command, fork, or model call sees the line (settled autonomously, pending the maintainer's review)
- [Phase 08]: D-RG8-02: the refusal names the token as typed, with no slash and no arguments; a template or skill: token is tested as itself and an alias under aliasPiName(target), through one lookup shared with the typed expansion; a line from another extension and an SK-6 name pass; a plugin name table that cannot be loaded refuses nothing (settled autonomously, pending the maintainer's review)
- [Phase 08]: Rule 13b holds on Pi 1.9.1: a refused line typed during a run is handled at once, and the run's next model call holds the refusal after the tool result (D-RG8-01)
- [Phase 08]: No scenario proves the refusal's order against the run settings boundary: a refused line posts no user message, so the run settings change nothing either way; the hook scenario proves the order against the hooks bridge (T-08-05)
- [Phase 08]: D-RG8-01 to D-RG8-05 recorded in PROJECT.md, each settled autonomously and pending the maintainer's review; D-CF1-09, D-CF2-09 (its user-invocable half), and D-CF3-02 end with an amendment that names D-RG8-01
- [Phase 08]: The docs state a refusal typed during a run as observed on Pi 1.9.1: refused at once, and the run's later model calls read it; Pi's deliverAs nextTurn is named as the other option (D-RG8-01)
- [Phase 09]: D-RG9-03: Notification is the fifteenth and last admitted hook event; its notification-type matcher rule is read by parseNameMatcher against notification_type, and no group drops for its matcher, an invalid pattern included
- [Phase 09]: D-RG9-02: translateNotification sends only the common fields, message, and notification_type; the handler types are command, http, and mcp_tool; the blocking default is the handler type's own (600 seconds for a command hook, research A1)
- [Phase 09]: D-RG9-01: CHILD_EVENT_POLICY.Notification is suppress; until the idle clock lands, an idle_prompt hook installs and no Pi event runs it
- [Phase 09]: D-RG9-01: the subagent bus keeps a running list from subagent:async-started and subagent:async-complete (backgroundRunning, onBackgroundIdle); a workflow's child (parentWorkflowRunId) stays out of it; isBackgroundRun is unchanged
- [Phase 09]: D-RG9-01: the running list keeps at most 256 ids, oldest first out, so at the cap an idle hook can run while a dropped run still runs (the plan's must-have; questionable decision 9.17); an end reads runId when it is a string, else id
- [Phase 09]: D-RG9-03 info: plugin info keeps one matcher mismatch note per event and matcher (a JSON pair key), PostModelSwitch notes first (questionable decision 9.20; waits for the maintainer)
- [Phase 09]: D-RG9-02 applied: the async-rewake registry drops the answer, the rewakeSummary line, and the exit 2 wake of a background Notification hook on every exit code, with one debug line (questionable decision 9.21; not verified in Claude Code, research A3)
- [Phase 09]: D-RG9-03 applied: a Notification matcher that cannot match idle_prompt (such as permission_prompt) gets the existing hook matcher mismatch reason and one info note, and installs without --partial; name-verdicts.ts tests the patterns of both events in one vm run under 500 ms (D-RG3-02 kept; wording is questionable decision 9.19)
- [Phase 09]: D-RG9-01, D-RG9-02, D-RG9-04 applied: a run that ends in the terminal (not stopped, main session, a routed Notification hook) arms the idle clock at agent_settled; after the delay (PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS, else 60000) the idle_prompt hooks run once and their outcomes are discarded; a background child holds the clock (questionable decisions 9.22 to 9.26; waits for the maintainer)
- [Phase 09]: D-RG9-01 applied: the first user key after a run ends cancels the idle notice, also while a background child holds the clock; the key filter ignores focus, mouse, reply, and key-release reports and reads any byte it does not know as a key; the listener consumes and logs nothing (questionable decisions 9.27 to 9.29; waits for the maintainer)
- [Phase 09]: D-RG9-01: the idle scenarios end on the idle witness line, a harness extension's log line four delays after the last chance for the idle_prompt hook to run; no scenario waits a fixed time (rule 15)
- [Phase 09]: D-RG9-01: the background-run scenario's red run breaks the bus's backgroundRunning, because the clock's runEnded and fire each check it, so one clock check alone survives the scenario (questionable decision 9.32)
- [Phase 09]: D-RG9-01: the RPC idle scenario loads the launch-environment extension through leadingExtensions, because the extension reads the delay at load (questionable decision 9.33)
- [Phase 09]: D-RG9-03: the upgrade sentence for Notification hooks names reinstall, and update to a new version, not reset, because the state generation did not change (questionable decision 9.38)
- [Phase 09]: D-RG9-02: the handler types and the 600-second timeout of Notification stay on the evidence page and in the compatibility section, not in claude-hook-handler-types.md (questionable decision 9.39)
- [Phase 09]: D-RG9-03: the output catalog changes prose only; the Notification note is quoted in the install and info prose and gets no block (questionable decision 9.40)
- [Phase 09]: D-RG9-01 to D-RG9-04 recorded in PROJECT.md Key Decisions (three-cell rows, as built at ac140ddb); settled autonomously, pending the maintainer's review
- [Phase 10]: D-RG10-03 applied in part: every routed hook entry carries a required origin; the flatten sets the frozen plugin origin, and dedupeHooks keeps the first copy origin through its spread (questionable decisions 10.15, 10.16; waits for the maintainer)
- [Phase 10]: D-RG10-02 applied in part: install writes the raw hooks value of a skill's source frontmatter, whatever it is, into the staged record as its last member; a skill without the key, a degraded skill, and an earlier record have none (questionable decisions 10.17, 10.18; waits for the maintainer)
- [Phase 10]: R23 applied: a skill hooks value that JSON cannot hold (a value that refers to itself, a BigInt) is left out of the staged record; the skill stages with the record line of a skill without hooks and the install goes on (questionable decision 10.19; waits for the maintainer)
- [Phase 10]: D-RG10-05 applied: skill discovery and the skill source frontmatter parse moved to domain/skill-discovery.ts and domain/skill-source-frontmatter.ts with no behavior change; bridges/skills/types.ts re-exports DiscoveredSkill (questionable decisions 10.20, 10.21; waits for the maintainer)
- [Phase 10]: D-RG10-03 and D-RG10-04 applied: a skill's hooks route after every plugin's own hooks, in start order, read with Claude Code's 35-event table; SessionStart, SubagentStart, SubagentStop, and Notification never route from a skill; each registered start has its own number (R20), and a start that registers nothing ends the earlier one (R21) (questionable decisions 10.22 to 10.27; waits for the maintainer)
- [Phase 10]: D-RG10-02 (R2) applied: removePluginConfigFromCache drops every skill share of the plugin, matched by the share's own fields, before each caller's rebuild; an untrusted project hydrate drops every project-scope skill share; marketplace remove still leaves a removed plugin's hooks routed until /reload (questionable decisions 10.28 to 10.30; waits for the maintainer)
- [Phase 10]: D-RG10-02 / R25: the hooks runtime counts plugin drops; a skill hook start takes the count before its state read, and the routing refuses a start whose count moved, ending the skill's earlier start, whatever plugin the drop named
- [Phase 10]: D-RG10-02 / R11: a skill that declares hooks its staged record does not hold registers none, ends its earlier start, and writes one debug line naming /claude:plugin reinstall or an update
- [Phase 10]: NFR-2: a skill hook start that fails registers nothing and writes one debug line naming the error class only; nothing rejects into the typed line's input handler
- [Phase 10]: D-RG10-03: the order of two hooks of one event is proven through the fold's decision (both block; the model gets the first reason in routing order), never through the run log, because the hooks of an event run at once (D-CF5-09); questionable 10.57
- [Phase 10]: D-RG10-01: the model's read of a staged SKILL.md that it may start starts the skill's hooks through the typed start's starter, after its run settings, for the next model message (R9); stagedSkillStart replaces stagedSkillSettings
- [Phase 10]: D-RG10-01 (R10, R22) and D-RG8-06: a forking skill, read or typed, and a skill with disable-model-invocation: true register no hooks; three scenarios pin it, and the typed fork's red run removes both R10 guards
- [Phase 10]: D-RG10-03: a skill hook gets the plugin root and the project directory but no CLAUDE_PLUGIN_DATA (an inherited or lane value is deleted), and a skill hook whose command or string argument names ${CLAUDE_PLUGIN_DATA} fails as an ordinary run failure with Claude Code's text before it spawns
- [Phase 10]: D-RG10-03 (D-CF5-10): a merged hook entry takes the later copy's handlerDecl and origin, so a command that the plugin's hooks and its skill both declare runs once, as the skill's hook; a shared command that names ${CLAUDE_PLUGIN_DATA} is refused once the skill has started (questionable 10.78)

## Accumulated Context

### Roadmap Evolution

None.

### Blockers/Concerns

- [runtime-gaps `01/`] Open for the maintainer: the reinstall row and
  import's install row carry no `{hook type mismatch}` (IN-01); no scenario
  pins `CLAUDE_PID` in a pi-subagents child (IN-06); threat T-01-22 (low) is
  open below the gate in `01-SECURITY.md`; D-RG1-01 to D-RG17-12 wait for
  review.

## Session Continuity

Last session: 2026-12-25T00:17:46.000Z
Stopped at: Phase 1 complete — all phases complete
Resume file: None
