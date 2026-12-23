---
quick_id: 261202-egk
phase: quick-261202-egk
plan: 01
subsystem: features/lib (cucumber harness), test
tags: [macos, darwin, harness, NFR-6]
status: complete
requires: []
provides:
  - "`npm run check` exits 0 on macOS"
  - "features/lib/process-table.ts: `ps` reads for a system with no `/proc`"
affects:
  - the cucumber harness, the unit tests, and the integration tests
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - features/lib/process-table.ts
  modified:
    - features/lib/subagent-hook-session.ts
    - features/lib/real-subagent-child.ts
    - features/lib/pi-rpc.ts
    - features/lib/pi-tui.ts
    - features/lib/pi-tui-pty.py
    - features/lib/mcp-implementation.ts
    - features/support/world.ts
    - features/support/pi-process.ts
    - features/step_definitions/hook/session.steps.ts
    - features/step_definitions/plugin/picker.steps.ts
    - features/hook/async.feature
    - features/plugin/browse.feature
    - test/integration/subagent-hook-ownership.test.ts
    - test/architecture/hermetic-git-environment.test.ts
    - test/bridges/hooks/dispatch-exec.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - test/bridges/commands/stage.test.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/platform/git-test-repository.ts
    - .agents/skills/cucumber/rules/features.md
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
    - CHANGELOG.md
decisions: []
metrics:
  completed: 2026-12-02
actuals:
  tasks: 5
  commits: 1
plan_head_before: 87c4f0a3c
plan_head_after: e82d39e97
---

# Quick Task 261202-egk: Make npm run check pass on macOS Summary

`npm run check` now exits 0 on macOS. No file under `extensions/` changed: every macOS failure at `main` `87c4f0a3c` was a test or harness assumption about Linux, and no failure showed a product bug on macOS. The Linux branch of each changed read is the code that ran before.

Machine: Darwin 27.2.0, Node v26.14.0 (the only Node on this machine; CI runs Node 24).

## What failed, and what changed

| Failure | Cause | Change |
| ------- | ----- | ------ |
| `/proc` reads in `features/lib/subagent-hook-session.ts` and `real-subagent-child.ts` | macOS has no `/proc`, and `ps -E` hides the environment of a system binary such as `/bin/sh` | New `features/lib/process-table.ts`. Off Linux a hook's dispatch comes from the journal row of the script's process group, and a fixture process is one whose shown environment or command line names the fixture home |
| Seven scenarios of `features/hook/async.feature`, and `test/integration/subagent-hook-ownership.test.ts` | They state the orphan stop, which the product has only on Linux (D-62-05, D-BG-207; `docs/hooks-compatibility.md` says so) | A first `Given pi runs on linux, where a load stops the hook processes of an earlier load` returns `"skipped"` off Linux; the integration case has a `skip` reason |
| `test/bridges/hooks/dispatch-exec.test.ts` | macOS adds `__CF_USER_TEXT_ENCODING` to a process that has none | The case keeps the runner's own value in its allowlist |
| Direct coverage of `bridges/hooks/async-rewake/registry.ts` | Three groups of child-journal cases read the real platform | They inject every probe, so they now pin the platform to Linux |
| `test/bridges/commands/stage.test.ts` | The fallback description is the first body line cut at 100 characters, and the line held the temp path | The line names no path |
| `features/plugin/browse.feature` (D-BG-1201) | The picker cuts a row at the terminal edge, and the macOS temp path is longer | New `When ... in pi's terminal, {int} columns wide`; the scenario uses 240 columns. The default stays 120, which another scenario's cut rows need |
| `features/mcp-server/configuration.feature` and `options.feature` (remote server with no `Authorization` header) | Not flakes. pi-mcp-adapter 7.0.1 reads OAuth credentials from the OS keyring, and under the sandbox `HOME` macOS has no default keychain | On darwin a profile Pi that loads the adapter gets `PI_MCP_ADAPTER_TEST_AUTH_STORE=memory`, the adapter's own test store |
| `test/orchestrators/plugin/clone-cache.test.ts` (SG-MIG-01) and `test/platform/git.test.ts` (D-SG-11) | macOS git writes `core.precomposeunicode` into a new repository's config | The fixture clone, and `initGitTestCheckout`, pass `-c core.precomposeunicode=true`, so git writes no such key |
| `test/orchestrators/plugin/uninstall.test.ts` (PRUNECFG-01) | The macOS temp directory is a symbolic link (`/var` to `/private/var`) | The case resolves its directory with `realpath` |
| `features/agent/frontmatter.feature` ("Explicit background and MCP grants keep a child in the background"), about one run in three | On darwin pi-subagents 0.88.0 uses no file watcher (`shouldUseNativeFsWatch`) and reads background results every 3 seconds. Measured: the notice reached the main Pi 1.2 to 1.5 seconds after the child's end, at the edge of the harness's 1.5-second quiet time, so the next prompt met `Agent is already processing` | After a background child, `settleMainPi` waits through `NOTICE_QUIET_MS` (4.5 seconds on darwin, the unchanged 1.5 seconds elsewhere) |
| `ENOTEMPTY` in the sandbox reset of the world's `Before` hook (`features/plugin/reinstall.feature:15` in the report; other scenarios in later runs), in about half of the full runs | `loadState` saves a migrated state file without waiting for the save (`void persistMigratedState`, by design). Traced: after each "upgrade from release 0.4.3" scenario of `features/plugin/config-migration.feature`, such a save ended 5 to 35 ms before the next reset's removal. On macOS under load the save lasts long enough to meet the removal | The reset's `rm` retries (`RESET_REMOVAL`: 10 times, 50 ms later each time), on every system |

The last three rows were not in the task's report: `test:coverage:direct:all`, `npm test`, and the full runs showed them. The `ENOTEMPTY` row was in the report as an unexplained failure.

## Deviations

- The plan was written inline, with no planner or executor subagent, on the existing branch `features/macos-check`.
- The `CHANGELOG.md` entry has no pull request number, because the task forbids opening one.

## Verification

Measured on macOS: the `adapter` cucumber profile passed (2503 scenarios, 7 skipped by the Linux-only step), the `builtin` profile passed (262 scenarios), and `npm run check` exited 0. After the last change, two more full runs of the `adapter` profile passed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
