// A standalone, same-scope orphan sweep. Actual removals share one locked
// snapshot; preview selects from one nonpersisting read.

import { pruneOrphans } from "../../domain/dependency-orphans.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { errorMessage, StateLockHeldError } from "../../shared/errors.ts";
import { notify, notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { redactCauseChain } from "../../shared/redact-absolute-paths.ts";

import { buildScopeDeclarationIndex } from "./dependency-index.ts";
import { preparePruneRollback } from "./prune-rollback.ts";
import { UNINSTALL_CONTEXT } from "./uninstall.messaging.ts";
import {
  finalizePrunedMembers,
  memberOptionRow,
  optionAdvisories,
  removedKeys,
  sweepOrphans,
} from "./uninstall.ts";

import type { NotificationContext } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { OptionDeleteOutcome } from "./option-delete.ts";
import type { PruneRestoreFailure, PruneRestoreOps, PruneRollback } from "./prune-rollback.ts";
import type {
  ConfigLayerWrite,
  PrunedMember,
  UninstallHooksRouting,
  UninstallTransaction,
} from "./uninstall.ts";

/** Inputs for an orphan sweep or read-only preview in exactly one scope. */
export interface PrunePluginOptions {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  readonly scope?: Scope;
  readonly dryRun?: boolean;
}

class PruneRollbackError extends Error {
  readonly failures: readonly PruneRestoreFailure[];

  constructor(primary: unknown, failures: readonly PruneRestoreFailure[], backupName: string) {
    super(
      `Prune rollback was incomplete. Inspect ${backupName}/manifest.json under this scope's pi-claude-marketplace directory before retrying.`,
      { cause: primary },
    );
    this.failures = failures;
  }
}

function findRollbackError(error: unknown): PruneRollbackError | undefined {
  const seen = new Set<Error>();
  let current = error;
  while (current instanceof Error && !seen.has(current)) {
    if (current instanceof PruneRollbackError) {
      return current;
    }

    seen.add(current);
    current = current.cause;
  }

  return undefined;
}

/** Reports a declaration read failure without exposing an absolute path. */
function notifyUnreadable(
  options: PrunePluginOptions,
  scope: Scope,
  declarer: string,
  cause: Error,
): void {
  const at = declarer.lastIndexOf("@");
  const plugin = declarer.slice(0, at);
  const marketplace = declarer.slice(at + 1);
  notifyWithContext(
    options.ctx,
    options.run,
    UNINSTALL_CONTEXT,
    [
      {
        name: marketplace,
        scope,
        plugins: [
          {
            status: "failed",
            name: plugin,
            reasons: ["unreadable"],
            cause,
            severity: "error",
            needsReload: false,
          },
        ],
      },
    ],
    undefined,
    "single",
  );
}

/** Reports a prune operation failure without attributing it to a declaration. */
function notifyOperationFailure(options: PrunePluginOptions, scope: Scope, error: unknown): void {
  // PRN-03: the held lock's path is the recovery hint, printed as every other
  // command prints it; every other cause keeps its paths redacted.
  const cause =
    error instanceof StateLockHeldError
      ? error
      : (redactCauseChain(error) ?? new Error(errorMessage(error)));
  const rollbackError = findRollbackError(error);
  const rollbackPartial =
    rollbackError !== undefined
      ? rollbackError.failures.map((failure) => ({
          phase: failure.phase,
          // Every failure has an Error; the redactor returns undefined only for nullish input.
          cause: redactCauseChain(failure.cause),
        }))
      : undefined;
  let reason: "rollback partial" | "lock held" | "unreadable" = "unreadable";
  if (rollbackPartial !== undefined) {
    reason = "rollback partial";
  } else if (error instanceof StateLockHeldError) {
    reason = "lock held";
  }

  notifyWithContext(
    options.ctx,
    options.run,
    UNINSTALL_CONTEXT,
    [
      {
        name: "(prune)",
        scope,
        plugins: [
          {
            status: "failed",
            name: "(prune)",
            reasons: [reason],
            cause,
            ...(rollbackPartial !== undefined && { rollbackPartial }),
            severity: "error",
            needsReload: false,
          },
        ],
      },
    ],
    undefined,
    "single",
  );
}

async function finalizeCommittedMembers(
  args: Parameters<typeof finalizePrunedMembers>[0],
): Promise<readonly { readonly member: PrunedMember; readonly cause: unknown }[]> {
  const failures: { readonly member: PrunedMember; readonly cause: unknown }[] = [];
  for (const member of args.members) {
    try {
      // eslint-disable-next-line no-await-in-loop -- each finalize sweeps the shared clone cache
      await finalizePrunedMembers({ ...args, members: [member] });
    } catch (error: unknown) {
      failures.push({ member, cause: error });
    }
  }

  return failures;
}

/**
 * D-PO4-06: deletes the saved options of each member that went. A member that
 * could not be removed is still installed, so it keeps its options.
 */
async function deleteMemberOptions(
  transaction: UninstallTransaction,
  args: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly members: readonly PrunedMember[];
  },
): Promise<OptionDeleteOutcome> {
  const { cwd, scope } = args;
  const pluginIds = removedKeys(args.members);
  return pluginIds.length === 0
    ? { scope, deleted: [] }
    : transaction.deleteSavedOptions({ cwd, scope, pluginIds });
}

