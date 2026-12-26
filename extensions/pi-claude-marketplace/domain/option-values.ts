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

const TEXT_TYPES: ReadonlySet<OptionRule["type"]> = new Set(["string", "directory", "file"]);

/** Gives the text of a saved value that fits its option, or why it does not fit. */
export function savedOptionText(key: string, option: OptionRule, value: unknown): SavedOptionText {
  if (option.sensitive === true) {
    return {
      ok: false,
      reason: `${key} is sensitive, and claude-plugins.json cannot hold its value.`,
    };
  }

  if (typeof value !== "string" || !TEXT_TYPES.has(option.type) || option.options !== undefined) {
    return { ok: false, reason: `${key} cannot take the saved value.` };
  }

  return { ok: true, text: value };
}
