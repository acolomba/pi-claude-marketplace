import { type Channel, parseChannels } from "./components/plugin.ts";
import { installedManifest } from "./installed-manifest.ts";
import { checkClaudeShape } from "./mcp-server-features.ts";
import { replaceUserConfigReferences } from "./user-config.ts";

import type { ManifestBoundary } from "./manifest-containment.ts";
import type { McpResolution } from "./mcp-resolution.ts";
import type { UserConfigOption, UserConfigSchema } from "./user-config.ts";

/** Lists declared channels. The caller must also check server ownership and user consent. */
export async function readChannels(root: string | ManifestBoundary): Promise<readonly string[]> {
  try {
    const manifest = await installedManifest(root);
    if (typeof manifest !== "object" || manifest === null || !("channels" in manifest)) {
      return [];
    }

    const channels: readonly Channel[] = parseChannels(manifest.channels) ?? [];
    return [...new Set(channels.map((channel) => channel.server))];
  } catch {
    // An unreadable plugin cannot authorize any channel.
    return [];
  }
}

// Saved options use server.key. Escape server names that cannot occupy that
// first segment, including a literal name that could equal an escaped one.
function optionPrefix(server: string): string {
  return /^[a-zA-Z0-9_-]+$/.test(server) && !server.startsWith("_channel_")
    ? server
    : "_channel_" + Buffer.from(JSON.stringify(server)).toString("base64url");
}

function channelServer(config: unknown, prefix: string, options: UserConfigSchema): unknown {
  const shape = checkClaudeShape(config);
  if (shape.kind !== "stdio" || shape.server.env === undefined) {
    return config;
  }

  const env = Object.entries(shape.server.env).map(([name, text]): [string, string] => [
    name,
    replaceUserConfigReferences(text, (key, reference) =>
      Object.hasOwn(options, key) ? "${user_config." + prefix + "." + key + "}" : reference,
    ),
  ]);
  return { ...shape.server, env: Object.fromEntries(env) };
}

/** Qualifies channel options like bundle options and updates only the bound server's environment. */
export function resolveChannels(declared: unknown, resolution: McpResolution): void {
  const fields = new Map<string, UserConfigOption>();
  for (const { server, displayName, options } of parseChannels(declared) ?? []) {
    if (
      !Object.hasOwn(resolution.declaredMcpServers, server) ||
      Object.keys(options).length === 0
    ) {
      continue;
    }

    const prefix = optionPrefix(server);
    for (const [key, option] of Object.entries(options)) {
      fields.set(prefix + "." + key, { ...option, title: displayName + " · " + option.title });
    }

    const config = channelServer(resolution.declaredMcpServers[server], prefix, options);
    resolution.declaredMcpServers[server] = config;
    if (Object.hasOwn(resolution.mcpServers, server)) {
      resolution.mcpServers[server] = config;
    }
  }

  if (fields.size > 0) {
    resolution.declaredUserConfig = {
      ...resolution.declaredUserConfig,
      ...Object.fromEntries(fields),
    };
  }
}
