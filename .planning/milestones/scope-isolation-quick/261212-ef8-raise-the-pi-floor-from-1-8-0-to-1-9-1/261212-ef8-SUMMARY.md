---
phase: quick-261212-ef8
plan: 01
subsystem: dependencies
status: complete
tags: [pi-floor, dependencies, mcp, docs, cucumber-harness]
requires: []
provides:
  - Pi 1.9.1 peer floor (>=1.9.1), dev pins ^1.9.1 and pi-ai 1.9.1
  - e2e floor fixture at Pi 1.9.1
  - held-back MCP tool rule in docs/mcp-compatibility.md
  - amended D-PFL-01, closed BACKLOG FLOOR-01
affects: [package.json, package-lock.json, features/lib/pi-tui.ts, docs, .planning/PROJECT.md]
tech-stack:
  added: []
  patterns:
    - terminal harness seeds radiusIntroShown in the sandbox's user settings before Pi starts
key-files:
  created: []
  modified:
    - package.json
    - package-lock.json
    - test/architecture/peer-floor.test.ts
    - test/e2e/pi-peer-floor/package.json
    - test/e2e/pi-peer-floor/package-lock.json
    - test/e2e/pi-json-output.test.ts
    - features/mcp-server/configuration.feature
    - features/mcp-server/invocation.feature
    - features/mcp-server/lifecycle.feature
    - features/mcp-server/listing.feature
    - features/mcp-server/project-scope.feature
    - features/lib/pi-tui.ts
    - README.md
    - README.es.md
    - docs/mcp-compatibility.md
    - docs/workflows-compatibility.md
    - AGENTS.md
    - .planning/codebase/STACK.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - CHANGELOG.md
decisions:
  - "D-PFL-01 amended 2026-12-12: the Pi floor is 1.9.1 (peer >=1.9.1, dev ^1.9.1, pi-ai exactly 1.9.1); companion floors unchanged"
  - "The terminal cucumber harness marks Pi 1.9.1's one-time Pi-to-Radius intro as played (radiusIntroShown: true) before each terminal Pi starts"
metrics:
  duration: 48m
  started: 2026-12-12T15:47:00Z
  completed: 2026-12-12T16:35:00Z
  tasks: 3
  files: 21
actuals:
  tokens: 25657
  tasks: 3
  commits: 2
plan_head_before: 59ec68db1c2c4099e253c02f8011f117c874ded4
plan_head_after: 49f855bebc5930e31f98b19c2332a08f0a141787
requirements: [FLOOR-01, VER-01, NFR-11]
---

# Quick 261212-ef8 Plan 01: Raise the Pi floor from 1.8.0 to 1.9.1 Summary

The extension now requires Pi 1.9.1: peer `>=1.9.1`, dev `^1.9.1`, pi-ai exactly `1.9.1`, and the e2e floor fixture at 1.9.1. The full gate and the e2e suite pass on Pi 1.9.1. The terminal harness now marks Pi 1.9.1's one-time Radius intro as played, because the intro took the keyboard in every terminal scenario.

## Commits

| Task | Commit | Title | Hook |
| --- | --- | --- | --- |
| 1 | `9e16ba11` | build(deps): raise the Pi floor to 1.9.1 | passed: every pre-commit hook, `npm run check:commit` (all source-test pairs, because package.json was staged), gitlint |
| 2 | `49f855be` | docs: record the Pi 1.9.1 floor | passed: mdformat, markdownlint, gitlint; `check:commit` skipped (no build input) |
| 3 | none | (no drift fixes after Task 1) | -- |

`actuals.tokens` is chars/4 over `git diff 59ec68db..49f855be` (102,628 chars). Most of it is lockfile churn, so it is not comparable with the 70,000 estimate.

## Task 1: package legitimacy (T-261212-ef8-SC)

`npm view @earendil-works/<name>@1.9.1 name version repository.url maintainers dist.integrity scripts dist.attestations --json`, run before any install:

| Package | Version | Repository | Maintainers | Integrity | Provenance | Install scripts |
| --- | --- | --- | --- | --- | --- | --- |
| pi-agent-core | 1.9.1 | git+https://github.com/earendil-works/pi.git | mitsuhiko, badlogic, rwachtler | `sha512-CYdxI3X4...8p6Bw==` | SLSA v1 | none |
| pi-ai | 1.9.1 | same | same | `sha512-FggSmghK...pkLdQ==` (matches plan) | SLSA v1 | none |
| pi-codemode | 1.9.1 | same | same | `sha512-hl5xmJAu...W3Fg8w==` | SLSA v1 | none |
| pi-coding-agent | 1.9.1 | same | same | `sha512-IAzHs+gT...kmLw==` (matches plan) | SLSA v1 | none |
| pi-mcp | 1.9.1 | same | same | `sha512-Qn0CeWLM...r9/Kw==` | SLSA v1 | none |
| pi-schema | 1.9.1 | same | same | `sha512-ytlBmE+J...0upiTpzCg==` | SLSA v1 | none |
| pi-telemetry | 1.9.1 | same | same | `sha512-9uywDQ+U...Bso2ne7g==` | SLSA v1 | none |
| pi-tui | 1.9.1 | same | same | `sha512-PPIjHWi/...wes2q/iA==` (matches plan) | SLSA v1 | none |

Every check passed. Each install used `--ignore-scripts`.

## Task 1: red evidence

