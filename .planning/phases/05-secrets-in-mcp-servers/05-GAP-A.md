---
phase: 05-secrets-in-mcp-servers
plan: 05-gap-A
status: complete
gaps: [OPTCHILD-01, SHAREDROOTPROJ-01, OPTFLOWTEST-01, TESTWAITTURNS-01]
completed: 2026-12-28
base: 921eec5dfc10ca2e1b6384e71c4bf28a18e0bc20
---

# Phase 5 gap closure A: option values in children, shared stores, and missing scenarios

All four gaps are closed in code. BACKLOG.md still lists them, because this task was not allowed to change it.

| Gap               | Commits                                       |
| ----------------- | --------------------------------------------- |
| SHAREDROOTPROJ-01 | `eccce10a`, documents in `f7530742`           |
| TESTWAITTURNS-01  | `a54400c6`                                    |
| OPTCHILD-01       | `a69858d5`, documents in `f7530742`           |
| OPTFLOWTEST-01    | `a01c3c32`, two flows in the two `fix` commits |

## OPTCHILD-01

**Cause.** A child in Pi's own process registers its own hooks bridge, which reads the state, the hooks files, and the saved values from disk when the child starts. The main session holds what it read at the last load.

**Change.** When the child's lane opens, `takeHeldEntries` in `bridges/hooks/child-lane.ts` puts the main session's own entry in the place of the child's, for each plugin that both sides hold. An entry holds the hooks and the resolved values together. So the child's hook table cannot differ from the main session's for these plugins either, for example after another Pi process updated one. A plugin that only the child has keeps what the child read. The main session gives the entries through the factory's closure, which already reached the same runtime for the plugin keys, so no new value stands on `globalThis`.

**Evidence.**

- The scenario "A waiting subagent's hook gets the secret that the main session holds until the next reload" fails on the base commit (the child had the new value) and passes now. It also fails without the call of `takeHeldEntries`.
- `test/bridges/hooks/child-lane.test.ts` covers a changed value, a changed hook, and a plugin that only the child read.

## SHAREDROOTPROJ-01

**Cause.** While both scope roots are one folder, the store is read as the user scope. Three readers left out a marketplace record that names the project scope: `hydrateTargets` with the MCP server table in the hooks bridge, `owningRoot` in `orchestrators/mcp/recorded-servers.ts`, and `pluginOf` in `orchestrators/skill-hooks.ts`. The third was not in the backlog entry.

**Change.**

- `recordLocations` in `persistence/scope-roots.ts` gives the locations of a record whose scope differs from that of its store. It gives none unless the relation is `shared`.
- `owningRoot` and the skill hooks ask it. The containment check of NFR-10 runs against the locations of the scope that the record names, so it is as strict as before.
- The hooks bridge reads the shared store again at `session_start`, when it knows the project. The first read, in the factory, knows no project and still leaves these records out.
- `ScopedLocations` holds the working folder that it was built with (`cwd`), so the readers can ask for the relation.

**Security.** With `distinct` roots nothing changes, and an `uncertain` relation keeps the refusal. The project scope still loads only for a trusted project with distinct roots. In a shared store, the hooks and servers of a project record now also run when Pi does not trust the project. That follows D-SI-01: the folder is the user's own agent folder, and the skills and commands of such a store already ran there.

**Evidence.**

- Three scenarios of `features/plugin/shared-scope-roots-components.feature` fail on the base commit and pass now: a plugin's hook, a skill's own hook (both in an untrusted project), and an MCP server that runs from memory (both profiles).
- Unit cases cover `shared`, `distinct`, and `uncertain` for trusted and untrusted projects, a plugin root outside its marketplace, and a failed read.
- The 47 scenario runs of the older features on shared scope roots still pass.

## OPTFLOWTEST-01

Each scenario ran against a mutation in a scratch copy and failed there.

| Flow                                                                 | Scenario                                                                                  | Mutation that makes it fail                                      |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| A hook of a child gets a secret                                      | `features/hook/foreground-children.feature`, the scenario of OPTCHILD-01                  | The entries that the child takes hold no values                  |
| A background update of a plugin whose server runs without an entry    | `features/mcp-server/secrets.feature`, "A background update leaves a server ..."          | `memoryServerKeys` names no server, so an entry is written       |
| `apply` moves such a plugin to a newer version                       | The row `apply` of "A server has its saved secret after the user has run ..."             | The convergence plan finds no candidate                          |
| A fresh `import` with a saved secret                                 | `features/hook/options.feature`, "A hook of a plugin that import installs ..."            | The hooks that an install puts live get no values                |
| A project install from a marketplace that only the user scope has    | `features/hook/options.feature`, "A hook gets the saved secret after a project install ..." | A project record gets another owner key                          |
| Shared scope roots with records of the user scope                    | `features/plugin/shared-scope-roots-components.feature`, "A plugin that the user installed ..." | One mutation drops the hook's values, one refuses the server    |

One further mutation did not fail the last scenario: a second read of the shared store that takes the project records only. The entries of the first read stay, so the user's hooks still ran.

## TESTWAITTURNS-01

**Cause.** `waitFor` in `test/orchestrators/mcp/runtime-servers.test.ts` counted 10,000 turns of the event loop.

**Change.** The fake adapter has `until(reached)`, which settles when a server ends or a tool call finishes. No count and no timer is left.

**Evidence.** The file passed three times alone and three times beside eight busy processes.

**Same pattern elsewhere.** No other test file of this milestone added one. `test/bridges/hooks/event-router.test.ts` (two loops of 50 turns) and `test/edge/command-tool.test.ts` hold older ones, which stay.

## Checks

- The hook passed for each commit, with direct coverage for the staged pairs.
- `test/index.test.ts`: 117 passed. `npm run test:integration`: exit code 0.
- `foreground-children` (15), `options` (27), `secrets` (53 adapter, 23 builtin), and `shared-scope-roots-components` (4 adapter, 2 builtin) pass, each part in under two minutes.
- `package-lock.json` is unchanged, and nothing was pushed.

## Deviations from the plan

- The child takes the whole entry of a plugin and not only its values. The entry is one object, so this is the smaller change.
- `applyLoaded` in `orchestrators/plugin-options.ts` passes the working folder for the user scope too, because the relation needs it.
- `orchestrators/skill-hooks.ts` changed too, because it held the same comparison.

## Questionable decisions

- One scenario covers OPTCHILD-01 and the first flow of OPTFLOWTEST-01, because both need the same costly setup.
- The scenarios for `import` and for the project install use a hook and not an MCP server, because a hook is cheaper and reads the same values.
- `session_start` now compares the scope roots in an untrusted project too. The answer decides only whether the shared store is read again.
- While the roots are shared, the load writes nothing (D-SI-01). So a server whose entry was held back for a missing option at the install stays held back there, also after the user saves the option. This is older and stays.
- The CHANGELOG line describes the shared store as a user of 0.24.0 sees it. The gap itself came with the unreleased change that reads a shared store once.
- The document says that a background subagent reads the saved values when it starts, marked as read in the code and not verified.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's scope was introduced. The change of what runs in a shared store is the one that the task asked for, and "SHAREDROOTPROJ-01" above gives its limits.
