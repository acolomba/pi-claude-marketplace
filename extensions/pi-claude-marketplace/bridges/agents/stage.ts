// bridges/agents/stage.ts
//
// Two-phase staging for the agents bridge: prepare / commit / abort. Notable
// invariants:
//
//   1. agents-index IO lives in persistence/agents-index-io.ts.
//      saveAgentsIndex is the LAST step in commit so the self-heal property
//      holds: if commit fails after writing files but before persisting the
//      index, the next unstage's ENOENT tolerance plus the index showing OLD
//      targetPaths self-heals.
//   2. AG-5 prepare-time foreign content is SOFT-FAILED (W-08 / B-08 per
//      D-06 corollary) -- surfaced via result.failed[].
//      Foreign-preserved index rows survive the commit (kept in agents:[]),
//      except under `force`, reinstall's repair overwrite (RINST-01), which
//      removes the files of the rows this staging re-produces after a
//      containment check and drops those rows (D-PL1-15).
//   3. AG-9 / RN-4 cross-owner conflict (a generated name is already owned
//      by a DIFFERENT (mp, plugin)) throws -- AgentOwnershipConflictError
//      carries the full conflict list.
//   4. AG-12 exact-name deduplication belongs to discovery; staging consumes
//      its canonical agents and complete duplicate warnings.
//   5. The 9-step prepare is decomposed -- partition + ownership-guard
//      logic lives in index-mutation.ts so AG-3 / AG-9 are testable
//      without touching disk.

import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { disallowedToolTokens, splitToolList, toolNameOf } from "../../domain/tool-list.ts";
import { loadAgentsIndex, saveAgentsIndex } from "../../persistence/agents-index-io.ts";
import { AgentTargetOccupiedError } from "../../shared/errors-bridges.ts";
import { appendLeakToError, appendLeaks, errorMessage } from "../../shared/errors.ts";
import { cleanupStaging, pathExists } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { discoveryWarning, hygieneWarning } from "../../shared/staging-warnings.ts";

import { GUIDED_DROPPED_FIELDS } from "./convert.ts";
import { discoverPluginAgents } from "./discover.ts";
import { convertAgentGrantForms } from "./grant-forms.ts";
import { assertAgentNamesUnclaimed, partitionByOwner } from "./index-mutation.ts";
import { isOwnedAgentFile } from "./marker.ts";
import { leftOutNotices } from "./memory-grants.ts";
import { readSkillPreloads } from "./skill-preload.ts";

import type { AgentsIndexRow } from "../../persistence/agents-index-io.ts";
import type { RemovalOps } from "../../shared/fs-utils.ts";
import type { StagingWarning } from "../../shared/staging-warnings.ts";
import type {
  ConvertedAgent,
  DiscoveredAgent,
  PreparedAgentsStaged,
  PreparedAgentsStaging,
  StageAgentsInput,
  StageAgentsCommitResult,
  StagedAgentRecord,
  UnstageAgentFailure,
} from "./types.ts";

// pi-subagents ignores the types inside Agent(...) for a child. Keep them
// in the index so the same agent can enforce them as the main session.
function mainAgentTypes(raw: string | undefined): { agentTypes?: string[] | null } {
  const grants = splitToolList(raw).filter((token) =>
    ["Agent", "Task"].includes(toolNameOf(token)),
  );
  if (grants.length === 0) {
    return {};
  }

  if (grants.some((token) => token === toolNameOf(token))) {
    return { agentTypes: null };
  }

  return {
    agentTypes: grants.flatMap((token) => splitToolList(token.slice(token.indexOf("(") + 1, -1))),
  };
}

