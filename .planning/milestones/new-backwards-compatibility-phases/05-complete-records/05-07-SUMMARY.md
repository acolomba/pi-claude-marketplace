---
phase: 05-complete-records
plan: 07
subsystem: tests
tags: [state, records, gen-05, fixtures]
status: complete

requires:
  - 05-01 (complete shared seeds and record writers)
provides:
  - complete plugin records in the install cascade, list, prune, clone collection, shared, dependency index, install result, disable cascade, cascade context, verdict read, and info status test files
affects: [05-11, 05-12]

actuals:
  tokens: 3500
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: ea2f4db1

tech-stack:
  added: []
  patterns:
    - "A record builder writes the six GEN-05 fields before any override spread, so a case that seeds a field keeps its value"
    - "A case that pins a record without a field keeps that record by destructuring the field out of the complete builder, or through the earlier-record builder"

key-files:
  created: []
  modified:
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/orchestrators/plugin/list-installed-row.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - test/orchestrators/plugin/clone-gc.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/dependency-index.test.ts
    - test/orchestrators/plugin/install-disable-cascade.test.ts
    - test/orchestrators/plugin/install-flow-cascade-context.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/mcp-verdict-read.test.ts
    - test/orchestrators/plugin/info-mcp-status.test.ts

key-decisions:
  - "mcp-verdict.test.ts needs no change: its only record values are the compatibilityBasis picks of the D-P3-13 table, and every row that lacks the basis is a left row"
  - "mcp-verdict-read.test.ts keeps legacyRecord for the cases that read a record without the fields, and adds completeRecord for the three neutral cases"
  - "The promotion case of install-flow-results records its staged server as an sse server, so its expected adapter-only dependency holds under the neutral basis"

requirements-completed: []

duration: 75min
completed: 2026-12-06
---

# Phase 5 Plan 07: Complete records in the install, list, prune, and MCP verdict tests Summary

Every plugin record that twelve of the thirteen planned test files build or write now holds `hookEntries: []`, `mcpServerConfigs: []`, `mcpBundle: false`, `dependencyDisabled: false`, `userConfig: null`, and `compatibilityBasis: "neutral"` (or the value its case seeds). With the six schema fields made required on a scratch copy, these files fail no case, and `tsc` reports errors only in the cases that pin a record without the fields.

## Task Commits

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | The install cascade cases build complete records | b677c711 | `install-cascade.test.ts` |
| 2 | The list, prune, clone collection, shared, and dependency index cases build complete records | 3e2a471a | `list-flow`, `list-installed-row`, `prune`, `clone-gc`, `shared`, `dependency-index` tests |
| 3 | The install result, disable cascade, and MCP verdict cases build complete records | ea2f4db1 | `install-disable-cascade`, `install-flow-cascade-context`, `install-flow-results`, `mcp-verdict-read`, `info-mcp-status` tests |

## What changed

- `install-cascade.test.ts`: the preinstalled records of `seedMarketplace` hold the six fields. This one builder fixed all 66 cases that failed under the flip.
- `list-flow.test.ts`: the four `state.json` record literals (two in the partial-row case, one in the CLONE fold case, one in the shared seed helper).
- `list-installed-row.test.ts`: `pluginRecord` writes the six fields before `...overrides`.
- `prune.test.ts`: the seeded records of the prune fixture and the orphan fixture.
- `clone-gc.test.ts`, `shared.test.ts`: their `pluginRecord`/`makePluginRecord` builders.
- `dependency-index.test.ts`: `pluginRecord` writes `dependencyDisabled: seed.dependencyDisabled ?? false`, in place of the spread that added the key only when seeded, so the seeded hold keeps its `true`.
- `install-disable-cascade.test.ts`: the installed record and the expected disabled record (`toDisabledRecord` copies every field).
- `install-flow-cascade-context.test.ts`: the one `state.json` literal.
- `install-flow-results.test.ts`: `pluginRecord` writes the six fields before `...overrides`.
- `mcp-verdict-read.test.ts`: new `completeRecord(resolvedSource, overrides)`, used by "MREC-03: reads a record's own server configs without the manifest", the D-P3-04 table, and "D-P3-10: reads a neutral record's dependency from its recorded servers".
- `info-mcp-status.test.ts`: `installRecord` holds the six fields.

## Flip check

The flip check is the recipe of the plan's interfaces, run by a scratch script that copies the working tree, makes the six `state-io.ts` fields required, runs `tsc` and the named files, and removes the copy.

