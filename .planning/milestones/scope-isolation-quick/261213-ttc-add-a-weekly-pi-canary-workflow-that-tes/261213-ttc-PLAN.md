---
phase: quick-261213-ttc
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - .github/workflows/canary-pi.yml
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
files_deleted:
  - .github/workflows/e2e-nightly.yml
  - test/e2e/nightly-classification.ts
  - test/e2e/nightly-classification.test.ts
autonomous: true
requirements:
  - PC-21
  - PIFL-03

estimate:
  tokens: 80000
  raw_tokens: 80000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "`.github/workflows/canary-pi.yml` (`Canary (Pi and companions)`) runs on the cron `43 5 * * 1`, on manual dispatch, and on a pull request to `main` that changes it or scripts/install-test-peers.mjs. Its one `canary` job runs five `fail-fast: false` legs: the type check with the integration tests, the three behavioral shards of ci.yml, and the pinned e2e tests. Each leg first installs the newest three Pi packages with `--no-save --ignore-scripts` and the newest three companions with `node scripts/install-test-peers.mjs --latest`. It holds `permissions: contents: read` and names no secret"
    - "`node scripts/install-test-peers.mjs --latest` names the newest release of each companion as its suite version and installs it, any other argument fails with `Pass no arguments or --latest`, and the committed test/integration/optional-peer-suite-versions.json is unchanged"
    - "The marketplace canary is `.github/workflows/canary-marketplace.yml` (`Canary (Claude marketplace)`, job `canary`). It keeps the cron `17 6 * * *`, the manual dispatch, the permissions, and the first five steps of the e2e job of ci.yml, and its last step runs `npm run test:e2e:canary-marketplace`, whose command is the pinned script with `PI_CM_E2E_REF=main`. Its classifier is test/e2e/canary-marketplace-classification.ts (`CanaryClassification`, `classifyCanaryFailure`), and its three tests pass"
    - "The header comment of each workflow says what it floats and what it keeps fixed: canary-pi.yml floats Pi and the companions and keeps the marketplace at its pinned commit, and canary-marketplace.yml floats the marketplace's main branch and keeps Pi and the companions as pull request CI has them. Both say that a red run gates no pull request and no release"
    - "No tracked path holds the word `nightly`, and no tracked text holds it outside the dated records (.planning/milestones, .planning/quick, .planning/RETROSPECTIVE.md, .planning/research/ARCHITECTURE.md, .planning/spikes/014-fallow-complexity-health/health.json), except the unrelated version string on line 139 of test/orchestrators/plugin/dependency-tag-probe.test.ts"
    - "STACK.md, INTEGRATIONS.md, the local-verification skill, the analyze-dependency-releases skill, and the pi-code comparison name both canaries by their new names, say that a weekly run now tests the newest Pi and the newest companions, and mark PC-21 as done"
    - "Every commit passed its hooks, `npm run check` exits 0 on the final commit, and no workflow, script, or document says that a canary gates a pull request or a release"
  artifacts:
    - path: ".github/workflows/canary-pi.yml"
      provides: "the weekly canary against the newest Pi packages and the newest companions"
      contains: "run: node scripts/install-test-peers.mjs --latest"
    - path: "scripts/install-test-peers.mjs"
      provides: "the --latest mode that names the newest companion releases as the suite versions"
      contains: "Pass no arguments or --latest"
    - path: ".github/workflows/canary-marketplace.yml"
      provides: "the daily canary against the main branch of the official Claude marketplace"
      contains: "run: npm run test:e2e:canary-marketplace"
    - path: "package.json"
      provides: "the script that the marketplace canary runs"
      contains: "\"test:e2e:canary-marketplace\""
    - path: "test/e2e/canary-marketplace-classification.ts"
      provides: "the classifier of a marketplace canary run"
      contains: "export function classifyCanaryFailure"
    - path: ".planning/codebase/STACK.md"
      provides: "the CI Workflows list with both canaries"
      contains: "`canary-pi.yml` - a weekly"
    - path: "docs/competitive-analysis/pi-code.md"
      provides: "PC-21 marked done"
      contains: "Done after this analysis"
  key_links:
    - from: ".github/workflows/canary-pi.yml"
      to: "scripts/install-test-peers.mjs"
      via: "the step `Install the newest companions` runs the script with --latest in every leg, and the pull_request path filter names the script"
      pattern: "install-test-peers\\.mjs --latest"
    - from: "scripts/install-test-peers.mjs"
      to: "test/integration/optional-peer-suite-versions.json"
      via: "writeLatestSuiteVersions writes the newest versions there, and readSuiteVersions, features/lib/companions.ts, and test/integration/optional-peer.ts read them, so the three readers agree"
      pattern: "writeLatestSuiteVersions"
    - from: ".github/workflows/canary-pi.yml"
      to: ".github/workflows/ci.yml"
      via: "the three behavioral legs copy the profile and the paths of the behavioral matrix of ci.yml"
      pattern: "features/marketplace features/plugin"
    - from: ".github/workflows/canary-marketplace.yml"
      to: "package.json"
      via: "the last step runs the script test:e2e:canary-marketplace"
      pattern: "test:e2e:canary-marketplace"
    - from: "test/e2e/canary-marketplace-classification.test.ts"
      to: "test/e2e/canary-marketplace-classification.ts"
      via: "the test imports classifyCanaryFailure from the renamed module"
      pattern: "classifyCanaryFailure"
---

<objective>
Add a weekly canary workflow, `.github/workflows/canary-pi.yml`, that runs the type check, the integration tests, the behavioral tests under both profiles, and the pinned e2e tests against the newest Pi packages and the newest companion extensions. Commit the `--latest` mode of `scripts/install-test-peers.mjs` that it uses. Give the existing daily e2e workflow, its npm script, and its classifier module the same vocabulary: it becomes `canary-marketplace`. Bring the records that name these things up to date.

Purpose, the canary: pull request CI tests only the locked Pi (1.9.1) and the floor versions of the three companions. Dependabot moves Pi weekly after a 7-day cooldown, one package per pull request, and it never sees the companions, because PIFL-03 keeps them out of package.json dependencies and the lockfile. So nothing runs our suites against what a user installs today, the newest Pi with the newest companions, until someone runs the `analyze-dependency-releases` skill by hand. The pi-code comparison named this gap (candidate PC-21 in docs/competitive-analysis/pi-code.md, and the row "Test against a new Pi" in pi-code-areas.md): pi-code has a weekly job that installs the newest Pi packages and runs its whole gate. The user decided on 2026-12-13 to add the same.

Purpose, the names: the old name says when the job runs, not what it guards. With two scheduled jobs, each name must say which upstream it floats. The user then asked to keep things consistent and to forget the history: the old word leaves the live tree, and the workflow, the npm script, and the classifier all use the canary vocabulary. The run history that GitHub keeps under the old file name is not a concern.

Output: `.github/workflows/canary-pi.yml`; the committed `--latest` mode; `.github/workflows/canary-marketplace.yml`, the script `test:e2e:canary-marketplace`, and `test/e2e/canary-marketplace-classification.ts` with its test; the updated STACK.md, INTEGRATIONS.md, two skills, and three comparison documents; three commits; a SUMMARY with the gate evidence.

Shape: one plan, three tasks, three commits, as quick mode requires. Task 1 is the tracer: one workflow file wired to one installer mode, proved by every check that can run outside GitHub. Task 2 renames the marketplace canary. Task 3 updates the records and runs the full gate. Task 2 names eight paths for five files, because three of them are renames. Task 3 touches seven files, because each record takes a one- to three-line edit whose exact text is in Context.
</objective>

<execution_context>
@.claude/gsd-core/workflows/execute-plan.md
@.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@.agents/skills/local-verification/SKILL.md
@.agents/skills/local-verification/rules/commands.md
@.agents/skills/local-verification/rules/gates.md
@.agents/skills/committing/SKILL.md
@.agents/skills/typescript-style/SKILL.md
@.agents/skills/simple-english/SKILL.md

Inputs outside the repository (read them, never write them, and never name them in a commit):