With only `test/architecture/peer-floor.test.ts` changed (6 lines name 1.9.1) and package.json unchanged, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/peer-floor.test.ts` exited 1. Exactly the two floor tests failed:

- ✖ package.json peerDependencies pins the pi-coding-agent floor at >=1.9.1 (FLOOR-01, VER-01, D-PFL-01)
- ✖ devDependencies pins pi-coding-agent and pi-tui at ^1.9.1 and pi-ai at exactly 1.9.1 (VER-01, D-PFL-01)

The other 9 tests passed. After the npm commands, all 11 passed.

## Task 1: lock deltas

Root `package-lock.json`: exactly the expected delta. The eight entries `node_modules/@earendil-works/{pi-agent-core,pi-ai,pi-codemode,pi-coding-agent,pi-mcp,pi-schema,pi-telemetry,pi-tui}` move from 1.8.0 to 1.9.1. The root entry reads peer `>=1.9.1` and dev `^1.9.1`, `^1.9.1`, `1.9.1`. Nothing was added or removed, and there was no metadata-only normalization.

`test/e2e/pi-peer-floor/package-lock.json`: exactly the expected 24 version changes, with nothing added or removed. The changes are the same eight `@earendil-works` entries plus @aws-sdk/core 3.981.4, credential-provider-env 3.972.88, credential-provider-http 3.972.91, credential-provider-ini 3.973.35, credential-provider-login 3.972.96, credential-provider-process 3.972.88, credential-provider-sso 3.973.32 (nested token-providers 3.1188.0), credential-provider-web-identity 3.972.94, middleware-websocket 3.972.70, nested-clients 3.998.7, xml-builder 3.972.45, @babel/runtime 7.29.19, @smithy/core 3.42.1, @types/node 26.6.12, and ws 8.23.2.

## Task 1: verification

| Check | Result |
| --- | --- |
| floor test | exit 0, 11/11 |
| root lock gate / fixture lock gate | 0 / 0 |
| installed-version gate | `pi-coding-agent@1.9.1 pi-ai@1.9.1 pi-tui@1.9.1 nested=0` (prints 1) |
| catalog probe | `1.9.1 4` |
| grep gates | peer-floor 6, e2e `"1.9.1");` 2, `clientInfo` 1.9.1 7, `clientInfo` 1.8.0 0 |
| `npm run typecheck` | exit 0 (also rerun after the harness fix) |
| e2e floor proof (`npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts` then `test/e2e/pi-json-output.test.ts`) | exit 0; 4 cases on the installed runtime and 4 on the floor fixture, all on Pi 1.9.1 |
| `npm run test:integration` | exit 0 |
| `features/mcp-server`, builtin profile | first run: exit 1, 171/174 (see the drift fix). After the fix: exit 0, 174/174 scenarios, 2394/2394 steps |
| `features/mcp-server`, adapter profile | first run: exit 1, 200/201 (see the drift fix). After the fix: exit 0, 201/201 scenarios, 2849/2849 steps |
| `npx eslint --max-warnings 0 features/lib/pi-tui.ts` | exit 0 |

## Drift fixes

### Predicted: the seven built-in MCP `initialize` rows

Each row's `clientInfo` version is now `1.9.1`, and nothing else in the rows changed. Pi sends its own version there, and the rest of the request did not change in 1.9.1.

### Not predicted: Pi 1.9.1's Pi-to-Radius startup intro (harness setting)

- **Symptom:** four terminal scenarios timed out. Three ran under builtin (`builtin-reload.feature:8` "Reloaded keybindings timed out", `info-names.feature:41` "Pi TUI output did not settle", `builtin-status.feature:221` "plugin_demo_stub timed out") and one under adapter (`info-names.feature:62` "did not settle"). Each one also failed when run alone, so it was not load. The captured screen showed a braille animation that kept redrawing.
- **Cause, Pi 1.9.1 CHANGELOG, New Features:** "Shipped Radius memberships." On startup, `dist/modes/interactive/interactive-mode.js:911` plays the Pi-to-Radius intro once (`if (!this.settingsManager.getRadiusIntroShown() && this.playRadius())`) when the user settings lack `radiusIntroShown`. The setting schema says: "The Pi to Radius startup animation has played; remove to play it again." The intro plays only in fullscreen mode (`TuiAltScreen`). It runs as an overlay that "takes focus and mouse input" until it is dismissed (`easter-egg-3d.js`). With Radius not signed in, Enter starts `/login radius`. Every scenario empties the sandbox agent directory, so the intro played in every terminal Pi and swallowed the typed commands.
- **Fix:** `features/lib/pi-tui.ts` (`markRadiusIntroShown`, called in `PiTuiSession.start`) merges `radiusIntroShown: true` into `<sandbox agentDir>/settings.json` before the terminal Pi starts, and keeps every other key. Scenarios that write the agent settings do so before the terminal Pi starts, and the per-scenario `Before` hook empties the directory, so the seed does not leak between scenarios. No expectation changed, and no test was skipped, weakened, quarantined, or deleted.
- **Judgement call:** the CHANGELOG line names Radius but not the intro itself. I treated the intro as part of that change: it is a Pi behavior, not an extension defect, and the fix is a harness setting. The orchestrator may want to confirm this reading.
- **Proof:** the four scenarios pass alone, `features/mcp-server` passes in full under both profiles, and the full `npm run check` passes (both cucumber profiles over all features, every other terminal scenario included).

## Task 2

The edits used the plan's verbatim text. mdformat re-padded the two docs/mcp-compatibility.md tables (layout only). All 22 Task 2 gates hold:

- The residual grep lists exactly the 5 dated-fact files: the two eval files, BACKLOG.md, PROJECT.md, and STATE.md.
- README line 38 says 1.9.1 in both languages, and the two files have equal line counts.
- docs/workflows-compatibility.md: `Pi 1.9.1` 3 times, `>=1.9.1` once, old floor 0 times.
- docs/mcp-compatibility.md: `Pi 1.9.1` 4 times, old floor 0 times, "parameter name" on lines 91/95/254/287 (4), the input-schema.js citation 1, and `autoEnableCodemode` 1.
- The Pi API line in AGENTS.md and PROJECT.md: 1 each. STACK.md: 1.
- D-PFL-01 row: 1, with 3 upstream commits. The PROJECT.md footer: 1. FLOOR-01 is closed: 1.
- CHANGELOG line 5: 1, with no PR number. No existing CHANGELOG line changed (0 removed lines).

## Task 3: gate record

| Run | Command | Exit | Commit | Node | Installed-version gate | Counts | Log |
| --- | --- | --- | --- | --- | --- | --- | --- |
| full gate | `timeout 2400 npm run check` (background, 16:18:58Z to 16:33:19Z) | 0 | `49f855be` | v26.15.0 | `pi-coding-agent@1.9.1 pi-ai@1.9.1 pi-tui@1.9.1 nested=0` | check:static all passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features); cucumber adapter 2590/2590 scenarios (32918 steps), builtin 249/249 (3450 steps); direct coverage merged 402 records | `/tmp/claude-1000/s/429583678152/scratchpad/check.log` |
| e2e | `npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts && npm run test:e2e` | 0 / 0 | `49f855be` | v26.15.0 | same | the quiet reporter printed the 8 Pi-floor diagnostics (installed runtime and peer floor, both Pi 1.9.1) and no failure | `/tmp/claude-1000/s/429583678152/scratchpad/e2e.log` |

Task 1 logs are in the same scratchpad: `red.log`, `green.log`, `e2e-json.log`, `integration.log`, `cuc-builtin.log`, `cuc-adapter.log`, `rerun-*.log`, `rerun2-*.log`, `cuc-builtin2.log`, `cuc-adapter2.log`, `commit1c.log`.

## Deviations from Plan

### Auto-fixed issues

**1. [Rule 3 - Blocking] The terminal harness marks Pi 1.9.1's Radius intro as played**
- **Found during:** Task 1, step 7 (the `features/mcp-server` runs)
- **Issue:** Pi 1.9.1's one-time fullscreen intro overlay took the keyboard in every terminal scenario.
- **Fix:** `markRadiusIntroShown` in `features/lib/pi-tui.ts`. The plan allows this file under "any other file that an observed Pi-caused failure needs".
- **Files modified:** `features/lib/pi-tui.ts`
- **Commit:** `9e16ba11`

**2. [Rule 3 - Blocking] The commit-msg pass collided with `.git/index.lock`**
- **Found during:** the Task 1 commit
- **Issue:** two attempts passed every pre-commit-stage hook (including `npm run check:commit`), then failed at the start of the commit-msg pass. There, pre-commit stashes unstaged files with `git write-tree`, and another process held `.git/index.lock` (`fatal: Unable to create .../index.lock: File exists`). The lock was gone moments later. The likely source is the running codegraph file watchers, which react to the files that the first pass restores. No commit was made, and nothing was amended or skipped.
- **Fix:** I copied my own unstaged Task 2 edits to the scratchpad (`task2.diff`), ran `git checkout --` on those nine files only, committed with no unstaged files, then reapplied the diff with `git apply`. The result matched the saved diff byte for byte. No `git stash`, no `--no-verify`.
- **Commit:** `9e16ba11`

## Findings for the orchestrator

1. `## [Unreleased]` now holds two floor bullets: the earlier 1.8.0 one (#358) and the new 1.9.1 one. The maintainer can merge them at release. The new top line has no PR number yet.
2. The lock deltas match the planning-time deltas exactly. There is no unrelated lock change and no metadata-only normalization.
3. The Radius intro also affects `scripts/record-demos.sh`, which runs Pi in a fresh temporary agent directory (`mktemp`, line 169). On Pi 1.9.1, the first interactive Pi of a demo recording will play the intro and wait for input unless the script seeds `radiusIntroShown: true`. `scripts/pi.sh` uses a persistent `<prefix>/home` by default, so it plays the intro once. I left both scripts unchanged because they are outside this plan.
4. Doc follow-ups from the plan's parent handoff, unchanged here: docs/mcp-compatibility.md lines 96 and 781 ("Pi turns `codemode` on by itself only for a server with `codemode` exposure") stay true but do not name the held-back case. Line 106 does not say that `tool_search` skips a tool with a rejected parameter name under either implementation. I found no statement that the Pi 1.9.1 sources contradict.
5. Environment-only failures: none. Every failure seen was the Radius intro, and the fix removed all of them.
6. Pending maintainer steps (not done here): the version bump in package.json, sonar-project.properties, and package-lock.json, and the PR number on the CHANGELOG bullet.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The harness change writes only `<sandbox agentDir>/settings.json` inside the cucumber run's temporary sandbox.

## Self-Check: PASSED

- FOUND: package.json, package-lock.json, test/architecture/peer-floor.test.ts, test/e2e/pi-peer-floor/package.json, features/lib/pi-tui.ts, docs/mcp-compatibility.md, .planning/PROJECT.md, CHANGELOG.md
- FOUND: commit `9e16ba11` and commit `49f855be` are ancestors of HEAD
