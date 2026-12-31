# Second reader H: hooks, notifications, and features of Pi itself

This file holds only what does not fit in `H.json`. Our own files start at `extensions/pi-claude-marketplace/` when their path starts with `bridges/`, `domain/`, or `edge/`.

## Result

The list has 37 rows: 19 `route`, 18 `route-with-limit`, no `no-route`, and no `not-a-capability`. I recommend 20 rows to build, 11 to defer, and 6 to decline.

Only two limits have no public interface that closes them, both in pi-subagents: the rows that it draws itself for running subagents (`T-02`, `AF-27`).

## The points that the task named

**`EV-36`, hooks in the agents of a workflow.** The other row is right, for 3.15.0 and for 3.19.1. The setting `providerMiddlewareExtensions` loads any enabled extension file with all its handlers. The README says so itself: "the allowlist enables whole extensions, not a hook-only or operating-system sandbox" (3.15.0 `README.md:255`, 3.19.1 `README.md:259`). A small file of ours is the right carrier. Reader W comes to the same design for `PWFL-02`.

**`NT-07` and `NT-08`.** `FEATURES-HOOKS.md` is right, and `STACK.md:371` is wrong.

- The docs say that both types run while agent view is open in a terminal, for a background session and not for a subagent (hooks page `#notification`; agent-view page, version history, v2.1.198).
- The changelog says the same: "sessions that need input or finish now fire the `Notification` hook".
- `sdk.d.ts` gives only `notification_type: string`. The program holds the two names beside the texts of agent view.
- `agent_needs_input` has two more causes: a question of an agent team, and a notice of auto mode.
- So the events of pi-subagents (`subagent:async-complete`, `subagent:control-event`) must not raise these types. They would report something that did not happen.

**`OH-49`, the text of a PreCompact hook.** `STACK.md:364` is right. Trial t3 shows it.

**`NT-09` to `NT-13`.** Pi has no event for them, but none is impossible. The file `auth.json` shows a finished sign-in. A thin layer around the sign-in shows a failed save. The three types about a usage limit need the wait itself, which the extension can build.

**`T-02` and `AF-27`.** pi-subagents 0.91.0 documents a request that returns the running background subagents, but no way to change the rows that it draws. The command of `T-02` can fill rows of ours. The color of `AF-27` works in the transcript only.

## Rows that follow a feature that Pi lacks

| Feature | Rows |
| --- | --- |
| Permission rules | `IE-81`, `OH-41` |
| Auto mode with its classifier | `OH-24`, and a part of `NT-07` |
| Background sessions with agent view | `NT-07`, `NT-08` |
| Waiting for a usage limit to reset | `NT-11`, `NT-12`, `NT-13` |
| Deferred tool calls in a run without a user | `OH-16` |
| Automatic fallback to another model, and `opusplan` | `IE-49` |

`PHEV-16` names none of these rows. Its text names events and load reasons only, and these rows are fields, answers of a hook, and notification types.

`PHEV-12` needs care. It asks for "each other notification type that the ledger marks as buildable". By these words, Phase 9 would have to build agent view (`NT-07`, `NT-08`) and the wait for a usage limit (`NT-11` to `NT-13`). I think that these five rows belong to the question of `PHEV-16`.

## Rows to build and the requirements

No requirement names any of the 37 rows. Five of the 20 rows to build fit none that exists:

- `HT-07`: an `agent` hook at the end of a subagent.
- `HF-18`: the answer of an `async` hook inside a longer run.
- `CI-02`: a transcript file in the form of Claude Code.
- `CI-08`: the effort level at `off` and `minimal`.
- `OH-16`: at least the stop of a deferred call.

The other 15 fit a requirement:

| Requirement | Rows |
| --- | --- |
| `PHIO-02` | `IE-24`, `IE-27a`, `IE-28`, `IE-41`, `IE-51` |
| `PHEV-14` | `HT-04`, `HF-45`, `HF-46` |
| `PHEV-05`, `PHEV-06`, `PHEV-09` | `EX-19`, `IE-119`, `IE-100` |
| `PHRN-09`, `PAGT-06` | `FM-02`, `AR-12` |
| `PHIO-10`, `PWFL-02` | `OH-49`, `EV-36`. Both requirements already ask for this work under another row name (F-14, W-47). |

## Three faults that a user can meet today

They matter more than a missing field, because the check of a plugin has no effect and the user sees no notice.

