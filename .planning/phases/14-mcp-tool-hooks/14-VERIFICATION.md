---
phase: 14-mcp-tool-hooks
verified: 2026-12-23T22:44:41Z
status: passed
score: 20/20 must-haves verified
covered_files:
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/INTEGRATIONS.md
  - .planning/codebase/STACK.md
  - .planning/phases/14-mcp-tool-hooks/14-01-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-01-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-02-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-02-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-03-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-03-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-04-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-04-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-05-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-05-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-06-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-06-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-07-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-07-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-08-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-08-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-09-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-09-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-10-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-10-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-11-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-11-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-12-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-12-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-13-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-13-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-14-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-14-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-15-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-15-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-16-PLAN.md
  - .planning/phases/14-mcp-tool-hooks/14-16-SUMMARY.md
  - .planning/phases/14-mcp-tool-hooks/14-CONTEXT.md
  - .planning/phases/14-mcp-tool-hooks/14-RESEARCH.md
  - .planning/phases/14-mcp-tool-hooks/14-REVIEW-FIX.md
  - .planning/phases/14-mcp-tool-hooks/14-REVIEW.md
  - .planning/phases/14-mcp-tool-hooks/14-SECURITY.md
  - .planning/phases/14-mcp-tool-hooks/14-UPSTREAM-PROBE.md
  - .planning/phases/14-mcp-tool-hooks/14-VALIDATION.md
  - .planning/upstream/pi-mcp-adapter-call-cancel.md
  - .planning/upstream/pi-mcp-adapter-calls-during-startup.md
  - .planning/upstream/pi-mcp-adapter-tool-error-text.md
  - AGENTS.md
  - CHANGELOG.md
  - docs/competitive-analysis/README.md
  - docs/competitive-analysis/anthara-pi-claude.md
  - docs/competitive-analysis/one-code-extension.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/mcp-compatibility.md
  - docs/output-catalog.md
  - docs/prd/parity-gaps-prd.md
  - docs/research/claude-hook-config-syntax.md
  - docs/research/claude-hook-handler-types.md
  - docs/research/claude-http-hooks.md
  - docs/research/claude-mcp-tool-hooks.md
  - docs/research/claude-skill-hooks.md
  - docs/research/parity-gaps/hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/late-session-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-compact.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-failure.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-input.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-need.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/mcp-tool-call.ts
  - features/hook/agent-install.feature
  - features/hook/compaction.feature
  - features/hook/handler-types.feature
  - features/hook/http-info.feature
  - features/hook/mcp-tool-failures.feature
  - features/hook/mcp-tool-hooks.feature
  - features/hook/mcp-tool-install.feature
  - features/hook/mcp-tool-sessions.feature
  - features/lib/hook-files.ts
  - features/lib/hook-mcp-tool-server.ts
  - features/skill/hooks.feature
  - features/step_definitions/hook/mcp-tool-hooks.steps.ts
  - features/step_definitions/hook/mcp-tool-sessions.steps.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/ended-result.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/late-session-start.test.ts
  - test/bridges/hooks/mcp-server-table.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/on-failure.test.ts
  - test/bridges/hooks/payloads/post-compact.test.ts
  - test/bridges/hooks/payloads/session-start.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/mcp-tool-answer.test.ts
  - test/domain/components/hooks/mcp-tool-failure.test.ts
  - test/domain/components/hooks/mcp-tool-input.test.ts
  - test/domain/components/hooks/mcp-tool-need.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/components/hooks/schema.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/mcp-implementation.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/resolver-types.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/integration/mcp-tool-call-conformance.test.ts
  - test/integration/mcp-tool-call-probe.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/mcp-verdict-read.test.ts
  - test/orchestrators/plugin/mcp-verdict.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/convergence.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/mcp-tool-call.test.ts
covered_digest: "v4:sha256:369149eaac403a160304bc642480024147a5f622488424064b677a4ba99249af"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 14: MCP Tool Hooks Verification Report

