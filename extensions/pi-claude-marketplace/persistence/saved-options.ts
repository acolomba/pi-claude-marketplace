// persistence/saved-options.ts
//
// D-PO1-01: the one reader of the option values that a user saved. They stand
// under `pluginConfigs`, the plugin id, and `options` in the user scope's
// `claude-plugins.json`, in the shape of Claude Code's settings file. The
// reader takes the user scope's locations only, so no file of a project can
// set an option (OPTST-03).
//
// The config schema does not type `pluginConfigs`, so a bad entry never makes
// the whole config invalid. The reader checks the shape itself, and the unit it
// refuses is as small as it can be: the store, or the values of one plugin.
// Whether a single value fits its option is the rule of
// `domain/option-values.ts` (D-PO1-02).
//
// A reason names the file and the member and never a value (D-PO1-09).

import { basename } from "node:path";

import { ownValue } from "../shared/own-key.ts";

import { loadConfig } from "./config-io.ts";
import { missingPolicyFile } from "./config-merge.ts";

import type { SavedPluginOptions } from "../domain/option-values.ts";
import type { ScopedLocations } from "./locations.ts";

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

/** The values that the user saved, from one read of the store. */
export interface SavedOptions {
  /** What the user saved for the plugin `<plugin>@<marketplace>`. */
  readonly of: (pluginId: string) => SavedPluginOptions;
}

function isJsonObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unreadable(reason: string): SavedPluginOptions {
  return { kind: "unreadable", reason };
}

function savedFor(
  configs: Readonly<Record<string, unknown>>,
  pluginId: string,
  file: string,
): SavedPluginOptions {
  const entry = ownValue(configs, pluginId);
  if (entry === undefined) {
    return NOTHING_SAVED;
  }

  if (!isJsonObject(entry)) {
    return unreadable(`the entry "${pluginId}" of "pluginConfigs" in ${file} is not an object`);
  }

  const options = ownValue(entry, "options");
  if (options === undefined) {
    return NOTHING_SAVED;
  }

  return isJsonObject(options)
    ? { kind: "values", values: new Map(Object.entries(options)) }
    : unreadable(`"options" of "${pluginId}" in ${file} is not an object`);
}

/** Reads the saved option values of every plugin. It never throws and writes nothing. */
export async function readSavedOptions(user: ScopedLocations): Promise<SavedOptions> {
  const filePath = user.baseConfigJsonPath;
  const file = basename(filePath);
  const loaded = await loadConfig(filePath);
  if (loaded.status === "absent" && (await missingPolicyFile(filePath))) {
    return { of: () => NOTHING_SAVED };
  }

  if (loaded.status !== "valid") {
    return { of: () => unreadable(`${file} cannot be read`) };
  }

  const root: Readonly<Record<string, unknown>> = loaded.config;
  const configs = ownValue(root, "pluginConfigs");
  if (configs === undefined) {
    return { of: () => NOTHING_SAVED };
  }

  return isJsonObject(configs)
    ? { of: (pluginId) => savedFor(configs, pluginId, file) }
    : { of: () => unreadable(`"pluginConfigs" in ${file} is not an object`) };
}
