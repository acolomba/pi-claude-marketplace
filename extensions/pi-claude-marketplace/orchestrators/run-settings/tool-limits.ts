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
// the calls for that agent type. pi-subagents starts each child of a
// workflow, a `tasks` run, or a `chain` through its workflow runner, which
// calls `subagent_launch` first when Pi has that tool, so that call is judged
// as one child. A whole limit therefore refuses such a run outright only when
// Pi lacks the tool, and refuses the actions that start a child with no such
// call: `resume` and the schedule actions that run or plan a run.
// `Agent(<type>)` refuses a `tasks` run or a `chain` that names the type in
// any step, a `parallel` group included. The agent is read as pi-subagents resolves
// it, trimmed, and a plugin agent also answers to the alias install gives its
// file, `pi-claude-marketplace-<plugin>-<agent>` (AG-1a), so a limit on its
// type refuses that name too. A tool named `subagent` that another package
// provides passes. A source that proves nothing, such as a `package.json`
// that cannot be read, a proof that fails, or a read of Pi's tools that
// throws, refuses the call, because a limit must not fail open.
//
// FMRUN-02 / D-RG5-03: an MCP limit, `mcp__<server>__<tool>` for one tool or
// `mcp__<server>` and `mcp__<server>__*` for a whole server, is judged by the
// early judge, which runs before the hooks bridge, so no PreToolUse hook runs
// for a refused MCP call, as in Claude Code. The late judge judges it again on
// the input that the hooks left. The text names the tool as the model called
// it. The judge reads Pi's tool list itself before it judges an MCP-shaped
// call, because the hooks' view answers a failed read as a tool Pi does not
// list: a read that throws rejects, so the handler refuses the call, while a
// direct call whose name Pi does not list passes, because Pi refuses it
// itself.
//
// D-RG5-03: pi-mcp-adapter's proxy accepts many spellings of one tool, so a
// call through it is refused unless the adapter's lookup cannot read it as a
// limited tool. A call whose `server`, or whose namespace proxy, is another
// server passes. With no server, the adapter first takes the tool's exact
// name, then a tool's own name, on any server, so a call that shows no server
// can reach every tool of a limited server, and a limit on a whole server
// refuses it. Under a limit on one tool, such a call passes when no spelling of
// it names that tool: an `mcp__` spelling with another server's prefix names
// only a tool with that own name, and every other spelling names the tool when
// it ends in the tool's name or is the adapter's cut form of it.
//
// D-RG5-03: a `Read(<path>)`, `Edit(<path>)`, or `Write(<path>)` limit is
// read as the hooks' `if` reads that rule, path anchors included. The early
// judge refuses a call whose own input it matches, before any PreToolUse
// hook. Pi stops at the first block, and between the two handlers only the
// hooks run, so a call that the late judge finds matched was matched by a
// hook's rewrite, and its text says so.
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
//
// D-RG5-07: a pi-subagents background child judges the rules it inherited
// from the run that started it beside the rules of its own open record. The
// early judge refuses a tool that an inherited rule without a specifier names,
// before any PreToolUse hook, with Claude Code's text for a tool that a child
// lacks, and judges inherited path and MCP rules as it judges the record's.
// The late judge judges the inherited rules with a specifier with the main
// session's texts, and the inherited MCP rules and whole `Skill` and `Agent`
// rules again with the child text, on the input that the hooks left. A hook
// cannot change a tool's name, so an inherited whole built-in tool needs no
// second look. A child whose inherited value cannot be read refuses every
// call, because a limit must not fail open (D-RG5-04).

import { homedir } from "node:os";
import path from "node:path";

