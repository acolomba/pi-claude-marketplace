// bridges/mcp/option-withhold.ts
//
// D-PO1-05: the held-back state of a pi-mcp-adapter entry. An entry names an
// option only through its process variable, and pi-mcp-adapter expands an unset
// `${NAME}` to the empty string in a stdio server's `command`, `args`, and
// `env`. So a server whose option has no usable value would start with a blank
// text. Its entry carries pi-mcp-adapter's own `disabled: true` instead, and
// its marker keeps the entry's own `disabled` field from before (`withheld`).
//
// `withHeldBackState` is the one function that gives an entry this state or
// takes it away. The stage calls it for a server that it cannot let run, and
// the sync below for every entry of a file, at the start of the extension and
// at a load. So a value that arrives later brings the entry to the bytes that
// an install with the value writes, and a value that is lost, or that would
// become a path under the user's home (D-PG10-11), holds the entry back. A
// restage writes a fresh entry and reads the user's `disabled` from the
// marker (`adapter-entry.ts`), and an unstage removes the entry as any other.
//
// D-08-04 / D-PO1-06: the sync also takes the OAuth decision of an entry again,
// with the stage's own function (`oauthAnswer`), because an option can fill a
// header and pi-mcp-adapter refuses OAuth beside an empty one. So `auth` goes
// when the option in a header has no text, and comes back when it has one, also
// when the text is a secret and the header holds a command for it. An entry
// without `auth` does not say who left it out, so the marker member
// `authLeftOut` tells this extension's change from the user's: `auth` comes
// back only beside that member, and any other `auth` than the table's stays.
// The sync asks only about an entry whose headers name an option, by its
// variable or in a command, since no other entry can change with a value.
// pi-mcp-adapter asks the user again to approve a project server when its entry
// changes, so the sync writes as few fields as it can, and only a restage
// decides about a `caFile` (D-PG9-14).
//
// D-PO5-02: a secret stands in a value of `env` or `headers`, as a command that
// prints it. An option with no value stands there as its process variable. So
// such a value changes its form when a secret arrives or goes, and also when
// Node or this package moved, whose paths the command names. The sync then
// takes the value that a stage writes, and no other one: a text that the user
// wrote into such a field stays. A new value of a secret changes no entry,
// because the command holds none.
//
// The sync judges the servers of the owner's install record with the rule of
// the stage. When the record's servers cannot be read (UF-1, NFR-10), when the
// plugin's data folder is not inside the scope's (NFR-10), or when the record
// does not name the entry's server, the text of the entry decides, and no value
// of the entry changes: an entry that names an option is held back while an
// option of the plugin has no usable value, or while the entry names an option
// that has none.
//
// An entry that its owner disables itself keeps its form, so an entry with no
// `withheld` member always shows the user's own choice. An entry whose owner
// has no record in this scope keeps what it holds: with no record no variable
// is set, so a held-back entry stays held back. A file that cannot be read or
// does not parse, and an entry whose marker holds a member of another shape
// than this extension writes, are left unchanged, as the commands refuse them
// (AFILE-02).
//
// D-PO5-03: a server that runs from pi-mcp-adapter's memory, because its
// `command`, `args`, or `url` names a saved secret, has no entry. So the sync
// takes a present one out of the file, with the function of the stage. That
// function leaves `{ "disabled": true }` for a server that the user turned off. The
// sync never makes an entry, also not for a server whose value is no secret any
// more, and that is on purpose: only a stage checks the name against the other sources of
// pi-mcp-adapter and stamps an entry. Such a server keeps running from memory
// until then. A move can drop fields of the user, which a notice names. A silent
// run shows no notice, so it holds such an entry back and leaves the move to the
// load.
//
// The sync writes nothing when no entry changes, so it is idempotent (NFR-3).

import { mcpOptionBlock, serverSecretsOf } from "../../domain/claude-mcp-variables.ts";
import { translateMcpServer } from "../../domain/mcp-server-features.ts";
import { generatedMcpServerKey } from "../../domain/name.ts";
import { declaredOptions, OWNED_VARIABLE_PREFIX } from "../../domain/user-config.ts";
import { atomicWriteJson } from "../../shared/atomic-json.ts";

