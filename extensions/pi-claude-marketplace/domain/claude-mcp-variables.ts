// domain/claude-mcp-variables.ts
//
// Claude Code's variable rule for one plugin MCP field value
// (AVAR-01, AVAR-02, AVAR-05). Claude first replaces the builtins
// `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PROJECT_DIR}` and `${CLAUDE_PLUGIN_DATA}`,
// in that order, each pass reading the previous pass's output. It then expands
// every `${NAME}` and `${NAME:-default}` in the result in one scan. This module
// returns that scan as segments: literal text, and references kept for
// pi-mcp-adapter to expand when it connects. A reference carries only a
// variable's name and, for `${NAME:-default}`, the plugin's default text. An
// environment value leaves this module only inside the value of a plugin option,
// whose variable names are filled here (D-PO1-05). The caller supplies the
// environment.
//
// D-CF1-13: pi-mcp-adapter expands `${NAME:-default}` as Claude does for
// an unset, empty, or set variable, so a reference with a default stays a
// reference with its default, and a variable set after install takes effect at
// the next connect. Three cases keep the install-time decision. The adapter
// runs its `$env:` and `{env:` passes over the default it inserted, which
// Claude never does, so a default that holds `$env:` or `{env:` text is
// resolved here. A deny-listed name is decided here too (AVAR-05), and so is a
// base-URL name in a remote field, whose deny decision reads its value.
//
// AVAR-05: Claude withholds deny-listed variables
// (`domain/claude-credential-denylist.ts`). The decision is made here, at
// install, and never left for the adapter, so a variable set later cannot
// reach the server. A remote field (`url`, `headers`) writes `""` for a
// remote-sink name whether or not it is set. A plain field (`command`, `args`,
// `env`) writes `""` for a plain name that is set; when it is unset, the field
// gets the `:-` default, or the literal `${NAME}` text and a missing report.

import path from "node:path";

import { CREDENTIAL_BASE_URL_NAMES } from "./claude-credential-denylist.ts";
import {
  CLAUDE_VARIABLE,
  DEFAULT_SEPARATOR,
  fillOptionValue,
  isDeniedVariable,
  ownEnvValue,
} from "./claude-variable-fill.ts";
import { OWNED_VARIABLE_PREFIX, refusalsOf, replaceUserConfigReferences } from "./user-config.ts";

import type { ClaudeEnv, FieldClass } from "./claude-variable-fill.ts";
import type { RefusedOption } from "./option-values.ts";
import type { ResolvedOptions } from "./user-config.ts";

export { fillOptionValue } from "./claude-variable-fill.ts";
export type { ClaudeEnv, FieldClass } from "./claude-variable-fill.ts";

/**
 * One piece of an expanded value: literal text, or a `${NAME}` reference kept
 * for the adapter's runtime expansion. A reference with a `fallback` is
 * `${NAME:-fallback}`, whose default the adapter uses when `NAME` is unset at
 * connect time (D-CF1-13).
 */
export type Segment =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "ref"; readonly name: string; readonly fallback?: string };

/**
 * The place of a plugin's secret in an expanded value (D-PO5-01). It names the
 * option and never holds its text, and only the reference form has it.
 */
export interface SecretSegment {
  readonly kind: "secret";
  readonly key: string;
}

/**
 * The builtin paths. `projectDir` is the project root at project scope and
 * `undefined` at user scope, where Pi's process supplies `CLAUDE_PROJECT_DIR`
 * at runtime (MENV-03).
 */
export interface ClaudeBuiltins {
  readonly pluginRoot: string;
  readonly pluginData: string;
  readonly projectDir: string | undefined;
}

/** A deny-listed reference written as the empty string, and whether it was set. */
export interface WithheldReference {
  readonly name: string;
  readonly set: boolean;
}

/**
 * The segments of one value, the unset variables it references with no
 * default, and the deny-listed references it withholds, each in first-seen
 * order. A name used twice appears twice.
 */
export interface ExpandedValue {
  readonly segments: readonly (Segment | SecretSegment)[];
  readonly missing: readonly string[];
  readonly withheld: readonly WithheldReference[];
}