- The orchestrator's draft of the Pi canary: `/tmp/claude-1000/s/604770609206/scratchpad/canary/pi-canary.yml`, sha256 `b58bcfb9626a5033e024dce4b7ae8c2c5bc2c6eab73cc1a909c96955f7b6a708`. It still carries its first name and its first path filter, and it fails zizmor as written. Task 1 fixes all of that.
- The planning-time rendering of the finished Pi canary: `/tmp/claude-1000/s/604770609206/scratchpad/planner-verify-2/.github/workflows/canary-pi.yml`, sha256 `5932f10bc7727ec01bc7af2aa434107836b17531d0746e7ae7b7d1161ad3f5bc`.
- The planning-time rendering of the finished marketplace canary: `/tmp/claude-1000/s/604770609206/scratchpad/planner-verify-2/.github/workflows/canary-marketplace.yml`, sha256 `4aabb75fcb741f64a83a652873a9748b2b2b218fd921345cf6f85e9696ea6974`.

The two renderings are a cross-check only. This plan states every change in full, so a missing rendering stops nothing. A missing draft stops Task 1.

Branch and commits: run in this checkout, on `features/pi-canary`, sequentially. Create no branch and no worktree. The user can edit files in this checkout while you work, so stage files by name only and never use `git add -A` or `git add .`. Before each commit, read `git diff --cached --name-status`: it must list the files of that commit and no other file. Then run `git commit` with no path argument. Never use `--no-verify`, never amend, and never skip a hook other than with the `SKIP=npm-check` prefix of the committing skill's pre-run. Never use a bare `git stash`, and put no `.patch` file in the repository: to set work aside, copy the diff to your scratchpad. Do not push. Do not commit this PLAN.md, the SUMMARY, or STATE.md, and do not edit CHANGELOG.md, STATE.md, ROADMAP.md, or the package version: the orchestrator owns them. End every commit message with these two lines:

- `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`
- `Claude-Session: https://claude.ai/code/session_01EDUMG5zEAhH4MAcajBJGdT`

Running checks: run every command from the checkout root. Never pipe a check through `tail` or `head` in a way that hides its exit status. Redirect a long run to a log in your scratchpad and read `$?` right after the command. A run that can outlast the 10-minute foreground limit starts in the background once, and you wait for its completion notice: the commits of Tasks 1 and 2, whose hooks run the npm checks, and `npm run check`. Do not poll it. A verify line that repeats a command of its task's action is satisfied by that run, when no file of the task changed after it: run `npm run check` once. Tests run in a hermetic home: use the npm scripts, or the owner-test command in the verify block of Task 2 for one file. Do not run the canary's legs locally against the newest Pi: the pull request's own run of the workflow is the first real run, and the orchestrator owns it.

Verified facts (planning time, 2026-12-13, HEAD `fc12caca`, Node v26.15.0; do not re-research):

- Start state: `git status --short` lists only `scripts/install-test-peers.mjs` as modified. Its blob hash (`git hash-object`) is `fddc463db0e24aca7359c1378f8f96ca8224cfa0`. That edit adds the `--latest` mode: `writeLatestSuiteVersions` asks the registry for the newest release of each of the three peers and writes them to the tracked file test/integration/optional-peer-suite-versions.json, and `main` rejects every argument list other than none or exactly `--latest` before it does anything else. Prettier and ESLint pass on the file.
- The orchestrator tested that edit: `--latest` installed pi-mcp-adapter 7.0.1, pi-subagents 0.90.0, and @quintinshaw/pi-dynamic-workflows 3.16.1, `npm run test:integration` passed against them, and `git checkout` then restored the tracked file. The cache holds 0.89.2, 7.0.1, and 3.15.0 again.
- Baseline: on the start state, `npm run check:static` exits 0 and `npm run test:unpaired` exits 0. So when the hook of Task 1 fails, look at the new workflow file first. The static checks took 430 seconds, because the ESLint cache of this checkout was cold (ESLint 429 s, the type check 85 s, Prettier 75 s), and the unpaired tests took 29 seconds. The caches are warm now, but a hook can still take minutes.
- The draft fails the zizmor hook with `adhoc-packages` on the step that installs the newest Pi (exit 12). A YAML comment cannot sit inside a block scalar, so the fix is a one-line `run:` that ends with the inline ignore comment. ci.yml carried that exact form at commit 94160614.
- Both renderings pass the four checks that the hooks and `npm run lint:workflows` run: the install-script rule, `yamllint --strict`, yamlfmt (no change), and zizmor (no finding, one ignored).
- `scripts/check-workflow-install-scripts.mjs` reads each workflow line by line, comments included. A line that names an npm install command without `--ignore-scripts` on the same line fails `npm run lint:workflows`. Do not reword the comments of Context in a way that names such a command.
- The behavioral matrix of ci.yml has three legs: `adapter` with `features/marketplace features/plugin`, `adapter` with the six component directories, and `builtin` with `features`. The draft copies them. The first five steps of the daily e2e workflow equal the first five steps of the `e2e-tests` job of ci.yml, and only the last step differs.
- In package.json the two e2e scripts differ only in `PI_CM_E2E_REF` (`pinned` or `main`). `PI_CM_E2E_REF` keeps its name.
- Live text that holds the old word, by `git grep -n -i` outside .planning/milestones and .planning/quick: the daily e2e workflow (lines 1, 16, 42), package.json (115), the classifier module (2, 6, 8, 11) and its test (4, 6, 8, 13, 14, 17, 18), test/e2e/upstream-marketplace.ts (4), .planning/codebase/STACK.md (40, 75, 80, 115), .planning/codebase/INTEGRATIONS.md (55), .agents/skills/local-verification/SKILL.md (14), and docs/competitive-analysis/pi-code-areas.md (362). No other file names the workflow, the script, or the module: not TESTING.md, STRUCTURE.md, a README, scripts/, test/architecture/, eslint.config.js, .fallowrc.json, or sonar-project.properties.
- Four more lines hold the word, and all four stay as written. test/orchestrators/plugin/dependency-tag-probe.test.ts line 139 is an unrelated version string. .planning/RETROSPECTIVE.md line 699, .planning/research/ARCHITECTURE.md line 200, and .planning/spikes/014-fallow-complexity-health/health.json line 25156 are dated records, like the two excluded folders. The spike file is captured tool output.
- `npm run check:commit` measures every source-test pair when a staged file is package.json or a file under test/ that is not a `.test.ts` file. The commit of Task 2 stages both kinds, so its hook can take several minutes. The other two commits do not.
- mdformat renumbers an ordered list by itself, and it pads every row of a table to the widest cell. In section 17 of pi-code-areas.md the two new cells are wider than the column, so the hook changes the spacing of all 14 lines of that table. That is expected.
- With the shorter function name, Prettier joins the first assertion of the classifier test onto one line of 100 columns.
- The newest Pi is 1.10.0 and the lockfile holds 1.9.1. Seven `@builtin-only` scenario rows compare the literal `"clientInfo":{"name":"pi","version":"1.9.1"}`, and Pi sets that version from its own version constant. So the leg `behavioral builtin` of the Pi canary fails those seven scenarios while the newest Pi is ahead of the lockfile. This plan changes no feature file: the choice belongs to the user, and the handoff states it.
- test/architecture/peer-floor.test.ts asserts the committed suite-versions file. That is why the canary runs no `test:unpaired`, and why a local `--latest` run must be undone before a commit.

Exact texts (copy them as written; a planning-time copy of every edit passed mdformat, markdownlint, yamllint, yamlfmt, and zizmor):

Y1, the first nine lines of canary-pi.yml:

```yaml
name: Canary (Pi and companions)

# Runs the type check and the integration, behavioral, and pinned e2e tests
# against the newest Pi packages and the newest companion extensions. It
# floats Pi and the companions, and it keeps the Claude marketplace at its
# pinned commit. Pull request CI runs these tests against the locked Pi and
# the lowest companion versions that package.json admits, so a new release
# that breaks this extension shows here first. A red run is the signal: it
# gates no pull request and no release.
```

Y2, the two comment lines directly above `strategy:` in canary-pi.yml, at the indentation of `strategy:`:

```yaml
    # The three behavioral legs copy the behavioral matrix of ci.yml. Change
    # the two together.
```