1. **A deferred call runs (`OH-16`).** In a `claude -p` run, Claude Code does not run a tool call that a PreToolUse hook put off with `defer`. We ignore the answer, so the call runs. Only the debug log says so.
2. **An `agent` hook does not check a subagent (`HT-07`).** Each agent hook on a tool call is left out inside a subagent. Our documents say so (`docs/hooks-compatibility.md:1085`), but only the debug log tells the user.
3. **A hook on `Bash` finds no `stdout` (`IE-24`).** A PostToolUse hook that reads `.tool_response.stdout` gets nothing, although Pi has the text.

## Trials

All files are in `/tmp/claude-0/s/516178347256/scratchpad/ph2/H/`. `run.sh` starts each trial without a network, with an empty environment and its own home folder, so no trial could reach an outside service. A scripted model of my own answered every request.

| Trial | Rows | Result |
| --- | --- | --- |
| t1 | `EV-36` | Without the setting, no event reached the test extension. With it, the extension got the start, tool and stop events in both versions, blocked a call, and sent the agent back to work. |
| t27 | `EV-36` | The extension found the types `demo-reviewer` and `demo-writer` from the start of the task text. An agent without a type gave `workflow-subagent`. |
| t2 | `OH-16` | Run 1 ended and the command did not run. Run 2 asked the PreToolUse hook again with the same call ID and ran the changed command. The real model got one request and was back afterwards. |
| t3 | `OH-49` | Both requests for the summary held the hook's text and the user's words. The token counts were kept. |
| t4 | `HT-04`, `HF-45`, `HF-46` | With our own connection code and with a relay, the hook's call and the model's call shared one server process. The error text came through, and a cancel reached the server. |
| t24 | `HF-45`, `HF-46` | Real `pi -p` with pi-mcp-adapter 7.0.1 and a server of the user. The adapter's event gave `tool_error`. The relay gave the server's text and cancelled a slow call. The user's file did not change. |
| t5 | `HT-07` | The check said no, the agent went on with the reason, the second check said yes, and the agent ended. |
| t6 | `NT-09`, `NT-10` | A sign-in through Pi's code gave `auth_success`. With a file that could not be written, the layer gave `auth_storage_failure`. |
| t7 | `NT-11` | After the error of a usage limit, the extension waited and continued the task, twice. |
| t8 | `N-10` | The model knew a skill in turn 2 that was written after turn 1. |
| t9 | `C-18` | Pi kept our color codes in a code block. |
| t10 | `T-02`, `AF-27` | The request returned the agent, the model, the start time and the tokens of a running child. A layer around the drawing of the tool colored the name. |
| t11 | `CI-02` | In a session that was not saved, two `jq` scripts read the last command and the last answer from our file. |
| t29 | `CI-02` | In a file that Pi itself saved, the search of the plugin `ralph-loop` found the last answer. Searches for the line type `assistant`, for `tool_use`, and for `tool_result` found nothing. |
| t12 | `IE-14` | The text of an MCP prompt reached the `input` handler, and a block there stopped the call of the model. |
| t13 | `IE-24`, `IE-28` | `structuredContent.output` held both streams in the right order. The run time was 965 ms as measured today, 563 ms without the dialogs, and 312 ms in truth. |
| t25 | `IE-28` | Two Bash calls at the same time. The exact way gave 313 ms where today's way gives 970 ms, and the model saw the text of both hooks. |
| t14 | `IE-41` | Our table reads the texts for missing AWS and Google Cloud credentials as `unknown`, and an organization's 403 answer as `authentication_failed`. |
| t15, t16 | `HF-18` | `triggerTurn: false` brought the answer into the second call of the same run. `steer` caused one extra call at the end. |
| t17 | `FM-02` | In one message with `bash`, a read of `SKILL.md`, and `bash`, the second `bash` saw the hooks. A failed read ended them. |
| t18 | `AR-13` | Two levels by default. Three when a test extension set the variable at its load. |
| t19 | `AR-12` | The name continued a finished agent twice, and it remembered the conversation both times. |
| t22 | `AR-12` | Real background child. After our `interrupt: true`, a resume continued it. Without it, pi-subagents said "was stopped and cannot be resumed". |
| t20 | `IE-27a` | A real background child read the ID that the extension had added to the call. |
| t21 | `IE-51`, `IE-119` | A changed price in `models.json` gave `configured`, another model gave `catalog`, and a price of 0 gave no field. |
| t23 | `IE-100` | Real `pi --mode rpc`. A stop by the client gave `client`. A stop by another extension left the field out. |
| t26, t28 | `CI-08` | Pi's own code for the 18 Claude models of its list. `minimal` gives the effort `low`, and `off` gives none. Haiku 4.5 and Opus 4.5 get no effort at any level. t26 read only the effort at the top of the request, which is always `low` for eight of the newer models. So t28 also read the marker in the messages, which holds the real level there. |

