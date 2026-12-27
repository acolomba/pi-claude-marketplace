// The sentences on the saved options of uninstalled plugins (D-PO4-06). They
// stand below the rows of the uninstall, as `advisories`. No sentence holds an
// option key or a value (D-PO1-09).

import type { OptionDeleteOutcome } from "./option-delete.ts";

/** The one plugin of a sentence by its id, or "one of these plugins" for several. */
function anyOf(pluginIds: readonly string[]): string {
  return pluginIds.length === 1 ? pluginIds.join("") : "one of these plugins";
}

/**
 * Pi keeps no list of the projects that have a plugin, so the sentence names
 * the step for a project that this command cannot see. An uninstall in the user
 * scope says nothing, as in Claude Code.
 */
function deletedLines({ scope, deleted }: OptionDeleteOutcome): readonly string[] {
  if (scope === "user" || deleted.length === 0) {
    return [];
  }

  const target = deleted.length === 1 ? ` ${deleted.join("")} KEY=VALUE` : "";
  return [
    `Deleted the saved options of ${deleted.join(", ")}. ` +
      `If another project uses ${anyOf(deleted)}, save its options there again ` +
      `with /claude:plugin configure${target}.`,
  ];
}

/** What a result says about the saved options of the plugins that it removed. */
export function optionDeleteLines(outcome: OptionDeleteOutcome): readonly string[] {
  return deletedLines(outcome);
}
