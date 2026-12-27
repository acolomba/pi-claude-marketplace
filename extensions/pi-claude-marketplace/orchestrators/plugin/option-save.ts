// orchestrators/plugin/option-save.ts
//
// D-PO1-07 / D-PO3-03: the one place that judges typed option values, saves
// them, and brings the plugin's MCP servers up to date. `configure` and
// `install --config` both call it, so a pair gets the same verdict and the same
// sentence from each. It gives data: it builds no row and sends nothing.
//
// The values go into two files of the user scope, also for a plugin that only
// the project installed, so no file of a project can set an option (D-PO1-01):
// the value of a sensitive option into the secrets file, and every other value
// into `claude-plugins.json` (D-PO4-03). The load of both files, the check of
// the pairs, and the writes run under one lock of the user scope. One refused
// pair saves nothing, and neither does any pair while the plugin's values in one
// of the files cannot be read: that text is the user's own (D-PO4-01).
//
// The secrets file is written first. The same write takes out the old values of
// the other keys, because a value there would win over the one in
// `claude-plugins.json`, and the write of that file takes out the old values of
// the secrets (D-PO4-02). A file that a save does not change is not written.
// When only the second write fails, the answer says which values are saved, and
// the same command run again completes the save (D-PO4-03).
//
// The project scope's record is read without its lock, as `list` reads it,
// because the save changes nothing of the project. The record of a project that
// Pi does not trust counts too, except that it never sends a value to
// `claude-plugins.json` on its own (D-PO4-02). The answer says for which options
// this decided, because such a value stays a secret until the next save.
//
// After the save, and with its lock released, the servers of each scope that
// has the plugin enabled follow the values: the entries of `mcp-adapter.json`
// are held back or released under the lock of their own scope, the user scope
// first (D-PO1-06). The project scope counts only while Pi trusts the project
// and the two scope roots are distinct (D-PG10-23, ISO-04).
//
// Both scopes can hold the plugin, in two versions. There is one set of values,
// so a value must fit the option of each record that declares its key.
//
// No sentence repeats a value that the user typed or saved, nor a typed key that
// can be a part of a value (D-PO1-09).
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
import { loadSecretsFile, secretsOf, writePluginSecrets } from "../../persistence/secrets-io.ts";
import {
  isRecordedButDisabled,
  loadState,
  type PluginInstallRecord,
} from "../../persistence/state-io.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { SCOPES } from "../../shared/types.ts";
import { classifyReadPassThrow } from "../reconcile/apply-outcomes.ts";
import { writeConfigUnderLock, writeFailureReason } from "../reconcile/config-setting.ts";
import { unreadableOptionsCause } from "../reconcile/delisted-plugins.ts";
import { syncPluginOptionServers } from "../reconcile/option-withhold.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import {
  partialSaveSentence,
  undeclaredKeysSentence,
  untrustedSaveSentences,
} from "./configure.messaging.ts";

import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { SecretsFile } from "../../persistence/secrets-io.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { OptionStoreFile } from "../../shared/option-remedies.ts";
import type { Scope } from "../../shared/types.ts";
import type { ConfigWriteRefusal } from "../reconcile/config-setting.ts";

/** One `KEY=VALUE` argument: the key, and the text after the first `=`. */
export interface TypedOption {
  readonly key: string;
  readonly text: string;
}

/** The plugin, and the pairs to save for it. */
export interface OptionSaveRequest {
  readonly cwd: string;
  readonly plugin: string;
  readonly marketplace: string;
  /** Pi's trust answer for `cwd`. */
  readonly projectTrusted: boolean;
  /** The pairs in the order typed. The last pair of a key is the one that counts. */
  readonly pairs: readonly TypedOption[];
  /**
   * The sentences for arguments that are no pair. One fault refuses every pair,
   * and the faults stand before the sentences on the pairs (D-PO3-03).
   */
  readonly faults?: readonly string[];
}

/** Brings the MCP servers of one scope up to date with the saved values. */
export type SyncPluginServers = typeof syncPluginOptionServers;

/** Why the servers of a scope could not follow the saved values. */
export interface OptionSyncFailure {
  readonly reason: ReturnType<typeof classifyReadPassThrow>;
  readonly error: Error;
}

