---
phase: 09-idle-notification-hook
plan: 06
subsystem: hooks
tags: [hooks, notification, idle_prompt, docs, research, comparisons]
status: complete
requires:
  - phase: 09-idle-notification-hook
    provides: "09-04: the idle clock, the key filter, the delay variable, and the wiring; 09-05: the scenarios that the docs cite"
provides:
  - "`docs/research/claude-idle-notification.md`: the evidence page of the idle notification, with a `## Not verified` list"
  - "`docs/hooks-compatibility.md`: the `Notification` row (⚠), the `### Notification` section, the upgrade sentence, and the corrected counts and mismatch rows"
  - "`docs/env-vars.md`: the section `Variable that sets the idle notification delay`"
  - "The output catalog's prose, the event and parity research, and the four comparisons name `idle_prompt` and D-RG9-01 to D-RG9-04"
affects: [09-07]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - docs/research/claude-idle-notification.md
  modified:
    - docs/hooks-compatibility.md
    - docs/env-vars.md
    - docs/output-catalog.md
    - docs/research/claude-hooks-vs-pi-events.md
    - docs/research/parity-gaps/hooks.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/anthara-pi-claude.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
key-decisions:
  - "The upgrade sentence for Notification hooks names reinstall, and update to a new version, and not reset: the state generation did not change, so no generation gate asks for reset (9.38)"
  - "The handler types and the 600-second timeout of Notification stay on the evidence page, not in claude-hook-handler-types.md (9.39)"
  - "The output catalog changes prose only; the Notification note is quoted in the prose and gets no block of its own (9.40)"
  - "The other notification types are the 13 that the hooks page lists besides idle_prompt, read on 2026-12-19 (9.41)"
  - "pi-code-areas rates the Notification row Even, not ours (9.42)"
requirements-completed: []
duration: 11min (this session after a context reset; the evidence page and most of the compatibility section were written before it)
completed: 2026-12-19
actuals:
  tokens: 24400
  tasks: 3
  commits: 3
plan_head_before: eb11483bc2ff5974a66112be9abb8f6ce51d5066
plan_head_after: fcd7849980f17f4b31ecdc1e413754356a2e110e
---

# Phase 9 Plan 06: Idle Notification Docs Summary

