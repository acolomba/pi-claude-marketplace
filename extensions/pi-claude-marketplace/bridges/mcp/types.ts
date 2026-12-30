// bridges/mcp/types.ts
//
// Type-only module: shapes shared across the MCP bridge surface
// (collision-slots / adapter-doc / stage / unstage). Kept in a single file so
// the discriminated `PreparedMcpStaging` union and `StageMcpInput` /
// `UnstageMcpInput` records cannot drift apart across modules.

import type { ClaudeEnv } from "../../domain/claude-mcp-variables.ts";
import type { OwnedOptions } from "../../domain/user-config.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { McpWrittenFile } from "../../shared/errors-bridges.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";

/**
 * Top-level shape of an MCP config document, `<scopeRoot>/mcp-adapter.json`.
 * Other top-level fields are preserved verbatim; only the server maps are
 * read or mutated.
 */
export interface RawMcpDoc {
  readonly mcpServers?: unknown;
  readonly [extra: string]: unknown;
}

/** Input record for `prepareStageMcpServers`. */
export interface StageMcpInput {
  readonly locations: ScopedLocations;
  /** The project root whose config sources the AFILE-05 collision walk reads. */
  readonly cwd: string;
  readonly marketplaceName: string;
  readonly pluginName: string;
  /** The name in front of each server, from componentPrefix (D-CPL5-01). */
  readonly prefix: string;
  /** The prefix under which this plugin's servers last ran (D-CPL5-03). */
  readonly previousPrefix?: string | undefined;
  /** Already-resolved per-plugin servers from the domain plugin resolver. */
  readonly servers: Record<string, unknown>;
  /** Absolute install path substituted for `${CLAUDE_PLUGIN_ROOT}` and injected into stdio env (MENV-01/02). */
  readonly pluginRoot: string;
  /** Per-plugin data dir substituted for `${CLAUDE_PLUGIN_DATA}` and injected into stdio env (MENV-01/02). */
  readonly pluginData: string;
  /** Canonical provenance for state.json (e.g. "<pluginRoot>/.mcp.json"); optional. */
  readonly sourcePath?: string;
  /** The plugin's description, written on every server entry when present (ANAME-06). */
  readonly description?: string | undefined;
  /**
   * The environment Claude's variable rule reads at install time (AVAR-02).
   * The operation's entry point supplies it (D-08-06).
   */
  readonly env: ClaudeEnv;
  /**
   * The plugin's resolved options, or `undefined` for a plugin that declares
   * no `userConfig`. The entry of a server whose fields name an option with
   * no usable value is held back (D-PG10-21, D-PO1-05). A server whose
   * `command`, `args`, or `url` names a saved secret gets no entry (D-PO5-03).
   */
  readonly options: OwnedOptions | undefined;
}

/**
 * One staged-server record for state.json population (W-05).
 * Callers read `StageMcpCommitResult.recorded` -- not the StageMcpInput --
 * because by commit time the per-server `targetPath` is final.
 */
export interface StagedMcpRecord {
  /**
   * The server's declared name, which state.json records. Its entry in
   * mcp-adapter.json sits under `generatedMcpServerKey(prefix, name)`
   * (ANAME-01). A server that runs from memory has that name there and no
   * entry (D-PO5-03).
   */
  readonly generatedName: string;
  /** Canonical source: "<pluginRoot>/.mcp.json" or "<pluginRoot>/<plugin>.json#mcpServers". */
  readonly sourcePath: string;
  /** Absolute path to the scoped mcp-adapter.json, also for a server with no entry in it. */
  readonly targetPath: string;
}