**Phase goal:** An `mcp_tool` hook calls the named tool of the named plugin server on each route that lets an extension call an MCP tool. A route that has no such call is a named Pi gap.
**Verified:** 2026-12-23T22:44:41Z, at `e01e7fe9`
**Status:** passed, 20/20, with 11 flagged prohibitions (see below)
**Re-verification:** No, this is the first verification

The goal is met. Under pi-mcp-adapter the hook calls the tool, and its answer acts on the session. Under Pi's built-in MCP the plugin reports the hook as unsupported. Changes that break the behavior in a scratch copy make the scenarios fail.

D-RG14-01 to D-RG14-05 were settled autonomously and wait for the maintainer's review. So do the three accepted risks of 14-SECURITY.md. This report does not treat any of them as approved.

## Goal achievement

### Observable truths

`Plan 14-NN` rows stand for the `must_haves.truths` of that plan.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | A research report names each route with its evidence, and HTYP-07 closes in the state that the evidence gives | VERIFIED | `docs/research/claude-mcp-tool-hooks.md`, "Routes from a Pi event handler to an MCP tool". The adapter listens for `pi-mcp-adapter:runtime-tool-call:v1` (installed `index.ts:168`). In the installed Pi 1.9.1 types, `executeTool` exists on `ExtensionToolContext` only, which only a tool's `execute` gets |
| SC2 | On each confirmed route the hook calls the named tool of the named plugin server, and its answer acts as in Claude Code | VERIFIED | `handler-router.ts` runs `dispatchMcpToolHook`, which finds the adapter's key in `mcp-server-table.ts`, calls through `platform/mcp-tool-call.ts`, and reads the answer with the command hook reader. 43 scenarios of three feature files passed, and each failed under at least one breaking change |
| SC3 | Under an implementation with no route the plugin reports the hook as unsupported, and the named Pi gap states the missing API with no request to Pi | VERIFIED | `effectiveMcpCompatibility` adds the kind `hooks` under the built-in MCP. `mcp-tool-install.feature` shows the refusal, `--partial`, the list and the `info` note. The research page names the missing API. The only new drafts under `.planning/upstream/` are three for pi-mcp-adapter |
| SC4 | Each behavior has a scenario that fails without the change, under the profile that its outcome needs | VERIFIED | See "Failing controls". Calls are `@adapter-only`, the unsupported report is `@builtin-only` |
| 14-01 | Decisions, the NFR-5 text, the route report and three unsent requests | VERIFIED | Five D-RG14 rows in PROJECT.md. The NFR-5 lines of PROJECT.md and `AGENTS.md` are identical. See warning 1 on their wording |
| 14-02 | A non-object `input` is malformed, and the unsupported examples use another hook | VERIFIED | `schema.ts` refines `mcp_tool` `input`. `c2b0a981` changes the examples only |
| 14-03 | One end for each hook, HTTP `once` and the `/compact` notice | VERIFIED | `ended-result.ts` serves the command, HTTP and MCP executors, and `dispatch.ts` reads `succeeded` and `postCompactRun` |
| 14-04 | Server names and the moments that stay offline | VERIFIED | `hookMcpServerKey` and `usesNetwork`, read by `runtime.ts` and `model-switch.ts` |
| 14-05 | The label `<server>/<tool>` and the line of an unchecked action | VERIFIED | `hook-labels.ts` and `dispatch.ts`, shown once per bridge load |
| 14-06 | The verdict per implementation and two record facts | VERIFIED | `withMcpToolHooks`, and two optional literals in `state-io.ts` with no generation change |
| 14-07 | A deny stops a Bash call, with filled input and no equal calls | VERIFIED | `mcp-tool-input.ts` and `mcp-tool-hooks.feature` |
| 14-08 | The facts are written, and each row can name the adapter | VERIFIED | `install-outcome.ts` writes the facts after the commit, `update-swap.ts` replaces them, and `mcpDependencyOf` requires them |
| 14-09 | Failures, answers and order | VERIFIED | `failed()` in `mcp-tool-exec.ts` carries fixed text only. The unit table of `mcp-tool-exec.test.ts` covers each event |
| 14-10 | Install, list and update for each implementation | VERIFIED | `mcp-tool-install.feature` under both profiles |
| 14-11 | The client against the installed adapter in a real Pi | VERIFIED | `mcp-tool-call-conformance.test.ts` passed in this run against pi-mcp-adapter 7.0.1 |
| 14-12 | Session starts, session ends and child sessions | VERIFIED | `late-session-start.ts`, `event-router.ts`, and `index.ts` calls `runLateSessionStart` as the last stage of a load. 10 session scenarios passed |
| 14-13 | `onFailure: "block"`, cut answers and late answers | VERIFIED | `blocksOnFailure`, `mcpAnswerText`, and the `owner.current()` checks. The WR-01 fix is present in `mcp-tool-answer.ts` |
| 14-14 | Consent for a real loss, the `info` note and a switch of implementation | VERIFIED | `newlyDroppedKinds` counts a stored `hooks` kind only. After a removal of the adapter, a restart skips the hook. The row reads partial only after the user also turns the built-in MCP on |
| 14-15 | Guides, maps, backlog and changelog | VERIFIED | "MCP tool hooks" in `docs/hooks-compatibility.md` states the Pi gap, the missing guard and the uncovered cases |
| 14-16 | Research pages, PRD and comparisons | VERIFIED | HOOK-20 is closed, and the comparisons name the types that run |

