---
phase: 01-search-index
plan: 05
status: complete
subsystem: search
tags: [minisearch, search-index, real-pi-check, phase-gate]

requires:
  - phase: 01-search-index (plans 01 to 04)
    provides: "the search index, its file and memory store, and the five eager steps (add, update, PUP-2 sync, remove, reset)"
provides:
  - "Proof under Pi's real extension loader that `marketplace add` of a path catalog writes `<agentDir>/pi-claude-marketplace/cache/search/<name>.json` (closes RESEARCH assumption A2, Pitfall 12)"
  - "A green `npm run check` on the combined tree of plans 01 to 04 (NFR-6)"
  - "The phase guard and the single-importer gate, both exit 0"
affects: [phase 2 search command, phase verification]

actuals:
  tokens: 0
  tasks: 2
  commits: 0
plan_head_before: e6a90cec968b0e084c912d01a5b55a717849c780
plan_head_after: e6a90cec968b0e084c912d01a5b55a717849c780

tech-stack:
  added: []
  patterns:
    - "A one-time real-Pi check: a scratch script outside the repository starts the repository's Pi CLI in print mode with the scripted model, in a mkdtemp sandbox passed through resolveRpcSandbox, with rpcChildEnvironment as the whole child environment"

key-files:
  created: []
  modified: []

key-decisions:
  - "The orchestrator's `npm run check` run at e6a90cec is reused as the phase gate: the diff from that commit, outside planning Markdown, is empty, and the tree has no untracked file"

patterns-established: []

requirements-completed: [SIDX-02, SIDX-03]

coverage:
  - id: D1
    description: "Under Pi's real loader, `/claude:plugin marketplace add <path catalog> --scope user` writes the index file with schemaVersion 1, the recorded manifestPath, and the catalog's entries"
    requirement: SIDX-02
    verification:
      - kind: e2e
        ref: "node <scratchpad>/phase1-real-pi/pi-search-index-check.mts (print-mode one-shot Pi, exit 0, `index file present` line)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The `marketplace add` command reaches the index refresh step under Pi's real loader (the add route of SIDX-03)"
    requirement: SIDX-03
    verification:
      - kind: e2e
        ref: "node <scratchpad>/phase1-real-pi/pi-search-index-check.mts (print-mode one-shot Pi, exit 0, `index file present` line)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The combined tree passes the full check"
    verification:
      - kind: other
        ref: "npm run check at e6a90cec (exit 0, 888 s)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Nothing out of the phase's scope changed, and domain/search-index.ts is the only minisearch importer"
    verification:
      - kind: other
        ref: "the plan's phase guard command (exit 0) and single-importer command (exit 0)"
        status: pass
    human_judgment: false

duration: 3 min
completed: 2026-12-14
---

# Phase 1 Plan 05: Real-Pi Check and Phase Gate Summary

**Under Pi's real extension loader, `/claude:plugin marketplace add` of a path catalog wrote a valid search index file in a temporary user scope. The combined tree passes `npm run check`, and every phase guard holds. This plan changed no source.**

## Performance

