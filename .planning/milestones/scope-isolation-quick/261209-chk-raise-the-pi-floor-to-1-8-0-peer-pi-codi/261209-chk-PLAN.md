---
phase: quick-261209-chk
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - package-lock.json
  - test/architecture/peer-floor.test.ts
  - test/e2e/pi-peer-floor/package.json
  - test/e2e/pi-peer-floor/package-lock.json
  - test/e2e/pi-json-output.test.ts
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - features/mcp-server/configuration.feature
  - features/mcp-server/invocation.feature
  - features/mcp-server/lifecycle.feature
  - features/mcp-server/listing.feature
  - features/mcp-server/project-scope.feature
  - features/plugin/autoapply.feature
  - features/plugin/session-start-hooks.feature
  - features/lib/pi-commands.ts
  - features/lib/pi-rpc.ts
  - features/step_definitions/session.steps.ts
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
files_deleted: []
autonomous: true
requirements:
  - FLOOR-01
  - VER-01
  - NFR-11

estimate:
  tokens: 95000
  raw_tokens: 95000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "package.json declares peer @earendil-works/pi-coding-agent >=1.8.0, dev ^1.8.0 for pi-coding-agent and pi-tui, and pi-ai exactly 1.8.0; package-lock.json holds every @earendil-works package at 1.8.0 with no nested copy under pi-coding-agent, and its root mirrors the peer range; the companion floors stay pi-subagents >=0.88.1, pi-mcp-adapter >=7.0.1, and pi-dynamic-workflows >=3.15.0 (D-PFL-01)"
    - "The installed Pi 1.8.0 anthropic catalog has all four --map-model targets, so the D-PG1-15 alias table keeps working"
    - "The extension loads on a clean Pi 1.8.0 floor install: test/e2e/pi-json-output.test.ts passes for the installed runtime and the floor fixture, and proves that the entries session_start and resources_discover handlers append stream in JSON and RPC mode before the command output"
    - "npm run test:integration, npm run test:cucumber (adapter and builtin), npm run check, and npm run test:e2e pass with Pi 1.8.0 installed; every changed test or scenario expectation names the Pi change that moved it, and no test is skipped, weakened, quarantined, or deleted"
    - "Every document that states the current Pi floor, or the Pi version the suites run, says 1.8.0, and docs/json-output.md states that startup entries stream; dated and archived records are unchanged"
    - "PROJECT.md holds D-PFL-01, which supersedes the Pi floor of D-PG1-15 and amends the NFR-11 floor, and the D-PG1-15 row records the amendment; AGENTS.md and PROJECT.md carry the same Pi API line; CHANGELOG.md has one Unreleased bullet with no PR number"
  artifacts:
    - path: "package.json"
      provides: "Pi 1.8.0 peer floor and dev pins"
      contains: "\">=1.8.0\""
    - path: "package-lock.json"
      provides: "the Pi 1.8.0 packages with one pi-ai copy, and the root peer mirror"
      contains: "\"@earendil-works/pi-coding-agent\": \">=1.8.0\""
    - path: "test/architecture/peer-floor.test.ts"
      provides: "floor gate at >=1.8.0, ^1.8.0, and exact 1.8.0"
      contains: ">=1.8.0"
    - path: "test/e2e/pi-peer-floor/package.json"
      provides: "the exact Pi 1.8.0 floor fixture"
      contains: "\"1.8.0\""
    - path: "test/e2e/pi-json-output.test.ts"
      provides: "the startup streaming proof on the installed runtime and the floor fixture"
      contains: "streams startup markers"
    - path: "docs/json-output.md"
      provides: "the statement that startup entries stream in JSON and RPC mode"
      contains: "streamed startup entries"
    - path: ".planning/PROJECT.md"
      provides: "the D-PFL-01 decision row and the Pi API constraint at >=1.8.0"
      contains: "D-PFL-01"
    - path: "CHANGELOG.md"
      provides: "the Unreleased floor bullet"
      contains: "Pi 1.8.0 or newer"
  key_links:
    - from: "package.json"
      to: "package-lock.json"
      via: "npm install of pi-coding-agent, pi-tui, and pi-ai at 1.8.0; the lock root mirrors the peer range (FLOOR-01)"
      pattern: ">=1\\.8\\.0"
    - from: "features/lib/scripted-model/extension.ts"
      to: "package.json"
      via: "the faux provider imports @earendil-works/pi-ai, which must be the copy that pi-coding-agent 1.8.0 pins exactly"
      pattern: "@earendil-works/pi-ai"
    - from: "test/e2e/pi-json-output.test.ts"
      to: "test/e2e/pi-peer-floor/package.json"
      via: "resolvePeerFloor asserts the fixture's manifest version and runtime version"
      pattern: "1\\.8\\.0"
    - from: "docs/json-output.md"
      to: "test/e2e/pi-json-output.test.ts"
      via: "the Limitations paragraph states what assertStartupProof checks"
      pattern: "pi-json-output\\.test\\.ts"
---

<objective>
Raise the Pi floor to 1.8.0 (D-PFL-01): peer `@earendil-works/pi-coding-agent` `>=1.8.0`, dev pins `^1.8.0` for pi-coding-agent and pi-tui and exactly `1.8.0` for pi-ai, with both lockfiles and the e2e floor fixture refreshed by npm. Run the integration, behavioral, and e2e suites on Pi 1.8.0 as the trial, and change only the expectations that Pi's own changes moved, each with the Pi change that moved it. Record the maintainer decision of 2026-12-09 as D-PFL-01, which supersedes the Pi floor of D-PG1-15 (its `--map-model` table stands) and amends the NFR-11 floor, and update the docs and the changelog.

Purpose: the maintainer decided on 2026-12-09 "to require a version where this extension works best". The full `npm run check` plus `npm run test:e2e` with Pi 1.8.0 installed decides whether the raise ships.

Output: Pi 1.8.0 pins and both locks; the floor test and the e2e startup proof at 1.8.0; scenario expectations that match Pi 1.8.0; current-floor statements in the READMEs, the docs, AGENTS.md, and the codebase map; the D-PFL-01 record; one CHANGELOG bullet; a gate record.

Shape: one plan, as quick mode requires. Its three tasks touch more than five files each, because the floor is stated in many places and most edits are one line.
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
@.agents/skills/cucumber/SKILL.md
@.agents/skills/cucumber/rules/features.md
@.agents/skills/typescript-style/rules/comments.md
@.agents/skills/changelog/SKILL.md
@.agents/skills/changelog/rules/entries.md
@.agents/skills/readme/SKILL.md
@test/architecture/peer-floor.test.ts
@test/e2e/pi-json-output.test.ts

Branch and commits: stay on the branch the orchestrator gives you (`features/pi-1-8-floor`, or the worktree branch it creates); create no branch. Commit messages follow the committing skill: Conventional Commits, a title of 5 to 72 characters, body lines of at most 80 characters, and no GSD milestone, phase, plan, or quick ID in the title or scope. Never `--no-verify`, never `--amend`, never rebase, and never `git add -A`: stage files by name. End each commit message with the `Co-Authored-By:` trailer that your own session's attribution guidance names; the orchestrator named `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`, so use that line when your session names none. Do not bump the package version and open no pull request: the orchestrator owns both. Do not edit `.planning/STATE.md` or `.planning/ROADMAP.md`. Do not edit archived or historical records: `.planning/milestones/**`, other tasks' `.planning/quick/**`, `.planning/research/**`, `docs/research/**`, `docs/prd/**`, or older CHANGELOG entries.

Running checks: run every command from the checkout root. Never pipe a check through `tail` or `head` in a way that hides its exit code; capture `$?` right after the command. Start a check that can outlast the 10-minute foreground limit (the cucumber suite, `npm run check`, a commit whose hook covers every pair) once in the background and wait for its completion notification; never poll with sleep, and a timeout is not a pass. Tests run in a hermetic home: use the npm scripts, or `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <path>` for one file. This task installs new packages, so in a linked worktree give the worktree its own `node_modules` with `npm install --ignore-scripts`. Never symlink the main checkout's `node_modules` into it: the npm commands below would then change the main checkout's packages.

Verified facts (do not re-research):

