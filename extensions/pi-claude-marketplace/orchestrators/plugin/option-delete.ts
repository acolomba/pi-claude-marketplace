// orchestrators/plugin/option-delete.ts
//
// D-PO4-06: the one place that deletes the saved options of uninstalled
// plugins. They stand under `pluginConfigs` in the user scope's
// `claude-plugins.json`, one entry for each plugin, and both scopes read the
// same entry. So an entry goes only with the last installation.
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
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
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

/**
 * What became of the saved options. A plugin that is in none of the lists had
 * no saved options, or another installation of it still needs them.
 */
export interface OptionDeleteOutcome {
  /** The scope that the plugins were removed from. */
  readonly scope: Scope;
  /** The plugins whose saved options are gone. */
  readonly deleted: readonly string[];
  /** The plugins whose options stay, because `file` of `scope` cannot be read. */
  readonly undecided?: {
    readonly pluginIds: readonly string[];
    readonly scope: Scope;
    readonly file: string;
  };
  /** The plugins whose options may still be there, because the deletion failed. */
  readonly failed?: {
    readonly pluginIds: readonly string[];
    readonly reason: ReturnType<typeof writeFailureReason>;
  };
}

/** The user's config and the plugins that can have an entry in it. */
interface OptionStore {
  /** Absent when the file, or its `pluginConfigs`, cannot be read. */
  readonly config?: ScopeConfig;
  readonly pluginIds: readonly string[];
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
      readonly config: ScopeConfig;
      readonly pluginIds: readonly string[];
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

/** Reads the user's config and names the plugins that have an entry in it. */
async function readStore(filePath: string, pluginIds: readonly string[]): Promise<OptionStore> {
  const config = await readConfigFile(filePath);
  if (config === "absent") {
    return { pluginIds: [] };
  }

  if (config === "unreadable") {
    return { pluginIds };
  }

  // The config schema does not type `pluginConfigs`.
  const entries: unknown = Reflect.get(config, "pluginConfigs");
  if (entries === undefined) {
    return { config, pluginIds: [] };
  }

  return typeof entries === "object" && entries !== null && !Array.isArray(entries)
    ? { config, pluginIds: pluginIds.filter((pluginId) => Object.hasOwn(entries, pluginId)) }
    : { pluginIds };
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
  const store = await readStore(user.baseConfigJsonPath, pluginIds);
  if (store.pluginIds.length === 0) {
    return { kind: "settled", outcome: { scope, deleted: [] } };
  }

  const otherScope = scope === "user" ? "project" : "user";
  const own = await readHoldings(locationsFor(scope, cwd));
  const other = await readHoldings(locationsFor(otherScope, cwd));
  const gone = store.pluginIds.filter(
    (pluginId) => !own.pluginIds.has(pluginId) && !other.pluginIds.has(pluginId),
  );
  if (gone.length === 0) {
    return { kind: "settled", outcome: { scope, deleted: [] } };
  }

  if (other.unreadableFile !== undefined) {
    const undecided = { pluginIds: gone, scope: otherScope, file: other.unreadableFile } as const;
    return { kind: "settled", outcome: { scope, deleted: [], undecided } };
  }

  return store.config === undefined
    ? {
        kind: "settled",
        outcome: { scope, deleted: [], failed: { pluginIds: gone, reason: "unreadable" } },
      }
    : { kind: "free", config: store.config, pluginIds: gone };
}

/**
 * Deletes the saved options of each plugin that no scope has any more, in one
 * write. It never throws: a failure is part of the answer, because the
 * uninstall itself is done. It judges once before the lock, so an answer that
 * changes nothing takes no lock and makes no folder, and again under the lock.
 */
export async function deleteSavedOptions(
  request: OptionDeleteRequest,
): Promise<OptionDeleteOutcome> {
  const { cwd, scope } = request;
  const user = locationsFor("user", cwd);
  const first = await judge(request, user);
  if (first.kind === "settled") {
    return first.outcome;
  }

  try {
    await mkdir(user.extensionRoot, { recursive: true });
    return await withExistingScopeLock(user, async (assertLockHeld) => {
      const verdict = await judge(request, user);
      if (verdict.kind === "settled") {
        return verdict.outcome;
      }

      assertLockHeld();
      await deletePluginOptions(
        verdict.config,
        user.baseConfigJsonPath,
        user.scopeRoot,
        verdict.pluginIds,
      );
      return { scope, deleted: verdict.pluginIds };
    });
  } catch (err: unknown) {
    hookDebugLog(`saved options: the deletion failed: ${errorMessage(err)}`, "options");
    return {
      scope,
      deleted: [],
      failed: { pluginIds: first.pluginIds, reason: writeFailureReason(err) },
    };
  }
}
