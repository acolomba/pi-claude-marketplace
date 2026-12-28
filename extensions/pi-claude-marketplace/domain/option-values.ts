// domain/option-values.ts
//
// The rules for the value of a plugin option (D-PO1-02): when a value fits
// its option, which text a component then gets for a saved value, and which
// value a typed text saves. A value that does not fit has a sentence that says
// why. The sentence names the key and the declared rule and never the value
// (D-PO1-09).
//
// The module is in `domain/` because it is pure. It imports nothing from
// `user-config.ts`, whose resolver asks it for the text of each saved value.

import { optionStoreMember, type OptionStoreFile } from "../shared/option-remedies.ts";

/** The fields of a declared option that its value rules read. */
export interface OptionRule {
  readonly type: "string" | "number" | "boolean" | "directory" | "file";
  readonly options?: readonly string[];
  readonly multiple?: boolean;
  readonly sensitive?: boolean;
  readonly min?: number;
  readonly max?: number;
}

/** The rule of a saved key that no option declares: any text, or a list of texts. */
export const UNDECLARED_OPTION: OptionRule = { type: "string", multiple: true };

/** Whose saved values a lookup or a save asks for (D-PO-06). */
export interface OptionOwner {
  /** `<plugin>@<marketplace>`, for every text that a user reads. */
  readonly id: string;
  /** `<plugin>@<source>`, the key of the saved entry. */
  readonly key: string;
  /** The marketplace name that a save writes beside the options, for the reader only. */
  readonly marketplace: string;
}

/** What the secrets file holds for one plugin, or why it cannot be read (D-PO4-02). */
export type SavedSecrets =
  | { readonly kind: "unreadable"; readonly reason: string }
  | { readonly kind: "values"; readonly values: ReadonlyMap<string, unknown> };

/**
 * What the user saved for one plugin (D-PO1-01). The three arms say what
 * `claude-plugins.json` holds: nothing, the values in the order of the file, or
 * the reason why they cannot be read. `secrets` is there only when the secrets
 * file holds something for the plugin (D-PO4-02).
 */
export type SavedPluginOptions = (
  | { readonly kind: "none" }
  | { readonly kind: "unreadable"; readonly reason: string }
  | { readonly kind: "values"; readonly values: ReadonlyMap<string, unknown> }
) & { readonly secrets?: SavedSecrets };

/** The files that cannot be read for the plugin, `claude-plugins.json` first (D-PO4-02). */
export function unreadFilesOf(saved: SavedPluginOptions): readonly OptionStoreFile[] {
  return [
    ...(saved.kind === "unreadable" ? (["claude-plugins.json"] as const) : []),
    ...(saved.secrets?.kind === "unreadable" ? (["claude-plugins.secrets.json"] as const) : []),
  ];
}

/**
 * Why an option has no value although it may have a default (D-PO1-03):
 * `store` when the saved values in `file` cannot be read, `value` when the
 * saved value does not fit the option, and `length` when the saved value or the
 * default is too long for the process variable that carries it.
 */
export type RefusedOption =
  | { readonly cause: "store"; readonly reason: string; readonly file: OptionStoreFile }
  | { readonly cause: "value" | "length"; readonly reason: string };

/** The text that a component gets for a saved value, or why the value does not fit. */
export type SavedOptionText =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: string };

/** A typed value in the JSON type of its option. A secret is saved as its text (D-PO4-01). */
export type OptionValue = string | number | boolean;

/** The value that a typed text saves, or why the text does not fit. */
export type TypedOptionValue =
  | { readonly ok: true; readonly value: OptionValue }
  | { readonly ok: false; readonly reason: string };

/** The longest text of a value, in UTF-16 code units, as in Claude Code. */
const TEXT_LIMIT = 65_536;

/**
 * The longest string that Linux takes in the environment of a new process, in
 * bytes: the name, `=`, the value, and the null byte at the end. With a longer
 * one in Pi's environment, no child process of Pi starts. It holds on every
 * platform, so that a value works on all of them.
 */
const ENVIRONMENT_STRING_LIMIT = 131_072;

/** The words of a boolean value, compared in lower case, as in Claude Code. */
const BOOLEAN_WORDS: ReadonlyMap<string, boolean> = new Map([
  ["true", true],
  ["1", true],
  ["yes", true],
  ["on", true],
  ["false", false],
  ["0", false],
  ["no", false],
  ["off", false],
]);

/** Whether a process variable whose name has `nameLength` ASCII characters can hold `text`. */
export function fitsEnvironment(nameLength: number, text: string): boolean {
  return nameLength + "=".length + Buffer.byteLength(text) + 1 <= ENVIRONMENT_STRING_LIMIT;
}

/** The refusal of an option whose text no process variable can hold. */
export function longTextRefusal(key: string): RefusedOption {
  return {
    cause: "length",
    reason: `${key} is too long for an environment variable (over 128 KB).`,
  };
}

