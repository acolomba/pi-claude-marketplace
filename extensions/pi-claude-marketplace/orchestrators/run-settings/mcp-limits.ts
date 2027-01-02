// orchestrators/run-settings/mcp-limits.ts
//
// FMRUN-02 / D-RG5-03: the judge of a run's MCP limits, `mcp__<server>__<tool>`
// for one tool or `mcp__<server>` and `mcp__<server>__*` for a whole server.
// The text names the tool as the model called it. The judge reads Pi's tool
// list itself before it judges a call that an open limit can name, because the
// hooks' view answers a failed read as a tool Pi does not list: a read that
// throws rejects, so the handler refuses the call, while a direct call whose
// name Pi does not list passes, because Pi refuses it itself.
//
// D-RG17-06: `mcp__*` limits the tools of every server. A proxy call that
// shows another server passes no such limit. A tool that pi-mcp-adapter
// registers counts whatever its name is, because the adapter also gives a tool
// a name with no `mcp__`, so its source decides.
//
// D-RG5-03: pi-mcp-adapter's proxy accepts many spellings of one tool, so a
// call through it is refused unless the adapter's lookup cannot read it as a
// limited tool. A call whose `server`, or whose namespace proxy, is another
// server passes. With no server, the adapter first takes the tool's exact
// name, then a tool's own name, on any server, so a call that shows no server
// can reach every tool of a limited server, and a limit on a whole server
// refuses it. Under a limit on one tool, such a call passes when no spelling of
// it names that tool: an `mcp__` spelling with another server's prefix names
// only a tool with that own name. A known server key narrows the spellings
// to the adapter's aliases. An unknown one still needs the suffix check.
//
// D-PO5-04: a server that this session registered in memory gives its tools
// other names, which only the registered keys show. The hooks' view places a
// direct call on its key, the own proxy of a key names that key, and a limit
// whose server name holds `__` is read again for each key that it names.

