// bridges/hooks/gateway-servers.ts
//
// The servers in memory that a call of pi-mcp-adapter's gateway `mcp` can reach
// when it names no server (D-PO5-04). The adapter then looks for the tool in all
// its servers: first a tool with exactly the name that the adapter shows, then
// the one server whose tool has the spelling as its own name, then the server
// whose name starts the spelling. It refuses a call that fits two servers.
//
// Only the adapter knows the tools of each server. Pi lists the ones that the
// adapter gave it, and under the adapter's setting `freezeDirectTools` those are
// never the tools of a server in memory. So the answer holds each server that the
// tool can belong to. A hook that runs for a server that the call does not reach
// is the smaller harm: a guard must not be passed.

import {
  isProxiedTool,
  MCP_PROXY_TOOL,
  MCP_TOOL_PREFIX,
  SEGMENT_SEPARATOR,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  foldedToolText,
  spellingNamesServer,
} from "../../domain/components/hooks/proxied-tool-names.ts";
import { adapterProxyName } from "../../domain/mcp-implementation.ts";

import type { ExtensionAPI } from "../../platform/pi-api.ts";

// The names, folded, under which the adapter can show the tool of a server from
// its file to the model: Pi's name, and the server and the tool with one `_`
// between them.
function shownNames({
  name,
  namespace,
}: ReturnType<ExtensionAPI["getAllTools"]>[number]): readonly string[] {
  const start = `${namespace?.name ?? ""}${SEGMENT_SEPARATOR}`;
  if (namespace === undefined || !name.startsWith(start)) {
    return [foldedToolText(name)];
  }

  const shown = foldedToolText(`${namespace.name}_${name.slice(start.length)}`);
  return [foldedToolText(name), shown, shown.slice(MCP_TOOL_PREFIX.length)];
}

/**
 * The keys among `keys`, the servers in memory, that the adapter can reach for
 * `spelling`, a tool that a gateway call names without a server. `listed` is Pi's
 * tool list. A spelling that names one of the servers reaches only the servers
 * that it names, and the shown name of a tool from the adapter's file reaches none.
 * For any other spelling, a server leaves the answer when Pi lists tools of the
 * server and none of them is the tool.
 */
export function gatewayServers(
  spelling: string,
  keys: readonly string[],
  listed: ReturnType<ExtensionAPI["getAllTools"]>,
): readonly string[] {
  const named = keys.filter((key) => spellingNamesServer(key, spelling));
  if (named.length > 0) {
    return named;
  }

  const adapterPath = listed.find(({ name }) => name === MCP_PROXY_TOOL)?.sourceInfo.path;
  const shown = listed
    .filter(({ sourceInfo }) => sourceInfo.path === adapterPath)
    .flatMap(shownNames);
  if (shown.includes(foldedToolText(spelling))) {
    return [];
  }

  return keys.filter((key) => {
    const own = listed.filter(({ namespace }) => namespace?.name === adapterProxyName(key));
    return (
      own.length === 0 ||
      own.some(({ name }) =>
        isProxiedTool(
          { piName: name, builtinServer: undefined, memoryServer: key },
          { serverKey: key, spelling },
        ),
      )
    );
  });
}
