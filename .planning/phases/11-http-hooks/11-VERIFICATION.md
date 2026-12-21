---
phase: 11-http-hooks
verified: 2026-12-21T23:38:47Z
status: passed
score: 20/20 must-haves verified
covered_files: [".planning/codebase/ARCHITECTURE.md",".planning/codebase/INTEGRATIONS.md",".planning/codebase/STACK.md",".planning/phases/11-http-hooks/11-01-PLAN.md",".planning/phases/11-http-hooks/11-01-SUMMARY.md",".planning/phases/11-http-hooks/11-02-PLAN.md",".planning/phases/11-http-hooks/11-02-SUMMARY.md",".planning/phases/11-http-hooks/11-03-PLAN.md",".planning/phases/11-http-hooks/11-03-SUMMARY.md",".planning/phases/11-http-hooks/11-04-PLAN.md",".planning/phases/11-http-hooks/11-04-SUMMARY.md",".planning/phases/11-http-hooks/11-05-PLAN.md",".planning/phases/11-http-hooks/11-05-SUMMARY.md",".planning/phases/11-http-hooks/11-06-PLAN.md",".planning/phases/11-http-hooks/11-06-SUMMARY.md",".planning/phases/11-http-hooks/11-07-PLAN.md",".planning/phases/11-http-hooks/11-07-SUMMARY.md",".planning/phases/11-http-hooks/11-08-PLAN.md",".planning/phases/11-http-hooks/11-08-SUMMARY.md",".planning/phases/11-http-hooks/11-09-PLAN.md",".planning/phases/11-http-hooks/11-09-SUMMARY.md",".planning/phases/11-http-hooks/11-10-PLAN.md",".planning/phases/11-http-hooks/11-10-SUMMARY.md",".planning/phases/11-http-hooks/11-11-PLAN.md",".planning/phases/11-http-hooks/11-11-SUMMARY.md",".planning/phases/11-http-hooks/11-12-PLAN.md",".planning/phases/11-http-hooks/11-12-SUMMARY.md",".planning/phases/11-http-hooks/11-13-PLAN.md",".planning/phases/11-http-hooks/11-13-SUMMARY.md",".planning/phases/11-http-hooks/11-14-PLAN.md",".planning/phases/11-http-hooks/11-14-SUMMARY.md",".planning/phases/11-http-hooks/11-15-PLAN.md",".planning/phases/11-http-hooks/11-15-SUMMARY.md",".planning/phases/11-http-hooks/11-16-PLAN.md",".planning/phases/11-http-hooks/11-16-SUMMARY.md",".planning/phases/11-http-hooks/11-CONTEXT.md",".planning/phases/11-http-hooks/11-RESEARCH.md",".planning/phases/11-http-hooks/11-UPSTREAM-PROBE.md",".planning/phases/11-http-hooks/11-VALIDATION.md","AGENTS.md","docs/env-vars.md","docs/hooks-compatibility.md","docs/research/claude-http-hooks.md","extensions/pi-claude-marketplace/bridges/hooks/abort.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/http-headers.ts","extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts","extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts","extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts","extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts","extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts","extensions/pi-claude-marketplace/domain/components/hooks/http-allowlist.ts","extensions/pi-claude-marketplace/domain/components/hooks/schema.ts","extensions/pi-claude-marketplace/domain/hooks-resolution.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/resolver-types.ts","extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts","extensions/pi-claude-marketplace/orchestrators/plugin/info.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts","extensions/pi-claude-marketplace/platform/http-hook-request.ts","extensions/pi-claude-marketplace/shared/ipv6.ts","extensions/pi-claude-marketplace/shared/redact-credentials.ts","features/hook/agent-tool.feature","features/hook/handler-types.feature","features/hook/http-answers.feature","features/hook/http-info.feature","features/hook/http-sessions.feature","features/hook/http-settings.feature","features/hook/http.feature","features/hook/model-switch.feature","features/lib/hook-files.ts","features/lib/http-hook-network.ts","features/lib/http-hook-server.ts","features/step_definitions/hook/http-answers.steps.ts","features/step_definitions/hook/http-sessions.steps.ts","features/step_definitions/hook/http-settings.steps.ts","features/step_definitions/hook/http.steps.ts","features/step_definitions/skill/frontmatter-hooks.steps.ts","features/support/world.ts","rule-packs/architecture.json","test/bridges/hooks/abort.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/exec-result.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-labels.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/http-headers.test.ts","test/bridges/hooks/model-switch.test.ts","test/bridges/hooks/on-failure.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/subagent-start.test.ts","test/bridges/hooks/wire-protocol.test.ts","test/domain/components/hooks.test.ts","test/domain/components/hooks/handler-types.test.ts","test/domain/components/hooks/http-address.test.ts","test/domain/components/hooks/http-allowlist.test.ts","test/domain/components/hooks/partition.test.ts","test/domain/components/hooks/schema.test.ts","test/domain/hooks-resolution.test.ts","test/domain/plugin-resolver.test.ts","test/domain/resolver-types.test.ts","test/domain/skill-hooks-resolution.test.ts","test/orchestrators/plugin/info.test.ts","test/persistence/config-io.test.ts","test/persistence/config-merge.test.ts","test/persistence/config-write-back.test.ts","test/platform/hosted-manifest-fetch.test.ts","test/platform/http-hook-request.test.ts","test/shared/ipv6.test.ts"]
covered_digest: "v4:sha256:ce1565edbed085ba22c6af0004c58944f91c99157fd96229260885d00f059359"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
re_verification:
  previous_status: gaps_found
  previous_score: 18/20
  gaps_closed:
    - "A refused HTTP hook request names the reason, including when the URL or resolved name is long."
    - "Every roadmap HTTP behavior has a Cucumber scenario that fails without it, including the different rules for a private literal and a private DNS answer."
  gaps_remaining: []
  regressions: []