/** One scope that has the plugin, after a save. */
export interface SavedScope {
  readonly scope: Scope;
  readonly version: string;
  readonly enabled: boolean;
  /** Whether the entries of the scope's `mcp-adapter.json` were brought up to date. */
  readonly synced: boolean;
  /** Present when the values are saved and the scope's servers could not follow them. */
  readonly failure?: OptionSyncFailure;
}

/** The closed-set reason of a save that judged the pairs, or tried to, and saved no value. */
export type OptionSaveRefusal =
  "not installed" | "invalid options" | ReturnType<typeof writeFailureReason>;

/**
 * What a save gives: the scopes that have the plugin, of the user scope before
 * the project scope, and the notices of their servers; or why nothing was
 * saved. `advisories` holds what else the user must know about the save, one
 * sentence each, and is absent when there is none. `partial` is a save whose
 * secrets are saved and whose write of `claude-plugins.json` failed (D-PO4-03).
 * `scope` is the scope whose record or file refused, and `sentences` holds one
 * text for each cause.
 */
export type OptionSaveAnswer =
  | {
      readonly kind: "saved";
      readonly scopes: readonly SavedScope[];
      readonly notices: readonly McpConfigNotice[];
      readonly advisories?: readonly string[];
    }
  | {
      readonly kind: "refused";
      readonly scope: Scope;
      readonly reason: OptionSaveRefusal;
      readonly sentences: readonly string[];
    }
  | {
      readonly kind: "partial";
      readonly scope: Scope;
      readonly reason: ReturnType<typeof writeFailureReason>;
      readonly sentences: readonly string[];
    }
  | { readonly kind: "not-written"; readonly refusal: ConfigWriteRefusal };

type RefusedSave = Extract<OptionSaveAnswer, { kind: "refused" }>;

/** A save that did not save every value. */
type StoppedSave = RefusedSave | Extract<OptionSaveAnswer, { kind: "partial" }>;

/** The scopes of a save that wrote every value, or why it stopped. */
type SaveOutcome =
  | {
      readonly kind: "saved";
      readonly scopes: readonly SavedScope[];
      readonly advisories?: readonly string[];
    }
  | StoppedSave;

/** One installation of the plugin, and the scope whose state records it. */
export interface InstalledPlugin {
  readonly scope: Scope;
  readonly record: PluginInstallRecord;
}

/** An installation whose recorded options parse. */
interface DeclaringPlugin extends InstalledPlugin {
  readonly options: UserConfigSchema;
  /** False for the record of a project that Pi does not trust. */
  readonly trusted: boolean;
}

function refusedIn(
  scope: Scope,
  reason: OptionSaveRefusal,
  sentences: readonly string[],
): RefusedSave {
  return { kind: "refused", scope, reason, sentences };
}

/** The refusal of a write that threw. */
function writeFailed(scope: Scope, err: unknown): RefusedSave {
  return refusedIn(scope, writeFailureReason(err), [redactAbsolutePaths(errorMessage(err))]);
}

