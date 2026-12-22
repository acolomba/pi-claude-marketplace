---
phase: quick-261209-chk
plan: 01
subsystem: build
status: complete
tags: [deps, pi-floor, e2e, cucumber, docs]
requires: []
provides:
  - Pi 1.8.0 peer floor (>=1.8.0), dev pins ^1.8.0 and pi-ai 1.8.0, both locks
  - e2e startup proof of streamed startup entries on the installed runtime and the floor fixture
  - D-PFL-01 decision record
affects: [package.json, package-lock.json, test/e2e, features, docs, AGENTS.md, .planning/PROJECT.md]
tech-stack:
  added: []
  patterns:
    - json-mode driver takes a command's payloads from its first command-origin payload
key-files:
  created: []
  modified:
    - package.json
    - package-lock.json
    - test/architecture/peer-floor.test.ts
    - test/e2e/pi-peer-floor/package.json
    - test/e2e/pi-peer-floor/package-lock.json
    - test/e2e/pi-json-output.test.ts
    - test/e2e/json-output-runtime.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - features/lib/pi-json-mode.ts
    - features/lib/pi-commands.ts
    - features/lib/pi-rpc.ts
    - features/step_definitions/session.steps.ts
    - features/plugin/autoapply.feature
    - features/plugin/session-start-hooks.feature
    - features/mcp-server/configuration.feature
    - features/mcp-server/invocation.feature
    - features/mcp-server/lifecycle.feature
    - features/mcp-server/listing.feature
    - features/mcp-server/project-scope.feature
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
    - README.md
    - README.es.md
    - docs/json-output.md
    - docs/workflows-compatibility.md
    - docs/mcp-compatibility.md
    - AGENTS.md
    - .planning/codebase/STACK.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - CHANGELOG.md
decisions:
  - "D-PFL-01: Pi 1.8.0 is the floor (peer >=1.8.0, dev ^1.8.0, pi-ai exactly 1.8.0); supersedes the Pi floor of D-PG1-15, amends the NFR-11 floor; the --map-model table stands"
  - "The hermetic e2e json-output run sets a placeholder ANTHROPIC_API_KEY so Pi 1.6.0+ has a model and writes no login guidance to stderr; the empty-stderr assertion stays strict"
  - "The cucumber json-mode driver drops the streamed startup prefix: a command's payloads start at its first command-origin payload"
metrics:
  duration: 56m
  completed: 2026-12-09
actuals:
  tokens: 34134
  tasks: 3
  commits: 3
plan_head_before: ecc1cef239f1912fd7714b9745fc79b5b220bb19
plan_head_after: 3208d0751458771c6153b43e1e4f5f3a6645bde5
---

# Quick 261209-chk: Raise the Pi floor to 1.8.0 Summary

Pi peer floor raised to `>=1.8.0` (dev `^1.8.0`, pi-ai exactly `1.8.0`) with both locks refreshed by npm; the full `npm run check` and `npm run test:e2e` pass with Pi 1.8.0 installed, after three expectation changes and two harness changes, each traced to a Pi 1.6.0 CHANGELOG entry.

## Commits

| Task | Commit | Title | Hook |
| --- | --- | --- | --- |
| 1 | b6e0e790 | build(deps): raise the Pi floor to 1.8.0 | `npm run check:commit` Passed |
| 2 | 64bca5de | test: expect Pi 1.8.0 behavior in the harness and scenarios | `npm run check:commit` Passed |
| 3 | 3208d075 | docs: record the Pi 1.8.0 floor | `npm run check:commit` Passed |

## Gate record (the trial)

All runs on Node v26.14.0 in the main checkout, branch `features/pi-1-8-floor`. Installed-version gate at every gate: `pi-coding-agent@1.8.0 pi-ai@1.8.0 pi-tui@1.8.0 nested=0`. Logs under `/tmp/claude-1000/-home-acolomba-pi-claude-marketplace/618062a9-b3c6-4359-8020-7ea087fc868f/scratchpad/`.

