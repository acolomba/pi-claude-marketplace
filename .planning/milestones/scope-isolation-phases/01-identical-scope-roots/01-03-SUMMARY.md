---
phase: 01-identical-scope-roots
plan: 03
subsystem: edge
tags: [scope-roots, read-only-view, llm-tools, completion, cucumber]

requires:
  - phase: 01-identical-scope-roots
    provides: "ScopeReadView and the router's fourth handler argument, scopeRootsProbe, scopeRootsRelation (plan 01-02); scopeRootsSharedText (plan 01-01)"
provides:
  - "withParsedArgs and withScopeOnlyArgs pass the router's read view to the operation (no fourth argument when there is none)"
  - "list, info, search, pending, autoapply (show), marketplace list, and marketplace info read the user scope only under the view"
  - "GetPluginInfoOptions.readsProjectScope: false, so info under the view reads no project record"
  - "marketplace list and marketplace info label a record with the scope it was read from"
  - "the two LLM list tools: user-only read, user-only generation check, and the scopeRootsSharedText line first while the roots are not distinct"
  - "makeLocationsResolver reads the project scope as empty while the roots are not distinct, asking the relation at most once per resolver"
  - ".fallowrc.json with no ignoreExports key"
affects: [01-05 load, 01-07 invocation readers, 01-08 docs]

actuals:
  tokens: 17354
  tasks: 3
  commits: 3
plan_head_before: debca28f52de7131fa291cbf156004b13e797f93
plan_head_after: 2d3aa905d5d9af3323502677917522c7039bcf88

tech-stack:
  added: []
  patterns:
    - "A read handler applies the view with one expression: `const scope = view?.scope ?? parsed.scope`"
    - "A tool call runs its probes from one ctx.cwd read, so the scope-roots check adds no cwd read"
    - "A resolver memoizes one relation promise, created on its first project-scope read"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts
    - extensions/pi-claude-marketplace/edge/handlers/marketplace/list.ts
    - extensions/pi-claude-marketplace/edge/handlers/marketplace/info.ts
    - extensions/pi-claude-marketplace/edge/handlers/tools.ts
    - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/list.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/info.ts
    - features/lib/result-rows.ts
    - features/plugin/shared-scope-roots.feature
    - .fallowrc.json
    - test/edge/handlers/plugin/shared.test.ts
    - test/edge/handlers/plugin/list.test.ts
    - test/edge/handlers/plugin/info.test.ts
    - test/edge/handlers/plugin/search.test.ts
    - test/edge/handlers/plugin/pending.test.ts
    - test/edge/handlers/plugin/autoapply.test.ts
    - test/edge/handlers/marketplace/list.test.ts
    - test/edge/handlers/marketplace/info.test.ts
    - test/edge/handlers/tools.test.ts
    - test/orchestrators/edge-deps.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/marketplace/list.test.ts
    - test/orchestrators/marketplace/info.test.ts

key-decisions:
  - "Under the read view, plugin info reads no project record (new option readsProjectScope: false), because a shared project record is the user record and would mark every user MCP server overridden by project scope"
  - "marketplace list and marketplace info show the scope a record was read from, not the record's stored scope field, which in a shared store can name the project scope"
  - "Bare autoapply under the view passes projectTrusted: false, so the effective value comes from the user scope's files alone"
  - "The tools put the warning in its own first content block, ahead of a generation refusal too; details keep their shape"
  - "The read scenarios are seven separate scenarios, not an Outline: the result-table step compares every envelope field, and the six commands' results have different fields"

patterns-established:
  - "A store both scopes share can hold a record whose stored scope names the other scope; surfaces label rows with the scope they read"

requirements-completed: [ISO-01]

