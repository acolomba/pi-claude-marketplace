---
phase: quick-261212-n4t
plan: 01
subsystem: dependencies
status: complete
tags: [pi-subagents-floor, dependencies, mcp, openUi, docs]
requires: []
provides:
  - pi-subagents optional peer floor >=0.89.2 (package.json, lock root, suite version, dev launcher pin)
  - openUi false as a recorded default on every stdio and remote plugin server entry for pi-mcp-adapter
  - amended D-CPR-01 and D-PG9-07, updated D-PFL-01 sentence, closed BACKLOG MCPOPENUI-01
affects: [package.json, package-lock.json, domain/mcp-server-features.ts, features/mcp-server, docs/mcp-compatibility.md, .planning/PROJECT.md]
actuals:
  tokens: 43293
  tasks: 3
  commits: 3
plan_head_before: b9561c9a
plan_head_after: d1295758af5f24cc8692a945439e01927078843f
tech-stack:
  added: []
  patterns:
    - an adapter-entry default is proven through the existing scenarios' mcp-adapter.json docstrings and initialize rows (D-PG9-01 precedent)
key-files:
  created: []
  modified:
    - package.json
    - package-lock.json
    - test/integration/optional-peer-suite-versions.json
    - test/architecture/peer-floor.test.ts
    - scripts/pi.sh
    - extensions/pi-claude-marketplace/domain/mcp-server-features.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts
    - test/domain/mcp-server-features.test.ts
    - test/bridges/mcp/adapter-entry.test.ts
    - test/bridges/mcp/stage.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - test/architecture/integration-materialization-gate.test.ts
    - features/mcp-server/agent-grants.feature
    - features/mcp-server/companion-missing.feature
    - features/mcp-server/configuration.feature
    - features/mcp-server/invocation.feature
    - features/mcp-server/legacy-entries.feature
    - features/mcp-server/lifecycle.feature
    - features/mcp-server/listing.feature
    - features/mcp-server/options.feature
    - features/mcp-server/project-scope.feature
    - features/plugin/reset-removal.feature
    - docs/mcp-compatibility.md
    - README.md
    - README.es.md
    - .planning/codebase/STACK.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - CHANGELOG.md
key-decisions:
  - "D-CPR-01 amended: the pi-subagents floor is 0.89.2, which hashes openUi false into its MCP tool cache key as pi-mcp-adapter 7.0.1 does (nicobailon/pi-subagents#3311)"
  - "D-PG9-07 amended: every stdio and remote plugin server entry gets openUi false as a recorded default; a user's openUi wins (D-PG9-03)"
requirements-completed: [MCPOPENUI-01, PIFL-02, VER-02]
duration: ~95 min
completed: 2026-12-12
---

# Quick 261212-n4t Plan 01: pi-subagents 0.89.2 floor and the openUi default Summary

The pi-subagents floor is now 0.89.2, the first release that hashes `openUi: false` the way pi-mcp-adapter 7 does. With that in place, every stdio and remote plugin server entry for pi-mcp-adapter gets `openUi: false` as a recorded default. pi-mcp-adapter now declares no MCP Apps UI to plugin servers, which matches a Claude Code CLI session.

## Commits

| Task | Commit | Title | Hook |
| --- | --- | --- | --- |
| 1 | d33a5df4 | build(deps): raise the pi-subagents floor to 0.89.2 | passed (`npm run check:commit` ran, all pairs, because package.json was staged) |
| 2 | 9c522e43 | feat(mcp): write openUi false on every plugin server entry | passed (`npm run check:commit` ran) |
| 3 | d1295758 | docs: record the pi-subagents 0.89.2 floor and the openUi default | passed (npm-check skipped: no build input staged) |

## Task 1: floor and tracer proof

**Package legitimacy** (`npm view pi-subagents@0.89.2 name version repository.url maintainers dist.integrity scripts dist.attestations.provenance.predicateType --json`):

```json
{
  "name": "pi-subagents",
  "version": "0.89.2",
  "repository.url": "git+https://github.com/nicobailon/pi-subagents.git",
  "maintainers": ["nicopreme <nico.bailon@gmail.com>"],
  "dist.integrity": "sha512-fYJv5l1mfvVh/BPhbla0//FtNxrSSw2V3mOwbC5BJPWEWd/xHMFT4KnsaKWe33PmxfwsNjRo5wYl7XcgknKL9w==",
  "dist.attestations.provenance.predicateType": "https://slsa.dev/provenance/v1"
}
```

The values match the audit table. There is no `scripts` key, so the package has no install-time script.

**Premise gate:** 0 files on 0.88.1. On 0.89.2 it found 2 files: `bundle/chunk-AHGJSJYY.js` and `src/runs/shared/mcp-direct-tool-allowlist.js`. The cache gate (installed pi-subagents is 0.89.2) printed 1.

