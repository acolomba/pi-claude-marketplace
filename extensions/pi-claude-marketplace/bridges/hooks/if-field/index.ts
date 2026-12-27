// bridges/hooks/if-field/index.ts
//
// MATCH-03 public surface for the `if`-field permission-rule matcher.
// Exports the `IfPredicate` discriminated union, the `MATCH_ALL_IF`
// fall-open sentinel, the parse-time compile (`compileIfPredicate`) and
// the dispatch-time consult (`ifFires`), and re-exports the glob +
// command-parser compile-time primitives from `./glob.ts`, `./bash.ts`,
// and `./powershell.ts`.
//
// D-61-02: every `if`-layer failure mode falls open to `MATCH_ALL_IF`
// (`{ kind: "match-all" }`). The sentinel exists so the dispatch path
// observes a uniformly-shaped predicate on every routing entry; absent
// or malformed `if` fields are normalized to `MATCH_ALL_IF` at parse
// time. The always-present-with-sentinel stance keeps the dispatch
// switch total without an `undefined` arm (NFR-7).
//
// D-CF5-23: an `if` set on an event that has no tool (SessionStart,
// SessionEnd, UserPromptSubmit, PreCompact, PostCompact, Stop,
// StopFailure, UserPromptExpansion) compiles to
// `{ kind: "tool-less-event" }`, which never fires, so the hook never runs,
// as in Claude Code. A blank `if` still compiles to `MATCH_ALL_IF`.
//
// D-RG4-01: on a tool event, a bare `Agent` or `Task` and `Agent(*)` or
// `Task(*)` compile to `{ kind: "agent-call" }`, which fires only for a call
// the source proof made an Agent call. `Agent(<x>)` or `Task(<x>)` with any
// other argument compiles to `{ kind: "no-call" }`, which never fires, as in
// Claude Code.
//
// NFR-7: the dispatch switch over `predicate.kind` lists every arm of the
// `IfPredicate` union and carries no default. Adding an arm without
// updating the switch red-fails `npm run typecheck` and
// `npm run lint`.
//
// Fail-open contract recap (D-61-02):
//   - Unknown rule prefix (`Cd(...)`, typos)                -> MATCH_ALL_IF
//   - Malformed permission-rule syntax (`Bash(`)            -> MATCH_ALL_IF
//   - Runtime shell command unparseable                     -> dispatch fires
//   - Missing path target on optional-path Pi tools         -> substitute cwd
// An `if` on a tool-less event does not fall open (D-CF5-23), and neither
// does an `if` that names `Agent` or `Task` (D-RG4-01).
//
// Plugins that work in upstream Claude Code install in Pi-Claude
// unchanged; the `if` field is documented as best-effort and never
// blocks installation.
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
  serverPrefixNames,
  toolLiteralNames,
} from "../../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { AGENT_MATCHER_NAMES } from "../../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../../shared/debug-log.ts";
import { errorMessage } from "../../../shared/errors.ts";
import { toolPaths } from "../tool-input.ts";

import { bashSubcommandFires, parseBashSubcommands, parseShellScripts } from "./bash.ts";
import { compileBashGlob, compilePathGlob } from "./glob.ts";
import {
  compilePowerShellRule,
  parsePowerShellSubcommands,
  powerShellSubcommandFires,
} from "./powershell.ts";

import type { PiToolName } from "../../../domain/components/hook-tool-names.ts";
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

