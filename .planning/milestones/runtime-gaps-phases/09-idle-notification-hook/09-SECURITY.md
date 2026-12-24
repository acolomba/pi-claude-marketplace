---
phase: "09"
slug: "idle-notification-hook"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-20"
---

# Phase 09 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin author to the hook config | `hooks.json` names the event, the matcher, the handler type, and the `async` and `asyncRewake` flags. | event name, matcher text, handler fields |
| plugin author to the verdict run | The plugin's regular expressions run in a fresh `node:vm` context limited to 500 ms for each plugin. | pattern sources and fixed name lists go in; true or false verdicts come out |
| the terminal to the key listener | Every byte that the user types or the terminal reports passes the listener between the run's end and the first key. | raw chunks go in (keys, pastes, secrets, reports); only "is a key" leaves, as a cancel |
| the environment to the delay reader | The user's shell sets the variable; the extension reads it once for each load. | one string goes in; a number from 1 to 2147483647, or 60000, comes out |
| other extensions and pi-subagents to Pi's shared bus | Anyone in the process can emit on `subagent:async-started` and `subagent:async-complete`. | payloads; only string run ids are kept |
| the bus to the idle clock | The clock trusts `backgroundRunning()` and the idle wake. | one boolean and one wake call |
| Pi's session lifecycle to the clock | The clock arms and cancels on Pi's events. | `agent_settled` (`aborted`, `ctx.mode`, `ctx.isIdle()`, `ctx.ui.onTerminalInput`), `agent_start`, `input`, `session_shutdown` |
| the bridge to the hook process | The idle event reaches the plugin's command on stdin. | `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `message`, `notification_type`; the environment as for every hook |
| the hook process to the session | Everything that the hook returns is dropped. | stdout, stderr, the exit code, and JSON fields are dropped; debug lines remain, and an oversize `additionalContext` is saved to a contained file |
| the harness to the scenario's Pi | The witness and the stand-in run inside the sandboxed Pi. | logs under the sandbox home's `harness/` directory; the two bus channels |
| the repository to readers | The docs ship with the package and must not leak machine details. | `docs/hooks-compatibility.md`, `docs/research/claude-idle-notification.md`, `docs/env-vars.md` |
| records to later agents and the maintainer | Decision rows and maps steer later plans. Autonomous decisions say that they are. | the D-RG9 rows, the codebase maps |

---

## Threat Register