import { compileIfPredicate, ifFires, MATCH_ALL_IF } from "../../bridges/hooks/if-field/index.ts";
import {
  createHookToolView,
  SUBAGENT_LAUNCH_TOOL_NAME,
} from "../../bridges/hooks/mcp-tool-view.ts";
import {
  CLAUDE_TO_PI_TOOL_NAMES,
  mapPiToClaudeToolName,
} from "../../domain/components/hook-tool-names.ts";
import {
  isAgentSubagentCall,
  startsWorkflowChildren,
  SUBAGENT_TOOL_NAME,
} from "../../domain/components/hooks/agent-call.ts";
import {
  isMcpProxyToolName,
  looksLikeCutAdapterToolName,
  MCP_TOOL_PREFIX,
  recoverAdapterToolName,
  serverPrefixNames,
  toolLiteralNames,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { AGENT_MATCHER_NAMES } from "../../domain/components/hooks/matcher.ts";
import { fittedAdapterToolName, joinedAdapterToolName } from "../../domain/mcp-implementation.ts";
import { generatedAgentName } from "../../domain/name.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { RUN_PLUGIN_COMMAND_TOOL } from "../command-invocation.ts";
import { skillReadPath, stagedSkillName } from "../skill-invocation.ts";

import type { CompileIfPredicateContext, IfPredicate } from "../../bridges/hooks/if-field/index.ts";
import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type { PiToolName } from "../../domain/components/hook-tool-names.ts";
import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";
import type { PluginNamesCache } from "../skill-alias-state.ts";
import type { ChildLimits } from "./child-limits.ts";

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

/** A rule that limits a whole built-in tool. */
interface WholeToolLimit {
  readonly kind: "tool";
  readonly claudeName: string;
  readonly piName: PiToolName;
}

/**
 * A `Bash(<rule>)` or `PowerShell(<rule>)` limit: the commands that match. The
 * `if` compiler gives every other built-in rule a path predicate or none.
 */
interface CommandLimit {
  readonly kind: "command";
  readonly claudeName: string;
  readonly piName: PiToolName;
  readonly predicate: IfPredicate;
}

/** A `Read(<path>)`, `Edit(<path>)`, or `Write(<path>)` limit: the paths that match. */
interface PathLimit {
  readonly kind: "path";
  readonly predicate: IfPredicate;
}

/**
 * An `Agent` or `Task` limit: every agent type, or the one it names, with the
 * names that pi-subagents starts that agent under.
 */
interface AgentLimit {
  readonly kind: "agent";
  readonly rule: string;
  readonly agentType: string | undefined;
  readonly names: readonly string[];
}

/**
 * An MCP limit in Claude Code's form: one tool when `tool` is set, else every
 * tool of the server.
 */
interface McpLimit {
  readonly kind: "mcp";
  readonly rule: string;
  readonly server: string;
  readonly tool: string | undefined;
}

/**
 * A `Skill` rule: the whole tool when `names` is undefined, else the plugin
 * skills and commands whose Claude-form name `names` accepts.
 */
interface SkillLimit {
  readonly kind: "skill";
  readonly names: ((claudeName: string) => boolean) | undefined;
}

type ToolLimit = WholeToolLimit | CommandLimit | PathLimit | AgentLimit | McpLimit | SkillLimit;

type PiTools = Pick<ExtensionAPI, "getAllTools" | "getCommands">;

const SEGMENT_SEPARATOR = "__";
const WHOLE_SERVER_SUFFIX = "__*";

const PATH_DENIED = "File is in a directory that is denied by your permission settings.";

const INHERITED_UNREADABLE =
  "The inherited tool limits cannot be read, so every tool call is refused.";

const SKILL_TOOL = "Skill";
const SKILL_BLOCKED = "Skill execution blocked by permission rules";
const SKILL_FILE = "SKILL.md";

// pi-mcp-adapter's `formatServerNamespace` starts a namespace it encodes or
// hashes with this marker, so such a namespace names no server we can read.
const ENCODED_NAMESPACE_MARKER = "_mcpns_";

// pi-mcp-adapter keeps the first 55 characters of a tool name it cuts.
const KEPT_CUT_NAME_LENGTH = 55;

// The characters that Claude Code turns into `_` in an MCP name. pi-mcp-adapter
// reads `-` and `.` as `_`, and a tool's own name may hold any of the others.
// Without the `u` flag, `\W` is exactly `[^A-Za-z0-9_]`.
const CANONICAL_NAME_CHARACTERS = /\W/g;

// The characters that pi-mcp-adapter's legacy prefix of a server keeps.
const LEGACY_KEY_CHARACTERS = /[^A-Za-z0-9]/g;

/**
 * The server a proxy call reaches: an adapter server key that `input.server`
 * names, the folded name of a namespace proxy's server, or one the call does
 * not show.
 */
type ProxyScope =
  | { readonly kind: "key"; readonly key: string }
  | { readonly kind: "namespace"; readonly namespace: string }
  | { readonly kind: "unknown" };

const PI_TOOL_NAMES: ReadonlyMap<string, PiToolName> = new Map(
  Object.entries(CLAUDE_TO_PI_TOOL_NAMES),
);

/** The anchors of a specifier, from the session's directory, as the hooks read an `if`. */
function ifContext(ctx: ExtensionContext): CompileIfPredicateContext {
  const { cwd } = ctx;
  return { homedir: homedir(), cwd, projectRoot: cwd };
}

// A specifier that is empty, `*`, or not closed limits every agent type.
// AG-1a: the alias of the file of the plugin agent of type `<plugin>:<agent>`,
// with its folders between the two, or none for a type no install generates.
function pluginAgentAlias(agentType: string): readonly string[] {
  const [plugin = "", ...rest] = agentType.split(":");
  const source = rest.pop();
  if (source === undefined) {
    return [];
  }

  try {
    return [generatedAgentName(plugin, source, rest)];
  } catch {
    return [];
  }
}

function agentLimit(rule: string, open: number): AgentLimit {
  const inner = open > 0 && rule.endsWith(")") ? rule.slice(open + 1, -1) : "";
  const agentType = inner === "" || inner === "*" ? undefined : inner;
  return {
    kind: "agent",
    rule,
    agentType,
    names: agentType === undefined ? [] : [agentType, ...pluginAgentAlias(agentType)],
  };
}

// The Claude-form names that the specifier of `Skill(<name>)` accepts.
function skillNameMatcher(inner: string): (claudeName: string) => boolean {
  const name = inner.endsWith(" *") ? inner.slice(0, -2) : inner;
  if (name.endsWith(":*")) {
    const prefix = name.slice(0, -2);
    return (claudeName) => claudeName.startsWith(prefix);
  }

  if (name.includes("*")) {
    return () => false;
  }

  return name.includes(":")
    ? (claudeName) => claudeName === name
    : (claudeName) => claudeName.slice(claudeName.indexOf(":") + 1) === name;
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

  const piName = PI_TOOL_NAMES.get(claudeName);
  if (piName === undefined) {
    return undefined;
  }

  const whole: WholeToolLimit = { kind: "tool", claudeName, piName };
  if (open <= 0) {
    return whole;
  }

  // The compiler's line holds the rule, which may carry a secret.
  const predicate = compileIfPredicate(rule, "PreToolUse", ctx(), () => {
    hookDebugLog(
      `a ${claudeName} limit that the specifier compiler cannot read limits every call`,
      "run-settings",
    );
  });
  if (predicate === MATCH_ALL_IF) {
    return whole;
  }

  return predicate.kind === "path-tool"
    ? { kind: "path", predicate }
    : { kind: "command", claudeName, piName, predicate };
}

// D-RG5-07: the limit that holds an open run's limits when they are too
// large for the variable, because a background child it starts would get none.
const WHOLE_AGENT_LIMIT = agentLimit("Agent", -1);

interface CompiledLimits {
  readonly limits: readonly ToolLimit[];
  readonly inheritedLimits: readonly ToolLimit[];
}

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
 * read of the session's directory. The compiler keeps the last rules it
 * compiled, so a record's rules compile again only when they change or a
 * specifier's anchors move.
 */
function createLimitCompiler(
  inherited: readonly string[],
): (rules: readonly string[], ctx: ExtensionContext) => CompiledLimits {
  let last: CompiledRules | undefined;
  return (rules, ctx) => {
    const key = JSON.stringify(rules);
    let anchors: CompileIfPredicateContext | undefined;
    const anchorsOf = (): CompileIfPredicateContext => {
      anchors ??= ifContext(ctx);
      return anchors;
    };

    if (
      last?.key === key &&
      (last.anchors === undefined || sameAnchors(last.anchors, anchorsOf()))
    ) {
      return last;
    }

    const compile = (list: readonly string[]): ToolLimit[] =>
      list.flatMap((rule) => compileLimit(rule, anchorsOf) ?? []);
    const limits = compile(rules);
    const inheritedLimits = compile(inherited);
    last = { key, anchors, limits, inheritedLimits };
    return last;
  };
}

function denied(claudeName: string): ToolCallEventResult {
  return { block: true, reason: `Permission to use ${claudeName} has been denied.` };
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

function commandRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): ToolCallEventResult | undefined {
  const command = builtinLimits(limits, event).find(
    (limit) => limit.kind === "command" && ifFires(limit.predicate, event, ctx, "PreToolUse"),
  );
  return command === undefined
    ? undefined
    : {
        block: true,
        reason: `Permission to use ${command.claudeName} with command ${String(commandOf(event))} has been denied.`,
      };
}

function pathMatched(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): boolean {
  return limits.some(
    (limit) => limit.kind === "path" && ifFires(limit.predicate, event, ctx, "PreToolUse"),
  );
}

function pathRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): ToolCallEventResult | undefined {
  return pathMatched(limits, event, ctx) ? { block: true, reason: PATH_DENIED } : undefined;
}

