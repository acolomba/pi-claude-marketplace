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

/** The names of `files` as a part of a sentence. */
export function optionFileNames(files: readonly OptionStoreFile[]): string {
  return files.join(" and ");
}

/** What the user does when `files` cannot be read: `configure` refuses such a file too. */
export function correctSavedFiles(files: readonly OptionStoreFile[]): string {
  return `Correct the user's ${optionFileNames(files)}, and then run /reload.`;
}

/** `correctSavedFiles` for one file. */
export function correctSavedOptions(file: OptionStoreFile): string {
  return correctSavedFiles([file]);
}

/**
 * The step `then` as a part of a sentence, after the correction of each file of
 * `unread`: `configure` saves nothing while a file cannot be read (D-PO4-02).
 */
export function afterCorrection(unread: readonly OptionStoreFile[], then: string): string {
  return unread.length === 0
    ? then
    : `correct the user's ${optionFileNames(unread)} first, and then ${then}`;
}

/** The sentence before a step to `configure`, none while each file can be read (D-PO4-02). */
export function correctionFirst(unread: readonly OptionStoreFile[]): readonly string[] {
  if (unread.length === 0) {
    return [];
  }

  const whose = unread.length === 1 ? "its" : "their";
  return [
    `Correct the user's ${optionFileNames(unread)} first, because ${whose} values cannot be read.`,
  ];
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
  /** The keys of `keys` that the plugin does not declare. */
  readonly undeclared: readonly string[];
  /** The keys of `undeclared` that stand in the secrets file, whose value wins (D-PO4-02). */
  readonly undeclaredSecrets?: readonly string[];
  /** The files that cannot be read and that no other sentence names yet (D-PO4-02). */
  readonly unread?: readonly OptionStoreFile[] | undefined;
}

/** The member of `file` that holds the saved values of each plugin. */
export function optionStoreMember(file: OptionStoreFile): string {
  return file === "claude-plugins.json" ? "pluginConfigs" : "pluginSecrets";
}

/** The place in `file` that holds the saved values of the plugin `id`. */
function savedEntry(id: string, file: OptionStoreFile): string {
  return `the entry of ${id} in "${optionStoreMember(file)}" in the user's ${file}`;
}

/**
 * What the user does about a key that the plugin does not declare. A value
 * written by hand still reaches the plugin's hooks and servers (D-PO1-02).
 */
function undeclaredRemedy(
  key: string,
  { id, savedRefused, undeclaredSecrets }: UnusableOptions,
): string {
  if (!OPTION_KEY.test(key)) {
    return `The plugin does not declare ${key}, and no saved option can have this name.`;
  }

  const entry = savedEntry(
    id,
    undeclaredSecrets?.includes(key) === true
      ? "claude-plugins.secrets.json"
      : "claude-plugins.json",
  );
  const byHand = savedRefused.includes(key)
    ? `Change or remove the value by hand in ${entry}`
    : `You can write or correct the value by hand in ${entry}`;
  return (
    `/claude:plugin configure cannot save ${key}, because the plugin does not declare it. ` +
    `${byHand}, and then run /reload.`
  );
}

/**
 * What the user does about each key. `/claude:plugin configure` saves every
 * option that the plugin declares: it chooses the file, and it takes an old
 * value out of the other one (D-PO4-02, D-PO4-03). It saves no key that the
 * plugin does not declare (D-PO1-07), so such a key gets another remedy. It
 * saves nothing while a file cannot be read, so the correction of the file
 * comes first (D-PO4-02).
 */
export function optionRemedies(options: UnusableOptions): readonly string[] {
  const { id, keys } = options;
  const undeclared = keys.filter((key) => options.undeclared.includes(key));
  return [
    ...(keys.length > undeclared.length
      ? [
          ...correctionFirst(options.unread ?? []),
          `Run /claude:plugin configure ${id} KEY=VALUE to save a new value, and then run /reload.`,
        ]
      : []),
    ...undeclared.map((key) => undeclaredRemedy(key, options)),
  ];
}
