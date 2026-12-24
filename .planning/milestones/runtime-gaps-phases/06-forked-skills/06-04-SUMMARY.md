---
phase: 06-forked-skills
plan: 04
subsystem: fork
status: complete
tags: [fork, skills, commands, run_plugin_command, FMRUN-04]
requires: [06-03]
provides:
  - a whole read of a staged SKILL.md that forks waits for the child
  - a typed plugin command that forks runs in a child
  - a run_plugin_command call that forks waits for the child
  - a fork stop through an AbortSignal (T-06-21)
affects: [06-05, 06-06, 06-07]
tech-stack:
  added: []
  patterns:
    - the fork runner takes an optional stop signal and races it with the response
    - the tool paths return Claude Code's forked-execution text through forkToolText
key-files:
  created:
    - features/slash-command/fork.feature
  modified:
    - extensions/pi-claude-marketplace/domain/fork-plan.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/command-tool.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/skill/fork.feature
decisions:
  - "A read forks only when it is whole: no offset past line 1, no limit, and the returned text equals the file, so a truncated read does not fork."
  - "A stop during a fork's wait wins over a late response; the fork ends as [Request interrupted by user]."
metrics:
  duration: 54m
  completed: 2026-12-17
actuals:
  tokens: 25668
  tasks: 2
  commits: 2
plan_head_before: 8a47252a2d54df58f6d99f1d23b19355c8a61262
plan_head_after: cc48bd69f1ed1de735a32eea73ca6f34df5ae40e
---

# Phase 06 Plan 04: Forks from a skill read, a typed command, and run_plugin_command Summary

A skill that the model reads whole, a plugin command that the user types, and a `run_plugin_command` call now run a forking skill or command in a pi-subagents child and return its result in Claude Code's words. The tool paths stop on the call's abort signal (FMRUN-04, D-RG6-01, T-06-21).

## Commits

| Task | Commit   | Title                                                            |
| ---- | -------- | ---------------------------------------------------------------- |
| 1    | fe37b5b5 | feat(skills): fork a skill that the model reads whole            |
| 2    | cc48bd69 | feat(commands): fork a plugin command that the user or model runs |

## What changed

- `domain/fork-plan.ts`: `FORK_INTERRUPTED`, `ForkToolEnd`, and `forkToolText`. A completed end gives `Skill "<name>" completed (forked execution).`, a blank line, `Result:`, and the text. A failed or cancelled end gives its text as an error.
- `orchestrators/fork/run-fork.ts`: `ForkStart.stop` is an optional `AbortSignal`. A signal that is already aborted starts nothing. A stop during the wait sends the cancel marker and ends at once with `[Request interrupted by user]`. The stop listener is released when the wait ends.
- `orchestrators/skill-invocation.ts`: `stagedSkillFork` returns the fork of a whole read of a staged `SKILL.md` whose frontmatter forks. The task is the base-directory line, a blank line, and the body as the read fill fills it. `fillSkillRead` and `stagedSkillFork` share one private `filledRead`.
- `edge/skill-read.ts`: the `tool_result` handler runs the fork and replaces the read's content with the fork's text. The stop is `ctx.signal`. An inline end keeps the fill and the run-settings start, and shows the D-RG6-05 or D-RG6-06 notice unless the reason is `pending`. A shutdown end gives `[Request interrupted by user]` as an error.
- `orchestrators/command-invocation.ts`: the `send` outcome carries `fork`. Its task is the filled text, with no base-directory line.
- `edge/command-invocation.ts`: a typed command that forks runs through `runTypedFork` and leaves no pending start (D-RG6-04). A throw from the fork is refused like any other invocation failure.
- `edge/command-tool.ts`: `execute` passes its `signal`. A call for a command that forks waits for the child, returns `forkToolText` or the interruption text, and starts no settings. An inline end returns the filled body with its settings and the notice.
- `index.ts` passes the fork runner to the three handlers.
- Hook order: the hooks bridge registers its `tool_result` handler first. So the PostToolUse hooks of a `read` that forks see the file as it was read, not the fork's result. The order did not change.

## Verification

