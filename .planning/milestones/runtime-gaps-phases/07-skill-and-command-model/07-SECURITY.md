---
phase: "07"
slug: "skill-and-command-model"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-19"
---

# Phase 07 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin frontmatter to the session's model | Text that a plugin author wrote chooses the model, and so the cost, of a run that the user typed. | `model` value (trimmed string) |
| the extension to Pi's model state | The run record switches the model and the level, and must give them back at every end. | `setModel` target, thinking level |
| Pi's registry to the resolver | An in-memory list of models, and which of them have a key. No network read. | `ctx.model`, `getAll`, `getAvailable`; at the heal, `find` and `hasConfiguredAuth` |
| the session file to the heal | Anyone who can write the session file can forge the entry. | `claude-run-settings` entry: state, levels, model to restore, model set |
| Pi's `model_select` to the hooks bridge | The event does not say who switched; only the own-switch mark does. | `event.model`, the mark's targets |
| the author's value to the terminal and JSON output | The value reaches the user only through the warning. | value quoted by `shownValue` |
| the extension to pi-subagents | A runtime agent definition decides the child's model. | `model: "<provider>/<id>"` |
| a start by the model to the session's model | The model can start a skill or a command at any time. | settings with no target |
| the test fixture to the claim | The fixture's provider decides which models a real child may ask for. | the model of each provider request |
| the plan record to the reader | Only the record says whether a fallback replaced the real child scenario. | the `Real child proof` line |
| a staged command to the run | A command map's `model` reaches the run. | `model`, written as JSON into the staged frontmatter |
| the documents to the user | The user learns the costs and the recovery from the docs. | the Model, Costs, and Differences sections |

---

## Threat Register

