---
phase: "04"
slug: "subagent-hooks"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-16"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin hook to the session | The user installed the plugin, and its hooks run as the user. | Hook output, capped |
| pi-subagents to the bridge | Only a tool from the package `pi-subagents` counts as `Agent`. Update details are read as typed fields. | Agent name, task, run id, session file path, results |
| pi-subagents' event bus to the bridge | It is trusted only to say that a run is a background run. | Run ids |
| a child to its parent | The parent reads the child's session file as a bounded regular file. | Session id, last message; they go only to hook input |
| the model to an `Agent` guard | The model chooses the input of `subagent`. The guard covers single calls and approved workflow launches. | Agent, task, options |
| probe machine to the repository | The evidence file repeats probe output. | Transcripts with placeholders |

---

## Threat Register

Source paths are relative to `extensions/pi-claude-marketplace/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-04-01 | Spoofing | `agentTool`, `agent-tool-source.ts` | high | mitigate | `createAgentToolSource` (`bridges/hooks/agent-tool-source.ts`) proves the package by the nearest `package.json`; `agentTool` (`mcp-tool-view.ts`) asks it (`agent-tool-source.test.ts`, `dispatch.test.ts`; the foreign-tool scenario in `agent-tool.feature`) | closed |
| T-04-02 | Tampering | `isAgentSubagentCall` | high | mitigate | `isAgentSubagentCall` (`domain/components/hooks/agent-call.ts`): input it cannot read counts as an `Agent` call (`agent-call.test.ts`) | closed |
| T-04-03 | Information disclosure | the `package.json` read | medium | mitigate | `readFileHead` (`bridges/hooks/bounded-read.ts`): absolute regular files only, 65,536 bytes (`bounded-read.test.ts`) | closed |
| T-04-04 | Elevation of privilege | a single call under a tool allowlist without `subagent_launch` | high | mitigate | `toolEventView` (`dispatch.ts`): a single call needs no `subagent_launch` (allowlist scenario in `agent-tool.feature`) | closed |
| T-04-05 | Tampering | `decodeAgentToolInput` | medium | mitigate | `decodeAgentToolInput` (`tool-input-agent.ts`) and `startsUnseenAgentCall` (`event-adapters.ts`): no rewrite starts a child that no `Agent` hook saw (`tool-input-agent.test.ts`, `event-adapters.test.ts`; scenarios) | closed |
| T-04-06 | Information disclosure | debug lines of the source proof | low | mitigate | path and verdict only, through the redacted debug log, once for each path (`agent-tool-source.test.ts`) | closed |
| T-04-07 | Denial of service | the per-path cache | low | accept | AR-04-01 | closed |
| T-04-08 | Elevation of privilege | an unreadable `package.json` | medium | accept | AR-04-02 | closed |
| T-04-09 | Spoofing | `matcherFiresOnToolEvent` | high | mitigate | `matcherFiresOnToolEvent` (`dispatch.ts`): `Agent` applies only to a proved call (`dispatch.test.ts`) | closed |
| T-04-10 | Elevation of privilege | an `Agent` guard dropped at install | high | mitigate | `classifyAlternative` (`domain/components/hooks/matcher.ts`) keeps `Agent` and `Task` (`partition.test.ts`; scenario) | closed |
| T-04-11 | Tampering | `if: "Agent(x)"` | medium | mitigate | `AGENT_CALL_IF` and `NO_CALL_IF` (`if-field/index.ts`; its test; scenario) | closed |
| T-04-12 | Denial of service | a plugin regex tested against two names | low | accept | AR-04-03 | closed |
| T-04-13 | Information disclosure | `translateSubagentStart`, `translateSubagentStop` | medium | mitigate | typed string fields only (`payloads/subagent-start.ts`, `payloads/subagent-stop.ts`; their tests) | closed |
| T-04-14 | Tampering | the admitted set | medium | mitigate | `BUCKET_A_EVENTS` and `MATCHER_RULES` are total records (`hooks-translators.test.ts`, `closed-set-enrollment.test.ts`) | closed |
| T-04-15 | Repudiation | events admitted before their lanes exist | low | accept | AR-04-04 | closed |
| T-04-16 | Tampering | `markSubagentStarted` | medium | mitigate | `markSubagentStarted` (`bridges/hooks/runtime.ts`), claimed before any await (`runtime.test.ts`, `event-router.test.ts`; scenario) | closed |
| T-04-17 | Spoofing | the child identity | medium | mitigate | `captureChildIdentity`, `stopLaneOf`: a known identity only (`event-router.test.ts`) | closed |
| T-04-18 | Denial of service | a slow SubagentStart hook | low | accept | AR-04-05 | closed |
| T-04-19 | Information disclosure | the start context | low | mitigate | `subagentStartPart` sends the text only to the child; the observer drops it and logs a count (`subagent-lifecycle.test.ts`; scenario) | closed |
| T-04-20 | Denial of service | the SubagentStop continuation | medium | mitigate | `recordStopReentry` (`settle.ts`): one cap shared with `Stop` (`settle.test.ts`) | closed |
| T-04-21 | Tampering | a stop event for a child that did not finish | medium | mitigate | `takeStopEnding` (`runtime.ts`): only a normal stop (`settle.test.ts`) | closed |
| T-04-22 | Information disclosure | the StopFailure stdin of a child | low | mitigate | `agent_id` and `agent_type` only when both are known (`payloads/stop-failure.test.ts`) | closed |
| T-04-23 | Tampering | the observer's reading of `details` | medium | mitigate | typed reads of every field (`subagent-lifecycle.ts`; its test) | closed |
| T-04-24 | Information disclosure | the header read of `sessionFile` | medium | mitigate | `readSessionHeaderId` (`child-root-session.ts`): first line, 65,536 bytes, absolute regular file (its test) | closed |
| T-04-25 | Tampering | overlapping updates | medium | mitigate | `start` and `claimEnds` claim before the first await (`subagent-lifecycle.test.ts`) | closed |
| T-04-26 | Denial of service | a slow hook in an update handler | low | accept | AR-04-05 | closed |
| T-04-27 | Denial of service | the entry map | low | mitigate | at most 64 calls, each with all its children; the call idle longest is dropped with one debug line; a bridge load drops all (`subagent-lifecycle.test.ts`) | closed |
| T-04-28 | Elevation of privilege | a rejection out of a Pi handler | medium | mitigate | the public handlers catch and log the error class (`subagent-lifecycle.ts`, `settle.ts`; tests) | closed |
| T-04-29 | Information disclosure | debug lines of the observer | medium | mitigate | debug lines hold ids, counts, and error classes (`subagent-lifecycle.test.ts`) | closed |
| T-04-30 | Elevation of privilege | workflow, `tasks`, and `chain` children | high | mitigate | `agentToolCheck` (`dispatch.ts`) treats `subagent_launch` as a launch, and pi-subagents refuses the child on an error (`dispatch.test.ts`; scenarios, one of them with a background workflow) | closed |
| T-04-31 | Tampering | a launch rewrite | medium | mitigate | `launchRewrite` (`tool-input-agent.ts`): only the task, and only with no resume (tests; scenario) | closed |
| T-04-32 | Elevation of privilege | workflows started by a background child | medium | transfer | AR-04-06; BACKLOG `SAGAP-03`. The request to pi-subagents is drafted and not sent | closed |
| T-04-33 | Spoofing | `createSubagentBus` | medium | mitigate | `createSubagentBus` (`platform/subagent-bus.ts`) checks the payload, keeps the id only, and never throws (its test) | closed |
| T-04-34 | Denial of service | the bus's id list | low | mitigate | 256 run ids at most, oldest first out (`subagent-bus.test.ts`) | closed |
| T-04-35 | Tampering | runner children seen by two processes | medium | mitigate | a run that the bus announced is left to the runner (`subagent-lifecycle.test.ts`; the real runner scenario, red with the check removed) | closed |
| T-04-36 | Tampering | entries of an earlier bridge load | low | mitigate | `capturedGeneration` checks after each await (`subagent-lifecycle.test.ts`) | closed |
| T-04-37 | Repudiation | an install, list, or info site left on the agents-only rule | medium | mitigate | `needsPiSubagents` at each install, list, and info site (`pi-subagents-need.test.ts`; scenarios; zero-count gates) | closed |
| T-04-38 | Spoofing | a regex that only seems to name `Agent` | low | mitigate | `matcherNamesOnlyAgent`: only an exact list counts (`pi-subagents-need.test.ts`) | closed |
| T-04-39 | Information disclosure | old records without the newly admitted groups | low | accept | AR-04-07 | closed |
| T-04-40 | Information disclosure | `docs/research/claude-subagent-hooks.md` | medium | mitigate | the machine-path gate on the file reads 0. No committed check guards a later edit | closed |
| T-04-41 | Repudiation | a document that overstates the `Agent` guard | high | mitigate | the documents name every start that a guard cannot see, resumes and steers included (`docs/hooks-compatibility.md`, "Guards that cannot see a child"; the D-RG4-02 row). Open at the audit, fixed in `f52b9c33` | closed |
| T-04-42 | Tampering | decisions settled without the maintainer | low | accept | AR-04-08 | closed |
| T-04-43 | Elevation of privilege | workflow, `tasks`, and `chain` children under a tool allowlist that leaves `subagent_launch` out | high | accept | AR-04-09 | closed |
| T-04-44 | Repudiation | the end of a failed in-process workflow child | medium | mitigate | `endAtUpdate` runs `StopFailure` for a failed child, a child that fails at once included (`subagent-lifecycle.test.ts`; chain scenario) | closed |
| T-04-45 | Repudiation | an enable, update, reinstall, or record-based result site left on the agents-only rule | medium | mitigate | `needsPiSubagents` at each enable, update, reinstall, and record-based site (scenarios; zero-count gates) | closed |
| T-04-46 | Repudiation | starts of single children with no tool call (found by the audit) | low | mitigate | the document names RPC `spawn`, `/run`, `/prompt-workflow`, and a delegated launch (`f52b9c33`) | closed |
| T-04-47 | Elevation of privilege | the cached answer of the package look-up (found by the audit) | low | accept | AR-04-02 | closed |
| T-04-48 | Spoofing, information disclosure | a symbolic link as a child's session file (found by the audit) | low | accept | AR-04-10 | closed |
| T-04-49 | Denial of service | the wait of a workflow launch for earlier end hooks (found by the audit) | low | accept | AR-04-05 | closed |
| T-04-50 | Denial of service | a plugin regular expression tested against agent names (found by the audit) | low | accept | AR-04-03; BACKLOG `HOOKMATCHRUN-01` | closed |
| T-04-51 | Spoofing | a bus event from another extension (found by the audit) | low | accept | AR-04-11 | closed |
| T-04-52 | Denial of service | the children of one followed call (found by the audit) | low | accept | AR-04-12 | closed |
| T-04-53 | Spoofing | a foreign tool's result that names a run directory | medium | mitigate | `followRun` (`bridges/hooks/subagent-lifecycle.ts`) follows only the result of the proved tool (`subagent-lifecycle.test.ts`) | closed |
| T-04-54 | Information disclosure | a crafted run directory or session file | medium | mitigate | `readFileHead`: absolute regular files only, 8 MiB; `bridges/hooks/workflow-status.ts` keeps five named fields; no path or content in a debug line (`workflow-status.test.ts`, `subagent-lifecycle.test.ts`) | closed |
| T-04-55 | Denial of service | a huge status file, or a run that never ends | medium | mitigate | the bound, one read at a time, an `unref`'d timer, a stop after 20 reads with no status, and the cap of 64 calls (`subagent-lifecycle.test.ts`) | closed |
| T-04-56 | Tampering | a second event after a reload or a repeated state | medium | mitigate | the claims of each child and the generation check (`subagent-lifecycle.test.ts`) | closed |
| T-04-57 | Denial of service | a rejection in a timer callback | high | mitigate | `waitForNextRead`, `readRun`, and `applyStatus` catch each rejection (NFR-2; both test files) | closed |

*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

The auditor checked the register against the code at `f0e49b89` and found T-04-46 to T-04-52. T-04-41 was open then. The fixes landed after the audit, and the orchestrator checked them against the code at `5f9bad7a`.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-04-01 | T-04-07 | The cache holds one answer for each source path, two paths at most in one bridge load. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-02 | T-04-08, T-04-47 | When the `package.json` of pi-subagents is missing, does not parse, or is too long, its tool counts as foreign, and `Agent` guards stay off for it until `/reload`. The debug line shows only with `PI_CLAUDE_MARKETPLACE_DEBUG=1`, and there is none when a higher `package.json` with another name answers. The result is a missing hook, never a false `Agent` call. It needs a broken install, or an npm change under a running Pi. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-03 | T-04-12, T-04-50 | A tool matcher is tested against two constant names. A matcher of the two subagent events is tested against agent names on the main thread with no time limit, as all hook matchers are. BACKLOG `HOOKMATCHRUN-01` holds a limit for all of them. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-04 | T-04-15 | The window that the plan accepted is closed: every lane is built. The lanes where an event does not run are in `docs/hooks-compatibility.md`. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-05 | T-04-18, T-04-26, T-04-49 | Claude Code waits for these hooks too. The time limit of the hook bounds each wait, 600 seconds by default. A plugin can already hold a tool call that long with a `PreToolUse` hook. A child cannot hold the wait, because its files are read with a size limit and special files are refused. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-06 | T-04-32 | A workflow that a background child starts asks for no approval of its children, so an `Agent` guard does not see them. The plan transferred this to pi-subagents, but no request is sent (D-RG-02), so it is an accepted risk until then. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-07 | T-04-39 | A record from before this phase shows no missing-companion marker for its new hooks. The marker is information only. An update or a reinstall corrects it. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-08 | T-04-42 | Each D-RG4 row in `.planning/PROJECT.md` says that it waits for the maintainer. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-09 | T-04-43 | Under a tool allowlist without `subagent_launch`, no `Agent` guard sees the children of a workflow, `tasks`, or `chain` call. No extension can see those starts. The document gives the remedy: list `subagent_launch` too. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-10 | T-04-48 | A child with a shell can point its session file at another file that the user can read. Part of that file then reaches only the input of the plugin's hook, which runs as the same user. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-11 | T-04-51 | Another extension in the same Pi process can announce a foreground run as a background run and stop the events of that child. Such an extension already has every power of this one. | Autonomous run, pending the maintainer's review | 2026-12-16 |
| AR-04-12 | T-04-52 | The limit of pi-subagents on the children of one run bounds the entries of a call. Each entry is small beside the model session it stands for. | Autonomous run, pending the maintainer's review | 2026-12-16 |

The plan's reason for T-04-08 was wrong: it said that a debug line makes the case visible. The wording above replaces it.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-16 | 45 | 44 | 1 (high) | gsd-security-auditor (ASVS level 1, block on high) |
| 2026-12-16 | 52 | 52 | 0 | orchestrator, after the T-04-41 and T-04-46 fixes and the new acceptances |
| 2026-12-16 | 57 | 57 | 0 | orchestrator, for T-04-53 to T-04-57 of plan 04-12, by reading the code at `e704d23e`; no separate auditor run |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-16 by an autonomous run; twelve accepted risks wait for the maintainer.
