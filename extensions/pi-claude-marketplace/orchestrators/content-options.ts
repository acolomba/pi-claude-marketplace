// orchestrators/content-options.ts
//
// D-PO2-01: the option values that skills and commands use. A start reads the
// record of the plugin that owns the item, from the scope that staged it, and
// joins its declared options with what the user saved. The staged file names
// neither the plugin nor its options, so the record is the one source.
//
// The values come from the user scope's file for both scopes (D-PO1-01).
//
// D-PO2-07: a record that cannot be read or found stops the start, because
// nobody knows then which value an option has, or whether it is sensitive. No
// message and no debug line holds a value or a path (D-PO1-09).

import { homedir } from "node:os";

import { locationsFor } from "../persistence/locations.ts";
import { isRecordedButDisabled, recordedOptionsOf } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { ContentOptionsUnavailableError } from "../shared/errors-bridges.ts";

import { recordedPlugins } from "./skill-hooks.ts";

import type { ContentOptions } from "../domain/option-fill.ts";
import type { readSavedOptions } from "../persistence/saved-options.ts";
import type { ExtensionState, loadState, PluginInstallRecord } from "../persistence/state-io.ts";
import type { Scope } from "../shared/types.ts";

/** A staged skill or command that names an option. */
export interface ContentItem {
  /** The list of a record's `resources` that holds the item. */
  readonly kind: "skills" | "prompts";
  /** The generated name, as the record lists it. */
  readonly name: string;
  /** The scope whose staged folder holds the item's file. */
  readonly scope: Scope;
  readonly cwd: string;
}

/** The option values that content uses, for one load of the extension. */
export interface ContentOptionsHolder {
  /**
   * The options of the enabled plugin that owns `item`.
   *
   * @throws ContentOptionsUnavailableError when no record gives them.
   */
  readonly optionsOf: (item: ContentItem) => Promise<ContentOptions>;
}

/** What the holder reads. */
export interface ContentOptionsDependencies {
  /** The state reader, which writes nothing. */
  readonly loadState: typeof loadState;
  /** The reader of the user's saved option values, which never throws. */
  readonly readSavedOptions: typeof readSavedOptions;
}

/** An enabled plugin of a scope, as `<plugin>@<marketplace>`, with its record. */
interface EnabledPlugin {
  readonly id: string;
  readonly record: PluginInstallRecord;
}

/**
 * The enabled plugins of `state`. The scope that a marketplace record holds is
 * not tested, because a store that both scopes share is read as the user
 * scope's (ISO-01).
 */
function enabledPlugins(state: ExtensionState): readonly EnabledPlugin[] {
  return recordedPlugins<PluginInstallRecord>(state)
    .filter(({ plugin }) => !isRecordedButDisabled(plugin))
    .map(({ marketplace, pluginId, plugin }) => ({
      id: `${pluginId}@${marketplace}`,
      record: plugin,
    }));
}

/** Makes the holder of one load of the extension. It reads nothing here. */
export function createContentOptions(deps: ContentOptionsDependencies): ContentOptionsHolder {
  async function stateOf(item: ContentItem): Promise<ExtensionState> {
    try {
      return await deps.loadState(locationsFor(item.scope, item.cwd).extensionRoot);
    } catch (error) {
      const kind = error instanceof Error ? error.name : typeof error;
      hookDebugLog(`content options: the ${item.scope} scope can't be read: ${kind}`, "env");
      throw new ContentOptionsUnavailableError(
        item.name,
        `state.json of the ${item.scope} scope can't be read.`,
      );
    }
  }

  return {
    async optionsOf(item) {
      const owner = enabledPlugins(await stateOf(item)).find(({ record }) =>
        record.resources[item.kind].includes(item.name),
      );
      if (owner === undefined) {
        throw new ContentOptionsUnavailableError(
          item.name,
          `no enabled plugin of the ${item.scope} scope owns it.`,
        );
      }

      // The user scope ignores the working directory (`getAgentDir()`), so
      // `homedir()` stands in for it.
      const saved = await deps.readSavedOptions(locationsFor("user", homedir()));
      return { plugin: owner.id, options: recordedOptionsOf(owner.record, saved.of(owner.id)) };
    },
  };
}
