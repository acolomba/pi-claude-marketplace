---
phase: 11-http-hooks
verified: 2026-12-24T11:40:02Z
status: passed
score: 20/20 must-haves verified
covered_files: [".planning/phases/11-http-hooks/11-01-PLAN.md",".planning/phases/11-http-hooks/11-01-SUMMARY.md",".planning/phases/11-http-hooks/11-02-PLAN.md",".planning/phases/11-http-hooks/11-02-SUMMARY.md",".planning/phases/11-http-hooks/11-03-PLAN.md",".planning/phases/11-http-hooks/11-03-SUMMARY.md",".planning/phases/11-http-hooks/11-04-PLAN.md",".planning/phases/11-http-hooks/11-04-SUMMARY.md",".planning/phases/11-http-hooks/11-05-PLAN.md",".planning/phases/11-http-hooks/11-05-SUMMARY.md",".planning/phases/11-http-hooks/11-06-PLAN.md",".planning/phases/11-http-hooks/11-06-SUMMARY.md",".planning/phases/11-http-hooks/11-07-PLAN.md",".planning/phases/11-http-hooks/11-07-SUMMARY.md",".planning/phases/11-http-hooks/11-08-PLAN.md",".planning/phases/11-http-hooks/11-08-SUMMARY.md",".planning/phases/11-http-hooks/11-09-PLAN.md",".planning/phases/11-http-hooks/11-09-SUMMARY.md",".planning/phases/11-http-hooks/11-10-PLAN.md",".planning/phases/11-http-hooks/11-10-SUMMARY.md",".planning/phases/11-http-hooks/11-11-PLAN.md",".planning/phases/11-http-hooks/11-11-SUMMARY.md",".planning/phases/11-http-hooks/11-12-PLAN.md",".planning/phases/11-http-hooks/11-12-SUMMARY.md",".planning/phases/11-http-hooks/11-13-PLAN.md",".planning/phases/11-http-hooks/11-13-SUMMARY.md",".planning/phases/11-http-hooks/11-14-PLAN.md",".planning/phases/11-http-hooks/11-14-SUMMARY.md",".planning/phases/11-http-hooks/11-15-PLAN.md",".planning/phases/11-http-hooks/11-15-SUMMARY.md",".planning/phases/11-http-hooks/11-16-PLAN.md",".planning/phases/11-http-hooks/11-16-SUMMARY.md",".planning/phases/11-http-hooks/11-CONTEXT.md",".planning/phases/11-http-hooks/11-RESEARCH.md",".planning/phases/11-http-hooks/11-UPSTREAM-PROBE.md",".planning/phases/11-http-hooks/11-VALIDATION.md","docs/env-vars.md","docs/hooks-compatibility.md","docs/research/claude-http-hooks.md","extensions/pi-claude-marketplace/bridges/hooks/abort.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/http-headers.ts","extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts","extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/post-compact.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts","extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts","extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts","extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts","extensions/pi-claude-marketplace/domain/components/hooks/http-allowlist.ts","extensions/pi-claude-marketplace/domain/components/hooks/schema.ts","extensions/pi-claude-marketplace/domain/hooks-resolution.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/resolver-types.ts","extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts","extensions/pi-claude-marketplace/orchestrators/plugin/info.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts","extensions/pi-claude-marketplace/platform/http-hook-request.ts","extensions/pi-claude-marketplace/shared/ipv6.ts","extensions/pi-claude-marketplace/shared/redact-credentials.ts","features/hook/agent-tool.feature","features/hook/compaction.feature","features/hook/handler-types.feature","features/hook/http-answers.feature","features/hook/http-info.feature","features/hook/http-sessions.feature","features/hook/http-settings.feature","features/hook/http.feature","features/hook/model-switch.feature","features/lib/hook-files.ts","features/lib/http-hook-network.ts","features/lib/http-hook-server.ts","features/skill/hooks.feature","features/step_definitions/hook/http-answers.steps.ts","features/step_definitions/hook/http-sessions.steps.ts","features/step_definitions/hook/http-settings.steps.ts","features/step_definitions/hook/http.steps.ts","features/step_definitions/skill/frontmatter-hooks.steps.ts","features/support/world.ts","rule-packs/architecture.json","test/bridges/hooks/abort.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/ended-result.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/exec-result.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-labels.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/http-headers.test.ts","test/bridges/hooks/model-switch.test.ts","test/bridges/hooks/on-failure.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/subagent-start.test.ts","test/bridges/hooks/wire-protocol.test.ts","test/domain/components/hooks.test.ts","test/domain/components/hooks/handler-types.test.ts","test/domain/components/hooks/http-address.test.ts","test/domain/components/hooks/http-allowlist.test.ts","test/domain/components/hooks/partition.test.ts","test/domain/components/hooks/schema.test.ts","test/domain/hooks-resolution.test.ts","test/domain/plugin-resolver.test.ts","test/domain/resolver-types.test.ts","test/domain/skill-hooks-resolution.test.ts","test/orchestrators/plugin/info.test.ts","test/persistence/config-io.test.ts","test/persistence/config-merge.test.ts","test/persistence/config-write-back.test.ts","test/platform/hosted-manifest-fetch.test.ts","test/platform/http-hook-request.test.ts","test/shared/ipv6.test.ts"]
covered_digest: "v4:sha256:5aea0f1c5a3a2a2139d678aa7b8ad7d3174d7349462265a2c3615d3b0e68b438"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
re_verification:
  previous_status: passed
  previous_score: 20/20
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 11 HTTP hooks verification

