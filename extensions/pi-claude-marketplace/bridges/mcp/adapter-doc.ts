// bridges/mcp/adapter-doc.ts
//
// Reads an MCP config file and composes the next document the bridge writes
// back. The read grammar is pi-mcp-adapter's loader grammar by
// construction: the same `strip-json-comments` major with the same options,
// after the same leading-BOM strip (AFILE-02). The server key is the key the
// adapter's disable-writer picks, so entries land where the adapter loads
// them and a user's `mcp-servers` map is never shadowed by a new `mcpServers`
// key (AFILE-03). `isFullDefinition` is the adapter's own transport test, which
// decides whether an entry declares a server or only overrides one (AFILE-05).
// A user override the plugin's entry replaces is kept in that entry's marker;
// when the entry leaves the file, the override is written back in its place.
// Each carried field the override holds takes the entry's value, and no other
// carried field is added (AFILE-06, AFILE-01).
//
// The top-level `_piClaudeMarketplace.serverChoices` member of the adapter
// file holds a leaving server's user choices, keyed by its generated key and
// recorded with the owning plugin's name and marketplace, until that plugin
// stages the key again (D-08-02). A server that runs from pi-mcp-adapter's
// memory has no entry, so its choices stay there (D-PO5-03). pi-mcp-adapter
// ignores and keeps unknown top-level members. Only the adapter file holds the
// member; Pi's legacy `mcp.json` never gains it.

import { readFile } from "node:fs/promises";

import stripJsonComments from "strip-json-comments";

import { McpConfigFileError } from "../../shared/errors-bridges.ts";
import { ownValue } from "../../shared/own-key.ts";

import { inactiveOverrideFields, restoredOverride, userCarriedFields } from "./adapter-entry.ts";
import {
  CLAUDE_MARKETPLACE_MARKER_KEY,
  buildMarker,
  malformedMarkerMember,
  isOwnedBy,
  isPlainObject,
  keptOverrideOf,
  pluginSetFieldsOf,
} from "./marker.ts";
import { safeSet } from "./safe-set.ts";

import type { RawMcpDoc } from "./types.ts";

/** A top-level key that holds an MCP server map. */
export type McpServerKey = "mcpServers" | "mcp-servers";

/**
 * The server keys pi-mcp-adapter reads, in precedence order: the adapter
 * loads `mcpServers` when present and falls back to `mcp-servers` (AFILE-03).
 */
export const ADAPTER_SERVER_KEYS: readonly [McpServerKey, ...McpServerKey[]] = Object.freeze([
  "mcpServers",
  "mcp-servers",
] as const);

/**
 * The server key Pi's own `mcp.json` files hold. pi-mcp-adapter reads those
 * files with `mcpServers` only (AFILE-05).
 */
export const PI_MCP_SERVER_KEYS: readonly [McpServerKey, ...McpServerKey[]] = Object.freeze([
  "mcpServers",
] as const);

/** One MCP config file as the bridge read it. */
export interface McpConfigDoc {
  /** The parsed top-level object; `{}` for a missing or blank file. */
  readonly doc: RawMcpDoc;
  /** The key new entries go under: the first present key, else the first key. */
  readonly serverKey: McpServerKey;
  /** Each present, object-valued server map, in server-key order. */
  readonly serverMaps: ReadonlyMap<McpServerKey, Readonly<Record<string, unknown>>>;
  /** Whether the bytes held a JSONC comment; trailing commas alone do not count. */
  readonly hadComments: boolean;
}

/** A server map split by MC-5 ownership. */
export interface McpServerPartition {
  /** The plugin's marked entries across every server map; the selected key wins a name clash. */
  readonly ours: Readonly<Record<string, unknown>>;
  /**
   * Marker-less entries under the selected key that define no transport: user
   * overrides such as a `/mcp-adapter disable` stub. A staged entry absorbs
   * one: its carried fields become active and the whole override is kept in
   * the new entry's marker (AFILE-06).
   */
  readonly overlays: Readonly<Record<string, unknown>>;
  /**
   * Every other entry under the selected key, the one the adapter loads:
   * marker-less full definitions and entries marked for another plugin.
   */
  readonly theirs: Readonly<Record<string, unknown>>;
  /**
   * For each of the plugin's own entries under the selected key, the override
   * its marker keeps, while that is still an override. The restaged entry
   * carries it (AFILE-06).
   */
  readonly keptOverrides: Readonly<Record<string, unknown>>;
}

