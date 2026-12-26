// orchestrators/plugin/configure.ts
//
// D-PO1-07: `/claude:plugin configure` saves option values of one plugin.
//
// The values go into the user scope's `claude-plugins.json`, also for a plugin
// that only the project installed, so no file of a project can set an option
// (D-PO1-01). The check of the pairs, the load of the file, and the write run
// under the user scope's lock, as one step. One refused pair saves nothing, and
// neither does any pair while the plugin's saved values cannot be read: that
// text in the file is the user's own.
// The project scope's record is read without its lock, as `list` reads it,
// because nothing of the project changes.
//
// Both scopes can hold the plugin, in two versions. There is one set of values,
// so a value must fit the option of each record that declares its key.
//
// No message repeats a value that the user typed or saved (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import {
  savedOptionText,
  typedOptionValue,
  type OptionValue,
  type TypedOptionValue,
} from "../../domain/option-values.ts";
import {
  parseUserConfig,
  type UserConfigOption,
  type UserConfigSchema,
} from "../../domain/user-config.ts";
import { writePluginOptions } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { savedOptionsIn } from "../../persistence/saved-options.ts";
import {
  isRecordedButDisabled,
  loadState,
  type PluginInstallRecord,
} from "../../persistence/state-io.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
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

/** One installation of the plugin, and the scope whose state records it. */
interface InstalledPlugin {
  readonly scope: Scope;
  readonly record: PluginInstallRecord;
}

/** An installation whose recorded options parse. */
interface DeclaringPlugin extends InstalledPlugin {
  readonly options: UserConfigSchema;
}

/** A row, and the scope whose block it stands in. */
interface ScopedRow {
  readonly scope: Scope;
  readonly row: ConfigureMsg;
}

/** The plugin's records, of the user scope before the project scope. */
async function installedPlugins(
  { plugin, marketplace, cwd }: ConfigurePluginOptions,
  user: ScopedLocations,
): Promise<readonly InstalledPlugin[]> {
  const found = await Promise.all(
    [user, locationsFor("project", cwd)].map(async ({ scope, extensionRoot }) => {
      const state = await loadState(extensionRoot);
      const record = ownValue(ownValue(state.marketplaces, marketplace)?.plugins, plugin);
      return record === undefined ? [] : [{ scope, record }];
    }),
  );
  return found.flat();
}

/** The option of one record that a pair names, and what the pair's text gives for it. */
interface JudgedOption {
  readonly scope: Scope;
  readonly option: UserConfigOption;
  readonly typed: TypedOptionValue;
}

/** Judges one pair against each record that declares its key. */
function judgePair(
  installed: readonly DeclaringPlugin[],
  { key, text }: TypedOption,
): readonly JudgedOption[] {
  return installed.flatMap(({ scope, options }) => {
    const option = ownValue(options, key);
    return option === undefined
      ? []
      : [{ scope, option, typed: typedOptionValue(key, option, text) }];
  });
}

/**
 * The JSON value to save for a text that fits every option of `judged`. It is
 * `value`, unless its own text does not fit another record's option, as `true`
 * for the typed `1` does not fit a number. Then it is the text as typed.
 */
function valueForEvery(
  judged: readonly JudgedOption[],
  { key, text }: TypedOption,
  value: OptionValue,
): OptionValue {
  return judged.every(({ option }) => savedOptionText(key, option, value).ok) ? value : text.trim();
}

/** The keys that the records declare, of the first record before those that only the next has. */
function knownKeys(installed: readonly DeclaringPlugin[]): readonly string[] {
  return [...new Set(installed.flatMap(({ options }) => Object.keys(options)))];
}

/**
 * What the pairs save, or a sentence for every problem that they have and the
 * first scope whose record refuses a pair.
 */
type JudgedPairs =
  | { readonly ok: true; readonly values: ReadonlyMap<string, OptionValue> }
  | { readonly ok: false; readonly scope: Scope; readonly reasons: readonly string[] };

