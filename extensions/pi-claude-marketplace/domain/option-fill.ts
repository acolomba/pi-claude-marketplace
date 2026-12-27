// domain/option-fill.ts
//
// D-PO2-02: a saved option value reaches the model letter for letter. A start
// still reads the text after it knows the values: it fills arguments, runs the
// `!` commands, and looks for file mentions. So no value goes into the text
// before the last of these steps. Until then a mark stands for each value.
//
// A mark holds a token that is random and new for each start, so no author, no
// value, and no command output can have written it. The marks of one start use
// one index for each key, in every text of that start.
//
// D-PO2-03: a command that the author wrote gets the value itself, just before
// it runs. A value that would add a command substitution or a line to it stops
// the start.
//
// D-PO2-01: a sensitive option gives Claude Code's placeholder and never its
// value. D-PO2-07 / D-PO3-04: an option that has no usable value, and a required
// one that is not set, stop a start whose text names them. An option that is
// not required and has no value keeps its reference. No error of this module
// holds a value (D-PO1-09).
//
// D-PO2-05: pi-subagents reads an agent file itself, and no program expands
// anything in its body. So an agent's text needs no marks: `fillAgentOptions`
// fills it in one pass, last, and it refuses nothing.

import {
  OptionInCommandError,
  RefusedPluginOptionError,
  UnreadablePluginOptionsError,
} from "../shared/errors-bridges.ts";
import { correctSavedOptions, optionRemedies } from "../shared/option-remedies.ts";

import { assertInvocationSize } from "./argument-substitution.ts";
import { refusalsOf, replaceUserConfigReferences, unsetOptionError } from "./user-config.ts";

import type { RefusedOption } from "./option-values.ts";
import type { ResolvedOptions } from "./user-config.ts";

/** The options of the plugin that a skill or a command belongs to. */
export interface ContentOptions {
  /** The plugin, as `<plugin>@<marketplace>`. */
  readonly plugin: string;
  readonly options: ResolvedOptions;
}

/** The steps that put the option values of one start into its texts. */
export interface OptionMarks {
  /**
   * Puts a mark in place of each option reference that has a text. A
   * reference to an option that is not required and has no value stays as
   * written.
   *
   * @throws RefusedPluginOptionError or UnreadablePluginOptionsError when the
   * text names an option that has no usable value (D-PO2-07), and
   * UnsetPluginOptionError when it names a required one that is not set
   * (D-PO3-04).
   */
  readonly mark: (text: string) => string;
  /**
   * Gives a marked command of the author with the values as they are
   * (D-PO2-03).
   *
   * @throws OptionInCommandError for a value that a command cannot take.
   */
  readonly command: (text: string) => string;
  /**
   * Gives a marked text with the references of the author, for a message
   * (D-PO2-03, D-PO1-09).
   */
  readonly authored: (text: string) => string;
  /** Puts the text of each mark in its place, in one pass (D-PO2-02). */
  readonly fill: (text: string) => string;
}

/** The steps of a text that names no option. */
export const UNMARKED: OptionMarks = {
  mark: (text) => text,
  command: (text) => text,
  authored: (text) => text,
  fill: (text) => text,
};

/** What one mark stands for. */
interface MarkedOption {
  readonly key: string;
  /** The reference as the text held it. */
  readonly reference: string;
  readonly text: string;
}