/**
 * Reports whether an entry is a full server definition: a plain object whose
 * `command`, `url` or `socket` is a string. This is the transport test
 * pi-mcp-adapter's `mergeServerMaps` applies; any other entry only overrides
 * fields of a lower definition, so it declares no server (AFILE-05).
 */
export function isFullDefinition(entry: unknown): boolean {
  return (
    isPlainObject(entry) &&
    (typeof entry.command === "string" ||
      typeof entry.url === "string" ||
      typeof entry.socket === "string")
  );
}

function isOverlay(entry: unknown): entry is Record<string, unknown> {
  return (
    isPlainObject(entry) &&
    !Object.hasOwn(entry, CLAUDE_MARKETPLACE_MARKER_KEY) &&
    !isFullDefinition(entry)
  );
}

/**
 * The override an entry's marker keeps, when it is still an override. A
 * written-back override is therefore always a partial entry, never a full
 * definition or a marked entry (AFILE-05).
 */
function restorableOverride(entry: unknown): Readonly<Record<string, unknown>> | undefined {
  const kept = keptOverrideOf(entry);
  return isOverlay(kept) ? kept : undefined;
}

function emptyConfig(serverKey: McpServerKey, hadComments: boolean): McpConfigDoc {
  return { doc: {}, serverKey, serverMaps: new Map(), hadComments };
}

async function readOptionalText(filePath: string): Promise<string | undefined> {
  try {
    return await readFile(filePath, "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return undefined;
    }

    throw err;
  }
}

function parseJsonc(filePath: string, stripped: string): unknown {
  try {
    return JSON.parse(stripped) as unknown;
  } catch {
    // AFILE-02: the parser message can quote file content, so it is dropped.
    throw new McpConfigFileError(filePath, "invalid-jsonc");
  }
}

function collectServerMaps(
  filePath: string,
  doc: Readonly<Record<string, unknown>>,
  serverKeys: readonly McpServerKey[],
): Map<McpServerKey, Readonly<Record<string, unknown>>> {
  const serverMaps = new Map<McpServerKey, Readonly<Record<string, unknown>>>();
  for (const key of serverKeys) {
    if (!Object.hasOwn(doc, key)) {
      continue;
    }

    const servers = doc[key];
    if (!isPlainObject(servers)) {
      throw new McpConfigFileError(filePath, `${key}-not-object`);
    }

    serverMaps.set(key, servers);
  }

  return serverMaps;
}

/**
 * Reads an MCP config file with pi-mcp-adapter's grammar (AFILE-02). A missing
 * file, or one that is blank after comments are stripped, reads as the empty
 * document. Throws `McpConfigFileError` for invalid JSONC, a non-object top
 * level, or a present server key whose value is not an object. Other read
 * errors propagate unchanged.
 */
export async function readMcpConfigDoc(
  filePath: string,
  serverKeys: readonly [McpServerKey, ...McpServerKey[]],
): Promise<McpConfigDoc> {
  const text = await readOptionalText(filePath);
  if (text === undefined) {
    return emptyConfig(serverKeys[0], false);
  }

  const body = text.codePointAt(0) === 0xfeff ? text.slice(1) : text;
  const hadComments = stripJsonComments(body) !== body;
  const stripped = stripJsonComments(body, { trailingCommas: true });
  if (stripped.trim() === "") {
    return emptyConfig(serverKeys[0], hadComments);
  }

  const parsed = parseJsonc(filePath, stripped);
  if (!isPlainObject(parsed)) {
    throw new McpConfigFileError(filePath, "top-level-not-object");
  }

  const serverMaps = collectServerMaps(filePath, parsed, serverKeys);
  const serverKey = serverKeys.find((key) => parsed[key] !== undefined) ?? serverKeys[0];
  return { doc: parsed, serverKey, serverMaps, hadComments };
}

function selectedKeyFirst(config: McpConfigDoc): Array<Readonly<Record<string, unknown>>> {
  const others = [...config.serverMaps]
    .filter(([key]) => key !== config.serverKey)
    .map(([, servers]) => servers);
  const selected = config.serverMaps.get(config.serverKey);
  return selected === undefined ? others : [selected, ...others];
}

