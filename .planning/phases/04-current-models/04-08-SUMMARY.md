---
phase: 04-current-models
plan: "08"
subsystem: edge
tags: [claude-models, flags, completion, readme, requirements]

requires:
  - phase: 04-current-models
    provides: "Agent files that name a virtual model with no flag (04-06), and the section Model of docs/agents-compatibility.md (04-07)"
provides:
  - "--map-model as an accepted flag that no layer reads"
  - "parseInstallOrUpdateArgs, the shared parser of install and update"
  - "The note about the model of an agent in both README files"
  - "The AG-7 detail of the requirements document as today's rule"
affects: [04-09]

actuals:
  tokens: 26654
  tasks: 2
  commits: 3
  plan_head_before: a3489c44a7b1134bca565ccc17c18112f3553d94
  plan_head_after: 9a9581234f7c90c53bde62b9eb9261b17802622c
commits: 3
plan_head_before: a3489c44a7b1134bca565ccc17c18112f3553d94
plan_head_after: 9a9581234f7c90c53bde62b9eb9261b17802622c

tech-stack:
  added: []
  patterns:
    - "A flag with no effect keeps its catalog entry, and the parser gives it no field"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-bindings.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/plugin/install.feature
    - features/plugin/update.feature
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - README.md
    - README.es.md
    - docs/dependency-resolution.md
    - docs/mcp-compatibility.md
    - docs/output-catalog.md
    - docs/prd/pi-claude-marketplace-prd.md
    - .agents/skills/claude-tui-alignment/references/pi-differences.md

key-decisions:
  - "The README note also says that an agent of the conversation's family runs on the conversation's model"
  - "The sentences about the flag in two documents went, because each command ignores it now"

patterns-established: []

requirements-completed: [PMDL-04]

coverage:
  - id: D1
    description: "Pi's menu says for install and update that the flag has no effect"
    requirement: PMDL-04
    verification:
      - kind: e2e
        ref: "features/plugin/install.feature#Install completes its flags"
        status: pass
      - kind: e2e
        ref: "features/plugin/update.feature#Update completes its flags"
        status: pass
    human_judgment: false
  - id: D2
    description: "install and update accept the flag, and it changes nothing"
    requirement: PMDL-04
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature#The flag --map-model changes nothing about an installed agent"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/install.test.ts#writes the same agent file with and without the map-model flag (D-CPL4-01)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/update.test.ts#forwards the exact direct update request, with nothing of the map-model flag, through the required update operation (D-CPL4-01)"
        status: pass
    human_judgment: true
    rationale: "The two prohibitions of the plan ask for a reader's judgment"
  - id: D3
    description: "The README files, the requirements document, and three other pages describe today's rule"
    requirement: PMDL-04
    verification:
      - kind: other
        ref: "The verify command of Task 2"
        status: pass
    human_judgment: true
    rationale: "A reader must judge whether the text and its translation read well"

duration: 25 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 08: The flag --map-model without an effect Summary

**`install` and `update` still take `--map-model`, Pi's menu says that it has no effect, and no code below the parser knows it**

## Task commits

1. **Before Task 1: the expected agent files of three tests** - `4c767d9` (test). See Deviations
2. **Task 1: the command line drops the flag** - `0423bd4` (refactor)
3. **Task 2: the documents** - `9a95812` (docs)

## The trace of the option

Nothing below the last column read `mapModel`. Plan 04-06 removed the reader in the agents bridge, and each function only passed the value on.

| Step | Install | Update |
| --- | --- | --- |
| Parser | `parsePositionalsWithFlags`, then `parseMapModelArgs` | the same |
| Handler | `makeInstallHandler` | `makeUpdateHandler` |
| Options | `InstallPluginOptions` | `UpdatePluginsOptions`, then the builder of `DirectThreePhaseArgs` in `update-flow.ts` |
| Passed on by | `buildInstallLedgerOptions` | `updateCaller`, then `callerFields` in `dependency-bindings.ts`, then `dependency-move.ts` |
| Last type | `InstallLedgerOptions` | `ThreePhaseArgsBase` |

`import`, `apply`, `enable`, `reinstall`, and the automatic update never set it. The parser is now `parseInstallOrUpdateArgs` with the type `ParsedInstallOrUpdateArgs`. Its only callers are the two handlers.

## How the two scenarios failed before the change

`2 scenarios (2 failed)`, each at the step with the set of suggestions, and only on the description:

```text
1) Install completes its flags
      '"install --map-model "',
+     'Enable model field mapping in generated agents (default: omit)'
-     'Accepted, but has no effect: an agent runs on the model of its file'
2) Update completes its flags
      '"update --map-model "',
+     'Enable model field mapping in generated agents (default: omit)'
-     'Accepted, but has no effect: an agent runs on the model of its file'
```

