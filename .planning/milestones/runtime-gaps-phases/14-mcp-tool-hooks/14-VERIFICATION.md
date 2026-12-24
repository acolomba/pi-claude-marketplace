---
phase: 14-mcp-tool-hooks
verified: 2026-12-24T11:39:57Z
status: passed
score: 20/20 must-haves verified
covered_files:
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
  - extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts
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
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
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
covered_digest: "v4:sha256:bacdca246969f0c40b0aec1bf11570e3c2e190d35166a29bc8a43ed293f8626d"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 20/20
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 14: MCP Tool Hooks Verification Report

**Phase goal:** An `mcp_tool` hook calls the named tool of the named plugin server on each route that lets an extension call an MCP tool. A route that has no such call is a named Pi gap.
**Verified:** 2026-12-24T11:39:57Z, at `cc5382c3`
**Status:** passed, 20/20, with 11 flagged prohibitions (see below)
**Re-verification:** Yes. Later phases changed covered files. The previous report (`8743ef68`) passed with no gap.

The goal still holds. No source file that makes or reads an `mcp_tool` call changed since the previous report.

D-RG14-01 to D-RG14-05 and the D-RG17 rows that this report cites were settled autonomously and wait for the maintainer's review. So do the three accepted risks of 14-SECURITY.md. This report does not treat any of them as approved.

## Third refresh, at `cc5382c3`

Since `0a9bfbaf`, eight covered files changed, for the fix `3dea803b` (D-RG17-12): a skill's `PostModelSwitch` matcher mismatch is now reported, and a skill's tool hook on only `Agent` or `Task` gives the pi-subagents marker. I traced again only what they touch. Every other row is carried over.

| Changed file | Change | Truths traced again |
| --- | --- | --- |
| `domain/skill-hooks-resolution.ts` | Collects the parsed skill hooks and records matcher mismatches | 14-06 and 14-08: the `recordMcpToolHook` call for `skillMcpToolHook` is unchanged. Both hold |
| `domain/hooks-resolution.ts`, `domain/resolver-types.ts`, `persistence/state-io.ts` | Comments only | None |
| `docs/hooks-compatibility.md`, `docs/output-catalog.md` | The marker and mismatch passages | 14-15: the "MCP tool hooks" section of the guide is unchanged. It holds |
| `features/skill/hooks.feature`, `test/domain/skill-hooks-resolution.test.ts` | New cases only | None |

I ran no test for this refresh. The logs of the full check at `cc5382c3` show exit 0 for integration, static checks, unpaired tests, direct coverage and cucumber, with 3,464 adapter and 271 builtin scenarios passed.

## Second refresh, at `0a9bfbaf`

Since `bed8b0a9`, four covered files changed. I traced again only what they touch. Every other row below is carried over from the check at `bed8b0a9`.

| Changed file | Change | Truths traced again |
| --- | --- | --- |
| `domain/skill-source-frontmatter.ts` | A lone CR reads as a line end, and the staged skill or command must hold the author's tool limits and `agent` (D-RG17-09 as amended) | 14-06 and 14-08: `skill-hooks-resolution.ts` still records `skillMcpToolHook` through the same parse. The new refusal and rewrite reach `disallowed-tools` and `agent` only, so a skill's `mcp_tool` hooks keep their keys. Both hold |
| `docs/research/claude-hook-handler-types.md` | `PostModelSwitch` joins the events with a 30-second default | 14-16: holds. It agrees with "MCP tool hooks" in the guide |
| `docs/mcp-compatibility.md`, `docs/output-catalog.md` | The lone CR rule and the refusal text | None of this phase. The MCP tool hook passages did not change |

The other fix, `f4480939` (D-RG17-10), changes no covered file. Install now rewrites name references only in the body, `description`, `when_to_use` and `argument-hint`, so it leaves the text of a skill's hooks as the author wrote it. The HTYP-07 closing row did not change.

