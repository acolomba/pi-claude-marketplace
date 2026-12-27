// bridges/mcp/builtin-entry.ts
//
// Builds the config this extension registers with Pi's built-in MCP for one
// plugin MCP server (BLT-01, BLT-02). The closed table in
// `domain/mcp-builtin-translation.ts` maps the fields Claude Code reads, then
// `substitute.ts` injects `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` into a
// stdio `env` (MENV-01/02) and resolves Claude's variables with the built-in
// encoder. Nothing here writes a file: the config lives in Pi's session
// registry only (D-MB-04).

import path from "node:path";

import { mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { translateBuiltinMcpServer } from "../../domain/mcp-builtin-translation.ts";

import { BUILTIN_FIELD_ENCODER } from "./builtin-escape.ts";
import { isPlainObject } from "./marker.ts";
import { substituteAndInject, type McpSubstitutionContext } from "./substitute.ts";

import type { McpServerConfig } from "../../platform/pi-api.ts";

// Pi's two config forms: stdio needs a string `command`, http a string `url`.
// Pi validates the rest when the config is registered.
function isPiServerConfig(entry: object): entry is McpServerConfig {
  return (
    ("command" in entry && typeof entry.command === "string") ||
    ("url" in entry && typeof entry.url === "string")
  );
}

// Pi `createDefaultTransport` expands `~`, `~/...`, and on Windows
// `~\...` in `command` and in each `args` element to the home directory when
// it starts a stdio server. Claude Code passes them as written.
function piExpandsHome(value: string): boolean {
  return value === "~" || value.startsWith("~/") || value.startsWith(`~${path.sep}`);
}

function startsWithHome(config: McpServerConfig): boolean {
  if (!("command" in config)) {
    return false;
  }

  return [config.command, ...(config.args ?? [])].some(piExpandsHome);
}

/**
 * The config of one server as Claude Code would run it, or `undefined` for a
 * server that is not an object, has neither a string `command` nor a string
 * `url`, or is a stdio server whose resolved `command` or an `args` element
 * starts with a `~` that Pi would expand. The built-in profile blocks a
 * literal leading `~`; this catches one that a variable or a plugin option
 * resolved to.
 * D-PG10-21: a server that `mcpOptionBlock` blocks under `ctx.options` gets
 * no config either, so it is not registered, as the adapter stage holds back
 * its entry in `mcp-adapter.json` (D-PO1-05). D-PG10-12: every other server gets
 * each option's value in its fields, a secret included (D-PO5-01), and the
 * config holds it in memory only. This function judges the home path on the
 * resolved text, so `mcpOptionBlock` gets no environment.
 * `ctx.projectDir` is the session's working directory for both scopes,
 * because the registration happens per session.
 */
export function builtinServerConfig(
  server: unknown,
  ctx: McpSubstitutionContext,
  description: string | undefined,
): McpServerConfig | undefined {
  if (!isPlainObject(server) || mcpOptionBlock(server, ctx.options, undefined) !== undefined) {
    return undefined;
  }

  const { entry } = substituteAndInject(
    translateBuiltinMcpServer(server, description),
    ctx,
    BUILTIN_FIELD_ENCODER,
  );
  return isPiServerConfig(entry) && !startsWithHome(entry) ? entry : undefined;
}