**Score:** 20/20 truths verified. None failed, none is uncertain, and none is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 for all 16 plans, with 47 of 47 artifacts passed. I read the new source files, and none is a stub.

### Key link verification

The plans declare 43 links. `verify.key-links` recognizes 6, because it looks for full paths. I traced the other 37.

| Group | Count | Result |
| --- | --- | --- |
| Recognized by the tool | 6 | WIRED |
| Source file names the target file | 31 | WIRED |
| `ended-result.ts` to `dispatch.ts`, and `on-failure.ts` to `mcp-tool-exec.ts` | 2 | WIRED in the reverse direction, through `succeeded`, `postCompactRun` and `strict` |
| `schema.ts` to `hooks.ts` | 1 | WIRED, `hooks.ts` imports `HOOKS_VALIDATOR` |
| `index.ts` to `event-router.ts` | 1 | WIRED, `hooksBridge.runLateSessionStart` |
| `state-io.ts` to `mcp-implementation.ts` | 1 | WIRED, `mcp-verdict-read.ts` passes the record itself |
| Stub server and hook table of the harness | 1 | WIRED through the step files, the scenarios run |

### Data-flow trace

| Artifact | Data | Source | Status |
| --- | --- | --- | --- |
| `mcp-tool-exec.ts` | The verdict | The adapter's result for the real stub server process | FLOWING |
| `mcp-server-table.ts` | The server key | The recorded servers of the enabled records of both scopes | FLOWING |
| `list-installed-row.ts`, `info.ts` | The reason, marker and note | `mcpToolHook` and `skillMcpToolHook` in `state.json`, and the active implementation | FLOWING |

## Failing controls

I changed one thing at a time in a copy of `e01e7fe9` outside the repository, ran the named features, and restored the file.

| Change | Features and profile | Result |
| --- | --- | --- |
| `mcp_tool` is not a runnable type | hooks, failures, sessions; adapter | 43 of 43 failed, at the install |
| The executor sends nothing | hooks, failures, sessions; adapter | 40 of 43 failed. The other three assert no call, and fail under the launch, offline and no-adapter changes |
| No rule for the built-in MCP | install; builtin | 5 of 6 failed |
| No `info` note | install; builtin | 2 of 6 failed |
| No run is owed after a session start | sessions; adapter | 4 of 10 failed |
| A launch owes the run too | sessions; adapter | 5 of 10 failed |
| `mcp_tool` counts as offline | sessions; adapter | 2 of 10 failed: no turn, restored model |
| Only the word `block` blocks | failures; adapter | 1 failed |
| No answer from the bus is a failure | failures; adapter | 1 failed: the skip with no MCP implementation |
| Equal hooks do not merge | hooks; adapter | 1 failed |
| A refused server name passes | hooks, failures; adapter | 2 failed |

## Checks run

