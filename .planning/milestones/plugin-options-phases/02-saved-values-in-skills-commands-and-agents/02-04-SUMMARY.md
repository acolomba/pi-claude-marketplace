---
phase: 02-saved-values-in-skills-commands-and-agents
plan: 04
subsystem: plugin-options
tags: [userConfig, pluginConfigs, skills, commands, staging, frontmatter, option-values]
requires:
  - "domain/option-fill.ts: the fill of each start (plans 02-01 and 02-02)"
  - "bridges/agents/option-body.ts: the saved values in agent files (plan 02-03)"
provides:
  - "The staged file of a skill and of a command keeps each ${user_config.KEY}, and each start fills the body"
  - "One reload after configure or a hand edit brings the new value to a hook, an MCP server, a skill, a command, and an agent"
  - "edge/skill-read.ts: a read result with hook feedback gets the fill, the refusal, the start, and the fork of any other read"
affects: [documentation]
actuals:
  tokens: 39000
  tasks: 4
  commits: 4
plan_head_before: 7c2c325c65012ab29a76624db9b136dd4ce76a1f
plan_head_after: 17f9a34307ab0467295fbb759e504d04c4028a4f
tech-stack:
  added: []
  patterns:
    - "The stage writes path variables and names only; option values belong to the start"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/bridges/skills/types.ts
    - extensions/pi-claude-marketplace/bridges/commands/stage.ts
    - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
    - extensions/pi-claude-marketplace/bridges/commands/types.ts
    - extensions/pi-claude-marketplace/domain/option-fill.ts
    - extensions/pi-claude-marketplace/domain/argument-substitution.ts
    - extensions/pi-claude-marketplace/shared/vars.ts
    - extensions/pi-claude-marketplace/shared/errors-bridges.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/plugin/options.feature
    - features/skill/options.feature
    - features/skill/model-reads.feature
    - features/slash-command/run-tool-limits.feature
    - docs/output-catalog.md
key-decisions:
  - "A read with hook feedback also starts the fork of a skill that forks"
  - "A read result with an image part keeps its content"
requirements-completed: []
coverage:
  - id: D1
    description: "After configure or a hand edit and one reload, all five kinds of a plugin's parts use the new value, under both MCP implementations"
    requirement: OPTUSE-05
    verification:
      - kind: automated_ui
        ref: "features/plugin/options.feature#After configure and one reload, every part of a plugin uses the new value (D-PO2-01, D-PO2-05)"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/options.feature#After a hand edit and one reload, every part of a plugin uses the new value (D-PO2-01, D-PO2-05)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The staged file keeps the reference, also after an update or a reinstall of a file that release 0.24 staged"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/skill/options.feature#A skill that an earlier release staged follows the saved value after one reinstall (D-PO2-08)"
        status: pass
      - kind: unit
        ref: "test/bridges/commands/staged-command.test.ts, test/bridges/skills/stage.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "No field takes an option value, and a path or a name that would change a field is still refused"
    requirement: OPTUSE-03
    verification:
      - kind: automated_ui
        ref: "features/slash-command/run-tool-limits.feature#A command whose limits name an option limits no folder (D-PO2-06)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/run-tool-limits.feature#A command whose two limits name a project folder with a # refuses a write into it (D-RG17-09)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/options.feature#The model's list of skills shows a description with its option reference (D-PO2-06)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A skill read with hook feedback shows the saved value and starts the skill's tool limit"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/skill/model-reads.feature#A skill that the model reads shows its saved value and keeps its tool limit when a read hook adds feedback (D-PO2-01, D-CF5-11)"
        status: pass
      - kind: unit
        ref: "test/edge/skill-read.test.ts"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 04: References stay in the staged files Summary

**The staged file of a skill and of a command keeps `${user_config.KEY}`, so one reload after `configure` or a hand edit brings the new value to a plugin's hooks, MCP servers, skills, commands, and agents.**

## Performance

- **Completed:** 2026-12-26
- **Tasks:** 3, and the extra task of the dispatch
- **Files modified:** 31

## Accomplishments

- The stage of a skill and of a command writes the path variables and the names, and no option value. Each start fills the body.
- No field of a skill or a command takes an option value (D-PO2-06). A path or a name that would change the keys, the tool limits, or the agent is still refused, and the refusal now names only paths and names.
- A file that release 0.24 staged gets its reference back with one `reinstall --keep-data` or an update (D-PO2-08).
- The pass that wrote options into content is removed: `substituteClaudeContent`, `ClaudeContentOptions`, and the member `options` of `StageSkillsInput`, `StageCommandsInput`, and `StagedCommandContext`.
- A skill read whose result also holds hook feedback now gets the fill, the refusal, the start of settings and hooks, and the fork. Its feedback parts stay in place.

## Task Commits

1. **Task 1: The staged skill keeps its references** - `a264406` (feat)
2. **Task 2: The staged command too, and all five kinds** - `0f18888` (feat)
3. **Task 3: The refusal names what install still writes** - `3813b48` (fix)
4. **Extra task: a skill read with hook feedback** - `17f9a34` (fix)

## Names for the next plans

```ts
// bridges/skills/types.ts, bridges/commands/types.ts: `options` is gone from
// StageSkillsInput and StageCommandsInput
// shared/vars.ts exports only substituteClaudeVars and ClaudePluginVars
// domain/option-fill.ts: sensitiveOptionText is private there
// StagedFrontmatterChangedError: "<label> cannot be staged, because writing paths and names
// into its frontmatter would change its keys, its tool limits or its agent"
```

