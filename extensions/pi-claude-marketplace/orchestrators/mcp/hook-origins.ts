// Server origins for hook inputs. Keep names and scopes only. A scope here
// supplies neither a registration nor permission to call a server.
import path from "node:path";

import {
  ADAPTER_SERVER_KEYS,
  isFullDefinition,
  readMcpConfigDoc,
} from "../../bridges/mcp/adapter-doc.ts";
import { readMcpJsonDefinitions } from "../../bridges/mcp/builtin-overrides.ts";
import { CLAUDE_MARKETPLACE_MARKER_KEY, isPlainObject } from "../../bridges/mcp/marker.ts";
import { adapterProxyName } from "../../domain/mcp-implementation.ts";
import { locationsFor } from "../../persistence/locations.ts";

import type { HookMcpServer } from "../../bridges/hooks/payloads/tool-event-facts.ts";
import type { McpConfigDoc } from "../../bridges/mcp/adapter-doc.ts";
import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { Scope } from "../../shared/types.ts";

type Sources = Map<string, Scope | "plugin" | "omit">;

type Definitions = readonly [string, unknown][];

function recordDefinitions(origins: Sources, entries: Definitions, scope: Scope): void {
  for (const [name, entry] of entries) {
    if (isPlainObject(entry) && Object.hasOwn(entry, CLAUDE_MARKETPLACE_MARKER_KEY)) {
      origins.set(name, "plugin");
    } else {
      origins.set(name, scope);
    }
  }
}

function recordAdapterFile(origins: Sources, file: McpConfigDoc, scope: Scope): void {
  // An explicit import may replace any lower file's definitions. Do not open
  // host configs to find out which ones. This file's own entries win over it.
  if (Array.isArray(file.doc.imports) && file.doc.imports.length > 0) {
    origins.clear();
  }

  const entries = Object.entries(file.serverMaps.get(file.serverKey) ?? {});
  recordDefinitions(
    origins,
    entries.filter(([, entry]) => isFullDefinition(entry)),
    scope,
  );
}

async function adapterOrigins(
  cwd: string,
  trusted: boolean,
  projectImports: Definitions,
): Promise<Sources> {
  const origins: Sources = new Map();
  if (process.argv.some((arg) => arg === "--mcp-config" || arg.startsWith("--mcp-config="))) {
    return origins;
  }

  const exclusive = process.env.PI_MCP_CONFIG_MODE?.trim().toLowerCase() === "exclusive";
  const user = await readMcpConfigDoc(
    locationsFor("user", cwd).mcpAdapterJsonPath,
    ADAPTER_SERVER_KEYS,
  );
  recordAdapterFile(origins, user, "user");
  if (!trusted || exclusive) {
    return origins;
  }

  // An ancestor can have its own imports. Do not guess the origin of a
  // lower entry when the user opted into this extra search.
  const settings = user.doc.settings;
  if (
    isPlainObject(settings) &&
    Array.isArray(settings.ancestorConfigRoots) &&
    settings.ancestorConfigRoots.length > 0
  ) {
    origins.clear();
  }

  const [shared, project] = await Promise.all([
    readMcpConfigDoc(path.join(cwd, ".mcp.json"), ADAPTER_SERVER_KEYS),
    readMcpConfigDoc(locationsFor("project", cwd).mcpAdapterJsonPath, ADAPTER_SERVER_KEYS),
  ]);
  recordAdapterFile(origins, shared, "project");
  // Pi mcp.json is an import under the adapter, including a project file.
  for (const [name] of projectImports) {
    origins.set(name, "omit");
  }

  recordAdapterFile(origins, project, "project");
  return origins;
}

function lookup(origins: Sources, name: string): HookMcpServer | undefined | "omit" {
  const source = origins.get(name);
  if (source === "plugin") {
    return undefined;
  }

  return source === undefined || source === "omit" ? "omit" : { name, source };
}

/** Snapshots this session's direct definitions. Never infer a server from a tool name alone. */
export async function readHookMcpOrigins(
  cwd: string,
  trusted: boolean,
  {
    memoryServers,
    adapterServerNames,
  }: {
    readonly memoryServers?: ReadonlySet<string>;
    readonly adapterServerNames?: () => readonly string[];
  } = {},
): Promise<(tool: McpToolIdentity) => HookMcpServer | undefined | "omit"> {
  const builtin: Sources = new Map();
  const project = trusted ? readMcpJsonDefinitions(locationsFor("project", cwd).mcpJsonPath) : [];
  recordDefinitions(builtin, readMcpJsonDefinitions(locationsFor("user", cwd).mcpJsonPath), "user");
  recordDefinitions(builtin, project, "project");
  // A malformed file leaves the adapter's source uncertain. Keep the
  // built-in lookup available and never include config text in a diagnostic.
  const adapter = await adapterOrigins(cwd, trusted, project).catch((): Sources => new Map());
  return ({ builtinServer, reachedServer, memoryServer, adapterNamespace }) => {
    if (builtinServer !== undefined) {
      return builtin.has(builtinServer) ? lookup(builtin, builtinServer) : undefined;
    }

    if (memoryServer !== undefined) {
      return undefined;
    }

    if (reachedServer !== undefined) {
      return memoryServers?.has(reachedServer) ? undefined : lookup(adapter, reachedServer);
    }

    if (adapterNamespace === undefined) {
      return undefined;
    }

    // The adapter folds dashes to underscores. Its live status also lists
    // imported servers, which would be missing from our direct definitions.
    const names = (adapterServerNames?.() ?? []).filter(
      (name) => adapterProxyName(name) === adapterNamespace,
    );
    const [name] = names;
    return name !== undefined && names.length === 1 ? lookup(adapter, name) : "omit";
  };
}
