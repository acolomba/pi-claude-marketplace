---
phase: quick-261213-ttc
plan: 01
subsystem: ci
status: complete
tags: [ci, canary, pi, companions, optional-peers, workflows, docs]
requires: []
provides:
  - .github/workflows/canary-pi.yml, the weekly canary against the newest Pi packages and the newest companions
  - the --latest mode of scripts/install-test-peers.mjs
  - .github/workflows/canary-marketplace.yml, the npm script test:e2e:canary-marketplace, and test/e2e/canary-marketplace-classification.ts (renames of the daily e2e run)
  - records that name both canaries and mark PC-21 as done
affects: [.github/workflows, scripts/install-test-peers.mjs, package.json, test/e2e, .planning/codebase, .agents/skills, docs/competitive-analysis]
actuals:
  tokens: 10334
  tasks: 3
  commits: 3
plan_head_before: fc12caca8be272d6fca848398d451ddcf8ab1468
plan_head_after: 9b61be3044e8965c44d89aa0fd1875d60aa0e4a3
tech-stack:
  added: []
  patterns:
    - a canary workflow name says which upstream it floats (canary-pi, canary-marketplace)
key-files:
  created:
    - .github/workflows/canary-pi.yml
  modified:
    - scripts/install-test-peers.mjs
    - .github/workflows/canary-marketplace.yml
    - package.json
    - test/e2e/canary-marketplace-classification.ts
    - test/e2e/canary-marketplace-classification.test.ts
    - test/e2e/upstream-marketplace.ts
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
    - .agents/skills/local-verification/SKILL.md
    - .agents/skills/analyze-dependency-releases/SKILL.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/competitive-analysis/README.md
  deleted:
    - .github/workflows/e2e-nightly.yml
    - test/e2e/nightly-classification.ts
    - test/e2e/nightly-classification.test.ts
key-decisions:
  - "The Pi canary floats Pi and the companions and keeps the marketplace pinned; the marketplace canary does the reverse"
  - "A red canary gates no pull request and no release, and publish.yml calls neither"
  - "The installer's --latest mode writes the newest companion versions to the tracked suite-versions file, so the three readers of that file agree"
requirements-completed: [PC-21, PIFL-03]
duration: 23min
completed: 2026-12-14
---

# Quick 261213-ttc: Weekly Pi canary and the marketplace canary rename Summary

**A weekly workflow, `canary-pi.yml`, now runs the type check and the integration, behavioral, and pinned e2e tests against the newest Pi packages and the newest companions, through the committed `--latest` mode of the peer installer. The daily e2e run, its npm script, and its classifier carry the `canary-marketplace` name.**

## Performance

- **Duration:** about 23 min
- **Started:** 2026-12-14T03:29:41Z
- **Completed:** 2026-12-14T03:52:05Z
- **Tasks:** 3
- **Files modified:** 16 paths in the diff (1 created, 3 renamed, 10 edited)

## Accomplishments

- `.github/workflows/canary-pi.yml` (`Canary (Pi and companions)`): cron `43 5 * * 1`, manual dispatch, and a pull request to `main` that changes the workflow or `scripts/install-test-peers.mjs`. One `canary` job, `fail-fast: false`, five legs. `permissions: contents: read`, no secret.
- `scripts/install-test-peers.mjs --latest` is committed as the orchestrator tested it. Any other argument fails with `Pass no arguments or --latest`.
- The daily e2e workflow is `.github/workflows/canary-marketplace.yml` (`Canary (Claude marketplace)`, job `canary`). Its last step runs `npm run test:e2e:canary-marketplace`. The classifier is `test/e2e/canary-marketplace-classification.ts` (`CanaryClassification`, `classifyCanaryFailure`).
- STACK.md, INTEGRATIONS.md, the local-verification skill, the analyze-dependency-releases skill, and the pi-code comparison name both canaries. PC-21 is marked done.

## Task Commits

1. **Task 1: End-to-end Pi canary** - `98455d37` (`ci: add a weekly canary run against the newest Pi and companions`). Hook result: `npm run check:commit` Passed, commit exit 0.
2. **Task 2: Rename the marketplace canary** - `106c69cf` (`ci: rename the nightly e2e run to the marketplace canary`). Hook result: `npm run check:commit` Passed (every source-test pair, because package.json and test support were staged), commit exit 0.
3. **Task 3: Records** - `9b61be30` (`docs: record the two canary workflows`). Hook result: every hook passed; `npm run check:commit` Skipped (no build input staged), commit exit 0.

No `style` commit and no fix commit was needed. The PLAN.md, this SUMMARY, and STATE.md are not committed.

## Evidence

### Task 1

- Start state: `git status --short` listed only ` M scripts/install-test-peers.mjs` and the untracked plan folder.
- Installer hash: `git hash-object scripts/install-test-peers.mjs` printed `fddc463db0e24aca7359c1378f8f96ca8224cfa0`, the planning-time hash. The file was committed as it was, so the `--latest` round trip did not run again (the plan requires it only for a different hash or an edit).
- Draft sha256: `b58bcfb9626a5033e024dce4b7ae8c2c5bc2c6eab73cc1a909c96955f7b6a708`, the planning-time value.
- `cmp` of `.github/workflows/canary-pi.yml` with the planning-time rendering: exit 0, no difference.
- Structure check: `canary-pi.yml structure ok`, exit 0.
- `grep -c "zizmor: ignore\[adhoc-packages\]"`: 1.
- `npm run lint:workflows`: exit 0.
- `SKIP=npm-check pre-commit run --files .github/workflows/canary-pi.yml scripts/install-test-peers.mjs`: exit 0 on the first run, no fixer change (yamllint, yamlfmt, zizmor, prettier, TruffleHog all Passed).
- `node scripts/install-test-peers.mjs --no-such-mode`: exit 1 with `Pass no arguments or --latest` (count 1).
- `test/integration/optional-peer-suite-versions.json`: no change before and after the commit.
- Tracer gate: the automated verify lines passed end-to-end, so the plan went on to Task 2.