**Cache list diff** (`peers-before.txt` against `peers-after.txt`, 50 `name@version` entries each). The `--before` cutoff moved from 2026-11-13T07:21:28.163Z to 2026-11-21T06:00:59.963Z.

```
< jose@6.2.17          > jose@6.2.18
< pi-subagents@0.88.1  > pi-subagents@0.89.2
< strip-json-comments@5.0.3  > strip-json-comments@5.1.0
```

**Red evidence:** after the expectation edit, `test/architecture/peer-floor.test.ts` failed in exactly its two pi-subagents tests: the `>=0.89.2` peer and lock-root test, and the suite-version test. It passed after the range, lock, and suite changes.

**Lock delta:** `npm pkg set` plus `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` changed one line of package-lock.json, the root peer range (`git diff --numstat`: 1 1). Lock gate: 1.

**Gates:** range 1, lock 1, suite 1, pin 1, peer-floor file names 0.89.2 on 4 lines.

**Proof runs on pi-subagents 0.89.2, with the code unchanged:**
- `npm run test:integration`: exit 0.
- pi-subagents scenarios, adapter profile: 158 scenarios, all passed.
- pi-subagents scenarios, builtin profile: 29 scenarios, all passed.

Both runs include the real-child scenarios "A real background child runs its plugin tool hooks and completes" and "Explicit background and MCP grants keep a child in the background".

Executor note: the first cucumber attempt printed `0 scenarios` with exit 0. zsh does not word-split an unquoted `$P`, so the whole path list reached cucumber as one path that does not exist. That run checked nothing and does not count. The rerun with the paths split gave the counts above.

**Drift fixes:** none.

## Task 2: the openUi default

**Red evidence, unit tests** (before the source change). In `test/domain/mcp-server-features.test.ts`, these failed: the stdio and remote rows of the defaults table (D-PG9-01 untyped and stdio; D-PG9-02 sse, http, and streamable-http) and the new test "D-PG9-07: every stdio and remote server's defaults hold openUi false". In `test/bridges/mcp/adapter-entry.test.ts`, the retitled http test failed, as predicted. The other adapter-entry tests also failed on the same missing default once the shared constants moved. Each of those failures was the predicted delta.

**Red evidence, scenario:** "A scripted call through the mcp tool reaches the plugin's server and returns its result" (invocation.feature:10, adapter profile) failed on the `initialize` row only. The actual capabilities still held `"extensions":{"io.modelcontextprotocol/ui":{"mimeTypes":["text/html;profile=mcp-app"]}}`. The other 12 steps passed, and 1 was skipped. After the source change, all 14 steps passed.

**Gates:** defaults probe 1, `initialize` rows without the UI member 12, `"openUi": false` docstring lines **95** (predicted 96). `npm run test:modules` exit 0. `npm run test:unpaired` exit 0 (1068 tests). Direct coverage of `domain/mcp-server-features.ts` exit 0. `npm run check:features` exit 0. `npm run test:integration` exit 0.

**Docstring count 95, not 96:** in lifecycle.feature, the scenario "An update refuses a plugin server whose recorded default list holds a malformed member and leaves the file unchanged (PG-MCP-06, D-PG9-03)" has the user write over the marker with their own `defaultFields`, which has no `openUi`. The refused update leaves the file as it was. So the entry keeps the `"openUi": false` that the install wrote, but the marker keeps the user's `defaultFields` with no `openUi`. One expected `openUi` line is missing for that reason.

**Order exception:** in options.feature:510, "A reload disables in mcp-adapter.json a server that names a plugin option of a record whose options do not parse (D-PG10-25)", the load's option hold-back appends `disabled: true` after the defaults. So `"openUi": false` comes before `"disabled": true` in that entry, not just before the marker.

**Cucumber subsets:**
- Adapter subset: the first run had 510 of 512 scenarios passing. The 2 failures were the two cases above. After those fixes, options.feature and lifecycle.feature passed on both profiles: adapter 61 of 61, builtin 42 of 42.
- Builtin subset: 192 scenarios, all passed.

**Normalized-diff listing** (run before the commit): it shows only the old and new lifecycle.feature description lines and one added `"defaultFields": {` / `}` pair. That pair is the lifecycle marker that had no `defaultFields` and now holds only `openUi: false`.

**Changed expectations, per file:**

