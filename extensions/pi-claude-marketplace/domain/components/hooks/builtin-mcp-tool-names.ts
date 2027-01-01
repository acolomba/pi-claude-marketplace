// domain/components/hooks/builtin-mcp-tool-names.ts
//
// How a hook matcher or `if` field names a tool that Pi's built-in MCP serves
// (MHK-01). Claude Code names an MCP tool `mcp__<server>__<tool>` with `-`
// kept in both segments. Pi names it with its `createMcpToolName`
// (in `@earendil-works/pi-mcp`, `dist/naming.js`): every character of that text outside
// `[A-Za-z0-9_]` becomes `_`, and a name over 64 characters, or one that
// another tool already holds, keeps its first 55 characters, then `_` and the
// first 8 hex of the sha256 of `<server>\0<tool>`. Pi keeps the server's
// registered name as the tool's namespace alias, but not the tool's own name
// (D-MB-08), so only the server segment can be compared in Claude's form.
//
// The implementation profile supplies the adapter's fit rule. Its built-in
// computation takes a plugin and its server, so this module keeps Pi's rule
// for tools of a server that Pi's `mcp.json` configures.
//
// D-PO5-04: pi-mcp-adapter names the tools of a server that an extension
// registered in memory by the same rule: the server's namespace, `__`, and the
// tool, folded, cut, and hashed in the same way. The namespace is that of the
// server's own proxy tool, and the hash is that of the server's key. This
// extension registers such a server under the key that its entry in
// `mcp-adapter.json` would have, which is Claude Code's server name and one
// more `_`.

import { createHash } from "node:crypto";

import { adapterProxyName, fittedAdapterToolName } from "../../mcp-implementation.ts";

import {
  cutPatternMayName,
  isCutSpelling,
  nestedToolIsProxied,
  proxiedPatternNames,
  proxiedToolIs,
  proxiedToolName,
  separatorSpellings,
} from "./proxied-tool-names.ts";

import type { ProxiedTool } from "./proxied-tool-names.ts";

// Pi's `createMcpToolName`: the longest name, and the hex digits of the
// hash a cut or taken name ends with.
const PI_NAME_LIMIT = 64;
const PI_NAME_HASH_DIGITS = 8;
const PI_KEPT_NAME_LENGTH = PI_NAME_LIMIT - PI_NAME_HASH_DIGITS - 1;
const NAME_HASH_SUFFIX = new RegExp(`_[0-9a-f]{${PI_NAME_HASH_DIGITS}}$`);

// Without the `u` flag, `\W` is exactly Pi's `[^A-Za-z0-9_]`, applied to each
// UTF-16 code unit.
const PI_FOLDED_CHARACTER = /\W/g;

// The characters that Claude Code turns into `_` in an MCP tool's name.
const CLAUDE_FOLDED_CHARACTER = /[^\w-]/g;

// The same fold for a pattern over tool names, whose `*` stays.
const PATTERN_FOLDED_CHARACTER = /[^\w*]/g;

/** The text that starts every MCP tool name, in Claude Code and in Pi. */
export const MCP_TOOL_PREFIX = "mcp__";

/** The text between the server and the tool of an MCP tool name. */
export const SEGMENT_SEPARATOR = "__";

/**
 * The tool of a tool event, as hook matchers and `if` fields compare it
 * (D-P5-01, D-P5-05).
 */
export interface McpToolIdentity {
  /** The tool name Pi gives the event. */
  readonly piName: string;
  /**
   * The registered name of the server, with `-` kept, when Pi's built-in MCP
   * serves the tool; `undefined` for every other tool.
   */
  readonly builtinServer: string | undefined;
  /** The namespace Pi lists for a deferred tool of pi-mcp-adapter. */
  readonly adapterNamespace?: string;
  /**
   * D-PO5-04: the key under which this session registered the server of the
   * tool with pi-mcp-adapter in memory. A tool of a server from the adapter's
   * file has none.
   */
  readonly memoryServer?: string;
  /**
   * D-PO5-04: the tool of a memory server that a call of a proxy asks for.
   * `piName` is then the proxy's name, and the hooks compare and see this tool.
   */
  readonly proxied?: ProxiedTool;
  /** D-PG1-08: the full adapter name recovered for this tool. */
  readonly claudeName?: string;
  /**
   * D-PO5-04: Claude Code's name of the tool, when pi-mcp-adapter told the server and the
   * tool's own name and the name that Pi has shows another one. A hook runs for it
   * beside the name that Pi has.
   */
  readonly ownName?: string;
  /** D-PO5-04: the key of the server that pi-mcp-adapter told for the tool. */
  readonly reachedServer?: string;
  /**
   * D-RG4-01, D-RG4-02: set when the event is a call of pi-subagents' own
   * `subagent` tool that starts one child, which the hooks see as `Agent`.
   */
  readonly agentCall?: true;
  /** The equivalent Claude operation, after its source and arguments were checked. */
  readonly equivalent?: string;
}

