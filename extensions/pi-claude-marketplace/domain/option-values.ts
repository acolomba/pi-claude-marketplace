// domain/option-values.ts
//
// The rules for the value of a plugin option (D-PO1-02): when a value fits
// its option, and which text a component then gets. A value that does not fit
// has a sentence that says why. The sentence names the key and the declared
// rule and never the value (D-PO1-09).
//
// The module is in `domain/` because it is pure. It imports nothing from
// `user-config.ts`, whose resolver asks it for the text of each saved value.

/** The fields of a declared option that its value rules read. */
export interface OptionRule {
  readonly type: "string" | "number" | "boolean" | "directory" | "file";
  readonly options?: readonly string[];
  readonly multiple?: boolean;
  readonly sensitive?: boolean;
  readonly min?: number;
  readonly max?: number;
}

/**
 * What the user saved for one plugin (D-PO1-01): nothing, the values in the
 * order of the file, or the reason why they cannot be read.
 */
export type SavedPluginOptions =
  | { readonly kind: "none" }
  | { readonly kind: "unreadable"; readonly reason: string }
  | { readonly kind: "values"; readonly values: ReadonlyMap<string, unknown> };

/**
 * Why an option has no value although it may have a default (D-PO1-03):
 * `store` when the saved values cannot be read, `value` when the saved value
 * does not fit the option.
 */
export interface RefusedOption {
  readonly cause: "store" | "value";
  readonly reason: string;
}

/** The text that a component gets for a saved value, or why the value does not fit. */
export type SavedOptionText =
  { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reason: string };

/** The longest text of a value, in UTF-16 code units, as in Claude Code. */
const TEXT_LIMIT = 65_536;

/** The words of a boolean value, compared in lower case, as in Claude Code. */
const BOOLEAN_WORDS: ReadonlySet<string> = new Set([
  "true",
  "1",
  "yes",
  "on",
  "false",
  "0",
  "no",
  "off",
]);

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
  const parsed = trimmed === "" ? NaN : Number(trimmed);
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
 * Gives the text of a saved value that fits its option, or why it does not
 * fit. A list fits only an option with `multiple: true`, when each item fits.
 */
export function savedOptionText(key: string, option: OptionRule, value: unknown): SavedOptionText {
  if (option.sensitive === true) {
    return {
      ok: false,
      reason: `${key} is sensitive, and claude-plugins.json cannot hold its value.`,
    };
  }

  return Array.isArray(value)
    ? savedListText(key, option, value)
    : savedScalarText(key, option, value);
}