function rewritePathRefusal(
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  ctx: ExtensionContext,
): ToolCallEventResult | undefined {
  return pathMatched(limits, event, ctx)
    ? {
        block: true,
        reason: `PreToolUse hook for ${mapPiToClaudeToolName(event.toolName)} returned updatedInput that the tool refused: ${PATH_DENIED}\nThe tool input from the model was valid; the hook's rewrite of it was not.`,
      }
    : undefined;
}

/** The refusal of a limited MCP call, given the name the model called. */
type McpRefuse = (name: string) => ToolCallEventResult;

function noSuchTool(name: string): ToolCallEventResult {
  return { block: true, reason: `Error: No such tool available: ${name}` };
}

// D-RG5-07: Claude Code's text for a tool that a child's inherited rules take away.
function disabledInChild(name: string): ToolCallEventResult {
  return {
    block: true,
    reason: `Error: No such tool available: ${name}. ${name} is disabled for this session, in subagents as well as here.`,
  };
}

// Whether `limit` names `tool`, as a hook matcher's literal or server prefix
// names it (D-P5-04, D-PG1-08).
function mcpLimitNames(limit: McpLimit, tool: McpToolIdentity): boolean {
  return limit.tool === undefined
    ? serverPrefixNames(`${MCP_TOOL_PREFIX}${limit.server}${SEGMENT_SEPARATOR}`, tool)
    : toolLiteralNames(limit.rule, tool);
}