Y3, the step that installs the newest Pi in canary-pi.yml:

```yaml
      # The three Pi packages release together, and package.json pins pi-ai
      # exactly, so all three move at once. --no-save leaves package.json and
      # the lockfile as they are. The install is outside the lockfile on
      # purpose, so the step ignores zizmor's adhoc-packages finding.
      - name: Install the newest Pi
        run: npm install --no-save --ignore-scripts --no-audit --no-fund @earendil-works/pi-coding-agent@latest @earendil-works/pi-tui@latest @earendil-works/pi-ai@latest # zizmor: ignore[adhoc-packages]
```

Y4, the first eight lines of canary-marketplace.yml, followed by one empty line and then `on:`:

```yaml
name: Canary (Claude marketplace)

# Runs the e2e tests against the main branch of the official Claude plugin
# marketplace, anthropics/claude-plugins-official. It floats the marketplace,
# and it keeps Pi and the companion extensions as pull request CI has them.
# Pull request CI runs these tests against a pinned marketplace commit, so a
# marketplace change that breaks this extension shows here first. A red run
# is the signal: it gates no pull request and no release.
```

C1, the file comment of test/e2e/canary-marketplace-classification.ts:

```ts
/**
 * @fileoverview Classifies a marketplace canary run against upstream `main`:
 * a pass, an upstream change that the snapshot diff shows, or a regression.
 */
```

The record texts, one per line:

```text
S1  - `canary-marketplace.yml` - a daily `schedule` + `workflow_dispatch`; runs `npm run test:e2e:canary-marketplace` (`PI_CM_E2E_REF=main`) against floating upstream `main`
S2  - `canary-pi.yml` - a weekly `schedule` + `workflow_dispatch`, plus `pull_request` on `main` for changes to the workflow file or to `scripts/install-test-peers.mjs`. One `canary` job with a `fail-fast: false` matrix of five legs on Node 24: the type check with the integration tests, the three behavioral shards of `ci.yml`, and the pinned e2e tests. After `npm ci --ignore-scripts`, each leg installs the newest `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`, and `@earendil-works/pi-ai` with `npm install --no-save --ignore-scripts`, then runs `node scripts/install-test-peers.mjs --latest`, which writes the newest release of each companion to `test/integration/optional-peer-suite-versions.json` in the job's checkout and installs it. It floats Pi and the companions and keeps the marketplace pinned, and `canary-marketplace.yml` does the reverse. It runs no ESLint, fallow, or Prettier check, no `test:unpaired`, and no direct coverage. A red run is a signal only: it gates no pull request and no release, and `publish.yml` does not call it
I1  `sonarcloud.yml`, `canary-marketplace.yml`, `canary-pi.yml`, `publish.yml`
L1  - The marketplace canary (`canary-marketplace.yml`) runs the e2e tests each day against the newest `main` of the official Claude marketplace, to catch upstream drift.
L2  - The Pi canary (`canary-pi.yml`) runs the type check and the integration, behavioral, and pinned e2e tests each week against the newest Pi and the newest companion extensions. A red canary gates no pull request and no release.
A1  Pull request CI tests the floor, so a break that only the latest release has does not show up there. The weekly Pi canary (`.github/workflows/canary-pi.yml`) tests the latest release of each package.
P1  Nothing. Done in `.github/workflows/canary-pi.yml`
P2  Done after this analysis: `.github/workflows/canary-pi.yml` runs each Monday against the newest Pi packages and the newest pi-subagents, pi-mcp-adapter, and workflow engine, because those are the peers that move under us. It runs the type check and the integration, behavioral, and pinned e2e tests, and not the whole gate. A red run gates no pull request and no release.
R1  `ci`, `lint`, `sonarcloud`, `canary-marketplace`, `canary-pi`, `publish`
R2  A weekly job tests the newest Pi and the newest companions
R3  Candidates: none open. PC-21 is done.
```

S1 and S2 are whole lines without the label, and they end with no period, like their neighbors. The other texts replace part of a line.

Package Legitimacy Audit (planning time, 2026-12-13, `npm view <name> name version repository.url scripts.preinstall scripts.install scripts.postinstall --json`):

| Package | Declared in package.json | Newest today | Repository | Install-time scripts | Verdict |
| --- | --- | --- | --- | --- | --- |
| @earendil-works/pi-coding-agent | dev `^1.9.1`, peer `>=1.9.1` | 1.10.0 | git+https://github.com/earendil-works/pi.git | none | VERIFIED |
| @earendil-works/pi-tui | dev `^1.9.1`, peer `*` | 1.10.0 | git+https://github.com/earendil-works/pi.git | none | VERIFIED |
| @earendil-works/pi-ai | dev `1.9.1` | 1.10.0 | git+https://github.com/earendil-works/pi.git | none | VERIFIED |
| pi-subagents | optional peer `>=0.89.2` | 0.90.0 | git+https://github.com/nicobailon/pi-subagents.git | none | VERIFIED |
| pi-mcp-adapter | optional peer `>=7.0.1` | 7.0.1 | git+https://github.com/nicobailon/pi-mcp-adapter.git | none | VERIFIED |
| @quintinshaw/pi-dynamic-workflows | optional peer `>=3.15.0` | 3.16.1 | git+https://github.com/QuintinShaw/pi-dynamic-workflows.git | none | VERIFIED |

No new package name enters the project. The workflow installs newer releases of names that package.json already declares, inside a job that holds a read-only token and no secret. No package is `[ASSUMED]` or `[SUS]`, so no blocking checkpoint is needed.
</context>

<source_audit>
| Source | ID | Item | Task | Status |
| --- | --- | --- | --- | --- |
| GOAL | quick 261213-ttc | A weekly canary that tests the newest Pi packages and the newest companions, and a `--latest` mode of the installer for it | 1 | COVERED |
| REQ | PC-21 | A scheduled CI run against the newest Pi and companions (docs/competitive-analysis/pi-code.md) | 1, 3 | COVERED |
| REQ | PIFL-03 | The companions stay out of package.json dependencies and the lockfile, so the canary names their newest releases through the suite-versions file in the job's checkout | 1 | COVERED |
| CONTEXT | brief, design 1 | `--latest` writes the newest companion releases to the tracked suite-versions file, then installs as usual; already written and tested, so review and commit it | 1 | COVERED |
| CONTEXT | brief, design 2 | Newest Pi through one `npm install --no-save --ignore-scripts` of the three packages after `npm ci --ignore-scripts` | 1 | COVERED |
| CONTEXT | brief, design 3 | Triggers: weekly schedule, manual dispatch, pull request limited to two paths; `permissions: contents: read`; no secret | 1 | COVERED |
| CONTEXT | brief, design 4 | One job, `fail-fast: false`, five legs; no fallow, Prettier, ESLint, `test:unpaired`, or direct coverage | 1 | COVERED |
| CONTEXT | brief, design 5 | A red canary is a signal only; publish.yml does not call it | 1, 3 | COVERED |
| CONTEXT | brief | The executor copies the draft and may fix defects it finds | 1 (the zizmor fix, the header claim, the coupling comment) | COVERED |
| CONTEXT | brief | STACK.md "CI Workflows" and INTEGRATIONS.md | 3 | COVERED |
| CONTEXT | brief | pi-code.md (item 16, the PC-21 row, the PC-21 note) and pi-code-areas.md (two rows, the candidates line) | 3 | COVERED |
| CONTEXT | brief | Other stale documents and tests, only where stale | 3 (the analyze-dependency-releases skill, the item count in docs/competitive-analysis/README.md) | COVERED |
| CONTEXT | brief | `npm run check:static` passes | 1 and 2 (inside the commit hook), 3 (inside `npm run check`) | COVERED |
| CONTEXT | brief | `pre-commit run --files <changed files>` passes, run again once after a fixer | 1, 2, 3 | COVERED |
| CONTEXT | brief | The `--latest` round trip leaves the tracked file clean; repeat it only if the script changes again | 1 (conditional step, and the guard on the tracked file) | COVERED |
| CONTEXT | brief | Commits follow the committing skill, with the two trailer lines, staged by name, never `--no-verify` | 1, 2, 3 | COVERED |
| CONTEXT | scope change 1 | The new workflow is `canary-pi.yml`, named `Canary (Pi and companions)`, and its path filter names itself | 1 | COVERED |
| CONTEXT | scope change 1 | Rename the daily e2e workflow to `canary-marketplace.yml` with `git mv`: display name, job id `canary`, job name, step name; schedule, steps, and behavior unchanged | 2 | COVERED |
| CONTEXT | scope change 1 | Parallel header comments that say what floats and what stays fixed | 1, 2 | COVERED |
| CONTEXT | scope change 2 | The npm script becomes `test:e2e:canary-marketplace`, same command, and the workflow runs it | 2 | COVERED |
| CONTEXT | scope change 2 | `git mv` the classifier module and its test; `CanaryClassification`, `classifyCanaryFailure`; the file comment and the three test titles say "marketplace canary"; behavior unchanged | 2 | COVERED |
| CONTEXT | scope change 2 | Fix every remaining live mention of the old word; leave the unrelated version string | 2 (code), 3 (records) | COVERED |
| CONTEXT | scope change 2 | The word sweep returns only the dependency-tag-probe line | 3 (with three dated records excluded by exact path, stated in the handoff) | COVERED |
| CONTEXT | scope change 2 | `node --test` on the renamed test passes | 2 | COVERED |
| CONTEXT | AGENTS.md Build verification | A quick task that commits a build input runs `npm run check` before it finishes | 3 | COVERED |
| CONTEXT | AGENTS.md GSD records | The SUMMARY holds a `## Threat Flags` section | 3 | COVERED |
| RESEARCH | planning-time reads | The draft fails zizmor; the areas table needs new padding; Prettier reflows one assertion; the Task 2 hook measures every pair | 1, 2, 3 | COVERED |