I ran no test for this refresh. The logs of the full check at `ed2064a1` show exit 0 for integration, static checks, unpaired tests, direct coverage and cucumber, with 3,460 adapter and 271 builtin scenarios passed. No file under `extensions/`, `features/`, `test/`, `scripts/` or `package.json` changed after it.

## Re-verification

**What changed.** 28 covered files differ from `8743ef68`: documents, two feature files, some unit tests, and three source files.

| Changed source | Change | Effect on this phase |
| --- | --- | --- |
| `exec-result.ts` | A `stop` can carry `succeeded` (D-RG17-07, with `dispatch-prompt.ts`) | None. Only a prompt hook sets it on a `stop`. `ended-result.ts`, which ends an MCP tool hook, did not change |
| `hook-labels.ts` | The missing-script notice says that a reinstall deletes data | None. The text is for command hooks |
| `info.ts` | The fork check reads frontmatter through `parseSkillSourceFrontmatter` | None on the `mcp_tool` note. The install scenarios that read the note pass |

`domain/skill-source-frontmatter.ts` also changed, and the previous report did not cover it. It now repairs frontmatter that YAML refuses (D-RG17-09). So `skill-hooks-resolution.ts` can read the hooks, `mcp_tool` hooks included, of a skill that it could not read before. This adds coverage and changes no truth of this phase.

D-RG17-06 (`*` and `mcp__*` tool limits) does not reach the hook's own call, which runs no tool hook and no tool limit.

**What a later change amended.** Two statements of the previous report are no longer exact.

| Statement | Now | Source |
| --- | --- | --- |
| 14-01: the NFR-5 lines of PROJECT.md and `AGENTS.md` are identical | They differ in one clause. PROJECT.md says that the adapter "connects the server when needed". `AGENTS.md` still says "a connected MCP server" | Changed on purpose by Phase 17, plan 17-08 (`b045b76f`). That plan bars an edit of `AGENTS.md`, and `17-08-SUMMARY.md` leaves the words to the maintainer |
| Warning 1: no policy line says that the call connects the server | PROJECT.md, row D-RG14-01 and `docs/mcp-compatibility.md` now say it. Only `AGENTS.md` does not | The same commit |

**What was run.**

| Check | Result |
| --- | --- |
| 45 unit test files: the 42 of the phase, `dispatch-prompt`, `settle`, `idle-notification` | 4,746 passed, 0 failed |
| `test/integration/mcp-tool-call-conformance.test.ts` | 1 passed |
| The four `mcp-tool-hooks`, `-failures`, `-sessions` and `-install` features, adapter profile | 48 scenarios passed |
| `mcp-tool-install.feature`, builtin profile | 6 scenarios passed |
| A scratch terminal scenario for `Notification`, outside the repository | Passed, and failed under one breaking change (see "The `Notification` question") |
| `verify.artifacts` over 16 plans | 47 of 47 |
| `verify.key-links` over 16 plans | 6 of 43 recognized, as before |

The caller ran the full checks at `222c0896`, and I read the logs' exit lines and scenario counts. Integration, static checks, unpaired tests and direct coverage exited 0. The first cucumber run had 1 failure of 3,459 adapter scenarios, and the second run passed 3,459 adapter and 271 builtin scenarios. `extensions/`, `features/`, `test/`, `scripts/` and `package.json` have no change from `222c0896` to `bed8b0a9`.

I did not repeat the failing controls of the previous report. They ran at `e01e7fe9`, and the code and features that they broke and ran are unchanged in what they assert.

## Goal achievement

### Observable truths

