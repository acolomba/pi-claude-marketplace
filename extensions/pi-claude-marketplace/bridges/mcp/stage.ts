// bridges/mcp/stage.ts
//
// MC-6 prepare/commit/abort for the MCP bridge, plus replacement exports:
// replacePreparedMcp, rollbackMcpReplacement. The prepare phase reads the
// scope's `mcp-adapter.json` with pi-mcp-adapter's grammar and refuses a file
// it cannot read (AFILE-02). Each plugin server goes under the key Claude
// Code's tool names use, `generatedMcpServerKey(prefix, server)` (ANAME-01),
// while the record keeps the declared name. It partitions existing entries
// into ours-vs-theirs by `_piClaudeMarketplace` marker across both server
// keys, checks every new key against the full definitions in pi-mcp-adapter's
// nine config sources (AFILE-05, MC-4, RN-5), short-circuits AS-8 noops, hands
// the new entries and the entries they replace to adapter-entry.ts, which
// applies the AFILE-06 carry-forward and the MC-5 marker, and builds the next
// doc IN MEMORY only, writing under the key the adapter loads (AFILE-03).
// Commit is one `atomicWriteJson` of the adapter file, skipped when the file
// already holds those bytes -- no rename loop, no EXDEV risk. Abort is a
// synchronous no-op because prepare wrote nothing to disk.
//
// D-PO5-03: a server whose `command`, `args`, or `url` names a saved secret
// gets no entry, because an entry would show the secret. pi-mcp-adapter runs it
// from its memory, where `orchestrators/mcp/runtime-servers.ts` registers it.
// Such a server is checked, reported, and recorded as any other.
//
// RMV-03: a stage, its commit, its replace and its rollback never read or
// write the scope's `mcp.json`. A marked entry an earlier release left there
// stays byte for byte until `/claude:plugin reset` removes it (RST-05). The
// collision check still walks every MCP source, `mcp.json` included, and
// exempts the plugin's own marked entries (AFILE-05, MC-4). A stage writes no
// file of the other scope: it holds only its own scope's lock. A replace that
// fails part way restores the adapter file's prior bytes (AFILE-04, NFR-3).
//
// The collision throw is a typed `McpServerCollisionError` so callers can
// `instanceof`-discriminate the refusal category.
//
// W-05: the commit result carries `recorded: StagedMcpRecord[]` so callers
// can populate state.json from the bridge return value without re-deriving
// the per-server `targetPath`.

import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";

import writeFileAtomic from "write-file-atomic";

import { mcpOptionBlock } from "../../domain/claude-mcp-variables.ts";
import { unenforcedToolRules } from "../../domain/mcp-server-features.ts";
import { foldedMcpServerKey, generatedMcpServerKey } from "../../domain/name.ts";
import { atomicWriteJson } from "../../shared/atomic-json.ts";
import {
  McpConfigFileError,
  McpServerCollisionError,
  McpServerKeyCollisionError,
} from "../../shared/errors-bridges.ts";
import { errorMessage, errorWithManualRecovery } from "../../shared/errors.ts";
import { hygieneWarning } from "../../shared/staging-warnings.ts";

import {
  ADAPTER_SERVER_KEYS,
  assertOwnedMarkersReadable,
  leavingCaFileServers,
  partitionServers,
  readMcpConfigDoc,
  restoredOverrideNames,
  storedChoicesFor,
  withMovedServerKeys,
  withoutMemoryServers,
  withPluginServersKeepingChoices,
  type McpConfigDoc,
} from "./adapter-doc.ts";
import { inactiveOverrideFields, stampServers } from "./adapter-entry.ts";
import { withAdapterOptionValues } from "./adapter-escape.ts";
import { adapterSubstitution } from "./adapter-substitution.ts";
import { walkMcpSources, type McpSourceWalk } from "./collision-slots.ts";
import { entryFieldsDroppedNotices } from "./entry-fields-notice.ts";
import { isOwnedBy, isPlainObject, pluginSetFieldsOf } from "./marker.ts";
import { memoryServerKeys } from "./memory-route.ts";
import { optionBlockedNotice } from "./option-blocked-notice.ts";
import { withHeldBackState } from "./option-withhold.ts";
import { safeSet } from "./safe-set.ts";