Out of scope, not gaps: CHANGELOG.md, the version bump, the push, the pull request, the manual dispatch of either workflow, STATE.md, and the commits of this PLAN.md and the SUMMARY (the orchestrator owns all of them); `PI_CM_E2E_REF`, which keeps its name; the seven version-pinned `@builtin-only` rows (a user decision, stated in the handoff); a sixth canary leg for the unit suite; an edit of ci.yml; a guard test for the copied shards; the three dated records that keep the old word.
</source_audit>

<!-- planner-discipline-allow: nightly -->

<tasks>

<task type="tracer">
  <name>Task 1: End-to-end Pi canary: one workflow file wired to one installer mode</name>
  <precondition>`git branch --show-current` prints `features/pi-canary`, the orchestrator's draft named in Context exists, and `git status --short` lists `scripts/install-test-peers.mjs` as modified.</precondition>
  <files>.github/workflows/canary-pi.yml, scripts/install-test-peers.mjs</files>
  <read_first>The orchestrator's draft named in Context, in full; scripts/install-test-peers.mjs lines 1-22 and 115-124 and 208-232; .github/workflows/ci.yml, the `behavioral` job; scripts/check-workflow-install-scripts.mjs; zizmor.yml; .agents/skills/committing/SKILL.md.</read_first>
  <action>
1. Start state. `git status --short` lists the installer as modified and this plan's folder as untracked. Any other entry is the user's work: leave it, and never stage it.

2. The installer (design item 1, PIFL-03). Run `git hash-object scripts/install-test-peers.mjs`. When it prints the planning-time hash of Context, the file is the edit that the orchestrator tested: commit it as it is. When it prints another hash, read `git diff -- scripts/install-test-peers.mjs`, confirm that it is still the `--latest` mode that Context describes, and run step 6 before the commit. Do not edit this file unless a check fails on it. An edit also makes step 6 necessary, except a change that only Prettier made.

3. The workflow (PC-21, design items 2 to 5). Copy the orchestrator's draft to `.github/workflows/canary-pi.yml`. When the draft's sha256 differs from the one in Context, the orchestrator changed it after planning: use it as it is now, make each change below that it still needs, and record the difference in the SUMMARY. Then make exactly these five changes:
   - Replace everything above `on:` with Y1 and one empty line. Y1 gives the display name and a header that says what the run floats and what it keeps fixed. It also drops the draft's claim that these are the only suites that load Pi, which is not true of the unit suite.
   - Under `on.pull_request.paths`, make the first entry the workflow's own path, `.github/workflows/canary-pi.yml`. The second entry, the installer, stays.
   - Add Y2 directly above `strategy:`.
   - Replace the step that installs the newest Pi, its comment included, with Y3. The command becomes one line that ends with the inline zizmor ignore, because the hook fails on an install outside the lockfile and a block scalar cannot hold a comment.
   - Change nothing else: the cron, the manual dispatch, the branch filter, the permissions, the concurrency group, the job id, the job name, the timeout, the five legs, and every other step stay as the draft has them.

4. Cross-check. When the planning-time rendering of Context exists, compare your file with it using `cmp`. A difference is a mistake to fix, or a defect fix that you chose: record a chosen difference and its reason in the SUMMARY.

