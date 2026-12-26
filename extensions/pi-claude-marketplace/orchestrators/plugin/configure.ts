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
// because the save changes nothing of the project.
//
// After the save, and with its lock released, the servers of each scope that
// has the plugin enabled follow the values: the entries of `mcp-adapter.json`
// are held back or released under the lock of their own scope, the user scope
// first (D-PO1-06). The project scope counts only while Pi trusts the project
// and the two scope roots are distinct (D-PG10-23, ISO-04). A scope whose
// entries could not follow gets a warning, and the values stay saved.
//
// Both scopes can hold the plugin, in two versions. There is one set of values,
// so a value must fit the option of each record that declares its key.
//
// No message repeats a value that the user typed or saved (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import {
  longTextRefusal,
  typedOptionValue,
  type OptionRule,
  type OptionValue,
  type TypedOptionValue,
} from "../../domain/option-values.ts";
import {
  fitsHookVariable,
  parseUserConfig,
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
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { ownValue } from "../../shared/own-key.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { classifyReadPassThrow } from "../reconcile/apply-outcomes.ts";
import {
  notifyWriteRefusal,
  writeConfigUnderLock,
  writeFailureReason,
} from "../reconcile/config-setting.ts";
import { unreadableOptionsCause } from "../reconcile/delisted-plugins.ts";
import { syncPluginOptionServers } from "../reconcile/option-withhold.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import {
  CONFIGURE_CONTEXT,
  configuredRow,
  configureFailedRow,
  undeclaredKeysSentence,
  unsyncedRow,
  type ConfigureMsg,
} from "./configure.messaging.ts";

import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type {
  McpConfigNotice,
  PluginConfiguredMessage,
  PluginFailedMessage,
} from "../../shared/notification-types.ts";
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
  /** Pi's trust answer for `cwd`. */
  readonly projectTrusted: boolean;
  /** The pairs in the order typed. The last pair of a key is the one that counts. */
  readonly pairs: readonly TypedOption[];
}

/** Brings the MCP servers of one scope up to date with the saved values. */
export type SyncPluginServers = typeof syncPluginOptionServers;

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

/** The row of a save, for a scope whose plugin is enabled or disabled. */
interface SavedRow {
  readonly scope: Scope;
  readonly row: PluginConfiguredMessage;
  readonly enabled: boolean;
}

/** One saved row for each scope that has the plugin, or the one row of a refusal. */
type SaveAnswer =
  | { readonly kind: "saved"; readonly rows: readonly SavedRow[] }
  | { readonly kind: "refused"; readonly row: ScopedRow };

