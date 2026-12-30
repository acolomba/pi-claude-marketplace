---
phase: quick-261229-8wt
plan: "01"
status: complete
plan_head_before: 5b300912bf6814277802cb4effb65b69d79329c1
actuals:
  tasks: 2
---

# Show missing required options in list and info

Installed plugins show `{requires config}` when a required option still lacks a value after defaults apply. Disabled plugins keep the reason. Search uses the same rows as list. The follow-up shows `{invalid options, requires config}` when both apply. An unreadable record or store takes precedence over both.

## Changes

- Used the resolver's existing list of missing required options. The change leaves installation, loading and reconciliation alone.
- Updated the JSON schema, output catalog, changelog and tests. A saved value clears the reason. Optional fields and defaults such as zero and false do not trigger it.

## Verification

The list and info scenarios failed before implementation because the reason was absent. All 104 focused adapter scenarios passed across runs. One scripted model setup timed out under load and passed on its own with one worker and the original timeout.

On Node 26.15.1 at `ac6d4c721`, the first merge check timed out during model setup in a child session. `TEST_CONCURRENCY=2 npm run check:merge` passed on retry with exit code 0 and 558 direct coverage records. All PR checks passed on that commit.

The follow-up scenario reproduced the missing second reason for a disabled plugin before the fix.

## Commits

- `9806a3d76` records the plan.
- `ac6d4c721` implements the reason in [PR #407](https://github.com/acolomba/pi-claude-marketplace/pull/407).

## Threat Flags

None. The existing local read path supplies the result. The new reason shows no saved values or defaults.
