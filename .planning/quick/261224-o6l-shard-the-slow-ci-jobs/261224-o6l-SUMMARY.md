---
phase: quick-261224-o6l
plan: 01
subsystem: ci
status: complete
tags: [ci, coverage, cucumber, sonarcloud, sharding]
requires: []
provides:
  - "--shard <i>/<n> option of the all-pair direct coverage run"
  - "two direct-coverage legs joined by sonarcloud.yml"
  - "six behavioral legs (adapter 1/5..5/5, builtin 1/1) in ci.yml and canary-pi.yml"
  - "architecture test that holds both workflows to complete shard sets"
affects: [".github/workflows/ci.yml", ".github/workflows/sonarcloud.yml", ".github/workflows/canary-pi.yml"]
tech-stack:
  added: []
  patterns: ["matrix shard index with strategy.job-total as the shard total", "artifact pattern download plus cat join for LCOV"]
key-files:
  created: []
  modified:
    - scripts/test-coverage-direct.mjs
    - .github/workflows/ci.yml
    - .github/workflows/sonarcloud.yml
    - .github/workflows/canary-pi.yml
    - package.json
    - sonar-project.properties
    - test/architecture/behavioral-shard-coverage.test.ts
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
    - .planning/PROJECT.md
    - .planning/codebase/STACK.md
    - .planning/codebase/TESTING.md
decisions:
  - "D-CF1-16 amended (quick 261224-o6l): the behavioral job runs one cucumber-js scenario shard of one profile per leg, five adapter shards and one builtin shard, timeout 15 minutes"
metrics:
  duration: 621s
  completed: 2026-12-24
estimate:
  tokens: 60000
  tasks: 3
actuals:
  tokens: 22994
  tasks: 3
  commits: 3
plan_head_before: 411410e75145c630dc5330f8989b0661a6847d08
plan_head_after: 89067e726391aac0e7f056c402fe2782012fccc4
---

# Phase quick-261224-o6l Plan 01: Shard the slow CI jobs Summary

Direct coverage now runs as two `--shard <i>/<n>` legs whose LCOV reports sonarcloud.yml joins, the behavioral tests run as six cucumber-js scenario shards in CI and the Pi canary (held complete by a rewritten architecture test), the unpaired unit tests moved to the integration job, the package job waits for nothing and installs nothing, and ESLint uses two threads.

## Commits

| Task | Commit | Title | Hook (`npm run check:commit`) |
| ---- | ------ | ----- | ----------------------------- |
| 1 (tracer) | 1fd0d530 | ci: split direct coverage into two shards | Passed. It measured every pair without a shard, because the commit staged package.json and the coverage script. Run in the background, about 9 minutes. |
| 2 | 70fadb0b | ci: shard the behavioral tests by scenario | Passed (no pair measured) |
| 3 | 89067e72 | ci: take unit tests and waits off the static and package jobs | Passed (no pair measured) |

Every commit's pre-commit fixers and linters (yamllint, yamlfmt, zizmor offline, prettier, mdformat, markdownlint, gitlint) passed with no changes. zizmor ran with `env -u GH_TOKEN -u GITHUB_TOKEN`. No hook was skipped beyond the session's own `SKIP=trufflehog`.

## Verification

Task 1 (tracer, re-verified before the expansion tasks):
- The two-shard run (`--shard 1/60` and `--shard 2/60` through the npm script with `CI=1`) ran exactly every 60th file of the sorted list. The workflow's own `cat` line joined the two reports into 16 `SF:` records (8 + 8), with no duplicates. Time: 9.7 s.
- `0/2`, `3/2`, `1`, `a/b`, and `--shard 1/2` without `--all` each exit 1 with a message that holds `<i>/<n>`.
- The YAML check of ci.yml, sonarcloud.yml, and package.json printed nothing.

Task 2, the shard test on the old workflows (RED, both cases failed):

