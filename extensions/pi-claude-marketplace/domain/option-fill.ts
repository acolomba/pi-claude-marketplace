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
// value. D-PO2-07: an option that has no usable value stops a start whose text
// names it. No error of this module holds a value (D-PO1-09).

import {
  OptionInCommandError,
  RefusedPluginOptionError,
  UnreadablePluginOptionsError,
} from "../shared/errors-bridges.ts";
import { CORRECT_SAVED_OPTIONS, optionRemedies } from "../shared/option-remedies.ts";
import { sensitiveOptionText } from "../shared/vars.ts";

import { assertInvocationSize } from "./argument-substitution.ts";
import { refusalsOf, replaceUserConfigReferences } from "./user-config.ts";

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
   * reference with no value stays as written.
   *
   * @throws RefusedPluginOptionError or UnreadablePluginOptionsError when the
   * text names an option that has no usable value (D-PO2-07).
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
    ? [CORRECT_SAVED_OPTIONS]
    : optionRemedies({
        id: content.plugin,
        keys: [key],
        savedRefused: [key],
        // A sensitive option gives its placeholder, so none is refused here.
        sensitive: [],
        undeclared: content.options.refusedUndeclared?.has(key) === true ? [key] : [],
      });
}

/** The text of the option `key`, or `undefined` for a reference that stays as written. */
function optionTextOf(content: ContentOptions, key: string): string | undefined {
  const { options, plugin } = content;
  // Claude Code runs no option pass for a plugin with no `userConfig` (D-PG10-21).
  if (!options.declared) {
    return undefined;
  }

  // D-PO2-01: the placeholder needs no value, so it comes before every refusal.
  if (options.sensitive.has(key)) {
    return sensitiveOptionText(key);
  }

  if (options.unreadable === true) {
    throw new UnreadablePluginOptionsError(plugin, key);
  }

  const refusal = refusalsOf(options).get(key);
  if (refusal !== undefined) {
    throw new RefusedPluginOptionError(key, refusal.reason, remediesFor(content, key, refusal));
  }

  return options.values.get(key);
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
