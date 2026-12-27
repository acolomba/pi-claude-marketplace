// persistence/saved-options.ts
//
// D-PO1-01: the one reader of the option values that a user saved. They stand
// under `pluginConfigs`, the plugin id, and `options` in the user scope's
// `claude-plugins.json`, in the shape of Claude Code's settings file. The
// reader takes the user scope's locations only, so no file of a project can
// set an option (OPTST-03).
//
// D-PO4-02: the reader joins the secrets of `secrets-io.ts` to what
// `claude-plugins.json` holds, so each consumer gets both with one read. Which
// of the two counts for an option is the rule of `domain/user-config.ts`.
//
// The config schema does not type `pluginConfigs`, so a bad entry never makes
// the whole config invalid. The reader checks the shape itself, and the unit it
// refuses is as small as it can be: the store, or the values of one plugin.
// Whether a single value fits its option is the rule of
// `domain/option-values.ts` (D-PO1-02).
//
// A reason names the file and the member and never a value (D-PO1-09).

import { ownValue } from "../shared/own-key.ts";

import { loadConfig } from "./config-io.ts";
import { missingPolicyFile } from "./config-merge.ts";
import { loadSecretsFile, secretsOf } from "./secrets-io.ts";

import type { SavedPluginOptions } from "../domain/option-values.ts";
import type { ScopedLocations } from "./locations.ts";

/** The user scope's base config, which holds the saved values that are no secrets. */
const STORE_FILE = "claude-plugins.json";

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

/** The values that the user saved, from one read. */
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
): SavedPluginOptions {
  const entry = ownValue(configs, pluginId);
  if (entry === undefined) {
    return NOTHING_SAVED;
  }

  if (!isJsonObject(entry)) {
    return unreadable(
      `the entry "${pluginId}" of "pluginConfigs" in ${STORE_FILE} is not an object`,
    );
  }

  const options = ownValue(entry, "options");
  if (options === undefined) {
    return NOTHING_SAVED;
  }

  return isJsonObject(options)
    ? { kind: "values", values: new Map(Object.entries(options)) }
    : unreadable(`"options" of "${pluginId}" in ${STORE_FILE} is not an object`);
}

/** Judges the saved option values of every plugin in a user scope's base config, without the secrets. */
export function savedOptionsIn(config: Readonly<Record<string, unknown>>): SavedOptions {
  const configs = ownValue(config, "pluginConfigs");
  if (configs === undefined) {
    return { of: () => NOTHING_SAVED };
  }

  return isJsonObject(configs)
    ? { of: (pluginId) => savedFor(configs, pluginId) }
    : { of: () => unreadable(`"pluginConfigs" in ${STORE_FILE} is not an object`) };
}

async function readConfigOptions(user: ScopedLocations): Promise<SavedOptions> {
  const filePath = user.baseConfigJsonPath;
  const loaded = await loadConfig(filePath);
  if (loaded.status === "absent" && (await missingPolicyFile(filePath))) {
    return { of: () => NOTHING_SAVED };
  }

  return loaded.status === "valid"
    ? savedOptionsIn(loaded.config)
    : { of: () => unreadable(`${STORE_FILE} cannot be read`) };
}

/**
 * Reads the saved option values of every plugin, from `claude-plugins.json` and
 * from the secrets file. It never throws and writes nothing.
 */
export async function readSavedOptions(user: ScopedLocations): Promise<SavedOptions> {
  const [options, secretsFile] = await Promise.all([
    readConfigOptions(user),
    loadSecretsFile(user),
  ]);
  return {
    of: (pluginId) => {
      const secrets = secretsOf(secretsFile, pluginId);
      return { ...options.of(pluginId), ...(secrets === undefined ? {} : { secrets }) };
    },
  };
}
