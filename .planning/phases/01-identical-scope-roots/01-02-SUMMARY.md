---
phase: 01-identical-scope-roots
plan: 02
subsystem: edge
tags: [scope-roots, edge-gate, directory-identity, read-only-view, cucumber]

requires:
  - phase: 01-identical-scope-roots
    provides: "scope-roots-refused and scope-roots-shared notification kinds, notifyScopeRootsRefused and notifyScopeRootsShared (plan 01-01)"
provides:
  - "platform/directory-identity.ts: directoryIdentity (realpath + bigint dev/ino, missing-leaf walk, uncertain with a reason) and sameDirectory (same | different | unknown)"
  - "persistence/scope-roots.ts: scopeRootsRelation(cwd) -> distinct | shared | uncertain, never throws"
  - "orchestrators/scope-roots.ts: scopeRootsProbe, which debug-logs an uncertain reason"
  - "edge/scope-roots-gate.ts: runThroughScopeRootsGate (ungated, read-only, conditionally read-only, default-deny writing) and generationProbeFor(view)"
  - "edge/router.ts: ScopeReadView ({ scope: \"user\" }) and an optional fourth handler argument that routeClaudePlugin passes on"
  - "cucumber world: usePiWithAgentDirectory(\"this project's .pi folder\" | \"its own agent folder\", { trust }) returning the new session's report"
affects: [01-03 read handlers and LLM tools, 01-05 load, 01-06 reset]

actuals:
  tokens: 22000
  tasks: 2
  commits: 4
plan_head_before: 52360f34a807164848b20fedbda772f65880cfca
plan_head_after: f31ba813fd2fe195af37b25b7ad62c7942eb5f7f

tech-stack:
  added: []
  patterns:
    - "A gate that classifies each CommandId by table, with token predicates for the commands whose arguments decide whether they write, and default deny"
    - "A read-only view handed from the first gate to the second gate's probe and to the handler"
    - "Directory identity by realpath plus bigint dev/ino, never by string prefix"

key-files:
  created:
    - extensions/pi-claude-marketplace/platform/directory-identity.ts
    - extensions/pi-claude-marketplace/persistence/scope-roots.ts
    - extensions/pi-claude-marketplace/orchestrators/scope-roots.ts
    - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
    - features/plugin/shared-scope-roots.feature
    - test/platform/directory-identity.test.ts
    - test/persistence/scope-roots.test.ts
    - test/orchestrators/scope-roots.test.ts
    - test/edge/scope-roots-gate.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - .fallowrc.json
    - features/support/world.ts
    - features/step_definitions/scope-state.steps.ts
    - test/edge/register.test.ts
    - test/edge/router.test.ts
    - test/index.test.ts

key-decisions:
  - "The cucumber world reads the aliased Pi's first session before a step remembers the scope files, because Pi writes auth.json and models-store.json into its agent folder shortly after it starts; this keeps the full byte check of the project scope instead of the narrowed config-and-record check the plan allowed"
  - "The gate types its relation from the orchestrator probe's return type, not from the persistence type, because fallow's edge zone may not reach persistence even through a type re-export"
  - "routeClaudePlugin passes no fourth argument when it has no view, so a handler with exact parameters sees three arguments as before"

patterns-established:
  - "A command that reads the working folder once more shifts every test that sizes ctx.cwd reads; register.test.ts and index.test.ts state the scope-roots read in their comments"

requirements-completed: [ISO-01, ISO-03, ISO-05]

coverage:
  - id: D1
    description: "directoryIdentity and sameDirectory: existing, linked, missing-leaf, dangling-link, loop, ENOTDIR, and relative cases; ~/.pi vs ~/.pi/agent stay distinct"
    requirement: ISO-03
    verification:
      - kind: unit
        ref: "test/platform/directory-identity.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "scopeRootsRelation: shared for an existing or missing <cwd>/.pi agent folder, distinct by default and at home (ISO-06 edges), uncertain on an uncertain side or a throw"
    requirement: ISO-03
    verification:
      - kind: unit
        ref: "test/persistence/scope-roots.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/scope-roots.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every CommandId in exactly one class; writing and unlisted routes refuse; read-only routes warn then run with the user view; info --fetch and autoapply on/off refuse; a throwing probe reads as uncertain; each command follows its own probe answer"
    requirement: ISO-01
    verification:
      - kind: unit
        ref: "test/edge/scope-roots-gate.test.ts"
        status: pass
      - kind: unit
        ref: "test/edge/router.test.ts#ISO-01: passes the view of a read-only command to the handler as its fourth argument"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every writing command, scoped and unscoped reset, the trusted project, an old-generation store, a repeated reset, and the restart recovery, against a real Pi"
    requirement: ISO-05
    verification:
      - kind: behavioral
        ref: "features/plugin/shared-scope-roots.feature"
        status: pass
    human_judgment: false

duration: 63min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 02: Identical scope roots edge gate Summary

**A scope-roots gate before the generation gate: while this project's `.pi` folder is, or may be, the Pi agent folder, every writing command (reset included) refuses with `scope-roots-refused`, and the five read-only commands plus `info` without `--fetch` and bare `autoapply` warn once and run with a user-only view.**