import type {
  McpCaFileRemovedNotice,
  McpConfigFileNotice,
  McpConfigNotice,
  McpCredentialsBlankedNotice,
  McpOptionBlockedNotice,
  McpOverrideKeptNotice,
  McpOverrideRestoredNotice,
  McpToolRulesUnenforcedNotice,
  McpVariablesMissingNotice,
} from "../../shared/notification-types.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type { Scope } from "../../shared/types.ts";
import type { VariableReport } from "./substitute.ts";
import type {
  McpReplacement,
  PreparedMcpStaged,
  PreparedMcpStaging,
  StageMcpCommitResult,
  RawMcpDoc,
  StageMcpInput,
  StagedMcpRecord,
} from "./types.ts";

/** The file a replace is about to write, and what it held before. */
interface PriorFile {
  readonly filePath: string;
  /** The raw prior bytes, so a restore is byte-exact even for invalid UTF-8. */
  readonly bytes: Buffer | undefined;
}

interface McpReplacementInternals {
  /** The file the replace wrote, or none when it already held the bytes. */
  readonly written: PriorFile | undefined;
}

const mcpReplacementInternals = new WeakMap<
  Extract<McpReplacement, { kind: "replaced" }>,
  McpReplacementInternals
>();

interface McpCollisionCheck {
  readonly names: readonly string[];
  readonly ours: Readonly<Record<string, unknown>>;
  readonly theirs: Readonly<Record<string, unknown>>;
  readonly targetPath: string;
  readonly pluginName: string;
  readonly marketplaceName: string;
}

/** A source that defines a server in full, and the key it uses there. */
interface McpDeclarer {
  readonly sourcePath: string;
  readonly key: string;
}

/**
 * ANAME-03: the keys among `keys` that equal `name` once both fold `-` to
 * `_`, because Pi gives such keys one tool namespace.
 */
function foldedMatches(keys: readonly string[], name: string): readonly string[] {
  const folded = foldedMcpServerKey(name);
  return keys.filter((key) => foldedMcpServerKey(key) === folded);
}

/**
 * The sources other than the plugin's own entries that define `name` in full,
 * under `name` or a key that folds equal to it (ANAME-03), each with its own
 * key. An entry marked for the same plugin never counts, whichever source
 * holds it, because the adapter still loads one effective server (AFILE-05).
 * The target file counts when a foreign entry there holds such a key.
 */
function otherDeclarers(
  walk: McpSourceWalk,
  check: McpCollisionCheck,
  name: string,
): readonly McpDeclarer[] {
  const folded = foldedMcpServerKey(name);
  const declarers = [...walk.declarations]
    .filter(([key]) => foldedMcpServerKey(key) === folded)
    .flatMap(([key, declarations]) =>
      declarations
        .filter(
          (declaration) =>
            declaration.sourcePath !== check.targetPath &&
            !isOwnedBy(declaration.entry, check.pluginName, check.marketplaceName),
        )
        .map((declaration) => ({ sourcePath: declaration.sourcePath, key })),
    );
  const targetDeclarers = foldedMatches(Object.keys(check.theirs), name).map((key) => ({
    sourcePath: check.targetPath,
    key,
  }));
  return [...declarers, ...targetDeclarers];
}

function precedenceOf(walk: McpSourceWalk, sourcePath: string): number {
  return walk.sourcePaths.indexOf(sourcePath);
}

/**
 * AFILE-05 / MC-4: refuses a new name that another source already defines in
 * full, under the name or under a key that folds equal to it (ANAME-03). The
 * refusal names the highest-precedence other declarer, its key, and the
 * source pi-mcp-adapter would load, which is the target when it ranks higher.
 * An entry the plugin owns under the exact name in the target is a
 * self-replace and stays exempt, unless a foreign entry under the loaded key
 * folds equal to the name: the plugin's entry then sits under the shadowed
 * key, and staging would replace the foreign one. An owned entry under a
 * spelling that only folds equal to the name is a rename, so the other sources
 * are still walked for the new key.
 */
function assertNoMcpCollisions(walk: McpSourceWalk, check: McpCollisionCheck): void {
  for (const name of check.names) {
    if (
      Object.hasOwn(check.ours, name) &&
      foldedMatches(Object.keys(check.theirs), name).length === 0
    ) {
      continue;
    }

    const owner = [...otherDeclarers(walk, check, name)]
      .sort(
        (left, right) => precedenceOf(walk, left.sourcePath) - precedenceOf(walk, right.sourcePath),
      )
      .at(-1);
    if (owner !== undefined) {
      const winningPath =
        precedenceOf(walk, owner.sourcePath) > precedenceOf(walk, check.targetPath)
          ? owner.sourcePath
          : check.targetPath;
      throw new McpServerCollisionError(name, owner.sourcePath, winningPath, owner.key);
    }
  }
}

