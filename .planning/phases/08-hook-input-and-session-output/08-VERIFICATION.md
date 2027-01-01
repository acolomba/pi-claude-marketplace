---
phase: 08-hook-input-and-session-output
verified: 2027-01-01T04:23:18Z
status: gaps_found
score: 3/7 must-haves verified
covered_files: [".planning/phases/08-hook-input-and-session-output/08-01-PLAN.md",".planning/phases/08-hook-input-and-session-output/08-01-SUMMARY.md",".planning/phases/08-hook-input-and-session-output/08-RESEARCH.md",".planning/phases/08-hook-input-and-session-output/08-REVIEW.md",".planning/phases/08-hook-input-and-session-output/08-SECURITY.md",".planning/phases/08-hook-input-and-session-output/08-VALIDATION.md","CHANGELOG.md","docs/hooks-compatibility.md","docs/parity/README.md","docs/parity/hook-events.md","docs/parity/hook-handlers.md","docs/parity/hook-input-prompts.md","docs/parity/hook-input.md","docs/parity/hook-matchers.md","docs/parity/hook-output.md","docs/parity/settings-and-variables.md","extensions/pi-claude-marketplace/bridges/hooks/agent-metrics.ts","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts","extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/bash-changes.ts","extensions/pi-claude-marketplace/bridges/hooks/context-cap.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/event-router.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-compaction.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-output-files.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/model-pricing.ts","extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts","extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/stop.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-stop.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-submit.ts","extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/session-output.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/stop-tasks.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts","extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts","extensions/pi-claude-marketplace/bridges/hooks/tool-result-search-shell.ts","extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts","extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/agent-file.ts","extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts","extensions/pi-claude-marketplace/platform/git.ts","extensions/pi-claude-marketplace/platform/pi-api.ts","features/hook/agent-outcomes.feature","features/hook/agent-tool.feature","features/hook/async.feature","features/hook/bash-changes.feature","features/hook/configuration.feature","features/hook/foreground-children.feature","features/hook/http-answers.feature","features/hook/mcp-tool-names.feature","features/hook/model-switch.feature","features/hook/prompt-outcomes.feature","features/hook/session-display.feature","features/hook/session-end.feature","features/hook/session-input.feature","features/hook/session-output.feature","features/hook/session.feature","features/hook/stop-failure.feature","features/hook/tool-failure.feature","features/hook/tool-use.feature","features/lib/hook-files.ts","features/lib/hook-recorder.ts","features/lib/hook-run-tokens.ts","features/lib/hook-session-tokens.ts","features/lib/pi-tui.ts","features/lib/real-subagent-child.ts","features/lib/scripted-model/rpc-turn.ts","features/lib/scripted-model/script.ts","features/plugin/reinstall-earlier-installation.feature","features/plugin/subagent-child.feature","features/skill/fork.feature","features/skill/run-tool-limits.feature","features/step_definitions/hook/agent-hooks.steps.ts","features/step_definitions/hook/agent-isolation.steps.ts","features/step_definitions/hook/agent-outcomes.steps.ts","features/step_definitions/hook/async.steps.ts","features/step_definitions/hook/bash-changes.steps.ts","features/step_definitions/hook/http-sessions.steps.ts","features/step_definitions/hook/http.steps.ts","features/step_definitions/hook/prompt-hooks.steps.ts","features/step_definitions/hook/prompt-stops.steps.ts","features/step_definitions/hook/runs.steps.ts","features/step_definitions/hook/session-display.steps.ts","features/step_definitions/hook/session-input.steps.ts","features/step_definitions/hook/session-output.steps.ts","features/step_definitions/hook/tool-use.steps.ts","features/step_definitions/model.steps.ts","features/step_definitions/plugin/subagent-hooks.steps.ts","features/step_definitions/session.steps.ts","parity/hook-events.json","parity/hook-handlers.json","parity/hook-input-prompts.json","parity/hook-input.json","parity/hook-matchers.json","parity/hook-output.json","parity/settings-and-variables.json","test/architecture/hooks-lifecycle.test.ts","test/bridges/hooks/agent-metrics.test.ts","test/bridges/hooks/async-rewake/registry.test.ts","test/bridges/hooks/background-agent.test.ts","test/bridges/hooks/bash-changes.test.ts","test/bridges/hooks/context-cap.test.ts","test/bridges/hooks/dispatch-exec.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-compaction.test.ts","test/bridges/hooks/hook-output-files.test.ts","test/bridges/hooks/hook-payload.test.ts","test/bridges/hooks/hook-session.test.ts","test/bridges/hooks/hook-transcript.test.ts","test/bridges/hooks/mcp-tool-exec.test.ts","test/bridges/hooks/model-pricing.test.ts","test/bridges/hooks/model-switch.test.ts","test/bridges/hooks/observed-subagent.test.ts","test/bridges/hooks/payloads/post-model-switch.test.ts","test/bridges/hooks/payloads/session-start.test.ts","test/bridges/hooks/payloads/stop-failure.test.ts","test/bridges/hooks/payloads/stop.test.ts","test/bridges/hooks/payloads/subagent-stop.test.ts","test/bridges/hooks/payloads/user-prompt-submit.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/session-output.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/stop-tasks.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/tool-result-agent.test.ts","test/bridges/hooks/tool-result-search-shell.test.ts","test/bridges/hooks/translation-context.test.ts","test/bridges/hooks/wire-protocol.test.ts","test/index.test.ts","test/orchestrators/agent-models/agent-file.test.ts","test/orchestrators/agent-models/agent-start.test.ts","test/platform/git.test.ts","test/platform/pi-api.test.ts"]
covered_digest: "v5:sha256:2436fc4e264b6dd16aecfef46aa8a89ec2217cfbd72b995bb62dbfb2fff5b787"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
gaps:
  - truth: "PHIO-06 — A terminalSequence sets the title and rings or notifies in allowed forms while rejecting unsafe sequences."
    status: partial
    reason: "Only single OSC 0 and 2 titles reach Pi. The draw trial succeeded. The wider writer awaits the OU-10 decision."
    artifacts:
      - path: extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
        issue: "showTitle drops standalone BEL, icon titles, notifications, progress and compound operations."
      - path: parity/hook-output.json
        issue: "The notification row remains open."
    missing:
      - "Resolve the allowed terminal operations with the maintainer under IL-2."
      - "For approved forms, validate the entire field before emitting through Pi in TUI mode, and cover mixed invalid input, redraw and non-TUI modes. Record any approved limit in the ledger."
  - truth: "PHIO-02 — Session, prompt, tool, agent and stop events carry the remaining fields Pi can supply, including MCP server origin."
    status: partial
    reason: "D-PG6-07 still omits non-plugin origins. The IE-23 decision and D-CPL8-03 Bash report review remain open."
    artifacts:
      - path: extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
        issue: "Only enabled plugin records supply origin metadata."
      - path: extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
        issue: "HookMcpServer.source admits only plugin."
    missing:
      - "Resolve IE-23 with the maintainer. If approved, surface only unambiguous trusted user or project origins under both implementations, independently of authorization. Otherwise document the accepted limitation."
      - "Review D-CPL8-03 and align the Bash preview policy and ledger with the outcome."