/** D-PG1-08: the cut shape pi-mcp-adapter tests in its resolver. */
export function looksLikeCutAdapterToolName(name: string): boolean {
  return (
    name.length === PI_NAME_LIMIT && name.startsWith(MCP_TOOL_PREFIX) && NAME_HASH_SUFFIX.test(name)
  );
}

/** The name of pi-mcp-adapter's gateway to every server (D-CF5-12). */
export const MCP_PROXY_TOOL = "mcp";

// The adapter's `formatServerNamespace` for a namespace over 59 characters:
// `_mcpns__h_`, 32 characters of the server's name, `_`, and 16 hash digits.
// The proxy's name is then exactly 64 characters, so the adapter cuts the name
// of every tool of that server, and a cut name has a `_` among those digits.
const HASHED_NAMESPACE_PROXY = /^mcp___mcpns__h_\w{32}_[0-9a-f]{16}$/;

/**
 * D-CF5-12: the shape of a call pi-mcp-adapter's proxy makes in call mode:
 * the tool is `mcp` or a namespace proxy `mcp__<server>` (a name with no
 * further `__<tool>` part), the input names a `tool` as a string, and it sets
 * no `action`. The outer call fires no hooks. pi-mcp-adapter 7.0.1 hands the
 * call to Pi as a nested call of the real tool, which fires the hooks under
 * the real name, only when its deferred tool registry is live, the direct
 * tool is registered (or can be, because the tool surface is not frozen) and
 * active, and the adapter can check the arguments against the tool's schema
 * itself. Otherwise the adapter runs the tool inside the proxy, and the outer
 * call is the only call that Pi sees, so a tool limit judges the outer call
 * (D-RG5-03). A search, describe, or status call still fires hooks as the
 * proxy tool.
 *
 * MHK-02, D-P5-06: the shape counts only while the adapter is the active MCP
 * implementation (`HookToolView.proxyRuleApplies`). Pi's built-in MCP has no
 * proxy, and a tool name it cut inside the namespace has the same shape.
 * D-PG1-08: an adapter cut is a direct tool even when its input names a `tool`;
 * the adapter's proxy is `mcp`, and this extension registers direct tools.
 * Namespace proxies serve proxy-only servers; a long namespace has `_mcpns_`
 * and a 16-digit hash, so it cannot have the cut shape, and its proxy is known
 * by that hash although its name holds a `__`. A third-party proxy
 * namespace could coincide with a 64-character cut shape by chance; its outer
 * call would then run hooks alongside its nested call.
 *
 * D-PO5-04: `memoryServers` holds the keys that this session registered in
 * memory, and the own proxy of each one is a proxy whatever its key holds.
 * The hooks take a call of such a proxy that names a tool as a call of that
 * tool before they ask this question, and so a call of the gateway that can
 * reach one of these servers (`bridges/hooks/proxied-call.ts`).
 */
export function isMcpProxyCall(
  event: { readonly toolName: string; readonly input: object },
  memoryServers: ReadonlySet<string>,
): boolean {
  if (!isMcpProxyToolName(event.toolName, memoryServers)) {
    return false;
  }

  const { tool, action } = event.input as { readonly tool?: unknown; readonly action?: unknown };
  return typeof tool === "string" && action === undefined;
}

