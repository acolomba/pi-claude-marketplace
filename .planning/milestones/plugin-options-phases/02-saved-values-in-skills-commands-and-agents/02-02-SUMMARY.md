---
phase: 02-saved-values-in-skills-commands-and-agents
plan: 02
subsystem: plugin-options
tags: [userConfig, pluginConfigs, skills, commands, forks, pi-subagents, child-hooks-slot]
requires:
  - "orchestrators/content-fill.ts: createContentStartDependencies, isStartRefusal"
  - "orchestrators/content-options.ts: createContentOptions"
  - "domain/option-fill.ts: createOptionMarks"
  - "shared/child-hooks-slot.ts: AttachChildHooks"
provides:
  - "orchestrators/content-fill.ts: modelContentFill, the option fill of the starts by the model"
  - "edge/skill-read.ts: attachWithReadFill, the read fill for a child in Pi's own process"
  - "edge/command-tool.ts: commandToolPorts"
  - "Model reads of skills, run_plugin_command, and forks of both lanes show saved option values or the reason for a refusal"
affects: [the stage, documentation, a request to pi-subagents about {previous}]
actuals:
  tokens: 38400
  tasks: 3
  commits: 3
plan_head_before: 4fdfc0e88642375d440d49c4838f7471052db152
plan_head_after: 3de2b26af7f4eb0562c6f578ad6b7d246f49ab8e
tech-stack:
  added: []
  patterns:
    - "The whole content is judged once, and then the fill serves any part of it"
    - "The offer to a child in Pi's own process carries the plugin hooks and the read fill as one factory"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - extensions/pi-claude-marketplace/edge/command-tool.ts
    - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
key-decisions:
  - "A read of any part of a refused skill gives the reason, and nothing of the skill starts"
  - "A child that starts after the main session ended gets no read fill"
requirements-completed: []
coverage:
  - id: D1
    description: "A skill that the model reads and a command that it runs show a saved value letter for letter, and no command in it runs"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/skill/model-reads.feature#A skill that the model reads shows a saved value letter for letter, runs no command in it, and hides a sensitive option (D-PO2-01, D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/model-runs.feature#The model gets a saved value letter for letter from a command that it runs (D-PO2-02)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The model reads the reason why a skill or a command does not start, and nothing of it starts"
    requirement: OPTUSE-03
    verification:
      - kind: automated_ui
        ref: "features/skill/model-reads.feature#The model reads the reason why a skill does not start, and none of its settings or hooks apply (D-PO2-07)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/model-runs.feature#The model reads the reason why a command does not start (D-PO2-07)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each fork gives its child the saved value letter for letter, also with the text {previous} in the background"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/slash-command/fork.feature#A fork that run_plugin_command starts gives its child a saved value letter for letter (D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/fork-background.feature#A background fork that run_plugin_command starts gives its child a saved value letter for letter (D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/fork.feature#A typed skill that forks in the background gives its child a saved value letter for letter, also with the text {previous} (D-PO2-02)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A child in Pi's own process reads a skill with its variables and options filled"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/skill/options.feature#A skill that a subagent of pi's own process reads shows the saved value (D-PO2-01)"
        status: pass
      - kind: unit
        ref: "test/edge/skill-read.test.ts"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 02: Saved option values for the model and for forks Summary

**A skill that the model reads, a command that it runs, and the child of every fork show the saved option value letter for letter, or the model gets the reason why the skill or command does not start.**

## Performance

- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 24, all in the plan's `files_modified`

## Accomplishments

- `modelContentFill` judges the whole body once and then fills any part of it. A read of a part therefore cannot go around a refusal.
- A refused skill or command gives the model an error result with the reason. No run setting, hook, or fork of it starts.
- A background fork keeps `{previous}` in its task, from the author's text and from a value.
- A child in Pi's own process gets the read fill of the main session through the offer that carries the plugin hooks.
- No function of the model lanes has a default for its dependencies that leaves the options out.

## Task Commits

1. **Task 1: A skill that the model reads** - `150f430` (feat)
2. **Task 2: run_plugin_command and the forks of both lanes** - `3b88cbb` (feat)
3. **Task 3: A skill that a child of Pi's own process reads** - `3de2b26` (feat)

## Names for the next plans

- `orchestrators/content-fill.ts`: `ModelContentDependencies`, `modelContentFill(content, item, dependencies)`, which gives `(text) => string`.
- `orchestrators/skill-invocation.ts`: `SkillReadFill` (`text` or `refused`); `fillSkillRead` and `stagedSkillFork` take `ModelContentDependencies`; `skillReadPath` has the optional member `from`.
- `edge/skill-read.ts`: `SkillReadFillPorts`, `skillReadFillPorts`, `MainSession`, `attachWithReadFill`; `defaultSkillReadPorts(dependencies, startHooks)`.
- `edge/command-tool.ts`: `commandToolPorts(dependencies)`.
- `index.ts` still has one `contentOptions` and one `contentStart`. All lanes use them.
- New steps in `features/step_definitions/skill/fork.steps.ts`: the task of a background launch of the stand-in, a saved option for the plugin of the real children, and lines of the task of the real fork's child.
- The scenarios use options with `"required": false` and no `default`, because the stage still writes a declared default into the staged file.

