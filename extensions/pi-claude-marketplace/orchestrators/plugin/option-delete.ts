// orchestrators/plugin/option-delete.ts
//
// D-PO4-06: the one place that deletes the saved options and the secrets of
// uninstalled plugins. They stand in two files of the user scope, one entry for
// each plugin: under `pluginConfigs` in `claude-plugins.json`, and under
// `pluginSecrets` in `claude-plugins.secrets.json`. Both scopes read the same
// entries. So an entry goes only with the last installation.
//
// One rule decides for both files. Each file is then written on its own: when
// one cannot be read or written, the other one still loses its entry.
//
// An installation is left when a scope records the plugin, enabled or
// disabled, or declares it in one of its two config files. A deleted value
// cannot be read again, so each doubt keeps the entry: when a file of the other
// scope cannot be read, nothing is deleted. Trust does not count here. A
// project that Pi does not trust can declare a plugin, and all that this does
// is keep the values.
//
// The caller has saved the uninstall and released its lock. The deletion takes
// the lock of the user scope once and no other. It does not go through
// `writeConfigUnderLock`, because that function refuses the write while any
// config file of either scope is invalid, and while a missing base config
// protects installed plugins (D-NBC-06). Neither is a reason to keep the values
// of a plugin that is gone.
//
// It gives data: it builds no row and sends nothing. No answer and no debug
// line holds an option key or a value (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { basename } from "node:path";

import { loadConfig } from "../../persistence/config-io.ts";
import { missingPolicyFile } from "../../persistence/config-merge.ts";
import { deletePluginOptions } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { deletePluginSecrets, loadSecretsFile } from "../../persistence/secrets-io.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { writeFailureReason } from "../reconcile/config-setting.ts";

import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { Scope } from "../../shared/types.ts";

/** The plugins, each as `<plugin>@<marketplace>`, that a command removed from `scope`. */
export interface OptionDeleteRequest {
  readonly cwd: string;
  readonly scope: Scope;
  readonly pluginIds: readonly string[];
}

/** A file of the user scope: `claude-plugins.json`, or `claude-plugins.secrets.json`. */
export type SavedStore = "options" | "secrets";

/**
 * What became of the saved options and the secrets. A plugin that is in none of
 * the lists had neither, or another installation of it still needs them.
 */
export interface OptionDeleteOutcome {
  /** The scope that the plugins were removed from. */
  readonly scope: Scope;
  /** The plugins that lost their entry in one of the two files or in both. */
  readonly deleted: readonly string[];
  /**
   * The plugins whose entries stay, because `file` of `scope` cannot be read.
   * `stores` holds each of the user's files that has an entry or that cannot be
   * read.
   */
  readonly undecided?: {
    readonly pluginIds: readonly string[];
    readonly scope: Scope;
    readonly file: string;
    readonly stores: readonly SavedStore[];
  };
  /** The files that may still hold an entry, because the deletion failed there. */
  readonly failed?: readonly {
    readonly store: SavedStore;
    readonly pluginIds: readonly string[];
    readonly reason: ReturnType<typeof writeFailureReason>;
  }[];
}

/** A file whose entries could not be deleted, the plugins they belong to, and why. */
type FailedStore = NonNullable<OptionDeleteOutcome["failed"]>[number];

/** One of the user's files, as one read found it. */
interface StoreEntries {
  readonly store: SavedStore;
  /** The plugins that have an entry, or can have one when the file cannot be read. */
  readonly pluginIds: readonly string[];
  /** Deletes the entries of the plugins in one write. Absent when the file cannot be read. */
  readonly remove?: (pluginIds: readonly string[]) => Promise<void>;
}

/** The plugins that a scope still has, and the first of its files that cannot be read. */
interface ScopeHoldings {
  readonly pluginIds: ReadonlySet<string>;
  readonly unreadableFile?: string;
}

/** The plugins whose entries may go, or the answer when none may. */
type DeleteVerdict =
  | {
      readonly kind: "free";
      readonly stores: readonly StoreEntries[];
    }
  | { readonly kind: "settled"; readonly outcome: OptionDeleteOutcome };

/** Loads a config file, and counts a link with no target as a file that cannot be read. */
async function readConfigFile(filePath: string): Promise<ScopeConfig | "absent" | "unreadable"> {
  const loaded = await loadConfig(filePath);
  if (loaded.status === "valid") {
    return loaded.config;
  }

  return loaded.status === "absent" && (await missingPolicyFile(filePath))
    ? "absent"
    : "unreadable";
}

