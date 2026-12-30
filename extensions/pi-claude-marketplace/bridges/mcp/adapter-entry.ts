// bridges/mcp/adapter-entry.ts
//
// Builds the entry this extension writes for each plugin MCP server. The
// closed table in `domain/mcp-server-features.ts` builds the entry from the
// fields Claude Code reads (ANAME-07). Then `substitute.ts` injects the stdio
// env (MENV-01/02) and expands Claude's variables in the fields Claude
// expands, written in pi-mcp-adapter's encoding (AVAR-01..03). The table also
// writes the owned fields: the plugin's description (ANAME-06), `directTools`
// (ANAME-04) and `toolPrefix: "mcp"`, which keeps the tool names Claude Code's
// `mcp__plugin_<plugin>_<server>__<tool>` whatever the user's global
// `settings.toolPrefix` says (ANAME-01). The user's own fields carry over from
// the entry it replaces (AFILE-06), except a carried field the plugin's entry
// sets, which belongs to the plugin (ANAME-07). This extension's defaults
// (`requestTimeoutMs`, `lifecycle`, and `openUi`) fill only what neither the
// plugin nor the user set (D-PG1-11, D-PG9-01, D-PG9-07), and a user
// `idleTimeout` also counts as the user's `lifecycle` (D-PG9-15); the MC-5
// marker goes last.
// It names the fields the plugin set and the defaults this extension wrote,
// which a restage computes again and never carries (D-PG1-13, D-PG9-03), and
// may keep the user override the entry replaced, verbatim and inert
// (AFILE-06). Every change to entry content belongs in this module or the
// table.
//
// D-08-04 / D-PO1-06: the table's `auth` stands only while pi-mcp-adapter can
// send every header, so it depends on whether a header value is empty. An
// option can fill a header, and its value can change with no plugin command.
// `oauthAnswer` is therefore the one place of this decision, for the stage and
// for the sync of `option-withhold.ts`. While an option with no text keeps
// `auth` out, the marker says so (`authLeftOut`).

import { adapterEntryDefaults, translateMcpServer } from "../../domain/mcp-server-features.ts";
import { OWNED_VARIABLE_PREFIX } from "../../domain/user-config.ts";
import { ADAPTER_EMPTY_ENV } from "../../shared/session-env.ts";

import {
  CLAUDE_MARKETPLACE_MARKER_KEY,
  buildMarker,
  defaultFieldsOf,
  isPlainObject,
  keptOverrideOf,
  pluginSetFieldsOf,
  withheldOf,
} from "./marker.ts";
import { safeSet } from "./safe-set.ts";
import { secretFieldOf } from "./secret-command.ts";
import {
  substituteAndInject,
  type McpFieldEncoder,
  type McpSubstitutionContext,
  type SubstitutedEntry,
  type VariableReport,
} from "./substitute.ts";

import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { AdapterEntryDefaultValue } from "../../domain/mcp-server-features.ts";
import type { McpCaFileRemovedReason } from "../../shared/notification-types.ts";

// AFILE-06: the user's choices in pi-mcp-adapter's `ServerEntry` that survive
// a re-stage. `directTools`, `toolPrefix` and `description` are owned by this
// extension, and every other field comes from the plugin's translated entry.
// The closed table can set `requestTimeoutMs` from the plugin's `timeout`
// (ANAME-07); a carried field the plugin sets is the plugin's. The set holds
// no secret, so a previous entry or a user stub never leaks one into the new
// entry. D-CF1-14: `appendStructuredContent` and `roots` have no Claude field,
// so they are the user's choices and survive update and reinstall like the
// other user keys. D-PG9-05: neither do `protocolVersion`, `tasks`,
// `exposeResources`, and `caFile`, so the closed table never writes one and
// each value is the user's. `caFile` is the path of a PEM bundle that replaces
// the default roots for the entry's origin, so the entry trusts exactly that
// bundle there. pi-mcp-adapter binds it to the server's url like a credential
// (`URL_BOUND_AUTH_FIELDS` in its `config.ts`), so it is carried only while the
// entry stays an https server at the same origin (D-PG9-14).
const CARRIED_FIELDS = [
  "disabled",
  "approveTools",
  "includeTools",
  "excludeTools",
  "lifecycle",
  "idleTimeout",
  "requestTimeoutMs",
  "debug",
  "searchKeywords",
  "openUi",
  "trace",
  "appendStructuredContent",
  "roots",
  "protocolVersion",
  "tasks",
  "exposeResources",
  "caFile",
] as const;

