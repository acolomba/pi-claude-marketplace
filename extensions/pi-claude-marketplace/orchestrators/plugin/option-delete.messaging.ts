// The sentences on the saved options and the secrets of uninstalled plugins
// (D-PO4-06). They stand below the rows of the uninstall, as `advisories`. "The
// saved options" stands for both, and a sentence names a file only when the user
// has to open it. No sentence holds an option key or a value (D-PO1-09).

import { afterCorrection } from "../../shared/option-remedies.ts";

import type { ContentReason, PluginUninstalledMessage } from "../../shared/notification-types.ts";
import type { OptionStoreFile } from "../../shared/option-remedies.ts";
import type { OptionDeleteOutcome, SavedStore } from "./option-delete.ts";

/** Where each file of the user holds its entries, in the order that a sentence names them. */
const PLACES: readonly {
  readonly store: SavedStore;
  readonly member: string;
  readonly file: OptionStoreFile;
}[] = [
  { store: "options", member: '"pluginConfigs"', file: "claude-plugins.json" },
  { store: "secrets", member: '"pluginSecrets"', file: "claude-plugins.secrets.json" },
];

/** The one plugin of a sentence by its id, or "one of these plugins" for several. */
function anyOf(pluginIds: readonly string[]): string {
  return pluginIds.length === 1 ? pluginIds.join("") : "one of these plugins";
}

/** The one plugin of a sentence by its id, or "these plugins" for several. */
function allOf(pluginIds: readonly string[]): string {
  return pluginIds.length === 1 ? pluginIds.join("") : "these plugins";
}

/** Names the entries that the user can remove. */
function entriesOf(pluginIds: readonly string[]): string {
  const ids = pluginIds.map((pluginId) => `"${pluginId}"`).join(", ");
  return `the ${pluginIds.length === 1 ? "entry" : "entries"} ${ids}`;
}

/**
 * Pi keeps no list of the projects that have a plugin, so the sentence names
 * the step for a project that this command cannot see. `configure` saves nothing
 * while a file cannot be read, so the correction of the file comes first
 * (D-PO4-02).
 */
function otherProjectSentence({ deleted, failed = [] }: OptionDeleteOutcome): string {
  const target = deleted.length === 1 ? ` ${deleted.join("")} KEY=VALUE` : "";
  const unread = PLACES.filter(({ store }) =>
    failed.some((entries) => entries.store === store && entries.reason === "unreadable"),
  ).map(({ file }) => file);
  const step = `save its options there again with /claude:plugin configure${target}.`;
  return `If another project uses ${anyOf(deleted)}, ${afterCorrection(unread, step)}`;
}

/** An uninstall in the user scope says nothing, as in Claude Code. */
function deletedLines(outcome: OptionDeleteOutcome): readonly string[] {
  const { scope, deleted } = outcome;
  return scope === "user" || deleted.length === 0
    ? []
    : [`Deleted the saved options of ${deleted.join(", ")}. ${otherProjectSentence(outcome)}`];
}

/**
 * Unlike an uninstall, a removal says it in both scopes, as Claude Code does:
 * the user named the marketplace and not its plugins.
 */
function removalDeletedLines(outcome: OptionDeleteOutcome): readonly string[] {
  const { scope, deleted } = outcome;
  if (deleted.length === 0) {
    return [];
  }

  const said = `The removal also deleted the saved options of ${deleted.join(", ")}.`;
  return [scope === "user" ? said : `${said} ${otherProjectSentence(outcome)}`];
}

/**
 * The options stay because a file of the other scope cannot be read. Once the
 * plugin is uninstalled there too, no command deletes them, so the sentence
 * names the entry.
 */
function undecidedLines({ undecided }: OptionDeleteOutcome): readonly string[] {
  if (undecided === undefined) {
    return [];
  }

  const { pluginIds, scope, file, stores } = undecided;
  const places = PLACES.filter(({ store }) => stores.includes(store)).map(
    (place) => `under ${place.member} in the user's ${place.file}`,
  );
  const verb = pluginIds.length === 1 ? "is" : "are";
  return [
    `The saved options of ${pluginIds.join(", ")} were kept, because ${file} of the ${scope} ` +
      `scope cannot be read, so it is not known whether ${allOf(pluginIds)} ${verb} still ` +
      `installed there. To delete them, remove ${entriesOf(pluginIds)} ` +
      `${places.join(" and ")}.`,
  ];
}

/** What to do about the entries of one file that may still be there. */
function failedLine(store: SavedStore, pluginIds: readonly string[]): string {
  const names = pluginIds.join(", ");
  const entries = entriesOf(pluginIds);
  return store === "secrets"
    ? `Saved secrets for ${names} may not have been deleted. To remove them, make sure that the ` +
        `user's claude-plugins.secrets.json is readable and valid JSON, and then delete ` +
        `${entries} under "pluginSecrets". You can also revoke the secrets with their provider.`
    : `Saved options for ${names} may not have been deleted. To remove them, make sure that the ` +
        `user's claude-plugins.json is valid and writable, and then delete ${entries} under ` +
        `"pluginConfigs".`;
}

/** The deletion failed, so the user has to look at each file that may still hold an entry. */
function failedLines({ failed = [] }: OptionDeleteOutcome): readonly string[] {
  return failed.map(({ store, pluginIds }) => failedLine(store, pluginIds));
}

/** What an uninstall or a prune says about the saved options of the plugins that it removed. */
export function optionDeleteLines(outcome: OptionDeleteOutcome): readonly string[] {
  return [...deletedLines(outcome), ...undecidedLines(outcome), ...failedLines(outcome)];
}

/** What the removal of a marketplace says about the saved options of its plugins. */
export function removalOptionLines(outcome: OptionDeleteOutcome): readonly string[] {
  return [...removalDeletedLines(outcome), ...undecidedLines(outcome), ...failedLines(outcome)];
}

/** Why the saved options of the plugin are still there, or may be, each reason once. */
function keptReasons(
  pluginId: string,
  { undecided, failed = [] }: OptionDeleteOutcome,
): readonly ContentReason[] {
  const reasons = failed
    .filter(({ pluginIds }) => pluginIds.includes(pluginId))
    .map(({ reason }) => reason);
  return undecided?.pluginIds.includes(pluginId) === true ? ["unreadable"] : [...new Set(reasons)];
}

/**
 * The row of an uninstalled plugin with the reasons why its saved options are
 * still there, or may be, after its own reasons, as a warning. A plugin that
 * the outcome lists in neither way keeps its row.
 */
export function withOptionDeleteReason(
  row: PluginUninstalledMessage,
  pluginId: string,
  outcome: OptionDeleteOutcome,
): PluginUninstalledMessage {
  const reasons = keptReasons(pluginId, outcome);
  return reasons.length === 0
    ? row
    : { ...row, reasons: [...(row.reasons ?? []), ...reasons], severity: "warning" };
}
