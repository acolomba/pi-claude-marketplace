# pi-subagents delegation limits

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG13-02 and D-RG15-03](../PROJECT.md). Nothing sent.

It would unblock the turn limit of an agent hook, and `maxTurns` of a plugin agent.

## What the user sees

[Claude Code 2.1.348 stopped after 50 assistant turns](../../docs/research/claude-agent-hooks.md) and let the unchecked action proceed. The companion has a timeout and a tool budget. One turn can issue several calls. A verifier that reads 50 files can lose its last chance to submit a result. Conversely, malformed attempts can get past the budget. A cancellation can return while work continues. Each extra model request may cost money.

Our fallback requests `toolBudget: {hard: 50, block: "*"}`, including the result, and uses a separate deadline. On an observed overrun or timeout it cancels and stops waiting. Missing usage or counts above 50 give no verdict even on a completed response. The action proceeds unless another rule blocks it.

## Proposed structured delegation contract

1. Accept an optional positive integer `maxTurns`. Count assistant turns independently of tools, including turns with invalid arguments. Accept a valid completion on the last turn. If it produces no final answer, return `turn_limit_reached` without a result before another model request can start.
2. Count tool attempts before argument validation. Include malformed submissions and the result tool. Apply the existing hard limit even if the child never reaches its tool handlers.
3. Report reconciled usage on all exits, including failures, timeouts, cancellation and both limits. Include turns, attempted calls, token counts and aggregate cost. Identify unavailable measurements explicitly so callers can distinguish them from zero.
4. Forward cooperative cancellation to the provider and tools. Acknowledge the request separately from an observable termination acknowledgement keyed to the same delegation. Signal termination only after outstanding work has settled. Distinguish a local timeout from confirmed termination.

## `maxTurns` in an agent file

In Claude Code, the author of an agent can write `maxTurns: 2` into the agent file. Claude Code 2.1.348 then stopped the agent after two model requests, and the parent got a text that starts with `NOTE: this agent stopped at its 2-turn limit before finishing.` The [measured behavior of both programs](../../docs/research/claude-agent-memory.md) is recorded in this repository.

pi-subagents had turn budgets and removed them in 0.59.0. An agent file with `maxTurns` gives no message, and the agent runs on. `toolBudget` in an agent file is not a replacement. It counts calls, and one turn can hold several calls, so it stops the agent too early. The parent then gets a normal result with no sign of the limit. This extension therefore drops `maxTurns` and lists it as a dropped field (D-RG15-03).

- Accept `maxTurns` in an agent file, as a positive whole number. It follows rule 1 of the contract above and applies to every start of the agent, a background run and a child of a workflow included.
- When the limit ends the agent, mark the parent's result as partial and name the limit, as Claude Code does. Keep the text that the agent already wrote.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2 with a temporary home, Pi directory and project. Clear inherited credentials, isolate networking, set `PI_OFFLINE=1` and use only a scripted in-process faux provider. Limit the whole process to 18 seconds. See the [December 22 procedure](../milestones/runtime-gaps-phases/13-agent-hooks/13-RESEARCH.md) for the invocation.

1. Register a fresh foreground agent with the four read tools and a structured boolean result. Disable nesting and supervisor contact. Log request IDs, guard calls and terminal reports. Use one synthetic file.
2. Repeat P1 with 50 reads followed by `structured_output` with `{"value":{"ok":true}}`. With the hard limit at 50 and all tools covered, call 51 was blocked and the run ended in `structured_output_failed`.
3. Repeat P3 with a fresh agent and the hard limit at two. Submit `{"ok":true}` three times, then correct the wrapper. Only the fourth submission reached the guard. The companion reported four calls and `completed`.
4. Repeat P2 with a delayed read. Cancel the exact request after 15 ms. The probe observed `cancelled` and still saw the delayed request reach the guard.
5. Put an agent file with `tools: bash` and `maxTurns: 2` into `agents/` of a temporary Pi agent folder. Let the faux provider start it with one foreground `subagent` call, and let the child call `bash` in four turns and then answer `child done`. Run Pi once in print mode with `--offline --no-skills` and pi-subagents as the only `-e` extension, in the same isolation and with a limit of 120 seconds. On 2026-12-23 the child finished all four turns. The parent got `child done` as a normal result, with no mark and no message about `maxTurns`.

With the proposed API, step 5 ends after two turns with a partial result that names the limit. Also test several tools in one turn and a turn with no valid tool arguments. Assert that the turn limit prevents request 51, the malformed attempts count and no tool starts after termination is acknowledged.
