// orchestrators/mcp/enabled-records.ts
//
// The one walk over the plugin records whose MCP servers a session runs. The
// step that registers servers with Pi's built-in MCP and the holder of the
// servers that run in pi-mcp-adapter's memory (D-PO5-03) read them here, so
// both take the same records.
//
// D-MB-09 / ISO-04: the records of the user scope come first, then those of the
// project scope, which counts only while Pi trusts the project and the two
// scope roots are distinct. The caller answers that question. A disabled and a
// dependency-disabled record have no server that runs (D-MB-10).
//
// UF-1 / NFR-10: a record's plugin root must lie inside its own clone root
// before any of its files is read or its root reaches `${CLAUDE_PLUGIN_ROOT}`:
// a git record's own `plugin-clones/<key>/` entry, any other record's
// marketplace root, which for a cloned marketplace must itself lie inside the
// scope's `sources/<marketplace>/` checkout. `recorded-servers.ts` owns the
// check.
//
// NFR-2: a scope or a record that cannot be read is a failure in the result,
// and the walk goes on. Each one is logged on the `mcp` channel with its name
// and the error message, never a config value; each absolute path in the line is
// cut to its last segment, since state and data-directory errors name absolute
// paths. NFR-5: the walk uses no network.

import { readServerDescription } from "../../bridges/mcp/index.ts";
import { componentPrefix } from "../../domain/name.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { sessionRecords } from "../../persistence/project-disables.ts";
import { isRecordedButDisabled, loadState, recordedOptionsOf } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { SCOPES } from "../../shared/types.ts";

import { recordedMcpServers, recordedServersSourceFor } from "./recorded-servers.ts";

import type { RecordedMcpServer } from "../../domain/mcp-implementation.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { SavedOptions } from "../../persistence/saved-options.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { Scope } from "../../shared/types.ts";

/** The MCP servers of one enabled plugin record, and what their configs are filled with. */
export interface RecordServers {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly plugin: string;
  readonly prefix: string;
  /** The declared servers in the record's order, at least one. */
  readonly servers: readonly RecordedMcpServer[];
  readonly pluginRoot: string;
  readonly pluginData: string;
  /** The plugin's description, which each of its servers shows (ANAME-06). */
  readonly description: string | undefined;
  /**
   * The options as the record declares them, with the values that the user saved
   * for the source of its marketplace (D-PO-06). No variable name inside a
   * value is filled yet (D-PO1-05).
   */
  readonly options: ResolvedOptions;
}

/**
 * A scope, or one record of it, whose state or servers could not be read. A
 * live server that it owns keeps its registration on this pass.
 */
export interface ReadFailure {
  readonly scope: Scope;
  readonly marketplace?: string;
  readonly plugin?: string;
}

/** Whether a failure covers the record that `owner` names, or its whole scope. */
export function isInFailure(
  owner: Readonly<Record<"marketplace" | "plugin", string>> & { readonly scope: Scope },
  failures: readonly ReadFailure[],
): boolean {
  return failures.some(
    (failure) =>
      owner.scope === failure.scope &&
      (failure.marketplace === undefined ||
        (owner.marketplace === failure.marketplace && owner.plugin === failure.plugin)),
  );
}

/** What the reader found in the records, in scope and record order, and what could not be read. */
export interface RecordWalk<T> {
  readonly found: readonly T[];
  readonly failures: readonly ReadFailure[];
}

/** The session whose records are walked. */
export interface WalkedSession {
  readonly cwd: string;
  /** Whether the project's records count now (D-MB-09, ISO-04). */
  readonly projectLoads: boolean;
  /** D-PO1-01: what the user saved, for the records of both scopes. */
  readonly saved: SavedOptions;
}

/** One enabled plugin record with the marketplace record that lists it. */
interface RecordSource {
  readonly marketplaceName: string;
  readonly marketplace: ExtensionState["marketplaces"][string];
  readonly pluginName: string;
  readonly record: PluginInstallRecord;
}

function debugLog(detail: string): void {
  hookDebugLog(redactAbsolutePaths(detail), "mcp");
}

