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
// judges the input that the hooks left (D-RG5-03).

import { homedir } from "node:os";

import { compileIfPredicate, MATCH_ALL_IF } from "../../bridges/hooks/if-field/index.ts";
import { CLAUDE_TO_PI_TOOL_NAMES } from "../../domain/components/hook-tool-names.ts";

import type { CompileIfPredicateContext } from "../../bridges/hooks/if-field/index.ts";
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

type ToolLimit = WholeToolLimit;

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

  return compileIfPredicate(rule, "PreToolUse", ctx()) === MATCH_ALL_IF ? whole : undefined;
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

function judgeLateToolCall(
  event: ToolCallEvent,
  ctx: ExtensionContext,
  rules: readonly string[],
): ToolCallEventResult | undefined {
  const whole = compileLimits(rules, ctx).find((limit) => limit.piName === event.toolName);
  return whole === undefined ? undefined : denied(whole.claudeName);
}

/** Creates the judge of one extension load. Creating it reads nothing from `pi`. */
export function createToolLimitJudge(
  _pi: Pick<ExtensionAPI, "getAllTools" | "getCommands">,
): ToolLimitJudge {
  return {
    late: (event, ctx, rules) => Promise.resolve(judgeLateToolCall(event, ctx, rules)),
  };
}
