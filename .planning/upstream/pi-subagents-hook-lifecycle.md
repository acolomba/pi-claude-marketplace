# pi-subagents guard and hook lifecycle

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG4-04, D-RG13-01 and D-RG13-04](../PROJECT.md). Nothing sent.

It would unblock a plugin's tool hooks inside a foreground child, `SubagentStart` context for that child, and a `SubagentStop` hook that keeps it running. It would also let an agent hook confirm its guard before the child's first tool call.

## What the user sees

Claude Code ran parent command hooks on the verifier's Bash calls. In Pi a foreground delegation runs in the same process without the ambient extension. The parent does not see the child's calls. A user who relies on a command hook to inspect reads loses that check. A child with read access can inspect process-readable files outside the working directory.

A start reply confirms that the companion received the request. It cannot establish that the child's permission guard loaded before the first tool. The extension must narrow the native tool list before launch. A path restriction can remove an entire tool. If the guard cannot be confirmed, cancel the run and discard its verdict. Detecting that absence at first work or completion is too late to prevent an earlier read.

A background child has no delegation listener. The extension skips the check and writes one debug line. Otherwise each unsuccessful request could wait for its caller's timeout.

## Proposed companion contract

- Let a delegation require a child guard. Before exposing tools, bind the guard to the exact request and active agent. Acknowledge readiness only after the guard has installed. Refuse the launch before any tool can run if the entry is absent, fails or identifies a different request.
- Offer a scoped foreground path for an explicitly selected child entry to receive tool calls and results with child identity and inherited restrictions. Keep unrelated ambient extensions unloaded. Suppress the originating hook and nested checks. Remove the handlers when that delegation ends.
- SAGAP-01: let the parent add context to the first request of a foreground child, and let it keep the child running at its end. A start hook for each child can return the context, and a hook before the child settles can return `continue`, as Pi's own `before_agent_start` and `agent_before_settle` do in a session.
- Expose a background capability flag or immediately return an explicit refusal for unsupported delegation. Callers should be able to distinguish an unsupported context from a slow start.

[FGCHILDHOOK-01](../BACKLOG.md) remains a separate extension issue. Missing ambient propagation does not rule out dispatching selected plugin hooks from a child-only entry. The existing fork entry checks tool limits. The [P2 experiment](../../docs/research/claude-agent-hooks.md) demonstrated a child-only guard. It did not establish full plugin hook or MCP support.

A part of SAGAP-01 is work of this project. pi-subagents loads a file that an agent names in `subagentOnlyExtensions` in that agent's children only, and in a run of 2026-12-16 both of Pi's events fired there. This project has not built such a file for plugin agents. The [fork evidence](../../docs/research/claude-forked-skills.md#the-child-only-entry) has the run.

## Isolated reproduction

Use Pi 1.9.1 and the cached companion in an isolated network namespace with a clean environment, a disposable home and Pi directory, `PI_OFFLINE=1`, a local faux provider and an outer process timeout. Use synthetic files only. Follow the [P1 and P2 setup](../milestones/runtime-gaps-phases/13-agent-hooks/13-RESEARCH.md) and the [background probe](../milestones/runtime-gaps-phases/13-agent-hooks/13-UPSTREAM-PROBE.md).

1. Log parent `tool_call` events. From a parent read callback emit `prompt-template:subagent:request` for a uniquely registered foreground verifier. Script a child read and a wrapped structured result. The parent saw no child call.
2. Load a child-only entry through `subagentOnlyExtensions`. Refuse the read and permit the result. The guard saw `<active_agent name="pcm-judge-1"/>` without `PI_SUBAGENT_CHILD`. Compare with a missing entry. Under the requested contract, a required guard that fails to load must prevent even a first read.
3. In a disposable companion background child with `PI_SUBAGENT_CHILD=1`, emit from the four handlers in the probe. Set a three-second local deadline per request. The four waits took 12 seconds in total, with no start or reply. The requested capability or refusal should let the caller skip immediately.
