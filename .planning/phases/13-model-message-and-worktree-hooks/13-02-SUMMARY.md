---
phase: 13-model-message-and-worktree-hooks
plan: "02"
subsystem: hooks
requirements-completed: []
status: complete
---

# Direct worktree launches

Commit `50c453d10ab890f4cd8619c95683990c99a43d01` adds WorktreeCreate for explicit direct local pi-subagents calls to a verified plugin agent. The bridge runs the hook after the extension's limits accept the request. It passes the hook's directory to the same agent and leaves setup and cleanup to the hook. A failed hook or unsafe path blocks the launch.

## Checks

Marbles, Node 26.13.1. The two initial scenarios failed at install with unsupported hooks (seed 528075). The final commit hook passed. Under the shared lock, the adapter profile passed all 108 scenarios in worktree-create, agent-tool, handler-types and run-tool-limits (seed 68373). An installed-plugin smoke test also verified a background launch and refusal under the builtin profile. See 13-INDEPENDENT-VERIFICATION.md.

The first combined-tree run passed static checks, unpaired tests and integration. Direct coverage stopped at the unchanged MU-5 marketplace update test. Node 26.13.1 includes the directory path in EISDIR, and the fixture prepares its expected text by reading another directory. The pair passed on Node 24.15.0, the supported floor for the CI major.

With Node 24.15.0 under ignored `tmp/node24` and `NODE_OPTIONS=--max-old-space-size=8192`, `npm run check:merge` passed on the same commit. The adapter profile then passed the same 108 scenarios and 1,583 steps with seed 71569. Both commands ran under one exclusive Marbles lock and exited 0. The larger heap addressed an ESLint worker memory failure. Only planning Markdown followed this gate.

## Threat Flags

The review found same-name tools, machine placement, a change of agent across folders, permission ordering and a stale generation could affect an eligible launch. The fixes and tests are in 13-REVIEW.md. No new write roots or network permissions were added.

## Open scope

PHEV-11 remains open for workflow children. Keep the combined event and skill coverage pending Phases 9, 10 and 12. The model and display trials still need review. No phase or milestone completion is claimed.
