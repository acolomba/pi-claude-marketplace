import { isRecordedButDisabled } from "../../persistence/state-io.ts";
import { ownValue } from "../../shared/own-key.ts";

import type { ScopeConfig } from "../../persistence/config-io.ts";

type PluginConfigMap = ScopeConfig["plugins"];
type PluginConfigEntry = NonNullable<PluginConfigMap>[string];

function entryFor(plugins: PluginConfigMap, key: string): PluginConfigEntry | undefined {
  return ownValue(plugins, key);
}

/**
 * DFEN-05 / LAYER-09: reads the user's raw install-time enablement opinion
 * across the scope's two layers.
 *
 * The merge reads `enabled` field by field, so this read does too: the local
 * entry's `enabled` wins when it is set, and the base entry's applies
 * otherwise. The raw tri-state is preserved (`undefined` when neither layer
 * sets it) so the install flow, not this selector, decides when a plugin
 * declaration may supply the effective default.
 */
export function resolveInstallDeclaredEnabled(args: {
  readonly current: ScopeConfig;
  readonly other: ScopeConfig | undefined;
  readonly targetIsLocal: boolean;
  readonly key: string;
  /** A promotion writes enabled: true only when it restores a disabled dependency. */
  readonly promotion?: { readonly enabled: boolean } | undefined;
}): boolean | undefined {
  const otherPlugins = args.other?.plugins;
  const local = args.targetIsLocal ? args.current.plugins : otherPlugins;
  const base = args.targetIsLocal ? otherPlugins : args.current.plugins;
  const override = entryFor(local, args.key)?.enabled;
  if (args.promotion && isRecordedButDisabled(args.promotion)) {
    return args.targetIsLocal ? true : (override ?? true);
  }

  return override ?? entryFor(base, args.key)?.enabled;
}

/**
 * D-CPL5-07, which amends DFEN-05: what the declaration of a plugin that a
 * typed install turned on says. A `--local` install of a plugin that the config
 * turns off writes `enabled: true`: a bare key would leave the `false` of the
 * base file in force (LAYER-09), and that file belongs to the project. Without
 * the flag the key stays bare, and `writeTurnedOnConfigEntries` turns each
 * `false` into `true`.
 */
export function turnedOnPatch(args: Parameters<typeof resolveInstallDeclaredEnabled>[0]): {
  readonly enabled?: true;
} {
  return args.targetIsLocal && resolveInstallDeclaredEnabled(args) === false
    ? { enabled: true }
    : {};
}
