---
phase: "15"
slug: "agent-memory-turns-and-isolation"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-23"
---

# Agent memory validation

Use isolated homes, the pinned local pi-subagents, and scripted models. No network and no real credentials. Each new behavioral scenario needs an observed failure without its change. A scenario that passes today is a guard, and its plan says so.

## Test framework

| Property | Value |
|---|---|
| Framework | `node:test` and cucumber |
| Config | `cucumber.json`, `package.json` scripts |
| Quick run | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/agents/convert.test.ts` |
| Pair coverage | `npm run test:coverage:direct -- <source file>` |
| One feature | `npm run test:cucumber:profile -- --profile adapter features/agent/invocation.feature` |
| Full | `npm run check` |

## Phase requirements to test map

| Requirement | Behavior | Type | Where | Exists |
|---|---|---|---|---|
| AGFD-01 | An agent with project memory saves a note, and its next run starts with the note | cucumber | `features/agent/invocation.feature` | new |
| AGFD-01 | An agent with user memory keeps its notes in Pi's agent folder | cucumber | same | new |
| AGFD-01 | The deny list wins over the three added tools | cucumber, unit | same, `test/bridges/agents/convert.test.ts` | new |
| AGFD-01 | A path for each agent of a scope: plain, nested folders, changed characters | unit | `test/domain/name.test.ts` | extend |
| AGFD-01 | A value that is not exactly `user` or `project` adds nothing and is reported | unit | `test/bridges/agents/convert.test.ts` | extend |
| AGFD-01 | `apply` and the other bulk commands report `memory: local` as dropped | cucumber, guard | `features/agent/frontmatter.feature` | new |
| AGFD-01 | A reinstall gives an earlier agent its memory | cucumber | same | new |
| AGFD-01 | The memory block has its place, and Pi's YAML reader reads it back | unit | `test/bridges/agents/frontmatter.test.ts` | extend |
| AGFD-01 | Both stored grant forms hold the block | unit | `test/bridges/agents/grant-forms.test.ts` | extend |
| AGFD-02 | `apply` and the other bulk commands report `maxTurns` and `isolation` | cucumber, guard | `features/agent/frontmatter.feature` | change |
| AGFD-01, AGFD-02 | Three drafted requests name pi-subagents, the missing API, and the capability | manual review | `.planning/upstream/` | one of three |

## Sampling

- **Per edit:** the pair's own test and its direct coverage.
- **Per commit:** the hook's `npm run check:commit`.
- **Per wave and phase gate:** `npm run check` on the combined tree.

## Wave 0 gaps

- [x] Two new steps in `features/step_definitions/agent/runs.steps.ts`: the agent's model call names its memory file once and holds the note.
- [x] The example in `features/agent/frontmatter.feature` that uses `memory` as a dropped field moves to `isolation`, in the same commit as the converter.

## Sign-off

- [x] Each task has an automated or justified manual check.
- [x] The scenarios check the file and the note, never pi-subagents' own sentences.
- [x] Each wave passes the combined npm run check.
- [x] AGFD-01 and AGFD-02 have recorded evidence and documented companion limits.

## Final evidence

The combined check exited 0 at `7ad8e8ac`: integration, static checks, unpaired tests, direct coverage, and both cucumber profiles (3,435 adapter and 268 builtin scenarios).