**Goal** — If the maintainer accepts it, an `http` hook sends its input to its URL and reads the response as Claude Code does, under a recorded network policy, one sanctioned request module, and a URL allowlist.

Reverified `bed8b0a9` on 2026-12-24 and refreshed at `cc5382c3`. The goal, the four success criteria, HTYP-03 and HTYP-04 hold on the current code. The decisions D-RG11-01 to D-RG11-06 and their later amendments were settled autonomously and still await the maintainer's review. This report records no approval.

## Re-verification

The previous report (2026-12-21, `6d9fd61a`, passed 20/20) went stale because later phases edited its covered files.

**What changed.** `platform/http-hook-request.ts`, `http-address.ts`, `http-allowlist.ts`, `http-headers.ts`, `config-io.ts`, `config-merge.ts` and `shared/ipv6.ts` did not change. The changes that can touch an HTTP truth are these.

| Change | What was traced | Result |
|---|---|---|
| The reply and failure paths of `http-exec.ts` now end in the new `ended-result.ts` | `dispatchHttpHook` → `readReply` / `httpFailure` → `endedResult` / `requestFailure` → `onFailureBlock` | The same events stay unblockable. A skill's `once` hook is now spent, and `PostCompact` now gets a line |
| `withHttpPolicy` became `eventExecutor`, with model check slots | HTTP still shares one policy read per dispatch and takes no slot. `mergedHook` changed for prompt and agent hooks only | Holds |
| The offline filters test `usesNetwork`, not `type !== "http"` (D-RG14-05) | `runtime.ts:567`, `model-switch.ts:223` | HTTP is still left out |
| `mcp_tool`, `prompt` and `agent` became runnable | `handler-types.ts`, `handler-router.ts` | The HTTP event table and executor are unchanged |
| The project scope loads only when the two scope roots are distinct (D-SI-01) | `event-router.ts` hydrate | The HTTP trust gate is unchanged. A shared store is the user's |
| `rule-packs/architecture.json` gained `pi-ai-chokepoint` | Rules at lines 127–176 and a search of `extensions/` for network imports | `platform/http-hook-request.ts` is still the only importer of HTTP, HTTPS and DNS |
| The last scenario of `http-info.feature` now uses a `PermissionRequest` hook for its first partial install, because `mcp_tool` now runs | The scenario still shows no request before the reinstall and one POST after it | Holds |

**Truths that a later decision changed.**

- **`once`.** The phase recorded that an HTTP hook ignores `once`. The amended D-RG11-04 (2026-12-23) keeps that for a plugin's own hook (D-CF5-17) and makes a skill's hook honor it (D-RG10-03). `features/hook/http.feature:155` proves the first part and `features/skill/hooks.feature:807` the second.
- **`PostCompact`.** The same amendment makes `/compact` list each HTTP `PostCompact` hook. The hook still cannot change the compaction. `features/hook/compaction.feature:59` proves the lines.

`11-CONTEXT.md` still says that `once` has no effect. It is the record of the phase. The row in PROJECT.md holds.

