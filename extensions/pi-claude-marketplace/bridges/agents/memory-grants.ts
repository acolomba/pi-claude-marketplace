// bridges/agents/memory-grants.ts
//
// D-PO5-04: the form of a generated agent while a server that it grants runs
// without an entry in `mcp-adapter.json`. pi-subagents looks each `mcp:` entry of
// a tools list up in the config files of pi-mcp-adapter, so it refuses to start
// an agent that grants such a server. It can give the agent only the server's
// own tool, which reaches every tool of the server.
//
// The memory form comes from the stored adapter form: the tools list and the
// denied tools stand in its block, so nothing else is stored to make it.

import { adapterProxyName } from "../../domain/mcp-implementation.ts";

import { readGeneratedAgentGrants, withGeneratedAgentGrants } from "./frontmatter.ts";

import type { AgentGrantForm, AgentMemoryForm } from "../../persistence/agents-index-io.ts";

/**
 * D-PO5-04: the form of an agent while the servers with the keys `servers` have
 * no entry, or `undefined` when its adapter form `base` grants none of them. A
 * grant of a whole server becomes the server's own tool, at the same place. A
 * grant that pi-subagents cannot limit stays, and pi-subagents refuses to start
 * the agent.
 */
export function memoryGrantForm(
  base: AgentGrantForm,
  servers: ReadonlySet<string>,
): AgentMemoryForm | undefined {
  const { name, tools, excludeTools } = readGeneratedAgentGrants(base.frontmatter);
  const ownTools = new Map(
    [...servers]
      .map((key): readonly [string, string] => [`mcp:${key}`, adapterProxyName(key)])
      .filter(([, ownTool]) => !excludeTools.includes(ownTool)),
  );
  if (tools?.some((entry) => ownTools.has(entry)) !== true) {
    return undefined;
  }

  return {
    ...base,
    frontmatter: withGeneratedAgentGrants(
      base.frontmatter,
      tools.map((entry) => ownTools.get(entry) ?? entry),
      [],
    ),
    agent: name,
    leftOut: [],
    starts: true,
  };
}