## Performance

- **Duration:** about 63 min, plus about 20 min for the full `npm run check`
- **Started:** 2026-12-18T16:15:37Z
- **Completed:** 2026-12-18T17:18Z
- **Tasks:** 2 (plus two follow-up test commits)
- **Files modified:** 17 (9 created)

## Accomplishments

- `directoryIdentity` resolves a folder to its real path and bigint `dev`/`ino`. A missing leaf walks up to the nearest existing parent, and `lstat` tells a dangling link (uncertain) from a missing name (canonical path). Loops, `ENOTDIR`, permission errors, and relative paths are uncertain with a reason. `sameDirectory` never compares strings by prefix.
- `scopeRootsRelation(cwd)` compares the two `locationsFor(...).scopeRoot` values and never throws. `scopeRootsProbe` writes one debug line for an uncertain answer.
- `runThroughScopeRootsGate` runs before `runThroughStateGenerationGate`. Ungated: `plugin help`, `marketplace help`, `plugin reload`, and usage errors, with no probe. Read-only: `plugin list`, `plugin search`, `plugin pending`, `marketplace list`, `marketplace info`, plus `plugin info` with no `--fetch` token and `plugin autoapply` with no `on`/`off` token. Every other id refuses. A probe that throws reads as uncertain.
- `ScopeReadView` lives in the router. The view goes to the handler as an optional fourth argument and to the generation gate through `generationProbeFor(view)`, which probes the user scope only.
- The feature covers 23 writing commands in an Outline, the trusted project, an old-generation store under reset and under list, a repeated refused reset, and the two restart recoveries (uninstall and `reset --scope project`, which moves no record into the user scope).

## Task Commits

1. **Task 1: Directory identity, the scope-roots relation, and the refusal gate (tracer)** - `5d4e7b62` (feat)
2. **Task 2: Every route classified, the user-only read view, and a scenario for each writing command** - `3290fe90` (feat)
3. **Follow-up: index test working-folder read counts** - `4b2e2174` (test)
4. **Follow-up: repeated refused reset scenario** - `f31ba813` (test)

## Files Created/Modified

- `extensions/pi-claude-marketplace/platform/directory-identity.ts` - folder identity and comparison
- `extensions/pi-claude-marketplace/persistence/scope-roots.ts` - relation of the two scope roots
- `extensions/pi-claude-marketplace/orchestrators/scope-roots.ts` - the probe the edge calls
- `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts` - the gate tables and `generationProbeFor`
- `extensions/pi-claude-marketplace/edge/router.ts` - `ScopeReadView` and the fourth handler argument
- `extensions/pi-claude-marketplace/edge/register.ts` - `routeThroughGates` runs both gates
- `features/support/world.ts`, `features/step_definitions/scope-state.steps.ts` - aliased Pi, trusted variant, restart with its own agent folder
- `features/plugin/shared-scope-roots.feature` - the behavioral scenarios
- `.fallowrc.json` - the dispatch `ignoreExports` entry removed
- Tests: `test/platform/directory-identity.test.ts`, `test/persistence/scope-roots.test.ts`, `test/orchestrators/scope-roots.test.ts`, `test/edge/scope-roots-gate.test.ts`, `test/edge/router.test.ts`, `test/edge/register.test.ts`, `test/index.test.ts`

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The ungated set landed in Task 1**
- **Found during:** Task 1
- **Issue:** The tracer gate refused every handler route, so `help` and `reload` refused too, and every `register.test.ts` count would have changed twice.
- **Fix:** Task 1's gate already let `plugin help`, `marketplace help`, and `plugin reload` through. Task 2 added the read-only tables.
- **Committed in:** `5d4e7b62`

**2. [Rule 3 - Blocking] ESLint `sonarjs/no-nested-functions` in `register.ts`**
- **Found during:** Task 1
- **Fix:** The nested gate callbacks moved into a module-level `routeThroughGates`.
- **Committed in:** `5d4e7b62`

**3. [Rule 1 - Bug] The tracer's byte check raced Pi's own startup writes**
- **Found during:** Task 1
- **Issue:** With its agent folder at `<cwd>/.pi`, Pi writes `auth.json` and `models-store.json` there shortly after it starts (seen 0 s after start: absent; about 1.5 s later: present). `the files of the project scope are remembered` ran before those writes, so `are unchanged` failed. The command itself wrote nothing.
- **Fix:** `usePiWithAgentDirectory` reads the new Pi's session before it returns, so Pi has answered a request and written its files. The full byte check of the project scope stays. The narrowed config-and-record check that the plan allowed was not needed. Three repeat runs passed.
- **Committed in:** `5d4e7b62`

**4. [Rule 3 - Blocking] fallow boundary: edge reached persistence through a type**
- **Found during:** Task 2
- **Issue:** `import type { ScopeRootsRelation }` from the orchestrator re-export counted as `edge -> persistence`.
- **Fix:** The gate types the relation as `Awaited<ReturnType<typeof scopeRootsProbe>>["kind"]`.
- **Committed in:** `3290fe90`

