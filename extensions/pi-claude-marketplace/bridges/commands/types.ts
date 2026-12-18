// bridges/commands/types.ts
//
// Type definitions for the commands bridge.
//
// `PreparedCommandsStaging` is a discriminated union over `kind: "noop" |
// "staged"`. The "noop" branch carries no staging-dir state because the
// short-circuit (no commands AND no previous names) avoids creating one.
// The "staged" branch carries the absolute `stagingRoot` plus the
// per-file `_renamePairs` and `_previousNames` consumed by
// `commitPreparedCommands`. Underscore-prefixed fields are bridge-internal
// commit state -- the naming convention marks them as not-for-external-use,
// but TS gives no runtime or type-level privacy: this type is itself
// re-exported from the barrel (`bridges/commands/index.ts`), so the fields
// stay structurally visible to anyone importing it. External consumers are
// expected not to read or mutate them; nothing enforces that beyond review.
//
// `StageCommandsCommitResult.recorded` (W-05) gives the install/update
// orchestrators the per-command (sourcePath, targetPath) records needed to
// populate `state.json` without re-discovering after commit.

import type { MaterializablePlugin } from "../../domain/resolver-types.ts";
import type { InstalledReferenceNames } from "../../domain/skill-tokens.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type { ClaudeContentOptions } from "../../shared/vars.ts";

/**
 * D-CF3-03: the fields a command map entry writes over its command's own
 * frontmatter. `model` is not written; it only counts for the D-CF3-09
 * dropped-fields line.
 */
export interface CommandOverrides {
  readonly description?: string;
  readonly argumentHint?: string;
  readonly model?: string;
}

/**
 * A single command discovered under `componentPaths.commands` or the
 * D-CF3-03 command map. A `file` command reads its text from a source `.md`
 * file; an `inline` command carries the text a map entry's `content` gives.
 *
 * `sourceName` is the `.md` source path relative to its `commands/`
 * directory, minus the extension, with OS separators normalized to `/`:
 * flat files are bare names ("acme-deploy"), nested files are `/`-separated
 * paths ("build/web"), see CM-4. For a map entry it is the key.
 * `generatedName` is `<plugin>:<command>` after CM-2 elision, with nested
 * path segments joined by `:` (e.g. "acme:deploy", "acme:build:web").
 */
export type DiscoveredCommand =
  | {
      readonly kind: "file";
      readonly sourceName: string;
      readonly generatedName: string;
      /** Absolute path to the source `.md` file. */
      readonly commandFile: string;
      readonly overrides?: CommandOverrides;
    }
  | {
      readonly kind: "inline";
      readonly sourceName: string;
      readonly generatedName: string;
      /** The command file's whole text, frontmatter included. */
      readonly content: string;
      readonly overrides?: CommandOverrides;
    };

/** Input bundle for `prepareStageCommands`. */
export interface StageCommandsInput {
  readonly referenceNames?: InstalledReferenceNames | undefined;
  readonly locations: ScopedLocations;
  readonly pluginName: string;
  readonly pluginRoot: string;
  readonly pluginDataDir: string;
  readonly resolved: MaterializablePlugin;
  /** Names previously staged for this (mp, plugin) -- read from state.json on re-stage. */
  readonly previousCommandNames?: readonly string[];
  /**
   * The generated names of the plugin's workflows. A command whose generated
   * name is in this list is not staged, because the workflow keeps the name.
   * The orchestrator supplies it from its name preview, since this bridge
   * cannot read the workflows bridge.
   */
  readonly workflowNames?: readonly string[];
  /**
   * Install cwd (the project root for project-scope installs), substituted for
   * `${CLAUDE_PROJECT_DIR}` in command content (SUB-02). Required so a
   * project-scope caller cannot silently omit it and ship the token literal.
   * The BRIDGE gates by scope: user-scope installs ignore the value and the
   * token passes through untouched. Unlike the MCP bridge's `cwd`, this feeds
   * substitution only.
   */
  readonly cwd: string;
  /**
   * D-PG10-13: the plugin's options, written into command content where it
   * names `${user_config.KEY}`. Required, like `cwd`; a caller passes
   * `undefined` for a plugin that declares no `userConfig` (D-PG10-21).
   */
  readonly options: ClaudeContentOptions | undefined;
}

/** Per-command record returned for `state.json` population (W-05). */
export interface StagedCommandRecord {
  readonly generatedName: string;
  /**
   * Absolute path to the source `.md` file (pre-substitution), or
   * `<plugin root>#commands.<key>` for an inline command (D-CF3-03).
   */
  readonly sourcePath: string;
  /** Absolute path to the target `.md` file under `<extensionRoot>/resources/prompts/`. */
  readonly targetPath: string;
}

/**
 * CMD-01 / PARSE-01: one record per command whose SOURCE frontmatter could not
 * be parsed and was neutralized.
 */
export interface CommandDegradeRecord {
  readonly generatedName: string;
  readonly parseError: string;
}

/** Result returned to callers after commit (or noop). */
export interface StageCommandsCommitResult {
  readonly stagedNames: readonly string[];
  /** W-05: callers read `recorded` to populate state.json. */
  readonly recorded: readonly StagedCommandRecord[];
  /** D-PL1-02: every commands warning is a `discovery` warning. */
  readonly warnings: readonly StagingWarning[];
  /**
   * The orchestrator maps these to the `{malformed command}` reason token and
   * the per-component detail line. Empty on the all-valid path (NREG-01).
   */
  readonly degraded: readonly CommandDegradeRecord[];
  /**
   * D-RG6-07: how many staged commands fork, read from their staged
   * frontmatter; absent when none does, so a result with no fork keeps its
   * shape.
   */
  readonly forkCount?: number;
}

/** Discriminated union -- `kind: "noop" | "staged"`. */
export type PreparedCommandsStaging = PreparedCommandsNoop | PreparedCommandsStaged;

/** Short-circuit branch: no commands, no previous names. Commit is a no-op. */
export interface PreparedCommandsNoop {
  readonly kind: "noop";
  readonly result: StageCommandsCommitResult;
}

/** Staged branch: per-command files written under `stagingRoot`, awaiting commit. */
export interface PreparedCommandsStaged {
  readonly kind: "staged";
  readonly locations: ScopedLocations;
  /** Absolute path: `<extensionRoot>/commands-staging/<uuid>/`. */
  readonly stagingRoot: string;
  readonly result: StageCommandsCommitResult;
  /** Bridge-internal -- previous names to remove on commit (re-stage path). */
  readonly _previousNames: readonly string[];
  /** Bridge-internal -- per-file rename pairs applied at commit. */
  readonly _renamePairs: readonly { from: string; to: string }[];
}

/** Input bundle for `unstagePluginCommands`. */
export interface UnstageCommandsInput {
  readonly locations: ScopedLocations;
  readonly previousCommandNames: readonly string[];
}

/** Result of `unstagePluginCommands`. */
export interface UnstageCommandsResult {
  readonly removedNames: readonly string[];
  readonly warnings: readonly string[];
}
