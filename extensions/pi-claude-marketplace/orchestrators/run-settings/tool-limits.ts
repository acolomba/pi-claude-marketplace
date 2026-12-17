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

import { homedir } from "node:os";

import { compileIfPredicate, ifFires, MATCH_ALL_IF } from "../../bridges/hooks/if-field/index.ts";
import { CLAUDE_TO_PI_TOOL_NAMES } from "../../domain/components/hook-tool-names.ts";

import type { CompileIfPredicateContext, IfPredicate } from "../../bridges/hooks/if-field/index.ts";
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

type ToolLimit = WholeToolLimit | CommandLimit;

const PI_TOOL_NAMES: ReadonlyMap<string, PiToolName> = new Map(
  Object.entries(CLAUDE_TO_PI_TOOL_NAMES),
);

/** The anchors of a specifier, from the session's directory, as the hooks read an `if`. */
function ifContext(ctx: ExtensionContext): CompileIfPredicateContext {
  return { homedir: homedir(), cwd: ctx.cwd, projectRoot: ctx.cwd };
}

// One rule as a limit, or `undefined` for a rule that limits nothing here.
function compileLimit(rule: string, ctx: () => CompileIfPredicateContext): ToolLimit | undefined {
  const open = rule.indexOf("(");
  const claudeName = open > 0 ? rule.slice(0, open) : rule;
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

function judgeLateToolCall(
  event: ToolCallEvent,
  ctx: ExtensionContext,
  rules: readonly string[],
): ToolCallEventResult | undefined {
  const limits = compileLimits(rules, ctx).filter((limit) => limit.piName === event.toolName);
  const whole = limits.find((limit) => limit.kind === "tool");
  if (whole !== undefined) {
    return denied(whole.claudeName);
  }

  const command = limits.find(
    (limit) => limit.kind === "command" && ifFires(limit.predicate, event, ctx, "PreToolUse"),
  );
  return command === undefined
    ? undefined
    : {
        block: true,
        reason: `Permission to use ${command.claudeName} with command ${String(commandOf(event))} has been denied.`,
      };
}

/** Creates the judge of one extension load. Creating it reads nothing from `pi`. */
export function createToolLimitJudge(
  _pi: Pick<ExtensionAPI, "getAllTools" | "getCommands">,
): ToolLimitJudge {
  return {
    late: (event, ctx, rules) => Promise.resolve(judgeLateToolCall(event, ctx, rules)),
  };
}