const CARRIED_FIELD_SET: ReadonlySet<string> = new Set(CARRIED_FIELDS);

/** The servers one plugin stages, and the entries they replace. */
export interface StampServersInput {
  /** The plugin's server map, keyed by the generated server key (ANAME-01). */
  readonly servers: Readonly<Record<string, unknown>>;
  readonly pluginName: string;
  readonly marketplaceName: string;
  readonly substitution: McpSubstitutionContext;
  /** pi-mcp-adapter's encoder for the plugin, with its option names (D-PG10-11). */
  readonly encoder: McpFieldEncoder;
  /**
   * The entry each server name replaces in the target file: a user override
   * stub or the plugin's previous marked entry. A name without one is absent.
   */
  readonly previous: Readonly<Record<string, unknown>>;
  /** For each server name, the user override the new entry keeps in its marker. */
  readonly keptOverrides: Readonly<Record<string, unknown>>;
  /** The plugin's description, written on every entry when present (ANAME-06). */
  readonly description?: string | undefined;
}

// pi-mcp-adapter's scan of a header value in OAuth mode: each match names a
// variable that must be set and non-empty.
const ADAPTER_REFERENCE = /\$\{(\w+)\}|\$env:(\w+)|\{env:(\w+)\}/g;

// A reference with a default, as pi-mcp-adapter's first pass reads it
// (D-CF1-13). Its OAuth scan skips such a reference.
const DEFAULTED_REFERENCE = /\$\{(\w+):-([^}]*)\}/g;

// Pi's process sets the split token's variable to the empty string.
function adapterValue(env: ClaudeEnv, name: string): string | undefined {
  if (name === ADAPTER_EMPTY_ENV) {
    return "";
  }

  return Object.hasOwn(env, name) ? env[name] : undefined;
}

function isSetForAdapter(env: ClaudeEnv, name: string): boolean {
  return (adapterValue(env, name) ?? "") !== "";
}

function isSet(env: ClaudeEnv, name: string): boolean {
  return (Object.hasOwn(env, name) ? env[name] : undefined) !== undefined;
}

// D-CF1-13: a reference with a default reads as the install-time rule
// resolves it: `${NAME}` when its variable is set, and its default text when
// it is unset. A set empty variable then drops `auth`, and so does an unset
// one whose default leaves the value blank.
function installTimeHeaderValue(value: string, env: ClaudeEnv): string {
  return value.replace(DEFAULTED_REFERENCE, (_reference, name: string, fallback: string) =>
    isSet(env, name) ? `\${${name}}` : fallback,
  );
}

// Exactly one group matches, and `join` writes the others as "".
function adapterReferences(text: string): string[] {
  return [...text.matchAll(ADAPTER_REFERENCE)].map((match) => match.slice(1).join(""));
}

function namesSetForAdapter(text: string, env: ClaudeEnv): boolean {
  return adapterReferences(text).every((name) => isSetForAdapter(env, name));
}

// The value as the adapter sends it, for a text that has no default left.
function sentHeaderValue(text: string, env: ClaudeEnv): string {
  return text.replace(
    ADAPTER_REFERENCE,
    (_reference, braced?: string, dollar?: string, curly?: string) =>
      adapterValue(env, [braced, dollar, curly].join("")) ?? "",
  );
}

