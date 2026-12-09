---
phase: 05-complete-records
plan: 04
subsystem: agents
tags: [agents-index, grant-forms, rmv-05, gen-05, records]
status: complete

requires:
  - phase: 05-complete-records
    provides: complete record writers and shared seeds (05-01)
provides:
  - a grant rewrite that reads each agent's index row alone, with no legacy translation
  - an agents-index row that always stores mcpImplementation and mcpForms, required by the schema
  - complete plugin records in the seven shared orchestrator test files
affects: [05-06, 05-11, 05-12]

actuals:
  tokens: 47600
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: 46231841dc24dbc1935be0c78594d7746d0bcf00

tech-stack:
  added: []
  patterns:
    - "A stored grant pair whose two blocks are the same is no swap"
    - "A row that fails the pair check after passing the schema is an AG-4 corruption with the detail `/mcpForms: holds no <implementation> form`"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts
    - extensions/pi-claude-marketplace/bridges/agents/mcp-async-warning.ts
    - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
    - extensions/pi-claude-marketplace/bridges/agents/types.ts
    - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
    - extensions/pi-claude-marketplace/persistence/agents-index-io.ts
    - features/mcp-server/agent-grants.feature
    - features/step_definitions/mcp-server/agent-grants.steps.ts
    - test/bridges/agents/agent-grant-seeds.ts
  deleted:
    - extensions/pi-claude-marketplace/bridges/agents/legacy-grant-form.ts
    - test/bridges/agents/legacy-grant-form.test.ts
    - features/lib/mcp-agent-earlier-index.ts

key-decisions:
  - "The identical-pair rule lives in swapTo: it returns undefined when the active form's frontmatter equals the recorded form's, so needsAgentGrantRewrite finds no candidate and the row keeps its mcpImplementation"
  - "Test rows built by hand get the pair through sameGrantForms(frontmatter, warnings, droppedTools) in agent-grant-seeds.ts: the adapter form held and an identical built-in form, which is what a stage stores for an agent with no MCP grant"
  - "Rows a stage writes are asserted with the real generated frontmatter (taken out of the asserted file text into a const), while rows a test seeds for another subject use PLAIN_BLOCK"

requirements-completed: [RMV-05]

duration: 203min
completed: 2026-12-06
---

# Phase 5 Plan 04: Agents index rows read alone Summary

A switch between pi-mcp-adapter and Pi's built-in MCP now swaps only grant forms that an agent's index row stores: the legacy translation module and its warning matchers are gone, every row a stage writes stores both forms (even when they are the same), the agents-index schema requires the pair, and a load drops a row without it as an AG-4 corruption. The seven shared orchestrator test files now build complete GEN-05 plugin records.

## Performance

- Tasks: 3 of 3
- Commits: 3 (`5f4ecbdd`, `72b2bf59`, `46231841`)
- Started at the base `dded4cfb` (2026-12-06T20:13 -05:00); last task commit 2026-12-06T22:23 -05:00

## Task Commits

1. Task 1 (tracer): `5f4ecbdd` `feat(agents): leave agents whose index row stores no grant forms`
2. Task 2: `72b2bf59` `feat(agents): store grant forms on every agents-index row`
3. Task 3: `46231841` `test(state): seed complete records in the shared orchestrator tests`

## What changed

- `grant-rewrite.ts`: `isLegacyCandidate`, `isCandidate`, and `translateLegacyFile` are gone, with the imports of the legacy module and `isMcpAsyncWarning`. `storedSwap` returns `undefined` when the row already records the active implementation, and `swapTo` returns `undefined` when the active form is missing or its frontmatter equals the recorded form's. Header invariants 3 and 6 now say that an unreadable pair is an AG-4 corruption that skips the scope, an identical pair is no swap, and a row with no forms is never translated (only `reset` rebuilds such an index).
- `mcp-async-warning.ts` keeps `mcpAsyncWarning` and `CORRECTED_WARNINGS` and the constants they read.
- `grant-forms.ts`: `convertAgentGrantForms` always returns `storedGrantForms(fileForm, storedForm(agent), other === undefined ? undefined : storedForm(other))`, typed `StoredGrantForms`. `types.ts`: `StageAgentsInput.mcpGrantForms` is required.
- `agents-index-schema.ts`: `mcpImplementation` and `mcpForms` are required; the `adapter` and `builtin` members of `mcpForms` stay optional (AG-11). `schemaVersion` stays 1.
- `agents-index-io.ts`: `AgentGrantFormFields`, `parseAgentsIndexRow`, and the `hookDebugLog` import are gone. `AgentsIndexRow` is the entry without the two fields plus `StoredGrantForms`. `loadAgentsIndex` pushes a schema-valid row that fails `hasMatchedGrantForms` into `corruptions` as `<indexPath>.agents[<i>]: row failed schema validation (entry dropped) -- /mcpForms: holds no <mcpImplementation> form`.
- Scenario: the Outline "A legacy implementation-less agent switches its MCP grants" became the `@mcp` Scenario "An agent whose index row holds no grant forms keeps its file and row at a switch (RMV-05)".
- Docs: `world-and-stand-ins.md` ("Five more writers", no `stripAgentGrantForms()`), `docs/mcp-compatibility.md`, `docs/research/parity-gaps/subagents.md`.

