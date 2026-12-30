// bridges/workflows/stage.ts
//
// WorkflowsBridge: prepare / commit / abort.
//
// Storage layout:
//   - Staging:   <the scope's workflow staging directory>/<uuid>/<plugin>:<name>.json
//   - Target:    <the scope's saved directory>/<plugin>:<name>.json
//
// For the user scope both sit under the engine's storage root; for a project
// both sit under its `.pi/` (D-LOC-01).
//
// Only the bundle composes that target. This file never joins a name onto the
// saved directory itself -- it asks `locations.workflowArtifactPath(name)`,
// which runs assertSafeName and assertPathInside first. The saved directory is
// named here exactly once, to create it (see the commit path), and that is not
// a name join.
//
// Filenames carry the literal colon (`:`) in the basename, matching the
// commands bridge. POSIX targets allow this; Windows is explicitly not
// targeted, and the host engine's own saved-name rule forbids only "/", "\"
// and NUL.
//
// WPTH-05: staging lies on the same filesystem as the target, so the commit can
// link or rename atomically (NFR-1). User scope: a sibling of the saved
// directory under the engine's root (`workflowsHomeDir`), because the
// extension's own writable root can live on a different filesystem and make
// both fail with EXDEV. Project scope: `<extensionRoot>/workflows-staging`,
// while the saved directory is `<cwd>/.pi/workflows/saved`; both are inside
// the project's `.pi/`.
//
// WBRG-04: the commit changes a directory the engine scans only by whole
// entries: it links, renames, or unlinks a file. Envelope bytes are written
// exclusively into the staging root, so an engine scan running concurrently
// with a commit reads either no file at all or a complete envelope -- never a
// partial one.
//
// The house JSON writer in `shared/atomic-json.ts` is deliberately NOT used
// here: its own header scopes it to files that participate in the state guard,
// and it would land the envelope directly at its final path with nothing left
// to unstage, which dissolves the reason staging sits where it does.
//
// This is the first bridge that writes third-party EXECUTABLE code. The script
// bytes are copied verbatim -- never reformatted, transpiled, minified,
// re-encoded or line-ending-normalized -- because any silent edit changes what
// runs while still looking like a faithful copy. Nothing here evaluates them.
// The claim holds for a reason enforced upstream, not by assertion: discovery
// refuses any file whose bytes do not survive a UTF-8 round trip, so a decode
// that would substitute U+FFFD produces a soft-fail rather than a mutated
// envelope (`discover.ts::readScriptSource`).

import { randomUUID } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { componentPrefix } from "../../domain/name.ts";
import { WorkflowTargetOccupiedError } from "../../shared/errors-bridges.ts";
import {
  appendLeakToError,
  appendLeaks,
  errorMessage,
  isErrnoException,
} from "../../shared/errors.ts";
import { cleanupStaging, createRemovalOps, pathExists } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { discoveryWarning } from "../../shared/staging-warnings.ts";

import { discoverPluginWorkflows } from "./discover.ts";
import { publishWithoutReplace, unpublishLinked } from "./publish.ts";

import type { AdmittedWorkflow } from "../../domain/workflow-script.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { PublishOutcome } from "./publish.ts";
import type {
  CommitWorkflowsOptions,
  DiscoveredWorkflow,
  PreparedWorkflowsStaged,
  PreparedWorkflowsStaging,
  StageWorkflowsInput,
  WorkflowEnvelope,
} from "./types.ts";

const STAGING_LABEL = "workflows staging directory";

/** The one verdict arm that carries a `generatedName`, and so the one that stages. */
function admittedVerdict(
  discovered: DiscoveredWorkflow,
): (AdmittedWorkflow & { readonly source: string }) | undefined {
  const { verdict } = discovered;

  if (verdict.outcome !== "named") {
    return undefined;
  }

  return { ...verdict, source: discovered.source };
}

/**
 * WBRG-01: the envelope, built from ONE variable for both the file name and
 * the `name` field so the two can never diverge.
 *
 * The key order of the object literal is the key order of the serialized
 * bytes, so it is fixed here rather than left to an accident of construction:
 * `name`, `description`, `script`.
 *
 * `description` is included only when the verdict carries one. Under
 * `exactOptionalPropertyTypes` an optional key must not be assigned
 * `undefined`, and the engine synthesizes its own fallback at registration, so
 * a conditional spread that OMITS the key is both the typed and the truthful
 * answer -- a description invented here would be indistinguishable from a
 * declared one.
 */
