---
quick_id: 261207-tj8
phase: quick-261207-tj8
plan: 01
subsystem: mcp
tags: [mcp, pi-mcp-adapter, claude-project-dir, upstream-parity, legacy-fence]
status: complete
requires: []
provides:
  - applyMcpAdapterEnv exports a working directory that only ends in the start of a pi-mcp-adapter marker
  - restored @adapter-only outline with control row q
  - RMV-06 fence entry for PARTIAL_MARKER_TAIL
affects: [extensions/pi-claude-marketplace/shared/session-env.ts, eslint.config.js, docs]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/session-env.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/shared/session-env.test.ts
    - test/integration/adapter-expansion-conformance.test.ts
    - features/mcp-server/configuration.feature
    - eslint.config.js
    - docs/env-vars.md
    - docs/mcp-compatibility.md
decisions:
  - Export CLAUDE_PROJECT_DIR for any directory name except one that holds a whole marker (`$env:` / `{env:`), for Claude Code parity; earlier-release mcp.json entries without a split token are accepted and removed by `/claude:plugin reset` (RMV-06, RST-05)
worktree:
  path: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-af85af780d6cf4687
  branch: worktree-agent-af85af780d6cf4687
  base: fdd995780c6c34596404c756f83f37768b7c6134
plan_head_before: fdd995780c6c34596404c756f83f37768b7c6134
plan_head_after: fb3df9f6
commits: 3
actuals:
  tasks: 2
  commits: 3
completed: 2026-12-08
---

# Quick 261207-tj8: Always export CLAUDE_PROJECT_DIR (Claude Code parity) Summary

A project directory whose name ends in `$`, `{`, `$e`, `$en`, `$env`, `{e`, `{en`, or `{env` now reaches pi-mcp-adapter servers as `CLAUDE_PROJECT_DIR`. Only a name that holds `$env:` or `{env:` is still skipped (AVAR-05). The `@adapter-only` outline with control row `q` is back and was shown red before the change. The guard name is fenced again (RMV-06, RMV-07), and both docs match the code.

Worktree: `/home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-af85af780d6cf4687`, branch `worktree-agent-af85af780d6cf4687`, base `fdd995780c6c34596404c756f83f37768b7c6134`.

## Commits

| SHA | Title | Files | Hook |
|-----|-------|-------|------|
| `1d6426e5` | fix(mcp): export a project dir that ends in a marker start | the 5 Task 1 files | all passed, `npm run check:commit` Passed |
| `3610a7d5` | chore(lint): fence the removed marker tail guard | eslint.config.js | all passed, `npm run check:commit` Passed (whole-tree ESLint with the new fence: RMV-07 proof) |
| `fb3df9f6` | docs(mcp): say a project dir that ends in a marker start is exported | docs/env-vars.md, docs/mcp-compatibility.md | all passed (mdformat, markdownlint-cli2, texthooks, gitlint); check:commit skipped (no build input) |

## Starting values

HEAD `fdd995780c6c34596404c756f83f37768b7c6134`, Node `v26.14.0`. `node_modules` was present as a real directory (no `npm ci` needed).

| Gate | Start | After Task 1 | After Task 2 |
|------|-------|--------------|--------------|
| G1 | 2 | 0 | 0 |
| G2 | 0 | 1 | 1 |
| G3 | 0 | 1 | 1 |
| G4 | 0 | 1 | 1 |
| G5 | 1 | 2 | 2 |
| G6 | 1 | 0 | 0 |
| G7 | 0 | 1 | 1 |
| G8 | 0 | 1 | 1 |
| G9 | 0 | 1 | 1 |
| G10 | 1 | 0 | 0 |
| G11 | 0 | 1 | 1 |
| G12 | 0 | 1 | 1 |
| G13 | 1 | 0 | 0 |
| G14 | 0 | 1 | 1 |
| G15 | 0 | 1 | 1 |
| G16 | 0 | 1 | 1 |
| G17 | 1 | 1 | 0 |
| G18 | 1 | 1 | 0 |
| G19 | 0 | 0 | 1 |
| G20 | 1 | 1 | 0 |
| G21 | 0 | 0 | 1 |
| G22 | 1 | 1 | 0 |
| G23 | 1 | 1 | 0 |
| G24 | 0 | 0 | 1 |
| G25 | 0 | 0 | 1 |
| G26 | 0 | 0 | 1 |
| G27 | 0 | 0 | 1 |
| G28 | eslint.config.js, shared/session-env.ts | eslint.config.js | eslint.config.js |