## Failing without the change

- Scenario `features/mcp-server/agent-grants.feature:715` "An agent whose index row holds no grant forms keeps its file and row at a switch (RMV-05)": with the old `grant-rewrite.ts`, `mcp-async-warning.ts`, and `legacy-grant-form.ts` put back (from `git show HEAD:`) and the new feature and steps in place, it failed under both the adapter and the builtin profile at `Then the installed mcp agent file and index remain byte identical` (`agent-grants.steps.ts:354`; 14 steps, 13 passed, 1 failed). The translation rewrote the file to `tools: mcp:plugin_demo_stub/echo` with the built-in warning. With the new sources back, it passes under both profiles.
- Unit case "MGRT-01 / RMV-05: a row whose two stored forms are the same is not a candidate and is never rewritten" (`grant-rewrite.test.ts`): with the `grant-rewrite.ts` of `5f4ecbdd` put back, it fails (`AssertionError ... strictly equal`); the old rewrite swapped the identical pair and rewrote the row.

## Deleted tests

All deleted because their subject, the legacy grant translation or the warning matchers it used, no longer exists (RMV-05).

`test/bridges/agents/grant-rewrite.test.ts` (12 cases; the plan named 9):

- "P4-DC-06: a legacy row holding the adapter async warning is a candidate under Pi's built-in MCP"
- "P4-DC-06: a legacy row without the adapter async warning is never a candidate"
- "P4-DC-06: a legacy row whose file is not a generated agent is not a candidate"
- "P4-DC-06: a legacy row is never a candidate under pi-mcp-adapter"
- "P4-DC-06: a legacy agent gets the translated built-in block and its row stores both forms"
- "AGENTIDXFORM-01 / P4-DC-06: a row whose stored forms leave out its file's form is rewritten as a legacy row"
- "P4-DC-06: a translated legacy agent swaps back exactly after a switch to pi-mcp-adapter"
- "P4-DC-06: a legacy agent whose translation gives up keeps its file and is not a candidate again"
- "P4-DC-06: a legacy file that is not a generated agent is left with its row"
- Not named by the plan, same subject: "an implementation-less row with the exact corrected adapter warning is a candidate"; the table "an implementation-less row with a ${label} warning is not a candidate" (truncated, prefixed, suffixed, case changed); "an implementation-less corrected warning switches twice and retains exact provenance".

`test/bridges/agents/legacy-grant-form.test.ts` (whole file, `git rm`): "a stored corrected warning keeps its generation and unrelated provenance", "a stored warning near an exact MCP value stays byte identical", "MGRT-01: each mcp: entry of the plugin loses its key's last underscore; other entries stay", "MGRT-01: each per-tool exclude name of the plugin becomes Pi's built-in tool name", "MGRT-01: an exclude name of exactly 64 characters is translated", "MGRT-01: an exclude name whose translation passes 64 characters records the adapter form only", "D-CF6-10 / ANAME-02: the async and cannot-narrow warnings take the built-in texts in the block and the row", the table "D-CF6-10 / T-07-05: a double-quoted ${label} async warning item takes the quoted built-in text", "D-CF6-10: an async warning item with a mismatched closing quote stays byte identical", "AG-6: a body holding a --- line does not move the end of the block", and the table "AG-5: text that ${label} yields no forms".

`test/bridges/agents/mcp-async-warning.test.ts`: the describe `isMcpAsyncWarning` ("recognizes only the complete ${generation} warning for its implementation", historical and corrected) and the describe `rewriteMcpAsyncWarning` ("translates the exact ${generation} warning in both directions", historical and corrected; "leaves a ${label} warning unchanged", truncated, case changed, prefixed, suffixed, other text).

`features/mcp-server/agent-grants.feature`: "An agent an earlier release installed gets Pi's built-in grant at its first built-in session (MGRT-01)" and "A near-match MCP warning leaves an implementation-less agent untouched" (28 to 26 scenario headers).

## Converted tests