---

# Phase 8 verification — Hook Input and Session Output

**Goal** — A hook reads every input field that Pi can supply, and what it says about the session shows in the terminal.

Initial verification at `2027-01-01T04:23:18Z` on `features/gaps12`. **gaps_found**. Keep the phase open. No prior report or overrides applied.

## Goal achievement

### Observable truths

The table separates the two independent outcomes in roadmap criterion 5 and includes PHIO-11 from plan 08-01. The plan's three broader statements map to these seven outcomes.

| Roadmap | Observable truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | PHIO-01 gives each hook the prompt, scratch folder, model and window where available. | VERIFIED | `event-router.ts:2360–2361,2457,2561` separates submissions from started messages. `hook-session.ts:119–166,181–203` and `hook-payload.ts:140–162` supply the shared fields. The session-input scenario checks one UUID, a real directory and the model's 128000-token window through Stop. |
| 2 | PHIO-02 supplies the remaining fields of session, prompt, tool, agent and stop events. | FAILED · BLOCKER | Cache estimates, image types, duration, final child usage and running tasks have sources. `payloads/tool-event-facts.ts:14,57` only accepts plugin servers. See IE-23 and the Bash review below. |
| 3 | PHIO-03 displays status while the session waits for the hook and clears it on return. | VERIFIED | `handler-router.ts:171–209` sets a distinct sanitized TUI status and clears it in `finally`. The terminal scenario waits for visible text before releasing the process. The throw test checks the same key is cleared. See the detached-command boundary below. |
| 4 | PHIO-04 names the session, runs the supplied first message and discovers a new skill, or documents a trial limit. | UNCERTAIN · WARNING | Both renames, prompt ordering and discovery have behavioral checks. `session-output.ts:132–165` waits for headless input. The extra turn and the ten-second idle fallback still need D-CPL8-02 review. |
| 5a | PHIO-06 sets titles and rings or notifies in allowed forms, rejecting all other sequences, or documents a failed trial. | FAILED · BLOCKER | `handler-router.ts:109–119,181–183` accepts only a complete OSC 0 or 2 title in TUI mode. The trial succeeded, so the failed-trial exception does not apply. `docs/parity/hook-output.md:15,63` records the missing forms. |
| 5b | PHIO-10 applies successful PreCompact text to that compaction. | VERIFIED | `wire-protocol.ts:141–144`, `dispatch.ts:2318–2323` and `hook-compaction.ts:16–54` preserve cancellation and append instructions in order. The model received user text followed by both hook texts. The trial retained instructions across retries and overflow. |
| Plan | PHIO-11 provides a compatible transcript, actual effort and async delivery in a running turn. | UNCERTAIN · WARNING | The tests observe JSONL, mapped effort and the next model call. D-CPL8-01 remains pending for temporary conversation files, including unsaved sessions. The ledger records partial cross-process history and omitted media. |