function buildEnvelope(admitted: AdmittedWorkflow & { readonly source: string }): WorkflowEnvelope {
  return {
    name: admitted.generatedName,
    ...(admitted.description === undefined ? {} : { description: admitted.description }),
    script: admitted.source,
  };
}

/**
 * CR-01 / WR-06: the generated `names` whose target is already occupied by
 * content this plugin does not own.
 *
 * The ownership test is the same one `assertTargetsUnoccupied` applies at
 * commit, restated for a moment when nothing has been displaced yet: a target
 * that exists is foreign UNLESS its name is one this plugin previously placed,
 * in which case the commit displaces it before the occupancy check ever sees
 * it. Nothing is read, opened or modified -- `pathExists` is an `lstat`.
 *
 * This exists for a caller that must refuse BEFORE it records a name.
 * `assertTargetsUnoccupied` protects the file; it cannot protect the RECORD,
 * because a name already written into the owned inventory is a name a later
 * `unstage` unlinks by fiat, whatever the commit that followed it did. An
 * update, and the preview of an install, ask it before they stage anything too,
 * so a taken name is found before a dependency moves (D-SI-02).
 *
 * IN-02: probing here adds no prepare-stage failure mode, on the install path
 * or the update one. `pathExists` re-raises anything that is not ENOENT /
 * ENOTDIR, but prepare resolves the same leaf through `workflowArtifactPath`
 * before it writes the staged file, and the `assertPathInside` walk inside it
 * lstats the leaf and re-raises everything but ENOENT.
 */
export async function unownedWorkflowNames(
  locations: ScopedLocations,
  names: readonly string[],
  previousNames: readonly string[],
): Promise<readonly string[]> {
  const previous = new Set(previousNames);
  const foreign: string[] = [];

  for (const name of names) {
    if (previous.has(name)) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- bounded by the plugin's workflows, one path check each
    if (await pathExists(await locations.workflowArtifactPath(name))) {
      foreign.push(name);
    }
  }

  return foreign;
}

/**
 * Stage workflow envelopes into a fresh `<workflowsStagingDir>/<uuid>/` tree.
 * `commitPreparedWorkflows` places the files in the saved directory.
 *
 * The four-step ordering is the contract: discover, materialization gate,
 * staging root, per-file write.
 *
 * Returns a `kind: "noop"` short-circuit when nothing is admitted AND there
 * are no previous names: nothing to stage and nothing to remove, so creating
 * the staging directory would be wasteful -- and would bring the host engine's
 * storage root into existence for a plugin that ships no workflows (WPTH-05).
 */
export async function prepareStageWorkflows(
  input: StageWorkflowsInput,
): Promise<PreparedWorkflowsStaging> {
  const { locations, pluginName, resolved } = input;
  const previousNames = input.previousWorkflowNames ?? [];
  const { discovered, warnings: discoverWarnings } = await discoverPluginWorkflows({
    pluginName: componentPrefix(pluginName, resolved),
    resolved,
    // WR-09: this pass writes to the user's disk, so its soft-fail phrases
    // report what happened rather than what would.
    tense: "install",
  });

  // Discovery already keeps one script per generated name (D-PG8-07), so each
  // admitted verdict names its own target file.
  const admitted = discovered.map(admittedVerdict).filter((verdict) => verdict !== undefined);

  if (admitted.length === 0 && previousNames.length === 0) {
    return {
      kind: "noop",
      result: {
        stagedNames: Object.freeze([] as const),
        warnings: Object.freeze(discoverWarnings.map(discoveryWarning)),
        unownedNames: Object.freeze([] as const),
      },
    };
  }

  const stagingRoot = path.join(locations.workflowsStagingDir, randomUUID());
  // WPTH-04: the boundary is the scope's `workflowsHomeDir`, not the staging
  // directory. `assertPathInside` trusts its own boundary and starts the
  // symlink walk at it, so anchoring on `workflowsStagingDir` would skip an
  // lstat of the one segment an attacker could have replaced with a symlink,
  // leaving a check that cannot fail. Anchoring one level up lstats the
  // staging directory itself. The check runs BEFORE the `mkdir`, because
  // `mkdir` with `recursive: true` follows a symlinked parent -- a refusal
  // that fires after the write has already happened refuses nothing.
  await assertPathInside(locations.workflowsHomeDir, stagingRoot, "workflows staging root");
  await mkdir(stagingRoot, { recursive: true });

  const renamePairs: { name: string; from: string; to: string }[] = [];
  const stagedNames: string[] = [];
  let unownedNames: readonly string[];

  try {
    for (const verdict of admitted) {
      const stagedFile = path.join(stagingRoot, `${verdict.generatedName}.json`);
      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      await assertPathInside(stagingRoot, stagedFile, "staged workflow file");

      // WPTH-04: the target comes from the bundle's sole composer, which runs
      // its own assertSafeName + assertPathInside. Recomputing the join here
      // would put a second, unguarded composer in the tree.
      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      const targetFile = await locations.workflowArtifactPath(verdict.generatedName);

      // eslint-disable-next-line no-await-in-loop -- staging cleanup in the catch needs no write in flight
      await writeFile(stagedFile, `${JSON.stringify(buildEnvelope(verdict), null, 2)}\n`, "utf8");

      renamePairs.push({ name: verdict.generatedName, from: stagedFile, to: targetFile });
      stagedNames.push(verdict.generatedName);
    }

    unownedNames = await unownedWorkflowNames(locations, stagedNames, previousNames);
  } catch (err) {
    throw appendLeakToError(
      err,
      await cleanupStaging(createRemovalOps(), stagingRoot, STAGING_LABEL),
    );
  }

  return {
    kind: "staged",
    locations,
    stagingRoot,
    result: {
      stagedNames: Object.freeze(stagedNames),
      warnings: Object.freeze(discoverWarnings.map(discoveryWarning)),
      unownedNames: Object.freeze([...unownedNames]),
    },
    _previousNames: Object.freeze([...previousNames]),
    _renamePairs: Object.freeze(renamePairs),
  };
}