function replaceBuiltins(raw: string, builtins: ClaudeBuiltins): string {
  // Function replacers insert each path literally, so `$&` in a path stays text.
  const withRoot = raw.replaceAll("${CLAUDE_PLUGIN_ROOT}", () => builtins.pluginRoot);
  const { projectDir } = builtins;
  const withProject =
    projectDir === undefined
      ? withRoot
      : withRoot.replaceAll("${CLAUDE_PROJECT_DIR}", () => projectDir);
  return withProject.replaceAll("${CLAUDE_PLUGIN_DATA}", () => builtins.pluginData);
}

interface ScanState {
  readonly fieldClass: FieldClass;
  readonly env: ClaudeEnv;
  readonly builtins: ClaudeBuiltins;
  readonly missing: string[];
  readonly withheld: WithheldReference[];
}

// AVAR-05: a remote field always writes `""`, ignoring a default. A plain
// field writes `""` when the variable is set; when it is unset the default or
// the literal `${NAME}` text is written, never a reference.
function deniedSegment(
  name: string,
  defaultText: string | undefined,
  value: string | undefined,
  state: ScanState,
): Segment {
  const set = value !== undefined;
  if (state.fieldClass === "remote" || set) {
    state.withheld.push({ name, set });
    return { kind: "text", text: "" };
  }

  if (defaultText !== undefined) {
    return { kind: "text", text: defaultText };
  }

  state.missing.push(name);
  return { kind: "text", text: `\${${name}}` };
}

// D-CF1-13: pi-mcp-adapter expands `$env:` and `{env:` again in the default
// its first pass inserted, so such a default is never left to the adapter.
function holdsAdapterMarker(defaultText: string): boolean {
  return defaultText.includes("$env:") || defaultText.includes("{env:");
}

// D-CF1-13, AVAR-05: a remote base-URL name is withheld only when its value
// carries a credential, so the value it holds at connect time must not reach
// the adapter unchecked. Its default keeps the install-time rule.
function leavesDefaultToAdapter(
  fieldClass: FieldClass,
  upper: string,
  defaultText: string,
): boolean {
  return (
    !holdsAdapterMarker(defaultText) &&
    !(fieldClass === "remote" && CREDENTIAL_BASE_URL_NAMES.has(upper))
  );
}

// D-PO1-05: the process variable of an option has a name that anyone can work
// out, so the plugin's own text never reads one. Windows ignores letter case.
function namesOptionVariable(name: string): boolean {
  return name.toUpperCase().startsWith(OWNED_VARIABLE_PREFIX);
}

function segmentFor(inner: string, state: ScanState): Segment {
  const separator = inner.indexOf(DEFAULT_SEPARATOR);
  const name = separator === -1 ? inner : inner.slice(0, separator);
  if (namesOptionVariable(name)) {
    return { kind: "text", text: `\${${inner}}` };
  }

  const defaultText =
    separator === -1 ? undefined : inner.slice(separator + DEFAULT_SEPARATOR.length);
  const ref: Segment = { kind: "ref", name };
  if (
    defaultText === undefined &&
    name === "CLAUDE_PROJECT_DIR" &&
    state.builtins.projectDir === undefined
  ) {
    return ref;
  }

  const value = ownEnvValue(state.env, name);
  const upper = name.toUpperCase();
  if (isDeniedVariable(state.fieldClass, upper, value)) {
    return deniedSegment(name, defaultText, value, state);
  }

  if (defaultText !== undefined && leavesDefaultToAdapter(state.fieldClass, upper, defaultText)) {
    return { kind: "ref", name, fallback: defaultText };
  }

  if (value !== undefined) {
    return ref;
  }

  if (defaultText !== undefined) {
    return { kind: "text", text: defaultText };
  }

  state.missing.push(name);
  return ref;
}

/**
 * D-PG10-11: the option pass of one field. `reference` writes each option as
 * a reference to the process variable `names` gives for its key, for
 * pi-mcp-adapter to expand when it connects, and each key of `secrets` as a
 * `SecretSegment` (D-PO5-02). `text` writes each option's MCP value, filled for
 * the field (D-PO1-05). A key the form lacks keeps its `${user_config.KEY}`
 * text.
 */
export type McpOptionPass =
  | {
      readonly form: "reference";
      readonly names: ReadonlyMap<string, string>;
      readonly secrets: ReadonlySet<string>;
    }
  | { readonly form: "text"; readonly mcpValues: ReadonlyMap<string, string> };

