// orchestrators/run-settings/start-limits.ts
//
// FMRUN-02 / D-RG5-04: the judge of a run's `Agent` and `Skill` limits, the
// limits on the calls that start a child or a plugin skill or command.
//
// `Agent` and `Task`, bare or with `*`, limit every call of pi-subagents' own
// tools that can start or continue a child, and `Agent(<type>)` limits the
// calls for that agent type. pi-subagents starts each child of a
// `subagent_workflow` script, a `tasks` run, or a chain through its workflow
// runner, which calls `subagent_launch` first when the model can call that
// tool, so that call is judged as one child. A whole limit therefore refuses
// such a run outright only when the model cannot call the tool. It also
// refuses each call of another `subagent_<name>` tool except those that start
// no child (`domain/components/hooks/subagent-tools.ts`), so that a tool or an
// operation that a later pi-subagents adds is refused until it is known. A
// `subagent_steer` passes only in a mode that cannot resume the run.
// `Agent(<type>)` refuses each call that names the type where pi-subagents
// starts it: the call's `agent`, any step of a `tasks` run or a chain, a
// `parallel` group included, and `reviewer` for the `refine` operation of
// `subagent_refine`. It refuses the `create` operation of `subagent_schedule`,
// whose script it cannot read. A call that names no agent, such as a
// `subagent_resume`, a `subagent_steer`, a `subagent_launch` call that resumes
// a child, or a schedule operation that runs a schedule, passes: it continues
// a child or a schedule that an earlier call started, and the limit judges
// that call (D-RG5-04). The agent is read as pi-subagents resolves it,
// trimmed, and a plugin agent also answers to the alias install gives its
// file, `pi-claude-marketplace-<plugin>-<agent>` (AG-1a), so a limit on its
// type covers every possible file name (D-CPL5-01). A tool with one of these names that another
// package provides passes (D-RG4-01). A source that proves nothing, such as a
// `package.json` that cannot be read, a proof that fails, or a read of Pi's
// tools that throws, refuses the call, because a limit must not fail open.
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
// elision or the Windows separator changed meets its Claude Code name.
// A bare rule compares the part after the full plugin prefix. For a command
// missing from a complete table, it checks the Pi name after the last colon.
// Pi's own skills and typed starts never reach these calls.

import path from "node:path";

import { compileSearchGlob } from "../../bridges/hooks/if-field/glob.ts";
import {
  SUBAGENT_LAUNCH_TOOL_NAME,
  WORKFLOW_CONTROL_TOOL_NAME,
  WORKFLOW_TOOL_NAME,
} from "../../bridges/hooks/mcp-tool-view.ts";
import { toolPaths } from "../../bridges/hooks/tool-input.ts";
import {
  startsWorkflowChildren,
  SUBAGENT_TOOL_NAME,
  SUBAGENT_WORKFLOW_TOOL_NAME,
} from "../../domain/components/hooks/agent-call.ts";
import { startsNoSubagent } from "../../domain/components/hooks/subagent-tools.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { showHiddenCharacters } from "../../shared/hidden-characters.ts";
import { RUN_PLUGIN_COMMAND_TOOL } from "../command-invocation.ts";
import { projectScopeLoads } from "../scope-roots.ts";
import { skillReadPath, stagedSkillName } from "../skill-invocation.ts";

import { denied, SKILL_TOOL, WORKFLOW_TOOL } from "./limit-rules.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type {
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";
import type { PluginNames, PluginNamesCache } from "../skill-alias-state.ts";
import type { AgentLimit, PiTools, StartedName, ToolLimit } from "./limit-rules.ts";

const SKILL_BLOCKED = "Skill execution blocked by permission rules";
const SKILL_FILE = "SKILL.md";

// The exposures of a tool that the model can call while it is not active.
const CALLABLE_WHEN_INACTIVE: ReadonlySet<string> = new Set(["codemode", "deferred"]);

const REFINE_TOOL_NAME = "subagent_refine";

const REFINE_AGENT = "reviewer";

const SCHEDULE_TOOL_NAME = "subagent_schedule";

type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * How a call can start children, before the source proof: one child
 * (`child`), the children of a workflow script, a `tasks` run, or a chain,
 * each of which asks `subagent_launch` when the model can call it
 * (`workflow`), a child that no `subagent_launch` call precedes
 * (`unasked`), or none.
 */
export type AgentStart = "child" | "workflow" | "unasked" | "none";

/** How `event` can start children, before the source proof. */
export function agentStart(event: ToolCallEvent): AgentStart {
  if (event.toolName === SUBAGENT_LAUNCH_TOOL_NAME) {
    return "child";
  }

  if (
    event.toolName !== SUBAGENT_TOOL_NAME &&
    !event.toolName.startsWith(`${SUBAGENT_TOOL_NAME}_`)
  ) {
    return "none";
  }

  const input = event.input as Fields;
  if (event.toolName === SUBAGENT_TOOL_NAME) {
    return startsWorkflowChildren(input) ? "workflow" : "child";
  }

  if (startsNoSubagent(event.toolName, input)) {
    return "none";
  }

  return event.toolName === SUBAGENT_WORKFLOW_TOOL_NAME ? "workflow" : "unasked";
}

