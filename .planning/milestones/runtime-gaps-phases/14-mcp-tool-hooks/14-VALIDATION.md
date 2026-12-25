---
phase: "14"
slug: "mcp-tool-hooks"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-23"
---

# MCP tool hook validation

Use isolated homes, local stub MCP servers, scripted models, and the pinned local companions. No network and no real credentials. Each new behavioral scenario needs an observed failure without its change.

## Test framework

| Property | Value |
|---|---|
| Framework | `node:test` and cucumber |
| Config | `cucumber.json`, `package.json` scripts |
| Quick run | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test file>` |
| Pair coverage | `npm run test:coverage:direct -- <source file>` |
| One feature | `npm run test:cucumber:profile -- --profile adapter <feature>`, then `--profile builtin` |
| Full | `npm run check` |

## Phase requirements to test map

All rows prove HTYP-07. Every named file exists. "New" means that this phase added it, and "extended" that it added cases.

| Criterion | Behavior | Type | Where | Exists |
|---|---|---|---|---|
| 1 | The report names each route | manual review | `docs/research/claude-mcp-tool-hooks.md` | new |
| 2 | The hook calls the plugin's server with substituted input, and a deny answer refuses the call | cucumber, adapter | `features/hook/mcp-tool-hooks.feature` | new |
| 2 | Context from the answer reaches the model on `UserPromptSubmit` | cucumber, adapter | same | new |
| 2 | A `Stop` block continues the run once | cucumber, adapter | same | new |
| 2 | The user's server by its own name | cucumber, adapter | same | new |
| 2 | A wrong server name is not connected | cucumber, adapter | `features/hook/mcp-tool-failures.feature` | new |
| 2 | An error result lets the action go on; with `onFailure: "block"` it refuses with the fixed text | cucumber, adapter | same | new |
| 2 | A slow tool ends at the timeout | cucumber, adapter | same | new |
| 2 | `SessionStart` after `/new` runs, and at launch it does not | cucumber, adapter | `features/hook/mcp-tool-sessions.feature` | new |
| 2 | The hook's own call starts no hook | cucumber, adapter | `features/hook/mcp-tool-hooks.feature` | new |
| 2 | A skill's own hook runs | cucumber, adapter | same | new |
| 3 | Install, list, and info name the hook unsupported, and `--partial` installs it | cucumber, builtin | `features/hook/mcp-tool-install.feature` | new |
| 3 | The staged hook does not run under the built-in MCP | cucumber, builtin | same | new |
| 1, 3 | After pi-mcp-adapter is added, the same install runs with no plugin command | cucumber | same | new |
| 3 | With no MCP implementation the row says `requires pi-mcp-adapter` | cucumber | same | new |
| 2 | Bus answers: unset, throwing, wrong shape, rejected, never settled | unit | `test/platform/mcp-tool-call.test.ts` | new |
| 2 | Substitution, answer text, cause table | unit | pairs of the new domain leaves | new |
| 2 | Executor: trust, generation, deadline, too large, depth | unit | `test/bridges/hooks/mcp-tool-exec.test.ts` | new |
| 2 | Dedupe key: `input` order, `if`, `timeout` | unit | `test/bridges/hooks/handler-router.test.ts` | extended |
| 3 | Verdict for each implementation, unreadable servers included | unit | `test/domain/mcp-implementation.test.ts`, `test/domain/plugin-resolver.test.ts` | extended |
| 3 | An old record without the facts loads | unit | `test/persistence/state-io.test.ts` | extended |
| 2 | The real adapter answers the event with the shapes of Q2 and Q6 | integration | `test/integration/mcp-tool-call-conformance.test.ts` | new |

The integration test matters most for upkeep: the bus contract is a peer's, and only a run against the real package notices a change.

## Sampling

- **Per edit:** the pair's own test and its direct coverage.
- **Per commit:** the hook's `npm run check:commit`.
- **Per wave and phase gate:** `npm run check` on the combined tree.

## Wave 0 gaps

- [x] The stub hook server needs an answer chosen by the scenario.
- [x] The hook table step needs the new columns.
- [x] Steps for "the hook server received these calls", if none fits.
- [x] The six scenarios of Q11 need another example **before** the type turns on.

## Sign-off

- [x] Each task has an automated or justified manual check.
- [x] The scenarios cover both MCP profiles.
- [x] Each wave passes the combined npm run check.
- [x] HTYP-07 has recorded evidence and documented companion limits.

## Final evidence

The combined check exited 0 at `91eb68d0`: integration, static checks, unpaired tests, direct coverage of 497 pairs, and both cucumber profiles. The code did not change after it.