function optionSegment(
  key: string,
  pass: McpOptionPass,
  state: ScanState,
): Segment | SecretSegment | undefined {
  if (pass.form === "reference") {
    if (pass.secrets.has(key)) {
      return { kind: "secret", key };
    }

    const name = pass.names.get(key);
    return name === undefined ? undefined : { kind: "ref", name };
  }

  const text = pass.mcpValues.get(key);
  return text === undefined
    ? undefined
    : { kind: "text", text: fillOptionValue(text, state.env, [state.fieldClass]) };
}

// D-PG10-11: Claude Code fills options after the path variables and
// before its environment scan, and that scan reads the filled value. Here the
// option becomes its own segment, and the scan reads only the text around it:
// under pi-mcp-adapter the value is not in the entry. `fillOptionValue` fills
// the variable names inside a value instead (D-PO1-05), here for the text form
// and before the process variable is set for the reference form. A segment
// never goes through `segmentFor`, so no variable that a value names is
// reported missing or withheld (D-PO1-09).
function optionPieces(
  text: string,
  pass: McpOptionPass | undefined,
  state: ScanState,
): Array<string | Segment | SecretSegment> {
  if (pass === undefined) {
    return [text];
  }

  const pieces: Array<string | Segment | SecretSegment> = [];
  let start = 0;
  replaceUserConfigReferences(text, (key, matched) => {
    const segment = optionSegment(key, pass, state);
    if (segment !== undefined) {
      const at = text.indexOf(matched, start);
      pieces.push(text.slice(start, at), segment);
      start = at + matched.length;
    }

    return matched;
  });
  pieces.push(text.slice(start));
  return pieces;
}

function scannedSegments(text: string, state: ScanState): Segment[] {
  const segments: Segment[] = [];
  let textStart = 0;
  for (const match of text.matchAll(CLAUDE_VARIABLE)) {
    if (match.index > textStart) {
      segments.push({ kind: "text", text: text.slice(textStart, match.index) });
    }

    segments.push(segmentFor(match[0].slice(2, -1), state));
    textStart = match.index + match[0].length;
  }

  if (textStart < text.length) {
    segments.push({ kind: "text", text: text.slice(textStart) });
  }

  return segments;
}

/**
 * Expands one field value by Claude's rule. A set variable, the empty string
 * included, stays a reference. A `:-` default stays with its reference, set or
 * not, for the adapter to use when the variable is unset at connect time
 * (D-CF1-13). A default holding `$env:` or `{env:` text, and a base-URL name
 * in a remote field, keep the install-time rule instead: an unset variable
 * becomes the default text, which is never scanned again. An unset variable
 * with no default stays a reference and is reported missing. At user scope
 * `${CLAUDE_PROJECT_DIR}` stays a reference and is never reported missing. A
 * deny-listed reference follows Claude's deny arm for `fieldClass` (AVAR-05)
 * and is listed in `withheld` whenever it is written as `""`. A reference to
 * the process variable of a plugin option stays text and is never reported, so
 * no plugin reads the option of another one (D-PO1-05). `options` is the
 * option pass that runs between the path variables and the scan, or
 * `undefined` for none, so `${user_config.KEY}` stays text (D-PG10-11,
 * D-PG10-21).
 */
export function expandClaudeValue(
  raw: string,
  fieldClass: FieldClass,
  env: ClaudeEnv,
  builtins: ClaudeBuiltins,
  options: McpOptionPass | undefined,
): ExpandedValue {
  const state: ScanState = { fieldClass, env, builtins, missing: [], withheld: [] };
  const segments = optionPieces(replaceBuiltins(raw, builtins), options, state).flatMap((piece) =>
    typeof piece === "string" ? scannedSegments(piece, state) : [piece],
  );
  return { segments, missing: state.missing, withheld: state.withheld };
}

/**
 * The variable names one plugin MCP server references, each deduplicated in
 * first-seen field order (AVAR-04, AVAR-05). `unset` holds the names Claude
 * reports missing. `withheld` holds the deny-listed names written as the
 * empty string. Names only, never values.
 */
export interface ServerVariableScan {
  readonly unset: readonly string[];
  readonly withheld: readonly string[];
}

/**
 * The string values of one server's expanded fields and their deny-list, those
 * of the fields in which no entry of `mcp-adapter.json` can hold a secret
 * (D-PO5-01), and the values pi-mcp-adapter expands a leading `~` in.
 */
interface ScannedFields {
  readonly fieldClass: FieldClass;
  readonly values: readonly string[];
  readonly direct: readonly string[];
  readonly homeExpanded: readonly string[];
}