function notifyCommitted(
  options: PrunePluginOptions,
  scope: Scope,
  members: Awaited<ReturnType<typeof sweepOrphans>>,
  cleanupFailures: readonly { readonly member: PrunedMember; readonly cause: unknown }[],
  optionOutcome: OptionDeleteOutcome,
): void {
  if (members.length === 0) {
    notify(options.ctx, options.run, { kind: "prune-empty", scope });
    return;
  }

  notifyWithContext(
    options.ctx,
    options.run,
    UNINSTALL_CONTEXT,
    members.map((member) => {
      const cleanupFailure = cleanupFailures.find((failure) => failure.member === member);
      const row = memberOptionRow(member, optionOutcome);
      return {
        name: member.marketplace,
        scope,
        plugins: [
          cleanupFailure !== undefined
            ? {
                ...row,
                severity: "warning" as const,
                needsReload: true,
                cause: redactCauseChain(
                  new Error(
                    [row.cause, cleanupFailure.cause]
                      .filter((cause) => cause !== undefined)
                      .map(errorMessage)
                      .join("; "),
                  ),
                ),
              }
            : row,
        ],
      };
    }),
    undefined,
    "single",
    optionAdvisories(optionOutcome),
  );
}

/**
 * NFR-3: hands each member's MCP config writes to the rollback as the
 * cascade returns, so a rollback can restore a file this prune rewrote.
 */
function recordingCascade(
  cascade: UninstallTransaction["cascadeUnstagePlugin"],
  backup: PruneRollback,
): UninstallTransaction["cascadeUnstagePlugin"] {
  return async (...args) => {
    const outcome = await cascade(...args);
    backup.recordMcpWrites(outcome.writtenMcpFiles ?? []);
    return outcome;
  };
}

/**
 * Binds the standalone sweep to uninstall's guarded removal capabilities and to
 * the backup operations its rollback snapshot uses.
 */