function commentsDroppedNotices(hadComments: boolean, scope: Scope): McpConfigFileNotice[] {
  return hadComments ? [{ kind: "comments-dropped", scope, file: "mcp-adapter.json" }] : [];
}

/** D-PG9-14: one notice per server whose entry leaves out the user's `caFile`, with why. */
function caFileRemovedNotices(
  removals: ReadonlyArray<Pick<McpCaFileRemovedNotice, "server" | "reason">>,
  scope: Scope,
  pluginName: string,
): McpCaFileRemovedNotice[] {
  return removals.map(({ server, reason }) => ({
    kind: "ca-file-removed",
    scope,
    file: "mcp-adapter.json",
    plugin: pluginName,
    server,
    reason,
  }));
}

/**
 * D-PO1-05: the input with the variable names inside its option values filled,
 * so the checks, the entries, and the process variables of one stage all read
 * the text that pi-mcp-adapter will use.
 */
function withFilledOptions(input: StageMcpInput): StageMcpInput {
  const { options, env } = input;
  return options === undefined
    ? input
    : { ...input, options: withAdapterOptionValues(options, env) };
}

/**
 * D-PG10-21 / D-PO1-05: one notice for each server whose options keep it from
 * running, in declared order.
 */
function optionBlockedServers(input: StageMcpInput): readonly McpOptionBlockedNotice[] {
  const { env, locations, marketplaceName, options, pluginName, servers } = input;
  if (options === undefined) {
    return [];
  }

  return Object.entries(servers).flatMap(([server, config]) => {
    const block = mcpOptionBlock(config, options, env);
    const subject = {
      scope: locations.scope,
      file: "mcp-adapter.json",
      plugin: pluginName,
      marketplace: marketplaceName,
      server,
    } as const;
    return block === undefined ? [] : [optionBlockedNotice(subject, block, options)];
  });
}

/** One plugin's servers in the two places that they run from, by generated key. */
interface ServerPlaces {
  /** The servers that get an entry in `mcp-adapter.json`. */
  readonly inFile: Readonly<Record<string, unknown>>;
  /** D-PO5-03: the servers that pi-mcp-adapter runs from its memory. */
  readonly inMemory: Readonly<Record<string, unknown>>;
}

/**
 * D-PO5-03: where each server runs. One that its options keep from running gets
 * a held-back entry, also when it names a secret. `safeSet` keeps every key an
 * own property (WR-01).
 */
function serverPlaces(
  keyed: Readonly<Record<string, unknown>>,
  memory: ReadonlySet<string>,
): ServerPlaces {
  const inFile: Record<string, unknown> = {};
  const inMemory: Record<string, unknown> = {};
  for (const [key, config] of Object.entries(keyed)) {
    safeSet(memory.has(key) ? inMemory : inFile, key, config);
  }

  return { inFile, inMemory };
}

/**
 * D-PO5-03: the member `file` of a notice about the server `key`. A server that
 * runs from memory has no entry that the user could look at.
 */
function fileOfServer(
  key: string,
  { inMemory }: ServerPlaces,
): Pick<McpVariablesMissingNotice, "file"> {
  return Object.hasOwn(inMemory, key) ? {} : { file: "mcp-adapter.json" };
}

/**
 * D-PO1-05: the stamped entries, those of the blocked servers in the state
 * that the sync of a load gives them. `safeSet` keeps every key an own
 * property (WR-01).
 */
function withHeldBackEntries(
  stamped: Readonly<Record<string, unknown>>,
  blocked: readonly McpOptionBlockedNotice[],
  pluginName: string,
): Record<string, unknown> {
  const heldBack = new Set(blocked.map(({ server }) => generatedMcpServerKey(pluginName, server)));
  const entries: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(stamped)) {
    safeSet(entries, key, withHeldBackState(entry, heldBack.has(key)));
  }

  return entries;
}

/**
 * AFILE-06: one notice per staged name, in the plugin's declared order, that
 * absorbs a marker-less override holding fields the new entry does not carry
 * or carried fields the plugin's stamped entry sets (ANAME-07). A restaged
 * name that carries a kept override absorbs no overlay, so it adds no notice.
 */