/**
 * The subdirectory of the staging root that previous targets are moved into on
 * the re-stage path. A directory rather than a name prefix: staged envelopes
 * are direct children of the staging root and always carry the `.json` suffix,
 * so a suffix-less directory name cannot collide with one whatever the plugin
 * is called.
 */
export const DISPLACED_DIR = ".previous";

/**
 * One previous envelope moved aside by `displacePreviousTargets`: `from` is the
 * target it was displaced from, `to` its resting place under the staging root.
 * The commit's rollback reads both to restore it.
 */
interface DisplacedMove {
  readonly from: string;
  readonly to: string;
}

/**
 * Move every previously-named target aside into the staging root, recording
 * the moves so a failed commit can put them back.
 *
 * The previous targets are NOT unlinked. A bare unlink is unrecoverable: the
 * rollback below can only reverse placements and moves, so a commit that failed after the
 * removals would leave the saved directory holding neither the previous
 * envelopes nor the new ones. The skills, commands, and agents commits
 * unlink their previous targets instead; a failure after those removals is
 * reported as `rollback partial`, and running the command again repairs it
 * (D-18-10).
 *
 * CR-01: `displaced` is OWNED BY THE CALLER and mutated in place, so a move
 * already made is visible to the rollback even when a LATER name throws. A
 * local list returned by value is lost on that throw, which leaves the caller
 * believing nothing was displaced -- it then skips the restore loop and lets
 * the staging cleanup delete the only surviving copy of every envelope moved
 * before the failure.
 *
 * ENOENT-tolerant: a previous name with no file behind it (a prior install
 * that never finished its commit) is simply not displaced.
 */
async function displacePreviousTargets(
  prepared: PreparedWorkflowsStaged,
  displaced: DisplacedMove[],
): Promise<void> {
  if (prepared._previousNames.length === 0) {
    return;
  }

  const displacedRoot = path.join(prepared.stagingRoot, DISPLACED_DIR);
  await mkdir(displacedRoot, { recursive: true });

  for (const name of prepared._previousNames) {
    // The bundle's sole composer runs assertSafeName + assertPathInside, so
    // by the time the aside path is joined the name is known to carry no
    // separator and no traversal segment. The second check is the same
    // defense-in-depth the staged-file join above takes.
    // eslint-disable-next-line no-await-in-loop -- rollback reverses only the moves already recorded
    const target = await prepared.locations.workflowArtifactPath(name);
    const aside = path.join(displacedRoot, `${name}.json`);
    // WPTH-04: anchored on the staging ROOT, not on `displacedRoot`. The same
    // reasoning as the staging join above, one level further down:
    // `assertPathInside` trusts its own boundary and starts the walk at it, so
    // anchoring on `displacedRoot` would never lstat the `.previous` segment.
    // That segment is a FIXED, predictable name -- a softer target than the
    // random staging root -- and `mkdir` with `recursive: true` follows a link
    // planted at it silently, which would send a displaced envelope to a
    // directory of the planter's choosing.
    // eslint-disable-next-line no-await-in-loop -- rollback reverses only the moves already recorded
    await assertPathInside(prepared.stagingRoot, aside, "displaced previous workflow file");

    try {
      // eslint-disable-next-line no-await-in-loop -- rollback reverses only the moves already recorded
      await rename(target, aside);
      // Recorded immediately, so a throw on any later name still leaves this
      // move reversible.
      displaced.push({ from: target, to: aside });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
        throw err;
      }
    }
  }
}

