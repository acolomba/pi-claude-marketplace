// domain/option-stores.ts
//
// D-PO1-01 / D-PO4-01: what the two files of the user hold for one plugin, and
// what a save changes there. `claude-plugins.json` keeps the values under
// `pluginConfigs`, and `claude-plugins.secrets.json` keeps the secrets under
// `pluginSecrets`. An entry has one form in both files (D-PO5-07): the owner's
// key, the member `marketplace`, and the member `options` with the values.
//
// D-PO-06: the key names the plugin and the source of its marketplace, so a
// plugin from another source with the same two names gets nothing. Nothing here
// looks an entry up by the name of a marketplace, not even when the source gives
// none: a second lookup would hand a secret to another source. The member
// `marketplace` is for the person who reads the file, and no lookup reads it.
//
// This module takes parsed content only. It imports no module that reads or
// writes a file, so a program can load it without the rest of the extension.
//
// Whether a value fits its option is the rule of `domain/option-values.ts`. The
// reader refuses a unit as small as it can be: the member of all plugins, or the
// entry of one plugin (D-PO4-02).
//
// A reason names the plugin, the file, and the member, and never a value
// (D-PO1-09). Every text in the secrets file can be a secret (D-PO4-05).

import { optionStoreMember, type OptionStoreFile } from "../shared/option-remedies.ts";
import { ownValue, setOwn } from "../shared/own-key.ts";

import {
  savedOptionText,
  savedSecretText,
  UNDECLARED_OPTION,
  type OptionOwner,
  type SavedPluginOptions,
  type SavedSecrets,
} from "./option-values.ts";

type JsonObject = Readonly<Record<string, unknown>>;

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

/**
 * The object in the JSON text of a file, or nothing for another text. The error
 * of the parser holds a piece of the text, so it goes nowhere (D-PO4-05).
 */
export function jsonObjectIn(text: string): Readonly<Record<string, unknown>> | undefined {
  try {
    const content: unknown = JSON.parse(text);
    return isJsonObject(content) ? content : undefined;
  } catch {
    return undefined;
  }
}

/** The three levels that lead to the values of one plugin. A level that the file lacks is absent. */
interface StoredLevels {
  readonly kind: "levels";
  readonly plugins?: JsonObject | undefined;
  readonly entry?: JsonObject | undefined;
  readonly options?: JsonObject | undefined;
}

/** Finds the levels of the plugin of `owner`, or says which one is no object. */
function levelsOf(
  content: JsonObject,
  file: OptionStoreFile,
  { id, key }: OptionOwner,
): StoredLevels | { readonly kind: "unreadable"; readonly reason: string } {
  const member = optionStoreMember(file);
  const plugins = ownValue(content, member);
  if (plugins !== undefined && !isJsonObject(plugins)) {
    return { kind: "unreadable", reason: `"${member}" in ${file} is not an object` };
  }

  const entry = ownValue(plugins, key);
  if (entry !== undefined && !isJsonObject(entry)) {
    return {
      kind: "unreadable",
      reason: `the entry of ${id} in "${member}" in ${file} is not an object`,
    };
  }

  const options = ownValue(entry, "options");
  if (options !== undefined && !isJsonObject(options)) {
    return { kind: "unreadable", reason: `"options" of ${id} in ${file} is not an object` };
  }

  return { kind: "levels", plugins, entry, options };
}

/** The values that `content` holds for the plugin of `owner`, or nothing when it has none. */
function valuesIn(
  content: JsonObject,
  file: OptionStoreFile,
  owner: OptionOwner,
): SavedSecrets | undefined {
  const levels = levelsOf(content, file, owner);
  if (levels.kind === "unreadable") {
    return levels;
  }

  return levels.options === undefined
    ? undefined
    : { kind: "values", values: new Map(Object.entries(levels.options)) };
}

/** Judges the saved option values of every plugin in a user scope's base config, without the secrets. */
export function savedOptionsIn(config: Readonly<Record<string, unknown>>): SavedOptions {
  return { of: (owner) => valuesIn(config, "claude-plugins.json", owner) ?? { kind: "none" } };
}

/** The secrets of the plugin of `owner`, or nothing when the file holds none for it. */
export function secretsOf(file: SecretsFile, owner: OptionOwner): SavedSecrets | undefined {
  switch (file.kind) {
    case "absent":
      return undefined;
    case "unreadable":
      return file;
    case "read":
      return valuesIn(file.content, "claude-plugins.secrets.json", owner);
  }
}

/** The object under `key` of `parent`, an empty one when the key is absent, or nothing for another value. */
function objectUnder(parent: JsonObject, key: string): JsonObject | undefined {
  const child = Object.hasOwn(parent, key) ? parent[key] : {};
  return isJsonObject(child) ? child : undefined;
}