/**
 * 9-step prepare. NOTHING outside `<extensionRoot>/agents-staging/<uuid>/`
 * is touched. Safe to abort with `abortPreparedAgents`. Throws on AG-9
 * cross-owner conflict, AG-11 empty mapped tools, AG-2 file-level
 * corruption (loadAgentsIndex), and any IO
 * failure during the staging-dir write.
 *
 * Steps:
 *   1. Discover and deduplicate exact names in resolver directory order
 *   2. Convert (AG-7 mapping pipeline)
 *   3. Load index, partition by (marketplace, plugin)
 *   4. AG-9 cross-owner guard -- THROWS on conflict
 *   5. AS-9 noop short-circuit
 *   6. Safety-check previous targets (AG-5 foreign-content SOFT-FAIL)
 *   7. Write staged files into <extensionRoot>/agents-staging/<uuid>/
 *   8. Build new index entries
 *   9. Assemble the result (warnings are aggregated and tagged between
 *      steps 4 and 5)
 */
export async function prepareStagePluginAgents(
  ops: RemovalOps,
  input: StageAgentsInput,
): Promise<PreparedAgentsStaging> {
  const {
    locations,
    marketplaceName,
    pluginName,
    prefix,
    pluginRoot,
    pluginDataDir,
    knownSkills,
    cwd,
    options,
  } = input;

  // SUB-02: ${CLAUDE_PROJECT_DIR} resolves to the install cwd only for project
  // scope; user scope leaves the token literal (undefined -> pass-through).
  // This is the sole point where scope and cwd meet before convertAgent runs.
  const projectDir = locations.scope === "project" ? cwd : undefined;

  // Step 1: discover every directory in resolver order. This is the canonical
  // source representation shared by preview and live staging.
  const discoverResult = await discoverPluginAgents({
    pluginName: prefix,
    agentsDirs: input.agentsDirs,
  });
  const discovered: readonly DiscoveredAgent[] = discoverResult.discovered;
  const discoverWarnings: readonly string[] = discoverResult.warnings;

  // D-CF4-04: read the source of every skill an agent preloads, once, with
  // the same project folder and reference names the agent bodies get. The
  // conversion fills the options in both texts at once (D-PO2-05).
  const skillPreloads = await readSkillPreloads({
    discovered,
    knownSkills: knownSkills ?? [],
    skillSources: input.skillSources,
    prefix,
    pluginRoot,
    pluginDataDir,
    projectDir,
    referenceNames: input.referenceNames ?? {
      skills: knownSkills ?? [],
      skillsByFolderName: new Map<string, string>(),
      commands: [],
      workflows: [],
    },
  });

  // Step 2: convert (AG-7 + AG-11). AG-11 throws here if the file's form maps
  // an explicit tools list to nothing. MGRT-01: each agent renders in the grant
  // form of the active MCP implementation, and its row records both forms
  // (RMV-05).
  const conversions = discovered.map((d) => ({
    types: mainAgentTypes(d.raw.tools),
    mcpDenials: disallowedToolTokens(d.raw.disallowedTools).filter((name) =>
      name.startsWith("mcp__"),
    ),
    ...convertAgentGrantForms(
      {
        pluginName,
        prefix,
        pluginRoot,
        pluginDataDir,
        knownSkills: knownSkills ?? [],
        referenceNames: input.referenceNames,
        discovered: d,
        sourceHash: d.sourceHash,
        projectDir,
        options,
        skillPreloads,
      },
      input.mcpGrantForms,
    ),
  }));
  const converted: ConvertedAgent[] = conversions.map((c) => c.agent);

  // Step 3: load + partition (AG-3).
  const loaded = await loadAgentsIndex(locations);
  const { previous: previousEntries, other: otherEntries } = partitionByOwner(
    loaded.agents,
    marketplaceName,
    pluginName,
  );

  // Step 4: AG-9 cross-owner guard. THROWS -- a generated name owned by a
  // different (mp, plugin) cannot be silently overwritten.
  assertAgentNamesUnclaimed(
    { marketplace: marketplaceName, plugin: pluginName },
    otherEntries,
    converted.map((c) => c.generatedName),
  );

  // Aggregate warnings for both the noop and staged paths (D-PL1-02): index
  // corruptions and per-agent conversion notes are hygiene, and the D-07
  // duplicate-name skips are discovery, because each names a declared agent
  // this install did not materialize.
  const aggregatedWarnings: StagingWarning[] = [
    ...loaded.corruptions.map((c) =>
      hygieneWarning(`agent index corruption (entry dropped): ${c}`),
    ),
    ...converted.flatMap((c) => formatAgentWarnings(c)).map((w) => hygieneWarning(w)),
    ...discoverWarnings.map((w) => discoveryWarning(w)),
  ];

  // Step 5: AS-9 noop short-circuit. Nothing to write AND no previous
  // entries to preserve/clean up -- never materialize agents/ or
  // agents-index.json.
  if (converted.length === 0 && previousEntries.length === 0) {
    return {
      kind: "noop",
      result: {
        stagedNames: Object.freeze([]),
        recorded: Object.freeze([]),
        warnings: Object.freeze(aggregatedWarnings),
        failed: Object.freeze([]),
        notices: Object.freeze([]),
      },
    };
  }

  // Step 6: AG-5 foreign-content SOFT-FAIL (W-08 / B-08 / D-06 corollary).
  // For each previous index entry, check its on-disk targetPath. If foreign
  // content is present, surface via failed[] (NOT throw); preserve the
  // index row so commit can keep recording it.
  const ag5Failures: UnstageAgentFailure[] = [];
  const safePreviousEntries: AgentsIndexRow[] = [];
  const foreignPreservedEntries: AgentsIndexRow[] = [];
  for (const entry of previousEntries) {
    // eslint-disable-next-line no-await-in-loop -- bounded by this plugin's prior agents, one ownership read each
    const safety = await isOwnedAgentFile(entry.targetPath);
    if (safety.ok) {
      safePreviousEntries.push(entry);
    } else {
      ag5Failures.push({
        generatedName: entry.generatedName,
        targetPath: entry.targetPath,
        reason: safety.reason,
      });
      foreignPreservedEntries.push(entry);
    }
  }

  // Step 7: write staged files into <extensionRoot>/agents-staging/<uuid>/.
  const stagingDir = path.join(locations.agentsStagingDir, randomUUID());
  await mkdir(stagingDir, { recursive: true });

  const stagedFilePaths: { from: string; to: string }[] = [];
  const newEntries: AgentsIndexRow[] = [];

  try {
    await assertPathInside(locations.agentsStagingDir, stagingDir, "agents staging dir");

    for (const { agent: c, recorded: grantForms, memoryForm, types, mcpDenials } of conversions) {
      // D-PO5-04: the form that the file holds. The text of the agent follows the
      // block of either form.
      const held = memoryForm ?? c;
      const content = held.frontmatter + c.fileContent.slice(c.frontmatter.length);
      const stagedFile = path.join(stagingDir, c.generatedName + ".md");
      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      await assertPathInside(stagingDir, stagedFile, "staged agent file");
      const targetFile = path.join(locations.agentsDir, c.generatedName + ".md");
      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      await assertPathInside(locations.agentsDir, targetFile, "agent target path");

      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      await writeFile(stagedFile, content, "utf8");
      stagedFilePaths.push({ from: stagedFile, to: targetFile });

      // Step 8: build new index entry.
      const entry: AgentsIndexRow = {
        plugin: pluginName,
        marketplace: marketplaceName,
        sourceAgent: c.sourceName,
        generatedName: c.generatedName,
        declaredName: c.declaredName,
        sourcePath: c.sourcePath,
        targetPath: targetFile,
        sourceHash: c.sourceHash,
        ...optionalOriginalModel(c.originalModel),
        ...types,
        ...(mcpDenials.length > 0 && { mcpDenials }),
        ...(c.optionBody !== undefined && { optionBody: c.optionBody }),
        droppedFields: [...c.droppedFields],
        droppedTools: [...held.droppedTools],
        warnings: [...held.warnings],
        ...grantForms,
        ...(memoryForm !== undefined && { memoryForm }),
      };
      newEntries.push(entry);
    }
  } catch (err) {
    throw appendLeakToError(err, await cleanupStaging(ops, stagingDir, "agents staging directory"));
  }

  // Step 9: assemble the result. recorded[] is the W-05 record the
  // orchestrator reads to populate state.json.installs.
  const recorded: StagedAgentRecord[] = newEntries.map((e) => ({
    generatedName: e.generatedName,
    sourcePath: e.sourcePath,
    targetPath: e.targetPath,
  }));

  const result: StageAgentsCommitResult = {
    stagedNames: Object.freeze(newEntries.map((e) => e.generatedName)),
    recorded: Object.freeze(recorded),
    warnings: Object.freeze(aggregatedWarnings),
    failed: Object.freeze(ag5Failures),
    notices: Object.freeze(
      conversions.flatMap(({ memoryForm }) =>
        memoryForm === undefined
          ? []
          : leftOutNotices({ scope: locations.scope, plugin: pluginName }, memoryForm),
      ),
    ),
  };

  return {
    kind: "staged",
    locations,
    stagingDir,
    result,
    previousEntries: Object.freeze(safePreviousEntries),
    foreignPreservedEntries: Object.freeze(foreignPreservedEntries),
    otherEntries: Object.freeze(otherEntries),
    newEntries: Object.freeze(newEntries),
    stagedFilePaths: Object.freeze(stagedFilePaths),
  };
}