/**
 * WR-06 / PI-6: refuse any target path still occupied once the displacement
 * has run. Such a path is FOREIGN by construction -- `displacePreviousTargets`
 * moved every name in `_previousNames` aside one statement earlier -- so this
 * needs none of the sibling bridges' three-arm owned/orphan/foreign policy;
 * their owned and orphan arms are unreachable here. The saved directory is
 * shared with the user's own hand-saved workflows and with every other plugin,
 * and the `<plugin>:` prefix namespaces a name without granting ownership of
 * it, so replacing what is there would destroy work nobody consented to
 * giving this plugin.
 *
 * The whole set is checked BEFORE the first placement rather than per
 * iteration, so a refusal here provably places nothing and the caller's
 * `onPlaced` report comes back empty. A per-iteration check would place the
 * earlier names first and then reverse them, which reaches the same end state
 * only if every reversal succeeds -- checking first removes the reversal from
 * the path entirely. A name that is taken after this check is refused by
 * `publishPairs`.
 */
async function assertTargetsUnoccupied(
  pairs: PreparedWorkflowsStaged["_renamePairs"],
  opts: CommitWorkflowsOptions | undefined,
): Promise<void> {
  for (const pair of pairs) {
    // eslint-disable-next-line no-await-in-loop -- the first occupied target throws before any placement
    if (await pathExists(pair.to)) {
      // eslint-disable-next-line no-await-in-loop -- asked once, for the name the refusal reports
      throw await occupiedError(pair.name, opts);
    }
  }
}

async function occupiedError(
  workflow: string,
  opts: CommitWorkflowsOptions | undefined,
): Promise<WorkflowTargetOccupiedError> {
  return new WorkflowTargetOccupiedError(workflow, (await opts?.holderOf?.(workflow)) ?? "unknown");
}

/** One envelope this commit placed, and how, because each way is reversed differently. */
interface PlacedPair {
  readonly name: string;
  readonly from: string;
  readonly to: string;
  readonly outcome: PublishOutcome;
}

/**
 * Places the staged envelopes one at a time (D-SI-02). If publication detects
 * an occupied name, the commit fails with the same error as
 * `assertTargetsUnoccupied`. See `publishWithoutReplace` for the race when
 * the file system refuses hard links.
 *
 * `placed` is OWNED BY THE CALLER, for the reason CR-01 gives on
 * `displacePreviousTargets`: a throw on a later name must not lose it.
 */
async function publishPairs(
  pairs: PreparedWorkflowsStaged["_renamePairs"],
  placed: PlacedPair[],
  opts: CommitWorkflowsOptions | undefined,
  publish: typeof publishWithoutReplace,
): Promise<void> {
  for (const pair of pairs) {
    try {
      // eslint-disable-next-line no-await-in-loop -- TR-01: one placement at a time so rollback knows which landed
      const outcome = await publish(pair.from, pair.to);
      placed.push({ ...pair, outcome });
    } catch (error: unknown) {
      if (isErrnoException(error) && error.code === "EEXIST") {
        // eslint-disable-next-line no-await-in-loop -- asked once, for the name the refusal reports
        throw await occupiedError(pair.name, opts);
      }

      throw error;
    }
  }
}

/** A target that the rollback could not clear. */
interface LeftTarget {
  readonly name: string;
  readonly to: string;
  /** Whether the target holds this commit's envelope, not a file that took its name. */
  readonly own: boolean;
  readonly message: string;
}

/** Takes back a placement that answered `renamed`, in the shape of `unpublishLinked`. */
async function renameBack(from: string, to: string): Promise<boolean> {
  await rename(to, from);
  return true;
}

/**
 * Takes `placed` back, newest first, and answers the targets it left. A linked
 * target that another file replaced is left alone (D-SI-02). A target that is
 * gone already counts as taken back. Never throws.
 */