Unchanged counts: `^  Scenario` lines in configuration.feature 26 -> 26; `project subdirectory` lines 1 -> 1; `does not export the cwd` lines 1 -> 1.

All start values matched the planner's HEAD values. `eslint.config.js` had not changed after `fdd99578`, so every reverse patch applied with `git apply -R --check` passing (no hand edits needed).

## AVAR-03 confirmation

(a) `grep -rn 'adapterFieldEncoder(' extensions/pi-claude-marketplace` printed exactly two lines: the definition `bridges/mcp/substitute.ts:65` and the call `bridges/mcp/stage.ts:490` in `adapterSubstitution`.

(b) `grep -rln 'mcpAdapterJsonPath'` printed the six expected files. Write sites of `mcp-adapter.json`:

| File | Write site | Class |
|------|-----------|-------|
| `bridges/mcp/stage.ts` | `commitPreparedMcp` (`atomicWriteJson`, l.685), `replacePreparedMcp` (`atomicWriteJson`, l.741) | writes `_nextDoc`, built by `stampServers({... ...adapterSubstitution(input) })` (l.586-590), whose encoder is `adapterFieldEncoder` -> `substituteAndInject` with the split token |
| `bridges/mcp/stage.ts` | `restoreFile` (`writeFileAtomic`, l.715) | restores saved prior bytes |
| `orchestrators/plugin/prune-rollback.ts` | `writeFileAtomic` of snapshots/backups (l.297, 466 manifest, 519) | restores saved bytes (snapshot of `mcpAdapterJsonPath`, l.436) |
| `orchestrators/reconcile/option-withhold.ts` -> `bridges/mcp/option-withhold.ts` | `syncWithheldOptionServers` (`atomicWriteJson`, l.174) | `nextEntry` only withholds/restores (`disabled` with the saved value in the marker) |
| `bridges/mcp/unstage.ts` | `unstageTarget` (`atomicWriteJson`, l.169) | removes the owner's entries (`withPluginServersKeepingChoices(..., {})`) |
| `orchestrators/reset/sweep.ts` | `removeOwnedMcpEntries` -> `unstageAllOwnedMcpServers` | removes entries |
| `bridges/mcp/adapter-doc.ts` | `withPluginServersKeepingChoices` (pure builder, no write of its own) | writes back the user's own overrides/choices within the above writers' documents |
| `bridges/mcp/builtin-entry.ts` | none | uses the built-in encoder; writes no `mcp-adapter.json` |
| `persistence/locations.ts` | none | path definition only |

No site writes plugin text into `mcp-adapter.json` without `adapterFieldEncoder`.

(c) `node --import scripts/isolated-pi-home.mjs --test --test-name-pattern 'AVAR-03: guards' test/bridges/mcp/adapter-escape.test.ts`: exit 0, 20 pass, 0 fail (includes "AVAR-03: guards ${completion} after a reference" cases, e.g. `_x`, `0`, `}`).

## Failing without the change

With only the feature hunk reversed (code still at `fdd99578`):

`npm run test:cucumber:profile -- --profile adapter --name 'ends in the start of a pi-mcp-adapter marker' features/mcp-server/configuration.feature` -> exit status 1.

- `5 scenarios (1 passed, 4 failed)`, `65 steps (61 passed, 4 failed)`
- Row `q` (configuration.feature:481): passed.
- Row `$` (:482): failed at `Then the model receives these calls:`; actual `mcp returned: echo:ping`, expected `mcp returned: {project dir}/p$:echo:ping`.
- Row `$en` (:483): failed at the same step; actual `mcp returned: echo:ping`.
- Row `{` (:484): failed at the same step; actual `mcp returned: echo:ping`.
- Row `{env` (:485): failed at the same step; actual `mcp returned: echo:ping`.