/**
 * Discriminated union representing a parsed `if` field. Stored
 * on the `RoutingEntry` (always present after compile; fall-open sentinel
 * for absent or malformed `if` strings). The dispatch consult switches
 * on `predicate.kind`:
 *
 *   - `match-all`         -- fire unconditionally.
 *   - `tool-less-event`   -- never fire: the `if` is set on an event that
 *                            has no tool (D-CF5-23).
 *   - `agent-call`        -- fire only when `tool` is an Agent call
 *                            (D-RG4-01).
 *   - `no-call`           -- never fire: an `Agent` or `Task` rule with an
 *                            argument other than `*` (D-RG4-01).
 *   - `bash`              -- check whether `event.toolName` is in the
 *                            `piEvents` set, then consult
 *                            `bashGlob.test(subcmd)` against every parsed
 *                            subcommand of `event.input.command`.
 *   - `powershell`        -- the same two steps against `psGlob` and the
 *                            PowerShell subcommand parser (HKPS-01). The
 *                            `piEvents` guard on both command-bearing arms
 *                            is what keeps a `Bash(...)` rule from firing
 *                            on a `powershell` event and vice versa, since
 *                            both read `input.command`.
 *   - `path-tool`         -- check whether `event.toolName` is in the
 *                            `piEvents` set of the rule's user (a hook or a
 *                            limit, D-CPL4-09), then consult
 *                            `pathGlob.testAbsolute(event.input.path
 *                            ?? ctx.cwd)`.
 *   - `mcp-literal`       -- names `event.toolName`; for a tool pi-mcp-adapter
 *                            shortened, the full name the adapter cut also
 *                            names it (D-PG1-08). For a tool of Pi's
 *                            built-in MCP, the server segment
 *                            equals the registered server name and Pi's
 *                            name for the tool segment is the event's
 *                            (D-P5-04).
 *   - `mcp-server-prefix` -- compares the recovered full name when dispatch
 *                            has one (D-PG1-08), otherwise `event.toolName`;
 *                            `serverPrefix` includes the trailing
 *                            `"__"` (e.g. `"mcp__puppeteer__"`); for a tool
 *                            of Pi's built-in MCP, the prefix names the
 *                            registered server name (D-P5-04).
 */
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
  | { readonly kind: "mcp-server-prefix"; readonly serverPrefix: string };

// ──────────────────────────────────────────────────────────────────────────
// Fall-open sentinel
// ──────────────────────────────────────────────────────────────────────────

/**
 * D-61-02 fall-open sentinel. Returned by the parse-time compile path
 * whenever the `if` field is absent, structurally unparseable, or uses
 * an unsupported rule prefix. Dispatch reads this as "fire the hook
 * whenever the group `matcher` fires" -- equivalent to having no
 * `if` field at all in upstream Claude Code.
 */
export const MATCH_ALL_IF: IfPredicate = { kind: "match-all" };

// D-CF5-23: the predicate of an `if` set on an event that has no tool.
const TOOL_LESS_EVENT_IF: IfPredicate = { kind: "tool-less-event" };

// D-RG4-01: the predicates of an `if` that names `Agent` or `Task`.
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
// compileIfPredicate (D-61-02 / D-61-03 / D-61-04 fail-open + cross-tool)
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

/**
 * MCP segment shape: a single non-empty character class run. Anchored
 * + bounded so a single linear scan decides the question (no
 * backtracking).
 */
const IF_MCP_SEGMENT_REGEX = /^[A-Za-z0-9_-]+$/;

/**
 * Match an `mcp__<server>__<tool>` literal (`mcp__` prefix, two
 * non-empty `[A-Za-z0-9_-]+` segments separated by `__`). Split-based
 * to sidestep the regex backtracking that
 * `/^mcp__[A-Za-z0-9_-]+__[A-Za-z0-9_-]+$/` would have on inputs like
 * `mcp__aaaa` (super-linear in the input length per S5852).
 */
function matchMcpLiteral(raw: string): boolean {
  if (!raw.startsWith("mcp__")) {
    return false;
  }

  const body = raw.slice("mcp__".length);
  const sepIdx = body.lastIndexOf("__");
  if (sepIdx <= 0 || sepIdx >= body.length - 2) {
    return false;
  }

  return (
    IF_MCP_SEGMENT_REGEX.test(body.slice(0, sepIdx)) &&
    IF_MCP_SEGMENT_REGEX.test(body.slice(sepIdx + 2))
  );
}

/**
 * Match an MCP server-prefix form: either bare `mcp__<server>` (no
 * trailing segment) or explicit `mcp__<server>__*`. Returns the server
 * segment on success or undefined. Split-based for the same
 * backtracking-avoidance reason as `matchMcpLiteral`.
 */
