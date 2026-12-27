// shared/option-remedies.ts
//
// D-PO1-05 / D-PO1-08: the sentences that tell the user what to do about an
// option with no usable value. The warning row of a load and the notice of a
// held-back MCP server both take them from here, so they never disagree. No
// sentence holds a value (D-PO1-09).

/** The two files of the user that hold option values, in the order in which a text names them (D-PO4-02). */
export const OPTION_STORE_FILES = ["claude-plugins.json", "claude-plugins.secrets.json"] as const;

/** One of the two files of the user that hold option values. */
export type OptionStoreFile = (typeof OPTION_STORE_FILES)[number];

/** What the user does when `file` cannot be read: `configure` refuses such a file too. */
export function correctSavedOptions(file: OptionStoreFile): string {
  return `Correct the user's ${file}, and then run /reload.`;
}

/** Says why a sensitive option takes no value (D-PO1-02). */
export function sensitiveOptionSentence(key: string): string {
  return `${key} is sensitive, and claude-plugins.json cannot hold its value.`;
}

/** The form of an option key, verbatim from Claude Code. No saved value has another key. */
export const OPTION_KEY = /^[A-Za-z_]\w*$/;

/** The option keys of one plugin that have no usable value. */
export interface UnusableOptions {
  /** The plugin, as `plugin@marketplace`. */
  readonly id: string;
  readonly keys: readonly string[];
  /** The keys of `keys` whose saved value is the fault. */
  readonly savedRefused: readonly string[];
  readonly sensitive: readonly string[];
  /** The keys of `keys` that the plugin does not declare. */
  readonly undeclared: readonly string[];
}

/** The member of the user's `claude-plugins.json` that holds the saved values of a plugin. */
function savedEntry(id: string): string {
  return `the entry of ${id} in "pluginConfigs" in the user's claude-plugins.json`;
}

/**
 * What the user does about a key that the plugin does not declare. A value
 * written by hand still reaches the plugin's hooks and servers (D-PO1-02).
 */
function undeclaredRemedy(key: string, { id, savedRefused }: UnusableOptions): string {
  if (!OPTION_KEY.test(key)) {
    return `The plugin does not declare ${key}, and no saved option can have this name.`;
  }

  const byHand = savedRefused.includes(key)
    ? `Change or remove the value by hand in ${savedEntry(id)}`
    : `You can write or correct the value by hand in ${savedEntry(id)}`;
  return (
    `/claude:plugin configure cannot save ${key}, because the plugin does not declare it. ` +
    `${byHand}, and then run /reload.`
  );
}

/**
 * What the user does about each key. `/claude:plugin configure` saves no
 * sensitive option and no key that the plugin does not declare (D-PO1-07), so
 * neither gets that remedy.
 */
export function optionRemedies(options: UnusableOptions): readonly string[] {
  const { id, keys } = options;
  const undeclared = keys.filter((key) => options.undeclared.includes(key));
  const sensitive = keys.filter((key) => options.sensitive.includes(key));
  const removed = sensitive.filter((key) => options.savedRefused.includes(key));
  const unsavable = sensitive.filter((key) => !options.savedRefused.includes(key));
  const configurable = keys.filter((key) => !undeclared.includes(key) && !sensitive.includes(key));
  return [
    ...(configurable.length > 0
      ? [`Run /claude:plugin configure ${id} KEY=VALUE to save a new value, and then run /reload.`]
      : []),
    ...(removed.length > 0
      ? [`Remove ${removed.join(", ")} from ${savedEntry(id)}, and then run /reload.`]
      : []),
    ...unsavable.map(sensitiveOptionSentence),
    ...undeclared.map((key) => undeclaredRemedy(key, options)),
  ];
}