---

# Phase 11 HTTP hooks verification

**Goal** — If the maintainer accepts it, an `http` hook sends its input to its URL and reads the response as Claude Code does, under a recorded network policy, one sanctioned request module, and a URL allowlist.

Reverified `6d9fd61a` on 2026-12-21T23:38:47Z. Both gaps found at `2fd43926` are closed. Commit `ecab1085` keeps the refusal reason visible. Commit `aad50f29` adds installed-hook scenarios for private address handling.

## Goal achievement

### Observable truths

The first four rows cover the roadmap. The remaining rows group the additional checks from all 16 plans. Paths under `bridges`, `domain`, `orchestrators`, `platform`, `shared` and `persistence` are relative to `extensions/pi-claude-marketplace/`.

| # | Observable truth | Status | Evidence |
|---|---|---|---|
| SC1 | Decisions with IDs, including NFR-5, precede planning and both requirements have an allowed closure route. | VERIFIED | The parent of plan commit `d27178f4` contains all six decisions in 11-CONTEXT.md. D-RG11-01 explicitly amends NFR-5 there. PROJECT.md rows landed at `cd27bcf4` before executable changes. Both requirements meet state 1 through the implemented behavior and scenarios. The coordinator owns the pending traceability marks. |
| SC2 | POST, empty or object 2xx, malformed bodies, status errors, connection failure, timeout and onFailure produce the recorded effects. | VERIFIED | http-exec.ts:62–171,230–312 and http-hook-request.ts:78–132. http.feature:30 and http-answers.feature:14–751 check the wire request, marker, model messages, errors, timeouts and stop results. D-RG11-04 records the Pi exception below. |
| SC3 | Header and destination limits, redirects, address rules, unattended runs and the refusal reason all hold. | VERIFIED | http-exec.ts:96–111,216–218,281–284 bounds only the destination when needed. The original reproduction and all three named controls passed. http-answers.feature:772 checks the exact refusal and absence of POST. See rows 06, 10, 13–15 for the remaining checks. |
| SC4 | The single HTTP sender, unchanged fetch rule and a discriminating Cucumber scenario for each behavior are present. | VERIFIED | handler-router.ts supplies platform/http-hook-request.ts. rule-packs/architecture.json:110–150 exempts only that module and retains the fetch rule. http-settings.feature:439,459 adds the two private address cases to the scenario coverage in rows 09–15. |
| 01 | Both policy documents protect offline operations and distinguish observations from decisions. | VERIFIED | AGENTS.md and PROJECT.md cite D-RG11-01. HTYP-04 and ROADMAP name no-network-modules. docs/research/claude-http-hooks.md separates probe results from assumptions. |
| 02 | Direct connections use checked answers, preserve the catalog guard and stop at a single bounded response. | VERIFIED | shared/ipv6.ts, hosted-manifest-fetch.ts:93, http-address.ts and http-hook-request.ts:37–75,111–129. Transport tests at 60,114,153,744 cover lookup, redirects, mixed answers and overflow. Admission followed the adapter at `4df60343`. |
| 03 | Invalid URLs prevent installation, wrongly typed lists invalidate config, and writes preserve unknown fields and empty lists. | VERIFIED | schema.ts:74, config-io.ts:79–80 and config-write-back.ts spread the prior config. handler-types.feature:64,93 and config-write-back.test.ts:88,164,252,410 check rejection and round trips. |
| 04 | Eligible HTTP failures recur with safe labels and correct timeout or failure behavior, even for async declarations. | VERIFIED | on-failure.ts:96–153, dispatch.ts:791–841. http-answers.feature:393,419,726 and http.feature:155 check timed blocks, repeats, Stop and two tool calls. |
| 05 | Untouched sessions, protected commands and restored models stay offline. A real turn or explicit switch enables the appropriate event. | VERIFIED | runtime.ts:517,690, event-router.ts:458 and model-switch.ts:219. http-sessions.feature:24–143 compares exact request counts across quit, resume, switches and reload. Named runtime test below. |
| 06 | Proxy, NO_PROXY, loopback, TLS identity and cancellation apply without fallback. | VERIFIED | http-hook-request.ts:135–218 selects a per-request agent, sets the destination TLS name, binds cancellation and destroys the agent. http-hook-request.test.ts:196–334,439–566,642,765 checks receiver identity, rejected TLS, tunnel cancellation and body teardown. |
| 07 | Only trusted layers contribute, missing and empty differ, unreadable blocks, and settings are shared per matching dispatch and refreshed next time. | VERIFIED | config-merge.ts:235–268, http-exec.ts:38–42, dispatch.ts:272–287. dispatch.test.ts:595–679 compares promise identity and changed results. http-settings.feature:46–181 checks trust, broken links and live repair. |
| 08 | Tool, Stop and child notices remove credentials, query and fragment while allowing ordinary paths. | VERIFIED | event-adapters.ts:166, settle.ts:408, subagent-start.ts:46 call hookDisplayName. http-answers.feature:673, agent-tool.feature:38, settle.test.ts:2312 and http-settings.feature:387,410 check the resulting text. |
| 09 | SessionStart reports mismatch without a POST, unsupported handlers retain consent rules, and each scenario owns its request history. | VERIFIED | http.feature:6, handler-types.feature:114 onward, partition.test.ts. http.steps.ts:17–23 registers world cleanup. http-hook-server.ts records arrivals before reading bodies and closes all connections. |
| 10 | Only permitted noncredential variables expand. Object answers reach the reader, large context is saved, and cancellations discard stale effects. | VERIFIED | http-headers.ts:24–80 checks both lists, strips CR/LF and ignores framing headers. http-exec.ts:132–173,254–312 uses normalizeClaudeStdout and capHookContext. http-settings.feature:302–386, http-answers.feature:176,202 and http-exec.test.ts:773,1099,1205 cover outcomes. |
| 11 | HTTP-only installs can deny Bash. The typed table admits 14 events. Duplicates retain their first position and last fields. Conditions, roots and queries remain distinct. | VERIFIED | handler-types.ts:28–50, handler-router.ts:58–75, dispatch.ts:235–270. http.feature:30–192 and the named ordering test below cover denial, matching, dedupe and ignored async/once. dispatch.test.ts:4145 verifies the skill slot stays armed. |
| 12 | Info lists sorted, unique eligible plugin and skill hosts before and after install. Reinstall restores previously omitted hooks. | VERIFIED | hooks-resolution.ts:66, skill-hooks-resolution.ts:42–86, plugin-resolver.ts:209 and info.ts:1193,2832. http-info.feature:13,51,91,132 compares output and the earlier partial record through reinstall and reload. |
| 13 | Policy edits take effect immediately, metadata is refused, loopback bypasses the proxy and only approved headers arrive. | VERIFIED | http-settings.feature:112–386 checks repaired settings, the independent nonlocal guard, the rejecting proxy, headers, Basic credentials and body length. Long refusal text is scored under SC3. |
| 14 | The results of denial, rewriting, context, prompt suppression, post-tool feedback and Stop differ by event. Redirects produce no second request. | VERIFIED | http-answers.feature:46–225,258–292,554–751 compares file effects, exact histories, model messages and continuation. |
| 15 | Ordinary shutdown is bounded and observational. Reload sends nothing. Child and unattended sessions enforce the policy and exclude untrusted project hooks. | VERIFIED | http-sessions.feature:57–113,190–266 checks a held response, child identity, denial, project trust and print mode. Named deadline and reload tests below. |
| 16 | Documentation explains exposure, defaults, failure handling, recovery, Pi constraints and the bounds of the evidence. | VERIFIED | docs/hooks-compatibility.md:709–845, docs/env-vars.md, docs/research/claude-http-hooks.md:184–208 and the combined check below. |