## Verification

Each scenario ran before its code.

| Scenario | Result without the change |
| --- | --- |
| skill that the model reads | the result held `Note: ${user_config.note}` |
| refused skill | each read returned the file, and the later write failed with `Permission to use Write has been denied.`, so the skill had started |
| command that the model runs | `run_plugin_command returned: Note: ${user_config.note}` |
| refused command | `run_plugin_command returned: Count: ${user_config.count}`, and the later write was denied |
| fork that `run_plugin_command` starts | the child read `task Note: ${user_config.note}` |
| background fork that `run_plugin_command` starts | the launch had the task `Note: ${user_config.note}` |
| background fork with `{previous}`, real child | the task held `Keep  and {task} as they are.`, and the value had lost its `{previous}` too |
| child in Pi's own process | the child read `Note: ${user_config.note}` and `Project: ${CLAUDE_PROJECT_DIR}` |
| guard: typed command that forks, run once without `fill` in `renderTypedContent` | the child read a mark in place of the value |
| guard: fork that a read starts, run once without `fill` in `modelContentFill` | the scenario failed |

The checks of the refused read that nothing starts are not empty. With the start switched on once for a refused read, the write was denied, and a run without the check of the model calls found two `claude-skill-hooks` entries.

Closing checks, all green:

- Adapter profile: `model-reads`, `model-runs`, and `invocation` (39 scenarios); `skill/options` (16); `skill/fork` (41); `slash-command/fork` and `fork-background` (8); `foreground-children`, whose file is unchanged (14); the name filter `gives its child a saved value letter for letter` (6).
- Builtin profile: the real child of a background fork (1 scenario).
- Direct coverage of the seven changed sources is full.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features` passed. The commit hook was green for each commit. No check was skipped.

## Deviations from Plan

- **Another proof that a refused start changes no setting.** The plan uses `effort: high` and the absence of a `claude-run-settings` entry. The model of these feature files does not reason, so an effort writes no such entry there, and the check would always pass. Both refused scenarios use `disallowed-tools: Write` and a write that succeeds after the refusal.
- **A child that starts after the main session ended gets no handler.** The plan registers the handler in every case. An existing test pins that such a late child gets nothing, and the handler could do nothing there.
- **`SkillReadFillPorts`** is an extra exported type, which `index.ts` needs for the parameter of `createChildHooksOffering`.
- **Two commits needed a second try.** The hook stopped the Task 2 commit for a type error in a new test and the Task 3 commit for a test without an assertion that the linter can see. I corrected both tests. No check was weakened.

**Impact on plan:** none on scope. `domain/option-fill.ts` needed no change.

## Issues Encountered

- The worktree setup had changed `package-lock.json`. I restored it before the first commit, and no commit holds it.

## Questionable decisions

1. **The session id and the effort in a child of Pi's own process.** `${CLAUDE_SESSION_ID}` shows the id of the main session, as the child's hooks do (D-PG6-01). `${CLAUDE_EFFORT}` shows the child's own level, because the child's model reads the text. The alternative is the child's own id. Cost to change: one line.
2. **A read whose filled text passes 4,000,000 characters keeps the file's text,** with one debug line. The model then sees the reference as written. D-PO2-07 names only a refused value, a record, and a store. The alternative is the size message as an error, as in `run_plugin_command`. Cost to change: one branch.
3. **A refused skill also replaces the text of a PostToolUse hook with the reason.** Otherwise the model works from a skill that did not start and does not know why. With usable values, the hook's text stays. The alternative keeps the hook's text in both cases. Cost to change: small.
4. **A read result with hook feedback in a second part stays as it is.** The model gets no fill and no reason there, as before this plan. Once the stage writes no defaults, it sees the reference where it saw the default. The alternative is to fill the first part. Cost to change: medium.
5. **The background lane escapes `{previous}` for the installed release of pi-subagents.** A release that no longer replaces it would show `{prev{previous}ious}` to the child. The scenario with a real child would then fail. The alternative is to wait for a change in pi-subagents. Cost to change: one line.
6. **The child of an agent hook gets the read fill too.** It runs no plugin hook (D-FCH-05), but the fill is no hook, and a skill with raw references helps no check. The alternative is to leave these children out. Cost to change: small.
7. **Accepted limit: a child of Pi's own process without the offer reads the staged file as it is.** It sees `${user_config.KEY}`, and a refused value does not stop its read. No value reaches it, and no setting, hook, or command of the skill starts there. pi-subagents offers no other way into such a child (D-FCH-01). The cases are:
   - pi-subagents' registry has an unknown shape or no place for the entry.
   - A capability ceiling denies extensions or cannot be read.
   - Another open session of the same process made its offer first.
   - The main session ended or reloaded. This also covers the later reads of a child that goes on.
   - This extension never reaches the child, such as one that a background child starts in its own process, or an agent that pi-dynamic-workflows runs in its own way.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- OPTUSE-02 and OPTUSE-03 are met for typed starts, starts by the model, and forks. Agent files are the work of a sibling plan, so do not tick the requirements off yet.
- The documents must name the limits of decisions 4 and 7, and the request to pi-subagents about `{previous}`.

## Self-Check: PASSED
