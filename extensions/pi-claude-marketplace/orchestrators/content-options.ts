// orchestrators/content-options.ts
//
// D-PO2-01: the option values that skills and commands use. A start reads the
// record of the plugin that owns the item, from the scope that staged it, and
// joins its declared options with what the user saved. The staged file names
// neither the plugin nor its options, so the record is the one source.
//
// The values come from the user scope's file for both scopes (D-PO1-01). They
// are those of the last load, as in Claude Code: a value that the user saves
// later, by `configure` or by hand, waits for the next load. A plugin that was
// installed, reinstalled, updated, or enabled after the load gets the values
// of that moment. Its record's `updatedAt` tells it, and `configure` does not
// change that field.
//
// D-PO2-07: a record that cannot be read or found stops the start, because
// nobody knows then which value an option has, or whether it is sensitive. No
// message and no debug line holds a value or a path (D-PO1-09).

import { homedir } from "node:os";

import { loadDisableSkillShellExecution } from "../persistence/config-merge.ts";
import { locationsFor } from "../persistence/locations.ts";
import { optionOwnerOf } from "../persistence/option-owner.ts";
import { sessionRecords } from "../persistence/project-disables.ts";
import { isRecordedButDisabled, recordedOptionsOf } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { ContentOptionsUnavailableError } from "../shared/errors-bridges.ts";

import { recordedPlugins } from "./skill-hooks.ts";

import type { ContentOptions } from "../domain/option-fill.ts";
import type { SavedPluginOptions } from "../domain/option-values.ts";
import type { ScopedLocations } from "../persistence/locations.ts";
import type { MarketplaceOrigin } from "../persistence/option-owner.ts";
import type { readSavedOptions, SavedOptions } from "../persistence/saved-options.ts";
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
   * Takes the values of a load for the enabled plugins of the user scope, and
   * of the project scope at `cwd` when `projectLoads` is true, and drops those
   * of every other scope. A scope that cannot be read keeps what is held.
   * Never rejects.
   */
  readonly load: (cwd: string, projectLoads: boolean) => Promise<void>;
  /**
   * Gives `run` with a second step: after it, also when it failed, each plugin
   * of the last load's scopes that it added or changed gets the values of that
   * moment. The result fails only when `run` fails.
   */
  readonly followAfter: <Args extends readonly unknown[]>(
    run: (...args: Args) => Promise<void>,
  ) => (...args: Args) => Promise<void>;
  /**
   * The options of the enabled plugin that owns `item`, with the held values,
   * or with those of this moment when nothing current is held.
   *
   * @throws ContentOptionsUnavailableError when no record gives them.
   */
  readonly optionsOf: (item: ContentItem) => Promise<ContentOptions>;
  /** Reads the shell policy with Pi's trust decision for this invocation. */
  readonly shellDisabled: (cwd: string, projectTrusted: boolean) => Promise<boolean>;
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
  /** The plugin's name in its marketplace. */
  readonly name: string;
  readonly record: PluginInstallRecord;
  readonly origin: MarketplaceOrigin;
}

/** The saved values of one plugin, and the `updatedAt` of the record that they belong to. */
interface HeldValues {
  readonly updatedAt: string;
  readonly saved: SavedPluginOptions;
}

/** The held values of one scope, by plugin id. */
type HeldScope = ReadonlyMap<string, HeldValues>;

const NOTHING_HELD: HeldScope = new Map();

/**
 * The enabled plugins of `state`. The scope that a marketplace record holds is
 * not tested, because a store that both scopes share is read as the user
 * scope's (ISO-01).
 */
function enabledPlugins(state: ExtensionState): readonly EnabledPlugin[] {
  return recordedPlugins<PluginInstallRecord>(state)
    .filter(({ plugin }) => !isRecordedButDisabled(plugin))
    .map(({ marketplace, pluginId, plugin, origin }) => ({
      id: `${pluginId}@${marketplace}`,
      name: pluginId,
      record: plugin,
      origin,
    }));
}

/** The values that `held` has for `plugin`, or `undefined` when they are of another install. */
function currentValues(held: HeldScope, { id, record }: EnabledPlugin): HeldValues | undefined {
  const values = held.get(id);
  return values?.updatedAt === record.updatedAt ? values : undefined;
}

/** A name for a failure that holds no path and no value (D-PO1-09). */
function failureName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

function logUnreadable(scope: Scope, error: unknown): void {
  hookDebugLog(`content options: the ${scope} scope can't be read: ${failureName(error)}`, "env");
}