/** The plugin's marked entries across every server map; the selected key wins a name clash. */
function ownedServers(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
): Record<string, unknown> {
  const ours: Record<string, unknown> = {};
  for (const servers of selectedKeyFirst(config)) {
    for (const [name, entry] of Object.entries(servers)) {
      if (isOwnedBy(entry, pluginName, marketplaceName) && !Object.hasOwn(ours, name)) {
        safeSet(ours, name, entry);
      }
    }
  }

  return ours;
}

/**
 * Refuses a file in which an entry of the `(pluginName, marketplaceName)`
 * pair holds a marker member of another shape than this extension writes, as
 * an unreadable file is refused (AFILE-02): corrupt data stops the command and
 * the file keeps its bytes. Another plugin's entries do not refuse it.
 */
export function assertOwnedMarkersReadable(
  config: McpConfigDoc,
  filePath: string,
  pluginName: string,
  marketplaceName: string,
): void {
  for (const servers of config.serverMaps.values()) {
    for (const [server, entry] of Object.entries(servers)) {
      const member = isOwnedBy(entry, pluginName, marketplaceName)
        ? malformedMarkerMember(entry)
        : undefined;
      if (member !== undefined) {
        throw new McpConfigFileError(filePath, "marker-not-valid", { server, member });
      }
    }
  }
}

/** The restorable override of each of the plugin's entries under the selected key. */
function keptOverridesOf(
  selected: Readonly<Record<string, unknown>>,
  pluginName: string,
  marketplaceName: string,
): Record<string, unknown> {
  const keptOverrides: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(selected)) {
    const override = isOwnedBy(entry, pluginName, marketplaceName)
      ? restorableOverride(entry)
      : undefined;
    if (override !== undefined) {
      safeSet(keptOverrides, name, override);
    }
  }

  return keptOverrides;
}

/**
 * Splits a config's servers by the `(plugin, marketplace)` marker (MC-5).
 * Every copy goes through `safeSet`, so a server named `__proto__` stays an
 * own entry (WR-01).
 */
export function partitionServers(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
): McpServerPartition {
  const overlays: Record<string, unknown> = {};
  const theirs: Record<string, unknown> = {};
  const selected = config.serverMaps.get(config.serverKey) ?? {};
  for (const [name, entry] of Object.entries(selected)) {
    if (!isOwnedBy(entry, pluginName, marketplaceName)) {
      safeSet(isOverlay(entry) ? overlays : theirs, name, entry);
    }
  }

  return {
    ours: ownedServers(config, pluginName, marketplaceName),
    overlays,
    theirs,
    keptOverrides: keptOverridesOf(selected, pluginName, marketplaceName),
  };
}

/**
 * AFILE-01 / AFILE-06: the server names of the plugin's own entries whose
 * kept override an unstage writes back, which is what
 * `withPluginServersKeepingChoices(config, pluginName, marketplaceName, {})`
 * does. The selected key comes first, each map in file order, and a name
 * appears once.
 * The same `writtenBackOverride` test decides both, so a kept override that
 * the entry's carried fields empty is neither written back nor named.
 */
export function restoredOverrideNames(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
): readonly string[] {
  const names = new Set<string>();
  for (const servers of selectedKeyFirst(config)) {
    for (const [name, entry] of Object.entries(servers)) {
      if (
        isOwnedBy(entry, pluginName, marketplaceName) &&
        writtenBackOverride(entry) !== undefined
      ) {
        names.add(name);
      }
    }
  }

  return Object.freeze([...names]);
}

/**
 * AFILE-06: the override an owned entry writes back when it leaves the file,
 * or none when its marker keeps none. An override the user's later
 * `/mcp-adapter enable` or `disable` emptied is none too, as pi-mcp-adapter's
 * own writer deletes an entry it empties; a kept `{}` stub comes back as `{}`.
 */
function writtenBackOverride(entry: unknown): Record<string, unknown> | undefined {
  const kept = restorableOverride(entry);
  if (kept === undefined) {
    return undefined;
  }

  const restored = restoredOverride(kept, entry);
  const emptied = Object.keys(restored).length === 0 && Object.keys(kept).length > 0;
  return emptied ? undefined : restored;
}

/**
 * What one existing entry leaves in its place: itself, the override its
 * marker keeps with its own carried fields taking the entry's values
 * (AFILE-06), or nothing, which includes a kept override those values empty.
 * A name in `replaced` is restaged in this map, so the new entry carries the
 * plugin's kept override and absorbs an overlay.
 */
