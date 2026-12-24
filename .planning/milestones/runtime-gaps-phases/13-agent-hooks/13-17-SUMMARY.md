---
phase: 13-agent-hooks
plan: "17"
subsystem: hooks
tags: [documentation, agent-hooks, pi-subagents, evidence]
requires:
  - phase: 13-13
    provides: Outcome and failure scenarios of an agent check
  - phase: 13-14
    provides: Isolation, recursion and offline scenarios
  - phase: 13-15
    provides: Saved usage, shared slots and measured limits
  - phase: 13-16
    provides: Installation, companion marker and recovery scenarios
provides:
  - A user guide for agent hooks with risks, charges, limits and recovery
  - Architecture, stack and integration maps of the agent hook path
  - An evidence index for HTYP-06
affects: [HTYP-06]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/hooks-compatibility.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
key-decisions:
  - "The guide says that an agent hook on SubagentStop installs but never runs, because the code skips it in every session."
  - "CHANGELOG.md stays unchanged, because no pull request number is known."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: The guide states the risks before the example and gives the verdicts, limits, charges and recovery of an agent hook.
    requirement: HTYP-06
    verification:
      - kind: other
        ref: Task 1 verify command in 13-17-PLAN.md
        status: pass
    human_judgment: true
    rationale: A reader must judge whether the guide is clear and complete.
  - id: D2
    description: The three maps name the owners, the network permission and the usage record of an agent hook.
    requirement: HTYP-06
    verification:
      - kind: other
        ref: Task 2 verify command in 13-17-PLAN.md
        status: pass
    human_judgment: false
actuals:
  tokens: 27961
  tasks: 2
  commits: 3
plan_head_before: f9dcd86ea1da04b110d1b94bc4fd5fc64beab135
plan_head_after: dcc33eae384cc53ccea8b32b81e6ab477fa50313
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 17: Agent hook guide and evidence

The compatibility guide now tells a plugin user what an agent hook can read, what it can cost and when it leaves an action unchecked. The three codebase maps trace the same path for a maintainer. No production file, test or feature changed.

## Task commits

1. Task 1 in `52808021` adds the Agent hooks section and corrects the older sentences that called agent hooks unsupported. `dcc33eae` adds the note on the permission rules of pi-subagents, which the first commit missed.
2. Task 2 in `02455e4a` updates the architecture, stack and integration maps.

## Verification

Node v26.15.1. No test ran a model, and no command used the network.

| Check | Tree | Result |
| --- | --- | --- |
| Task 1 verify command, with `git diff --check` | content of `52808021`, then of `dcc33eae` | exit 0 both times |
| Task 2 verify command, with `git diff --check` | `dcc33eae` | exit 0 |
| `npm run check:features` | `52808021` content and `dcc33eae` | exit 0 both times |
| Local links and heading anchors of the four files and this summary, with a throwaway script | `dcc33eae` | no broken link |
| `features/skill/hooks.feature` line references in the guide | `52808021` content | each one names a scenario |
| `SKIP=npm-check pre-commit run --files` on the changed files | each commit | exit 0 on the final run |
| Commit hooks | the three commits | exit 0 |

mdformat changed the guide once, on its first run, and passed after that.

`npm run check` was not run here. It last passed at `a8496e29`, as the coordinator reports, with 3,175 adapter scenarios, 262 builtin scenarios and 477 direct coverage records. Commit `aa5929bd` changed the Escape handling of a waiting fork after that, and the full check has not run since. The coordinator owns the combined gate.

## Evidence for HTYP-06

This table points to recorded evidence. This plan did not run the scenarios again.

| Subject | Evidence |
| --- | --- |
| Policy before code | `2a56d04b` amends NFR-5 and records D-RG13-01 to D-RG13-04. It is an ancestor of `17a76495`, which admits the hook type. The first production commit, `707a07ee`, also follows it. |
| Red and green runs of each behavior | The TDD tables of [13-12](13-12-SUMMARY.md), [13-13](13-13-SUMMARY.md), [13-14](13-14-SUMMARY.md), [13-15](13-15-SUMMARY.md) and [13-16](13-16-SUMMARY.md). The raw reports are in the ignored directory `.gsd/tdd-evidence/`. |
| Delegation from `tool_call` | "An installed agent check blocks Bash and the next request gets its reason" in [agent-hooks.feature](../../../features/hook/agent-hooks.feature) |
| Real guard | The restricted skill and path restriction scenarios in [agent-isolation.feature](../../../features/hook/agent-isolation.feature), and the guard conformance tests of 13-14 |
| No recursion | "The inspection does not start a second check" and "A hook child cannot run a command or delegate" in the same file. The controls of 13-14 inject an extra request. They do not remove the production exclusion, which the owner tests cover. |
| Files outside the working directory | "A hook can inspect a readable sibling of its working directory" in the same file |
| Saved parent usage | [agent-usage.feature](../../../features/hook/agent-usage.feature) compares the saved session with the companion's report |
| Slots, deadline and tool limit | [agent-limits.feature](../../../features/hook/agent-limits.feature) |
| Protected commands and session changes | [agent-offline.feature](../../../features/hook/agent-offline.feature) |
| Marker and recovery | [agent-install.feature](../../../features/hook/agent-install.feature) and the rows in the [output catalog](../../../docs/output-catalog.md) |
| Upstream behavior | [claude-agent-hooks.md](../../../docs/research/claude-agent-hooks.md) |
| Requests for pi-subagents, not sent | [Delegation limits](../../upstream/pi-subagents-delegation-limits.md) and [hook lifecycle](../../upstream/pi-subagents-hook-lifecycle.md) |