Source paths are relative to `extensions/pi-claude-marketplace/`. "The page" is `docs/skills-commands-compatibility.md`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-07-01 | Elevation of privilege (cost) | a plugin skill's `model` | medium | accept | AR-07-01 | closed |
| T-07-02 | Denial of service | a `pi.setModel` that rejects, throws, or returns false inside a Pi handler | high | mitigate | `switchModel` (`orchestrators/run-settings/run-record.ts`) holds the only `pi.setModel` call, catches every failure, and ends the mark in a `finally`; the handlers of `edge/run-settings.ts` await the record inside try/catch; the warning of `edge/run-model.ts` has its own try/catch; a run start that waits for a failed close goes on (their tests) | closed |
| T-07-03 | Tampering | the session left on the skill's model after the run ends | high | mitigate | the close at `agent_settled` and at the next run start switches back while the session is on a model the record set and the user picked none since (`closeRecord`, `switchBack`; scenario "The prompt after a typed skill with a model runs on the session's model"; unit cases). Residual ends: AR-07-05 | closed |
| T-07-04 | Elevation of privilege | the model's own starts switching the session's model | high | mitigate | `start` never reads a model; a target comes only from the typed `input` handlers through `expect`; the handlers of the starts by the model hold only `start` (unit case "a start with a model and an effort sets the effort and switches no model"; scenarios) | closed |
| T-07-05 | Information disclosure | resolving a model through the network or a key | low | mitigate | `resolveRunModel` reads only `ctx.model`, `getAll()`, and `getAvailable()`; `domain/claude-model.ts` matches with `===` and two fixed patterns (their tests) | closed |
| T-07-06 | Tampering | a `model` value of another type, or with control characters | low | mitigate | `runSettingsOf` (`domain/run-settings.ts`) keeps only a non-blank string; no debug line of this phase holds the value (its test) | closed |
| T-07-07 | Tampering | a forged `claude-run-settings` entry at `session_start` | medium | mitigate | the closed schema of `run-entry.ts`; only the last entry counts; the heal needs the current model to equal the entry's model, and a model to restore that the registry holds with a key (their tests) | closed |
| T-07-08 | Tampering | the session left on the skill's model after a crash, an Escape, a `/new`, or a failed run | high | mitigate | the heal of `sessionStarted`, awaited at `session_start`; the close at `agent_settled` does not look at an abort (scenarios for a crash, an Escape, and a failed run; unit case for a new session). Residual ends: AR-07-05 | closed |
| T-07-09 | Denial of service | a model to restore that is gone or has no key at the heal | medium | mitigate | `healModel`: one debug line and no switch for a lookup that misses or throws; the level heal and the closed entry still run (its tests) | closed |
| T-07-10 | Tampering | an entry with the new fields read by an earlier release | low | accept | AR-07-02 | closed |
| T-07-11 | Tampering | the return overriding a model the user picked during the run | medium | mitigate | `modelSelected` keeps the user's last pick; a typed start gives it back; a pick during the start's switch becomes the model to give back; the end follows picks to the newest one (scenarios for a pick and for a pick away and back; unit cases) | closed |
| T-07-12 | Repudiation | the mark hiding a switch that the user made | medium | mitigate | the mark (`shared/own-model-switch.ts`) compares provider and id and holds the target of every own switch that has not ended; the bridge skips only a held target (scenario in `features/hook/model-switch.feature`; unit cases for another provider and another id) | closed |
| T-07-13 | Tampering | an own switch erasing the hook output of a user's earlier switch | low | mitigate | the skip of `modelSelectHandlerFor` returns before the model switch slot is replaced (its test) | closed |
| T-07-14 | Denial of service | a mark left set after a failed `pi.setModel` | medium | mitigate | `end(target)` runs in a `finally` and removes one entry only (tests for false, a throw, and a rejection) | closed |
| T-07-15 | Tampering | terminal control characters or a long value in the warning | medium | mitigate | the warning shows the value through `shownValue` (its test with a long value that starts with a control character) | closed |
| T-07-16 | Elevation of privilege | a value that cannot run moving the run to a model of another name or provider | medium | mitigate | only a model of the available list is returned; an unavailable value gives no model, and the run stays on the session's model (scenarios pin the first call's model) | closed |
| T-07-17 | Information disclosure | the warning naming a key or a provider's setting | low | mitigate | the line names only the subject and the author's value, and goes through the notification chokepoint (its tests) | closed |
| T-07-18 | Tampering | a fork definition carrying the author's raw `model` value | medium | mitigate | `childDefinition` (`orchestrators/fork/run-fork.ts`) writes only `<provider>/<id>` of a resolved model, in both lanes (its tests; scenarios) | closed |
| T-07-19 | Elevation of privilege (cost) | a fork that the model starts running its child on a costlier model | low | accept | AR-07-03 | closed |
| T-07-20 | Elevation of privilege | a start by the model, or the inline end of its fork, switching the session's model | high | mitigate | `edge/skill-read.ts` and `edge/command-tool.ts` pass the model only to the fork; their inline end starts the settings with no target (their tests; scenarios) | closed |
| T-07-21 | Spoofing | the real child fixture accepting any model and hiding a wrong one | low | mitigate | `features/lib/real-subagent-child.ts` answers only its declared models and refuses any other (scenario with the real child) | closed |
| T-07-22 | Denial of service | a model scope of pi-subagents refusing the skill's model | low | accept | AR-07-04 | closed |
| T-07-23 | Repudiation | a command that an earlier release installed, which runs without its map's model | low | mitigate | the page's Model section and D-RG7-07 name the reinstall; `bridges/commands/staged-command.ts` writes the map's value as JSON | closed |
| T-07-24 | Information disclosure | a machine path in a new or changed document | low | mitigate | no home, temp, or user path in the research file or in a line this phase added under `docs/` (the auditor's search) | closed |
| T-07-25 | Repudiation | a Status citation that names no scenario | medium | mitigate | the auditor ran the citation loop again: 234 citations in the two pages, none off a `Scenario` line | closed |
| T-07-26 | Elevation of privilege (cost) | a user who does not know that a skill's model can cost more | low | mitigate | the page's Costs section names the cold cache and the compaction | closed |
| T-07-27 | Repudiation | a fallback that drops the real child proof with no record | medium | mitigate | `07-VALIDATION.md` holds `**Real child proof:** scenario`, and the scenario exists | closed |

*Status: open · closed*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-07-01 | T-07-01 | The user typed the skill, and Claude Code honors `model` the same way with no question. Only a typed start switches the session. The page's Model and Costs sections say so. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-07-02 | T-07-10 | An earlier release's closed schema does not read the new entry and heals nothing. No published release writes or reads this entry yet. This row is its first durable record. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-07-03 | T-07-19 | Claude Code also runs a fork's child on the skill's model, and the session's model does not change. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-07-04 | T-07-22 | A refused launch fails with pi-subagents' reason (D-RG6-05), and the definition names only a model with a key. | Autonomous run, pending the maintainer's review | 2026-12-19 |
| AR-07-05 | T-07-03, T-07-08 | The session can stay on the skill's model when Pi refuses the switch back, when the model to restore is gone or has no key at the heal, when the heal's own switch fails, and when Pi crashes between a second typed start's entry and its switch, or after a pick during a start's switch. Each needs a refused switch or a crash in a short window, the level still comes back, the user can pick the model again, and the page lists these ends. Pi offers no hook that would close them (D-RG-02). | Autonomous run, pending the maintainer's review | 2026-12-19 |

The auditor's notes, none of which opens a threat:

- No committed gate checks that a Status citation of the two compatibility pages points at a scenario line. The check is a one-time step of the records plan and of each fix pass.
- `pi.setModel` awaits Pi's own key check inside the awaited `message_start` handler, so the start of the run waits for it, as Pi's own `/model` does. The resolver itself reads no network.
- A `/new` that begins while the switch back is under way can find the old session on the skill's model. The session heals when the user opens it again.
- The run settings entry now holds the provider and id of two models, and JSON mode prints appended entries. The session's own model entries hold the same data, and none of it is secret.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-19 | 27 | 27 | 0 | gsd-security-auditor (ASVS level 1, block on high), after the second review fix pass |
| 2026-12-19 | 27 | 27 | 0 | orchestrator, after the third review fix pass: read the diff of `run-record.ts` and the docs; no mitigation was removed, and a run start whose own close fails now still opens its starts (T-07-02) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-19 by an autonomous run; five accepted risks wait for the maintainer.
