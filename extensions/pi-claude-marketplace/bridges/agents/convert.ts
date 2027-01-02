// bridges/agents/convert.ts
//
// AG-7 conversion pipeline. Notable details:
//   1. substituteClaudeVars from ../../shared/vars.ts (D-08 / PI-10) puts the
//      path variables into the body per the PI-10 contract. The option values
//      go in last, through ./option-body.ts (D-PO2-05).
//   2. resolveSkillReference from ../../domain/skill-tokens.ts maps skill
//      preloads and body references to the names staged by the skills bridge.
//      Agent name generation happens in ./discover.ts.
//   3. discoverPluginAgents lives in ./discover.ts so convert stays pure.
//
// Model, tool, and thinking mappings are user contracts; owner tests assert
// their exact converted output.

import { memoryToolExcludes } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { adapterProxyName, profileFor } from "../../domain/mcp-implementation.ts";
import {
  agentMemoryPath,
  declaredAgentName,
  foldedMcpServerKey,
  generatedMcpServerKey,
} from "../../domain/name.ts";
import { effortWord } from "../../domain/run-settings.ts";
import { resolveSkillReference, rewriteMarkdownReferences } from "../../domain/skill-tokens.ts";
import {
  disallowedToolTokens,
  memoryTools,
  splitToolList,
  toolNameOf,
} from "../../domain/tool-list.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { substituteClaudeVars } from "../../shared/vars.ts";

import { emitGeneratedAgentFile, emitGeneratedAgentFrontmatter } from "./frontmatter.ts";
import { mcpAsyncWarning } from "./mcp-async-warning.ts";
import { stagedOptionBody } from "./option-body.ts";

import type { McpImplementationId } from "../../domain/mcp-implementation.ts";
import type {
  InstalledReferenceNames,
  SkillReferenceResolution,
} from "../../domain/skill-tokens.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type {
  GeneratedMemoryField,
  GeneratedToolsFields,
  QualifiedSkillEntry,
} from "./frontmatter.ts";
import type {
  ConvertedAgent,
  DiscoveredAgent,
  RawAgentFrontmatter,
  SkillPreload,
} from "./types.ts";

/**
 * Source frontmatter fields the converter actively consumes. Anything else
 * is recorded in droppedFields.
 */
const SUPPORTED_SOURCE_FIELDS = new Set([
  "name",
  "description",
  "when_to_use",
  "when-to-use",
  "model",
  "tools",
  "disallowedTools",
  "thinking",
  "effort",
  "skills",
  "background",
  "isolation",
  "maxTurns",
  "autoCompactWindow",
  "experimental",
  "omitClaudeMd",
]);

/**
 * D-PG7-17: the `model:` value written for a source `inherit`, an empty quoted
 * string. pi-subagents reads it as an empty model, which keeps
 * `subagents.defaultModel` off the agent and runs the child on the parent's
 * model. The workflow engine reads an empty model as no model, so an
 * `agent({agentType})` step runs as it does for an agent with no `model:`.
 * The engine reads `model: inherit` as a model ID and fails the step.
 */
const INHERIT_MODEL_VALUE = '""';

/**
 * AG-7 user contract: Claude tool name -> Pi tool name. Tokens not present
 * here are dropped. A `Map`, so a token such as `constructor` cannot find an
 * `Object.prototype` member. D-PG7-08 / PG-AGENT-03: `Agent` and its alias
 * `Task` map to pi-subagents' nested delegation tool. The agent types an
 * `Agent(...)` entry lists are not applied, as Claude Code does not apply
 * them inside a subagent.
 */
const TOOL_MAP: ReadonlyMap<string, string> = new Map([
  ["Read", "read"],
  ["Bash", "bash"],
  ["PowerShell", "powershell"],
  ["Edit", "edit"],
  ["Write", "write"],
  ["Grep", "grep"],
  ["Glob", "find"],
  ["LS", "ls"],
  ["Agent", "subagent"],
  ["Task", "subagent"],
]);

/** D-RG17-08: the `disallowedTools` entry that takes every MCP tool away. */
const EVERY_MCP_TOOL = "mcp__*";

/**
 * D-RG17-08: the `excludeTools` names that take every MCP tool from an agent
 * with no `tools` list. Pi reads `*` in an exclude list as any characters, so
 * `mcp__*` covers each tool that an implementation names after its server.
 * pi-mcp-adapter also registers the gateway `mcp`, which reaches every server.
 */
const EVERY_MCP_TOOL_EXCLUDES: readonly string[] = ["mcp", EVERY_MCP_TOOL];

/**
 * ANAME-02 / MGRT-01: one MCP server the rendered form maps. `selector` is the
 * pi-subagents `mcp:` entry for every tool of the server under the form's MCP
 * implementation; `claudePrefix` is the Claude Code tool-name prefix of the
 * same server, `mcp__` plus the adapter key without its trailing `_`, which is
 * the same under both implementations. `excludeNames` gives the `excludeTools`
 * names of one tool of the server from its tool part (D-PG1-10, D-PO5-04).
 */
interface McpGrant {
  readonly selector: string;
  readonly claudePrefix: string;
  readonly excludeNames: (tool: string) => readonly string[];
}

/** ANAME-02: a Claude-form MCP name matched to a written server. */
interface McpGrantMatch extends McpGrant {
  /** The raw MCP tool name. A grant without one covers the whole server. */
  readonly tool?: string;
}

/**
 * MGRT-01 / D-PG1-10: the first `excludeTools` name of one per-tool MCP
 * disallow is the name under which the form's MCP implementation registers the
 * tool. pi-mcp-adapter replaces each `.` with `_` and cuts names over 64
 * characters; Pi's built-in MCP uses its own registered name.
 *
 * D-PO5-04: the server can also run in memory when its text names an option,
 * and there pi-mcp-adapter gives its tools other names. Saving an option value
 * can move the server there, and nothing converts the agent again at that
 * moment, so the adapter's form holds these names from the start. Pi's built-in
 * MCP gives a tool the same name in both cases.
 */
