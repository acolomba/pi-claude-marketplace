// orchestrators/plugin/configure.ts
//
// D-PO1-07: `/claude:plugin configure` saves option values of one plugin.
//
// The values go into the user scope's `claude-plugins.json`, also for a plugin
// that only the project installed, so no file of a project can set an option
// (D-PO1-01). The check of the pairs, the load of the file, and the write run
// under the user scope's lock, as one step. One refused pair saves nothing.
// The project scope's record is read without its lock, as `list` reads it,
// because nothing of the project changes.
//
// No message repeats a value that the user typed or saved (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import { typedOptionValue, type OptionValue } from "../../domain/option-values.ts";
import { parseUserConfig, type UserConfigSchema } from "../../domain/user-config.ts";
import { writePluginOptions } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState, type PluginInstallRecord } from "../../persistence/state-io.ts";
import { CauseListError, errorMessage } from "../../shared/errors.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { ownValue } from "../../shared/own-key.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import {
  notifyWriteRefusal,
  writeConfigUnderLock,
  writeFailureReason,
} from "../reconcile/config-setting.ts";
import { unreadableOptionsCause } from "../reconcile/delisted-plugins.ts";

import {
  CONFIGURE_CONTEXT,
  configuredRow,
  configureFailedRow,
  undeclaredKeysSentence,
  type ConfigureMsg,
} from "./configure.messaging.ts";

import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { PluginFailedMessage } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";

/** One `KEY=VALUE` argument: the key, and the text after the first `=`. */
export interface TypedOption {
  readonly key: string;
  readonly text: string;
}

export interface ConfigurePluginOptions {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  readonly plugin: string;
  readonly marketplace: string;
  /** The pairs in the order typed. The last pair of a key is the one that counts. */
  readonly pairs: readonly TypedOption[];
}

interface InstalledPlugin {
  readonly scope: Scope;
  readonly record: PluginInstallRecord;
}

/** The row of the call, in the scope it stands under. */
interface ScopedRow {
  readonly scope: Scope;
  readonly row: ConfigureMsg;
}

/** The plugin's record, of the user scope before the project scope. */
async function installedPlugin(
  { plugin, marketplace, cwd }: ConfigurePluginOptions,
  user: ScopedLocations,
): Promise<InstalledPlugin | undefined> {
  const recordIn = async (loc: ScopedLocations): Promise<InstalledPlugin | undefined> => {
    const state = await loadState(loc.extensionRoot);
    const record = ownValue(ownValue(state.marketplaces, marketplace)?.plugins, plugin);
    return record === undefined ? undefined : { scope: loc.scope, record };
  };

  return (await recordIn(user)) ?? (await recordIn(locationsFor("project", cwd)));
}

/** What the pairs save, or a sentence for every problem that they have. */
type JudgedPairs =
  | { readonly ok: true; readonly values: ReadonlyMap<string, OptionValue> }
  | { readonly ok: false; readonly reasons: readonly string[] };

/** Judges every pair: the undeclared keys first, in one sentence, and then each value. */
function judgePairs(options: UserConfigSchema, pairs: readonly TypedOption[]): JudgedPairs {
  const values = new Map<string, OptionValue>();
  const undeclared = new Set<string>();
  const reasons = new Set<string>();
  for (const { key, text } of pairs) {
    const option = ownValue(options, key);
    if (option === undefined) {
      undeclared.add(key);
      continue;
    }

    const typed = typedOptionValue(key, option, text);
    if (typed.ok) {
      values.set(key, typed.value);
    } else {
      reasons.add(typed.reason);
    }
  }

  const sentences =
    undeclared.size === 0
      ? [...reasons]
      : [undeclaredKeysSentence([...undeclared], Object.keys(options)), ...reasons];
  return sentences.length === 0 ? { ok: true, values } : { ok: false, reasons: sentences };
}

/** The failed row of a write that threw. */
function writeFailedRow(plugin: string, scope: Scope, err: unknown): PluginFailedMessage {
  return configureFailedRow(
    plugin,
    scope,
    writeFailureReason(err),
    new Error(redactAbsolutePaths(errorMessage(err))),
  );
}

/** Judges the pairs against the installed plugin and saves all of them or none. */
async function saveOptions(
  request: ConfigurePluginOptions,
  user: ScopedLocations,
  current: ScopeConfig,
): Promise<ScopedRow> {
  const { plugin, marketplace, pairs } = request;
  const installed = await installedPlugin(request, user);
  if (installed === undefined) {
    return { scope: "user", row: configureFailedRow(plugin, "user", "not installed") };
  }

  const { scope, record } = installed;
  const pluginId = `${plugin}@${marketplace}`;
  // D-PG10-14: `null` records a plugin that declares no options.
  const declared = parseUserConfig(record.userConfig ?? {});
  if (declared.kind === "malformed") {
    const cause = unreadableOptionsCause(pluginId, scope, declared.detail);
    return { scope, row: configureFailedRow(plugin, scope, "unreadable", cause) };
  }

  const judged = judgePairs(declared.schema, pairs);
  if (!judged.ok) {
    const cause = new CauseListError(judged.reasons);
    return { scope, row: configureFailedRow(plugin, scope, "invalid options", cause) };
  }

  try {
    await writePluginOptions(
      current,
      user.baseConfigJsonPath,
      user.scopeRoot,
      pluginId,
      judged.values,
    );
  } catch (err) {
    return { scope, row: writeFailedRow(plugin, scope, err) };
  }

  return { scope, row: configuredRow(plugin, scope, record.version) };
}

/**
 * Saves the option values of `pairs` for one installed plugin, all of them or
 * none, and sends one row that says what happened. A plugin with no record and
 * a held lock have their row in the user scope, whose lock and file it is.
 */
export async function configurePlugin(request: ConfigurePluginOptions): Promise<void> {
  const { ctx, run, cwd, plugin, marketplace } = request;
  const user = locationsFor("user", cwd);
  let answer: ScopedRow;
  try {
    const outcome = await writeConfigUnderLock(
      { cwd, loc: user, filePath: user.baseConfigJsonPath },
      (current) => saveOptions(request, user, current),
    );
    if (outcome.kind !== "written") {
      notifyWriteRefusal({ ctx, run }, user, outcome);
      return;
    }

    answer = outcome.written;
  } catch (err) {
    answer = { scope: "user", row: writeFailedRow(plugin, "user", err) };
  }

  const { scope, row } = answer;
  notifyWithContext(
    ctx,
    run,
    CONFIGURE_CONTEXT,
    [{ name: marketplace, scope, plugins: [row] }],
    undefined,
    "single",
  );
}
