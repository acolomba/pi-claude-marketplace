// domain/option-stores.ts
//
// D-PO1-01 / D-PO4-01: what the two files of the user hold for one plugin:
// `claude-plugins.json` under `pluginConfigs`, and `claude-plugins.secrets.json`
// under `pluginSecrets`. This module reads parsed content only. It imports no
// module that reads or writes a file, so a program can load it without the rest
// of the extension.
//
// Whether a value fits its option is the rule of `domain/option-values.ts`. The
// reader refuses a unit as small as it can be: the member of all plugins, or the
// entry of one plugin (D-PO4-02).
//
// A reason names the file and the member and never a value (D-PO1-09). Every
// text in the secrets file can be a secret (D-PO4-05).

import { ownValue } from "../shared/own-key.ts";

import type { OptionOwner, SavedPluginOptions, SavedSecrets } from "./option-values.ts";

/** The user scope's base config, which holds the saved values that are no secrets. */
const STORE_FILE = "claude-plugins.json";

const SECRETS_FILE = "claude-plugins.secrets.json";

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

/** What one read of the secrets file found. */
export type SecretsFile =
  | { readonly kind: "absent" }
  | { readonly kind: "unreadable"; readonly reason: string }
  | { readonly kind: "read"; readonly content: Readonly<Record<string, unknown>> };

/** The values that the user saved, from one read. */
export interface SavedOptions {
  /** What the user saved for the plugin of `owner`. */
  readonly of: (owner: OptionOwner) => SavedPluginOptions;
}

/** Tells whether a parsed value is an object with members, and not a list or null. */
export function isJsonObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unreadable(reason: string): SavedPluginOptions {
  return { kind: "unreadable", reason };
}

function savedFor(
  configs: Readonly<Record<string, unknown>>,
  owner: OptionOwner,
): SavedPluginOptions {
  const entry = ownValue(configs, owner.key);
  if (entry === undefined) {
    return NOTHING_SAVED;
  }

  if (!isJsonObject(entry)) {
    return unreadable(
      `the entry of ${owner.id} in "pluginConfigs" in ${STORE_FILE} is not an object`,
    );
  }

  const options = ownValue(entry, "options");
  if (options === undefined) {
    return NOTHING_SAVED;
  }

  return isJsonObject(options)
    ? { kind: "values", values: new Map(Object.entries(options)) }
    : unreadable(`"options" of ${owner.id} in ${STORE_FILE} is not an object`);
}

/** Judges the saved option values of every plugin in a user scope's base config, without the secrets. */
export function savedOptionsIn(config: Readonly<Record<string, unknown>>): SavedOptions {
  const configs = ownValue(config, "pluginConfigs");
  if (configs === undefined) {
    return { of: () => NOTHING_SAVED };
  }

  return isJsonObject(configs)
    ? { of: (owner) => savedFor(configs, owner) }
    : { of: () => unreadable(`"pluginConfigs" in ${STORE_FILE} is not an object`) };
}

/** The secrets of the plugin of `owner`, or nothing when the file holds none for it. */
export function secretsOf(file: SecretsFile, owner: OptionOwner): SavedSecrets | undefined {
  if (file.kind === "absent") {
    return undefined;
  }

  if (file.kind === "unreadable") {
    return file;
  }

  const secrets = ownValue(file.content, "pluginSecrets");
  if (secrets === undefined) {
    return undefined;
  }

  if (!isJsonObject(secrets)) {
    return { kind: "unreadable", reason: `"pluginSecrets" in ${SECRETS_FILE} is not an object` };
  }

  const entry = ownValue(secrets, owner.id);
  if (entry === undefined) {
    return undefined;
  }

  return isJsonObject(entry)
    ? { kind: "values", values: new Map(Object.entries(entry)) }
    : {
        kind: "unreadable",
        reason: `the entry "${owner.id}" of "pluginSecrets" in ${SECRETS_FILE} is not an object`,
      };
}