// The written value is what the adapter scans; the install-time reading adds
// each set variable that a reference with a default names. A command of ours is
// clean as it stands: it prints a text that is not blank, or it fails and the
// server does not connect (D-PO5-02).
function isCleanHeaderValue(value: unknown, env: ClaudeEnv): boolean {
  if (typeof value !== "string") {
    return false;
  }

  if (secretFieldOf(value) !== undefined) {
    return true;
  }

  const installTime = installTimeHeaderValue(value, env);
  return (
    sentHeaderValue(installTime, env).trim() !== "" &&
    namesSetForAdapter(value, env) &&
    namesSetForAdapter(installTime, env)
  );
}

function namesOptionWithoutText(value: unknown, env: ClaudeEnv): boolean {
  return (
    typeof value === "string" &&
    adapterReferences(value).some(
      (name) =>
        name.startsWith(OWNED_VARIABLE_PREFIX) && (adapterValue(env, name) ?? "").trim() === "",
    )
  );
}

/**
 * D-08-04 / D-PO1-06: whether an entry with these `headers` has the table's
 * `auth`. pi-mcp-adapter refuses to connect in OAuth mode when a header value
 * is empty after trimming or names an unset or empty variable, so such an
 * entry goes without `auth` and connects without OAuth.
 *
 * - `stands`: the table gives `auth` to a server with these headers, and each
 *   header value is clean.
 * - `left-out`: the table gives it, and a header value is not clean because an
 *   option that it names has no text in `env`.
 * - `none`: the table gives none, or a header value is not clean for another
 *   reason, such as an unset variable of the user.
 *
 * A reference with a default reads as the install-time rule resolves it
 * (D-CF1-13). A command of ours, which gives the header a secret, is clean
 * whatever `env` holds (D-PO5-02). The answer holds no value.
 */
export function oauthAnswer(headers: unknown, env: ClaudeEnv): "stands" | "left-out" | "none" {
  const remote = translateMcpServer({ type: "http", headers }, undefined);
  if (!isPlainObject(headers) || remote.auth === undefined) {
    return "none";
  }

  const unclean = Object.values(headers).filter((value) => !isCleanHeaderValue(value, env));
  if (unclean.length === 0) {
    return "stands";
  }

  return unclean.some((value) => namesOptionWithoutText(value, env)) ? "left-out" : "none";
}

/** A translated entry, and whether an option with no text keeps its `auth` out. */
interface TranslatedEntry extends SubstitutedEntry {
  readonly authLeftOut: boolean;
}

/** `substituted` with the table's `auth` only when `oauthAnswer` lets it stand. */
function withOAuthDecision(substituted: SubstitutedEntry, env: ClaudeEnv): TranslatedEntry {
  const { auth, ...withoutAuth } = substituted.entry;
  if (auth === undefined) {
    return { ...substituted, authLeftOut: false };
  }

  const answer = oauthAnswer(withoutAuth.headers, env);
  return {
    entry: answer === "stands" ? substituted.entry : withoutAuth,
    report: substituted.report,
    authLeftOut: answer === "left-out",
  };
}

/**
 * Translates the plugin's entry through the closed table (ANAME-07), then
 * injects env and expands Claude's fields (MENV-01/02, AVAR-01..03), all
 * BEFORE the marker is spread on, so the marker never enters the walk, and
 * keeps the table's `auth` only beside clean headers (D-08-04). The resolver
 * classifies a non-object entry and a malformed stdio env as malformed
 * (D-03-18), so the two warnings here are defense in depth for a caller that
 * bypasses it: a non-object entry keeps the `{}` tolerance with no expansion
 * and gets the owned fields only and an empty report, and each normalization
 * is reported instead of reporting a dead entry as staged.
 */
