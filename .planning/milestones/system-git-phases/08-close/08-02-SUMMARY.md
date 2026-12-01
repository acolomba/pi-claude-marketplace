---
phase: 08-close
plan: 02
subsystem: testing
tags: [system-git, close, sg-cls-01, comments, test-titles, network-trap]
plan_base: 1d3cbd8bfe3f3a1f82e2bc77bed4469b01424d33
plan_head_before: 1d3cbd8bfe3f3a1f82e2bc77bed4469b01424d33
plan_head_after: c7ca752013a6b82c3eb6e5eb56e79fb85af92e8b

requires:
  - phase: 03-system-git-transport-and-clone-shape
    provides: the system-git transport that these comments now describe, and the carry-over of the stale trap comments
provides:
  - eight test files whose comments and titles describe the system-git transport, not the deleted in-process one
affects: [08-close]

actuals:
  tokens: 3500
  tasks: 3
  commits: 3 # measured before this SUMMARY commit: git rev-list --count PLAN_BASE..HEAD

tech-stack:
  added: []
  patterns:
    - "A network trap comment names `https.request` as Node's in-process HTTPS client and says git runs as a child process that `platform/git-process.ts` starts"

key-files:
  created: []
  modified:
    - test/edge/handlers/marketplace/info.test.ts
    - test/index.test.ts
    - test/edge/completions/data.test.ts
    - test/edge/completions/provider.test.ts
    - test/edge/handlers/marketplace/list.test.ts
    - test/edge/handlers/marketplace/remove.test.ts
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/marketplace/add.test.ts

key-decisions:
  - "Comments and titles only: no trap, assertion, fixture, double, or import changed (D-CLS-03)"

requirements-completed: [SG-CLS-01]

duration: 25min
completed: 2026-11-30
status: complete
---

# Phase 8 Plan 02: Marketplace-side trap comments and titles Summary

**Six edge-test network trap comments, two marketplace update titles, and two marketplace add titles now describe the system-git transport, with no code line changed.**

## Performance

- **Duration:** 25 min
- **Started:** 2026-11-30T10:20:00Z
- **Completed:** 2026-11-30T10:45:00Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments

- The six edge tests (`info`, `list`, `remove`, `data`, `provider`, and `test/index.test.ts`) call `https.request` Node's in-process HTTPS client, in both the file header and the `installNetworkTrap` JSDoc. Each says git runs as a child process that `platform/git-process.ts` starts (D-SG-01), which the trap does not see. The `info` header no longer lists the deleted library among the clients its import closure lacks.
- `remove.test.ts` and `test/index.test.ts` keep the fact that the git operations sit in the import graph, and add that git runs in a child process. `remove.test.ts` also says a path source runs no git.
- The two CR-05 / MU-5 titles of `update.test.ts` name the freshness `ls-remote` and the re-clone that fail before the swap. The comments name `onReplaced`, the `refreshGitSource` callback that sets `cloneAdvanced` once the new clone is the live checkout (MU-5), and the D-PL10-17 comment says `onRefresh` runs before the swap.
- The two D-76-08 titles of `add.test.ts` describe the `https-auth` clone failure of git that the case throws, with no credential (401) and with a refused credential (403).

## Task Commits

1. **Task 1: info test trap comments (tracer)** - `ff823eb` (test)
2. **Task 2: entry, completion, list, and remove trap comments** - `ca1f905` (test)
3. **Task 3: update and add titles and comments** - `c7ca752` (test)

**Plan metadata:** the SUMMARY commit that follows these three.

## Files Created/Modified

- `test/edge/handlers/marketplace/info.test.ts` - header and JSDoc of the trap
- `test/index.test.ts` - header and JSDoc of the trap
- `test/edge/completions/data.test.ts` - header and JSDoc of the trap
- `test/edge/completions/provider.test.ts` - header and JSDoc of the trap
- `test/edge/handlers/marketplace/list.test.ts` - header and JSDoc of the trap
- `test/edge/handlers/marketplace/remove.test.ts` - header and JSDoc of the trap
- `test/orchestrators/marketplace/update.test.ts` - two titles and four comments
- `test/orchestrators/marketplace/add.test.ts` - two titles