### Third refresh at cc5382c3

The fix `3dea803b` (D-RG17-12) reports a skill's `PostModelSwitch` matcher mismatch and a skill's need for pi-subagents. Of the covered files, `skill-hooks-resolution.ts`, two comments in `hooks-resolution.ts` and `resolver-types.ts`, `docs/hooks-compatibility.md`, `features/skill/hooks.feature` and the resolution test changed since `bed8b0a9`.

Traced again: truth 12 (skill HTTP hosts are still collected and listed), the `once` part of truth 11 (the HTTP scenario did not change) and truth 16 (the changed documentation lines do not describe HTTP hooks). All three hold. The other truths carry over.

At `cc5382c3` the logs of the full check show exit 0 for integration, unpaired tests, direct coverage, static checks and Cucumber, with 3,464 adapter and 271 builtin scenarios passed. No test ran again for this refresh.

## Goal achievement

### Observable truths

The first four rows cover the roadmap. The remaining rows group the checks from all 16 plans. Paths under `bridges`, `domain`, `orchestrators`, `platform`, `shared` and `persistence` are relative to `extensions/pi-claude-marketplace/`.

| # | Observable truth | Status | Evidence |
|---|---|---|---|
| SC1 | Decisions with IDs, including NFR-5, precede planning and both requirements have an allowed closure route. | VERIFIED | The history did not change: the decisions precede the plans, and the PROJECT.md rows landed at `cd27bcf4` before code. The six D-RG11 rows are at PROJECT.md:3089–3094. REQUIREMENTS.md closes HTYP-03 and HTYP-04 in state 1. |
| SC2 | POST, empty or object 2xx, malformed bodies, status errors, connection failure, timeout and onFailure produce the recorded effects. | VERIFIED | http-exec.ts:116–190,241–335, ended-result.ts, http-hook-request.ts. http.feature:30 and http-answers.feature:14–751 ran and passed. |
| SC3 | Header and destination limits, redirects, address rules, unattended runs and the refusal reason all hold. | VERIFIED | http-exec.ts:105–113,207–238. http-answers.feature:258,772, http-settings.feature:263,302–459 and http-sessions.feature:190–266 passed. |
| SC4 | The single HTTP sender, unchanged fetch rule and a discriminating Cucumber scenario for each behavior are present. | VERIFIED | handler-router.ts:64,85. rule-packs/architecture.json:127–176. `fetch(` occurs only in platform/hosted-manifest-fetch.ts. 125 scenarios of the six HTTP and handler-type features passed, and 4 more HTTP scenarios in other features. |
| 01 | Both policy documents protect offline operations and distinguish observations from decisions. | VERIFIED | AGENTS.md:67 and PROJECT.md cite D-RG11-01. docs/research/claude-http-hooks.md marks probe results and assumptions, and now has the 2.1.357 run of `once` and `PostCompact`. |
| 02 | Direct connections use checked answers, preserve the catalog guard and stop at a single bounded response. | VERIFIED | The sender, address and IPv6 files are unchanged. http-hook-request, http-address, ipv6 and hosted-manifest-fetch tests passed. |
| 03 | Invalid URLs prevent installation, wrongly typed lists invalidate config, and writes preserve unknown fields and empty lists. | VERIFIED | schema.ts:74–78, config-io.ts:79–80. handler-types.feature:64,121, http-settings.feature:6 and the config tests passed. |
| 04 | Eligible HTTP failures recur with safe labels and correct timeout or failure behavior, even for async declarations. | VERIFIED | ended-result.ts `requestFailure`, on-failure.ts. http-answers.feature:393,419,726 and http.feature:155 passed. |
| 05 | Untouched sessions, protected commands and restored models stay offline. A real turn or explicit switch enables the appropriate event. | VERIFIED | runtime.ts:567, model-switch.ts:223. http-sessions.feature:24–143 passed. Named runtime test passed. |
| 06 | Proxy, NO_PROXY, loopback, TLS identity and cancellation apply without fallback. | VERIFIED | http-hook-request.ts is unchanged. Its tests passed, and so did http-settings.feature:283. |
| 07 | Only trusted layers contribute, missing and empty differ, unreadable blocks, and settings are shared per matching dispatch and refreshed next time. | VERIFIED | config-merge.ts:235, http-exec.ts `readHttpPolicy`, dispatch.ts:404–408. dispatch.test.ts:603,648,8663 and http-settings.feature:46–181 passed. |
| 08 | Tool, Stop and child notices remove credentials, query and fragment while allowing ordinary paths. | VERIFIED | event-adapters.ts:166, settle.ts:409, subagent-start.ts:46 call hookDisplayName. http-answers.feature:673, agent-tool.feature:38 and http-settings.feature:387,410 passed. |
| 09 | SessionStart reports mismatch without a POST, unsupported handlers retain consent rules, and each scenario owns its request history. | VERIFIED | http.feature:6, handler-types.feature and partition tests passed. The server fixture is unchanged. |
| 10 | Only permitted noncredential variables expand. Object answers reach the reader, large context is saved, and cancellations discard stale effects. | VERIFIED | http-headers.ts unchanged. http-exec.ts `withCappedContext` and the two `stale()` checks. http-settings.feature:302–386 and http-answers.feature:176,202 passed. |
| 11 | HTTP-only installs can deny Bash. The typed table admits 14 events. Duplicates retain their first position and last fields. Conditions, roots and queries remain distinct. A plugin hook ignores `async` and `once`, and a skill hook honors `once` (amended D-RG11-04). | VERIFIED | handler-types.ts, handler-router.ts, dispatch.ts:237–262. http.feature:30–192 and skill/hooks.feature:807 passed. Named ordering test passed. |
| 12 | Info lists sorted, unique eligible plugin and skill hosts before and after install. Reinstall restores previously omitted hooks. | VERIFIED | hooks-resolution.ts:71, skill-hooks-resolution.ts:110, plugin-resolver.ts:212, info.ts:1212–1216. http-info.feature:13,51,91,132 passed. |
| 13 | Policy edits take effect immediately, metadata is refused, loopback bypasses the proxy and only approved headers arrive. | VERIFIED | http-settings.feature:112–386 passed. |
| 14 | The results of denial, rewriting, context, prompt suppression, post-tool feedback and Stop differ by event. Redirects produce no second request. | VERIFIED | http-answers.feature:46–751 passed. |
| 15 | Ordinary shutdown is bounded and observational. Reload sends nothing. Child and unattended sessions enforce the policy and exclude untrusted project hooks. | VERIFIED | http-sessions.feature:57–113,190–266 passed. Named deadline and reload tests passed. |
| 16 | Documentation explains exposure, defaults, failure handling, recovery, Pi constraints and the bounds of the evidence. | VERIFIED | docs/hooks-compatibility.md:732–864 states the amended `once` and `/compact` rules. docs/env-vars.md and docs/research/claude-http-hooks.md agree. |

