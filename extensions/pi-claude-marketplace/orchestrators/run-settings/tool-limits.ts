// orchestrators/run-settings/tool-limits.ts
//
// FMRUN-02 / D-RG5-03: the judge of the tool limits that the skills and
// commands of a run set. A limited call is refused at the call, with Claude
// Code's text, and the tool stays offered to the model.
//
// D-RG5-04: a limit names a tool by Claude Code's name, case-sensitive. The
// Pi tool comes from `CLAUDE_TO_PI_TOOL_NAMES`, and an unknown name limits
// nothing. A rule with a specifier is read by the hooks' `if` compiler; a rule
// that it cannot read limits the whole tool, because a limit must not fail
// open.
//
// The late judge runs after the hooks bridge's PreToolUse handler, so it
// judges the input that the hooks left (D-RG5-03). A `Bash(<rule>)` or
// `PowerShell(<rule>)` limit refuses only the commands that match, so a hook
// that rewrites a call into a limited command, or allows it, does not pass
// the limit.
//
// D-RG4-01 / D-RG4-02: `Agent` and `Task`, bare or with `*`, limit every call
// of pi-subagents' own tool that starts one child, and `Agent(<type>)` limits
// the calls for that agent type. A tool named `subagent` from another source
// passes. A source proof that fails refuses the call, because a limit must not
// fail open.

import { homedir } from "node:os";

import { compileIfPredicate, ifFires, MATCH_ALL_IF } from "../../bridges/hooks/if-field/index.ts";
import {
  createHookToolView,
  SUBAGENT_LAUNCH_TOOL_NAME,
} from "../../bridges/hooks/mcp-tool-view.ts";
import { CLAUDE_TO_PI_TOOL_NAMES } from "../../domain/components/hook-tool-names.ts";
import {
  isAgentSubagentCall,
  SUBAGENT_TOOL_NAME,
} from "../../domain/components/hooks/agent-call.ts";
import { AGENT_MATCHER_NAMES } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { CompileIfPredicateContext, IfPredicate } from "../../bridges/hooks/if-field/index.ts";
import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type { PiToolName } from "../../domain/components/hook-tool-names.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";

/** The judge of one extension load. */
export interface ToolLimitJudge {
  /**
   * Resolves to the refusal of a call that `rules` limit, judged on the input
   * as the PreToolUse hooks left it, or to `undefined` for a call they leave.
   */
  readonly late: (
    event: ToolCallEvent,
    ctx: ExtensionContext,
    rules: readonly string[],
  ) => Promise<ToolCallEventResult | undefined>;
}

/** A rule that limits a whole built-in tool. */
interface WholeToolLimit {
  readonly kind: "tool";
  readonly claudeName: string;
  readonly piName: PiToolName;
}

/** A `Bash(<rule>)` or `PowerShell(<rule>)` limit: the commands that match. */
interface CommandLimit {
  readonly kind: "command";
  readonly claudeName: string;
  readonly piName: PiToolName;
  readonly predicate: IfPredicate;
}

/** An `Agent` or `Task` limit: every agent type, or the one it names. */
interface AgentLimit {
  readonly kind: "agent";
  readonly rule: string;
  readonly agentType: string | undefined;
}

type ToolLimit = WholeToolLimit | CommandLimit | AgentLimit;

const PI_TOOL_NAMES: ReadonlyMap<string, PiToolName> = new Map(
  Object.entries(CLAUDE_TO_PI_TOOL_NAMES),
);

/** The anchors of a specifier, from the session's directory, as the hooks read an `if`. */
function ifContext(ctx: ExtensionContext): CompileIfPredicateContext {
  return { homedir: homedir(), cwd: ctx.cwd, projectRoot: ctx.cwd };
}

// A specifier that is empty, `*`, or not closed limits every agent type.
function agentLimit(rule: string, open: number): AgentLimit {
  const inner = open > 0 && rule.endsWith(")") ? rule.slice(open + 1, -1) : "";
  return { kind: "agent", rule, agentType: inner === "" || inner === "*" ? undefined : inner };
}

