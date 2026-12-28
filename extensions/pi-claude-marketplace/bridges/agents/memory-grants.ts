// bridges/agents/memory-grants.ts
//
// D-PO5-04: the form of a generated agent while a server that it grants runs
// without an entry in `mcp-adapter.json`. pi-subagents looks each `mcp:` entry of
// a tools list up in the config files of pi-mcp-adapter, so it refuses to start
// an agent that grants such a server. It can give the agent only the server's
// own tool, which reaches every tool of the server. So a grant of the whole
// server becomes that tool, and a grant that the tool would widen is left out.
//
// The memory form comes from the stored adapter form: the tools list and the
// denied tools stand in its block, so nothing else is stored to make it.

import { isDeepStrictEqual } from "node:util";

import { adapterProxyName, joinedAdapterToolName } from "../../domain/mcp-implementation.ts";
import { agentGrantLeftOut } from "../../shared/notification-mcp.ts";

import { readGeneratedAgentGrants, withGeneratedAgentGrants } from "./frontmatter.ts";

import type {
  AgentGrantForm,
  AgentMemoryForm,
  AgentsIndexRow,
} from "../../persistence/agents-index-io.ts";
import type { McpAgentGrantLeftOutNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";

/** The start of an entry of a tools list that names an MCP server, or one tool of it. */
const MCP_SELECTOR = "mcp:";

/**
 * The characters that pi-mcp-adapter keeps of a tool name that is too long. The
 * rest of such a name is a hash.
 */
const KEPT_TOOL_NAME_LENGTH = 55;

/** What an entry of a tools list grants of a server without an entry. */
interface MemoryServerGrant {
  readonly key: string;
  /** Absent when the entry grants the whole server. */
  readonly tool?: string;
}

function memoryServerGrant(
  entry: string,
  servers: ReadonlySet<string>,
): MemoryServerGrant | undefined {
  if (!entry.startsWith(MCP_SELECTOR)) {
    return undefined;
  }

  const selector = entry.slice(MCP_SELECTOR.length);
  const separator = selector.indexOf("/");
  if (separator === -1) {
    return servers.has(selector) ? { key: selector } : undefined;
  }

  const key = selector.slice(0, separator);
  return servers.has(key) ? { key, tool: selector.slice(separator + 1) } : undefined;
}

/**
 * Whether the agent denies the own tool of the server `key`, or a tool of it.
 * Two servers whose long names start alike cannot be told apart here. The grant
 * of both then goes, because an agent must not get a tool that it denies.
 */
function deniesToolOf(key: string, excludeTools: readonly string[]): boolean {
  const start = joinedAdapterToolName(key, "").slice(0, KEPT_TOOL_NAME_LENGTH);
  const ownTool = adapterProxyName(key);
  return excludeTools.some((name) => name === ownTool || name.startsWith(start));
}

/** The left-out tools of each server; none for a server whose whole grant is left out. */
function leftOutGrants(
  grants: readonly MemoryServerGrant[],
  wholeServers: ReadonlySet<string>,
): AgentMemoryForm["leftOut"] {
  const tools = new Map<string, string[]>();
  for (const { key, tool } of grants) {
    const named = tools.get(key) ?? [];
    if (tool !== undefined && !wholeServers.has(key)) {
      named.push(tool);
    }

    tools.set(key, named);
  }

  return Array.from(tools, ([server, named]) => ({ server, tools: named }));
}

/**
 * D-PO5-04: the form of an agent while the servers with the keys `servers` have
 * no entry, or `undefined` when the tools list of its adapter form `base` names
 * none of them. A grant of a whole server becomes the server's own tool, at the
 * same place. A grant of a single tool is left out, and so is a grant of a server
 * whose tool the agent denies, because the server's own tool would give the agent
 * more. When no tool is left, the form keeps the list of `base`: pi-subagents
 * refuses to start the agent then, and an empty list would give it every default
 * tool (AG-11).
 */
export function memoryGrantForm(
  base: AgentGrantForm,
  servers: ReadonlySet<string>,
): AgentMemoryForm | undefined {
  const { name, tools = [], excludeTools } = readGeneratedAgentGrants(base.frontmatter);
  const entries = tools.map((entry) => ({ entry, grant: memoryServerGrant(entry, servers) }));
  const grants = entries.flatMap(({ grant }) => grant ?? []);
  if (grants.length === 0) {
    return undefined;
  }

  const wholeServers = new Set(
    grants.filter(({ tool }) => tool === undefined).map(({ key }) => key),
  );
  const givenServers = new Set([...wholeServers].filter((key) => !deniesToolOf(key, excludeTools)));
  const keptTools = entries.flatMap(({ entry, grant }) => {
    if (grant === undefined) {
      return [entry];
    }

    return grant.tool === undefined && givenServers.has(grant.key)
      ? [adapterProxyName(grant.key)]
      : [];
  });
  const leftOut = leftOutGrants(
    grants.filter(({ key }) => !givenServers.has(key)),
    wholeServers,
  );
  const starts = keptTools.length > 0;
  const warnings = leftOut.map(
    (grant) => `the agent ${agentGrantLeftOut({ ...grant, ...grantStart(grant.server, starts) })}`,
  );
  return {
    frontmatter: withGeneratedAgentGrants(base.frontmatter, starts ? keptTools : tools, warnings),
    warnings: [...base.warnings, ...warnings],
    droppedTools: [...base.droppedTools],
    agent: name,
    leftOut,
    starts,
  };
}

/** What a text on a left-out grant says beside the server and its tools. */
function grantStart(
  server: string,
  starts: boolean,
): Pick<McpAgentGrantLeftOutNotice, "serverTool" | "starts"> {
  return { serverTool: adapterProxyName(server), starts };
}

/** D-PO5-04: one notice for each server that the agent of `form` does not get as it asks. */
export function leftOutNotices(
  owner: { readonly scope: Scope; readonly plugin: string },
  form: AgentMemoryForm,
): readonly McpAgentGrantLeftOutNotice[] {
  return form.leftOut.map((grant) => ({
    kind: "agent-grant-left-out",
    scope: owner.scope,
    plugin: owner.plugin,
    agent: form.agent,
    ...grant,
    ...grantStart(grant.server, form.starts),
  }));
}

/** The plugin of a scope whose options a save changed. */
export interface SavedOwner {
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
}

/**
 * D-PO5-04: the form that the file of `row` gets at the next start or `/reload`
 * after a save of `owner`, because the servers with the keys `servers` now run
 * without an entry. A row that records its form already gives nothing: the command
 * or the load that wrote that form told the user, and `info` still does. Nor does a
 * row of the built-in form, because Pi's built-in MCP has no server without an entry.
 */
function formAfterSave(
  { plugin, marketplace }: SavedOwner,
  row: AgentsIndexRow,
  servers: ReadonlySet<string>,
): AgentMemoryForm | undefined {
  if (
    row.plugin !== plugin ||
    row.marketplace !== marketplace ||
    row.mcpImplementation !== "adapter"
  ) {
    return undefined;
  }

  const base = row.mcpForms.adapter;
  const recorded = row.memoryForm ?? base;
  const form = memoryGrantForm(base, servers);
  return form?.frontmatter === recorded.frontmatter ? undefined : form;
}

/** D-PO5-04: the notices on the agents of `owner` that lose tools by a save. */
export function grantNoticesAfterSave(
  owner: SavedOwner,
  rows: readonly AgentsIndexRow[],
  servers: ReadonlySet<string>,
): readonly McpAgentGrantLeftOutNotice[] {
  return rows.flatMap((row) => {
    const form = formAfterSave(owner, row, servers);
    return form === undefined ? [] : leftOutNotices(owner, form);
  });
}

/**
 * D-PO5-04: the rows once each agent of `owner` stores the left-out grants that
 * `grantNoticesAfterSave` names, so the load that writes the file does not name them
 * again. A row whose agent loses nothing by this save stores none. It gives `rows`
 * itself when no row changes.
 */
export function withToldGrants(
  owner: SavedOwner,
  rows: readonly AgentsIndexRow[],
  servers: ReadonlySet<string>,
): readonly AgentsIndexRow[] {
  const next = rows.map((row) => {
    if (row.plugin !== owner.plugin || row.marketplace !== owner.marketplace) {
      return row;
    }

    const { toldLeftOut, ...rest } = row;
    const leftOut = formAfterSave(owner, row, servers)?.leftOut ?? [];
    if (isDeepStrictEqual(leftOut, toldLeftOut ?? [])) {
      return row;
    }

    return leftOut.length === 0 ? rest : { ...rest, toldLeftOut: leftOut };
  });
  return next.some((row, i) => row !== rows[i]) ? next : rows;
}

/**
 * D-PO5-04: the notices on the grants that the row `after` leaves out and the user
 * does not know of yet: the row `before` neither left them out nor stores that a save
 * named them.
 */
export function newLeftOutNotices(
  scope: Scope,
  before: AgentsIndexRow,
  { plugin, memoryForm }: AgentsIndexRow,
): readonly McpAgentGrantLeftOutNotice[] {
  if (memoryForm === undefined) {
    return [];
  }

  const known = [...(before.memoryForm?.leftOut ?? []), ...(before.toldLeftOut ?? [])];
  const leftOut = memoryForm.leftOut.filter(
    (grant) => !known.some((other) => isDeepStrictEqual(other, grant)),
  );
  return leftOutNotices({ scope, plugin }, { ...memoryForm, leftOut });
}