- Decision: the maintainer decided on 2026-12-09 to require Pi 1.8.0. It is recorded as D-PFL-01, the next free ID in the style of decisions made outside a milestone (D-CPR-01, D-SKN-01); no `PFL-` ID exists. It supersedes the Pi-floor part of D-PG1-15; the `--map-model` alias table of D-PG1-15 stays. The three Pi packages release together, and pi-ai stays an exact pin because pi-coding-agent N pins its own pi-ai at exactly N and the cucumber faux provider (`features/lib/scripted-model/extension.ts`) must share that copy.
- Current state at ecc1cef2: package.json has peer `>=1.5.1`, dev pi-coding-agent `^1.5.1`, pi-tui `^1.5.1`, and pi-ai `1.5.1`. The root lock has nine `@earendil-works` entries not at 1.8.0: eight top-level ones (pi-tui at 1.5.2, the others at 1.5.1) and a nested pi-tui 1.5.1 under pi-coding-agent. Installed: `pi-coding-agent@1.5.1 pi-ai@1.5.1 pi-tui@1.5.2 nested=1`, on Node v26.14.0. The e2e floor fixture pins pi-coding-agent `1.5.1`, with eight `@earendil-works` lock entries at 1.5.1.
- Expected root lock delta, from running the same npm commands on a scratch copy of package.json and package-lock.json on 2026-12-09: every `@earendil-works` entry (pi-agent-core, pi-ai, pi-codemode, pi-coding-agent, pi-mcp, pi-schema, pi-telemetry, pi-tui) moves to 1.8.0; the nested pi-tui under pi-coding-agent disappears; one entry is added, `node_modules/@earendil-works/pi-ai/node_modules/@aws-sdk/credential-provider-node` 3.972.82; these change version: a nested minimatch 11.0.3 to 11.0.9, @google/genai 2.21.0 to 3.6.1, cross-spawn 7.0.6 to 7.1.2, openai 7.19.0 to 7.59.0, undici 8.12.3 to 8.12.4, and ws 8.22.0 to 8.23.1. No new package name appears, and the root entry's peer mirror reads `>=1.8.0`.
- Expected fixture lock delta, same method: the eight `@earendil-works` entries move to 1.8.0; @stablelib/base64 1.0.1 and fast-sha256 1.3.0 disappear; nothing is added; 40 entries changed in that run, most of them in-range re-resolutions, among them @aws-sdk/credential-provider-node 3.972.97 to 3.972.82. A later run can re-resolve other in-range versions; a new package name is a finding.
- Companions accept 1.8.0 without a change: pi-subagents 0.88.1 peers pi-coding-agent `*` and pi-ai `>=1.2.0`; pi-mcp-adapter 7.0.1 peers pi-ai `^1.0.0` among other ranges; pi-dynamic-workflows 3.15.0 peers pi-coding-agent `>=0.80.8` and pi-tui `>=0.80.6`. `scripts/install-test-peers.mjs` installs them with `--omit=peer`. Pi's Node engine range is `>=22.19.0` in 1.5.1 and 1.8.0 alike.
- Pi changes that move the suites, from `node_modules/@earendil-works/pi-coding-agent/CHANGELOG.md` (1.6.0 to 1.8.0) and the 1.8.0 sources:
  - 1.6.0, Fixed: `--mode json` dropped events that extension `session_start` handlers emitted at startup. In 1.8.0, `dist/modes/print-mode.js` and `dist/modes/rpc/rpc-mode.js` subscribe the output before `bindExtensions`, so the entries that `session_start` and `resources_discover` handlers append stream in JSON and in RPC mode. 1.5.1 binds first, so nothing streams at startup.
  - 1.6.0, Fixed: RPC `new_session`, `switch_session`, `fork`, and `clone` ran extension `session_start` and `resources_discover` handlers twice; RPC clients now also receive the events that `session_start` handlers emit. This is the double bind of BACKLOG DBLEMIT-01 and SSDEDUP-01 (upstream earendil-works/pi#10470).
  - Built-in MCP: `dist/extensions/mcp/runtime.js` builds the client with the name `pi` and Pi's own version. pi-mcp 1.8.0 still sends `initialize` first, with `protocolVersion` `2025-11-25`, capabilities `{"roots":{}}`, and that `clientInfo`; it asks `server/discover` (the MCP 2026-07-28 stateless revision) only of a server that rejects `initialize`. So a stub's request log changes only in the `clientInfo` version.
  - Other changes that could move an expectation: find tool path patterns relative to the search directory, and pi-tui `render()` returning `readonly string[]` (1.6.0; `edge/browser/plugin-browser.ts` already copies it); `after_provider_response` on errors and retries, and first-time setup asking only about analytics (1.6.1); telemetry and `PI_TELEMETRY` removed, `--agent-dir` added (1.7.0); mcp.json `$schema`, the `getShellConfig` Windows transport, the `SessionManager.open` default directory, cross-spawn 7.1.2, and minimatch 11.0.9 (1.8.0).
- pi-ai 1.8.0 still exports `getBuiltinModel` from `@earendil-works/pi-ai/providers/all`, and its `anthropic` catalog has `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`, and `claude-fable-5-2`, the four `--map-model` targets. Every Pi module path that the tests import exists in 1.8.0.
- docs/mcp-compatibility.md cites 17 Pi source files as proof. Compared from 1.5.1 to 1.8.0, `@earendil-works/pi-mcp/dist/oauth/client-settings.js`, `oauth/loopback.js`, `output-limit.js`, and `dist/extensions/tool-search/tool.js` are unchanged. The others changed by refactors (helpers moved into pi-mcp as `mcpServerSummary` and `toMcpModelContent`, constants exported), by the stateless revision (a `protocol` config field, a restart of a stdio server that rejected `initialize`, `subscriptions/listen` for tool changes), by event-bus error reporting in `dist/core/extensions/loader.js`, and by a Windows shell transport in `dist/core/resolve-config-value.js`. The doc lines that cite them (for example 217, 264, 265, 351 to 358, 737, and 776) state no behavior that changed.
- Lines that state the old floor or the double bind, found by grep at ecc1cef2: the seven `initialize` rows of `features/mcp-server/*.feature`; six tables in `features/plugin/autoapply.feature`; `features/lib/pi-commands.ts` 180-183; `features/step_definitions/session.steps.ts` 99 and 233-234; `features/plugin/session-start-hooks.feature` 4; `.agents/skills/cucumber/rules/world-and-stand-ins.md` 33 and 160; `features/lib/pi-rpc.ts` 7; README.md and README.es.md line 38; docs/json-output.md 977 and 983; docs/workflows-compatibility.md 7, 251, and 254; docs/mcp-compatibility.md 9 and 11; AGENTS.md 57; .planning/PROJECT.md 2048; .planning/codebase/STACK.md 32. The list guides you; grep again.
- The 1.5.1 raise (quick 261119-59e) recorded two environment-only failures in a cloud sandbox: adapter `find` scenarios failing with `fd is not available and could not be downloaded`, and the "portable process boundary" case of `test/bridges/hooks/dispatch-exec.test.ts` depending on the size of the environment.
- No pull request exists for this branch, so the CHANGELOG bullet carries no PR number at commit time.

Package Legitimacy Audit (planning time, 2026-12-09, `npm view`):

| Package | Version | Repository | Install-time scripts | Verdict |
| --- | --- | --- | --- | --- |
| @earendil-works/pi-coding-agent | 1.8.0 | earendil-works/pi; maintainers mitsuhiko, badlogic, rwachtler; published 2026-12-03 with SLSA provenance v1; integrity `sha512-0ZsEDc+/Gl/ag6TNpPGecIWfC0DGsaVJonAT/8erGfBbSBwd8y/MQHZ+27uKT6SdWRsNjORQgcOz+dBILLep5g==` | none | VERIFIED |
| @earendil-works/pi-ai | 1.8.0 | earendil-works/pi; same maintainers; SLSA provenance v1; integrity `sha512-piJgd8RcoF4AmGB2wHXdefCa7ERua9bgnTZTTJNaEfgiTt8Q3mAcvVWSavEk43/S9WG58lK8O36RTJty6EFUDw==` | none | VERIFIED |
| @earendil-works/pi-tui | 1.8.0 | earendil-works/pi; same maintainers; SLSA provenance v1; integrity `sha512-e3h1m8G9t3D7YlbqjqrukVurH6aAuzzSepNbyP6b8xsyvxEUNe4IKLbxXKMd5g6nHhwbvgZmp8LeKdFZVan6gw==` | none | VERIFIED |
| @earendil-works/pi-agent-core, pi-codemode, pi-mcp, pi-schema, pi-telemetry | 1.8.0 | earendil-works/pi; same maintainers | none | VERIFIED |
| @google/genai | 3.6.1 | googleapis/js-genai | `prepare` only | VERIFIED |
| openai | 7.59.0 | openai/openai-node | none | VERIFIED |
| cross-spawn | 7.1.2 | moxystudio/node-cross-spawn | `prepare` only | VERIFIED |
| undici | 8.12.4 | nodejs/undici | `prepare` only | VERIFIED |
| ws | 8.23.1 | websockets/ws | none | VERIFIED |
| minimatch | 11.0.9 | isaacs/minimatch | `prepare` only | VERIFIED |
| @aws-sdk/credential-provider-node | 3.972.82 | aws/aws-sdk-js-v3 | none | VERIFIED |

Every name already exists in the lock at another version; no package is `[ASSUMED]` or `[SUS]`, so no blocking checkpoint is needed. A `prepare` script does not run when npm installs a registry tarball, and every install in this plan passes `--ignore-scripts`. Task 1 repeats the check before it installs anything, as the earlier Pi raises did (P1-DC-21, accepted 2026-11-06).
</context>

<source_audit>
| Source | ID | Item | Task | Status |
| --- | --- | --- | --- | --- |
| GOAL | quick 261209-chk | Raise the Pi floor to 1.8.0; the full gate plus e2e on 1.8.0 decides | 1, 2, 3 | COVERED |
| REQ | FLOOR-01 | The peer floor is pinned and the lock root mirrors it | 1 | COVERED |
| REQ | VER-01 | The dev pins follow the floor, pi-ai exact | 1 | COVERED |
| REQ | NFR-11 | Floor-pinning SHOULD, stated in AGENTS.md and PROJECT.md | 1, 3 | COVERED |
| CONTEXT | orchestrator | Peer `>=1.8.0`; dev `^1.8.0` for pi-coding-agent and pi-tui; pi-ai exactly `1.8.0` | 1 | COVERED |
| CONTEXT | orchestrator | Amend the pin test | 1 | COVERED |
| CONTEXT | orchestrator | New decision supersedes the Pi-floor half of D-PG1-15, the `--map-model` half stays, next free ID | 3 (D-PFL-01) | COVERED |
| CONTEXT | orchestrator | Companion floors unchanged | 1 (peer-floor test's other cases stay green) | COVERED |
| CONTEXT | orchestrator | Trial rule: change an expectation only for a Pi change and name it; stop on an extension defect or a companion failure | 1, 2, 3 | COVERED |
| CONTEXT | orchestrator | Update the docs; grep again for floor statements | 3 | COVERED |
| CONTEXT | orchestrator | docs/mcp-compatibility.md lines 9 and 11 only after the integration and cucumber suites pass; smallest accurate edit | 3 | COVERED |
| CONTEXT | orchestrator | One reader-facing CHANGELOG bullet with a short list of gains, no PR number | 3 | COVERED |
| CONTEXT | orchestrator | Gate: `npm run check`, then `npm run test:e2e` after the fixture `npm ci` | 3, parent handoff | COVERED |
| RESEARCH | planning-time reads | Startup entries stream (Pi 1.6.0); RPC new session binds once (Pi 1.6.0); MCP rows change only the `clientInfo` version | 1, 2 | COVERED |

Out of scope, not gaps: the package version bump and the pull request (the orchestrator owns both); any companion floor change; removing the hooks bridge's SessionStart dedupe, which SSDEDUP-01 now allows (a production change, reported as a finding); dated and archived records.
</source_audit>

<tasks>

<task type="tracer">
  <name>Task 1: Raise the Pi floor to 1.8.0 and prove the extension and the harness on it end to end</name>
  <precondition>The npm registry answers: `npm view @earendil-works/pi-coding-agent@1.8.0 version` prints `1.8.0`.</precondition>
  <reversibility rating="costly">A published peer floor of 1.8.0 makes every user on an older Pi update Pi first. The maintainer settled it on 2026-12-09 (D-PFL-01), so no checkpoint is added.</reversibility>
  <files>package.json, package-lock.json, test/architecture/peer-floor.test.ts, test/e2e/pi-peer-floor/package.json, test/e2e/pi-peer-floor/package-lock.json, test/e2e/pi-json-output.test.ts, extensions/pi-claude-marketplace/bridges/agents/convert.ts</files>
  <read_first>package.json; test/architecture/peer-floor.test.ts (whole file); test/e2e/pi-peer-floor/package.json; test/e2e/pi-json-output.test.ts (whole file, 213 lines); test/e2e/json-output-runtime.ts lines 40-60 and 160-185; test/e2e/fixtures/startup-entries.ts.txt; extensions/pi-claude-marketplace/bridges/agents/convert.ts lines 56-65; the imports of features/lib/scripted-model/extension.ts; .agents/skills/local-verification/rules/commands.md; .agents/skills/committing/SKILL.md.</read_first>
  <action>
Setup. If `node_modules/.package-lock.json` is absent in this checkout (a fresh worktree), run `npm install --ignore-scripts` first, so that node_modules matches the base lock before anything changes. Never symlink the main checkout's node_modules (see Context).

Package legitimacy (T-261209-chk-SC), automated as for the earlier Pi raises (P1-DC-21). Run `npm view <package>@<version> name version repository.url maintainers dist.integrity scripts --json` for the eight `@earendil-works` packages at 1.8.0 (pi-agent-core, pi-ai, pi-codemode, pi-coding-agent, pi-mcp, pi-schema, pi-telemetry, pi-tui) and for @google/genai@3.6.1, openai@7.59.0, cross-spawn@7.1.2, undici@8.12.4, ws@8.23.1, minimatch@11.0.9, and @aws-sdk/credential-provider-node@3.972.82. Require: each name and version match; the eight Pi packages come from `git+https://github.com/earendil-works/pi.git` with the maintainers of the audit table, and the three direct ones have the integrity values of the table; each third-party package comes from the repository that the table names; no package has a `preinstall`, `install`, or `postinstall` script. Record the output in the SUMMARY. If any check fails, stop and report, and install nothing.

Red first (D-PFL-01). In test/architecture/peer-floor.test.ts, make the peer-floor test expect `>=1.8.0` in its title, its literal, and its failure message, and make the dev-dependency test expect pi-coding-agent `^1.8.0`, pi-tui `^1.8.0`, and pi-ai exactly `1.8.0`, title included. In both titles, replace `D-PG1-15` with `D-PFL-01` and keep FLOOR-01 and VER-01. Leave the file's other tests alone: they pin the lock sync and the companion peers, which do not change. Run the file and record that exactly those two tests fail against the unchanged package.json.

Pins (D-PFL-01). Run, in this order: `npm pkg set 'peerDependencies.@earendil-works/pi-coding-agent=>=1.8.0'`; then `npm install --ignore-scripts --save-dev @earendil-works/pi-coding-agent@1.8.0 @earendil-works/pi-tui@1.8.0 @earendil-works/pi-ai@1.8.0`, which resolves the three in one tree and saves `^1.8.0` for each; then `npm pkg set 'devDependencies.@earendil-works/pi-ai=1.8.0'` to restore the exact pin; then `npm install --ignore-scripts` to sync the lock's root entry. Install explicit versions because pi-coding-agent pins its own pi-ai exactly and the faux provider must share that copy. Never hand-edit a lockfile and never run `npm dedupe`, which rewrites unrelated parts of the tree. Compare `git diff --stat package-lock.json` and the changed entries with the expected root delta in Context. Record any change outside it in the SUMMARY as a finding, and do not revert it by hand.

Floor fixture. Run `npm --prefix test/e2e/pi-peer-floor pkg set 'dependencies.@earendil-works/pi-coding-agent=1.8.0'`, then `npm --prefix test/e2e/pi-peer-floor install --package-lock-only --ignore-scripts`. Compare its lock with the expected fixture delta in Context in the same way.

The e2e floor test, observed first (Pi 1.6.0, Fixed: `--mode json` dropped the events of `session_start` handlers at startup). Run `npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts`, then run test/e2e/pi-json-output.test.ts with the isolated home before you edit it, and record the failures. Expected: the four peer-floor tests fail at the fixture version assertion, and the two installed-runtime startup tests (the json-mode test at line 138 and the RPC test at line 158) fail at the first assertion of `assertStartupProof`, because both startup markers now stream. Then edit the file:
- In `resolvePeerFloor`, change both version assertions (the manifest version and `runtime.version`) to `1.8.0`.
- Make `assertStartupProof` assert what Pi 1.8.0 does. The streamed `runtime-startup` entries' data deep-equals `STARTUP_MARKERS`, in that order. The last streamed `runtime-startup` entry comes before the first `claude-plugin` entry whose payload has the origin kind `command`; check each payload with `PAYLOAD_VALIDATOR`, as `assertListOutcome` does. The `runtime-proof` assertion and the assertion that a `claude-plugin` entry comes before `runtime-proof` stay as they are. Put one comment above the function: Pi 1.6.0 and later subscribe the output before they bind the extensions, so the entries that `session_start` and `resources_discover` handlers append stream in JSON and RPC mode.
- Retitle the json-mode startup test to `${label} streams startup markers in JSON mode and keeps them in memory`, and the RPC startup test to `${label} streams startup markers over RPC and retrieves them with get_entries`. In both diagnostics, replace the closing phrase with `both startup markers streamed before the command output`. Keep the RPC test's `get_entries` assertion as it is.
- Change nothing in test/e2e/json-output-runtime.ts or in the probe fixture unless the observed failure requires it, and record why if it does.
If the observed failures differ from the expected ones, record what you saw, and change the assertions only to what the 1.8.0 run and Pi's CHANGELOG support.

convert.ts comment (D-PFL-01; the comment states the floor, and D-PG1-15's table stays). In the `MODEL_MAP` doc comment, replace the two lines that begin " * Pi 1.5.1, the peer floor." and " * plan-mode upgrade to opus" with these three lines, and keep the rest of the comment: " * Pi 1.5.1 or later, which the peer floor guarantees. `opusplan` runs a", " * subagent on sonnet, because its plan-mode upgrade to opus applies only to", and " * a session that inherits it.". Change no code.

Format. Run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files package.json package-lock.json test/architecture/peer-floor.test.ts test/e2e/pi-peer-floor/package.json test/e2e/pi-peer-floor/package-lock.json test/e2e/pi-json-output.test.ts extensions/pi-claude-marketplace/bridges/agents/convert.ts`. Prettier reformats npm-written JSON; restage and repeat until the run is clean.

Prove end to end before you commit, with the verify commands: the floor test; the lock, install, and catalog gates; `npm run typecheck`, which compiles the extension against the Pi 1.8.0 types; the e2e test on a clean floor install; the `--map-model` list scenario, which proves that Pi 1.8.0, pi-subagents, and the scripted faux provider run together in the harness; and `npm run test:integration`, whose conformance tests import Pi 1.8.0 modules.

Drift rule (the trial rule, for this task and the next two). If a check fails because of a change that Pi's CHANGELOG from 1.6.0 to 1.8.0 documents, fix the test expectation or harness setting that it breaks, and record each fix with its CHANGELOG line in the SUMMARY. If a failure shows a defect in the extension's behavior on 1.8.0 that is not a mechanical expectation change, or a companion (pi-subagents 0.88.1, pi-mcp-adapter 7.0.1, pi-dynamic-workflows 3.15.0) fails on 1.8.0, stop and report the failing output and your diagnosis, and commit nothing for it. Never skip, weaken, quarantine, or delete a test, and never lower the floor. Rerun a failing test alone before you diagnose it: a test that passes alone, or that fails the same way at the base commit, is an environment finding to record, not Pi drift (Context names the two known ones).

Commit. Title: `build(deps): raise the Pi floor to 1.8.0`. Body: the maintainer's decision; pi-ai stays an exact pin equal to Pi's own pin, so the faux provider shares one copy; the lock delta; the e2e startup proof now expects streamed startup entries (Pi 1.6.0). Run `git commit` in the foreground with the longest tool timeout. Staging package.json makes the hook cover every source-test pair, so if the run can outlast the 10-minute foreground limit, start it once in the background and wait for its completion notification. If the hook fails, fix, restage, and commit again. If the npm-check hook prints `(no files to check)`, a known worktree behavior, run `npm run check:static` and `npm run test:unpaired` by hand and record both results.
  </action>
  <verify>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/peer-floor.test.ts</automated>
    <automated>node -e 'const p=require("./package-lock.json").packages;const e=Object.entries(p).filter(([k])=>/node_modules\/@earendil-works\/[^/]+$/.test(k));if(!e.length)process.exit(3);console.log(e.filter(([,v])=>v.version!=="1.8.0").length)' # [HEAD=9 EXPECT==0 @ecc1cef2]</automated>
    <automated>node -e 'const fs=require("fs");const v=p=>require("./node_modules/@earendil-works/"+p+"/package.json").version;const n="node_modules/@earendil-works/pi-coding-agent/node_modules/@earendil-works";console.log(["pi-coding-agent","pi-ai","pi-tui"].map(p=>p+"@"+v(p)).join(" ")+" nested="+(fs.existsSync(n)?fs.readdirSync(n).length:0))' | grep -c '^pi-coding-agent@1.8.0 pi-ai@1.8.0 pi-tui@1.8.0 nested=0$' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>node --input-type=module -e "import { readFileSync } from 'node:fs'; import { getBuiltinModel } from '@earendil-works/pi-ai/providers/all'; const version = JSON.parse(readFileSync('node_modules/@earendil-works/pi-ai/package.json', 'utf8')).version; console.log(version + ' ' + ['claude-sonnet-5-5','claude-opus-5-5','claude-haiku-5-5','claude-fable-5-2'].filter((id) => getBuiltinModel('anthropic', id)?.id === id).length)" | grep -c '^1\.8\.0 4$' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>node -e 'const p=require("./test/e2e/pi-peer-floor/package-lock.json").packages;const e=Object.entries(p).filter(([k])=>/node_modules\/@earendil-works\/[^/]+$/.test(k));if(!e.length)process.exit(3);console.log(e.filter(([,v])=>v.version!=="1.8.0").length)' # [HEAD=8 EXPECT==0 @ecc1cef2]</automated>
    <automated>grep -c "which the peer floor guarantees" extensions/pi-claude-marketplace/bridges/agents/convert.ts # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -c "streams startup markers" test/e2e/pi-json-output.test.ts # [HEAD=0 EXPECT==2 @ecc1cef2]</automated>
    <automated>grep -c "unstreamed startup markers\|outside the JSON stream" test/e2e/pi-json-output.test.ts # [HEAD=2 EXPECT==0 @ecc1cef2]</automated>
    <automated>npm run typecheck</automated>
    <automated>npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts && node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/e2e/pi-json-output.test.ts</automated>
    <automated>node scripts/install-test-peers.mjs && npx cucumber-js --profile adapter features/agent/frontmatter.feature --name "With --map-model Claude Code's model names are listed as the models they select"</automated>
    <automated>npm run test:integration</automated>
  </verify>
  <acceptance_criteria>
    - `test/architecture/peer-floor.test.ts` passes, so package.json holds peer `>=1.8.0`, dev `^1.8.0` for pi-coding-agent and pi-tui, and pi-ai `1.8.0`, and the lock root mirrors the peer range; before the npm commands it failed in exactly its two floor tests (red evidence in the SUMMARY), and its companion-peer tests pass unchanged.
    - The root lock gate prints 0 [HEAD=9 EXPECT==0 @ecc1cef2]; the fixture lock gate prints 0 [HEAD=8 EXPECT==0 @ecc1cef2].
    - The installed-version gate prints 1 [HEAD=0 EXPECT==1 @ecc1cef2]: pi-coding-agent, pi-ai, and pi-tui at 1.8.0, and no nested `@earendil-works` copy under pi-coding-agent.
    - The catalog probe prints 1 [HEAD=0 EXPECT==1 @ecc1cef2]: the installed pi-ai is 1.8.0 and all four `--map-model` targets exist in its anthropic catalog (at HEAD it reads `1.5.1 4`).
    - The convert.ts comment states the guarantee [HEAD=0 EXPECT==1 @ecc1cef2]; the e2e titles state streaming [HEAD=0 EXPECT==2 @ecc1cef2] and no longer state its absence [HEAD=2 EXPECT==0 @ecc1cef2].
    - `npm run typecheck` exits 0; the e2e json-output test passes against the installed runtime and the clean 1.8.0 floor install, its pre-edit failures recorded; the `--map-model` scenario passes unchanged; `npm run test:integration` exits 0.
    - The legitimacy output, both lock deltas, and every drift fix, if any, are recorded in the SUMMARY; the commit hook passed.
  </acceptance_criteria>
  <done>Pi 1.8.0 is the declared, locked, and installed floor with one pi-ai copy; the floor test, the e2e startup proof on both runtimes, the --map-model scenario, and the integration suite pass on it; the change is committed with a passing hook.</done>
</task>

<task type="auto">
  <name>Task 2: Run the integration, behavioral, and e2e suites on Pi 1.8.0 and change only the expectations that Pi moved</name>
  <precondition>Task 1's installed-version gate prints 1 in this checkout: Pi 1.8.0 is installed, with no nested `@earendil-works` copy under pi-coding-agent.</precondition>
  <files>features/mcp-server/configuration.feature, features/mcp-server/invocation.feature, features/mcp-server/lifecycle.feature, features/mcp-server/listing.feature, features/mcp-server/project-scope.feature, features/plugin/autoapply.feature, features/plugin/session-start-hooks.feature, features/lib/pi-commands.ts, features/lib/pi-rpc.ts, features/step_definitions/session.steps.ts, .agents/skills/cucumber/rules/world-and-stand-ins.md, and any other file that an observed Pi-caused failure needs (record each in the SUMMARY)</files>
  <read_first>.agents/skills/cucumber/SKILL.md; .agents/skills/cucumber/rules/features.md ("Data tables"); .agents/skills/cucumber/rules/world-and-stand-ins.md lines 30-35 and 155-162; features/lib/pi-commands.ts lines 95-200; features/lib/pi-process.ts lines 340-420; features/lib/pi-json-mode.ts; features/lib/pi-rpc.ts lines 1-25; features/step_definitions/session.steps.ts lines 88-104 and 226-240; features/plugin/autoapply.feature lines 195-350; features/plugin/session-start-hooks.feature lines 1-6; test/e2e/rpc-session.ts lines 130-200; node_modules/@earendil-works/pi-coding-agent/CHANGELOG.md from 1.8.0 down to 1.6.0.</read_first>
  <action>
Run the trial in this order. Run each suite to completion, and record its command, exit status, counts, and log path:
1. `npm run test:integration`.
2. `npm run test:cucumber`, which runs the adapter profile and then the builtin profile. To iterate on one failure, run `node scripts/install-test-peers.mjs` once and then `npx cucumber-js --profile <adapter|builtin> <feature file> --name '<scenario title>'`.
3. `npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts`, then `npm run test:e2e`, which reaches upstream repositories over the network.

Confirm each failure with its output before any edit. The planning-time reads predict three changes. Make each one only when a run shows it:

a. Built-in MCP `initialize` rows (Pi's version is the `clientInfo` version; see Context). In each of the seven `initialize` request rows, change only the `clientInfo` version, to `1.8.0`, so that the row holds `"clientInfo":{"name":"pi","version":"1.8.0"}`: features/mcp-server/configuration.feature line 643; features/mcp-server/invocation.feature lines 59 and 218; features/mcp-server/lifecycle.feature line 175; features/mcp-server/listing.feature lines 71 and 339; features/mcp-server/project-scope.feature line 61. The new value has the same length, so the table columns stay aligned. If a stub's request log changes in any other way, record it and treat it under the drift rule.

b. Doubled new-session rows (Pi 1.6.0, Fixed: RPC `new_session`, `switch_session`, `fork`, and `clone` ran extension `session_start` and `resources_discover` handlers twice; BACKLOG DBLEMIT-01). The six tables that follow "When the user starts a new pi session" in features/plugin/autoapply.feature (the steps on lines 211, 215, 237, 241, 335, and 342) state the rows of both binds. Replace each with the rows of the one pass that the 1.8.0 run reports; in the scenario that starts at line 334, for example, that is a `reconcile-applied-cascade`, a `reconcile-aborted`, and a `cascade` row, and one `ghp` row in the results list. Keep the order of the remaining rows and re-align the columns as features.md requires.

c. Statements of the double bind and of startup streaming. Once the run confirms (b), correct the lines that describe the old behavior so that they state Pi 1.8.0's single bind, and keep every procedure they give: features/lib/pi-commands.ts lines 180-183, the comment in `startSession` (a new session's load payloads are read from the session's own entries, as `readSession` reads those of a first session); features/step_definitions/session.steps.ts line 99 (drop the clause about the bind) and lines 233-234 (a new session, like a reload, reports one load, so it reports a lasting failure once); features/plugin/session-start-hooks.feature line 4 (delete the description line, because line 3 already states the behavior and the scenario still proves it); .agents/skills/cucumber/rules/world-and-stand-ins.md line 33 (delete its two sentences about the bind) and line 160 (a new RPC session binds each extension once, and that binding starts pi-mcp-adapter's startup listing of a server; the rest of the rule stands). Also correct features/lib/pi-rpc.ts line 7, which says that Pi streams the entries appended after startup: Task 1's e2e test shows that Pi 1.8.0 also streams the entries appended during startup.

Every other failure falls under the drift rule of Task 1: fix the expectation or harness setting only when a Pi change from 1.6.0 to 1.8.0 explains it (Context lists the candidates), and record the CHANGELOG line. One harness drift to look for: Pi now streams the entries appended during startup and during `new_session`, so they can join the entries of whatever request is pending (`collect` in features/lib/pi-process.ts, `after` in test/e2e/rpc-session.ts, and the payloads that features/lib/pi-json-mode.ts returns). If a step fails because such an entry joined a command's payloads, fix the driver so that a command's payloads hold only what Pi appended while it handled that command, for example by waiting for Pi to answer one read-only request before the first step. Keep DRV-01: no payload of a command is dropped, merged, or reordered, and startup payloads still come from `get_entries`. State the Pi reason in a comment. A defect in the extension, or a companion that fails on 1.8.0, stops the task with a report, as in Task 1.

Environment signatures that are not Pi drift: adapter `find` scenarios that fail with `fd is not available and could not be downloaded`, and the "portable process boundary" case of test/bridges/hooks/dispatch-exec.test.ts failing on the size of the environment. If the two pi-subagents integration tests fail only in a worktree, compare with the main checkout before you diagnose them, because a worktree can resolve a stale peer.

After you edit feature files, run `npm run check:features`. Then run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files <each changed file>` and restage until it is clean. Rerun each suite that failed until it passes. Commit with the title `test: expect Pi 1.8.0 behavior in the scenarios` (if a driver changed, name the harness instead), and a body that lists each change with the Pi CHANGELOG line that caused it. If no file changed, make no commit and record that.
  </action>
  <verify>
    <automated>npm run test:integration</automated>
    <automated>npm run test:cucumber</automated>
    <automated>npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts && npm run test:e2e</automated>
    <automated>cat features/mcp-server/*.feature | grep -cF '"clientInfo":{"name":"pi","version":"1.5.1"}' # [HEAD=7 EXPECT==0 @ecc1cef2]</automated>
    <automated>cat features/mcp-server/*.feature | grep -cF '"clientInfo":{"name":"pi","version":"1.8.0"}' # [HEAD=0 EXPECT==7 @ecc1cef2]</automated>
    <automated>node -e 'const fs=require("fs"),cp=require("child_process");let n=0;for(const f of cp.execFileSync("git",["ls-files","features/**/*.feature"]).toString().trim().split("\n")){const L=fs.readFileSync(f,"utf8").split("\n");let a=false;for(let i=0;i<L.length;i++){const t=L[i].trim();if(/starts a new pi session/.test(t)){a=true;continue}if(/^(Scenario|Scenario Outline|Rule|Background):/.test(t)||/^When\b/.test(t)){a=false;continue}if(a&&!t.startsWith("|")&&(L[i+1]||"").trim().startsWith("|")){const r=[];for(let j=i+1;j<L.length&&L[j].trim().startsWith("|");j++)r.push(L[j].trim());if(r.some((x,k)=>r.indexOf(x)!==k)){n++;console.error(f+":"+(i+1))}}}}console.log(n)' # [HEAD=6 EXPECT==0 @ecc1cef2]</automated>
    <automated>matches=$(git grep -h -e 'binds the extension twice' -e 'twice over RPC' -e 'reconcile failure twice' -- features .agents); rc=$?; test "$rc" -le 1 && grep -c . <<< "$matches" # [HEAD=6 EXPECT==0 @ecc1cef2]</automated>
    <automated>grep -c "streams every entry appended after startup" features/lib/pi-rpc.ts # [HEAD=1 EXPECT==0 @ecc1cef2]</automated>
    <automated>npm run check:features</automated>
  </verify>
  <acceptance_criteria>
    - `npm run test:integration`, `npm run test:cucumber` (adapter and builtin), and `npm run test:e2e` exit 0 with Pi 1.8.0 installed, each recorded with its command, exit status, counts, and log path.
    - The seven built-in MCP `initialize` rows name Pi 1.8.0 [HEAD=0 EXPECT==7 @ecc1cef2] and none names the old version [HEAD=7 EXPECT==0 @ecc1cef2], and nothing else in those rows changed.
    - No table after a new-session step repeats a row [HEAD=6 EXPECT==0 @ecc1cef2]; no harness comment, feature description, or skill rule states the double bind [HEAD=6 EXPECT==0 @ecc1cef2]; pi-rpc.ts states that startup entries stream [HEAD=1 EXPECT==0 @ecc1cef2]. If the run did not confirm (b), these three gates keep their HEAD values and the SUMMARY says why.
    - Every other edit, if any, is listed in the SUMMARY with the Pi CHANGELOG line that caused it; no test was skipped, weakened, quarantined, or deleted; DRV-01 holds.
    - `npm run check:features` exits 0, and the commit hook passed (or the SUMMARY records that no file changed).
  </acceptance_criteria>
  <done>The integration, behavioral, and e2e suites pass on Pi 1.8.0; every expectation change is traced to a Pi change; the change is committed, or the task stopped with a report of an extension defect or a companion failure.</done>
</task>

<task type="auto">
  <name>Task 3: Record the 1.8.0 floor in the docs, the decision log, and the changelog, then run the full gate</name>
  <precondition>Task 1's installed-version gate prints 1 in this checkout, and Task 2's suites passed on Pi 1.8.0.</precondition>
  <files>README.md, README.es.md, docs/json-output.md, docs/workflows-compatibility.md, docs/mcp-compatibility.md, AGENTS.md, .planning/codebase/STACK.md, .planning/PROJECT.md, .planning/BACKLOG.md, CHANGELOG.md</files>
  <read_first>README.md and README.es.md around line 38; docs/json-output.md lines 972-984; docs/workflows-compatibility.md lines 7, 251, and 254; docs/mcp-compatibility.md lines 9 and 11; AGENTS.md line 57; .planning/codebase/STACK.md lines 30-34; .planning/PROJECT.md line 2048, the D-PG1-15 row (line 2638), the D-CPR-01 row (line 2737, the style to follow), the D-NBC-13 row (line 2753), and the last line; .planning/BACKLOG.md lines 4136-4144 and one closed entry such as line 29; CHANGELOG.md lines 1-8; .agents/skills/changelog/rules/entries.md; .agents/skills/readme/SKILL.md; the simple-english and humanizer skills.</read_first>
  <action>
Find every current-floor statement again with the residual grep of the verify list. It lists 20 files at ecc1cef2. When this task is done, it must list only these five, whose lines state dated facts that stay true: .planning/PROJECT.md (the rows D-PG1-15, HOOKLATESS-D1, RELOADCMD-D1, and D-SKN-01, and the footer of 2026-11-19), .planning/STATE.md (the row of quick 261119-59e), and the three source comments that state Pi facts of that release (extensions/pi-claude-marketplace/bridges/agents/convert.ts, edge/browser/plugin-browser.ts, and shared/session-host.ts). If it shows a file that this plan does not name, update that file only if it states the current floor, and record it.

Edits, each the smallest accurate change, written in plain English (simple-english Plain mode, then the humanizer pass):
- README.md line 38 and README.es.md line 38 change in the same commit, with equal line counts (readme skill): the version becomes 1.8.0, so the lines end "1.8.0 or newer." and "1.8.0 o posterior.". No other README line changes.
- docs/json-output.md line 977: replace the Limitations paragraph about the entries of `session_start` and `resources_discover` with "In JSON and RPC mode, Pi streams the entries that `session_start` and `resources_discover` handlers append, before the output of the first command. RPC clients can also retrieve them with `get_entries`. To read one command's output, select its payloads by `origin`, as the examples above do." It states what Task 1's `assertStartupProof` checks; if that test had to assert another order, state the order it asserts and keep the first clause. On line 983, replace the item about startup memory in the list of what both runs check with "streamed startup entries".
- docs/workflows-compatibility.md: on line 7, the behavioral scenarios drive the engine inside Pi 1.8.0; on line 251, the extension peers on `@earendil-works/pi-coding-agent >=1.8.0`; on line 254, the marketplace requires Pi 1.8.0, and the reader installs Pi 1.8.0 or a newer version first. The spike lines that name Pi 1.5.0 stay.
- docs/mcp-compatibility.md, now that Task 2's integration and cucumber runs passed on 1.8.0: on lines 9 and 11, each of the four Pi version mentions becomes Pi 1.8.0. Nothing else in the file changes, because the planning-time comparison of the cited Pi sources (Context) found no stated behavior that changed. If while editing you find a statement that the 1.8.0 source contradicts, leave the whole file unchanged and report the statement with the 1.8.0 code as a finding.
- AGENTS.md line 57 and .planning/PROJECT.md line 2048 get the same text: "- **Pi API:** `@earendil-works/pi-coding-agent` peer dependency, pinned to `>=1.8.0` (dev `^1.8.0`, D-PFL-01), which meets the NFR-11 floor-pinning SHOULD".
- .planning/codebase/STACK.md line 32: the pi-coding-agent entry reads "peer dep `>=1.8.0`, also a dev dep".

Decision record (D-PFL-01; the `--map-model` table of D-PG1-15 stands):
- In the D-PG1-15 row, inside the header parenthesis, change "closes AGENT-06)" to "closes AGENT-06; Pi floor superseded by D-PFL-01 on 2026-12-09)", and change its Outcome cell to "-- Locked (maintainer decision 2026-11-19). Amended 2026-12-09 by D-PFL-01: the Pi floor is 1.8.0. The `--map-model` table stands." Leave its body as written.
- Insert one new row directly after the D-NBC-13 row, before the blank line and `## Evolution`, on one line, in the Decision, Rationale, Outcome form of the D-CPR-01 row. Decision cell: "**D-PFL-01 (maintainer decision 2026-12-09, quick 261209-chk; supersedes the Pi floor of D-PG1-15, amends the NFR-11 floor): Pi 1.8.0 is the floor**: The peer range of `@earendil-works/pi-coding-agent` is `>=1.8.0`. The dev pins are `^1.8.0` for pi-coding-agent and pi-tui and exactly `1.8.0` for pi-ai, because Pi pins its own pi-ai exactly and the cucumber faux provider shares that copy. The floor fixture `test/e2e/pi-peer-floor` pins pi-coding-agent `1.8.0`. `package.json`, the lock root, both READMEs, `AGENTS.md`, `docs/workflows-compatibility.md`, and `docs/mcp-compatibility.md` name the floor. The companion floors stay as they were: pi-subagents `>=0.88.1` (D-CPR-01), pi-mcp-adapter `>=7.0.1`, and pi-dynamic-workflows `>=3.15.0`. The `--map-model` table of D-PG1-15 stands." Rationale cell: "The maintainer chose to require a Pi on which this extension works best. From Pi 1.6.0, the JSON and RPC streams carry the entries that the extension appends while Pi starts, and an RPC `new_session` runs the extension's load once, which settles DBLEMIT-01. Evidence: `test/architecture/peer-floor.test.ts`, `test/e2e/pi-json-output.test.ts`, and the new-session rows of `features/plugin/autoapply.feature`." If Task 2 did not change the doubled rows, leave out the clause about `new_session` and the autoapply evidence. Outcome cell: "-- Locked (maintainer decision 2026-12-09)".
- After the last `_Last updated: ..._` line, add a blank line and "_Last updated: 2026-12-09 after the maintainer decision D-PFL-01 raised the Pi floor to 1.8.0. It supersedes the Pi floor of D-PG1-15 and amends the NFR-11 floor._"
- .planning/BACKLOG.md, only if Task 2 changed the doubled rows: close DBLEMIT-01 in the file's closed form. Its heading becomes "## ~~DBLEMIT-01: every load row prints twice in a new session~~ -- CLOSED", and a new first paragraph reads "Closed 2026-12-09 by D-PFL-01. Pi 1.6.0 and later bind the extension once on an RPC `new_session`, so a load reports each row once, and the scenarios state one pass. SSDEDUP-01 still holds the removal of the hooks bridge's SessionStart dedupe." Leave SSDEDUP-01 and every other entry as written.

CHANGELOG.md. Insert one top-level entry as the first bullet under `## [Unreleased]` (line 5), in the changelog skill's shape: a top line that stands on its own (at most 40 words, at most 25 words a sentence, no semicolon, active voice), then a blank line, then sub-bullets indented two spaces, then a blank line before the existing bullet. Top line: "- This extension now needs Pi 1.8.0 or newer. Update Pi first if yours is older." Sub-bullets, each only when its proof landed: "  - In `--mode json` and RPC mode, the output now includes what the extension reports while Pi starts." (Task 1's startup proof) and "  - A new RPC session now shows each load result once instead of twice." (Task 2's change to the doubled rows). The entry ends at the top line's final period with no pull request number: the PR does not exist yet, and the orchestrator adds the number later.

Run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files <each file this task changed>` (mdformat and markdownlint format the Markdown) and restage until it is clean. Commit with the title `docs: record the Pi 1.8.0 floor`. docs/json-output.md is a build input, so the hook runs `check:commit`.

Full gate, the trial that decides whether the raise ships. In this checkout, with the installed-version gate at 1, run `npm run check` with the 2400-second limit: start it once in the background and wait for its completion notification. Then run `npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts` and `npm run test:e2e`. For each, record the command, exit status, commit, Node version, the installed-version gate output, and the log path. If either fails, apply the drift rule, commit any fix under its own `test:` or `fix:` title, and run the failed gate again; a defect in the extension stops the task with a report.

SUMMARY. Write the SUMMARY with the legitimacy output, Task 1's red evidence, the trial results and each drift fix with its Pi CHANGELOG line, each commit hook result, both lock deltas, the gate record, and the findings for the orchestrator: SSDEDUP-01's trigger is met (its dedupe removal is a production change outside this task); RPCENDNOTICE-01 rests on the double bind; any lock change outside the expected delta; any environment-only failure. Include a `## Threat Flags` section, as AGENTS.md requires (for example "None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.").
  </action>
  <verify>
    <automated>files=$(git grep -l -I '1\.5\.1' -- . ':!*package-lock.json' ':!CHANGELOG.md' ':!.planning/milestones/**' ':!.planning/quick/**' ':!.planning/research/**' ':!docs/research/**' ':!docs/prd/**'); rc=$?; test "$rc" -le 1 && grep -c . <<< "$files" # [HEAD=20 EXPECT==5 @ecc1cef2]</automated>
    <automated>sed -n 38p README.md | grep -c '1\.8\.0 or newer' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>sed -n 38p README.es.md | grep -c '1\.8\.0 o posterior' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>test "$(wc -l < README.md)" = "$(wc -l < README.es.md)" && { sed -n 38p README.md; sed -n 38p README.es.md; } | grep -c '1\.8\.0' # [HEAD=0 EXPECT==2 @ecc1cef2]</automated>
    <automated>grep -cF 'are not streamed in JSON or RPC mode' docs/json-output.md # [HEAD=1 EXPECT==0 @ecc1cef2]</automated>
    <automated>grep -cF 'startup memory without streaming' docs/json-output.md # [HEAD=1 EXPECT==0 @ecc1cef2]</automated>
    <automated>grep -cF 'Pi streams the entries that `session_start` and `resources_discover` handlers append' docs/json-output.md # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -cF 'streamed startup entries' docs/json-output.md # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -o 'Pi 1\.8\.0' docs/workflows-compatibility.md | wc -l # [HEAD=0 EXPECT==3 @ecc1cef2]</automated>
    <automated>grep -cF '>=1.8.0' docs/workflows-compatibility.md # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -c '1\.5\.1' docs/workflows-compatibility.md # [HEAD=3 EXPECT==0 @ecc1cef2]</automated>
    <automated>grep -o 'Pi 1\.8\.0' docs/mcp-compatibility.md | wc -l # [HEAD=0 EXPECT==4 @ecc1cef2]</automated>
    <automated>grep -c 'Pi 1\.5\.1' docs/mcp-compatibility.md # [HEAD=2 EXPECT==0 @ecc1cef2]</automated>
    <automated>grep -cF 'pinned to `>=1.8.0` (dev `^1.8.0`, D-PFL-01)' AGENTS.md # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -cF 'pinned to `>=1.8.0` (dev `^1.8.0`, D-PFL-01)' .planning/PROJECT.md # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -cF 'peer dep `>=1.8.0`' .planning/codebase/STACK.md # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -A1 '^| \*\*D-NBC-13 ' .planning/PROJECT.md | grep -c '^| \*\*D-PFL-01 ' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep '^| \*\*D-PG1-15 ' .planning/PROJECT.md | grep -c 'closes AGENT-06; Pi floor superseded by D-PFL-01 on 2026-12-09)' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep '^| \*\*D-PG1-15 ' .planning/PROJECT.md | grep -cF 'Amended 2026-12-09 by D-PFL-01: the Pi floor is 1.8.0.' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>tail -1 .planning/PROJECT.md | grep -c 'D-PFL-01' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>grep -c '^## ~~DBLEMIT-01: every load row prints twice in a new session~~ -- CLOSED$' .planning/BACKLOG.md # runs only when Task 2 changed the doubled rows [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>sed -n 5p CHANGELOG.md | grep -c 'Pi 1\.8\.0 or newer' # [HEAD=0 EXPECT==1 @ecc1cef2]</automated>
    <automated>sed -n 5p CHANGELOG.md | grep -c '(#' # [HEAD=1 EXPECT==0 @ecc1cef2]</automated>
    <automated>npm run check</automated>
    <automated>npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts && npm run test:e2e</automated>
  </verify>
  <acceptance_criteria>
    - The residual grep lists exactly the five files of dated facts [HEAD=20 EXPECT==5 @ecc1cef2].
    - README.md names 1.8.0 on line 38 [HEAD=0 EXPECT==1 @ecc1cef2], README.es.md names it on line 38 [HEAD=0 EXPECT==1 @ecc1cef2], and the two keep equal line counts with both line-38 matches [HEAD=0 EXPECT==2 @ecc1cef2].
    - docs/json-output.md drops the sentence that startup entries are not streamed [HEAD=1 EXPECT==0 @ecc1cef2] and the Limitations phrase about startup memory [HEAD=1 EXPECT==0 @ecc1cef2], and states that Pi streams the startup entries [HEAD=0 EXPECT==1 @ecc1cef2] and names them as streamed startup entries [HEAD=0 EXPECT==1 @ecc1cef2].
    - docs/workflows-compatibility.md names Pi 1.8.0 three times [HEAD=0 EXPECT==3 @ecc1cef2] and `>=1.8.0` once [HEAD=0 EXPECT==1 @ecc1cef2], and no longer names the old floor [HEAD=3 EXPECT==0 @ecc1cef2].
    - docs/mcp-compatibility.md names Pi 1.8.0 four times [HEAD=0 EXPECT==4 @ecc1cef2] and the old floor nowhere [HEAD=2 EXPECT==0 @ecc1cef2], unless the SUMMARY reports a statement that the 1.8.0 source contradicts; then the file is unchanged and the orchestrator decides.
    - AGENTS.md [HEAD=0 EXPECT==1 @ecc1cef2] and PROJECT.md [HEAD=0 EXPECT==1 @ecc1cef2] carry the same Pi API line, and STACK.md names `>=1.8.0` [HEAD=0 EXPECT==1 @ecc1cef2].
    - The D-PFL-01 row directly follows D-NBC-13 [HEAD=0 EXPECT==1 @ecc1cef2]; the D-PG1-15 header [HEAD=0 EXPECT==1 @ecc1cef2] and Outcome [HEAD=0 EXPECT==1 @ecc1cef2] record the amendment; the last line of PROJECT.md is the new footer [HEAD=0 EXPECT==1 @ecc1cef2]; DBLEMIT-01 is closed when Task 2 changed the doubled rows [HEAD=0 EXPECT==1 @ecc1cef2].
    - Line 5 of CHANGELOG.md is the new top line [HEAD=0 EXPECT==1 @ecc1cef2] with no PR number [HEAD=1 EXPECT==0 @ecc1cef2], within the changelog skill's limits.
    - The pre-commit run is clean, the commit hook passes, and `npm run check` and `npm run test:e2e` exit 0 on the final commit with Pi 1.8.0 installed, recorded in the SUMMARY.
    - The SUMMARY exists with the findings and a `## Threat Flags` section.
  </acceptance_criteria>
  <done>Every current-floor statement says 1.8.0; PROJECT.md records D-PFL-01 and amends D-PG1-15; CHANGELOG.md has the entry; the full gate and the e2e suite pass on the final tree with Pi 1.8.0 installed; the SUMMARY is written.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| npm registry to node_modules and both lockfiles | Published Pi 1.8.0 code and seven new transitive versions enter the dev, test, and CI runtime; the peer range tells users which Pi to run. |
| Pi output stream to JSON and RPC consumers | From Pi 1.6.0, the entries that the extension appends during startup reach stdout in JSON and RPC mode. |
| Test expectations to the merge decision | A trial that edits expectations could hide a regression, and a green gate must have run with Pi 1.8.0 installed. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261209-chk-01 | Tampering | `package-lock.json` and `test/e2e/pi-peer-floor/package-lock.json` | medium | mitigate | npm writes both locks (`npm install`, `install --package-lock-only`), never a hand edit and never `npm dedupe`. Task 1 compares the changed entries with the planning-time deltas and reports any other change. `npm ci` in CI checks every integrity hash. |
| T-261209-chk-02 | Repudiation | Gate evidence for Pi 1.8.0 | medium | mitigate | Each gate record carries the installed-version gate output. A checkout whose node_modules predates the lock runs `npm install --ignore-scripts` and that gate before `npm run check` (parent handoff). The e2e floor test proves a clean 1.8.0 install. |
| T-261209-chk-03 | Tampering | Test and scenario expectations that the trial changes | medium | mitigate | An expectation changes only when a Pi CHANGELOG line explains it, and the SUMMARY records each change with that line. No test is skipped, weakened, quarantined, or deleted, and DRV-01 stays. The MCP-row, duplicate-row, and double-bind gates pin the exact edits, and an extension defect stops the task. |
| T-261209-chk-04 | Denial of service | Launch of a `--map-model` agent | low | mitigate | Task 1's catalog probe proves all four mapped targets in Pi 1.8.0's `anthropic` catalog, and the `--map-model` list scenario runs on 1.8.0. |
| T-261209-chk-05 | Information disclosure | Startup entries in the JSON and RPC streams | low | accept | They are the payloads that the TUI already shows and `get_entries` already returns; only the time they reach stdout changes, and the stream goes only to the process that started Pi. |
| T-261209-chk-SC | Tampering | npm package inputs: eight `@earendil-works` packages at 1.8.0 and seven transitive version changes | high | mitigate | Existing names at a maintainer-selected version, with no new package name. Legitimacy verified at planning time (audit table in Context) and checked again by Task 1 before any install: repository, maintainers, integrity, no install scripts, and SLSA provenance for the three direct Pi packages (P1-DC-21 practice). Every install uses `--ignore-scripts`. Any lock change outside the expected delta is reported. |
</threat_model>

<verification>
- Task 1: the floor test, both lock gates, the installed-version gate, the catalog probe, `npm run typecheck`, the e2e json-output test on both runtimes, the `--map-model` list scenario, and `npm run test:integration` pass on Pi 1.8.0.
- Task 2: `npm run test:integration`, `npm run test:cucumber` (adapter and builtin), and `npm run test:e2e` pass on Pi 1.8.0; the MCP-row, duplicate-row, double-bind, and streaming gates hold; each change is traced to a Pi CHANGELOG line.
- Task 3: the doc and record gates hold, and `npm run check` (2400-second limit) and `npm run test:e2e` exit 0 on the final tree with Pi 1.8.0 installed.
- Commit messages follow the committing skill and name no GSD milestone, phase, plan, or quick ID.
</verification>

<success_criteria>
- The package declares and locks Pi 1.8.0 (peer `>=1.8.0`, dev `^1.8.0`, pi-ai `1.8.0`) with one pi-ai copy, and the companion floors are unchanged.
- The extension loads on a clean Pi 1.8.0 floor install, and the e2e startup proof shows streamed startup entries on both runtimes.
- The integration suite, both cucumber profiles, `npm run check`, and `npm run test:e2e` pass on Pi 1.8.0, with every expectation change traced to a Pi change; or the task stopped with a report of an extension defect or a companion failure.
- The READMEs, the JSON output, workflows, and MCP compatibility docs, AGENTS.md, STACK.md, and PROJECT.md state 1.8.0 wherever they state the current floor or the Pi version the suites run; dated and archived records are unchanged.
- D-PFL-01 is recorded, D-PG1-15 records the amendment, and CHANGELOG.md has one Unreleased entry with no PR number.
</success_criteria>

<parent_handoff>
The executor commits three times, more only if the final gate needs a drift fix, and edits neither STATE.md nor ROADMAP.md.

If the executor ran in a linked worktree, the merge does not update the main checkout's node_modules, which still holds Pi 1.5.1. After merging, in the main checkout: run `npm install --ignore-scripts`; confirm that Task 1's installed-version gate prints `pi-coding-agent@1.8.0 pi-ai@1.8.0 pi-tui@1.8.0 nested=0`; run `npm run check` with the 2400-second limit; then run `npm --prefix test/e2e/pi-peer-floor ci --ignore-scripts` and `npm run test:e2e`. Record the command, exit status, merged commit, Node version, and log path of each, as AGENTS.md "Build verification" requires for a quick task that commits build inputs. A gate run with Pi 1.5.1 installed is not evidence for this change. If the executor ran on the main working tree, its Task 3 gate is that gate.

Before the pull request: append the PR number token to the top line of the new CHANGELOG entry once the PR exists, and offer the maintainer the version bump in package.json, sonar-project.properties, and package-lock.json.

Findings to route: SSDEDUP-01's trigger is met, so the hooks bridge's SessionStart dedupe and its two unit cases in test/bridges/hooks/event-router.test.ts can go, which is a production change outside this task; RPCENDNOTICE-01 rests on the double bind that Pi 1.6.0 fixed.
</parent_handoff>

<output>
Create `.planning/quick/261209-chk-raise-the-pi-floor-to-1-8-0-peer-pi-codi/261209-chk-SUMMARY.md` when done. It must include a `## Threat Flags` section (AGENTS.md).
</output>