function translatedEntry(
  name: string,
  entry: unknown,
  { substitution, encoder, description }: StampServersInput,
  warnings: string[],
): TranslatedEntry {
  if (!isPlainObject(entry)) {
    warnings.push(`mcp server "${name}": entry is not an object; staged as an empty entry`);
    return {
      entry: translateMcpServer({}, description),
      report: { missing: [], blanked: [] },
      authLeftOut: false,
    };
  }

  // The injection step discards a malformed declared env on a stdio entry
  // (injected defaults only); say so instead of leaving the plugin author to
  // diff mcp-adapter.json against their source.
  if (typeof entry.command === "string" && entry.env !== undefined && !isPlainObject(entry.env)) {
    warnings.push(
      `mcp server "${name}": declared env is not an object; it was ignored (injected defaults only)`,
    );
  }

  return withOAuthDecision(
    substituteAndInject(translateMcpServer(entry, description), substitution, encoder),
    substitution.env,
  );
}

/** ANAME-07: the carried fields the translated entry sets, in carried-set order. */
function pluginSetFieldsIn(translated: Readonly<Record<string, unknown>>): readonly string[] {
  return CARRIED_FIELDS.filter((field) => Object.hasOwn(translated, field));
}

/**
 * AFILE-06: copies each carried field the previous entry holds as an own
 * property, whatever its value, so an explicit `disabled: false` survives
 * like `true`. A field in `pluginSet` belongs to the plugin and is skipped
 * (ANAME-07). A field the previous entry's marker lists as plugin-set holds
 * the plugin's old value, so it comes from the override that marker keeps,
 * if any, and a timeout a later version drops leaves no stale value behind.
 * A value matching the previous marker's recorded default is recomputed, not
 * carried as the user's (D-PG1-13).
 */
function isRecordedDefault(
  previous: Record<string, unknown>,
  source: Readonly<Record<string, unknown>>,
  field: string,
  defaults: Readonly<Record<string, AdapterEntryDefaultValue>>,
): boolean {
  return source === previous && Object.hasOwn(defaults, field) && source[field] === defaults[field];
}

/**
 * Where a carried field's user value lives: the override the marker keeps for
 * a plugin-set field (ANAME-07), the marker's `withheld` for the `disabled`
 * of an entry that this extension holds back, whatever option keeps its server
 * from running (D-PG10-25, D-PO1-05), else the entry.
 */
function carrySource(
  field: string,
  previous: Record<string, unknown>,
  marker: {
    readonly previousPluginSet: readonly string[];
    readonly kept: Readonly<Record<string, unknown>>;
    readonly withheld: Readonly<Record<string, unknown>> | undefined;
  },
): Readonly<Record<string, unknown>> {
  if (field === "disabled" && marker.withheld !== undefined) {
    return marker.withheld;
  }

  return marker.previousPluginSet.includes(field) ? marker.kept : previous;
}

function carriedFields(previous: unknown, pluginSet: readonly string[]): Record<string, unknown> {
  const carried: Record<string, unknown> = {};
  if (!isPlainObject(previous)) {
    return carried;
  }

  const previousPluginSet = pluginSetFieldsOf(previous);
  const defaults = defaultFieldsOf(previous);
  const kept = keptOverrideOf(previous) ?? {};
  const withheld = withheldOf(previous);
  for (const field of CARRIED_FIELDS) {
    const source = carrySource(field, previous, { previousPluginSet, kept, withheld });
    if (
      !pluginSet.includes(field) &&
      Object.hasOwn(source, field) &&
      !isRecordedDefault(previous, source, field, defaults)
    ) {
      carried[field] = source[field];
    }
  }

  return carried;
}

// pi-mcp-adapter's scan for the references in a url that must name a set
// variable (`getMissingEnvVars` in its `utils.ts`): each one without a default.
const URL_REFERENCE = /\$\{(\w+)(:-[^}]*)?\}|\$env:(\w+)|\{env:(\w+)\}/g;

// Exactly one name group matches, and `join` writes the others as "".
function namesUnsetVariable(url: string, env: ClaudeEnv): boolean {
  return [...url.matchAll(URL_REFERENCE)].some(
    (match) =>
      match[2] === undefined &&
      adapterValue(env, [match[1], match[3], match[4]].join("")) === undefined,
  );
}