function optionalOriginalModel(originalModel: string | undefined): { originalModel?: string } {
  return originalModel === undefined ? {} : { originalModel };
}

/**
 * Format a single ConvertedAgent's warnings + dropped-fields/tools summary
 * into the flat array the orchestrator surfaces to the user.
 */
function formatAgentWarnings(converted: ConvertedAgent): string[] {
  const out: string[] = [];
  for (const w of converted.warnings) {
    out.push(`[${converted.sourceName}] ${w}`);
  }

  // #179: fields with a targeted warning of their own (already in
  // converted.warnings) stay off the generic summary line.
  const summarizedDropped = converted.droppedFields.filter((f) => !GUIDED_DROPPED_FIELDS.has(f));
  if (summarizedDropped.length > 0) {
    out.push(`[${converted.sourceName}] dropped fields: ${summarizedDropped.join(", ")}`);
  }

  if (converted.droppedTools.length > 0) {
    out.push(`[${converted.sourceName}] dropped tools: ${converted.droppedTools.join(", ")}`);
  }

  return out;
}

/**
 * RINST-01 / D-18-15: which previous index rows a commit replaces, and which
 * it keeps. By default only the rows whose files this plugin still owns are
 * replaced; the AG-5 rows (this plugin's own agent files whose bytes a user
 * changed) stay on disk and in the index. `force` is reinstall's repair
 * overwrite: it also replaces the AG-5 rows whose `generatedName` this
 * staging produces (D-PL1-15), but only when the row's `targetPath` is the
 * path this staging writes for that name. A staged-name row that points
 * anywhere else, as a hand-edited index can, stays in the index with its file.
 * Any other AG-5 row, such as one the user named by hand, keeps its file and
 * its row, as an unforced commit keeps it. A kept row whose target equals a
 * new entry's target makes the commit refuse before it removes anything. A
 * file no index row names is never in either set.
 */
