---
phase: "06"
slug: "forked-skills"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-18"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Pi's shared event bus | Every extension in the process can emit and read the registration, delegation, and RPC channels. Each answer is checked against a schema and against the request's own ids. | Agent registration, delegation request, updates, responses, spawn request with bindings, spawn reply, completion |
| the main session to a waiting child | Both run in Pi's process. The launch and the load mark are in `globalThis`, which code in the process can read and write, as it can `process.env`. | Launch rules, load marks |
| the main session to a background child | pi-subagents writes the bindings into the child's environment. The child decides its limits from a value that it did not write. A forged value only adds refusals. | `{claudeAgent, skill, rules}` |
| pi-subagents' extension loader to the child entry | An agent that names the file loads it. A file that fails to load is skipped with no error. | `fork-child.ts` |
| a child's result to the session | Text that a model wrote reaches the conversation, the renderer, a tool result, and the print notice. | Result text, status |
| plugin frontmatter to the fork | `context`, `agent`, and `background` choose where the body runs, and under which agent. | Field values, the shown `context` value |
| a generated agent file to the per-fork copy | A file in the agents directory becomes a runtime definition. | Frontmatter fields, body |
| a fork's end to the main session's hooks | Hook commands of installed plugins get the fork's fields. | Agent id and type, last message, transcript path |
| the terminal to the Escape listener | Other components read the same keys. | A lone Escape in the three forms a terminal sends |
| a project's `state.json` to the readers of `forkCount` | A repository can commit a project record. | `forkCount` |
| probe notes to a public document | Notes from a developer machine become published text. | Paths, replaced by placeholders |

---

## Threat Register