import {
  ADAPTER_SERVER_KEYS,
  readMcpConfigDoc,
  withoutMemoryServers,
  type McpConfigDoc,
} from "./adapter-doc.ts";
import { oauthAnswer } from "./adapter-entry.ts";
import {
  ownedOptionVariables,
  withAdapterOptionValues,
  withCurrentOptionVariables,
} from "./adapter-escape.ts";
import { adapterSubstitution } from "./adapter-substitution.ts";
import { entryFieldsDroppedNotices } from "./entry-fields-notice.ts";
import {
  CLAUDE_MARKETPLACE_MARKER_KEY,
  isAuthLeftOut,
  isPlainObject,
  malformedMarkerMember,
  markerObjectOf,
  withheldOf,
  type MarkerObject,
  type McpMarkerOwner,
} from "./marker.ts";
import { memoryServerKeys } from "./memory-route.ts";
import { safeSet } from "./safe-set.ts";
import { secretFieldOf } from "./secret-command.ts";
import { substituteAndInject } from "./substitute.ts";

import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { RecordedMcpServers } from "../../domain/mcp-implementation.ts";
import type { OwnedOptions } from "../../domain/user-config.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { OwnedOptionVariable } from "./adapter-escape.ts";

/** What an entry's owner declares, from its install record and the saved option values. */
export interface OwnerServerFacts {
  readonly prefix?: string;
  /**
   * The scope that the owner's marketplace record names, whose install named the
   * option variables in the entries. The user's store can hold a record of the
   * project scope, which a project command wrote while its folder was the
   * project's (D-SI-01).
   */
  readonly scope: Scope;
  readonly servers: RecordedMcpServers;
  /** The options as resolved; the sync fills the variable names inside their values. */
  readonly options: OwnedOptions;
  readonly pluginRoot: string;
  /** `undefined` when the plugin's data folder is not inside the scope's (NFR-10). */
  readonly pluginData: string | undefined;
}

/** One scope's `mcp-adapter.json`, and the facts that decide the state of its entries. */
export interface OptionWithholdInput {
  readonly scope: Scope;
  readonly cwd: string;
  readonly filePath: string;
  /** The environment that fills the variable names inside an option value. */
  readonly env: ClaudeEnv;
  /** The facts of an entry's owner, or `undefined` for an owner with no record. */
  readonly factsOf: (owner: McpMarkerOwner) => OwnerServerFacts | undefined;
  /**
   * For a caller that has no way to show a notice. A silent run leaves to the
   * load what the user must hear about: a file that holds comments (AFILE-04),
   * which keeps its bytes, and an entry whose move into memory would drop a
   * field of the user (D-PO5-03), which is held back, so that pi-mcp-adapter does
   * not start its server with an empty text.
   */
  readonly silent?: boolean;
}

// An option reference is always written as
// `${PI_CLAUDE_MARKETPLACE_OPTION_<hex>}` or with a `:-` default, and literal
// text never holds `${` unbroken (`adapter-escape.ts`), so the text search
// finds exactly the option references that the adapter fills. The argument of a
// command of ours can name an option variable too, but it is encoded, so the
// search does not find that one.
const OPTION_REFERENCE = new RegExp(String.raw`\$\{(${OWNED_VARIABLE_PREFIX}\w+)`, "g");

/** The fields of an entry that can hold a command of ours (D-PO5-01). */
const COMMAND_FIELDS = ["env", "headers"] as const;

/** The members of `value`, or none when it is no object. */
function membersOf(value: unknown): Readonly<Record<string, unknown>> {
  return isPlainObject(value) ? value : {};
}

/** `object` without its own member `name`, the others in their order. */
function without(object: Readonly<Record<string, unknown>>, name: string): Record<string, unknown> {
  return Object.fromEntries(Object.entries(object).filter(([member]) => member !== name));
}

