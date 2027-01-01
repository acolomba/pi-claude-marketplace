import { locationsFor } from "../../persistence/locations.ts";
import { InvalidGitHubBaseUrlError } from "../../shared/errors.ts";
import { createRemovalOps } from "../../shared/fs-utils.ts";
import { withOwnCloneNotes, type PluginTransportContext } from "../github-transport.ts";
import { rememberedCloneProbe } from "../plugin/install-clone-probe.ts";
import { previewInstall, type InstallLedgerOptions } from "../plugin/install-outcome.ts";
import { createRenamePreviewOperation } from "../plugin/operations.ts";

import { installFailedOutcomes } from "./apply-outcomes.ts";
import { planCatalogChanges, writeCatalogChanges } from "./catalog-changes.ts";
import {
  readPassForScope,
  runScopeIsolated,
  type ReconcileStateReader,
  type RebuildReview,
  readPassFailureOutcome,
} from "./read-pass.ts";

import type { Scope } from "../../shared/types.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type {
  ApplyReconcileOptions,
  PlannedPluginInstall,
  ReconcilePlan,
  ScopeReadResult,
} from "./types.ts";

export interface CatalogChangeStepOptions extends ApplyReconcileOptions {
  reviewNeeded?: Scope;
  readonly rebuild?: RebuildReview;
  readonly sweptPlugins?: ReadonlySet<string>;
  readonly cloneCandidates?: Set<string>;
  readonly previewTransports?: Map<string, PluginTransportContext>;
  readonly transportContext: PluginTransportContext;
  readonly readWorkflowClaims?: InstallLedgerOptions["readWorkflowClaims"];
}

async function tryReplacement(
  reader: ReconcileStateReader,
  opts: CatalogChangeStepOptions,
  op: PlannedPluginInstall,
  plugin: string,
  previewOwners: Map<string, string>,
  outcomes: PerEntryOutcome[],
): Promise<boolean> {
  const key = op.plugin + "@" + op.marketplace;
  const transportContext =
    opts.previewTransports?.get(key) ?? withOwnCloneNotes(opts.transportContext);
  const { ctx, run, cwd, hooksRouting, completionCache, readWorkflowClaims } = opts;
  const locations = locationsFor(op.scope, cwd);
  const caller = {
    ...op,
    ctx,
    run,
    cwd,
    transportContext,
    ...(readWorkflowClaims && { readWorkflowClaims }),
  };
  const cloneProbe = rememberedCloneProbe();
  const cloneCandidates = opts.cloneCandidates ?? new Set<string>();
  try {
    const state = await reader.loadState(locations.extensionRoot);
    const rootCommit = await previewInstall(state, locations, {
      ...caller,
      replaces: { plugin },
      previewOwners,
      consentView: run.softDeps.mcpImplementation,
      env: process.env,
      removalOps: createRemovalOps(),
      cloneProbe,
      cloneCandidates,
    });
    const preview = createRenamePreviewOperation(hooksRouting, completionCache);
    await preview(caller, {
      replacement: { state, plugin },
      previewOwners,
      cloneProbe,
      cloneCandidates,
      rootCommit,
    });
    opts.previewTransports?.set(key, transportContext);
    return true;
  } catch (err) {
    if (err instanceof InvalidGitHubBaseUrlError) {
      throw err;
    }

    const failures = installFailedOutcomes(
      op,
      { error: err as Error },
      outcomes,
      transportContext.notes,
    );
    for (const failure of failures) {
      outcomes.push({
        ...failure,
        cause: new Error(`the plugin "${plugin}" stays as it is`, { cause: failure.cause }),
      });
    }

    return false;
  }
}

/** One failed destination protects every old key that would move there. */
function refuseOtherKeys(
  current: ScopeReadResult,
  op: PlannedPluginInstall,
  refused: Set<string>,
): void {
  for (const change of current.catalogChanges ?? []) {
    if (change.to === op.plugin && change.marketplace === op.marketplace) {
      refused.add(change.from + "@" + op.marketplace);
    }
  }
}

