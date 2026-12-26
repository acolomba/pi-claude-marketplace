// bridges/mcp/marker.ts
//
// `_piClaudeMarketplace` marker shape and ownership predicate. Per MC-5
// the marker is per-server (not per-doc) -- every `mcp-adapter.json` entry the
// bridge writes carries a `_piClaudeMarketplace: { plugin, marketplace }`
// subobject. `unstage` and the `prepare` partition step read the marker
// to identify which entries belong to a given (marketplace, plugin) tuple.
// The marker may also carry `pluginSetFields`, the names of the carried fields
// the plugin's entry sets (ANAME-07), `defaultFields`: the default values this
// extension wrote (D-PG1-13), each a number, a string, or a boolean
// (D-PG9-03), `keptOverride`: the user override the entry replaced, which
// an unstage writes back (AFILE-06, AFILE-01), `authLeftOut`: this extension,
// and not the user, left the entry's `auth` out (D-PO1-06), and `withheld`:
// the user's own `disabled` field, if any, of an entry that this extension
// holds back, because a plugin option keeps its server from running
// (D-PG10-25, D-PO1-05).
//
// The marker key string is USER CONTRACT -- it must stay byte-stable so
// existing `mcp-adapter.json` documents, and the marked entries earlier
// releases left in `mcp.json`, which only `reset` reads (RST-05), remain
// readable.

import type { AdapterEntryDefaultValue } from "../../domain/mcp-server-features.ts";

/** Per MC-5 user contract -- DO NOT EDIT key. */
export const CLAUDE_MARKETPLACE_MARKER_KEY = "_piClaudeMarketplace";

/** The marker subobject's shape. */
export interface ClaudeMarketplaceMarker {
  readonly plugin: string;
  readonly marketplace: string;
  /**
   * The names of the carried fields the plugin's entry sets, never their
   * values (ANAME-07). Carry-forward skips them, and write-back restores the
   * kept override's own value for each of them (AFILE-06).
   */
  readonly pluginSetFields?: readonly string[];
  /**
   * D-PG1-13: default values this extension wrote, so a restage can recompute
   * them. Each value is a JSON scalar (D-PG9-03).
   */
  readonly defaultFields?: Readonly<Record<string, AdapterEntryDefaultValue>>;
  /**
   * The marker-less override this entry replaced under the same server name,
   * kept verbatim (AFILE-06). pi-mcp-adapter never reads inside the marker, so
   * the kept fields are inert. An unstage writes it back marker-less, each of
   * its carried fields outside `pluginSetFields` taking the entry's current
   * value (AFILE-01, AFILE-06).
   */
  readonly keptOverride?: Readonly<Record<string, unknown>>;
  /**
   * D-PO1-06: this extension left the table's `auth` out, because an option
   * that a header names has no text. An entry without `auth` does not say who
   * left it out, and the user can remove the field too. So only an entry with
   * this member gets `auth` back when the option gets a text.
   */
  readonly authLeftOut?: true;
  /**
   * D-PG10-25 / D-PO1-05: present on an entry that this extension holds back,
   * for any reason that a plugin option gives: it has no value, its saved
   * value is refused or cannot be read, the plugin does not declare it, its
   * text would become a path under the user's home, or the options of the
   * install record do not parse. It holds the entry's own `disabled` field
   * from before, or nothing when the entry had none. So a load puts that field
   * back when the server can run, and a restage or an unstage reads the user's
   * choice from here, not from the `disabled` of the held-back entry.
   */
  readonly withheld?: Readonly<Record<string, unknown>>;
}

/** A plain object, not null and not an array: the shape every MCP config member must have. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((element: unknown) => typeof element === "string");
}

function isDefaultValue(value: unknown): value is AdapterEntryDefaultValue {
  return typeof value === "number" || typeof value === "string" || typeof value === "boolean";
}

function isDefaultRecord(
  value: unknown,
): value is Readonly<Record<string, AdapterEntryDefaultValue>> {
  return isPlainObject(value) && Object.values(value).every(isDefaultValue);
}

function isTrue(value: unknown): value is true {
  return value === true;
}

/**
 * Returns the parsed marker subobject if `value` is an object with a
 * well-formed `_piClaudeMarketplace: { plugin: string; marketplace: string }`
 * entry; otherwise null. Arrays, primitives, and partial shapes yield null; it
 * never throws. `pluginSetFields` is returned only when it is an
 * own array of strings, `defaultFields` only when it is an own plain object
 * whose every value is a number, a string, or a boolean (D-PG9-03),
 * `keptOverride` and `withheld` only when each is an own plain-object member,
 * and `authLeftOut` only when it is an own `true` (D-PO1-06); any other value
 * parses as a marker without that member, and `malformedMarkerMember`
 * names such a member.
 */
function readMarker(value: unknown): ClaudeMarketplaceMarker | null {
  const obj = markerObjectOf(value);
  if (obj === undefined) {
    return null;
  }

  const pluginSetFields = ownMember(obj, "pluginSetFields");
  const defaultFields = ownMember(obj, "defaultFields");
  const keptOverride = ownMember(obj, "keptOverride");
  const authLeftOut = ownMember(obj, "authLeftOut");
  const withheld = ownMember(obj, "withheld");
  return {
    plugin: obj.plugin,
    marketplace: obj.marketplace,
    ...(isStringArray(pluginSetFields) ? { pluginSetFields } : {}),
    ...(isDefaultRecord(defaultFields) ? { defaultFields } : {}),
    ...(isPlainObject(keptOverride) ? { keptOverride } : {}),
    ...(isTrue(authLeftOut) ? { authLeftOut } : {}),
    ...(isPlainObject(withheld) ? { withheld } : {}),
  };
}