function partitionPreviousEntries(
  prepared: PreparedAgentsStaged,
  options: { readonly force?: boolean } | undefined,
): { readonly replaced: readonly AgentsIndexRow[]; readonly kept: readonly AgentsIndexRow[] } {
  if (options?.force !== true) {
    return { replaced: prepared.previousEntries, kept: prepared.foreignPreservedEntries };
  }

  const stagedTargets = new Map(
    prepared.newEntries.map((entry) => [entry.generatedName, entry.targetPath]),
  );
  const isOverwritten = (entry: AgentsIndexRow): boolean =>
    stagedTargets.get(entry.generatedName) === entry.targetPath;
  return {
    replaced: [
      ...prepared.previousEntries,
      ...prepared.foreignPreservedEntries.filter(isOverwritten),
    ],
    kept: prepared.foreignPreservedEntries.filter((entry) => !isOverwritten(entry)),
  };
}

/**
 * PI-6 / NFR-10: the refusals `commitPreparedAgents` makes before it removes
 * anything. A forced commit refuses a previous row whose target escapes
 * `<scopeRoot>/agents/`, and every commit refuses a new target that holds a
 * file no replaced index row names.
 *
 * NFR-3: a caller that writes an intent mark before it commits (the shared
 * update and reinstall swap) runs this first, so the refusal aborts the
 * prepared handles and changes nothing. The commit runs it again.
 */
