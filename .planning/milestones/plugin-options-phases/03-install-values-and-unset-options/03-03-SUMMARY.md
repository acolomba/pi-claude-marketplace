---
phase: 03-install-values-and-unset-options
plan: 03
subsystem: plugin-options
tags: [userConfig, unset-options, hooks, skills, commands, agents, mcp]
requires:
  - "Plan 03-01: a plugin with an unset required option installs without --partial"
  - "domain/user-config.ts: ResolvedOptions.unsetRequired, unsavableOptionsOf"
  - "shared/option-remedies.ts: optionRemedies"
provides:
  - "shared/errors-bridges.ts: UnsetPluginOptionError(key, remedies)"
  - "domain/user-config.ts: unsetOptionError, the one text for an option that is not set"
  - "domain/user-config.ts: unsetHookVariables"
  - "A hook, a skill, or a command that needs an unset required option does not start and names configure and /reload"
affects: [documentation on hooks, sensitive options, install --config]
actuals:
  tokens: 22400
  tasks: 3
  commits: 4
plan_head_before: 6de2b62cb87037b8550ff6284bfd5eb32c841d4f
plan_head_after: dc382ffe1fbc82471069c7791508b5dd6a7d51c6
tech-stack:
  added: []
  patterns:
    - "One builder makes the text of an unset option for hooks, skills, and commands"
    - "Two hooks of one event run side by side, so a scenario compares their runs in any order"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/errors-bridges.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/domain/option-fill.ts
    - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
    - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
    - features/plugin/options.feature
key-decisions:
  - "A hook that names only the variable of an unset required option does not start"
  - "A refused value is reported before an option that is not set"
requirements-completed: []
coverage:
  - id: D1
    description: "A hook that needs an unset required option, by its reference or by its variable, does not start and says how to set it; the other hooks run"
    requirement: OPTREQ-03
    verification:
      - kind: automated_ui
        ref: "features/hook/options.feature#A hook that needs an unset required option starts only after the user set it (D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/hook/options.feature#A hook that needs a sensitive option that is not set says why it gets no value (D-PO3-04)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/spawn-helpers.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A skill or a command that names an unset required option does not start in any way: typed, read by the model, run by the model, or as a fork"
    requirement: OPTREQ-03
    verification:
      - kind: automated_ui
        ref: "features/skill/options.feature#A typed skill that needs an unset required option does not start (D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/options.feature#A typed command that needs an unset required option does not start (D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/model-reads.feature#A skill that the model reads gives the refusal in place of its text (D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/slash-command/model-runs.feature#The model gets the refusal of a command that needs an unset required option (D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/fork.feature#A forked skill that needs an unset required option starts no subagent (D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/skill/options.feature#A skill keeps the fixed text of a sensitive option that is required and not set (D-PO3-04)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Install, refusal of the parts that need the value, configure, and one reload, under both MCP implementations; a saved empty text refuses no part"
    requirement: OPTREQ-03
    verification:
      - kind: automated_ui
        ref: "features/plugin/options.feature#A plugin installs without its required value, refuses only the parts that need it, and works after configure and one reload (D-PO3-01, D-PO3-02, D-PO3-04)"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/options.feature#A saved empty text refuses no part of a plugin (D-PO3-04)"
        status: pass
    human_judgment: false
duration: 40min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 03: Parts that need an unset option Summary

**A hook, a skill, or a command that needs a required option with no value does not start. The answer names the option, `/claude:plugin configure`, and `/reload`. Every other part of the plugin works, and after configure and one reload all parts do, under both MCP implementations.**

## Performance

- **Duration:** about 40 minutes
- **Completed:** 2026-12-27
- **Tasks:** 3, in 4 commits
- **Files modified:** the 19 files of the plan's `files_modified`, and no other file

## Accomplishments

