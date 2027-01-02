// bridges/hooks/if-field/index.ts
//
// Only a missing condition selects every call. An unreadable condition
// selects none. The same compiler reads deny rules, where an unreadable
// specifier limits the whole tool instead (D-RG5-04).
//
// CompileIfPredicateContext (D-61-03 substitute-cwd rule + projectRoot
// fallback): an alias of `ResolveHookIfContext`, the single
// declaration of the anchor triple, republished here under the bridge's
// own name (D-v1.0-01-11 puts that declaration in domain/). The path-glob
// compiler consumes a homedir + cwd + projectRoot triple to anchor
// `~`-prefixed patterns, relative globs (`src/**`), and absolute
// project-root patterns (`/docs/**`). Pi's `ExtensionContext`
// exposes only `cwd` today; callers pass `ctx.cwd` as the `projectRoot`
// fallback so a future Pi version exposing a separate `projectRoot`
// field can wire it without renaming the type. Upstream Claude's permission engine
// follows the same "Grep / LS default to cwd internally" rationale,
// so this fallback preserves byte-for-byte upstream truth-table
// fidelity until a richer Pi context surfaces.

import { TOOL_EVENTS, type BucketAEvent } from "../../../domain/components/hook-events.ts";
import { IF_PREFIX_TARGETS } from "../../../domain/components/hook-if-targets.ts";
import {
  CLAUDE_TO_PI_TOOL_NAMES,
  EQUIVALENT_TOOL_NAMES,
  type PiToolName,
} from "../../../domain/components/hook-tool-names.ts";
import {
  MCP_TOOL_PREFIX,
  toolLiteralNames,
} from "../../../domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  AGENT_MATCHER_NAMES,
  classifyAlternative,
} from "../../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../../shared/debug-log.ts";
import { errorMessage } from "../../../shared/errors.ts";
import { toolPaths } from "../tool-input.ts";

import { bashSubcommandFires, parseBashSubcommands, parseShellScripts } from "./bash.ts";
import { compileBashGlob, compilePathGlob, compileSearchGlob } from "./glob.ts";
import {
  compilePowerShellRule,
  parsePowerShellSubcommands,
  powerShellSubcommandFires,
} from "./powershell.ts";

import type { McpToolIdentity } from "../../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ResolveHookIfContext } from "../../../domain/components/hooks.ts";
import type { ExtensionContext } from "../../../platform/pi-api.ts";
import type { ParseResult } from "./bash.ts";
import type {
  CompiledBashGlob,
  CompiledPathGlob,
  CompiledPowerShellGlob,
  PathRuleMode,
} from "./glob.ts";

// ──────────────────────────────────────────────────────────────────────────
// IfPredicate discriminated union
// ──────────────────────────────────────────────────────────────────────────

/** A compiled hook condition or a specifier of a tool limit. */
export type IfPredicate =
  | { readonly kind: "match-all" }
  | { readonly kind: "tool-less-event" }
  | { readonly kind: "agent-call" }
  | { readonly kind: "no-call" }
  | {
      readonly kind: "bash";
      readonly piEvents: ReadonlySet<PiToolName>;
      readonly bashGlob: CompiledBashGlob;
    }
  | {
      readonly kind: "powershell";
      readonly piEvents: ReadonlySet<PiToolName>;
      readonly psGlob: CompiledPowerShellGlob;
    }
  | {
      readonly kind: "path-tool";
      readonly piEvents: ReadonlySet<PiToolName>;
      readonly pathGlob: CompiledPathGlob;
      readonly homedir: string;
    }
  | { readonly kind: "mcp-literal"; readonly toolName: string }
  | { readonly kind: "tool"; readonly name: string }
  | {
      readonly kind: "search";
      readonly piName: "grep" | "find";
      readonly matches: (pattern: string) => boolean;
    };

/** A missing hook condition or a limit that covers the whole tool. */
export const MATCH_ALL_IF: IfPredicate = { kind: "match-all" };

// D-CF5-23: the predicate of an `if` set on an event that has no tool.
const TOOL_LESS_EVENT_IF: IfPredicate = { kind: "tool-less-event" };

// Agent calls require proof of the tool source (D-RG4-01).
const AGENT_CALL_IF: IfPredicate = { kind: "agent-call" };
const NO_CALL_IF: IfPredicate = { kind: "no-call" };

