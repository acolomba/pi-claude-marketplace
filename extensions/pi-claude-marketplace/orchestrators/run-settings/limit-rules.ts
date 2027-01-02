// orchestrators/run-settings/limit-rules.ts
//
// D-RG5-04: the rules of a run's tool limits, read as limits. A rule names a
// tool by Claude Code's name, case-sensitive. The Pi tool comes from
// `CLAUDE_TO_PI_TOOL_NAMES`. A rule with a specifier is read by the hooks'
// `if` compiler; a rule that it cannot read limits the whole tool, because a
// limit must not fail open. A path rule is compiled in the mode of a limit, so
// it covers more tools than in an `if`, and `<name>/**` holds at any depth, as
// in a deny rule of Claude Code (D-CPL4-09).
//
// D-RG17-06: `*` limits every tool. It stands for the rule of each tool that
// has one, so a call gets the text of its own rule, and one more limit holds
// for the tools that no rule names. Any other unknown name limits nothing.
//
// `Agent` and `Task`, bare, with `*`, or with an empty or unclosed specifier,
// limit every agent type; `Agent(<type>)` limits that type, and a plugin
// agent's type also names the alias install gives its file (AG-1a). `Skill`
// with no name limits the whole tool, and `Skill(<name>)` the plugin skills
// and commands that `<name>` names. `Workflow`, with or without a specifier,
// limits pi-dynamic-workflows' `workflow` tool. `mcp__<server>__<tool>`
// limits one tool, `mcp__<server>` and `mcp__<server>__*` a whole server, and
// `mcp__*` the tools of every server.

import { homedir } from "node:os";

