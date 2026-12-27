// The sentences on the saved options of uninstalled plugins (D-PO4-06). They
// stand below the rows of the uninstall, as `advisories`. No sentence holds an
// option key or a value (D-PO1-09).

import type { ContentReason, PluginUninstalledMessage } from "../../shared/notification-types.ts";
import type { OptionDeleteOutcome } from "./option-delete.ts";

/** The one plugin of a sentence by its id, or "one of these plugins" for several. */
function anyOf(pluginIds: readonly string[]): string {
  return pluginIds.length === 1 ? pluginIds.join("") : "one of these plugins";
}

/** The one plugin of a sentence by its id, or "these plugins" for several. */
function allOf(pluginIds: readonly string[]): string {
  return pluginIds.length === 1 ? pluginIds.join("") : "these plugins";
}

/** Names the entries under `pluginConfigs` that the user can remove. */
function entriesOf(pluginIds: readonly string[]): string {
  const ids = pluginIds.map((pluginId) => `"${pluginId}"`).join(", ");
  return `the ${pluginIds.length === 1 ? "entry" : "entries"} ${ids} under "pluginConfigs"`;
}

/**
 * Pi keeps no list of the projects that have a plugin, so the sentence names
 * the step for a project that this command cannot see.
 */
function otherProjectSentence(deleted: readonly string[]): string {
  const target = deleted.length === 1 ? ` ${deleted.join("")} KEY=VALUE` : "";
  return (
    `If another project uses ${anyOf(deleted)}, save its options there again ` +
    `with /claude:plugin configure${target}.`
  );
}

/** An uninstall in the user scope says nothing, as in Claude Code. */
function deletedLines({ scope, deleted }: OptionDeleteOutcome): readonly string[] {
  return scope === "user" || deleted.length === 0
    ? []
    : [`Deleted the saved options of ${deleted.join(", ")}. ${otherProjectSentence(deleted)}`];
}

/**
 * Unlike an uninstall, a removal says it in both scopes, as Claude Code does:
 * the user named the marketplace and not its plugins.
 */
function removalDeletedLines({ scope, deleted }: OptionDeleteOutcome): readonly string[] {
  if (deleted.length === 0) {
    return [];
  }

  const said = `The removal also deleted the saved options of ${deleted.join(", ")}.`;
  return [scope === "user" ? said : `${said} ${otherProjectSentence(deleted)}`];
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

  const { pluginIds, scope, file } = undecided;
  const verb = pluginIds.length === 1 ? "is" : "are";
  return [
    `The saved options of ${pluginIds.join(", ")} were kept, because ${file} of the ${scope} ` +
      `scope cannot be read, so it is not known whether ${allOf(pluginIds)} ${verb} still ` +
      `installed there. To delete them, remove ${entriesOf(pluginIds)} in the user's ` +
      `claude-plugins.json.`,
  ];
}

/** The deletion failed, so the user has to look at the file. */
function failedLines({ failed }: OptionDeleteOutcome): readonly string[] {
  return failed === undefined
    ? []
    : [
        `Saved options for ${failed.pluginIds.join(", ")} may not have been deleted. To remove ` +
          `them, make sure that the user's claude-plugins.json is valid and writable, and then ` +
          `delete ${entriesOf(failed.pluginIds)}.`,
      ];
}

/** What an uninstall or a prune says about the saved options of the plugins that it removed. */
export function optionDeleteLines(outcome: OptionDeleteOutcome): readonly string[] {
  return [...deletedLines(outcome), ...undecidedLines(outcome), ...failedLines(outcome)];
}

/** What the removal of a marketplace says about the saved options of its plugins. */
export function removalOptionLines(outcome: OptionDeleteOutcome): readonly string[] {
  return [...removalDeletedLines(outcome), ...undecidedLines(outcome), ...failedLines(outcome)];
}

/** Why the saved options of the plugin are still there, or may be. */
function keptReason(
  pluginId: string,
  { undecided, failed }: OptionDeleteOutcome,
): ContentReason | undefined {
  if (undecided?.pluginIds.includes(pluginId) === true) {
    return "unreadable";
  }

  return failed?.pluginIds.includes(pluginId) === true ? failed.reason : undefined;
}

/**
 * The row of an uninstalled plugin with the reason why its saved options are
 * still there, or may be, after its own reasons, as a warning. A plugin that
 * the outcome lists in neither way keeps its row.
 */
export function withOptionDeleteReason(
  row: PluginUninstalledMessage,
  pluginId: string,
  outcome: OptionDeleteOutcome,
): PluginUninstalledMessage {
  const reason = keptReason(pluginId, outcome);
  return reason === undefined
    ? row
    : { ...row, reasons: [...(row.reasons ?? []), reason], severity: "warning" };
}
