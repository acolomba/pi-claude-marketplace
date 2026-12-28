---
gsd_state_version: "1.0"
milestone: plugin-options
milestone_name: Plugin Options
current_phase: 5
current_phase_name: Secrets in MCP Servers
status: executing
stopped_at: "Phase 5 verified 10/11: waits for the maintainer on success criterion 4; Phase 6 is planned"
last_updated: "2026-12-28T09:13:07.131Z"
last_activity: 2026-12-27
last_activity_desc: Phase 5 execution started
state_head: d49bf1cbd5e2dca849a1fc49c6296a41a091d8f1
progress:
  total_phases: 6
  completed_phases: 4
  total_plans: 48
  completed_plans: 46
  percent: 67
---

# Project State

## Project Reference

See: `.planning/PROJECT.md` (updated 2026-12-26 at the start of milestone plugin-options)

**Core value:** A Pi user can install a Claude plugin and load each supported
component as a working Pi artifact.

**Current focus:** Phase 5: Secrets in MCP Servers

## Current Position

Phase: 5 (Secrets in MCP Servers) — EXECUTING
Plan: 1 of 13
Status: Executing Phase 5
Last activity: 2026-12-27 — Phase 5 execution started

Progress: [███████░░░] 67%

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
| 77 | Publish a prebuilt bundle so Pi starts faster (PR #393, outside GSD; D-BND-01, D-BND-02) | 2026-12-25 | 744f1c72 | — | — |
| 78 | Suggest skill aliases before the user types a colon (PR #392, outside GSD; D-ALM-01) | 2026-12-25 | 18371541 | — | — |
| 79 | Run a complete plugin command as typed on Enter (PR #394, outside GSD; D-CMR-01) | 2026-12-25 | 79954da0 | — | — |

## Operator Next Steps

- Review the decision rows of runtime-gaps and foreground-child-hooks that
  still say "pending the maintainer's review" or "the maintainer has not
  confirmed it". The merge of PR #391 did not change their status.
- Check the published package at the next release (BACKLOG PKGWIN-01).
- Review the roadmap of plugin-options, then run `/gsd-discuss-phase 1`.

## Performance Metrics

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|

## Decisions

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md). The
rows of plugin-options are in `.planning/PROJECT.md` under Key Decisions:

- D-PO-01: option values live in the user scope only.
- D-PO-02: under pi-mcp-adapter, a server that names a sensitive option is
  registered in memory. A spike must prove the event first.
- D-PO-04: amends D-PO-02. A secret in `env` or `headers` goes through a
  command in the entry, and only `args` and `url` need the registration in
  memory.
- D-PO-03: a plugin with an unset required option installs without
  `--partial`.

## Accumulated Context

### Roadmap Evolution

- 2026-12-26: roadmap of plugin-options created, 6 phases from 32
  requirements.

### Blockers/Concerns

- [runtime-gaps `01/`] Open for the maintainer: the reinstall row and
  import's install row carry no `{hook type mismatch}` (IN-01); no scenario
  pins `CLAUDE_PID` in a pi-subagents child (IN-06); threat T-01-22 (low) is
  open below the gate in `01-SECURITY.md`; the rows of D-RG1-01 to
  D-RG17-12 and D-FCH-01 to D-FCH-05 that PROJECT.md does not mark as
  confirmed wait for review.
- [plugin-options `04/`] Checked on 2026-12-26 (spike 029): Pi 1.11.0 writes no
  typed command line to disk in any mode, so OPTCMD-06 accepts typed secrets.
  No message of the extension may repeat a typed value.
- [plugin-options `05/`] The spike of the adapter's event is done (spike 030).
  The maintainer chose both routes on 2026-12-26 (D-PO-04).

## Session Continuity

Last session: 2026-12-28T09:13:01.580Z
Stopped at: Phase 5 verified 10/11: waits for the maintainer on success criterion 4; Phase 6 is planned
Resume file: None