/** The plugins that have an entry in a member of a file, or nothing when the member is no object. */
function entriesIn(
  content: Readonly<Record<string, unknown>>,
  member: "pluginConfigs" | "pluginSecrets",
  pluginIds: readonly string[],
): readonly string[] | undefined {
  const entries = ownValue(content, member);
  if (entries === undefined) {
    return [];
  }

  return typeof entries === "object" && entries !== null && !Array.isArray(entries)
    ? pluginIds.filter((pluginId) => Object.hasOwn(entries, pluginId))
    : undefined;
}

/** Reads the user's config. */
async function readOptions(
  user: ScopedLocations,
  pluginIds: readonly string[],
): Promise<StoreEntries> {
  const config = await readConfigFile(user.baseConfigJsonPath);
  if (config === "absent") {
    return { store: "options", pluginIds: [] };
  }

  const found =
    config === "unreadable" ? undefined : entriesIn({ ...config }, "pluginConfigs", pluginIds);
  return config === "unreadable" || found === undefined
    ? { store: "options", pluginIds }
    : {
        store: "options",
        pluginIds: found,
        remove: (gone) =>
          deletePluginOptions(config, user.baseConfigJsonPath, user.scopeRoot, gone),
      };
}

/** Reads the user's secrets file. */
async function readSecrets(
  user: ScopedLocations,
  pluginIds: readonly string[],
): Promise<StoreEntries> {
  const file = await loadSecretsFile(user);
  if (file.kind === "absent") {
    return { store: "secrets", pluginIds: [] };
  }

  const found =
    file.kind === "unreadable" ? undefined : entriesIn(file.content, "pluginSecrets", pluginIds);
  return file.kind === "unreadable" || found === undefined
    ? { store: "secrets", pluginIds }
    : {
        store: "secrets",
        pluginIds: found,
        remove: (gone) => deletePluginSecrets(user, file.content, gone),
      };
}

/** The plugins that a scope's record holds, enabled or disabled. */
async function recordedPlugins(loc: ScopedLocations): Promise<readonly string[] | "unreadable"> {
  // `loadState` reads a link with no target as a missing file.
  for (const filePath of [loc.extensionRoot, loc.stateJsonPath]) {
    // eslint-disable-next-line no-await-in-loop -- a missing folder has no file to look at
    if (!existsSync(filePath) && !(await missingPolicyFile(filePath))) {
      return "unreadable";
    }
  }

  try {
    const { marketplaces } = await loadState(loc.extensionRoot);
    return Object.entries(marketplaces).flatMap(([marketplace, { plugins }]) =>
      Object.keys(plugins).map((plugin) => `${plugin}@${marketplace}`),
    );
  } catch (err: unknown) {
    hookDebugLog(`saved options: the ${loc.scope} record: ${errorMessage(err)}`, "options");
    return "unreadable";
  }
}

/** Reads what a scope records and declares. It takes no lock. */
async function readHoldings(loc: ScopedLocations): Promise<ScopeHoldings> {
  const files = [
    { name: basename(loc.stateJsonPath), pluginIds: await recordedPlugins(loc) },
    ...(await Promise.all(
      [loc.baseConfigJsonPath, loc.localConfigJsonPath].map(async (filePath) => {
        const config = await readConfigFile(filePath);
        return {
          name: basename(filePath),
          pluginIds: typeof config === "object" ? Object.keys(config.plugins ?? {}) : config,
        };
      }),
    )),
  ];
  const unreadable = files.find(({ pluginIds }) => pluginIds === "unreadable");
  return {
    pluginIds: new Set(
      files.flatMap(({ pluginIds }) => (typeof pluginIds === "string" ? [] : pluginIds)),
    ),
    ...(unreadable !== undefined && { unreadableFile: unreadable.name }),
  };
}

/** The files, each with those of its plugins that `isGone` accepts, without a file that has none. */
function restrictedTo(
  stores: readonly StoreEntries[],
  isGone: (pluginId: string) => boolean,
): readonly StoreEntries[] {
  return stores
    .map((entries) => ({ ...entries, pluginIds: entries.pluginIds.filter(isGone) }))
    .filter(({ pluginIds }) => pluginIds.length > 0);
}