// ──────────────────────────────────────────────────────────────────────────
// CompileIfPredicateContext (parse-time anchor triple)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Anchor context consumed by `compileIfPredicate` (parse-time entry in
 * `domain/components/hooks.ts`) and the underlying `compilePathGlob`.
 * Published as an alias of `ResolveHookIfContext`, which is the one
 * declaration of the triple: D-v1.0-01-11 allows a bridge to name a domain type
 * and forbids the reverse, so the domain side owns the shape and this
 * name stays exported for the bridge's own consumers.
 * The three fields drive `~`-prefix substitution (homedir),
 * cwd-anchored relative globs (cwd), and project-root-anchored
 * absolute patterns (projectRoot).
 *
 * D-61-03 substitute-cwd rule: when a Pi-side reader event
 * (`grep`/`find`/`ls`) carries no `input.path`, dispatch-time consult
 * substitutes `ctx.cwd` as the target path so that a `Read(./**)` limit
 * still matches the implicit cwd-rooted scope upstream documents.
 *
 * projectRoot fallback: Pi's `ExtensionContext` has no
 * `projectRoot` field; production call sites pass `ctx.cwd` for both
 * `cwd` and `projectRoot` until a richer Pi surface exists.
 */
export type CompileIfPredicateContext = ResolveHookIfContext;

// ──────────────────────────────────────────────────────────────────────────
// compileIfPredicate
// ──────────────────────────────────────────────────────────────────────────

/**
 * MATCH-03 permission-rule prefix shape:
 *   `<Prefix>(<inner>)`  e.g.  `Bash(git push *)` / `Read(src/**)`
 * The prefix is the text before the first `(` and the inner pattern is the
 * text between it and the closing `)`. Inner may be empty; the per-prefix
 * compile decides what an empty inner means. An empty path pattern matches
 * every path, so `Read()` holds for every call of the rule's tools
 * (D-CPL4-09).
 */
const IF_PREFIX_REGEX = /^[A-Za-z_]\w*\(.*\)$/;

const TOOL_EVENT_MEMBERS_FOR_IF = new Set<string>([...TOOL_EVENTS, "PreSkillShellCommand"]);

// A parameter condition never selects a hook. Only field names count here,
// so a search for a URL or a command with a colon remains a literal pattern.
const SHELL_FIELD = /^(?:command|timeout|description|run_in_background|dangerouslyDisableSandbox):/;
const INPUT_FIELDS = new Map([
  ["Bash", SHELL_FIELD],
  ["PowerShell", SHELL_FIELD],
  [
    "Grep",
    /^(?:pattern|path|glob|output_mode|-[ABCnio]|context|type|head_limit|offset|multiline):/,
  ],
  ["Glob", /^(?:pattern|path):/],
  ["Read", /^(?:file_path|offset|limit|pages):/],
  ["Edit", /^(?:file_path|old_string|new_string|replace_all):/],
  ["Write", /^(?:file_path|content):/],
]);

function unreadableRule(
  mode: PathRuleMode,
  log: (line: string) => void,
  reason: string,
): IfPredicate {
  if (mode === "deny") {
    log(`compileIfPredicate: ${reason}; falling open`);
    return MATCH_ALL_IF;
  }

  log(`compileIfPredicate: ${reason}; the hook never runs`);
  return NO_CALL_IF;
}

/** Compiles a hook condition or a deny rule without rejecting the plugin. */
export function compileIfPredicate(
  rawIf: string,
  claudeEvent: BucketAEvent,
  ctx: CompileIfPredicateContext,
  opts: { readonly log?: (line: string) => void; readonly mode?: PathRuleMode } = {},
): IfPredicate {
  const { log = hookDebugLog, mode = "if" } = opts;
  const trimmed = rawIf.trim();
  if (!TOOL_EVENT_MEMBERS_FOR_IF.has(claudeEvent)) {
    log(
      `compileIfPredicate: if value "${trimmed}" on non-tool event ${claudeEvent}; the hook never runs`,
    );
    return TOOL_LESS_EVENT_IF;
  }

  if (AGENT_MATCHER_NAMES.includes(trimmed)) {
    return AGENT_CALL_IF;
  }

  if (IF_PREFIX_REGEX.test(trimmed)) {
    // The regex's prefix class holds no `(` and its form ends in `)`, so the
    // first `(` opens the inner pattern and the last character closes it.
    const open = trimmed.indexOf("(");
    const prefix = trimmed.slice(0, open);
    const inner = trimmed.slice(open + 1, -1);
    if (mode === "if" && INPUT_FIELDS.get(prefix)?.test(inner) === true) {
      return NO_CALL_IF;
    }

    return compileIfPrefixForm(trimmed, prefix, inner, ctx, log, mode);
  }

  const literal = classifyAlternative(trimmed);
  if (literal.kind === "tool") {
    return literal.toolName.startsWith(MCP_TOOL_PREFIX)
      ? { kind: "mcp-literal", toolName: literal.toolName }
      : { kind: "tool", name: literal.toolName };
  }

  return unreadableRule(mode, log, `unrecognized if shape "${trimmed}"`);
}