| File | Changed expectations |
| --- | --- |
| test/domain/mcp-server-features.test.ts | 2 defaults tables plus 1 test replaced (D-PG9-07 no-openUi test became the openUi-false test) |
| test/bridges/mcp/adapter-entry.test.ts | the 2 shared constants `STDIO_DEFAULT` and `REMOTE_DEFAULT`, plus 15 tests edited inline (4 JSON literals, 11 object or composed expectations, the retitled http test included) |
| test/bridges/mcp/stage.test.ts | 36 failing tests, through 34 marker sites plus the shared `ACME_ONLY_BYTES` and the AFILE-02 line array |
| test/orchestrators/plugin/install-flow-ledger.test.ts | 7 tests (9 marker sites) |
| test/orchestrators/plugin/reinstall-flow.test.ts | 2 tests |
| test/orchestrators/plugin/update-flow.test.ts | 3 tests (4 marker sites) |
| test/architecture/integration-materialization-gate.test.ts | 1 test |
| features/mcp-server/invocation.feature | 3 initialize rows |
| features/mcp-server/agent-grants.feature | 2 initialize rows |
| features/mcp-server/companion-missing.feature | 1 initialize row |
| features/mcp-server/listing.feature | 1 initialize row |
| features/mcp-server/project-scope.feature | 1 initialize row |
| features/mcp-server/configuration.feature | 1 initialize row, 10 entries (20 openUi lines) |
| features/mcp-server/lifecycle.feature | 3 initialize rows, 26 entries (51 openUi lines), and the description |
| features/mcp-server/options.feature | 10 entries (20 openUi lines) |
| features/mcp-server/legacy-entries.feature | 1 entry (2 openUi lines) |
| features/plugin/reset-removal.feature | 1 entry (2 openUi lines) |

No test was skipped, weakened, quarantined, or deleted. The edit scripts also touched two inputs by mistake: the document-level `serverChoices` markers in stage.test.ts D-08-02, and a foreign plugin's entry in ANAME-01. Both were reverted before the commit, so only expectations changed.

## Task 3: records and full gate

**Doc gates:** all hold. docs lines 9, 172, 183, 383, 491, and 527 are rewritten, and each gate prints 1. The Loading list has 12 bullets, and one `(#loading)` link is left. Both READMEs give 2 matches, and STACK.md gives 1. PROJECT.md: the D-CPR-01 title 1, the D-PG9-07 title 1, the amendment status cells 2, the D-PFL-01 sentence 1, and the footer 1. BACKLOG MCPOPENUI-01 is closed (1). CHANGELOG floor 1, openUi detail 1. The 0.88.1 residual is exactly 4 files: .planning/BACKLOG.md, .planning/PROJECT.md, CHANGELOG.md, and docs/mcp-compatibility.md.

**Full gate:**

| Field | Value |
| --- | --- |
| Command | `npm run check > check.log 2>&1; echo $?` (background) |
| Exit status | 0 |
| Commit | d1295758af5f24cc8692a945439e01927078843f |
| Node | v26.15.0 |
| Cache pi-subagents | 0.89.2 (cache gate 1) |
| Cucumber adapter | 2590 scenarios passed (32918 steps) |
| Cucumber builtin | 249 scenarios passed (3450 steps) |
| Direct coverage | Merged LCOV: coverage/direct.lcov (402 records) |
| Window | 2026-12-12T23:05:05Z to 23:19:54Z |
| Log | /tmp/claude-1000/s/280465064024/scratchpad/check.log |

**Drift fixes:** none. The only failures came from the default, and each one matched the predicted rule, with the two placement cases above.

## Deviations from Plan

1. **[Rule 1 - expectation] Docstring count 95, not 96.** In lifecycle.feature:519, the command leaves the file unchanged, and the user wrote that marker's `defaultFields`. The plan allows this when the case is named (see Task 2).
2. **[Rule 1 - expectation] `openUi` before `disabled` in options.feature:510.** The D-PG10-25 hold-back appends `disabled` after the defaults, so the default does not sit just before the marker.
3. **Changelog shape.** The two openUi sentences are sub-bullets of the Unreleased floor bullet, after its two Pi sub-bullets.

## Parent handoff

- No new scenario. The adapter `initialize` row of invocation.feature:10 failed without the change (red evidence above).
- The Loading bullet of docs/mcp-compatibility.md about the MCP Apps UI is deleted. Its facts are now in the parity paragraph (line 172).
- The CHANGELOG change is folded into the existing Unreleased floor bullet. If the Pi floor and this change ship in separate pull requests, split the bullet.
- Residuals for the PR description:
  - An entry that an earlier release wrote keeps declaring the UI until a command writes it again, such as `/claude:plugin reinstall`.
  - A project-scope server asks for approval again after that.
  - A user on pi-subagents below 0.89.2 whose entries are rewritten cannot launch agents granted plugin MCP tools under pi-mcp-adapter. Only the documented floor prevents this.
  - The parity-gaps residual T-09-09 / AR-09-02 is now mitigated for the entries this extension writes.
- Before the PR: append the PR number token to the Unreleased floor bullet, and offer the version bump.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits d33a5df4, 9c522e43, and d1295758 are ancestors of HEAD.
- Every key file listed above exists and is committed.