export function createPrunePlugin(
  transaction: UninstallTransaction,
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
  restoreOps: PruneRestoreOps,
): (options: PrunePluginOptions) => Promise<void> {
  return async (options): Promise<void> => {
    const scope = options.scope ?? "user";
    const locations = locationsFor(scope, options.cwd);
    if (options.dryRun === true) {
      try {
        const state = await loadState(locations.extensionRoot);
        const snapshot = await buildScopeDeclarationIndex({ state, locations });
        if (!snapshot.ok) {
          notifyUnreadable(options, scope, snapshot.declarer, snapshot.cause);
          return;
        }

        const order = pruneOrphans(snapshot.candidates, snapshot.index, new Set<string>());
        const marketplaces = order.flatMap((key) =>
          snapshot.candidates
            .filter((candidate) => candidate.key === key)
            .map((candidate) => ({
              name: candidate.marketplace.name,
              scope,
              plugins: [
                {
                  status: "will uninstall" as const,
                  name: candidate.plugin,
                  version: candidate.record.version,
                  reasons: ["dependency pruned" as const],
                  severity: "info" as const,
                  needsReload: false,
                },
              ],
            })),
        );
        if (marketplaces.length > 0) {
          notify(options.ctx, options.run, {
            kind: "cascade",
            marketplaces,
            cardinality: "single",
          });
        } else {
          notify(options.ctx, options.run, { kind: "prune-empty", scope });
        }
      } catch (error: unknown) {
        notifyOperationFailure(options, scope, error);
      }

      return;
    }

    let outcome:
      | { readonly kind: "unreadable"; readonly declarer: string; readonly cause: Error }
      | { readonly kind: "swept"; readonly members: Awaited<ReturnType<typeof sweepOrphans>> };
    let savedMembers: Awaited<ReturnType<typeof sweepOrphans>> | undefined;
    let postCommitFailure: { readonly cause: unknown } | undefined;
    try {
      outcome = await transaction.withLockedStateTransaction(locations, async (tx) => {
        const snapshot = await buildScopeDeclarationIndex({ state: tx.state, locations });
        if (!snapshot.ok) {
          return {
            kind: "unreadable" as const,
            declarer: snapshot.declarer,
            cause: snapshot.cause,
          };
        }

        const order = pruneOrphans(snapshot.candidates, snapshot.index, new Set<string>());
        const candidates = snapshot.candidates.filter((candidate) => order.includes(candidate.key));
        const backup =
          candidates.length > 0
            ? await preparePruneRollback(locations, candidates, restoreOps)
            : undefined;
        let members: Awaited<ReturnType<typeof sweepOrphans>>;
        const configWrites: ConfigLayerWrite[] = [];
        try {
          members = await sweepOrphans({
            snapshot,
            initiallyGone: new Set<string>(),
            cwd: options.cwd,
            locations,
            keepData: false,
            cascade:
              backup === undefined
                ? transaction.cascadeUnstagePlugin
                : recordingCascade(transaction.cascadeUnstagePlugin, backup),
            transaction,
            recordConfigWrite: (write) => {
              configWrites.push(write);
            },
          });
          if (members.length > 0) {
            await tx.save();
            savedMembers = members;
          }
        } catch (error: unknown) {
          if (backup !== undefined) {
            backup.recordConfigWrites(configWrites);
            const failures = await backup.rollback();
            if (failures.length > 0) {
              throw new PruneRollbackError(error, failures, backup.backupName);
            }
          }

          throw error;
        }

        if (backup !== undefined) {
          await backup.discard();
        }

        return { kind: "swept" as const, members };
      });
    } catch (error: unknown) {
      if (savedMembers === undefined) {
        notifyOperationFailure(options, scope, error);
        return;
      }

      postCommitFailure = { cause: error };
      outcome = { kind: "swept", members: savedMembers };
    }

    if (outcome.kind === "unreadable") {
      notifyUnreadable(options, scope, outcome.declarer, outcome.cause);
      return;
    }

    const cleanupFailures = await finalizeCommittedMembers({
      members: outcome.members,
      hooksRouting,
      completionCache,
      locations,
      scope,
      keepData: false,
      transaction,
    });
    const optionOutcome = await deleteMemberOptions(transaction, {
      cwd: options.cwd,
      scope,
      members: outcome.members,
    });
    notifyCommitted(options, scope, outcome.members, cleanupFailures, optionOutcome);
    if (postCommitFailure !== undefined) {
      notify(options.ctx, options.run, {
        kind: "prune-committed-warning",
        scope,
        cause:
          redactCauseChain(postCommitFailure.cause) ??
          new Error(errorMessage(postCommitFailure.cause)),
      });
    }

    // AFILE-04: a committed sweep rewrote the MCP config files for good, so
    // the comments it dropped follow the rows. A rolled-back sweep never
    // reaches this point: its rollback restores each MCP file it rewrote
    // (NFR-3), or its failure row names the file and the recovery backup
    // keeps the original bytes.
    notifyMcpConfigNotices(
      options.ctx,
      options.run,
      outcome.members.flatMap((member) => member.mcpConfigNotices),
    );
  };
}