/**
 * D-PG9-14: the url as pi-mcp-adapter reads it (`resolveServerUrl` in
 * its `utils.ts`), or none when a reference without a default names an unset
 * variable or the result is not a url. The adapter replaces the three
 * reference forms in three passes, each from the environment, a `${NAME:-x}`
 * default only for an unset variable.
 */
function resolvedUrl(url: string, env: ClaudeEnv): URL | undefined {
  if (namesUnsetVariable(url, env)) {
    return undefined;
  }

  const resolved = url
    .replace(
      /\$\{(\w+)(?::-([^}]*))?\}/g,
      // The scan above leaves each unset variable a default.
      (_reference, name: string, fallback: string) => adapterValue(env, name) ?? fallback,
    )
    .replace(/\$env:(\w+)/g, (_reference, name: string) => adapterValue(env, name) ?? "")
    .replace(/\{env:(\w+)\}/g, (_reference, name: string) => adapterValue(env, name) ?? "");
  return URL.parse(resolved) ?? undefined;
}

// The url of a remote entry: no `command`, no `socket`, a string `url`.
function remoteUrlOf(entry: Readonly<Record<string, unknown>>): string | undefined {
  const { command, socket, url } = entry;
  return command === undefined && socket === undefined && typeof url === "string" ? url : undefined;
}

function definesServer(entry: Readonly<Record<string, unknown>>): boolean {
  return ["command", "url", "socket"].some((field) => Object.hasOwn(entry, field));
}

// A scheme written before any reference; `${BASE}/mcp` has none.
const LITERAL_SCHEME = /^\s*([a-z][a-z\d+.-]*):/i;

// The resolved url's scheme, or the literal one of a url that gives none.
function schemeOf(url: string, resolved: URL | undefined): string | undefined {
  if (resolved !== undefined) {
    return resolved.protocol;
  }

  const literal = LITERAL_SCHEME.exec(url)?.[1];
  return literal === undefined ? undefined : `${literal.toLowerCase()}:`;
}

/**
 * D-PG9-14: why a carried `caFile` no longer applies to the new entry, or
 * none when it still does. pi-mcp-adapter refuses to connect an entry
 * whose `caFile` sits beside `command` or `socket` or a url that is not https
 * (`validateCaFile` in its `http-ca.ts`), and it uses the bundle only for the
 * url's `URL.origin`. So the new entry must be an https server, and, when the
 * entry it replaces defines a server, at that entry's origin. An override stub
 * defines none. A url read with the stage's environment as the adapter reads
 * it gives the origin and the scheme. A url that names an unset variable, or
 * that does not parse, gives no origin, and a scheme only when its text starts
 * with one: the adapter decides the rest at connect time, and against a
 * previous url the `caFile` stays only while the url text is unchanged.
 */
function caFileRemovalReason(
  previous: Readonly<Record<string, unknown>>,
  translated: Readonly<Record<string, unknown>>,
  env: ClaudeEnv,
): McpCaFileRemovedReason | undefined {
  const url = remoteUrlOf(translated);
  if (url === undefined) {
    return "not-https";
  }

  const resolved = resolvedUrl(url, env);
  const scheme = schemeOf(url, resolved);
  if (scheme !== undefined && scheme !== "https:") {
    return "not-https";
  }

  if (!definesServer(previous)) {
    return undefined;
  }

  const previousUrl = remoteUrlOf(previous);
  if (previousUrl === undefined) {
    return resolved === undefined ? "url-unresolved" : "origin-changed";
  }

  const previousResolved = resolvedUrl(previousUrl, env);
  if (resolved === undefined || previousResolved === undefined) {
    return url === previousUrl ? undefined : "url-unresolved";
  }

  return resolved.origin === previousResolved.origin ? undefined : "origin-changed";
}

/**
 * The carried fields the new entry writes: all of them, minus a `caFile` that
 * no longer applies (D-PG9-14). `caFileRemoved` says why the user's value was
 * left out, when it was.
 */