function compileIfPrefixForm(
  raw: string,
  prefix: string,
  inner: string,
  ctx: CompileIfPredicateContext,
  log: (line: string) => void,
  mode: PathRuleMode,
): IfPredicate {
  if (mode === "if" && (prefix === "Grep" || prefix === "Glob")) {
    return {
      kind: "search",
      piName: CLAUDE_TO_PI_TOOL_NAMES[prefix],
      matches: compileSearchGlob(inner),
    };
  }

  if (prefix === "Bash") {
    return {
      kind: "bash",
      piEvents: IF_PREFIX_TARGETS.Bash.piEvents,
      bashGlob: compileBashGlob(inner),
    };
  }

  if (prefix === "PowerShell") {
    return {
      kind: "powershell",
      piEvents: IF_PREFIX_TARGETS.PowerShell.piEvents,
      psGlob: compilePowerShellRule(inner),
    };
  }

  if (AGENT_MATCHER_NAMES.includes(prefix)) {
    return inner === "*" ? AGENT_CALL_IF : NO_CALL_IF;
  }

  if (prefix === "Read" || prefix === "Edit" || prefix === "Write") {
    const target = IF_PREFIX_TARGETS[prefix];
    try {
      const pathGlob = compilePathGlob(inner, ctx, mode);
      const piEvents = mode === "deny" ? target.limitEvents : target.piEvents;
      return { kind: "path-tool", piEvents, pathGlob, homedir: ctx.homedir };
    } catch (err) {
      return unreadableRule(
        mode,
        log,
        `${prefix} path glob compile failed for "${raw}": ${errorMessage(err)}`,
      );
    }
  }

  return unreadableRule(mode, log, `unsupported prefix "${prefix}" in "${raw}"`);
}

// ──────────────────────────────────────────────────────────────────────────
// Dispatch-time consult (MATCH-03 / D-61-02 / D-61-03 / D-61-04)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Per-event input extractors. Read shape-fragile fields off the runtime
 * Pi event payload without throwing on malformed input. Each helper
 * returns string-or-undefined; the `ifFires` switch arms handle the
 * undefined arm explicitly per the D-61-02 fail-open contract and the
 * D-61-03 substitute-cwd rule.
 *
 * The narrow `(event as { ... }).input?.X` shape is deliberate: typing
 * against the full Pi `ToolCallEvent`/`ToolResultEvent` union would
 * require importing every per-event payload variant just to read one
 * field; the extractor's job is bounded to "pluck the field if present;
 * say undefined otherwise".
 */

function extractCommand(event: unknown): string | undefined {
  const cmd = (event as { input?: { command?: unknown } }).input?.command;
  return typeof cmd === "string" ? cmd : undefined;
}

function extractToolName(event: unknown): string {
  const name = (event as { toolName?: unknown }).toolName;
  return typeof name === "string" ? name : "";
}

function extractPath(event: unknown): string | undefined {
  const p = (event as { input?: { path?: unknown } }).input?.path;
  return typeof p === "string" ? p : undefined;
}

/**
 * The per-shell collaborators the shared command-arm body needs: the
 * predicate's own `piEvents` set, the shell name used in the fall-open
 * debug line, the subcommand parser, and the compiled-glob matcher with
 * its glob already bound.
 */
interface CommandArm {
  readonly piEvents: ReadonlySet<PiToolName>;
  readonly shell: string;
  parse(command: string): ParseResult;
  fires(subcommand: string, hasInterpolation: boolean): boolean;
}

/**
 * Shared dispatch body for the two command-bearing predicate arms.
 *
 * Guards `event.toolName` against the predicate's own `piEvents` set
 * BEFORE reading `input.command`: `Bash(...)` and `PowerShell(...)` both
 * read that one field, so without the guard a rule written for one shell
 * would fire on the other's events. Then extracts the command (absent ->
 * no match), parses it (unparseable -> `hookDebugLog` + fire, the
 * D-61-04 fail-open), and returns true on the first subcommand that
 * fires.
 */
function commandArmFires(arm: CommandArm, event: unknown): boolean {
  if (!arm.piEvents.has(extractToolName(event) as PiToolName)) {
    return false;
  }

  const command = extractCommand(event);
  if (command === undefined) {
    return false;
  }

  const parsed = arm.parse(command);
  if (!parsed.ok) {
    hookDebugLog(`ifFires: ${arm.shell} unparseable: ${parsed.reason}; firing`);
    return true;
  }

  return parsed.subcommands.some((subcommand) => arm.fires(subcommand, parsed.hasInterpolation));
}

