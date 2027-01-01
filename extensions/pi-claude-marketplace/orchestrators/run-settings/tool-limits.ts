// orchestrators/run-settings/tool-limits.ts
//
// FMRUN-02 / D-RG5-03: the judge of the tool limits that the skills and
// commands of a run set. A limited call is refused at the call, with Claude
// Code's text, and the tool stays offered to the model. `limit-rules.ts`
// reads the rules as limits, `mcp-limits.ts` judges the MCP limits, and
// `start-limits.ts` judges the `Agent` and `Skill` limits.
//
// The late judge runs after the hooks bridge's PreToolUse handler, so it
// judges the input that the hooks left (D-RG5-03). A `Bash(<rule>)` or
// `PowerShell(<rule>)` limit refuses only the commands that match, so a hook
// that rewrites a call into a limited command, or allows it, does not pass
// the limit. A `Bash` limit also refuses a shell `-c` call whose script
// removes a file and runs a command that it matches, with Claude Code's text
// for such a script (D-RG5-04).
//
// FMRUN-02 / D-RG5-03: an MCP limit is judged by the early judge, which runs
// before the hooks bridge, so no PreToolUse hook runs for a refused MCP call,
// as in Claude Code. The late judge judges it again on the input that the
// hooks left.
//
// D-RG17-06: `*` limits every tool. Each tool that a rule can name is refused
// where its own rule refuses it, and the late judge ends with a step for the
// tools that no rule names, such as the tools of another extension.
//
// D-RG5-03: a `Read(<path>)`, `Edit(<path>)`, or `Write(<path>)` limit is
// read by the compiler of the hooks' `if`, in the mode of a limit, so a `Read`
// limit refuses an edit and a write of its file too, each with a text of its
// own (D-CPL4-09). The early judge refuses a call whose own input it matches, before any PreToolUse
// hook. The late judge checks the input again because a hook can change
// the path or the target of a link.
//
// D-RG5-07: a pi-subagents background child judges the rules it inherited
// from the run that started it beside the rules of its own open record. The
// early judge refuses a tool that an inherited rule without a specifier names,
// and every tool under an inherited `*`, before any PreToolUse hook, with
// Claude Code's text for a tool that a child lacks, and judges inherited path
// and MCP rules as it judges the record's. The late judge judges the inherited
// rules with a specifier with the main session's texts, and the inherited MCP
// rules and whole `Skill` and `Agent` rules again with the child text, on the
// input that the hooks left. A hook cannot change a tool's name, so an
// inherited whole built-in tool and an inherited `*` need no second look. A
// child whose inherited value cannot be read refuses every call, because a
// limit must not fail open (D-RG5-04).

import { homedir } from "node:os";
import { isAbsolute, resolve, sep } from "node:path";

