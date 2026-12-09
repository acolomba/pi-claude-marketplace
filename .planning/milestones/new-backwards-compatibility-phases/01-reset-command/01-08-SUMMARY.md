---
phase: 01-reset-command
plan: 08
subsystem: features
status: complete
tags: [reset, cucumber, state-lock, recovery, convergence]
requires:
  - sweepScope, its lock, refusals, and state.json-last order (plan 01-03)
  - createResetScopes, the per-scope orchestration (plan 01-04)
  - /claude:plugin reset and the config byte steps (plan 01-05)
provides:
  - the two reset scenarios of features/plugin/state-lock.feature (RST-08)
  - features/plugin/reset-recovery.feature, nine scenarios (RST-07, RST-08, D-NBC-05)
affects:
  - phase verification of RST-07 and RST-08
tech-stack:
  added: []
  patterns:
    - scope files remembered after the lock is taken, so the held lock is part of the compared tree
key-files:
  created:
    - features/plugin/reset-recovery.feature
  modified:
    - features/plugin/state-lock.feature
decisions:
  - "A rebuild install that cannot read a skill file reports `permission denied`, as apply already does for the same EACCES (apply.feature, the held-down move scenario); the plan's guessed `unreadable` is not what the shared apply code reports, and the scenario pins the real reason."
  - "The cross-scope scenario also remembers and compares the user scope's config bytes, so the scope that does reset is shown to keep both configs too."
metrics:
  duration: ~35 min
  completed: 2026-12-06
actuals:
  tokens: 5300
  tasks: 3
  commits: 3
plan_head_before: bbb6228d74bcd026f1dabcc5b744f6d82a6299ef
plan_head_after: a8379901
---

# Phase 01 Plan 08: Reset Refusals and Recovery Summary

Eleven cucumber scenarios prove that a reset fails safely and that the next run converges: a held lock and each D-NBC-05 refusal leave the whole scope byte for byte, a failure partway keeps both configs, and the next reset (or an apply after a rebuild failure) completes the scope.

## Scenarios

`features/plugin/state-lock.feature` (untagged, adapter profile):

| Scenario | Requirement whose loss fails it |
|----------|----------------------------------|
| Resetting the project scope while another process holds its state lock fails as lock held | RST-08: the sweep takes the lock before it reads or removes anything |
| Resetting the user scope while another process holds its state lock fails as lock held | RST-08, in the user scope |

`features/plugin/reset-recovery.feature` (`Feature: Plugin reset recovery`, Background: dir marketplace `fixtures` offering `demo` and `alpha` at 1.0.0):

| Tag | Scenario | Requirement whose loss fails it |
|-----|----------|----------------------------------|
| (none) | Reset refuses a scope whose installation record this release cannot read, and changes nothing | D-NBC-05: unreadable `state.json` refuses before any removal |
| `@mcp` | Reset refuses a scope whose mcp-adapter.json does not parse, and changes nothing | D-NBC-05: MCP markers validated before the first write |
| (none) | Reset refuses a scope whose state records plugins while its base config is missing, and changes nothing | D-NBC-05: missing base config refuses, and no config is written |
| (none) | Apply after a reset refused for a missing config lets the next reset complete | D-NBC-05: the refusal's remedy works |
| (none) | A reset that cannot clear the extension folder fails, keeps both configs, and the next reset completes | RST-07 and D-NBC-05: a stopped sweep runs no rebuild, keeps the configs, and `state.json` goes last so the next sweep runs again |
| (none) | A reset whose rebuild cannot install a plugin keeps both configs as they were | RST-07: a rebuild failure never writes a config |
| (none) | The next reset installs a plugin that a failed reset could not install | RST-07: convergence by reset |
| (none) | Apply installs a plugin that a failed reset could not install | RST-07: the failed rebuild leaves no record, so apply's plan installs the declared plugin |
| (none) | A reset whose project scope is locked still resets the user scope | RST-07 and the per-scope policy: a failed scope never stops the next |

## Refusal row causes (exact text)