coverage:
  - id: D1
    description: "The wrappers pass the view on; each of the seven read handlers reads the user scope only under the view and as before without it"
    requirement: ISO-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/shared.test.ts, list, info, search, pending, autoapply, marketplace/list, marketplace/info (ISO-01 cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each read-only command, against a real Pi whose agent folder is this project's .pi, shows a shared store once under the user scope after one warning, and changes no project file"
    requirement: ISO-01
    verification:
      - kind: behavioral
        ref: "features/plugin/shared-scope-roots.feature (seven read scenarios)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Both LLM tools read the user scope only and open with the shared or uncertain line while the roots are not distinct, check the user generation only, and follow each call's own relation"
    requirement: ISO-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/tools.test.ts#ISO-01: the tools read a shared store once, as the user scope"
        status: pass
    human_judgment: false
  - id: D4
    description: "Completion reads the project scope as empty while not distinct, asks the relation once per resolver and never for the user scope, and each resolver follows its own relation"
    requirement: ISO-01
    verification:
      - kind: unit
        ref: "test/orchestrators/edge-deps.test.ts#ISO-01: completion reads the project scope as empty while the scope roots are not two folders"
        status: pass
    human_judgment: false

duration: 70min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 03: Read-only surfaces read a shared store once Summary

**While this project's `.pi` folder is, or may be, the Pi agent folder, the seven read-only commands, the two LLM list tools, and tab completion read the store once, as the user scope; the commands warn once and the tools open with the same warning line.**

## Performance

- **Duration:** about 70 min, plus about 18 min for the full `npm run check`
- **Completed:** 2026-12-18
- **Tasks:** 3
- **Files modified:** 29

## Accomplishments

- `withParsedArgs` and `withScopeOnlyArgs` pass the router's view to the operation, and no fourth argument when there is none.
- `list`, `info`, `search`, `pending`, bare `autoapply`, `marketplace list`, and `marketplace info` read `view?.scope ?? <typed scope>`, so a typed `--scope project` also reads the user scope once under the view.
- Bare `autoapply` under the view lists only the user scope's two files and takes its value from them (`projectTrusted: false`).
- `plugin info` under the view reads no project record, so a user server never reads `overridden by project scope` from its own record.
- `marketplace list` and `marketplace info` label each record with the scope they read it from.
- `pi_claude_marketplace_list` and `pi_claude_marketplace_plugin_list` ask how the roots relate on every call (a throwing probe counts as uncertain). While not distinct, the call reads and checks the generation of the user scope only, and its first content block is `scopeRootsSharedText(relation)`, also in front of a generation refusal. The check reuses the call's one `ctx.cwd` read.
- Completion's resolver reads the project scope as empty while not distinct, and asks the relation once, on its first project read.
- `.fallowrc.json` has no `ignoreExports` key.

## Task Commits

1. **Task 1: `list` shows a shared store's installation once, under the user scope (tracer)** - `4afe963c` (feat)
2. **Task 2: The other six read-only commands read the user scope under the view** - `8dd4d395` (feat)
3. **Task 3: The LLM tools and tab completion read a shared store once** - `2d3aa905` (feat)

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing] plugin info read the project record under `--scope user`**
- **Found during:** Task 2
- **Issue:** Under `--scope user`, `getPluginInfo` reads the project scope's record to mark overridden MCP servers. In a shared store that record is the user record, so every user server would read `overridden by project scope`. This also broke the plan's prohibition "never read the project scope's records while the roots are shared or uncertain".
- **Fix:** New option `readsProjectScope?: false` on `GetPluginInfoOptions`; the info handler sets it under the view.
- **Files modified:** `orchestrators/plugin/info.ts`, `test/orchestrators/plugin/info.test.ts` (outside `files_modified`)
- **Commit:** `8dd4d395`

**2. [Rule 1 - Bug] marketplace list and info showed `[project]` for a user-scope read**
- **Found during:** Task 2 (the marketplace info scenario showed `scope: project` after the handler change)
- **Issue:** Both orchestrators rendered the record's stored `scope` field. In a shared store the user scope holds the record that `marketplace add --scope project` wrote, which stores `project`.
- **Fix:** Both label the record with the scope it was read from. Distinct roots are unchanged, because a record there stores its own scope.
- **Files modified:** `orchestrators/marketplace/list.ts`, `orchestrators/marketplace/info.ts`, and their tests (outside `files_modified`)
- **Commit:** `8dd4d395`