/** The option variables that the fields of `entry` name. */
function namedOptionVariables(entry: Readonly<Record<string, unknown>>): string[] {
  const text = JSON.stringify(without(entry, CLAUDE_MARKETPLACE_MARKER_KEY));
  return [...text.matchAll(OPTION_REFERENCE)].map(([, name = ""]) => name);
}

/**
 * `entry` with its `disabled` field set to `disabled.value`, or removed when
 * `disabled` is undefined, before its marker, which becomes `marker`.
 */
function rebuilt(
  entry: Readonly<Record<string, unknown>>,
  disabled: { readonly value: unknown } | undefined,
  marker: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(entry)) {
    if (field !== "disabled" && field !== CLAUDE_MARKETPLACE_MARKER_KEY) {
      safeSet(next, field, value);
    }
  }

  if (disabled !== undefined) {
    next.disabled = disabled.value;
  }

  next[CLAUDE_MARKETPLACE_MARKER_KEY] = marker;
  return next;
}

/**
 * D-PO1-05: `entry` in its held-back state when `heldBack` is true, else in
 * the state its owner chose. It is `entry` itself when that is its state
 * already, when its owner disabled it, and when its marker is not one that
 * this extension writes.
 */
export function withHeldBackState(entry: unknown, heldBack: boolean): unknown {
  const marker = markerObjectOf(entry);
  if (!isPlainObject(entry) || marker === undefined || malformedMarkerMember(entry) !== undefined) {
    return entry;
  }

  const withheld = withheldOf(entry);
  if (heldBack) {
    return withheld === undefined && entry.disabled === true
      ? entry
      : withheldEntry(entry, marker, withheld);
  }

  return withheld === undefined ? entry : restoredEntry(entry, marker, withheld);
}

function withheldEntry(
  entry: Readonly<Record<string, unknown>>,
  marker: MarkerObject,
  earlier: Readonly<Record<string, unknown>> | undefined,
): Record<string, unknown> {
  const own = Object.hasOwn(entry, "disabled") ? { disabled: entry.disabled } : {};
  return rebuilt(entry, { value: true }, { ...marker, withheld: earlier ?? own });
}

function restoredEntry(
  entry: Readonly<Record<string, unknown>>,
  marker: MarkerObject,
  withheld: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const disabled = Object.hasOwn(withheld, "disabled") ? { value: withheld.disabled } : undefined;
  return rebuilt(entry, disabled, without(marker, "withheld"));
}

/** The marker with the member `authLeftOut`, at the place where a stage writes it. */
function withAuthLeftOut(marker: MarkerObject): Record<string, unknown> {
  return {
    ...without(marker, "withheld"),
    authLeftOut: true,
    ...(Object.hasOwn(marker, "withheld") && { withheld: marker.withheld }),
  };
}

/** Whether a header holds the variable of an option or a command of ours. */
function headersNameOption(headers: unknown): boolean {
  return (
    namedOptionVariables({ headers }).length > 0 ||
    Object.values(membersOf(headers)).some((value) => secretFieldOf(value) !== undefined)
  );
}

/** `entry` with the table's `auth`, at the place where a stage writes it. */
function withTableAuth(entry: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const before = Object.hasOwn(entry, "httpTransport") ? "httpTransport" : "headers";
  const next: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(entry)) {
    safeSet(next, field, value);
    if (field === before) {
      next.auth = "oauth";
    }
  }

  return next;
}

/**
 * D-PO1-06: `entry` with `auth` as the option values in its headers decide it.
 * The headers hold the current commands already. The table's `auth` goes, and
 * the marker says so, when an option has no text. It comes back beside that
 * marker member only. An `auth` that the user wrote, and one that the user
 * removed, stay as they are.
 */