- Hooks: a hook that names an unset required option by `${user_config.KEY}` or by `CLAUDE_PLUGIN_OPTION_<KEY>` does not start. The old text that named `/plugin manage` is gone. The other hooks of the event run.
- Skills and commands: each way to start one refuses with the same sentence. This covers a typed line, a read by the model, `run_plugin_command`, and a fork.
- Agents keep the reference, and MCP servers are held back, both as before.
- A sensitive option refuses a hook with the sentence that says that it cannot be saved yet. In a skill, a command, and an agent it keeps its fixed text.
- A saved empty text is a value. It refuses no part.

The sentence:

```text
Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.
```

## Task Commits

1. **Task 1: Hooks** - `5fc41d8` (feat)
2. **Task 2: Skills and commands** - `06d9392` (feat)
3. **Task 3: All steps under both MCP implementations** - `1c6dc0c` (test, order of two parallel hooks) and `dc382ff` (test)

## Names for the next plans

```ts
// shared/errors-bridges.ts
class UnsetPluginOptionError extends Error { constructor(key: string, remedies: readonly string[]) }

// domain/user-config.ts
function unsetOptionError(plugin: string, key: string, options: ResolvedOptions): UnsetPluginOptionError;
function unsetHookVariables(options: ResolvedOptions): readonly string[]; // required, no value, and no other key fills the variable
```

- **Correction for the document on hooks (plan 03-07).** The threat row T-03-14 says that the user sees the notice at each run. That is wrong. A start failure shows once for each event and command until the next load (D-PG5-12, `showHookNotice` in `bridges/hooks/dispatch.ts`). A guard hook that does not start blocks nothing, unless its author set `onFailure` to `block`, and after the first notice nothing on the screen says so.
- `docs/hooks-compatibility.md` (near line 1364, "A hook run that names an option with no value does not start") still holds the old text. It must also say that the variable of a required option refuses the hook, and that the variable alone of an optional one does not.
- The model calls of a scenario are numbered over all its turns, so the first child of the second turn is not call 2.
- `orchestrators/skill-invocation.ts` and `orchestrators/command-invocation.ts` needed no change: both know the error through `isStartRefusal`.

## How the scenarios failed before the code

Task 1, a run with 34 scenarios and 3 failures:

- "A hook that needs an unset required option starts only after the user set it": the runs held one more run of `variable-hook`, with an empty argument.
- "A hook that needs a sensitive option that is not set says why it gets no value": the same additional run.
- "An exec-form hook that names an option that its plugin does not declare does not start": the notice held the old text with `Open /plugin manage`.

Task 2, a run with 49 scenarios and 4 failures, and the fork alone:

- The typed skill and the typed command: Pi answered `started` in place of `handled`.
- The read by the model: `read returned:` with the text and `${user_config.token}` in place of `read failed:`.
- `run_plugin_command`: `returned: Token: ${user_config.token}` in place of `failed:`.
- The fork: `/skill:demo-options emitted no claude-plugin payload`, because the fork started. It failed in the same way with the rule switched off once.

Task 3, the first scenario, with old code put back once:

- Step 3 (hooks), with the old `spawn-helpers.ts` and `errors-bridges.ts`: the notice held the old text with `Open /plugin manage`.
- Step 4 (skill and command), with the rule for unset options taken out of `chooseOption`: `run_plugin_command returned: The command works for [${user_config.team}].` in place of `failed:`. The run stops there, so the typed skill and the typed command of this scenario did not get their turn. Their own scenarios of Task 2 failed before the code.
- With only the new conditions taken out of `spawn-helpers.ts`, step 3 passed. Its hook uses the reference, which an older rule refuses too. The hook that names the variable is proven by the scenario of Task 1.

Guards, which passed before the code as the plan marks them: "A hook gets a saved empty text", "A skill keeps the fixed text of a sensitive option that is required and not set", and "A saved empty text refuses no part of a plugin". The third one was written after the code, so it was not run on the old code. No rule was switched off for these three.

## Checks

