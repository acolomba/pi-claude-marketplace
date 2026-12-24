---
gsd_state_version: "1.0"
milestone: scope-isolation
status: Awaiting next milestone
stopped_at: "Milestone scope-isolation closed and merged (PR #380)"
last_updated: "2026-12-24T21:19:37.770Z"
last_activity: 2026-12-24
last_activity_desc: "Recorded PR #380 for scope-isolation"
state_head: 73c7d3465f9e261bb0a76a4b6e9150dd60d92bbd
milestone_name: Scope Isolation
current_phase: null
current_phase_name: null
progress:
  total_phases: 2
  completed_phases: 2
  total_plans: 24
  completed_plans: 24
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-19 when the scope-isolation milestone closed)

**Core value:** A Pi user can install a Claude plugin and load each supported
component as a working Pi artifact.

**Current focus:** None. The scope-isolation milestone is merged (PR #380, `0951267b`).

## Current Position

Phase: Milestone scope-isolation complete
Plan: —
Status: Awaiting next milestone
Last activity: 2026-12-24 — Completed quick task 261224-s48: Raise the Pi floor to 1.11 and the pi-subagents floor to 0.91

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

- Start the next milestone with /gsd-new-milestone

## Performance Metrics

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|

## Decisions

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

## Accumulated Context

### Roadmap Evolution

None since the scope-isolation milestone.

### Blockers/Concerns

None.

## Session Continuity

Last session: 2026-12-19T14:32:28.033Z
Stopped at: Milestone scope-isolation closed and merged
Resume file: None