| Refusal | Row (marketplace and plugin) | Reason | Cause chain |
|---------|------------------------------|--------|-------------|
| held lock, project | `state.json@state.json` | `lock held` | `Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes.` |
| held lock, user | `state.json@state.json` | `lock held` | `Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.` |
| newer `state.json` | `state.json@state.json` | `unreadable` | `state.json at state.json has an unsupported schema version` |
| broken `mcp-adapter.json` | `mcp-adapter.json@mcp-adapter.json` | `unreadable` | `MCP config mcp-adapter.json is not valid JSONC; it was left unchanged.` |
| missing base config | `claude-plugins.json@claude-plugins.json` | `not found` | `claude-plugins.json is missing while state.json holds records; run /claude:plugin apply, which writes it from the records, then run /claude:plugin reset again` |
| removal stopped (read-only `sources/`) | `sources@sources` | `permission denied` | `EACCES: permission denied, rmdir 'tools'` |

No cause shows an absolute path. Each refused result is `reconcile-applied-cascade`, severity `error`, summary `Some operations have failed.`, tally label `Reset`, tally failures 2 (the marketplace row and the plugin row of the one block). The `@mcp` refusal reports the same row under the adapter and builtin profiles.

The removal cause comes from Node's `rm`. Its wording, path included, was read back under Node 26.14.0 and the system Node 22.22.2 and is the same, so the literal text holds on CI's Node 24 too.

## Missing-config remedy

It works as written. After the refused reset, `/claude:plugin apply --scope project` succeeds, because its read pass writes `claude-plugins.json` from the records (MIG-01). The next reset then reports `fixtures` added and `demo` installed, severity `info`, and the record holds `demo@fixtures` 1.0.0 enabled.

## Verification

- `npm run test:cucumber:profile -- --profile adapter features/plugin/state-lock.feature features/plugin/reset-recovery.feature`: 20 scenarios passed (state-lock plus the four refusal scenarios, after Task 2).
- `npm run test:cucumber:profile -- --profile adapter features/plugin/reset-recovery.feature`: 9 scenarios passed (after Task 3).
- `npm run test:cucumber:profile -- --profile builtin features/plugin/reset-recovery.feature`: 1 scenario (the `@mcp` one) passed.
- `npm run check:features` exits 0.
- The commit hook ran for each of the three commits.
- `npm run check` was not run: it is the post-merge gate of wave 3 on the combined tree.

No scenario timed out, so none needed a rerun alone.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Plan expectation] The rebuild failure reason is `permission denied`, not `unreadable`**
- **Found during:** Task 3
- **Issue:** The plan expected `demo` failed `unreadable`. The rebuild installs through apply's code, and apply already reports an EACCES copy failure as `permission denied` (`features/plugin/apply.feature`, "Apply keeps a held-down plugin and the held-down plugin above it disabled while the move they wait on fails").
- **Fix:** The scenario pins `permission denied`. The behavior the plan protects holds: the reset fails, the project scope has no installed plugins, and the config bytes are unchanged.
- **Files modified:** features/plugin/reset-recovery.feature
- **Commit:** a8379901

**2. [Rule 2 - Coverage] The cross-scope scenario also checks the user scope's config bytes**
- **Found during:** Task 3
- **Issue:** The plan checks the project scope's files and the user record, but not that the user scope's reset kept its configs.
- **Fix:** The scenario remembers the user scope's config bytes before the reset and compares them after.
- **Commit:** a8379901

**3. [Process] Commit message transport**
- The worktree guard refused commands that name the git directory, so each message was written to the session scratchpad (`plan-01-08/reset-01-08.msg`) and passed with `git commit -F <file> -- <paths>`. The plan-base ledger was not written to the git directory; the base is the dispatch base `bbb6228d`.

### Notes

- The Background publishes `fixtures`, which the url-source removal scenario does not use. The plan prescribes this Background, and the removal case needs a url checkout that a dir marketplace does not have.
- The row order in the cross-scope result is the user scope's rows first, then the project scope's refusal row, as the run reports them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/plugin/reset-recovery.feature
- FOUND: features/plugin/state-lock.feature (both reset scenarios)
- FOUND: 8a9faf2a, acd04bc4, a8379901 (ancestors of HEAD)