/**
 * D-CF5-12: whether `toolName` is the name of pi-mcp-adapter's `mcp` proxy or
 * of a namespace proxy `mcp__<server>`, whatever the call's input. The name
 * alone does not show a proxy whose server name holds `__`, so a server of
 * `memoryServers` is known by its key (D-PO5-04).
 */
export function isMcpProxyToolName(toolName: string, memoryServers: ReadonlySet<string>): boolean {
  return (
    memoryProxyKey(toolName, memoryServers) !== undefined ||
    (!looksLikeCutAdapterToolName(toolName) &&
      (toolName === MCP_PROXY_TOOL ||
        HASHED_NAMESPACE_PROXY.test(toolName) ||
        (toolName.startsWith(MCP_TOOL_PREFIX) &&
          !toolName.slice(MCP_TOOL_PREFIX.length).includes(SEGMENT_SEPARATOR))))
  );
}

/** D-PO5-04: the key of `memoryServers` whose own proxy tool is `toolName`. */
export function memoryProxyKey(
  toolName: string,
  memoryServers: ReadonlySet<string>,
): string | undefined {
  return toolName.startsWith(MCP_TOOL_PREFIX)
    ? [...memoryServers].find((key) => adapterProxyName(key) === toolName)
    : undefined;
}

/**
 * D-PO5-04: the tool that a call of a memory server's own proxy asks for. The
 * proxy reads only `tool` and `args`, so no other member of the input makes the
 * call a different one. There is none for another tool, or for a call that
 * names no tool, which the adapter refuses.
 */
export function proxiedToolOf(
  event: { readonly toolName: string; readonly input: object },
  memoryServers: ReadonlySet<string>,
): ProxiedTool | undefined {
  const serverKey = memoryProxyKey(event.toolName, memoryServers);
  if (serverKey === undefined) {
    return undefined;
  }

  const { tool: spelling } = event.input as { readonly tool?: unknown };
  return typeof spelling === "string" && spelling !== "" ? { serverKey, spelling } : undefined;
}

/** D-PO5-04: the identity of a call that asks a proxy for `proxied`. */
export function proxiedIdentity(piName: string, proxied: ProxiedTool): McpToolIdentity {
  return { piName, builtinServer: undefined, memoryServer: proxied.serverKey, proxied };
}

/** A tool as pi-mcp-adapter names it when it is about to call the tool's server (D-PO5-04). */
export interface AdapterTool {
  /** The key of the server. */
  readonly server: string;
  /** The tool's own name, as the server gives it. */
  readonly tool: string;
  /** The name that the adapter shows of the tool, which a direct tool has in Pi. */
  readonly shownName?: string;
}

/**
 * D-PO5-04: Claude Code's name of the tool `tool`, by its own name, of the server that
 * Claude Code knows as `server`.
 */
export function claudeToolName(server: string, tool: string): string {
  return `${MCP_TOOL_PREFIX}${server}${SEGMENT_SEPARATOR}${tool}`.replaceAll(
    CLAUDE_FOLDED_CHARACTER,
    "_",
  );
}

/**
 * D-PO5-04: the identity of a call that reaches a tool whose Claude Code name is
 * `name` on the server with the key `reachedServer`. The name is known, so the hooks
 * compare it and no other.
 */
export function reachedToolIdentity(name: string, reachedServer: string): McpToolIdentity {
  return { piName: name, claudeName: name, builtinServer: undefined, reachedServer };
}

/**
 * D-PO5-04: whether `tool` is the tool that the proxy was asked for as
 * `proxied`, so that the hooks of the proxy's call were the hooks of this one. A
 * name that Pi cut inside the server's part shows no tool, and counts.
 */
export function isProxiedTool(tool: McpToolIdentity, proxied: ProxiedTool): boolean {
  if (tool.memoryServer !== proxied.serverKey) {
    return false;
  }

  const prefix = `${adapterProxyName(proxied.serverKey)}${SEGMENT_SEPARATOR}`;
  return (
    !tool.piName.startsWith(prefix) ||
    nestedToolIsProxied(proxied, tool.piName.slice(prefix.length))
  );
}

/**
 * D-PO5-04: whether the call of `tool` asks for the tool `reached`. The hash of a name
 * that Pi cut is compared, so unlike `mayReachTool`, no other tool counts.
 */