- Feature: the Outline "A legacy implementation-less agent switches its MCP grants" (historical, corrected) to the Scenario "An agent whose index row holds no grant forms keeps its file and row at a switch (RMV-05)".
- `grant-forms.test.ts`: "MGRT-01: an agent that renders the same in both forms records neither field" to "MGRT-01 / RMV-05: an agent that renders the same in both forms stores both forms"; "ANAME-02 / MGRT-01: without grant forms the agent maps no MCP server and the row records nothing" to "ANAME-02 / MGRT-01 / RMV-05: with no declared server and no implementation the agent maps no MCP server and stores the adapter form held beside the built-in form" (over `{ active: "none", declaredMcpServers: {} }`).
- `agents-index-io.test.ts`: the table "AGENTIDXFORM-01: a row with ${label} loads without stored grant forms" to "AGENTIDXFORM-01 / RMV-05: a row with ${label} is dropped as a corruption", with a kept row after the bad one, plus the new row label "no grant pair" (the schema-path case the plan asked for).
- New cases: "RMV-05: a row that stores no grant forms is not a candidate and its file and row stay as they are" and "MGRT-01 / RMV-05: a row whose two stored forms are the same is not a candidate and is never rewritten" (`grant-rewrite.test.ts`); "RMV-05: rejects a complete row without its grant pair" (`agents-index-schema.test.ts`); compile-time checks in `types.test.ts`, `agents-index-io.test.ts`, and `agents-index-schema.test.ts` that the input and the row types require the pair.
- Every other changed case keeps its title and subject and only gains `mcpGrantForms` on its stage call or the stored pair on its rows.

## Orphans

- `npx fallow dead-code` after the Task 1 deletions reported nothing; `npm run fallow` passed after each task.
- Test support, which production-mode fallow does not scan: `ADAPTER_ASYNC`, `BUILTIN_ASYNC`, and `builtinForm` in `test/bridges/agents/agent-grant-seeds.ts` lost their last importer in Task 1 (the deleted grant-rewrite cases). Task 2 removed their `export` keyword; they stay as private helpers of the seed file. `RawAgentsIndexRow`, added in Task 2, is private too.
- `test/persistence/fixtures/agents-index/single-row.json` and `per-row-corruption.json` have no reader anywhere (pre-existing; their rows lack the pair). Left as they are, out of scope.

## Flip check

Run on a copy of the tracked tree at the Task 3 content (`flip.sh` in the plan's scratch folder): the plan's perl substitution removed `Type.Optional` from all six record fields of `state-io.ts` (none left), then `tsc` and the seven files ran there, and the copy was removed.

- `tsc`: 92 errors in 53 files, none in the seven owned files except `update-swap.test.ts(624,10)` and `(662,10)`, TS2790 (`delete installed.mcpServerConfigs`) inside the two D-MB-06 pinning tests. One error is in production (`state-io.ts`), which belongs to 05-11 and 05-12.
- Tests: `update-swap.test.ts` imports `seedPathMarketplace` from `update-flow.test.ts`, which 05-06 owns. That import also runs every `update-flow.test.ts` case, and its `makePluginRecord` still builds incomplete records, so the first flip run (before the typed literals were completed) failed 370 of 1270. To see the owned files' own records, the second run also completed `makePluginRecord` in the copy only: 1254 passed, 16 failed. 13 failures are `update-flow.test.ts` cases (05-06's file); the other 3 are the update-swap pinning tests below. Nothing failed in uninstall, prune-rollback, reinstall-flow, install-flow-ledger, install-outcome, or marketplace/shared.
- Real tree: the seven files pass (1270 of 1270).

## Left for the flip

`test/orchestrators/plugin/update-swap.test.ts`, records left as they are:

- "D-MB-06: a --partial update of an unreadable legacy sse record under Pi's built-in MCP reports the degrade as not new" (fails under the flip; `tsc` TS2790)
- "D-MB-06 / SEV-03: a --partial update of an unreadable legacy stdio record that adds a server only the adapter blocks reports a new degrade under pi-mcp-adapter" (fails under the flip; `tsc` TS2790)
- "D-P3-02: a failed swap keeps no basis on a legacy record beside the intent mark" (the `no basis on a legacy record` case of the table; fails under the flip)
- "D-P3-02: an all-success swap of a legacy record records the neutral verdict with its basis" was also listed, but it passes under the flip.

## Stragglers

- `extensions/pi-claude-marketplace/bridges/agents/stage.ts` (Task 2): one comment now says the row records both forms (RMV-05). No other plan of this wave owns it.
- `features/step_definitions/plugin/installation.steps.ts` (Task 2): the Given "the agents index of the {word} scope records generated name {string} for {string} at {string}" seeds a row; it now carries the pair, or the load would drop it as a corruption. 05-11 (a later wave) also edits this file.
- `test/orchestrators/plugin/update-flow.test.ts` (Task 2): the seeded row of "D-26 / T-29-29 / T-29-35: convergePlugin keeps an agent file a user edited and fails the move when rematerialize is ${String(rematerialize)}" gained `...sameGrantForms(PLAIN_BLOCK)`, with one import. 05-06 owns this file in this wave, which the plan's protocol says stops the task. Without the hunk both cases still pass, but through another path: the row is dropped as a corruption, so the edited file is an unindexed foreign file instead of an owned row whose file a user edited. The hunk keeps the subject. It touches the import block (`agent-grant-seeds.ts`) and one row near line 15110, away from `makePluginRecord`; a conflict with 05-06 would be in the import block only.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Seeded index rows outside the plan's file list**
- **Found during:** Task 2
- **Issue:** Rows that tests and one step write as raw JSON had no pair, so the stricter load would drop them and change each case's subject.
- **Fix:** Gave them the stored pair (see Stragglers).
- **Files modified:** `features/step_definitions/plugin/installation.steps.ts`, `test/orchestrators/plugin/update-flow.test.ts`
- **Commit:** `72b2bf59`