import { literalBashPaths } from "../../bridges/hooks/if-field/bash-paths.ts";
import { commandLimitFires, scriptLimitFires } from "../../bridges/hooks/if-field/index.ts";
import { createHookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import { toolPaths } from "../../bridges/hooks/tool-input.ts";
import { mapPiToClaudeToolName, type PiToolName } from "../../domain/components/hook-tool-names.ts";
import { showHiddenCharacters } from "../../shared/hidden-characters.ts";

import { createLimitCompiler, denied, hasSpecifier, WHOLE_AGENT_LIMIT } from "./limit-rules.ts";
import { createPathMatcher } from "./linked-paths.ts";
import { mcpRefusal, noSuchTool } from "./mcp-limits.ts";
import {
  agentStart,
  judgeAgentCall,
  judgeSkillCall,
  judgeWorkflowCall,
  mayBeAgentTool,
  mayBeWorkflowTool,
  skillStart,
  wholeAgentRefuses,
} from "./start-limits.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type {
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";
import type { PluginNamesCache } from "../skill-alias-state.ts";
import type { ChildLimits } from "./child-limits.ts";
import type { CommandLimit, PiTools, ToolLimit, WholeToolLimit } from "./limit-rules.ts";

/** The judge of one extension load. */
export interface ToolLimitJudge {
  /**
   * Resolves to the refusal of a call that `rules` or the inherited rules
   * limit, judged on the model's own input before the PreToolUse hooks run,
   * or to `undefined` for a call they leave. Rejects when the read of Pi's
   * tools throws.
   */
  readonly early: (
    event: ToolCallEvent,
    ctx: ExtensionContext,
    rules: readonly string[],
  ) => Promise<ToolCallEventResult | undefined>;
  /**
   * Resolves to the refusal of a call that `rules` limit, judged on the input
   * as the PreToolUse hooks left it, or to `undefined` for a call they leave.
   * While `agentLimitLost` holds, the rules could not reach a background
   * child, so every Agent call is refused as under a whole `Agent` rule.
   */
  readonly late: (
    event: ToolCallEvent,
    ctx: ExtensionContext,
    rules: readonly string[],
    agentLimitLost: boolean,
  ) => Promise<ToolCallEventResult | undefined>;
  /** Whether the load inherited one or more rules, or a value it cannot read. */
  readonly inheritsLimits: () => boolean;
}

const PATH_DENIED = "File is in a directory that is denied by your permission settings.";

// D-CPL4-09: how Claude Code's text for a `Read` rule names what the tool does.
const CHANGES: ReadonlyMap<string, string> = new Map([
  ["edit", "edited"],
  ["write", "written"],
]);

const SCRIPT_DENIED =
  "A permission rule denies a command inside this shell -c script, so Claude Code could not check it for dangerous removals. Approving runs the whole script, including that command.";

const INHERITED_UNREADABLE =
  "The inherited tool limits cannot be read, so every tool call is refused.";

// D-RG5-07: Claude Code's text for a tool that a child's inherited rules take
// away, with each hidden character of the name shown by its code point.
function disabledInChild(name: string): ToolCallEventResult {
  const shown = showHiddenCharacters(name);
  return {
    block: true,
    reason: `Error: No such tool available: ${shown}. ${shown} is disabled for this session, in subagents as well as here.`,
  };
}

// The command of a call that a command rule matched, as the call carries it.
function commandOf(event: ToolCallEvent): unknown {
  return (event.input as { readonly command?: unknown }).command;
}

// The limits of the built-in tool that `event` calls.
function builtinLimits(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
): (WholeToolLimit | CommandLimit)[] {
  return limits.filter(
    (limit): limit is WholeToolLimit | CommandLimit =>
      (limit.kind === "tool" || limit.kind === "command") && limit.piName === event.toolName,
  );
}

function wholeToolRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
): ToolCallEventResult | undefined {
  const whole = builtinLimits(limits, event).find((limit) => limit.kind === "tool");
  return whole === undefined ? undefined : denied(whole.claudeName);
}

// D-RG17-06: the refusal of a tool under `*` that no other limit refused.
function everyToolRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
): ToolCallEventResult | undefined {
  return limits.some((limit) => limit.kind === "every")
    ? denied(showHiddenCharacters(mapPiToClaudeToolName(event.toolName)))
    : undefined;
}

function commandRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): ToolCallEventResult | undefined {
  const command = builtinLimits(limits, event).find(
    (limit) => limit.kind === "command" && commandLimitFires(limit.predicate, event, ctx),
  );
  if (command !== undefined) {
    return {
      block: true,
      reason: `Permission to use ${command.claudeName} with command ${String(commandOf(event))} has been denied.`,
    };
  }

  return builtinLimits(limits, event).some(
    (limit) => limit.kind === "command" && scriptLimitFires(limit.predicate, event),
  )
    ? { block: true, reason: SCRIPT_DENIED }
    : undefined;
}

function pathDenialText(claudeName: string, toolName: string): string {
  const change = claudeName === "Read" ? CHANGES.get(toolName) : undefined;
  return change === undefined
    ? PATH_DENIED
    : `File is covered by a Read deny rule in your permission settings and cannot be ${change}.`;
}

type PathMatcher = ReturnType<typeof createPathMatcher>;