export function asksForReachedTool(tool: McpToolIdentity, reached: AdapterTool): boolean {
  const { server, tool: ownName, shownName } = reached;
  if (tool.memoryServer === undefined) {
    return tool.piName === shownName || deferredNames(server, ownName).includes(tool.piName);
  }

  return (
    tool.memoryServer === server &&
    (tool.proxied === undefined
      ? deferredNames(server, ownName).includes(tool.piName)
      : proxiedToolIs(tool.proxied, ownName))
  );
}

/**
 * D-PO5-04: whether a call that the hooks judged as one of `judged` can be the call
 * that reaches `reached`. A name with a hash shows only the start of the tool, because
 * the hash of a tool that reads a resource covers the resource's address too.
 */
export function mayReachTool(judged: McpToolIdentity, reached: AdapterTool): boolean {
  const { server, tool: ownName } = reached;
  if (judged.proxied !== undefined) {
    return judged.proxied.serverKey === server && proxiedToolIs(judged.proxied, ownName);
  }

  if (judged.memoryServer !== undefined) {
    return isProxiedTool(judged, { serverKey: server, spelling: ownName });
  }

  return (
    asksForReachedTool(judged, reached) ||
    (NAME_HASH_SUFFIX.test(judged.piName) &&
      judged.piName.replace(NAME_HASH_SUFFIX, "") ===
        foldedToolName(memoryServerNames(server), ownName).slice(0, PI_KEPT_NAME_LENGTH))
  );
}

/**
 * D-PG1-08: recover a tool's full name from verified result details or hook
 * literals. A literal must exceed the adapter's limit to identify a cut name.
 * The rule is that of a tool from the adapter's file, so a tool of a server in
 * memory stays as it is (D-PO5-04).
 */
export function recoverAdapterToolName(
  tool: McpToolIdentity,
  candidates: () => readonly string[],
  verifiedName?: string,
): McpToolIdentity {
  if (toolServerOf(tool) !== undefined || !looksLikeCutAdapterToolName(tool.piName)) {
    return tool;
  }

  if (verifiedName !== undefined && fittedAdapterToolName(verifiedName) === tool.piName) {
    return { ...tool, claudeName: verifiedName };
  }

  const claudeName = candidates().find(
    (candidate) =>
      candidate.length > PI_NAME_LIMIT && fittedAdapterToolName(candidate) === tool.piName,
  );
  return claudeName === undefined ? tool : { ...tool, claudeName };
}

/** A server whose tools have names that Pi or pi-mcp-adapter folded. */
interface FoldedServer {
  /** The server's name in Claude Code's names of its tools. */
  readonly claudeName: string;
  /** The server's part of the text that a tool name's hash covers. */
  readonly hashedName: string;
  /** The text that starts Pi's names of the server's tools, before the `__`. */
  readonly namespace: string;
}

// The names that Pi can have for the tool `tool` of the server with the key `key` when
// pi-mcp-adapter does not register the tool directly.
function deferredNames(key: string, tool: string): readonly string[] {
  return piToolNames(memoryServerNames(key), tool);
}

// D-PO5-04: a key is Claude Code's name of the server and one more `_`.
function memoryServerNames(key: string): FoldedServer {
  return { claudeName: key.slice(0, -1), hashedName: key, namespace: adapterProxyName(key) };
}

// The server of a tool whose name Pi or the adapter folded, or `undefined` for
// a tool that keeps its name from the adapter's file.
function toolServerOf({ builtinServer, memoryServer }: McpToolIdentity): FoldedServer | undefined {
  if (builtinServer !== undefined) {
    return {
      claudeName: builtinServer,
      hashedName: builtinServer,
      namespace: `${MCP_TOOL_PREFIX}${builtinServer}`.replaceAll(PI_FOLDED_CHARACTER, "_"),
    };
  }

  return memoryServer === undefined ? undefined : memoryServerNames(memoryServer);
}

function foldedToolName(
  { namespace }: FoldedServer,
  tool: string,
  foldedCharacter = PI_FOLDED_CHARACTER,
): string {
  return `${namespace}${SEGMENT_SEPARATOR}${tool.replaceAll(foldedCharacter, "_")}`;
}

