// domain/components/hooks/agent-call.ts
//
// D-RG4-02: which calls of pi-subagents' `subagent` tool are Claude Code's
// `Agent` calls. A call that starts exactly one child is one. The classifier
// reads the input as pi-subagents reads it before it runs: the text `"null"`
// counts as absent, at the top level and inside `options`, and `workflow:
// "false"` counts as absent. An empty string and JSON `null` count as absent
// too. Each comparison is exact, with no trim and no case folding, except the
// trim of `options.script`, which pi-subagents trims. A call counts as an
// Agent call unless the input shows for certain that it starts no single
// child, so an input the classifier cannot read still runs an `Agent` guard.

/** The name Claude Code gives the tool that starts one subagent. */
export const AGENT_TOOL_NAME = "Agent";

/** The name pi-subagents gives the tool that starts its children. */
export const SUBAGENT_TOOL_NAME = "subagent";

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAbsent(value: unknown): boolean {
  return value === undefined || value === null || value === "" || value === "null";
}

function namesText(value: unknown): boolean {
  return typeof value === "string" && !isAbsent(value);
}

function namesWorkflow(value: unknown): boolean {
  return namesText(value) && value !== "false";
}

function holdsSteps(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0;
}

function holdsScript(options: unknown): boolean {
  if (!isFields(options)) {
    return false;
  }

  const script = options.script;
  return typeof script === "string" && namesText(script) && script.trim() !== "";
}

function startsNoSingleChild(input: Fields): boolean {
  return (
    isAbsent(input.agent) ||
    namesText(input.action) ||
    namesWorkflow(input.workflow) ||
    holdsSteps(input.tasks) ||
    holdsSteps(input.chain) ||
    holdsScript(input.options)
  );
}

/**
 * D-RG4-02: whether a `subagent` call with `input` starts exactly one child.
 * A management call (`action`), a workflow (`workflow`, a non-empty `tasks`
 * or `chain`, or a script in `options`), and a call with no `agent` are not.
 * Every other input is, a value of an unexpected type included.
 */
export function isAgentSubagentCall(input: unknown): boolean {
  return !isFields(input) || !startsNoSingleChild(input);
}

/**
 * D-RG5-04: whether a `subagent` call with `input` runs a workflow, a `tasks`
 * run, or a `chain`: a workflow named or written in the reply, a non-empty
 * `tasks` or `chain`, or a script in `options`. pi-subagents starts each child
 * of such a call through its workflow runner. A management call runs none.
 */
export function startsWorkflowChildren(input: unknown): boolean {
  return (
    isFields(input) &&
    !namesText(input.action) &&
    (input.workflow === true ||
      namesWorkflow(input.workflow) ||
      holdsSteps(input.tasks) ||
      holdsSteps(input.chain) ||
      holdsScript(input.options))
  );
}
