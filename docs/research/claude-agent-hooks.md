# Claude Code agent hooks and Pi foreground delegation

This report is from 2026-12-16, with an update of 2026-12-22. The parity ledger under `docs/parity/` holds the current state.

An agent hook asks a model to check a rule. It can inspect files and make several model requests before it returns a verdict. Read access can disclose files outside the project. A missing verdict leaves the action unchecked.

This page separates the [December 16 probes](../../.planning/milestones/runtime-gaps-phases/13-agent-hooks/13-UPSTREAM-PROBE.md), the [December 22 supplement](../../.planning/milestones/runtime-gaps-phases/13-agent-hooks/13-RESEARCH.md), installed source and [project decisions](../../.planning/PROJECT.md). All dates are in 2026. The probes used local scripted responses in isolated environments. No model account received a request.

## Claude Code on December 16

`[probe]` Claude Code 2.1.348 ran in a private network and mount namespace with a clean environment, temporary home and configuration, dummy key and local API stub. The main session called Bash once to echo a marker, then finished. The stub identified the hook agent by its instructions and tools. It logged one request per agent turn. Command hooks logged tool calls and subagent starts.

- In `areq`, the verifier used the session model `claude-opus-4-6` with `ANTHROPIC_DEFAULT_HAIKU_MODEL` unset. It started with one message, disabled thinking, `max_tokens: 64000` and no output format setting. Its instructions named the event, allowed reading the transcript path and asked for one final `StructuredOutput` call. On Stop it checked plan completion. The user message contained reminders and the rule with event JSON substituted for `$ARGUMENTS` or appended after `ARGUMENTS:`.
- The available tools included Bash, Edit, ListAgents, Read, ReportFindings, Skill, ToolSearch, Write, DeferredToolPlaceholder and StructuredOutput. The child lacked Agent, ScheduleWakeup and Workflow. Under `dontAsk`, a Write and a Bash command outside the allow rules both failed in `aans5`. Neither created a file.
- In `aans1` and `aans3`, the session's PreToolUse and PostToolUse command hooks saw child Bash calls with an ID of the form `hook-agent-<id>`. The agent hook did not recurse. SubagentStart did not fire. SessionStart rejected an agent declaration for lack of conversation context.

| Run         | Child response                                     | Observed effect                                                                                             |
| ----------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| areq, aans5 | Structured `ok: true`                              | The action went ahead.                                                                                      |
| aans1       | Bash, then `ok: false` with a reason on PreToolUse | The tool failed with that reason. The turn continued.                                                       |
| aans2       | Text only                                          | One reminder requested structured output. The action went ahead with a notice that the check had no answer. |
| aans3       | Bash every turn                                    | After 50 agent requests in 3.4 seconds the verifier stopped. The action went ahead.                         |
| aans4       | Four-second delay with `timeout: 2`                | After about 2.7 seconds the action went ahead without a verdict.                                            |