Baseline at `dded4cfb` (before this plan): `tsc` errors per file matched the plan's probe exactly (install-cascade 1, list-flow 4, list-installed-row 1, prune 2, clone-gc 1, shared 1, dependency-index 1, install-disable-cascade 1, install-flow-cascade-context 1, install-flow-results 1, mcp-verdict 5, mcp-verdict-read 1, info-mcp-status 2; 104 in the tree). Failing cases per file also matched: install-cascade 66 of 124, list-flow 9 of 111, prune 32 of 39, clone-gc 11 of 18, shared 11 of 175, list-installed-row 0, dependency-index 0, and 0 in the six files of Task 3 (203 cases).

- Task 1: `install-cascade.test.ts`: 0 `tsc` errors, 124 of 124 cases pass (103 errors left in the tree).
- Task 2: 0 `tsc` errors in five of the six files; 1 in `list-installed-row.test.ts`, inside the D-P3-10 ws case (see Deviations). 427 of 427 cases pass.
- Task 3: 0 `tsc` errors in `install-disable-cascade`, `install-flow-cascade-context`, `install-flow-results`, and `info-mcp-status`. `mcp-verdict.test.ts` keeps its 5 errors, all in left cases (lines 151, 152, 153, 155: the table rows with `record: {}`; line 170: the D-MB-06 case). `mcp-verdict-read.test.ts` keeps 1 error, at the return of `legacyRecord`, the builder that only the left cases and the three legacy cases under Deviations call. 203 of 203 cases pass.

Under the flip of the schema alone, no case of the thirteen files fails at run time: the left cases fail only in `tsc`, because they pass their records straight to the reader, and the fallbacks they pin are in production code that 05-11 and 05-12 change.

## Left for the flip

From the plan's list:

- `mcp-verdict.test.ts`: the rows of `D-P3-13: a ${kind} read of a record with ${basis} basis under ${active} gives a ... baseline` whose record has no basis (`re-resolved`/builtin, `unreadable`/builtin, `unreadable`/none, `unreadable`/adapter with no basis); "D-MB-06: under the adapter, an unreadable legacy record does not excuse an mcpServers drop the neutral resolution does not make".
- `mcp-verdict-read.test.ts`: "MREC-03: reads a legacy record with no MCP trace as no servers without the manifest"; "MREC-02: re-resolves a neutral record without server configs that staged no server"; "MREC-02: re-resolves a legacy record with a staged server from the cached manifest"; "MREC-02: re-resolves a legacy record that stored the mcpServers kind"; "MREC-02: keeps the stored verdict when the legacy reader cannot read the manifest"; "P3-DC-24: reads an unreadable legacy record that staged a server as the adapter's dependency". All still call `legacyRecord`, unchanged.
- `info-mcp-status.test.ts`: "MREC-02: under builtin each server the record's servers read names is stamped, one install did not write included"; "MREC-02: under builtin, when the record's servers cannot be read, the servers install wrote are stamped"; "MREC-02: under builtin the servers are read from the row's own record". Their code is unchanged. They build their record with the shared `installRecord`, which is now complete; what they pin is the `re-resolved` and `unreadable` answers of the injected servers port, which the record's fields do not reach. They pass, and give no `tsc` error, under the schema flip.

Added by this plan (see Deviations):

- `list-installed-row.test.ts`: "D-P3-10: an installed row over a record whose staged server is a ws server carries no MCP dependency".
- `mcp-verdict-read.test.ts`: "UF-1: keeps the stored verdict of a git record whose plugin root is outside its clones"; both rows of "D-P3-13: the degrade baseline reader gives ${title}" ("a neutral record's sse drop under Pi's built-in MCP as readable", "an unreadable legacy record's stored verdict as unreadable"); "UF-1: the degrade baseline reader reads a git record from the clone its locations name".

## Stragglers

None. Every touched file is in `files_modified`. `mcp-verdict.test.ts` is in the list and needed no change.

## Deviations from Plan

### Cases the plan's list does not name

**1. [Rule 4 avoided - case kept, reported] The D-P3-10 ws installed-row case pins the adapter basis**
- **Found during:** Task 2, on the real tree.
- **Issue:** With `compatibilityBasis: "neutral"` from the completed `pluginRecord`, the case "D-P3-10: an installed row over a record whose staged server is a ws server carries no MCP dependency" read `partially-installed` with `{unsupported mcp}` instead of `installed`. Its record has no basis on purpose: its stored verdict is the adapter's (`installable: true`), and the neutral basis recomputes the verdict from the ws server config, which neither implementation runs. That is the adapter-basis fallback that the flip removes. "MREC-07: a partially-installed row over a ws server neither implementation runs carries no dependency" already covers the neutral outcome.
- **Action:** The case's subject and expectation are unchanged. It now builds its record by destructuring `compatibilityBasis` out of the complete builder (`const { compatibilityBasis: _neutralBasis, ...adapterBasisRecord } = pluginRecord(...)`), with a comment, so its record is the same adapter-basis record as before. Under the flip it gives one `tsc` error (line 1056) and still passes at run time. 05-11 or 05-12 should delete or convert it.
- **Commit:** 3e2a471a