Source paths are relative to `extensions/pi-claude-marketplace/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-06-01 | Spoofing | delegation responses on the bus | high | mitigate | `delegate` (`platform/subagent-bus.ts`): schema checks, a match on all three ids, the first response settles and closes the listeners (its test) | closed |
| T-06-02 | Denial of service | a wait that never ends | high | mitigate | `race` (`orchestrators/fork/run-fork.ts`): each wait races a shutdown, a stop, and the answer; `endAll` cancels, then aborts; no timer (its test) | closed |
| T-06-03 | Elevation of privilege | a fork without its limits or under another agent | high | mitigate | `run` (`run-fork.ts`): a refused registration fails the fork, a fork with rules fails when the entry is missing, the launch is set before the registration (its test) | closed |
| T-06-04 | Denial of service | runtime agents left registered | medium | mitigate | one registration per fork, disposed in `finally`, and `onceDispose` (`subagent-bus.ts`; both tests) | closed |
| T-06-05 | Tampering | result text with terminal escapes | medium | mitigate | the renderer of `edge/fork-output.ts` shows `terminalSafeHookNotice` text (its test) | closed |
| T-06-06 | Elevation of privilege | a fork started inside a pi-subagents child | medium | mitigate | `run` checks `isSubagentChild` first and emits nothing (its test; scenario) | closed |
| T-06-07 | Denial of service | a rejection that leaves a Pi handler | medium | mitigate | the fork paths of `edge/skill-aliases.ts` and `edge/command-invocation.ts` catch and report; every call in `endAll` that can throw is guarded (their tests) | closed |
| T-06-08 | Tampering | the generated agent file that the copy reads | medium | mitigate | `assertPathInside` and the trusted-project check (`orchestrators/fork/plugin-agent.ts`; its test) | closed |
| T-06-09 | Denial of service | a copy that collides with a configured agent | high | mitigate | the copy has no `name` or `aliases`, and its name ends with `-fork-<8 hex>` (`domain/fork-agent.ts`; its test) | closed |
| T-06-10 | Elevation of privilege | an `agent` value that names a powerful agent | low | accept | AR-06-01 | closed |
| T-06-11 | Information disclosure | the result text and the transcript path in hook fields | low | accept | AR-06-02 | closed |
| T-06-12 | Elevation of privilege | limits that do not reach a waiting child, or its own child | high | mitigate | `fork-child.ts` refuses every call until it reads its launch; a judge that throws refuses (`edge/run-settings.ts`); the rules end with `Agent` and `Workflow` (tests; scenario) | closed |
| T-06-13 | Tampering | the `globalThis` registry | medium | mitigate | `orchestrators/fork/fork-launch.ts`: `Symbol.for` key, frozen entries, a schema on read, an unreadable entry refuses all (its test) | closed |
| T-06-14 | Information disclosure | the rules in the registry | low | accept | AR-06-03 | closed |
| T-06-15 | Spoofing | another agent that loads the entry | medium | mitigate | only a per-fork definition names the entry; a child with no launch gets every call refused (`fork-child.test.ts`) | closed |
| T-06-16 | Tampering | two forks that take each other's launch | medium | mitigate | 8 hex digits of the request id in each name; `setForkLaunch` refuses a taken name, and the fork fails (tests) | closed |
| T-06-17 | Denial of service | a rejection in the entry's handlers | medium | mitigate | `readForkLaunch` catches every throw; a failed read keeps refuse-all (`fork-child.test.ts`) | closed |
| T-06-18 | Elevation of privilege | a waiting child whose entry did not load | high | mitigate | the entry check before any registration, and the mark check at the first work update and at the end (`run-fork.ts`; its test) | closed |
| T-06-19 | Repudiation | a fork started inside a waiting fork's child | low | accept | AR-06-04 | closed |
| T-06-20 | Spoofing | an extension in the process that writes the registry, the marks, or the channels | medium | accept | AR-06-05 | closed |
| T-06-21 | Denial of service | a wait inside a tool's `execute` or a `tool_result` handler | high | mitigate | each start point passes its abort signal as the fork's stop (`edge/skill-read.ts`, `edge/command-tool.ts`, `edge/fork-output.ts`; their tests) | closed |
| T-06-22 | Elevation of privilege | a fork's limits in the main session, or a body without them | high | mitigate | a result or a launch starts no run settings; an inline end starts them (the four start points; their tests) | closed |
| T-06-23 | Tampering | a child's result in a tool result | low | accept | AR-06-06 | closed |
| T-06-24 | Elevation of privilege | a background child without the fork's rules | high | mitigate | `forkBindings` (`fork-launch.ts`): size cap, JSON, own key, schema; the rules join the inherited ones; an unreadable value refuses all (tests; scenarios) | closed |
| T-06-25 | Tampering | a forged binding in a child's environment | medium | mitigate | read only under `PI_SUBAGENT_CHILD=1`, own key, closed schema, and it only adds rules (tests) | closed |
| T-06-26 | Denial of service | a chain of forks from a fork's child | medium | mitigate | a fork in a child runs inline, and a start of the binding's own skill is refused (`run-fork.test.ts`; scenarios) | closed |
| T-06-27 | Information disclosure | the rules and the agent name in the child's environment | low | accept | AR-06-03 | closed |
| T-06-28 | Spoofing | forged spawn replies or completion events | medium | mitigate | `spawnBackground` and `watchAsyncRun` (`subagent-bus.ts`): schema, the request id must repeat, the async id comes from the reply only (its test) | closed |
| T-06-29 | Denial of service | runtime agents left registered after a launch | medium | mitigate | `launched` (`run-fork.ts`) releases at completion, at once on a failed launch, and at `endAll` (its test) | closed |
| T-06-30 | Denial of service | a launch wait that never ends | medium | mitigate | the reply races a stop and a shutdown, and either closes the reply listener (`run-fork.test.ts`, `subagent-bus.test.ts`) | closed |
| T-06-31 | Elevation of privilege | bindings that would not reach the child whole | high | mitigate | the 16,384-byte check before anything registers; a refused spawn fails the fork (`run-fork.test.ts`) | closed |
| T-06-32 | Information disclosure | the spawn request on the shared bus | low | accept | AR-06-05 | closed |
| T-06-33 | Tampering | the result text in the `fork-result` notice | medium | mitigate | `notifyForkResult` (`shared/notification-dispatch.ts`) shows `terminalSafeHookNotice` text (its test) | closed |
| T-06-34 | Denial of service | the Escape listener | low | mitigate | `edge/fork-wait-ui.ts` consumes only a lone Escape and closes once, in `finally` (its test) | closed |
| T-06-35 | Tampering | a `context` value in an install line | low | mitigate | `shownValue` (`domain/invocation-frontmatter.ts`; its test) | closed |
| T-06-36 | Tampering | a forged `forkCount` in a project record | low | mitigate | the schema takes only an integer of at least 1 (`persistence/state-io.ts`; its test) | closed |
| T-06-37 | Repudiation | an old record that lacks `forkCount` | low | accept | AR-06-07 | closed |
| T-06-38 | Information disclosure | `docs/research/claude-forked-skills.md` | medium | mitigate | placeholders for every machine path; no home or temporary path in the file; the TruffleHog hook | closed |
| T-06-39 | Repudiation | decisions settled without the maintainer | low | mitigate | each D-RG6 row and amendment note in `PROJECT.md` says so; each summary lists its questionable decisions | closed |
| T-06-40 | Tampering | a document that claims more than a scenario proves | low | mitigate | each fork Status row cites scenario title lines; the windows and the trust boundary are named in `docs/skills-commands-compatibility.md` | closed |
| T-06-41 | Elevation of privilege | a background fork's child without the whole extension | high | mitigate | `fork-child.ts` refuses every call until `index.ts` sets the mark `fork-binding-judged`; a limited background fork's agent names the entry (tests; scenario) | closed |
| T-06-42 | Elevation of privilege | a child under a capability ceiling that denies extensions | medium | accept | AR-06-08 | closed |
| T-06-43 | Tampering | the mark in `globalThis` | low | accept | AR-06-05 | closed |
| T-06-44 | Elevation of privilege | a background `subagent` child that the model starts, when the extension is loaded only with `--extension` | medium | accept | AR-06-09 (found during execution, no plan row) | closed |
| T-06-45 | Elevation of privilege | a child entry file that is there but fails to load, in a background child without the whole extension | medium | accept | AR-06-10 (found during execution, no plan row) | closed |

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-06-01 | T-06-10 | The value can only name an agent that the user installed, one of the two read-only built-in agents, or `general-purpose`. Claude Code offers the same choice. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-02 | T-06-11 | Hooks of installed plugins already see the main session's messages, and Claude Code sends the same fields. The transcript path is sent only when the file exists. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-03 | T-06-14, T-06-27 | The rules and the agent name come from an installed plugin's frontmatter and hold no secret. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-04 | T-06-19 | A waiting child loads only the child entry, which starts no fork, so a chain of forks ends at one level. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-05 | T-06-20, T-06-32, T-06-43 | The extension does not guard against code in its own process. Such code can already read and change `process.env`, the bus, and `globalThis`, and can remove a `tool_call` block by other means. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-06 | T-06-23 | The main model reads the child's text as any tool output. No path and no command is built from it. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-07 | T-06-37 | A record from before this phase shows no fork marker until a reinstall or an update. No behavior of a fork depends on the field. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-08 | T-06-42 | No code of this extension loads in such a child. Only a host integration that imports pi-subagents' API can register such a ceiling. The backlog holds an idea that would close it (FORKPLACEHOLDER-01). | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-09 | T-06-44 | The same gap has been open since the run settings of a skill (D-RG5-07): a child that does not load this extension carries no limit. The remedy is to install the extension through Pi's settings. A fork's own child is covered by T-06-41. | Autonomous run, pending the maintainer's review | 2026-12-18 |
| AR-06-10 | T-06-45 | pi-subagents skips an entry that fails to load, with no error. A waiting fork then fails, because its mark is missing. A background child that also lacks the whole extension runs the body with no limits. The file ships in the package, so this needs a damaged install. | Autonomous run, pending the maintainer's review | 2026-12-18 |

The auditor's notes, none of which opens a threat:

- The `session_shutdown` handler has no try/catch of its own. Every call inside `endAll` that can throw is guarded and tested. What stays unguarded is a bus unsubscribe and `AbortController.abort`.
- No committed gate checks that a Status row of the skills guide cites a scenario title line. The check was a one-time step of the records plan.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-18 | 43 | 43 | 0 | gsd-security-auditor (ASVS level 1, block on high), after the review fixes |
| 2026-12-18 | 45 | 45 | 0 | orchestrator, with the two risks that were accepted during execution |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-18 by an autonomous run; ten accepted risks wait for the maintainer.