/** Check the new plan too, since another edit can introduce a different replacement. */
export async function settleCatalogChanges(
  reader: ReconcileStateReader,
  opts: CatalogChangeStepOptions,
  scope: Scope,
  initial: ScopeReadResult,
  outcomes: PerEntryOutcome[],
): Promise<ScopeReadResult> {
  let current = initial;
  const refused = new Set<string>();
  while (current.plan) {
    const before = refused.size;
    const previewOwners = new Map<string, string>();
    for (const op of current.plan.pluginsToInstall) {
      if (!op.replaces) {
        continue;
      }

      // eslint-disable-next-line no-await-in-loop -- keep refusal rows in install order
      if (!(await tryReplacement(reader, opts, op, op.replaces, previewOwners, outcomes))) {
        refused.add(op.replaces + "@" + op.marketplace);
        refuseOtherKeys(current, op, refused);
        // Discard all reservations from the refused graph before checking another move.
        break;
      }
    }

    if (refused.size === before) {
      break;
    }

    current = { plan: undefined, invalidOutcomes: [] };
    // eslint-disable-next-line no-await-in-loop -- only the fresh plan can authorize another write
    await runScopeIsolated(scope, outcomes, async () => {
      current = await readPassForScope(
        reader,
        scope,
        opts.cwd,
        opts.run.softDeps.mcpImplementation,
        (input) => planCatalogChanges(input, { refused }),
        opts.review?.scopes,
        opts.rebuild,
      );
      outcomes.push(...current.invalidOutcomes);
    });
  }

  if (current.reviewNeeded) {
    opts.reviewNeeded = scope;
    return current;
  }

  return commitChanges(opts.cwd, scope, current, outcomes);
}

/** An unsuccessful config write stops the scope before any uninstall. */
async function commitChanges(
  cwd: string,
  scope: Scope,
  readResult: ScopeReadResult,
  outcomes: PerEntryOutcome[],
): Promise<ScopeReadResult> {
  const { plan, catalogChanges } = readResult;
  if (!plan || !catalogChanges) {
    return readResult;
  }

  const failure = await writeCatalogChanges(locationsFor(scope, cwd), catalogChanges);
  if (failure) {
    outcomes.push(readPassFailureOutcome(scope, failure.error, failure.basename));
    return { ...readResult, plan: undefined };
  }

  for (const { marketplace, from, reasons, cause } of plan.keysToChange ?? []) {
    outcomes.push({
      kind: "plugin-key-changed",
      scope,
      marketplace,
      plugin: from,
      reasons,
      ...(cause && { cause }),
    });
  }

  return readResult;
}

/** D-CPL5-09: only a newly available catalog can explain an old key after a reset. */
export async function installsAfterAdds(
  reader: ReconcileStateReader,
  opts: CatalogChangeStepOptions,
  plan: ReconcilePlan,
  outcomes: PerEntryOutcome[],
): Promise<readonly PlannedPluginInstall[] | undefined> {
  const { scope, pluginsToInstall } = plan;
  if (plan.marketplacesToAdd.length === 0) {
    return pluginsToInstall;
  }

  let installs: readonly PlannedPluginInstall[] | undefined;
  await runScopeIsolated(scope, outcomes, async () => {
    const fresh = await readPassForScope(
      reader,
      scope,
      opts.cwd,
      opts.run.softDeps.mcpImplementation,
      async (input) => {
        const changes = await planCatalogChanges(
          input,
          opts.sweptPlugins ? { swept: opts.sweptPlugins } : {},
        );
        // No replacement preview ran for a marketplace added again from another source.
        return changes.filter((change) => !change.installed);
      },
    );
    outcomes.push(...fresh.invalidOutcomes);
    if (!fresh.plan) {
      return;
    }

    if (!fresh.catalogChanges) {
      installs = pluginsToInstall;
      return;
    }

    const written = await commitChanges(opts.cwd, scope, fresh, outcomes);
    if (!written.plan) {
      return;
    }

    // The uninstall already ran. A fresh plan alone loses the disabled
    // replacements and the defaultEnabled policy of the other replacements.
    const checked = pluginsToInstall.filter((op) => op.replaces);
    installs = [
      ...checked,
      ...written.plan.pluginsToInstall.filter(
        (op) =>
          !checked.some(
            (prior) => prior.marketplace === op.marketplace && prior.plugin === op.plugin,
          ),
      ),
    ];
  });
  return installs;
}
