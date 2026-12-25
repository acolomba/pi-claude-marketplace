// domain/components/hooks/subagent-tools.ts
//
// D-RG5-04: which calls of pi-subagents' own tools start no child, now or on a
// schedule. pi-subagents has one tool for each task, and a tool with more than
// one operation names it in `op`. A call that this table does not know counts
// as one that can start a child, so a tool or an operation that a later
// pi-subagents adds stays limited until someone has read what it does. An
// integration test compares the answers with the tools the peer registers.

// The operations of a tool that start no child, or `every-call` for a tool
// that starts none at all.
type NoChildCalls = "every-call" | readonly string[];

const NO_CHILD_CALLS: ReadonlyMap<string, NoChildCalls> = new Map<string, NoChildCalls>([
  ["subagent_agents", "every-call"],
  ["subagent_status", "every-call"],
  ["subagent_stop", "every-call"],
  ["subagent_wait", "every-call"],
  ["subagent_reply", "every-call"],
  ["subagent_spawn_budget", "every-call"],
  ["subagent_dismiss", "every-call"],
  // The tool a child runs its own long shell commands with.
  ["subagent_command", "every-call"],
  ["subagent_child_command", ["status", "yield", "cancel"]],
  ["subagent_schedule", ["list", "show", "history", "pause", "delete"]],
  [
    "subagent_mission",
    ["create", "list", "show", "update", "resolve-decision", "attach-run", "close"],
  ],
  ["subagent_lane", ["status", "recordMerge", "recordSupersession"]],
  ["subagent_worktree", ["cleanup", "discard"]],
  ["subagent_agent_edit", ["create", "update", "delete", "eject", "disable", "enable", "reset"]],
  ["subagent_refine", ["show", "rollback"]],
  ["subagent_watchdog", ["status", "check", "configure", "recommend-model"]],
  ["subagent_inspector", ["open", "command", "status", "close"]],
  ["subagent_project", ["status", "close"]],
]);

// A steer that the run does not answer pauses the run and resumes it, unless
// the call gives one of these modes.
const STEER_MODES_WITHOUT_RESUME: ReadonlySet<unknown> = new Set(["follow_up", "auto"]);

/**
 * D-RG5-04: whether a call of pi-subagents' tool `toolName` with `input` is
 * known to start no child.
 */
export function startsNoSubagent(
  toolName: string,
  input: Readonly<Record<string, unknown>>,
): boolean {
  if (toolName === "subagent_steer") {
    return STEER_MODES_WITHOUT_RESUME.has(input.mode);
  }

  if (toolName === "subagent_workflow") {
    return input.validate === true;
  }

  const calls = NO_CHILD_CALLS.get(toolName);
  return (
    calls === "every-call" ||
    (calls !== undefined && typeof input.op === "string" && calls.includes(input.op))
  );
}
