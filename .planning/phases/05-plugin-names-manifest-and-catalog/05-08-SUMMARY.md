---
phase: 05-plugin-names-manifest-and-catalog
plan: "08"
subsystem: agents
tags: [plugin.json, pi-subagents, model, limits, memory]
requires:
  - phase: 05-07
    provides: componentPrefix and manifest names in resolver results
provides:
  - Agent names, skill preloads and workflow notes under the manifest prefix
  - Whole declared names in version 1 agent rows and file alias checks for agent limits
  - Agent memory paths under the manifest prefix
affects: [05-09, 05-10, 05-11]
actuals:
  tokens: 29501
  tasks: 3
  commits: 3
  plan_head_before: 83c0e47baead6e3237e6f4dec9053775416156c8
  plan_head_after: c5bdb2c818a083c49d94dae5b6884b37ef8dbda4
tech-stack:
  added: []
  patterns: [Separate marketplace ownership from component names]
key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - CHANGELOG.md
    - docs/agents-compatibility.md
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
    - extensions/pi-claude-marketplace/bridges/agents/stage.ts
    - extensions/pi-claude-marketplace/bridges/agents/types.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
    - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
    - features/agent/invocation.feature
    - features/agent/listing.feature
    - features/slash-command/run-tool-limits.feature
    - features/workflow/agent-types.feature
    - test/bridges/agents/convert.test.ts
    - test/bridges/agents/grant-forms.test.ts
    - test/bridges/agents/skill-preload.test.ts
    - test/bridges/agents/stage.test.ts
    - test/bridges/agents/target-check.test.ts
    - test/bridges/agents/types.test.ts
    - test/integration/agents-adapter-grant-conformance.test.ts
    - test/integration/agents-builtin-grant-conformance.test.ts
    - test/integration/pi-subagents-child-launch-conformance.test.ts
    - test/integration/workflow-engine-agent-registry.test.ts
    - test/orchestrators/agent-models/installed-agent.test.ts
    - test/orchestrators/plugin/discover-names.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/run-settings/limit-rules.test.ts
    - test/orchestrators/run-settings/start-limits.test.ts
    - test/persistence/agents-index-schema.test.ts
key-decisions:
  - "D-CPL5-01 keeps the entry for ownership and uses the manifest name for agents."
  - "A comma in a file name suppresses the alias because pi-subagents splits aliases at commas."
  - "D-RG15-01 keeps notes in place when an agent changes name."
patterns-established:
  - "Read declaredName exactly and derive it only for older rows."
requirements-completed: []
coverage:
  - id: D1
    description: The manifest name determines agent files, skill references and workflow diagnostics.
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: "features/agent/listing.feature, features/agent/invocation.feature, features/workflow/agent-types.feature"
        status: pass
    human_judgment: false
  - id: D2
    description: Calls by declared name or file alias use the stored model and respect agent limits.
    requirement: PMNF-02
    verification:
      - kind: unit
        ref: "test/orchestrators/agent-models/installed-agent.test.ts, test/orchestrators/run-settings/start-limits.test.ts"
        status: pass
      - kind: integration
        ref: "features/agent/invocation.feature, features/slash-command/run-tool-limits.feature"
        status: pass
    human_judgment: false
  - id: D3
    description: A renamed agent writes notes in the folder for its manifest name.
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: "features/agent/invocation.feature#An agent keeps its memory in the folder of its plugin.json name"
        status: pass
      - kind: unit
        ref: "test/bridges/agents/convert.test.ts"
        status: pass
    human_judgment: false
duration: 39 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 08: Plugin agent names Summary

**The entry `demo@fixtures` with manifest name `tools` installs `tools:helper` and owns its file, model and index row.**

## Performance

- Started 2026-12-28T08:03:07Z
- Completed 2026-12-28T08:42:32Z
- 39 minutes, 3 tasks, 39 files modified. Token estimate covers the diff only.

## Accomplishments

- Agent listing, preloaded skills, rewritten references and workflow diagnostics use the manifest name.
- Model selection and permission checks recognize declared names and file aliases, including names with colons.
- Project and user memory paths follow the agent name. The compatibility guide and changelog explain how to keep old notes.

## Task Commits

1. **Task 1: name agents after the plugin.json name** - `e075a462c` (feat)
2. **Task 2: find an agent by its whole declared name** - `4ce713e6a` (feat)
3. **Task 3: keep an agent's memory under its plugin.json name** - `c5bdb2c81` (feat)

