---
phase: 05-plugin-names-manifest-and-catalog
plan: "07"
subsystem: plugin
tags: [manifest, skills, commands, workflows, permissions]
requires:
  - phase: 05-03
    provides: Manifest name validation
  - phase: 05-06
    provides: Catalog diagnostics and safe display text
provides:
  - Manifest prefixes for skill, command and workflow names
  - Prefix-aware aliases, references and Skill limits
  - Optional installed name on schema version 4
affects: [05-08, 05-09, 05-10, 05-11]
actuals:
  tokens: 108218
  tasks: 3
  commits: 3
  plan_head_before: 344a2bfc8e92a206fd3e13f757251997eb781ca6
  plan_head_after: 766a982a0a197063304f6400a01bfaeebf92e353
tech-stack:
  added: []
  patterns: [Explicit prefix carried with each declared name]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
    - extensions/pi-claude-marketplace/domain/workflow-script.ts
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-01 keeps the marketplace entry as the install key and uses the manifest name for components."
  - "An interrupted update leaves the old prefix on the record. A mismatched file has no trusted name for a Skill limit."
patterns-established:
  - "Use componentPrefix with the resolver result at staging and with the installed record at load."
requirements-completed: []
coverage:
  - id: D1
    description: Install, update, collision checks and staged references use the manifest prefix while preserving the entry key.
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: "features/plugin/install.feature, features/plugin/update.feature, features/slash-command/invocation.feature"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts and test/persistence/state-io.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: Skill aliases and limits handle colons and incomplete updates.
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: "features/skill/aliases.feature and features/slash-command/run-tool-limits.feature"
        status: pass
      - kind: unit
        ref: "test/orchestrators/skill-alias-state.test.ts and test/orchestrators/run-settings/start-limits.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: Workflow discovery and info use the prefix and report unusable names. Long prompt names roll back the install.
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: "features/workflow/listing.feature, features/workflow/refusals.feature and features/plugin/install-rollback.feature"
        status: pass
      - kind: other
        ref: "CI=1 npm run --silent check:parity"
        status: pass
    human_judgment: false
duration: 38 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 07: Plugin Names, Manifest, and Catalog Summary

**Installing `demo@fixtures` with `name: tools` in plugin.json gives users `/skill:tools-review`, `/tools:deploy` and `/tools:hello`. Plugin management still uses `demo@fixtures`.**

## Performance

- Started 2026-12-28T07:04:24Z
- Completed 2026-12-28T07:42:26Z
- Duration 38 min
- Three tasks and 55 files before this summary
- The token estimate counts the diff, selected reading and captured verification output at four characters per token. It excludes some reads and hook output.

## Accomplishments

- Installs and successful updates record a distinct manifest name. Name conflict checks, staged files and body references agree.
- Qualified aliases and permissions use the whole prefix. A stale record cannot supply a trusted name for a mismatched file.
- Workflow commands and previews use the manifest name. An incompatible workflow prefix gives a readable refusal. A command file name over the filesystem limit triggers rollback.

## Task Commits

1. **Task 1: name skills and commands after the plugin.json name** - `f2fcb5c5f` (feat)
2. **Task 2: match skill rules and aliases by the plugin.json name** - `2e23def42` (feat)
3. **Task 3: name workflows after the plugin.json name** - `766a982a0` (feat)

## Files Created/Modified

The commits changed 19 source files, 23 test files, seven feature files, the marketplace ledger and its rendered page, two compatibility guides, CHANGELOG.md and the decision register. No new source module or dependency was needed.

## Decisions Made

D-CPL5-01 preserves the entry in config, record keys, plugin rows, error attribution, hook storage, data and clone paths, dependency names and tags. Names compare exactly, including case and Unicode composition. RN-3 still refuses a second owner of the same generated component. No state migration runs on load.

## Callers and contracts