5. Checks before the commit. Run the structure check of the verify block: it reads the triggers, the cron, the path filter, the permissions, the job, the five legs, the install lines, and it compares the three behavioral legs with the behavioral matrix of ci.yml as that file is now. Run `npm run lint:workflows`. Stage the two files by name. Run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files .github/workflows/canary-pi.yml scripts/install-test-peers.mjs`. When a fixer changes a file, stage it again and run the command again until it is clean. Do not run ESLint, the type check, or tests by hand before the commit: the hook runs them.

6. Round trip, only when step 2 requires it. Run `node scripts/install-test-peers.mjs --latest` (it needs the registry) and record the three versions that it wrote. Then run `git checkout -- test/integration/optional-peer-suite-versions.json` and `node scripts/install-test-peers.mjs`, and confirm that `git status --short -- test/integration/optional-peer-suite-versions.json` prints nothing. Record the result in the SUMMARY.

7. Commit the two files by name with the title `ci: add a weekly canary run against the newest Pi and companions`. Body, in lines of at most 80 characters: pull request CI tests the locked Pi and the lowest version of each companion, and Dependabot never sees the companions, so nothing ran the suites against what a user installs today; the workflow installs the newest Pi packages and the newest companions and runs the type check and the integration, behavioral, and pinned e2e tests; the `--latest` mode of the installer names the newest companion releases as the suite versions of that run; a red run gates no pull request and no release. Name no GSD id. End with the two trailer lines of Context. The hook runs `npm run check:commit`, which can take several minutes: start the commit in the background once and wait for its completion notice. Record the hook result. A failed hook means that no commit happened: fix, stage again, and commit again.

8. After the commit, `git status --short -- .github/workflows/canary-pi.yml scripts/install-test-peers.mjs test/integration/optional-peer-suite-versions.json` prints nothing. When the Prettier hook left a change behind, stage it and make a second commit of type `style`.
  </action>
  <verify>
    <automated>node -e 'const{parse}=require("yaml");const{readFileSync}=require("node:fs");const text=readFileSync(".github/workflows/canary-pi.yml","utf8");const w=parse(text);const legs=w.jobs.canary.strategy.matrix.include;const shards=(list)=>list.map((l)=>l.profile+" | "+l.paths.trim()).sort().join("\n");const ci=shards(parse(readFileSync(".github/workflows/ci.yml","utf8")).jobs.behavioral.strategy.matrix.include);const checks={name:w.name==="Canary (Pi and companions)",triggers:Object.keys(w.on).sort().join()==="pull_request,schedule,workflow_dispatch",cron:w.on.schedule.length===1&&w.on.schedule[0].cron==="43 5 * * 1",prPaths:w.on.pull_request.paths.join()===".github/workflows/canary-pi.yml,scripts/install-test-peers.mjs",permissions:JSON.stringify(w.permissions)===JSON.stringify({contents:"read"}),oneJob:Object.keys(w.jobs).join()==="canary",failFast:w.jobs.canary.strategy["fail-fast"]===false,legs:legs.map((l)=>l.suite).join()==="integration,behavioral,behavioral,behavioral,e2e",shards:ci.split("\n").length===3&&ci===shards(legs.filter((l)=>l.suite==="behavioral")),newestPi:/npm install --no-save --ignore-scripts[^\n]*@earendil-works\/pi-coding-agent@latest @earendil-works\/pi-tui@latest @earendil-works\/pi-ai@latest/.test(text),newestCompanions:text.includes("run: node scripts/install-test-peers.mjs --latest"),noSecrets:!text.includes("secrets.")};const bad=Object.keys(checks).filter((k)=>!checks[k]);if(bad.length){console.error("canary-pi.yml fails: "+bad.join(", "));process.exit(1)}console.log("canary-pi.yml structure ok")'</automated>
    <automated>grep -c "zizmor: ignore\[adhoc-packages\]" .github/workflows/canary-pi.yml # [HEAD=error:2 EXPECT>=1 @fc12caca]</automated>
    <automated>npm run lint:workflows</automated>
    <automated>SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files .github/workflows/canary-pi.yml scripts/install-test-peers.mjs</automated>
    <automated>out=$(node scripts/install-test-peers.mjs --no-such-mode 2>&1); grep -c "Pass no arguments or --latest" <<<"$out" # [HEAD=1 EXPECT>=1 @fc12caca GUARD MUTATION: remove the argument check at the top of main()]</automated>
    <automated>test -z "$(git status --porcelain -- test/integration/optional-peer-suite-versions.json)"</automated>
    <automated>out=$(git show HEAD:scripts/install-test-peers.mjs) && grep -c "writeLatestSuiteVersions" <<<"$out" # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>git cat-file -e HEAD:.github/workflows/canary-pi.yml # [HEAD=absent EXPECT==present @fc12caca]</automated>
    <automated>out=$(git log -5 --format=%s) && grep -c "^ci: add a weekly canary run against the newest Pi and companions$" <<<"$out" # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>test -z "$(git status --porcelain -- .github/workflows/canary-pi.yml scripts/install-test-peers.mjs)"</automated>
  </verify>
  <acceptance_criteria>
    - The structure check prints `canary-pi.yml structure ok`. At planning time it failed, because the file did not exist; on the unchanged draft it fails on `name` and `prPaths`.
    - The workflow carries the inline zizmor ignore [HEAD=error:2 EXPECT>=1 @fc12caca], and `npm run lint:workflows` and the pre-commit run on the two files exit 0.
    - An unknown argument fails with the message of the installer [HEAD=1 EXPECT>=1 @fc12caca GUARD MUTATION: remove the argument check at the top of main()], and the tracked suite-versions file shows no change.
    - When the installer's hash differed from the planning-time hash, or the file was edited, the SUMMARY records the `--latest` round trip with the three versions and the clean status.
    - The commit `ci: add a weekly canary run against the newest Pi and companions` exists [HEAD=0 EXPECT>=1 @fc12caca] and holds the workflow [HEAD=absent EXPECT==present @fc12caca] and the `--latest` mode [HEAD=0 EXPECT>=1 @fc12caca]; its hook ran `npm run check:commit` and passed; the SUMMARY records that result.
    - After the commit the two files show no change.
  </acceptance_criteria>
  <done>The Pi canary exists as one workflow that installs the newest Pi packages and the newest companions through the committed `--latest` mode and runs five legs; every check that can run outside GitHub passes on it; the commit is made with a passing hook.</done>
</task>

<task type="auto">
  <name>Task 2: Rename the marketplace canary: the workflow, its npm script, and its classifier</name>
  <files>.github/workflows/e2e-nightly.yml, .github/workflows/canary-marketplace.yml, package.json, test/e2e/nightly-classification.ts, test/e2e/canary-marketplace-classification.ts, test/e2e/nightly-classification.test.ts, test/e2e/canary-marketplace-classification.test.ts, test/e2e/upstream-marketplace.ts</files>
  <read_first>.github/workflows/e2e-nightly.yml; .github/workflows/ci.yml, the `e2e-tests` job; package.json lines 112-117; test/e2e/nightly-classification.ts; test/e2e/nightly-classification.test.ts; test/e2e/upstream-marketplace.ts lines 1-5; .agents/skills/typescript-style/SKILL.md; .agents/skills/local-verification/rules/commands.md.</read_first>
  <action>
1. Rename three files with `git mv`, so each keeps its history: `.github/workflows/e2e-nightly.yml` to `.github/workflows/canary-marketplace.yml`, `test/e2e/nightly-classification.ts` to `test/e2e/canary-marketplace-classification.ts`, and `test/e2e/nightly-classification.test.ts` to `test/e2e/canary-marketplace-classification.test.ts`.

2. The workflow (scope change 1). In `.github/workflows/canary-marketplace.yml`:
   - Replace the `name:` line with Y4, so the display name is `Canary (Claude marketplace)` and the header says what the run floats and what it keeps fixed. One empty line follows the header, then `on:`.
   - Make the job id `canary`, and make the job's `name:` read `newest Claude marketplace, e2e (Node 24)`.
   - Make the name of the last step read `Run the e2e tests against the marketplace's main branch`, and make its command `npm run test:e2e:canary-marketplace`.
   - Change nothing else. The cron `17 6 * * *`, the manual dispatch, the permissions, the concurrency group, the runner, the timeout, and the first five steps stay as they are.
   When the planning-time rendering of Context exists, compare your file with it using `cmp`, and treat a difference as in Task 1.

3. The npm script (scope change 2). In package.json, rename the script key `test:e2e:nightly` to `test:e2e:canary-marketplace`, in place. Its command does not change, and no other line of package.json changes. Edit the key by hand: an `npm pkg` command would move the key.

4. The classifier (scope change 2). In `test/e2e/canary-marketplace-classification.ts`, replace the file comment with C1, rename the type to `CanaryClassification` in both places, and rename the function to `classifyCanaryFailure`. The body does not change. In `test/e2e/canary-marketplace-classification.test.ts`, import `classifyCanaryFailure` from `./canary-marketplace-classification.ts`, call it in the three tests, and make each title start with `marketplace canary classifier` where it started with the old word. The three inputs and the three expected values do not change.

5. The e2e support comment. On line 4 of `test/e2e/upstream-marketplace.ts`, inside the file comment, replace the two words `nightly run` with `marketplace canary`. The line then starts with ` * marketplace canary),`. Nothing else in that file changes.