function enabledRecords(state: ExtensionState): RecordSource[] {
  const sources: RecordSource[] = [];
  for (const [marketplaceName, marketplace] of Object.entries(state.marketplaces)) {
    for (const [pluginName, record] of Object.entries(marketplace.plugins)) {
      if (!isRecordedButDisabled(record) && !record.dependencyDisabled) {
        sources.push({ marketplaceName, marketplace, pluginName, record });
      }
    }
  }

  return sources;
}

/** The servers of one record, or `undefined` for a record that has none to run. */
async function recordServers(
  source: RecordSource,
  locations: ScopedLocations,
  saved: SavedOptions,
): Promise<RecordServers | undefined> {
  const { marketplaceName, marketplace, pluginName, record } = source;
  // UF-1 / NFR-10: the read refuses an uncontained record before it trusts
  // any of its stored servers.
  const recorded = await recordedMcpServers(
    recordedServersSourceFor(locations, marketplace, pluginName),
  );
  // An unreadable record is a skip, not a read failure: `unreadable` answers
  // a plugin root outside its clone root, which must never keep a
  // registration (UF-1, NFR-10), so its live servers are unregistered.
  if (recorded.kind === "unreadable") {
    debugLog(
      `MCP servers of ${pluginName}@${marketplaceName} not registered: its plugin root is outside its sources`,
    );
    return undefined;
  }

  if (recorded.servers.length === 0) {
    return undefined;
  }

  const [pluginData, description] = await Promise.all([
    locations.pluginDataDir(marketplaceName, pluginName),
    readServerDescription({
      manifestPath: marketplace.manifestPath,
      marketplaceRoot: marketplace.marketplaceRoot,
      pluginName,
      pluginRoot: record.resolvedSource,
      pin: record.resolvedSha,
    }),
  ]);
  return {
    scope: locations.scope,
    marketplace: marketplaceName,
    plugin: pluginName,
    prefix: componentPrefix(pluginName, record),
    servers: recorded.servers,
    pluginRoot: record.resolvedSource,
    pluginData,
    description,
    options: recordedOptionsOf(record, saved.of(optionOwnerOf(pluginName, marketplace))),
  };
}

/**
 * What `read` finds in one record. A record whose read throws gives nothing, is
 * logged, and is a failure.
 */
async function walkRecord<T>(
  source: RecordSource,
  locations: ScopedLocations,
  saved: SavedOptions,
  read: (record: RecordServers) => readonly T[],
): Promise<RecordWalk<T>> {
  try {
    const servers = await recordServers(source, locations, saved);
    return { found: servers === undefined ? [] : read(servers), failures: [] };
  } catch (error: unknown) {
    const { marketplaceName: marketplace, pluginName: plugin } = source;
    debugLog(`MCP servers of ${plugin}@${marketplace} not registered: ${errorMessage(error)}`);
    return { found: [], failures: [{ scope: locations.scope, marketplace, plugin }] };
  }
}

function joined<T>(walks: readonly RecordWalk<T>[]): RecordWalk<T> {
  return {
    found: walks.flatMap(({ found }) => found),
    failures: walks.flatMap(({ failures }) => failures),
  };
}

async function walkScope<T>(
  scope: Scope,
  { cwd, saved, projectLoads }: WalkedSession,
  read: (record: RecordServers) => readonly T[],
): Promise<RecordWalk<T>> {
  const locations = locationsFor(scope, cwd);
  let state: ExtensionState;
  try {
    state = await sessionRecords(await loadState(locations.extensionRoot), locations, projectLoads);
  } catch (error: unknown) {
    debugLog(`MCP servers of the ${scope} scope not registered: ${errorMessage(error)}`);
    return { found: [], failures: [{ scope }] };
  }

  return joined(
    await Promise.all(
      enabledRecords(state).map((source) => walkRecord(source, locations, saved, read)),
    ),
  );
}

/**
 * Gives `read` each enabled record of the session that has MCP servers, and
 * collects what it finds, the user scope before the project scope. A throw of
 * `read` is a failure of that record alone. The walk never rejects.
 */
export async function walkEnabledRecords<T>(
  session: WalkedSession,
  read: (record: RecordServers) => readonly T[],
): Promise<RecordWalk<T>> {
  const scopes: readonly Scope[] = session.projectLoads ? SCOPES : ["user"];
  return joined(await Promise.all(scopes.map((scope) => walkScope(scope, session, read))));
}
