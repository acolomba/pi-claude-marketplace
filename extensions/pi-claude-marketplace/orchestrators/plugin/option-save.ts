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
// Pi does not trust counts as any other: the plugin's own mark decides the file
// of a value, as in Claude Code (D-PO-07).
//
// After the save, and with its lock released, the servers of each scope that
// has the plugin enabled follow the values: the entries of `mcp-adapter.json`
// are held back or released under the lock of their own scope, the user scope
// first (D-PO1-06). The project scope counts only while Pi trusts the project
// and the two scope roots are distinct (D-PG10-23, ISO-04).
//
// Both scopes can hold the plugin, in two versions. There is one set of values
// for the plugin and the source of its marketplace, so a value must fit the
// option of each record with that source that declares its key. Two scopes can
// also have the plugin from two sources. Then only the user knows for which one
// a value is, so a save that names no scope saves nothing (D-PO-06).
//
// No sentence repeats a value that the user typed or saved, nor a typed key that
// can be a part of a value (D-PO1-09).
//
// NFR-5: offline. It names no git surface.

import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

import { savedOptionsIn, secretsOf } from "../../domain/option-stores.ts";
import {
  longTextRefusal,
  typedOptionValue,
  type OptionOwner,
  type OptionValue,
  type SavedPluginOptions,
  type TypedOptionValue,
} from "../../domain/option-values.ts";
import {
  fitsHookVariable,
  parseUserConfig,
  type UserConfigOption,
  type UserConfigSchema,
} from "../../domain/user-config.ts";
import { writePluginOptions } from "../../persistence/config-write-back.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { loadSecretsFile, writePluginSecrets } from "../../persistence/secrets-io.ts";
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
  twoSourcesSentence,
  undeclaredKeysSentence,
} from "./configure.messaging.ts";

import type { SecretsFile } from "../../domain/option-stores.ts";
import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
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
  /**
   * The installation whose source gets the values. Without it, every
   * installation must have one source (D-PO-06).
   */
  readonly scope?: Scope;
  /** The scoped installation and rules that the editor read. Typed commands omit it. */
  readonly expectedFingerprint?: string;
  /** The pairs in the order typed. The last pair of a key is the one that counts. */
  readonly pairs: readonly TypedOption[];
  /** The installations whose options the form showed, before the user began editing. */
  readonly expected?: readonly InstalledPlugin[];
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

/** One scope that has the plugin from the source of the values, after a save. */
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
  "not installed" | "source mismatch" | "invalid options" | ReturnType<typeof writeFailureReason>;

/**
 * What a save gives: the scopes that have the plugin from the source of the
 * values, the user scope before the project scope, and the notices of their
 * servers; or why nothing was saved. `partial` is a save whose secrets are saved and whose write of
 * `claude-plugins.json` failed (D-PO4-03). `scope` is the scope whose record or
 * file refused, and `sentences` holds one text for each cause.
 */