// One rule as a limit, or `undefined` for a rule that limits nothing here.
function compileLimit(rule: string, ctx: () => CompileIfPredicateContext): ToolLimit | undefined {
  const open = rule.indexOf("(");
  const claudeName = open > 0 ? rule.slice(0, open) : rule;
  if (AGENT_MATCHER_NAMES.includes(claudeName)) {
    return agentLimit(rule, open);
  }

  const piName = PI_TOOL_NAMES.get(claudeName);
  if (piName === undefined) {
    return undefined;
  }

  const whole: WholeToolLimit = { kind: "tool", claudeName, piName };
  if (open <= 0) {
    return whole;
  }

  const predicate = compileIfPredicate(rule, "PreToolUse", ctx());
  if (predicate === MATCH_ALL_IF) {
    return whole;
  }

  return predicate.kind === "bash" || predicate.kind === "powershell"
    ? { kind: "command", claudeName, piName, predicate }
    : undefined;
}

function compileLimits(rules: readonly string[], ctx: ExtensionContext): ToolLimit[] {
  let anchors: CompileIfPredicateContext | undefined;
  const anchorsOf = (): CompileIfPredicateContext => {
    anchors ??= ifContext(ctx);
    return anchors;
  };

  return rules.flatMap((rule) => compileLimit(rule, anchorsOf) ?? []);
}

function denied(claudeName: string): ToolCallEventResult {
  return { block: true, reason: `Permission to use ${claudeName} has been denied.` };
}

// The command of a call that a command rule matched, as the call carries it.
function commandOf(event: ToolCallEvent): unknown {
  return (event.input as { readonly command?: unknown }).command;
}

function judgeToolCall(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): ToolCallEventResult | undefined {
  const toolLimits = limits.filter(
    (limit): limit is WholeToolLimit | CommandLimit =>
      limit.kind !== "agent" && limit.piName === event.toolName,
  );
  const whole = toolLimits.find((limit) => limit.kind === "tool");
  if (whole !== undefined) {
    return denied(whole.claudeName);
  }

  const command = toolLimits.find(
    (limit) => limit.kind === "command" && ifFires(limit.predicate, event, ctx, "PreToolUse"),
  );
  return command === undefined
    ? undefined
    : {
        block: true,
        reason: `Permission to use ${command.claudeName} with command ${String(commandOf(event))} has been denied.`,
      };
}

// A call of a tool named `subagent` that starts one child, or of
// `subagent_launch`, before the source proof.
function startsAgent(event: ToolCallEvent): boolean {
  return (
    event.toolName === SUBAGENT_LAUNCH_TOOL_NAME ||
    (event.toolName === SUBAGENT_TOOL_NAME && isAgentSubagentCall(event.input))
  );
}

function agentRefusal(
  limits: readonly AgentLimit[],
  event: ToolCallEvent,
): ToolCallEventResult | undefined {
  if (limits.some((limit) => limit.agentType === undefined)) {
    return denied("Agent");
  }

  const { agent } = event.input as { readonly agent?: unknown };
  const typed = limits.find((limit) => limit.agentType === agent);
  return typed === undefined
    ? undefined
    : {
        block: true,
        reason: `Agent type '${String(typed.agentType)}' has been denied by permission rule '${typed.rule}' from command.`,
      };
}

async function isProvenAgentTool(view: HookToolView, toolName: string): Promise<boolean> {
  try {
    return await view.agentTool(toolName);
  } catch (err) {
    const kind = err instanceof Error ? err.name : typeof err;
    hookDebugLog(`source proof of ${toolName} failed: ${kind}`, "run-settings");
    return true;
  }
}

async function judgeAgentCall(
  view: HookToolView,
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
): Promise<ToolCallEventResult | undefined> {
  const agentLimits = limits.filter((limit) => limit.kind === "agent");
  const refusal =
    agentLimits.length > 0 && startsAgent(event) ? agentRefusal(agentLimits, event) : undefined;
  if (refusal === undefined) {
    return undefined;
  }

  return (await isProvenAgentTool(view, event.toolName)) ? refusal : undefined;
}

/**
 * Creates the judge of one extension load. Creating it reads nothing from
 * `pi`; `view` proves a `subagent` tool's source at the call.
 */
export function createToolLimitJudge(
  pi: Pick<ExtensionAPI, "getAllTools" | "getCommands">,
  view: HookToolView = createHookToolView(pi),
): ToolLimitJudge {
  return {
    late: async (event, ctx, rules) => {
      const limits = compileLimits(rules, ctx);
      return judgeToolCall(limits, event, ctx) ?? (await judgeAgentCall(view, limits, event));
    },
  };
}