/** The plugin's records in `scopes`, in the order of `scopes`. It takes no lock. */
export async function installedPlugins(
  { plugin, marketplace, cwd }: Pick<OptionSaveRequest, "plugin" | "marketplace" | "cwd">,
  scopes: readonly Scope[],
): Promise<readonly InstalledPlugin[]> {
  const found = await Promise.all(
    scopes.map(async (scope) => {
      const state = await loadState(locationsFor(scope, cwd).extensionRoot);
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

/** Gives, for one option key, the files that hold a saved value, `claude-plugins.json` first. */
type SavedFiles = (key: string) => readonly OptionStoreFile[];

/**
 * Judges one text against one option. A value that the resolver refuses,
 * because no environment variable can hold it, is not saved (D-PO1-02).
 */
function judgeText(
  { key, text }: TypedOption,
  option: OptionRule,
  files: readonly OptionStoreFile[],
): TypedOptionValue {
  const typed = typedOptionValue(key, option, text, files);
  return typed.ok && !fitsHookVariable(key, String(typed.value))
    ? { ok: false, reason: longTextRefusal(key).reason }
    : typed;
}

/**
 * Why a new value of an option is a secret: a record marks the option as
 * sensitive (`marked`), or only a project that Pi does not trust says that it is
 * not (`untrusted`). `plain` is a value that is no secret. Two installed
 * versions can disagree, and the mark of one is enough: users copy and share
 * `claude-plugins.json`, so a value that can be a secret stays out of it. The
 * record of a project that Pi does not trust can mark an option too, but it
 * never decides alone that an option is not sensitive (D-PO4-02).
 */
function secrecyOf(
  installed: readonly DeclaringPlugin[],
  key: string,
): "plain" | "marked" | "untrusted" {
  const marks = installed.flatMap(({ options, trusted }) => {
    const option = ownValue(options, key);
    return option === undefined ? [] : [{ trusted, sensitive: option.sensitive === true }];
  });
  if (marks.some(({ sensitive }) => sensitive)) {
    return "marked";
  }

  return marks.some(({ trusted }) => trusted) ? "plain" : "untrusted";
}

/** The file that a new value of an option goes into (D-PO4-02). */
function fileOf(installed: readonly DeclaringPlugin[], key: string): OptionStoreFile {
  return secrecyOf(installed, key) === "plain"
    ? "claude-plugins.json"
    : "claude-plugins.secrets.json";
}

/** Judges one pair against each record that declares its key. */
function judgePair(
  installed: readonly DeclaringPlugin[],
  pair: TypedOption,
  savedFiles: SavedFiles,
): readonly JudgedOption[] {
  const holding = savedFiles(pair.key);
  const files = holding.length === 0 ? [fileOf(installed, pair.key)] : holding;
  return installed.flatMap(({ scope, options }) => {
    const option = ownValue(options, pair.key);
    return option === undefined ? [] : [{ scope, typed: judgeText(pair, option, files) }];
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

/** The values of a save, each for its own file. No key stands in both maps. */
interface JudgedValues {
  /** The values for `claude-plugins.json`. */
  readonly values: ReadonlyMap<string, OptionValue>;
  /** The texts for the secrets file (D-PO4-01). */
  readonly secrets: ReadonlyMap<string, string>;
  /** The keys of `secrets` that are there only because Pi does not trust the project (D-PO4-02). */
  readonly untrusted: readonly string[];
}

/** Gives each value its file. */
function valuesByFile(
  installed: readonly DeclaringPlugin[],
  judged: ReadonlyMap<string, OptionValue>,
): JudgedValues {
  const isSecret = (key: string): boolean =>
    fileOf(installed, key) === "claude-plugins.secrets.json";
  const entries = [...judged];
  return {
    values: new Map(entries.filter(([key]) => !isSecret(key))),
    secrets: new Map(
      entries.filter(([key]) => isSecret(key)).map(([key, value]) => [key, String(value)]),
    ),
    untrusted: [...judged.keys()].filter((key) => secrecyOf(installed, key) === "untrusted"),
  };
}

/**
 * What the pairs save, or a sentence for every problem that they have and the
 * first scope whose record refuses a pair.
 */
type JudgedPairs =
  | ({ readonly ok: true } & JudgedValues)
  | { readonly ok: false; readonly scope: Scope; readonly reasons: readonly string[] };

/**
 * Judges every pair. The sentences are `faults`, then one for the undeclared
 * keys, and then one for each refused value.
 */
function judgePairs(
  installed: readonly DeclaringPlugin[],
  { pairs, faults = [] }: OptionSaveRequest,
  savedFiles: SavedFiles,
): JudgedPairs {
  const values = new Map<string, OptionValue>();
  const undeclared = new Set<string>();
  const reasons = new Set<string>();
  // A fault names no key, so it refuses in every scope that has the plugin.
  const refusing = new Set<Scope>(faults.length === 0 ? [] : installed.map(({ scope }) => scope));
  for (const pair of pairs) {
    const judged = judgePair(installed, pair, savedFiles);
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

  const sentences = [
    ...faults,
    ...(undeclared.size === 0
      ? []
      : [undeclaredKeysSentence([...undeclared], knownKeys(installed))]),
    ...reasons,
  ];
  return sentences.length === 0
    ? { ok: true, ...valuesByFile(installed, values) }
    : { ok: false, scope: refusing.has("user") ? "user" : "project", reasons: sentences };
}

/** Why the plugin's saved values cannot be read, claude-plugins.json first. */
function unreadableReasons(
  current: ScopeConfig,
  secretsFile: SecretsFile,
  pluginId: string,
): string[] {
  return [savedOptionsIn(current).of(pluginId), secretsOf(secretsFile, pluginId)].flatMap(
    (values) => (values?.kind === "unreadable" ? [values.reason] : []),
  );
}

/** Finds the files that hold a value of an option of the plugin (D-PO4-02). */
function savedFilesOf(
  current: ScopeConfig,
  secretsFile: SecretsFile,
  pluginId: string,
): SavedFiles {
  const stores = [
    { file: "claude-plugins.json", saved: savedOptionsIn(current).of(pluginId) },
    { file: "claude-plugins.secrets.json", saved: secretsOf(secretsFile, pluginId) },
  ] as const;
  return (key) =>
    stores.flatMap(({ file, saved }) =>
      saved?.kind === "values" && saved.values.has(key) ? [file] : [],
    );
}

/** The two files that a save changes, as it found them under its lock, and the check of that lock. */
interface SaveTarget {
  readonly user: ScopedLocations;
  readonly pluginId: string;
  readonly current: ScopeConfig;
  readonly secretsFile: Exclude<SecretsFile, { kind: "unreadable" }>;
  /** Throws once the lock of the user scope is lost. */
  readonly assertLockHeld: () => void;
}

/**
 * Puts the new secrets into the plugin's entry and takes the old values of the
 * other keys out of it. It gives the keys that it took, and it writes nothing
 * when there is nothing to change.
 */
async function writeSecrets(
  { user, pluginId, secretsFile, assertLockHeld }: SaveTarget,
  { values, secrets }: JudgedValues,
): Promise<readonly string[]> {
  const saved = secretsOf(secretsFile, pluginId);
  const remove =
    saved?.kind === "values" ? [...values.keys()].filter((key) => saved.values.has(key)) : [];
  if (secrets.size > 0 || remove.length > 0) {
    const content = secretsFile.kind === "read" ? secretsFile.content : {};
    assertLockHeld();
    await writePluginSecrets(user, content, pluginId, { set: secrets, remove });
  }

  return remove;
}

/**
 * Puts the other values into the user's `claude-plugins.json` and takes the old
 * values of the new secrets out of it. When the write fails after the secrets
 * file changed, the answer says what that left behind.
 */
async function writePlainValues(
  { user, pluginId, current, assertLockHeld }: SaveTarget,
  { values, secrets, untrusted }: JudgedValues,
  gone: readonly string[],
  scope: Scope,
): Promise<StoppedSave | undefined> {
  const old = savedOptionsIn(current).of(pluginId);
  const remaining =
    old.kind === "values" ? [...secrets.keys()].filter((key) => old.values.has(key)) : [];
  if (values.size === 0 && remaining.length === 0) {
    return undefined;
  }

  try {
    assertLockHeld();
    await writePluginOptions(current, user.baseConfigJsonPath, user.scopeRoot, pluginId, {
      set: values,
      remove: remaining,
    });
    return undefined;
  } catch (err) {
    const failure = writeFailed(scope, err);
    if (secrets.size === 0 && gone.length === 0) {
      return failure;
    }

    const save = { saved: [...secrets.keys()], unsaved: [...values.keys()], gone, remaining };
    const sentences = [
      partialSaveSentence(save),
      ...untrustedSaveSentences(untrusted),
      ...failure.sentences,
    ];
    return secrets.size === 0
      ? { ...failure, sentences }
      : { kind: "partial", scope, reason: writeFailureReason(err), sentences };
  }
}

/** Writes the judged values, the secrets first (D-PO4-03). It gives why it stopped, if it did. */
async function writeValues(
  target: SaveTarget,
  judged: JudgedValues,
  scope: Scope,
): Promise<StoppedSave | undefined> {
  let gone: readonly string[];
  try {
    gone = await writeSecrets(target, judged);
  } catch (err) {
    return writeFailed(scope, err);
  }

  return writePlainValues(target, judged, gone, scope);
}

/**
 * Judges the pairs against every record of the plugin, and saves each value in
 * its own file when no pair is refused. `current` is the loaded
 * `claude-plugins.json`, which the write changes, so no edit slips in between.
 */
async function saveOptions(
  request: OptionSaveRequest,
  user: ScopedLocations,
  current: ScopeConfig,
  assertLockHeld: () => void,
): Promise<SaveOutcome> {
  const { plugin, marketplace } = request;
  const installed = await installedPlugins(request, SCOPES);
  const [first] = installed;
  if (first === undefined) {
    return refusedIn("user", "not installed", []);
  }

  const pluginId = `${plugin}@${marketplace}`;
  const secretsFile = await loadSecretsFile(user);
  const unreadable = unreadableReasons(current, secretsFile, pluginId);
  if (unreadable.length > 0 || secretsFile.kind === "unreadable") {
    return refusedIn(first.scope, "unreadable", unreadable);
  }

  const declaring: DeclaringPlugin[] = [];
  for (const { scope, record } of installed) {
    // D-PG10-14: `null` records a plugin that declares no options.
    const declared = parseUserConfig(record.userConfig ?? {});
    if (declared.kind === "malformed") {
      const cause = unreadableOptionsCause(pluginId, scope, declared.detail);
      return refusedIn(scope, "unreadable", [cause.message]);
    }

    const trusted = scope === "user" || request.projectTrusted;
    declaring.push({ scope, record, options: declared.schema, trusted });
  }

  const savedFiles = savedFilesOf(current, secretsFile, pluginId);
  const judged = judgePairs(declaring, request, savedFiles);
  if (!judged.ok) {
    return refusedIn(judged.scope, "invalid options", judged.reasons);
  }

  const target: SaveTarget = { user, pluginId, current, secretsFile, assertLockHeld };
  const stopped = await writeValues(target, judged, first.scope);
  if (stopped !== undefined) {
    return stopped;
  }

  const scopes = installed.map(({ scope, record }): SavedScope => ({
    scope,
    version: record.version,
    enabled: !isRecordedButDisabled(record),
    synced: false,
  }));
  const advisories = untrustedSaveSentences(judged.untrusted);
  return { kind: "saved", scopes, ...(advisories.length === 0 ? {} : { advisories }) };
}

/**
 * Brings the servers of the saved scopes up to date, one scope after the other.
 * It gives the scopes, each with the failure of its sync if it had one, and the
 * notices of the scopes that did not fail.
 */
async function syncSavedScopes(
  { cwd, plugin, marketplace, projectTrusted }: OptionSaveRequest,
  saved: Extract<SaveOutcome, { kind: "saved" }>,
  sync: SyncPluginServers,
): Promise<OptionSaveAnswer> {
  const projectLoads = await projectScopeLoads(cwd, projectTrusted);
  const scopes: SavedScope[] = [];
  const notices: McpConfigNotice[] = [];
  for (const { scope, version, enabled } of saved.scopes) {
    const entry: SavedScope = { scope, version, enabled, synced: false };
    if (!enabled || (scope === "project" && !projectLoads)) {
      scopes.push(entry);
      continue;
    }

    try {
      // eslint-disable-next-line no-await-in-loop -- the scopes sync one after the other, user first, so no two locks are held at once
      notices.push(...(await sync({ scope, cwd, plugin, marketplace })));
      scopes.push({ ...entry, synced: true });
    } catch (err) {
      const error = new Error(redactAbsolutePaths(errorMessage(err)));
      scopes.push({ ...entry, failure: { reason: classifyReadPassThrow(err), error } });
    }
  }

  return { ...saved, scopes, notices };
}

/**
 * Saves the option values of `pairs` for one installed plugin, each in its own
 * file, and then brings the plugin's MCP servers up to date. One refused pair
 * saves nothing. A plugin with no record and a held lock are refused in the user
 * scope, whose lock and files the save needs. It throws nothing for a save that
 * failed. The caller holds no lock.
 */
export async function savePluginOptions(
  request: OptionSaveRequest,
  sync: SyncPluginServers = syncPluginOptionServers,
): Promise<OptionSaveAnswer> {
  const { cwd } = request;
  const user = locationsFor("user", cwd);
  let saved: SaveOutcome;
  // A lost lock makes the guard throw its own error in place of an answer. The
  // answer of a save that stopped says more, so it is kept here.
  const kept: { stopped?: StoppedSave } = {};
  try {
    const outcome = await writeConfigUnderLock(
      { cwd, loc: user, filePath: user.baseConfigJsonPath },
      async (current, assertLockHeld) => {
        const answer = await saveOptions(request, user, current, assertLockHeld);
        if (answer.kind !== "saved") {
          kept.stopped = answer;
        }

        return answer;
      },
    );
    if (outcome.kind !== "written") {
      return { kind: "not-written", refusal: outcome };
    }

    saved = outcome.written;
  } catch (err) {
    return kept.stopped ?? writeFailed("user", err);
  }

  return saved.kind === "saved" ? syncSavedScopes(request, saved, sync) : saved;
}
