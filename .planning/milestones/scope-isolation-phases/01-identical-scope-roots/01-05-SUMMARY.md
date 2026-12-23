---
phase: 01-identical-scope-roots
plan: 05
subsystem: load
tags: [scope-roots, load, reconcile, autoapply, background-update, mcp, hooks, cucumber]

requires:
  - phase: 01-identical-scope-roots
    provides: "scopeRootsRelation, scopeRootsProbe, notifyScopeRootsShared, scopeRootsSharedText, and the world's usePiWithAgentDirectory (plans 01-01, 01-02)"
provides:
  - "LoadReconcileOptions.scopeRoots and the load's shared-store branch: one scope-roots-shared warning, a read-only pass of the user scope, no autoapply, no MCP option hold-back"
  - "index.ts computes the relation once per resources_discover and loads the project scope only when trusted and distinct (hydrate, MCP refresh, PATH recompute, autoapply, discovery)"
  - "orchestrators/scope-roots.ts: scopeRootsDistinct(cwd, relate?) and projectScopeLoads(cwd, projectTrusted, relate?)"
  - "agentGrantsStep, withholdUserOptionServersAtStartup, and createBackgroundPass take a defaulted relate parameter and write nothing unless the roots are distinct"
  - "builtin registration takes the project scope through projectScopeLoads"
  - "RegisterHooksBridgeOptions.scopeRootsRelation, defaulted from persistence/scope-roots.ts, gates the session_start project hydrate"
  - "features/plugin/shared-scope-roots-load.feature: five scenarios"
affects: [01-07 invocation, 01-08 docs]

actuals:
  tokens: 19400
  tasks: 2
  commits: 2
plan_head_before: d2a3281354ca5368c409762e5fb25c94e4167d4e
plan_head_after: e4fb47aa2b061b7fa488f25fac4e7c5084b9a7ed

tech-stack:
  added: []
  patterns:
    - "A writer that runs without a command takes the scope-roots relation through a defaulted last parameter (or a bridge option), so production callers stay unchanged and tests inject the relation"
    - "An uncertain relation is treated like shared: every writer stands down"

key-files:
  created:
    - features/plugin/shared-scope-roots-load.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
    - extensions/pi-claude-marketplace/orchestrators/scope-roots.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - test/orchestrators/reconcile/load.test.ts
    - test/index.test.ts
    - test/orchestrators/scope-roots.test.ts
    - test/orchestrators/mcp/builtin-registration-step.test.ts
    - test/orchestrators/mcp/agent-grants-step.test.ts
    - test/orchestrators/reconcile/option-withhold.test.ts
    - test/orchestrators/marketplace/background-pass.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/integration/workflow-kind-inversion.test.ts
    - test/architecture/hooks-lifecycle.test.ts

key-decisions:
  - "index.ts computes the relation before the try of resources_discover, through a wrapper that turns a throw into uncertain, so the load, discovery, and every project-scope step see one answer per load"
  - "projectScopeLoads lands with Task 2, where builtin registration first uses it; landing it in Task 1 would have left an unused export that fallow fails on"
  - "The hooks bridge asks the relation only when Pi trusts the project, so an untrusted project computes no relation at session_start"
  - "The background scenario trusts the project, because a TUI Pi asks the trust question when the shared .pi folder holds trust-requiring files, and compares the config and installation record bytes, because the TUI Pi writes its own settings.json into the shared agent folder"

patterns-established:
  - "A cucumber TUI scenario with a shared agent folder trusts the project and compares the extension's own files, not Pi's"

requirements-completed: [ISO-04]

