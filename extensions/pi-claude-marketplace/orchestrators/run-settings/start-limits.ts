// orchestrators/run-settings/start-limits.ts
//
// D-RG4-01 / D-RG4-02: the judge of a run's `Agent` and `Skill` limits, the
// limits on the calls that start a child or a plugin skill or command.
//
// `Agent` and `Task`, bare or with `*`, limit every call of pi-subagents' own
// tool that starts one child, and `Agent(<type>)` limits the calls for that
// agent type. pi-subagents starts each child of a workflow, a `tasks` run, or
// a `chain` through its workflow runner, which calls `subagent_launch` first
// when Pi has that tool, so that call is judged as one child. A whole limit
// therefore refuses such a run outright only when Pi lacks the tool, and
// refuses the actions that start a child with no such call: `resume` and the
// schedule actions that run or plan a run. `Agent(<type>)` refuses a `tasks`
// run or a `chain` that names the type in any step, a `parallel` group
// included. The agent is read as pi-subagents resolves it, trimmed, and a
// plugin agent also answers to the alias install gives its file,
// `pi-claude-marketplace-<plugin>-<agent>` (AG-1a), so a limit on its type
// refuses that name too. A tool named `subagent` that another package
// provides passes. A source that proves nothing, such as a `package.json`
// that cannot be read, a proof that fails, or a read of Pi's tools that
// throws, refuses the call, because a limit must not fail open.
//
// FMRUN-02 / D-RG5-04: Pi has no Skill tool. The model starts a plugin
// command with `run_plugin_command` and a plugin skill by reading its staged
// `SKILL.md` (D-CF3-01, D-RG5-05), so a `Skill` limit refuses those two calls
// after the PreToolUse hooks. The bare `Skill`, `Skill()`, and `Skill(*)`
// refuse every such call with Claude Code's text for the tool. `Skill(<name>)`
// refuses only the plugin skills and commands that `<name>` names, with
// Claude Code's other text: a trailing ` *` is dropped, a trailing `:*`
// matches each Claude-form name that starts with the text before it, a name
// with no plugin matches that skill or command of every plugin, and any other
// `*` matches nothing. The Claude-form name of a skill or command comes from
// the plugin name table (D-PG6-19), so a command whose Pi name the D-141-01
// elision or the Windows separator changed meets its Claude Code name; an
// entry with no name there meets only the whole limit.
// Pi's own skills and typed starts never reach these calls.

import path from "node:path";

import { SUBAGENT_LAUNCH_TOOL_NAME } from "../../bridges/hooks/mcp-tool-view.ts";
import {
  isAgentSubagentCall,
  startsWorkflowChildren,
  SUBAGENT_TOOL_NAME,
} from "../../domain/components/hooks/agent-call.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { RUN_PLUGIN_COMMAND_TOOL } from "../command-invocation.ts";
import { skillReadPath, stagedSkillName } from "../skill-invocation.ts";

import { denied, SKILL_TOOL } from "./limit-rules.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type {
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";
import type { PluginNamesCache } from "../skill-alias-state.ts";
import type { AgentLimit, PiTools, ToolLimit } from "./limit-rules.ts";

const SKILL_BLOCKED = "Skill execution blocked by permission rules";
const SKILL_FILE = "SKILL.md";

// pi-subagents' management actions that start a child, now or on a
// schedule, with no `subagent_launch` call.
const CHILD_STARTING_ACTIONS: ReadonlySet<string> = new Set([
  "resume",
  "schedule.create",
  "schedule.resume",
  "schedule.run",
  "schedule.run-due",
]);

/**
 * How a call can start children, before the source proof: one child that
 * the call names (`child`), the children of a workflow, a `tasks` run, or a
 * `chain`, each of which asks `subagent_launch` when Pi has that tool
 * (`workflow`), a child that no `subagent_launch` call precedes
 * (`unasked`), or none.
 */
export type AgentStart = "child" | "workflow" | "unasked" | "none";