export async function assertAgentCommitTargets(
  prepared: PreparedAgentsStaging,
  options?: { readonly force?: boolean },
): Promise<void> {
  if (prepared.kind === "noop") {
    return;
  }

  const previous = partitionPreviousEntries(prepared, options);
  await assertForcedTargetsContained(prepared, previous, options);
  const previousTargets = new Set(previous.replaced.map((entry) => entry.targetPath));
  for (const entry of prepared.newEntries) {
    // eslint-disable-next-line no-await-in-loop -- the first non-previous target throws before any rm
    if (!previousTargets.has(entry.targetPath) && (await pathExists(entry.targetPath))) {
      throw new AgentTargetOccupiedError(entry.targetPath);
    }
  }
}

/**
 * NFR-10 / RINST-01: every row a forced commit replaces must resolve inside
 * `<scopeRoot>/agents/` before anything is removed; a hand-edited index, or
 * a project `.pi/` moved with absolute paths in it, would otherwise point the
 * removal at any file. The AG-5 rows it replaces sit at a path this staging
 * writes (D-PL1-15), so the check matters for the owned rows: their marker
 * says the file is a generated agent, not where that file lives.
 */
async function assertForcedTargetsContained(
  prepared: PreparedAgentsStaged,
  previous: { readonly replaced: readonly AgentsIndexRow[] },
  options: { readonly force?: boolean } | undefined,
): Promise<void> {
  if (options?.force !== true) {
    return;
  }

  for (const entry of previous.replaced) {
    // eslint-disable-next-line no-await-in-loop -- the first escaping row throws before any removal
    await assertPathInside(prepared.locations.agentsDir, entry.targetPath, "previous agent file");
  }
}

/**
 * Phase 2: reject occupied new targets before removing old owned files,
 * rename staged files into <scopeRoot>/agents/, persist the index, clean up.
 *
 * `options.force` is reinstall's repair overwrite (RINST-01, D-18-15): the
 * plugin's own user-edited previous agent files that this staging writes
 * again, at the same path, are replaced and their preserved index rows
 * dropped. A preserved row with a staged name and another path keeps its row
 * and file; any other preserved row keeps its file and row
 * (D-PL1-15). `update` and install never pass it. A file at
 * a new target that no index row names is refused with or without it (PI-6).
 *
 * If deletion, rename or index persistence fails, the index still describes
 * the OLD entries. Newly renamed files are moved back to staging and cleaned
 * up so their unrecorded new names cannot block retry. Previous owned files
 * may be missing; prepare and commit tolerate that state and regenerate them.
 *
 * Returns the staging-cleanup leak (if any) so the caller can surface it
 * via warnings[] rather than dropping it.
 */