// The objects of `list`, or none when it is not a list.
function fieldsIn(list: unknown): readonly Fields[] {
  return Array.isArray(list) ? (list as unknown[]).filter(isFields) : [];
}

/** One place of a call where an agent can stand. */
export interface AgentEntry {
  /** The fields of the place, which are those of the call's input. */
  readonly fields: Record<string, unknown>;
  /** The `model` of the place, else the one of the call around it. */
  readonly model: unknown;
}

function entryOf(fields: Fields, around: unknown): AgentEntry {
  return { fields, model: fields.model ?? around };
}

/**
 * The places of a `subagent` or a `subagent_launch` call with `input` where an
 * agent can stand: the call itself, and each step of a `tasks` run or a chain
 * with the members of its `parallel` group, which can be a list or one template.
 */
export function agentEntries(input: Record<string, unknown>): readonly AgentEntry[] {
  const call = entryOf(input, undefined);
  const chain = isFields(input.options) ? input.options.chain : undefined;
  const steps = [...fieldsIn(input.tasks), ...fieldsIn(chain)].flatMap((fields) => {
    const step = entryOf(fields, call.model);
    const members = fieldsIn([fields.parallel].flat());
    return [step, ...members.map((member) => entryOf(member, step.model))];
  });
  return [call, ...steps];
}

/** The name of the agent in `entry` as pi-subagents reads it: trimmed, and only from a string. */
export function requestedAgent({ fields: { agent } }: AgentEntry): string | undefined {
  return typeof agent === "string" ? agent.trim() : undefined;
}

// The agents a call starts, as pi-subagents reads them. It starts no child for
// an `agent` that is no string. A refine starts pi-subagents' `reviewer` agent,
// whatever agent it refines.
function requestedAgents(event: ToolCallEvent): readonly string[] {
  if (event.toolName === REFINE_TOOL_NAME) {
    return [REFINE_AGENT];
  }

  return agentEntries(event.input).flatMap((entry) => requestedAgent(entry) ?? []);
}

// A schedule runs its workflow script later, with no tool call behind it, so
// no `subagent_launch` call asks before its children, and the agents that the
// script names cannot be read before it runs.
function createsSchedule(event: ToolCallEvent): boolean {
  return event.toolName === SCHEDULE_TOOL_NAME && (event.input as Fields).op === "create";
}

// The class of a thrown value for the debug log, which never shows its text.
function failureKind(err: unknown): string {
  return err instanceof Error ? err.name : typeof err;
}

