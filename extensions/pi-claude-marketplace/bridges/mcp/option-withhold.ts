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
// The sync judges the servers of the owner's install record with the rule of
// the stage. When the record's servers cannot be read (UF-1, NFR-10), or the
// record does not name the entry's server, the text of the entry decides: an
// entry that names an option is held back while an option of the plugin has no
// usable value, or while the entry names an option that has none.
//
// An entry that its owner disables itself keeps its form, so an entry with no
// `withheld` member always shows the user's own choice. An entry whose owner
// has no record in this scope keeps what it holds: with no record no variable
// is set, so a held-back entry stays held back. A file that cannot be read or
// does not parse, and an entry whose marker holds a member of another shape
// than this extension writes, are left unchanged, as the commands refuse them
// (AFILE-02). The sync adds no entry, and it writes nothing when no entry
// changes, so it is idempotent (NFR-3).

import { mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { generatedMcpServerKey } from "../../domain/name.ts";
import { declaredOptions, OWNED_VARIABLE_PREFIX } from "../../domain/user-config.ts";
import { atomicWriteJson } from "../../shared/atomic-json.ts";

import { ADAPTER_SERVER_KEYS, readMcpConfigDoc, type McpConfigDoc } from "./adapter-doc.ts";
import { ownedOptionVariables, withAdapterOptionValues } from "./adapter-escape.ts";
import {
  CLAUDE_MARKETPLACE_MARKER_KEY,
  isPlainObject,
  malformedMarkerMember,
  markerObjectOf,
  withheldOf,
  type MarkerObject,
  type McpMarkerOwner,
} from "./marker.ts";
import { safeSet } from "./safe-set.ts";

import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { RecordedMcpServers } from "../../domain/mcp-implementation.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";

/** What an entry's owner declares, from its install record and the saved option values. */
export interface OwnerServerFacts {
  readonly servers: RecordedMcpServers;
  /** The options as resolved; the sync fills the variable names inside their values. */
  readonly options: ResolvedOptions;
}

/** One scope's `mcp-adapter.json`, and the facts that decide the state of its entries. */
export interface OptionWithholdInput {
  readonly scope: Scope;
  readonly filePath: string;
  /** The environment that fills the variable names inside an option value. */
  readonly env: ClaudeEnv;
  /** The facts of an entry's owner, or `undefined` for an owner with no record. */
  readonly factsOf: (owner: McpMarkerOwner) => OwnerServerFacts | undefined;
  /**
   * Leaves a file that holds comments as it is, for a caller that has no
   * notice to report the dropped comments with (AFILE-04).
   */
  readonly keepCommentedFile?: boolean;
}

// An option reference is always written as `${PI_CLAUDE_MARKETPLACE_OPTION_<hex>}`
// or with a `:-` default, and literal text never holds `${` unbroken
// (`adapter-escape.ts`), so the text search finds exactly the option references.
const OPTION_REFERENCE = new RegExp(String.raw`\$\{(${OWNED_VARIABLE_PREFIX}\w+)`, "g");

/** The option variables that the fields of `entry` name. */
function namedOptionVariables(entry: Readonly<Record<string, unknown>>): string[] {
  const fields = Object.entries(entry).filter(([field]) => field !== CLAUDE_MARKETPLACE_MARKER_KEY);
  const text = JSON.stringify(Object.fromEntries(fields));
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
  const kept = Object.fromEntries(
    Object.entries(marker).filter(([member]) => member !== "withheld"),
  );
  const disabled = Object.hasOwn(withheld, "disabled") ? { value: withheld.disabled } : undefined;
  return rebuilt(entry, disabled, kept);
}

/** Whether the text of an entry shows that it cannot run with `options`. */
function namesUnusableOption(
  entry: Readonly<Record<string, unknown>>,
  options: ResolvedOptions,
  owner: McpMarkerOwner,
  scope: Scope,
): boolean {
  const named = namedOptionVariables(entry);
  const usable = new Set(
    [...ownedOptionVariables({ scope, ...owner }, options.mcpValues).values()].map(
      ({ name }) => name,
    ),
  );
  const lacksValue =
    options.unreadable === true ||
    options.refused !== undefined ||
    options.unsetRequired.length > 0;
  return named.length > 0 && (lacksValue || named.some((name) => !usable.has(name)));
}

/** Whether the entry `key` of the plugin `owner` is held back, by the facts of its record. */
function isHeldBack(
  key: string,
  entry: Readonly<Record<string, unknown>>,
  owner: McpMarkerOwner,
  facts: OwnerServerFacts,
  input: OptionWithholdInput,
): boolean {
  const options = withAdapterOptionValues(facts.options, input.env);
  const declared =
    facts.servers.kind === "recorded"
      ? facts.servers.servers.find(({ name }) => generatedMcpServerKey(owner.plugin, name) === key)
      : undefined;
  return declared === undefined
    ? namesUnusableOption(entry, options, owner, input.scope)
    : mcpOptionBlock(declared.config, declaredOptions(options)) !== undefined;
}

/** The entry the sync leaves in place of `entry`; `entry` itself when nothing changes. */
function nextEntry(key: string, entry: unknown, input: OptionWithholdInput): unknown {
  const marker = markerObjectOf(entry);
  if (!isPlainObject(entry) || marker === undefined) {
    return entry;
  }

  const owner = { plugin: marker.plugin, marketplace: marker.marketplace };
  const facts = input.factsOf(owner);
  return facts === undefined
    ? entry
    : withHeldBackState(entry, isHeldBack(key, entry, owner, facts, input));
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
 * D-PO1-05: holds back and releases the entries of `input.filePath` as the
 * module header describes, and writes the file only when an entry changed.
 * Returns a `comments-dropped` notice when the rewritten bytes held comments
 * (AFILE-04), or leaves a commented file unwritten under `keepCommentedFile`.
 * A missing file, or one that cannot be read or does not parse, gives none.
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

  if (config.hadComments && input.keepCommentedFile === true) {
    return [];
  }

  const doc: Record<string, unknown> = { ...config.doc };
  for (const [key, servers] of config.serverMaps) {
    doc[key] = nextServers(servers, input);
  }

  if (JSON.stringify(doc) === JSON.stringify(config.doc)) {
    return [];
  }

  await atomicWriteJson(input.filePath, doc);
  return config.hadComments
    ? [{ kind: "comments-dropped", scope: input.scope, file: "mcp-adapter.json" }]
    : [];
}