`[docs]` The December 16 snapshots describe 2.1.351. The [hooks reference](https://code.claude.com/docs/en/hooks.md), lines 935-949 and 4328-4371, describes experimental agent hooks, a 60-second default, up to 50 turns and `dontAsk`. A denial behaves like a prompt hook with `continueOnBlock: true`. Agent hooks have no such field and ignore `impossible`. The [changelog](https://code.claude.com/docs/en/changelog.md), lines 5257 and 4541, describes model aliases, fallback to the caller for an unavailable model and a session limit. `[binary-read]` Strings in 2.1.348 mention turn limits, tool refusals and safeguard failures. Strings alone do not establish when those paths run.

### C1 on December 22

`[probe]` Claude Code 2.1.353 ran with the same session model in a loopback-only namespace with the real home masked. Four PreToolUse rules matched one Read of a fixture. Each had a distinct prompt, a four-second timeout and a scripted successful StructuredOutput response. The stub saw the following requests with `ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-haiku-probe` and `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-probe`.

| Rule model          | Verifier request      |
| ------------------- | --------------------- |
| Omitted or `haiku`  | `claude-haiku-probe`  |
| `sonnet`            | `claude-sonnet-probe` |
| `claude-sonnet-4-5` | `claude-sonnet-4-5`   |

The earlier run used a different environment. These results cannot isolate a change between releases.

## Pi 1.9.1 with pi-subagents 0.89.2

`[pi-probe]` On December 16 the isolated Pi process used `PI_OFFLINE=1`, temporary state, the cached companion and a local faux provider. The extension registered a runtime agent on session start. It emitted `prompt-template:subagent:request` and awaited the response inside `before_agent_start`, `tool_call`, `tool_result` and `agent_before_settle`. All four handlers got answers in print, JSON, RPC and TUI modes. This calls the event API directly inside `tool_call`. Recursively invoking the subagent tool there would violate the guidance in the companion's `docs/extension-api.md:424`. Child runs took 108-560 ms with scripted responses.

The initial tool list included `contact_supervisor` alongside the four read tools and `structured_output`. A Bash attempt failed with `Tool bash not found`. The parent extension saw no child tool calls. A bare object in `d-print`, `d-json` and `d-rpc` failed validation with `structured_output_failed`. In `d2-print` and `tui` the child successfully called `structured_output` with this argument.

```json
{ "value": { "ok": false, "reason": "child says no" } }
```

The response had status `completed`, a structured result containing that value and a usage report.

- In `d-loop-t`, a read loop ran 129 turns in 1.5 seconds before `timed_out`. In `d-loop-b`, a hard tool budget of three blocked the fourth read. The final submission yielded `tool_budget_exhausted` without a result. The companion removed assistant turn budgets (`CHANGELOG.md:1420`). Its `docs/tool-reference.md:109-113` describes separate time, tool and usage limits.
- In `bg`, a background child with `PI_SUBAGENT_CHILD=1` had no delegation listener. Each of four requests waited for the probe's own three-second timeout. None received a start or answer. The [earlier fork probe](../../.planning/milestones/runtime-gaps-phases/06-forked-skills/06-UPSTREAM-PROBE.md) also found that session shutdown can drop a pending request without a reply.

### P1-P3 on December 22

`[pi-probe]` The same installed versions ran offline under an 18-second outer timeout with a disposable project, two synthetic files and a local faux model. One parent message requested two reads. Each callback issued three concurrent delegations with separate IDs, registrations, reply listeners and cleanup.

- **P1.** Both callbacks ran. Neither saw child activity. Checks 5 and 6 overlapped and 6 finished first. With supervisor contact disabled the exact tool set was `read`, `grep`, `find`, `ls` and `structured_output`. Bash failed. Check 6 read `outside-data` from a fixture one directory above the project. With `hard: 50` and `block: "*"`, 50 reads succeeded. Call 51, the result, was blocked. The response was `structured_output_failed`.
- **P2.** A child-only extension saw `<active_agent name="pcm-judge-1"/>` without the background marker. Its guard refused reads and accepted the final submission. A cancellation targeting the exact request IDs after 15 ms returned `cancelled`. A delayed response still reached the read guard.
- **P3.** With `allowNestedSubagents: false`, all six starts arrived synchronously before the respective emit returned. A child submitted `{"ok":true}` three times. Validation reported a missing `value` and unknown `ok`. Only the corrected fourth call reached the guard. The companion reported four calls and `completed` despite a hard budget of two.

## Who records the cost

This section describes pi-subagents 0.89.2. Since 0.91.0, pi-subagents records this usage itself with `appendUsage`, so the extension does not (D-RG13-01).

`[installed source]` A foreground event response produces no parent subagent tool result. The event path makes no `appendUsage` call. A saved child session alone cannot establish that the parent counted the check.

| Installed file                                                 | Evidence                                                                                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pi-subagents 0.89.2 `src/slash/delegation-adapters.js:274-304` | The terminal response projects one reconciled usage aggregate when present, including on failure. It supplies four token counts, one cost, turns, tool calls and duration. |
| pi-subagents 0.89.2 `src/slash/subagent-cost.js:149-210`       | The cost walk reads branch messages, compactions, stored tool results and asynchronous runs. A direct foreground event reply creates no such parent result.                |
| Pi 1.9.1 `dist/core/agent-session.js:3598-3625`                | Parent statistics count usage entries and message usage, including stored summaries and tool results.                                                                      |
| Pi 1.9.1 `dist/core/extensions/types.d.ts:1327-1331`           | `appendUsage` accounts for work in a separate child session in the footer and totals without sending it to the model.                                                      |

Under R4, [plan 13-09](../../.planning/milestones/runtime-gaps-phases/13-agent-hooks/13-09-PLAN.md) assigns the append to this extension. Record one valid terminal report from a real attempt in its originating live session, even for a failed check, invalid answer or overrun. Check session ID, generation and lifetime. A verdict and a usage entry have separate acceptance rules. Never bill a replacement session, retry an append or retain a listener just for late usage. Progress, duplicate responses, skipped checks and absent reports add nothing.

Use `kind: "claude_hook"`, a bounded plugin and event note and the effective provider and model when clear. Otherwise use the selected identity. Sum safe nonnegative integer `input`, `output`, `cacheRead` and `cacheWrite` into `totalTokens`. Use the finite nonnegative reported cost as `cost.total`. The required zero category values indicate that the companion supplied no breakdown. Turns, tool calls and elapsed time add no tokens. This total cannot establish the provider's final charge.

[Plan 13-15](../../.planning/milestones/runtime-gaps-phases/13-agent-hooks/13-15-PLAN.md) specifies a saved-session control. Select the root by its unique prompt. Compare all rows and totals with the independently observed terminal report. A read followed by a wrapped submission must produce one parent entry across two child model calls. A reported failure counts once, a prompt sibling separately and an unmatched rule zero times. Check for leaked child content, a parent subagent tool result and extra progress entries. Removing or duplicating the append must each fail the control. `features/hook/agent-usage.feature` holds the saved-session checks.

## Local policy pending maintainer review

The four decisions below apply to HTYP-06. They describe the implementation.

- **D-RG13-01 (R1, R2, R4).** Only a matched, enabled, trusted installed rule on a live foreground event can delegate. Check ownership, conditions and duplicates first. Share 12 slots per event with prompt hooks. Recheck after waiting and on return. Use one disposable registration and fresh context per run. Pass the rule, bounded event JSON and available transcript path. Apply [D-RG12-02](claude-prompt-hooks.md) to an explicit model. The fallback prefers keyed Haiku on the session provider, then the session model. Skip if no usable model exists. Explicit and virtual models can change providers. Repeated requests, retries and watchdog decisions can cost money. Companion artifacts can persist.
- **Permissions under D-RG13-01.** Disable nested agents and supervisor contact. Limit the child to the five P1 tools. Apply inherited restrictions before launch and omit an entire tool when the native list cannot express a path rule. Require the child-only guard and cancel an unconfirmed check. The child cannot write files. It can send the provider transcript contents and other files readable by the process outside the working directory. No directory sandbox or parent command hooks protect those reads. Keep list, info without `--fetch`, uninstall, marketplace remove and loads without autoapply offline. Never delegate on reload, synthetic resume or command-only shutdown.
- **D-RG13-02 (R3).** Use a 60-second default, one-second floor, independent deadline and `toolBudget: {hard: 50, block: "*"}` including the result. Cancel the exact request on timeout or observed overrun and stop waiting. Require a timely, owned, guard-confirmed structured completion with valid usage, positive integer turn and tool counts up to 50 and no count regression. Missing or invalid usage gives no verdict. Multiple calls can share a turn. P2 and P3 rule out guarantees of immediate termination or a strict spending limit.
- **D-RG13-03.** Require boolean `ok`, allow a string `reason` and ignore boolean `impossible`. A denial always follows `continueOnBlock: true` behavior. It can stop submitted or expanded input, deny a tool while continuing the turn, add feedback to a preserved result or error, or give capped feedback at settlement. Keep stronger sibling decisions. Never parse free text as a verdict. A failed or missing answer leaves the action unchecked with a safe warning.
- **D-RG13-04 (R5).** Track eligible plugin and skill hooks separately from forks. Preserve older state and the public schema. If the companion is missing, report `{requires pi-subagents}` and skip the check without forcing `--partial`. Load the companion and reload. For previously omitted hooks, update or reinstall and reload. Skip observer-only events, self-recursion and delegation from children. Log one debug line for a background skip.

The six supported events are UserPromptSubmit, UserPromptExpansion, PreToolUse, PostToolUse, PostToolUseFailure and Stop. Claude Code also admits agent hooks on SubagentStop. No session here can run one, so the extension drops the hook and the plugin needs `--partial` (D-RG13-04). Source and child restrictions still apply. The eight type mismatches are SessionStart, SessionEnd, PreCompact, PostCompact, StopFailure, PostModelSwitch, SubagentStart and Notification. The December 16 repository snapshot predated the eighth mismatch.

## Local requests for pi-subagents

The [delegation limits draft](../../.planning/upstream/pi-subagents-delegation-limits.md) covers turn counts, malformed calls, terminal usage and cancellation. The [hook lifecycle draft](../../.planning/upstream/pi-subagents-hook-lifecycle.md) covers the end of a child, required child extensions under a ceiling and background refusal. Both remain local under D-RG-02.

## Not verified

The Claude runs did not establish a Stop denial or its 500-character repeat label, behavior on PostToolUseFailure, UserPromptExpansion or SubagentStop, or an actual transcript read. C1 checked aliases and explicit selection. It did not test an unavailable model or provider. P2 tested only a direct cancel. The scenario "Escape in the terminal cancels a running check and the action" in `features/hook/agent-outcomes.feature` now covers the full path in Pi. First-child latency and adherence to the wrapper instruction on a real model remain unknown. The earlier zero-budget `block: "*"` attempt starved timers in a tight faux loop and was killed. P1 exercised a positive budget only.