The docs now describe the `idle_prompt` `Notification` hook as built. `docs/hooks-compatibility.md` marks `Notification` ⚠ and links a new `### Notification` section. The section says when the hook runs (60 seconds after a run ends in Pi's terminal), what cancels it (the first key, a submitted line, a new run, a session shutdown), how a background run of pi-subagents holds the clock, which modes run nothing, the input and output, the matcher rule and its `{hook matcher mismatch}` note, the handler types, the other notification types as Pi gaps, the differences from Claude Code, what was not verified, and the ten scenarios that prove it. The evidence page `docs/research/claude-idle-notification.md` holds the probe of Claude Code 2.1.348, the hooks page, and the Pi 1.9.1, pi-tui 1.9.1, and pi-subagents 0.89.2 facts. `docs/env-vars.md` describes `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS`. The output catalog's prose, the event and parity research, and the comparisons with pi-code and @anthara/pi-claude no longer say that the extension runs no `Notification` hook.

HEVT-09 stays open; `requirements.mark-complete` was not run, and REQUIREMENTS.md was not edited.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | e5adea1e | docs(hooks): describe the idle_prompt Notification hook |
| 2 | 68d36d2c | docs(hooks): note the Notification matcher and idle_prompt mapping |
| 3 | fcd78499 | docs: record idle_prompt as closed in the comparisons |

## Verification

The plan is docs only, so no scenario has a red step. Each task's `<verify>` block was run on the edited tree, and the Task 1 block was also run against two planted faults:

- Task 1 block: exit 0 on the edited tree. With a line `/home/someone/x` appended to the evidence page it exited 1 at the machine-path grep. With one citation moved from `idle-notification.feature:109` to `:110` it exited 1 and printed `stale citation features/hook/idle-notification.feature:110`. Both files were restored from a copy and compared with `cmp`, and the block passed again. The citation loop read every citation in `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md`.
- Task 1 tracer gate: after the commit the block ran again on HEAD and exited 0.
- Task 2 block: the three catalog tests (`catalog-contract`, `catalog-parser`, `catalog-wire`) passed, 82 of 82, under `scripts/isolated-pi-home.mjs`. `such as \`Notification\`` count 0 in the catalog; `does not match idle_prompt` count 1; `D-RG9-0` in both research pages. The commit's hook ran `npm run check:commit`, which passed, because the catalog is a build input.
- Task 3 block: the README no longer has the old `Setup`, `Notification`, and `InstructionsLoaded` line, pi-code-areas no longer quotes the old compat row, and all four comparison files name `D-RG9-0`.
- Before each commit, `SKIP=npm-check pre-commit run --files` on the task's files. mdformat realigned the edited tables on the first pass of each task; the second pass was clean.

The other notification types named in the docs are `permission_prompt`, `auth_success`, `auth_storage_failure`, `elicitation_dialog`, `elicitation_url_dialog`, `elicitation_complete`, `elicitation_response`, `agent_needs_input`, `agent_completed`, `quota_auto_resume_fired`, `quota_auto_resume_stale`, `quota_auto_resume_disabled`, and `plugin_notification`. The source is the matcher table of the `Notification` event on the public hooks page (`https://code.claude.com/docs/en/hooks.md`), read on 2026-12-19; only the address was sent.

## Deviations from Plan

**1. [Rule 1 - Bug] The upgrade sentence names reinstall, not reset**
- **Found during:** Task 1
- **Issue:** the plan asked for a sentence that tells a user to run `/claude:plugin reset` and then `/reload`. The branch keeps `STATE_SCHEMA_VERSION` at 4, as on main, so no generation gate asks for reset, and reset removes the plugin data unless `--keep-data` is given. The `PostModelSwitch` and subagent sections give reinstall as the remedy for the same case.
- **Fix:** the sentence says that `/claude:plugin reinstall` stages the groups that an earlier release dropped, and that `update` does it only for a new version (D-RG9-03).
- **Files modified:** docs/hooks-compatibility.md
- **Commit:** e5adea1e

**2. Two lines that the plan did not name**
- **Found during:** Task 3
- **Issue:** `docs/competitive-analysis/README.md` line 76 still said "`Notification` with `idle_prompt`: no item", and item 07 of the pi-code list in `pi-code.md` gave no status. Both would contradict the closed PC-07 row.
- **Fix:** both now say that we run `idle_prompt` since runtime-gaps (D-RG9-01 to D-RG9-04), in the form of the subagent lines next to them.
- **Commit:** fcd78499

**3. README line 178 keeps its count of projects**
- **Found during:** Task 3
- **Issue:** the plan's form says that we run `idle_prompt` from our own clock "as two other projects do". Only pi-code's timer is recorded in these docs; the second project of the old sentence bridges `Setup` from flags.
- **Fix:** the line says that we run `idle_prompt` from our own clock and keeps "Two other projects bridge parts of these events with their own timers and flags", which claims no more than before.
- **Commit:** fcd78499

## Questionable decisions

- 9.38: the upgrade sentence names reinstall and update to a new version, not reset then `/reload`, because the state generation did not change.
- 9.39: the handler types (`command`, `http`, `mcp_tool`) and the 600-second default timeout of `Notification` are on the evidence page and in the compatibility section, not in `docs/research/claude-hook-handler-types.md`, as for `PostModelSwitch` and the subagent events.
- 9.40: the output catalog changes prose only. The install and info prose quote the `Notification` note, and no block shows it; the partial-hook example now names `PermissionRequest`.
- 9.41: the list of the 13 other notification types comes from the hooks page read on 2026-12-19. The binary was not read for this list, and the page can change.
- 9.42: the pi-code-areas row for `Notification` reads Even. Our clock follows Claude Code's first-key rule and `/reload`, but pi-code's own cancel rule was read from its docs only, so no side is rated closer to upstream.
- 9.43: scenario `idle-notification.feature:27` (info names a plugin with a matching hook as available) is not cited in the section; the ten other scenarios are.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Self-Check: PASSED

- FOUND: docs/research/claude-idle-notification.md
- FOUND: e5adea1e, 68d36d2c, fcd78499 (each an ancestor of HEAD)
- `git rev-list --count eb11483b..fcd78499` = 3