**2. [Reported, not changed] Three verdict-read cases pin the legacy reader**
- **Found during:** Task 3, reading the cases before completing them.
- **Issue:** "UF-1: keeps the stored verdict of a git record whose plugin root is outside its clones", the two rows of "D-P3-13: the degrade baseline reader gives ${title}", and "UF-1: the degrade baseline reader reads a git record from the clone its locations name" each build a record with no `mcpServerConfigs` and no basis, so the reader takes the legacy path (the UF-1 containment refusal, the manifest re-resolution, the read from the clone). A complete record would skip that path and change each case's subject.
- **Action:** Left unchanged on `legacyRecord`, like the listed left cases. Under the flip they fail neither `tsc` (the error sits in the builder) nor at run time.

### Auto-fixed Issues

**3. [Rule 1 - values the case needs] The promotion case records its staged server**
- **Found during:** Task 3, on the real tree.
- **Issue:** "promotes an enabled dependency without materializing it" expects `declaresMcp: { kind: "mcp", runEvery: "adapter" }`. With a neutral basis and `mcpServerConfigs: []`, the record declares no server, and `declaresMcp` read `false`.
- **Fix:** The case's record now carries `mcpServerConfigs: [{ name: "mcp", config: { type: "sse", url: "https://mcp.example.com/sse" } }]`, the server its `resources.mcpServers` already names, as a server only the adapter runs. The subject (promotion without materializing) and the expected outcome are unchanged.
- **Commit:** ea2f4db1

### Judgement calls

- `mcp-verdict-read.test.ts`: `legacyRecord` keeps its `PluginInstallRecord` return type, so under the flip its one error sits at the builder, not in each case that calls it. Retyping it would move the error into the left cases, at the cost of a new type that the flip deletes with the builder.
- The three neutral cases now on `completeRecord` keep their explicit `compatibilityBasis: "neutral"` override, which names their subject.
- `info-mcp-status.test.ts`: `installRecord` is shared by about 50 cases, three of them left cases. Completing it changes the record those three pass, not their code or what they pin.

## Verification

- Each task's file run on the real tree passed: install-cascade 124 of 124; the six Task 2 files 427 of 427; the six Task 3 files 203 of 203.
- `npx tsc --noEmit -p .` and ESLint on the changed files passed before each commit. The commit hook (`check:commit`) passed for all three commits. The first hook run of the Task 3 commit failed only on the known flake "fails a reset, naming the pid, while a held probe still runs" (`test/architecture/ssh-git-host.test.ts`); that file passed alone (44 of 44), and the retry passed.
- `npx fallow dupes` exited 0 before each commit; no new clone group.
- `git show --name-only --format= <each commit> -- extensions` prints nothing: no production file changed.
- `npm run check` on `ea2f4db1` exited 1. `check:static` and `test:unpaired` passed. `test:integration` failed 1 of 230: "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's" (`test/integration/subagent-hook-ownership.test.ts`), with `set_model did not finish within 30000 ms`. That case fails the same way on a clean copy of `dded4cfb` (this plan's base, which has none of its commits), and alone on this tree three times, while the machine's load average was 40 to 95 with the sibling executors. The case does not import any file this plan changed. Because the chain stops there, the later stages ran by hand on the same tree: `test:cucumber` passed (adapter 2570 of 2570 scenarios, builtin 249 of 249), and `test:coverage:direct:all` exited 0 (403 records). See Deferred Issues.
- No cucumber scenario was added or changed: the plan changes test fixtures only, and no user-visible behavior.

## Deferred Issues

- `test/integration/subagent-hook-ownership.test.ts`, "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's": the main Pi session's `set_model` does not answer within 30 s, on this plan's tree and on the base `dded4cfb` alike. Out of scope for a fixture-only plan. It needs a run on an idle machine to tell load from a real regression. Not written to a shared `deferred-items.md`, to keep this wave's parallel worktrees free of a merge conflict.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits b677c711, 3e2a471a, and ea2f4db1 are on the branch.
- The twelve modified test files exist; `mcp-verdict.test.ts` is unchanged.