### Task 2

- `cmp` of `.github/workflows/canary-marketplace.yml` with the planning-time rendering: exit 0, no difference.
- Structure check: `marketplace canary structure ok`, exit 0.
- Owner test, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/e2e/canary-marketplace-classification.test.ts`: exit 0, 3 tests, 3 pass, 0 fail.
- Greps: `classifyCanaryFailure` export 1, titles 3, e2e support comment 1.
- `npm run lint:workflows`: exit 0.
- `SKIP=npm-check pre-commit run --files` on the five files: exit 0 on the first run. Prettier had already joined the first assertion onto one line, as the plan expected.
- Staged set: the workflow as one rename (R053), package.json, the two new test/e2e paths, the two old test/e2e paths, and test/e2e/upstream-marketplace.ts. No other path.
- HEAD holds the three new paths (count 3), and no tracked path outside the two dated folders holds the old word.

### Task 3

- The fourteen record greps print `1 1 4 1 1 1 1 1 1 1 1 1 1 1`, which meets every expected count.
- `SKIP=npm-check pre-commit run --files` on the seven files: exit 1 on the first run (mdformat padded the section 17 table of pi-code-areas.md again), exit 0 on the second run after staging the result.
- `git diff --cached -- docs/competitive-analysis/pi-code-areas.md`: outside the two rows and the candidates line, only the spacing of the table and the dashes of its separator row changed.
- Word sweep output, in full:

```text
test/orchestrators/plugin/dependency-tag-probe.test.ts:139:      { name: "formatter--vnightly", oid: "aaa1" },
```

### Full gate

- Command: `npm run check` (inside `timeout 2400`), from the checkout root.
- Exit status: 0.
- Commit: `9b61be3044e8965c44d89aa0fd1875d60aa0e4a3`, the final commit. The tree held only the untracked plan folder.
- Node: v26.15.0.
- Scope: the whole tree of the checkout `/home/acolomba/src/pi-claude-marketplace-pi-canary`.
- Run: 2026-12-14T03:36:32Z to 2026-12-14T03:51:59Z. The two cucumber profiles passed (2590 of 2590 scenarios, then 249 of 249), and direct coverage merged 402 records.
- Log: `/tmp/claude-1000/s/604770609206/scratchpad/exec-ttc/npm-run-check.log`.
- No test was skipped, weakened, quarantined, or deleted.

`npm run check:static` was not run by itself. It ran inside the commit hooks of Tasks 1 and 2 (`npm run check:commit` Passed both times) and inside the `npm run check` above, as the plan's verification section states.

## Differences from the planning-time renderings

None. Both workflow files are byte-identical to their renderings (`cmp` exit 0).

## Decisions Made

None beyond the plan. Every text came from the plan's Context as written.

## Deviations from Plan

None in the result. Two process notes:

- The first run of the scratchpad edit script for Task 3 stopped on docs/competitive-analysis/pi-code.md, because the script held one space too many in the old PC-21 cell. It had written four files and no part of pi-code.md. A second script made the remaining three edits. The final diff is what the plan states.
- The commit of Task 3 ran in the foreground, because it stages no build input and its hook runs no npm check. The commits of Tasks 1 and 2 and `npm run check` ran in the background once each.

No auto-fix under Rules 1 to 3, and no architectural question.

## Follow-up after execution

The plan left one known failure: the leg `behavioral builtin` of canary-pi.yml fails against Pi 1.10.0, because seven `@builtin-only` rows compared the literal Pi version 1.9.1 in the `clientInfo` of the `initialize` request. The user chose on 2026-12-13 to read the version from the installed Pi.

Commit `ae98b97e` (`test: read the Pi version of the MCP handshake from the installed Pi`) does that. The stub MCP server's messages step (`features/step_definitions/mcp-server/listing.steps.ts`) shows the version of the Pi that the harness starts as the run token `{pi version}`, through `launchedPiVersion()` in `features/lib/pi-rpc.ts`. It matches that exact version only, so a wrong version still fails. The seven rows under `features/mcp-server/` hold the token, and `.agents/skills/cucumber/rules/features.md` lists it. `npm run check:features` exits 0, the 174 builtin scenarios of `features/mcp-server` pass on the locked Pi, and the commit hook's `npm run check:commit` passed.

Nothing in this task ran the canary's legs against the newest Pi. The pull request's own run of the workflow is the first real run.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Files: `.github/workflows/canary-pi.yml`, `.github/workflows/canary-marketplace.yml`, `test/e2e/canary-marketplace-classification.ts`, and `test/e2e/canary-marketplace-classification.test.ts` exist. `.github/workflows/e2e-nightly.yml`, `test/e2e/nightly-classification.ts`, and `test/e2e/nightly-classification.test.ts` are gone.
- Commits: `98455d37`, `106c69cf`, and `9b61be30` are ancestors of HEAD. `git rev-list --count fc12caca..HEAD` prints 3.