**Score** — 3/7 verified, two implementation gaps and two outcomes awaiting policy review. All seven have behavioral evidence for the implemented paths. No plan prohibitions or deferred human-check blocks were declared.

### Required artifacts

Paths below are relative to `extensions/pi-claude-marketplace/bridges/hooks/` unless qualified.

| Artifact | Responsibility | Status | Evidence |
| --- | --- | --- | --- |
| `handler-router.ts` | Run a matched declaration and manage status | VERIFIED | Lines 86–107 and 126–209 route five handler kinds. The production dispatchers default to this router at `dispatch.ts:605,1517,1786,2137`. Direct coverage hit 53/53 branches. |
| `translation-context.ts` | Read session, child, model and effort facts | VERIFIED | Lines 98–165 combine the current Pi context and the prepared snapshot. Command, async, HTTP, MCP, agent and prompt executors consume it. Direct coverage hit 42/42 branches. |

### Key link verification

| From | To | Via | Status | Evidence |
| --- | --- | --- | --- | --- |
| `wire-protocol.ts` | `handler-router.ts` | `HookExecResult` | WIRED | `verify.artifacts` returned 2/2. `verify.key-links` exited 1 with “Target not referenced in source”. The parser returns the shared type in `exec-result.ts:124–129`. `dispatch-exec.ts:102,497` calls it and returns the result through the command executor in `handler-router.ts:89,180–204`. The terminal scenario sees the resulting OSC title exactly once. |
| SessionStart outputs | Pi input and resource discovery | `dispatch.ts:2333` | WIRED | `session-output.ts:46–129`, `event-router.ts:2360,2467,2526` and extension `index.ts:750` connect recording, startup, settlement and enabled local resource paths. |

### Data-flow trace

