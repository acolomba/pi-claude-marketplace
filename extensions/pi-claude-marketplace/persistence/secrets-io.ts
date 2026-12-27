// persistence/secrets-io.ts
//
// D-PO4-01: the one reader and the one writer of the secrets file,
// `claude-plugins.secrets.json` in the user scope. The file has the shape of
// Claude Code's credentials file: a text for each option key, under
// `pluginSecrets` and the plugin id.
//
// OPTST-04: every text in this file can be a secret. The message of the JSON
// parser holds a piece of the text, and the message of a failed read can end up
// in a log. So the reader drops the error that it catches, gives a fixed reason
// that names the file and the member, and writes no debug line.
//
// One write replaces the secrets of every plugin. So a writer never reads the
// file itself: it takes the content that `loadSecretsFile` gave under the lock
// of the user scope, and a file that cannot be read has no content to give. The
// path must hold no link, because the atomic write would follow one and put the
// secrets where the link points (NFR-10).
//
// Whether a value fits its option is the rule of `domain/option-values.ts`. The
// reader refuses a unit as small as it can be: the file, or the entry of one
// plugin (D-PO4-02).

import { readFile } from "node:fs/promises";

import { atomicWriteSecretJson } from "../shared/atomic-json.ts";
import { ownValue } from "../shared/own-key.ts";
import { assertPathInside } from "../shared/path-safety.ts";

import { missingPolicyFile } from "./config-merge.ts";

import type { SavedSecrets } from "../domain/option-values.ts";
import type { ScopedLocations } from "./locations.ts";

const SECRETS_FILE = "claude-plugins.secrets.json";

/** What one read of the secrets file found. */
export type SecretsFile =
  | { readonly kind: "absent" }
  | { readonly kind: "unreadable"; readonly reason: string }
  | { readonly kind: "read"; readonly content: Readonly<Record<string, unknown>> };

const NOT_AN_OBJECT = `"pluginSecrets" in ${SECRETS_FILE} is not an object`;

function entryNotAnObject(pluginId: string): string {
  return `the entry "${pluginId}" of "pluginSecrets" in ${SECRETS_FILE} is not an object`;
}

const UNREADABLE_FILE: SecretsFile = {
  kind: "unreadable",
  reason: `${SECRETS_FILE} cannot be read`,
};

function isJsonObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads the user's secrets file. It never throws, and it changes nothing. */
export async function loadSecretsFile(user: ScopedLocations): Promise<SecretsFile> {
  const filePath = user.secretsJsonPath;
  try {
    const content: unknown = JSON.parse(await readFile(filePath, "utf8"));
    return isJsonObject(content) ? { kind: "read", content } : UNREADABLE_FILE;
  } catch {
    // The caught error can hold a piece of a secret, so it goes nowhere.
    return (await missingPolicyFile(filePath)) ? { kind: "absent" } : UNREADABLE_FILE;
  }
}

/** The secrets of the plugin `<plugin>@<marketplace>`, or nothing when the file holds none for it. */
export function secretsOf(file: SecretsFile, pluginId: string): SavedSecrets | undefined {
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
    return { kind: "unreadable", reason: NOT_AN_OBJECT };
  }

  const entry = ownValue(secrets, pluginId);
  if (entry === undefined) {
    return undefined;
  }

  return isJsonObject(entry)
    ? { kind: "values", values: new Map(Object.entries(entry)) }
    : {
        kind: "unreadable",
        reason: entryNotAnObject(pluginId),
      };
}

/** The `pluginSecrets` of a content, empty when it has none. The error names the member only. */
function pluginSecretsIn(
  content: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  const secrets = ownValue(content, "pluginSecrets");
  if (secrets === undefined) {
    return {};
  }

  if (!isJsonObject(secrets)) {
    throw new TypeError(NOT_AN_OBJECT);
  }

  return secrets;
}

/** Writes the content with `secrets` in the place of its `pluginSecrets`, which goes when empty. */
async function writePluginSecretsMember(
  user: ScopedLocations,
  content: Readonly<Record<string, unknown>>,
  secrets: Readonly<Record<string, unknown>>,
): Promise<void> {
  const members = new Map(Object.entries(content));
  if (Object.keys(secrets).length === 0) {
    members.delete("pluginSecrets");
  } else {
    members.set("pluginSecrets", secrets);
  }

  await assertPathInside(user.scopeRoot, user.secretsJsonPath, SECRETS_FILE);
  await atomicWriteSecretJson(user.secretsJsonPath, Object.fromEntries(members));
}

/**
 * D-PO4-06: deletes every secret of the listed plugins in one write. Every
 * other plugin and every other member of `content` stays.
 */
export async function deletePluginSecrets(
  user: ScopedLocations,
  content: Readonly<Record<string, unknown>>,
  pluginIds: readonly string[],
): Promise<void> {
  const kept = Object.entries(pluginSecretsIn(content)).filter(
    ([pluginId]) => !pluginIds.includes(pluginId),
  );
  await writePluginSecretsMember(user, content, Object.fromEntries(kept));
}

/** What one save changes in the secrets of one plugin. No key stands in both members. */
export interface SecretsChange {
  readonly set: ReadonlyMap<string, string>;
  readonly remove: readonly string[];
}

/**
 * D-PO4-02 / D-PO4-03: takes the keys of `remove` out of the entry of one plugin
 * and saves the texts of `set` there, in one write. A key that stands there keeps
 * its place, and a new one comes last. An entry with no key left goes, and every
 * other plugin and every other member of `content` stays. The content of an
 * absent file is `{}`.
 */
export async function writePluginSecrets(
  user: ScopedLocations,
  content: Readonly<Record<string, unknown>>,
  pluginId: string,
  { set, remove }: SecretsChange,
): Promise<void> {
  const secrets = pluginSecretsIn(content);
  const entry = ownValue(secrets, pluginId);
  if (entry !== undefined && !isJsonObject(entry)) {
    throw new TypeError(entryNotAnObject(pluginId));
  }

  const texts = new Map(Object.entries(entry ?? {}));
  for (const key of remove) {
    texts.delete(key);
  }

  for (const [key, text] of set) {
    texts.set(key, text);
  }

  const plugins = new Map(Object.entries(secrets));
  if (texts.size === 0) {
    plugins.delete(pluginId);
  } else {
    plugins.set(pluginId, Object.fromEntries(texts));
  }

  await writePluginSecretsMember(user, content, Object.fromEntries(plugins));
}
