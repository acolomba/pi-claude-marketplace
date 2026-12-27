// domain/user-config.ts
//
// The parser and resolver for a plugin's `userConfig` field (PG-CORE-03). The
// manifest schema keeps that field `Type.Unknown()`, so any shape can arrive
// and the parser accepts `unknown` at its boundary.
//
// D-PG10-05: the field is parsed against Claude Code's own schema,
// strict and whole. A value that does not parse is malformed, and the detail
// names the first bad key or field. A `default` of any of the four upstream
// value types is accepted whatever the option's `type` says (D-PG10-20).
//
// D-PO1-03: the resolver is the one place that turns the declared options and
// the saved values into what a component reads. A saved value that fits wins
// over the default, and one that does not fit leaves the option with a reason
// and no value. So does a text that no process variable can hold, because a
// hook gets its options as variables.
//
// D-PG10-19: the resolver keeps the values that hooks and content read apart
// from the values that MCP fields read, because Claude Code applies a
// default to MCP config only.
//
// The module is in `domain/` because it is pure: no I/O, no clock, and no
// `process.env`. Option keys can be `__proto__` or `constructor`, so input is
// read with `Object.entries` and every map it returns is a `Map` or a `Set`.

import { createHash } from "node:crypto";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { UnsetPluginOptionError } from "../shared/errors-bridges.ts";
import { OPTION_KEY, optionRemedies, type OptionStoreFile } from "../shared/option-remedies.ts";

import {
  fitsEnvironment,
  longTextRefusal,
  savedOptionText,
  savedSecretText,
  UNDECLARED_OPTION,
  unreadFilesOf,
  type OptionOwner,
  type RefusedOption,
  type SavedOptionText,
  type SavedPluginOptions,
  type SavedSecrets,
} from "./option-values.ts";

import type { Scope } from "../shared/types.ts";

const OPTION_SCHEMA = Type.Object(
  {
    type: Type.Union([
      Type.Literal("string"),
      Type.Literal("number"),
      Type.Literal("boolean"),
      Type.Literal("directory"),
      Type.Literal("file"),
    ]),
    title: Type.String(),
    description: Type.String(),
    required: Type.Optional(Type.Boolean()),
    default: Type.Optional(
      Type.Union([Type.String(), Type.Number(), Type.Boolean(), Type.Array(Type.String())]),
    ),
    multiple: Type.Optional(Type.Boolean()),
    sensitive: Type.Optional(Type.Boolean()),
    min: Type.Optional(Type.Number()),
    max: Type.Optional(Type.Number()),
    options: Type.Optional(Type.Array(Type.String())),
  },
  { additionalProperties: false },
);

const OPTION_VALIDATOR = Compile(OPTION_SCHEMA);

const KNOWN_FIELDS: ReadonlySet<string> = new Set(Object.keys(OPTION_SCHEMA.properties));

const REQUIRED_FIELDS = ["type", "title", "description"] as const;

/** One declared option, as Claude Code's schema admits it. */
export type UserConfigOption = Type.Static<typeof OPTION_SCHEMA>;

/** A parsed `userConfig`: plain JSON data, safe to store on a record. */
export type UserConfigSchema = Readonly<Record<string, UserConfigOption>>;

export type UserConfigParse =
  | { readonly kind: "ok"; readonly schema: UserConfigSchema }
  | { readonly kind: "malformed"; readonly detail: string };