function withOAuthSetting(
  entry: Readonly<Record<string, unknown>>,
  marker: MarkerObject,
  env: ClaudeEnv,
): Readonly<Record<string, unknown>> {
  if (!headersNameOption(entry.headers)) {
    return entry;
  }

  const answer = oauthAnswer(entry.headers, env);
  const leftOut = isAuthLeftOut(entry);
  if (answer === "left-out") {
    return entry.auth === "oauth" && !leftOut
      ? { ...without(entry, "auth"), [CLAUDE_MARKETPLACE_MARKER_KEY]: withAuthLeftOut(marker) }
      : entry;
  }

  if (!leftOut) {
    return entry;
  }

  const decided = { ...entry, [CLAUDE_MARKETPLACE_MARKER_KEY]: without(marker, "authLeftOut") };
  return answer === "stands" && !Object.hasOwn(entry, "auth") ? withTableAuth(decided) : decided;
}

/**
 * For each option that the commands in `values` name, whether it has a value
 * (D-PO5-02). A command that names the saved values of another source counts as
 * one without a value (D-PO-06).
 */
function commandOptions(
  values: readonly unknown[],
  options: OwnedOptions,
  variables: ReadonlySet<string>,
): readonly boolean[] {
  const secrets = serverSecretsOf(options);
  return values
    .flatMap((value) => secretFieldOf(value) ?? [])
    .flatMap(({ plugin, parts }) =>
      parts.flatMap((part) => {
        if (part.kind === "option") {
          return [variables.has(part.name)];
        }

        return part.kind === "secret" ? [plugin === options.savedKey && secrets.has(part.key)] : [];
      }),
    );
}

/**
 * D-PG10-11: whether pi-mcp-adapter would expand an option of `command` or
 * `args` to a path under the user's home. `owned` names the option of each
 * variable, so the text of the entry is judged as the declared one would be.
 */
function namesHomePath(
  { command, args }: Readonly<Record<string, unknown>>,
  options: OwnedOptions,
  owned: ReadonlyMap<string, OwnedOptionVariable>,
  env: ClaudeEnv,
): boolean {
  const declaredText = (text: unknown): unknown =>
    typeof text === "string"
      ? [...owned].reduce(
          (declared, [key, { name }]) =>
            declared.replaceAll(`\${${name}}`, () => `\${user_config.${key}}`),
          text,
        )
      : text;
  const server = {
    command: declaredText(command),
    ...(Array.isArray(args) && { args: args.map(declaredText) }),
  };
  return mcpOptionBlock(server, options, env)?.reason === "home-path";
}

/** Whether the text of an entry shows that it cannot run with `options`. */
function namesUnusableOption(
  entry: Readonly<Record<string, unknown>>,
  options: OwnedOptions,
  owner: McpMarkerOwner,
  { scope, env }: { readonly scope: Scope; readonly env: ClaudeEnv },
): boolean {
  const owned = ownedOptionVariables({ scope, ...owner }, options.mcpValues);
  const variables = new Set([...owned.values()].map(({ name }) => name));
  const named = [
    ...namedOptionVariables(entry).map((name) => variables.has(name)),
    ...commandOptions(
      COMMAND_FIELDS.flatMap((field) => Object.values(membersOf(entry[field]))),
      options,
      variables,
    ),
  ];
  const lacksValue =
    options.unreadable === true ||
    options.refused !== undefined ||
    options.unsetRequired.length > 0;
  return (
    named.length > 0 &&
    (lacksValue || named.includes(false) || namesHomePath(entry, options, owned, env))
  );
}

/** The recorded servers, or none when the facts do not say what a stage writes for them. */
function stagedServersOf({
  servers,
  pluginData,
}: OwnerServerFacts): readonly (readonly [name: string, config: unknown])[] {
  return servers.kind === "recorded" && pluginData !== undefined
    ? servers.servers.map(({ name, config }) => [name, config] as const)
    : [];
}

/**
 * The config that the record of the plugin `owner` declares for the entry `key`,
 * or nothing when the facts do not say what a stage writes for it.
 */
function declaredConfigOf(key: string, owner: McpMarkerOwner, facts: OwnerServerFacts): unknown {
  return stagedServersOf(facts).find(
    ([name]) => generatedMcpServerKey(facts.prefix ?? owner.plugin, name) === key,
  )?.[1];
}

