// bridges/skills/types.ts
//
// Type contracts for the skills bridge.
//
// Discriminated union `PreparedSkillsStaging = noop | staged` follows the
// prepare/commit/abort discipline but localizes the staging dir to the
// bridge per D-04 (per-skill atomic dir rename at commit instead of
// orchestrator-level tree rename).
//
// W-05: StageSkillsCommitResult exposes `recorded: StagedSkillRecord[]`
// so orchestrators can populate state.json without re-discovering skills.

import type { MaterializablePlugin } from "../../domain/resolver-types.ts";
import type { InstalledReferenceNames } from "../../domain/skill-tokens.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type { ClaudeContentOptions } from "../../shared/vars.ts";

/** A skill enumerated by `discoverPluginSkills` (one entry per source skill dir). */
export interface DiscoveredSkill {
  /** Directory name in the source plugin (e.g. `acme-knowledge`, `helper`). */
  readonly sourceName: string;
  /**
   * D-SKN-01: the name of the skill in Pi, with SK-2 elision applied. It is
   * `<plugin>-<name>` from the frontmatter `name` when that name is usable
   * and no other skill of the plugin has it, and `<plugin>-<folder>`
   * otherwise (e.g. `acme-knowledge`, `acme-helper`).
   */
  readonly generatedName: string;
  /** Absolute path to the source skill directory. */
  readonly skillDir: string;
}

/** Input bundle for `prepareStageSkills`. */
export interface StageSkillsInput {
  readonly referenceNames?: InstalledReferenceNames | undefined;
  readonly locations: ScopedLocations;
  readonly pluginName: string;
  readonly pluginRoot: string;
  readonly pluginDataDir: string;
  readonly resolved: MaterializablePlugin;
  /**
   * Names from a previous install of this plugin -- their target dirs are
   * deleted before commit-time renames so re-stages cleanly replace prior
   * staged content. Empty / absent on fresh installs.
   */
  readonly previousSkillNames?: readonly string[];
  /**
   * SKTK-01: the generated workflow names this plugin will stage, so a skill
   * that tells the model to run a sibling workflow by its upstream spelling
   * (`acme:acme-audit`) is retargeted onto the installed name (`acme:audit`)
   * the same way a sibling-skill reference is. Required, like `cwd`: a
   * workflow-bearing plugin whose caller forgot to thread these would install
   * skills that name a command the session does not have.
   */
  readonly knownWorkflowNames: readonly string[];
  /**
   * Install cwd (the project root for project-scope installs), substituted for
   * `${CLAUDE_PROJECT_DIR}` in skill content (SUB-02). Required so a
   * project-scope caller cannot silently omit it and ship the token literal.
   * The BRIDGE gates by scope: user-scope installs ignore the value and the
   * token passes through untouched. Unlike the MCP bridge's `cwd`, this feeds
   * substitution only.
   */
  readonly cwd: string;
  /**
   * D-PG10-13: the plugin's options, written into skill content where it names
   * `${user_config.KEY}`. Required, like `cwd`; a caller passes `undefined` for
   * a plugin that declares no `userConfig` (D-PG10-21).
   */
  readonly options: ClaudeContentOptions | undefined;
}

/**
 * One row in `StageSkillsCommitResult.recorded` -- the source/target pair the
 * orchestrator reads to populate state.json.
 */
export interface StagedSkillRecord {
  readonly generatedName: string;
  /** Absolute source dir under the resolved plugin. */
  readonly sourcePath: string;
  /** Absolute target dir under `<extensionRoot>/resources/skills/<name>/`. */
  readonly targetPath: string;
}

/**
 * SKILL-01 / PARSE-01: one record per skill whose SOURCE frontmatter could not
 * be parsed and was synthesized into a `disable-model-invocation` block.
 */
export interface SkillDegradeRecord {
  readonly generatedName: string;
  readonly parseError: string;
}

/** Result returned by `commitPreparedSkills` and embedded in the noop variant. */
export interface StageSkillsCommitResult {
  readonly stagedNames: readonly string[];
  /** W-05: callers read `recorded` to populate state.json. */
  readonly recorded: readonly StagedSkillRecord[];
  /** D-PL1-02: every skills warning is a `discovery` warning. */
  readonly warnings: readonly StagingWarning[];
  /**
   * The orchestrator maps these to the `{malformed skill}` reason token and the
   * per-component parse-error detail line. Empty on the all-valid path (NREG-01).
   */
  readonly degraded: readonly SkillDegradeRecord[];
  /**
   * D-RG6-07: how many staged skills fork, read from their staged frontmatter;
   * absent when none does, so a result with no fork keeps its shape.
   */
  readonly forkCount?: number;
}

/** `prepareStageSkills` returns a discriminated union; orchestrators MUST narrow on `kind`. */
export type PreparedSkillsStaging = PreparedSkillsNoop | PreparedSkillsStaged;

/** No-op variant: no skills discovered AND no previous-name cleanup needed. */
export interface PreparedSkillsNoop {
  readonly kind: "noop";
  /** `recorded`/`stagedNames`/`warnings` are all empty for the noop. */
  readonly result: StageSkillsCommitResult;
}

/**
 * Staged variant: a per-skill staging directory was materialized; the
 * orchestrator MUST call either `commitPreparedSkills` or
 * `abortPreparedSkills` exactly once. Internal `_`-prefixed fields are NOT
 * re-exported from the barrel (D-01 opaque-handle discipline).
 */
export interface PreparedSkillsStaged {
  readonly kind: "staged";
  readonly locations: ScopedLocations;
  readonly stagingRoot: string;
  readonly result: StageSkillsCommitResult;
  /** Internal -- orchestrators MUST NOT read these. */
  readonly _previousNames: readonly string[];
  /** Internal -- per-skill staging-to-target rename pairs for commit. */
  readonly _renamePairs: readonly { from: string; to: string }[];
}

/** Input bundle for `unstagePluginSkills`. */
export interface UnstageSkillsInput {
  readonly locations: ScopedLocations;
  readonly previousSkillNames: readonly string[];
}

/** Result of `unstagePluginSkills`. */
export interface UnstageSkillsResult {
  readonly removedNames: readonly string[];
  readonly warnings: readonly string[];
}