function excludeNamesFor(
  id: McpImplementationId,
  prefix: string,
  server: string,
  namesOption: boolean,
): (tool: string) => readonly string[] {
  const profile = profileFor(id);
  return (tool) => [
    profile.toolName(prefix, server, tool),
    ...(namesOption && id === "adapter"
      ? memoryToolExcludes(generatedMcpServerKey(prefix, server), tool)
      : []),
  ];
}

/**
 * ANAME-02: the pi-subagents form of a disallowed MCP name on an explicit
 * `tools:` list. `exact` holds the Pi names and `mcp:` entries to remove;
 * `servers` holds the `mcp:` selector of each disallowed whole server, whose
 * per-tool entries are removed too. `perTool` keeps each per-tool disallow
 * with the selector of its server and the names that the form's MCP
 * implementation can register for the tool, its `excludeTools` names
 * (D-PG7-12, D-PG1-10, D-PO5-04).
 */
interface ExplicitDisallow {
  readonly exact: ReadonlySet<string>;
  readonly servers: ReadonlySet<string>;
  readonly perTool: readonly {
    readonly server: string;
    readonly excludeNames: readonly string[];
  }[];
}

/**
 * Allowlist for thinking/effort values. D-CF4-06 as amended: `max` is one of
 * Claude Code's effort levels (`low`, `medium`, `high`, `xhigh`, `max`).
 */
const THINKING_VALUES: ReadonlySet<string> = new Set([
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
]);

interface ToolMappingBase {
  readonly dropped: string[];
  readonly warnings: string[];
}

interface ExplicitToolMapping extends ToolMappingBase {
  readonly omitted: false;
  readonly unknownTools?: string;
  /**
   * Deduped, disallow-filtered Pi allowlist: Pi tool names and, for the
   * servers this install writes, pi-subagents `mcp:` entries (ANAME-02).
   */
  readonly mapped: string[];
  /**
   * D-PG7-12 / PG-AGENT-09: the registered names of the per-tool MCP
   * disallows whose whole-server grant `mapped` keeps, for `excludeTools:`
   * beside `tools:`. pi-subagents removes them from the resolved server.
   */
  readonly excludeTools: string[];
  /** AGSK-05 / D-83-01: Skill declared in tools: AND not disallowed. */
  readonly inheritSkills: boolean;
}

interface OmittedToolMapping extends ToolMappingBase {
  readonly omitted: true;
  readonly deniedMcpServers: readonly string[];
  /**
   * Names for `excludeTools:`: source disallowedTools via TOOL_MAP, plus each
   * per-tool MCP name of a written server as the form's implementation names
   * the registered tool (MGRT-01, D-PG1-10). pi-mcp-adapter replaces
   * each `.` with `_` and cuts a name over 64 characters. A server that can
   * run in memory adds the names it gives there (D-PO5-04). A denied `mcp__*`
   * gives `EVERY_MCP_TOOL_EXCLUDES` (D-RG17-08).
   */
  readonly excludeTools: string[];
  /**
   * An omitted tools: implicitly declares every subagent tool (Skill
   * included), so the flag follows the disallow check alone (#179).
   */
  readonly inheritSkills: boolean;
  /** D-PG7-09: every tool includes `Agent`, unless a deny of Agent or Task removed it. */
  readonly allowNestedSubagents: boolean;
}

/**
 * Discriminated on `omitted`, so each arm carries only the fields that
 * mean something there (the NFR-7 `installable` idiom).
 */
type ToolMappingResult = ExplicitToolMapping | OmittedToolMapping;

/**
 * D-CF4-08 as amended: the tool names a `tools` or `disallowedTools` value
 * lists, split as Claude Code splits it, with a `Tool(spec)` entry read as
 * its tool. An absent or blank value lists none.
 */
export function listedToolNames(value: string | undefined): readonly string[] {
  return splitToolList(value).map(toolNameOf);
}

/**
 * AGSK-03 / D-CF4-08 as amended: whether `token` names the Skill tool,
 * bare or as `Skill(spec)`. Exact match on the tool name, like TOOL_MAP.
 */
function isSkillToken(token: string): boolean {
  return toolNameOf(token) === "Skill";
}

function dedupePreservingOrder(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }

  return out;
}

interface ModelMapping {
  readonly emit: string | undefined;
  readonly originalModel: string | undefined;
}

/**
 * AG-7 / D-CPL4-01: what the source `model` value `raw` gives an agent. Only
 * `inherit`, in any case, writes a `model:` line, `INHERIT_MODEL_VALUE`, so the
 * agent runs on the session's model and not on `subagents.defaultModel`, as
 * Claude Code ranks a frontmatter `inherit` above its default subagent model
 * (D-PG7-11, D-PG7-17). Any other value writes no line, and the start of the
 * agent reads it from `originalModel` (D-CPL-08). A blank value gives neither.
 */
function modelMappingOf(raw: string | undefined): ModelMapping {
  const value = raw?.trim() ?? "";
  if (value === "") {
    return { emit: undefined, originalModel: undefined };
  }

  return {
    emit: value.toLowerCase() === "inherit" ? INHERIT_MODEL_VALUE : undefined,
    originalModel: raw,
  };
}

// A server outside the plugin has no grant. Only an exact server name can
// become a pattern in the generated file. A second "__" starts a tool name.
function externalServer(token: string): string | undefined {
  const server = token.replace(/__\*$/u, "").slice("mcp__".length);
  return token.startsWith("mcp__") && /^[\w-]+$/u.test(server) && !server.includes("__")
    ? server
    : undefined;
}

// Both implementations keep 55 characters of a long tool name. The adapter
// also registers a proxy and can offer the user's tools as server_tool.
function adapterServerExclusions(key: string): string[] {
  const proxy = adapterProxyName(key);
  const direct = ("mcp__" + key + "_").slice(0, 55);
  const names = [direct + "*", proxy];
  const memory = (proxy + "__").slice(0, 55);
  if (!memory.startsWith(direct)) {
    names.push(memory + "*");
  }

  return names;
}

