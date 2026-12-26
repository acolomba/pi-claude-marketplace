---
phase: 02-saved-values-in-skills-commands-and-agents
plan: 03
subsystem: plugin-options
tags: [userConfig, pluginConfigs, agents, agents-index, session-start, option-values]
requires:
  - "domain/option-fill.ts: the choice of the text for one option"
  - "persistence/saved-options.ts: readSavedOptions; persistence/state-io.ts: recordedOptionsOf"
  - "orchestrators/skill-hooks.ts: recordedPlugins"
provides:
  - "domain/option-fill.ts: fillAgentOptions, which fills an agent's text in one pass and never throws"
  - "bridges/agents/option-body.ts: the stored template and hash of an agent's text"
  - "bridges/agents/grant-rewrite.ts: one pass for grant forms and option values"
  - "The agents and the MCP servers of an install or update get the same saved values"
affects: [the stage of skills and commands, documentation]
actuals:
  tokens: 42000
  tasks: 3
  commits: 3
plan_head_before: 4fdfc0e88642375d440d49c4838f7471052db152
plan_head_after: bf6e2cebbd34f92ac3b2bffd7fcd5051eef3d3db
tech-stack:
  added: []
  patterns:
    - "An index row stores the text with its references and the hash of the text as written, so a load can write it again and can tell a user's edit"
    - "The unlocked check and the locked pass ask one pure function"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/agents/option-body.ts
    - test/bridges/agents/option-body.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/option-fill.ts
    - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
    - extensions/pi-claude-marketplace/bridges/agents/stage.ts
    - extensions/pi-claude-marketplace/bridges/agents/types.ts
    - extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts
    - extensions/pi-claude-marketplace/bridges/agents/index.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/agent/options.feature
    - features/step_definitions/agent/listing.steps.ts
key-decisions:
  - "A row whose plugin has no enabled record keeps its text"
  - "A state.json that does not load keeps the texts and still lets a grant swap run"
requirements-completed: []
coverage:
  - id: D1
    description: "An agent, and a skill that it preloads, show a saved value letter for letter, and no command in the value runs"
    requirement: OPTUSE-02
    verification:
      - kind: automated_ui
        ref: "features/agent/options.feature#An agent runs with a saved value letter for letter, and no command in it runs (D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/agent/options.feature#A saved value that names a skill of the plugin stays as the user wrote it in an agent (D-PO2-02)"
        status: pass
      - kind: automated_ui
        ref: "features/agent/options.feature#An agent shows a saved value letter for letter in a skill that it preloads, and a new value after one reload (D-PO2-02, D-PO2-05)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A refused value gives the option reference back, and a sensitive option gives the fixed text"
    requirement: OPTUSE-03
    verification:
      - kind: automated_ui
        ref: "features/agent/options.feature#An agent goes back to the option reference when the saved value no longer fits (D-PO2-07)"
        status: pass
      - kind: unit
        ref: "test/domain/option-fill.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "One reload writes a changed value into the agent file, a reinstall writes it at once, and a user's edit stays"
    requirement: OPTUSE-05
    verification:
      - kind: automated_ui
        ref: "features/agent/options.feature#An agent gets a changed option value after one reload (D-PO2-05)"
        status: pass
      - kind: automated_ui
        ref: "features/agent/options.feature#A reinstall writes the saved value into the agent at once (D-PO2-01)"
        status: pass
      - kind: automated_ui
        ref: "features/agent/options.feature#An agent file that the user edited keeps its text after a saved value changed (D-PO2-05)"
        status: pass
      - kind: unit
        ref: "test/bridges/agents/grant-rewrite.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/mcp/agent-grants-step.test.ts"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 03: Saved option values in agent files Summary

**An agent file holds the option values that the user saved, and the start of a session writes a changed value into it, because the agents index stores the text with its references and the hash of the text as written.**

## Performance

- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 30. One of them, `test/orchestrators/plugin/enable-disable.test.ts`, is not in the plan's `files_modified`.

## Accomplishments

- Install, update, reinstall, and enable write the saved values of that moment into the agent files.
- The value goes in last, after the names are rewritten and the preloaded skills are added. So no step reads a value, and the frontmatter is the same for each value.
- `session_start` writes a changed value into the file, with and without an active MCP implementation. A new grant form and a new value go out in one rename.
- A start with no changed value takes no lock and writes no file. An index with no agent that names an option reads neither `state.json` nor the store.
- The step keeps a text that the user edited, a project that Pi does not trust, both scopes while they are one folder, a scope of another generation, and a row of release 0.24. It does nothing in a background child.

## Task Commits

1. **Task 1: The agent shows the saved value, and the new value after one reload** - `addee58` (feat)
2. **Task 2: What the step leaves alone, and refused values** - `a93d0b6` (test)
3. **Task 3: Preloaded skills, and every way that stages an agent** - `bf6e2ce` (feat)

## Names for the next plans

