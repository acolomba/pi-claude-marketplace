// orchestrators/plugin/configure.messaging.ts
//
// D-PO1-07: the rows and the sentences of `/claude:plugin configure`. A save is
// one `configured` row for each scope that has the plugin, and a refusal is one
// `failed` row. No text here takes a value that the user typed or saved
// (D-PO1-09): the functions get keys only.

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

/** The row of a call that saved nothing. */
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

/**
 * Claude Code's sentence for keys that the plugin does not declare. A plugin
 * with no option gets no list. `JSON.stringify` keeps a key with a line end on
 * one line.
 */
export function undeclaredKeysSentence(
  undeclared: readonly string[],
  known: readonly string[],
): string {
  const names = undeclared.map((key) => JSON.stringify(key)).join(", ");
  const refusal = `This plugin has no option${undeclared.length === 1 ? "" : "s"} ${names}.`;
  return known.length === 0 ? refusal : `${refusal} Known options: ${known.join(", ")}.`;
}

/**
 * The sentence for a save that took the old values of the keys `gone` out of
 * the secrets file and then could not write the new values of `keys` (D-PO4-03).
 */
export function goneSecretsSentence(keys: readonly string[], gone: readonly string[]): string {
  const values = keys.length === 1 ? "The value of" : "The values of";
  const isNotSaved = keys.length === 1 ? "is not saved" : "are not saved";
  const oldValues = gone.length === 1 ? "the old value of" : "the old values of";
  const isGone = gone.length === 1 ? "is gone" : "are gone";
  return (
    `${values} ${keys.join(", ")} ${isNotSaved}, and ${oldValues} ${gone.join(", ")} ${isGone} ` +
    "from claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is " +
    "writable, and then run the command again."
  );
}