| Command | Commit | Exit | Counts | Log |
| --- | --- | --- | --- | --- |
| `npm run check` | 3208d075 | **0** | cucumber adapter 2590/2590 scenarios, builtin 249/249; direct coverage merged (402 records) | `check.txt` |
| `npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts` then `npm run test:e2e` | 3208d075 | **0** (ci 0) | 0 failures | `e2e-final.txt` |
| `npm run test:e2e` (Task 2 step) | 64bca5de | 0 | 0 failures | `e2e-full.txt` |
| `npm run test:integration` (Task 1) | tree of b6e0e790 | 0 | quiet reporter prints no counts on a pass | `integ1.txt` |
| `npm run test:cucumber` (Task 2 first run) | b6e0e790 | 1 | adapter 2590 scenarios, 4 failed (builtin not reached) | `cuke1.txt` |
| builtin profile (Task 2 first run) | b6e0e790 + edits | 1 | 249 scenarios, 7 failed | `cuke-builtin.txt` |
| e2e json-output test, pre-edit | b6e0e790 tree | 1 | 8 of 8 failed | `e2e-pre.txt` |
| `--map-model` list scenario (adapter) | tree of b6e0e790 | 0 | 1 scenario, 14 steps | `mapmodel.txt` |
| `npm run typecheck` | tree of b6e0e790 | 0 | | `tc.txt` |

## Package legitimacy (T-261209-chk-SC)

`npm view <pkg>@<version> name version repository.url maintainers dist.integrity scripts --json`, run before any install (raw output: `legit.txt`):

| Package | Repository | Maintainers | Install-time scripts | Verdict |
| --- | --- | --- | --- | --- |
| @earendil-works/pi-agent-core, pi-ai, pi-codemode, pi-coding-agent, pi-mcp, pi-schema, pi-telemetry, pi-tui @1.8.0 | git+https://github.com/earendil-works/pi.git | mitsuhiko, badlogic, rwachtler | none | PASS |
| @google/genai@3.6.1 | googleapis/js-genai | | none (`prepare` only) | PASS |
| openai@7.59.0 | openai/openai-node | | none | PASS |
| cross-spawn@7.1.2 | moxystudio/node-cross-spawn | | none (`prepare` only) | PASS |
| undici@8.12.4 | nodejs/undici | | none (`prepare` only) | PASS |
| ws@8.23.1 | websockets/ws | | none | PASS |
| minimatch@11.0.9 | isaacs/minimatch | | none (`prepare` only) | PASS |
| @aws-sdk/credential-provider-node@3.972.82 | aws/aws-sdk-js-v3 | | none | PASS |

The full integrity values of pi-coding-agent, pi-ai, and pi-tui match the audit table exactly (3 of 3). Every install used `--ignore-scripts`.

## Lock deltas

Root `package-lock.json`: identical to the expected delta. Every `@earendil-works` entry moved to 1.8.0 (pi-tui from 1.5.2, the others from 1.5.1); the nested pi-tui 1.5.1 under pi-coding-agent was deleted; nested minimatch 11.0.3 -> 11.0.9; @google/genai 2.21.0 -> 3.6.1; cross-spawn 7.0.6 -> 7.1.2; openai 7.19.0 -> 7.59.0; undici 8.12.3 -> 8.12.4; ws 8.22.0 -> 8.23.1; added `node_modules/@earendil-works/pi-ai/node_modules/@aws-sdk/credential-provider-node` 3.972.82. Root peer mirror reads `>=1.8.0`. No change outside the expected delta.

Fixture `test/e2e/pi-peer-floor/package-lock.json`: 40 version changes (the eight `@earendil-works` packages to 1.8.0, the rest in-range re-resolutions, among them @aws-sdk/credential-provider-node 3.972.97 -> 3.972.82); @stablelib/base64 1.0.1 and fast-sha256 1.3.0 removed; nothing added; no new package name.