`Plan 14-NN` rows stand for the `must_haves.truths` of that plan.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | A research report names each route with its evidence, and HTYP-07 closes in the state that the evidence gives | VERIFIED | `docs/research/claude-mcp-tool-hooks.md` names the adapter event and the missing built-in call. It now also lists the session scenarios |
| SC2 | On each confirmed route the hook calls the named tool of the named plugin server, and its answer acts as in Claude Code | VERIFIED | `handler-router.ts` to `mcp-tool-exec.ts` to `platform/mcp-tool-call.ts`, unchanged. The adapter scenarios and the conformance test pass |
| SC3 | Under an implementation with no route the plugin reports the hook as unsupported, and the named Pi gap states the missing API with no request to Pi | VERIFIED | The builtin profile run passes. MCPTOOLHOOK-04 is in `.planning/BACKLOG.md`. The `.planning/upstream/` drafts of this phase are the three for pi-mcp-adapter |
| SC4 | Each behavior has a scenario that fails without the change, under the profile that its outcome needs | VERIFIED | Calls are `@adapter-only`, the unsupported report is `@builtin-only`. The failing controls are those of the previous report |
| 14-01 | Decisions, the NFR-5 text, the route report and three unsent requests | VERIFIED, with the change above | Five D-RG14 rows and three drafts are present. Both NFR-5 lines name D-RG14-01 and D-RG14-05. They are no longer the same line |
| 14-02 | A non-object `input` is malformed, and the unsupported examples use another hook | VERIFIED | `schema.ts` unchanged, its tests pass |
| 14-03 | One end for each hook, HTTP `once` and the `/compact` notice | VERIFIED | `ended-result.ts` unchanged. `dispatch.ts` still spends a `once` hook on `succeeded` |
| 14-04 | Server names and the moments that stay offline | VERIFIED | `hookMcpServerKey` and `usesNetwork`, read by `runtime.ts` and `model-switch.ts` |
| 14-05 | The label `<server>/<tool>` and the line of an unchecked action | VERIFIED | `hook-labels.test.ts` passes after the reinstall wording change |
| 14-06 | The verdict per implementation and two record facts | VERIFIED | Source unchanged, tests pass |
| 14-07 | A deny stops a Bash call, with filled input and no equal calls | VERIFIED | `mcp-tool-hooks.feature` passes |
| 14-08 | The facts are written, and each row can name the adapter | VERIFIED | Source unchanged, tests pass |
| 14-09 | Failures, answers and order | VERIFIED | `mcp-tool-failures.feature` and the event table of `mcp-tool-exec.test.ts` pass |
| 14-10 | Install, list and update for each implementation | VERIFIED | `mcp-tool-install.feature` under both profiles |
| 14-11 | The client against the installed adapter in a real Pi | VERIFIED | The conformance test passed |
| 14-12 | Session starts, session ends and child sessions | VERIFIED | `mcp-tool-sessions.feature` passes |
| 14-13 | `onFailure: "block"`, cut answers and late answers | VERIFIED | Source unchanged, scenarios and tests pass |
| 14-14 | Consent for a real loss, the `info` note and a switch of implementation | VERIFIED | Source unchanged apart from the fork check in `info.ts`. Scenarios pass |
| 14-15 | Guides, maps, backlog and changelog | VERIFIED | "MCP tool hooks" in `docs/hooks-compatibility.md` changed in two sentences: the review note, and the repair step for an earlier installation, whose link target exists |
| 14-16 | Research pages, PRD and comparisons | VERIFIED | HOOK-20 is closed, and the comparisons name the types that run |

**Score:** 20/20 truths verified. None failed, none is uncertain, and none is present with its behavior unverified.

### Required artifacts

`verify.artifacts` passes 47 of 47 artifacts.

### Key link verification

The plans declare 43 links. `verify.key-links` recognizes 6, because it looks for full paths. The previous report traced the other 37. The source files of those links did not change, apart from the three above, and no import of a phase module was removed by them.

### Data-flow trace

| Artifact | Data | Source | Status |
| --- | --- | --- | --- |
| `mcp-tool-exec.ts` | The verdict | The adapter's result for the real stub server process | FLOWING |
| `mcp-server-table.ts` | The server key | The recorded servers of the enabled records of both scopes | FLOWING |
| `list-installed-row.ts`, `info.ts` | The reason, marker and note | `mcpToolHook` and `skillMcpToolHook` in `state.json`, and the active implementation | FLOWING |

## The `Notification` question