function overrideKeptNotices(
  stamped: Readonly<Record<string, unknown>>,
  overlays: Readonly<Record<string, unknown>>,
  scope: Scope,
  pluginName: string,
): McpOverrideKeptNotice[] {
  const notices: McpOverrideKeptNotice[] = [];
  for (const [server, entry] of Object.entries(stamped)) {
    const overlay = Object.hasOwn(overlays, server) ? overlays[server] : undefined;
    const fields = isPlainObject(overlay)
      ? inactiveOverrideFields(overlay, pluginSetFieldsOf(entry))
      : [];
    if (fields.length > 0) {
      notices.push({
        kind: "override-kept",
        scope,
        file: "mcp-adapter.json",
        plugin: pluginName,
        server,
        fields,
      });
    }
  }

  return notices;
}

/**
 * AFILE-06: one notice per plugin entry the stage drops whose kept override it
 * writes back, decided by the test unstage uses. A staged key replaces its
 * entry, so it restores nothing.
 */
function overrideRestoredNotices(
  config: McpConfigDoc,
  stagedKeys: readonly string[],
  owner: { readonly scope: Scope; readonly pluginName: string; readonly marketplaceName: string },
): McpOverrideRestoredNotice[] {
  const { scope, pluginName, marketplaceName } = owner;
  return restoredOverrideNames(config, pluginName, marketplaceName)
    .filter((server) => !stagedKeys.includes(server))
    .map((server) => ({ kind: "override-restored", scope, file: "mcp-adapter.json", server }));
}

/**
 * AVAR-04 / AVAR-05: per server in declared order, a `variables-missing`
 * notice when its report names unset variables with no `:-` default, then a
 * `credentials-blanked` notice when it names set credentials blanked in `url`
 * or `headers`. Each carries the names only.
 */
function variableNotices(
  reports: ReadonlyMap<string, VariableReport>,
  places: ServerPlaces,
  scope: Scope,
  pluginName: string,
): (McpVariablesMissingNotice | McpCredentialsBlankedNotice)[] {
  return [...reports].flatMap(([server, report]) => {
    const fact = { scope, ...fileOfServer(server, places), plugin: pluginName, server };
    return [
      ...(report.missing.length > 0
        ? [{ kind: "variables-missing", ...fact, names: report.missing } as const]
        : []),
      ...(report.blanked.length > 0
        ? [{ kind: "credentials-blanked", ...fact, names: report.blanked } as const]
        : []),
    ];
  });
}

/**
 * ANAME-07: one `tool-rules-unenforced` notice per server, in
 * declared order, whose raw config declares tool permission rules that
 * pi-mcp-adapter does not enforce. It names the adapter key and the field
 * names only.
 */
function toolRuleNotices(
  keyed: Readonly<Record<string, unknown>>,
  places: ServerPlaces,
  scope: Scope,
  pluginName: string,
): McpToolRulesUnenforcedNotice[] {
  return Object.entries(keyed).flatMap(([server, entry]) => {
    const fields = unenforcedToolRules(entry);
    return fields.length > 0
      ? [
          {
            kind: "tool-rules-unenforced",
            scope,
            ...fileOfServer(server, places),
            plugin: pluginName,
            server,
            fields,
          } as const,
        ]
      : [];
  });
}

/** Include servers that wait for options. The record will lose their old prefix too. */
function movedServerKeys(input: StageMcpInput): ReadonlyMap<string, string> {
  const moves = new Map<string, string>();
  const { prefix, previousPrefix = prefix } = input;
  if (previousPrefix !== prefix) {
    for (const server of Object.keys(input.servers)) {
      const oldKey = generatedMcpServerKey(previousPrefix, server);
      const newKey = generatedMcpServerKey(prefix, server);
      if (oldKey !== newKey) {
        moves.set(oldKey, newKey);
      }
    }
  }

  return moves;
}

/**
 * ANAME-01: the plugin's servers under their generated keys, in declared
 * order. `safeSet` keeps every key an own property (WR-01).
 *
 * ANAME-03: the key rule maps many names to one key, and Pi gives keys that
 * differ only by `-` versus `_` one tool namespace. Two servers that land on
 * one folded key refuse rather than one shadowing the other.
 */
function keyedServers(
  { pluginName, prefix }: Pick<StageMcpInput, "pluginName" | "prefix">,
  servers: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const keyed: Record<string, unknown> = {};
  const earlierByFoldedKey = new Map<string, { readonly declared: string; readonly key: string }>();
  for (const [declared, entry] of Object.entries(servers)) {
    const key = generatedMcpServerKey(prefix, declared);
    const earlier = earlierByFoldedKey.get(foldedMcpServerKey(key));
    if (earlier !== undefined) {
      throw new McpServerKeyCollisionError(
        pluginName,
        [earlier.declared, declared],
        [earlier.key, key],
      );
    }

    earlierByFoldedKey.set(foldedMcpServerKey(key), { declared, key });
    safeSet(keyed, key, entry);
  }

  return keyed;
}