**Score** — 20/20 verified. No behavior-unverified items or overrides.

### Re-verification evidence

- **Long refusals.** The old executor cut the diagnostic at 200 characters and lost the cause. `boundedRefusal` now budgets the visible destination after redaction. It shortens the URL to its origin when necessary and reserves space for the DNS address and explanation. The final line still fits the 200-character limit. The installed scenario checks a secret-bearing long URL, the exact notice, a successful Bash marker and zero requests.
- **Private destinations.** `features/step_definitions/hook/http-settings.steps.ts:177–232` registers the isolated profile extension before product initialization, checks its process and listener port and compares the entire turn log. `features/lib/http-hook-network.ts:28–63` redirects only the literal to the scenario listener. The name path passes a synthetic answer to the real lookup guard and cannot open a socket. If the guard accepts the address, the fixture produces a different error and the exact notice assertion fails. If literal handling refuses the address, the expected POST and missing marker assertions fail.
- **Regression check.** Six files changed after the initial verification. The other implementation and test files are unchanged. The six affected plans passed all 21 artifact checks again. The same 20 link checks in those plans required manual tracing of imports, ports and Cucumber registration.

### Advisory (new scope, unevidenced)

None.

### Required artifacts and key links

GSD `verify.artifacts` returned 58/58 across 16 plans. `verify.key-links` found 4/50 literally. The other 46 returned “Target not referenced in source”. The following manual checks resolve relative paths, imported symbols, injected ports, registered steps and rule IDs.