npm reported "8 vulnerabilities (1 low, 7 moderate)" after the install. Not triaged here; recorded as a note.

## Task 1 red evidence

With the floor test edited and package.json unchanged, `test/architecture/peer-floor.test.ts` failed exactly its two floor tests (`... pins the pi-coding-agent floor at >=1.8.0 ...`, `devDependencies pins ... ^1.8.0 and pi-ai at exactly 1.8.0 ...`); 9 others passed. After the npm commands: 11 of 11 pass.

## Changed expectations, each with the Pi change that moved it

1. **e2e floor fixture version** (`resolvePeerFloor`, manifest and runtime version `1.8.0`): the floor itself (D-PFL-01).
2. **e2e startup proof** (`assertStartupProof`, two retitled tests, two diagnostics): Pi 1.6.0, Fixed: "`--mode json` dropped events that extension `session_start` handlers emitted at startup". The streamed `runtime-startup` entries now equal both startup markers in order, and the last one precedes the first command-origin `claude-plugin` payload (each validated with `PAYLOAD_VALIDATOR`). Observed before the edit on both runtimes: the first assertion of `assertStartupProof` failed because both markers streamed.
3. **e2e empty stderr, harness setting** (`test/e2e/json-output-runtime.ts`, NOT predicted by the plan): all four installed-runtime tests first failed on `assert.strictEqual(run.stderr, "")`, with stderr `Warning: No models available. Use /login ...`. Cause: Pi 1.6.0, Fixed: "`Could not restore model <provider>/<model>. Using <fallback>` being shown only at interactive startup ... print, JSON and RPC modes never showed it. It is now reported in every mode, at startup ..." In 1.8.0 `dist/main.js` pushes `modelFallbackMessage` as a warning diagnostic, and with no provider configured that message is the no-models login guidance. Reproduced with a bare Pi 1.8.0 (warning, exit 0) and gone with a provider key (stderr empty, exit 0). Fix: the hermetic env gets `ANTHROPIC_API_KEY: "pi-json-output-placeholder"`, with a comment naming the Pi reason. The `stderr === ""` assertion is unchanged and still proves the extension writes nothing to stderr. The runs are `--offline` and slash-only, so no model request is sent.
4. **Built-in MCP `initialize` rows** (seven rows in `features/mcp-server/{configuration,invocation,lifecycle,listing,project-scope}.feature`): Pi's built-in MCP sends Pi's own version as `clientInfo.version` (`dist/extensions/mcp/runtime.js`). The builtin run showed exactly seven differing rows, each only `"version":"1.5.1"` -> `"1.8.0"`.
5. **Doubled new-session rows** (six tables after the three `When the user starts a new pi session` steps of `features/plugin/autoapply.feature`; 7 repeated rows removed, order kept): Pi 1.6.0, Fixed: "RPC `new_session`, `switch_session`, `fork`, and `clone` ran extension `session_start` and `resources_discover` handlers twice". Three adapter scenarios failed on the second pass's rows before the edit.
6. **json-mode driver, harness** (`features/lib/pi-json-mode.ts`, the drift the plan anticipated): `subagent-child.feature` "A background child's load with autoapply on ..." failed because the one-shot json-mode Pi's own startup load (autoapply on) streamed a `reconcile-applied-cascade` ahead of `/claude:plugin list`'s payloads. Same Pi 1.6.0 fix as item 2. The driver now returns the payloads from the command's first `command`-origin payload on; the startup prefix (origins `load`/`hook`) is skipped, and nothing from the command's own payloads is dropped, merged, or reordered (DRV-01). Every json-mode command in the suite emits its payloads from the command handler, and a json-mode reload is refused, so no command payload precedes its first command-origin payload.
7. **Statements of the double bind** (no behavior change): `features/lib/pi-commands.ts` (`startSession` comment), `features/step_definitions/session.steps.ts` (two comments), `features/plugin/session-start-hooks.feature` (description line deleted), `.agents/skills/cucumber/rules/world-and-stand-ins.md` (two passages), and `features/lib/pi-rpc.ts` (startup entries now stream).