**3. [Rule 3 - Blocking] The search scenario could not compare its rows after a warning**
- **Found during:** Task 2
- **Issue:** `the result lists these plugins:` needs exactly one result, and `the results list these marketplaces and plugins:` refused a `plugin-search` result. So the harness failed the scenario for rows no step compared.
- **Fix:** `resultsRowRecords` in `features/lib/result-rows.ts` reads a search's matches when it has no unreadable-catalog row; a search with one still fails there.
- **Commit:** `8dd4d395`

**4. [Plan shape] Seven scenarios instead of one Outline**
- **Found during:** Task 2
- **Issue:** `the command reports these results:` compares every envelope field, and the six commands' results have different fields, so one Outline table cannot state them. The acceptance grep `| marketplace info fixtures` does not match; the scenario runs `marketplace info fixtures --scope project`.
- **Fix:** One scenario per command, each with its full result table.

**5. [Plan rule] No completion scenario**
- **Found during:** Task 3
- **Issue:** "Completion offers a shared store's plugin once" passed before the change, because the provider folds equal suggestions.
- **Fix:** As the plan says, the scenario was not added. The edge-deps unit tests carry the proof.

---

**Total deviations:** 5 (Rule 1: 1, Rule 2: 1, Rule 3: 1, plan shape: 2). **Impact:** Seven files beyond `files_modified` (three orchestrators, three orchestrator tests, one harness module), all needed for the plan's own truths. Distinct roots behave as before.

## Failing without the change

- **Task 1 tracer** ("Listing shows a shared store's installation once ..."), before the handler change: the list result had `tally success count` 2 (the plugin under both scopes) where 1 was expected.
- **Task 2 scenarios**, run with the six handlers and three orchestrators reverted to the Task 1 commit: all six failed. Pending, marketplace list, and search: success count 2 instead of 1. Autoapply: four files listed, two of them `[project]`. Plugin info: `marketplace scope` and `plugin scope` were `project`. Marketplace info: `scope` was `project`.
- **Orchestrator unit tests:** with only the two marketplace orchestrators reverted, the three new ISO-01 cases failed (3 of 3). The new `readsProjectScope` case does not compile without the option.
- **Completion scenario:** passed before the change, so it was dropped (deviation 5).

## Verification

- Each task's verify chain: unit tests, `npm run typecheck`, `npm run fallow` (Tasks 2 and 3), `npm run check:features`, direct coverage at 100% for every changed source pair (12 pairs), and cucumber `adapter` and `builtin` over `shared-scope-roots.feature` (adapter 38 scenarios; builtin runs 0, as the feature has no builtin tag). The related features (list, search, pending, info, autoapply, marketplace info and list, model-tools, status-freshness) passed under `adapter`.
- `npx fallow dupes` before each commit: no clone group.
- **Full `npm run check` on the final code commit `2d3aa905`: exit 0.** Cucumber adapter 2695 scenarios, builtin 249, direct coverage 412 records.

## Deferred Issues

- Bare `autoapply` under the view still reports an invalid config file twice, as `[user]` and `[project]`, when the shared store's config is invalid: `statusOrReport` in `orchestrators/reconcile/autoapply-setting.ts` lists every invalid file it loaded. The handler cannot reach this; it needs an orchestrator change.

## Known Stubs

None.

## Fallow markers

- Removed: the last `.fallowrc.json` `ignoreExports` entry (`shared/notification-grammar.ts` `scopeRootsSharedText`), and with it the `ignoreExports` key.
- No `fallow-ignore` source marker was added.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The tool warning line is `scopeRootsSharedText`, which names no path; `tools.test.ts` pins its literal words for both relations (T-01-07).

## Self-Check: PASSED

- FOUND: every modified file listed in key-files.
- FOUND: commits `4afe963c`, `8dd4d395`, `2d3aa905` are ancestors of HEAD.