// A server outside this plugin can be a user entry under its literal name
// or another plugin's server under the adapter key with a trailing underscore.
function serverExclusions(
  id: McpImplementationId,
  key: string,
  external: boolean,
  denyAllMcp: boolean,
): { names: string[]; gatewayKeys: string[] } {
  if (id === "builtin") {
    const names = denyAllMcp ? [] : [("mcp__" + foldedMcpServerKey(key) + "__").slice(0, 55) + "*"];
    return { names, gatewayKeys: [] };
  }

  const gatewayKeys: string[] = [];
  if (!denyAllMcp) {
    gatewayKeys.push(key);
    if (external && /^plugin_[^_]+_./u.test(key)) {
      gatewayKeys.push(key + "_");
    }
  }

  const names = gatewayKeys.flatMap(adapterServerExclusions);
  // The wildcard covers mcp and mcp__*, but not a user's direct server_tool.
  if (external) {
    names.push((key + "_").slice(0, 55) + "*");
  }

  return { names, gatewayKeys };
}

/**
 * ANAME-02 / MGRT-01: the grant table of the MCP servers the form maps,
 * longest Claude prefix first, so a token that two prefixes match takes the
 * longer one. The Claude prefix comes from `generatedMcpServerKey` and the
 * selector from the implementation's frozen `grantSelector`, which both
 * normalize the server name, so a declared name cannot inject a frontmatter
 * line or an extra grant (T-04-01).
 */
function buildMcpGrants(
  prefix: string,
  serverNames: readonly string[] | undefined,
  optionServerNames: ReadonlySet<string> | undefined,
  id: McpImplementationId,
): readonly McpGrant[] {
  const profile = profileFor(id);
  const grants = (serverNames ?? []).map((server) => ({
    selector: profile.grantSelector(prefix, server),
    claudePrefix: `mcp__${generatedMcpServerKey(prefix, server).slice(0, -1)}`,
    excludeNames: excludeNamesFor(id, prefix, server, optionServerNames?.has(server) === true),
  }));
  grants.sort((a, b) => b.claudePrefix.length - a.claudePrefix.length);
  return grants;
}

/**
 * ANAME-02: matches a Claude-form MCP name against the written servers.
 * `<prefix>` and `<prefix>__*` name the whole server; `<prefix>__<tool>`
 * names one tool. Matching is exact and case-sensitive. An empty tool part
 * matches nothing, and neither does a tool part holding `/`: Claude Code
 * never puts `/` in a tool name, and pi-subagents splits `mcp:` entries on
 * the first `/`. A tool part holding whitespace or `,` matches nothing
 * either: Claude Code never puts one in a tool name, and the generated
 * `tools:` line would split on it, or a line break would start a new
 * frontmatter key (T-04-01).
 */
function matchMcpGrant(token: string, grants: readonly McpGrant[]): McpGrantMatch | undefined {
  const grant = grants.find(
    (candidate) =>
      token === candidate.claudePrefix || token.startsWith(`${candidate.claudePrefix}__`),
  );
  if (grant === undefined) {
    return undefined;
  }

  const tool = token.slice(grant.claudePrefix.length + 2);
  if (token === grant.claudePrefix || tool === "*") {
    return grant;
  }

  return tool === "" || /[\s,/]/u.test(tool) ? undefined : { ...grant, tool };
}

function mcpEntry(match: McpGrantMatch): string {
  return match.tool === undefined ? match.selector : `${match.selector}/${match.tool}`;
}

/** A TOOL_MAP name, or the `mcp:` entry of a written server's MCP name. */
function mapToolName(token: string, grants: readonly McpGrant[]): string | undefined {
  const piName = TOOL_MAP.get(toolNameOf(token));
  if (piName !== undefined) {
    return piName;
  }

  const match = matchMcpGrant(token, grants);
  return match === undefined ? undefined : mcpEntry(match);
}

/**
 * Maps source tool tokens to Pi names via TOOL_MAP, and Claude-form MCP names
 * of the written servers to pi-subagents `mcp:` entries (ANAME-02); other
 * tokens land in `dropped`. Pure mapping/dropping -- no warnings here.
 * AGSK-03 / AGSK-05 / D-83.1-01 / D-83.1-02: `Skill` is excluded from
 * classification entirely (neither mapped nor dropped) because it translates
 * to the `inheritSkills` flag computed in mapTools from the raw tokens --
 * both branches operate exactly as Claude Code does, so there is no
 * droppedTools entry and no warning in any branch. Every other miss still
 * records a `droppedTools` entry.
 */
function mapToolTokens(
  tokens: readonly string[],
  grants: readonly McpGrant[],
): { mapped: string[]; dropped: string[] } {
  const mapped: string[] = [];
  const dropped: string[] = [];
  for (const token of tokens) {
    // AGSK-03 / D-83.1-02: Skill is translated to inheritSkills (computed
    // in mapTools from raw tokens), never dropped -- no droppedTools entry
    // and no warning in any branch. Exact match, like TOOL_MAP lookups.
    if (isSkillToken(token)) {
      continue;
    }

    const name = mapToolName(token, grants);
    if (name === undefined) {
      dropped.push(token);
    } else {
      mapped.push(name);
    }
  }

  return { mapped, dropped };
}

function mapTools(
  rawTools: string | undefined,
  rawDisallowed: string | undefined,
  grants: readonly McpGrant[],
  addedTools: readonly string[],
  implementation: McpImplementationId,
): ToolMappingResult {
  const disallowedTokens = disallowedToolTokens(rawDisallowed);
  const tokens = splitToolList(rawTools);
  // D-CF4-08 as amended: Claude Code reads a `*` entry as every tool, which
  // is what an omitted list grants.
  if (rawTools === undefined || tokens.includes("*")) {
    return omittedToolMapping(disallowedTokens, grants, implementation);
  }

  // AGSK-05 / D-83-01: the inherit flag is computed ONCE from RAW
  // Claude-side tokens -- exact match, case-sensitive "Skill", bare or as
  // `Skill(spec)` (D-CF4-08 as amended), like TOOL_MAP lookups. The
  // disallow check must read raw tokens because
  // Skill has no TOOL_MAP entry, so the Pi-name filter below can never
  // see it.
  const inheritSkills = tokens.some(isSkillToken) && !disallowedTokens.some(isSkillToken);

  // D-PG7-12: the deny applies first, as in Claude Code. Exact names leave
  // the allowlist; a per-tool deny under a kept whole-server grant is
  // written to excludeTools.
  const { mapped, dropped } = mapToolTokens([...tokens, ...addedTools], grants);
  const disallow = explicitDisallow(disallowedTokens, grants);
  const kept = dedupePreservingOrder(mapped.filter((name) => !isDisallowed(name, disallow)));

  return {
    omitted: false,
    mapped: kept,
    ...(mapped.length === 0 && dropped.length > 0 && !tokens.some(isSkillToken)
      ? { unknownTools: dropped.join(", ") }
      : {}),
    excludeTools: explicitExcludeTools(kept, disallow),
    dropped,
    warnings: [],
    inheritSkills,
  };
}

