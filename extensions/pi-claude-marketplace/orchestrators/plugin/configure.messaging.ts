// orchestrators/plugin/configure.messaging.ts
//
// D-PO1-07: the rows and the sentences of `/claude:plugin configure`. A save is
// one `configured` row for each scope that has the plugin. A refusal, and a save
// that stopped halfway (D-PO4-03), is one `failed` row. No text here takes a
// value that the user typed or saved, and a typed key can be a part of a value,
// so a text names only keys that the plugin declares (D-PO1-09).

import type {
  PluginConfiguredMessage,
  PluginFailedMessage,
} from "../../shared/notification-types.ts";
import type { CommandContext } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";

type ConfigureStatus = "configured" | "failed";

/** A row that `configure` sends. */
export type ConfigureMsg = PluginConfiguredMessage | PluginFailedMessage;

/** The command label and the reason policy of each status. */
export const CONFIGURE_CONTEXT = {
  Messaging: { label: "Plugin configure" },
  rowPolicies: {
    configured: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<ConfigureStatus>;

/**
 * The row of a plugin whose values were saved. A disabled plugin reads its
 * options when it is enabled, so it needs no reload.
 */
export function configuredRow(
  plugin: string,
  scope: Scope,
  version: string,
  needsReload = true,
): PluginConfiguredMessage {
  return {
    status: "configured",
    severity: "info",
    needsReload,
    name: plugin,
    scope,
    version,
  };
}

/** The sentence for saved values that the servers of a scope could not follow (D-PO1-07). */
export function unsyncedSentence(scope: Scope): string {
  return (
    `The option values are saved, but the ${scope}-scope mcp-adapter.json could not be ` +
    "brought up to date. Run /reload to try again."
  );
}

/**
 * The row of a save whose servers could not follow it (D-PO1-07). The values
 * stand, so the status stays, and the first cause says so.
 */
export function unsyncedRow(
  row: PluginConfiguredMessage,
  scope: Scope,
  reason: NonNullable<PluginConfiguredMessage["reasons"]>[number],
  failure: Error,
): PluginConfiguredMessage {
  return {
    ...row,
    severity: "warning",
    reasons: [reason],
    cause: new Error(unsyncedSentence(scope), { cause: failure }),
  };
}

/** The row of a call that did not save every value. */
export function configureFailedRow(
  plugin: string,
  scope: Scope,
  reason: PluginFailedMessage["reasons"][number],
  cause?: Error,
): PluginFailedMessage {
  return {
    status: "failed",
    severity: "error",
    needsReload: false,
    name: plugin,
    scope,
    reasons: [reason],
    ...(cause !== undefined && { cause }),
  };
}

/** Names the keys that are no option, when each of them is an option name in another letter case. */
function undeclaredNames(undeclared: readonly string[], known: readonly string[]): string {
  const declared = new Set(known.map((key) => key.toLowerCase()));
  if (undeclared.every((key) => declared.has(key.toLowerCase()))) {
    return undeclared.map((key) => `"${key}"`).join(", ");
  }

  return undeclared.length === 1
    ? "with a name that you typed"
    : `with ${undeclared.length} of the names that you typed`;
}

/**
 * Claude Code's sentence for keys that the plugin does not declare, except that
 * Claude Code always names them. A user who types a secret and forgets its
 * option name gives a part of the secret as the key, up to the first equals
 * sign. So a key is repeated only when it is the name of an option in another
 * letter case, and one other key hides them all (D-PO1-09).
 */
export function undeclaredKeysSentence(
  undeclared: readonly string[],
  known: readonly string[],
): string {
  if (known.length === 0) {
    return "This plugin has no options to set.";
  }

  const options = undeclared.length === 1 ? "option" : "options";
  return (
    `This plugin has no ${options} ${undeclaredNames(undeclared, known)}. ` +
    `Known options: ${known.join(", ")}.`
  );
}

/**
 * Says which values a save put into the secrets file only because Pi does not
 * trust the project, although the plugin does not mark the options as sensitive
 * (D-PO4-02). One sentence, or none without such a key.
 */
export function untrustedSaveSentences(keys: readonly string[]): readonly string[] {
  return keys.length === 0
    ? []
    : [
        `The ${valuesOf(keys)} saved in claude-plugins.secrets.json as ` +
          `${keys.length === 1 ? "a secret" : "secrets"}, because Pi does not trust this project.`,
      ];
}

/** The keys of a save that changed the secrets file and could not write claude-plugins.json. */
export interface PartialSave {
  /** The secrets that are saved. */
  readonly saved: readonly string[];
  /** The other keys, whose new values stand nowhere. */
  readonly unsaved: readonly string[];
  /** The other keys whose old values are out of the secrets file. */
  readonly gone: readonly string[];
  /** The secrets whose old values still stand in claude-plugins.json. */
  readonly remaining: readonly string[];
}

/** Names the keys and gives the verb its number: "value of mode is", "values of mode, count are". */
function valuesOf(keys: readonly string[]): string {
  return keys.length === 1 ? `value of ${keys.join("")} is` : `values of ${keys.join(", ")} are`;
}

/**
 * Says what a save left behind that stopped between its two files, and what to
 * do (D-PO4-03). Each part stands only for the keys that it concerns.
 */
export function partialSaveSentence({ saved, unsaved, gone, remaining }: PartialSave): string {
  const lost =
    gone.length === 0
      ? ""
      : `, and the old ${valuesOf(gone)} gone from claude-plugins.secrets.json`;
  return [
    ...(saved.length === 0
      ? []
      : [
          `The ${valuesOf(saved)} saved in claude-plugins.secrets.json, ` +
            "but claude-plugins.json could not be written.",
        ]),
    ...(unsaved.length === 0 ? [] : [`The ${valuesOf(unsaved)} not saved${lost}.`]),
    ...(remaining.length === 0
      ? []
      : [`The old ${valuesOf(remaining)} still in claude-plugins.json.`]),
    "Make sure that the user's claude-plugins.json is writable, and then run the command again.",
  ].join(" ");
}
