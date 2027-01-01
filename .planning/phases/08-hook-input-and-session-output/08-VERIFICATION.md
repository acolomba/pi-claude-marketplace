---
phase: 08-hook-input-and-session-output
verified: 2027-01-01T17:13:03Z
status: passed
score: 7/7 must-haves verified
covered_files: [".planning/phases/08-hook-input-and-session-output/08-01-PLAN.md",".planning/phases/08-hook-input-and-session-output/08-01-SUMMARY.md",".planning/phases/08-hook-input-and-session-output/08-DISCUSSION-LOG.md",".planning/phases/08-hook-input-and-session-output/08-RESEARCH.md",".planning/phases/08-hook-input-and-session-output/08-REVIEW.md",".planning/phases/08-hook-input-and-session-output/08-SECURITY.md",".planning/phases/08-hook-input-and-session-output/08-VALIDATION.md","CHANGELOG.md","docs/hooks-compatibility.md","docs/parity/README.md","docs/parity/hook-events.md","docs/parity/hook-handlers.md","docs/parity/hook-input-prompts.md","docs/parity/hook-input.md","docs/parity/hook-matchers.md","docs/parity/hook-output.md","docs/parity/settings-and-variables.md","extensions/pi-claude-marketplace/bridges/hooks/agent-metrics.ts","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts","extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/bash-changes.ts","extensions/pi-claude-marketplace/bridges/hooks/child-root-session.ts","extensions/pi-claude-marketplace/bridges/hooks/context-cap.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-compaction.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-output-files.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts","extensions/pi-claude-marketplace/bridges/hooks/model-pricing.ts","extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts","extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/stop.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-stop.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-submit.ts","extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/session-output.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/stop-tasks.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts","extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/tool-result-search-shell.ts","extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts","extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts","extensions/pi-claude-marketplace/bridges/mcp/builtin-overrides.ts","extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/agent-file.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts","extensions/pi-claude-marketplace/orchestrators/mcp/hook-origins.ts","extensions/pi-claude-marketplace/platform/git.ts","extensions/pi-claude-marketplace/platform/mcp-status.ts","extensions/pi-claude-marketplace/platform/pi-api.ts","features/hook/agent-outcomes.feature","features/hook/agent-tool.feature","features/hook/async.feature","features/hook/bash-changes.feature","features/hook/configuration.feature","features/hook/foreground-children.feature","features/hook/http-answers.feature","features/hook/mcp-entry-tools.feature","features/hook/mcp-tool-names.feature","features/hook/model-switch.feature","features/hook/prompt-outcomes.feature","features/hook/session-display.feature","features/hook/session-end.feature","features/hook/session-input.feature","features/hook/session-output.feature","features/hook/session.feature","features/hook/stop-failure.feature","features/hook/tool-failure.feature","features/hook/tool-use.feature","features/lib/hook-files.ts","features/lib/hook-recorder.ts","features/lib/hook-run-tokens.ts","features/lib/hook-session-tokens.ts","features/lib/pi-one-shot.ts","features/lib/pi-tui.ts","features/lib/real-subagent-child.ts","features/lib/scripted-model/rpc-turn.ts","features/plugin/reinstall-earlier-installation.feature","features/plugin/subagent-child.feature","features/skill/fork.feature","features/skill/hooks.feature","features/skill/run-tool-limits.feature","features/step_definitions/hook/agent-hooks.steps.ts","features/step_definitions/hook/agent-isolation.steps.ts","features/step_definitions/hook/agent-outcomes.steps.ts","features/step_definitions/hook/async.steps.ts","features/step_definitions/hook/bash-changes.steps.ts","features/step_definitions/hook/http-sessions.steps.ts","features/step_definitions/hook/http.steps.ts","features/step_definitions/hook/prompt-hooks.steps.ts","features/step_definitions/hook/prompt-stops.steps.ts","features/step_definitions/hook/runs.steps.ts","features/step_definitions/hook/session-display.steps.ts","features/step_definitions/hook/session-input.steps.ts","features/step_definitions/hook/session-output.steps.ts","features/step_definitions/hook/tool-use.steps.ts","features/step_definitions/model.steps.ts","features/step_definitions/plugin/subagent-hooks.steps.ts","features/step_definitions/session.steps.ts","parity/hook-events.json","parity/hook-handlers.json","parity/hook-input-prompts.json","parity/hook-input.json","parity/hook-matchers.json","parity/hook-output.json","parity/settings-and-variables.json","test/architecture/hooks-lifecycle.test.ts","test/bridges/hooks/agent-metrics.test.ts","test/bridges/hooks/async-rewake/registry.test.ts","test/bridges/hooks/background-agent.test.ts","test/bridges/hooks/bash-changes.test.ts","test/bridges/hooks/context-cap.test.ts","test/bridges/hooks/dispatch-exec.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-compaction.test.ts","test/bridges/hooks/hook-output-files.test.ts","test/bridges/hooks/hook-payload.test.ts","test/bridges/hooks/hook-session.test.ts","test/bridges/hooks/hook-transcript.test.ts","test/bridges/hooks/mcp-tool-exec.test.ts","test/bridges/hooks/mcp-tool-view.test.ts","test/bridges/hooks/model-pricing.test.ts","test/bridges/hooks/model-switch.test.ts","test/bridges/hooks/observed-subagent.test.ts","test/bridges/hooks/payloads/post-model-switch.test.ts","test/bridges/hooks/payloads/session-start.test.ts","test/bridges/hooks/payloads/stop-failure.test.ts","test/bridges/hooks/payloads/stop.test.ts","test/bridges/hooks/payloads/subagent-stop.test.ts","test/bridges/hooks/payloads/user-prompt-submit.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/session-output.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/stop-tasks.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/tool-result-agent.test.ts","test/bridges/hooks/tool-result-search-shell.test.ts","test/bridges/hooks/translation-context.test.ts","test/bridges/hooks/wire-protocol.test.ts","test/index.test.ts","test/orchestrators/agent-models/agent-file.test.ts","test/orchestrators/agent-models/agent-start.test.ts","test/orchestrators/mcp/hook-origins.test.ts","test/platform/git.test.ts","test/platform/mcp-status.test.ts","test/platform/pi-api.test.ts"]
covered_digest: "v5:sha256:6deb2a29a4c1a26dbd11ef0a5b9990dde78755b014eb04f2415b7871f5ab1c4a"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
re_verification:
  previous_status: gaps_found
  previous_score: "3/7"
  gaps_closed:
    - "PHIO-06 — Emit allowed terminal operations once and reject unsafe sequences as a whole."
    - "PHIO-02 — Include verified user and trusted project MCP origins and review the Bash preview limits."
  gaps_remaining: []
  regressions: []