| Check | Result |
| --- | --- |
| Full `npm run check` at `91eb68d0`, run by the caller | Exit 0 for each part. 3,427 adapter and 268 builtin scenarios, 497 coverage pairs. Only documents changed since |
| 42 unit test files of the phase | 4,561 passed, 0 failed |
| `mcp-tool-call-conformance.test.ts` | 1 passed |
| The four `mcp-tool-*.feature` files, adapter profile | 48 scenarios passed |
| `mcp-tool-install.feature`, builtin profile | 6 scenarios passed |
| `verify.commits` over the commits that the summaries name | All valid |
| `TBD`, `FIXME`, `XXX`, `TODO` and skipped scenarios in added lines outside `docs/` | None |

No plan names a shell probe.

## Flagged prohibitions

**11 prohibitions are unverified-prohibition: human review recommended.** No test enforces them. The verdict is mine from reading, and it is not authoritative.

| Plan | Prohibition | Tier | Verdict | What I read |
| --- | --- | --- | --- | --- |
| 14-01 | No request, draft or report to Pi | test, no test wired | Holds | The new files under `.planning/upstream/` are three for pi-mcp-adapter |
| 14-01 | No row or evidence page says that the hook runs under the built-in MCP | judgment | Holds | The research page, the guides and the changelog say that it does not |
| 14-01 | No unverified item is shown as measured | judgment | Holds, spot check only | Both "Not verified" lists |
| 14-02 | No assertion changes while an example changes | judgment | Holds | The diff of `c2b0a981` changes hooks files and one table row |
| 14-11 | The conformance test installs and fetches nothing | judgment | Holds | It reads the peer cache through `resolveCompanion` |
| 14-15 | No guide says that the hook runs under the built-in MCP or protects with no adapter | judgment | Holds | "MCP tool hooks" says the opposite of both |
| 14-15 | Nothing addressed to Pi | judgment | Holds | As the first row |
| 14-15 | No behavior is called tested without a scenario, test or run | judgment | Holds, spot check only | The guide names three uncovered cases |
| 14-16 | No statement about another project, its version or date changes | judgment | Holds | The diff of `docs/competitive-analysis/` changes the columns about this project and its conclusions |
| 14-16 | No dated finding is rewritten | judgment | Holds, spot check only | New findings carry their own date |
| 14-16 | Nothing addressed to Pi | judgment | Holds | As the first row |

## Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| HTYP-07 | All 16 plans | SATISFIED | SC1 to SC4 |

All 16 plans declare `[HTYP-07]` and no other ID, and REQUIREMENTS.md maps no other ID to this phase. The line that marks HTYP-07 complete is an uncommitted change in the working tree.

## Warnings and notes

None blocks the goal.

1. **Warning, wording of the network policy.** `AGENTS.md:67` and `.planning/PROJECT.md:2308` allow a call to "a connected MCP server", and `docs/mcp-compatibility.md:403` says the same. The adapter also connects a server that is not connected (`handler-types.ts`, comment on `usesNetwork`). The guide says so since the security audit, and the policy lines do not.
2. **Warning, a design for the maintainer to judge.** A loaded adapter that does not answer skips a strict guard with one debug line (14-SECURITY.md U-2). It follows D-RG14-04.
3. **Note.** The research page lists `SessionStart` after a resume or a fork under the adapter as not run. Scenarios for both now pass.
4. **Note.** No scenario calls a tool from `UserPromptExpansion`, `PostToolUseFailure`, `StopFailure` or `Notification`. The router is the same for all events, and the unit table of `mcp-tool-exec.test.ts` covers them.
5. **Note.** The roadmap asks about the answer in 2.1.346. The measurements are of 2.1.348 and 2.1.357, and the raw output of the 2.1.348 runs is gone.
6. **Note.** The documented limits stand: MCPTOOLHOOK-01 to 05, and no scenario for the exit of Pi, for `/new` with the adapter loaded first, or for `SessionStart` after a compaction.

## Human verification required

None. Each success criterion was shown on this machine. The flagged prohibitions and the pending decisions are for the maintainer's review.

## Gaps summary

No gaps.

---

_Verified: 2026-12-23T22:44:41Z_
_Verifier: Claude (gsd-verifier)_