/** Discriminated commit-result shape. `stagedNames` aliases `recorded.map(r=>r.generatedName)`. */
export interface StageMcpCommitResult {
  /**
   * The staged servers' declared names, those that run from memory included
   * (D-PO5-03). Each entry sits under `generatedMcpServerKey(prefix, name)`
   * (ANAME-01).
   */
  readonly stagedNames: readonly string[];
  // W-05: callers read `recorded` to populate state.json. Order matches
  // stagedNames.
  readonly recorded: readonly StagedMcpRecord[];
  /** D-PL1-02: every mcp warning is a `hygiene` warning. */
  readonly warnings: readonly StagingWarning[];
  /**
   * AFILE-04 / AFILE-02 / AFILE-06 / AVAR-04: facts about the config file this
   * stage rewrites or leaves alone, for the orchestrator to route to the user:
   * a `comments-dropped` or `left-unchanged` notice, then one `override-kept`
   * notice per absorbed override whose fields stop applying, then one
   * `override-restored` notice per dropped entry whose kept override the stage
   * writes back, then the per-server variable notices from the variable
   * reports of the staged entries, in declared server order: a server's
   * `variables-missing` notice before its `credentials-blanked` notice
   * (AVAR-05), then the per-server `tool-rules-unenforced` notices, in
   * declared server order (ANAME-07), then one
   * `ca-file-removed` notice per server whose entry leaves out the user's
   * `caFile` (D-PG9-14), then one `entry-fields-dropped` notice per server
   * whose entry leaves for pi-mcp-adapter's memory and loses fields of the user
   * (D-PO5-03), then one `option-blocked` notice per server the stage holds
   * back for its options, in declared server order (D-PG10-21).
   * Distinct from `warnings`, which are hygiene notes
   * standalone commands do not show.
   */
  readonly notices: readonly McpConfigNotice[];
}

/** Discriminated union for prepare → commit → abort. */
export type PreparedMcpStaging = PreparedMcpNoop | PreparedMcpStaged;

/**
 * AS-8 noop branch. No entry to write AND no previous-ours -- prepare
 * decided to materialize nothing. `result` still names the servers that run
 * from memory (D-PO5-03). Commit is a zero-op; abort is a synchronous no-op.
 */
export interface PreparedMcpNoop {
  readonly kind: "noop";
  readonly result: StageMcpCommitResult;
}

/**
 * Staged branch. The underscored members are the in-memory writes that
 * `commitPreparedMcp` and `replacePreparedMcp` perform. The leading underscore
 * marks them as bridge-internal by convention only -- they are still
 * reachable through the exported `PreparedMcpStaging` union; consumers
 * should use `result` instead.
 */
export interface PreparedMcpStaged {
  readonly kind: "staged";
  readonly locations: ScopedLocations;
  readonly stagedNames: readonly string[];
  readonly result: StageMcpCommitResult;
  /** The next scope `mcp-adapter.json`, the stage's one target (RMV-03). */
  readonly _nextDoc: RawMcpDoc;
}

/** Opaque reinstall replacement handle for staged MCP changes. */
export type McpReplacement = McpReplacementNoop | McpReplacementReplaced;

/** A reinstall replacement that staged nothing. */
export interface McpReplacementNoop {
  readonly kind: "noop";
  readonly prepared: Extract<PreparedMcpStaging, { kind: "noop" }>;
}

/** A reinstall replacement that wrote the staged servers. */
export interface McpReplacementReplaced {
  readonly kind: "replaced";
  readonly prepared: PreparedMcpStaged;
}

/** Input record for `unstageMcpServers`. */
export interface UnstageMcpInput {
  readonly locations: ScopedLocations;
  readonly marketplaceName: string;
  readonly pluginName: string;
}

/** Result of unstageMcpServers. `removedNames` is empty when nothing matched. */
export interface UnstageMcpResult {
  readonly removedNames: readonly string[];
  readonly warnings: readonly string[];
  /**
   * AFILE-04 / AFILE-06 / D-PG9-14: when the unstage rewrote
   * `mcp-adapter.json`, a `comments-dropped` notice when its bytes held JSONC
   * comments, then one `override-restored` notice per kept override it wrote
   * back, then one `ca-file-removed` notice per removed entry whose user
   * `caFile` nothing keeps. Empty when nothing was removed.
   */
  readonly notices: readonly McpConfigNotice[];
  /**
   * NFR-3: the `mcp-adapter.json` the unstage rewrote and the exact bytes it
   * wrote. Empty when nothing was removed.
   */
  readonly written: readonly McpWrittenFile[];
}