No Pi start timeout or other failure.

## Green runs (Task 1 `<verify>`)

| Command | Exit | Deciding line |
|---------|------|---------------|
| unit: session-env.test.ts + adapter-escape.test.ts | 0 | `tests 114, pass 114, fail 0` |
| `node scripts/install-test-peers.mjs` | 0 | - |
| integration: adapter-expansion-conformance.test.ts | 0 | `tests 80, pass 80, fail 0`; "AVAR-03 / AVAR-05: a cwd tail ... is exported and leaks no credential" passed; `sentinel-ANTHROPIC_API_KEY` appears 0 times in the log |
| cucumber adapter, configuration.feature | 0 | `27 scenarios (27 passed)`, `342 steps (342 passed)` |
| cucumber builtin, configuration.feature | 0 | `23 scenarios (23 passed)`, `292 steps (292 passed)` |

Task 2 `<verify>`: `npm run lint` exit 0; `pre-commit run --files eslint.config.js docs/env-vars.md docs/mcp-compatibility.md` exit 0; G28 prints only `eslint.config.js`; `grep -cF '"PARTIAL_MARKER_TAIL", // RMV-06' eslint.config.js` = 1.

## Converted tests

| Test / scenario | Old expectation | New expectation |
|-----------------|-----------------|-----------------|
| session-env.test.ts loop over `/work/$env:HOME`, `/work/{env:SECRET}` "AVAR-01: does not export the cwd ..." | was one loop over 10 dirs (2 whole markers + 8 tails), all `false` / unset | now only the 2 whole markers: `false`, `CLAUDE_PROJECT_DIR` unset, `PI_CLAUDE_MARKETPLACE_EMPTY` `""` (unchanged expectation) |
| session-env.test.ts "AVAR-01 / AVAR-03: exports the cwd ${cwd}, which ends in the start of a marker" (8 tails) | `false`, `CLAUDE_PROJECT_DIR` undefined | `true`, `CLAUDE_PROJECT_DIR` = cwd, `PI_CLAUDE_MARKETPLACE_EMPTY` `""` |
| adapter-expansion-conformance.test.ts "AVAR-03 / AVAR-05: a cwd tail that plugin text after ${CLAUDE_PROJECT_DIR} could complete into a marker is exported and leaks no credential" (was "AVAR-05: ... completes into a marker leaks no credential") | `exported: false`, output `${completion}ANTHROPIC_API_KEY}` | `exported: true`, output `${cwd}${completion}ANTHROPIC_API_KEY}` |
| configuration.feature outline "A project directory whose name ends in the start of a pi-mcp-adapter marker reaches the server as CLAUDE_PROJECT_DIR (AVAR-01, AVAR-03)" (was "... does not reach ... (AVAR-01, AVAR-05)") | rows `$`, `$en`, `{`, `{env`: `mcp returned: echo:ping` | rows `q`, `$`, `$en`, `{`, `{env`: `mcp returned: {project dir}/p<tail>:echo:ping` |

`test/index.test.ts` "AVAR-01: session_start removes CLAUDE_PROJECT_DIR for a working directory holding an adapter variable marker" (`/work/{env:SECRET}`) is unchanged.

## Fence check

- `LEGACY_NAMES`: `"PARTIAL_MARKER_TAIL", // RMV-06: the removed partial marker tail guard of AVAR-01.` is again the last entry (after `manifestContentKey`). The comment above `const REPOSITORY_ROOT` now ends with the list of names current code uses ("...and reset's readers) are not listed."); the "Nor is PARTIAL_MARKER_TAIL ..." sentence is gone.
- `LEGACY_TEXTS` (`"generated by pi-claude-marketplace"`, `"mcp-migration"`): no change. The guard had no string of its own; its debug text is now the whole-marker text, which is current.
- `LEGACY_MODULES` (six removed/legacy module paths): no change. The guard lived in `shared/session-env.ts`, which is a current module and stays.
- Files where `local/no-legacy-name` is off (`orchestrators/reset/legacy/**` and seven reset tests): no change. `shared/session-env.ts` and the conformance test are not in the list and need not be. `PARTIAL_TRIGGER_CWDS` and `PartialTriggerCwd` in the conformance test are current names and do not match the whole-name `PARTIAL_MARKER_TAIL`.
- The commit hook's ESLint over the tree and the separate `npm run lint` both passed with the entry in place.