function noopStaging(notices: readonly McpConfigNotice[]): PreparedMcpStaging {
  const result: StageMcpCommitResult = {
    stagedNames: Object.freeze<string[]>([]),
    recorded: Object.freeze<StagedMcpRecord[]>([]),
    warnings: Object.freeze<StagingWarning[]>([]),
    notices: Object.freeze([...notices]),
  };
  return { kind: "noop", result };
}

/**
 * Reads the target config. With nothing to stage, an unreadable file comes
 * back as its refusal so prepare can leave the file alone and report it; a
 * plugin with servers refuses (AFILE-02). A file in which one of the plugin's
 * entries holds a malformed marker member is unreadable too.
 */
async function readTargetConfig(
  filePath: string,
  hasServers: boolean,
  owner: { readonly pluginName: string; readonly marketplaceName: string },
): Promise<McpConfigDoc | McpConfigFileError> {
  try {
    const config = await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);
    assertOwnedMarkersReadable(config, filePath, owner.pluginName, owner.marketplaceName);
    return config;
  } catch (err) {
    if (err instanceof McpConfigFileError && !hasServers) {
      return err;
    }

    throw err;
  }
}

/**
 * D-08-02: each overlay with the stored choice for its name below it, field by
 * field, so the user's stub wins over the choice the store kept.
 */
function overStoredChoices(
  overlays: Readonly<Record<string, unknown>>,
  stored: Readonly<Record<string, Readonly<Record<string, unknown>>>>,
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const [name, overlay] of Object.entries(overlays)) {
    // `partitionServers` admits only plain-object overlays.
    const fields = overlay as Readonly<Record<string, unknown>>;
    safeSet(merged, name, Object.hasOwn(stored, name) ? { ...stored[name], ...fields } : fields);
  }

  return merged;
}

/** The next document of one stage, and what its servers have to report. */
interface StagedEntries {
  readonly next: RawMcpDoc;
  /** Whether a server in memory took something out of the document or put its off state there. */
  readonly isMemoryMove: boolean;
  readonly warnings: readonly string[];
  readonly notices: readonly McpConfigNotice[];
}

/**
 * The next document with an entry for each server of `places.inFile` and none
 * for the others, with the notices that `prepareStageMcpServers` describes past
 * the comment notice.
 */