6. Checks before the commit. Run the structure check of the verify block: it reads the display name, the triggers, the cron, the permissions, the job, the first five steps against the e2e job of ci.yml, the last step, and the two e2e script keys of package.json. Run the renamed test with the owner-test command of the verify block. Stage the five files by name. Run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files .github/workflows/canary-marketplace.yml package.json test/e2e/canary-marketplace-classification.ts test/e2e/canary-marketplace-classification.test.ts test/e2e/upstream-marketplace.ts`. Prettier joins the first assertion of the test onto one line: that is expected. Stage what the fixers change and repeat until clean.

7. Commit. `git diff --cached --name-status` must name these eight paths and no other: the three old paths, the three new paths, package.json, and test/e2e/upstream-marketplace.ts. Git shows a renamed file as one renamed entry, or as one removed path and one added path: both are correct. Title: `ci: rename the nightly e2e run to the marketplace canary`. Body, in lines of at most 80 characters: the old name said when the job runs and not what it guards; with two scheduled jobs, each name says which upstream it floats; the workflow, its npm script, and its classifier now share one name; the schedule, the steps, and the command do not change. Name no GSD id. End with the two trailer lines. This commit stages package.json and files under test/ that are not tests, so the hook measures every source-test pair and can take several minutes: start the commit in the background once and wait for its completion notice. Record the hook result. A failed hook means that no commit happened: fix, stage again, and commit again.

8. After the commit, `git status --short -- .github/workflows package.json test/e2e` prints nothing.
  </action>
  <verify>
    <automated>node -e 'const{parse}=require("yaml");const{readFileSync}=require("node:fs");const read=(f)=>parse(readFileSync(f,"utf8"));const w=read(".github/workflows/canary-marketplace.yml");const job=w.jobs.canary||{};const steps=job.steps||[];const pinned=read(".github/workflows/ci.yml").jobs["e2e-tests"].steps;const scripts=JSON.parse(readFileSync("package.json","utf8")).scripts;const checks={name:w.name==="Canary (Claude marketplace)",triggers:Object.keys(w.on).sort().join()==="schedule,workflow_dispatch",cron:w.on.schedule.length===1&&w.on.schedule[0].cron==="17 6 * * *",permissions:JSON.stringify(w.permissions)===JSON.stringify({contents:"read"}),oneJob:Object.keys(w.jobs).join()==="canary",jobName:job.name==="newest Claude marketplace, e2e (Node 24)",timeout:job["timeout-minutes"]===20,setupSteps:steps.length===6&&pinned.length===6&&JSON.stringify(steps.slice(0,5))===JSON.stringify(pinned.slice(0,5)),lastStep:steps.length===6&&steps[5].run==="npm run test:e2e:canary-marketplace"&&/^Run the e2e tests against the marketplace.s main branch$/.test(steps[5].name),script:scripts["test:e2e:canary-marketplace"]===scripts["test:e2e"].replace("PI_CM_E2E_REF=pinned","PI_CM_E2E_REF=main"),e2eScripts:Object.keys(scripts).filter((k)=>k.startsWith("test:e2e")).join()==="test:e2e,test:e2e:canary-marketplace"};const bad=Object.keys(checks).filter((k)=>!checks[k]);if(bad.length){console.error("marketplace canary fails: "+bad.join(", "));process.exit(1)}console.log("marketplace canary structure ok")'</automated>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/e2e/canary-marketplace-classification.test.ts</automated>
    <automated>grep -c "^export function classifyCanaryFailure(args: {$" test/e2e/canary-marketplace-classification.ts # [HEAD=error:2 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^test(.marketplace canary classifier treats " test/e2e/canary-marketplace-classification.test.ts # [HEAD=error:2 EXPECT>=3 @fc12caca]</automated>
    <automated>grep -c "^ \* marketplace canary), added as a path source" test/e2e/upstream-marketplace.ts # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>npm run lint:workflows</automated>
    <automated>SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files .github/workflows/canary-marketplace.yml package.json test/e2e/canary-marketplace-classification.ts test/e2e/canary-marketplace-classification.test.ts test/e2e/upstream-marketplace.ts</automated>
    <automated>out=$(git ls-tree -r --name-only HEAD -- .github/workflows test/e2e) && grep -c -E "^(\.github/workflows/canary-marketplace\.yml|test/e2e/canary-marketplace-classification\.ts|test/e2e/canary-marketplace-classification\.test\.ts)$" <<<"$out" # [HEAD=0 EXPECT>=3 @fc12caca]</automated>
    <automated>out=$(git ls-files -- . ':(exclude).planning/milestones' ':(exclude).planning/quick') && ! grep -q -i "nightly" <<<"$out" # [HEAD=present EXPECT==absent @fc12caca]</automated>
    <automated>out=$(git log -5 --format=%s) && grep -c "^ci: rename the nightly e2e run to the marketplace canary$" <<<"$out" # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>test -z "$(git status --porcelain -- .github/workflows package.json test/e2e)"</automated>
  </verify>
  <acceptance_criteria>
    - The structure check prints `marketplace canary structure ok`. On the unchanged workflow and package.json it fails on eight of its eleven checks.
    - The renamed test runs three tests and all pass; the module exports `classifyCanaryFailure` [HEAD=error:2 EXPECT>=1 @fc12caca]; the three titles start with `marketplace canary classifier` [HEAD=error:2 EXPECT>=3 @fc12caca]; the e2e support comment names the marketplace canary [HEAD=0 EXPECT>=1 @fc12caca].
    - `npm run lint:workflows` and the pre-commit run on the five files exit 0.
    - HEAD holds the three new paths [HEAD=0 EXPECT>=3 @fc12caca], and no tracked path outside the two dated folders holds the old word [HEAD=present EXPECT==absent @fc12caca].
    - The commit `ci: rename the nightly e2e run to the marketplace canary` exists [HEAD=0 EXPECT>=1 @fc12caca]. Its hook ran `npm run check:commit`, which holds `npm run check:static` (the type check, ESLint, fallow, and Prettier on the renamed module) and every source-test pair, and it passed. The SUMMARY records that result.
    - After the commit, the workflows, package.json, and test/e2e show no change.
  </acceptance_criteria>
  <done>The daily e2e workflow, its npm script, and its classifier carry the marketplace canary name; the schedule, the steps, the command, and the classifier's behavior are unchanged; the renamed test passes; the commit is made with a passing hook.</done>
</task>

<task type="auto">
  <name>Task 3: Bring the records up to date, run the full gate, and write the SUMMARY</name>
  <files>.planning/codebase/STACK.md, .planning/codebase/INTEGRATIONS.md, .agents/skills/local-verification/SKILL.md, .agents/skills/analyze-dependency-releases/SKILL.md, docs/competitive-analysis/pi-code.md, docs/competitive-analysis/pi-code-areas.md, docs/competitive-analysis/README.md, .planning/quick/261213-ttc-add-a-weekly-pi-canary-workflow-that-tes/261213-ttc-SUMMARY.md</files>
  <read_first>.planning/codebase/STACK.md lines 38-42, 73-81, and 110-118; .planning/codebase/INTEGRATIONS.md lines 53-57; .agents/skills/local-verification/SKILL.md lines 8-16; .agents/skills/analyze-dependency-releases/SKILL.md lines 27-31; docs/competitive-analysis/pi-code.md lines 1-14, 76-98, 144-150, 168-174, and 200-206; docs/competitive-analysis/pi-code-areas.md lines 354-377; docs/competitive-analysis/README.md lines 70-75; .agents/skills/simple-english/SKILL.md; .agents/skills/local-verification/rules/gates.md.</read_first>
  <action>
Change only the lines named here. Take every new text from Context, as written. Do not rewrite anything else in these files, and do not bump a date line.

1. `.planning/codebase/STACK.md`. In the list "CI Workflows", replace the bullet of the daily e2e workflow with the two lines S1 and S2. Then replace the three other mentions of the old script name with `test:e2e:canary-marketplace`: one in the `node:test` bullet under Testing, one in the `PI_CM_E2E_REF` bullet, and one in the `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` bullet. Leave the companion bullets and the rest of the Testing bullet: they still describe the floor install.

2. `.planning/codebase/INTEGRATIONS.md`. In the bullet "GitHub Actions workflows", replace the part of the list from `sonarcloud.yml` to `publish.yml` with I1.

3. `.agents/skills/local-verification/SKILL.md`. Replace the bullet about the nightly e2e run with the two bullets L1 and L2, in that order.

4. `.agents/skills/analyze-dependency-releases/SKILL.md`. In the paragraph that starts with "The range of each package", replace the last sentence, the one about what CI tests, with A1. The rest of the paragraph does not change.

5. `docs/competitive-analysis/pi-code.md` (PC-21). Three places:
   - In the list under "What pi-code does that we do not", delete the item about a weekly CI run against the newest Pi. The item about the outside-scope link takes its number; mdformat renumbers it.
   - In the PC-21 row of the candidates table, the cell "What blocks it" becomes P1. Keep the cell padded to the width of its column, which holds it.
   - In the note that starts with the bold words "PC-21, a Pi canary.", keep the first sentence and replace the second sentence with P2.

6. `docs/competitive-analysis/pi-code-areas.md`, section 17. In the row "CI workflows", the cell "This project" becomes R1. In the row "Test against a new Pi", the cell "This project" becomes R2. The last line of the section becomes R3. Leave the pi-code column and the Notes list: pi-code's workflow keeps its own name there. The two new cells are wider than the column, so the mdformat hook pads every line of the table again.

7. `docs/competitive-analysis/README.md`. Under the heading for pi-code, the sentence that gives the size of the full list says 16 items, because step 5 removed one.

8. Word sweep (scope change 2). Run the sweep of the verify block. It must leave one line, the unrelated version string of the dependency-tag-probe test. When it lists another line in a file of Tasks 2 or 3, fix that line in the same vocabulary. When it lists a line in a file that this plan does not name, stop and report it in the SUMMARY: do not edit that file. The three dated records of Context keep the word and are outside the sweep.

9. Checks and commit. Stage the seven files by name and run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files` with the seven paths. mdformat changes the areas table and the list number: stage the result and run again until clean. Read `git diff --cached -- docs/competitive-analysis/pi-code-areas.md`: outside the two rows and the candidates line, only spacing and the dashes of the separator row change. Commit with the title `docs: record the two canary workflows`. Body, in lines of at most 80 characters: the stack notes, the integration notes, and two skills name both canaries and the renamed script; the pi-code comparison marks its canary item as done. Name no GSD id. End with the two trailer lines. None of the seven files is a build input, so the hook runs no npm check.

