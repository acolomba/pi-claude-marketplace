---
phase: "03"
slug: "model-switch-hooks"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-15"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Pi `model_select` to the bridge | Pi awaits the handler inside its model change. | Models, source, context usage, session branch |
| Pi `session_start` to the resume check | The check runs before a resumed session can be used. | Session branch, settings default, scoped models |
| plugin `hooks.json` to the partition and the router | The author writes the PostModelSwitch groups. | Matcher text, handlers |
| plugin matcher to the `node:vm` test | Runs on the resolver path. | Pattern sources and 28 names in, verdicts out; no plugin text runs as code |
| plugin matcher to the test at a switch | Runs on Pi's main thread with no limit. | The pattern and one canonical name |
| bridge to the hook process | Stdin and environment, as for every event. | Session id, paths, model ids, source, token count, cost estimates |
| hook output to the model request | A slot holds it until the next run starts. | Added context, capped, and the path of a saved output |
| hook output to the screen | Passes the terminal-safe notice filter. | System message, error output |
| hook process to the prompt path | One run start waits for the hooks. | Whether they ended |
| resolver to rows, notes, and debug lines | Shows author text. | The reason token and the matcher |
| probe machine to the repository | The evidence file repeats probe output. | Transcripts with placeholders |

---

## Threat Register