/** How `event` can start children, before the source proof. */
export function agentStart(event: ToolCallEvent): AgentStart {
  if (event.toolName === SUBAGENT_LAUNCH_TOOL_NAME) {
    return "child";
  }

  if (event.toolName !== SUBAGENT_TOOL_NAME) {
    return "none";
  }

  const { action } = event.input as { readonly action?: unknown };
  if (typeof action === "string" && CHILD_STARTING_ACTIONS.has(action.trim())) {
    return "unasked";
  }

  if (startsWorkflowChildren(event.input)) {
    return "workflow";
  }

  return isAgentSubagentCall(event.input) ? "child" : "none";
}

type Fields = Readonly<Record<string, unknown>>;

// The objects of `list`, or none when it is not a list.
function fieldsIn(list: unknown): readonly Fields[] {
  return Array.isArray(list)
    ? (list as unknown[]).filter(
        (item): item is Fields => typeof item === "object" && item !== null && !Array.isArray(item),
      )
    : [];
}

// The steps of a `tasks` run or a `chain`, with the members of each
// `parallel` group of a chain step.
function workflowSteps(input: Fields): readonly Fields[] {
  return [...fieldsIn(input.tasks), ...fieldsIn(input.chain)].flatMap((step) => [
    step,
    ...fieldsIn(step.parallel),
  ]);
}

// The agents a call names, as pi-subagents reads them: trimmed, and only
// when a string, because it starts no child for any other value.
function requestedAgents(input: object): readonly string[] {
  const fields = input as Fields;
  return [fields, ...workflowSteps(fields)].flatMap(({ agent }) =>
    typeof agent === "string" ? [agent.trim()] : [],
  );
}

// The class of a thrown value for the debug log, which never shows its text.
function failureKind(err: unknown): string {
  return err instanceof Error ? err.name : typeof err;
}

// Whether Pi has the tool through which pi-subagents asks before each
// workflow child; a read that throws counts as no, so the limit holds.
function asksBeforeWorkflowChildren(pi: PiTools): boolean {
  try {
    return pi.getAllTools().some((tool) => tool.name === SUBAGENT_LAUNCH_TOOL_NAME);
  } catch (err) {
    hookDebugLog(
      `listing the tools for subagent_launch failed: ${failureKind(err)}`,
      "run-settings",
    );
    return false;
  }
}

/**
 * Whether a whole `Agent` limit refuses a call that `start` describes: one
 * that starts a child, or the children of a workflow that no
 * `subagent_launch` call will ask for.
 */
export function wholeAgentRefuses(pi: PiTools, start: AgentStart): boolean {
  return (
    start === "child" ||
    start === "unasked" ||
    (start === "workflow" && !asksBeforeWorkflowChildren(pi))
  );
}

function agentRefusal(
  pi: PiTools,
  limits: readonly AgentLimit[],
  event: ToolCallEvent,
  start: AgentStart,
): ToolCallEventResult | undefined {
  if (limits.some((limit) => limit.agentType === undefined) && wholeAgentRefuses(pi, start)) {
    return denied("Agent");
  }

  const requested = requestedAgents(event.input);
  const typed = limits.find((limit) => limit.names.some((name) => requested.includes(name)));
  return typed === undefined
    ? undefined
    : {
        block: true,
        reason: `Agent type '${String(typed.agentType)}' has been denied by permission rule '${typed.rule}' from command.`,
      };
}

/**
 * D-RG4-01 / D-RG5-04: a tool whose source the view proves foreign passes.
 * One it proves pi-subagents' own, or proves nothing about, is refused, and
 * so is one whose proof rejects or whose read of Pi's tools throws, because
 * a limit must not fail open. The hooks read an unproved source as foreign.
 */