- **Duration:** about 3 min (plus the orchestrator's 888 s `npm run check`, reused)
- **Started:** 2026-12-14T08:44:00Z
- **Completed:** 2026-12-14T08:47:00Z
- **Tasks:** 2 of 2
- **Files:** 0 source files modified

## Accomplishments

### Task 1: real-Pi check (P1-DC-19, closes RESEARCH assumption A2 and Pitfall 12)

- **Method:** a scratch script, `/tmp/claude-1000/s/148827282301/scratchpad/phase1-real-pi/pi-search-index-check.mts`, outside the repository and never committed. It runs a print-mode one-shot Pi with the scripted model, as `features/lib/pi-one-shot.ts` does.
  - It imports `resolveRpcSandbox`, `rpcChildEnvironment`, `piArguments`, and `killProcessGroup` from `features/lib/pi-rpc.ts` by a dynamic `import()`.
  - It makes a root with `mkdtemp` under `os.tmpdir()` (`/tmp`), with `home`, `home/.pi/agent`, and `project` under it. It copies the `valid-marketplace` fixture to `home/marketplaces/valid-marketplace`.
  - It passes the three locations through `resolveRpcSandbox` and uses only the resolved paths.
  - The child environment is `rpcChildEnvironment(sandbox)` and nothing else: PATH, the sandbox HOME, the sandbox `PI_CODING_AGENT_DIR`, and `PI_OFFLINE=1`. Pi ran detached, with a 120000 ms limit and a group kill in a `finally`.
  - No network was used: the marketplace was added from a local path.
  - The script removed the sandbox root in a `finally`.
- **Run command:** `node /tmp/claude-1000/s/148827282301/scratchpad/phase1-real-pi/pi-search-index-check.mts`, from the repository root. Script exit status 0.
- **Pi command line:**

  ```text
  node node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js --offline --no-session
    --extension extensions/pi-claude-marketplace/index.ts
    --extension features/lib/scripted-model/extension.ts
    --provider faux --model faux-1
    -p "/claude:plugin marketplace add /tmp/pi-search-index-check-1MPE44/home/marketplaces/valid-marketplace --scope user"
  ```

  (absolute paths shortened here; the run used the repository's absolute paths and Node v26.15.0)
- **Pi exit code:** 0
- **Output line:**

  ```text
  index file present at <sandbox root>/home/.pi/agent/pi-claude-marketplace/cache/search/valid-marketplace.json; schemaVersion 1; manifestPath /tmp/pi-search-index-check-1MPE44/home/marketplaces/valid-marketplace/.claude-plugin/marketplace.json; entries [{"name":"hello","description":"Hello plugin (test fixture)"}]
  ```

- **Observed file:** `<agentDir>/pi-claude-marketplace/cache/search/valid-marketplace.json`. Its `schemaVersion` is 1. Its `manifestPath` equals the `manifestPath` that `state.json` records for `valid-marketplace`.
- **Its `entries`:** `[{"name":"hello","description":"Hello plugin (test fixture)"}]`. These deep-equal the expected entries.
- **The real `~/.pi/agent` was not touched:** the modification time of `~/.pi/agent/pi-claude-marketplace/state.json` (`stat -c %Y`) was 1794143570 before the run and 1794143570 after it.
- **The sandbox was removed:** the script printed `sandbox removed: /tmp/pi-search-index-check-1MPE44`, and `ls /tmp` showed no `pi-search-index-check-*` directory after the run.
- **Repository untouched:** `git status --porcelain -- extensions test features scripts package.json package-lock.json` printed nothing after the run.

### Task 2: phase gate (NFR-6) and phase guards

- **`npm run check`:** reused, as the local-verification skill allows for the same inputs. The orchestrator ran it after plan 01-04:
  - Command: `npm run check` from the repository root, output redirected to a log, exit status read directly
  - Exit status: 0
  - Commit: `e6a90cec968b0e084c912d01a5b55a717849c780`, clean tree
  - Node: v26.15.0
  - Wall time: 888 seconds
  - Scope: the whole tree: the static checks, the unpaired tests, the integration tests, the cucumber `adapter` profile (2590 scenarios passed) and `builtin` profile (249 scenarios passed), and the direct coverage merge (404 records)
  - Log: `/tmp/claude-1000/s/148827282301/scratchpad/check-wave3.log`. `check-wave3.log.rc` reads `0`
  - Earlier gates in this phase: exit 0 at `721e1486` (after plan 01-01, 906 s) and exit 0 at `a5d968a3` (after plans 01-02 and 01-03, 888 s)
- **Reuse test:**
  - `git diff e6a90cec968b0e084c912d01a5b55a717849c780 -- . ':(exclude,glob).planning/**/*.md'` printed nothing (exit 0).
  - `git status --porcelain` printed nothing: no untracked file, so no untracked executable input.
  - HEAD at the check of this plan was `e6a90cec`, the commit the gate ran on. The reuse holds.
- **Phase guard** (the plan's command, run exactly as written): exit 0.
  - `.fallowrc.json` still has the one entry and no `ignoreExports` key.
  - The rule pack does not name `minisearch`.
  - `STATE_SCHEMA_VERSION` is still 4, and the package version is still 0.24.0.
  - `git diff --quiet 895860c7` over `edge/`, `shared/completion-cache.ts`, `features/`, `README.md`, `CHANGELOG.md`, and `sonar-project.properties` found no change.
- **Single-importer gate** (the plan's command, run exactly as written): exit 0. `extensions/pi-claude-marketplace/domain/search-index.ts` is the only file under `extensions`, `test`, `features`, or `scripts` that imports `minisearch`.

## Task Commits

No task commit. This plan changes no source and no test.

**Plan metadata:** the commit that adds this SUMMARY and updates STATE.md, ROADMAP.md, and REQUIREMENTS.md (`docs: summarize the search index phase gate`).

## Fix Commits

None. The gate passed, so no test expectation needed a change.

## Files Created/Modified

- `.planning/phases/01-search-index/01-05-SUMMARY.md`: this file
- `.planning/STATE.md`, `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`: plan progress and the requirement status

## Decisions Made

- The gate run at `e6a90cec` is reused, and no second `npm run check` was run. The reuse test shows the same inputs.
- The script prints the index file path relative to the sandbox root, with the root written as `<sandbox root>`, because the root is a random temporary name that the script deletes.

## Requirements

- SIDX-02 and SIDX-03 are complete. Every plan that declares them now has a SUMMARY.
- SPD-01 stays pending. Plan 01-04 proved its index half: a search reads the catalog alone and opens no plugin directory. Its row half (compose rows only for the hits shown) belongs to the Phase 2 search command.

## Deviations from Plan

None - plan executed exactly as written. Task 2's `npm run check` is the reuse the task allows, not a skipped step.

**Total deviations:** 0. **Impact:** none.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-20 (mitigate) was applied as planned. The sandbox came from `mkdtemp` under `os.tmpdir()` and passed through `resolveRpcSandbox`. The child environment was `rpcChildEnvironment(sandbox)` only. The sandbox was removed in a `finally`. The real `state.json` modification time did not change.

## Next Phase Readiness

- Phase 1 is ready for verification. All five plans have a SUMMARY.
- Phase 2 (the search command) can use `searchIndexStore.open(locations, marketplace, manifestPath)` and the returned index's `candidates(terms)`. Its search scenarios become the committed proof of the index under real Pi (P1-DC-19).
- SPD-01's row half is Phase 2's.

## Self-Check: PASSED

- The SUMMARY exists at `.planning/phases/01-search-index/01-05-SUMMARY.md`.
- No task commit was expected. `git rev-list --count e6a90cec..HEAD` was 0 when this SUMMARY was written, and the plan changed no code.
- The real-Pi script exited 0 and printed the `index file present` line. Both guards exited 0.