## Decisions Made

None - followed plan as specified.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Two more stale comments in `update.test.ts`**
- **Found during:** Task 3
- **Issue:** The comment at the top of the first CR-05 / MU-5 case ("DNS / network-unreachable on fetch") and the assertion comment below it ("pre-fetch throw", "fetch-throw cause") still described the deleted fetch step, in the same two cases whose titles the plan names.
- **Fix:** Reworded both to name the `ls-remote`, the re-clone, and the swap. Comment-only.
- **Files modified:** `test/orchestrators/marketplace/update.test.ts`
- **Verification:** the comment-only diff gate reports 0 code lines; the file passes.
- **Committed in:** `c7ca752`

**2. [Note] The second D-76-08 title is longer than before**
- The plan asks for titles "no longer than now" so the formatter does not wrap them. The first title is shorter. The second ("... failing https-auth with a refused credential also renders ...") is 15 characters longer than its old form. `prettier --check` passes, so nothing wraps. No change made.

---

**Total deviations:** 1 auto-fixed (1 comment-only), 1 note.
**Impact on plan:** None on behavior; the comment-only gate shows 0 changed code lines.

## Verification

All commands run from the worktree. `PLAN_BASE=1d3cbd8bfe3f3a1f82e2bc77bed4469b01424d33`.

| Check | Result |
| ----- | ------ |
| STALE pattern (`rg -U -i`) over the six edge files | 0 matches (HEAD base: 12) |
| `grep -ci isomorphic` in `info.test.ts` | 0 (base: 1) |
| `grep -c 'git-process.ts'` in `info.test.ts` | 2 (base: 1) |
| `gitOps.fetch`, `onFetchSucceeded` in `update.test.ts` | 0, 0 (base: 2, 2) |
| `onReplaced` in `update.test.ts` | 2 (base: 0) |
| `throwing an HttpError`, `url clone HttpError` in `add.test.ts` | 0 (base: 2) |
| `^test("D-76-08: .*https-auth` in `add.test.ts` | 2 (base: 0) |
| Changed lines that are not comment lines or one-line test titles, over all eight files | 0 |
| Added lines matching `no longer`, `used to`, `former` | 0 |
| `node --test` over the eight files (isolated Pi home, `GIT_CONFIG_*` unset) | 23 + 262 + 421 tests, 0 fail |
| `prettier --check`, `eslint --max-warnings 0` over the eight files | clean |
| Commit hook (`pre-commit` including `npm run check:commit`), three commits | passed first try |

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Follow-ups for the maintainer

Every one of the six `https.request` traps sees no git child process, because git runs through `NODE_GIT_PROCESS` in `platform/git-process.ts`, not through Node's HTTPS client. Each comment now says so. Making a trap also catch git child processes is not part of this plan. `test/edge/register.test.ts` is the example: its trap also replaces `NODE_GIT_PROCESS.run`.

| File | Git in the import graph | Trap sees a git child process |
| ---- | ----------------------- | ----------------------------- |
| `test/edge/handlers/marketplace/info.test.ts` | no | no |
| `test/edge/handlers/marketplace/list.test.ts` | no | no |
| `test/edge/handlers/marketplace/remove.test.ts` | yes, through `orchestrators/marketplace/shared.ts`; fixtures are path sources and run no git | no |
| `test/edge/completions/data.test.ts` | no | no |
| `test/edge/completions/provider.test.ts` | no | no |
| `test/index.test.ts` | yes, through the factory; no case dispatches a subcommand handler | no |

`remove.test.ts` and `test/index.test.ts` are the two worth upgrading first, since git operations are reachable from their import graphs.

## Orchestrator actions

None. The plan names no `gsd-tools windows append`, and no stub, skipped test, or unrun verify came up.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Next Phase Readiness

Plan 08-03 uses the same replacement vocabulary. Nothing here blocks it.

## Self-Check: PASSED

- All eight files exist and carry the edits above.
- Commits `ff823eb`, `ca1f905`, `c7ca752` are ancestors of HEAD.

---
*Phase: 08-close*
*Completed: 2026-11-30*
