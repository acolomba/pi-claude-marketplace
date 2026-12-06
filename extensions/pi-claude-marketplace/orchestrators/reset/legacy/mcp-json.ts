// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)
// orchestrators/reset/legacy/mcp-json.ts
//
// RST-05: releases 0.1.0 to 0.19.x wrote each plugin MCP server into the
// scope's `mcp.json`, beside the user's own servers. Reset recognizes and
// removes those entries itself, so it keeps working once the bridge stops
// reading that file. An entry is the extension's only through a well-formed
// `_piClaudeMarketplace` marker that names a plugin and a marketplace
// (AMIG-01); every other entry and every other top-level member is the user's.

import { rm } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";

import {
  PI_MCP_SERVER_KEYS,
  readMcpConfigDoc,
  type McpConfigDoc,
} from "../../../bridges/mcp/adapter-doc.ts";
import { markerOwnerOf } from "../../../bridges/mcp/marker.ts";
import { atomicWriteJson } from "../../../shared/atomic-json.ts";
import { McpConfigFileError } from "../../../shared/errors-bridges.ts";

import type { McpConfigNotice } from "../../../shared/notification-types.ts";
import type { Scope } from "../../../shared/types.ts";

function isUnmarked([, entry]: readonly [string, unknown]): boolean {
  return markerOwnerOf(entry) === undefined;
}

/**
 * RST-05: the scope's `mcp.json` read with Pi's grammar, when it holds at
 * least one marked entry. A missing or blank file, a non-object top level, an
 * absent `mcpServers`, or no marked entry gives `undefined`. Invalid JSONC and
 * a non-object `mcpServers` reject with `McpConfigFileError`, so the scope is
 * refused before any write (D-NBC-05).
 */
export async function readLegacyMcpJson(filePath: string): Promise<McpConfigDoc | undefined> {
  const config = await readMcpConfigDoc(filePath, PI_MCP_SERVER_KEYS).catch((err: unknown) => {
    if (err instanceof McpConfigFileError && err.defect === "top-level-not-object") {
      return undefined;
    }

    throw err;
  });
  const servers = config?.serverMaps.get("mcpServers") ?? {};
  return Object.entries(servers).every(isUnmarked) ? undefined : config;
}

/** The top level with every marked entry left out of each server map, in order. */
function withoutMarkedEntries(config: McpConfigDoc): Record<string, unknown> {
  const serverMaps = new Map<string, Readonly<Record<string, unknown>>>(config.serverMaps);
  return Object.fromEntries(
    Object.entries(config.doc).map(([key, member]) => {
      const servers = serverMaps.get(key);
      return [
        key,
        servers === undefined
          ? member
          : Object.fromEntries(Object.entries(servers).filter(isUnmarked)),
      ];
    }),
  );
}

/**
 * RST-05: removes every marked entry from the scope's `mcp.json`, whatever
 * plugin it names, and keeps every other entry and top-level member in its
 * place. When no server and no other member remains, the file is deleted;
 * otherwise it is written back atomically (NFR-1). Either way the user's
 * comments are gone, so a read that held one gives a `comments-dropped`
 * notice for the scope (AFILE-04). A write or delete error propagates.
 */
export async function removeLegacyMcpJsonEntries(
  filePath: string,
  config: McpConfigDoc,
  scope: Scope,
): Promise<readonly McpConfigNotice[]> {
  const kept = withoutMarkedEntries(config);
  if (isDeepStrictEqual(kept, { mcpServers: {} })) {
    await rm(filePath, { force: true });
  } else {
    await atomicWriteJson(filePath, kept);
  }

  return config.hadComments ? [{ kind: "comments-dropped", scope, file: "mcp.json" }] : [];
}
