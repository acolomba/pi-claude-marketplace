// bridges/mcp/memory-route.ts
//
// D-PO5-01 / D-PO5-03: which servers of a plugin pi-mcp-adapter runs from its
// memory, with no entry in `mcp-adapter.json`. The stage of the servers, the
// sync of the entries, and the grants of the plugin's agents all ask this one
// function, so an entry and an agent never disagree about a server.

import { mcpOptionBlock, runsFromMemory } from "../../domain/claude-mcp-variables.ts";
import { remoteHeadersHelper } from "../../domain/mcp-server-features.ts";
import { generatedMcpServerKey } from "../../domain/name.ts";
import { declaredOptions } from "../../domain/user-config.ts";

import { withAdapterOptionValues } from "./adapter-escape.ts";

import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";

/**
 * D-PO5-01 / D-PO5-03: the generated keys of the servers of one plugin that run
 * without an entry: no option keeps the server from running, and a secret with a
 * value stands in its command, an argument, or its address. A blocked server is
 * not in the set, because it keeps a held-back entry. `servers` are pairs of a
 * declared name and the declared config, so a server can have the name
 * `__proto__`. `options` are as resolved: this function fills the variable names
 * inside their values, as pi-mcp-adapter gets them.
 */
export function memoryServerKeys(input: {
  readonly pluginName: string;
  readonly servers: Iterable<readonly [name: string, config: unknown]>;
  readonly options: ResolvedOptions | undefined;
  readonly env: ClaudeEnv;
}): ReadonlySet<string> {
  const { pluginName, servers, env } = input;
  const options =
    input.options === undefined
      ? undefined
      : declaredOptions(withAdapterOptionValues(input.options, env));
  const keys = [...servers]
    .filter(
      ([, config]) =>
        mcpOptionBlock(config, options, env) === undefined &&
        (remoteHeadersHelper(config) !== undefined || runsFromMemory(config, options)),
    )
    .map(([name]) => generatedMcpServerKey(pluginName, name));
  return new Set(keys);
}