/**
 * D-RG17-08: the warning of a deny list that `*` cancels, so the tools that
 * the author named in it do not come back without a trace (D-PG7-14).
 */
function cancelledDenyWarnings(rawDisallowed: string | undefined): readonly string[] {
  return splitToolList(rawDisallowed).includes("*")
    ? [
        "disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed",
      ]
    : [];
}

/**
 * Disallowed values are Claude-side names. A TOOL_MAP name and a written
 * server's MCP name have a pi-subagents spelling to filter by; any other
 * name has nothing to filter from an explicit allowlist (ANAME-02).
 * D-RG17-08: `mcp__*` disallows every written server.
 */
function explicitDisallow(
  disallowedTokens: readonly string[],
  grants: readonly McpGrant[],
): ExplicitDisallow {
  const servers = new Set(
    disallowedTokens.includes(EVERY_MCP_TOOL) ? grants.map(({ selector }) => selector) : [],
  );
  const exact = new Set(servers);
  const perTool: { server: string; excludeNames: readonly string[] }[] = [];
  for (const token of disallowedTokens) {
    const name = mapToolName(token, grants);
    if (name !== undefined) {
      exact.add(name);
    }

    const match = matchMcpGrant(token, grants);
    if (match === undefined) {
      continue;
    }

    if (match.tool === undefined) {
      servers.add(match.selector);
    } else {
      perTool.push({ server: match.selector, excludeNames: match.excludeNames(match.tool) });
    }
  }

  return { exact, servers, perTool };
}

/** A whole-server disallow also removes every per-tool entry of that server. */
function isDisallowed(entry: string, disallow: ExplicitDisallow): boolean {
  const slash = entry.indexOf("/");
  return disallow.exact.has(entry) || (slash !== -1 && disallow.servers.has(entry.slice(0, slash)));
}

/**
 * D-PG7-12 / PG-AGENT-09: the `excludeTools` names of the per-tool disallows
 * whose whole-server grant survives the filter, once each, in deny order.
 * pi-subagents applies `excludeTools` after it resolves an explicit list, so
 * the tool leaves the server's grant. One deny gives several names when the
 * server can run in memory, and two denies of one server share the name of its
 * own proxy tool (D-PO5-04).
 */
function explicitExcludeTools(kept: readonly string[], disallow: ExplicitDisallow): string[] {
  const keptSet = new Set(kept);
  return dedupePreservingOrder(
    disallow.perTool
      .filter(({ server }) => keptSet.has(server))
      .flatMap(({ excludeNames }) => excludeNames),
  );
}

/**
 * #179: when source omits `tools:` entirely, Claude grants the agent every
 * tool available to subagents. The faithful pi-subagents equivalent is
 * omitting the allowlist -- the child then gets Pi's normal builtin tools
 * (and, for background children, ambient extension tools such as
 * pi-mcp-adapter's MCP tools). disallowedTools narrows that default set via
 * excludeTools, which every pi-subagents version at the declared floor
 * applies, so an emitted excludeTools warns of nothing (D-PG7-13). A per-tool
 * MCP name of a written server joins excludeTools in the form's spelling
 * (ANAME-02, MGRT-01), under each name that a server in memory can give it
 * (D-PO5-04), and `mcp__*` joins it as the names that cover every
 * MCP tool (D-RG17-08). A disallow token with no such mapping, such as another
 * pattern, narrows nothing and warns: an author-written
 * restriction must not weaken without a trace (D-PG7-14).
 *
 * D-PG7-09 / PG-AGENT-03: every tool in Claude Code includes `Agent`, so the
 * mapping grants nested delegation, which the emitter writes as
 * `allowNestedSubagents: true`. A denied `Agent` or `Task` puts `subagent`
 * into excludeTools and withholds the grant.
 */
function omittedToolMapping(
  disallowedTokens: readonly string[],
  grants: readonly McpGrant[],
  implementation: McpImplementationId,
): OmittedToolMapping {
  const excluded: string[] = [];
  const unmapped: string[] = [];
  const deniedMcpServers: string[] = [];
  const denyAllMcp = disallowedTokens.includes(EVERY_MCP_TOOL);
  // Skill maps to inheritSkills below, not to a Pi tool.
  const tools = disallowedTokens.filter((token) => !isSkillToken(token));
  for (const token of tools) {
    if (token === EVERY_MCP_TOOL) {
      excluded.push(...EVERY_MCP_TOOL_EXCLUDES);
      continue;
    }

    const piName = TOOL_MAP.get(toolNameOf(token));
    if (piName !== undefined) {
      excluded.push(piName);
      continue;
    }

    const match = matchMcpGrant(token, grants);
    if (match?.tool !== undefined) {
      excluded.push(...match.excludeNames(match.tool));
      continue;
    }

    const key = match?.selector.slice("mcp:".length) ?? externalServer(token);
    if (key === undefined) {
      unmapped.push(token);
      continue;
    }

    const deny = serverExclusions(implementation, key, match === undefined, denyAllMcp);
    excluded.push(...deny.names);
    deniedMcpServers.push(...deny.gatewayKeys);
  }

  const warnings: string[] = [];
  const unmappedNames = dedupePreservingOrder(unmapped);
  if (unmappedNames.length > 0) {
    warnings.push(
      `disallowedTools entries with no Pi tool mapping (${unmappedNames.join(", ")}) cannot narrow the default tool set -- ignored`,
    );
  }

  const excludeTools = dedupePreservingOrder(excluded);
  return {
    omitted: true,
    deniedMcpServers: dedupePreservingOrder(deniedMcpServers),
    excludeTools,
    dropped: [],
    warnings,
    inheritSkills: tools.length === disallowedTokens.length,
    allowNestedSubagents: !excludeTools.includes("subagent"),
  };
}