function matchMcpServerPrefix(raw: string): string | undefined {
  if (!raw.startsWith("mcp__")) {
    return undefined;
  }

  const body = raw.slice("mcp__".length);
  const server = body.endsWith("__*") ? body.slice(0, -3) : body;
  if (server.length === 0 || !IF_MCP_SEGMENT_REGEX.test(server)) {
    return undefined;
  }

  return server;
}

const TOOL_EVENT_MEMBERS_FOR_IF = new Set<string>(TOOL_EVENTS);

/**
 * MATCH-03 parse-time entry. Pure and total: every failure path
 * collapses to MATCH_ALL_IF and writes a warning to `opts.log`, the debug
 * log unless the caller passes its own. The function NEVER throws past its
 * return type.
 *
 * Each compile path is guarded so a downstream compile throw (broken
 * glob, malformed command syntax) still falls open:
 *
 *   - empty after trim                       -> MATCH_ALL_IF
 *   - non-tool event (D-CF5-23)              -> tool-less-event predicate
 *   - bare `Agent` or `Task` (D-RG4-01)      -> agent-call predicate
 *   - `mcp__<server>__<tool>` literal         -> mcp-literal predicate
 *   - `mcp__<server>` or `mcp__<server>__*`   -> mcp-server-prefix
 *   - `<Prefix>(<inner>)` with known Prefix  -> bash / powershell /
 *                                               path-tool / agent-call /
 *                                               no-call
 *   - any miss (unknown prefix, malformed)   -> MATCH_ALL_IF
 *
 * The closed prefix set is exactly `Bash` / `PowerShell` / `Read` /
 * `Edit` / `Write` (D-61-03, HKPS-01), and `Agent` / `Task` (D-RG4-01);
 * `Grep` / `Glob` / `LS` / `MultiEdit` / `NotebookEdit` / `WebFetch` /
 * `Cd` / typos all fall open per D-61-02.
 *
 * `opts.mode` names the user of the rule and matters for a path rule only
 * (D-CPL4-09): it selects the rule's tools from `IF_PREFIX_TARGETS`, and
 * where `compilePathGlob` starts a pattern of the form `<name>/**`.
 */
export function compileIfPredicate(
  rawIf: string,
  claudeEvent: BucketAEvent,
  ctx: CompileIfPredicateContext,
  opts: { readonly log?: (line: string) => void; readonly mode?: PathRuleMode } = {},
): IfPredicate {
  const { log = hookDebugLog, mode = "if" } = opts;
  const trimmed = rawIf.trim();
  if (trimmed.length === 0) {
    log(`compileIfPredicate: empty if value on ${claudeEvent}; falling open`);
    return MATCH_ALL_IF;
  }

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
    return compileIfPrefixForm(
      trimmed,
      trimmed.slice(0, open),
      trimmed.slice(open + 1, -1),
      ctx,
      log,
      mode,
    );
  }

  if (matchMcpLiteral(trimmed)) {
    return { kind: "mcp-literal", toolName: trimmed };
  }

  const mcpServer = matchMcpServerPrefix(trimmed);
  if (mcpServer !== undefined) {
    return { kind: "mcp-server-prefix", serverPrefix: `mcp__${mcpServer}__` };
  }

  log(`compileIfPredicate: unrecognized if shape "${trimmed}"; falling open`);
  return MATCH_ALL_IF;
}

/**
 * Per-prefix compile dispatch. Only the Read/Edit/Write path-glob arm wraps
 * its compile, so a malformed path glob collapses to MATCH_ALL_IF
 * (D-61-02); the Bash and PowerShell compilers do not throw. Unknown prefixes (`Grep`, `Glob`, `LS`, `Cd`, ...) fall open
 * silently.
 */