| Plans | Artifacts and connection | Status |
|---|---|---|
| 01, 16 | NFR-5 → PROJECT.md:2937–2942 → published probe. HTYP-04 → architecture.json:110–150 by rule ID. Compatibility page → research/claude-http-hooks.md. INTEGRATIONS.md:74 names the sender. | WIRED |
| 02, 06 | Catalog and HTTP guard → expandIpv6. Router → dispatchHttpHook with requestHttpHook and resolveHttpHost. Executor → guarded lookup, collectStreamText and deadline signal. | WIRED |
| 03 | components/hooks.ts:338 → HOOKS_VALIDATOR.Check. config-write-back.ts:75–241 → validated saveConfig. | WIRED |
| 04, 08 | onFailureBlock, dispatch, event adapters, settle and child handlers → hookDisplayName → safeUrlForm and redactShownText. | WIRED |
| 05, 07 | Event start and real turns → runtime bucket. Resume filter → collectBucketOutcomes. Lazy readHttpPolicy → trust gate → loadHttpHookLists → allowsHttpHook. | WIRED |
| 09, 11 | http.feature → registered Given/Then steps → hook-files and per-world server. RUNNABLE_HANDLER_TYPES → total HANDLER_SPECS. matchingHooks → hookDedupeKey → routeHookHandler. | WIRED |
| 10 | httpHookHeaders → credential denylist. dispatchHttpHook → withHookDeadline, onFailureBlock, normalizeClaudeStdout, capHookContext and saveHookOutput. | WIRED |
| 12 | Skill discovery → httpHookHosts → typed skillHttpHookHosts → plugin resolver → info notes → http-info.feature. | WIRED |
| 13–15 | Policy, answers and sessions features → step modules → scripted responses and complete histories → real Pi event handling and reader. | WIRED |

### Data-flow trace

| Output | Source and route | Status |
|---|---|---|
| Wire request | Matched installed declaration and current event → child identity → buildPayload → serializeWithTruncation → authorized headers → request.end(body) | FLOWING |
| Decision and context | Status and bounded response bytes → object validation → shared reader → event fold → Pi tool, prompt or saved preview | FLOWING |
| Failure notice | Denial, transport error or timeout → httpFailure → onFailureBlock or failureNotices → event feedback | FLOWING |
| Host inventory | Resolved plugin hooks plus eligible discovered skill hooks → URL.host → sorted set → info notes | FLOWING |

### Behavioral spot-checks

The first four tests ran in initial verification. The last three ran during re-verification. Each named test ran separately with `timeout 9s node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' test/bridges/hooks/<module>.test.ts`. Each passed once with zero skips.

| Module | Exact title | Result |
|---|---|---|
| runtime | only the same live session can claim a turn once after reload | PASS, 2.45 s |
| dispatch | keeps the first HTTP position with the last skill fields and a separate plugin root | PASS, 2.82 s |
| http-exec | ends shutdown after 1500 ms even when the settings read stalls | PASS, 2.60 s |
| http-exec | ignores a denial that arrives after Pi cancels the request | PASS, 2.57 s |
| http-exec | keeps the allowlist reason after redacting a long URL | PASS, 2.45 s |
| http-exec | keeps the refused address and DNS explanation for a long hostname | PASS, 2.52 s |
| http-exec | keeps the allowlist reason when even the hostname is too long | PASS, 2.49 s |