interface ThinkingMapping {
  readonly emit: string | undefined;
  readonly warning: string | undefined;
  readonly numeric?: true;
}

/**
 * Picks the `thinking:` value to emit. Thinking wins over effort. When
 * `thinking` is set BUT invalid, the result falls back to `effort` only if
 * `effort` is set and valid; otherwise it omits the value.
 *
 * - thinking set and valid       -> emit thinking
 * - thinking set and invalid     -> warn; if effort set+valid emit effort, else omit
 * - thinking absent, effort set+valid -> emit effort
 * - thinking absent, effort set+invalid -> warn, omit
 * - both absent -> omit silently
 *
 * `thinking` matches exactly; `effort` is normalized first (D-CF4-06).
 */
function mapThinking(
  rawThinking: string | undefined,
  rawEffort: string | undefined,
): ThinkingMapping {
  const effort = mapEffort(rawEffort);
  if (rawThinking === undefined || rawThinking === "") {
    return effort;
  }

  if (THINKING_VALUES.has(rawThinking)) {
    return { emit: rawThinking, warning: undefined };
  }

  // thinking present but invalid -- try effort as documented fallback
  if (effort.emit !== undefined || effort.numeric) {
    return {
      ...effort,
      warning: `unknown thinking value "${rawThinking}" -- using effort "${rawEffort}" as fallback`,
    };
  }

  return {
    emit: undefined,
    warning: `unknown thinking value "${rawThinking}" -- omitted from generated frontmatter`,
  };
}

/**
 * D-CF4-06 as amended: Claude Code trims and lower-cases `effort` and reads
 * `med` as `medium`. With an integer, Claude Code leaves the effort level
 * out of the provider request.
 */
function mapEffort(rawEffort: string | undefined): ThinkingMapping {
  if (rawEffort === undefined || rawEffort === "") {
    return { emit: undefined, warning: undefined };
  }

  const level = effortWord(rawEffort);
  if (/^\d+$/u.test(level)) {
    return { emit: undefined, warning: undefined, numeric: true };
  }

  if (THINKING_VALUES.has(level)) {
    return { emit: level, warning: undefined };
  }

  return {
    emit: undefined,
    warning: `unknown effort value "${rawEffort}" -- omitted from generated frontmatter`,
  };
}

// The limit applies before name resolution and before duplicate names collapse.
function requestedSkills(rawSkills: string | undefined): string[] {
  return splitToolList(rawSkills).slice(0, 32);
}

/**
 * D-CF4-04: the deduped generated names of the skills of this plugin that an
 * agent's `skills:` value names, in `skills:` order. The stage reads the
 * preloads of exactly these names.
 */
export function preloadedSkillNames(
  rawSkills: string | undefined,
  pluginName: string,
  knownSkills: readonly string[],
  skillsByFolderName: ReadonlyMap<string, string>,
): readonly string[] {
  const known = new Set(knownSkills);
  const names = requestedSkills(rawSkills).flatMap((token) => {
    const resolution = resolveSkillReference(pluginName, token, known, skillsByFolderName);
    return resolution.kind === "known" ? [resolution.generatedName] : [];
  });
  return dedupePreservingOrder(names);
}

/** The converted `skills:` entries, the inlined skill texts, and the warnings. */
interface SkillsMapping {
  readonly emit: string[];
  readonly inline: string[];
  readonly qualified: QualifiedSkillEntry[];
  readonly warnings: string[];
}

/**
 * Converts the agent's `skills:` value. A known reference with an inline
 * preload is written after the body and left out of `skills:`, one with a
 * skip preload is left out with a warning, and one with no preload stays a
 * `skills:` entry (D-CF4-04). Each generated name counts once, as in
 * mapTools, so a bare token and its same-plugin self-qualified form
 * (AGSK-02) converge on one entry.
 */
function mapSkills(
  rawSkills: string | undefined,
  pluginName: string,
  knownSkills: readonly string[],
  skillsByFolderName: ReadonlyMap<string, string>,
  preloads: ReadonlyMap<string, SkillPreload>,
): SkillsMapping {
  const known = new Set(knownSkills);
  const seen = new Set<string>();
  const mapping: SkillsMapping = { emit: [], inline: [], qualified: [], warnings: [] };
  for (const token of requestedSkills(rawSkills)) {
    const resolution = resolveSkillReference(pluginName, token, known, skillsByFolderName);
    if (resolution.kind === "foreign") {
      mapping.qualified.push(token);
    } else if (resolution.kind !== "known") {
      mapping.warnings.push(unresolvedSkillWarning(token, resolution));
    } else if (!seen.has(resolution.generatedName)) {
      seen.add(resolution.generatedName);
      addKnownSkill(
        mapping,
        token,
        resolution.generatedName,
        preloads.get(resolution.generatedName),
      );
    }
  }

  return mapping;
}

function addKnownSkill(
  mapping: SkillsMapping,
  token: string,
  generatedName: string,
  preload: SkillPreload | undefined,
): void {
  if (preload === undefined) {
    mapping.emit.push(generatedName);
  } else if (preload.kind === "inline") {
    if (typeof mapping.qualified.at(-1) === "string") {
      // Option expansion can change body lengths. The directory header stays fixed.
      mapping.qualified.push({ before: preload.text.split("\n", 1).join("") });
    }

    mapping.inline.push(preload.text);
  } else {
    mapping.warnings.push(skippedPreloadWarning(token, preload.reason));
  }
}

/**
 * D-CF4-04: the warning of a preload that is skipped. Claude Code keeps a
 * skill the model cannot invoke, or a plugin skill with no description, out
 * of the pool it preloads from.
 */
