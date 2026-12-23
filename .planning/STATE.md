---
gsd_state_version: "1.0"
milestone: plugin-browser-tui
milestone_name: Plugin Browser TUI
current_phase: 01
current_phase_name: Persistent Browser and First Install
status: executing
stopped_at: Phase 1 verification found CR-20 in the initial Installed summary.
last_updated: "2026-12-22T20:31:02.936926+00:00"
last_activity: 2026-12-22
last_activity_desc: Verified the review fixes and isolated the fresh browser ordering difference
state_head: 0adea56d63413f5c9a3d29112301dffa6b13561f
progress:
  total_phases: 8
  completed_phases: 0
  total_plans: 17
  completed_plans: 17
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-20 for plugin-browser-tui)

**Core value:** A Pi user can install a Claude plugin and load each supported
component as a working Pi artifact.

**Current focus:** Phase 1 — Persistent Browser and First Install

## Current Position

Phase: 01 (Persistent Browser and First Install) — EXECUTING
Plan: 17 of 17
Status: Phase 1 verification found one remaining prototype difference
Last activity: 2026-12-22 — Verified the review fixes and isolated the fresh browser ordering difference

Progress: [██████████] 100% of Phase 1, verification open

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

## Operator Next Steps

- Start `/gsd-discuss-phase 1` for Persistent Browser and First Install.
  Use the [approved design](sketches/MANIFEST.md) and [spike 029](spikes/029-plugin-browser-terminal/README.md).
- In `/gsd-plan-phase 1`, map the existing picker scenarios and terminal
  replay to the new routes. Include an empty browser, a real scoped install,
  cancellation and the return to Pi.

## Performance Metrics

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|

## Decisions

For plugin-browser-tui, see D-PBT-01 through D-PBT-03 in [PROJECT.md](PROJECT.md).
Use the approved interactions through TUI-S119, compare each interaction
with the pinned prototype and prove every branch in production Cucumber.
Phase 7 includes AAPINHERIT-01 for both the matrix and typed command.

Entries of closed milestones are in [STATE-ARCHIVE.md](STATE-ARCHIVE.md).

## Current Verification Checkpoint

The [phase report](phases/01-persistent-browser-and-first-install/01-VERIFICATION.md) confirms 31 of 33 must-haves. All 17 plans and the [review fixes](phases/01-persistent-browser-and-first-install/01-REVIEW-FIX.md) passed the combined check at `a01fe7156`. The 1,771 registered comparisons matched 16,876 transitions. Both production profiles caught all 126 injected faults, then passed cleanly.

CR-20 accounts for both misses. A new browser lists the installed names alphabetically on the marketplace page. The saved Project order and the reference both show lib before app. Reentering the same marketplace in one open browser works. The missing case needs a fresh browser with both plugins already installed. Keep the catalog sorted independently. Run the shared scenario on the pin, reproduce the difference in Pi, then check the visible order and unchanged files.

## Accumulated Context

### Roadmap Evolution

- The plugin-browser-tui milestone began on 2026-12-20 with eight phases.
- The scope-isolation milestone merged in PR #380. Its two scope checks apply to the browser.

## Session Continuity

Last session: 2026-12-22T20:31:02.936926+00:00
Stopped at: Phase 1 verification found CR-20 in the initial Installed summary.
Resume file: .planning/phases/01-persistent-browser-and-first-install/01-VERIFICATION.md