function canonical(name: string): string {
  return name.replaceAll(CANONICAL_NAME_CHARACTERS, "_");
}

// pi-mcp-adapter's legacy spelling of a server key: each character other than
// a letter or a digit as `_<hex>_`.
function legacyKey(key: string): string {
  return key.replaceAll(
    LEGACY_KEY_CHARACTERS,
    (character) => `_${character.charCodeAt(0).toString(16)}_`,
  );
}

/**
 * The call that pi-mcp-adapter's proxy makes for an input: none, a call it
 * cannot read, shown with its tool, or a call of `tool` in `scope`.
 */
type ProxyCall =
  | { readonly kind: "none" }
  | { readonly kind: "unreadable"; readonly shown: string }
  | { readonly kind: "call"; readonly tool: string; readonly scope: ProxyScope };

const NO_PROXY_CALL: ProxyCall = { kind: "none" };

// A namespace proxy reaches its own server and reads only `input.tool`; it
// calls nothing for a tool that is empty or not a string.
function namespaceProxyCall(toolName: string, tool: unknown): ProxyCall {
  if (typeof tool !== "string" || tool === "") {
    return NO_PROXY_CALL;
  }

  const namespace = toolName.slice(MCP_TOOL_PREFIX.length);
  return {
    kind: "call",
    tool,
    scope: namespace.startsWith(ENCODED_NAMESPACE_MARKER)
      ? { kind: "unknown" }
      : { kind: "namespace", namespace },
  };
}

