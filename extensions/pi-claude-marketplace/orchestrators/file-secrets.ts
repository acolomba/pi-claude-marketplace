// orchestrators/file-secrets.ts
//
// D-PO4-02: which options `/claude:plugin configure` can take out of the
// secrets file. An option that its plugin does not mark as sensitive is a
// secret while its value stands there, and the next save moves the value into
// `claude-plugins.json`. The other scope can hold another version of the
// plugin. When that version marks the option, a save keeps the value in the
// secrets file, so the notice of a held-back server must not name the command.
// When the other scope has the plugin from another source, `configure` saves
// nothing, so it can move no option (D-PO-06).
//
// The other scope's record is read without its lock, as a save reads it, and
// whether or not Pi trusts the project (D-PO-07).
//
// NFR-5: offline. It names no git surface.

import { parseUserConfig, type ResolvedOptions } from "../domain/user-config.ts";
import { locationsFor } from "../persistence/locations.ts";
import { optionOwnerOf } from "../persistence/option-owner.ts";
import { loadState } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { ownValue } from "../shared/own-key.ts";

import type { OptionOwner } from "../domain/option-values.ts";
import type { Scope } from "../shared/types.ts";

/** One installation of a plugin. */
export interface InstallationPlace {
  readonly scope: Scope;
  readonly cwd: string;
  readonly plugin: string;
  readonly marketplace: string;
  /** Whose saved values the installation gets (D-PO-06). */
  readonly owner: OptionOwner;
}

/**
 * Gives a check whether the plugin's record in the other scope lets a save move
 * an option. A record that cannot be read stops every save, so it lets none
 * move.
 */
async function otherScopeAllows({
  scope,
  cwd,
  plugin,
  marketplace,
  owner,
}: InstallationPlace): Promise<(key: string) => boolean> {
  const other = scope === "user" ? "project" : "user";
  try {
    const state = await loadState(locationsFor(other, cwd).extensionRoot);
    const origin = ownValue(state.marketplaces, marketplace);
    const record = ownValue(origin?.plugins, plugin);
    if (
      origin !== undefined &&
      record !== undefined &&
      optionOwnerOf(plugin, origin).key !== owner.key
    ) {
      return () => false;
    }

    const declared = parseUserConfig(record?.userConfig ?? {});
    return (key) => declared.kind === "ok" && ownValue(declared.schema, key)?.sensitive !== true;
  } catch (err) {
    hookDebugLog(`${other}-scope record of the plugin not read: ${errorMessage(err)}`, "state");
    return () => false;
  }
}

/**
 * Gives `options` with only those `fileSecrets` that a save of `configure`
 * moves into `claude-plugins.json`. `place` is the installation that `options`
 * belongs to. It never throws.
 */
export async function withMovableFileSecrets(
  options: ResolvedOptions,
  place: InstallationPlace,
): Promise<ResolvedOptions> {
  const { fileSecrets, ...others } = options;
  if (fileSecrets === undefined) {
    return options;
  }

  const allows = await otherScopeAllows(place);
  const movable = [...fileSecrets].filter(allows);
  return movable.length === 0 ? others : { ...others, fileSecrets: new Set(movable) };
}