function appliedCarriedFields(
  previous: unknown,
  translated: Readonly<Record<string, unknown>>,
  pluginSet: readonly string[],
  env: ClaudeEnv,
): {
  readonly carried: Record<string, unknown>;
  readonly caFileRemoved?: McpCaFileRemovedReason;
} {
  const carried = carriedFields(previous, pluginSet);
  if (!isPlainObject(previous) || !Object.hasOwn(carried, "caFile")) {
    return { carried };
  }

  const reason = caFileRemovalReason(previous, translated, env);
  if (reason === undefined) {
    return { carried };
  }

  const applied = Object.fromEntries(
    Object.entries(carried).filter(([field]) => field !== "caFile"),
  );
  return { carried: applied, caFileRemoved: reason };
}

/**
 * D-08-02 / AFILE-06: the user's carried fields on an entry, in carried-set
 * order: each carried field it holds as an own property, minus the fields its
 * marker lists as plugin-set, whose values are the plugin's (ANAME-07).
 */
export function userCarriedFields(entry: unknown): Record<string, unknown> {
  return carriedFields(entry, pluginSetFieldsOf(entry));
}

/**
 * AFILE-06: the fields of a kept override that do not apply while the
 * plugin's entry holds the server name, in the override's key order. These are
 * its own fields outside the carried set, and its carried fields in
 * `pluginSetFields`, which take the plugin's value (ANAME-07). `directTools`
 * and `toolPrefix` are among them, because the plugin's entry owns both.
 */
export function inactiveOverrideFields(
  override: Readonly<Record<string, unknown>>,
  pluginSetFields: readonly string[],
): readonly string[] {
  return Object.freeze(
    Object.keys(override).filter(
      (field) => !CARRIED_FIELD_SET.has(field) || pluginSetFields.includes(field),
    ),
  );
}

/**
 * AFILE-06: the override written back in place of the plugin's live entry.
 * Each field outside the carried set comes back as kept, in the kept key order,
 * and so does each carried field the live entry's marker lists as plugin-set,
 * because the live value there is the plugin's (ANAME-07). Every other carried
 * field the kept override holds takes the live entry's value instead, so a
 * `/mcp-adapter enable` or `disable` run while the plugin held the name wins
 * over the kept value. Such a field is left out when the live entry lacks it,
 * as a restage leaves it out, because pi-mcp-adapter's enable writer removes
 * `disabled` from the entry. A carried field the kept override lacks is never
 * added, so a value the plugin's entry declares (such as `requestTimeoutMs`)
 * stays out of the user's override. Only the kept override's own fields come
 * back, so the result is still an override and never a full definition
 * (AFILE-05).
 */
export function restoredOverride(
  kept: Readonly<Record<string, unknown>>,
  live: unknown,
): Record<string, unknown> {
  const livePluginSet = pluginSetFieldsOf(live);
  const liveCarried = carriedFields(live, livePluginSet);
  const restored: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(kept)) {
    if (!CARRIED_FIELD_SET.has(field) || livePluginSet.includes(field)) {
      safeSet(restored, field, value);
    } else if (Object.hasOwn(liveCarried, field)) {
      restored[field] = liveCarried[field];
    }
  }

  return restored;
}

/**
 * The override a server's new entry keeps. `Object.hasOwn` keeps a server
 * named `__proto__` from picking up `Object.prototype` (WR-01).
 */
function keptOverrideFor(
  keptOverrides: Readonly<Record<string, unknown>>,
  name: string,
): Readonly<Record<string, unknown>> | undefined {
  const override = Object.hasOwn(keptOverrides, name) ? keptOverrides[name] : undefined;
  return isPlainObject(override) ? override : undefined;
}