// D-CF5-12: the `mcp` gateway calls a tool only for a set `tool` with no
// `action` and no `cancelTask`, and reads an empty `server` as no server. Pi
// coerces the model's own input to strings, so a tool or server that is not
// a string comes from a hook's rewrite, and the judge refuses it.
function proxyCall(toolName: string, input: object): ProxyCall {
  const { tool, server, action, cancelTask } = input as {
    readonly tool?: unknown;
    readonly server?: unknown;
    readonly action?: unknown;
    readonly cancelTask?: unknown;
  };
  if (toolName.startsWith(MCP_TOOL_PREFIX)) {
    return namespaceProxyCall(toolName, tool);
  }

  const shown = String(tool);
  if (action !== undefined || cancelTask !== undefined || !tool) {
    return NO_PROXY_CALL;
  }

  if (typeof tool !== "string" || (Boolean(server) && typeof server !== "string")) {
    return { kind: "unreadable", shown };
  }

  return {
    kind: "call",
    tool,
    scope:
      typeof server === "string" && server !== ""
        ? { kind: "key", key: server }
        : { kind: "unknown" },
  };
}

// Whether the scope is the server of `key`, or `undefined` when the call does
// not show its server.
function scopeIsServer(scope: ProxyScope, key: string): boolean | undefined {
  switch (scope.kind) {
    case "key":
      return scope.key === key;
    case "namespace":
      return scope.namespace === canonical(key);
    case "unknown":
      return undefined;
  }
}

// Whether `tool` is an `mcp__` spelling that pi-mcp-adapter cannot read as a
// prefixed name of `key`'s server: it starts with neither the server's prefix
// nor its legacy prefix, and it is not a cut name whose kept part could start
// one of them.
function namesOtherServer(tool: string, key: string): boolean {
  const name = canonical(tool);
  const kept = name.slice(0, KEPT_CUT_NAME_LENGTH);
  return (
    name.startsWith(MCP_TOOL_PREFIX) &&
    [canonical(key), legacyKey(key)].every((ownKey) => {
      const own = `${MCP_TOOL_PREFIX}${ownKey}`;
      return !name.startsWith(own) && !(looksLikeCutAdapterToolName(tool) && own.startsWith(kept));
    })
  );
}

// The adapter's cut forms of the limited tool's full names: each full name
// with the tool's `-` kept or read as `_`, and each cut with its `-` read as
// `_` after the cut.
function limitedToolCutNames(key: string, limited: string): string[] {
  const dashless = limited.replaceAll("-", "_");
  const full = [joinedAdapterToolName(key, limited), `${key}_${limited}`];
  const legacy = [joinedAdapterToolName(key, dashless), `${key}_${dashless}`];
  return [
    ...[...full, ...legacy].map(fittedAdapterToolName),
    ...full.map((name) => fittedAdapterToolName(name).replaceAll("-", "_")),
  ];
}

