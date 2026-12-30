// bridges/hooks/gateway-servers.ts
//
// The servers in memory that a call of pi-mcp-adapter's gateway `mcp` can reach
// when it names no server (D-PO5-04). The adapter then looks for the tool in all
// its servers: first a tool with exactly the name that the adapter shows, then
// the one server whose tool has the spelling as its own name, then the server
// whose name starts the spelling. It refuses a call that fits two servers.
//
// Only the adapter knows the tools of each server. Pi's tool list is no proof that
// a server does not have a tool: under the adapter's setting `freezeDirectTools` it
// never holds a tool of a server in memory, and Pi leaves out each tool that an
// agent or the user excluded, which the adapter still calls. So the list can only
// show that a tool exists, and every server in memory counts for a call that does
// not show its server. A hook that runs for a server that the call does not reach
// is the smaller harm: a guard must not be passed.

import {
  isProxiedTool,
  MCP_PROXY_TOOL,
  SEGMENT_SEPARATOR,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { spellingNamesServer } from "../../domain/components/hooks/proxied-tool-names.ts";
import { adapterProxyName } from "../../domain/mcp-implementation.ts";

import type { ExtensionAPI } from "../../platform/pi-api.ts";

// Whether Pi lists `tool` under exactly the name that the adapter shows of it. A
// name that starts with the tool's namespace is Pi's own form: it has `_` for other
// characters, so the adapter can show another name, and the text can then be the own
// name of a tool of another server.
function hasShownName({
  name,
  namespace,
}: ReturnType<ExtensionAPI["getAllTools"]>[number]): boolean {
  return namespace === undefined || !name.startsWith(`${namespace.name}${SEGMENT_SEPARATOR}`);
}

/** The servers in memory that a gateway call without a server can reach (D-PO5-04). */
export interface GatewayServers {
  readonly keys: readonly string[];
  /** Whether the call can reach no server but the one in `keys`. */
  readonly certain: boolean;
}

/**
 * The servers among `keys`, the servers in memory, that the adapter can reach for
 * `spelling`, a tool that a gateway call names without a server. `listed` is Pi's
 * tool list. A spelling that names one of the servers reaches only the servers
 * that it names, and exactly the name that the adapter shows of a listed tool from
 * its file reaches none. Any other spelling can reach every server. One server is
 * certain when the spelling names it, or when it is the only one and Pi lists the
 * tool for it: the adapter refuses a tool's own name that a second server has too.
 */
export function gatewayServers(
  spelling: string,
  keys: readonly string[],
  listed: ReturnType<ExtensionAPI["getAllTools"]>,
): GatewayServers {
  const named = keys.filter((key) => spellingNamesServer(key, spelling));
  if (named.length > 0) {
    return { keys: named, certain: named.length === 1 };
  }

  const adapterPath = listed.find(({ name }) => name === MCP_PROXY_TOOL)?.sourceInfo.path;
  const isShown = listed.some(
    (tool) => tool.name === spelling && tool.sourceInfo.path === adapterPath && hasShownName(tool),
  );
  if (isShown) {
    return { keys: [], certain: true };
  }

  const [only, second] = keys;
  const certain =
    only !== undefined &&
    second === undefined &&
    listed.some(
      ({ name, namespace }) =>
        namespace?.name === adapterProxyName(only) &&
        isProxiedTool(
          { piName: name, builtinServer: undefined, memoryServer: only },
          { serverKey: only, spelling },
        ),
    );
  return { keys, certain };
}