10. Full gate (AGENTS.md "Build verification"). On the final commit, run `npm run check` in the background once, with its output in a log in your scratchpad, and wait for its completion notice. The 2,400-second limit is a limit, not a pass. It must exit 0. Record the command, the exit status, the commit, the Node version, the scope (the whole tree of this checkout), and the log path. When it fails, find the cause, fix it in a new commit, and run it again. Never skip, weaken, quarantine, or delete a test.

11. SUMMARY. Write `.planning/quick/261213-ttc-add-a-weekly-pi-canary-workflow-that-tes/261213-ttc-SUMMARY.md` from the summary template, with `status: complete` in its frontmatter. Include: the three commits with their hook results; the installer's hash check and the round trip, if it ran; every difference from the two planning-time renderings; the word sweep's output; the `npm run check` record; and a `## Threat Flags` section. Do not commit the SUMMARY, this PLAN.md, or STATE.md.
  </action>
  <verify>
    <automated>grep -c "^- .canary-marketplace\.yml. - a daily .schedule." .planning/codebase/STACK.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^- .canary-pi\.yml. - a weekly .schedule." .planning/codebase/STACK.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "test:e2e:canary-marketplace" .planning/codebase/STACK.md # [HEAD=0 EXPECT>=4 @fc12caca]</automated>
    <automated>grep -c "sonarcloud\.yml., .canary-marketplace\.yml., .canary-pi\.yml., .publish\.yml" .planning/codebase/INTEGRATIONS.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^- The marketplace canary (.canary-marketplace\.yml.)" .agents/skills/local-verification/SKILL.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^- The Pi canary (.canary-pi\.yml.)" .agents/skills/local-verification/SKILL.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "The weekly Pi canary (.\.github/workflows/canary-pi\.yml.)" .agents/skills/analyze-dependency-releases/SKILL.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^16\. The items in \[Outside our scope\]" docs/competitive-analysis/pi-code.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^| PC-21 .*| Nothing\. Done in .\.github/workflows/canary-pi\.yml. " docs/competitive-analysis/pi-code.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^\*\*PC-21, a Pi canary\.\*\* .*Done after this analysis: .\.github/workflows/canary-pi\.yml. runs each Monday" docs/competitive-analysis/pi-code.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "sonarcloud., .canary-marketplace., .canary-pi., .publish. |$" docs/competitive-analysis/pi-code-areas.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "| A weekly job tests the newest Pi and the newest companions " docs/competitive-analysis/pi-code-areas.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "^Candidates: none open\. PC-21 is done\.$" docs/competitive-analysis/pi-code-areas.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>grep -c "The full list of 16 items" docs/competitive-analysis/README.md # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files .planning/codebase/STACK.md .planning/codebase/INTEGRATIONS.md .agents/skills/local-verification/SKILL.md .agents/skills/analyze-dependency-releases/SKILL.md docs/competitive-analysis/pi-code.md docs/competitive-analysis/pi-code-areas.md docs/competitive-analysis/README.md</automated>
    <automated>out=$(git grep -n -i -I nightly -- . ':(exclude).planning/milestones' ':(exclude).planning/quick' ':(exclude).planning/RETROSPECTIVE.md' ':(exclude).planning/research/ARCHITECTURE.md' ':(exclude).planning/spikes/014-fallow-complexity-health/health.json') && ! grep -q -v "^test/orchestrators/plugin/dependency-tag-probe\.test\.ts:139:" <<<"$out" # [HEAD=present EXPECT==absent @fc12caca]</automated>
    <automated>out=$(git log -5 --format=%s) && grep -c "^docs: record the two canary workflows$" <<<"$out" # [HEAD=0 EXPECT>=1 @fc12caca]</automated>
    <automated>test -z "$(git status --porcelain -- .planning/codebase .agents/skills docs/competitive-analysis)"</automated>
    <automated>npm run check</automated>
    <automated>grep -c "^## Threat Flags$" .planning/quick/261213-ttc-add-a-weekly-pi-canary-workflow-that-tes/261213-ttc-SUMMARY.md # [HEAD=error:2 EXPECT>=1 @fc12caca]</automated>
  </verify>
  <acceptance_criteria>
    - STACK.md lists `canary-marketplace.yml` with a daily schedule [HEAD=0 EXPECT>=1 @fc12caca] and `canary-pi.yml` with a weekly one [HEAD=0 EXPECT>=1 @fc12caca], and it names the renamed script on four lines [HEAD=0 EXPECT>=4 @fc12caca]. INTEGRATIONS.md lists both workflow files [HEAD=0 EXPECT>=1 @fc12caca].
    - The local-verification skill holds the marketplace canary bullet [HEAD=0 EXPECT>=1 @fc12caca] and the Pi canary bullet [HEAD=0 EXPECT>=1 @fc12caca], and the analyze-dependency-releases skill names the weekly Pi canary [HEAD=0 EXPECT>=1 @fc12caca].
    - pi-code.md ends its list at item 16 [HEAD=0 EXPECT>=1 @fc12caca], marks the PC-21 row as done [HEAD=0 EXPECT>=1 @fc12caca], and says so in the PC-21 note [HEAD=0 EXPECT>=1 @fc12caca]. README.md gives 16 items [HEAD=0 EXPECT>=1 @fc12caca].
    - pi-code-areas.md lists both canaries in the row "CI workflows" [HEAD=0 EXPECT>=1 @fc12caca], names the weekly job in the row "Test against a new Pi" [HEAD=0 EXPECT>=1 @fc12caca], and closes section 17 with the new candidates line [HEAD=0 EXPECT>=1 @fc12caca]. Outside those three lines its diff changes only table spacing.
    - The pre-commit run on the seven files exits 0, and the commit `docs: record the two canary workflows` exists [HEAD=0 EXPECT>=1 @fc12caca].
    - The word sweep leaves only line 139 of the dependency-tag-probe test [HEAD=present EXPECT==absent @fc12caca]. At planning time it listed ten files.
    - `npm run check` exits 0 on the final commit, recorded with its command, exit status, commit, Node version, scope, and log path. No test was skipped, weakened, quarantined, or deleted.
    - The SUMMARY exists with `status: complete` and a `## Threat Flags` section [HEAD=error:2 EXPECT>=1 @fc12caca], and neither it nor this PLAN.md is committed.
  </acceptance_criteria>
  <done>Every record names the two canaries by their new names and says that the Pi canary exists; the old word is gone from the live tree, except the unrelated version string and the dated records; the full gate passes on the final commit; the SUMMARY is written.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| npm registry to the canary job | The job installs the newest Pi packages and the newest companions with no lockfile entry, and their code runs in the suites. |