**5. [Rule 1 - Bug] `test/index.test.ts` undercounted `ctx.cwd` reads**
- **Found during:** the final `npm run check` (direct coverage of `index.ts`)
- **Issue:** Two extension tests sized the working-folder reads for the generation check and the handler only. The scope-roots read got strong-mock's proxy, and `locationsFor` threw. The file is outside the plan's file list, and the commit hook runs only the staged pairs, so neither task commit ran it.
- **Fix:** The counts went from 4 to 6, 2 to 3, and 2 to 3, with comments naming the ISO-03 read.
- **Committed in:** `4b2e2174`

**6. [Rule 2 - Missing] Idempotency had no scenario**
- **Found during:** the final review of the must_haves
- **Issue:** The idempotency truth (a refused command or reset run twice refuses twice and changes nothing) had no check.
- **Fix:** Scenario "A refused reset refuses the same way when the user runs it again, and changes nothing (ISO-03, ISO-05)", which remembers the files before the first run.
- **Committed in:** `f31ba813`

**7. [Rule 1 - Bug] Recovery reset scenario: the user scope has no `state.json`**
- **Found during:** Task 2
- **Issue:** `the user scope has no installed plugins` requires a `state.json`, and the restarted Pi's user scope never had one.
- **Fix:** The scenario uses `the user scope holds no marketplace record`, which accepts a missing record and still fails if a record moved there.
- **Committed in:** `3290fe90`

---

**Total deviations:** 7 auto-fixed (Rule 1: 3, Rule 2: 1, Rule 3: 3). **Impact:** No behavior beyond the plan. Two follow-up commits went past the plan's one commit per task.

## Failing without the change

- **Task 1 tracer** ("Uninstalling from the project scope refuses ..."): before the gate was wired, the uninstall reported `cascade | info | true` and removed the plugin.
- **Task 2 scenarios, against Task 1's gate** (gate and register from `5d4e7b62`): 28 of 29 scenarios passed, because Task 1's gate already refused every gated command. One failed: "Listing a shared store whose records are of another generation warns first ..." got `scope-roots-refused | error` where it expected `scope-roots-shared | warning` and then the user-scope `state-generation-refused` row.
- **Task 2 scenarios, with no scope-roots gate** (register from `52360f34`): all 29 failed.
- **Repeated refused reset**, with no scope-roots gate: failed at `Given the user has run "/claude:plugin reset --scope project", which failed`, because the reset ran.
- **Unit RED for Task 2:** with only `generationProbeFor` added, `test/edge/scope-roots-gate.test.ts` had 20 of 108 cases failing (the 18 read-only route cases and the 2 throwing-probe cases). The RED record passed `check tdd-red-evidence` (`RED_EVIDENCE_OK`, target "ISO-01: plugin list warns once, then runs with the user view while the scope roots are shared"). Semantic check: the target ran and failed on the planned notification assertion (a refusal where a warning was expected), not on a load error.

## Verification

- Task 1 and Task 2 verify commands: unit tests pass (686 across the four edge files), `npm run typecheck`, `npm run fallow`, `npm run check:features`, direct coverage at 100% for the five Task 1 modules and the three Task 2 modules, and cucumber `adapter` (shared-scope-roots plus state-generation-refusal: 65 scenarios passed) and `builtin` (0 scenarios run, exit 0: the feature has no builtin-tagged scenario).
- **Full `npm run check`, once, on the Task 2 tree (`3290fe90`): exit 1.** `check:static`, `test:unpaired`, `test:integration`, and `test:cucumber` passed (adapter 2687 scenarios, builtin 249). `test:coverage:direct:all` failed on `test/index.test.ts` (deviation 5). After the fix, `npm run test:coverage:direct:all` alone passed (exit 0, 412 records). The repeated-reset scenario was added after that run and was checked with the feature under `adapter` (30 scenarios passed) and `npm run check:features`. The full check was not run again on the final head `f31ba813`. Both follow-up commits passed the commit hook.

## Issues Encountered

- A relative `PI_CODING_AGENT_DIR` makes `directoryIdentity` answer uncertain ("not an absolute path"), so every writing command refuses and read commands read the user scope only. This follows the plan's detection rule. A user with a relative agent folder sees the uncertain refusal.

## Fallow markers

- Removed from `.fallowrc.json` `ignoreExports`: the `shared/notification-dispatch.ts` entry (`notifyScopeRootsRefused` in Task 1, `notifyScopeRootsShared` in Task 2).
- Left: `shared/notification-grammar.ts` `scopeRootsSharedText`, for plan 01-03.
- No `fallow-ignore` source marker was added.

## Known Stubs

None. Read-only handlers get the view as a fourth argument but do not narrow their reads yet. Plan 01-03 makes the handlers and the LLM tools honor it. The gate already warns, and the generation gate already probes the user scope only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: every created file listed in key-files.
- FOUND: commits `5d4e7b62`, `3290fe90`, `4b2e2174`, `f31ba813` are ancestors of HEAD.