- `resolveStrict` takes `preflightStages` metadata through `materializableFields` to the installable and partially available arms. The unavailable arm has no `manifestName`. `runStructuralStages` gives `resolveSkillHooks` the prefix for skill deduplication.
- `componentPrefix(entryName: string, holder: { readonly manifestName?: string | undefined }): string` returns a valid stored name or the entry when missing or refused by `manifestNameRefusal`.
- Install and update call `discoverGeneratedNames` and the three bridge preparations. Install and enable write optional `manifestName` in the state phase. Only `applyAllSuccessRecordFields` changes or deletes it during an update. `applyPerBridgeResources` leaves it alone.
- `loadPluginNames` maps a generated skill or Pi command to `ClaudeFormName { readonly name: string, readonly prefix: string }`. `typed-expansion` and `skill-read` take its name. The start judge passes `StartedName { readonly name: string, readonly prefix?: string | undefined }` to `SkillLimit.names`. A bare rule uses the supplied prefix length. Only a missing command in a complete table uses the last segment of its Pi name. An unknown start in an incomplete table fails closed.
- `composeResolvedComponents` and `previewFileAdvisories` pass the prefix to `previewWorkflows`. Installed rows use the recorded inventory. Workflow agent notes still use the entry name.

## How the scenarios failed before the change

1. The install staged `demo-review`, `demo-skill` and `demo:deploy.md`.
2. A second entry providing the same command installed successfully.
3. The model received the literal `/tools:deploy` prompt.
4. The read returned the skill file and `run_plugin_command` returned the deployment body despite both limits.
5. The model received `/team:demo:review Ada` and `/team:demo:fancy Ada` literally. The bare alias and old entry-name control already passed.
6. The command list offered `/demo:hello`.
7. Available plugin info reported `demo:hello`.
8. A format character in the plugin name produced no workflow diagnostic.
9. The overlong manifest name installed and requested reload when command staging used the entry. This check temporarily restored the original staging choice because task 1 already supplied the fix. The temporary change was removed before verification.

## Verification

Node 26.15.1. All three commits passed normal hooks including `npm run check:static`. The shared helper triggered the full direct-coverage run. Every changed source pair passed 100% line, branch and function coverage. The architecture key check, parity gate and feature gate passed. The feature gate checked 3,946 scenarios and 850 step definitions.

The committed tracer passed its repeat check. The focused adapter runs passed 121, 104 and 112 scenarios respectively. On `766a982a0` the three direct checks and the architecture and ledger checks passed again. The combined adapter run passed all 337 scenarios and 4,565 steps, including info, reinstall, enable and workflow lifecycle.

A separate check used the schema constant and stored-state fixture from `344a2bfc8`. Loading preserved the version 4 document and returned `plugin:review` and `plugin:deploy` with prefix `plugin`. All acceptance counts passed. The obsolete ledger title and both first-colon searches have zero matches. The decision row occurs once.

The marketplace entry row cites the replacement scenario. The manifest name row stays open. The full relative plan path passed to `requirements.ready-ids` returned no ready IDs and blocked PMNF-02 until the sibling plans finish. The orchestrator owns shared progress files and the post-merge gate.

## Deviations from Plan

The host supports IPv6, so the hook ran directly as instructed. The archive had no matching trial patch. The implementation follows the plan and the current tree.

## Issues Encountered

The first hook flagged statement spacing and an optional test title value. A fork test double needed the new name object, and the info fixtures needed the manifest directory. All checks passed after these corrections.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-08. Agent preload and body references still use the entry, so `skills: tools:review` waits for agent prefixes. MCP server naming follows separately. One existing display issue remains open. When a script's own name is unusable, path redaction still cuts the diagnostic after the folder if a second quoted text follows.
## Self-Check: PASSED

All three task commits are ancestors of HEAD. The plan subject search found no IDs because project commit subjects omit them. The phase directory scope resolved all three hashes from this summary. The coverage classifier passed all three deliverables with no errors.