// D-PO2-03: what a value may not bring into a command, as in Claude Code.
const UNSAFE_IN_COMMAND = /\$\(|[`\r\n]/;

function commandText({ key, text }: MarkedOption): string {
  if (UNSAFE_IN_COMMAND.test(text)) {
    throw new OptionInCommandError(key);
  }

  return text;
}

/** Whether `text` holds an option reference. */
export function namesOption(text: string): boolean {
  return replaceUserConfigReferences(text, () => "") !== text;
}

/** What the user does about the refused option `key`. */
function remediesFor(
  content: ContentOptions,
  key: string,
  refusal: RefusedOption,
): readonly string[] {
  return refusal.cause === "store"
    ? [correctSavedOptions(refusal.file)]
    : optionRemedies({
        id: content.plugin,
        keys: [key],
        savedRefused: [key],
        // A sensitive option gives its placeholder, so none is refused here.
        sensitive: [],
        undeclared: content.options.refusedUndeclared?.has(key) === true ? [key] : [],
      });
}

/**
 * What content shows for the sensitive option `key`, in Claude Code's words
 * (D-PG10-09, D-PO2-01).
 */
function sensitiveOptionText(key: string): string {
  return `[sensitive option '${key}' not available in skill content]`;
}

/**
 * What stands for one option in content: a text, the reference as written, no
 * usable value, or a required option that is not set.
 */
type OptionChoice =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "reference" }
  | { readonly kind: "unreadable" }
  | { readonly kind: "refused"; readonly refusal: RefusedOption }
  | { readonly kind: "unset" };

function chooseOption(options: ResolvedOptions, key: string): OptionChoice {
  // Claude Code runs no option pass for a plugin with no `userConfig` (D-PG10-21).
  if (!options.declared) {
    return { kind: "reference" };
  }

  // D-PO2-01: the placeholder needs no value, so it comes before every refusal.
  if (options.sensitive.has(key)) {
    return { kind: "text", text: sensitiveOptionText(key) };
  }

  if (options.unreadable === true) {
    return { kind: "unreadable" };
  }

  const refusal = refusalsOf(options).get(key);
  if (refusal !== undefined) {
    return { kind: "refused", refusal };
  }

  if (options.unsetRequired.includes(key)) {
    return { kind: "unset" };
  }

  const text = options.values.get(key);
  return text === undefined ? { kind: "reference" } : { kind: "text", text };
}

/** The text of the option `key`, or `undefined` for a reference that stays as written. */
function optionTextOf(content: ContentOptions, key: string): string | undefined {
  const choice = chooseOption(content.options, key);
  switch (choice.kind) {
    case "text":
      return choice.text;
    case "reference":
      return undefined;
    case "unreadable":
      throw new UnreadablePluginOptionsError(content.plugin, key);
    case "refused":
      throw new RefusedPluginOptionError(
        key,
        choice.refusal.reason,
        remediesFor(content, key, choice.refusal),
      );
    case "unset":
      throw unsetOptionError(content.plugin, key, content.options);
  }
}

/**
 * Fills each option reference of an agent's text in one pass, so a value is
 * never scanned (D-PO2-02). It never throws: nothing here can stop an agent, so
 * an option with no usable value and one that is not set keep their reference
 * (D-PO2-07, D-PO3-04).
 */
export function fillAgentOptions(template: string, options: ResolvedOptions): string {
  return replaceUserConfigReferences(template, (key, matched) => {
    const choice = chooseOption(options, key);
    return choice.kind === "text" ? choice.text : matched;
  });
}

/**
 * Makes the marks of one start. `token` must be random and new for each start,
 * so that no text can hold a mark that this start did not write.
 */
export function createOptionMarks(content: ContentOptions, token: string): OptionMarks {
  const marksByKey = new Map<string, string>();
  const marked = new Map<string, MarkedOption>();
  const markPattern = new RegExp(`(<${token}:\\d+>)`);

  function markOf(key: string, matched: string): string {
    const text = optionTextOf(content, key);
    if (text === undefined) {
      return matched;
    }

    const mark = marksByKey.get(key) ?? `<${token}:${marksByKey.size}>`;
    marksByKey.set(key, mark);
    marked.set(mark, { key, reference: matched, text });
    return mark;
  }

  // The split keeps the marks as parts of their own, so a value is never
  // scanned. The size is checked before the text is built.
  function swap(text: string, textOf: (option: MarkedOption) => string): string {
    const parts = text.split(markPattern).map((part) => {
      const option = marked.get(part);
      return option === undefined ? part : textOf(option);
    });
    assertInvocationSize(parts.reduce((size, part) => size + part.length, 0));
    return parts.join("");
  }

  return {
    mark: (text) => replaceUserConfigReferences(text, markOf),
    command: (text) => swap(text, commandText),
    authored: (text) => swap(text, (option) => option.reference),
    fill: (text) => swap(text, (option) => option.text),
  };
}
