---
phase: 05-complete-records
plan: 05
subsystem: info
tags: [info, records, rmv-04, gen-05]
status: complete

requires: [05-01]
provides:
  - every installed info row lists the components, hook entries, MCP servers, requires line, and option note its install record holds, under every source kind
  - info test records carry every GEN-05 field outside the earlierRecordOmits cases
affects: [05-11, 05-12]

actuals:
  tokens: 33300
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: b988dc97ac9cba32203a3de4078a14b998c693df

tech-stack:
  added: []
  patterns:
    - "An installed row = catalog facts (status, reasons, description, dependencies, file notes) + record inventory (components, mcpDependency, option note), joined by recordInstalledRow"
    - "WR-09 file advisories come from previewFileAdvisories, shared by the resolved composer and the installed arms"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - test/orchestrators/plugin/info.test.ts
    - test/edge/handlers/plugin/info.test.ts
    - test/edge/handlers/marketplace-seed.ts
    - test/orchestrators/plugin/operations.test.ts
    - features/plugin/info.feature
    - features/hook/matchers.feature
    - docs/output-catalog.md
    - README.md
    - README.es.md

key-decisions:
  - "The record inventory is composed once in readInstalledRecord (InstalledRecordView.inventory), so every installed arm reads the same components"
  - "WR-09 advisories were extracted into previewFileAdvisories in the first commit, so no installed arm calls composeResolvedComponents and the catalog's option note never reaches an installed row"
  - "A rejected-manifest row of an installed plugin (invalid manifest, unsupported source) also lists its record, because it is an installed row"
  - "A warm git clone that no longer resolves installable keeps the record's status, as before; only an installable warm tree gives the catalog's installed status and file notes"
  - "The lock-held row of an installed git plugin under info --fetch lists the record's components, as the plan's 'lock outcomes included' asks"

requirements-completed: [RMV-04]

duration: 110min
completed: 2026-12-06
---

# Phase 5 Plan 05: Info reads the installation record Summary

`/claude:plugin info` now shows an installed plugin's components, hook entries, MCP servers (with their unset variables), `requires:` line, and unset-option note from its install record under every source kind, while the status, reasons, description, dependencies, and file notes still come from the marketplace catalog. Only a plugin that is not installed shows source names or `components: not resolved`.

## Performance

- Tasks: 3 of 3
- Commits: 3 (`109acedc`, `58377581`, `b988dc97`)

## Task Commits

1. Task 1 (tracer): installed path-source rows and the record-only row read the record -- `109acedc` fix(info): list an installed path plugin's recorded components
2. Task 2: git and non-path installed rows read the record; catalog and READMEs -- `58377581` fix(info): list every installed plugin's recorded components
3. Task 3: complete plugin records in the info tests -- `b988dc97` test(info): build complete plugin records

## What changed in info.ts

- `composeStateOnlyComponents` -> `composeRecordComponents`, `stateOnlyMcpEntries` -> `recordMcpEntries`. The composer returns `RecordInventory` (components, degraded hooks reason, `mcpDependency`, notes). Stored server configs are scanned with `scanClaudeServerVariables` (AVAR-04, AVAR-05); unreadable servers keep the staged names with no scans (P3-DC-24).
- `readInstalledRecord` composes the inventory once; `InstalledRecordView.inventory` carries it to every installed arm.
- New `recordInstalledRow(identity, facts, inventory)` joins `InstalledCatalogFacts` with the record inventory. Fact builders: `installedPathFacts` / `nonInstallablePathFacts` (path source), `installedGitFacts` (warm git clone), `installableFacts` (shared installable case), `recordVerdictFacts` (cold clone, non-path source; replaces `buildNonPathInstalledRow`).
- New `previewFileAdvisories` (WR-09 refused listed skill paths, workflow warnings, workflow agent notes). `composeResolvedComponents` calls it and now serves only plugins that are not installed.
- Deleted: `buildResolvedInstalledRow`, `buildNonPathInstalledRow`.
- `unsetOptionNotes` takes the unset keys instead of a schema.
- `buildStateOnlyInstalledRow` and `invalidManifestBlock` (installed branch) use `recordInstalledRow`.

## Failing without the change

Scenario "Info on an installed plugin shows what its installation recorded after the plugin's files change (RMV-04)" in `features/plugin/info.feature`.

- Without the two edit Givens, on the unchanged `info.ts`, it showed exactly the planned fields (passed).
- With the two edit Givens, on the unchanged `info.ts` under the adapter profile, it failed in `Then the result has these fields`: `plugin components hooks` was `[{"event":"PostToolUse","matcher":"Read"}]` instead of `[{"event":"PreToolUse","matcher":"Bash"}]`, and `plugin components skills` was `demo-skill, extra` instead of `demo-skill`.
- After the change it passes under the adapter and builtin profiles.