function stagedEntries(
  input: StageMcpInput,
  read: McpConfigDoc,
  keyed: Readonly<Record<string, unknown>>,
  places: ServerPlaces,
): StagedEntries {
  const { locations, cwd, marketplaceName, pluginName } = input;
  const { scope } = locations;
  const declared = Object.keys(keyed);
  const inMemory = new Set(Object.keys(places.inMemory));
  const { config, dropped } = withoutMemoryServers(read, pluginName, marketplaceName, inMemory);
  const { ours, overlays, keptOverrides } = partitionServers(config, pluginName, marketplaceName);

  // AFILE-06: each new entry carries the user's fields from the entry it
  // replaces. A marker-less override stub under the selected key wins over the
  // plugin's previous marked entry. The new entry keeps the absorbed stub, or
  // the override the plugin's previous entry kept, in its marker. Overlays and
  // the plugin's entries under the selected key never share a name. D-08-02:
  // a key with no previous entry of the plugin carries the choice the store
  // keeps for it, below an absorbed stub's fields; the write consumes it.
  // Object spread defines own data properties, so a server named `__proto__`
  // stays an own key (WR-01).
  const entryKeys = Object.keys(places.inFile);
  const stored = storedChoicesFor(config, pluginName, marketplaceName, entryKeys);
  const stamping = {
    pluginName,
    marketplaceName,
    ...adapterSubstitution({
      scope,
      marketplace: marketplaceName,
      plugin: pluginName,
      pluginRoot: input.pluginRoot,
      pluginData: input.pluginData,
      cwd,
      env: input.env,
      options: input.options,
      servers: Object.values(input.servers),
    }),
    description: input.description,
  };
  const running = stampServers({
    ...stamping,
    servers: places.inFile,
    previous: { ...stored, ...ours, ...overStoredChoices(overlays, stored) },
    keptOverrides: { ...keptOverrides, ...overlays },
  });
  // D-PO5-03: a server in memory is stamped only for its reports and warnings.
  const memory = stampServers({
    ...stamping,
    servers: places.inMemory,
    previous: {},
    keptOverrides: {},
  });
  const reports = new Map([...running.variableReports, ...memory.variableReports]);
  // The notices keep the declared order over both places.
  const orderedReports = new Map(
    [...reports].sort(([left], [right]) => declared.indexOf(left) - declared.indexOf(right)),
  );
  const blocked = optionBlockedServers(input);
  const stamped = withHeldBackEntries(running.stamped, blocked, input.prefix);
  const leavingCaFiles = leavingCaFileServers(config, pluginName, marketplaceName, stamped);

  return {
    // Keep theirs verbatim; replace ours with stamped (or drop ours when
    // there are no new servers).
    next: withPluginServersKeepingChoices(config, pluginName, marketplaceName, stamped),
    isMemoryMove: config !== read,
    warnings: [...running.warnings, ...memory.warnings],
    // AFILE-06: each absorbed override with fields the new entry does not carry
    // is reported first, then each override a dropped entry writes back.
    // AVAR-04 / AVAR-05: each server's missing-variable and withheld-credential
    // notices follow, then ANAME-07: each server's unenforced tool-rule notice.
    // D-PG9-14: each server whose entry left out the user's caFile follows, then
    // each entry the stage removed with a caFile the stored choices do not keep.
    // D-PO5-03: each server that moved into memory and lost fields of the user.
    // D-PG10-21: each server held back for its options comes last.
    notices: Object.freeze<McpConfigNotice[]>([
      ...overrideKeptNotices(stamped, overlays, scope, pluginName),
      ...overrideRestoredNotices(config, entryKeys, { scope, pluginName, marketplaceName }),
      ...variableNotices(orderedReports, places, scope, pluginName),
      ...toolRuleNotices(keyed, places, scope, pluginName),
      ...caFileRemovedNotices(
        [
          ...running.caFileRemoved,
          ...leavingCaFiles.map((server) => ({ server, reason: "entry-removed" as const })),
        ],
        scope,
        pluginName,
      ),
      ...entryFieldsDroppedNotices({ scope, plugin: pluginName }, dropped),
      ...blocked,
    ]),
  };
}

/**
 * MC-6 prepare: in-memory only. Reads the scope's `mcp-adapter.json`,
 * partitions existing entries by marker across both server keys, checks each
 * new key against the full definitions in pi-mcp-adapter's nine config
 * sources (AFILE-05, MC-4; the plugin's own marked entries are exempt in every
 * source), stamps every new entry (AFILE-06 carry-forward, MC-5 marker), and
 * builds the next doc. A staged entry replaces a marker-less override under
 * its name, makes its carried fields active and keeps the whole override in
 * its marker. A plugin entry the stage drops writes its kept override back
 * (AFILE-01, AFILE-06). The result's notices end with each server's
 * `variables-missing` notice for unset variables with no default, then its
 * `credentials-blanked` notice for set credentials blanked in `url` or
 * `headers` (AVAR-04, AVAR-05), then one `tool-rules-unenforced` notice per
 * server that declares tool permission rules (ANAME-07), then one
 * `ca-file-removed` notice per server whose entry leaves out the user's
 * `caFile`, or that the stage removes with a `caFile` nothing keeps
 * (D-PG9-14), then one `entry-fields-dropped` notice per server whose entry
 * leaves for pi-mcp-adapter's memory and loses fields of the user (D-PO5-03),
 * then one `option-blocked` notice per server that a plugin
 * option keeps from running; such a server is checked, written, and recorded
 * as any other, and its entry is held back (D-PG10-21, D-PO1-05). A server
 * that runs from memory is checked and recorded too, and it gets no entry
 * (D-PO5-03). AS-8 noop short-circuits when there is no entry to write and
 * nothing previously-ours -- in that case `commitPreparedMcp` writes no file
 * (PRD success criterion: AS-8 noop produces no `mcp-adapter.json`). It never reads the scope's `mcp.json`
 * (RMV-03).
 *
 * Throws `McpConfigFileError` when the target cannot be read and there are
 * servers to stage or rename (AFILE-02), and `McpServerCollisionError` when another
 * source defines a new key in full.
 */
