// persistence/secrets-io.ts
//
// D-PO4-01: the one reader and the one writer of the secrets file,
// `claude-plugins.secrets.json` in the user scope, for the extension. The program
// `print-option.ts` reads the file too, through `domain/option-stores.ts` and with
// no module that writes (D-PO5-02). What an entry looks like and
// how a save changes it is the rule of `domain/option-stores.ts`: an entry goes
// by the plugin and the source of its marketplace, as in `claude-plugins.json`
// (D-PO-06), and its secrets stand in the member `options`.
//
// OPTST-04: every text in this file can be a secret. `jsonObjectIn` drops the
// error of the JSON parser, whose message holds a piece of the text, and the
// reader drops the error of a failed read. It gives a fixed reason that names the
// file and the member, and writes no debug line.
//
// One write replaces the secrets of every plugin. So a writer never reads the
// file itself: it takes the content that `loadSecretsFile` gave under the lock
// of the user scope, and a file that cannot be read has no content to give. The
// path must hold no link, because the atomic write would follow one and put the
// secrets where the link points (NFR-10).

import { readFile } from "node:fs/promises";

import {
  changedStore,
  jsonObjectIn,
  type EntryChange,
  type SecretsFile,
} from "../domain/option-stores.ts";
import { isMarketplaceOptions, type HostedManifestSource } from "../domain/source.ts";
import { atomicWriteSecretJson } from "../shared/atomic-json.ts";
import { assertPathInside } from "../shared/path-safety.ts";

import { missingPolicyFile } from "./config-merge.ts";
import { locationsFor, type ScopedLocations } from "./locations.ts";

import type { OptionOwner } from "../domain/option-values.ts";

const SECRETS_FILE = "claude-plugins.secrets.json";

const UNREADABLE_FILE: SecretsFile = {
  kind: "unreadable",
  reason: `${SECRETS_FILE} cannot be read`,
};

/** Reads the user's secrets file. It never throws, and it changes nothing. */
export async function loadSecretsFile(user: ScopedLocations): Promise<SecretsFile> {
  const filePath = user.secretsJsonPath;
  try {
    const content = jsonObjectIn(await readFile(filePath, "utf8"));
    return content === undefined ? UNREADABLE_FILE : { kind: "read", content };
  } catch {
    // The caught error can end up in a log, so it goes nowhere.
    return (await missingPolicyFile(filePath)) ? { kind: "absent" } : UNREADABLE_FILE;
  }
}

/**
 * D-PO4-02 / D-PO4-03: takes the keys of `remove` out of the entry of one plugin
 * and saves the texts of `set` there, in one write. Everything else in `content`
 * stays. The content of an absent file is `{}`. A level that is no object
 * throws, and nothing is written.
 */
export async function writePluginSecrets(
  user: ScopedLocations,
  content: Readonly<Record<string, unknown>>,
  owner: OptionOwner,
  change: EntryChange<string>,
): Promise<void> {
  const changed = changedStore(content, SECRETS_FILE, owner, change);
  await assertPathInside(user.scopeRoot, user.secretsJsonPath, SECRETS_FILE);
  await atomicWriteSecretJson(user.secretsJsonPath, changed);
}

/** Keeps each credential bound to the declaring scope and the exact request URL. */
function headerKey(locations: ScopedLocations, url: string): string {
  return JSON.stringify(["marketplaceHeaders", locations.scope, locations.scopeRoot, url]);
}

/** Reads stored headers only for a catalog whose declaration calls for them. */
export async function marketplaceHeaders(
  source: HostedManifestSource,
  locations: ScopedLocations,
): Promise<Record<string, string>> {
  if (!source.useStoredHeaders) {
    return {};
  }

  const file = await loadSecretsFile(locationsFor("user", locations.cwd));
  const value = file.kind === "read" ? file.content[headerKey(locations, source.url)] : undefined;
  const options = { headers: value };
  if (!isMarketplaceOptions(options) || !options.headers) {
    throw new Error("Marketplace headers unavailable");
  }

  return options.headers;
}

/** Replaces imported credentials under the caller's user lock, preserving unrelated secrets. */
export async function writeMarketplaceHeaders(
  locations: ScopedLocations,
  headers: ReadonlyMap<string, Record<string, string>>,
): Promise<void> {
  const user = locationsFor("user", locations.cwd);
  const file = await loadSecretsFile(user);
  if (file.kind === "unreadable") {
    throw new Error(file.reason);
  }

  const content: Record<string, unknown> = file.kind === "read" ? { ...file.content } : {};
  for (const [url, values] of headers) {
    content[headerKey(locations, url)] = values;
  }

  await assertPathInside(user.scopeRoot, user.secretsJsonPath, SECRETS_FILE);
  await atomicWriteSecretJson(user.secretsJsonPath, content);
}