function survivingEntry(
  name: string,
  entry: unknown,
  owner: { readonly pluginName: string; readonly marketplaceName: string },
  replaced: Readonly<Record<string, unknown>>,
): unknown {
  const restaged = Object.hasOwn(replaced, name);
  if (isOwnedBy(entry, owner.pluginName, owner.marketplaceName)) {
    return restaged ? undefined : writtenBackOverride(entry);
  }

  return restaged && isOverlay(entry) ? undefined : entry;
}

/**
 * Keeps the entries the plugin does not own, in order. The plugin's entry
 * under a name not in `replaced` is written back in place as the override
 * its marker keeps, or dropped when it keeps none (AFILE-01, AFILE-06). An
 * overlay under a name in `replaced` is dropped, so the staged entry takes
 * its place.
 */
function keptServers(
  servers: Readonly<Record<string, unknown>>,
  pluginName: string,
  marketplaceName: string,
  replaced: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const kept: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(servers)) {
    const surviving = survivingEntry(name, entry, { pluginName, marketplaceName }, replaced);
    if (surviving !== undefined) {
      safeSet(kept, name, surviving);
    }
  }

  return kept;
}

/**
 * Composes the next document: the plugin's marked entries leave every server
 * map, and `entries` follow the kept entries of the selected key, in their
 * own order. A marked entry whose name is not restaged in its map writes back
 * the override its marker keeps, with its own carried fields taking the
 * entry's values, in the entry's position; one that keeps none, or whose
 * kept override those values empty, is removed (AFILE-01, AFILE-06). An
 * overlay under the selected key that shares a name with an entry is dropped,
 * so the entry replaces it and keeps it in its marker (AFILE-05, AFILE-06).
 * Every existing top-level key keeps its position. The selected key is added
 * only when it is absent and `entries` is non-empty, so no empty server map
 * is introduced (AFILE-01, AFILE-03).
 */
function withPluginServers(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
  entries: Readonly<Record<string, unknown>>,
): RawMcpDoc {
  const next: Record<string, unknown> = { ...config.doc };
  let selected: Record<string, unknown> | undefined;
  for (const [key, servers] of config.serverMaps) {
    const isSelected = key === config.serverKey;
    const kept = keptServers(servers, pluginName, marketplaceName, isSelected ? entries : {});
    next[key] = kept;
    if (isSelected) {
      selected = kept;
    }
  }

  if (selected === undefined && Object.keys(entries).length === 0) {
    return next;
  }

  const target = selected ?? {};
  for (const [name, entry] of Object.entries(entries)) {
    safeSet(target, name, entry);
  }

  next[config.serverKey] = target;
  return next;
}

const SERVER_CHOICES_KEY = "serverChoices";

/** A well-formed store entry: the owning plugin, its marketplace and its fields (D-08-02). */
interface StoredChoice {
  readonly plugin: string;
  readonly marketplace: string;
  readonly fields: Readonly<Record<string, unknown>>;
}

/** The choice store's member and its `serverChoices` map; each is `{}` when absent. */
interface ChoiceStore {
  readonly member: Readonly<Record<string, unknown>>;
  readonly choices: Readonly<Record<string, unknown>>;
}

/**
 * D-08-02: the document's choice store, or none when the member or its
 * `serverChoices` value is present but not a plain object. Such a store is
 * left as it is.
 */
function readChoiceStore(doc: RawMcpDoc): ChoiceStore | undefined {
  const member = Object.hasOwn(doc, CLAUDE_MARKETPLACE_MARKER_KEY)
    ? doc[CLAUDE_MARKETPLACE_MARKER_KEY]
    : {};
  if (!isPlainObject(member)) {
    return undefined;
  }

  const choices = Object.hasOwn(member, SERVER_CHOICES_KEY) ? member[SERVER_CHOICES_KEY] : {};
  return isPlainObject(choices) ? { member, choices } : undefined;
}

function storedChoiceOf(
  choices: Readonly<Record<string, unknown>>,
  name: string,
): StoredChoice | undefined {
  const value = ownValue(choices, name);
  if (!isPlainObject(value)) {
    return undefined;
  }

  const plugin = ownValue(value, "plugin");
  const marketplace = ownValue(value, "marketplace");
  const fields = ownValue(value, "fields");
  return typeof plugin === "string" && typeof marketplace === "string" && isPlainObject(fields)
    ? { plugin, marketplace, fields }
    : undefined;
}