coverage:
  - id: D1
    description: "With shared or uncertain roots the load sends one scope-roots-shared warning first, reads the user scope only, runs no autoapply step and no MCP load step, and changes no file, trusted or not; a user scope of another generation warns after it; a refused warning is debug-logged and the pass still runs"
    requirement: ISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/reconcile/load.test.ts (ISO-04 cases)"
        status: pass
      - kind: unit
        ref: "test/index.test.ts (shared agent folder and refused scope-roots read cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A reload of a shared store warns once, reports the pending install under the user scope, installs nothing, changes no project file, and offers no skill, with autoapply on, in a project Pi trusts and in one it does not"
    requirement: ISO-04
    verification:
      - kind: other
        ref: "features/plugin/shared-scope-roots-load.feature (three reload scenarios, adapter profile)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A shared store's installed skill is offered once, after the one warning"
    requirement: ISO-04
    verification:
      - kind: other
        ref: "features/plugin/shared-scope-roots-load.feature#A shared store's skill is offered once, from the user scope (ISO-04)"
        status: pass
    human_judgment: false
  - id: D4
    description: "With roots that are not distinct the agent grants step rewrites no agent file, the factory holds back no server, the background pass takes no gate step and updates nothing, builtin registration registers a shared record once as the user scope, and the hooks session_start hydrates only the user scope; with distinct roots each behaves as before"
    requirement: ISO-04
    verification:
      - kind: unit
        ref: "test/orchestrators/{mcp/agent-grants-step,mcp/builtin-registration-step,reconcile/option-withhold,marketplace/background-pass,scope-roots}.test.ts, test/bridges/hooks/event-router.test.ts (ISO-04 cases)"
        status: pass
    human_judgment: false
  - id: D5
    description: "In a TUI session on a shared store, the background update sends no notice and leaves the config and installation record bytes as they were"
    requirement: ISO-04
    verification:
      - kind: other
        ref: "features/plugin/shared-scope-roots-load.feature#The background update leaves a shared store as it was (ISO-04)"
        status: pass
    human_judgment: false

duration: 67min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 05: Loading Pi on a shared store reads once and writes nothing Summary

**When this project's `.pi` folder is, or may be, the Pi agent folder, the load warns once and reads the store as the user scope only. The factory, `session_start`, and the background autoupdate pass then write nothing, and built-in MCP and the hooks bridge see the store once.**

## Performance

- **Duration:** about 67 min, including about 17 min for the full `npm run check`
- **Started:** 2026-12-18T18:52:49Z
- **Completed:** 2026-12-18T19:59:50Z
- **Tasks:** 2
- **Files modified:** 20 (1 created)

## Accomplishments

- `loadReconcile` takes the required `scopeRoots` relation. When the relation is not `distinct`, the load sends one `scope-roots-shared` warning, warns for a user scope of another generation, and runs the read-only pass over the user scope with no MCP load step. It skips the autoapply check. A failed warning is debug-logged, and the load continues (NFR-2).
- `index.ts` computes the relation once per `resources_discover`. A throw counts as uncertain. The project scope counts as loaded only when Pi trusts the project and the relation is `distinct`. That rule applies to the hook hydrate, the MCP server refresh, the PATH recompute, autoapply, and discovery.
- `scopeRootsDistinct` and `projectScopeLoads` in `orchestrators/scope-roots.ts` give the writers one shared check.
- The agent grants step, the factory's MCP option hold-back, and the background pass return before any write when the roots are not distinct, and each debug-logs why. The pass returns before its first gate step.
- Built-in MCP registration takes the project scope through `projectScopeLoads`. A shared record registers once, owned by the user scope.
- The hooks bridge's `session_start` hydrate takes the project scope only when Pi trusts the project and the roots are distinct. The relation comes from a new `scopeRootsRelation` option, defaulted from `persistence/scope-roots.ts`, so the bridges-hooks zone imports no orchestrator.
- `features/plugin/shared-scope-roots-load.feature` has five scenarios: a reload with autoapply on (default trust), the same reload trusted and untrusted, a shared store's skill offered once, and a TUI background update that leaves the store as it was.

## Task Commits