import { compileIfPredicate, MATCH_ALL_IF } from "../../bridges/hooks/if-field/index.ts";
import { CLAUDE_TO_PI_TOOL_NAMES } from "../../domain/components/hook-tool-names.ts";
import {
  MCP_TOOL_PREFIX,
  SEGMENT_SEPARATOR,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { AGENT_MATCHER_NAMES } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { escapeRegExp } from "../../shared/regexp.ts";

import type { CompileIfPredicateContext, IfPredicate } from "../../bridges/hooks/if-field/index.ts";
import type { PiToolName } from "../../domain/components/hook-tool-names.ts";
import type { ExtensionAPI, ExtensionContext, ToolCallEventResult } from "../../platform/pi-api.ts";

/** A rule that limits a whole built-in tool. */
export interface WholeToolLimit {
  readonly kind: "tool";
  readonly claudeName: string;
  readonly piName: PiToolName;
}

/**
 * A `Bash(<rule>)` or `PowerShell(<rule>)` limit: the commands that match. The
 * `if` compiler gives every other built-in rule a path predicate or none.
 */
export interface CommandLimit {
  readonly kind: "command";
  readonly claudeName: string;
  readonly piName: PiToolName;
  readonly predicate: IfPredicate;
}

/**
 * A `Read(<path>)`, `Edit(<path>)`, or `Write(<path>)` limit: the paths that
 * match, with the tool that the rule names.
 */
export interface PathLimit {
  readonly kind: "path";
  readonly claudeName: string;
  readonly predicate: IfPredicate;
}

/**
 * An `Agent` or `Task` limit: every agent type, or the one it names, with the
 * pattern for its possible file names (D-CPL5-01).
 */
export interface AgentLimit {
  readonly kind: "agent";
  readonly rule: string;
  readonly agentType: string | undefined;
  readonly fileName: RegExp | undefined;
}

/**
 * An MCP limit in Claude Code's form: one tool when `tool` is set, else every
 * tool of the server.
 */
export interface McpLimit {
  readonly kind: "mcp";
  readonly rule: string;
  readonly server: string;
  readonly tool: string | undefined;
}

/** The plugin prefix is unknown when only the Pi command name is available. */
export interface StartedName {
  readonly name: string;
  readonly prefix?: string | undefined;
}

/**
 * A `Skill` rule: the whole tool when `names` is undefined, else the plugin
 * skills and commands whose Claude-form name `names` accepts.
 */
export interface SkillLimit {
  readonly kind: "skill";
  readonly names: ((start: StartedName) => boolean) | undefined;
}

/** A `Workflow` rule: every call of pi-dynamic-workflows' `workflow` tool. */
export interface WorkflowLimit {
  readonly kind: "workflow";
}

/** D-RG17-06: the limit of `*` on the tools that no other rule names. */
export interface EveryToolLimit {
  readonly kind: "every";
}

/** One rule read as a limit on the tools of a run. */
export type ToolLimit =
  | WholeToolLimit
  | CommandLimit
  | PathLimit
  | AgentLimit
  | McpLimit
  | SkillLimit
  | WorkflowLimit
  | EveryToolLimit;

/** The reads of Pi's tools and commands that the judges make. */
export type PiTools = Pick<ExtensionAPI, "getActiveTools" | "getAllTools" | "getCommands">;

/** The limits of a record's rules and of the rules a child inherited. */
export interface CompiledLimits {
  readonly limits: readonly ToolLimit[];
  readonly inheritedLimits: readonly ToolLimit[];
}

const WHOLE_SERVER_SUFFIX = "__*";

/** Claude Code's name of its Skill tool. */
export const SKILL_TOOL = "Skill";

/** Claude Code's name of its Workflow tool. */
export const WORKFLOW_TOOL = "Workflow";

const PI_TOOL_NAMES: ReadonlyMap<string, PiToolName> = new Map(
  Object.entries(CLAUDE_TO_PI_TOOL_NAMES),
);

const EVERY_TOOL_RULE = "*";

const RULES_OF_EVERY_TOOL: readonly string[] = [
  ...PI_TOOL_NAMES.keys(),
  "Agent",
  SKILL_TOOL,
  WORKFLOW_TOOL,
  `${MCP_TOOL_PREFIX}*`,
];

/** D-RG17-06: `rules` with each `*` replaced by the rules that it stands for. */
export function namedRules(rules: readonly string[]): string[] {
  return rules.flatMap((rule) => (rule === EVERY_TOOL_RULE ? RULES_OF_EVERY_TOOL : [rule]));
}

/** Claude Code's text for a call of a tool that a limit names. */
export function denied(claudeName: string): ToolCallEventResult {
  return { block: true, reason: `Permission to use ${claudeName} has been denied.` };
}

/** The anchors of a specifier, from the session's directory, as the hooks read an `if`. */
function ifContext(cwd: string, home: string): CompileIfPredicateContext {
  return { homedir: home, cwd, projectRoot: cwd };
}

// D-CPL5-01: A colon inside the plugin, folder or agent name stays in
// the file name. A colon between those parts becomes a hyphen.
function agentFileName(agentType: string): RegExp | undefined {
  if (!agentType.slice(1, -1).includes(":") || /[/\\]/u.test(agentType)) {
    return undefined;
  }

  const pattern = agentType.split(":").map(escapeRegExp).join("[:-]");
  return new RegExp(`^pi-claude-marketplace-${pattern}$`, "u");
}

// A specifier that is empty, `*`, or not closed limits every agent type.
function agentLimit(rule: string, open: number): AgentLimit {
  const inner = open > 0 && rule.endsWith(")") ? rule.slice(open + 1, -1) : "";
  const agentType = inner === "" || inner === "*" ? undefined : inner;
  return {
    kind: "agent",
    rule,
    agentType,
    fileName: agentType === undefined ? undefined : agentFileName(agentType),
  };
}

// The Claude-form names that the specifier of `Skill(<name>)` accepts.
function skillNameMatcher(inner: string): (start: StartedName) => boolean {
  const name = inner.endsWith(" *") ? inner.slice(0, -2) : inner;
  if (name.endsWith(":*")) {
    const prefix = name.slice(0, -2);
    return (start) => start.name.startsWith(prefix);
  }

  if (name.includes("*")) {
    return () => false;
  }

  return name.includes(":")
    ? (start) => start.name === name
    : ({ name: full, prefix }) =>
        full.slice((prefix?.length ?? full.lastIndexOf(":")) + 1) === name;
}

// A specifier that is empty, `*`, or not closed limits the whole tool.
function skillLimit(rule: string, open: number): SkillLimit {
  const inner = open > 0 && rule.endsWith(")") ? rule.slice(open + 1, -1) : "";
  return {
    kind: "skill",
    names: inner === "" || inner === "*" ? undefined : skillNameMatcher(inner),
  };
}

// `mcp__<server>__<tool>` limits one tool; `mcp__<server>` and
// `mcp__<server>__*` limit the whole server.
function mcpLimit(rule: string): McpLimit {
  const rest = rule.slice(MCP_TOOL_PREFIX.length);
  const named = rest.endsWith(WHOLE_SERVER_SUFFIX)
    ? rest.slice(0, -WHOLE_SERVER_SUFFIX.length)
    : rest;
  const split = named.indexOf(SEGMENT_SEPARATOR);
  return split < 0
    ? { kind: "mcp", rule, server: named, tool: undefined }
    : {
        kind: "mcp",
        rule,
        server: named.slice(0, split),
        tool: named.slice(split + SEGMENT_SEPARATOR.length),
      };
}

// One rule as a limit, or `undefined` for a rule that limits nothing here.
function compileLimit(rule: string, ctx: () => CompileIfPredicateContext): ToolLimit | undefined {
  if (rule.startsWith(MCP_TOOL_PREFIX)) {
    return mcpLimit(rule);
  }

  const open = rule.indexOf("(");
  const claudeName = open > 0 ? rule.slice(0, open) : rule;
  if (AGENT_MATCHER_NAMES.includes(claudeName)) {
    return agentLimit(rule, open);
  }

  if (claudeName === SKILL_TOOL) {
    return skillLimit(rule, open);
  }

  // A specifier that Claude Code might read for `Workflow` is not known
  // here, so the rule limits the whole tool: a limit must not fail open.
  if (claudeName === WORKFLOW_TOOL) {
    return { kind: "workflow" };
  }

  const piName = PI_TOOL_NAMES.get(claudeName);
  if (piName === undefined) {
    return undefined;
  }

  const whole: WholeToolLimit = { kind: "tool", claudeName, piName };
  if (open <= 0) {
    return whole;
  }

  // The compiler's line holds the rule, which may carry a secret.
  function log(): void {
    hookDebugLog(
      `a ${claudeName} limit that the specifier compiler cannot read limits every call`,
      "run-settings",
    );
  }

  const predicate = compileIfPredicate(rule, "PreToolUse", ctx(), { log, mode: "deny" });
  if (predicate === MATCH_ALL_IF) {
    return whole;
  }

  return predicate.kind === "path-tool"
    ? { kind: "path", claudeName, predicate }
    : { kind: "command", claudeName, piName, predicate };
}

/**
 * D-RG5-07: the limit that holds an open run's limits when they are too
 * large for the variable, because a background child it starts would get none.
 */
export const WHOLE_AGENT_LIMIT = agentLimit("Agent", -1);

interface CompiledRules extends CompiledLimits {
  readonly key: string;
  readonly anchors: CompileIfPredicateContext | undefined;
}

function sameAnchors(left: CompileIfPredicateContext, right: CompileIfPredicateContext): boolean {
  return (
    left.cwd === right.cwd &&
    left.homedir === right.homedir &&
    left.projectRoot === right.projectRoot
  );
}

/**
 * The limits of a record's rules and of the inherited ones, anchored with one
 * read of the session's directory and of `home`. The compiler keeps the last
 * rules it compiled, so a record's rules compile again only when they change
 * or a specifier's anchors move. A foreground child supplies `inheritedCwd`
 * so its parent's rules keep their anchors when the child works elsewhere.
 */
export function createLimitCompiler(
  inherited: readonly string[],
  home: () => string = homedir,
  inheritedCwd?: string,
): (rules: readonly string[], ctx: ExtensionContext) => CompiledLimits {
  let last: CompiledRules | undefined;
  return (rules, ctx) => {
    const key = JSON.stringify(rules);
    let anchors: CompileIfPredicateContext | undefined;
    const anchorsOf = (): CompileIfPredicateContext => {
      anchors ??= ifContext(ctx.cwd, home());
      return anchors;
    };

    if (
      last?.key === key &&
      (last.anchors === undefined || sameAnchors(last.anchors, anchorsOf()))
    ) {
      return last;
    }

    const compile = (list: readonly string[], context = anchorsOf): ToolLimit[] => [
      ...namedRules(list).flatMap((rule) => compileLimit(rule, context) ?? []),
      ...(list.includes(EVERY_TOOL_RULE) ? [{ kind: "every" } as const] : []),
    ];
    const limits = compile(rules);
    const inheritedLimits = compile(inherited, () =>
      inheritedCwd === undefined ? anchorsOf() : ifContext(inheritedCwd, anchorsOf().homedir),
    );
    last = { key, anchors, limits, inheritedLimits };
    return last;
  };
}

/**
 * Whether a limit reads a specifier: a command or path rule, `Agent(<type>)`,
 * or `Skill(<name>)`.
 */
export function hasSpecifier(limit: ToolLimit): boolean {
  switch (limit.kind) {
    case "command":
    case "path":
      return true;
    case "agent":
      return limit.agentType !== undefined;
    case "skill":
      return limit.names !== undefined;
    case "tool":
    case "mcp":
    case "workflow":
    case "every":
      return false;
  }
}