/** The limits that hold for the text of every option. */
function textRefusal(key: string, text: string): string | undefined {
  // No process variable can hold a null character, and the error that Node
  // gives for one repeats the value (D-PO1-09).
  if (text.includes("\0")) {
    return `${key} must not hold a null character.`;
  }

  if (/[\r\n]/.test(text)) {
    return `${key} must be a single line.`;
  }

  return text.length > TEXT_LIMIT ? `${key} is too long (over 64 KB).` : undefined;
}

function numberRefusal(key: string, option: OptionRule, trimmed: string): string | undefined {
  const { min = -Infinity, max = Infinity } = option;
  // `Number("")` is 0, so an empty text is refused before the conversion.
  const parsed = trimmed === "" ? Number.NaN : Number(trimmed);
  if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
    return undefined;
  }

  return option.min === undefined && option.max === undefined
    ? `${key}: It takes a number.`
    : `${key}: It takes a number between ${option.min ?? "-∞"} and ${option.max ?? "∞"}.`;
}

/** Says why `text` is no value of the option, or nothing for a text that fits. */
function optionTextRefusal(key: string, option: OptionRule, text: string): string | undefined {
  const refusal = textRefusal(key, text);
  if (refusal !== undefined) {
    return refusal;
  }

  const trimmed = text.trim();
  if (option.type === "number") {
    return numberRefusal(key, option, trimmed);
  }

  if (option.type === "boolean") {
    return BOOLEAN_WORDS.has(trimmed.toLowerCase())
      ? undefined
      : `${key} must be true or false (or 1/0, yes/no, on/off).`;
  }

  return option.options === undefined || option.options.includes(trimmed)
    ? undefined
    : `${key} must be one of: ${option.options.join(", ")}`;
}

function savedScalarText(key: string, option: OptionRule, value: unknown): SavedOptionText {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    return { ok: false, reason: `${key} must be a text, a number, or a boolean.` };
  }

  const text = String(value);
  const reason = optionTextRefusal(key, option, text);
  return reason === undefined ? { ok: true, text } : { ok: false, reason };
}

function savedListText(
  key: string,
  option: OptionRule,
  items: readonly unknown[],
): SavedOptionText {
  if (option.multiple !== true) {
    return { ok: false, reason: `${key} takes one value, not a list.` };
  }

  const texts: string[] = [];
  for (const item of items) {
    const saved = savedScalarText(key, option, item);
    if (!saved.ok) {
      return saved;
    }

    texts.push(saved.text);
  }

  const text = texts.join(",");
  const reason = textRefusal(key, text);
  return reason === undefined ? { ok: true, text } : { ok: false, reason };
}

/**
 * Gives the text of a value in `claude-plugins.json` that fits its option, or
 * why it does not fit. A list fits only an option with `multiple: true`, when
 * each item fits.
 */
export function savedOptionText(key: string, option: OptionRule, value: unknown): SavedOptionText {
  return Array.isArray(value)
    ? savedListText(key, option, value)
    : savedScalarText(key, option, value);
}

/**
 * Gives the text of a value in the secrets file that fits its option, or why it
 * does not fit. Every secret is one text, also for an option with
 * `multiple: true` (D-PO4-01).
 */
export function savedSecretText(key: string, option: OptionRule, value: unknown): SavedOptionText {
  return typeof value === "string"
    ? savedScalarText(key, option, value)
    : { ok: false, reason: `${key} must be a text in claude-plugins.secrets.json.` };
}

/** The refusal of an empty text, with each place where the user removes a saved value (D-PO4-03). */
function emptyTextSentence(key: string, files: readonly OptionStoreFile[]): string {
  const places = files.map((file) => `in "${optionStoreMember(file)}" in ${file}`);
  return (
    `${key} must not be empty. To remove a saved value, delete its key from the entry of the ` +
    `plugin ${places.join(" and ")}.`
  );
}

/** Says why a typed text gives no value, or nothing for a text that fits. */
function typedTextRefusal(
  key: string,
  option: OptionRule,
  text: string,
  files: readonly OptionStoreFile[],
): string | undefined {
  // The limits hold for the text as typed: a line end is refused at its end too.
  const refusal = textRefusal(key, text);
  if (refusal !== undefined) {
    return refusal;
  }

  const trimmed = text.trim();
  return trimmed === "" ? emptyTextSentence(key, files) : optionTextRefusal(key, option, trimmed);
}

/**
 * Gives the value that the typed `text` saves for the option, without the
 * spaces around it and in the JSON type of the option, or why the text does
 * not fit. `files` holds each file that has a saved value of the option, or the
 * one that a new value goes into when neither has one: the refusal of an empty
 * text sends the user there (D-PO4-02).
 */
export function typedOptionValue(
  key: string,
  option: OptionRule,
  text: string,
  files: readonly OptionStoreFile[],
): TypedOptionValue {
  const reason = typedTextRefusal(key, option, text, files);
  if (reason !== undefined) {
    return { ok: false, reason };
  }

  const trimmed = text.trim();
  if (option.type === "number") {
    return { ok: true, value: Number(trimmed) };
  }

  return {
    ok: true,
    value: option.type === "boolean" ? BOOLEAN_WORDS.get(trimmed.toLowerCase()) === true : trimmed,
  };
}