Paths are relative to `extensions/pi-claude-marketplace/` unless they start with `test/`, `features/`, or `docs/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Tampering | the four matcher readers | medium | mitigate | `MATCHER_RULES` (`domain/components/hook-events.ts`) covers every admitted event by type, and `routedMatcher`, the dispatch filter, the partition, and `PLAIN_STDOUT_IS_CONTEXT` read it (`test/domain/components/hook-events.test.ts`, `test/bridges/hooks/event-router.test.ts`) | closed |
| T-03-02 | Information disclosure | `translatePostModelSwitch` | medium | mitigate | only the fields of the contract are sent, never `null`, `pricing`, or `prompt_id` (`bridges/hooks/payloads/post-model-switch.ts`; its test pins the keys) | closed |
| T-03-03 | Elevation of privilege | an admitted PostModelSwitch hook | low | accept | AR-03-01 | closed |
| T-03-04 | Denial of service | a plugin regular expression built at admission | low | accept | AR-03-02 | closed |
| T-03-05 | Denial of service | `modelSelectHandlerFor` | high | mitigate | the handler starts the hooks and returns before they end (`bridges/hooks/model-switch.ts`; "the handler returns before a hook run settles"). The matcher test inside the handler is T-03-07 | closed |
| T-03-06 | Denial of service | the `model_select` handler (NFR-2) | high | mitigate | a `try`/`catch` around the handler and a `.catch` on the run (`model-switch.ts`; two NFR-2 unit cases) | closed |
| T-03-07 | Denial of service | a plugin regular expression tested at a switch | medium (raised from low) | accept | AR-03-03; BACKLOG `HOOKMATCHRUN-01` | closed |
| T-03-08 | Elevation of privilege | PostModelSwitch in a pi-subagents child | medium | mitigate | `CHILD_EVENT_POLICY` suppresses the event on the switch path and on the resume path (`bridges/hooks/event-router.ts`; unit cases; `features/hook/model-switch.feature` child scenario) | closed |
| T-03-09 | Denial of service | the wait in `before_agent_start` | high | mitigate | one wait for each switch, at most 5 seconds, with its timer cleared (`takeModelSwitchPart`, `settlesWithin`, `ModelSwitchSlot.claimWait`; unit cases with mock timers; a slow-hook scenario) | closed |
| T-03-10 | Tampering | hook text in the model request | medium | accept | AR-03-04 | closed |
| T-03-11 | Information disclosure | saved long output | low | mitigate | the capped-output path writes inside the data root of the hook's plugin scope, with a name built from a UUID (`dispatch-exec.ts`, `hook-output-files.ts`; scenario) | closed |
| T-03-12 | Spoofing | a late result of an older switch, or of a switch before a reload | medium | mitigate | each switch empties the slot first, a take checks that the slot is still the one it read, and a load empties it (`bridges/hooks/runtime.ts`, `model-switch.ts`; unit cases; four scenarios) | closed |
| T-03-13 | Denial of service | a rejected slot run or a failing notice | medium | mitigate | `beginModelSwitch` turns a rejection into an empty result, and the notice code catches its own failures (`runtime.ts`, `dispatch.ts`; a unit case that listens for `unhandledRejection`) | closed |
| T-03-14 | Tampering | the closed reason set and the wire schema | low | mitigate | `hook matcher mismatch` is in the reason set, its locks, and the generated schema (`shared/notification-types.ts`; `test/architecture/notify-closed-set-locks.test.ts`, `json-output-docs.test.ts`) | closed |
| T-03-15 | Repudiation | a catalog state with no producer | low | accept | no longer a risk: the producer and its scenarios are in the phase | closed |
| T-03-16 | Spoofing | the matcher in the `info` note and the debug line | medium | mitigate | the text passes `forMessage` (`orchestrators/plugin/shared.ts`; unit case). BACKLOG `FORMESSAGESEP-01` holds what `forMessage` leaves | closed |
| T-03-17 | Denial of service | plugin regular expressions tested at a resolve | low | accept | AR-03-05; one `node:vm` run with one limit of 500 ms for each plugin (`domain/components/hooks/claude-model-names.ts`; unit cases; scenario) | closed |
| T-03-18 | Repudiation | a verb that forgets the optional signal | medium | mitigate | every type that picks `hookTypeMismatch` also picks `hookMatcherMismatch`, and each verb has a scenario (`features/plugin/`, `features/hook/model-switch.feature`) | closed |
| T-03-19 | Spoofing | the matcher in the update debug line | low | mitigate | the same text function and test as T-03-16 | closed |
| T-03-20 | Denial of service | the resume run at `session_start` | medium | mitigate | not awaited, with its own `try`/`catch` (`resumeModelSwitchFor`; two unit cases). The matcher test is T-03-07 | closed |
| T-03-21 | Information disclosure | the resume check | low | accept | AR-03-06 | closed |
| T-03-22 | Spoofing | the source of another extension's `pi.setModel` | low | accept | AR-03-07 | closed |
| T-03-23 | Information disclosure | the cost fields | low | accept | AR-03-08 | closed |
| T-03-24 | Repudiation | estimates read as charges | low | mitigate | the field name says "estimated", the document says where each value comes from, and an unknown input leaves the field out (`bridges/hooks/model-switch-cost.ts`; unit cases) | closed |
| T-03-25 | Information disclosure | `docs/research/claude-model-switch-hooks.md` | medium | mitigate | placeholders stand for machine paths. The check ran once; no committed check guards a later edit | closed |
| T-03-26 | Repudiation | the D-RG3 decision rows | low | mitigate | each row in `.planning/PROJECT.md` says that it waits for the maintainer's review | closed |
| T-03-27 | Denial of service, tampering | a pattern that V8 cannot compile (found by the audit) | low | mitigate | a pattern whose test throws has no verdict, so it never fails a resolve and its text reaches no error row (`443f0096`; unit cases in `test/domain/components/hooks/claude-model-names.test.ts` and `test/domain/hooks-composition.test.ts`) | closed |
| T-03-28 | Denial of service | the hooks of a switch that a newer switch replaced (found by the audit) | low | accept | AR-03-09 | closed |

*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

The auditor checked the register against the code at `26021041`, after two code review fix rounds, and found T-03-27 and T-03-28. The T-03-27 fix landed after the audit (`443f0096`; unit cases in `test/domain/components/hooks/claude-model-names.test.ts` and `test/domain/hooks-composition.test.ts`), and the orchestrator checked it against the code at `0bed23da`.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-03-01 | T-03-03 | A PostModelSwitch hook runs as the user, like every hook of an installed plugin. The event adds new moments at which such a hook runs, not a new privilege: a switch in the terminal, over RPC, or by another extension, and the start of a resumed session. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-02 | T-03-04 | Building a regular expression takes time in proportion to its length and does no backtracking. Running it is AR-03-03 and AR-03-05. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-03 | T-03-07 | At a switch, and at the start of a resumed session on another model, each PostModelSwitch pattern is tested against the new model's canonical name on Pi's main thread with no time limit. A short name is no bound: `(.*.*)*X` took 39 seconds on `claude-sonnet-4`. Pi does not respond in that time. The way out is to stop Pi, start it without `--continue`, and uninstall the plugin. Matchers of tool hooks run the same way. BACKLOG `HOOKMATCHRUN-01` holds a limit for all of them. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-04 | T-03-10 | The hook's text goes to the model once, in the hidden hook context message, with a label that names the event. Each value is capped at 10,000 characters, with no cap on the sum of all hooks. This is the trust model of D-CF5-13. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-05 | T-03-17 | Each resolve tests the plugin's patterns against the 28 names for at most 500 ms. A resolve runs at install, update, enable, `info`, `pending`, `apply`, `fetch`, and `list`, and at each start and `/reload` for an installed plugin. So a marketplace author can add up to half a second for each listed plugin to `list` before the user installs one. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-06 | T-03-21 | The resume check reads what Pi already loaded: the session branch, the current model, the settings, the scoped models, and a yes-or-no answer about credentials. It reads no file and writes nothing. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-07 | T-03-22 | Pi gives an extension's `pi.setModel` the same source as `/model`, so the hook reads `command`. `docs/hooks-compatibility.md` names this Pi gap. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-08 | T-03-23 | The hook input holds model ids, Pi's prices and cache lifetimes, and a time comparison. It holds no credential and no new path. | Autonomous run, pending the maintainer's review | 2026-12-15 |
| AR-03-09 | T-03-28 | A newer switch drops the result of an older one and does not stop its hooks. They end at their own time limit, 30 seconds by default. Only the user, or an extension they loaded, can switch fast enough to start many. | Autonomous run, pending the maintainer's review | 2026-12-15 |

The plans gave a weaker reason for T-03-04, T-03-07, and T-03-17: they took a short model name for a bound on the time of a pattern. The wording above replaces it.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-15 | 28 | 26 | 2 (both low) | gsd-security-auditor (ASVS level 1, block on high) |
| 2026-12-15 | 28 | 28 | 0 | orchestrator, after the T-03-27 fix and the T-03-28 acceptance |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-15 by an autonomous run; nine accepted risks wait for the maintainer.