/** The store entry under `name` when the `(pluginName, marketplaceName)` pair recorded it. */
function ownedChoiceOf(
  choices: Readonly<Record<string, unknown>>,
  name: string,
  pluginName: string,
  marketplaceName: string,
): StoredChoice | undefined {
  const choice = storedChoiceOf(choices, name);
  return choice?.plugin === pluginName && choice.marketplace === marketplaceName
    ? choice
    : undefined;
}

/**
 * D-08-02: for each key, the fields of the choice the store records for the
 * `(pluginName, marketplaceName)` pair under that key. A store entry another
 * plugin recorded, or a same-named plugin of another marketplace, is not
 * returned, so a choice such as `approveTools` never reaches a server of
 * another plugin under a colliding key.
 */
export function storedChoicesFor(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
  keys: readonly string[],
): Record<string, Readonly<Record<string, unknown>>> {
  const stored: Record<string, Readonly<Record<string, unknown>>> = {};
  const store = readChoiceStore(config.doc);
  if (store === undefined) {
    return stored;
  }

  for (const key of keys) {
    const choice = ownedChoiceOf(store.choices, key, pluginName, marketplaceName);
    if (choice !== undefined) {
      safeSet(stored, key, choice.fields);
    }
  }

  return stored;
}

/**
 * D-08-02: the user's carried fields a leaving entry stores, minus the fields
 * of the override it writes back, which keep their values there (AFILE-06).
 * A `caFile` is bound to the origin of the entry's url (D-PG9-14), and the
 * store records no url, so it stores no `caFile`.
 */
function leavingChoice(entry: unknown): Record<string, unknown> {
  const writtenBack = writtenBackOverride(entry) ?? {};
  const choice: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(userCarriedFields(entry))) {
    if (field !== "caFile" && !Object.hasOwn(writtenBack, field)) {
      choice[field] = value;
    }
  }

  return choice;
}

/**
 * D-08-02: the choice each of the plugin's entries that leaves the file
 * stores, keyed by server name. The selected key comes first and a name's
 * first entry wins, as in `ownedServers`. A name in `entries` is restaged, so
 * its entry carries its choices itself.
 */
function capturedChoices(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
  entries: Readonly<Record<string, unknown>>,
): Record<string, StoredChoice> {
  const captured: Record<string, StoredChoice> = {};
  for (const [name, entry] of Object.entries(ownedServers(config, pluginName, marketplaceName))) {
    const fields = Object.hasOwn(entries, name) ? {} : leavingChoice(entry);
    if (Object.keys(fields).length > 0) {
      safeSet(captured, name, { plugin: pluginName, marketplace: marketplaceName, fields });
    }
  }

  return captured;
}

/**
 * D-PG9-14: the names of the plugin's entries that leave the file with a user
 * `caFile` nothing keeps: the store keeps none (`leavingChoice`), and the
 * override the entry writes back holds none. A name in `entries` is restaged.
 */
export function leavingCaFileServers(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
  entries: Readonly<Record<string, unknown>>,
): readonly string[] {
  return Object.freeze(
    Object.entries(ownedServers(config, pluginName, marketplaceName))
      .filter(
        ([name, entry]) =>
          !Object.hasOwn(entries, name) &&
          Object.hasOwn(userCarriedFields(entry), "caFile") &&
          !Object.hasOwn(writtenBackOverride(entry) ?? {}, "caFile"),
      )
      .map(([name]) => name),
  );
}

/**
 * A copy of `record` with `key` set to `value` in its position, appended when
 * absent, or removed when `value` is undefined.
 */
function withMember(
  record: Readonly<Record<string, unknown>>,
  key: string,
  value: unknown,
): Record<string, unknown> {
  const members: Array<[string, unknown]> = Object.entries(record).map(([name, member]) => [
    name,
    name === key ? value : member,
  ]);
  if (!Object.hasOwn(record, key)) {
    members.push([key, value]);
  }

  const next: Record<string, unknown> = {};
  for (const [name, member] of members) {
    if (member !== undefined) {
      safeSet(next, name, member);
    }
  }

  return next;
}