1. **Task 1: A load of a shared store warns once, reads it as the user scope, and applies nothing (tracer)** - `5c09a5a7` (feat)
2. **Task 2: Session, factory, background, and hooks writers stand down for a shared store** - `e4fb47aa` (feat)

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts` - `scopeRoots` option and the shared-store branch
- `extensions/pi-claude-marketplace/index.ts` - `loadScopeRoots`, the trusted-and-distinct project rule
- `extensions/pi-claude-marketplace/orchestrators/reconcile/README.md` - the shared-store paragraph
- `extensions/pi-claude-marketplace/orchestrators/scope-roots.ts` - `scopeRootsDistinct`, `projectScopeLoads`
- `extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts` - project scope through `projectScopeLoads`
- `extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts` - stands down unless distinct
- `extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts` - the startup step stands down unless distinct
- `extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts` - returns before the first gate step unless distinct
- `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts` - `scopeRootsRelation` option, the trusted-and-distinct hydrate
- `features/plugin/shared-scope-roots-load.feature` - `Feature: Plugin shared scope roots load`
- The tests in each source-test pair, plus `test/integration/workflow-kind-inversion.test.ts` and `test/architecture/hooks-lifecycle.test.ts` (see Deviations)

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `projectScopeLoads` landed in Task 2, not Task 1**
- **Found during:** Task 1
- **Issue:** Task 1's acceptance grep expected `projectScopeLoads` in `orchestrators/scope-roots.ts`. In Task 1, `index.ts` computes the relation whether or not Pi trusts the project, so nothing used the helper. An unused export fails `fallow dead-code`.
- **Fix:** Added `projectScopeLoads` and `scopeRootsDistinct`, with tests, in Task 2, where builtin registration uses the first and the three writers use the second.
- **Files modified:** `extensions/pi-claude-marketplace/orchestrators/scope-roots.ts`, `test/orchestrators/scope-roots.test.ts`
- **Commit:** `e4fb47aa`

**2. [Rule 3 - Blocking] `loadReconcile` caller outside the plan's file list**
- **Found during:** Task 1
- **Issue:** `scopeRoots` is a required option, so `test/integration/workflow-kind-inversion.test.ts` failed the type check.
- **Fix:** That call passes `scopeRoots: { kind: "distinct" }`.
- **Files modified:** `test/integration/workflow-kind-inversion.test.ts`
- **Commit:** `5c09a5a7`

**3. [Rule 1 - Bug] `test/index.test.ts` working-folder read counts**
- **Found during:** Task 1
- **Issue:** Computing the relation reads `event.cwd` one more time per discover, so every read ordinal moved by one. With an uncertain relation, discovery skips the project read, so that case reads one time fewer.
- **Fix:** Updated the ordinals and the refused-read message. The uncertain case asserts `CWD_READS_PER_DISCOVER - 1`, with a comment.
- **Files modified:** `test/index.test.ts`
- **Commit:** `5c09a5a7`

**4. [Rule 3 - Blocking] The hooks lifecycle test read the hydrate's roots before it awaited `session_start`**
- **Found during:** Task 2 (the commit hook's `test:unpaired`)
- **Issue:** `test/architecture/hooks-lifecycle.test.ts` asserted the roots that the live `session_start` read without awaiting it first. That worked only because the hydrate started its reads before its first await. The hydrate now asks the relation first, so the project read comes later.
- **Fix:** The test awaits the live `session_start` before its assertions. The assertions are unchanged.
- **Files modified:** `test/architecture/hooks-lifecycle.test.ts`
- **Commit:** `e4fb47aa`

**5. [Rule 3 - Blocking] The background scenario trusts the project and compares the extension's files only**
- **Found during:** Task 2
- **Issue:** The plan's step `Given pi runs with its agent folder at this project's .pi folder` left the TUI Pi at its "Trust project folder?" prompt, because the shared `.pi` folder holds trust-requiring files, and readiness timed out. With trust, the TUI Pi writes its own `settings.json` (`radiusIntroShown`, `lastChangelogVersion`) into the shared agent folder, so `the files of the project scope are unchanged` failed on a file Pi wrote. `state.json` was unchanged.
- **Fix:** The scenario uses `..., trusting the project` and `the config and installation record bytes of the project scope are remembered` / `are unchanged`. A background update would rewrite `state.json`, so the record check still catches one.
- **Files modified:** `features/plugin/shared-scope-roots-load.feature`
- **Commit:** `e4fb47aa`

