---
phase: 05-complete-records
plan: 12
subsystem: records
tags: [state, records, gen-05, rmv-04, mcp, info]
status: complete

requires:
  - 05-01 to 05-11 (complete record writers, seeds, fixtures, and the required server fields)
provides:
  - a plugin record schema that requires every GEN-05 field
  - info that lists hook entries from record.hookEntries alone and opens no hooks file
  - neutral-only MCP verdict readers, with no adapter-basis reading
  - a boolean dependency marker and null-for-no-options readers
affects: []

actuals:
  tokens: 32000
  tasks: 3
  commits: 3
plan_head_before: a8c8edac7640f13e1a4de843cc93368f4ef0c958
plan_head_after: 9b431d6fd171834d8b8a67a35dc54ff8e46d3f6d

tech-stack:
  added: []
  patterns:
    - "A record that lacks a member a current install writes fails validation, so its scope reads {unreadable} until reset rebuilds it (fail closed)"
    - "Every stored compatibility is neutral, so a stored mcpServers kind is an implementation-independent block"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/dependency-verdict.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
    - docs/output-catalog.md
    - features/plugin/reset-recovery.feature

key-decisions:
  - "effectiveMcpCompatibility loses onlyMcpHeldBack and the removal arm of withMcpServersKind with rule 2: with a neutral basis on every record, a stored mcpServers kind always blocks, so neither could run"
  - "the two D-PG10 absent-options cases of state-io.test.ts are deleted, not converted: converted to null they repeat the D-PG10-14 and D-PG10-25 null-options cases word for word"
  - "Task 1 kept the D-P3-02 legacy pin case of update-preflight.test.ts, converted to a record without a basis, because it alone covered the basis null default of disabledPinProjection; Task 2 deleted it with that default"
  - "the GEN-05 reset-recovery outline carries no @mcp tag, so the builtin profile filters it out, as for the two rows 05-11 added; it passes under the adapter profile"

requirements-completed: [GEN-05, RMV-04]

duration: one session
completed: 2026-12-07
---

# Phase 5 Plan 12: The rest of the required record fields Summary

A plugin record now must hold `hookEntries`, `compatibilityBasis` (always `"neutral"`), `dependencyDisabled`, and `userConfig`, beside the two server fields of 05-11. A record without any of them fails validation, and its scope reads `{unreadable}` until `reset` rebuilds it (GEN-05). `info` lists an installed plugin's hook entries from the record alone and opens no hooks file (RMV-04). No reader treats a record as holding pi-mcp-adapter's verdict, the dependency marker is read as a boolean, and `null` stored options mean no options while every other value is still parsed (D-PG10-25).

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 | 7250b316 | feat(records): require hook entries and list them from the record |
| 2 | f678b3c8 | feat(records): require the neutral compatibility basis |
| 3 | 9b431d6f | feat(records): require the dependency marker and the stored options |

Base: a8c8edac (HEAD at dispatch; it contained a8c8edac, so no merge was needed).

## Verification

- Task 1 verify (typecheck, `npm test`, direct coverage of `state-io.ts` and `info.ts`, lint, fallow, check:features, cucumber adapter and builtin over reset-recovery, info, and hook/matchers): exit 0. The `npm test` run before it failed only on the three catalog counts (fixed, see Stragglers) and the known `ssh-git-host` flake "fails a reset, naming the pid, while a held probe still runs", which passed alone (44/44).
- Task 1's first commit attempt failed its hook on direct coverage of `update-preflight.ts` (branches 188/189); see Deviations. The second attempt passed.
- Task 2 verify (typecheck, `npm test`, direct coverage of the seven sources plus `plugin-resolver.ts`, lint, fallow, `test:integration`, cucumber adapter (212) and builtin (180) over reset-recovery and `features/mcp-server`): exit 0.
- Task 3 verify, `npm run check` on 9b431d6f: exit 0. typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features, test:unpaired, test:integration, cucumber adapter (2572 scenarios passed), cucumber builtin (250 scenarios passed), and direct coverage (402 records) all passed.
- Every commit hook (`check:commit`) passed.