/**
 * D-PO5-06: every secret of the file, whichever plugin it belongs to, or nothing
 * when a part of the file cannot be read. An absent file holds none. A value that
 * is no text is no secret of a plugin (D-PO4-01), so it is left out.
 */
export function secretTextsIn(file: SecretsFile): readonly string[] | undefined {
  if (file.kind !== "read") {
    return file.kind === "absent" ? [] : undefined;
  }

  const plugins = objectUnder(file.content, optionStoreMember("claude-plugins.secrets.json"));
  const stores = Object.values(plugins ?? {}).map((entry) =>
    isJsonObject(entry) ? objectUnder(entry, "options") : undefined,
  );
  return plugins !== undefined && stores.every((options) => options !== undefined)
    ? stores.flatMap((options) => Object.values(options).filter((text) => typeof text === "string"))
    : undefined;
}

/** The texts of the two files, `undefined` for one that cannot be read. */
export interface StoreTexts {
  readonly secrets: string | undefined;
  readonly config: string | undefined;
}

/** What `text` holds under `key` for the plugin of `ownerKey`, in a member of its own. */
function savedValueIn(
  text: string | undefined,
  file: OptionStoreFile,
  ownerKey: string,
  key: string,
): { readonly value: unknown } | undefined {
  const content = jsonObjectIn(text ?? "");
  const owner = { id: ownerKey, key: ownerKey, marketplace: "" };
  const saved = content === undefined ? undefined : valuesIn(content, file, owner);
  return saved?.kind === "values" && saved.values.has(key)
    ? { value: saved.values.get(key) }
    : undefined;
}

/**
 * D-PO5-02: the text of a secret, or nothing. `ownerKey` is `OptionOwner.key`,
 * the one part of an owner that the program of a server's entry knows, and the
 * secret is looked up nowhere else (D-PO-06). The value of the secrets file
 * comes first, also when it is no usable text (D-PO4-02). A secrets file that
 * cannot be read leaves the value of `claude-plugins.json`, as in
 * `resolveOptions`.
 */
export function savedSecretIn(
  stores: StoreTexts,
  ownerKey: string,
  key: string,
): string | undefined {
  const secret = savedValueIn(stores.secrets, "claude-plugins.secrets.json", ownerKey, key);
  const saved = secret ?? savedValueIn(stores.config, "claude-plugins.json", ownerKey, key);
  if (saved === undefined) {
    return undefined;
  }

  const textOf = secret === undefined ? savedOptionText : savedSecretText;
  const judged = textOf(key, UNDECLARED_OPTION, saved.value);
  return judged.ok ? judged.text : undefined;
}

/** What one save changes in the entry of one plugin. No key stands in both members. */
export interface EntryChange<Value> {
  readonly set: ReadonlyMap<string, Value>;
  readonly remove: readonly string[];
}

/** Puts `child` in its place in `parent`, or takes it out when nothing stands in it. */
function setOrDrop(parent: Record<string, unknown>, key: string, child: JsonObject): void {
  if (Object.keys(child).length === 0) {
    Reflect.deleteProperty(parent, key);
  } else {
    setOwn<unknown>(parent, key, child);
  }
}

/**
 * D-PO4-02 / D-PO5-07: the content of `file` with the entry of `owner` changed.
 * It takes the keys of `remove` out and saves the values of `set`. Every other
 * member of the file, of the entry, and of its options stays. A key that stands
 * there keeps its place, and a new one comes last. A level with nothing left in
 * it goes, and the member `marketplace` goes with the last option.
 *
 * It throws when a level is no object, because that is the user's own text. The
 * error is the reason that the reader gives.
 */
export function changedStore(
  content: Readonly<Record<string, unknown>>,
  file: OptionStoreFile,
  owner: OptionOwner,
  { set, remove }: EntryChange<unknown>,
): Record<string, unknown> {
  const levels = levelsOf(content, file, owner);
  if (levels.kind === "unreadable") {
    throw new TypeError(levels.reason);
  }

  const options: Record<string, unknown> = { ...levels.options };
  for (const key of remove) {
    Reflect.deleteProperty(options, key);
  }

  for (const [key, value] of set) {
    setOwn(options, key, value);
  }

  const entry: Record<string, unknown> = { ...levels.entry };
  if (Object.keys(options).length === 0) {
    Reflect.deleteProperty(entry, "marketplace");
  } else {
    entry.marketplace = owner.marketplace;
  }

  const plugins: Record<string, unknown> = { ...levels.plugins };
  const changed: Record<string, unknown> = { ...content };
  setOrDrop(entry, "options", options);
  setOrDrop(plugins, owner.key, entry);
  setOrDrop(changed, optionStoreMember(file), plugins);
  return changed;
}