// Bash treats leading @ and file: as part of a literal file name. Only
// Pi's own file tools use the extra spellings that toolPaths supplies.
function bashMatchers(event: ToolCallEvent, ctx: ExtensionContext): Map<string, PathMatcher> {
  const matchers = new Map<string, PathMatcher>();
  const command = commandOf(event);
  if (typeof command !== "string") {
    return matchers;
  }

  const paths = literalBashPaths(command);
  if (paths.Read.length === 0 && paths.Edit.length === 0) {
    return matchers;
  }

  const cwd = ctx.cwd;
  for (const access of ["Read", "Edit"] as const) {
    // Bash follows a directory link before stepping through .., while
    // path.resolve folds the parent step before the filesystem sees it.
    const files = paths[access].flatMap((file) => {
      const written = isAbsolute(file) ? file : cwd + sep + file;
      const normalized = resolve(cwd, file);
      return written === normalized ? [written] : [written, normalized];
    });
    if (files.length > 0) {
      matchers.set(access, createPathMatcher(files, process.platform));
    }
  }

  return matchers;
}

function fileMatcher(event: ToolCallEvent, ctx: ExtensionContext, home: string): PathMatcher {
  const cwd = ctx.cwd;
  const { path } = event.input as { readonly path?: unknown };
  return createPathMatcher(
    toolPaths(typeof path === "string" ? path : cwd, cwd, home),
    process.platform,
  );
}

// Claude Code's text for the first path limit that the call matches.
async function pathDenial(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): Promise<string | undefined> {
  let matches: PathMatcher | undefined;
  let bash: Map<string, PathMatcher> | undefined;
  for (const limit of limits) {
    if (limit.kind !== "path" || limit.predicate.kind !== "path-tool") {
      continue;
    }

    const { piEvents, homedir, pathGlob } = limit.predicate;
    if (event.toolName === "bash" && (limit.claudeName === "Read" || limit.claudeName === "Edit")) {
      bash ??= bashMatchers(event, ctx);
      matches = bash.get(limit.claudeName);
    } else if (piEvents.has(event.toolName as PiToolName)) {
      matches ??= fileMatcher(event, ctx, homedir);
    } else {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- the first matching rule decides the refusal
    if (await matches?.(pathGlob)) {
      return pathDenialText(limit.claudeName, event.toolName);
    }
  }

  return undefined;
}

async function pathRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): Promise<ToolCallEventResult | undefined> {
  const reason = await pathDenial(limits, event, ctx);
  return reason === undefined ? undefined : { block: true, reason };
}

async function rewritePathRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): Promise<ToolCallEventResult | undefined> {
  const denial = await pathDenial(limits, event, ctx);
  return denial === undefined
    ? undefined
    : {
        block: true,
        reason: `PreToolUse hook for ${mapPiToClaudeToolName(event.toolName)} returned updatedInput that the tool refused: ${denial}\nThe tool input from the model was valid; the hook's rewrite of it was not.`,
      };
}

/**
 * Creates the judge of one extension load. Creating it reads nothing from
 * `pi` or `pluginNames`; `pluginNames` is the factory's one plugin name
 * table (D-PG6-19), `inherited` holds what a background child inherited from
 * the run that started it (D-RG5-07), `view` places an MCP tool and proves a
 * `subagent` tool's source at the call, and `home` anchors a read path that
 * starts with `~`. `memoryServers` is the live set of the keys that this
 * session registered with pi-mcp-adapter in memory, for the view that the judge
 * makes itself (D-PO5-04).
 *
 * The early judge refuses in this order: an unreadable inherited value, the
 * inherited rules without a specifier, with `*` first, the path limits, and the
 * MCP limits of the record. The late judge refuses in this order, so a call
 * that more than one rule refuses gets the text of the first: whole built-in
 * tools, the inherited whole Skill, Workflow, and Agent rules, the second pass
 * over the path and MCP limits on the input that the hooks left, then the
 * command rules, the Agent limits, the Workflow limits, the Skill limits, and
 * last the record's `*`.
 */
