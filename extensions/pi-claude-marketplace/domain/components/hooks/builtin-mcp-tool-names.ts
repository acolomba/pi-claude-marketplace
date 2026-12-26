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

import { createHash } from "node:crypto";

import { fittedAdapterToolName } from "../../mcp-implementation.ts";

// Pi's `createMcpToolName`: the longest name, and the hex digits of the
// hash a cut or taken name ends with.
const PI_NAME_LIMIT = 64;
const PI_NAME_HASH_DIGITS = 8;
const PI_KEPT_NAME_LENGTH = PI_NAME_LIMIT - PI_NAME_HASH_DIGITS - 1;
const ADAPTER_HASH_SUFFIX = new RegExp(`_[0-9a-f]{${PI_NAME_HASH_DIGITS}}$`);

// Without the `u` flag, `\W` is exactly Pi's `[^A-Za-z0-9_]`, applied to each
// UTF-16 code unit.
const PI_FOLDED_CHARACTER = /\W/g;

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
  /** D-PG1-08: the full adapter name recovered for this tool. */
  readonly claudeName?: string;
  /**
   * D-RG4-01, D-RG4-02: set when the event is a call of pi-subagents' own
   * `subagent` tool that starts one child, which the hooks see as `Agent`.
   */
  readonly agentCall?: true;
}

/** D-PG1-08: the cut shape pi-mcp-adapter tests in its resolver. */
export function looksLikeCutAdapterToolName(name: string): boolean {
  return (
    name.length === PI_NAME_LIMIT &&
    name.startsWith(MCP_TOOL_PREFIX) &&
    ADAPTER_HASH_SUFFIX.test(name)
  );
}

// pi-mcp-adapter's proxy (D-CF5-12)
const MCP_PROXY_TOOL = "mcp";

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
 */
export function isMcpProxyCall(event: {
  readonly toolName: string;
  readonly input: object;
}): boolean {
  if (!isMcpProxyToolName(event.toolName)) {
    return false;
  }

  const { tool, action } = event.input as { readonly tool?: unknown; readonly action?: unknown };
  return typeof tool === "string" && action === undefined;
}

/**
 * D-CF5-12: whether `toolName` is the name of pi-mcp-adapter's `mcp` proxy or
 * of a namespace proxy `mcp__<server>`, whatever the call's input.
 */
export function isMcpProxyToolName(toolName: string): boolean {
  return (
    !looksLikeCutAdapterToolName(toolName) &&
    (toolName === MCP_PROXY_TOOL ||
      HASHED_NAMESPACE_PROXY.test(toolName) ||
      (toolName.startsWith(MCP_TOOL_PREFIX) &&
        !toolName.slice(MCP_TOOL_PREFIX.length).includes(SEGMENT_SEPARATOR)))
  );
}

/**
 * D-PG1-08: recover a tool's full name from verified result details or hook
 * literals. A literal must exceed the adapter's limit to identify a cut name.
 */
export function recoverAdapterToolName(
  tool: McpToolIdentity,
  candidates: () => readonly string[],
  verifiedName?: string,
): McpToolIdentity {
  if (tool.builtinServer !== undefined || !looksLikeCutAdapterToolName(tool.piName)) {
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

// Every name Pi can give the tool `tool` of the server `server`: the
// folded name and its hashed form when the folded name fits, else only the
// hashed form. Which one Pi chose depends on the server's other tools.
function piToolNames(server: string, tool: string): readonly string[] {
  const digest = createHash("sha256").update(`${server}\0${tool}`).digest("hex");
  const folded = `${MCP_TOOL_PREFIX}${server}${SEGMENT_SEPARATOR}${tool}`.replaceAll(
    PI_FOLDED_CHARACTER,
    "_",
  );
  const hashed = [
    folded.slice(0, PI_NAME_LIMIT - PI_NAME_HASH_DIGITS - 1),
    digest.slice(0, PI_NAME_HASH_DIGITS),
  ].join("_");
  return folded.length > PI_NAME_LIMIT ? [hashed] : [folded, hashed];
}

// The `mcp__<server>__` text that starts Claude Code's names of the server's
// tools.
function claudeServerPrefix(server: string): string {
  return `${MCP_TOOL_PREFIX}${server}${SEGMENT_SEPARATOR}`;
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
 * named by the full name the adapter cut (D-PG1-08).
 */
export function toolLiteralNames(literal: string, tool: McpToolIdentity): boolean {
  if (tool.builtinServer === undefined) {
    return literal === tool.piName || fittedAdapterToolName(literal) === tool.piName;
  }

  const prefix = claudeServerPrefix(tool.builtinServer);
  if (!literal.startsWith(prefix)) {
    return false;
  }

  return piToolNames(tool.builtinServer, literal.slice(prefix.length)).includes(tool.piName);
}

/**
 * D-P5-04 / D-P5-05: whether the server prefix `mcp__<S>__` of a matcher or an
 * `if` field names the server of `tool`. For a tool of Pi's built-in MCP, `<S>`
 * must be the server's registered name. For an adapter cut, a recovered full
 * name is compared instead. Without one, a prefix longer than the kept part
 * cannot name the tool: a sibling server can share those characters, and a
 * hook running for the wrong server is worse than one that does not run.
 */
export function serverPrefixNames(prefix: string, tool: McpToolIdentity): boolean {
  if (tool.builtinServer !== undefined) {
    return prefix === claudeServerPrefix(tool.builtinServer);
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
 * the hook sees Pi's name (D-P5-05). When dispatch recovers the adapter's
 * full name from a hook literal, every hook sees that name (D-PG1-08).
 */
export function claudeFormToolName(tool: McpToolIdentity): string {
  if (tool.builtinServer === undefined) {
    return tool.claudeName ?? tool.piName;
  }

  const claudePrefix = claudeServerPrefix(tool.builtinServer);
  const piPrefix = claudePrefix.replaceAll(PI_FOLDED_CHARACTER, "_");
  return tool.piName.startsWith(piPrefix)
    ? `${claudePrefix}${tool.piName.slice(piPrefix.length)}`
    : tool.piName;
}