| Output | Source and destination | Status |
| --- | --- | --- |
| Common fields | Pi session branch, model and accepted prompt → prepared snapshot → translated stdin and command environment | FLOWING |
| Event fields | `payloads/session-start.ts:130–146`, `payloads/user-prompt-submit.ts:48`, `agent-metrics.ts` and `stop-tasks.ts:73–75` read cache, images, final request usage and parent registry runs. Project schedules start separate sessions, so session crons are empty. | FLOWING |
| MCP origin | `runtime.ts:813` looks up enabled plugin records through `mcp-server-table.ts:31–83,105–119`. `dispatch.ts:2239–2240` omits unknown servers. | FLOWING for plugins, DISCONNECTED for other servers |
| Terminal effects | Declaration status and parsed JSON → Pi status and title methods. No direct stream write was added. | FLOWING for status and window titles only |
| Transcript and async output | `hook-transcript.ts` projects the branch. `hook-session.ts:134–157,227–243` writes atomically and drains writes before cleanup. `async-rewake/registry.ts:842–851` sends hidden messages without waking the session. | FLOWING |
| Compaction | Plain hook stdout → ordered outcomes → Pi compactor and model registry → summary with usage or cancellation | FLOWING |

### Behavioral spot-checks

Reused this session's serialized `npm run check` on clean `e3c3b1c3e036c8b8b8fd8ab9b04df1f511876dab`, Linux, Node v26.15.1, exit 0. The coordinator supplied the exit status. I checked `tmp/full-check.log`, `coverage/direct.lcov`, HEAD and the diff against that revision. Excluding planning Markdown, the diff was empty and no other untracked files appeared. The log records passing static checks including parity and features, 603 direct records, adapter seed 520515 with 4,627 passed and five skipped, and built-in seed 332881 with 363 passed. The aggregate log does not name the five skips. No tests were rerun.

| Behavior | Command and case in the reused run | Result | Status |
| --- | --- | --- | --- |
| Prompt correlation and cleanup | `npm run check` · `session-input.feature:6`, `hook-session.test.ts:190,209,250,275` | Shared prompt and snapshot, queued inputs isolated, close drains writes | PASS |
| Status lifetime | `npm run check` · `session-display.feature:6`, `handler-router.test.ts:503,608` | Visible before release, cleared on completion and exception, malformed titles rejected | PASS |
| Startup and discovery | `npm run check` · `session-output.feature:6,30`, `session-output.test.ts:87–143` | Hook turn precedes user prompt. Model sees new skill and prompt. Busy preflight keeps waiting. | PASS |
| Compaction | `npm run check` · `session-output.feature:62`, `hook-compaction.test.ts:42,118` | Exact instruction order and usage, cancellation on failure | PASS |

### Probe execution

No shell probes were declared or discovered. I inspected the existing trial sources and logs without rerunning them. `tmp/08-terminal.ts` requested a redraw and sent OSC 2 plus BEL through Pi's terminal. `tmp/08-draw.log` records one contiguous sequence. `tmp/08-trials-evidence.log` records the direct startup race, the successful delayed submission, a single listing per skill, manual retry with 591 compaction tokens and overflow retry with 1,569 compaction tokens followed by request 7.

### Requirements coverage

| Requirement | Plan | Scope | Status | Evidence |
| --- | --- | --- | --- | --- |
| PHIO-01 | 08-01 | Common inputs | SATISFIED | `session-input.steps.ts` checks all four events and the mapped model. |
| PHIO-02 | 08-01 | Event inputs | BLOCKED | IE-23 remains open in `docs/parity/hook-input.md:15,34,44`. Bash reporting awaits D-CPL8-03. |
| PHIO-03 | 08-01 | Running status | SATISFIED | `session-display.steps.ts` waits on the actual screen before release. |
| PHIO-04 | 08-01 | Session name, first input and skill refresh | NEEDS HUMAN | `session-display.feature:27,46` and `session-output.feature:6,30`. D-CPL8-02 remains pending. |
| PHIO-06 | 08-01 | Terminal sequences | BLOCKED | OU-10 has no bell or notification path. |
| PHIO-10 | 08-01 | Compaction instructions | SATISFIED | `session-output.steps.ts` compares the actual model focus text. D-CPL8-02 still covers the policy for cancellation and model use. |
| PHIO-11 | 08-01 | Transcript, effort and async responses | NEEDS HUMAN | `session-input.feature:6` and `async.feature:636` check conversation rows and both hidden messages after the tool result. D-CPL8-01 remains pending. |