| npm registry to the suite-versions file | `--latest` writes registry answers into a tracked file that three readers use as install versions. |
| Workflow definition to the schedule | A rename can drop a trigger, a step, or the script that a step runs, and nothing reports a job that no longer runs. |
| Records and skills to readers and agents | People and agents decide what CI covers from STACK.md, the skills, and the comparison documents. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261213-ttc-01 | Elevation of privilege | Newest, unreviewed Pi and companion releases that run inside the canary job | medium | mitigate | The workflow holds `permissions: contents: read`, names no secret, checks out with `persist-credentials: false`, installs with `--ignore-scripts` on every install line, and uses `pull_request`, never `pull_request_target`. Matrix values reach the shell through `env` only. publish.yml does not call it. The structure check of Task 1 asserts the permissions, the triggers, and that the file names no secret; zizmor and `npm run lint:workflows` run on it. |
| T-261213-ttc-02 | Tampering | The tracked suite-versions file after a local `--latest` run | low | mitigate | The installer's header says to restore the file. test/architecture/peer-floor.test.ts pins the committed content and runs in every `npm run check:commit` that stages a build input. Task 1 asserts that the file shows no change before and after its commit. |
| T-261213-ttc-03 | Tampering | Registry answers that `--latest` turns into install versions | low | mitigate | Existing code, which this plan does not change: `readSuiteVersions` refuses a version outside the declared peer range, `runNpm` passes an argument array with no shell, and `assertRegistryIntegrity` requires a registry sha512 for every installed package. |
| T-261213-ttc-04 | Denial of service | The marketplace drift signal lost in the rename: a trigger, a step, or the script dropped | medium | mitigate | The structure check of Task 2 asserts the display name, both triggers, the cron, the permissions, the one job, the first five steps against the e2e job of ci.yml, the last step's command, and that the renamed script equals the pinned script with `PI_CM_E2E_REF=main`. yamllint, yamlfmt, zizmor, and the install-script rule run on the file. The handoff asks the orchestrator to dispatch the workflow once after the merge. |
| T-261213-ttc-05 | Denial of service | A Pi canary that is red for a reason that is no break, so a real break is not seen | medium | accept | Known at planning time: seven `@builtin-only` rows pin the locked Pi version, so one leg fails while the newest Pi is ahead of the lockfile. Changing feature files is outside this plan and is a user decision. The handoff states the facts and three options, and no truth of this plan claims a green leg. |
| T-261213-ttc-06 | Spoofing | Records that state what the canaries cover and what they gate | low | mitigate | Task 3 writes fixed texts that were checked against the two workflows. Each says that a red run gates no pull request and no release, and the comparison says that our canary does not run the whole gate. |
| T-261213-ttc-SC | Tampering | npm installs: the newest three Pi packages and the newest three companions in the canary job, and the optional-peer cache on this machine | high | mitigate | No new package name: package.json already declares all six (audit table in Context, each VERIFIED). The names are literals in the workflow and in `peerNames`. Every install line carries `--ignore-scripts`, which `npm run lint:workflows` enforces per line. The executor installs nothing new; the conditional round trip of Task 1 installs the same three companions and is undone. No package is `[ASSUMED]` or `[SUS]`, so no blocking checkpoint is needed. |
</threat_model>

<verification>
- Task 1: the structure check of canary-pi.yml (triggers, cron, path filter, permissions, five legs, shard parity with ci.yml, the two install lines, no secret), the zizmor ignore, `npm run lint:workflows`, the pre-commit run on the two files, the installer's argument contract, the unchanged suite-versions file, and the commit with its hook result.
- Task 2: the structure check of canary-marketplace.yml and of the two e2e scripts, the renamed test (`node --test` through the owner-test command), the three renamed paths in HEAD, no tracked path with the old word, the pre-commit run on the five files, and the commit, whose hook runs `npm run check:commit` with every source-test pair.
- Task 3: the fourteen record gates, the pre-commit run on the seven files, the word sweep that leaves one line, `npm run check` with exit 0 on the final commit, and the SUMMARY with `## Threat Flags`.
- `npm run check:static` passes: it runs inside the commit hooks of Tasks 1 and 2 and inside the `npm run check` of Task 3, so the type check, ESLint, fallow, and Prettier all see the renamed module.
- The `--latest` round trip was done once by the orchestrator at planning time. Task 1 repeats it only when the installer differs from the tested blob or is edited.
- Commit messages follow the committing skill, name no GSD milestone, phase, plan, or quick id, and end with the two trailer lines.
</verification>

<success_criteria>
- `.github/workflows/canary-pi.yml` exists, passes every lint that runs on a workflow, and encodes the settled design: three triggers, a read-only token, one job, five legs, the newest Pi, the newest companions.
- `scripts/install-test-peers.mjs --latest` is committed as the orchestrator tested it, and the committed suite-versions file is unchanged.
- The daily e2e workflow, its npm script, and its classifier are named `canary-marketplace`, and what they do is unchanged.
- No live file path or live text holds the old word, apart from the unrelated version string and the dated records.
- STACK.md, INTEGRATIONS.md, two skills, and the pi-code comparison describe both canaries truthfully, and PC-21 is marked done.
- Three commits with passing hooks, and `npm run check` with exit 0 on the last one.
</success_criteria>

<parent_handoff>
The executor makes three commits: `ci: add a weekly canary run against the newest Pi and companions`, `ci: rename the nightly e2e run to the marketplace canary`, and `docs: record the two canary workflows`. It adds a `style` commit only if a hook leaves a formatting change, and a fix commit only if the full gate fails. It edits neither STATE.md nor CHANGELOG.md, and it leaves this PLAN.md and the SUMMARY uncommitted for the orchestrator. It runs in this checkout, so its `npm run check` of Task 3 is the AGENTS.md "Build verification" gate of this quick task.

A decision for the user before the pull request opens. The leg `behavioral builtin` of the Pi canary fails on its first run, and on every run while the newest Pi is ahead of the lockfile. Seven `@builtin-only` rows compare the literal `"clientInfo":{"name":"pi","version":"1.9.1"}`: features/mcp-server/configuration.feature line 655, invocation.feature lines 59 and 218, lifecycle.feature line 175, listing.feature lines 71 and 339, and project-scope.feature line 61. Pi 1.9.1 builds its MCP client with its own version constant, and the newest Pi is 1.10.0. The pull request runs the canary, because it changes the two paths of the path filter. The options: (A) the rows take the installed Pi version through a harness token, which touches features/ and needs a decision that no source artifact holds; (B) ship as designed and decide later, with one leg red each week for a reason that is no break; (C) leave those scenarios out of the canary. This plan implements none of them.

Choices that the orchestrator or the user may want to confirm:
- The word sweep cannot return only the dependency-tag-probe line. Three tracked dated records keep the word: .planning/RETROSPECTIVE.md line 699 ("red nightly", plain prose), .planning/research/ARCHITECTURE.md line 200 (the research record of the system-git milestone), and .planning/spikes/014-fallow-complexity-health/health.json line 25156 (captured fallow output with an old path). The plan treats them like the two excluded folders and excludes them by exact path. The two prose lines can be reworded on request; the captured output cannot be changed truthfully.
- The draft's header said that the canary runs "the suites that load Pi". The unit suite also loads Pi (`platform/pi-api.ts` and `edge/browser/plugin-browser.ts` import values from the Pi packages), so the header now names the suites instead. A sixth leg with `npm run test:modules` is possible and is not planned.
- canary-pi.yml copies the three behavioral shards of ci.yml, and test/architecture/behavioral-shard-coverage.test.ts guards ci.yml only. The plan adds one comment in canary-pi.yml that says to change the two together. It does not edit ci.yml and adds no guard test.
- Item 16 of the list "What pi-code does that we do not" is removed, so the last item is renumbered and docs/competitive-analysis/README.md says 16 items. The other way is to keep the item with a note.
- Two skill files change by one fact each: the local-verification skill lists both canaries among the check moments, and the analyze-dependency-releases skill no longer says that no CI run tests the latest release.
- In section 17 of pi-code-areas.md the mdformat hook pads all 14 lines of the table again, because the two new cells are wider than the column. Only spacing changes outside the two rows.
- `PI_CM_E2E_REF` keeps its name, and so does pi-code's own workflow name in the comparison.

For the pull request and after the merge:
- The pull request changes build inputs (.github/workflows, scripts, package.json, test), so the whole of ci.yml runs, and the Lint workflow runs pre-commit on every file.
- The first real run of canary-pi.yml is the pull request's own run. Nothing in this plan ran its legs against the newest Pi.
- A scheduled workflow runs from the default branch only, so both schedules start after the merge. Dispatch each workflow once by hand then, and confirm that the Actions list shows `Canary (Pi and companions)` and `Canary (Claude marketplace)`. GitHub lists the renamed workflow as a new one.
- CHANGELOG.md, the version bump offer, the push, and the pull request are the orchestrator's.
</parent_handoff>

<output>
Create `.planning/quick/261213-ttc-add-a-weekly-pi-canary-workflow-that-tes/261213-ttc-SUMMARY.md` when done. It must include a `## Threat Flags` section (AGENTS.md).
</output>