import {
  cutNameMayBe,
  isMcpProxyToolName,
  looksLikeCutAdapterToolName,
  MCP_PROXY_TOOL,
  MCP_TOOL_PREFIX,
  memoryProxyKey,
  recoverAdapterToolName,
  SEGMENT_SEPARATOR,
  serverPrefixNames,
  toolLiteralNames,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { adapterProxyName, fittedAdapterToolName } from "../../domain/mcp-implementation.ts";
import { softDepStatus } from "../../platform/pi-api.ts";
import { showHiddenCharacters } from "../../shared/hidden-characters.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ToolCallEvent, ToolCallEventResult } from "../../platform/pi-api.ts";
import type { McpLimit, PiTools, ToolLimit } from "./limit-rules.ts";

type ListedTool = ReturnType<PiTools["getAllTools"]>[number];

/** The refusal of a limited MCP call, given the name the model called. */
export type McpRefuse = (name: string) => ToolCallEventResult;

// pi-mcp-adapter's `formatServerNamespace` starts a namespace it encodes or
// hashes with this marker, so such a namespace names no server we can read.
const ENCODED_NAMESPACE_MARKER = "_mcpns_";

// pi-mcp-adapter keeps the first 55 characters of a tool name it cuts.
const KEPT_CUT_NAME_LENGTH = 55;

// The characters that Claude Code turns into `_` in an MCP name. pi-mcp-adapter
// reads `-` and `.` as `_`, and a tool's own name may hold any of the others.
// Without the `u` flag, `\W` is exactly `[^A-Za-z0-9_]`.
const CANONICAL_NAME_CHARACTERS = /\W/g;

// The adapter's current prefixes also keep dashes and underscores.
const LEGACY_KEY_CHARACTERS = /[^A-Za-z0-9]/gu;
const SERVER_KEY_CHARACTERS = /[^A-Za-z0-9_-]/gu;

/**
 * The server a proxy call reaches: an adapter server key that `input.server`
 * names, the folded name of a namespace proxy's server, or one the call does
 * not show.
 */
type ProxyScope =
  | { readonly kind: "key"; readonly key: string }
  | { readonly kind: "namespace"; readonly namespace: string }
  | { readonly kind: "unknown" };

/**
 * Claude Code's text for a call of an MCP tool that a limit names. A plugin's
 * server or the model can put a hidden character into the name, so the text
 * shows each one by its code point.
 */
export function noSuchTool(name: string): ToolCallEventResult {
  return { block: true, reason: `Error: No such tool available: ${showHiddenCharacters(name)}` };
}

// D-RG17-06: whether `limit` is `mcp__*`, which limits the tools of every server.
function limitsEveryServer(limit: McpLimit): boolean {
  return limit.server === "*" && limit.tool === undefined;
}

// Whether `limit` names `tool`, as a hook matcher's literal or server prefix
// names it (D-P5-04, D-PG1-08). A name with a hash of a server in memory also
// counts when it can be the limited tool (D-PO5-04).
function mcpLimitNames(limit: McpLimit, tool: McpToolIdentity): boolean {
  if (limitsEveryServer(limit)) {
    return true;
  }

  return limit.tool === undefined
    ? serverPrefixNames(`${MCP_TOOL_PREFIX}${limit.server}${SEGMENT_SEPARATOR}`, tool)
    : toolLiteralNames(limit.rule, tool) || cutNameMayBe(limit.rule, tool);
}

// D-PO5-04: the first `__` of a rule ends its server's name, so a rule does not
// show a server whose own name holds `__`. The registered keys do. These are the
// limits that `limit` sets on a server of `memoryServers` when its rule names
// that server, or a tool of it.
function memoryLimits(limit: McpLimit, memoryServers: ReadonlySet<string>): McpLimit[] {
  return [...memoryServers].flatMap((key): McpLimit[] => {
    const server = key.slice(0, -1);
    const wholeServer = `${MCP_TOOL_PREFIX}${server}`;
    const toolPrefix = `${wholeServer}${SEGMENT_SEPARATOR}`;
    if (limit.rule === wholeServer || limit.rule === `${toolPrefix}*`) {
      return [{ ...limit, server, tool: undefined }];
    }

    return limit.rule.startsWith(toolPrefix)
      ? [{ ...limit, server, tool: limit.rule.slice(toolPrefix.length) }]
      : [];
  });
}

function canonical(name: string): string {
  return name.replaceAll(CANONICAL_NAME_CHARACTERS, "_");
}

// The adapter writes each discarded character as `_<hex>_`.
function encodedKey(key: string, characters = LEGACY_KEY_CHARACTERS): string {
  return key.replaceAll(characters, (character) => `_${character.codePointAt(0)?.toString(16)}_`);
}

// The adapter's short mode drops a trailing mcp or -mcp. Its gateway
// accepts this alias even if the server registers another prefix.
function serverPrefixes(key: string, characters = SERVER_KEY_CHARACTERS): string[] {
  const server = encodedKey(key, characters);
  const short = encodedKey(key.replace(/-?mcp$/iu, ""), characters) || "mcp";
  return [server + "_", MCP_TOOL_PREFIX + server + "_", short + "_"];
}

function proxyPrefixes(key: string): string[] {
  return ["", ...serverPrefixes(key), ...serverPrefixes(key, LEGACY_KEY_CHARACTERS)];
}

// A direct name keeps a tool's own prefix if it already has one.
function adapterNames(key: string, tool: string): string[] {
  const own = tool.replaceAll(".", "_");
  return [
    own,
    ...serverPrefixes(key).map((prefix) =>
      own.startsWith(prefix) && own.length > prefix.length ? own : prefix + own,
    ),
  ];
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
// calls nothing for a tool that is empty or not a string. The own proxy of a
// registered key shows that key, also when its namespace is a hash (D-PO5-04).
function namespaceProxyCall(
  toolName: string,
  tool: unknown,
  memoryServers: ReadonlySet<string>,
): ProxyCall {
  if (typeof tool !== "string" || tool === "") {
    return NO_PROXY_CALL;
  }

  const key = memoryProxyKey(toolName, memoryServers);
  if (key !== undefined) {
    return { kind: "call", tool, scope: { kind: "key", key } };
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
function proxyCall(toolName: string, input: object, memoryServers: ReadonlySet<string>): ProxyCall {
  const { tool, server, action, cancelTask } = input as {
    readonly tool?: unknown;
    readonly server?: unknown;
    readonly action?: unknown;
    readonly cancelTask?: unknown;
  };
  if (toolName.startsWith(MCP_TOOL_PREFIX)) {
    return namespaceProxyCall(toolName, tool, memoryServers);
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
    [canonical(key), encodedKey(key), encodedKey(key, SERVER_KEY_CHARACTERS)].every((ownKey) => {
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
  const full = adapterNames(key, limited);
  const legacy = adapterNames(key, dashless);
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
  return [limit.server, `${limit.server}_`].every((key) => {
    if (scopeIsServer(scope, key) === false) {
      return true;
    }

    if (limit.tool === undefined) {
      return false;
    }

    if (scope.kind === "key") {
      const own = canonical(limit.tool);
      const spelling = canonical(tool);
      return (
        !proxyPrefixes(key).some((prefix) => canonical(prefix) + own === spelling) &&
        !limitedToolCutNames(key, limit.tool).includes(tool)
      );
    }

    return namesOtherServer(tool, key)
      ? canonical(tool) !== canonical(limit.tool)
      : !endsInLimitedTool(tool, key, limit.tool);
  });
}

// D-CPL16-04: Claude matches a trailing __* against the flattened name.
// A bare server rule can also name a longer server, but cannot span into
// the tool. A plugin key includes the first underscore of the join. A user
// key names the server as written, so try both readings of a trailing _.
// Return undefined when the rule may still be an exact tool name.
function proxyPrefixRefusal(rule: string, scope: ProxyScope, tool: string): boolean | undefined {
  const wildcard = rule.endsWith("__*");
  if (scope.kind === "unknown") {
    return wildcard ? true : undefined;
  }

  const key = scope.kind === "key" ? scope.key : scope.namespace;
  const name = scope.kind === "key" ? rule : canonical(rule);
  const servers = [MCP_TOOL_PREFIX + key + SEGMENT_SEPARATOR];
  if (key.endsWith("_")) {
    servers.push(MCP_TOOL_PREFIX + key + "_");
  }

  if (!wildcard) {
    return servers.some((server) => server.startsWith(name + SEGMENT_SEPARATOR)) ? true : undefined;
  }

  const prefix = name.slice(0, -1);
  return servers.some((server) => proxyMatchesPrefix(prefix, server, key, tool));
}

function proxyMatchesPrefix(prefix: string, server: string, key: string, tool: string): boolean {
  if (server.startsWith(prefix)) {
    return true;
  }

  if (!prefix.startsWith(server)) {
    return false;
  }

  const own = canonical(prefix.slice(server.length));
  const spelling = canonical(tool);
  return proxyPrefixes(key).some((start) => {
    const candidate = canonical(start) + own;
    return spelling === candidate || directPrefixMatches(spelling, candidate);
  });
}

// A disk-backed server has no entry in memoryServers. Its key and a tool
// can both contain __, so a proxy must pass every possible split of the rule.
function proxyPassesRule(limit: McpLimit, scope: ProxyScope, tool: string): boolean {
  if (limitsEveryServer(limit)) {
    return false;
  }

  const refusal = proxyPrefixRefusal(limit.rule, scope, tool);
  if (refusal !== undefined) {
    return !refusal;
  }

  return !someRuleSplit(limit, (split) => !proxyPassesLimit(split, scope, tool));
}

// A double underscore can belong to the server or the tool (D-CPL16-04).
function someRuleSplit(limit: McpLimit, matches: (split: McpLimit) => boolean): boolean {
  if (matches(limit)) {
    return true;
  }

  const wildcard = limit.rule.endsWith("__*");
  const name = limit.rule.slice(MCP_TOOL_PREFIX.length, wildcard ? -3 : limit.rule.length);
  let split = name.indexOf(SEGMENT_SEPARATOR, limit.server.length + 1);
  while (split >= 0) {
    const suffix = name.slice(split + SEGMENT_SEPARATOR.length);
    const candidate = {
      ...limit,
      server: name.slice(0, split),
      tool: suffix,
    };
    if (matches(candidate)) {
      return true;
    }

    split = name.indexOf(SEGMENT_SEPARATOR, split + 1);
  }

  return false;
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

  return limits.every((limit) => proxyPassesRule(limit, call.scope, call.tool))
    ? undefined
    : refuse(call.tool);
}

/**
 * D-RG17-06: whether pi-mcp-adapter registered `tool`, whatever its name is. Pi's
 * commands are read here and not in the probe, because the probe answers a
 * failed read as no adapter. A read that throws throws.
 */
export function isAdapterTool(
  pi: Pick<PiTools, "getCommands">,
  tool: ReturnType<PiTools["getAllTools"]>[number],
): boolean {
  const commands = pi
    .getCommands()
    .filter((command) => command.sourceInfo.path === tool.sourceInfo.path);
  return (
    softDepStatus({ getAllTools: () => [tool], getCommands: () => commands }).mcpImplementation ===
    "adapter"
  );
}

// A hash can hide the end of a prefix. Only the part the adapter kept
// can rule out a match.
function directPrefixMatches(name: string, prefix: string): boolean {
  if (/^.{55}_[0-9a-f]{8}$/u.test(name)) {
    return name.startsWith(prefix.slice(0, KEPT_CUT_NAME_LENGTH));
  }

  return name.length > prefix.length && name.startsWith(prefix);
}

// A nested wildcard includes the __ after the tool prefix.
function userToolMatches(limit: McpLimit, name: string, namespace?: string): boolean {
  if (namespace !== undefined && namespace !== adapterProxyName(limit.server)) {
    return false;
  }

  if (limit.tool === undefined) {
    // The standard plugin form shows a server before __. Its first
    // underscore does not separate a shorter server from its tool.
    if (
      name.startsWith("mcp__plugin_") &&
      name.includes(SEGMENT_SEPARATOR, MCP_TOOL_PREFIX.length)
    ) {
      return false;
    }

    return serverPrefixes(limit.server).some((prefix) => directPrefixMatches(name, prefix));
  }

  const wildcard = limit.rule.endsWith("__*");
  const tool = limit.tool + (wildcard ? SEGMENT_SEPARATOR : "");
  return adapterNames(limit.server, tool).some((candidate) =>
    wildcard ? directPrefixMatches(name, candidate) : name === fittedAdapterToolName(candidate),
  );
}

// A short spelling cannot override the server that Pi identified.
function userToolCandidate(
  limits: readonly McpLimit[],
  name: string,
  identity?: McpToolIdentity,
): boolean {
  return (
    identity?.memoryServer === undefined &&
    identity?.builtinServer === undefined &&
    limits.some((limit) => {
      const matches = (split: McpLimit): boolean =>
        userToolMatches(split, name, identity?.adapterNamespace);
      // A direct name can also come from a server whose key is the entire rule.
      const server = limit.rule.slice(MCP_TOOL_PREFIX.length).replace(/__\*$/u, "");
      return (
        someRuleSplit(limit, matches) ||
        (limit.tool !== undefined && matches({ ...limit, server, tool: undefined }))
      );
    })
  );
}

// A direct call, placed by the hooks' view when its name starts with `mcp__`
// and by its source when it does not.
function directMcpRefusal(
  pi: PiTools,
  view: HookToolView,
  limits: readonly McpLimit[],
  tool: ListedTool | undefined,
  refuse: McpRefuse,
  identity?: McpToolIdentity,
): ToolCallEventResult | undefined {
  // Pi refuses a call of a tool that it does not list.
  if (!tool) {
    return undefined;
  }

  if (!tool.name.startsWith(MCP_TOOL_PREFIX)) {
    return limits.some(limitsEveryServer) && isAdapterTool(pi, tool)
      ? refuse(tool.name)
      : undefined;
  }

  const literals = limits.flatMap((limit) => (limit.tool === undefined ? [] : [limit.rule]));
  const placed = recoverAdapterToolName(identity ?? view.identify(tool.name), () => literals);
  return limits.some((limit) => mcpLimitNames(limit, placed)) ? refuse(tool.name) : undefined;
}

// A direct mcp__srv_echo can take a "tool" argument just like a proxy.
function matchesUserTool(
  pi: PiTools,
  written: readonly McpLimit[],
  listed: ListedTool,
  identity: McpToolIdentity | undefined,
): boolean {
  const namespace = listed.namespace?.name;
  const placed =
    identity ??
    (namespace === undefined
      ? undefined
      : {
          piName: listed.name,
          builtinServer: undefined,
          adapterNamespace: namespace,
        });
  return (!placed || userToolCandidate(written, listed.name, placed)) && isAdapterTool(pi, listed);
}

// A direct tool can supply the same description and arguments as a proxy.
// Only the adapter's namespace proxies also declare that they reach just
// themselves. Check ownership before invoking an extension's callback.
function provenProxyCall(
  pi: PiTools,
  listed: ListedTool | undefined,
  input: Record<string, unknown>,
): Extract<ProxyCall, { kind: "call" }> | undefined {
  const { tool } = input;
  if (!listed?.reachesTools || typeof tool !== "string" || !tool || listed.namespace) {
    return undefined;
  }

  const key = /^Namespace-proxy for MCP server "([^"]+)"\. Forwards /u.exec(
    listed.description,
  )?.[1];
  if (!key || adapterProxyName(key) !== listed.name || !isAdapterTool(pi, listed)) {
    return undefined;
  }

  const reach = listed.reachesTools(input);
  return Array.isArray(reach) && reach.length === 1 && reach[0] === listed.name
    ? { kind: "call", tool, scope: { kind: "key", key } }
    : undefined;
}

// A disk-backed namespace containing __ looks like a direct tool. The
// adapter identifies its proxy in ToolInfo.description. Use that evidence
// only for an extra refusal, so it cannot bypass the direct tool check.
function listedProxyRefusal(
  pi: PiTools,
  listed: ListedTool | undefined,
  event: ToolCallEvent,
  limits: readonly McpLimit[],
  refuse: McpRefuse,
): ToolCallEventResult | undefined {
  if (
    !listed?.description.startsWith('Namespace-proxy for MCP server "') ||
    !isAdapterTool(pi, listed)
  ) {
    return undefined;
  }

  const call = proxyCall(event.toolName, event.input, new Set());
  return call.kind === "none" ? undefined : proxyRefusal(limits, call, refuse);
}

function mayBeDirectTool(
  name: string,
  memoryServers: ReadonlySet<string>,
  written: readonly McpLimit[],
): boolean {
  return (
    name !== MCP_PROXY_TOOL &&
    memoryProxyKey(name, memoryServers) === undefined &&
    userToolCandidate(written, name)
  );
}

/**
 * FMRUN-02: the refusal of a call that the MCP limits among `limits` limit,
 * worded by `refuse`, or `undefined` for a call they leave. While an MCP limit
 * is open, Pi's tool list is read for an MCP-shaped call, and under `mcp__*`
 * for every call but one of the gateway `mcp` that calls no tool. Pi's
 * commands identify the adapter for short names that a limit can match.
 * A read that throws throws (D-RG17-06). The keys that the session
 * registered in memory are read only while an MCP limit is open (D-PO5-04).
 */
export function mcpRefusal(
  pi: PiTools,
  view: HookToolView,
  limits: readonly ToolLimit[],
  event: ToolCallEvent,
  refuse: McpRefuse,
): ToolCallEventResult | undefined {
  const written = limits.filter((limit) => limit.kind === "mcp");
  if (written.length === 0) {
    return undefined;
  }

  const { memoryServers } = view;
  const mcpLimits = written.flatMap((limit) => [limit, ...memoryLimits(limit, memoryServers)]);
  const isProxy = isMcpProxyToolName(event.toolName, memoryServers);
  const proxy = isProxy ? proxyCall(event.toolName, event.input, memoryServers) : NO_PROXY_CALL;
  const mcpShaped = proxy.kind !== "none" || event.toolName.startsWith(MCP_TOOL_PREFIX);
  const userTool = mayBeDirectTool(event.toolName, memoryServers, written);
  const bySource = userTool || (!isProxy && mcpLimits.some(limitsEveryServer));
  if (!mcpShaped && !bySource) {
    return undefined;
  }

  const listed = pi.getAllTools().find((tool) => tool.name === event.toolName);
  const proven = provenProxyCall(pi, listed, event.input);
  if (proven) {
    return proxyRefusal(mcpLimits, proven, refuse);
  }

  const identity =
    userTool && listed?.name.startsWith(MCP_TOOL_PREFIX) ? view.identify(listed.name) : undefined;
  if (userTool && listed && matchesUserTool(pi, written, listed, identity)) {
    return refuse(listed.name);
  }

  if (proxy.kind !== "none" && view.proxyRuleApplies()) {
    return proxyRefusal(mcpLimits, proxy, refuse);
  }

  return (
    listedProxyRefusal(pi, listed, event, mcpLimits, refuse) ??
    directMcpRefusal(pi, view, mcpLimits, listed, refuse, identity)
  );
}