// Every name Pi can give the tool `tool` of the server `server`: the
// folded name and its hashed form when the folded name fits, else only the
// hashed form. Which one Pi chose depends on the server's other tools.
function piToolNames(server: FoldedServer, tool: string): readonly string[] {
  const digest = createHash("sha256").update(`${server.hashedName}\0${tool}`).digest("hex");
  const folded = foldedToolName(server, tool);
  const hashed = [folded.slice(0, PI_KEPT_NAME_LENGTH), digest.slice(0, PI_NAME_HASH_DIGITS)].join(
    "_",
  );
  return folded.length > PI_NAME_LIMIT ? [hashed] : [folded, hashed];
}

// The `mcp__<server>__` text that starts Claude Code's names of the server's
// tools.
function claudeServerPrefix({ claudeName }: FoldedServer): string {
  return `${MCP_TOOL_PREFIX}${claudeName}${SEGMENT_SEPARATOR}`;
}

// The tool that `literal` names on `server`, or `undefined` for the name of a
// tool of another server.
function literalToolOf(literal: string, server: FoldedServer): string | undefined {
  const prefix = claudeServerPrefix(server);
  return literal.startsWith(prefix) ? literal.slice(prefix.length) : undefined;
}

/**
 * D-P5-04 / D-P5-05: whether the MCP literal `mcp__<S>__<T>` of a matcher or
 * an `if` field names `tool`. A tool of Pi's built-in MCP is named when `<S>`
 * is its server's registered name and Pi names `<T>` of that server as the
 * event's tool. So Claude's full name always fires, and a folded server
 * segment never does. The name with the tool segment folded fires only when
 * Pi did not end the tool's name with a hash. Pi adds the hash to a name over
 * 64 characters and to a name that another tool of the server already holds,
 * such as `a-b` beside `a_b`. Pi hashes the tool's original name, which a
 * folded `<T>` no longer spells. A tool pi-mcp-adapter shortened is also
 * named by the full name the adapter cut (D-PG1-08). The adapter leaves a
 * character such as `/` in the name of a tool of a server from its file, and
 * Claude Code's name with a `_` there names the tool too. A tool of a server in
 * memory follows the rule of Pi's built-in MCP, with the server's key in place
 * of the registered name (D-PO5-04). A call of a proxy tool is named by the tool
 * that it asks for, in each spelling the adapter accepts. When the adapter told the
 * tool's own name, Claude Code's name of the tool names it too.
 */
export function toolLiteralNames(literal: string, tool: McpToolIdentity): boolean {
  if (literal === tool.ownName) {
    return true;
  }

  const server = toolServerOf(tool);
  if (server === undefined) {
    return (
      literal === tool.piName ||
      literal === claudeFormToolName(tool) ||
      fittedAdapterToolName(literal) === tool.piName
    );
  }

  const named = literalToolOf(literal, server);
  if (named === undefined) {
    return false;
  }

  return tool.proxied === undefined
    ? piToolNames(server, named).includes(tool.piName)
    : proxiedToolIs(tool.proxied, named);
}

/**
 * D-PO5-04: the tools `proxied` of a proxy's call, with the tool's own name in the
 * place of a cut spelling when one of the hook literals `literals` names the tool. The
 * hash of the spelling proves the name and the server, so then only such a tool
 * stays. pi-mcp-adapter gives the own names of a memory server's tools to
 * nobody, so without such a literal a cut spelling stays.
 */
export function readProxiedTools(
  proxied: readonly ProxiedTool[],
  literals: () => readonly string[],
): readonly ProxiedTool[] {
  if (!proxied.some(isCutSpelling)) {
    return proxied;
  }

  const named = literals();
  const read = proxied.flatMap((asked) => {
    const { serverKey } = asked;
    const server = memoryServerNames(serverKey);
    const spelling = named
      .map((literal) => literalToolOf(literal, server))
      .find((tool) => tool !== undefined && proxiedToolIs(asked, tool));
    return spelling === undefined ? [] : [{ serverKey, spelling }];
  });
  return read.length > 0 ? read : proxied;
}