export async function prepareStageMcpServers(
  given: StageMcpInput,
  outgoingPlugin?: string,
): Promise<PreparedMcpStaging> {
  const input = withFilledOptions(given);
  const { locations, cwd, marketplaceName, pluginName } = input;
  // ANAME-01: entries, collisions and notices use the generated keys; the
  // record keeps the declared names.
  const keyed = keyedServers(input, input.servers);
  const newKeys = Object.keys(keyed);

  // Refuse an unreadable file before the record loses the old prefix,
  // even if every server waits for an option.
  const moves = movedServerKeys(input);
  const hasWork = newKeys.length > 0 || moves.size > 0;
  const original = await readTargetConfig(locations.mcpAdapterJsonPath, hasWork, {
    pluginName,
    marketplaceName,
  });
  if (original instanceof McpConfigFileError) {
    // AS-8 / AFILE-02: nothing is written, so the unreadable file keeps its
    // bytes, and the orchestrator tells the user it was left unchanged.
    const leftUnchanged: McpConfigFileNotice = {
      kind: "left-unchanged",
      scope: locations.scope,
      file: "mcp-adapter.json",
    };
    return noopStaging([leftUnchanged]);
  }

  const before = partitionServers(original, pluginName, marketplaceName);
  let config = original;
  if (hasWork) {
    const check = {
      names: newKeys,
      ours: before.ours,
      // Uninstall restores only override stubs. Other definitions, including
      // those in other adapter sources, still own their generated keys.
      theirs: outgoingPlugin
        ? Object.fromEntries(
            Object.entries(before.theirs).filter(
              ([, entry]) => !isOwnedBy(entry, outgoingPlugin, marketplaceName),
            ),
          )
        : before.theirs,
      targetPath: locations.mcpAdapterJsonPath,
      pluginName,
      marketplaceName,
    };
    const walk = await walkMcpSources(cwd);
    // A moved entry must not make a new key look like a self-replacement.
    assertNoMcpCollisions(walk, check);
    config = withMovedServerKeys(original, {
      pluginName,
      marketplaceName,
      moves,
      definedElsewhere: (key) => otherDeclarers(walk, check, key).length > 0,
    });
  }

  const { ours } = partitionServers(config, pluginName, marketplaceName);
  const { options, env } = given;
  const servers = Object.entries(input.servers);
  const places = serverPlaces(
    keyed,
    memoryServerKeys({ pluginName: input.prefix, servers, options, env }),
  );
  const { next, isMemoryMove, warnings, notices } = stagedEntries(input, config, keyed, places);

  // W-05: callers read `recorded` to populate state.json. `sourcePath`
  // is the canonical provenance the install path passes in (e.g.
  // "<pluginRoot>/.mcp.json" or "<pluginRoot>/<plugin>.json#mcpServers");
  // when omitted we fall back to a synthetic `<plugin>#mcpServers` tag.
  const declaredNames = Object.keys(input.servers);
  const sourcePath = input.sourcePath ?? `${pluginName}#mcpServers`;
  const recorded: readonly StagedMcpRecord[] = Object.freeze(
    declaredNames.map((generatedName) => ({
      generatedName,
      sourcePath,
      targetPath: locations.mcpAdapterJsonPath,
    })),
  );
  const result: StageMcpCommitResult = {
    stagedNames: Object.freeze([...declaredNames]),
    recorded,
    warnings: Object.freeze(warnings.map((message) => hygieneWarning(message))),
    notices,
  };

  // AS-8 noop: no entry to write AND nothing previously-ours. Don't materialize
  // the file; commit returns the result without touching disk. Servers that run
  // from memory are recorded here too (D-PO5-03), unless the stored choice of one
  // of them turns it off, because the file has to say so.
  if (
    Object.keys(places.inFile).length === 0 &&
    Object.keys(ours).length === 0 &&
    !isMemoryMove &&
    config === original
  ) {
    return { kind: "noop", result };
  }

  // AFILE-04: the writer drops JSONC comments, so a rewritten target whose
  // bytes held comments is reported. The noop branches write nothing and keep
  // the comments.
  const written: StageMcpCommitResult = {
    ...result,
    notices: Object.freeze([
      ...commentsDroppedNotices(config.hadComments, locations.scope),
      ...notices,
    ]),
  };
  return {
    kind: "staged",
    locations,
    stagedNames: written.stagedNames,
    result: written,
    _nextDoc: next,
  };
}

/**
 * MC-6 / NFR-3: the scope's `mcp-adapter.json` with its prior bytes when the
 * staged write would change it, or none when the file already holds the bytes
 * `atomicWriteJson` would write, so a re-stage that changes nothing keeps the
 * file, its inode and its mtime.
 */