/** D-PO5-03: what taking the entries of servers in memory out of a document gives. */
export interface MemoryServerMove {
  /** The document without the plugin's entries under the keys. */
  readonly config: McpConfigDoc;
  /**
   * The names of the user's fields that nothing keeps, by server key: the
   * `caFile`, then the fields of the kept override that did not apply, then the
   * carried fields that the store of choices could not take. An entry that loses
   * nothing has no key here.
   */
  readonly dropped: ReadonlyMap<string, readonly string[]>;
}

/**
 * D-PO5-03: whether `entry` only turns a server off: it has no marker, defines no
 * server, and holds `disabled: true`. `/mcp-adapter disable` writes such an entry
 * for a server that runs from memory, and `/mcp-adapter enable` takes it out.
 */
export function isOffSwitch(entry: unknown): boolean {
  return isOverlay(entry) && isPlainObject(entry) && entry.disabled === true;
}

/**
 * D-PO5-03: whether `entry` only turns a server on: it has no marker, defines no
 * server, and holds `disabled: false`. `/mcp-adapter enable` writes such an entry
 * into the project's file for a server that the user's file turns off.
 */
export function isOnSwitch(entry: unknown): boolean {
  return isOverlay(entry) && isPlainObject(entry) && entry.disabled === false;
}

/** The server map without the entries of the plugin under `keys`. */
function withoutOwnedServers(
  servers: Readonly<Record<string, unknown>>,
  owner: { readonly pluginName: string; readonly marketplaceName: string },
  keys: ReadonlySet<string>,
): Record<string, unknown> {
  const kept: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(servers)) {
    if (!keys.has(name) || !isOwnedBy(entry, owner.pluginName, owner.marketplaceName)) {
      safeSet(kept, name, entry);
    }
  }

  return kept;
}

/** One server that is to run from memory, as its document has it now. */
interface MemoryServerState {
  /** The plugin's own entry, or `undefined`. */
  readonly leaving: unknown;
  /** Another entry under the server's key, or `undefined`. */
  readonly occupant: unknown;
  /** The fields that the store holds for the server, or `undefined`. */
  readonly older: Readonly<Record<string, unknown>> | undefined;
}

/** Where the user's choices for one server go when it runs from memory. */
interface MemoryChoice {
  /** Whether the user turned the server off, and the file can say so. */
  readonly isOff: boolean;
  /** The fields for the store of choices. */
  readonly kept: Readonly<Record<string, unknown>>;
  /** The names of the fields that have no place. */
  readonly lost: readonly string[];
}

/**
 * Splits the choices for one server into the off state and the fields for the
 * store. The choice of the entry comes before the older one of the store. An
 * entry of the user that does more than turn the server off leaves no place for
 * the off state, so the store keeps it then.
 */
function memoryChoiceOf(
  { leaving, occupant, older = {} }: MemoryServerState,
  hasStore: boolean,
): MemoryChoice {
  const carried = userCarriedFields(leaving);
  const fields = Object.entries(carried).filter(([field]) => field !== "caFile");
  const chosen = Object.fromEntries(fields.length > 0 ? fields : Object.entries(older));
  const isOff = chosen.disabled === true && (occupant === undefined || isOffSwitch(occupant));
  const kept = Object.fromEntries(
    Object.entries(chosen).filter(([field]) => !isOff || field !== "disabled"),
  );
  return {
    isOff,
    kept,
    lost: [
      ...(Object.hasOwn(carried, "caFile") ? ["caFile"] : []),
      ...inactiveOverrideFields(keptOverrideOf(leaving) ?? {}, pluginSetFieldsOf(leaving)),
      ...(hasStore ? [] : Object.keys(kept)),
    ],
  };
}

/**
 * D-PO5-03: takes the entries that the `(pluginName, marketplaceName)` pair
 * owns under `keys` out of every server map, for servers that pi-mcp-adapter
 * runs from its memory. An entry of any form under the key would stop the
 * registration there, so no kept override is written back. A server that the
 * user turned off is to stay off, so `{ "disabled": true }` without a marker
 * takes the place of its entry, under the selected key. It is what
 * `/mcp-adapter disable` writes for a server in memory, so
 * `/mcp-adapter enable` works too, which sees no choice of the store. An entry
 * of the user under the key stays as it is. The user's other carried fields go
 * into the choice store, and the registration reads them from it. A choice that the store holds already stays when the entry
 * has none, but its `disabled: true` moves into the file as well. The user's
 * `caFile` and the fields of an override that never applied have no place in a
 * registration (D-PG9-14), and a store that is no plain object takes no field,
 * so `dropped` names these. Any other entry stays, and a document that needs no
 * change comes back as it is.
 */