/**
 * D-61-03 substitute-cwd helper: whether a path rule matches a file that
 * Pi's tool may open for the runtime path (`toolPaths`), with a relative path
 * read against `ctx.cwd` and `~` read as the home folder that the rule was
 * compiled with. No `fs.realpath` -- pure string comparison only (T-61-05:
 * symlink resolution at dispatch time would add I/O cost and surface
 * race conditions).
 */
function pathFires(
  predicate: Extract<IfPredicate, { readonly kind: "path-tool" }>,
  p: string,
  ctx: ExtensionContext,
): boolean {
  return toolPaths(p, ctx.cwd, predicate.homedir).some((file) =>
    predicate.pathGlob.testAbsolute(file),
  );
}

/**
 * The Bash command arm of `predicate`. With `limit`, the command is read as
 * a tool limit reads it (`parseBashSubcommands`), and a form fires only when
 * the rule matches it: an expansion that makes a hook run does not make a
 * limit refuse (D-RG5-04).
 */
function bashArm(
  predicate: Extract<IfPredicate, { readonly kind: "bash" }>,
  limit: boolean,
): CommandArm {
  const glob = predicate.bashGlob;
  return {
    piEvents: predicate.piEvents,
    shell: "Bash",
    parse: (command) => parseBashSubcommands(command, limit),
    fires: (subcommand, hasInterpolation) =>
      limit ? glob.test(subcommand) : bashSubcommandFires(glob, subcommand, hasInterpolation),
  };
}

/**
 * D-RG5-04: whether a command limit refuses the call. It tests a `Bash`
 * rule on each form of each command, also by the command's name without
 * its path, because Claude Code refuses `/bin/rm a` under `Bash(rm *)` and
 * runs a hook whose `if` is `Bash(rm *)` for no such call. A command whose
 * name cannot be read is judged as written, and text that cannot be read
 * refuses the call.
 */
export function commandLimitFires(
  predicate: IfPredicate,
  event: unknown,
  ctx: ExtensionContext,
): boolean {
  return predicate.kind === "bash"
    ? commandArmFires(bashArm(predicate, true), event)
    : ifFires(predicate, event, ctx, "PreToolUse");
}

/**
 * D-RG5-04: whether a `Bash` command limit refuses the call for a command
 * inside the script of a shell `-c` call that removes a file
 * (`parseShellScripts`). Claude Code refuses such a call with a text of its
 * own; a hook's `if` does not read the script.
 */
export function scriptLimitFires(predicate: IfPredicate, event: unknown): boolean {
  return (
    predicate.kind === "bash" &&
    commandArmFires({ ...bashArm(predicate, true), parse: parseShellScripts }, event)
  );
}

/** Checks the event using the same verified tool identity as the matcher. */
export function ifFires(
  predicate: IfPredicate,
  event: unknown,
  ctx: ExtensionContext,
  _claudeEvent: BucketAEvent,
  tool?: McpToolIdentity,
): boolean {
  switch (predicate.kind) {
    case "match-all":
      return true;

    case "tool-less-event":
    case "no-call":
      return false;

    case "agent-call":
      return tool?.agentCall === true;

    case "bash":
      return commandArmFires(bashArm(predicate, false), event);

    case "powershell":
      return commandArmFires(
        {
          piEvents: predicate.piEvents,
          shell: "PowerShell",
          parse: parsePowerShellSubcommands,
          fires: (subcommand, hasInterpolation) =>
            powerShellSubcommandFires(predicate.psGlob, subcommand, hasInterpolation),
        },
        event,
      );

    case "path-tool": {
      const toolName = extractToolName(event);
      if (!predicate.piEvents.has(toolName as PiToolName)) {
        return false;
      }

      const rawPath = extractPath(event) ?? ctx.cwd;
      return pathFires(predicate, rawPath, ctx);
    }

    case "mcp-literal":
      return toolLiteralNames(predicate.toolName, tool ?? eventTool(event));

    case "tool":
      return EQUIVALENT_TOOL_NAMES.has(predicate.name)
        ? tool?.equivalent === predicate.name
        : extractToolName(event) === predicate.name;

    case "search": {
      const pattern = (event as { input?: { pattern?: unknown } }).input?.pattern;
      return (
        extractToolName(event) === predicate.piName &&
        typeof pattern === "string" &&
        predicate.matches(pattern)
      );
    }
  }
}

// The event's own tool name with no built-in server, for a caller that names no tool.
function eventTool(event: unknown): McpToolIdentity {
  return { piName: extractToolName(event), builtinServer: undefined };
}