// A builtin never names a variable, so the scan gives each one the path `/`,
// which can neither form nor complete a `${...}` reference with the text
// beside it. At user scope Pi's process supplies `CLAUDE_PROJECT_DIR`.
const SCAN_BUILTINS: ClaudeBuiltins = { pluginRoot: "/", pluginData: "/", projectDir: "/" };

// Claude Code maps `streamable-http` to `http` before it expands variables, so
// the scan treats it as remote.
const REMOTE_TYPES: ReadonlySet<string> = new Set(["sse", "http", "streamable-http"]);

// AVAR-01: Claude writes the values under these env keys without expansion.
const LITERAL_ENV_KEYS: ReadonlySet<string> = new Set(["CLAUDE_PLUGIN_ROOT", "CLAUDE_PLUGIN_DATA"]);

const NO_KEYS: ReadonlySet<string> = new Set();

const EMPTY_SCAN: ServerVariableScan = { unset: [], withheld: [] };

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringsOf(values: readonly unknown[]): string[] {
  return values.filter((value): value is string => typeof value === "string");
}

function recordStrings(value: unknown, omittedKeys: ReadonlySet<string>): string[] {
  if (!isRecord(value)) {
    return [];
  }

  return stringsOf(
    Object.entries(value)
      .filter(([key]) => !omittedKeys.has(key))
      .map(([, entry]) => entry),
  );
}

// Claude's five fields by server type: stdio `command`, `args` and `env`, and
// remote `url` and `headers`. Any other type is expanded by no field.
function scannedFields(server: unknown): ScannedFields | undefined {
  if (!isRecord(server)) {
    return undefined;
  }

  const { type } = server;
  if (type === undefined || type === "stdio") {
    const direct = [
      ...stringsOf([server.command]),
      ...(Array.isArray(server.args) ? stringsOf(server.args) : []),
    ];
    return {
      fieldClass: "plain",
      // A bundle can require settings even when the command never interpolates them.
      values: [
        ...direct,
        ...recordStrings(server.env, LITERAL_ENV_KEYS),
        ...(Array.isArray(server._bundleRequired) ? stringsOf(server._bundleRequired) : []),
      ],
      direct,
      homeExpanded: direct,
    };
  }

  if (typeof type === "string" && REMOTE_TYPES.has(type)) {
    const direct = stringsOf([server.url]);
    return {
      fieldClass: "remote",
      values: [...direct, ...recordStrings(server.headers, NO_KEYS)],
      direct,
      homeExpanded: [],
    };
  }

  return undefined;
}

/**
 * Lists the unset and withheld variables of one raw plugin MCP server config
 * by Claude's rule, read against `env` (AVAR-04, AVAR-05). A builtin token is
 * never listed. A config that is not an object, or whose type Claude expands
 * in no field, gives two empty lists.
 */
export function scanClaudeServerVariables(server: unknown, env: ClaudeEnv): ServerVariableScan {
  const fields = scannedFields(server);
  if (fields === undefined) {
    return EMPTY_SCAN;
  }

  const unset = new Set<string>();
  const withheld = new Set<string>();
  for (const raw of fields.values) {
    const expanded = expandClaudeValue(raw, fields.fieldClass, env, SCAN_BUILTINS, undefined);
    for (const name of expanded.missing) {
      unset.add(name);
    }

    for (const { name } of expanded.withheld) {
      withheld.add(name);
    }
  }

  return { unset: [...unset], withheld: [...withheld] };
}

/**
 * D-PG10-21 / D-PO1-05: why a plugin MCP server does not run. `unreadable`:
 * a field names an option while the saved values, or the options that the
 * install record stores, cannot be read. `refused`: a field names an option
 * whose saved value does not fit. `too-long`: a field names an option whose text
 * is too long for a process variable. `unset`: a field names an option that has
 * no value; a blank secret counts as none. `home-path` (D-PG10-11): the first
 * text of `command` or of an `args` element is the value of an option, a secret
 * included, and pi-mcp-adapter expands it to a path under the user's home.
 */
export type McpOptionBlockReason = "unreadable" | "refused" | "too-long" | "unset" | "home-path";

/** D-PG10-21: why a server does not run, and the option keys that cause it. */
export interface McpOptionBlock {
  readonly reason: McpOptionBlockReason;
  readonly keys: readonly string[];
}