---

# Phase 8 verification — Hook Input and Session Output

**Passed** on `features/gaps12` at `2027-01-01T17:13:03Z`. Re-verification closed both gaps from the 2027-01-01 04:23 UTC report. The maintainer also resolved the open questions about temporary history and startup behavior. No overrides applied.

**Goal** — A hook reads every input field that Pi can supply, and what it says about the session shows in the terminal.

## Goal achievement

### Observable truths

The seven outcomes include both parts of roadmap criterion 5 and PHIO-11 from plan 08-01. Hook module paths are relative to `extensions/pi-claude-marketplace/bridges/hooks/`.

| Roadmap | Observable truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | PHIO-01 supplies the prompt, scratch folder, model and context window where available. | VERIFIED | `event-router.ts:2372,2468,2572` tracks accepted and started prompts. `hook-session.ts:119–169` and `hook-payload.ts:140–162` supply common fields. The recording hooks share one UUID, the saved session's scratch folder and the acting model's 128000-token window on tool and stop events. |
| 2 | PHIO-02 supplies the remaining session, prompt, tool, agent and stop fields. | VERIFIED | `payloads/session-start.ts:130–146`, `payloads/user-prompt-submit.ts:48`, `agent-metrics.ts` and `stop-tasks.ts:73–75` read cache estimates, image types, final request usage and active work. Both MCP profiles assert origin. Bash reports follow D-CPL8-03. |
| 3 | PHIO-03 shows status while the session waits for a hook and clears it on return. | VERIFIED | `handler-router.ts:212–250` gives each invocation a separate sanitized TUI status and clears it in `finally`. The terminal scenario waits for visible status before releasing the hook. The exception test also checks removal. |
| 4 | PHIO-04 names the session, supplies a first headless message and discovers a new skill. | VERIFIED | The two rename scenarios read the resulting name on the next prompt. `session-output.ts:47–130,135–192` and `index.ts:753–754` refresh enabled resources and handle explicit print startup. The tests check model calls with and without user input, TUI behavior, and the exact skill list. |
| 5a | PHIO-06 emits allowed titles, bells and notifications once and rejects the entire field for any unsafe operation. | VERIFIED | `handler-router.ts:109–159,220–224` validates BEL and OSC 0, 1, 2, 9, 99 and 777 before a single pi-tui write. Digit-led OSC 9 is restricted to progress. Tests cover mixed invalid input, embedded controls, redraw, RPC and cleanup on failure. |
| 5b | PHIO-10 uses PreCompact text in that compaction. | VERIFIED | `wire-protocol.ts:141–144`, `dispatch.ts:2317–2323` and `hook-compaction.ts:16–54` preserve cancellation and append successful replies in order. The model receives user text followed by both hook texts. |
| Plan | PHIO-11 provides the approved transcript, effort and in-run async delivery. | VERIFIED | Saved sessions expose translated JSONL. The no-session case checks for absent directories in both scopes, empty transcript path and retained effort. A saved child of an unsaved parent also gets no workspace. `async.feature:636` checks both hidden messages on the next model request after a tool result. |