Reused this session's `npm run check` exit 0 on Node v26.15.1 at `6d9fd61a`. Before replacing this report, the tracked diff matched `tmp/11-final-input.diff` byte for byte. The untracked paths and contents matched `tmp/11-final-untracked.tar`. Only planning Markdown differed from HEAD. `tmp/11-final-full-check.log` records static checks including Fallow and check:features, the combined unpaired and integration runs, 3,027 adapter and 259 builtin scenarios passing, and 469 direct coverage records. The standard builtin profile selects MCP cases. These counts do not imply every HTTP scenario ran twice.

### Probe execution

No executable shell probes were declared or discovered. The Claude Code 2.1.348 upstream probe is a historical measurement record. No external request or service was started for this verification.

The following check reproduced the lost reason at `2fd43926`. Repeating it at `6d9fd61a` produced `does not match any pattern in allowedHttpHookUrls` for both lengths. The short path remained intact. The long path became `http://local.test/…`. Neither call reached transport.

```sh
timeout 9s node --import "$PWD/scripts/isolated-pi-home.mjs" --input-type=module -e '
import {dispatchHttpHook} from "./extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts";
import {hookFailureText} from "./extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts";
import {createHooksRuntime} from "./extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
const run=dispatchHttpHook({proxyEnv:{},request(){throw Error("unexpected POST")}});
for (const n of [5,200]){
 const url="http://local.test/"+"a".repeat(n);
 const entry={scope:"user",pluginId:"policy",claudeEvent:"PreToolUse",handlerDecl:{type:"http",url},readHttpLists:async()=>({status:"read",urls:[]})};
 const result=await run(entry,{}, {cwd:"/project"},undefined,createHooksRuntime());
 console.log(n,hookFailureText("PreToolUse:Bash",result.failure,{url}));
}'
```

### Requirements coverage

| Requirement | Plans | Outcome | Status |
|---|---|---|---|
| HTYP-03 | 01, 02, 04, 06, 08–16 | JSON POST, response classification, failure behavior, permitted header expansion | SATISFIED |
| HTYP-04 | 01–07, 09–13, 15–16 | Network permission, sole sender, documented policies, reason and behavioral evidence | SATISFIED |

No orphaned requirements. The coordinator owns the pending traceability marks. No item requires deferral to phases 12–17.

### Decision coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The tool returned 0/0. Manual review traced D-RG11-01 through D-RG11-06 and R1–R9 to the policy, address checks, credential handling, configuration, event rules and recovery above. The run setup and entries 11.1–11.20 in the autonomous decision log reserve maintainer review for later. No maintainer approval is inferred. Default-allow destinations, trusted project additions, proxy resolution and secrets in paths remain material review items.

Pi cannot request termination for an allowed tool call. D-RG11-04 records that PreToolUse `continue: false` blocks the call in Pi while the upstream measurement ran it. The installed scenario at http-answers.feature:97 checks the missing marker and turn end. Pi has no managed settings layer. The published probe labels the nine unmeasured events and other unknowns.

### Test quality audit

| Tests | Requirement | Active | Skipped | Circular | Strongest assertion | Verdict |
|---|---|---|---|---|---|---|
| http-exec, http-headers, dispatch, on-failure, runtime and event tests | Both | Yes | 0 | No | Exact transitions, request counts, errors and decisions | PASS, short and long causes |
| http-address, http-allowlist, http-hook-request and config tests | HTYP-04 | Yes | 0 | No | Exact address verdicts, guarded targets, TLS, socket closure and saved layers | Owner coverage passes |
| HTTP features, handler-types, agent-tool, model-switch | Both | Yes | 0 | No | Complete request rows, model messages, markers and shutdown | PASS, including private addresses |

No disabled requirement tests or circular expected-value generators were found. Fixture writes supply inputs. The request assertion compares recorded bytes and headers against explicit tables. The private-address owner tests supply independent expectations. The installed private DNS scenario additionally checks the actual refusal message, successful tool effect, lookup history and absence of a request.

### Anti-patterns and human verification

No unresolved debt markers or placeholder implementations were found in changed implementation or behavioral files. Empty objects for blank 2xx replies and deliberately unsettled test promises serve the tested branches. No deferred human-check blocks or prohibitions were declared. The delegated decisions remain pending review in the milestone log.

No remaining gaps or manual tests. The standard combined run covers the new Cucumber scenarios through the adapter profile. The re-verification used the existing run and did not start a server or repeat the mutation runs.

_Verified 2026-12-21T23:38:47Z by gsd-verifier._