async function reversePlaced(placed: readonly PlacedPair[]): Promise<LeftTarget[]> {
  const left: LeftTarget[] = [];
  for (const { name, from, to, outcome } of [...placed].reverse()) {
    const takeBack = outcome === "linked" ? unpublishLinked : renameBack;
    try {
      // eslint-disable-next-line no-await-in-loop -- rollback walks the placed pairs in reverse
      if (!(await takeBack(from, to))) {
        left.push({
          name,
          to,
          own: false,
          message: `workflow "${name}" stays in place, because another file took its name`,
        });
      }
    } catch (error: unknown) {
      // A target that cannot be looked up may still hold the envelope.
      // eslint-disable-next-line no-await-in-loop -- asked once, for the target that failed
      const stillThere = await pathExists(to).catch(() => true);
      if (!stillThere) {
        continue;
      }

      left.push({
        name,
        to,
        own: true,
        message: `failed to roll back workflow placement ${to}: ${errorMessage(error)}`,
      });
    }
  }

  return left;
}

/**
 * Puts the displaced previous envelopes back, newest first. Never throws:
 * `restored` holds the targets that have their previous envelope again, and
 * `unrestored` one message for each that does not.
 *
 * `ownTargets` are the targets that still hold this commit's own envelope.
 * Only those are replaced. At any other target a file can only be another
 * process's, so the previous envelope stays in staging (D-SI-02).
 */
async function restoreDisplaced(
  displaced: readonly DisplacedMove[],
  ownTargets: ReadonlySet<string>,
  publish: typeof publishWithoutReplace,
): Promise<{ readonly restored: ReadonlySet<string>; readonly unrestored: readonly string[] }> {
  const restored = new Set<string>();
  const unrestored: string[] = [];
  for (const move of [...displaced].reverse()) {
    const restore = ownTargets.has(move.from) ? rename : publish;
    try {
      // eslint-disable-next-line no-await-in-loop -- restores displaced files newest first, after the reversal
      await restore(move.to, move.from);
      restored.add(move.from);
    } catch (error: unknown) {
      unrestored.push(
        `failed to restore previous workflow envelope ${move.from}; the only copy is at ` +
          `${move.to} -- move it back by hand before retrying: ${errorMessage(error)}`,
      );
    }
  }

  return { restored, unrestored };
}

/**
 * Commit a prepared staging into the saved directory. Moves any
 * previously-named target files aside into the staging root (re-stage path --
 * ENOENT-tolerant), then places each staged file at its target in discovery
 * order with `publish`. Finally cleans up the
 * staging directory -- which is what discards the displaced previous envelopes
 * and the staged names of linked files; if cleanup fails, returns the leak
 * message string so the caller can surface it via `appendLeakToError` without
 * losing the install's success state.
 *
 * On a mid-sequence failure the completed placements are taken back and the
 * displaced previous envelopes are restored to their targets, so the saved
 * directory ends the way it started, plus any file that another process put at
 * one of the names. The rollback loops NEVER throw; their failures are
 * surfaced via `appendLeaks`.
 *
 * CR-01: the staging cleanup is SKIPPED when a restore failed, because the
 * staging root is where the only surviving copy of that previous envelope
 * lives. Deleting it would complete the data loss the restore loop just failed
 * to prevent -- the outcome the displace-rather-than-unlink design exists to
 * make impossible. The leak names the path that HOLDS the bytes, not the one
 * they were headed for.
 *
 * WR-01 / WR-02: `opts.onPlaced` reports the names left at their targets, on
 * every path including the throw. That report -- not the type of the thrown
 * error -- is what a caller's removal payload must be built from.
 *
 * Only files named in `_previousNames` are touched. That list comes from this
 * extension's own prior install record, and nothing else in the directory is
 * enumerated, read, moved or unlinked -- the saved directory is shared with the
 * user's own hand-saved workflows and with every other plugin, and only the
 * `<plugin>:` prefix namespaces it. WR-06: a target path still occupied once
 * the displacement has run holds content this plugin does not own, and the
 * commit REFUSES it by name rather than replacing it.
 *
 * Returns `undefined` on a successful commit (or for a noop). Returns the leak
 * message when staging cleanup fails.
 */