/**
 * Decides over the files as they are now. A scope that has the plugin comes
 * before every other answer, because its options stay whatever else is wrong. In
 * the scope of the uninstall, a file that cannot be read gives no answer: the
 * command that removed the plugin has read that scope.
 */
async function judge(
  { cwd, scope, pluginIds }: OptionDeleteRequest,
  user: ScopedLocations,
): Promise<DeleteVerdict> {
  // In the order of the writes.
  const stores = [await readSecrets(user, pluginIds), await readOptions(user, pluginIds)];
  if (stores.every((entries) => entries.pluginIds.length === 0)) {
    return { kind: "settled", outcome: { scope, deleted: [] } };
  }

  const otherScope = scope === "user" ? "project" : "user";
  const own = await readHoldings(locationsFor(scope, cwd));
  const other = await readHoldings(locationsFor(otherScope, cwd));
  const left = restrictedTo(
    stores,
    (pluginId) => !own.pluginIds.has(pluginId) && !other.pluginIds.has(pluginId),
  );
  if (left.length === 0) {
    return { kind: "settled", outcome: { scope, deleted: [] } };
  }

  if (other.unreadableFile !== undefined) {
    const undecided = {
      pluginIds: pluginIds.filter((pluginId) =>
        left.some((entries) => entries.pluginIds.includes(pluginId)),
      ),
      scope: otherScope,
      file: other.unreadableFile,
      stores: left.map(({ store }) => store),
    } as const;
    return { kind: "settled", outcome: { scope, deleted: [], undecided } };
  }

  return left.every(({ remove }) => remove === undefined)
    ? {
        kind: "settled",
        outcome: { scope, deleted: [], failed: left.map((entries) => failedStore(entries)) },
      }
    : { kind: "free", stores: left };
}

/** The answer for a file that cannot be read, or whose write failed with `err`. */
function failedStore({ store, pluginIds, remove }: StoreEntries, err?: unknown): FailedStore {
  return {
    store,
    pluginIds,
    reason: remove === undefined ? "unreadable" : writeFailureReason(err),
  };
}

/** Deletes the entries of each file that can be read, one file after the other. */
async function deleteEntries(
  { scope, pluginIds }: OptionDeleteRequest,
  stores: readonly StoreEntries[],
  assertLockHeld: () => void,
): Promise<OptionDeleteOutcome> {
  const gone = new Set<string>();
  const failed: FailedStore[] = [];
  for (const entries of stores) {
    if (entries.remove === undefined) {
      failed.push(failedStore(entries));
      continue;
    }

    try {
      assertLockHeld();
      // eslint-disable-next-line no-await-in-loop -- the secrets go first, and each write needs the lock
      await entries.remove(entries.pluginIds);
      entries.pluginIds.forEach((pluginId) => gone.add(pluginId));
    } catch (err: unknown) {
      logFailure(err);
      failed.push(failedStore(entries, err));
    }
  }

  return {
    scope,
    deleted: pluginIds.filter((pluginId) => gone.has(pluginId)),
    ...(failed.length > 0 && { failed }),
  };
}

function logFailure(err: unknown): void {
  hookDebugLog(`saved options: the deletion failed: ${errorMessage(err)}`, "options");
}

/**
 * Deletes the saved options and the secrets of each plugin that no scope has
 * any more, in one write for each file. It never throws: a failure is part of
 * the answer, because the uninstall itself is done. It judges once before the
 * lock, so an answer that changes nothing takes no lock and makes no folder,
 * and again under the lock.
 */
export async function deleteSavedOptions(
  request: OptionDeleteRequest,
): Promise<OptionDeleteOutcome> {
  const user = locationsFor("user", request.cwd);
  const first = await judge(request, user);
  if (first.kind === "settled") {
    return first.outcome;
  }

  try {
    await mkdir(user.extensionRoot, { recursive: true });
    return await withExistingScopeLock(user, async (assertLockHeld) => {
      const verdict = await judge(request, user);
      return verdict.kind === "settled"
        ? verdict.outcome
        : deleteEntries(request, verdict.stores, assertLockHeld);
    });
  } catch (err: unknown) {
    logFailure(err);
    return {
      scope: request.scope,
      deleted: [],
      failed: first.stores.map((entries) => failedStore(entries, err)),
    };
  }
}
