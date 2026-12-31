import { loadPromptSettings } from "../persistence/config-merge.ts";
import { locationsFor } from "../persistence/locations.ts";

import { enabledPlugins } from "./installed-plugins.ts";
import { projectScopeLoads } from "./scope-roots.ts";

import type { OutputStyle } from "../domain/output-styles.ts";

/** Reads the user's choice separately so a forced style never overwrites it. */
export async function readOutputStyles(
  cwd: string,
  projectTrusted: boolean,
): Promise<{
  readonly styles: readonly OutputStyle[];
  readonly selected: string | undefined;
}> {
  const user = locationsFor("user", cwd);
  const project = (await projectScopeLoads(cwd, projectTrusted))
    ? locationsFor("project", cwd)
    : undefined;
  const [records, settings] = await Promise.all([
    enabledPlugins(user, project),
    loadPromptSettings(user, project),
  ]);
  return {
    styles: records.flatMap((record) => record.outputStyles ?? []),
    selected: settings.outputStyle,
  };
}

/** The first enabled plugin to force a style takes precedence over the saved choice. */
export function activeOutputStyle(
  styles: readonly OutputStyle[],
  selected: string | undefined,
): OutputStyle | undefined {
  return (
    styles.find((style) => style.forceForPlugin) ?? styles.find((style) => style.name === selected)
  );
}