function skippedPreloadWarning(
  token: string,
  reason: Extract<SkillPreload, { kind: "skip" }>["reason"],
): string {
  switch (reason) {
    case "disable-model-invocation":
      return `skill reference "${token}" names a skill with disable-model-invocation: true -- not preloaded (Claude Code skips it too)`;
    case "no-description":
      return `skill reference "${token}" names a skill with no description -- not preloaded (Claude Code skips it too)`;
    case "unparseable":
      return `skill reference "${token}" names a skill whose frontmatter does not parse -- not preloaded`;
  }
}

function unresolvedSkillWarning(
  token: string,
  resolution: Exclude<SkillReferenceResolution, { kind: "known" }>,
): string {
  if (resolution.kind === "malformed") {
    hookDebugLog(`generatedSkillName rejected skill token "${token}": ${resolution.reason}`);
    return `malformed skill reference "${token}" -- dropped`;
  }

  return `unknown skill reference "${token}" -- dropped`;
}

/**
 * D-CF4-04: the converted body, then each inlined skill text after one blank
 * line, in `skills:` order. Residuals: the texts sit in the system prompt,
 * not in Claude Code's first user message, because pi-subagents has no hook
 * on a child's first message; `$ARGUMENTS` and inline `!` commands stay
 * literal. The child reads skills of other plugins at launch.
 */
function bodyWithPreloads(body: string, inline: readonly string[]): string {
  return inline.length === 0 ? body : [body.trimEnd(), ...inline].join("\n\n");
}

// A frontmatter value trimmed, or undefined when it is not a string or is
// blank, so a blank value counts as missing.
function nonBlank(value: unknown): string | undefined {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed === "" ? undefined : trimmed;
}

/**
 * D-CF4-03: the description Claude Code lists for a plugin agent, in the
 * order of Claude Code's `zie` lookup: the first non-blank value of
 * `description`, `when_to_use`, and `when-to-use`, trimmed, and otherwise
 * `Agent from <plugin> plugin`.
 * `sourceDescriptionMissing` is true when `description` itself is missing or
 * blank.
 */
function agentDescription(
  raw: RawAgentFrontmatter,
  pluginName: string,
): { description: string; sourceDescriptionMissing: boolean } {
  const sourceDescription = nonBlank(raw.description);
  const description =
    sourceDescription ??
    nonBlank(raw.when_to_use) ??
    nonBlank(raw["when-to-use"]) ??
    `Agent from ${pluginName} plugin`;
  return { description, sourceDescriptionMissing: sourceDescription === undefined };
}

/** The arguments of `convertAgent`. */
export interface ConvertAgentInput {
  pluginName: string;
  prefix: string;
  pluginRoot: string;
  pluginDataDir: string;
  knownSkills: readonly string[];
  referenceNames?: InstalledReferenceNames | undefined;
  discovered: DiscoveredAgent;
  sourceHash: string;
  /**
   * SUB-02: the install cwd (project root) substituted for
   * `${CLAUDE_PROJECT_DIR}` in the agent body. Supplied only for
   * project-scope installs; absent leaves the token literal (pass-through).
   */
  projectDir?: string | undefined;
  /**
   * D-PG10-13: the plugin's options, written into the body where it names
   * `${user_config.KEY}`; `undefined` for a plugin that declares no
   * `userConfig` (D-PG10-21).
   */
  options: ResolvedOptions | undefined;
  /**
   * ANAME-02 / MGRT-01: the declared names of the MCP servers the rendered
   * form maps, the servers its implementation runs. An agent's Claude-form MCP
   * names of these servers map to pi-subagents `mcp:` entries; every other
   * `mcp__` name is dropped, so a caller leaves out a server the
   * implementation cannot run.
   */
  mcpServerNames?: readonly string[] | undefined;
  /**
   * D-PO5-04: the declared names of the MCP servers whose text names an option.
   * Such a server can run in memory, so the adapter form excludes a denied tool
   * of it under each name that the tool can have.
   */
  optionServerNames?: ReadonlySet<string> | undefined;
  /**
   * MGRT-01: the MCP implementation whose grant form the file gets: the
   * `mcp:` selectors, the per-tool `excludeTools` names, and the D-CF6-10
   * async warning. Absent means the adapter form.
   */
  mcpImplementation?: McpImplementationId | undefined;
  /**
   * D-CF4-04: the preloads the stage read, keyed by generated skill name. A
   * known `skills:` reference with no entry stays a `skills:` entry.
   */
  skillPreloads?: ReadonlyMap<string, SkillPreload> | undefined;
}

function childSettings(raw: RawAgentFrontmatter): {
  claudeWorktree?: true;
  maxTurns?: number;
  autoCompactWindow?: number;
  cacheTtl?: "5m" | "1h";
} {
  const maxTurns = Number(raw.maxTurns);
  const window = Number(raw.autoCompactWindow);
  const cacheTtl = raw.experimental;
  return {
    ...(raw.isolation === "worktree" && { claudeWorktree: true }),
    ...(Number.isSafeInteger(maxTurns) && maxTurns > 0 && { maxTurns }),
    ...(Number.isSafeInteger(window) && window >= 100_000 && { autoCompactWindow: window }),
    ...((cacheTtl === "5m" || cacheTtl === "1h") && { cacheTtl }),
  };
}

/**
 * AG-7 / PI-10 / D-08 corollary: pure conversion. Performs all field
 * mappings, substitutes ${CLAUDE_PLUGIN_ROOT}/${CLAUDE_PLUGIN_DATA} in the
 * body via shared/vars.ts, and assembles the file content via the
 * frontmatter emitter.
 *
 * An empty explicit list grants no tools. Only a list of unknown names
 * prevents the agent from starting.
 */