Source paths are relative to `extensions/pi-claude-marketplace/`. "The page" is `docs/hooks-compatibility.md`, section "Notification". Two review fix passes after the plans changed how T-09-03, T-09-06, T-09-07, T-09-13, and T-09-14 are mitigated; the rows state the code at `796bd2c3`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-09-01 | Information disclosure | `translateNotification` | low | mitigate | `bridges/hooks/payloads/notification.ts` builds exactly six keys from a module constant, so no session text and no typed key can reach the stdin (`test/bridges/hooks/payloads/notification.test.ts`: the common fields case and the "copies no title, permission mode, effort, model, or prompt id" case) | closed |
| T-09-02 | Tampering | the `notification-type` matcher | low | mitigate | the router parses the matcher once with `parseNameMatcher`; an invalid pattern never fires, and its group is kept (`partition.test.ts`, `name-verdicts.test.ts`) | closed |
| T-09-03 | Elevation of privilege | `CHILD_EVENT_POLICY.Notification` | low | mitigate | `suppress` in `bridges/hooks/event-router.ts`, and since the first fix pass `index.ts` passes no idle option in a pi-subagents background child (`event-router.test.ts` "child routes Notification by the fifteen-event policy"; the child rows of `test/index.test.ts`) | closed |
| T-09-04 | Repudiation | the test swaps to a neutral event | low | mitigate | commit `691658a1` changes one comment line under `extensions/` and only the event name in the changed asserts; the summary of plan 09-01 records the neutral run | closed |
| T-09-05 | Spoofing | the bus's end handler | low | accept | any emitter on Pi's bus is trusted; an end with an unknown id changes nothing (`test/platform/subagent-bus.test.ts`, five malformed ends). See AR-09-01 | closed |
| T-09-06 | Denial of service | the running list | low | mitigate | at most 256 runs, duplicate ids kept once, and after a drop the bus reads as running for the rest of the load, so the list fails closed (`subagent-bus.test.ts`: 257 starts still read as running and wake no listener; exactly 256 drop none) | closed |
| T-09-07 | Denial of service | the bus handlers and the idle listeners | low | mitigate | every payload read and every listener call is inside its own try with one debug line; the glue reads a throw of `backgroundRunning()` as "a run is running" (`subagent-bus.test.ts`: seven malformed starts, a throwing listener; `idle-notification.test.ts`: a throw at the run's end and at the fire) | closed |
| T-09-08 | Denial of service | the wake loop of an `asyncRewake` hook | medium | mitigate | `bridges/hooks/async-rewake/registry.ts` returns for `Notification` before the exit handlers, which hold the only wake and answer calls; the waiting lane's outcomes are dropped; one fire for each arm (`registry.test.ts`: exit 0, exit 2, `asyncRewake` exit 2 with no message and no notice; `idle-clock.test.ts`) | closed |
| T-09-09 | Denial of service | `matchersMatchingNoName` | medium | mitigate | a fixed script and one `runInNewContext` with a 500 ms limit for all patterns of one plugin, of both events; a pattern with no verdict gets no reason (`name-verdicts.test.ts`: the pattern that never ends) | closed |
| T-09-10 | Tampering | the mismatch note and debug line | low | mitigate | the matcher text goes through `matcherClause`, which escapes control and format characters (`orchestrators/plugin/shared.test.ts`: the escape case runs on a `PostModelSwitch` matcher; both events share the one template) | closed |
| T-09-11 | Information disclosure | the key listener | medium | mitigate | the chunk goes only to the pure filter `isUserKey`; debug lines carry error messages only; the listener is removed at the first key, a new run, a submitted line, shutdown, the fire, a run end that does not arm, the next arm, and a failed arm (`idle-notification.test.ts`: "a user key writes none of its data to the debug log" and the removal cases; `terminal-key.test.ts`) | closed |
| T-09-12 | Tampering | the key listener | medium | mitigate | the listener always returns `undefined` and its body runs in a guard, so it never consumes or replaces a key and cannot abort Pi's listener loop (`idle-notification.test.ts`) | closed |
| T-09-13 | Denial of service | `startUnrefIdleTimer` | medium | mitigate | the timer is unref'd (`idle-notification.test.ts`, the unref case). The print scenario guards only the exit: print mode never arms the clock | closed |
| T-09-14 | Elevation of privilege | the arm guards | medium | mitigate | the clock arms only for a run that was not aborted, in `tui` mode, in the current session, with a routed hook; a pi-subagents child gets no option, and a waiting fork's child loads no hooks module (`idle-notification.test.ts`: rpc, json, and print arm nothing; `test/index.test.ts`; scenario "RPC mode" of `features/hook/idle-notification.feature`) | closed |
| T-09-15 | Denial of service | the fire in a replaced session | low | mitigate | the fire checks the generation and the kept context's `isIdle()` inside a guard; shutdown stops the clock (`idle-notification.test.ts`: quit, reload, new, resume, fork; `test/architecture/hooks-lifecycle.test.ts`) | closed |
| T-09-16 | Tampering | `idleNotificationDelayMs` | low | mitigate | only whole digits from 1 to 2147483647 count, else 60000, read once at load; each run end starts at most one timer, so no value makes a loop (`idle-notification.test.ts`, 12 value rows) | closed |
| T-09-17 | Denial of service | the held clock | low | accept | a run whose end never arrives holds the clock for the rest of the load. See AR-09-02 | closed |
| T-09-18 | Tampering | the two harness extensions | low | mitigate | each writes only its own log under the sandbox home and touches only the two bus channels; `addTuiExtension` keeps its list for one scenario | closed |
| T-09-19 | Denial of service | the idle steps | low | mitigate | every wait ends on a log line within a deadline and fails with a message; the delays are 1000 or 2000 ms | closed |
| T-09-20 | Information disclosure | the evidence page | low | mitigate | no home, temp, user, or planning path in the page or in the lines this phase added to the docs (checked at the audit; no committed gate holds it) | closed |
| T-09-21 | Repudiation | the page | low | mitigate | the page states the limits and lists what was not verified in Claude Code; every scenario citation points at a `Scenario` line | closed |
| T-09-22 | Tampering | the D-RG9 rows of `.planning/PROJECT.md` | low | mitigate | four rows with the wording of the phase context and its amendments; every code name in them exists | closed |
| T-09-23 | Repudiation | the status of HEVT-09 | low | mitigate | no plan edited `.planning/REQUIREMENTS.md`; HEVT-09 stayed open until the phase's completion step | closed |

What the audit confirmed beyond the register:

- The hook's stdin holds the six fields and nothing of the session's text, the typed keys, or the environment.
- No output of an idle hook reaches the model, the terminal, or the session: stdout, JSON fields, exit 2, a block, a wake, a `rewakeSummary` line, a failure, and a timeout are all dropped, and no code reads `terminalSequence`.
- An idle hook cannot arm the clock again without the user.
- A pattern of the plugin author cannot reach the host from the verdict run, and one plugin cannot change another plugin's verdict.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-09-01 | T-09-05 | Another extension can forge or reuse pi-subagents' bus events. A forged end, or two runs with one id, can end a held wait early: one idle notice then runs while a child still works, and every output of it is ignored. Forged starts only hold the notice back. Pi's bus is shared and has no authentication, and every extension runs in the same process with the same rights. The page says so. | Autonomous run, pending the maintainer's review | 2026-12-20 |
| AR-09-02 | T-09-17, T-09-06 | A run whose end never arrives, or more than 256 runs at once, holds the clock until `/reload`. No idle hook runs: the safe side. The page, the evidence page, and the D-RG9-01 row say so. | Autonomous run, pending the maintainer's review | 2026-12-20 |
| AR-09-03 | T-09-05 (same result) | A background run that started before a `/reload`, a session switch, or a restart of Pi does not hold the notice (D-RG9-01 as amended 2026-12-20). One notice can run while that run still works; every output is ignored, nothing reaches the model, and no loop forms. pi-subagents announces a run only at its launch. The page (reason: pi-subagents gap), the evidence page, and the D-RG9-01 row say so. A fix inside this extension is possible and waits for the maintainer: ask pi-subagents for its running runs when it reports that it is ready. | Autonomous run, pending the maintainer's review | 2026-12-20 |
| AR-09-04 | T-09-14 | A key typed while the run is still open does not cancel the notice: the listener starts at the run's end. Claude Code's own rule is "not typed since the turn ended", and its behavior here was not verified. The page, the evidence page, and the D-RG9-01 row say so. | Autonomous run, pending the maintainer's review | 2026-12-20 |
| AR-09-05 | T-09-11 | A key that another extension's terminal listener consumes first does not cancel the notice. Pi stops a chunk at the first listener that consumes it (a Pi gap). The page, the evidence page, and the D-RG9-01 row say so. | Autonomous run, pending the maintainer's review | 2026-12-20 |
| AR-09-06 | T-09-05 | Background work that pi-subagents does not announce does not hold the notice: another extension's own background work, or a later pi-subagents release that renames the channel or the `id` field. The page says that only a run that pi-subagents announces holds the clock. | Autonomous run, pending the maintainer's review | 2026-12-20 |
| AR-09-07 | T-09-11 | A focus change, a mouse report, and a key release are not keys, so the notice can run while the user scrolls with the mouse or switches windows. This follows Claude Code's "not typed". The page says so. | Autonomous run, pending the maintainer's review | 2026-12-20 |

Notes from the audit that are not risks of their own:

- At the fire, the installed plugin's `Notification` matcher runs in the host with no time limit, as the matcher of every other event does at dispatch. The plugin's own command already runs as the user.
- An oversize JSON `additionalContext` of a waiting idle hook is written to a contained file under the scope's data root and then dropped (the shared mechanism of D-PG5-14). It never reaches the model.
- A new run does not stop an idle hook's process. Each may run up to its 600-second timeout. There is still one fire for each run end.
- When a chunk starts with a terminal report, the filter's regular expression leaves the chunk in the JavaScript engine's legacy `RegExp` statics until the next match in the process. Any extension can already read every key through its own terminal listener, so this crosses no trust boundary.

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-20 | 23 | 23 | 0 | gsd-security-auditor (ASVS level 1, block on high) at `796bd2c3`, after the second review fix pass and the records plan |
| 2026-12-20 | 23 | 23 | 0 | orchestrator, after the audit: the page now names the forged bus events of AR-09-01; no code changed |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-20 by an autonomous run; seven accepted risks wait for the maintainer.
