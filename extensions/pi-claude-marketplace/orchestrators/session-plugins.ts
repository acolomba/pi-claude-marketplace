import { componentPrefix } from "../domain/name.ts";
import { locationsFor } from "../persistence/locations.ts";
import { sessionRecords } from "../persistence/project-disables.ts";
import { isRecordedButDisabled, loadState } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import { recordedManifestBoundary, recordedServersSourceFor } from "./mcp/recorded-servers.ts";
import { projectScopeLoads } from "./scope-roots.ts";

import type { ManifestBoundary } from "../domain/manifest-containment.ts";
import type { ScopedLocations } from "../persistence/locations.ts";
import type { PluginInstallRecord } from "../persistence/state-io.ts";
import type { ExtensionContext } from "../platform/pi-api.ts";

/** An enabled plugin whose installed root still belongs to its source. */
export interface SessionPlugin {
  readonly boundary: ManifestBoundary;
  readonly id: string;
  readonly plugin: string;
  readonly marketplace: string;
  readonly prefix: string;
  readonly locations: ScopedLocations;
  readonly record: PluginInstallRecord;
}

async function pluginsIn(
  locations: ScopedLocations,
  projectLoads: boolean,
): Promise<SessionPlugin[]> {
  try {
    const state = await sessionRecords(
      await loadState(locations.extensionRoot),
      locations,
      projectLoads,
    );
    const plugins: SessionPlugin[] = [];
    for (const [name, market] of Object.entries(state.marketplaces)) {
      for (const [plugin, record] of Object.entries(market.plugins)) {
        if (isRecordedButDisabled(record) || record.dependencyDisabled) {
          continue;
        }

        const source = recordedServersSourceFor(locations, market, plugin);
        // eslint-disable-next-line no-await-in-loop -- check one installed root at a time
        const boundary = await recordedManifestBoundary(source);
        if (boundary !== undefined) {
          plugins.push({
            boundary,
            plugin,
            marketplace: name,
            id: `${plugin}@${name}`,
            prefix: componentPrefix(plugin, record),
            locations,
            record,
          });
        }
      }
    }

    return plugins;
  } catch {
    hookDebugLog(`Cannot read the ${locations.scope} plugins for session events`, "state");
    return [];
  }
}

/** Only persistent sessions accept plugin events. A project must also be trusted. */
export async function sessionPlugins(
  ctx: Pick<ExtensionContext, "mode" | "cwd" | "isProjectTrusted">,
): Promise<readonly SessionPlugin[]> {
  if (ctx.mode !== "tui" && ctx.mode !== "rpc") {
    return [];
  }

  const projectLoads = await projectScopeLoads(ctx.cwd, ctx.isProjectTrusted());
  const user = await pluginsIn(locationsFor("user", ctx.cwd), projectLoads);
  return projectLoads
    ? [...user, ...(await pluginsIn(locationsFor("project", ctx.cwd), true))]
    : user;
}