**Score** — 20/20 verified. No behavior-unverified items or overrides.

### Advisory (new scope, unevidenced)

None.

### Required artifacts and key links

GSD `verify.artifacts` returned 58/58 across the 16 plans. `verify.key-links` found 4/50 literally, as in the initial verification. The other links name symbols or rule IDs and not file imports.

| Plans | Artifacts and connection | Status |
|---|---|---|
| 01, 16 | NFR-5 → PROJECT.md → published probe. HTYP-04 → architecture.json by rule ID. Compatibility page → research/claude-http-hooks.md. | WIRED |
| 02, 06 | Catalog and HTTP guard → expandIpv6. Router → dispatchHttpHook with requestHttpHook and resolveHttpHost. Executor → guarded lookup, collectStreamText and deadline signal. | WIRED |
| 03 | components/hooks → HOOKS_VALIDATOR. config write-back → validated saveConfig. | WIRED |
| 04, 08 | onFailureBlock, dispatch, event adapters, settle and child handlers → hookDisplayName → safeUrlForm and redactShownText. | WIRED |
| 05, 07 | Event start and real turns → runtime bucket. Resume filter → collectBucketOutcomes. Lazy readHttpPolicy → trust gate → loadHttpHookLists → allowsHttpHook. | WIRED |
| 09, 11 | http.feature → registered steps → hook files and per-world server. RUNNABLE_HANDLER_TYPES → total HANDLER_SPECS. matchingHooks → hookDedupeKey → routeHookHandler. | WIRED |
| 10 | httpHookHeaders → credential denylist. dispatchHttpHook → withHookDeadline, requestFailure → onFailureBlock, normalizeClaudeStdout, capHookContext, saveHookOutput. | WIRED |
| 12 | Skill discovery → httpHookHosts → skillHttpHookHosts → plugin resolver → info notes. | WIRED |
| 13–15 | Policy, answers and sessions features → step modules → scripted responses and complete histories → real Pi event handling. | WIRED |