**2. [Rule 1 - Pin] The corruption details of the converted io table**
- **Found during:** Task 2
- **Issue:** The plan says each table row is dropped with the pair-check line. Only the schema-valid row whose form is missing gets it (`/mcpForms: holds no adapter form`). A row missing either field fails the schema first, so its detail is the typebox one: `<root>: must have required properties mcpForms`, `<root>: must have required properties mcpImplementation`, and for the new "no grant pair" row `<root>: must have required properties mcpImplementation, mcpForms`. This is the plan's own loader rule ("a row without the fields fails the schema on the existing path"). The run's values are pinned.
- **Commit:** `72b2bf59`

**3. [Rule 1 - Pin] A stage-test expectation of the D-PL1-02 hygiene line**
- **Found during:** Task 2
- **Issue:** The corrupt-row warning of "D-PL1-02: tags index and conversion warnings hygiene and duplicates discovery, in stable order" now lists `mcpImplementation, mcpForms` among the missing properties.
- **Fix:** The expected message adds the two names, as the run shows.
- **Commit:** `72b2bf59`

### Judgement calls

- `docs/mcp-compatibility.md`: besides the sentence the plan named, the paragraph about recognizing earlier warning wordings (near line 505) described the deleted matcher, so it now says the rewrite writes the warnings the row stores for the new implementation.
- `test/bridges/agents/stage.test.ts` gained a local `readOnlyFrontmatter(name, description, sourcePath)` to build the expected frontmatter of an acme agent with only `Read`, which several converted expectations share.
- AG-5 in stage.test.ts ("keeps the grant forms of this plugin's row whose file a user edited") stages under Pi's built-in MCP, so its reviewer row records `mcpImplementation: "builtin"`; the expectation overrides `sameGrantForms` with that value.
- `update-swap.test.ts` needed no Task 3 change: its own record literal was already complete, and its other records come from `update-flow.test.ts` (05-06) or are the pinning tests.
- Shared instruction over plan protocol: where a run showed a value the plan did not state, the run's value was pinned and reported here, as the dispatch's shared rules ask.

### Baseline differences (plan taken at 2c2ef40c, run on dded4cfb)

- `grant-rewrite.test.ts` held 3 more legacy-path cases than the plan listed (above).
- The Task 2 probe in the plan did not list `update-flow.test.ts` or `installation.steps.ts`; both seed raw rows (above).
- All acceptance greps matched the plan's expected values: Task 1 (0, 0, 0, 0, 26, 0, 0, 0, 0) and Task 2 (3, 0, 0, 0, 0).

## Verification

- Task 1: typecheck, the named unit files (45/45), direct coverage of the two sources, lint, fallow, check:features, and the agent-grants feature under the adapter (19 scenarios) and builtin (11) profiles passed. The commit hook failed once on the known `ssh-git-host` flake, which passed alone, and the retry passed.
- Task 2: typecheck; unit tests over the agents bridge, the agents-index persistence tests, the seven orchestrator files, `agent-grants-step`, and `update-flow` (2140/2140); direct coverage of grant-forms, grant-rewrite, the schema, the io module, types, and stage; lint; fallow; check:features; cucumber adapter on agent-grants, `features/agent`, and the three plugin features that use the seeding step (216/216); builtin (14/14). `test:integration` failed one case, "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's" (`set_model did not finish within 30000 ms` at the first session start, before any plugin install), under a load average of 60 to 80; the same case passed inside the later full `npm run check`.
- Task 3: the seven files (1270/1270), `fallow dupes`, and eslint passed; the flip check is above.
- `npm run check`: exit 0 on the fourth run (cucumber adapter 2567/2567 scenarios, builtin 247/247;
  static gates, unpaired, integration, and direct coverage green). The three earlier runs each failed
  on one load-related timeout in code this plan does not touch, and each passed alone: the
  `state-generation.feature:155` "No models available" scenario, the ssh-git-host test "fails a
  reset, naming the pid, while a held probe still runs" (44/44 alone), and the 25-second json-mode
  timeout of `failure-messages.feature:153` (10/10 alone under adapter).

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
