---
phase: 07-pending-and-autoapply
plan: "02"
subsystem: autoapply
tags: [autoapply, completion, help, cucumber]
requires:
  - phase: 07-01
    provides: Typed Inherit and the effective setting after a clear
provides:
  - Completion of inherit in the Autoapply value position
  - Usage errors with all three values and no protected arguments
  - Consistent help for session and one-shot commands
affects: [07-05, autoapply-matrix]
actuals:
  tokens: 147194
  tasks: 3
  commits: 5
  plan_head_before: 71912cb89b155356b74c255b466473242d5f73db
  plan_head_after: 81b5bf3a9e057c433bfbf2d6f97d9b724880426f
tech-stack:
  added: []
  patterns: [Pi terminal menu, paired direct coverage, registered command scenarios]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/completions/provider.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - features/plugin/autoapply.feature
    - features/plugin/command-completion.feature
    - features/plugin/help.feature
    - features/plugin/state-generation-refusal.feature
    - features/plugin/usage-errors.feature
    - test/edge/completions/provider.test.ts
    - test/edge/completions/terminal-menu.test.ts
    - test/edge/handlers/plugin/autoapply.test.ts
    - test/edge/register.test.ts
    - test/edge/router.test.ts
key-decisions:
  - Use the existing positional completion and preserve the host's reload rules.
requirements-completed: [PBS-04]
coverage:
  - id: D1
    description: Tab offers inherit after on and off and Enter clears Project Local with both flags.
    requirement: PBS-04
    verification:
      - kind: automated_ui
        ref: features/plugin/command-completion.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Invalid arguments leave settings unchanged and protected flags do not echo values.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/autoapply.feature and features/plugin/usage-errors.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Both help variants list all three operands and preserve reload availability.
    requirement: PBS-04
    verification:
      - kind: integration
        ref: features/plugin/help.feature and features/plugin/state-generation-refusal.feature
        status: pass
    human_judgment: false
duration: 27min
completed: 2026-12-29
status: complete
---

# Phase 7 Plan 2: Discover Inherit in Autoapply

Pi completes `autoapply inherit` and lists it in command help and argument errors. Enter still runs a bare read or a complete command as typed.

## Accomplishments

- The completion provider suggests `on`, `off` and `inherit` in that order. The existing prefix filter retains scope and layer flags.
- Invalid arguments report the three values. The protected flag checks cover both forms of `--config`.
- Session and one-shot help include the same Autoapply row. Only sessions that support reload list that command.

## Task commits

| Task | Public tests | Implementation and paired tests |
| --- | --- | --- |
| 1. Complete and submit Inherit | `4e0530bb7` | `5c70cb084` |
| 2. Argument errors | `60cd99898` | `9456a5081` |
| 3. Top-level help | `60cd99898` | `81b5bf3a9` |

All five commits passed the repository hooks, including `npm run check:commit`. Tasks 2 and 3 share the public fixtures for the same usage change. Each implementation includes its TypeScript tests because the hooks require passing pairs.

## Verification

Node v26.15.1 ran with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=4`. Local evidence lives under `.gsd/tdd-evidence/07-02/` in this worktree. Spike 029 at `a0b0e3cbf` has no typed command parser, Pi terminal completion, command transports or persistent settings. Pi supplies the proof for these cases.

### Failing assertions

The owner command was `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=tap --test-name-pattern "<title or prefix>" <path>`. All three ran one test and failed the planned assertion with exit 1. Each record passed `gsd_run check tdd-red-evidence` with `RED_EVIDENCE_OK`.

- `task1.json`, provider, `AAP-04 offers matching values after "autoapply --scope project --local inh"`. The result was empty. In `t1-terminal-red.log`, the real menu lacked the third item. In `t1-partial-red.log`, the editor kept `inh` after Tab. Both scenarios failed the prompt assertion. A separate copy expecting `reset` in the third row failed against `inherit` after the fix (`t1-wrong-menu.log`, exit 1).
- `task2.json`, handler, `AAP-04: "inherit off" is a usage error that reads no cwd`. The reason was correct but the usage omitted Inherit. All four seeded examples and both protected flags failed the result fields in `t2-seeded-red.log` and `t2-redaction-red.log`.
- `task3.json`, router, `the usage of a host that takes no later commands leaves reload out (RELOADCMD-D1)`. Only the Autoapply row differed. The ordinary Help scenario failed its result fields for the same reason in `t23-red.log`.

### Passing evidence

`npm run test:coverage:direct -- <path>` passed with 100% line, branch and function coverage for the five changed test paths above. The final run used tree `dc45da8c703ec293ef7075df9769671ddccaf74a`, which matches the committed code. The adapter command was `npm run test:cucumber:profile -- --profile adapter <selection>`. All paths below are relative to `features/plugin/`. No scenario in these files carries `@mcp` or `@builtin-only`, so the builtin profile has no applicable cases.

| Revision | Selection | Passed | Exit | Report |
| --- | --- | --- | --- | --- |
| `5c70cb084` | `--name "Tab offers the arguments\|Tab completes inherit\|Enter runs a command as typed\|Enter runs a complete command" command-completion.feature` | 11 twice | 0 | t1-green, t1-tracer |
| `9456a5081` | `--name "Autoapply rejects\|A plugin command that does not take --config" autoapply.feature usage-errors.feature` | 49 | 0 | t2-green |
| `81b5bf3a9` | `--name "Help \|unknown plugin subcommand" help.feature state-generation-refusal.feature` | 7 | 0 | t3-green |
| `81b5bf3a9` | `autoapply.feature usage-errors.feature help.feature state-generation-refusal.feature command-completion.feature` | 293 | 0 | focused-adapter |

### Public cases

| Feature and title | Example | Expected effect and proof |
| --- | --- | --- |
| command-completion.feature, Tab offers the arguments of a command that can run without one | `autoapply` then Tab | Compare the prompt and every menu row in order. |
| command-completion.feature, Enter runs a command as typed after Tab opened its menu | `off --scope project` | The full notice names Project Base and Off. |
| command-completion.feature, Enter runs a complete command as typed | Bare Autoapply and explicit Inherit | A read shows all four files. Inherit shows the unset User Base alone. |
| command-completion.feature, Tab completes inherit and Enter clears only Project Local | `--scope project --local inh` | Compare the completed line, the notice, Project Local without its true key, the retained neighbor, the unchanged Project Base set to false and the user files. |
| autoapply.feature, Autoapply rejects an argument other than on, off or inherit | `true`, `on off`, `inherit off`, `--bogus` | Compare the full error reason and usage and the unchanged bytes in both scopes. |
| usage-errors.feature, A plugin command that does not take --config names the flag and repeats nothing after it | Attached and separate option values | Compare the entire error and reject the dummy secret across all results. |
| help.feature, Help shows the plugin usage, Help for the help topic, unknown plugin subcommand and one-shot JSON | Help, help topic, unknown verb, one-shot | Compare complete usage, reason if present and host-specific reload visibility. |
| state-generation-refusal.feature, Help still answers while the project scope is of another generation | Help with an incompatible project | The command still returns complete session usage. |

## Deviations from Plan

This isolated checkout had no CodeGraph index. Caller searches traced completion through registration, errors through the typed handler and shared usage through Help and unknown commands. Commit subjects follow the repository's scope rules. No unresolved divergence remains in this plan.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 13 changed files and this summary exist. All five task commits are ancestors of the tested revision. The coverage classifier accepted all three deliverables without errors.