/**
 * D-PO4-04: whether `key` is a sensitive option whose text no entry and no
 * process variable may show: one that the user saved, or a required one that is
 * still missing. A server can get it through `serverSecretsOf`. A declared
 * default is no secret, because the plugin's manifest shows it, and
 * neither is the empty text of an option that nobody set.
 */
export function isServerSecret(
  options: Pick<ResolvedOptions, "sensitive" | "mcpValues">,
  key: string,
): boolean {
  return options.sensitive.has(key) && !options.mcpValues.has(key);
}

/**
 * D-PO5-01: the secrets that a server can get, by option key: each saved one
 * whose text is not blank. pi-mcp-adapter does not connect a server whose secret
 * is blank, so such a text counts as no value.
 * `mcpValues` never gets one of them, because a process variable and an entry
 * would show it.
 */
export function serverSecretsOf(
  options: Pick<ResolvedOptions, "values" | "mcpValues" | "sensitive">,
): ReadonlyMap<string, string> {
  return new Map(
    [...options.values].filter(([key, text]) => isServerSecret(options, key) && text.trim() !== ""),
  );
}

/**
 * D-PG10-08 / D-PG10-21: whether the options that a raw plugin MCP server
 * config names keep it from running, and why. The entry of such a server in
 * `mcp-adapter.json` is held back (D-PO1-05), and Pi's built-in MCP does not
 * get the server. Claude Code fills `${user_config.KEY}` in the five fields
 * from its MCP value map, which holds each saved value, each declared default,
 * and the empty string for an option that is not required, and throws for a
 * key the map lacks: a required option with no value, or a key the manifest
 * does not declare. It catches the throw per server, so that one server does
 * not load.
 *
 * The reasons are tried in the order of `McpOptionBlockReason`, and the block
 * has the keys of the first one that applies, once each, in first-seen field
 * order. `undefined` options, for a plugin that declares no `userConfig`,
 * block nothing: Claude runs no option pass for it. A server that names no
 * option is never blocked, and a saved secret blocks a server only for its home
 * path (D-PO5-01). That path is judged on the texts of `mcpValues` as given, so
 * the caller fills the variable names inside them first. This function fills
 * those inside a secret, because `mcpValues` never holds one.
 *
 * `adapterEnv` is the environment that pi-mcp-adapter expands the entry with,
 * and the one that fills a secret. A variable before the option that is empty in
 * it leaves the option at the start of the field. It is `undefined` for Pi's
 * built-in MCP, whose entry holds no reference: `builtinServerConfig` judges the
 * start of the whole text.
 */
export function mcpOptionBlock(
  server: unknown,
  options:
    | Pick<
        ResolvedOptions,
        "values" | "mcpValues" | "sensitive" | "refused" | "refusedUndeclared" | "unreadable"
      >
    | undefined,
  adapterEnv: ClaudeEnv | undefined,
): McpOptionBlock | undefined {
  const fields = scannedFields(server);
  if (options === undefined || fields === undefined) {
    return undefined;
  }

  const named = namedOptionKeys(fields.values);
  const secrets = serverSecretsOf(options);
  const refusals = refusalsOf(options);
  const refusedFor = (cause: RefusedOption["cause"]): string[] =>
    named.filter((key) => refusals.get(key)?.cause === cause);
  const blocks: readonly McpOptionBlock[] = [
    { reason: "unreadable", keys: options.unreadable === true ? named : refusedFor("store") },
    { reason: "refused", keys: refusedFor("value") },
    { reason: "too-long", keys: refusedFor("length") },
    {
      reason: "unset",
      keys: named.filter((key) => !options.mcpValues.has(key) && !secrets.has(key)),
    },
    {
      reason: "home-path",
      keys: homePathOptionKeys(
        fields.homeExpanded,
        new Map([...options.mcpValues, ...filledSecrets(secrets, adapterEnv)]),
        adapterEnv,
      ),
    },
  ];
  return blocks.find(({ keys }) => keys.length > 0);
}

/**
 * D-PO1-05: the option keys that the five expanded fields of a raw plugin MCP
 * server config name, once each, in first-seen field order, with a value or
 * without one. A server that names none does not depend on an option.
 */
export function serverOptionKeys(server: unknown): readonly string[] {
  return namedOptionKeys(scannedFields(server)?.values ?? []);
}

