---
phase: 05-complete-records
plan: 11
subsystem: records
tags: [state, records, gen-05, rmv-04, mcp, uf-1]
status: complete

requires:
  - 05-01 to 05-10 (complete record writers, seeds, and fixtures)
provides:
  - a plugin record schema that requires mcpServerConfigs and mcpBundle
  - one stored-servers read (recordedMcpServers) with the UF-1 check and no legacy reader
  - the RecordedServersSource brand, built only by recordedServersSourceFor
affects: [05-12]

actuals:
  tokens: 48000
  tasks: 3
  commits: 3
plan_head_before: 746d9d39ef078c2276fffcfcf3eb82720b20c76e
plan_head_after: fb53351ba0918232bca8e4fe83950c8d5f06a815

tech-stack:
  added: []
  patterns:
    - "A record that lacks a member a current install writes fails validation, so its scope reads {unreadable} until reset rebuilds it (fail closed)"
    - "A test makes a record uncontained (UF-1) with an outside resolvedSource, or with a marketplace record that names the other scope"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
    - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info-mcp-status.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - features/plugin/reset-recovery.feature
    - features/step_definitions/plugin/installation.steps.ts
  deleted:
    - features/lib/mcp-builtin-earlier-record.ts

key-decisions:
  - "convergence.test.ts makes its records uncontained through a marketplace record that names the user scope while the locations are the project's; an outside resolvedSource stops the planner treating the record as a move"
  - "the two D-MB-06 cases of update-swap.test.ts are deleted under rule 4: partialDegradeOf has no unreadable branch, and mcp-verdict.test.ts covers degradeBaselineOf and newlyDroppedKinds"
  - "the import-cycle comments of mcp-verdict-read.ts and mcp-verdict.ts are deleted: fallow trace finds no path from mcp-verdict-read.ts to any module the comments named; the RecordDegradeBaselineReader port stays"

requirements-completed: [GEN-05, RMV-04]

duration: one session
completed: 2026-12-07
---

# Phase 5 Plan 11: Required recorded MCP servers Summary

A plugin record now must hold `mcpServerConfigs` and `mcpBundle`. A record without either fails validation, and its scope reads `{unreadable}` until `reset` rebuilds it (GEN-05). `recordedMcpServers` returns the stored servers, or `{kind: "unreadable"}` only for a record whose plugin root is outside its owning clone root (UF-1, NFR-10). The legacy reader that re-resolved servers from the cached manifest is gone (RMV-04).

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 | ff929138 | feat(records): require the recorded MCP servers of a plugin record |
| 2 | 90e28f8c | refactor(records): drop the reason of an unreadable servers answer |
| 3 | fb53351b | refactor(records): name the servers source for the record it reads |

Base: 746d9d39 (HEAD at dispatch; no merge needed).

## Verification

- `npm run check` on fb53351b: exit 0. typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features, test:unpaired, test:integration, cucumber adapter (2568 scenarios passed), cucumber builtin (246 scenarios passed), and direct coverage (402 records) all passed.
- Task 1 and Task 2 verify commands passed before each commit. Each commit hook (`check:commit`) passed.

## Failing without the change

The new `@mcp` Scenario Outline "A record that lacks its <member> member makes its scope unreadable until a reset rebuilds it (GEN-05, RMV-04)" in `features/plugin/reset-recovery.feature` (line 269), with the rows `mcpServerConfigs` and `mcpBundle`, uses the new step `Given the installation record of the plugin {string} in the {word} scope lacks its {string} member` (`features/step_definitions/plugin/installation.steps.ts`).

Before the schema change, an adapter run failed both rows at the first `Then the result has these fields`: the severity was `info` and the failure tally was `0`, because the old schema accepted the record. The result was "2 scenarios (2 failed), 36 steps (18 passed, 16 skipped, 2 failed)". After the change, both rows pass under both profiles.

## Deleted tests

`test/orchestrators/mcp/recorded-servers.test.ts`:

- "MREC-02: re-resolves a record that predates the field through the legacy reader"
- "MREC-02: reads a legacy reader that rejects as unreadable and logs why"
- "MREC-02: reads a legacy reader that throws as unreadable and logs why"
- "UF-4: logs a legacy reader failure that names an absolute path without the path"
- "D-PG6-07 / MREC-02: names the servers it re-resolves for a record that predates the field"
- "UF-1: reads a legacy record whose plugin root is outside its marketplace as unreadable". Survivor: "UF-1 / NFR-10: reads the stored servers of a record whose plugin root is outside its marketplace as unreadable".
- The whole `readLegacyServers` describe: "MREC-02: re-resolves a path-source plugin's .mcp.json and plugin.json servers in merge order", "takes the marketplace entry's servers ...", "MREC-01: reports a bundle ...", "NFR-5: re-resolves a git-source record ...", "D-SG-36: re-resolves ...", "MREC-02: re-resolves a git-source record without a recorded sha ...", "D-07-06: ...", "GV-01: ...", and the `version-mismatch`, `not-in-manifest`, `unavailable`, and `root-mismatch` cases. The reader is gone, so nothing survives to cover.
- "UF-1: refuses a record whose marketplace record names another scope before it reads the manifest". Survivor: "UF-1 / NFR-10: reads the stored servers of a record whose marketplace record names another scope as unreadable".
- The table row "a path record whose plugin root is outside its marketplace root", which duplicated the stored case above.

`test/orchestrators/plugin/mcp-verdict-read.test.ts`:

- "MREC-03: reads a legacy record with no MCP trace as no servers without the manifest"
- The three MREC-02 "re-resolves ..." cases. Survivor: "MREC-03: reads a record's own server configs".

`test/orchestrators/mcp/builtin-registration-step.test.ts`:

- "MREC-02: a legacy record registers the servers the legacy reader re-resolves"
- "MREC-02: a legacy record whose servers are unreadable registers nothing and is logged". Survivor: the `UF-1: ${title} registers nothing and is logged` table.

`test/bridges/hooks/mcp-server-table.test.ts`:

- "MREC-02: names the servers the reader re-resolves for a record written before mcpServerConfigs". Survivor: "names each server the reader gives ... (D-PG6-07)".

`test/orchestrators/plugin/info.test.ts`:

- "MREC-02 / BLT-05: under builtin info stamps a server of an earlier record that the legacy reader re-resolves". Survivor: the MREC-01 stamping cases of `info-mcp-status.test.ts`.

`test/orchestrators/plugin/update-swap.test.ts` (rule 4):

- The two D-MB-06 cases. `partialDegradeOf` has no unreadable branch. Survivors: the D-MB-06 adapter case and BASELINE_ROWS of `mcp-verdict.test.ts`, which cover `degradeBaselineOf` and `newlyDroppedKinds`. Direct coverage of `update-swap.ts` stays 100%.

`test/orchestrators/plugin/update-preflight.test.ts`:

- "MREC-01: a disabled legacy record without recorded MCP servers gains them on its next update". A pin always holds both members now.

`test/orchestrators/reconcile/apply.test.ts`:

- "MREC-01: a legacy held-down record whose enable fails after its pin refresh stays without recorded MCP servers"

`test/integration/mcp-server-records.test.ts`:

- The two "lacked them" cases (a record without recorded servers that a reinstall fills). Survivors: the four install, update, disabled update, and import cases.

Feature scenarios (with the step and the helper `features/lib/mcp-builtin-earlier-record.ts`):

- The earlier-release scenario of `features/mcp-server/implementation-switch.feature` (2 scenarios left)
- The earlier-release scenario of `features/mcp-server/builtin-status.feature` (12 left)
- "A hook of an MCP tool of a plugin that an earlier release installed receives the server's name and source" in `features/hook/mcp-tool-names.feature` (11 left)

## Converted tests

`test/orchestrators/mcp/recorded-servers.test.ts`:

- "MREC-01: returns the recorded servers and bundle without calling the legacy reader" -> "MREC-01: returns the recorded servers and bundle"
- "... present empty list ... without calling the legacy reader" -> "MREC-01: reads a present empty list as no servers"
- "UF-1: re-resolves a path record of a cloned marketplace inside its checkout" -> "UF-1: returns the stored servers of a path record of a cloned marketplace inside its checkout"
- "UF-1: refuses ${title} before it reads the manifest" -> "UF-1: reads the stored servers of ${title} as unreadable" (5 rows)

`test/orchestrators/plugin/mcp-verdict-read.test.ts`:

- "MREC-02: keeps the stored verdict when the legacy reader cannot read the manifest" -> "UF-1: keeps the stored verdict when the record's plugin root is outside its sources"
- "P3-DC-24: reads an unreadable legacy record that staged a server as the adapter's dependency" -> "UF-1 / P3-DC-24: reads an uncontained record that staged a server as the adapter's dependency"
- D-P3-13 row "an unreadable legacy record's stored verdict as unreadable" -> "an uncontained record's stored verdict as unreadable"
- The git UF-1 case and the git degrade-baseline case now build `completeRecord`.

`test/orchestrators/mcp/builtin-registration-step.test.ts`:

- "MREC-02: an unreadable legacy record still unregisters its live servers" -> "UF-1: an uncontained record still unregisters its live servers"
- "MREC-02: a record with an empty server list registers nothing and reads no declaration" -> "MREC-01: a record with an empty server list registers nothing"

`test/orchestrators/plugin/info.test.ts`:

- "MREC-02 / D-P3-08: a record-only row whose servers cannot be read keeps ..." -> "UF-1 / D-P3-08: a record-only row whose plugin root is outside its sources keeps its stored status and staged names and names pi-mcp-adapter (P3-DC-24)"

`test/orchestrators/reconcile/convergence.test.ts` (five D-MB-06 cases, each now titled "UF-1 / D-MB-06 / D-P3-13: ..."):

- "an uncontained sse record moves partial without consent under Pi's built-in MCP"
- "an uncontained record still needs consent for a server no implementation runs"
- "under pi-mcp-adapter, an uncontained record without a basis needs consent for a server only the adapter blocks"
- "with no MCP implementation, an uncontained record moves without consent for a server only pi-mcp-adapter blocks"
- "with no MCP implementation, an uncontained record still needs consent for a server neither implementation runs"

`test/orchestrators/edge-deps.test.ts`:

- `classifies ${recordLabel} legacy record as ...` -> `classifies ${recordLabel} uncontained record as ${status} with ${logged.length} verdict read(s)`

Task 2 conversions:

- `test/domain/mcp-implementation.test.ts`: the `reResolvedServers` rows use `recordedServers`, and the EFFECTIVE_ROWS unreadable row is `{ kind: "unreadable" }`.
- `test/orchestrators/plugin/mcp-verdict.test.ts`: "D-P3-10: a re-resolved read gives the dependency of its configs" -> "D-P3-10: a recorded read of a staged stdio server gives a dependency either runs". The reasons are dropped, and the BASELINE re-resolved row is `recorded`.
- `test/orchestrators/plugin/info-mcp-status.test.ts`: "MREC-02: under builtin each server the record's servers read names is stamped, one install did not write included" -> "MREC-01: ..."; "MREC-02: under builtin, when the record's servers cannot be read, the servers install wrote are stamped" -> "UF-1: under builtin, when the record's plugin root is outside its sources, the servers install wrote are stamped"; "MREC-02: under builtin the servers are read from the row's own record" -> "MREC-01: ...".

## Left for the flip

Each case below was completed by rule 3, or already held the server fields, and stays for 05-12:

- `update-preflight.test.ts`: "D-P3-02: a disabled update rewrites a legacy pin whose only change is the neutral basis" (rule 3 through `pluginRecord`; `LegacyPluginRecord` now omits only `hookEntries`, `dependencyDisabled`, `userConfig`, and `compatibilityBasis`)
- `state-io.test.ts`: the two MREC-01 `replaceCompatibility` cases (rule 3); the two D-PG10 cases and "validates a legacy record with no consequence-disable marker" pass unchanged
- `update-swap.test.ts`: the D-P3-02 swap case and the `no basis` row (already complete through `seedMcpRecordUpdate`)
- `apply.test.ts`: the D-PG10-15 row (it omits only `userConfig`)
- `mcp-verdict-update.test.ts`: the two D-P3-02 cases and the `dropBasis` cases (already complete)
- `mcp-verdict.test.ts`: the BASELINE_ROWS with no basis, and "D-MB-06: under the adapter, an unreadable legacy record does not excuse ..."
- `info.test.ts`: the 12 `"hookEntries"` earlierRecordOmits cases
- `convergence.test.ts`: "under pi-mcp-adapter, an uncontained record without a basis needs consent for a server only the adapter blocks" (no `compatibilityBasis`)

## Orphans

fallow reports none. The change removed what it orphaned: `readLegacyServers`, `readRecordedServers`, `LegacyServers`, `LegacyServersReader`, `recordedRootContext`, `RecordedServersUnreadableError`, `refusal`, `RefusalReason`, `UnreadableMcpServersReason`, `readTracedLegacyServers`, the `export` of `deriveInstallVersion`, their imports, `features/lib/mcp-builtin-earlier-record.ts`, and the test helpers that only the deleted cases used.

## Import cycle

The cycle notes of `mcp-verdict-read.ts` and `mcp-verdict.ts` are deleted. `npx fallow trace --path orchestrators/plugin/mcp-verdict-read.ts <target>` reports `reachable: no` for `install-outcome.ts`, `shared.ts`, `plugin-state-classifier.ts`, `git-source-probe.ts`, `update-preflight.ts`, `update-row.ts`, and `update-cascade.ts`. The `RecordDegradeBaselineReader` and `McpServerNamesReader` ports stay ports.

## Stale mentions for DOC-03

Not edited (AGENTS.md and `.planning/codebase/` are out of scope):

- `.planning/codebase/STRUCTURE.md:62`: "recorded-servers, the one reader of a record's MCP servers and its legacy reader ..."
- `.planning/codebase/ARCHITECTURE.md:101`: "(the one reader of a record's `mcpServerConfigs`, with the legacy reader for a record that predates the field, MREC-01/02)"
- `.planning/codebase/ARCHITECTURE.md:105`: "Before the legacy reader reads a manifest or a plugin file, it checks the record's plugin root ..."
- Any mention of `LegacyServersSource` or `legacyServersSourceFor` in those files; the names are now `RecordedServersSource` and `recordedServersSourceFor`.
- AGENTS.md: none.

## Stragglers

None. Every file the change touched is in `files_modified`. `test/integration/mcp-verdict-update.test.ts` is listed but needed no change.

## Deviations from Plan

1. **[Rule 3 - Blocking] Convergence uncontained mechanism.** An outside `resolvedSource` made the planner drop the record as a move, so `moves` was `[]`. `stageUncontainedDemo` makes the record uncontained with a marketplace record that names the user scope. The UF-1 check still refuses it. Commit ff929138.
2. **Edge-deps marketplace name.** The plan named it `legacy-mp`; it is `uncontained-mp`, because the record is no longer legacy. Commit ff929138.
3. **Convergence helper comment.** It was rewritten in Task 1 with the helper, not in Task 3.
4. **Rule 4 deletion.** The two D-MB-06 cases of `update-swap.test.ts` are deleted; coverage stays 100%.
5. **Writers sentence.** The cucumber rule reads "Four more writers each rebuild files, or an entry of one, as an earlier release left them", because the remaining writers rebuild whole files or an entry, not a record member.
6. **RECORD_ROW title.** The re-resolved row of `mcp-verdict.test.ts` is retitled for the `recorded` kind.
7. **Commit form.** Commits ran `git commit -F <message>` on an index staged with `git add -- <paths>`, because the worktree guard refuses a compound git command; only the task's paths were staged.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The UF-1 containment check of the stored-servers path is unchanged.

## Self-Check: PASSED

- ff929138, 90e28f8c, and fb53351b are ancestors of HEAD.
- `features/lib/mcp-builtin-earlier-record.ts` is absent; `persistence/state-io.ts` contains `mcpBundle: Type.Boolean()`.