export function convertAgent(input: ConvertAgentInput): ConvertedAgent {
  const {
    pluginName,
    prefix,
    pluginRoot,
    pluginDataDir,
    knownSkills,
    referenceNames,
    discovered,
    sourceHash,
    projectDir,
    options,
    mcpServerNames,
    optionServerNames,
    mcpImplementation = "adapter",
  } = input;
  const { raw, body, sourceName, generatedName, sourcePath } = discovered;

  // AG-1a: the name the file DECLARES, which is not the name it is stored
  // under. `generatedName` stays the basename so the AG-5 ownership marker
  // keeps matching; `declaredName` is what pi-subagents takes as the agent's
  // localName and what the host workflow engine keys its agentType registry
  // on, so a bridged workflow's agent({ agentType }) call resolves.
  // D-CF4-01: a nested file's folders name it as Claude Code does,
  // `<plugin>:<folder>...:<name>`.
  const declaredName = declaredAgentName(prefix, sourceName, discovered.namespace);

  const warnings: string[] = [];

  // 1. Description (with fallback)
  const { description, sourceDescriptionMissing } = agentDescription(raw, prefix);
  if (sourceDescriptionMissing) {
    warnings.push("source description was missing or empty -- using fallback");
  }

  // 2. Model mapping (D-CPL4-01)
  const modelResult = modelMappingOf(raw.model);

  // 3. Tools mapping
  const memory = agentMemory(prefix, discovered);
  const toolsResult = mapTools(
    raw.tools,
    raw.disallowedTools,
    buildMcpGrants(prefix, mcpServerNames, optionServerNames, mcpImplementation),
    memoryTools(raw.memory),
    mcpImplementation,
  );

  warnings.push(...cancelledDenyWarnings(raw.disallowedTools), ...toolsResult.warnings);
  const backgroundForMcp = runsMcpTools(toolsResult, mcpServerNames);
  if (backgroundForMcp) {
    warnings.push(mcpAsyncWarning(mcpImplementation));
  }

  // 4. Thinking / effort mapping
  const thinkingResult = mapThinking(raw.thinking, raw.effort);
  if (thinkingResult.warning !== undefined) {
    warnings.push(thinkingResult.warning);
  }

  // The names that this install stages, for the `skills:` value and the body.
  const installedNames: InstalledReferenceNames = referenceNames ?? {
    skills: knownSkills,
    skillsByFolderName: new Map<string, string>(),
    commands: [],
    workflows: [],
  };

  // 5. Skills mapping (D-CF4-04: preloaded skills are inlined or skipped)
  const skillsResult = mapSkills(
    raw.skills,
    prefix,
    knownSkills,
    installedNames.skillsByFolderName,
    input.skillPreloads ?? new Map(),
  );
  warnings.push(...skillsResult.warnings);

  // 6. Dropped fields (anything in source frontmatter that isn't supported).
  const droppedFields = droppedSourceFields(raw, memory);
  warnings.push(...droppedFieldWarnings(droppedFields, declaredName));

  // 7. Substitute plugin variables in the body (PI-10).
  // D-08 corollary: the shared primitive sides with PI-10 -- agents DO get
  // substitution.
  // SUB-02: projectDir is scope-gated upstream (agents/stage.ts). Agents are
  // not skill-scoped, so no skillDir is supplied and ${CLAUDE_SKILL_DIR} stays
  // literal via the helper's pass-through.
  // An option reference stays as written here. Its value goes in last, after
  // the names in the body are rewritten and the preloads are added, so no step
  // reads a value (D-PO2-05).
  const substitutedBody = substituteClaudeVars(body, {
    pluginRoot,
    pluginData: pluginDataDir,
    projectDir,
  });

  const convertedBody = rewriteMarkdownReferences(substitutedBody, prefix, installedNames);

  // 8. Hand off to the frontmatter emitter for final assembly. From here on,
  //    parser-safety (YAML quote-flipping, newline normalization, field
  //    ordering) lives behind a single seam. The frontmatter block comes
  //    from the same fields, so the file is that block followed by the body
  //    (MGRT-01). The body with its line feeds is the template that takes the
  //    option values, so no value reaches the block (D-PO2-06).
  const emitted = {
    frontmatter: {
      name: declaredName,
      description,
      // pi-subagents splits aliases at commas, which would create unrelated names.
      aliases: generatedName.includes(",") ? [] : [generatedName],
      ...optionalModel(modelResult.emit),
      ...toolsFields(toolsResult),
      ...optionalThinking(thinkingResult.emit),
      ...childSettings(raw),
      skills: skillsResult.emit,
      ...(skillsResult.qualified.length > 0 && { qualifiedSkills: skillsResult.qualified }),
      ...(thinkingResult.numeric && { numericEffort: thinkingResult.numeric }),
      inheritSkills: toolsResult.inheritSkills,
      omitClaudeMd: raw.omitClaudeMd === "true",
      ...((backgroundForMcp || isTrueBackground(raw.background)) && { async: true }),
      ...(memory !== undefined && { memory }),
    },
    provenance: {
      pluginName,
      sourceName,
      sourcePath,
      ...(modelResult.originalModel !== undefined && { originalModel: modelResult.originalModel }),
      droppedFields,
      droppedTools: toolsResult.dropped,
      warnings,
    },
  };
  const frontmatter = emitGeneratedAgentFrontmatter(emitted);
  const template = emitGeneratedAgentFile({
    ...emitted,
    body: bodyWithPreloads(convertedBody, skillsResult.inline),
  }).slice(frontmatter.length);
  const optionBody = stagedOptionBody(template, options);

  return {
    sourceName,
    generatedName,
    declaredName,
    sourcePath,
    fileContent: frontmatter + optionBody.body,
    frontmatter,
    ...(optionBody.stored !== undefined && { optionBody: optionBody.stored }),
    sourceHash,
    droppedFields,
    droppedTools: toolsResult.dropped,
    warnings,
    ...(modelResult.originalModel !== undefined && { originalModel: modelResult.originalModel }),
  };
}

/**
 * D-RG15-01 / D-RG15-02: the memory field of an agent whose `memory` is
 * exactly `project` or `user`. pi-subagents has no `local` scope, and a value
 * that is not one of the two, in its letter case and spaces too, gives no
 * field and stays a dropped field. The folder follows the agent name.
 * A new name starts without the old notes (D-CPL5-01, D-RG15-01).
 */
function agentMemory(
  prefix: string,
  discovered: DiscoveredAgent,
): GeneratedMemoryField | undefined {
  const scope = discovered.raw.memory;
  if (scope !== "project" && scope !== "user") {
    return undefined;
  }

  return {
    scope,
    path: agentMemoryPath(prefix, discovered.sourceName, discovered.namespace),
  };
}