Acceptance greps on 9b431d6f: every count matches the plan's expectation, including `earlierRecordOmits` 0 across `test` and `features`, the six Examples rows, `ABSENCE MEANS|OPTIONAL and additive` 3, `NO schemaVersion bump` 3, and `userConfig === null` 2.

## Failing without the change

Each run is `node scripts/cucumber.mjs --profile adapter features/plugin/reset-recovery.feature` on the tree before the task's change, with only the new row added.

- Task 1 (`hookEntries`): "A record that lacks its hookEntries member makes its scope unreadable until a reset rebuilds it (GEN-05, RMV-04)" failed at the first `Then the result has these fields:` (the list returned `severity info`, no summary, `tally failures 0`, `tally success count 2`, where the row expects `error`, `A plugin operation has failed.`, and one failure). 13 scenarios, 12 passed, 1 failed.
- Task 2 (`compatibilityBasis`): the `compatibilityBasis` row failed at the same first `Then`. 14 scenarios, 13 passed, 1 failed.
- Task 3 (`dependencyDisabled`, `userConfig`): both rows failed at the same first `Then`. 16 scenarios, 14 passed, 2 failed.

After each change the outline passed under the adapter profile. The outline has no `@mcp` tag, so the builtin profile (`(@mcp or @builtin-only) and not @adapter-only`) does not run it; this is the same for the two rows 05-11 added.

## Deleted tests

`test/orchestrators/plugin/info.test.ts` (rule 1; the staged-hooks read of `info` and its reasons are gone):

