import { loadState } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import type { MaterializablePlugin } from "../domain/resolver-types.ts";
import type { ScopedLocations } from "../persistence/locations.ts";
import type { PluginInstallRecord } from "../persistence/state-io.ts";

async function enabledInScope(locations: ScopedLocations): Promise<PluginInstallRecord[]> {
  try {
    const { marketplaces } = await loadState(locations.extensionRoot);
    return Object.values(marketplaces)
      .flatMap(({ plugins }) => Object.values(plugins))
      .filter((plugin) => plugin.enabled);
  } catch {
    hookDebugLog(`Could not read the ${locations.scope} plugins for this prompt.`, "state");
    return [];
  }
}

/** Reads enabled plugins in load order. The caller omits an untrusted or shared project. */
export async function enabledPlugins(
  user: ScopedLocations,
  project: ScopedLocations | undefined,
): Promise<readonly PluginInstallRecord[]> {
  const records = await enabledInScope(user);
  return project === undefined ? records : records.concat(await enabledInScope(project));
}

/** Saves the prompt settings from the version that completed the install or update. */
export function installedPromptFields({
  mainAgent,
  outputStyles,
}: Pick<MaterializablePlugin, "mainAgent" | "outputStyles">): Pick<
  PluginInstallRecord,
  "mainAgent" | "outputStyles"
> {
  return {
    ...(mainAgent !== undefined && { mainAgent }),
    ...(outputStyles !== undefined && { outputStyles }),
  };
}
