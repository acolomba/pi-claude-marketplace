// Install-state seeds shared by the owner tests of the two load-time
// environment shells, `plugin-path.ts` and `plugin-options.ts`.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { optionOwnerOf } from "../../extensions/pi-claude-marketplace/persistence/option-owner.ts";
import { STATE_SCHEMA_VERSION } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";

import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";

export function pluginRecord(resolvedSource: string, enabled: boolean): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource,
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled,
    provenance: "explicit",
    installedAt: "2026-08-31T00:00:00.000Z",
    updatedAt: "2026-08-31T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
  };
}

export function marketplaceRecord(
  name: string,
  scope: "user" | "project",
  sourceRoot: string,
  plugins: Record<string, PluginInstallRecord>,
): ExtensionState["marketplaces"][string] {
  return {
    name,
    scope,
    source: { kind: "path", raw: sourceRoot },
    addedFromCwd: sourceRoot,
    manifestPath: path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
    marketplaceRoot: sourceRoot,
    lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
    plugins,
  };
}

export function stateFor(
  scope: "user" | "project",
  sourceRoot: string,
  plugins: Record<string, PluginInstallRecord>,
): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      catalog: marketplaceRecord("catalog", scope, sourceRoot, plugins),
    },
  };
}

/**
 * The key under which the user's `claude-plugins.json` holds the option values
 * of the plugin `id`, whose marketplace is the folder `sourceRoot` (D-PO-06).
 */
export function savedKey(id: string, sourceRoot: string): string {
  const at = id.lastIndexOf("@");
  const origin = marketplaceRecord(id.slice(at + 1), "user", sourceRoot, {});
  return optionOwnerOf(id.slice(0, at), origin).key;
}

export async function seedState(extensionRoot: string, state: ExtensionState): Promise<void> {
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(path.join(extensionRoot, "state.json"), JSON.stringify(state), "utf8");
}