**Score** — 7/7 verified. No unexercised behavioral outcomes.

### Gap closure

- **OU-10 and PHIO-06.** The former title helper could drop valid operations. D-CPL8-04 authorizes one validated write through the active Pi terminal. The temporary widget writes in its factory and returns an empty renderer. The TUI fixture counted the full title, notification and bell sequence once. This checks the extension's output contract. The terminal and desktop determine how the user sees or hears those bytes.
- **IE-23 and PHIO-02.** D-CPL8-05 amends D-PG6-07. The bridge now reports direct user and trusted project definitions. A project exposure override preserves the base origin. Unknown, imported or ambiguous adapter origins are omitted. The plugin resolver still owns plugin keys and permissions. D-CPL8-03 approves the local Bash limits.

### Advisory (new scope, unevidenced)

None. No regressions identified.

### Required artifacts

| Artifact | Responsibility | Status | Evidence |
| --- | --- | --- | --- |
| `handler-router.ts` | Hook lifetime and terminal output | VERIFIED | Five handler types enter the common router. Production defaults in `dispatch.ts` use it. Direct coverage hit 68/68 branches. |
| `translation-context.ts` | Session, child, model and effort facts | VERIFIED | Lines 98–165 combine Pi context and prepared input for the command, async, HTTP, MCP, prompt and agent paths. Direct coverage hit 42/42 branches. |
| `orchestrators/mcp/hook-origins.ts` | Metadata for configured servers | VERIFIED | Lines 24–147 read direct definitions, apply trust and resolve exact keys or unique live namespaces. Direct coverage hit 56/56 branches. |
| `hook-session.ts`, `session-output.ts` | Storage and turn lifetime | VERIFIED | The unsaved guard precedes directory creation. Startup consumes the message once and waits for settlement. Direct coverage hit 79/79 and 70/70 branches respectively. |

### Key link verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `wire-protocol.ts` | `handler-router.ts` | `HookExecResult` | WIRED | `verify.artifacts` passed 2/2. `verify.key-links` exited 1 with “Target not referenced in source”. This is an indirect return path. The parser populates `exec-result.ts:124–129`. `dispatch-exec.ts:497` returns its result to the command executor in `handler-router.ts:89,221–224`. The terminal test sees the parsed sequence. |
| Extension `index.ts:139,583` | PreToolUse and result hooks | Origin reader and adapter status | WIRED | `event-router.ts:2225,2252` installs the lookup after trust checks. `dispatch.ts:1804,2186,2237–2240,2729` adds facts. `payloads/tool-event-facts.ts:14,57` emits the name and source. |
| SessionStart | Discovery and first input | `dispatch.ts:2332` | WIRED | `index.ts:753–754` and `event-router.ts:2371,2478,2537` handle discovery, input, turn start and settlement through Pi. |

### Data-flow trace

| Value | Production source and consumer | Status |
| --- | --- | --- |
| Hook input | Pi branch, active model and accepted prompt feed translated stdin and command environment. The saved-session writer drains pending writes before cleanup. | FLOWING |
| MCP source | Built-in namespaces, reached adapter keys or an unambiguous live namespace select a direct definition. `dispatch.test.ts:13077–13116` checks metadata changes leave plugin key resolution intact. | FLOWING |
| Bash preview | Trusted launching folder, an enabled opt-in and a result hook allow local Git snapshots. `bash-changes.ts` limits work to 2,000 entries and 8 KiB per text, then sends at most 200 paths and five previews. | FLOWING |
| Session effects | Declared status and parsed output reach Pi's status, terminal, session-name and message APIs. `async-rewake/registry.ts:842–851` defers idle replies and avoids starting a turn in an active run. | FLOWING |
| Compaction | Hook stdout and the user's focus reach Pi's compactor and model registry. Pi records summary usage. Failure cancels the compaction. | FLOWING |

### Behavioral spot-checks

Reused this session's serialized `npm run check` at clean `cf948fe6b8614f9fe8cd658085e6673ed85cf2e9`, Linux, Node v26.15.1, exit 0. I checked HEAD, `tmp/full-check.log`, `coverage/direct.lcov` and the full diff excluding planning Markdown. The diff was empty with no untracked inputs. Only the plan summary and validation record had changed. No new test run was needed.

The log records passing static checks including features and parity, 604 direct coverage records, 4,632 adapter scenarios passed and five skipped with seed 156091, and 363 built-in scenarios passed with seed 43012. Both profiles passed all 32 hooks. The aggregate log does not name the five skips.