export function withoutMemoryServers(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
  keys: ReadonlySet<string>,
): MemoryServerMove {
  const owner = { pluginName, marketplaceName };
  const leaving = ownedServers(config, pluginName, marketplaceName);
  const store = readChoiceStore(config.doc);
  const serverMaps = new Map(
    [...config.serverMaps].map(
      ([key, servers]) => [key, withoutOwnedServers(servers, owner, keys)] as const,
    ),
  );
  const selected = { ...serverMaps.get(config.serverKey) };
  const captured: Record<string, StoredChoice> = {};
  const consumed: string[] = [];
  const dropped = new Map<string, readonly string[]>();
  let isChanged = [...keys].some((key) => Object.hasOwn(leaving, key));
  for (const name of keys) {
    const older = ownedChoiceOf(store?.choices ?? {}, name, pluginName, marketplaceName)?.fields;
    const occupant = ownValue(selected, name);
    const { isOff, kept, lost } = memoryChoiceOf(
      { leaving: ownValue(leaving, name), occupant, older },
      store !== undefined,
    );
    if (lost.length > 0) {
      dropped.set(name, lost);
    }

    if (isOff) {
      safeSet(selected, name, occupant ?? { disabled: true });
      isChanged = true;
    }

    if (Object.keys(kept).length > 0) {
      safeSet(captured, name, { plugin: pluginName, marketplace: marketplaceName, fields: kept });
    } else if (older !== undefined) {
      consumed.push(name);
    }
  }

  if (!isChanged) {
    return { config, dropped };
  }

  serverMaps.set(config.serverKey, selected);
  const doc = withChoices(
    { ...config.doc, ...Object.fromEntries(serverMaps) },
    store,
    captured,
    consumed,
  );
  return { config: { ...config, doc, serverMaps }, dropped };
}

/** The store's next `serverChoices` map: captures replace or append, consumed names leave. */
function nextChoices(
  choices: Readonly<Record<string, unknown>>,
  captured: Readonly<Record<string, StoredChoice>>,
  consumed: readonly string[],
): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  for (const [name, choice] of Object.entries(choices)) {
    if (!consumed.includes(name)) {
      safeSet(next, name, ownValue(captured, name) ?? choice);
    }
  }

  for (const [name, choice] of Object.entries(captured)) {
    if (!Object.hasOwn(next, name)) {
      safeSet(next, name, choice);
    }
  }

  return next;
}

/**
 * D-08-02: `next` with the choice store `store` updated: `captured` replaces or
 * adds choices, and the names in `consumed` leave. It is `next` when nothing
 * changes, and when there is no store to write to.
 */
function withChoices(
  next: RawMcpDoc,
  store: ChoiceStore | undefined,
  captured: Readonly<Record<string, StoredChoice>>,
  consumed: readonly string[],
): RawMcpDoc {
  if (store === undefined || (Object.keys(captured).length === 0 && consumed.length === 0)) {
    return next;
  }

  const choices = nextChoices(store.choices, captured, consumed);
  const member = withMember(
    store.member,
    SERVER_CHOICES_KEY,
    Object.keys(choices).length > 0 ? choices : undefined,
  );
  return withMember(
    next,
    CLAUDE_MARKETPLACE_MARKER_KEY,
    Object.keys(member).length > 0 ? member : undefined,
  );
}

/**
 * D-08-02: `withPluginServers`, with the adapter file's choice store updated
 * in the same document, so the one atomic write that removes or writes an
 * entry also moves its choices (NFR-1). Each of the plugin's entries that
 * leaves stores its user carried fields outside the override it writes back,
 * as `{ plugin, marketplace, fields }` under its name, replacing any store
 * entry there. Each name in `entries` consumes the store entry the
 * `(pluginName, marketplaceName)` pair recorded under it; another plugin's
 * store entry, or one without a marketplace, stays. A document with nothing
 * captured or consumed keeps its member as it is. The member is added last only when a
 * choice is captured, `serverChoices` leaves when it empties, and the member
 * leaves when it then holds nothing. A member or `serverChoices` value that is
 * not a plain object is kept as it is and nothing is captured.
 */