async function valuesNow(
  { name, record, origin }: EnabledPlugin,
  saved: () => Promise<SavedOptions>,
): Promise<HeldValues> {
  const store = await saved();
  return { updatedAt: record.updatedAt, saved: store.of(optionOwnerOf(name, origin)) };
}

/** Makes the holder of one load of the extension. It reads nothing here. */
export function createContentOptions(deps: ContentOptionsDependencies): ContentOptionsHolder {
  // By the scope's extension root.
  let held: ReadonlyMap<string, HeldScope> = new Map();
  let loadedScopes: readonly ScopedLocations[] = [];

  function hold(extensionRoot: string, values: HeldScope): void {
    held = new Map([...held, [extensionRoot, values]]);
  }

  // The user scope ignores the working directory (`getAgentDir()`), so
  // `homedir()` stands in for it.
  function readSaved(): Promise<SavedOptions> {
    return deps.readSavedOptions(locationsFor("user", homedir()));
  }

  async function holdScope(
    locations: ScopedLocations,
    known: HeldScope,
    saved: () => Promise<SavedOptions>,
  ): Promise<void> {
    const { scope, extensionRoot } = locations;
    try {
      const plugins = enabledPlugins(
        await sessionRecords(
          await deps.loadState(extensionRoot),
          locations,
          loadedScopes.length === 2,
        ),
      );
      const values = await Promise.all(
        plugins.map(
          async (plugin) =>
            [plugin.id, currentValues(known, plugin) ?? (await valuesNow(plugin, saved))] as const,
        ),
      );
      hold(extensionRoot, new Map(values));
    } catch (error) {
      logUnreadable(scope, error);
    }
  }

  // Reads the store at most once, and only when a plugin is not in `known`.
  async function holdScopes(known: (extensionRoot: string) => HeldScope): Promise<void> {
    let store: Promise<SavedOptions> | undefined;
    const saved = (): Promise<SavedOptions> => (store ??= readSaved());
    await Promise.all(
      loadedScopes.map((locations) => holdScope(locations, known(locations.extensionRoot), saved)),
    );
  }

  const heldIn = (extensionRoot: string): HeldScope => held.get(extensionRoot) ?? NOTHING_HELD;

  async function stateOf(item: ContentItem, extensionRoot: string): Promise<ExtensionState> {
    try {
      return await sessionRecords(
        await deps.loadState(extensionRoot),
        locationsFor(item.scope, item.cwd),
        loadedScopes[1]?.cwd === item.cwd,
      );
    } catch (error) {
      logUnreadable(item.scope, error);
      throw new ContentOptionsUnavailableError(
        item.name,
        `state.json of the ${item.scope} scope can't be read.`,
      );
    }
  }

  async function ownerOf(item: ContentItem, extensionRoot: string): Promise<EnabledPlugin> {
    const owner = enabledPlugins(await stateOf(item, extensionRoot)).find(({ record }) =>
      record.resources[item.kind].includes(item.name),
    );
    if (owner === undefined) {
      throw new ContentOptionsUnavailableError(
        item.name,
        `no enabled plugin of the ${item.scope} scope owns it.`,
      );
    }

    return owner;
  }

  return {
    load: async (cwd, projectLoads) => {
      loadedScopes = [
        locationsFor("user", cwd),
        ...(projectLoads ? [locationsFor("project", cwd)] : []),
      ];
      const roots = new Set(loadedScopes.map(({ extensionRoot }) => extensionRoot));
      held = new Map([...held].filter(([extensionRoot]) => roots.has(extensionRoot)));
      await holdScopes(() => NOTHING_HELD);
    },

    followAfter:
      (run) =>
      async (...args) => {
        try {
          await run(...args);
        } finally {
          await holdScopes(heldIn);
        }
      },

    shellDisabled: (cwd, projectTrusted) =>
      loadDisableSkillShellExecution(
        locationsFor("user", cwd),
        projectTrusted ? locationsFor("project", cwd) : undefined,
      ),

    optionsOf: async (item) => {
      const { extensionRoot } = locationsFor(item.scope, item.cwd);
      const owner = await ownerOf(item, extensionRoot);
      const values =
        currentValues(heldIn(extensionRoot), owner) ?? (await valuesNow(owner, readSaved));
      hold(extensionRoot, new Map([...heldIn(extensionRoot), [owner.id, values]]));
      return { plugin: owner.id, options: recordedOptionsOf(owner.record, values.saved) };
    },
  };
}