async function pendingStagedWrite(prepared: PreparedMcpStaged): Promise<PriorFile | undefined> {
  const filePath = prepared.locations.mcpAdapterJsonPath;
  const prior = await readOptionalBytes(filePath);
  const next = Buffer.from(JSON.stringify(prepared._nextDoc, null, 2) + "\n", "utf8");
  return prior?.equals(next) === true ? undefined : { filePath, bytes: prior };
}

/**
 * MC-6 commit: one write of the scope's `mcp-adapter.json`, skipped when the
 * file already holds its bytes (NFR-3); a zero-op for the noop branch. It
 * never touches `mcp.json` (RMV-03). Returns the same `StageMcpCommitResult`
 * the prepare phase computed (W-05) so callers have a stable hand-off shape
 * regardless of which branch the prepare took.
 */
export async function commitPreparedMcp(
  prepared: PreparedMcpStaging,
): Promise<StageMcpCommitResult> {
  if (prepared.kind === "staged" && (await pendingStagedWrite(prepared)) !== undefined) {
    await atomicWriteJson(prepared.locations.mcpAdapterJsonPath, prepared._nextDoc);
  }

  return prepared.result;
}

/**
 * MC-6 abort: synchronous no-op. The prepare phase wrote nothing to
 * disk -- the merged doc lives only inside the discriminated union --
 * so there is nothing to roll back. Exists for symmetry with the agent
 * and skill bridges' prepare/commit/abort triplet.
 */
export function abortPreparedMcp(_prepared: PreparedMcpStaging): void {
  // No-op: nothing was written outside memory pre-commit.
}

/**
 * AFILE-04 / NFR-3: restores the written file to its prior bytes, and returns
 * the leak when it could not, or no leak when there is no file to restore.
 */
async function restoreFile(file: PriorFile | undefined): Promise<string[]> {
  if (file === undefined) {
    return [];
  }

  try {
    if (file.bytes === undefined) {
      await rm(file.filePath, { force: true });
    } else {
      await mkdir(path.dirname(file.filePath), { recursive: true });
      await writeFileAtomic(file.filePath, file.bytes);
    }
  } catch (err) {
    return [
      `failed to restore ${path.basename(file.filePath)} at ${file.filePath}: ${errorMessage(err)}`,
    ];
  }

  return [];
}

/**
 * AFILE-04 / NFR-3: performs a staged preparation's write of the scope's
 * `mcp-adapter.json` as one compensatable step, and never touches the scope's
 * `mcp.json` (RMV-03). The file's prior bytes are kept for
 * `rollbackMcpReplacement`. A failed write restores those bytes and
 * rethrows, as a `ManualRecoveryError` when the restore leaked.
 */
export async function replacePreparedMcp(prepared: PreparedMcpStaging): Promise<McpReplacement> {
  if (prepared.kind === "noop") {
    return { kind: "noop", prepared };
  }

  const written = await pendingStagedWrite(prepared);
  if (written !== undefined) {
    try {
      await atomicWriteJson(written.filePath, prepared._nextDoc);
    } catch (err) {
      throw errorWithManualRecovery(err, await restoreFile(written));
    }
  }

  const replacement: Extract<McpReplacement, { kind: "replaced" }> = {
    kind: "replaced",
    prepared,
  };
  mcpReplacementInternals.set(replacement, { written });
  return replacement;
}

/**
 * AFILE-04 / NFR-3: restores the scope's `mcp-adapter.json` the replace wrote
 * to its exact prior bytes, comments included. It never touches the scope's
 * `mcp.json` (RMV-03). Returns the leak when it could not restore the file.
 */
export async function rollbackMcpReplacement(
  replacement: McpReplacement,
): Promise<readonly string[]> {
  if (replacement.kind === "noop") {
    return Object.freeze([]);
  }

  return Object.freeze(await restoreFile(requireMcpReplacementInternals(replacement).written));
}

function requireMcpReplacementInternals(
  replacement: Extract<McpReplacement, { kind: "replaced" }>,
): McpReplacementInternals {
  const internals = mcpReplacementInternals.get(replacement);
  if (internals === undefined) {
    throw new Error("Unknown MCP replacement handle.");
  }

  return internals;
}

async function readOptionalBytes(filePath: string): Promise<Buffer | undefined> {
  try {
    return await readFile(filePath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }

    throw err;
  }
}