For `IE-24`, I also counted the `Bash` results in the session record of the real Claude Code 2.1.358 on this machine. I looked only at which fields hold text. Of 195 results, `stderr` was empty in 177. In the other 18 it held only Claude Code's own note about the folder. The error lines of programs stood in `stdout`.

## Claims in our documents and comments that are wrong

"Decision" means the row in `.planning/PROJECT.md`, with its line.

1. **Hooks in an agent of a workflow.** `docs/workflows-compatibility.md:245` says "No setting restores plugin hooks or plugin skills in a workflow subagent". The setting can load a file of ours that runs them (t1, t27). Line `:221` and D-PG8-08 (`:3024`) are right for the default only. The advice not to list our whole extension there stays right.
2. **`defer`.** `bridges/hooks/wire-protocol.ts:41-42` and `:319`, `docs/hooks-compatibility.md:1425`, and D-CF5-11 (`:2799`) call it a Pi gap. Pi can end the run at the call and take the call up again (t2).
3. **`transcript_path`.** `bridges/hooks/translation-context.ts:117-124`, `docs/hooks-compatibility.md:1398`, and D-CF5-07 (`:2795`) call it a Pi gap. We can write the file (t11). The table row also does not say that Pi's file has another form than Claude Code's; only `docs/research/parity-gaps/hooks.md:438` does. Its open point at `:489` is now settled: the search of `ralph-loop` works on a saved Pi session (t29).
4. **Effort at `off` and `minimal`.** `docs/hooks-compatibility.md:1402` says that these levels "have no Claude level". The same stands in `:1543`, `docs/env-vars.md:147`, `domain/argument-substitution.ts:297-304`, and D-PG6-10 (`:3007`). Pi sends `low` at `minimal`, and at `off` the published default of the model applies (t26, t28). For the same reason, `${CLAUDE_EFFORT}` in a skill is wrong at `off`: it reads `low` (`domain/argument-substitution.ts:288-295`), but the model runs at its default.
5. **The source of a price.** `docs/hooks-compatibility.md:369` says that Pi does not show whether a price comes from its own list or from your settings. `bridges/hooks/payloads/post-model-switch.ts:39-41` and D-RG3-03 (`:3118`) rest on this. `models.json` and the registry show it (t21).
6. **MCP tool hooks under Pi's built-in MCP.** `docs/mcp-compatibility.md:789` says "Pi gives an event handler no way to call an MCP tool". The same stands in `docs/hooks-compatibility.md:1296`, `docs/research/claude-mcp-tool-hooks.md:3` and `:62`, and D-RG14-01 (`:3180`). Pi has no ready call, but our own connection code or a relay can send it (t4).
7. **Error text and cancel of an MCP tool hook.** `docs/research/claude-mcp-tool-hooks.md:524` and `:535` and D-RG14-03 (`:3182`) are right only for the adapter's event. A relay gives both (t4, t24).
8. **An `agent` hook on `SubagentStop`.** `domain/components/hooks/handler-types.ts:58-59`, `docs/hooks-compatibility.md:1083`, and D-RG13-04 (`:3179`) say that no session can run it. The child can (t5). D-FCH-05 (`:3211`) keeps each agent check out of a child, so that decision would change too.
9. **Other notification types.** `docs/hooks-compatibility.md:662`, `docs/research/parity-gaps/hooks.md:432`, and `.planning/research/STACK.md:246` say that Pi has no source for them. That is wrong for the sign-in (t6), and the extension can build the wait for a usage limit (t7).
10. **`agent_completed` and `agent_needs_input`.** `.planning/research/STACK.md:168-169` and `:371` name the wrong trigger (see above).
11. **Prompts of an MCP server.** `bridges/hooks/payloads/user-prompt-expansion.ts:44-46`, `docs/hooks-compatibility.md:296`, `docs/research/parity-gaps/hooks.md:274`, `.planning/BACKLOG.md:5617`, and D-PG6-22 (`:3010`) say that Pi has no command for them. pi-mcp-adapter registers one for each prompt (t12).
12. **Joined streams of Bash.** D-PG2-07 (`:488`), HOOKRESULT-01 (`.planning/BACKLOG.md:5423` and `:5433`), and the title of the scenario at `features/hook/tool-use.feature:1932` treat them as a loss. Claude Code joins them too.
13. **Reasons of a failed turn.** `bridges/hooks/payloads/stop-failure.ts:91-93` and D-BG-301 (`:2912`) say that Pi reports no such error. Pi passes on the texts for two of the four reasons (t14).
14. **HTTP 529.** `bridges/hooks/payloads/stop-failure.ts:116`, `features/hook/stop-failure.feature:52` and `:79`, and D-BG-304 (`:2915`) give `overloaded`. The docs of Claude Code say `server_error` for this answer. So a hook with the matcher `server_error` does not run here when the service is overloaded.
15. **The run time of a tool.** D-PG6-06 (`:3004`) says that Pi gives no start mark without hook time. The time of dialogs can be taken off, `bash` reports its own time (t13), and `tool_execution_end` with `message_end` gives the exact time (t25).
16. **The start of a skill's hooks.** `edge/skill-read.ts:82-85` says that Pi gives no event between the calls of one message. The same stands in `docs/hooks-compatibility.md:1645`, `docs/skills-commands-compatibility.md:205` and `:442`, and D-RG10-01 (`:3157`). The `tool_call` of the read is such an event (t17).
17. **The answer of an `async` hook.** `docs/hooks-compatibility.md:1348` says "Claude Code can attach them inside a running turn; Pi cannot". Pi can (t15, t16). The same line, `bridges/hooks/async-rewake/registry.ts:704-706`, and D-BG-205 (`:2969`) also say that the answer comes at the model's next call. It comes with the user's next prompt, as `docs/hooks-compatibility.md:268` says.
18. **The depth of subagents.** `docs/mcp-compatibility.md:795` and D-PG7-10 (`:3016`) say that a depth key for each agent would override the user's setting. pi-subagents takes the smaller of the two numbers (`src/shared/types.js:186-190`), so such a key can only lower it.
19. **`agentId` of a background start.** `docs/hooks-compatibility.md:526` (SAGAP-05) and D-RG4-03 (`:3123`) are right that the result holds no session ID. They do not see that we can give the child an ID (t20).
20. **`auto` as the source of a model switch.** `docs/hooks-compatibility.md:340` and D-RG3-04 (`:3119`) say that it never occurs. Pi chooses a model itself after the first sign-in.
21. **OAuth behind a relay.** `.planning/phases/01-the-ledger-and-its-gate/01-GAP-REVIEW.md:356` calls it hard. pi-mcp-adapter documents `getMcpOAuthTokensForUrl` for other extensions (`docs/extension-api.md:179-188`), so a relay can ask for the stored token. I did not try it. It is useful for `PHEV-14`.
22. **The first reader's research.** Wrong or too strict are `.planning/research/FEATURES-HOOKS.md:103`, `:113`, `:119`, `:142`, `:152`, `:156`, `:158`, `:171`, `:181`, `:229`, `:248`, `:305`, `:338`, `:364`, `:405`, `:408`, `:462`, `:463`, `:637-641`, `:736`, and `:774`; `FEATURES-CONTAINER.md:115`, `:219`, and `:333`; and `FEATURES-SKILLS-AGENTS.md:236` and `:276`. The field `first` of each row says why.

## Not settled

- **`EV-36`:** the docs say "subagents" and never name the agents of a workflow for hooks.
- **`IE-14`:** what Claude Code writes in `command_name` for a prompt of an MCP server.
- **`IE-41`:** the texts of the server for `account_on_hold` and `verification_required`. For 529, the docs are clear, but only a run of the real program proves the value.
- **`NT-07`, `NT-08`:** I have only the docs, the changelog, and texts of the program. No run shows that the types never appear elsewhere.
- **`NT-10`:** whether a wrapped copy of each provider keeps its list of models, its renewed tokens, and its default values.
- **`NT-11`:** the real error text and headers of a usage limit of a Claude subscription.
- **`HF-45`, `HF-46`:** a relay in front of a server on the web that needs a sign-in.
- **`IE-28`:** what Pi's terminal shows when a hook's text is added at `message_end`. I conclude from the source that the row does not show it.
- **`IE-100`:** the order of the key and the end of the run in a real terminal. The RPC part is tried.

## Traces on this machine

The trials with pi-subagents made run folders in `/tmp/pi-subagents-uid-0/`. Other runs of the same user share this folder, so I did not delete it. I changed nothing in the repository, and no program of mine is still running.