/**
 * D-PO5-04: whether the hook pattern `source` can name `tool`, a tool that a call
 * of a proxy spells with a cut name, so that its whole name is not known.
 */
export function cutNameFitsPattern(source: string, { proxied }: McpToolIdentity): boolean {
  return proxied !== undefined && isCutSpelling(proxied) && cutPatternMayName(proxied, source);
}

/**
 * Whether the hook pattern `source` leaves tools out with `(?!` or `(?<!` and writes no
 * `-` for a tool. Each `mcp__<server>__` is skipped, because a server's name can hold
 * a `-` too, and so is the `-` of a range such as `[a-z_]`.
 */
function leavesOutFoldedNames(source: string): boolean {
  const written = source
    .replaceAll(/mcp__[^|]*?__/g, "")
    .replaceAll(/\[[^[\]]*\]/g, (characters) => characters.replaceAll(/\w-\w/g, ""));
  return /\(\?<?!/.test(source) && !written.includes("-");
}

/**
 * The names of `tool` that the hook pattern `source` is tested against: the name that
 * the hooks see first. For a tool of Pi's built-in MCP or of a server in memory, a `_`
 * in the tool's part can stand for a `-`, so each name that the part can stand for
 * follows. When another tool has the same name and Pi adds a hash, the name without
 * the hash counts too. A cut name shows only the start of the tool. A call of a proxy
 * tool gives each name that its spelling can stand for (D-PO5-04).
 *
 * A pattern such as `(?!get_).*` leaves tools out by a `_`. A name with a `-` that nobody
 * wrote would make it run for `get_issue`, so such a pattern gets none. Every other
 * pattern gets them all: `delete[^_]repo` asks for a `-` without writing one.
 *
 * For a tool of a server from the adapter's file, the adapter's name follows when a
 * character such as `/` makes it differ from Claude Code's. When the adapter told the
 * tool's own name, Claude Code's name of the tool comes last.
 */
export function hookPatternNames(tool: McpToolIdentity, source: string): readonly string[] {
  const server = toolServerOf(tool);
  const seen = claudeFormToolName(tool);
  const own = tool.ownName === undefined ? [] : [tool.ownName];
  if (server === undefined) {
    return [...new Set([seen, tool.claudeName ?? tool.piName, ...own])];
  }

  const prefix = claudeServerPrefix(server);
  if (tool.proxied !== undefined) {
    const asked = proxiedToolName(tool.proxied);
    return proxiedPatternNames(tool.proxied)
      .filter((name) => name === asked || !name.includes("-") || !leavesOutFoldedNames(source))
      .map((name) => `${prefix}${name}`);
  }

  if (!seen.startsWith(prefix)) {
    return [seen, ...own];
  }

  const name = seen.slice(prefix.length);
  const unhashed = looksLikeCutAdapterToolName(tool.piName)
    ? name
    : name.replace(NAME_HASH_SUFFIX, "");
  const names = [name, unhashed];
  const spellings = leavesOutFoldedNames(source) ? names : names.flatMap(separatorSpellings);
  return [...new Set([...spellings.map((spelled) => `${prefix}${spelled}`), ...own])];
}

/**
 * D-PO5-04: whether `tool`, a tool of a server in memory whose name in Pi ends
 * with a hash, can be the tool that the MCP literal of a limit names. The
 * hash of a tool that reads a resource covers the resource's address too, so it
 * can never be compared. The part before the hash can, and a limit must hold
 * when that part is the limited tool's. A hook asks `toolLiteralNames` only,
 * because a hook must not run for another tool.
 */
export function cutNameMayBe(literal: string, tool: McpToolIdentity): boolean {
  if (tool.memoryServer === undefined || !NAME_HASH_SUFFIX.test(tool.piName)) {
    return false;
  }

  const server = memoryServerNames(tool.memoryServer);
  const named = literalToolOf(literal, server);
  return (
    named !== undefined &&
    tool.piName.replace(NAME_HASH_SUFFIX, "") ===
      foldedToolName(server, named).slice(0, PI_KEPT_NAME_LENGTH)
  );
}

/**
 * D-PO5-04: the names that take the tool `tool` from an agent when the server
 * with the key `key` runs in memory: every name that pi-mcp-adapter can give
 * the tool, and the server's own proxy, which reaches each tool of the server.
 *
 * The hash of a cut name can cover the address of a resource, so a pattern
 * stands for a name over the limit. `tool` can itself be a pattern, and no hash
 * is known for one. When the text before its `*` is longer than the part that a
 * cut name keeps, the pattern for a cut name stands beside it.
 *
 * The hash of a name that a second tool shares covers the server's own spelling
 * of the tool. A deny that writes `get_it` for the tool `get.it` does not name
 * that spelling, and a pattern wide enough for every hash would take other
 * tools away too, so such a tool stays.
 */
export function memoryToolExcludes(key: string, tool: string): readonly string[] {
  const server = memoryServerNames(key);
  const folded = foldedToolName(server, tool, PATTERN_FOLDED_CHARACTER);
  const cutNames = `${folded.slice(0, PI_KEPT_NAME_LENGTH)}_*`;
  const patternAt = folded.indexOf("*");
  if (patternAt !== -1) {
    const isCutBefore = patternAt > PI_KEPT_NAME_LENGTH;
    return [folded, ...(isCutBefore ? [cutNames] : []), server.namespace];
  }

  const names = folded.length > PI_NAME_LIMIT ? [cutNames] : piToolNames(server, tool);
  return [...names, server.namespace];
}

/**
 * D-P5-04 / D-P5-05: whether the server prefix `mcp__<S>__` of a matcher or an
 * `if` field names the server of `tool`. For a tool of Pi's built-in MCP, `<S>`
 * must be the server's registered name, and for one of a server in memory the
 * server's key without its last `_` (D-PO5-04). For an adapter cut, a
 * recovered full name is compared instead. Without one, a prefix longer than
 * the kept part cannot name the tool: a sibling server can share those
 * characters, and a hook running for the wrong server is worse than one that
 * does not run. When the adapter told the tool's own name, the prefix of Claude Code's
 * name of the tool names the server too.
 */
export function serverPrefixNames(prefix: string, tool: McpToolIdentity): boolean {
  const server = toolServerOf(tool);
  if (server !== undefined) {
    return prefix === claudeServerPrefix(server);
  }

  if (tool.ownName?.startsWith(prefix) === true) {
    return true;
  }

  if (tool.claudeName !== undefined) {
    return tool.claudeName.startsWith(prefix);
  }

  return (
    (!looksLikeCutAdapterToolName(tool.piName) || prefix.length <= PI_KEPT_NAME_LENGTH) &&
    tool.piName.startsWith(prefix)
  );
}

/**
 * D-P5-02, D-P5-03: the name every hook sees for `tool`. For a tool of Pi's
 * built-in MCP it is `mcp__<server>__<the rest of Pi's name>`, where the rest
 * follows the server segment as Pi folds it into each name of the server's
 * tools. The folded `mcp__<server>__` is Pi's namespace of the server plus
 * `__`. When Pi cut the name inside that segment, and for every other tool,
 * the hook sees Pi's name (D-P5-05). A tool of a server in memory gets its
 * name in the same way, and a hash at the end of it stays (D-PO5-04). A call
 * that asks a proxy for a tool of that server gets the tool's name as the call
 * spells it, with `-` kept. When
 * dispatch recovers the adapter's full name from a hook literal, every hook
 * sees that name (D-PG1-08). A character that Claude Code turns into `_`, such as
 * `/`, is one in every name that a hook sees.
 */
export function claudeFormToolName(tool: McpToolIdentity): string {
  const server = toolServerOf(tool);
  if (server === undefined) {
    const name = tool.claudeName ?? tool.piName;
    return name.startsWith(MCP_TOOL_PREFIX) ? name.replaceAll(CLAUDE_FOLDED_CHARACTER, "_") : name;
  }

  if (tool.proxied !== undefined) {
    return `${claudeServerPrefix(server)}${proxiedToolName(tool.proxied)}`;
  }

  const piPrefix = `${server.namespace}${SEGMENT_SEPARATOR}`;
  return tool.piName.startsWith(piPrefix)
    ? `${claudeServerPrefix(server)}${tool.piName.slice(piPrefix.length)}`
    : tool.piName;
}
