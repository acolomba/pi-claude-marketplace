# Phase 13: Agent Hooks - Context

**Gathered:** 2026-12-16
**Status:** Ready for research and planning

<domain>
## Phase Boundary

A hook of the type `agent` runs its prompt as a pi-subagents child with read-only tools, and the child's answer acts as Claude Code's does.

Out of this phase: any change to Pi (D-RG-02); a child runner of our own.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

### Upstream evidence

- `13-UPSTREAM-PROBE.md`, Claude Code 2.1.348 and pi-subagents 0.89.2. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

### The child (D-RG13-01; HTYP-06)

- A structured delegation through the client of Phase 6, awaited inside the hook. The agent is one of this extension's own, registered for that run and removed after it (Phase 6, R2), with a structured result.
- Its tools are `read`, `grep`, `find`, and `ls`. Claude Code's child also has Bash, Edit, and Write, but only where the user's allow rules let them through. Pi has no such rules, so they stay out: a named difference.
- The prompt names the transcript file, as in Claude Code. The model follows the rule of D-RG12-02, if Claude Code's own rule for this type is the same (a question for the research).
- The child cannot start another child, and an `agent` hook never runs for its own child (HTYP-08).

### The bound (D-RG13-02)

- Claude Code stops the child after 50 turns. pi-subagents has no turn limit. The hook's timeout (60 seconds by default) and a budget of 50 tool calls stand in for it. Each end gives no verdict, and the action goes on, as after Claude Code's 50 turns. A named difference, with a drafted request to pi-subagents that Phase 15 shares.

### The answers (D-RG13-03)

- `ok: false` acts as a `prompt` hook with `continueOnBlock`: the reason goes to the model and the turn goes on. `impossible` has no effect. No answer, a failure, and a timeout give no verdict.

### Where it cannot run (D-RG13-04)

- Without pi-subagents: the hook is unsupported at install, with the existing marker for a missing companion, and it does not run.
- In a background child, nobody answers a delegation. The hook does not run there, and a debug line says so: a gap of pi-subagents.

### Questions for the research

- The model of an `agent` hook in Claude Code, and its `model` field.
- A child that calls its result tool in the wrong form, and whether the prompt can avoid it.
- A hook on `PreToolUse` while the model runs several tools at once: several delegations at the same time, and the limits of pi-subagents.
- Whether the child-only entry of Phase 6 is of use here.

### Rulings after the local probes

These decisions remain pending maintainer review. See 13-RESEARCH.md for
the measured limits and 13-UPSTREAM-PROBE.md for the upstream behavior.

- **R1.** Use the Phase 12 model selection rule. The child uses a fresh context. Turn the supervisor bridge off. Disable nested delegation. Supply only the four read tools and the result tool.
- **R2.** Amend NFR-5 before enabling any agent call. Preserve protected offline operations. Child calls can incur charges and expose the event, transcript and files readable outside the working directory. Document this limit. Apply current project trust, owner checks and inherited run restrictions. A missing guard must prevent access to tools that those restrictions forbid.
- **R3.** Use the companion tool budget, observe overruns, cancel on timeout or overrun and reject a verdict with missing usage or more than 50 tool calls. Malformed calls can bypass the peer guard. Neither the timeout nor cancellation guarantees immediate termination. Draft the request for a hard bound locally.
- **R4.** Share the per-event limit of twelve checks. Keep entitlement to run separate from the ability to accept a late result. Use safe failure messages without raw provider text. Verify existing child usage accounting before recording any usage in the parent.
- **R5.** Track eligible agent hooks from both plugin and skill declarations independently of forked skills. Preserve earlier records and the public output schema. Exclude unsupported event pairs and hooks that never run from a skill.

</decisions>

<canonical_refs>
## Canonical References

- `13-UPSTREAM-PROBE.md`; `06-CONTEXT.md` R1, R2, R3, and the summaries of Phase 6; `12-CONTEXT.md`
- Source: `platform/subagent-bus.ts`, `bridges/hooks/dispatch.ts`, `domain/components/hooks/pi-subagents-need.ts`

</canonical_refs>