/** The source fields that nothing converts, `memory` only when it gives no field. */
function droppedSourceFields(
  raw: RawAgentFrontmatter,
  memory: GeneratedMemoryField | undefined,
): string[] {
  return Object.keys(raw).filter(
    (key) =>
      (key === "isolation" && raw.isolation !== "worktree") ||
      (!SUPPORTED_SOURCE_FIELDS.has(key) && (key !== "memory" || memory === undefined)),
  );
}

/**
 * D-CF4-05: whether the source asks for a background launch, through
 * `background` set to `true` or `"true"`, which the YAML reader both hands
 * over as the text `true` (D-PG7-05). Such an agent gets `async: true`.
 * D-PG3-01 amends D-CF4-05: any other agent gets no `async` key, so
 * pi-subagents and its user configuration choose the launch mode.
 * Residual: a pi-subagents call can still ask for either launch mode, where
 * Claude Code forces the background for `background: true`.
 *
 * D-CF6-10 amends D-CF4-05: an agent that runs plugin MCP tools always gets
 * `async: true`, even for `background: false`. pi-subagents loads no
 * ambient extension, pi-mcp-adapter among them, into a foreground child
 * (its docs/agents.md), so a foreground launch could not reach the tools.
 */
function isTrueBackground(rawBackground: unknown): boolean {
  return rawBackground === "true";
}

/**
 * An explicit list that maps an `mcp:` entry, or an omitted list, which
 * grants the ambient tools, in a plugin that writes MCP servers, unless the
 * agent denies every MCP tool (D-RG17-08).
 */
function runsMcpTools(
  toolsResult: ToolMappingResult,
  mcpServerNames: readonly string[] | undefined,
): boolean {
  if (toolsResult.omitted) {
    return (mcpServerNames ?? []).length > 0 && !toolsResult.excludeTools.includes(EVERY_MCP_TOOL);
  }

  return toolsResult.mapped.some((name) => name.startsWith("mcp:"));
}

function optionalModel(model: string | undefined): { model?: string } {
  return model === undefined ? {} : { model };
}

function toolsFields(result: ToolMappingResult): GeneratedToolsFields {
  if (result.omitted) {
    return {
      ...excludeToolsField(result.excludeTools),
      ...(result.deniedMcpServers.length > 0 ? { deniedMcpServers: result.deniedMcpServers } : {}),
      ...(result.allowNestedSubagents && { allowNestedSubagents: true }),
    };
  }

  return {
    tools: result.mapped,
    ...excludeToolsField(result.excludeTools),
    ...(result.unknownTools !== undefined ? { unknownTools: result.unknownTools } : {}),
  };
}

function excludeToolsField(names: readonly string[]): {
  readonly excludeTools?: readonly [string, ...string[]];
} {
  const [first, ...rest] = names;
  return first === undefined ? {} : { excludeTools: [first, ...rest] };
}

/**
 * #179: targeted guidance for dropped fields that read like conversion gaps
 * but are upstream-parity drops. Claude Code's sub-agents documentation
 * states plugin subagents do not support `hooks`, `mcpServers`, or
 * `permissionMode` (the fields are ignored when agents load from a plugin),
 * and `allowed-tools` is a slash-command field absent from the agent
 * frontmatter schema. Dropping them here matches upstream, so each warning
 * points at the mechanism that does work instead. GUIDED_DROPPED_FIELDS is
 * derived from this table, which keeps the stage layer's generic
 * `dropped fields:` summary and these warnings in lockstep.
 *
 * D-CF4-05: Claude Code also ignores `initialPrompt`, `observer`,
 * `observerMessage`, and `observeSubagents` for plugin agents, with a
 * warning of its own, so each gets the same guided warning. It ignores
 * `observeToolResults` there too, and that field stays in the generic line.
 * The generic line lists `color` and unsupported values of `isolation` and
 * `memory` (D-RG15-01, D-RG15-02).
 */
function pluginIgnoredFieldWarning(field: string): string {
  return `agent-level \`${field}\` is not converted -- dropped (Claude Code ignores it for plugin agents too).`;
}

const GUIDED_DROPPED_FIELD_WARNINGS: Readonly<Record<string, (declaredName: string) => string>> =
  Object.freeze({
    "allowed-tools": (): string =>
      "`allowed-tools` is a slash-command field, not an agent frontmatter field -- dropped (Claude Code ignores it on agents too). Declare `tools:` in the source agent instead.",
    mcpServers: (declaredName: string): string =>
      "agent-level `mcpServers` is not converted -- dropped (Claude Code ignores it for plugin agents too). " +
      `To grant this agent MCP tools, set subagents.agentOverrides["${declaredName}"].tools ` +
      "(e.g. read,bash,mcp:<server>) in Pi settings.",
    permissionMode: (): string =>
      "agent-level `permissionMode` is not converted -- dropped (Claude Code ignores it for plugin agents too).",
    hooks: (): string =>
      "agent-level `hooks` is not converted -- dropped (Claude Code ignores it for plugin agents too; plugin-level hooks/hooks.json still installs).",
    initialPrompt: (): string => pluginIgnoredFieldWarning("initialPrompt"),
    observer: (): string => pluginIgnoredFieldWarning("observer"),
    observerMessage: (): string => pluginIgnoredFieldWarning("observerMessage"),
    observeSubagents: (): string => pluginIgnoredFieldWarning("observeSubagents"),
  });

/**
 * #179: dropped fields that carry a targeted warning from the table above.
 * The stage layer's generic `dropped fields:` summary line skips these so
 * the user is not told about the same field twice.
 */
export const GUIDED_DROPPED_FIELDS: ReadonlySet<string> = new Set(
  Object.keys(GUIDED_DROPPED_FIELD_WARNINGS),
);

function droppedFieldWarnings(droppedFields: readonly string[], declaredName: string): string[] {
  const warnings: string[] = [];
  for (const [field, warningFor] of Object.entries(GUIDED_DROPPED_FIELD_WARNINGS)) {
    if (droppedFields.includes(field)) {
      warnings.push(warningFor(declaredName));
    }
  }

  return warnings;
}

function optionalThinking(thinking: string | undefined): { thinking?: string } {
  return thinking === undefined ? {} : { thinking };
}