```text
✖ D-CF1-16, DUAL-03: the behavioral job of .github/workflows/ci.yml runs the shards 1/n to n/n of each profile over features
  + actual - expected
    { adapter: [ + 'components', + 'lifecycle'  - '1/2', - '2/2' ], builtin: [ + 'all'  - '1/1' ] }
✖ D-CF1-16, DUAL-03: the canary job of .github/workflows/canary-pi.yml runs the shards 1/n to n/n of each profile over features
  + actual - expected
    { adapter: [ + '(no shard)', + '(no shard)'  - '1/2', - '2/2' ], builtin: [ + '(no shard)'  - '1/1' ] }
ℹ pass 0
ℹ fail 2
```

On the new workflows (GREEN):

```text
✔ D-CF1-16, DUAL-03: the behavioral job of .github/workflows/ci.yml runs the shards 1/n to n/n of each profile over features
✔ D-CF1-16, DUAL-03: the canary job of .github/workflows/canary-pi.yml runs the shards 1/n to n/n of each profile over features
ℹ pass 2
ℹ fail 0
```

The silent cases in ci.yml, each restored afterwards:
- `6/5` instead of `5/5`: the ci.yml case failed (`+ '6/5'  - '5/5'`).
- The `3/5` item deleted: the ci.yml case failed (`+ '1/5','2/5','4/5','5/5'  - '1/4','2/4','3/4','4/4'`).

- `npm run test:cucumber:profile -- --profile adapter --shard 5/5 --dry-run features` printed `557 scenarios (557 skipped)` in 15.6 s.
- The cucumber rule and the D-CF1-16 row greps each return 1.

Task 3:
- The YAML check of the static, integration, and package jobs printed nothing.
- `npm pack --dry-run` on the committed tree (git archive, no `node_modules`) exited 0 with 433 files.
- STACK.md: 1 line has the moved step, and 2 lines have `--shard <i>/<n>`. TESTING.md: 2 lines have `--shard <i>/<n>`.
- `npm run lint:workflows` passed.

Plan-level checks:
- `git log --format=%s -3` lists the three titles in order.
- `git diff 411410e7..HEAD -- .github/workflows` adds no permission, secret, or trigger.

## Deviations from Plan

None. The plan executed as written. Notes on the choices:
- `parseAllPairOptions` maps any `parseArgs` error (unknown option, missing value, positional) to the usage text. That text now names `[--shard <i>/<n>]`.
- The shard test treats a profile of cucumber.json that has no leg as expecting `1/1`, so a missing profile shows in the one object comparison.

## Open Points (copied from the plan, for the orchestrator to check on the pull request)

1. Only a CI run executes the matrix expressions, the two artifacts, and the join. The first proof is a pull request run with two direct coverage legs, six behavioral legs, and a green SonarCloud scan.
2. The 175 s per adapter shard is calculated from medians. When the pull request run gives real times, the D-CF1-16 row can take them.
3. ESLint with two threads used 8.4 GB of memory at its peak on a cold cache on the planning machine, whose heap limit was 8 GiB. The static job runs other checks beside it, and nobody measured the sum on a hosted runner. If the static job dies without a message, look there first.
4. With a warm cache, `npm run lint` takes about 1.5 s longer than before, and ESLint prints a notice that concurrency does not help. `npm run check:static` hides that notice locally.
5. The names of the behavioral and direct coverage checks change. Two project skills say that `main` has no branch protection, so nothing should wait for the old names. The repository's settings were not read.
6. The pull request changes canary-pi.yml, so the canary runs on it too, against the newest Pi. A red canary leg gates nothing, but its shards must show scenarios.

## Other Notes

- `package-lock.json` was already modified in the worktree when this run started (after the dependency install). It was not staged or changed by this plan.
- `npm run check:merge` on the merged tree belongs to the orchestrator.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: scripts/test-coverage-direct.mjs, .github/workflows/{ci,sonarcloud,canary-pi}.yml, test/architecture/behavioral-shard-coverage.test.ts
- FOUND commits: 1fd0d530, 70fadb0b, 89067e72 (all ancestors of HEAD)