The four new unit cases ("RMV-04: an installed path-source row lists its recorded components after the plugin's files change", "RMV-04 / AVAR-04: an installed row lists the unset variables of the servers its record stores", "RMV-04 / D-PG10-06: an installed row names the unset required option its record declares, not the catalog's", "AVAR-04 / D-PG10-06: a record-only row lists its stored servers' unset variables and its record's unset required option") all failed against the unchanged `info.ts` and pass after it.

## Converted tests

`test/orchestrators/plugin/info.test.ts` (old title -> new title; "same" when the title did not change):

Task 1:

- "WFLW-04: an installed plugin lists its admitted workflows, sorted, after its skills, and reports a nameless one as a skip" -> "WFLW-04 / RMV-04: an installed plugin lists its recorded workflows, sorted, after its skills, and reports a nameless script as a skip" (record workflows)
- "WR-09: the workflow names and the advisories come from one discovery pass" -> "WR-09: an available plugin's workflow names and advisories come from one discovery pass" (moved to a plugin that is not installed; an installed row takes no workflow names from discovery)
- "readdir EACCES on installed plugin's skills dir surfaces `{permission denied}`" -> "RMV-04: readFile EACCES on an installed plugin's hooks file surfaces `{permission denied}` beside its recorded components" (an installed row no longer lists the skills dir; the reason now comes from the catalog's hooks read)
- "INFO-05: composeResolvedComponents throw on the installed arm falls back to `componentsResolved: false` with merged reasons" -> "RMV-04: a file advisory read that throws on an installed unavailable row merges its reason and keeps the recorded components"
- "INFO-05: (installed) {unsupported hooks} path-source plugin enumerates on-disk skills + commands" -> "INFO-05 / RMV-04: (installed) {unsupported hooks} path-source plugin lists its recorded skills + commands"
- "PHOOK-05: a hooks.json that mutates between resolve and the strict re-read still renders `(installed)` with no `hooks:` block" -> "PHOOK-05: an available plugin whose hooks.json mutates between resolve and the strict re-read renders `(available)` with no `hooks:` block" (moved to a plugin that is not installed, the only path that still re-reads hooks.json)
- "AVAR-04: the installation-record arm shows no variable lists" -> "AVAR-04 / P3-DC-24: a record-only row whose stored servers cannot be read shows no variable lists"
- same: "WR-09: a refused workflow script renders one preview-tense advisory line last", "WR-09: a plugin whose workflow scripts are all admitted renders no advisory line", "PG-SEC-01: an installed plugin whose workflow runs a tool-restricted agent renders the note after the workflow advisories", "PG-SEC-01: a plugin whose scripts name no literal agent type reads no agent file for notes", "D-PG4-11: an agent read that throws leaves the row resolved and without a restriction note", "NFR-10 / PG-SEC-01: an agents path that is absolute or escapes the plugin root is not read for notes", "WGATE-01: info names the engine check that will refuse an admitted script, in the future tense", "WGATE-01: a gate note takes its place among the other advisories, in directory-entry order" (record workflows/agents through `seedFooInstalled`)
- same: "D-PL5-32: an installed plugin whose hosted entry now names a relative path reads installed with an unsupported source", "INFO-03: both-scopes fan-out emits ONE notify call; project block FIRST, user block SECOND, joined by one blank line", "WR-01: installed plugin with malformed hooks/hooks.json surfaces `{unsupported hooks}` on the (installed) row", "FSTAT-07 / D-66-04: installed plugin re-resolving unsupported (lspServers) renders `◉ ... (partially-installed) {lsp}`", "PR-5: orchestrator pre-sorts per-kind component arrays alphabetically before passing to renderer", "INFO-02: manifest entry's `dependencies: string[]` field surfaces as `    dependencies: ...` line LAST after components", "NFR-5 end-to-end: github-source marketplace record resolves plugin info from the LOCAL clone only", "D-100-08 / ENBL-17: info on a recorded-but-disabled plugin reports its description and components, still as `(disabled)`", "D-PG10-06: info names the one unset required option of an installed plugin", "SURF-01 / D-63-04: installed plugin with hooks/hooks.json renders multi-line `hooks:` block between `commands:` and `mcp:`", "SURF-01 / D-63-04: installable plugin with NO hooks/hooks.json renders NO `hooks:` line (legacy 4-kind output unchanged)", the three "OUT-03: ... never acquires `installs disabled`, however the entry declares" cases, "ASTAT-01: an installed plugin's written servers show the adapter's state first, before the unset list, at info severity", the three "MREC-04 / D-P3-05: under ${implementation} an installed plugin's sse server reads for that implementation" cases (records given the resources, `hookEntries`, and stored servers the expected lines hold)
- same, expected lines became the record's: "object-shaped dependencies reject an installed marketplace entry", "reports an installed plugin with an invalid own manifest without changing the installation record", "reports an installed plugin with invalid marketplace dependencies without changing the installation record", "plugin info manifest absent: INFO-09 boundary: a DECLARED plugin keeps the manifest-backed row with no `{not in manifest}` brace", "D-PG10-25: a declared disabled record whose stored options do not parse renders `(disabled) {unreadable}`", "plugin info manifest absent: ENBL-16 / ENBL-17: a DECLARED disabled record renders `(disabled)` with no reason brace" (the three declared cases now expect `alpha-skill`, the record name, instead of `alpha-src-skill`)
- same: "reports an unversioned plugin with an invalid own manifest without changing the installation record" gained a description, to keep direct coverage of the not-installed branch that shows one

Task 2:

- "RSTA-04: installed git-source plugin with a WARM mirror resolves its components fs-only on the (installed) row" -> "RSTA-04 / RMV-04: installed git-source plugin with a WARM mirror reads `(installed)` with the components its record holds"
- "info keeps an installed warm git plugin with binaries unresolved for an official marketplace" -> "info keeps an installed warm git plugin with binaries at its recorded status for an official marketplace"
- "FTCH-03 / D-78-04: info --fetch on an installed git plugin with a missing clone materializes it and upgrades to resolved components" -> "FTCH-03 / D-78-04: info --fetch on an installed git plugin with a missing clone materializes it and keeps its recorded components"
- "D-PL5-05: a hosted plugin source emits `    components: not resolved` like an external source" -> same title, moved to a plugin that is not installed (no other case covered a not-installed hosted plugin source)
- "ADET-01: a components-not-resolved row gets no requires line although its entry declares companion kinds" -> same title, moved to a plugin that is not installed
- same: "WR-02 / D-66-01: non-path (npm) recorded-installed plugin with persisted unsupported renders `◉ ... (partially-installed)` on info (parity with list)", "plugin info manifest absent: ENBL-17 / NFR-5: `info --fetch` on a DISABLED record the manifest still DECLARES makes ZERO seam calls", "D-78-04 / D-81-04: info --fetch on an INSTALLED git plugin with a missing clone surfaces the fetch failure reason WITHOUT regressing the recorded status", "NFR-5: info --fetch on an installed pinned GitHub plugin with a warm clone ignores an invalid base", "GLK-01: info --fetch appends source missing to an installed plugin's row on a host 404", "info reports a warm installed plugin's own dependencies", "GIT-03: `info --fetch` of an installed git plugin under a held state lock fails as lock held", "GLK-05: `info --fetch` of an installed git plugin whose lock is lost fails as lock held", "GLK-05: info --fetch of an installed unpinned plugin reads its row inside the scope lock", "GLK-05: bare info of an installed unpinned plugin reads its warm row without taking the scope lock", "D-78-04: bare info of an installed git plugin whose warm manifest cannot be read keeps the recorded row with no reason", the two "D-P3-05: under ${implementation} a non-path row reads the neutral record's status for that implementation" cases

`test/edge/handlers/plugin/info.test.ts`:

- same: "hands the status stamp the project's untrusted answer, so a project server reads project not trusted (BLT-05, D-MB-09)" (record given a contained plugin root and its stored server)

`test/orchestrators/plugin/operations.test.ts` (straggler, see below):

- "getPluginInfo reports the installed plugin through the bound reader capability" -> "getPluginInfo reports an available plugin through the bound reader capability"

## Deleted tests

- "INFO-05: external source (npm) emits `    components: not resolved` marker in place of per-kind component lists" -- its subject is the marker on an installed npm plugin, which no longer shows it; "INFO-05: not-installed npm-source plugin still emits `components: not resolved` (non-path gate preserved)" already covers the marker for a plugin that is not installed.

## Option note

Neither of the two mechanisms the plan offered was used as written. Task 1 extracted the WR-09 advisory part of `composeResolvedComponents` into `previewFileAdvisories` (work the plan placed in Task 2), so the installed path arm reads only the file advisories and never calls `composeResolvedComponents`. `composeResolvedComponents` keeps the catalog's `unsetOptionNotes(resolveOptions(...).unsetRequired)` line for its remaining callers. After Task 1 the git warm arm still reached it; Task 2 removed that, so in the final tree only plugins that are not installed call it. The installed option note comes only from `composeRecordComponents` (`recordedOptionsOf(record).unsetRequired`). This keeps every function within the cognitive limit and filters no note by text.

## Orphans

- `buildResolvedInstalledRow` and `buildNonPathInstalledRow` (`info.ts`): no caller left after Task 2; deleted. `recordVerdictFacts` replaces the second.
- The `env` parameter of `buildInstalledRow` and `buildInstalledGitRow`: no use left after Task 2; removed.
- The `commandName` parameter of `installHooksDeclaringPlugin` (`operations.test.ts`): its one caller moved to `seedHooksDeclaringPlugin`; removed.
- `npx fallow dead-code` reported nothing after each commit.

## Flip check

Run on a copy of the tree with Task 3's edits, with the six GEN-05 fields made required in `state-io.ts`:

- `npx tsc --noEmit -p .`: 102 errors, none in `test/orchestrators/plugin/info.test.ts` or `test/edge/handlers/plugin/info.test.ts` (the errors are in files other plans own).
- The two files: 339 tests, 325 passed, 14 failed. Every failure is a case that passes `earlierRecordOmits` (listed below). "MREC-02 / D-P3-08: a record-only row whose servers cannot be read keeps its stored status and staged names and names pi-mcp-adapter (P3-DC-24)" passes under the flip.
- On the real tree the two files pass (339 of 339).

## Left for the flip

These owned cases fail only under the flip; 05-11 and 05-12 delete or convert them:

- "plugin info manifest absent: INFO-11: a recorded hooks slug renders the materialized config's entries as a `hooks:` block"
- "plugin info manifest absent: INFO-11: hook entries follow the materialized file's declaration order, never a sort"
- "plugin info manifest absent: D-100-03 / ENBL-12: a legacy record with no hookEntries key still reports its hooks from the materialized file"
- "plugin info manifest absent: D-100-03: a legacy record with no hookEntries key and no hooks slug renders no `hooks:` line and no reason"
- "plugin info manifest absent: D-96-03: a recorded hooks slug with no materialized file omits the block and reports `source missing`"
- "plugin info manifest absent: D-96-03: a malformed materialized hooks config omits the block and reports `unparseable`"
- "plugin info manifest absent: NFR-10: a traversal hooks slug is refused before any read and the block still renders"
- "plugin info manifest absent: NFR-10: a refused traversal hooks slug is named in the debug log, not just folded to `{unreadable}`"
- "plugin info manifest absent: D-96-03: an unreadable materialized hooks config reports `permission denied`"
- "OPIC-F27: required reader preserves a state-only file failure and reason order"
- "plugin info manifest absent: INFO-10 / D-96-03: a partial record with an unreadable hooks config orders the three reasons absence, kind, read"
- "plugin info manifest absent: ENBL-16 / D-96-03: a DISABLED record whose recorded hooks container cannot be listed keeps the read reason"
- "plugin info manifest absent: D-96-04: a hooks-degraded state-only record under `--fetch` still emits the skip note"
- "MREC-02 / BLT-05: under builtin info stamps a server of an earlier record that the legacy reader re-resolves"

## Stragglers

- `test/orchestrators/plugin/operations.test.ts` -- "getPluginInfo reports the installed plugin through the bound reader capability" failed in the commit hook after Task 1 (`commands: c1` became the record name `p1:c1`), and an installed row no longer exercises the reader's `listDirectory` member, which the direct coverage of `operations.ts` needs. The case moved to a plugin that is not installed (`seedHooksDeclaringPlugin` without the install), and `installHooksDeclaringPlugin` lost its now-unused `commandName` parameter. **This file is also in 05-06's `files_modified` (same wave).** The executor protocol says such a straggler stops the task; the fix went into the Task 1 commit before that rule was noticed. The edit touches three regions (the `installHooksDeclaringPlugin` signature, the `seedHooksDeclaringPlugin` call inside it, and the info case with its comment); 05-06's record-literal edits may need a manual merge there.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Installed rows of a rejected manifest read the record too**
- **Found during:** Task 1
- **Issue:** `invalidManifestBlock` built its installed row with `componentsResolved: false`; with the record composed for every installed plugin, the plan's interfaces did not name this arm.
- **Fix:** The installed branch uses `recordInstalledRow`, with the record's status and the rejection reason. Converted the two "reports an installed plugin with ..." cases and "object-shaped dependencies reject an installed marketplace entry".
- **Commit:** `109acedc`

**2. [Rule 3 - Blocking] WR-09 advisory extraction moved into Task 1**
- **Found during:** Task 1
- **Issue:** The path arm needed the file advisories without the catalog's components or option note.
- **Fix:** `previewFileAdvisories` was extracted in Task 1 instead of Task 2.
- **Commit:** `109acedc`

**3. [Rule 3 - Blocking] operations.test.ts straggler** -- see `## Stragglers`. Commit `109acedc`.

### Pinned values the plan does not state

Each was checked against the code and is its documented behavior:

- A converted case whose record now stages MCP servers shows `(status unknown)` after each written server when no snapshot is loaded (ASTAT-01 / ASTAT-02: `stampAdapterEntries` stamps every server in `resources.mcpServers`): "SURF-01 / D-63-04: installed plugin with hooks/hooks.json ...", the three "MREC-04 / D-P3-05 ... sse server" cases (builtin stamps only `stub`; `events` stays `(unsupported sse)`), and the adapter "D-P3-05 ... non-path row" case. The new "RMV-04 / AVAR-04" and "AVAR-04 / D-PG10-06" cases show `(status unknown; unset PI_CM_X)`.
- In "AVAR-04 / D-PG10-06: a record-only row ...", the `requires:` line comes before the `note:` line, the renderer's fixed order (the catalog says every `note:` line follows the data lines).
- "D-PL5-05: a hosted plugin source ..." and "ADET-01: a components-not-resolved row ..." moved to a plugin that is not installed read `⊘ remote v1.0.0 (unavailable) {unsupported source}` with `components: not resolved`, the same row "INFO-05: not-installed npm-source plugin still emits `components: not resolved` (non-path gate preserved)" already pins.
- The lock-held row of an installed git plugin (`⊘ gplug v1.0.0 (failed) {lock held}`) now lists the record's `skills: gplug-skill` (plan: "lock outcomes included").
- "RMV-04 / D-PG10-06: an installed row names the unset required option its record declares, not the catalog's" writes an empty `skills/a/SKILL.md`, as its sibling D-PG10-06 case does; without any component on disk the catalog resolves `unavailable`, and the row reads `(installed) {options not set}` (FSTAT-07 keeps `installed` for `unavailable`).
- Converted declared-alpha cases expect `alpha-skill` (record name) rather than giving the record the source name `alpha-src-skill`, because that name exists in the fixture only to tell source names from record names.

### Other notes

- Every task commit's hook ran `npm run check:commit`; the Task 1 commit's second attempt failed only on the known flake "fails a reset, naming the pid, while a held probe still runs" (`test/architecture/ssh-git-host.test.ts`), which passed alone (44 of 44), and the third attempt passed.
- `test/integration/subagent-hook-ownership.test.ts` "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's" failed once in this worktree with `set_model did not finish within 30000 ms`, and it failed again with the pre-change `info.ts` restored. It does not touch info, and it passed in the final `npm run check`.
- The message-level examples of `docs/output-catalog.md` and their fixtures are unchanged, as the plan asks: "Success -- installed single scope" still shows source-style names such as `commands: c1, c2`, and "Components not resolved (external source)" still shows an `(installed)` row. A sentence in the new "Component lines" paragraph says the example names are only examples.

## Verification

- Unit: the four info unit files, 421 of 421; `test/orchestrators/plugin/operations.test.ts` and the two architecture files that call info pass.
- Direct coverage of `info.ts`: 100% after each task; of `operations.ts`: 100%.
- `npx fallow health`, `npx fallow dupes`, `npx fallow dead-code`: no finding after each task. ESLint on the changed files: clean.
- Cucumber, adapter profile: info, matchers, options, partial-install, verdict-info, the three companion-missing files, project-scope (64 of 64); plus every other feature file that runs `/claude:plugin info` (631 of 631). Builtin profile: info, matchers, builtin-status, verdict-info, the three companion-missing files, project-scope (19 of 19).
- `npm run check` on `b988dc97`: every static check, `test:unpaired`, and `test:integration` passed. The adapter cucumber profile ran 2571 scenarios, with 2570 passing and 1 failing: "A plugin option reaches the url and a header of a remote server (PG-CORE-03)" (`features/mcp-server/options.feature:335`). Its remote MCP call returned `Failed to connect to "plugin_demo_web_": OAuth HTTP request failed`. The scenario does not run info, and it passed when run alone under the adapter profile. The chain stopped there, so the remaining stages were run separately on the same tree: the builtin profile passed all 249 scenarios, and `test:coverage:direct:all` passed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits `109acedc`, `58377581`, and `b988dc97` are on HEAD (`git log --oneline dded4cfb..HEAD` lists 3).
- Modified files exist; the working tree holds only this SUMMARY.