export type OptionSaveAnswer =
  | {
      readonly kind: "saved";
      readonly scopes: readonly SavedScope[];
      readonly notices: readonly McpConfigNotice[];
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
type SaveOutcome = { readonly kind: "saved"; readonly scopes: readonly SavedScope[] } | StoppedSave;

/** One installation of the plugin, and the scope whose state records it. */
export interface InstalledPlugin {
  readonly scope: Scope;
  readonly record: PluginInstallRecord;
  /** Whose saved values the installation gets, by the source of its marketplace (D-PO-06). */
  readonly owner: OptionOwner;
}

/** The option rules that one scope contributes to the same saved entry. */
export interface DeclaringPlugin {
  readonly scope: Scope;
  readonly options: UserConfigSchema;
}

/** Identifies the selected source and its rules without retaining any saved value. */
export function optionExpectation(
  owner: OptionOwner,
  scope: Scope,
  installed: readonly DeclaringPlugin[],
  secrets: SavedPluginOptions["secrets"],
): string {
  const byKey = ([a]: [string, unknown], [b]: [string, unknown]): number => a.localeCompare(b);
  const declarations = installed
    .map(({ scope, options }) =>
      JSON.stringify([
        scope,
        Object.entries(options)
          .sort(byKey)
          .map(([key, option]) => [key, Object.entries(option).sort(byKey)]),
      ]),
    )
    .sort((a, b) => a.localeCompare(b));
  const secretKeys =
    secrets?.kind === "values" ? [...secrets.values.keys()].sort((a, b) => a.localeCompare(b)) : [];
  return createHash("sha256")
    .update(JSON.stringify([owner, scope, declarations, secretKeys]))
    .digest("hex");
}

/** A list of choices can include the secret itself. */
export function privateOptionReason(key: string, reason: string): string {
  return reason.startsWith(`${key} must be one of:`)
    ? `${key} must match a listed choice.`
    : reason;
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

/** Omit the marketplace name to include records from before a rename. */
export async function installedPlugins(
  { plugin, marketplace, cwd }: { plugin: string; marketplace?: string; cwd: string },
  scopes: readonly Scope[],
): Promise<readonly InstalledPlugin[]> {
  const found = await Promise.all(
    scopes.map(async (scope) => {
      const state = await loadState(locationsFor(scope, cwd).extensionRoot);
      return Object.entries(state.marketplaces).flatMap(([name, origin]) => {
        const record = ownValue(origin.plugins, plugin);
        return record === undefined || (marketplace !== undefined && name !== marketplace)
          ? []
          : [{ scope, record, owner: optionOwnerOf(plugin, origin) }];
      });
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
  option: UserConfigOption,
  files: readonly OptionStoreFile[],
  fromForm: boolean,
): TypedOptionValue {
  // Clearing a saved optional text field keeps an explicit empty value.
  // An empty KEY= argument remains an error.
  if (
    fromForm &&
    text === "" &&
    !option.required &&
    !option.sensitive &&
    option.options === undefined &&
    option.type !== "number" &&
    option.type !== "boolean"
  ) {
    return { ok: true, value: "" };
  }

  const typed = typedOptionValue(key, option, text, files);
  return typed.ok && !fitsHookVariable(key, String(typed.value))
    ? { ok: false, reason: longTextRefusal(key).reason }
    : typed;
}

/**
 * The file that a new value of an option goes into. The plugin's own mark
 * decides, whether or not Pi trusts the project (D-PO-07). Two installed
 * versions can disagree on whether an option is sensitive, and the mark of one
 * is enough: users copy and share `claude-plugins.json`, so a value that can be
 * a secret stays out of it (D-PO4-02).
 */
function fileOf(installed: readonly DeclaringPlugin[], key: string): OptionStoreFile {
  return installed.some(({ options }) => ownValue(options, key)?.sensitive === true)
    ? "claude-plugins.secrets.json"
    : "claude-plugins.json";
}

/** Judges one pair against each record that declares its key. */
function judgePair(
  installed: readonly DeclaringPlugin[],
  pair: TypedOption,
  savedFiles: SavedFiles,
  fromForm: boolean,
): readonly JudgedOption[] {
  const holding = savedFiles(pair.key);
  const files = holding.length === 0 ? [fileOf(installed, pair.key)] : holding;
  return installed.flatMap(({ scope, options }) => {
    const option = ownValue(options, pair.key);
    return option === undefined ? [] : [{ scope, typed: judgeText(pair, option, files, fromForm) }];
  });
}

/** The editor keeps a masked replacement in the secrets file even if the manifest dropped the mark. */
function optionProtection(rules: readonly DeclaringPlugin[], files: SavedFiles, editing: boolean) {
  const protect = (key: string): boolean =>
    (editing && files(key).includes("claude-plugins.secrets.json")) ||
    fileOf(rules, key) === "claude-plugins.secrets.json";
  return {
    protect,
    explain: (key: string, reason: string) =>
      editing && protect(key) ? privateOptionReason(key, reason) : reason,
  };
}

/** Previews edits with the same rules as a save. Keep only file names for each saved key. */
export function optionPreview(
  installed: readonly DeclaringPlugin[],
  saved: SavedPluginOptions,
): (pair: TypedOption) => string | undefined {
  const files = filesByKey(saved, saved.secrets);
  const rules = installed.map(({ scope, options }) => ({
    scope,
    options: Object.fromEntries(
      Object.entries(options).map(([key, option]) => {
        const rule = { ...option };
        delete rule.default;
        return [key, rule];
      }),
    ),
  }));
  const { explain } = optionProtection(rules, files, /* editing= */ true);
  return (pair) => {
    for (const { typed } of judgePair(rules, pair, files, true)) {
      if (!typed.ok) {
        return explain(pair.key, typed.reason);
      }
    }

    return undefined;
  };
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
}

/** Gives each value its file. */
function valuesByFile(
  judged: ReadonlyMap<string, OptionValue>,
  isSecret: (key: string) => boolean,
): JudgedValues {
  const entries = [...judged];
  return {
    values: new Map(entries.filter(([key]) => !isSecret(key))),
    secrets: new Map(
      entries.filter(([key]) => isSecret(key)).map(([key, value]) => [key, String(value)]),
    ),
  };
}

/**
 * What the pairs save, or a sentence for every problem that they have and the
 * first scope whose record refuses a pair.
 */
type JudgedPairs =
  | ({ readonly ok: true } & JudgedValues)
  | { readonly ok: false; readonly scope: Scope; readonly reasons: readonly string[] };

// A plain plugin option wins. A bare name for a bundle must be unambiguous.
function qualifyBundleKey(pair: TypedOption, known: readonly string[]): TypedOption {
  if (known.includes(pair.key)) {
    return pair;
  }

  const matches = known.filter((key) => key.endsWith("." + pair.key));
  const [key] = matches;
  return matches.length === 1 && key !== undefined ? { ...pair, key } : pair;
}

/**
 * Judges every pair. The sentences are `faults`, then one for the undeclared
 * keys, and then one for each refused value.
 */
function judgePairs(
  installed: readonly DeclaringPlugin[],
  { pairs, faults = [], expected, expectedFingerprint }: OptionSaveRequest,
  savedFiles: SavedFiles,
): JudgedPairs {
  const values = new Map<string, OptionValue>();
  const undeclared = new Set<string>();
  const reasons = new Set<string>();
  const fromForm = expected !== undefined || expectedFingerprint !== undefined;
  const { protect, explain } = optionProtection(installed, savedFiles, fromForm);
  // A fault names no key, so it refuses in every scope that has the plugin.
  const refusing = new Set<Scope>(faults.length === 0 ? [] : installed.map(({ scope }) => scope));
  const known = knownKeys(installed);
  for (const input of pairs) {
    const pair = qualifyBundleKey(input, known);
    collectJudgedPair(installed, pair, savedFiles, fromForm, {
      values,
      undeclared,
      reasons,
      refusing,
      explain,
    });
  }

  const sentences = [
    ...faults,
    ...(undeclared.size === 0 ? [] : [undeclaredKeysSentence([...undeclared], known)]),
    ...reasons,
  ];
  return sentences.length === 0
    ? { ok: true, ...valuesByFile(values, protect) }
    : { ok: false, scope: refusing.has("user") ? "user" : "project", reasons: sentences };
}

/** Collect one pair's values and refusals across all declarations. */
function collectJudgedPair(
  installed: readonly DeclaringPlugin[],
  pair: TypedOption,
  savedFiles: SavedFiles,
  fromForm: boolean,
  collected: {
    readonly values: Map<string, OptionValue>;
    readonly undeclared: Set<string>;
    readonly reasons: Set<string>;
    readonly refusing: Set<Scope>;
    readonly explain: (key: string, reason: string) => string;
  },
): void {
  const { values, undeclared, reasons, refusing, explain } = collected;
  const judged = judgePair(installed, pair, savedFiles, fromForm);
  const [first] = judged;
  if (first === undefined) {
    undeclared.add(pair.key);
    installed.forEach(({ scope }) => refusing.add(scope));
    return;
  }

  if (first.typed.ok) {
    values.set(pair.key, valueForEvery(judged, pair, first.typed.value));
  }

  for (const { scope, typed } of judged) {
    if (!typed.ok) {
      reasons.add(explain(pair.key, typed.reason));
      refusing.add(scope);
    }
  }
}

/** Why the plugin's saved values cannot be read, claude-plugins.json first. */
function unreadableReasons(
  current: ScopeConfig,
  secretsFile: SecretsFile,
  owner: OptionOwner,
): string[] {
  return [savedOptionsIn(current).of(owner), secretsOf(secretsFile, owner)].flatMap((values) =>
    values?.kind === "unreadable" ? [values.reason] : [],
  );
}

/** Finds the files that hold a value of an option of the plugin (D-PO4-02). */
function filesByKey(
  options: SavedPluginOptions,
  secrets: SavedPluginOptions["secrets"],
): SavedFiles {
  const stores = [
    { file: "claude-plugins.json", saved: options },
    { file: "claude-plugins.secrets.json", saved: secrets },
  ] as const;
  const files = new Map<string, OptionStoreFile[]>();
  for (const { file, saved } of stores) {
    if (saved?.kind === "values") {
      for (const key of saved.values.keys()) {
        files.set(key, [...(files.get(key) ?? []), file]);
      }
    }
  }

  return (key) => files.get(key) ?? [];
}

/** The two files that a save changes, as it found them under its lock, and the check of that lock. */
interface SaveTarget {
  readonly user: ScopedLocations;
  readonly owner: OptionOwner;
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
  { user, owner, secretsFile, assertLockHeld }: SaveTarget,
  { values, secrets }: JudgedValues,
): Promise<readonly string[]> {
  const saved = secretsOf(secretsFile, owner);
  const remove =
    saved?.kind === "values" ? [...values.keys()].filter((key) => saved.values.has(key)) : [];
  if (secrets.size > 0 || remove.length > 0) {
    const content = secretsFile.kind === "read" ? secretsFile.content : {};
    assertLockHeld();
    await writePluginSecrets(user, content, owner, { set: secrets, remove });
  }

  return remove;
}

/**
 * Puts the other values into the user's `claude-plugins.json` and takes the old
 * values of the new secrets out of it. When the write fails after the secrets
 * file changed, the answer says what that left behind.
 */
async function writePlainValues(
  { user, owner, current, assertLockHeld }: SaveTarget,
  { values, secrets }: JudgedValues,
  gone: readonly string[],
  scope: Scope,
): Promise<StoppedSave | undefined> {
  const old = savedOptionsIn(current).of(owner);
  const remaining =
    old.kind === "values" ? [...secrets.keys()].filter((key) => old.values.has(key)) : [];
  if (values.size === 0 && remaining.length === 0) {
    return undefined;
  }

  try {
    assertLockHeld();
    await writePluginOptions(current, user.baseConfigJsonPath, user.scopeRoot, owner, {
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
    const sentences = [partialSaveSentence(save), ...failure.sentences];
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
 * The installations that get the values: each one with the source of the target,
 * which is the installation in `scope`, or else the first one (D-PO-06).
 */
function installationsToSave(
  installed: readonly InstalledPlugin[],
  scope: Scope | undefined,
): readonly InstalledPlugin[] {
  const target =
    scope === undefined ? installed[0] : installed.find((candidate) => candidate.scope === scope);
  return installed.filter(({ owner }) => owner.key === target?.owner.key);
}

/** The source and option declarations must still match the ones the user saw. */
function declarationsOf(installed: readonly InstalledPlugin[]) {
  return installed.map(({ scope, owner, record }) => ({
    scope,
    key: owner.key,
    options: record.userConfig,
  }));
}

/**
 * Judges the pairs against every record of the plugin that has the source of
 * the target, and saves each value in its own file when no pair is refused. `current` is the loaded
 * `claude-plugins.json`, which the write changes, so no edit slips in between.
 */
async function saveOptions(
  request: OptionSaveRequest,
  user: ScopedLocations,
  current: ScopeConfig,
  assertLockHeld: () => void,
): Promise<SaveOutcome> {
  const records = await installedPlugins({ cwd: request.cwd, plugin: request.plugin }, SCOPES);
  const everywhere = records.filter(({ owner }) => owner.marketplace === request.marketplace);
  const installed = installationsToSave(everywhere, request.scope);
  const [first] = installed;
  if (first === undefined) {
    return refusedIn("user", "not installed", []);
  }

  const { owner } = first;
  if (request.scope === undefined && installed.length < everywhere.length) {
    return refusedIn("user", "source mismatch", [twoSourcesSentence(owner.id)]);
  }

  if (
    request.expected !== undefined &&
    !isDeepStrictEqual(declarationsOf(request.expected), declarationsOf(installed))
  ) {
    return refusedIn(first.scope, "source mismatch", [
      "The plugin source or its options changed. Open the form again.",
    ]);
  }

  const secretsFile = await loadSecretsFile(user);
  const unreadable = unreadableReasons(current, secretsFile, owner);
  if (unreadable.length > 0 || secretsFile.kind === "unreadable") {
    return refusedIn(first.scope, "unreadable", unreadable);
  }

  const parsed = declarationsForOwner(records, owner);
  if (parsed.kind === "refused") {
    return parsed;
  }

  const declaring = parsed.declarations;

  const secrets = secretsOf(secretsFile, owner);
  if (
    request.expectedFingerprint !== undefined &&
    (request.scope === undefined ||
      request.expectedFingerprint !== optionExpectation(owner, request.scope, declaring, secrets))
  ) {
    return refusedIn(request.scope ?? first.scope, "source mismatch", [
      "The installation or its options changed. Open Configure again.",
    ]);
  }

  const savedFiles = filesByKey(savedOptionsIn(current).of(owner), secrets);
  const judged = judgePairs(declaring, request, savedFiles);
  if (!judged.ok) {
    return refusedIn(judged.scope, "invalid options", judged.reasons);
  }

  const target: SaveTarget = { user, owner, current, secretsFile, assertLockHeld };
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
  return { kind: "saved", scopes };
}

/** Read every declaration sharing the selected plugin's option store. */
function declarationsForOwner(
  records: readonly InstalledPlugin[],
  owner: OptionOwner,
): { readonly kind: "ok"; readonly declarations: DeclaringPlugin[] } | RefusedSave {
  const declarations: DeclaringPlugin[] = [];
  for (const installation of records.filter((entry) => entry.owner.key === owner.key)) {
    const { scope, record } = installation;
    // D-PG10-14: null records a plugin that declares no options.
    const declared = parseUserConfig(record.userConfig ?? {}, "installed");
    if (declared.kind === "malformed") {
      const cause = unreadableOptionsCause(installation.owner.id, scope, declared.detail);
      return refusedIn(scope, "unreadable", [cause.message]);
    }

    declarations.push({ scope, options: declared.schema });
  }

  return { kind: "ok", declarations };
}

/**
 * Brings the servers of the saved scopes up to date, one scope after the other.
 * It gives the scopes, each with the failure of its sync if it had one, and the
 * notices of the scopes that did not fail.
 */
async function syncSavedScopes(
  { cwd, plugin, marketplace, projectTrusted }: OptionSaveRequest,
  saved: readonly SavedScope[],
  sync: SyncPluginServers,
): Promise<OptionSaveAnswer> {
  const projectLoads = await projectScopeLoads(cwd, projectTrusted);
  const scopes: SavedScope[] = [];
  const notices: McpConfigNotice[] = [];
  for (const { scope, version, enabled } of saved) {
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

  return { kind: "saved", scopes, notices };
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

  return saved.kind === "saved" ? syncSavedScopes(request, saved.scopes, sync) : saved;
}
