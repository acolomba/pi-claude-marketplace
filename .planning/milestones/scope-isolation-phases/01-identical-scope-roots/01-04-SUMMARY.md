---
phase: 01-identical-scope-roots
plan: 04
subsystem: testing
tags: [scope-roots, cucumber, harness, symlink, home-folder]

requires:
  - phase: 01-identical-scope-roots
    provides: "the scope-roots gate, directoryIdentity, usePiWithAgentDirectory and the shared-scope-roots steps (plan 01-02)"
provides:
  - "features/lib/pi-rpc.ts: RpcSandbox.keepAgentDirSpelling, checked in resolveRpcSandbox by the realpath of the spelling's nearest existing folder"
  - "test/architecture/pi-rpc-sandbox.test.ts: the kept-spelling cases and refusals of resolveRpcSandbox"
  - "cucumber world: spellings \"a symbolic link to this project's .pi folder\" and \"this project's .pi folder through a linked parent folder\", and usePiAtHome()"
  - "steps: pi runs with its agent folder at a symbolic link to this project's .pi folder; this project's .pi folder is a symbolic link to pi's agent folder; pi runs with its agent folder at this project's .pi folder through a linked parent folder; this project's .pi folder is a symbolic link to a folder that does not exist; pi runs in the home folder with the default agent folder"
  - "features/plugin/scope-roots.feature: four link spellings refused, a repeated uncertain refusal, and two home-folder controls"
affects: [01-05 load, 01-07 invocation, 01-08 docs]

actuals:
  tokens: 7200
  tasks: 2
  commits: 2
plan_head_before: 248aea95424e00823cc40589459159014e4d23d5
plan_head_after: c3f9451d

tech-stack:
  added: []
  patterns:
    - "A harness location kept as spelled is checked by the realpath of its nearest existing folder, so a link or a not-yet-made folder still lands in the temporary directory"
    - "The world follows a scenario Pi's working folder as well as its agent folder, so scopeRoot and the run tokens match a Pi started in the home folder"

key-files:
  created:
    - test/architecture/pi-rpc-sandbox.test.ts
    - features/plugin/scope-roots.feature
  modified:
    - features/lib/pi-rpc.ts
    - features/support/world.ts
    - features/step_definitions/scope-state.steps.ts

key-decisions:
  - "The home-folder list control expects both installations under the user marketplace header (marketplace scope user, scope project and user), because the two marketplaces share a name and a source (CMC-21, D-13-17); that is the list's existing rule, not an effect of the home folder"
  - "An idempotency scenario repeats the dangling-link install, the spelling whose answer (uncertain) is the most likely to flip between commands, to cover the plan's idempotency truth"

patterns-established:
  - "Links a step creates live in the sandbox home or as the project's .pi entry, which the next scenario's Before removes without following (HAR-05)"

requirements-completed: [ISO-02, ISO-06]

coverage:
  - id: D1
    description: "resolveRpcSandbox keeps a link spelling and a not-yet-existing spelling under a linked parent, refuses a kept spelling outside the temporary directory, inside the repository, relative, or not normalized, and still resolves an unkept spelling"
    requirement: ISO-02
    verification:
      - kind: unit
        ref: "test/architecture/pi-rpc-sandbox.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A write refuses with scope-roots-refused and changes nothing for each link spelling: agent folder as a link to .pi, .pi as a link to the agent folder, the agent folder through a linked parent before .pi exists (shared), and a dangling .pi link (uncertain, also on a repeated run)"
    requirement: ISO-02
    verification:
      - kind: other
        ref: "features/plugin/scope-roots.feature (adapter profile)"
        status: pass
    human_judgment: false
  - id: D3
    description: "In the home folder the nested roots stay two scopes: list shows both installations of one skills-only plugin with no warning, and a project uninstall keeps the user installation"
    requirement: ISO-06
    verification:
      - kind: other
        ref: "features/plugin/scope-roots.feature#In the home folder (adapter profile)"
        status: pass
    human_judgment: false

duration: 35min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 04: Scope-roots link spellings and home-folder controls Summary

**The cucumber harness can give Pi an agent folder spelled through a symbolic link, and `features/plugin/scope-roots.feature` shows every link spelling of one store refuses a write and changes nothing, while Pi in the home folder keeps `~/.pi` and `~/.pi/agent` as two scopes.**

## Performance

- **Duration:** about 35 min of work, plus about 20 min for the full `npm run check`
- **Started:** 2026-12-18T18:16:27Z
- **Completed:** 2026-12-18T18:51:10Z
- **Tasks:** 2
- **Files modified:** 5 (2 created)

## Accomplishments