/** Judges every pair: the undeclared keys first, in one sentence, and then each value. */
function judgePairs(
  installed: readonly DeclaringPlugin[],
  pairs: readonly TypedOption[],
): JudgedPairs {
  const values = new Map<string, OptionValue>();
  const undeclared = new Set<string>();
  const reasons = new Set<string>();
  const refusing = new Set<Scope>();
  for (const pair of pairs) {
    const judged = judgePair(installed, pair);
    const [first] = judged;
    if (first === undefined) {
      undeclared.add(pair.key);
      installed.forEach(({ scope }) => refusing.add(scope));
      continue;
    }

    if (first.typed.ok) {
      values.set(pair.key, valueForEvery(judged, pair, first.typed.value));
    }

    for (const { scope, typed } of judged) {
      if (!typed.ok) {
        reasons.add(typed.reason);
        refusing.add(scope);
      }
    }
  }

  const sentences =
    undeclared.size === 0
      ? [...reasons]
      : [undeclaredKeysSentence([...undeclared], knownKeys(installed)), ...reasons];
  return sentences.length === 0
    ? { ok: true, values }
    : { ok: false, scope: refusing.has("user") ? "user" : "project", reasons: sentences };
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

/** Judges the pairs against every record of the plugin and saves all of them or none. */
async function saveOptions(
  request: ConfigurePluginOptions,
  user: ScopedLocations,
  current: ScopeConfig,
): Promise<readonly ScopedRow[]> {
  const { plugin, marketplace, pairs } = request;
  const installed = await installedPlugins(request, user);
  const [first] = installed;
  if (first === undefined) {
    return [{ scope: "user", row: configureFailedRow(plugin, "user", "not installed") }];
  }

  const pluginId = `${plugin}@${marketplace}`;
  // The loaded config that the write changes, so no edit slips in between.
  const saved = savedOptionsIn(current).of(pluginId);
  if (saved.kind === "unreadable") {
    const cause = new Error(saved.reason);
    return [
      { scope: first.scope, row: configureFailedRow(plugin, first.scope, "unreadable", cause) },
    ];
  }

  const declaring: DeclaringPlugin[] = [];
  for (const { scope, record } of installed) {
    // D-PG10-14: `null` records a plugin that declares no options.
    const declared = parseUserConfig(record.userConfig ?? {});
    if (declared.kind === "malformed") {
      const cause = unreadableOptionsCause(pluginId, scope, declared.detail);
      return [{ scope, row: configureFailedRow(plugin, scope, "unreadable", cause) }];
    }

    declaring.push({ scope, record, options: declared.schema });
  }

  const judged = judgePairs(declaring, pairs);
  if (!judged.ok) {
    const { scope, reasons } = judged;
    const cause = new CauseListError(reasons);
    return [{ scope, row: configureFailedRow(plugin, scope, "invalid options", cause) }];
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
    return [{ scope: first.scope, row: writeFailedRow(plugin, first.scope, err) }];
  }

  return installed.map(({ scope, record }) => ({
    scope,
    row: configuredRow(plugin, scope, record.version, !isRecordedButDisabled(record)),
  }));
}

/**
 * Saves the option values of `pairs` for one installed plugin, all of them or
 * none, and sends one row for each scope that has the plugin, or one row that
 * says why nothing was saved. A plugin with no record and a held lock have
 * their row in the user scope, whose lock and file it is.
 */
export async function configurePlugin(request: ConfigurePluginOptions): Promise<void> {
  const { ctx, run, cwd, plugin, marketplace } = request;
  const user = locationsFor("user", cwd);
  let answer: readonly ScopedRow[];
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
    answer = [{ scope: "user", row: writeFailedRow(plugin, "user", err) }];
  }

  const blocks = answer
    .map(({ scope, row }) => ({ name: marketplace, scope, plugins: [row] }))
    .sort(compareByNameThenScope);
  // One call is one operation, so two rows of one plugin get no tally.
  notifyWithContext(ctx, run, CONFIGURE_CONTEXT, blocks, undefined, "single");
}