## The lines with --map-model that are left

| Place | Why |
| --- | --- |
| `edge/flag-catalog.ts` | The entry that keeps the flag accepted |
| The usage lines in `install.ts` and `update.ts`, and the header of `update.ts` | The plan keeps the flag in the usage lines |
| A comment in `edge/handlers/plugin/shared.ts` | It says why the flag gets no field |
| `README.md`, `README.es.md` | They say that it has no effect |
| The requirements document: two entries of the table of contents, two headings, and two lines of Appendix A | Usage lines |
| The requirements document: the paragraph below each of the two headings | It says that the flag has no effect |
| `docs/prd/parity-gaps-prd.md`, `docs/competitive-analysis/`, `docs/research/`, `CHANGELOG.md` | Records, unchanged |
| `.planning/codebase/ARCHITECTURE.md`, two lines | Both are still true: the handler parses the flag, and the agent file does not depend on it |

## Checks

| Check | Result |
| --- | --- |
| Verify command of Task 1, on the last commit before this file | Pass. Each of the six pairs has 100% direct coverage, and 239 scenarios passed |
| Verify command of Task 2 | Pass |
| Direct coverage of every changed pair, in the commit hooks | Pass |
| `npm run lint` after `node_modules/.cache/eslint` was deleted | Pass |
| `npm run --silent check:static` | Pass |
| `npm run test:modules`, an extra run | 28,655 of 28,658 passed. See Open problems |
| `fallow dupes` | Pass. The clone group of the two handlers stays, so the marker stays, and its reason names `--partial` |

`npm run check:merge` did not run here. It belongs to the orchestrator.

| Acceptance criterion | Result |
| --- | --- |
| `mapModel` in the extension, 0 | 0 |
| `Enable model field mapping` in the catalog, 0 | 0 |
| The two scenario titles, at least 1 each | 1 each |
| `usage-errors.feature` and `test/edge/register.test.ts` stand in no commit | Yes |
| Both scenarios failed on the old description | Yes, see above |
| The link to the section Model, at least 1 in each README | 1 each |
| `D-CPL4-03` in the requirements document, at least 1 | 1 |
| Both README files stand in one commit and say the same | Yes, `9a95812` |
| The records stand in no commit | Yes |

## Decisions Made

- **The README note has one sentence more than the plan asks for**: an agent of the conversation's family runs on the conversation's own model. Without it, "the newest model of that family" would be wrong for a conversation on Opus 5.5 (D-CPL4-03).
- **The sentences about the flag in `docs/dependency-resolution.md` and `docs/output-catalog.md` went.** They gave a reason for one command that now holds for every command.
- **For `update`, the unit test compares the whole request** and not the agent file. The request names nothing of the flag, so nothing after it can differ. The test of `install` compares the file.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Three test files still expected `advertise: true`**

- **Found during:** Task 1. The commit hook ran the pair of `update-swap.ts` and refused the commit.
- **Issue:** Commit `39e3609` of plan 04-06 took the field out of generated agent files. Its SUMMARY says that `install-flow-ledger.test.ts`, `update-swap.test.ts`, and `reinstall-flow.test.ts` needed no edit, which is wrong. In an unchanged copy of the base commit, 11 of their cases failed for this reason.
- **Fix:** The expected texts of newly written files lost the line. The texts that stand for a file of an earlier release keep it. `reinstall-flow.test.ts` is no pair of this plan, but it had the same cause and would have stopped `check:merge`.
- **Commit:** `4c767d9`

## Issues Encountered

`install-flow-ledger.test.ts` has two cases with a GitHub address that fail when the file runs alone in this shell. They fail in the same way on the base commit, and they pass in the commit hook and in `test:modules`.

## Open problems

**One unit test was red before this plan, and `check:merge` will stop on it.** I did not fix it, because its code and its cause lie outside this plan.

- The case is `main routes PostModelSwitch by the fifteen-event policy` in `test/bridges/hooks/event-router.test.ts`. It fails on every run.
- Commit `185f7ea` of this phase caused it. The case passes on the commit before it, and on the merge base with `main`.
- `sessionWith` in `bridges/hooks/model-switch.ts` now reads `ctx.modelRegistry` for every switch. The context of the test throws `event router must not read modelRegistry`, so the dispatch ends with a debug line and runs no hook.
- The likely fix is in the fixture: give `makeContext` a registry for this event. Someone must first decide whether the router may read the registry, because the fixture forbids it on purpose.

The other two failures of `test:modules` are the two cases of `http-hook-request` that need IPv6, which this container does not have.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

- The orchestrator settles the red case above before `check:merge`.
- The maintainer decides whether the flag goes (D-CPL4-01).

## Self-Check: PASSED

The changed files exist, the three commits are ancestors of `HEAD`, no commit deletes a file, and `package-lock.json` is unchanged.
