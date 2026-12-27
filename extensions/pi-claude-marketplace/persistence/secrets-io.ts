// persistence/secrets-io.ts
//
// D-PO4-01: the one reader of the secrets file, `claude-plugins.secrets.json`
// in the user scope. It has the shape of Claude Code's credentials file: a text
// for each option key, under `pluginSecrets` and the plugin id.
//
// OPTST-04: every text in this file can be a secret. The message of the JSON
// parser holds a piece of the text, and the message of a failed read can end up
// in a log. So the reader drops the error that it catches, gives a fixed reason
// that names the file and the member, and writes no debug line.
//
// Whether a value fits its option is the rule of `domain/option-values.ts`. The
// reader refuses a unit as small as it can be: the file, or the entry of one
// plugin (D-PO4-02).

import { readFile } from "node:fs/promises";

import { ownValue } from "../shared/own-key.ts";

import { missingPolicyFile } from "./config-merge.ts";

import type { SavedSecrets } from "../domain/option-values.ts";
import type { ScopedLocations } from "./locations.ts";

const SECRETS_FILE = "claude-plugins.secrets.json";

/** What one read of the secrets file found. */
export type SecretsFile =
  | { readonly kind: "absent" }
  | { readonly kind: "unreadable"; readonly reason: string }
  | { readonly kind: "read"; readonly content: Readonly<Record<string, unknown>> };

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
    return { kind: "unreadable", reason: `"pluginSecrets" in ${SECRETS_FILE} is not an object` };
  }

  const entry = ownValue(secrets, pluginId);
  if (entry === undefined) {
    return undefined;
  }

  return isJsonObject(entry)
    ? { kind: "values", values: new Map(Object.entries(entry)) }
    : {
        kind: "unreadable",
        reason: `the entry "${pluginId}" of "pluginSecrets" in ${SECRETS_FILE} is not an object`,
      };
}