// Whether the model can call the tool through which pi-subagents asks before
// each workflow child. pi-subagents asks only through a tool that the call
// can run, which Pi gives as each `codemode` or `deferred` tool and each
// active `direct` tool. A read that throws counts as no, so the limit holds.
function asksBeforeWorkflowChildren(pi: PiTools): boolean {
  try {
    const launch = pi.getAllTools().find((tool) => tool.name === SUBAGENT_LAUNCH_TOOL_NAME);
    return (
      launch !== undefined &&
      (CALLABLE_WHEN_INACTIVE.has(launch.exposure) ||
        (launch.exposure === "direct" && pi.getActiveTools().includes(SUBAGENT_LAUNCH_TOOL_NAME)))
    );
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

// Claude Code checks requested parameters before it applies the agent file's defaults.
function matchesAgentParameter(parameter: string, entries: readonly AgentEntry[]): boolean {
  if (parameter.startsWith("model:")) {
    const matches = compileSearchGlob(parameter.slice("model:".length));
    return entries.some(({ model }) => typeof model === "string" && matches(model.trim()));
  }

  return (
    parameter.startsWith("isolation:") &&
    compileSearchGlob(parameter.slice("isolation:".length))("worktree") &&
    entries.some(({ fields }) => fields.worktree === true)
  );
}

function parameterRefusal(
  limits: readonly AgentLimit[],
  event: ToolCallEvent,
): ToolCallEventResult | undefined {
  if (event.toolName !== SUBAGENT_TOOL_NAME && event.toolName !== SUBAGENT_LAUNCH_TOOL_NAME) {
    return undefined;
  }

  const entries = agentEntries(event.input);
  for (const { agentType } of limits) {
    if (agentType !== undefined && matchesAgentParameter(agentType, entries)) {
      return denied(`Agent with ${showHiddenCharacters(agentType)}`);
    }
  }

  return undefined;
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

  const requested = requestedAgents(event);
  const unread = createsSchedule(event);
  const typed = limits.find(
    (limit) =>
      limit.agentType !== undefined &&
      (unread || requested.some((name) => name === limit.agentType || limit.fileName?.test(name))),
  );
  return typed === undefined
    ? parameterRefusal(limits, event)
    : {
        block: true,
        reason: `Agent type '${showHiddenCharacters(String(typed.agentType))}' has been denied by permission rule '${showHiddenCharacters(typed.rule)}' from command.`,
      };
}

// The actions of pi-dynamic-workflows' `workflow_control` tool that run no
// workflow. Its `resume` action runs a paused run again.
const WORKFLOW_CONTROL_READS: ReadonlySet<string> = new Set(["list", "status", "pause", "stop"]);

// Whether `event` runs a workflow if its tool is pi-dynamic-workflows' own: a
// `workflow` call, or a `workflow_control` call with any other action.
function runsWorkflow(event: ToolCallEvent): boolean {
  if (event.toolName !== WORKFLOW_CONTROL_TOOL_NAME) {
    return event.toolName === WORKFLOW_TOOL_NAME;
  }

  const { action } = event.input as Fields;
  return typeof action !== "string" || !WORKFLOW_CONTROL_READS.has(action);
}

/**
 * D-RG5-04: whether a call runs a workflow of pi-dynamic-workflows: one of
 * its `workflow` tool, or one of its `workflow_control` tool that resumes a
 * run, whose source the view does not prove foreign. One whose source proves
 * nothing counts, because a limit must not fail open.
 */
export async function mayBeWorkflowTool(
  view: HookToolView,
  event: ToolCallEvent,
): Promise<boolean> {
  return runsWorkflow(event) && (await view.workflowToolProof(event.toolName)) !== "foreign";
}

/**
 * D-RG5-04: Claude Code's text for a call of pi-dynamic-workflows' `workflow`
 * tool under a `Workflow` limit. Claude Code refuses its own `Workflow` tool
 * with it. An `Agent` limit does not refuse the call, as in
 * Claude Code.
 */
export async function judgeWorkflowCall(
  view: HookToolView,
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
): Promise<ToolCallEventResult | undefined> {
  return limits.some((limit) => limit.kind === "workflow") && (await mayBeWorkflowTool(view, event))
    ? denied(WORKFLOW_TOOL)
    : undefined;
}

/**
 * D-RG4-01 / D-RG5-04: a tool whose source the view proves foreign passes.
 * One it proves pi-subagents' own, or proves nothing about, is refused, and
 * so is one whose proof rejects, because a limit must not fail open. The view
 * proves nothing when its read of Pi's tools throws. The hooks read an
 * unproved source as foreign.
 */
export async function mayBeAgentTool(view: HookToolView, toolName: string): Promise<boolean> {
  try {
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

  return (await mayBeAgentTool(view, event.toolName)) ? refusal : undefined;
}

// The Pi name of the plugin command a `run_plugin_command` call runs, read as
// the tool reads it, or `undefined` for a command that is not a string.
function commandCallName(event: ToolCallEvent): string | undefined {
  const { command } = event.input as { readonly command?: unknown };
  return typeof command === "string" ? command.trim().replace(/^\//, "") : undefined;
}

/** ISO-04: the name table, which holds a shared store once, as the user scope's. */
async function loadedNames(
  pluginNames: Pick<PluginNamesCache, "get">,
  cwd: string,
  ctx: Pick<ExtensionContext, "isProjectTrusted">,
): Promise<PluginNames> {
  return pluginNames.get(cwd, await projectScopeLoads(cwd, ctx.isProjectTrusted()));
}

/**
 * The name of a start that the table lacks while it could not read a scope, so
 * the name may be one that a limit names.
 */
const UNREAD_NAME = Symbol("unread name");

/** A call that starts a plugin skill or command, with the lookup of its Claude-form name. */
export interface SkillStart {
  readonly claudeName: () => Promise<StartedName | typeof UNREAD_NAME | undefined>;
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
      claudeName: async () => {
        if (piName === undefined) {
          return undefined;
        }

        const names = await loadedNames(pluginNames, ctx.cwd, ctx);
        return (
          names.commandClaudeNames.get(piName) ??
          (names.incomplete ? UNREAD_NAME : { name: piName })
        );
      },
    };
  }

  const { path: requested } = event.input as { readonly path?: unknown };
  if (event.toolName !== "read" || typeof requested !== "string") {
    return undefined;
  }

  const { cwd } = ctx;
  const homeFolder = home();
  const spellings = toolPaths(requested, cwd, homeFolder);
  if (!spellings.some((file) => path.basename(file) === SKILL_FILE)) {
    return undefined;
  }

  const commands = pi.getCommands();
  const file = skillReadPath({ commands, requested, cwd, home: homeFolder });
  const generatedName = stagedSkillName({ commands, file, cwd });
  return generatedName === undefined
    ? undefined
    : {
        claudeName: async () => {
          const names = await loadedNames(pluginNames, cwd, ctx);
          return names.skills.get(generatedName) ?? (names.incomplete ? UNREAD_NAME : undefined);
        },
      };
}

/**
 * Resolves to the refusal of a call that the Skill limits among `limits`
 * limit, or to `undefined` for a call they leave. The whole limit refuses
 * first, with its own text; a name limit refuses a start whose Claude-form
 * name it accepts, and a start whose name cannot be read (D-RG5-04).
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
  const limited =
    claudeName === UNREAD_NAME ||
    (claudeName !== undefined && skillLimits.some((limit) => limit.names?.(claudeName)));
  return limited ? { block: true, reason: SKILL_BLOCKED } : undefined;
}
