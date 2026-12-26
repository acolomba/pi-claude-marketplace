// shared/option-remedies.ts
//
// D-PO1-05 / D-PO1-08: the sentences that tell the user what to do about an
// option with no usable value. The warning row of a load and the notice of a
// held-back MCP server both take them from here, so they never disagree. No
// sentence holds a value (D-PO1-09).

/** What the user does when the saved values cannot be read: `configure` refuses such a file too. */
export const CORRECT_SAVED_OPTIONS =
  "Correct the user's claude-plugins.json, and then run /reload.";

/** Says why a sensitive option takes no value (D-PO1-02). */
export function sensitiveOptionSentence(key: string): string {
  return `${key} is sensitive, and claude-plugins.json cannot hold its value.`;
}

/** The option keys of one plugin that have no usable value. */
export interface UnusableOptions {
  /** The plugin, as `plugin@marketplace`. */
  readonly id: string;
  readonly keys: readonly string[];
  /** The keys of `keys` whose saved value is the fault. */
  readonly savedRefused: readonly string[];
  readonly sensitive: readonly string[];
  /** The keys of `keys` that the plugin names and does not declare. */
  readonly undeclared: readonly string[];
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
      ? [
          `Remove ${removed.join(", ")} from the entry of ${id} in "pluginConfigs" in the user's ` +
            "claude-plugins.json, and then run /reload.",
        ]
      : []),
    ...unsavable.map(sensitiveOptionSentence),
    ...(undeclared.length > 0
      ? [
          `The plugin does not declare ${undeclared.join(", ")}, and only a new version of the plugin corrects this.`,
        ]
      : []),
  ];
}