/**
 * D-PO5-01: the option keys that `command`, `args`, or `url` of a raw plugin MCP
 * server config names, once each, in first-seen field order. pi-mcp-adapter runs
 * no command in these fields, so an entry in `mcp-adapter.json` cannot give them
 * a secret.
 */
export function directOptionKeys(server: unknown): readonly string[] {
  return namedOptionKeys(scannedFields(server)?.direct ?? []);
}

/**
 * D-PO5-03: whether `command`, `args`, or `url` of a raw plugin MCP server
 * config names a secret with a value. Such a server has no entry in
 * `mcp-adapter.json`, and pi-mcp-adapter runs it from its memory. The caller
 * asks `mcpOptionBlock` first, because a blocked server keeps an entry.
 */
export function runsFromMemory(
  server: unknown,
  options: Pick<ResolvedOptions, "values" | "mcpValues" | "sensitive"> | undefined,
): boolean {
  if (options === undefined) {
    return false;
  }

  const secrets = serverSecretsOf(options);
  return directOptionKeys(server).some((key) => secrets.has(key));
}

// D-PO1-05: the text that the server gets, with the variable names inside it
// filled by the rule of `command` and `args`, the fields of a home path.
// Without `env`, the caller judges the filled text itself.
function filledSecrets(
  secrets: ReadonlyMap<string, string>,
  env: ClaudeEnv | undefined,
): readonly (readonly [string, string])[] {
  return [...secrets].map(([key, text]) => [
    key,
    env === undefined ? text : fillOptionValue(text, env, ["plain"]),
  ]);
}

function namedOptionKeys(values: readonly string[]): string[] {
  const named = new Set<string>();
  for (const raw of values) {
    replaceUserConfigReferences(raw, (key, matched) => {
      named.add(key);
      return matched;
    });
  }

  return [...named];
}

// D-PG10-11: pi-mcp-adapter fills variables in `command` and in each
// `args` element and then expands a leading `~` (`resolveConfigPath`,
// `expandHomePath` in its `utils.ts`). Claude Code passes an option's
// value as written, so an option at the start of such a field whose value the
// adapter would expand would run a program under the user's home that the
// plugin does not name. The value alone is read, so `~` followed by any text
// counts.
function adapterExpandsHome(value: string): boolean {
  return value === "~" || value.startsWith("~/") || value.startsWith(`~${path.sep}`);
}

/** Whether `segment` is one that an encoding writes, and no place of a secret (D-PO5-02). */
export function isPlainSegment(segment: Segment | SecretSegment): segment is Segment {
  return segment.kind !== "secret";
}

/** The first text of a field: the value of an option, or other text. */
interface LeadingText {
  readonly option?: string;
  readonly text: string;
}

/**
 * What `segment` gives in `env`. `options` holds each option under the name of
 * its reference, which the plugin's own text never gives (`segmentFor`).
 * Without `env`, a variable counts as text.
 */
function leadingText(
  segment: Segment,
  options: ReadonlyMap<string, LeadingText>,
  env: ClaudeEnv | undefined,
): LeadingText {
  if (segment.kind === "text") {
    return segment;
  }

  const { name, fallback = "" } = segment;
  const text = env === undefined ? name : (ownEnvValue(env, name) ?? fallback);
  return options.get(name) ?? { text };
}

// The option that gives the first text of a value, when it is a home path. What
// stands before it and is empty leaves it there: another option, a variable, a
// default, or a withheld name, which the adapter or the stage writes as nothing.
function homePathOptionKeys(
  values: readonly string[],
  optionTexts: ReadonlyMap<string, string>,
  env: ClaudeEnv | undefined,
): string[] {
  const names = new Map<string, string>();
  const options = new Map<string, LeadingText>();
  for (const [option, text] of optionTexts) {
    const name = `${OWNED_VARIABLE_PREFIX}${option}`;
    names.set(option, name);
    options.set(name, { option, text });
  }

  const keys = new Set<string>();
  for (const raw of values) {
    const pass: McpOptionPass = { form: "reference", names, secrets: NO_KEYS };
    const { segments } = expandClaudeValue(raw, "plain", env ?? {}, SCAN_BUILTINS, pass);
    const first = segments
      .filter(isPlainSegment)
      .map((segment) => leadingText(segment, options, env))
      .find(({ text }) => text !== "");
    if (first?.option !== undefined && adapterExpandsHome(first.text)) {
      keys.add(first.option);
    }
  }

  return [...keys];
}
