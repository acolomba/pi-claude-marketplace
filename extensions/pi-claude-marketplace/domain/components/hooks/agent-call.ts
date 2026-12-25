// domain/components/hooks/agent-call.ts
//
// D-RG4-02: which calls of pi-subagents' `subagent` tool are Claude Code's
// `Agent` calls. A call that starts exactly one child is one. `subagent` only
// starts children: one with `agent`, several with `tasks`, or, while workflow
// scripts are turned off, a sequence with `options.chain`. A call counts as an
// Agent call unless the input shows for certain that it starts no single
// child, so an input the classifier cannot read still runs an `Agent` guard.

/** The name Claude Code gives the tool that starts one subagent. */
export const AGENT_TOOL_NAME = "Agent";

/** The name pi-subagents gives the tool that starts its children. */
export const SUBAGENT_TOOL_NAME = "subagent";

/** The name pi-subagents gives the tool that runs a workflow script. */
export const SUBAGENT_WORKFLOW_TOOL_NAME = "subagent_workflow";

/**
 * The name pi-subagents gives the tool that continues a run. It continues a
 * child, as Claude Code's `SendMessage` does, or starts a stopped workflow
 * again, and it is no `Agent` call (D-RG4-02).
 */
export const SUBAGENT_RESUME_TOOL_NAME = "subagent_resume";

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAbsent(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

function holdsSteps(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0;
}

/**
 * D-RG4-02: whether a `subagent` call with `input` starts exactly one child.
 * A call with no `agent`, a `tasks` run, and a chain are not. Every other
 * input is, a value of an unexpected type included.
 */
export function isAgentSubagentCall(input: unknown): boolean {
  return !isFields(input) || !(isAbsent(input.agent) || startsWorkflowChildren(input));
}

/**
 * D-RG5-04: whether a `subagent` call with `input` is a `tasks` run or a
 * chain: a non-empty `tasks`, or a non-empty `chain` in `options`.
 * pi-subagents starts each child of such a call through its workflow runner.
 */
export function startsWorkflowChildren(input: unknown): boolean {
  return (
    isFields(input) &&
    (holdsSteps(input.tasks) || (isFields(input.options) && holdsSteps(input.options.chain)))
  );
}