### What shipped and what the companion lacks

An agent check runs on six events in the main session. The child is narrower than Claude Code's by local decision: it has the four inspection tools and the result tool, and no Bash, Edit or Write.

These gaps belong to pi-subagents:

- It has no turn limit. The extension limits tool calls to 50 and rejects a report of more than 50 turns.
- Its own counter misses malformed answers, so the extension also counts.
- Cancellation is cooperative. A child or provider can continue for a time and can incur charges.
- It does not load the parent's command hooks in a foreground child.
- It gives a background child no way to delegate, so the extension skips the check there.

### Threats

| Plan | Threats |
| --- | --- |
| [13-01](13-01-PLAN.md) to [13-05](13-05-PLAN.md) | T-13-01 to T-13-03, T-13-05 to T-13-07, T-13-09 to T-13-11, T-13-13 to T-13-15, T-13-17 to T-13-19 |
| [13-06](13-06-PLAN.md) to [13-11](13-11-PLAN.md) | T-13-21, T-13-22, T-13-25 to T-13-27, T-13-29, T-13-30, T-13-33 to T-13-38, T-13-41, T-13-42 |
| [13-12](13-12-PLAN.md) to [13-16](13-16-PLAN.md) | T-13-45 to T-13-47, T-13-49 to T-13-51, T-13-53 to T-13-59, T-13-61 to T-13-63 |
| This plan | T-13-65: the guide names file, transcript and provider reach before the example. T-13-66: the table above links each claim or names the gap. T-13-SC: nothing was installed. |

### Not verified

- No scenario and no settle unit test denies a `Stop` with an agent hook. The guide's `Stop` row follows from the code path that all blocking hooks share, and the guide says that the scenarios cover only an approval.
- The saved artifacts and the watchdog approval of an `ask` rule come from the source and the documents of pi-subagents 0.89.2. No scenario covers them.
- Real model latency, and how well a real model follows the `value` wrapper, remain unknown.

## Deviations from Plan

**1. An agent hook on `SubagentStop` never runs.** The plan lists seven eligible events and expects each to be described as running. The code classifies seven events as runnable, so the hook installs and shows `{requires pi-subagents}`. No session can then run it. The main session leaves agent hooks out for a child that it observes (`observed-subagent.ts`), a background child skips them (`dispatch.ts`, `dispatch-agent.ts`), and a foreground child loads no hooks. The guide documents the code. The maintainer can prefer `{hook type mismatch}` for this event, because the present row suggests that pi-subagents makes the hook run.

**2. Unrecorded charges are wider than the plan's "missed late reports".** Every check that the extension cancels, at the deadline, at the tool limit or on Escape, adds nothing to the session total. The guide says so.

**3. `CHANGELOG.md` is unchanged.** No pull request number is known. The text is under Parent lines.

**4. Task 1 has two commits.** The second adds the permission rule note that the plan asks for.

## Stale text outside this plan

These files were left alone:

- `extensions/pi-claude-marketplace/bridges/hooks/timeout.ts:36` says that only `command` hooks run today.
- `docs/research/claude-agent-hooks.md:75` says that plan 13-15 "specifies" a saved-session control, and line 79 says that the decisions "describe the intended implementation". Both are done.
- `docs/research/claude-hook-handler-types.md:113` says that no dedupe key is known for `http`, `mcp_tool`, `prompt` or `agent`.
- `13-VALIDATION.md` still has `status: draft` and open sign-off boxes.

The other pages under `docs/` hold no sentence that says agent hooks are unsupported. `docs/output-catalog.md:4307` and `:5249` list the hooks that need pi-subagents and leave out agent hooks, so both lists are incomplete.

## Observations for the maintainer

Carried forward from plans 13-15 and 13-16:

- A cancelled check costs tokens that the session total does not show. In the 13-15 run the companion later reported 51 tool calls and 52 turns.
- `PluginInfoReader.resolvePlugin` in `orchestrators/plugin/info.ts` is an unneeded override. Only `infoWithResolvedChecks` in `test/orchestrators/plugin/info.test.ts` uses it, and a trial without it passed. The removal is left for a follow-up.
- A same-version catalog change that only adds a runnable hook beside an existing one gives no `will update` row at a reload. List and info still show the plugin as partially installed. Reinstall recovers it.
- A dependency row that names pi-subagents has info severity in apply and enable. The same reason on the named plugin is a warning.

Found here: without pi-subagents, a matched check is skipped with no notice at run time. Only the marker on the plugin's row warns the user.

## Parent lines

For the consolidated entry under `## [Unreleased]` in `CHANGELOG.md`, once the pull request number is known:

```markdown
  - `agent` hooks now run through pi-subagents and install without `--partial`. Each check can make several model calls on your account and read files outside the project.
```

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 were settled autonomously and await maintainer review.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The four changed files and this summary exist. The three commits are ancestors of HEAD, and `git diff --check` passed.