/** The options of one plugin, resolved from its saved values and its declared defaults. */
export interface ResolvedOptions {
  /** False for a plugin that declares no `userConfig`. */
  readonly declared: boolean;
  /**
   * What hooks read: each saved value that fits, and the declared default of
   * an option with no saved value, as text. Content reads the same, except for
   * the keys in `sensitive`. The defaults come first, then the values of
   * `claude-plugins.json` in the order of the file, undeclared keys included
   * (D-PO1-02), and last the secrets: those from `claude-plugins.json` before
   * those from the secrets file. Two keys can give a hook one variable, and the
   * later value replaces the earlier one, so a secret wins (D-PO4-04). Claude
   * Code fills content with a default too, but gives hooks saved values only.
   * Treating a declared default as a saved value for hooks is this project's
   * rule under D-PG10-19.
   */
  readonly values: ReadonlyMap<string, string>;
  /**
   * What MCP fields read, as Claude Code builds it: each saved value that
   * fits, each declared default of an option with no saved value, and the
   * empty string for an option that is not required and has neither
   * (D-PG10-21). A saved key that the plugin does not declare is here only
   * when the plugin declares a `userConfig` (D-PO1-02). A secret is never here,
   * because an entry and a process variable would show it (D-PO4-04).
   */
  readonly mcpValues: ReadonlyMap<string, string>;
  /**
   * Keys with `required: true`, no default, and no saved value, in
   * declaration order (D-PG10-06).
   */
  readonly unsetRequired: readonly string[];
  /**
   * The keys whose text no content shows: each option that the plugin declares
   * as sensitive, also one with only a declared default (D-PO2-01), and each key
   * that the secrets file holds for the plugin, declared or not (D-PO4-02).
   */
  readonly sensitive: ReadonlySet<string>;
  /**
   * D-PO4-02: the keys of `sensitive` that the plugin declares and does not mark
   * as sensitive, set only when there is one. Such an option is a secret only
   * while its value stands in the secrets file, so a save can end that.
   */
  readonly fileSecrets?: ReadonlySet<string>;
  /**
   * D-PG10-25: set only on the options of an install record whose stored
   * `userConfig` does not parse. They declare options with no values, so
   * every pass that names an option refuses it, and a hook says why.
   */
  readonly unreadable?: true;
  /**
   * D-PO1-03: the declared options that have no value for a reason, set only
   * when there is one. A refused key is in none of the other members but
   * `sensitive`.
   */
  readonly refused?: ReadonlyMap<string, RefusedOption>;
  /**
   * D-PO1-04 / D-PO1-05: the saved keys that the plugin does not declare and
   * whose text is too long for a variable, set only when there is one. They
   * stand apart from `refused`, because they say nothing about a declared
   * option, or about a server or a hook that does not name them.
   */
  readonly refusedUndeclared?: ReadonlyMap<string, RefusedOption>;
  /**
   * D-PO1-02: the keys of the saved values that the plugin does not declare,
   * set only when there is one.
   */
  readonly undeclared?: ReadonlySet<string>;
  /**
   * D-PO4-02: the files of the user that cannot be read for the plugin, set only
   * when there is one, also when no option waits for it. `configure` saves
   * nothing until the user corrects them.
   */
  readonly unread?: readonly OptionStoreFile[];
}

/** The four strings that name one option's process variable (D-PG10-23). */
export interface OwnedOptionAddress {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
  readonly key: string;
}

/** The reference pattern, verbatim from Claude Code. */
const USER_CONFIG_REFERENCE = /\$\{user_config\.([^}]+)\}/g;

// The hook variable's unsafe characters, verbatim from Claude Code.
// eslint-disable-next-line sonarjs/concise-regex -- kept verbatim from Claude Code
const HOOK_NAME_UNSAFE = /[^A-Za-z0-9_]/g;

/**
 * The characters an `options` value may not hold, verbatim from Claude
 * Code. Upstream also drops a lone surrogate before it compares.
 */
const HIDDEN_CHARACTER =
  /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]|(?!\u0020)\p{Zs}/u;

const LONE_SURROGATE = /[\uD800-\uDFFF]/u;

const OPTION_VALUE_LIMIT = 64;

/** The start of every variable name that gives a hook an option, as Claude Code names it. */
export const HOOK_VARIABLE_PREFIX = "CLAUDE_PLUGIN_OPTION_";