- `RpcSandbox.keepAgentDirSpelling` passes the agent folder to Pi unresolved. `resolveRpcSandbox` first requires an absolute, normalized spelling, walks up to its nearest existing path with `lstat`, resolves that path, and applies the same repository and temporary-directory checks as the other locations. Home and cwd stay resolved, and the returned sandbox drops the flag. The three other callers never set it.
- The world adds the spellings "a symbolic link to this project's .pi folder" (a link in the sandbox home) and "this project's .pi folder through a linked parent folder" (a link in the sandbox home to the project folder, joined with `.pi`, which must not exist yet), and `usePiAtHome()`, which starts Pi with the sandbox home as its working folder and `<home>/.pi/agent` as its agent folder. `scopeRoot` and the run tokens follow that Pi's working folder too.
- Five new steps, one per spelling plus the home-folder Pi, each asserting its setup.
- Seven scenarios: four refusals, one for each link spelling (three `shared`, one `uncertain`), one repeated dangling-link refusal, and two home-folder controls.

## Task Commits

1. **Task 1: An agent folder spelled as a link to this project's .pi folder reaches Pi and is refused (tracer)** - `9c1f611a` (test)
2. **Task 2: The other link spellings refuse, and the home folder keeps two installations apart** - `c3f9451d` (test)

## Files Created/Modified

- `features/lib/pi-rpc.ts` - `keepAgentDirSpelling` and `nearestExistingPath`; the shared `check` in `resolveRpcSandbox`
- `test/architecture/pi-rpc-sandbox.test.ts` - seven `resolveRpcSandbox` cases, each in its own `mkdtemp` folder
- `features/support/world.ts` - spelling table that makes the folders and links, `usePiAtHome()`, the working-folder override
- `features/step_definitions/scope-state.steps.ts` - the five steps
- `features/plugin/scope-roots.feature` - `Feature: Plugin scope roots`

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Home-folder list rows**
- **Found during:** Task 2
- **Issue:** The plan described the list as showing `demo@fixtures` once in each scope. The first run showed both rows under the user marketplace (`marketplace scope` user). The list groups a project installation under a user marketplace of the same name and source (CMC-21, D-13-17).
- **Fix:** The expected table states `marketplace scope` user for both rows, with `scope` project and user. The command-results table pins one `cascade | info` result with `tally warnings` 0, so no `scope-roots-shared` row can appear.
- **Committed in:** `c3f9451d`

**2. [Rule 2 - Missing] Idempotency truth had no scenario**
- **Found during:** Task 2
- **Issue:** The must_haves truth "each spelling gives the same relation on every command of a scenario" had no check.
- **Fix:** Scenario "An install refused while this project's .pi folder is a symbolic link to a folder that does not exist refuses the same way when the user runs it again (ISO-02)". It remembers the user scope files before the first refused run.
- **Committed in:** `c3f9451d`

---

**Total deviations:** 2 auto-fixed (Rule 1: 1, Rule 2: 1). **Impact:** The feature has seven scenarios, where the plan asked for at least six. No product code changed.

## Failing without the protection

Scratch worktree at HEAD, with `node_modules` linked and `scopeRootsRelation` changed to always answer `distinct`. Nothing from it was committed. The worktree was removed after each run.

- **After Task 1** (`9c1f611a`): the one scenario failed. The uninstall reported `cascade | info | true` and removed the plugin.
- **After Task 2** (`c3f9451d`): 7 scenarios, 5 failed and 2 passed.
  - Failed: the agent folder as a link to `.pi`; `.pi` as a link to the agent folder; the linked parent before `.pi` exists; the dangling `.pi` link; and the repeated dangling-link install.
  - Passed: both home-folder controls, as planned.

## A5 outcome

Pi started with an agent folder that did not exist. The linked-parent step asserts `lstat(<home>/project-link/.pi)` gives `ENOENT` before Pi starts, and the scenario passes. The Task 2 fallback, which creates the folder through the link first, was not needed.

## Byte checks

The full byte check of each scope was kept. The plan allowed a narrowed check, but it was not needed: `usePiWithAgentDirectory` reads the new session before it returns, so Pi's own startup writes land before the files are remembered (plan 01-02). The `.pi` link spellings start no new Pi.

## Verification

- Task 1 verify: the sandbox and hermetic-git architecture tests (31 pass), `typecheck`, `lint`, `check:features`, cucumber `adapter` (1 scenario passed), and `builtin` (0 scenarios, exit 0, since the feature has no MCP tag).
- Task 2 verify: `typecheck`, `lint`, `check:features`, cucumber `adapter` (7 scenarios passed, twice for the six-scenario version), and `builtin` (0 scenarios, exit 0).
- **Full `npm run check` on the final code commit `c3f9451d`: exit 0.** The adapter profile passed 2702 scenarios and the builtin profile 249. Direct coverage merged 412 records. Both task commits passed the commit hook.
- Case folding (flagged assumption A4/A7) is not exercised on Linux. The backstop is the manual macOS and Windows row in `01-VALIDATION.md`.

## Issues Encountered

- The zsh shell does not split a variable into words, so the first `pre-commit run --files $F` checked nothing, and the first commit attempt failed on a single joined pathspec before it committed anything. Later commands used an array.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: test/architecture/pi-rpc-sandbox.test.ts, features/plugin/scope-roots.feature
- FOUND: commits `9c1f611a`, `c3f9451d` are ancestors of HEAD
