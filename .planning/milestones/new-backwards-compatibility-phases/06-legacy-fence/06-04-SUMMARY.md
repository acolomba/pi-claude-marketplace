---
phase: 06-legacy-fence
plan: 04
subsystem: mcp
status: complete
tags: [mcp, pi-mcp-adapter, session-env, legacy-removal, cucumber-harness]
requirements: [RMV-06, RMV-08]
dependency_graph:
  requires: []
  provides:
    - "applyMcpAdapterEnv with the whole-marker check only"
    - "PiProfile.workingSubdirectory and the step that starts the profile Pi in a project subdirectory"
  affects:
    - features/support/world.ts
    - features/step_definitions/companion.steps.ts
tech-stack:
  added: []
  patterns:
    - "profile Pi starts in a one-segment subdirectory of the sandbox project; trust, harness, and built-in MCP reads keep the sandbox"
key-files:
  created: []
  modified:
    - features/support/world.ts
    - features/step_definitions/companion.steps.ts
    - features/mcp-server/configuration.feature
    - extensions/pi-claude-marketplace/shared/session-env.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/shared/session-env.test.ts
    - test/integration/adapter-expansion-conformance.test.ts
    - docs/env-vars.md
    - docs/mcp-compatibility.md
decisions:
  - "The tail check (PARTIAL_MARKER_TAIL) is removed; a working directory that only ends in the start of a pi-mcp-adapter marker is exported as CLAUDE_PROJECT_DIR, and the AVAR-03 split token stays the protection"
  - "The profile working subdirectory is created with a non-recursive mkdir and removed on release; it is refused unless it is one path segment"
metrics:
  completed: 2026-12-07
  duration: "about 1h45m"
actuals:
  tokens: 6100
  tasks: 3
  commits: 2
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: 9102faa0
---

# Phase 6 Plan 04: Remove the tail guard for unescaped entries Summary

A working directory whose name only ends in `$`, `{`, or the start of `$env`/`{env` is now exported as `CLAUDE_PROJECT_DIR` under pi-mcp-adapter (RMV-06). A new `@adapter-only` cucumber outline starts the profile Pi in such a subdirectory and checks that the server receives it. The whole-marker check (`ADAPTER_MARKER`) stays.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 | aa7a75ef | test(mcp): start pi in a project subdirectory |
| 2 | 9102faa0 | fix(mcp): export a project dir that ends in a marker start |
| 3 | none | verification only, no file changed |

Base: e676c948 (the dispatch base). HEAD already held it, so no merge was needed.

## Starting values

All gates measured on e676c948 before the first task. They match the plan's `bb0b112d` values:

| Gate | Plan HEAD | Measured |
| ---- | --------- | -------- |
| `pi runs in the project subdirectory` in companion.steps.ts | 0 | 0 |
| `workingSubdirectory` in world.ts | 0 | 0 |
| `^  Scenario` in configuration.feature | 25 | 25 |
| `PARTIAL_MARKER_TAIL` in session-env.ts | 2 | 2 |
| `written before` in session-env.ts | 2 | 2 |
| `ends in the start of one` in index.ts | 1 | 1 |
| `exported: false` in the conformance test | 1 | 1 |
| `exports the cwd` in session-env.test.ts | 0 | 0 |
| ``or the start of `$env` or `{env` `` in docs/env-vars.md | 1 | 1 |
| `The same applies if the directory name ends in` in docs/mcp-compatibility.md | 1 | 1 |

Final values: 1, 5, 26, 0, 0, 0, 0, 1, 0, 0.

## Failing without the change

Command, on the source as it was before the change, with the four tail rows added to the outline:

```
npm run test:cucumber:profile -- --profile adapter features/mcp-server/configuration.feature --name "ends in the start of a pi-mcp-adapter marker"
```

Result: 5 scenarios (1 passed, 4 failed). The control row `q` passed. Each tail row failed first at `Then the model receives these calls:`. The tool result row showed `mcp returned: echo:ping`: the stub's `STUB_TAG` was empty, because `CLAUDE_PROJECT_DIR` was not exported.

| Row (line) | Tail | Expected tool result | Tool result shown |
| ---------- | ---- | -------------------- | ----------------- |
| 482 | `$` | `mcp returned: {project dir}/p$:echo:ping` | `mcp returned: echo:ping` |
| 483 | `$en` | `mcp returned: {project dir}/p$en:echo:ping` | `mcp returned: echo:ping` |
| 484 | `{` | `mcp returned: {project dir}/p{:echo:ping` | `mcp returned: echo:ping` |
| 485 | `{env` | `mcp returned: {project dir}/p{env:echo:ping` | `mcp returned: echo:ping` |

After the change, the whole file passes under the adapter profile (27 scenarios, 342 steps) and under the builtin profile (23 scenarios; the new outline is skipped there).

## Deleted tests