### Data-flow trace

| Output | Source and route | Status |
|---|---|---|
| Wire request | Matched installed declaration and current event → child identity → buildPayload → serializeWithTruncation → authorized headers → request.end(body) | FLOWING |
| Decision and context | Status and bounded response bytes → object validation → shared reader → endedResult → event fold → Pi tool, prompt or saved preview | FLOWING |
| Failure notice | Denial, transport error or timeout → httpFailure → requestFailure → block or failure notice | FLOWING |
| Host inventory | Resolved plugin hooks and eligible skill hooks → URL.host → sorted set → info notes | FLOWING |

### Behavioral spot-checks

These runs were made on `bed8b0a9` inside a network namespace that has a loopback interface only, so no test could reach a real host.

| Run | Result |
|---|---|
| 33 unit test files that cover the HTTP sender, executor, policy, routing, resolution, info and config | 2,989 passed, 0 failed, 0 skipped |
| `http`, `http-answers`, `http-info`, `http-sessions`, `http-settings` and `handler-types` features, adapter profile | 125 of 125 scenarios passed |
| `agent-tool`, `model-switch`, `compaction` and `skill/hooks` features with `--name HTTP`, adapter profile | 4 of 4 scenarios passed |

The unit run includes the seven named tests of the previous report: the once-only turn claim after reload, the first position with the last skill fields, the 1500 ms shutdown limit, the ignored late denial, and the three long refusal reasons.

No full suite ran in this verification. The full-check results at `cc5382c3` are under [Third refresh](#third-refresh-at-cc5382c3).

### Probe execution

No executable shell probes were declared or discovered. The Claude Code upstream probes (2.1.348 and 2.1.357) are historical measurement records. No external request was made for this verification.

### Requirements coverage

| Requirement | Plans | Outcome | Status |
|---|---|---|---|
| HTYP-03 | 01, 02, 04, 06, 08–16 | JSON POST, response classification, failure behavior, permitted header expansion | SATISFIED |
| HTYP-04 | 01–07, 09–13, 15–16 | Network permission, sole sender, documented policies, reason and behavioral evidence | SATISFIED |

The closing-state rows of both requirements (state 1) are supported. Each scenario that they cite exists and passed. No orphaned requirements.

### Decision coverage

The tool could not parse the CONTEXT.md decision block in the initial verification (0/0), and that file did not change. D-RG11-01 through D-RG11-06 and R1–R9 were traced by hand. All await the maintainer's review, as does the 2026-12-23 amendment of D-RG11-04. Default-allow destinations, trusted project additions, proxy resolution and secrets in URL paths remain material review items.

Pi cannot request termination for an allowed tool call. D-RG11-04 records that PreToolUse `continue: false` blocks the call in Pi while the upstream measurement ran it (http-answers.feature:97). For a plain-text `PostCompact` reply, the extension shows `Invalid HTTP hook response` and not the body. Pi has no managed settings layer.

### Test quality audit

| Tests | Requirement | Active | Skipped | Circular | Strongest assertion | Verdict |
|---|---|---|---|---|---|---|
| http-exec, http-headers, dispatch, on-failure, ended-result, runtime and event tests | Both | Yes | 0 | No | Exact transitions, request counts, errors and decisions | PASS |
| http-address, http-allowlist, http-hook-request and config tests | HTYP-04 | Yes | 0 | No | Exact address verdicts, guarded targets, TLS, socket closure and saved layers | PASS |
| HTTP features, handler-types, agent-tool, model-switch, compaction, skill hooks | Both | Yes | 0 | No | Complete request rows, model messages, markers and shutdown | PASS |

### Anti-patterns and human verification

No `TBD`, `FIXME` or `XXX` marker was found in the covered source and test files. No deferred human-check blocks or prohibitions were declared.

No remaining gaps or manual tests.

_Verified 2026-12-24T11:40:02Z by gsd-verifier._