## Failing without the change

- **Task 1 tracer** ("A reload of a shared store warns once and applies nothing, even with autoapply on"): with `index.ts` passing a distinct relation, the scenario failed at `Then the session reports these results:` with no results, because the startup autoapply had already installed demo.
- **All five scenarios at the pre-plan head `d2a32813`** (a scratch worktree with only the new feature file copied in, since removed): all five failed.
  - The three reload scenarios and the skill scenario failed at `Then the session reports these results:` with no results: no warning, and autoapply had applied the config.
  - The background scenario failed at `Then the tui session reports no notice` with the notice `Plugin updated: demo · Run /reload to apply`.
- **Background scenario against Task 1 alone** (only `background-pass.ts` reverted to `5c09a5a7`): it failed with the same `Plugin updated: demo` notice. So the pass's own check is what makes it pass.
- **Guard:** the skill scenario's `Then the session offers these skills:` step (`/skill:demo-skill` once) already passed at the pre-plan head, even in a trusted project. Pi offers a skill path once, even when two scopes discover it. That step stays as a guard. The scenario fails without the change only on the missing warning row.
- **Unit RED for Task 2:** with the five writer sources at `5c09a5a7` and the new tests in place, 10 of the new cases failed across the five pairs. The record `.gsd/tdd-evidence/01-05/red.json` (target "ISO-04 / D-PL8-01: a pass whose scope roots are shared takes no gate step, updates nothing, and sends nothing") passed `check tdd-red-evidence` with `RED_EVIDENCE_OK`. Semantic check: the target ran and failed on its first assertion, because the pass took gate steps where none were expected. It was not a load error.
- **Unit check of the builtin case:** with `builtin-registration-step.ts` at `5c09a5a7`, the shared-record case failed: the project label's read of the user's record was debug-logged as `uncontained`.

## TDD Gate Compliance

The task's tests and code went into one commit each (`feat(scope): ...`), with no separate `test(...)` RED commit. The commit hook runs the staged source-test pairs, so a commit of failing tests alone fails the hook, and `--no-verify` is not allowed. The RED evidence above stands in for the RED commit, as it did for plan 01-02.

## Verification

- Task 1 verify: load and index unit tests (44 and 59 passed), `npm run typecheck`, `npm run fallow`, `npm run check:features`, direct coverage of `index.ts` and `load.ts`, cucumber `adapter` (new feature plus `autoapply.feature`, 36 scenarios passed), and cucumber `builtin` (0 scenarios, exit 0).
- Task 2 verify: the five pair suites plus `scope-roots` and `index` (485 passed), `npm run typecheck`, `npm run fallow`, `npm run check:features`, direct coverage at 100% for the five writer sources and `orchestrators/scope-roots.ts`, cucumber `adapter` on the new feature with `background-update.feature`, `project-trust.feature`, and `autoapply.feature` (59 scenarios passed), and cucumber `builtin` on the new feature (0 scenarios, exit 0: no scenario of the feature is tagged for the builtin profile).
- **Full `npm run check`, once, on the final code commit `e4fb47aa`: exit 0.** That includes `check:static`, `test:unpaired`, `test:integration`, cucumber `adapter` (2707 scenarios passed) and `builtin` (249 passed), and `test:coverage:direct:all` (412 records).
- Acceptance greps: `projectScopeLoads` in builtin-registration-step.ts 2, `scopeRootsRelation` in event-router.ts 4, the three writer files 3 of 3, `Then the tui session reports no notice` once.

## Issues Encountered

None beyond the deviations above.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

The load, the session steps, and the background pass handle a shared store. Plan 01-07 (invocation) and 01-08 (docs) can rely on `projectScopeLoads` and the load's `scopeRoots` option.

## Self-Check: PASSED

- Files: `features/plugin/shared-scope-roots-load.feature`, `extensions/pi-claude-marketplace/orchestrators/scope-roots.ts` present.
- Commits: `5c09a5a7` and `e4fb47aa` are ancestors of HEAD; `git rev-list --count d2a32813..e4fb47aa` is 2.