| Check | Result |
| ----- | ------ |
| Task 1 red: `features/skill/fork.feature` new scenario | failed at `Then the model receives these calls:` (`/tmp/claude-1000/s/146450685420/scratchpad/06-04-red-task1.txt`) |
| Task 1 green: anchored scenario | `1 scenario (1 passed)` (`/tmp/claude-1000/s/146450685420/scratchpad/06-04-green-task1.txt`) |
| Task 1 features: skill fork, model-reads, run-tool-limits | 48 scenarios passed (`/tmp/claude-1000/s/146450685420/scratchpad/06-04-green-task1-features.txt`) |
| Task 1 node tests: fork-plan, run-fork, skill-invocation, skill-read, index, fork-output, skill-aliases | 362 pass, 0 fail |
| Task 1 importer tests: start-limits, skill-aliases, fork-output | 243 pass, 0 fail |
| Task 1 direct coverage: fork-plan, run-fork, skill-invocation, skill-read, index, fork-output | exit 0 for each |
| Task 2 red: both `features/slash-command/fork.feature` scenarios | failed at `Then the model receives these calls:` (`/tmp/claude-1000/s/146450685420/scratchpad/06-04-red-task2.txt`) |
| Task 2 green: both anchored scenarios | `1 scenario (1 passed)` each (`/tmp/claude-1000/s/146450685420/scratchpad/06-04-green-task2.txt`) |
| Task 2 features: slash-command fork, invocation, model-runs | 32 scenarios, 429 steps passed (`/tmp/claude-1000/s/146450685420/scratchpad/06-04-green-task2-features.txt`) |
| Task 2 node tests: command-invocation (orchestrator and edge), command-tool, index | 163 pass, 0 fail |
| Task 2 importer tests: typed-expansion, start-limits | 212 pass, 0 fail |
| Task 2 direct coverage: the same four pairs | exit 0 for each |
| `grep -cF '_signal'` in `edge/command-tool.ts` (code lines) | 0 |
| `npm run check:features` | exit 0 |
| `npm run fallow` | exit 0 after each task |
| `tsc --noEmit`, ESLint on the changed files | clean |
| Commit hook `npm run check:commit` | passed on both commits |

The full `npm run check` was not run here. The orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `registerSkillReadFill` takes its ports as one object**
- **Found during:** Task 1
- **Issue:** the planned signature had 8 parameters, and ESLint `max-params` allows 7.
- **Fix:** the fill, home, settings, and fork ports are one `SkillReadPorts` object with a default.
- **Files modified:** `edge/skill-read.ts`, `test/edge/skill-read.test.ts`
- **Commit:** fe37b5b5

**2. [Rule 2 - Missing] `stagedSkillFork` also returns the skill's run settings**
- **Found during:** Task 1
- **Issue:** without the settings, the child of a read fork would not get the skill's tool limits and effort (T-06-22).
- **Fix:** `SkillReadFork.settings` comes from `runSettingsOf(frontmatter)` and goes into `ForkStart.settings`.
- **Commit:** fe37b5b5

**3. [Rule 3 - Blocking] `notifyForkInline` is exported, with an inline reason union**
- **Found during:** Task 1
- **Issue:** the tool paths need the inline notice. fallow reported a private-type-leak for the private `InlineReason` type.
- **Fix:** exported the function and wrote its parameter as `"not-loaded" | "child"`.
- **Commit:** fe37b5b5

**4. [Rule 2 - Missing] `FORK_INTERRUPTED` lives in the domain module**
- The run-fork stop end, the skill read, and the command tool all show the same text, so the domain exports one constant.
- **Commit:** fe37b5b5

**5. Test additions beyond the plan**
- The stop tests are labelled T-06-21, not by a ruling label.
- Two forks that wait at the same time are tested in both `run-fork.test.ts` and `skill-read.test.ts`.
- `features/step_definitions/skill/fork.steps.ts` and `test/index.test.ts` are in the plan's file list, but no change was needed. The existing steps and index tests cover the new wiring.

## Known Stubs

None. A background fork (`background: true` or not set) still ends `inline` with reason `pending` and runs in the session with its settings. The plan says this, and 06-05 and 06-06 add the background lane.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **Whole read only.** A read forks only when it has no offset past line 1, no limit, and returns the whole file. A read that Pi truncates at 2000 lines does not fork and gets the inline fill. Claude Code has no partial read of a skill, so this case has no upstream answer.
- **A fork-path throw in the skill read keeps the read as it was.** If `stagedSkillFork` throws, the handler logs one debug line and returns no change: no fill and no run-settings start.
- **The skill read's inline notice names the skill by its Claude-form name** (`plugin:skill`), the name the model sees, not the staged Pi name.
- **A stop wins the race.** When the stop and the response arrive in the same turn, the fork ends as `[Request interrupted by user]` and the response is dropped.
- **A throw from the fork runner in `run_plugin_command` is not caught by the tool.** Pi turns it into a tool error. The typed command path catches it and shows a usage error.
- **The tool's inline notice uses the typed form `/<command>`** as the subject, which matches the typed path's notice.

## Self-Check: PASSED

- FOUND: features/slash-command/fork.feature
- FOUND: .planning/phases/06-forked-skills/06-04-SUMMARY.md
- FOUND: fe37b5b5 (ancestor of HEAD)
- FOUND: cc48bd69 (ancestor of HEAD)