- "plugin info manifest absent: INFO-11: a recorded hooks slug renders the materialized config's entries as a `hooks:` block". Survivor: "plugin info manifest absent: D-100-03 / ENBL-12: a record carrying hookEntries renders them".
- "plugin info manifest absent: D-100-03 / ENBL-12: a legacy record with no hookEntries key still reports its hooks from the materialized file". Survivor: the same record case and the reset-recovery `hookEntries` row.
- "plugin info manifest absent: D-100-03: a legacy record with no hookEntries key and no hooks slug renders no `hooks:` line and no reason" (05-05's list). Survivor: "plugin info manifest absent: D-96-03: a record with no recorded hooks omits the `hooks:` line with no added reason".
- "plugin info manifest absent: INFO-11: a materialized hooks config that parses to an empty map renders no `hooks:` line and no reason". Survivor: "plugin info manifest absent: D-100-03 / ENBL-12: a present-but-empty hookEntries renders no `hooks:` line and no reason".
- "plugin info manifest absent: D-96-03: a recorded hooks slug with no materialized file omits the block and reports `source missing`"
- "plugin info manifest absent: D-96-03: a malformed materialized hooks config omits the block and reports `unparseable`"
- "plugin info manifest absent: NFR-10: a traversal hooks slug is refused before any read and the block still renders"
- "plugin info manifest absent: NFR-10: a refused traversal hooks slug is named in the debug log, not just folded to `{unreadable}`"
- "plugin info manifest absent: D-96-03: an unreadable materialized hooks config reports `permission denied`"
  - Survivor of these five: "OPIC-F27 / RMV-04: the info reader opens no file for a record-only row" (no path is built from the slug and no file is opened).
- "plugin info manifest absent: INFO-10 / D-96-03: a partial record with an unreadable hooks config orders the three reasons absence, kind, read". Survivor: "plugin info manifest absent: INFO-10: a manifest-absent record with persisted unsupported kinds renders `(partially-installed) {not in manifest, lsp}`".
- "plugin info manifest absent: ENBL-16 / D-96-03: a DISABLED record whose recorded hooks container cannot be listed keeps the read reason". Survivor: "plugin info manifest absent: ENBL-16 / ENBL-17: a disabled, manifest-absent record lists its recorded hooks and its whole retained inventory".
- "plugin info manifest absent: D-96-04: a hooks-degraded state-only record under `--fetch` still emits the skip note". Survivor: "plugin info manifest absent: D-96-04: `info --fetch` on a manifest-absent record emits the skip note beside an unchanged info block".

`test/domain/mcp-implementation.test.ts` (rule 1; the adapter verdict of a record with no basis is gone):

- The `LEGACY_ROWS` loop, `MSEL-01: under the adapter the effective verdict of ${title} equals its stored verdict` (six rows). Survivor: "MSEL-01: a neutral record under the adapter is recomputed with the adapter profile".
- "MSEL-01: the adapter keeps a legacy stored verdict and lists adapter-blocked servers in recorded order". Survivor: the same.
- "MSEL-01: the built-in MCP makes a legacy record installable that only bareElicitationCapability held back". Survivor: "MSEL-01: with no implementation an sse and a bareElicitationCapability server run".
- "MSEL-01: a stored false with the update-in-progress note stays false" (its subject, `onlyMcpHeldBack`, is gone). Survivor: "MSEL-01: a stored false with no unsupported kind stays false".
- "MSEL-01: removing mcpServers keeps the stored order of the other kinds" (a stored `mcpServers` kind is never removed now). Survivor: "MSEL-01: mcpServers keeps its stored position among the unsupported kinds".

`test/orchestrators/plugin/mcp-verdict.test.ts`:

- The four `BASELINE_ROWS` with no basis, and the neutral rows that then repeated them. Survivors: "D-P3-13: a recorded read gives a readable baseline" and "D-P3-13: a unreadable read gives a unreadable baseline".
- "D-MB-06: under the adapter, an unreadable legacy record does not excuse an mcpServers drop the neutral resolution does not make". Survivor: "D-MB-06: an mcpServers drop only the active implementation makes is not new for an unreadable record".

`test/orchestrators/plugin/update-preflight.test.ts`:

- "D-P3-02: a disabled update rewrites a legacy pin whose only change is the neutral basis" (deleted in Task 2; see Deviations for Task 1). Survivor: "MREC-01: a disabled update writes a declaration-only MCP change at an unchanged version, then writes nothing".

`test/orchestrators/plugin/update-swap.test.ts`:

- "D-P3-02: an all-success swap of a legacy record records the neutral verdict with its basis". Survivor: "MREC-01 / D-MB-04: an all-success swap records the new version's declared MCP servers and its bundle flag" (it checks the basis is present).
- The `no basis on a legacy record` row of `D-P3-02: a failed swap keeps ... beside the intent mark`. The SEV-03 cases 05-04 listed were already gone.

`test/orchestrators/reconcile/convergence.test.ts`:

- "UF-1 / D-MB-06 / D-P3-13: under pi-mcp-adapter, an uncontained record without a basis needs consent for a server only the adapter blocks" (05-11's left case). Survivor: "UF-1 / D-MB-06 / D-P3-13: an uncontained sse record moves partial without consent under Pi's built-in MCP".

`test/orchestrators/plugin/list-installed-row.test.ts` (straggler, 05-07's list):

- "D-P3-10: an installed row over a record whose staged server is a ws server carries no MCP dependency" (it destructured `compatibilityBasis` away to pin the adapter-basis verdict). Survivor: "D-P3-06: a ws server that both implementations block gives no dependency" in `mcp-verdict.test.ts`, and "D-P3-10 / D-MB-07: an installed row under Pi's built-in MCP carries the server the adapter did not stage".

`test/persistence/state-io.test.ts`:

- "MREC-01: replacing a record's compatibility removes the neutral basis beside it". Survivor: "MREC-01: replacing a record's compatibility writes the neutral basis beside it".
- "D-PG10-15: reads a record with no stored options as a plugin that declares none". Survivor: "D-PG10-14: reads a record with null options as a plugin that declares none".
- "D-PG10-25: reads a record with no stored options as readable". Survivor: "D-PG10-25: reads a record with null options as readable".

`test/integration/mcp-verdict-update.test.ts`:

- "D-P3-02: a reinstall of a legacy record stores the neutral verdict with its basis". Survivor: "D-P3-02: an update to a version that adds a bare-elicitation server stores the neutral verdict with its basis".

## Converted tests

- `info.test.ts`: "plugin info manifest absent: INFO-11: hook entries follow the materialized file's declaration order, never a sort" -> "plugin info manifest absent: INFO-11: hook entries follow the record's order, never a sort" (the record holds `PreToolUse(Bash)`, then `Stop`).
- `info.test.ts`: "OPIC-F27: required reader preserves a state-only file failure and reason order" -> "OPIC-F27 / RMV-04: the info reader opens no file for a record-only row" (a staged hooks file with other entries exists; reads and listings stay empty, and the row lists the record's `Stop`).
- `info.test.ts`: "plugin info manifest absent: D-100-03 / ENBL-12: a record carrying hookEntries renders them, not the materialized file's" -> "plugin info manifest absent: D-100-03 / ENBL-12: a record carrying hookEntries renders them".
- `mcp-implementation.test.ts`: "MSEL-01: the built-in MCP blocks an sse server of a legacy installable record and appends mcpServers" -> "MSEL-01: the built-in MCP blocks an sse server of an installable record and appends mcpServers".
- `mcp-implementation.test.ts`: `MSEL-01: a neutral basis with mcpServers stored keeps the block under ${active}` -> `MSEL-01: a stored mcpServers kind keeps the block under ${active}`.
- `mcp-implementation.test.ts`: "MSEL-01: a stored false with a non-MCP unsupported kind stays false" keeps its title; its stored kinds are `["hooks"]`. "MSEL-01: with no implementation an sse and a bareElicitationCapability server run" keeps its title; its stored verdict is installable with no kind. Both had a stored `mcpServers` that only an adapter-basis record could hold.
- `mcp-verdict.test.ts`: `D-P3-13: a ${kind} read of a record with ${basis} basis under ${active} gives a ... baseline` -> `D-P3-13: a ${kind} read gives a ... baseline`.
- `update-swap.test.ts`: `D-P3-02: a failed swap keeps ${...} beside the intent mark` (table) -> "D-P3-02: a failed swap keeps the neutral basis beside the intent mark". `seedMcpRecordUpdate` no longer drops the basis, so every case that passed `{}` now seeds a neutral record; all pass unchanged.
- `state-io.test.ts`: "MREC-01: replacing a record's compatibility with the neutral basis writes the basis beside it" -> "MREC-01: replacing a record's compatibility writes the neutral basis beside it".
- `state-io.test.ts`: the `validates ${name}` row "a legacy record with no consequence-disable marker" (accepted) -> "GEN-05 a record with no consequence-disable marker" (refused).
- `apply.test.ts`: "D-PG10-15: a legacy held-down record whose enable fails after its pin refresh stays without recorded options" -> "D-PG10-15: a held-down record whose enable fails after its pin refresh gets back its null options".
- `mcp-verdict-update.test.ts`: "D-P3-02: an update to a version that adds a bare-elicitation server stores the neutral verdict with its basis" and "D-P3-02: a disabled update stores the neutral verdict with its basis, and repeating it leaves the bytes of state.json as they were" keep their titles; `dropBasis` and its calls are gone. "D-P3-02: a failed update keeps the basis of the record its intent mark carries" is unchanged.
- `mcp-verdict-read.test.ts` and `update-preflight.test.ts`: the baseline port calls and fakes take the marketplace record and the plugin name; "D-MB-06 / D-P3-13: admits without partial permission ..." now records `hello@mp`.

## Left for the flip

None.

## Orphans

`npm run fallow` (dead code, cycles, dupes) reports none after each commit. The changes removed what they orphaned: `StateOnlyHookRead`, `readStateOnlyHookEntries`, `RecordInventory.degraded`, the `PathContainmentError` import of `info.ts`, the `reader` and `cwd` parameters of `readInstalledRecord` and `composeRecordComponents`, `onlyMcpHeldBack`, the `ActiveMcpImplementation` import of `mcp-verdict.ts`, the fixture `state-only-installed-hooks-degraded`, `SeededRecordInput.earlierRecordOmits`, `RecordSeed.earlierRecordOmits` and the omit branch of `apply.test.ts`'s `pluginRecord`, the omit branch of `convergence.test.ts`'s `pluginRecord`, `LegacyPluginRecord` and `pluginRecord` of `update-preflight.test.ts` (folded into `installedRecord`), `LEGACY_ROWS`, `LegacyRow`, the `neutral` option of `storedVerdict`, and `dropBasis` with its `saveState` import. `UPDATE_IN_PROGRESS_NOTE` stays exported from `mcp-implementation.ts`; `update-swap.ts` still uses it.

## Stale mentions for DOC-03

- `.planning/codebase/ARCHITECTURE.md` line 101: `recorded-servers.ts` "with the legacy reader for a record that predates the field, MREC-01/02" (05-11 removed the legacy reader).
- `.planning/codebase/ARCHITECTURE.md` line 105: "Before the legacy reader reads a manifest or a plugin file, it checks the record's plugin root ...".
- `.planning/codebase/STRUCTURE.md` line 62: "recorded-servers, the one reader of a record's MCP servers and its legacy reader".
- `AGENTS.md`: no mention of the four fields or of the readers this plan changed.

## Stragglers

- `test/architecture/catalog-uat/catalog-parser.test.ts`: the tuple count 336 -> 335 and its title (Task 1).
- `test/architecture/catalog-uat/catalog-wire.test.ts`: the presented count 350 -> 349 and the emitted key count 336 -> 335 (Task 1).
- `test/orchestrators/mcp/recorded-servers.test.ts`: `installRecord` gains `hookEntries` (Task 1), `compatibilityBasis` (Task 2), and `dependencyDisabled` and `userConfig` (Task 3).
- `extensions/pi-claude-marketplace/domain/plugin-resolver.ts`: `materializableViewFor` stops passing `compatibilityBasis`, which `StoredMcpCompatibility` no longer has (Task 2).
- `test/orchestrators/plugin/list-installed-row.test.ts`: one case deleted (Task 2, see Deleted tests).
- `test/persistence/state-io.test.ts` and `test/orchestrators/plugin/update-preflight.test.ts` are in the plan's list but changed in Task 1 as well as their own tasks: the two MREC-01 records gained `hookEntries`, and `update-preflight.test.ts` folded `pluginRecord` into `installedRecord`.

## Deviations from Plan

1. [Rule 3 - Blocking] Task 1 deleted the D-P3-02 legacy pin case of `update-preflight.test.ts`, because its `LegacyPluginRecord` also lacked `hookEntries`. The commit hook then found `update-preflight.ts` at 188/189 branches: the case alone reached the `?? null` default of `pin.compatibilityBasis` in `disabledPinProjection`. Following rule 3, Task 1 restored the case with a record that lacks only `compatibilityBasis`, and Task 2 deleted it with the default.
2. [Rule 1 - Unreachable code] `domain/mcp-implementation.ts`: beyond the plan's rule-2 removal, `onlyMcpHeldBack` is deleted and `withMcpServersKind` only appends. With every stored verdict neutral, a stored `mcpServers` kind always counts as a block, so `onlyMcpHeldBack` could never return true and the removal arm could never change a list; keeping them would have left a branch with no reachable input under 100% direct coverage.
3. [Expected fates] The two D-PG10 absent-options cases of `state-io.test.ts` are deleted instead of converted to `null` records: the conversions would repeat the existing D-PG10-14 and D-PG10-25 `null` cases exactly.
4. [Expected fates] `test/orchestrators/reconcile/convergence.test.ts` keeps the `RecordOverrides` alias (now `Partial<PluginRecord>`), because `recordedMcpRecord` and `stageUncontainedDemo` still name it.
5. [Plan figure] The deleted catalog example is 118 bytes as the contract test counts it (without a final newline), not 119; `EXPECTED_UTF8_BYTES` is 61_404.
6. [Plan expectation] The plan's truth says the outline passes for all six rows under both profiles. The outline is untagged, so the builtin profile does not select it; it passes under the adapter profile. No tag was added, as 05-11 added none.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-05-19 is mitigated as planned: the record-only arm of `info` builds no path from the hooks slug and opens no hooks file.

## Self-Check: PASSED

- Commits 7250b316, f678b3c8, and 9b431d6f are ancestors of HEAD.
- `features/plugin/reset-recovery.feature` holds the six Examples rows, `state-io.ts` holds `compatibilityBasis: Type.Literal("neutral")`, and `info.ts` holds `hookSummaryEntriesFromPersisted(record.hookEntries)`.