// Whether a spelling of `tool` names the limited tool: it ends in the tool's
// name, with every character outside letters, digits, and `_` read as `_`,
// or it is the adapter's cut form of the tool's full name.
function endsInLimitedTool(tool: string, key: string, limited: string): boolean {
  return (
    canonical(tool).endsWith(canonical(limited)) || limitedToolCutNames(key, limited).includes(tool)
  );
}

// Whether a proxy call of `tool` in `scope` cannot reach `limit`. With no
// server, the adapter reads a tool's own name before any prefix, so only a
// limit on one tool can let such a call pass.
function proxyPassesLimit(limit: McpLimit, scope: ProxyScope, tool: string): boolean {
  const key = `${limit.server}_`;
  if (scopeIsServer(scope, key) === false) {
    return true;
  }

  if (limit.tool === undefined) {
    return false;
  }

  return namesOtherServer(tool, key)
    ? canonical(tool) !== canonical(limit.tool)
    : !endsInLimitedTool(tool, key, limit.tool);
}

// A call through pi-mcp-adapter's proxy, named by its `input.tool`.
function proxyRefusal(
  limits: readonly McpLimit[],
  call: Exclude<ProxyCall, { readonly kind: "none" }>,
  refuse: McpRefuse,
): ToolCallEventResult | undefined {
  if (call.kind === "unreadable") {
    return refuse(call.shown);
  }

  return limits.every((limit) => proxyPassesLimit(limit, call.scope, call.tool))
    ? undefined
    : refuse(call.tool);
}

// A direct MCP call, placed by the hooks' view. A name that Pi does not list
// passes, because Pi refuses that call itself.
function directMcpRefusal(
  view: HookToolView,
  limits: readonly McpLimit[],
  listed: readonly { readonly name: string }[],
  toolName: string,
  refuse: McpRefuse,
): ToolCallEventResult | undefined {
  if (!toolName.startsWith(MCP_TOOL_PREFIX) || !listed.some((tool) => tool.name === toolName)) {
    return undefined;
  }

  const literals = limits.flatMap((limit) => (limit.tool === undefined ? [] : [limit.rule]));
  const tool = recoverAdapterToolName(view.identify(toolName), () => literals);
  return limits.some((limit) => mcpLimitNames(limit, tool)) ? refuse(toolName) : undefined;
}

// FMRUN-02: the MCP limits of a call. Pi's tool list is read only for an
// MCP-shaped call while an MCP limit is open, and a read that throws rejects.
function mcpRefusal(
  pi: PiTools,
  view: HookToolView,
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  refuse: McpRefuse,
): ToolCallEventResult | undefined {
  const mcpLimits = limits.filter((limit) => limit.kind === "mcp");
  const proxy = isMcpProxyToolName(event.toolName)
    ? proxyCall(event.toolName, event.input)
    : NO_PROXY_CALL;
  if (
    mcpLimits.length === 0 ||
    (proxy.kind === "none" && !event.toolName.startsWith(MCP_TOOL_PREFIX))
  ) {
    return undefined;
  }

  const listed = pi.getAllTools();
  return proxy.kind !== "none" && view.proxyRuleApplies()
    ? proxyRefusal(mcpLimits, proxy, refuse)
    : directMcpRefusal(view, mcpLimits, listed, event.toolName, refuse);
}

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
type AgentStart = "child" | "workflow" | "unasked" | "none";