```ts
// domain/option-fill.ts; every earlier export is unchanged
function fillAgentOptions(template: string, options: ResolvedOptions): string; // never throws

// persistence/agents-index-schema.ts; schemaVersion stays 1
optionBody?: { template: string; writtenHash: string }

// bridges/agents/option-body.ts
type AgentOptionBody = NonNullable<AgentsIndexEntry["optionBody"]>;
function stagedOptionBody(template, options: ResolvedOptions | undefined): { body; stored: AgentOptionBody | undefined };
function nextOptionBody(stored, body, options): { body; stored } | undefined; // undefined: the user edited it

// bridges/agents/grant-rewrite.ts, through bridges/agents/index.ts
interface AgentRewriteInput { active: McpImplementationId | undefined; loadOptions: () => Promise<AgentOptionsLookup> }
function needsAgentRewrite(locations, input): Promise<boolean>;           // was needsAgentGrantRewrite
function rewriteAgents(locations, input, ops, assertLockHeld): Promise<void>; // was rewriteAgentGrantForms

// changed inputs
StageAgentsInput.options and ConvertAgentInput.options: ResolvedOptions | undefined
ReadSkillPreloadsInput has no `options` any more
```

- In `install-outcome.ts`, `InstallLedgerContext.options` holds the resolved options with the saved values. The agents phase and the MCP phase use it. The skills phase and the commands phase still resolve the declared defaults themselves.
- In `update-swap.ts`, `prepareUpdateHandles` has `defaults` for skills and commands, and `options` for agents and MCP servers.
- `substituteClaudeContent` in `shared/vars.ts` has no caller in the agents bridge any more. The skills and commands bridges still use it.

## Verification

| Scenario | Result without the change |
| --- | --- |
| letter for letter | the child read `Follow this note: ${user_config.note}` |
| changed value after one reload | the first child read the reference, so the reload was not reached |
| value that names a skill | the child read the reference |
| reinstall writes the value at once | the file held the reference |
| preloaded skill | the first child had the value; the second child still read the first value, not `Note: blue` |
| guard: value no longer fits, run once with a lookup that skips a plugin with a refused value | the file held `Count: 3` |
| guard: the user's edit, run once without the hash test | the file held `Follow this note: blue` |

- The two guards passed on their first run, because Task 1 already held their rules. Each rule was switched off for one run and then put back.
- Closing runs, adapter profile: the four agent feature files and `features/mcp-server/agent-grants.feature`, 54 scenarios passed. Builtin profile: `agent-grants.feature`, 11 scenarios passed. `features/skill/fork.feature` also runs on agent files with options, so I ran it too: 39 passed.
- Direct coverage of the 12 changed sources is full. The 1734 unit tests of the changed test files passed.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features` passed. The commit hook was green for each task commit.
- `apply` and `reset` have no agent case of their own. Both stage a plugin through the install ledger, which "D-PO2-01: the agents phase writes a saved value, and keeps the reference of one that does not fit" in `install-outcome.test.ts` covers.
- "D-PO1-03 / D-PO1-05: a swap gives its skill the default of an option and judges its servers by the saved value" is unchanged and passes.

## Deviations from Plan

- **Unit tests came after the code in Task 1.** I ran the four scenarios first and saw them fail. I wrote the unit rows after the code, so nobody saw those rows fail. There are no separate commits for failing tests.
- **The rows for the pass are in Task 1's commit**, not in Task 2's. The hook needs full coverage of the changed pass, and the shared seeds file had to go into one commit only.
- **`enable-disable.test.ts` changed**, although it is not in `files_modified`. The plan asks for a row about an enable, and that file owns the enable.
- **Two debug lines are shorter:** `rewrite check skipped` and `rewrite skipped` replace `grant rewrite check skipped` and `grant rewrite skipped`, because the pass now writes more than grants. One existing test changed its expected text.
- **A new debug line:** `agent <name>: the user edited the text, so it keeps its option values`. Only the locked pass writes it, so a start with no other work stays silent.
- **The test "with no active implementation, reads nothing from the context"** is replaced, as the plan says. Two cases now cover that state: a changed value is written, and a scope without options stays untouched.
- **`types.test.ts` and `grant-forms.ts` did not change.** The compiler already checks the new optional member.

**Impact on plan:** none on scope.

## Issues Encountered

None.

## Questionable decisions

1. **An agent file that the user edited keeps the old value, and no message says so.** The value comes back after an update or a reinstall, which also removes the edit. The alternative is a warning at each load. Cost to change: medium, one notice kind.
2. **A disabled plugin, or an agent whose plugin has no record, keeps its text.** A disabled plugin has no agent file in normal use, so this concerns only leftovers. Cost to change: one condition in `agent-grants-step.ts`.
3. **The step reads the store itself at each session start** and does not use the values that `createContentOptions` holds, because that holder loads later, in `resources_discover`. An edit between the two reads gives agents and skills different values until the next reload. Cost to change: medium.
4. **A failed read of `state.json` is not tried again in the same start.** Without this rule, the locked pass would write the same debug line a second time. Cost to change: small.
5. **The hash of the text with the values stands in `agents-index.json`.** Someone who can read that file can also read the agent file, which holds the values as text. A sensitive value reaches neither file. Cost to change: high, because the hash tells a user's edit.
6. **A character that UTF-8 cannot hold becomes U+FFFD in the file.** The hash covers bytes, so no load writes the file again for this reason. Cost to change: none is useful.
7. **The agent file of a project holds the user's own value as text in `.pi`.** This is T-02-19, which the plan accepts. The documents must say it.
8. **The step depends on an order in Pi:** pi-subagents reads the agent files after every `session_start` handler ended. The scenarios check this for the installed release only.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- OPTUSE-02, OPTUSE-03, and OPTUSE-05 are met for agents. The other plans of this phase share them, so do not tick them off yet.
- The documents do not describe agent values yet. They must name the user's edit (decision 1) and the project file (decision 7).

## Self-Check: PASSED
