// persistence/saved-options.ts
//
// D-PO1-01: the one reader of the option values that a user saved. They stand
// under `pluginConfigs` in the user scope's `claude-plugins.json`. The reader
// takes the user scope's locations only, so no file of a project can set an
// option (OPTST-03). `domain/option-stores.ts` finds the entry of a plugin by
// the source of its marketplace (D-PO-06).
//
// D-PO4-02: the reader joins the secrets of `secrets-io.ts` to what
// `claude-plugins.json` holds, so each consumer gets both with one read. Which
// of the two counts for an option is the rule of `domain/user-config.ts`.
//
// The config schema does not type `pluginConfigs`, so a bad entry never makes
// the whole config invalid. `domain/option-stores.ts` checks the shape of what
// was read and refuses a unit as small as it can be: the store, or the values of
// one plugin. Whether a single value fits its option is the rule of
// `domain/option-values.ts` (D-PO1-02).
//
// A reason names the file and the member and never a value (D-PO1-09).

import { savedOptionsIn, secretsOf, type SavedOptions } from "../domain/option-stores.ts";

import { loadConfig } from "./config-io.ts";
import { missingPolicyFile } from "./config-merge.ts";
import { loadSecretsFile } from "./secrets-io.ts";

import type { SavedPluginOptions } from "../domain/option-values.ts";
import type { ScopedLocations } from "./locations.ts";

export type { SavedOptions } from "../domain/option-stores.ts";

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

const STORE_UNREADABLE: SavedPluginOptions = {
  kind: "unreadable",
  reason: "claude-plugins.json cannot be read",
};

async function readConfigOptions(user: ScopedLocations): Promise<SavedOptions> {
  const filePath = user.baseConfigJsonPath;
  const loaded = await loadConfig(filePath);
  if (loaded.status === "absent" && (await missingPolicyFile(filePath))) {
    return { of: () => NOTHING_SAVED };
  }

  return loaded.status === "valid" ? savedOptionsIn(loaded.config) : { of: () => STORE_UNREADABLE };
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
    of: (owner) => {
      const secrets = secretsOf(secretsFile, owner);
      return { ...options.of(owner), ...(secrets === undefined ? {} : { secrets }) };
    },
  };
}