function agentStart(event: ToolCallEvent): AgentStart {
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

// Whether a whole `Agent` limit refuses a call that `start` describes: one
// that starts a child, or the children of a workflow that no
// `subagent_launch` call will ask for.
function wholeAgentRefuses(pi: PiTools, start: AgentStart): boolean {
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

// D-RG4-01 / D-RG5-04: a tool whose source the view proves foreign passes.
// One it proves pi-subagents' own, or proves nothing about, is refused, and
// so is one whose proof rejects or whose read of Pi's tools throws, because
// a limit must not fail open. The hooks read an unproved source as foreign.
async function mayBeAgentTool(pi: PiTools, view: HookToolView, toolName: string): Promise<boolean> {
  try {
    pi.getAllTools();
    return (await view.agentToolProof(toolName)) !== "foreign";
  } catch (err) {
    hookDebugLog(`source proof of ${toolName} failed: ${failureKind(err)}`, "run-settings");
    return true;
  }
}

async function judgeAgentCall(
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
interface SkillStart {
  readonly claudeName: () => Promise<string | undefined>;
}

// D-RG5-05: a `run_plugin_command` call, or a read of a staged `SKILL.md`
// that Pi loaded. Pi's commands are read only for a file named `SKILL.md`,
// and the name table only when a rule needs the name.
function skillStart(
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

// The whole limit refuses first, with its own text; a name limit refuses a
// start whose Claude-form name it accepts.
async function judgeSkillCall(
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

// Whether a limit reads a specifier: a command or path rule, `Agent(<type>)`,
// or `Skill(<name>)`.
function hasSpecifier(limit: ToolLimit): boolean {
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
      return false;
  }
}

/**
 * Creates the judge of one extension load. Creating it reads nothing from
 * `pi` or `pluginNames`; `pluginNames` is the factory's one plugin name
 * table (D-PG6-19), `inherited` holds what a background child inherited from
 * the run that started it (D-RG5-07), `view` places an MCP tool and proves a
 * `subagent` tool's source at the call, and `home` anchors a read path that
 * starts with `~`.
 *
 * The early judge refuses in this order: an unreadable inherited value, the
 * inherited rules without a specifier, the path limits, and the MCP limits of
 * the record. The late judge refuses in this order, so a call that more than
 * one rule refuses gets the text of the first: whole built-in tools, the
 * inherited whole Skill and Agent rules, the second pass over the path and
 * MCP limits on the input that the hooks left,
 * then the command rules, the Agent limits, and the Skill limits.
 */
export function createToolLimitJudge(
  pi: Pick<ExtensionAPI, "getAllTools" | "getCommands">,
  pluginNames: Pick<PluginNamesCache, "get">,
  inherited: ChildLimits,
  {
    view = createHookToolView(pi),
    home = homedir,
  }: { readonly view?: HookToolView; readonly home?: () => string } = {},
): ToolLimitJudge {
  const inheritedRules = inherited.kind === "rules" ? inherited.rules : [];
  const compileLimits = createLimitCompiler(inheritedRules);

  // D-RG5-07: an inherited whole `Skill` or `Agent` rule, with the child
  // text. A PreToolUse hook can rewrite a call that starts nothing into one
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

    return whole.some((limit) => limit.kind === "agent") &&
      wholeAgentRefuses(pi, agentStart(event)) &&
      (await mayBeAgentTool(pi, view, event.toolName))
      ? disabledInChild(event.toolName)
      : undefined;
  }

  // D-RG5-07: the inherited rules without a specifier, with the child text.
  async function inheritedWholeRefusal(
    whole: readonly ToolLimit[],
    event: ToolCallEvent,
    ctx: ExtensionContext,
  ): Promise<ToolCallEventResult | undefined> {
    return builtinLimits(whole, event).length > 0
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
        pathRefusal([...limits, ...inheritedLimits], event, ctx) ??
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
        rewritePathRefusal(judged, event, ctx) ??
        mcpRefusal(pi, view, inheritedLimits, event, disabledInChild) ??
        mcpRefusal(pi, view, limits, event, noSuchTool) ??
        commandRefusal(judged, event, ctx) ??
        (await judgeAgentCall(pi, view, judged, event)) ??
        (await judgeSkillCall(pi, pluginNames, home, judged, event, ctx))
      );
    },
    inheritsLimits: () => inherited.kind === "unreadable" || inheritedRules.length > 0,
  };
}