export async function commitPreparedAgents(
  ops: RemovalOps,
  prepared: PreparedAgentsStaging,
  options?: { readonly force?: boolean },
): Promise<string | undefined> {
  if (prepared.kind === "noop") {
    return undefined;
  }

  const previous = partitionPreviousEntries(prepared, options);

  // TR-07: Step 1 is retry-safe by construction. The Promise.all
  // rm loop pre-removes OLD plugin-owned targets; ENOENT means "already gone"
  // -- the only way ENOENT can fire is if a prior partial commit already
  // removed the target before crashing, in which case the second pass is a
  // no-op and step 2 proceeds with the new rename. This is the self-heal
  // property documented at the function JSDoc above (the index pointing at
  // the OLD targetPaths plus step-1 ENOENT tolerance closes the retry loop).
  // The loop stays parallel here because step 1 has no source to roll back
  // to -- this commit keeps no backup of those files, so rollback would have
  // nothing to restore. The kept rows (foreignPreservedEntries, minus the
  // re-produced ones when forced) are INTENTIONALLY excluded -- those targets
  // stay untouched on disk and their rows stay in the index.
  try {
    // The backstop for a file that appeared after the caller's own probe.
    await assertAgentCommitTargets(prepared, options);
    await Promise.all(
      previous.replaced.map(async (entry) => {
        try {
          await rm(entry.targetPath);
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
            throw err;
          }
        }
      }),
    );
  } catch (err) {
    throw appendLeakToError(
      err,
      await cleanupStaging(ops, prepared.stagingDir, "agents staging directory"),
    );
  }

  // Step 2: mkdir <scopeRoot>/agents/ + sequential rename staged -> target.
  // TR-01: Sequential so we can track completed renames and reverse them on
  // a partial failure: spread-before-reverse to avoid in-place mutation,
  // per-pair try/catch into a leaks[] string array, and the rollback loop
  // NEVER throws.
  const completedRenames: { from: string; to: string }[] = [];
  try {
    await mkdir(prepared.locations.agentsDir, { recursive: true });
    for (const pair of prepared.stagedFilePaths) {
      // eslint-disable-next-line no-await-in-loop -- TR-01: one rename at a time so rollback knows which landed
      await rename(pair.from, pair.to);
      completedRenames.push(pair);
    }

    // Step 3: publish ownership only after all files land. Persistence belongs
    // inside the rename rollback boundary so an index failure cannot leave
    // newly claimed names on disk without their ownership records.
    await saveAgentsIndex(prepared.locations, {
      schemaVersion: 1,
      agents: [...prepared.otherEntries, ...prepared.newEntries, ...previous.kept],
    });
  } catch (err) {
    // Reverse-walk completed renames -- restore each back to staging. The
    // rollback loop NEVER throws; rollback failures accumulate into
    // rollbackLeaks[] for surfacing via appendLeaks below.
    // fallow-ignore-next-line code-duplication -- reviewed: the agents and commands bridges keep the same TR-01/TR-05 commit-and-rollback shape on purpose, so each rollback contract stays beside the commit it protects
    const rollbackLeaks: string[] = [];
    for (const pair of [...completedRenames].reverse()) {
      try {
        // eslint-disable-next-line no-await-in-loop -- rollback walks completed renames in reverse
        await rename(pair.to, pair.from);
      } catch (rollbackErr) {
        rollbackLeaks.push(
          `failed to roll back agent rename ${pair.to} -> ${pair.from}: ${errorMessage(rollbackErr)}`,
        );
      }
    }

    // Surface BOTH original err AND rollback leaks AND staging-cleanup leak
    // via appendLeaks (sequential-cause chain; preserves Error.cause for the
    // rendering owned by shared/notification-grammar.ts). Use appendLeaks here, NOT
    // ManualRecoveryError -- commit-path leaks are transient IO.
    throw appendLeaks(err, [
      ...rollbackLeaks,
      await cleanupStaging(ops, prepared.stagingDir, "agents staging directory"),
    ]);
  }

  // Step 4: best-effort cleanup. Returns leak message (if any) for caller
  // to surface in warnings[]; never throws.
  return cleanupStaging(ops, prepared.stagingDir, "agents staging directory");
}

/**
 * Cleanup-only path. Use when the caller decides not to commit (e.g.
 * saveState failed after prepare). The scoped agents dir is left
 * untouched. Returns the staging-cleanup leak (if any) for the caller to
 * surface.
 */
export async function abortPreparedAgents(
  ops: RemovalOps,
  prepared: PreparedAgentsStaging,
): Promise<string | undefined> {
  if (prepared.kind === "noop") {
    return undefined;
  }

  return cleanupStaging(ops, prepared.stagingDir, "agents staging directory");
}