/** D-PO5-03: whether the entry `key` of `owner` belongs to a server that runs from memory. */
function runsWithoutEntry(
  key: string,
  owner: McpMarkerOwner,
  facts: OwnerServerFacts,
  env: ClaudeEnv,
): boolean {
  const servers = stagedServersOf(facts);
  const { options } = facts;
  return memoryServerKeys({ pluginName: facts.prefix ?? owner.plugin, servers, options, env }).has(
    key,
  );
}

/**
 * The fields that a stage writes for `config`, or none when no config is
 * declared. The option values of `facts` are filled already.
 */
function stagedEntry(
  config: unknown,
  owner: McpMarkerOwner,
  facts: OwnerServerFacts,
  { cwd, env }: OptionWithholdInput,
): Readonly<Record<string, unknown>> {
  const { scope, pluginRoot, pluginData, options } = facts;
  if (!isPlainObject(config) || pluginData === undefined) {
    return {};
  }

  const { substitution, encoder } = adapterSubstitution({
    scope,
    ...owner,
    pluginRoot,
    pluginData,
    cwd,
    env,
    options: options.declared ? options : undefined,
    servers: [config],
  });
  return substituteAndInject(translateMcpServer(config, undefined), substitution, encoder).entry;
}

/** The values of one field of an entry, as `withCurrentCommands` gives them. */
function currentValues(
  values: Readonly<Record<string, unknown>>,
  staged: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const current: Record<string, unknown> = {};
  for (const [name, present] of Object.entries(values)) {
    const wanted = Object.hasOwn(staged, name) ? staged[name] : present;
    const outdated =
      secretFieldOf(present) !== undefined ||
      (secretFieldOf(wanted) !== undefined && namedOptionVariables({ present }).length > 0);
    safeSet(current, name, outdated ? wanted : present);
  }

  return current;
}

/**
 * D-PO5-02: `entry` with each command of ours, and with each option variable in
 * place of which a stage writes such a command, as `staged` has it. Every other
 * value stays, so an entry without a secret keeps its bytes.
 */
function withCurrentCommands(
  entry: Readonly<Record<string, unknown>>,
  staged: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  const next: Record<string, unknown> = { ...entry };
  for (const field of COMMAND_FIELDS) {
    const values = entry[field];
    if (isPlainObject(values)) {
      next[field] = currentValues(values, membersOf(staged[field]));
    }
  }

  return next;
}

/** The entry the sync leaves in place of `entry`; `entry` itself when nothing changes. */
function nextEntry(key: string, entry: unknown, input: OptionWithholdInput): unknown {
  const marker = markerObjectOf(entry);
  if (!isPlainObject(entry) || marker === undefined) {
    return entry;
  }

  const owner = { plugin: marker.plugin, marketplace: marker.marketplace };
  const recorded = input.factsOf(owner);
  if (recorded === undefined || malformedMarkerMember(entry) !== undefined) {
    return entry;
  }

  const { env } = input;
  const { scope } = recorded;
  const options = withAdapterOptionValues(recorded.options, env);
  const adapterEnv = withCurrentOptionVariables(env, { scope, ...owner }, options.mcpValues);
  const config = declaredConfigOf(key, owner, recorded);
  const current = withCurrentCommands(
    entry,
    stagedEntry(config, owner, { ...recorded, options }, input),
  );
  // A server that runs from memory has an entry here only after a silent run.
  return withHeldBackState(
    withOAuthSetting(current, marker, adapterEnv),
    config === undefined
      ? namesUnusableOption(current, options, owner, { scope, env })
      : mcpOptionBlock(config, declaredOptions(options), env) !== undefined ||
          runsWithoutEntry(key, owner, recorded, env),
  );
}

/** An owner's entries in the file whose servers run from memory now. */
interface MemoryEntries {
  readonly owner: McpMarkerOwner;
  readonly keys: Set<string>;
}