/** A marker object that names a string plugin and marketplace. */
export interface MarkerObject extends Readonly<Record<string, unknown>> {
  readonly plugin: string;
  readonly marketplace: string;
}

function isMarkerObject(value: unknown): value is MarkerObject {
  return (
    isPlainObject(value) &&
    Object.hasOwn(value, "plugin") &&
    Object.hasOwn(value, "marketplace") &&
    typeof value.plugin === "string" &&
    typeof value.marketplace === "string"
  );
}

/** The marker object of `value`, when it names its owner, with every member it holds. */
export function markerObjectOf(value: unknown): MarkerObject | undefined {
  if (!isPlainObject(value) || !Object.hasOwn(value, CLAUDE_MARKETPLACE_MARKER_KEY)) {
    return undefined;
  }

  const obj = value[CLAUDE_MARKETPLACE_MARKER_KEY];
  return isMarkerObject(obj) ? obj : undefined;
}

function ownMember(obj: Readonly<Record<string, unknown>>, key: string): unknown {
  return Object.hasOwn(obj, key) ? obj[key] : undefined;
}

// The marker members past the owner, each with the shape this extension writes.
const MARKER_MEMBERS = [
  "pluginSetFields",
  "defaultFields",
  "keptOverride",
  "authLeftOut",
  "withheld",
] as const;
const MARKER_MEMBER_SHAPES: Readonly<
  Record<(typeof MARKER_MEMBERS)[number], (value: unknown) => boolean>
> = {
  pluginSetFields: isStringArray,
  defaultFields: isDefaultRecord,
  keptOverride: isPlainObject,
  authLeftOut: isTrue,
  withheld: isPlainObject,
};

/**
 * The first member of `value`'s marker, which names its owner, that holds a
 * `pluginSetFields`, `defaultFields`, `keptOverride`, `authLeftOut`, or
 * `withheld` of another shape than this extension writes, or none. Only a hand edit or corruption leaves one.
 * Reading past it would take the plugin's values or the recorded defaults for
 * the user's, or lose the user's override, for good, so a stage or an unstage
 * refuses the file instead.
 */
export function malformedMarkerMember(value: unknown): (typeof MARKER_MEMBERS)[number] | undefined {
  const obj = markerObjectOf(value);
  return obj === undefined
    ? undefined
    : MARKER_MEMBERS.find(
        (member) => Object.hasOwn(obj, member) && !MARKER_MEMBER_SHAPES[member](obj[member]),
      );
}

/**
 * Builds a marker subobject. The plan-side discipline of MC-5 is uniform
 * with state-record discipline -- callers are expected to have already
 * validated `plugin` and `marketplace` via `assertSafeName` upstream.
 * This helper does NOT re-validate; the bridge
 * stage path enters this function with names that have already passed
 * the resolver's name checks. `pluginSetFields` follows the identity only
 * when non-empty (ANAME-07). `defaultFields` follows it when non-empty
 * (D-PG1-13), then `keptOverride`, only when given (AFILE-06), and
 * `authLeftOut` goes last, only when true (D-PO1-06), so a restage of the same
 * entry writes the same bytes.
 */
export function buildMarker(
  plugin: string,
  marketplace: string,
  parts: {
    readonly pluginSetFields?: readonly string[];
    readonly defaultFields?: Readonly<Record<string, AdapterEntryDefaultValue>>;
    readonly keptOverride?: Readonly<Record<string, unknown>> | undefined;
    readonly authLeftOut?: boolean;
  } = {},
): ClaudeMarketplaceMarker {
  const { pluginSetFields = [], defaultFields = {}, keptOverride, authLeftOut = false } = parts;
  return {
    plugin,
    marketplace,
    ...(pluginSetFields.length > 0 ? { pluginSetFields } : {}),
    ...(Object.keys(defaultFields).length > 0 ? { defaultFields } : {}),
    ...(keptOverride === undefined ? {} : { keptOverride }),
    ...(authLeftOut ? { authLeftOut } : {}),
  };
}

/** The plugin and marketplace a marker names (MC-5). */
export interface McpMarkerOwner {
  readonly plugin: string;
  readonly marketplace: string;
}

/** The owner a well-formed marker names, or none (MC-5). */
export function markerOwnerOf(value: unknown): McpMarkerOwner | undefined {
  const marker = readMarker(value);
  return marker === null ? undefined : { plugin: marker.plugin, marketplace: marker.marketplace };
}

/** Whether `value`'s marker names exactly this plugin and marketplace. */
export function isOwnedBy(value: unknown, plugin: string, marketplace: string): boolean {
  const m = readMarker(value);
  return m !== null && m.plugin === plugin && m.marketplace === marketplace;
}

/** The user override an entry's marker keeps, if the marker is well formed (AFILE-06). */
export function keptOverrideOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return readMarker(value)?.keptOverride;
}

/** The carried fields an entry's marker lists as plugin-set, or none (ANAME-07). */
export function pluginSetFieldsOf(value: unknown): readonly string[] {
  return readMarker(value)?.pluginSetFields ?? [];
}

/** The default values an entry's marker records, or none (D-PG1-13). */
export function defaultFieldsOf(
  value: unknown,
): Readonly<Record<string, AdapterEntryDefaultValue>> {
  return readMarker(value)?.defaultFields ?? {};
}

/** D-PO1-06: whether an entry's marker says that this extension left its `auth` out. */
export function isAuthLeftOut(value: unknown): boolean {
  return readMarker(value)?.authLeftOut === true;
}

/**
 * D-PG10-25 / D-PO1-05: the user's own `disabled` field, if any, that the
 * marker of a held-back entry keeps, or undefined for an entry that this
 * extension does not hold back.
 */
export function withheldOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return readMarker(value)?.withheld;
}
