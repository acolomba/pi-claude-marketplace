---
phase: "05"
slug: "skill-effort-and-tool-limits"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-17"
---

# Phase 05 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| plugin frontmatter to the run | `effort` and `disallowed-tools` guard against the model's mistakes. They do not contain a hostile plugin, whose hooks and MCP servers already run as the user. | Effort, rules |
| the model to a tool | Each call is judged before it runs, nested and rewritten calls included. A judge that fails refuses. | Tool name, input |
| another extension to the judge | A tool counts as `Agent` or `Workflow` by its package. One with no proof is refused under that limit. | Tool source path |
| the main Pi to a background child | Who can set a child's environment already controls the child. A forged value only adds refusals. | Limit rules |
| the session file to the heal | The file belongs to the user. The heal restores one of seven levels, and only from the level that the record set. | Two levels |

---

## Threat Register

Source paths are relative to `extensions/pi-claude-marketplace/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-05-01 | Tampering | `parseSkillEffort`, `runSettingsOf` | medium | mitigate | `parseSkillEffort` and `runSettingsOf` (`domain/run-settings.ts`; its test) | closed |
| T-05-02 | Denial of service | `edge/run-settings.ts` handlers | medium | mitigate | each handler in `edge/run-settings.ts` has its own try/catch (its test, the NFR-2 cases) | closed |
| T-05-03 | Information disclosure | debug lines of the record | low | mitigate | `runStarting` writes one fixed debug line (`run-record.test.ts`) | closed |
| T-05-04 | Tampering | the session's level after a run | medium | mitigate | `close` (`run-record.ts`) restores the level only while it is the one that the record set (its test; scenarios) | closed |
| T-05-05 | Tampering | `lastRunSettingsEntry`, the heal | medium | mitigate | `lastRunSettingsEntry` (`run-entry.ts`): two closed shapes, the last entry only (`run-entry.test.ts`, `run-record.test.ts`) | closed |
| T-05-06 | Denial of service | the level after a crash | medium | mitigate | `start` (`run-record.ts`) writes the entry before it changes the level (its test; the kill scenario) | closed |
| T-05-07 | Information disclosure | the session entry, JSON mode `entry_appended` | low | mitigate | the entry holds its state and two levels (`run-record.test.ts`, exact data) | closed |
| T-05-08 | Elevation of privilege | pending starts | medium | mitigate | `inputArrived` and `runStarting` (`run-record.ts`; its test) | closed |
| T-05-09 | Denial of service | the `session_start`, `input`, `before_agent_start`, and `model_select` handlers | medium | mitigate | try/catch in each handler (`test/edge/run-settings.test.ts`) | closed |
| T-05-10 | Elevation of privilege | late `tool_call` handler | high | mitigate | `registerRunSettings` runs after `registerHooksBridge` in `index.ts` (the hook rewrite scenario) | closed |
| T-05-11 | Elevation of privilege | a hook `allow` | medium | mitigate | the `late` judge runs after any hook decision (the hook `allow` scenario) | closed |
| T-05-12 | Elevation of privilege | judge errors, a stale bridge generation, an empty hook bucket, a mode without notifications | high | mitigate | `toolLimitHandler` (`edge/run-settings.ts`) refuses when the judge throws, in every mode (its test) | closed |
| T-05-13 | Spoofing | a foreign tool named `subagent` | medium | mitigate | `createAgentToolSource` and `mayBeAgentTool`: a tool passes only when its package proves that it is foreign (`start-limits.test.ts`) | closed |
| T-05-14 | Tampering | case or spelling of rule names | medium | mitigate | `compileLimit` (`limit-rules.ts`): a rule that it cannot read limits the whole tool (its test) | closed |
| T-05-15 | Denial of service | slow patterns in rule text | medium | mitigate | `matchTokens` (`bridges/hooks/if-field/glob.ts`): the cost is at most rule length times text length. Open at the audit, fixed in `60a61383` and `3dd8ed22` (`glob.test.ts`) | closed |
| T-05-16 | Information disclosure | debug lines of the judge | low | mitigate | the lines name the tool and the error class (`limit-rules.test.ts`, `tool-limits.test.ts`) | closed |
| T-05-17 | Elevation of privilege | proxy spellings of a limited tool | high | mitigate | `proxyCall` and `proxyPassesLimit` (`mcp-limits.ts`): refuse unless the call shows another tool (its test; scenarios) | closed |
| T-05-18 | Elevation of privilege | calls made by another tool (`parentToolCallId`), Pi's codemode | medium | mitigate | Pi sends each nested call through the same event, and the handler judges it (`mcp-limits.test.ts`) | closed |
| T-05-19 | Elevation of privilege | an unreadable tool identity, an error in the early judge | high | mitigate | `mcpRefusal` reads the tools itself, and a failed read refuses (`tool-limits.test.ts`) | closed |
| T-05-20 | Tampering | path traversal around a path rule (`sub/../a.txt`, an absolute path) | medium | mitigate | `toolPath` (`bridges/hooks/tool-input.ts`) resolves the path as Pi's tools do. Open at the audit, fixed in `9c7e07fb` (`tool-input.test.ts`; two scenarios) | closed |
| T-05-21 | Spoofing | the `SKILL.md` read start | medium | mitigate | `stagedSkillName` and `readSkill` (`orchestrators/skill-invocation.ts`; its test) | closed |
| T-05-22 | Elevation of privilege | `Skill` limits | low | accept | AR-05-01 | closed |
| T-05-23 | Denial of service | the start inside a tool's `execute` and a `tool_result` handler | medium | mitigate | try/catch around each start (`edge/skill-read.ts`, `edge/command-tool.ts`; their tests) | closed |
| T-05-24 | Spoofing | who can set the variable | medium | mitigate | `readChildLimits` runs only in a pi-subagents child (`index.ts`; the scenario of a `pi` outside pi-subagents) | closed |
| T-05-25 | Denial of service | the size of the variable | medium | mitigate | the size check comes before the parse (`child-limits.ts`; its test) | closed |
| T-05-26 | Tampering | parsing the variable | medium | mitigate | a value that does not parse refuses every call (`child-limits.ts`, `tool-limits.ts`; tests; scenario) | closed |
| T-05-27 | Tampering | several child sessions in one runner | low | mitigate | the factory reads the value once for each load, and a child never writes it (`child-limits.test.ts`) | closed |
| T-05-28 | Elevation of privilege | a variable that stays after the run | medium | mitigate | `close` and `sessionStarted` clear it (`run-record.test.ts`) | closed |
| T-05-29 | Information disclosure | rule text visible to every process the run starts | low | accept | AR-05-02 | closed |
| T-05-30 | Elevation of privilege | a child that runs in pi's own process (foreground, or an in-process workflow child) | medium | accept | AR-05-03 | closed |
| T-05-31 | Tampering | the effort value in an install line | medium | mitigate | `shownEffort` (`domain/invocation-frontmatter.ts`): cut, quoted, hidden characters shown (its test; scenario) | closed |
| T-05-32 | Information disclosure | `docs/research/claude-skill-run-settings.md` and the other documents | low | mitigate | the document names no home or temporary path | closed |
| T-05-33 | Elevation of privilege | a `PreToolUse` hook that rewrites a call into a limited file, MCP tool, or proxy target | high | mitigate | `late` (`tool-limits.ts`) judges the rewritten input again (its test; scenario) | closed |
| T-05-34 | Elevation of privilege | the two `tool_call` handlers of a child, which has no open record | high | mitigate | `toolLimitHandler` runs while `inheritsLimits()`, with no open record (its test; scenarios) | closed |
| T-05-35 | Elevation of privilege | the `workflow` tool of pi-dynamic-workflows (found by the audit) | medium | mitigate | `judgeWorkflowCall` (`start-limits.ts`): a `Workflow` limit refuses it, as in Claude Code; `bf291666` (its test; scenario). The agents of a workflow: AR-05-03 | closed |
| T-05-36 | Elevation of privilege | shell forms that hide a command from a `Bash` rule (found by the audit) | medium | mitigate | `commandForms` (`if-field/bash.ts`), form by form as Claude Code 2.1.348 does; `ccef4383` to `c9ca5691`, with `shell-lexer.ts` (`bash.test.ts`, `shell-lexer.test.ts`, and the verdict table of `if-field/index.test.ts`; scenarios) | closed |
| T-05-37 | Information disclosure | plugin text in a refusal (found by the audit) | low | mitigate | `showHiddenCharacters` in each refusal that names a rule, an agent, or an MCP tool; `56749bfd` (tests) | closed |
| T-05-38 | Elevation of privilege | a mission that wakes the main session later (found by the audit) | low | accept | AR-05-04 | closed |
| T-05-39 | Tampering | a long-lived process that keeps the variable (found by the audit) | low | accept | AR-05-05 | closed |
| T-05-40 | Spoofing | the cached source proof of a tool (found by the audit) | low | accept | AR-05-06 | closed |
| T-05-41 | Elevation of privilege | an action that a later pi-subagents adds (found by the audit) | medium | mitigate | an unknown action is refused; `pi-subagents-action-conformance.test.ts` compares the list with the installed peer; `61003ffa` | closed |

*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

The auditor checked the register against the code at `51c7fa04` and found T-05-35 to T-05-41. T-05-15 and T-05-20 were open then, both medium. The fixes landed after the audit, and the orchestrator checked them against the code at `c9ca5691`.

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-05-01 | T-05-22 | Only a read whose path resolves to the file that Pi loaded starts a skill or meets a `Skill` limit. A link, a spelling that Pi tries only when a file is missing, and a shell read give the model the text with no run settings. The text is on disk for the model to read anyway. | Autonomous run, pending the maintainer's review | 2026-12-17 |
| AR-05-02 | T-05-29 | A rule comes from the plugin's own frontmatter, which every process of this user can read. The variable gives the processes of a run no text that they could not read already. | Autonomous run, pending the maintainer's review | 2026-12-17 |
| AR-05-03 | T-05-30, T-05-35 | A child that does not load this extension carries none of the limits: a foreground child, a background child whose agent has an `extensions` list, a child on another machine or behind a launcher that drops the environment, and the agents of a workflow. An `Agent` or a `Workflow` limit still refuses the start. The documents name each case. | Autonomous run, pending the maintainer's review | 2026-12-17 |
| AR-05-04 | T-05-38 | The later run is a new run, and limits end with their run by design (D-RG5-01). | Autonomous run, pending the maintainer's review | 2026-12-17 |
| AR-05-05 | T-05-39 | A process that outlives the run can give its children limits that have ended. That adds refusals and lifts none. | Autonomous run, pending the maintainer's review | 2026-12-17 |
| AR-05-06 | T-05-40 | The proof is kept for each source path in one bridge load, and the tool list is read again for each call. Only a `package.json` that changes at the same path keeps its old answer until `/reload`. | Autonomous run, pending the maintainer's review | 2026-12-17 |

The plans' reasons for T-05-22, T-05-29, and T-05-30 were too narrow or wrong. The wording above replaces them.

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-17 | 34 | 32 | 2 (medium) | gsd-security-auditor (ASVS level 1, block on high) |
| 2026-12-17 | 41 | 41 | 0 | orchestrator, after the fixes and the new acceptances |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-17 by an autonomous run; six accepted risks wait for the maintainer.
