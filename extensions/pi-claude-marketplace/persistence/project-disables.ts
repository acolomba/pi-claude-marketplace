import { isDeclaredEnabled } from "./config-io.ts";
import { loadMergedScopeConfig } from "./config-merge.ts";
import { locationsFor } from "./locations.ts";

import type { MergedConfig } from "./config-merge.ts";
import type { ScopedLocations } from "./locations.ts";
import type { ExtensionState } from "./state-io.ts";

/** Lists the user plugins that the project's effective config turns off. */
export function projectDisables(config: MergedConfig): ReadonlySet<string> {
  return new Set(
    Object.entries(config.plugins)
      .filter(([, value]) => !isDeclaredEnabled(value.entry))
      .map(([key]) => key),
  );
}

/** Reads project overrides only when Pi trusts this project and the stores are distinct. */
export async function readProjectDisables(
  cwd: string,
  projectLoads: boolean,
): Promise<ReadonlySet<string>> {
  if (!projectLoads) {
    return new Set();
  }

  return projectDisables((await loadMergedScopeConfig(locationsFor("project", cwd))).merged);
}

/** Returns a view for this session. Never save this view to the user's installation record. */
export function withProjectDisables(
  state: ExtensionState,
  hidden: ReadonlySet<string>,
): ExtensionState {
  if (!hidden.size) {
    return state;
  }

  const view = structuredClone(state);
  for (const [marketplace, owner] of Object.entries(view.marketplaces)) {
    for (const [name, plugin] of Object.entries(owner.plugins)) {
      if (hidden.has(`${name}@${marketplace}`)) {
        plugin.enabled = false;
      }
    }
  }

  return view;
}

/** Applies the trusted project's choices to user records only. */
export async function sessionRecords(
  state: ExtensionState,
  locations: ScopedLocations,
  projectLoads: boolean,
): Promise<ExtensionState> {
  const hidden = await readProjectDisables(
    locations.cwd,
    projectLoads && locations.scope === "user",
  );
  return withProjectDisables(state, hidden);
}