export function createToolLimitJudge(
  pi: PiTools,
  pluginNames: Pick<PluginNamesCache, "get">,
  inherited: ChildLimits,
  {
    memoryServers = new Set(),
    view = createHookToolView(pi, { memoryServers }),
    home = homedir,
  }: {
    readonly memoryServers?: ReadonlySet<string>;
    readonly view?: HookToolView;
    readonly home?: () => string;
  } = {},
): ToolLimitJudge {
  const inheritedRules = inherited.kind === "rules" ? inherited.rules : [];
  const compileLimits = createLimitCompiler(inheritedRules, home);

  // D-RG5-07: an inherited whole `Skill`, `Workflow`, or `Agent` rule, with
  // the child text. A PreToolUse hook can rewrite a call that starts nothing into one
  // that starts a skill or a child, so both judges ask this.
  async function inheritedStartRefusal(
    whole: readonly ToolLimit[],
    event: ToolCallEvent,
    ctx: ExtensionContext,
  ): Promise<ToolCallEventResult | undefined> {
    if (
      whole.some((limit) => limit.kind === "skill") &&
      skillStart(pi, pluginNames, home, event, ctx) !== undefined
    ) {
      return disabledInChild(event.toolName);
    }

    if (
      whole.some((limit) => limit.kind === "workflow") &&
      (await mayBeWorkflowTool(view, event))
    ) {
      return disabledInChild(event.toolName);
    }

    return whole.some((limit) => limit.kind === "agent") &&
      wholeAgentRefuses(pi, agentStart(event)) &&
      (await mayBeAgentTool(view, event.toolName))
      ? disabledInChild(event.toolName)
      : undefined;
  }

  // D-RG5-07: the inherited rules without a specifier, with the child text.
  async function inheritedWholeRefusal(
    whole: readonly ToolLimit[],
    event: ToolCallEvent,
    ctx: ExtensionContext,
  ): Promise<ToolCallEventResult | undefined> {
    return whole.some((limit) => limit.kind === "every") || builtinLimits(whole, event).length > 0
      ? disabledInChild(event.toolName)
      : (mcpRefusal(pi, view, whole, event, disabledInChild) ??
          (await inheritedStartRefusal(whole, event, ctx)));
  }

  return {
    early: async (event, ctx, rules) => {
      if (inherited.kind === "unreadable") {
        return { block: true, reason: INHERITED_UNREADABLE };
      }

      const { limits, inheritedLimits } = compileLimits(rules, ctx);
      return (
        (await inheritedWholeRefusal(
          inheritedLimits.filter((limit) => !hasSpecifier(limit)),
          event,
          ctx,
        )) ??
        (await pathRefusal([...limits, ...inheritedLimits], event, ctx)) ??
        mcpRefusal(pi, view, limits, event, noSuchTool)
      );
    },
    late: async (event, ctx, rules, agentLimitLost) => {
      const compiled = compileLimits(rules, ctx);
      const { inheritedLimits } = compiled;
      const limits = agentLimitLost ? [...compiled.limits, WHOLE_AGENT_LIMIT] : compiled.limits;
      const judged = [...limits, ...inheritedLimits.filter(hasSpecifier)];
      return (
        wholeToolRefusal(limits, event) ??
        (await inheritedStartRefusal(
          inheritedLimits.filter((limit) => !hasSpecifier(limit)),
          event,
          ctx,
        )) ??
        (await rewritePathRefusal(judged, event, ctx)) ??
        mcpRefusal(pi, view, inheritedLimits, event, disabledInChild) ??
        mcpRefusal(pi, view, limits, event, noSuchTool) ??
        commandRefusal(judged, event, ctx) ??
        (await judgeAgentCall(pi, view, judged, event)) ??
        (await judgeWorkflowCall(view, judged, event)) ??
        (await judgeSkillCall(pi, pluginNames, home, judged, event, ctx)) ??
        everyToolRefusal(limits, event)
      );
    },
    inheritsLimits: () => inherited.kind === "unreadable" || inheritedRules.length > 0,
  };
}