No orphaned phase 8 requirements. Phases 9–24 do not explicitly take over either gap. Phase 9 concerns MCP approval, a separate operation from origin reporting.

### Decision coverage

No trackable decisions in CONTEXT.md.

The decision checker found no numbered entries there. `.planning/PROJECT.md:3371–3373` separately labels D-CPL8-01, D-CPL8-02 and D-CPL8-03 pending maintainer review.

### Test quality audit

| Test file or group | Requirements | Active | Disabled | Circular | Strongest assertion | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| `session-input.feature`, `async.feature:636` | 01, 11 | 2 scenarios | 0 | No | Exact JSONL and request order | PASS for exercised paths |
| `session-display.feature` | 03, 04, 06 | 3 scenarios | 0 | No | Screen state, OSC count and persisted names | PASS for titles and foreground status |
| `session-output.feature` | 04, 10 | 3 scenarios | 0 | No | Both prompts, complete skill list and compaction text | PASS for exercised paths |
| `bash-changes.feature`, `mcp-tool-names.feature` | 02 | Active | 0 in linked cases | No | File changes and plugin origin | Partial, no non-plugin source |

The scan covered 39 changed test modules and 21 changed feature files. No disabled requirement cases or circular expected values were found. The Linux-only ownership test runs on this host. Fixture writes supply inputs or capture actual observations. Separate literal expectations check those observations. The busy-preflight test changes Pi to busy immediately. It cannot establish ordering while an authentication or input filter keeps Pi idle beyond the timeout.

### Anti-patterns and limits

| File | Lines | Finding | Severity | Impact |
| --- | --- | --- | --- | --- |
| `handler-router.ts`, `dispatch-exec.ts` | 205–209, 158–196 | The status ends at handler return. Detached commands return after registration. | INFO | The foreground test establishes the wait indicator. No trial establishes detached child lifetime parity. |
| `session-output.ts` | 148–161 | The timer releases input after ten seconds if Pi still reports idle. | WARNING | A slow input filter or authentication can overlap the original prompt. Review with D-CPL8-02. |

No unreferenced debt markers, placeholder outputs or console-only implementations appeared in the 147 changed implementation, test, ledger and documentation files. Roadmap planning placeholders outside the implementation and a historical temporary directory pattern in PROJECT are planning metadata. The original review describes an earlier tree. The current code checks the launching folder before Bash capture, guards a delayed stop lookup against reload, isolates malformed historical paths and waits for pending writes at shutdown.

### Human verification required

1. **Terminal operations (OU-10).** Decide whether Pi's TUI writer may emit the validated forms during redraw. Confirm title, bell and desktop feedback on a supporting terminal and rejection of mixed unsafe input. A captured byte stream cannot show desktop behavior.
2. **MCP origin (IE-23).** Decide whether to amend D-PG6-07. Pi's built-in loader keeps the original scope for exposure-only overrides. The adapter's `getServerProvenance` also reports imports. Confirm which sources may be exposed without changing approval or reading untrusted configurations.
3. **Temporary history (D-CPL8-01).** Review the private snapshot for unsaved sessions, possible residue after a crash, the 16 MiB cross-process read limit and async delivery in a live run.
4. **Startup and compaction (D-CPL8-02).** Review the extra potentially billable turn, possible tool use, idle timeout and cancellation after failed compaction. Check delayed authentication or interception with a headless prompt and require both inputs to survive in order.
5. **Bash previews (D-CPL8-03).** Review trusted opt-in capture, 2,000 entries, 200 paths, five previews and 8 KiB per text. Whole-file hunks can include unchanged text and changes from other processes.

### Gaps summary

Two roadmap decisions block completion. The terminal trial demonstrated a path for effects beyond titles, and the installed MCP implementations expose origin information that the hook bridge omits. Passing tests cover the current implementation. They cannot authorize either change or settle the three pending project decisions. Keep phase 8 open for review.

_Verified 2027-01-01T04:23:18Z by gsd-verifier._