/** The start of every process variable name this extension owns for an option (D-PG10-23). */
export const OWNED_VARIABLE_PREFIX = "PI_CLAUDE_MARKETPLACE_OPTION_";

const OWNED_HASH_LENGTH = 16;

interface ValueRule {
  readonly fails: (value: string) => boolean;
  readonly message: string;
}

// Claude Code's rules for one `options` value, in its order.
const OPTION_VALUE_RULES: readonly ValueRule[] = [
  { fails: (value) => value.length === 0, message: "An option cannot be empty" },
  {
    fails: (value) => value.length > OPTION_VALUE_LIMIT,
    message: "An option can be at most 64 characters",
  },
  {
    fails: (value) => HIDDEN_CHARACTER.test(value) || LONE_SURROGATE.test(value),
    message: "An option cannot contain control, invisible or bidirectional-formatting characters",
  },
  {
    fails: (value) => value.trim() !== value,
    message: "An option cannot start or end with a space",
  },
];

type OptionCheck =
  | { readonly kind: "ok"; readonly option: UserConfigOption }
  | { readonly kind: "malformed"; readonly detail: string };

function isObjectMap(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function quoted(text: string): string {
  return JSON.stringify(text);
}

function malformedOption(key: string, problems: readonly string[]): OptionCheck {
  return { kind: "malformed", detail: `userConfig option ${quoted(key)}: ${problems.join(", ")}` };
}

function declaredFieldProblems(field: string, invalid: ReadonlySet<string>): string[] {
  if (!KNOWN_FIELDS.has(field)) {
    return [`field ${quoted(field)} is not a known field`];
  }

  return invalid.has(field) ? [`field ${quoted(field)} is not valid`] : [];
}

/** Every field problem of an option the schema refuses, in declaration order. */
function fieldProblems(option: Readonly<Record<string, unknown>>): string[] {
  const invalid = new Set<string>();
  for (const error of OPTION_VALIDATOR.Errors(option)) {
    invalid.add(error.instancePath.split("/")[1] ?? "");
  }

  return [
    ...Object.keys(option).flatMap((field) => declaredFieldProblems(field, invalid)),
    ...REQUIRED_FIELDS.filter((field) => !Object.hasOwn(option, field)).map(
      (field) => `field ${quoted(field)} is missing`,
    ),
  ];
}

function optionValueProblems(options: readonly string[]): string[] {
  const problems = options.flatMap((value, index) =>
    OPTION_VALUE_RULES.filter((rule) => rule.fails(value)).map(
      (rule) => `field "options" value ${index}: ${rule.message}`,
    ),
  );
  if (options.length === 0) {
    problems.unshift('field "options": options needs at least one value');
  }

  if (new Set(options.map((value) => value.toLowerCase())).size !== options.length) {
    problems.push('field "options": options cannot repeat a value (in any letter case)');
  }

  return problems;
}

function optionUseProblems(option: UserConfigOption, options: readonly string[]): string[] {
  if (option.type !== "string" || option.multiple === true || option.sensitive === true) {
    return [
      'field "options": options is only for a field of type "string" that is neither multiple nor sensitive',
    ];
  }

  if (option.default === undefined) {
    return option.required === true
      ? []
      : ['field "default": a field with options needs a default among them, or required: true'];
  }

  return typeof option.default === "string" && options.includes(option.default)
    ? []
    : [`field "default": default must be one of the options: ${options.join(", ")}`];
}

function checkOption(key: string, option: unknown): OptionCheck {
  if (!isObjectMap(option)) {
    return { kind: "malformed", detail: `userConfig option ${quoted(key)} is not an object` };
  }

  if (!OPTION_VALIDATOR.Check(option)) {
    return malformedOption(key, fieldProblems(option));
  }

  const problems =
    option.options === undefined
      ? []
      : [...optionValueProblems(option.options), ...optionUseProblems(option, option.options)];

  return problems.length > 0 ? malformedOption(key, problems) : { kind: "ok", option };
}

/** Parses a declared `userConfig` value, strict and whole (D-PG10-05, D-PG10-20). */
export function parseUserConfig(value: unknown): UserConfigParse {
  if (!isObjectMap(value)) {
    return { kind: "malformed", detail: "userConfig is not an object" };
  }

  const entries: [string, UserConfigOption][] = [];
  for (const [key, option] of Object.entries(value)) {
    if (!OPTION_KEY.test(key)) {
      return { kind: "malformed", detail: `userConfig key ${quoted(key)} is not an identifier` };
    }

    const checked = checkOption(key, option);
    if (checked.kind === "malformed") {
      return checked;
    }

    entries.push([key, checked.option]);
  }

  // `Object.fromEntries` defines each key as an own property, so an option
  // named `__proto__` stays an option.
  return { kind: "ok", schema: Object.fromEntries(entries) };
}

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

type SavedValues = ReadonlyMap<string, unknown>;

const NO_VALUES: SavedValues = new Map();

/** The parts of a result that `resolveOptions` builds. */
interface OptionDraft {
  readonly declared: boolean;
  readonly values: Map<string, string>;
  readonly mcpValues: Map<string, string>;
  readonly unsetRequired: string[];
  readonly refused: Map<string, RefusedOption>;
  readonly refusedUndeclared: Map<string, RefusedOption>;
  readonly undeclared: Set<string>;
}

/** Whether the variable that gives a hook the option `key` can hold `text` (D-PO1-05). */
export function fitsHookVariable(key: string, text: string): boolean {
  return fitsEnvironment(hookOptionVariableName(key).length, text);
}

/** Who reads the text of an option. A secret is for hooks only (D-PO4-04). */
type OptionReaders = "all" | "hooks";

/** Gives a declared option its text, or refuses a text that is too long for a variable. */
function takeText(draft: OptionDraft, key: string, text: string, readers: OptionReaders): void {
  if (!fitsHookVariable(key, text)) {
    draft.refused.set(key, longTextRefusal(key));
    return;
  }

  draft.values.set(key, text);
  if (readers === "all") {
    draft.mcpValues.set(key, text);
  }
}

/** Gives an option with no saved value its default (D-PG10-06, D-PG10-07). */
function takeDefault(draft: OptionDraft, key: string, option: UserConfigOption): void {
  if (option.default !== undefined) {
    takeText(draft, key, String(option.default), "all");
  } else if (option.required === true) {
    draft.unsetRequired.push(key);
  } else {
    draft.mcpValues.set(key, "");
  }
}

/** Gives a declared option its saved value, or the reason why the value does not fit. */
function takeSaved(
  draft: OptionDraft,
  key: string,
  saved: SavedOptionText,
  readers: OptionReaders,
): void {
  if (saved.ok) {
    takeText(draft, key, saved.text, readers);
  } else {
    draft.refused.set(key, { cause: "value", reason: saved.reason });
  }
}

/**
 * Takes a saved key that the plugin does not declare, as Claude Code does:
 * hooks read it always, and MCP fields only when the plugin declares a
 * `userConfig` (D-PO1-02). A name that no option can have and a value with no
 * usable text are left out. A text that is too long for a variable is refused.
 */
function takeUndeclared(draft: OptionDraft, key: string, value: unknown): void {
  const saved = savedOptionText(key, UNDECLARED_OPTION, value);
  if (!OPTION_KEY.test(key) || !saved.ok) {
    return;
  }

  draft.undeclared.add(key);
  if (!fitsHookVariable(key, saved.text)) {
    draft.refusedUndeclared.set(key, longTextRefusal(key));
    return;
  }

  draft.values.set(key, saved.text);
  if (draft.declared) {
    draft.mcpValues.set(key, saved.text);
  }
}

/**
 * Takes a key of the secrets file that the plugin does not declare. Only hooks
 * read its text. A text that is too long for a variable is left out with no
 * refusal, so only a hook that names the key says where the user corrects it.
 */
function takeUndeclaredSecret(draft: OptionDraft, key: string, value: unknown): void {
  const saved = savedSecretText(key, UNDECLARED_OPTION, value);
  if (OPTION_KEY.test(key) && saved.ok && fitsHookVariable(key, saved.text)) {
    draft.undeclared.add(key);
    draft.values.set(key, saved.text);
  }
}

/** The values that one file holds, none while it cannot be read. */
function valuesIn(file: SavedPluginOptions | SavedSecrets | undefined): SavedValues {
  return file?.kind === "values" ? file.values : NO_VALUES;
}

/**
 * Why nobody knows whether the user saved a value for an option that no
 * readable file holds, or nothing when both files say so. The value of a
 * sensitive option can stand in the secrets file, so only such an option
 * depends on that file (D-PO4-02).
 */
function storeFaultOf(
  option: UserConfigOption,
  saved: SavedPluginOptions,
): RefusedOption | undefined {
  if (option.sensitive === true && saved.secrets?.kind === "unreadable") {
    return { cause: "store", reason: saved.secrets.reason, file: "claude-plugins.secrets.json" };
  }

  return saved.kind === "unreadable"
    ? { cause: "store", reason: saved.reason, file: "claude-plugins.json" }
    : undefined;
}

/** Gives an option that no file holds its default, or refuses it when a file cannot be read. */
function takeUnsaved(
  draft: OptionDraft,
  key: string,
  option: UserConfigOption,
  saved: SavedPluginOptions,
): void {
  // Nobody knows whether the user saved a value, so a default is no answer.
  const refusal = storeFaultOf(option, saved);
  if (refusal === undefined) {
    takeDefault(draft, key, option);
  } else {
    draft.refused.set(key, refusal);
  }
}

function resolveInto(
  draft: OptionDraft,
  options: ReadonlyMap<string, UserConfigOption>,
  saved: SavedPluginOptions,
): void {
  const isSensitive = (key: string): boolean => options.get(key)?.sensitive === true;
  const secrets = valuesIn(saved.secrets);
  const plain = new Map([...valuesIn(saved)].filter(([key]) => !secrets.has(key)));
  for (const [key, option] of options) {
    if (!secrets.has(key) && !plain.has(key)) {
      takeUnsaved(draft, key, option, saved);
    }
  }

  // A secret in `claude-plugins.json` comes after the values that are none.
  const secretsLast = [
    ...[...plain].filter(([key]) => !isSensitive(key)),
    ...[...plain].filter(([key]) => isSensitive(key)),
  ];
  for (const [key, value] of secretsLast) {
    const option = options.get(key);
    if (option === undefined) {
      takeUndeclared(draft, key, value);
    } else {
      const readers = isSensitive(key) ? "hooks" : "all";
      takeSaved(draft, key, savedOptionText(key, option, value), readers);
    }
  }

  for (const [key, value] of secrets) {
    const option = options.get(key);
    if (option === undefined) {
      takeUndeclaredSecret(draft, key, value);
    } else {
      takeSaved(draft, key, savedSecretText(key, option, value), "hooks");
    }
  }
}

/**
 * Resolves each option of a parsed `userConfig` to its saved value, else its
 * default (D-PO1-03, D-PG10-06, D-PG10-07). A value in the secrets file wins
 * over one in `claude-plugins.json`, also when it does not fit the option
 * (D-PO4-02). While `claude-plugins.json` cannot be read, every declared option
 * without a secret is refused, also one with only a default. While the secrets
 * file cannot be read, so is every sensitive option without a value in
 * `claude-plugins.json`.
 */
export function resolveOptions(
  schema: UserConfigSchema | undefined,
  saved: SavedPluginOptions = NOTHING_SAVED,
): ResolvedOptions {
  const options = new Map(Object.entries(schema ?? {}));
  const draft: OptionDraft = {
    declared: schema !== undefined,
    values: new Map(),
    mcpValues: new Map(),
    unsetRequired: [],
    refused: new Map(),
    refusedUndeclared: new Map(),
    undeclared: new Set(),
  };
  resolveInto(draft, options, saved);
  const secrets = valuesIn(saved.secrets);
  const sensitive = new Set([
    ...Array.from(options).flatMap(([key, option]) => (option.sensitive === true ? [key] : [])),
    ...secrets.keys(),
  ]);
  const fileSecrets = Array.from(options).flatMap(([key, option]) =>
    option.sensitive !== true && secrets.has(key) ? [key] : [],
  );
  const unread = unreadFilesOf(saved);
  const { refused, refusedUndeclared, undeclared, ...resolved } = draft;
  return {
    ...resolved,
    sensitive,
    ...(fileSecrets.length === 0 ? {} : { fileSecrets: new Set(fileSecrets) }),
    ...(refused.size === 0 ? {} : { refused }),
    ...(refusedUndeclared.size === 0 ? {} : { refusedUndeclared }),
    ...(undeclared.size === 0 ? {} : { undeclared }),
    ...(unread.length === 0 ? {} : { unread }),
  };
}

/** Every refused key of a plugin with its reason, the declared options first. */
export function refusalsOf(
  options: Pick<ResolvedOptions, "refused" | "refusedUndeclared">,
): ReadonlyMap<string, RefusedOption> {
  return new Map([...(options.refused ?? []), ...(options.refusedUndeclared ?? [])]);
}

/**
 * D-PO1-04: the refused keys that leave their hook variable without a value.
 * Two keys can share one variable, because its name is in upper case. A
 * refused key that the plugin does not declare never takes the variable of a
 * declared option.
 */
export function hookVariableRefusals(options: ResolvedOptions): readonly string[] {
  const declaredNames = new Set(
    [...options.values.keys(), ...options.mcpValues.keys(), ...options.unsetRequired]
      .filter((key) => options.undeclared?.has(key) !== true)
      .map(hookOptionVariableName),
  );
  return [
    ...(options.refused?.keys() ?? []),
    ...[...(options.refusedUndeclared?.keys() ?? [])].filter(
      (key) => !declaredNames.has(hookOptionVariableName(key)),
    ),
  ];
}

/**
 * D-PO3-04: the required keys with no value that leave their hook variable
 * without one. Another key of the same variable name can give it a value.
 */
export function unsetHookVariables(options: ResolvedOptions): readonly string[] {
  const filled = new Set(Array.from(options.values.keys(), hookOptionVariableName));
  return options.unsetRequired.filter((key) => !filled.has(hookOptionVariableName(key)));
}

/**
 * The keys of `keys` that the plugin does not declare, which `configure` cannot
 * save (D-PO1-07). A key with no value that is neither refused nor required is
 * one of them, because every declared option has at least the empty text for MCP
 * fields, or a secret for hooks. Options that do not parse say nothing about a
 * key (D-PG10-25).
 */
export function undeclaredKeysOf(
  keys: readonly string[],
  options: ResolvedOptions,
): readonly string[] {
  if (options.unreadable === true) {
    return [];
  }

  const isDeclared = (key: string): boolean =>
    options.undeclared?.has(key) !== true &&
    (options.values.has(key) ||
      options.mcpValues.has(key) ||
      options.refused?.has(key) === true ||
      options.unsetRequired.includes(key));
  return keys.filter((key) => !isDeclared(key));
}

/**
 * D-PO3-04: the error of a hook, a skill, or a command that needs the option
 * `key`, which has no value. `plugin` is `<plugin>@<marketplace>`. The way out
 * is the one that the notice of a held-back server gives.
 */
export function unsetOptionError(
  plugin: string,
  key: string,
  options: ResolvedOptions,
): UnsetPluginOptionError {
  const undeclared = undeclaredKeysOf([key], options);
  return new UnsetPluginOptionError(
    key,
    optionRemedies({
      id: plugin,
      keys: [key],
      savedRefused: [],
      undeclared,
      // The secrets file can hold a value for it that no hook can get.
      undeclaredSecrets: undeclared.filter((name) => options.sensitive.has(name)),
      unread: options.unread,
    }),
  );
}

/** The options of a plugin with the key of its saved entry, which a server's command names. */
export interface OwnedOptions extends ResolvedOptions {
  /** `OptionOwner.key` of the plugin (D-PO-06). */
  readonly savedKey: string;
}

/** D-PO5-02: `options` with the key that their saved values came from. */
export function ownedOptions(options: ResolvedOptions, owner: OptionOwner): OwnedOptions;
export function ownedOptions(
  options: ResolvedOptions | undefined,
  owner: OptionOwner,
): OwnedOptions | undefined;
export function ownedOptions(
  options: ResolvedOptions | undefined,
  owner: OptionOwner,
): OwnedOptions | undefined {
  return options === undefined ? undefined : { ...options, savedKey: owner.key };
}

/**
 * D-PO1-05: `options` without each MCP value that is too long for the process
 * variable of its option. Such an option is refused with a reason, so
 * `mcpOptionBlock` stops the servers that name it. `written` gives the text
 * that goes into the environment for a value.
 */
export function withoutLongMcpValues<Options extends ResolvedOptions>(
  options: Options,
  written: (value: string) => string,
): Options {
  const long = [...options.mcpValues].flatMap(([key, value]) =>
    fitsEnvironment(OWNED_VARIABLE_PREFIX.length + OWNED_HASH_LENGTH, written(value)) ? [] : [key],
  );
  if (long.length === 0) {
    return options;
  }

  const refusals = (undeclared: boolean): (readonly [string, RefusedOption])[] =>
    long
      .filter((key) => (options.undeclared?.has(key) === true) === undeclared)
      .map((key) => [key, longTextRefusal(key)] as const);
  const refused = new Map([...(options.refused ?? []), ...refusals(false)]);
  const refusedUndeclared = new Map([...(options.refusedUndeclared ?? []), ...refusals(true)]);
  return {
    ...options,
    mcpValues: new Map([...options.mcpValues].filter(([key]) => !long.includes(key))),
    ...(refused.size === 0 ? {} : { refused }),
    ...(refusedUndeclared.size === 0 ? {} : { refusedUndeclared }),
  };
}

/**
 * The options a content or MCP pass reads, or `undefined` for a plugin that
 * declares no `userConfig`. Claude Code runs no option pass for such a plugin,
 * so its references stay as written (D-PG10-21).
 */
export function declaredOptions(options: ResolvedOptions): ResolvedOptions | undefined {
  return options.declared ? options : undefined;
}

/**
 * Replaces each `${user_config.KEY}` in one pass. Text that `replace` returns
 * is not scanned again.
 */
export function replaceUserConfigReferences(
  text: string,
  replace: (key: string, matched: string) => string,
): string {
  return text.replaceAll(USER_CONFIG_REFERENCE, (matched, key: string) => replace(key, matched));
}

/** The hook variable of an option key, as Claude Code names it. */
export function hookOptionVariableName(key: string): string {
  return `${HOOK_VARIABLE_PREFIX}${key.replaceAll(HOOK_NAME_UNSAFE, "_").toUpperCase()}`;
}

/** The process variable this extension sets for one option (D-PG10-23). */
export function ownedOptionVariableName(address: OwnedOptionAddress): string {
  const joined = [address.scope, address.marketplace, address.plugin, address.key].join("\0");
  const hex = createHash("sha256").update(joined).digest("hex").slice(0, OWNED_HASH_LENGTH);
  return `${OWNED_VARIABLE_PREFIX}${hex}`;
}