/** Whether the entry `key` of `owner` belongs to a server that runs from memory (D-PO5-03). */
function leavesForMemory(
  key: string,
  owner: McpMarkerOwner,
  { env, factsOf }: OptionWithholdInput,
): boolean {
  const facts = factsOf(owner);
  return facts !== undefined && runsWithoutEntry(key, owner, facts, env);
}

/** The entries whose servers run from memory, by their owner. */
function memoryEntriesOf(
  config: McpConfigDoc,
  input: OptionWithholdInput,
): readonly MemoryEntries[] {
  const byOwner = new Map<string, MemoryEntries>();
  for (const [key, entry] of [...config.serverMaps.values()].flatMap(Object.entries)) {
    const marker = markerObjectOf(entry);
    if (marker === undefined || malformedMarkerMember(entry) !== undefined) {
      continue;
    }

    const owner = { plugin: marker.plugin, marketplace: marker.marketplace };
    if (leavesForMemory(key, owner, input)) {
      const id = JSON.stringify([owner.plugin, owner.marketplace]);
      const { keys } = byOwner.get(id) ?? { keys: new Set<string>() };
      byOwner.set(id, { owner, keys: keys.add(key) });
    }
  }

  return [...byOwner.values()];
}

/** A document without the entries of servers in memory, and what the user hears about it. */
interface WithoutMemoryEntries {
  readonly config: McpConfigDoc;
  readonly notices: readonly McpConfigNotice[];
}

/** Takes out the entries of the servers that run from memory, each that `input.silent` allows. */
function withoutEntriesInMemory(
  read: McpConfigDoc,
  input: OptionWithholdInput,
): WithoutMemoryEntries {
  let config = read;
  const notices: McpConfigNotice[] = [];
  for (const { owner, keys } of memoryEntriesOf(read, input)) {
    const { plugin, marketplace } = owner;
    const move = withoutMemoryServers(config, plugin, marketplace, keys);
    if (input.silent === true) {
      const quiet = new Set([...keys].filter((key) => !move.dropped.has(key)));
      config = withoutMemoryServers(config, plugin, marketplace, quiet).config;
    } else {
      config = move.config;
      notices.push(...entryFieldsDroppedNotices({ scope: input.scope, plugin }, move.dropped));
    }
  }

  return { config, notices };
}

function nextServers(
  servers: Readonly<Record<string, unknown>>,
  input: OptionWithholdInput,
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(servers)) {
    safeSet(next, name, nextEntry(name, entry, input));
  }

  return next;
}

/**
 * D-PO1-05 / D-PO1-06 / D-PO5-02 / D-PO5-03: takes the entries of servers that
 * run from memory out of `input.filePath`, holds back and releases the others,
 * writes their commands again, and decides their OAuth setting as the module
 * header describes, and writes the file only when an entry changed.
 * Returns a `comments-dropped` notice when the rewritten bytes held comments
 * (AFILE-04), then an `entry-fields-dropped` notice for each entry that left with
 * fields of the user (D-PO5-03). A silent run returns none, and so does a
 * missing file, or one that cannot be read or does not parse.
 */
export async function syncWithheldOptionServers(
  input: OptionWithholdInput,
): Promise<readonly McpConfigNotice[]> {
  let config: McpConfigDoc;
  try {
    config = await readMcpConfigDoc(input.filePath, ADAPTER_SERVER_KEYS);
  } catch {
    // pi-mcp-adapter cannot read such a file either, so no entry of it runs,
    // and the commands that write the file report it.
    return [];
  }

  if (config.hadComments && input.silent === true) {
    return [];
  }

  const { config: current, notices } = withoutEntriesInMemory(config, input);
  const doc: Record<string, unknown> = { ...current.doc };
  for (const [key, servers] of current.serverMaps) {
    doc[key] = nextServers(servers, input);
  }

  if (JSON.stringify(doc) === JSON.stringify(config.doc)) {
    return [];
  }

  await atomicWriteJson(input.filePath, doc);
  return [
    ...(config.hadComments
      ? [{ kind: "comments-dropped", scope: input.scope, file: "mcp-adapter.json" } as const]
      : []),
    ...notices,
  ];
}