## Stragglers

No file outside `files_modified` changed.

- `git grep -n 'PARTIAL_MARKER_TAIL' -- docs 'README*.md' .planning/codebase`: no output (exit 1).
- `git grep -n -F 'ends in `$`' -- docs 'README*.md' .planning/codebase`: two lines, both in docs/mcp-compatibility.md:
  - `:601`, the restored sentence "If the directory name only ends in `$`, ..." (expected).
  - `:591`, the pre-existing split-token rule ("The token goes in front of the reference if the text before it ends in `$`, `{`, or the start of `$env` or `{env` ..."), from `94160614`. It describes the install's split token, not the removed guard, and is still correct, so it was left as is. The plan expected only `:601`; this is a grep-literal overlap, not a straggler.

## Orphans

None. The guard constant was the only symbol the change removed, and the `check:commit` fallow run (dead code, cycles, dupes) passed on both build-input commits.

## Design choices

1. Reversed `9365bfc9` file by file with `git apply -R` (each `--check` passed); no hand edits were needed.
2. Restored the fence entry (RMV-06) and removed the "why not listed" sentence.
3. Outline keeps rows `q`, `$`, `$en`, `{`, `{env`; unit and conformance tests cover all eight tails.
4. No CHANGELOG edit (draft below).
5. No D-NBC ID in code.
6. Added the one remedy sentence to docs/mcp-compatibility.md: "Plugin entries that an earlier release wrote to `mcp.json` have no split token, so their plugin text can complete such an ending. To remove those entries, run `/claude:plugin reset`."

Decision paragraph in `applyMcpAdapterEnv`'s doc comment, in the plan's order: whole marker not exported (AVAR-05); the skip removes the previous value and returns `false`; a name that only ends in a marker start is exported because Claude Code expands the reference for every directory name; the split token (AVAR-03, `bridges/mcp/adapter-escape.ts`); earlier-release `mcp.json` entries "have no split token", are exported for too (RMV-06), and `/claude:plugin reset` removes them (RST-05); children inherit both values. Wrapped within 80 columns.

## For the PR

Draft CHANGELOG line: "A project directory whose name ends in `$`, `{`, or the start of `$env` or `{env` now gives MCP servers `CLAUDE_PROJECT_DIR`, as Claude Code does. Releases 0.20.0 and later did not set the variable for such a directory."

## Deviations from Plan

None in the code, tests, or docs. Environment notes:

- The worktree-isolation sandbox refused compound git commands, so patch files were written to the session scratchpad instead of `$(git rev-parse --git-dir)` (the plan allows either), and `git commit` ran in the foreground without output redirection. All three commits succeeded.
- The sandbox also refused writes outside the worktree, so this SUMMARY could not be written at the main-checkout path the dispatch named. It was written to the executor's scratchpad for the orchestrator to copy into `.planning/quick/261207-tj8-always-export-claude-project-dir-claude-code-parity-remove-t/261207-tj8-SUMMARY.md`.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-261207-tj8-01 is mitigated as planned (all writers use `adapterFieldEncoder`; conformance shows no `sentinel-ANTHROPIC_API_KEY` for the eight tails), T-261207-tj8-02 is accepted and stated in the code comment and the compatibility doc, T-261207-tj8-03 holds (whole-marker check kept and tested), and T-261207-tj8-04 holds (all node runs used `scripts/isolated-pi-home.mjs`; cucumber scenarios use their own sandbox homes; the real `~/.pi/agent` was not touched).

## Self-Check: PASSED

- Commits `1d6426e5`, `3610a7d5`, `fb3df9f6` exist on `worktree-agent-af85af780d6cf4687` (`git log --oneline fdd99578..HEAD` lists exactly these three).
- `git show --stat 1d6426e5` lists exactly the five Task 1 files; `3610a7d5` only `eslint.config.js`; `fb3df9f6` only the two docs.
- Working tree clean after the last commit.