export async function mayBeAgentTool(
  pi: PiTools,
  view: HookToolView,
  toolName: string,
): Promise<boolean> {
  try {
    pi.getAllTools();
    return (await view.agentToolProof(toolName)) !== "foreign";
  } catch (err) {
    hookDebugLog(`source proof of ${toolName} failed: ${failureKind(err)}`, "run-settings");
    return true;
  }
}

/**
 * Resolves to the refusal of a call that the Agent limits among `limits`
 * limit, or to `undefined` for a call they leave.
 */
export async function judgeAgentCall(
  pi: PiTools,
  view: HookToolView,
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
): Promise<ToolCallEventResult | undefined> {
  const agentLimits = limits.filter((limit) => limit.kind === "agent");
  const start = agentLimits.length > 0 ? agentStart(event) : "none";
  const refusal = start === "none" ? undefined : agentRefusal(pi, agentLimits, event, start);
  if (refusal === undefined) {
    return undefined;
  }

  return (await mayBeAgentTool(pi, view, event.toolName)) ? refusal : undefined;
}

// The Pi name of the plugin command a `run_plugin_command` call runs, read as
// the tool reads it, or `undefined` for a command that is not a string.
function commandCallName(event: ToolCallEvent): string | undefined {
  const { command } = event.input as { readonly command?: unknown };
  return typeof command === "string" ? command.trim().replace(/^\//, "") : undefined;
}

/** A call that starts a plugin skill or command, with the lookup of its Claude-form name. */
export interface SkillStart {
  readonly claudeName: () => Promise<string | undefined>;
}

/**
 * D-RG5-05: a `run_plugin_command` call, or a read of a staged `SKILL.md`
 * that Pi loaded. Pi's commands are read only for a file named `SKILL.md`,
 * and the name table only when a rule needs the name.
 */
export function skillStart(
  pi: PiTools,
  pluginNames: Pick<PluginNamesCache, "get">,
  home: () => string,
  event: ToolCallEvent,
  ctx: ExtensionContext,
): SkillStart | undefined {
  if (event.toolName === RUN_PLUGIN_COMMAND_TOOL) {
    // A command staged with no stored name and no frontmatter `name` is
    // judged by its Pi name, as Pi lists it.
    const piName = commandCallName(event);
    return {
      claudeName: async () =>
        piName === undefined
          ? undefined
          : ((await pluginNames.get(ctx.cwd, ctx.isProjectTrusted())).commandClaudeNames.get(
              piName,
            ) ?? piName),
    };
  }

  const { path: requested } = event.input as { readonly path?: unknown };
  if (event.toolName !== "read" || typeof requested !== "string") {
    return undefined;
  }

  const { cwd } = ctx;
  const file = skillReadPath(requested, cwd, home());
  const generatedName =
    path.basename(file) === SKILL_FILE
      ? stagedSkillName({ commands: pi.getCommands(), file, cwd })
      : undefined;
  return generatedName === undefined
    ? undefined
    : {
        claudeName: async () =>
          (await pluginNames.get(cwd, ctx.isProjectTrusted())).skills.get(generatedName),
      };
}

/**
 * Resolves to the refusal of a call that the Skill limits among `limits`
 * limit, or to `undefined` for a call they leave. The whole limit refuses
 * first, with its own text; a name limit refuses a start whose Claude-form
 * name it accepts.
 */
export async function judgeSkillCall(
  pi: PiTools,
  pluginNames: Pick<PluginNamesCache, "get">,
  home: () => string,
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): Promise<ToolCallEventResult | undefined> {
  const skillLimits = limits.filter((limit) => limit.kind === "skill");
  const start = skillLimits.length > 0 ? skillStart(pi, pluginNames, home, event, ctx) : undefined;
  if (start === undefined) {
    return undefined;
  }

  if (skillLimits.some((limit) => limit.names === undefined)) {
    return denied(SKILL_TOOL);
  }

  const claudeName = await start.claudeName();
  return claudeName !== undefined && skillLimits.some((limit) => limit.names?.(claudeName))
    ? { block: true, reason: SKILL_BLOCKED }
    : undefined;
}