No test was skipped, weakened, quarantined, or deleted. Gates: MCP rows 7 at 1.8.0 / 0 at 1.5.1; duplicate-row tables 0; double-bind phrases 0; `streams every entry appended after startup` 0; `npm run check:features` 0.

## Task 3 doc gates

Residual floor grep lists exactly the five dated-fact files (`.planning/PROJECT.md`, `.planning/STATE.md`, `convert.ts`, `plugin-browser.ts`, `session-host.ts`). README line 38 pair at 1.8.0 with equal line counts; docs/json-output.md states the streaming; workflows doc names Pi 1.8.0 three times and `>=1.8.0` once; MCP doc names Pi 1.8.0 four times and the old floor nowhere (no statement contradicted by the 1.8.0 source was found while editing); AGENTS.md and PROJECT.md carry the same Pi API line; D-PFL-01 follows D-NBC-13; D-PG1-15 header and Outcome record the amendment; PROJECT.md ends with the new footer; DBLEMIT-01 closed; CHANGELOG line 5 is the new top line with no PR number.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Pi 1.6.0 model-fallback warning on stderr broke the e2e empty-stderr assertion**
- **Found during:** Task 1 (pre-edit e2e observation)
- **Issue:** all four installed-runtime json-output tests failed on `stderr === ""` (the plan predicted only the two startup tests).
- **Fix:** placeholder `ANTHROPIC_API_KEY` in the hermetic env of `test/e2e/json-output-runtime.ts` (the plan allowed a change there "if the observed failure requires it").
- **Commit:** b6e0e790

**2. [Rule 3 - Blocking] `findLastIndex` is outside the ES2022 lib the project targets**
- **Found during:** Task 1 edit of `assertStartupProof`; used `map(...).lastIndexOf(...)` instead.
- **Commit:** b6e0e790

**3. [Rule 3 - Blocking] json-mode driver collected streamed startup payloads**
- **Found during:** Task 2 adapter run (`subagent-child.feature`)
- **Fix:** see item 6 above; the error message now says "no claude-plugin payload of its own".
- **Commit:** 64bca5de

**4. Harness note:** `node scripts/cucumber.mjs` run outside npm fails with `spawn cucumber-js ENOENT` (needs `node_modules/.bin` on PATH); reran via `npm run test:cucumber:profile -- --profile builtin`. Environment only.

The Task 2 commit title names the harness (`... in the harness and scenarios`) because a driver changed, as the plan directs.

## Findings for the orchestrator (out of scope, not done)

- **SSDEDUP-01:** its trigger is met (the peer floor now includes Pi's fix of #10470). Removing the hooks bridge's SessionStart dedupe in `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts` and its two `SessionStart runs ...` cases in `test/bridges/hooks/event-router.test.ts` is a production change outside this task.
- **RPCENDNOTICE-01:** rests on the double bind that Pi 1.6.0 fixed; it needs re-triage.
- **Placeholder key in the e2e json-output env:** if a future json-output case sends a non-command prompt, Pi would try the placeholder key against the provider. The current cases send only registered slash commands with `--offline`.
- **npm audit:** 8 vulnerabilities (1 low, 7 moderate) reported after install; not triaged.
- No lock change fell outside the expected deltas. No environment-only failure (`fd`, dispatch-exec size) occurred in this run.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits b6e0e790, 64bca5de, 3208d075 are ancestors of HEAD (3 commits since ecc1cef2, measured).
- `npm run check` exit 0 and `npm run test:e2e` exit 0 on 3208d075 with Pi 1.8.0 installed.