New steps:

- `the staged skill {string} of the {word} scope holds {string} in place of {string}, as an earlier release wrote it`
- `the scripted model plays these steps, then calls the tool {string} of the hooks' stub mcp server {string} of the plugin {string} through the mcp implementation with {string}, and replies {string}:`
- `the last model call receives these messages under the mcp implementation:`

## Verification

| Scenario | Result without the change |
| --- | --- |
| list of skills shows the reference | the list held `Reports in fast mode.` |
| skill that an earlier release staged | the last start read `The skill works for core.` |
| five parts after `configure` (both profiles) | `run_plugin_command returned: The command works for core.` |
| five parts after a hand edit (both profiles) | the same line |
| option in the argument hint of a limit on every tool | the install was refused: `writing plugin options, paths and names`, `Map keys must be unique` |
| limits that name an option | `write failed: File is in a directory that is denied by your permission settings.` |
| refused reinstall and refused update | the cause still read `because writing plugin options, paths and names into its frontmatter` |
| guard: project folder with a `#`, run once with an empty list in place of `nodes` | the install was refused: `command "demo:guard" cannot be staged` |
| read hook feedback | the model read `Note: ${user_config.note}`, and the limited `write` returned `Successfully wrote to notes.txt` |

- In the first run of the two scenarios for five parts, the hook, the agent, and the skill already had the new value. Only the command failed, as the plan expected.
- Closing runs, adapter profile: all feature files of the plan's verification passed. `run-tool-limits.feature` of skills and commands, `skill/hooks.feature`, the two `lifecycle.feature` files, `slash-command/frontmatter.feature`, and `hook/foreground-children.feature` passed too. In total 353 scenarios.
- Closing run, builtin profile: `features/plugin/options.feature`, 2 scenarios passed.
- Direct coverage of the 12 changed sources is full. `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features` passed. The commit hook was green for each commit.

## Deviations from Plan

- **Unit tests came after the code.** I saw the scenarios fail first and wrote the unit rows after the code. The nine new tests of `skill-read.test.ts` were also run against the old source, and all nine failed. The new rows of the stage, install, and swap tests were not run against the old source. There are no separate commits for failing tests.
- **Three files outside `files_modified` changed, for the extra task:** `edge/skill-read.ts`, `test/edge/skill-read.test.ts`, and `features/skill/model-reads.feature`.
- **`test/domain/option-fill.test.ts` did not change.** Its rows already pin the fixed text of a sensitive option.
- **Some unit rows are gone.** The stage tests of skills and commands had one row for each dangerous option value. No option value reaches the stage now, so they have one row for each kind of result, with a folder name. `test/domain/skill-source-frontmatter.test.ts` still holds the full value list for `fillSkillSource`.
- **One wrong command.** I once started the adapter profile with no feature file, which plays the whole profile. I stopped it after ten minutes and used nothing of it.

**Impact on plan:** none on scope.

## Issues Encountered

- The extra task closed more than a wrong text. Before it, a skill's `disallowed-tools`, hooks, and fork did not start when a PostToolUse hook gave feedback on the read. That is older than this phase.

## Questionable decisions

1. **A read with hook feedback also starts the fork of a skill that forks.** The model gets the fork's result, and then the hook's feedback. The dispatch names only settings and hooks. Without the fork, the body would reach the main session, which is not what the author asked for. The alternative is the fill alone. Cost to change: one condition.
2. **The refusal keeps the hook's feedback, as the dispatch asks.** The model then reads feedback on a text that it does not see. The alternative is the reason alone. Cost to change: one line.
3. **A read result with an image part stays as it is.** Pi gives an image only for an image file, and a hook's feedback is always text. If another extension adds an image to a skill read, the model sees the reference as written. The alternative is to fill that read too. Cost to change: one condition.
4. **Nothing warns about a `disallowed-tools` entry that names an option.** The entry limits no tool, as in Claude Code (D-PO2-06). The author sees no message at install. The alternative is an install line, like the one for a dropped field. Cost to change: small.
5. **No scenario shows a command that a path refuses at install.** The older scenario for it used an option, and it now shows the opposite. The two refused skills in `skill/options.feature` and the unit rows of `staged-command.test.ts` cover the refusal. The alternative is one more scenario with a folder name. Cost to change: small.
6. **Accepted limit of the plan: a line that another extension sends with Pi's `expandPromptTemplates: true` shows the reference.** Pi then puts the staged file into the message itself. Before this plan, the default stood there. The documents must name it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

The documents still describe the old stage. Plan 02-05 must change these places:

- `docs/env-vars.md` lines 9, 51, and 365. Line 9 names `substituteClaudeContent`, which is gone.
- `docs/skills-commands-compatibility.md` lines 46, 174, and 467. Line 174 points to `slash-command/run-tool-limits.feature:170`, whose scenario now says that such a limit limits no folder. For a limit with a path, point to the last scenario of that file.
- `docs/skills-commands-compatibility.md` line 176 points to `skill/run-tool-limits.feature:1452`, which is not the first line of a scenario. This plan did not change that file.
- `.planning/codebase/ARCHITECTURE.md`, section "Option Values": skills, commands, and agents no longer get only the defaults.
- The limits of decisions 4 and 6, and of the decisions 4 and 7 of plan 02-02. Decision 4 of plan 02-02 is closed by `17f9a34`.

## Self-Check: PASSED