function compileIfPrefixForm(
  raw: string,
  prefix: string,
  inner: string,
  ctx: CompileIfPredicateContext,
  log: (line: string) => void,
  mode: PathRuleMode,
): IfPredicate {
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
      log(
        `compileIfPredicate: ${prefix} path glob compile failed for "${raw}": ${errorMessage(err)}; falling open`,
      );
      return MATCH_ALL_IF;
    }
  }

  log(`compileIfPredicate: unsupported prefix "${prefix}" in "${raw}"; falling open`);
  return MATCH_ALL_IF;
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

/**
 * Returns `event.toolName` when it is a string, `""` otherwise.
 *
 * The empty-string coercion is fail-CLOSED by design: every downstream
 * check (`piEvents` membership for the `bash`, `powershell`, and
 * `path-tool` arms, literal equality for the `mcp-literal` arm,
 * `startsWith` for the `mcp-server-prefix` arm) rejects the empty string.
 * A malformed event payload missing `toolName` therefore matches no
 * predicate arm that reads a tool name, which is the desired safe
 * default.
 */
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

/**
 * MATCH-03 dispatch-time consult. Returns true iff the routing entry's
 * `if` field permits dispatch for the current event. Total switch over
 * `IfPredicate.kind` with no default arm (NFR-7).
 *
 * Per-arm contract:
 *
 *   - `match-all` -- always fires (fall-open sentinel).
 *   - `tool-less-event` -- never fires (D-CF5-23).
 *   - `bash` -- guard `event.toolName` against the predicate's `piEvents`
 *     set and return false on a miss; extract `event.input.command`; if
 *     absent return false (no command to match); parse subcommands; on
 *     parse failure `hookDebugLog` + return true (D-61-04 fail-open); on
 *     parse success match every subcommand against `bashGlob` and return
 *     true on the first hit (with `bashSubcommandFires` applying the
 *     specificity-override branch on `$()`/backticks/`$VAR`).
 *   - `powershell` -- the same sequence against `psGlob`, the PowerShell
 *     subcommand parser, and `powerShellSubcommandFires` (HKPS-01). Both
 *     command-bearing arms guard `toolName` first because both read
 *     `input.command`; without the guard a `Bash(...)` rule would fire on
 *     a `powershell` event.
 *   - `path-tool` -- guard `event.toolName` against the predicate's
 *     `piEvents` set (defensive; the matcher gate already filters by
 *     event kind, but the closed-set membership check keeps the path
 *     extractor's substitute-cwd semantic correctly anchored). If the
 *     event carries no `input.path` (Pi grep/find/ls optional-path
 *     tools), substitute `ctx.cwd` per D-61-03. Resolve relative inputs
 *     against `ctx.cwd` and call `pathGlob.testAbsolute`.
 *   - `mcp-literal` -- the literal names `tool`: exact equality on its Pi
 *     name, or, for a tool of Pi's built-in MCP, the comparison under the
 *     registered server name the matcher uses (D-P5-04). For a tool the
 *     adapter shortened, the full name it cut also names it (D-PG1-08).
 *   - `mcp-server-prefix` -- the prefix names `tool`'s server: a
 *     `startsWith` probe on its Pi name, or, for a tool of Pi's built-in
 *     MCP, equality with the registered server's prefix (D-P5-04). When
 *     dispatch recovered the adapter's full name, the prefix compares it
 *     instead (D-PG1-08).
 *
 * `tool` is the event's tool as the dispatch named it once for the event
 * (D-P5-01). Without it, the event's own tool name, with no built-in
 * server, is compared.
 *
 * `claudeEvent` is accepted for symmetry with `compileIfPredicate` (the
 * parse-time entry compiles an `if` on a non-tool event to the
 * `tool-less-event` predicate, so a non-tool entry reaching this consult
 * never fires, or carries `MATCH_ALL_IF` when it has no `if`). Reserved
 * for forward-compat against future per-event nuance.
 */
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

    case "mcp-server-prefix":
      return serverPrefixNames(predicate.serverPrefix, tool ?? eventTool(event));
  }
}

// The event's own tool name with no built-in server, for a caller that names no tool.
function eventTool(event: unknown): McpToolIdentity {
  return { piName: extractToolName(event), builtinServer: undefined };
}