## Files Created/Modified

The frontmatter lists the complete diff. The agents bridge, index schema and orchestrators changed with their tests, four feature files, the compatibility guide, changelog and D-CPL5-01. No new module or dependency.

## Decisions Made

- The install agents stage and `prepareUpdateAgents` pass `prefix: componentPrefix(entry, resolved)` into `prepareStagePluginAgents`. Both stage and conversion inputs require a string prefix alongside `pluginName`. Discovery receives the prefix. `readSkillPreloads` takes only the prefix for names. `convertAgentGrantForms` carries both names to `convertAgentOrEmpty`. The entry stays in the marker, ownership checks, row, empty-tool error and MCP grants. Re-staging removes a superseded file and refuses another owner's file.
- Install preflight and swap call `discoverGeneratedNames`. The info paths call `previewFileAdvisories`, which passes both names to `previewWorkflowAgentNotes`. Both paths give `workflowAgentNotes` the prefix.
- `ConvertedAgent.declaredName` is required. The stage records it in a version 1 row as optional text. `findInstalledAgent` reaches `scopeRow` and `rowDeclares`. Only a legacy row needs the entry, source and folder check. A malformed declared name of the wrong type fails row validation.
- `agentLimit` stores `fileName: RegExp | undefined`. `agentRefusal` tests exact types and anchored, escaped file names. Each colon matches a colon or hyphen. This conservatively covers ambiguous folder boundaries. Literal hyphens stay literal. No alias is emitted for a comma. The limit tests cover both launch forms and the negative cases.
- `convertAgentOrEmpty` passes the prefix to `agentMemory` and then `agentMemoryPath`. No code moves, copies or deletes notes. The existing path sanitizer preserves distinct names such as `team-demo-helper-0ea12a00`.

## Evidence before each change

1. Listing returned `demo:helper` and `pi-claude-marketplace-demo-helper`.
2. The preload check could not open `pi-claude-marketplace-tools-reviewer.md` (ENOENT).
3. The workflow install reported no diagnostic for `tools:ghost`.
4. With task 1, model call 2 used `faux/faux-1` instead of `faux/claude-haiku-5-5`.
5. With task 1, the declared name was denied, but `pi-claude-marketplace-team:demo-runner` launched a child and caused an unexpected third model call.
6. With task 2, call 2 lacked the expected `tools-keeper/MEMORY.md` path. The converter still passed the entry name for `demo-keeper`.

## Verification

Node 26.15.1. All three commits passed normal hooks, including check:static and Fallow. The tracer passed twice with 73 adapter scenarios, ten direct pairs and four integration files. Task 2 passed 123 adapter and two builtin scenarios. Task 3 passed 54 invocation scenarios and both gates.

On `c5bdb2c81`, all three direct coverage commands passed with 100% lines, branches and functions for every pair. All four peer integration files passed. Parity passed. The feature gate checked 3,953 scenarios and 850 step definitions. The combined adapter run passed all 274 scenarios and 3,895 steps across the five task files plus agent frontmatter, skill fork, agent-tool hooks and foreground children. The builtin profile passed five scenarios and 55 steps. Broader plugin lifecycle and phase checks stay with the orchestrator.

A version 1 row from the unchanged earlier fixture with original model haiku passed both the validator from `83c0e47ba` and the current validator. The isolated loader tests found that model by `demo:plain` and its file alias. All acceptance counts passed. The schema version, lockfile, STATE and ROADMAP are unchanged. No stubs or skipped tests.

## Deviations from Plan

The archive had no 05-08 trial patch. The implementation used the plan's prototype notes and current tree. Final Cucumber checks combined overlapping files once per profile. The full relative plan path in requirements.ready-ids returned no ready IDs and blocked PMNF-02. The manifest.plugin.name ledger row remains open.

## Issues Encountered

Fixed an import placement error, a lint finding for consecutive spaces in a regex and the inferred type of the update test's mixed legacy and current rows. All affected checks passed on retry.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-09. `buildMcpGrants` and `excludeNameFor` in convert.ts still take the entry name. A grant for `mcp__plugin_tools_srv__ping` names no server of this plugin until MCP servers use the prefix too. Do not release this intermediate state.

## Self-Check: PASSED

All three task commits are ancestors of HEAD. The phase directory resolver found the commits through this summary. The subject search alone finds no plan IDs under project commit rules. The coverage classifier passed all three deliverables without errors.