function refusedIn(scope: Scope, row: ConfigureMsg): SaveAnswer {
  return { kind: "refused", row: { scope, row } };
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

/** The scope of one record that declares the key of a pair, and what the pair's text gives for it. */
interface JudgedOption {
  readonly scope: Scope;
  readonly typed: TypedOptionValue;
}

/**
 * Judges one text against one option. A value that the resolver refuses,
 * because no environment variable can hold it, is not saved (D-PO1-02).
 */
function judgeText({ key, text }: TypedOption, option: OptionRule): TypedOptionValue {
  const typed = typedOptionValue(key, option, text);
  return typed.ok && !fitsHookVariable(key, String(typed.value))
    ? { ok: false, reason: longTextRefusal(key).reason }
    : typed;
}

/** Judges one pair against each record that declares its key. */
function judgePair(
  installed: readonly DeclaringPlugin[],
  pair: TypedOption,
): readonly JudgedOption[] {
  return installed.flatMap(({ scope, options }) => {
    const option = ownValue(options, pair.key);
    return option === undefined ? [] : [{ scope, typed: judgeText(pair, option) }];
  });
}

/**
 * The JSON value to save for a text that fits every option of `judged`. It is
 * `value`, the first one's, when every option gives the same value or when it
 * reads as the text that the user typed. Otherwise it is the text as typed,
 * which fits an option of every type: with `3.1` for the typed `3.10`, a text
 * option of the other scope would get another text (D-PO1-02).
 */
function valueForEvery(
  judged: readonly JudgedOption[],
  { text }: TypedOption,
  value: OptionValue,
): OptionValue {
  const trimmed = text.trim();
  const isSame = judged.every(({ typed }) => typed.ok && typed.value === value);
  return isSame || String(value) === trimmed ? value : trimmed;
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
): Promise<SaveAnswer> {
  const { plugin, marketplace, pairs } = request;
  const installed = await installedPlugins(request, user);
  const [first] = installed;
  if (first === undefined) {
    return refusedIn("user", configureFailedRow(plugin, "user", "not installed"));
  }

  const pluginId = `${plugin}@${marketplace}`;
  // The loaded config that the write changes, so no edit slips in between.
  const saved = savedOptionsIn(current).of(pluginId);
  if (saved.kind === "unreadable") {
    const cause = new Error(saved.reason);
    return refusedIn(first.scope, configureFailedRow(plugin, first.scope, "unreadable", cause));
  }

  const declaring: DeclaringPlugin[] = [];
  for (const { scope, record } of installed) {
    // D-PG10-14: `null` records a plugin that declares no options.
    const declared = parseUserConfig(record.userConfig ?? {});
    if (declared.kind === "malformed") {
      const cause = unreadableOptionsCause(pluginId, scope, declared.detail);
      return refusedIn(scope, configureFailedRow(plugin, scope, "unreadable", cause));
    }

    declaring.push({ scope, record, options: declared.schema });
  }

  const judged = judgePairs(declaring, pairs);
  if (!judged.ok) {
    const { scope, reasons } = judged;
    const cause = new CauseListError(reasons);
    return refusedIn(scope, configureFailedRow(plugin, scope, "invalid options", cause));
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
    return refusedIn(first.scope, writeFailedRow(plugin, first.scope, err));
  }

  const rows = installed.map(({ scope, record }): SavedRow => {
    const enabled = !isRecordedButDisabled(record);
    return { scope, enabled, row: configuredRow(plugin, scope, record.version, enabled) };
  });
  return { kind: "saved", rows };
}

/**
 * Brings the servers of the saved rows' scopes up to date, one scope after the
 * other. It gives the rows, each with a warning for a scope that failed, and
 * the notices of the scopes that did not.
 */
async function syncSavedScopes(
  { cwd, plugin, marketplace, projectTrusted }: ConfigurePluginOptions,
  saved: readonly SavedRow[],
  sync: SyncPluginServers,
): Promise<{ readonly rows: readonly ScopedRow[]; readonly notices: readonly McpConfigNotice[] }> {
  const projectLoads = await projectScopeLoads(cwd, projectTrusted);
  const rows: ScopedRow[] = [];
  const notices: McpConfigNotice[] = [];
  for (const { scope, row, enabled } of saved) {
    if (!enabled || (scope === "project" && !projectLoads)) {
      rows.push({ scope, row });
      continue;
    }

    try {
      // eslint-disable-next-line no-await-in-loop -- the scopes sync one after the other, user first, so no two locks are held at once
      notices.push(...(await sync({ scope, cwd, plugin, marketplace })));
      rows.push({ scope, row });
    } catch (err) {
      const failure = new Error(redactAbsolutePaths(errorMessage(err)));
      rows.push({ scope, row: unsyncedRow(row, scope, classifyReadPassThrow(err), failure) });
    }
  }

  return { rows, notices };
}

/**
 * Saves the option values of `pairs` for one installed plugin, all of them or
 * none, and sends one row for each scope that has the plugin, or one row that
 * says why nothing was saved. After a save it brings the plugin's MCP servers
 * up to date, and the notices about them follow the rows (D-PO1-07). A plugin
 * with no record and a held lock have their row in the user scope, whose lock
 * and file it is.
 */
export async function configurePlugin(
  request: ConfigurePluginOptions,
  sync: SyncPluginServers = syncPluginOptionServers,
): Promise<void> {
  const { ctx, run, cwd, plugin, marketplace } = request;
  const user = locationsFor("user", cwd);
  let answer: SaveAnswer;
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
    answer = refusedIn("user", writeFailedRow(plugin, "user", err));
  }

  const { rows, notices } =
    answer.kind === "saved"
      ? await syncSavedScopes(request, answer.rows, sync)
      : { rows: [answer.row], notices: [] };
  const blocks = rows
    .map(({ scope, row }) => ({ name: marketplace, scope, plugins: [row] }))
    .sort(compareByNameThenScope);
  // One call is one operation, so two rows of one plugin get no tally.
  notifyWithContext(ctx, run, CONFIGURE_CONTEXT, blocks, undefined, "single");
  notifyMcpConfigNotices(ctx, run, notices);
}
