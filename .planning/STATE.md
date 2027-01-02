---
gsd_state_version: "1.0"
milestone: parity-ledger
milestone_name: Claude Code Parity Ledger
current_phase: 12
current_phase_name: Skill Text and Its Shell Commands
status: ready_to_plan
stopped_at: Phase 10 verified. Phase 12 is next on the shared roadmap.
last_updated: "2027-01-02T00:57:14Z"
last_activity: 2027-01-01
last_activity_desc: "Phase 10 review complete. Empty watch lists retain dynamic paths under D-CPL10-05."
state_head: 0d79e3ff0156c7b5ccd100b425cc948b04bdc387
progress:
  total_phases: 24
  completed_phases: 17
  total_plans: 113
  completed_plans: 113
  percent: 71
---

# Project State

## Parallel Phase 12 checkpoint

On features/gaps16, fdc5b5fa passed the full check. The subsequent command and ultrathink changes at bc2fd73d passed check:merge and 130 focused scenarios. The maintainer retained native routing and compaction under D-CPL12-03 and D-CPL12-04. All five requirements remain open. Resume from 12-VERIFICATION.md after Phase 10 lands here.

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-12-26 with the decisions of PRs #392 to #394)

**Core value:** A Pi user can install a Claude plugin and load each supported
component as a working Pi artifact.

**Current focus:** Phase 10 verified and reviewed. Phase 12 is next on the shared roadmap.

## Current Position

Phase: 12 — Skill Text and Its Shell Commands
Plan: Not started
Status: Ready to plan
Last activity: 2027-01-01 -- Full check passed on features/gaps15.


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
- **Do not zero the `progress:` block between milestones.** It holds the
  numbers of the last closed milestone, but 0 routes worse:
  `smart-entry` tests `total_phases <= 0` first and recommends
  `/gsd-discuss-phase` for a phase that does not exist. Measured both ways.

## Deferred Verification

| Phase | State | Resume |
|-------|-------|--------|
| 21 | verification_deferred_gaps | $gsd-plan-phase 21 --gaps |

## Known Risk Worth Revisiting

`IN-03` from the refine-unit-tests `09/` code review. **NFR-10 path containment now rests on an
injected collaborator honoring a prose-only contract that nothing type-enforces.**
`IN-01` and `IN-04` are also open by choice but carry no comparable risk.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first. Rows of
earlier milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Category       | Item                                                                                                                                                                                          | Status          | Deferred At          | Milestone |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------- | --------- |
| debug_sessions | pi-startup-latency | investigating | 2026-12-31 | plugin-browser-tui |
| verification_override | Phase 01 (identical scope roots): `human_needed`; letter case on macOS or Windows not tested; also predates `7583380a` | acknowledged | 2026-12-19 | scope-isolation |
| verification_override | Phase 02 (shared workflow directories): `human_needed`; hard-link refusal on Android or AFS and letter case on macOS or Windows not tested; also predates `7583380a` | acknowledged | 2026-12-19 | scope-isolation |

## Quick Tasks Completed