None deleted. Converted cases:

- `test/shared/session-env.test.ts`: the eight tail cwds (`/work/p$`, `/work/p$e`, `/work/p$en`, `/work/p$env`, `/work/p{`, `/work/p{e`, `/work/p{en`, `/work/p{env`) left the loop "AVAR-01: does not export the cwd ${cwd}, removes the previous project and still sets the reserved variable". That loop keeps `/work/$env:HOME` and `/work/{env:SECRET}`. The eight tails are now the loop "AVAR-01 / AVAR-03: exports the cwd ${cwd}, which ends in the start of a marker". It checks that the call returns `true`, that `CLAUDE_PROJECT_DIR` is the cwd (it replaces a previous `/work/previous`), and that the reserved variable is `""`.
- `test/integration/adapter-expansion-conformance.test.ts`: "AVAR-05: a cwd tail that plugin text after ${CLAUDE_PROJECT_DIR} completes into a marker leaks no credential" is now "AVAR-03 / AVAR-05: a cwd tail that plugin text after ${CLAUDE_PROJECT_DIR} could complete into a marker is exported and leaks no credential". Each expected run is now `{ cwd, exported: true, output: `${cwd}${completion}ANTHROPIC_API_KEY}` }`. The real pi-mcp-adapter 7.0.1 output matched that literal for all eight tails. No output held `sentinel-ANTHROPIC_API_KEY`.

## Deviations from Plan

### Judgement calls

1. **docs/mcp-compatibility.md sentence order.** The plan put the new "ends in" sentence where the removed sentences were, and changed "In both cases" to "In that case". Then "In that case" would have followed the sentence about the directory that *is* exported, so it would have pointed at the wrong case. I kept "In that case ... A debug-log line records the skip." right after the whole-marker sentence and moved the new sentence to the end of the paragraph. The wording follows the plan.
2. **Interface comment in the conformance test.** The `PartialTriggerCwd` doc said "the plugin text that completes it into a marker". It now says "the plugin text that, unsplit, would complete it into a marker", to match the new expectation.
3. **Separator check in the harness.** `createWorkingSubdirectory` refuses a name that holds `/` or `\`, as well as `""`, `.` and `..`. A backslash is a valid POSIX name character, but refusing it keeps the rule the same on every platform.
4. **Release removal is recursive.** The subdirectory's release uses `rm(..., { recursive: true, force: true })`, because Pi may write under its working directory. Releases run in reverse, so the directory is removed after the profile Pi stops.
5. **Commit message files** went in the session scratchpad, not `$(git rev-parse --git-dir)`. The worktree isolation guard refused writes to the shared `.git/worktrees/...` path.

### Auto-fixed Issues

None.

## Verification

- Task 1 verify: typecheck, lint (the changed files), check:features, and the configuration.feature runs under both profiles all passed (adapter 23 scenarios including the control row, builtin 23).
- Task 2 verify: session-env unit tests (43 pass), direct coverage of `shared/session-env.ts` (exit 0, 100%), the conformance file (80 pass), typecheck, lint, `npx fallow dead-code --fail-on-issues`, `npx fallow dupes --fail-on-issues`, check:features, and both profiles of the file all passed.
- Task 2 commit hook: the first attempt failed only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs". It passed alone (44/44). The retry committed.
- Task 3 `npm run check`: see the next section.

### `npm run check` under load

The full run at 9102faa0 failed only in `test:integration`, which ran 226 of 227 passing. The one failure was `test/integration/subagent-hook-ownership.test.ts`, "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's": `set_model did not finish within 30000 ms`. The load average was 55 to 100 on 28 CPUs while the sibling executors ran. That file imports only `features/lib/*` helpers, and this plan changed none of them. A run of the file alone during the same load also timed out. Once the load fell to about 24, it passed alone (1/1).

All `check:static` stages and `test:unpaired` passed in that run. I ran the stages it did not reach by hand:

- `test:coverage:direct:all`: exit 0 (402 records merged).
- `test:cucumber`, adapter profile: 2573 of 2576 passed. All three failures were start or hook-start timeouts under load: `features/mcp-server/invocation.feature:165` (the companion start passed 90 s), `features/marketplace/credentials.feature:280` (a background update's second 401 request was not yet recorded), and `features/hook/async.feature:508` (the hook logged no start within 20 s). A retry of the three at the high load timed out at the Pi start. Once the load had dropped, they passed (3/3, 44 steps).
- `test:cucumber`, builtin profile (`--parallel 4`, to add less load): 249 of 249 passed.

No full re-run of `npm run check` was made after those by-hand passes.

## Orphans

None. `npx fallow dead-code --fail-on-issues` passed after the removal. `PARTIAL_MARKER_TAIL` had no other reader.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-04 is mitigated as planned: the conformance test runs each of the eight tails through the real adapter, and no output holds the credential.
