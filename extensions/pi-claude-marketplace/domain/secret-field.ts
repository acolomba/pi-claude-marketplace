// domain/secret-field.ts
//
// D-PO5-02: one value of an MCP server that holds a secret. The entry in
// `mcp-adapter.json` holds a command, and its argument is a `SecretField`: whose
// secret it is, the two files of the user, and the parts of the value. The
// program `print-option.ts` turns it into the text of the value when
// pi-mcp-adapter connects the server.
//
// The argument is no secret and it is not encrypted. It is base64url of a JSON
// text, so that no shell reads a character of it. It names a plugin with its
// source, so the program finds only what the user saved for that plugin
// (D-PO-06).
//
// The parts give the text that Pi's built-in MCP computes for the same value.
// pi-mcp-adapter expands nothing in the output of a command, so the program
// fills each variable itself, by the rule of the adapter: an unset variable gives
// its default, or nothing. The variable of an option holds the text that the
// adapter reads, with the split token in it, which the program takes out.
//
// The program loads this module at each connect, so it imports no parser of a
// manifest and no module that writes a file.

import { ADAPTER_SPLIT_TOKEN } from "../shared/session-env.ts";

import { fillOptionValue, ownEnvValue } from "./claude-variable-fill.ts";
import { isJsonObject, jsonObjectIn, savedSecretIn, type StoreTexts } from "./option-stores.ts";

import type { ClaudeEnv, FieldClass } from "./claude-variable-fill.ts";

/**
 * One piece of the value: a text, a variable with its default, the process
 * variable of an option that is no secret, or the place of a secret.
 */
export type SecretFieldPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "variable"; readonly name: string; readonly fallback?: string }
  | { readonly kind: "option"; readonly name: string }
  | { readonly kind: "secret"; readonly key: string };

/** What the program needs to know about one value. */
export interface SecretField {
  /** `OptionOwner.key` of the plugin, `<plugin>@<source>`. */
  readonly plugin: string;
  readonly secretsFile: string;
  readonly configFile: string;
  readonly fieldClass: FieldClass;
  readonly parts: readonly SecretFieldPart[];
}

/** The members that each kind of part must have. A variable can have `fallback` too. */
const PART_MEMBERS: ReadonlyMap<unknown, readonly string[]> = new Map([
  ["text", ["kind", "text"]],
  ["variable", ["kind", "name"]],
  ["option", ["kind", "name"]],
  ["secret", ["kind", "key"]],
]);

const FIELD_MEMBERS = ["plugin", "secretsFile", "configFile", "fieldClass", "parts"];

/** The argument of the program for `field`, in letters, digits, `-`, and `_` only. */
export function encodeSecretField(field: SecretField): string {
  return Buffer.from(JSON.stringify(field), "utf8").toString("base64url");
}

/** Whether `value` has each of `members` itself, and none but them and `optional`. */
function hasMembers(
  value: Readonly<Record<string, unknown>>,
  members: readonly string[],
  optional?: string,
): boolean {
  const names = Object.keys(value).filter((name) => name !== optional);
  return names.length === members.length && members.every((name) => Object.hasOwn(value, name));
}

function isPart(value: unknown): value is SecretFieldPart {
  if (!isJsonObject(value) || !Object.values(value).every((text) => typeof text === "string")) {
    return false;
  }

  const members = PART_MEMBERS.get(value.kind);
  return (
    members !== undefined &&
    hasMembers(value, members, value.kind === "variable" ? "fallback" : undefined)
  );
}

function isField(value: Readonly<Record<string, unknown>>): boolean {
  const { plugin, secretsFile, configFile, fieldClass, parts } = value;
  return (
    hasMembers(value, FIELD_MEMBERS) &&
    [plugin, secretsFile, configFile].every((text) => typeof text === "string") &&
    (fieldClass === "plain" || fieldClass === "remote") &&
    Array.isArray(parts) &&
    parts.every(isPart)
  );
}

/** The field of an argument, or nothing for a text that `encodeSecretField` does not write. */
export function decodeSecretField(argument: string): SecretField | undefined {
  const value = /^[\w-]+$/.test(argument)
    ? jsonObjectIn(Buffer.from(argument, "base64url").toString("utf8"))
    : undefined;
  return value !== undefined && isField(value) ? (value as unknown as SecretField) : undefined;
}

function secretText(
  field: SecretField,
  key: string,
  stores: StoreTexts,
  env: ClaudeEnv,
): string | undefined {
  const saved = savedSecretIn(stores, field.plugin, key);
  return saved === undefined || saved.trim() === ""
    ? undefined
    : fillOptionValue(saved, env, [field.fieldClass]);
}

/**
 * The text of the value, or nothing when a secret of it has no usable text or
 * when the whole text is blank. pi-mcp-adapter takes the spaces around the text
 * away and refuses a text that is then empty.
 */
export function secretFieldText(
  field: SecretField,
  stores: StoreTexts,
  env: ClaudeEnv,
): string | undefined {
  let text = "";
  for (const part of field.parts) {
    const piece =
      part.kind === "secret" ? secretText(field, part.key, stores, env) : knownText(part, env);
    if (piece === undefined) {
      return undefined;
    }

    text += piece;
  }

  return text.trim() === "" ? undefined : text;
}

function knownText(part: Exclude<SecretFieldPart, { kind: "secret" }>, env: ClaudeEnv): string {
  switch (part.kind) {
    case "text":
      return part.text;
    case "variable":
      return ownEnvValue(env, part.name) ?? part.fallback ?? "";
    case "option":
      return (ownEnvValue(env, part.name) ?? "").replaceAll(ADAPTER_SPLIT_TOKEN, "");
  }
}