export async function commitPreparedWorkflows(
  prepared: PreparedWorkflowsStaging,
  opts?: CommitWorkflowsOptions,
  publish: typeof publishWithoutReplace = publishWithoutReplace,
): Promise<string | undefined> {
  const reportPlaced = (names: readonly string[]): void => {
    opts?.onPlaced?.(Object.freeze([...names]));
  };

  if (prepared.kind === "noop") {
    reportPlaced([]);
    return undefined;
  }

  const placed: PlacedPair[] = [];
  // Declared out here so a displacement that throws part-way through still
  // hands the rollback below the moves it already made (CR-01).
  const displaced: DisplacedMove[] = [];

  try {
    // WPTH-04: the same anchor the staging root takes above, for its sibling.
    // `workflowArtifactPath` trusts `workflowsSavedDir` as its own boundary, so
    // nothing else lstats the `saved` segment (or the `workflows` level above
    // it for a project), and `mkdir` with `recursive: true` follows a link
    // planted at any of them. Anchoring on `workflowsHomeDir` walks every one
    // of those segments, and the check runs BEFORE the `mkdir` for the reason the
    // staging check does: a refusal after the write refuses nothing.
    await assertPathInside(
      prepared.locations.workflowsHomeDir,
      prepared.locations.workflowsSavedDir,
      "workflows saved directory",
    );

    // Lazy-create: for project scope this creates the `workflows/saved`
    // levels too. The engine's own directory helper does the same, so we are
    // not racing it into an inconsistent state.
    await mkdir(prepared.locations.workflowsSavedDir, { recursive: true });

    await displacePreviousTargets(prepared, displaced);

    await assertTargetsUnoccupied(prepared._renamePairs, opts);

    await publishPairs(prepared._renamePairs, placed, opts, publish);
  } catch (err) {
    const left = await reversePlaced(placed);
    const own = left.filter((target) => target.own);

    // Restore AFTER the new envelopes are taken back: a replaced name has the
    // same target path in both lists, and restoring first would put the
    // previous envelope back only for the reversal to remove it again.
    const { restored, unrestored } = await restoreDisplaced(
      displaced,
      new Set(own.map(({ to }) => to)),
      publish,
    );

    // CR-01: never remove the staging root while it still holds the only copy
    // of a previous envelope. `cleanupStaging` is a recursive rm and `.previous/`
    // is inside it, so cleaning up here would delete the bytes the restore loop
    // above just reported it could not put back.
    const cleanupLeak =
      unrestored.length > 0
        ? `left ${STAGING_LABEL} at ${prepared.stagingRoot} in place: it still holds ` +
          `${unrestored.length} unrestored previous workflow envelope(s)`
        : await cleanupStaging(createRemovalOps(), prepared.stagingRoot, STAGING_LABEL);

    // CR-02: a target the restore loop reclaimed no longer holds this commit's
    // envelope, whatever the reversal reported. A replaced name has ONE target
    // path in both lists, so a failed reversal followed by a successful restore
    // leaves the PREVIOUS envelope there -- nothing is stranded and the failed
    // reversal cost nothing.
    //
    // Both channels leave such a name out. Reporting it hands the caller a
    // removal payload that deletes the bytes the rollback just recovered, and
    // naming it in the leak text tells an operator to do the same by hand --
    // these strings are the manual-recovery instructions, as the restore leak
    // above says in as many words.
    //
    // D-SI-02: a target that another file took is only in the text. The caller
    // removes or records every name it is told, and that file is not its own.
    //
    // Reversed back into discovery order: `reversePlaced` walked backwards.
    const stranded = left.filter(({ to }) => !restored.has(to)).reverse();
    const rollbackLeaks = stranded.map(({ message }) => message);

    reportPlaced(stranded.filter((target) => target.own).map(({ name }) => name));
    throw appendLeaks(err, [...rollbackLeaks, ...unrestored, cleanupLeak]);
  }

  reportPlaced(prepared._renamePairs.map((pair) => pair.name));
  return finishCommit(prepared);
}

/**
 * The cleanup after a commit that placed every envelope: the staging
 * directory. Returns its leak message, or `undefined` when there is none.
 */
async function finishCommit(prepared: PreparedWorkflowsStaged): Promise<string | undefined> {
  return cleanupStaging(createRemovalOps(), prepared.stagingRoot, STAGING_LABEL);
}

/**
 * Abort a prepared staging. Cleans up the staging directory; the noop branch
 * has nothing to clean.
 */
export async function abortPreparedWorkflows(
  prepared: PreparedWorkflowsStaging,
): Promise<string | undefined> {
  if (prepared.kind === "noop") {
    return undefined;
  }

  return cleanupStaging(createRemovalOps(), prepared.stagingRoot, STAGING_LABEL);
}