- Adapter profile: `hook/options` 18; `hook/failures`, `skill/options`, `skill/model-reads`, `slash-command/options`, `slash-command/model-runs`, `agent/options` 73; `skill/fork` 42; `slash-command/fork` and `fork-background` 8; `plugin/options` 31. All passed.
- Builtin profile: `plugin/options`, `mcp-server/options`, `mcp-server/builtin-options` 21. All passed.
- `npm run test:coverage:direct --` with the 5 changed source files, `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`: exit 0.
- The commit hook ran `check:commit` green for each of the four commits. `npm run check` was not run, as the plan says.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Two scenarios of Task 1 expected an order that nothing promises**

- **Found during:** Task 3, when the same table failed under the builtin profile
- **Issue:** The hooks of one event run side by side, so their records can come in either order. Two scenarios of `features/hook/options.feature` compared them in a fixed order and could fail by chance.
- **Fix:** Both use the step that compares the runs in any order.
- **Commit:** `1c6dc0c`, a commit of its own

### Differences between the plan and the code

- **`domain/user-config.ts` exports one function more than the plan names.** `unsetHookVariables` stands beside `hookVariableRefusals` and answers the same question for unset options.
- **The notice for an undeclared key is cut in the middle of its last sentence.** The limit of 200 characters counts the prefix `Failed to run: `. The plan expected a cut.
- **The fork scenario proves in another way that no child ran.** It sends a prompt after the refusal and compares the model calls, because the step on hook runs needs a turn.
- **In the scenario of Task 3, the typed skill and command come after the prompt.** Pi runs `UserPromptSubmit` for a typed line too, and the notice of the hook shows once only. In the plan's order, the typed line would take the notice.

## Questionable decisions

1. **A hook that names only the variable of an unset required option does not start.**
   - What the user sees: the notice, where Claude Code runs the hook with the variable missing.
   - Why: D-PO3-04 asks for it. The hook would work with an empty value.
   - Alternative: run it as Claude Code does. Cost to change: one line in `unusableOptions` and two scenarios.
2. **A script file that reads the variable still runs when the hook's command does not name it.**
   - What the user sees: no notice, and a script without its value.
   - Why: only the command text is read. Nobody can know what a script reads.
   - Alternative: refuse every hook of a plugin with an unset required option. That would stop hooks that need no option.
3. **The sentence says "to save a new value" also when no value was ever saved.**
   - What the user sees: slightly odd wording.
   - Why: hooks, servers, and content take their way out from one builder, `optionRemedies`.
   - Alternative: "to set it". Cost to change: one more form in the builder, and the texts of the servers.
4. **A required sensitive option refuses each hook that names it until such an option can be saved.**
   - What the user sees: a hook that cannot start, with the reason.
   - Why: D-PO1-02 and D-PO1-03. Phase 4 lifts it.
   - Alternative: start the hook without the value. The hook would then fail in its own way.
5. **A hook with a reference to an optional option without a value stays refused; a skill or a command is not.**
   - What the user sees: two rules for one reference.
   - Why: Claude Code refuses the hook too, and it leaves the reference in content.
   - Alternative: an empty text in the hook. That differs from Claude Code.
6. **A reference that the user types in the arguments of a skill or command refuses the start too.**
   - What the user sees: a refusal for a skill whose own text names no option.
   - Why: the fill reads the text with the arguments in it, as it does for refused values.
   - Alternative: fill before the arguments go in. Cost to change: the order of the steps in `content-fill.ts`.
7. **When a hook names a refused option and an unset one, the notice names the refused one.**
   - What the user sees: a second notice after the first fault is fixed.
   - Why: one notice names one option, and a refused value is a fault in the user's own file.
   - Alternative: name all options. The limit of 200 characters would cut the text.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The reason for accepting T-03-14 needs a correction: the user sees the notice once for each load, not at each run. See "Names for the next plans".

## Self-Check: PASSED

- The commits `5fc41d8`, `06d9392`, `1c6dc0c`, and `dc382ff` are on the branch.
- Every file under `key-files` exists, and the branch changes only files of the plan.
- No message, test title, or debug line of this plan holds a saved or typed value.