Earlier quick tasks are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| # | Description | Date | Commit | Status | Directory |
| --- | --- | --- | --- | --- | --- |
| 261224-o6l | Shard the slow CI jobs | 2026-12-24 | 82b45e44 | — | [261224-o6l-shard-the-slow-ci-jobs](./quick/261224-o6l-shard-the-slow-ci-jobs/) |
| 261224-s48 | Raise the Pi floor to 1.11 and the pi-subagents floor to 0.91 | 2026-12-24 | 73c7d346 | — | [261224-s48-raise-the-pi-floor-to-1-11-and-the-pi-su](./quick/261224-s48-raise-the-pi-floor-to-1-11-and-the-pi-su/) |
| 77 | Publish a prebuilt bundle so Pi starts faster (PR #393, outside GSD; D-BND-01, D-BND-02) | 2026-12-25 | 744f1c72 | — | — |
| 78 | Suggest skill aliases before the user types a colon (PR #392, outside GSD; D-ALM-01) | 2026-12-25 | 18371541 | — | — |
| 79 | Run a complete plugin command as typed on Enter (PR #394, outside GSD; D-CMR-01) | 2026-12-25 | 79954da0 | — | — |
| 261229-8wt | Flag missing required plugin options in list and info (#407) | 2026-12-29 | ac6d4c721 | complete | [261229-8wt-show-requires-config-on-list-and-info-fo](./quick/261229-8wt-show-requires-config-on-list-and-info-fo/) |
| 80 | Restore the English and Spanish project README files in PR #408 | 2026-12-30 | b893de70e | — | — |
| 81 | Track partial results at agent turn limits in AGTTURNS-01 | 2026-12-30 | 4d57e19f6 | — | — |
| 82 | Track native agent identity in AGTIDENT-01 and trim preload guidance | 2026-12-30 | be87e98a8 | — | — |
| 83 | Record why invalid command hook notices omit the payload (D-CPL7-04) | 2026-12-31 | 47f7f73be | — | — |
| 84 | Record first-line async hook lifetime and late answers (ASYNCTIMEOUT-01) | 2026-12-31 | f7b9c4792 | — | — |
| 85 | Wait for the approved plugin install before retrying the dependent plugin | 2026-12-31 | c58d20a0f | — | — |
| 261231-cx6 | Remove the extension agent flag | 2026-12-31 | f6252378f | complete | [261231-cx6-remove-the-extension-agent-flag](./quick/261231-cx6-remove-the-extension-agent-flag/) |
| 261231-jm0 | Keep plugin agents as subagents only | 2026-12-31 | 431cb265b | complete | [261231-jm0-keep-plugin-agents-as-subagents-only](./quick/261231-jm0-keep-plugin-agents-as-subagents-only/) |
| 270101-9jj | Read complete agent activity records while a hook check waits | 2027-01-01 | 4f5a731ee | complete | [270101-9jj-read-complete-agent-activity-records-whi](./quick/270101-9jj-read-complete-agent-activity-records-whi/) |
| 270101-cqk | Extend copyright notices through 2027 | 2027-01-01 | 4618cbb1e | complete | [270101-cqk-extend-copyright-notices-through-2027](./quick/270101-cqk-extend-copyright-notices-through-2027/) |

## Operator Next Steps

- Continue the [Pi startup investigation](debug/pi-startup-latency.md) on the next affected host.

- Review the decision rows of runtime-gaps and foreground-child-hooks that
  still say "pending the maintainer's review" or "the maintainer has not
  confirmed it". The merge of PR #391 did not change their status.
- Check the published package at the next release (BACKLOG PKGWIN-01).
- Before the first pull request of parity-ledger, review the questionable
  decisions of Phases 1 to 4. They are in the untracked file
  `tmp/parity-ledger-questionable-decisions.md` of the session that ran them,
  and each one also stands in the CONTEXT.md of its phase.

## Performance Metrics

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|

## Decisions

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

## Accumulated Context

### Roadmap Evolution

- The [Plugin Browser TUI milestone](milestones/plugin-browser-tui-MILESTONE-AUDIT.md) closed on 2026-12-31 with all 55 requirements verified. [PR #413](https://github.com/acolomba/pi-claude-marketplace/pull/413) carries the browser and its archive.

- 2026-12-26: the roadmap of parity-ledger has 24 phases and maps 103 of 103
  requirements. Phases 1 to 3 build the ledger, Phase 4 fixes the model
  names, Phases 5 to 23 close the gaps, and Phase 24 closes the milestone.

### Blockers/Concerns

- [parity-ledger] The gate accepts an `open` row only while its requirement
  stands in the active REQUIREMENTS.md, so no other milestone starts before
  this one closes.
- [runtime-gaps `01/`] Open for the maintainer: the reinstall row and
  import's install row carry no `{hook type mismatch}` (IN-01); no scenario
  pins `CLAUDE_PID` in a pi-subagents child (IN-06); threat T-01-22 (low) is
  open below the gate in `01-SECURITY.md`; the rows of D-RG1-01 to
  D-RG17-12 and D-FCH-01 to D-FCH-05 that PROJECT.md does not mark as
  confirmed wait for review.

## Session Continuity

Last session: 2027-01-02T00:06:20Z
Stopped at: Phase 10 verified. Phase 12 is next on the shared roadmap.
Resume file: None