| Behavior | Case in the reused check | Result | Status |
| --- | --- | --- | --- |
| Terminal emission and status | `session-display.feature:6`, `handler-router.test.ts:503,608–673` | Status visible before release and cleared afterward. Exact sequence emitted once. Rejected fields produce zero writes. | PASS |
| Configured MCP origins | `mcp-entry-tools.feature:39,431`, `mcp-tool-names.feature:258–259`, `hook-origins.test.ts` | User and project names survive translation. Untrusted overrides, imports and collisions do not gain attribution. | PASS |
| Session privacy and prompt identity | `session-input.feature:6,30`, `hook-session.test.ts:168,223,242,283,308` | Saved JSONL matches the conversation. Unsaved sessions and their children leave no workspace. Queued inputs preserve the active ID. | PASS |
| First turn and discovery | `session-output.feature:6,30,103,113,127`, `session-output.test.ts:22–76` | Print without a prompt runs once. With a prompt, the hook finishes first. TUI sends only the typed message. A new skill and prompt are available at discovery. | PASS |
| Compaction | `session-output.feature:62`, `hook-compaction.test.ts:42,118` | Exact focus order, usage and cancellation on failure | PASS |

### Probe execution

No shell probes were declared or discovered. The existing trial logs corroborate the scenarios. `tmp/08-draw.log` records one contiguous write. `tmp/08-claude-initial.log`, `tmp/08-claude-interactive-repeat.log` and `tmp/08-pi-initial-project3.log` distinguish explicit print and interactive input. The Pi trial printed only the final answer. `tmp/08-trials-evidence.log` records 591 compaction tokens on manual retry and 1,569 on overflow, followed by request 7.

### Requirements coverage

| Requirement | Plan | Scope | Status | Evidence |
| --- | --- | --- | --- | --- |
| PHIO-01 | 08-01 | Common inputs | SATISFIED | Saved and unsaved recording scenarios |
| PHIO-02 | 08-01 | Event fields | SATISFIED | Both MCP profiles, event translators, Bash and stop-task tests |
| PHIO-03 | 08-01 | Running status | SATISFIED | Terminal release and exception cleanup |
| PHIO-04 | 08-01 | Name, initial message and skill refresh | SATISFIED | Session display and startup scenarios |
| PHIO-06 | 08-01 | Terminal operations | SATISFIED | Exact compound output and rejection tests |
| PHIO-10 | 08-01 | Compaction instructions | SATISFIED | Captured focus text and retry trials |
| PHIO-11 | 08-01 | Transcript, effort and async response | SATISFIED | JSONL, absence of unsaved files and next-call assertions |

All seven phase 8 IDs in REQUIREMENTS match plan 08-01. No orphaned requirements, prohibitions, deferred checks or later-phase deferrals.

### Decision coverage

No trackable decisions in CONTEXT.md.

The decision checker found no numbered entries there. The phase discussion log and PROJECT record maintainer review on 2027-01-01 for D-CPL8-01 through D-CPL8-05. The accepted behavior covers saved-session privacy, print startup and compaction, Bash limits, pi-tui output and MCP attribution.

### Test quality audit

| Test file or group | Requirements | Active cases checked | Disabled | Circular | Strongest assertion | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| `session-input.feature`, `async.feature:636` | 01, 11 | 3 | 0 | No | Filesystem absence, complete JSONL and model requests | PASS |
| `session-display.feature` | 03, 04, 06 | 3 | 0 | No | Visible status, exact terminal bytes and subsequent names | PASS |
| `session-output.feature` | 04, 10 | 6 | 0 | No | Ordered calls, printed replies, skill list and focus | PASS |
| `hook-origins.test.ts` | 02 | 15 | 0 | No | Literal scopes, omissions and plugin fallback | PASS |

The scan covered 42 changed test modules and 24 changed feature files. Fixture writes prepare configuration or capture results. The expectations are independent of the implementation. No disabled requirement cases or circular expected values were found.

### Anti-patterns and accepted limits

No unresolved debt markers, placeholder outputs, console-only implementations or direct stream writes were found in the changed implementation. The phase uses existing Pi, pi-tui, pi-subagents and MCP integrations.

- The status spans the foreground handler. For a detached command, it ends at registration. No separate upstream trial established detached status timing.
- With no positional prompt, explicit print starts the hook during discovery, before Pi applies newly returned paths. RPC waits for input. Pi prints only the last reply. A preflight still reporting idle after ten seconds can overlap the next prompt.
- A crash can leave saved-session snapshots. Cross-process reads are limited to the last 16 MiB. Bash previews can include unchanged text or concurrent edits.

### Human verification required

None outstanding under the reviewed decisions. Terminal behavior was checked at the Pi screen and output stream. Desktop notification preferences and audible bell settings remain under the user's terminal control.

### Gaps summary

Both prior blockers are closed. The accepted decisions and the tested behavior agree. No gaps remain.

_Verified 2027-01-01T17:13:03Z by gsd-verifier._