**This phase's criteria need no `Notification` scenario.**

- SC2 is about each route that reaches an MCP tool. The route is pi-mcp-adapter's event, not a hook event.
- SC4 asks for a scenario for each behavior, under the profile that its outcome needs. The behaviors are the call and the unsupported report. Both have scenarios.
- All events go through one executor, and `mcp-tool-exec.test.ts` covers `Notification`.

`Notification` does differ in one way. The idle clock's timer starts its hooks, not a Pi event handler, and no committed test sends a real adapter call from there. So I ran one scratch terminal scenario in a copy of `bed8b0a9`. A `Notification` hook for `idle_prompt` called `plugin:demo:guard/echo`, and the stub server got `{"text":"idle idle_prompt"}`. The scenario failed when the copy left `mcp_tool` entries out of the idle run. The behavior works, and it is still not covered in the repository.

A committed scenario is a cheap follow-up, not a gap. A `Notification` hook's answer is discarded (D-RG9-02), so the server call is its only effect. The idle terminal session does not load pi-mcp-adapter, so the scenario needs a step that adds the adapter to it.

## Flagged prohibitions

**11 prohibitions are unverified-prohibition: human review recommended.** No test enforces them. The verdict is from reading, and it is not authoritative. The verdicts of the previous report stand. They are about what the commits of this phase did, and later commits did not break them.

| Plan | Prohibition | Tier | Verdict |
| --- | --- | --- | --- |
| 14-01 | No request, draft or report to Pi | test, no test wired | Holds |
| 14-01 | No row or evidence page says that the hook runs under the built-in MCP | judgment | Holds |
| 14-01 | No unverified item is shown as measured | judgment | Holds, spot check only. The new table of the research page names its scenario file |
| 14-02 | No assertion changes while an example changes | judgment | Holds |
| 14-11 | The conformance test installs and fetches nothing | judgment | Holds |
| 14-15 | No guide says that the hook runs under the built-in MCP or protects with no adapter | judgment | Holds |
| 14-15 | Nothing addressed to Pi | judgment | Holds |
| 14-15 | No behavior is called tested without a scenario, test or run | judgment | Holds, spot check only |
| 14-16 | No statement about another project, its version or date changes | judgment | Holds |
| 14-16 | No dated finding is rewritten | judgment | Holds, spot check only |
| 14-16 | Nothing addressed to Pi | judgment | Holds |

## Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| HTYP-07 | All 16 plans | SATISFIED | SC1 to SC4 |

The "Closing states" row of HTYP-07 (state 1 + 3) is supported. Both scenarios that it names exist and passed. MCPTOOLHOOK-04 and the two adapter drafts that it names exist.

## Warnings and notes

None blocks the goal.

1. **Warning, `AGENTS.md:67`.** It allows a call to "a connected MCP server". The adapter also connects a server that is not connected, as PROJECT.md now says. The maintainer can copy the PROJECT.md clause.
2. **Warning, a design for the maintainer to judge.** A loaded adapter that does not answer skips a strict guard with one debug line (14-SECURITY.md U-2). It follows D-RG14-04.
3. **Note.** No committed scenario calls a tool from `UserPromptExpansion`, `PostToolUseFailure`, `StopFailure` or `Notification`.
4. **Note.** The roadmap asks about the answer in 2.1.346. The measurements are of 2.1.348 and 2.1.357, and the raw output of the 2.1.348 runs is gone.
5. **Note.** The documented limits stand: MCPTOOLHOOK-01 to 05, and no scenario for the exit of Pi, for `/new` with the adapter loaded first, or for `SessionStart` after a compaction.

The previous report's note on the research page is closed: the page no longer lists `SessionStart` after a resume or a fork as not run.

## Human verification required

None. Each success criterion was shown on this machine. The flagged prohibitions and the pending decisions are for the maintainer's review.

## Gaps summary

No gaps.

---

_Verified: 2026-12-24T11:39:57Z_
_Verifier: Claude (gsd-verifier)_