/**
 * D-PG9-15: a user `idleTimeout` is the user's choice of the server's
 * lifetime, so it also stands for `lifecycle`. pi-mcp-adapter never
 * stops a started `lazy-keep-alive` server for idle time, whatever
 * `idleTimeout` says (`checkConnections` in its `lifecycle.ts`). It registers
 * every entry `idleTimeout` but `null` in place of the global idle time
 * (`idleTimeout ?? ...` in its `init.ts` and `index.ts`), so only `null` leaves
 * the lifetime to the default.
 */
function userHolds(carried: Readonly<Record<string, unknown>>, field: string): boolean {
  return Object.hasOwn(carried, field) || (field === "lifecycle" && carried.idleTimeout != null);
}

/**
 * D-PG1-11 / D-PG9-01: fill only a default neither the plugin's
 * translated entry nor the user's carried fields hold, in the order of the
 * defaults table.
 */
function defaultFieldsFor(
  entry: unknown,
  translated: Readonly<Record<string, unknown>>,
  carried: Readonly<Record<string, unknown>>,
): Readonly<Record<string, AdapterEntryDefaultValue>> {
  if (!isPlainObject(entry)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(adapterEntryDefaults(entry)).filter(
      ([field]) => !Object.hasOwn(translated, field) && !userHolds(carried, field),
    ),
  );
}

/**
 * Builds the entry for each plugin server: the translated and expanded plugin
 * entry with its owned fields (ANAME-04, ANAME-06, ANAME-07), then the fields
 * carried from the entry it replaces in carried-set order, then the defaults
 * the extension owns (D-PG1-11, D-PG9-01), then the MC-5 marker. The
 * marker names the fields the plugin sets and the defaults to recompute, never
 * carry (D-PG1-13, D-PG9-03), and keeps the
 * server's user override when there is one. It also says when an option with
 * no text keeps the table's `auth` out (D-PO1-06). A carried field the plugin sets
 * takes the plugin's value, so a timeout change in a later version applies
 * (ANAME-07). Carried fields come from `previous` and the override its marker
 * keeps, so a credential-bearing field of an override stays inside the marker
 * (AFILE-06). `variableReports` holds each server's variable report,
 * keyed by server key in declared order (AVAR-02). `caFileRemoved` names, in
 * declared order, each server whose entry leaves out the user's `caFile`, and
 * why it no longer applies (D-PG9-14).
 */
export function stampServers(input: StampServersInput): {
  readonly stamped: Record<string, unknown>;
  readonly warnings: string[];
  readonly variableReports: ReadonlyMap<string, VariableReport>;
  readonly caFileRemoved: ReadonlyArray<{
    readonly server: string;
    readonly reason: McpCaFileRemovedReason;
  }>;
} {
  const stamped: Record<string, unknown> = {};
  const warnings: string[] = [];
  const variableReports = new Map<string, VariableReport>();
  const caFileRemoved: Array<{ server: string; reason: McpCaFileRemovedReason }> = [];
  for (const [name, entry] of Object.entries(input.servers)) {
    const {
      entry: translated,
      report,
      authLeftOut,
    } = translatedEntry(name, entry, input, warnings);
    variableReports.set(name, report);
    const pluginSetFields = pluginSetFieldsIn(translated);
    const { carried, caFileRemoved: removed } = appliedCarriedFields(
      input.previous[name],
      translated,
      pluginSetFields,
      input.substitution.env,
    );
    if (removed !== undefined) {
      caFileRemoved.push({ server: name, reason: removed });
    }

    const defaultFields = defaultFieldsFor(entry, translated, carried);
    // safeSet copies a server literally named `__proto__` as an own key, so
    // it is stamped and written rather than dropped through the inherited
    // setter (WR-01).
    safeSet(stamped, name, {
      ...translated,
      ...carried,
      ...defaultFields,
      [CLAUDE_MARKETPLACE_MARKER_KEY]: buildMarker(input.pluginName, input.marketplaceName, {
        pluginSetFields,
        defaultFields,
        keptOverride: keptOverrideFor(input.keptOverrides, name),
        authLeftOut,
      }),
    });
  }

  return { stamped, warnings, variableReports, caFileRemoved };
}