export function withPluginServersKeepingChoices(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
  entries: Readonly<Record<string, unknown>>,
): RawMcpDoc {
  const next = withPluginServers(config, pluginName, marketplaceName, entries);
  const store = readChoiceStore(config.doc);
  if (store === undefined) {
    return next;
  }

  const captured = capturedChoices(config, pluginName, marketplaceName, entries);
  const consumed = Object.keys(entries).filter(
    (name) => ownedChoiceOf(store.choices, name, pluginName, marketplaceName) !== undefined,
  );
  return withChoices(next, store, captured, consumed);
}

/** The key changes of one plugin in its own adapter file (D-CPL5-03). */
export interface MovedServers {
  readonly pluginName: string;
  readonly marketplaceName: string;
  readonly moves: ReadonlyMap<string, string>;
  readonly definedElsewhere: (key: string) => boolean;
}

// Keep a carried caFile bound to its old origin until the stage checks
// the new URL. A destination stub alone would lose that origin (D-PG9-14).
function joinedEntry(
  entry: Record<string, unknown>,
  target: Record<string, unknown>,
  moved: MovedServers,
): Record<string, unknown> {
  const fields = isOverlay(entry) ? entry : userCarriedFields(entry);
  const joined = { ...fields, ...target };
  if (
    isFullDefinition(entry) &&
    Object.hasOwn(fields, "caFile") &&
    !Object.hasOwn(target, "caFile")
  ) {
    joined.url = entry.url;
    if (isOverlay(target)) {
      joined[CLAUDE_MARKETPLACE_MARKER_KEY] = buildMarker(moved.pluginName, moved.marketplaceName, {
        keptOverride: target,
      });
    }
  }

  return joined;
}

function movedEntries(
  servers: Readonly<Record<string, unknown>>,
  moved: MovedServers,
): Readonly<Record<string, unknown>> {
  const { pluginName, marketplaceName, moves, definedElsewhere } = moved;
  const pending = new Map<string, Record<string, unknown>>();
  const next = { ...servers };
  // Remove all sources before filling destinations. One server's old key
  // can be another server's new key.
  for (const [from, to] of moves) {
    const entry = ownValue(servers, from);
    const target = ownValue(servers, to);
    if (
      !isPlainObject(entry) ||
      !(
        isOwnedBy(entry, pluginName, marketplaceName) ||
        (isOverlay(entry) && !definedElsewhere(from))
      )
    ) {
      continue;
    }

    if (
      target !== undefined &&
      !isOverlay(target) &&
      !isOwnedBy(target, pluginName, marketplaceName)
    ) {
      continue;
    }

    pending.set(to, entry);
    Reflect.deleteProperty(next, from);
  }

  for (const [to, entry] of pending) {
    const target = ownValue(next, to);
    safeSet(next, to, isPlainObject(target) ? joinedEntry(entry, target, moved) : entry);
  }

  return pending.size === 0 ? servers : next;
}

function movedChoices(
  doc: RawMcpDoc,
  { pluginName, marketplaceName, moves }: MovedServers,
): RawMcpDoc {
  const store = readChoiceStore(doc);
  if (store === undefined) {
    return doc;
  }

  const pending = new Map<string, StoredChoice>();
  const next = { ...store.choices };
  for (const [from, to] of moves) {
    const choice = ownedChoiceOf(store.choices, from, pluginName, marketplaceName);
    if (choice !== undefined) {
      pending.set(to, choice);
      Reflect.deleteProperty(next, from);
    }
  }

  if (pending.size === 0) {
    return doc;
  }

  for (const [to, choice] of pending) {
    if (ownedChoiceOf(next, to, pluginName, marketplaceName) === undefined) {
      safeSet(next, to, choice);
    }
  }

  return withMember(
    doc,
    CLAUDE_MARKETPLACE_MARKER_KEY,
    withMember(store.member, SERVER_CHOICES_KEY, next),
  );
}

/** Move the user's choices before the stage merges fields and checks origins. */
export function withMovedServerKeys(config: McpConfigDoc, moved: MovedServers): McpConfigDoc {
  if (moved.moves.size === 0) {
    return config;
  }

  let doc = movedChoices(config.doc, moved);
  const serverMaps = new Map(config.serverMaps);
  for (const [key, servers] of config.serverMaps) {
    const next = movedEntries(servers, moved);
    if (next !== servers) {
      serverMaps.set(key, next);
      doc = withMember(doc, key, next);
    }
  }

  return doc === config.doc ? config : { ...config, doc, serverMaps };
}
