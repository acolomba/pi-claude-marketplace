import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import path from "node:path";

import { readFileHead } from "../../bridges/hooks/bounded-read.ts";
import { hookNameHolders } from "../../domain/components/hooks/name-holder.ts";
import { forMessage } from "../../domain/workflow-script.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { writeCacheJson } from "../../shared/atomic-json.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyDiagnostic } from "../../shared/notification-dispatch.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";

import type { HookNameClaim } from "../../domain/components/hooks/name-holder.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { HookNameReader } from "../plugin/hook-names.ts";

/** The load's notification channel and the hook claims that actually participate in routing. */
export interface HookConflictLoad {
  readonly ctx: NotificationContext;
  /** D-05 / D-07: the load's run, opened once per `resources_discover`. */
  readonly run: NotificationRun;
  /** Project-scope cwd (ignored for the user scope). */
  readonly cwd: string;
  readonly hooksRouting: HookNameReader;
}

interface Conflict {
  readonly scope: Scope;
  readonly key: string;
  readonly line: string;
  readonly introducedByApply: boolean;
}

function claimKey(claim: HookNameClaim): string {
  return JSON.stringify([claim.prefix, claim.scope, claim.key]);
}

function conflicts(before: readonly HookNameClaim[], claims: readonly HookNameClaim[]): Conflict[] {
  const previous = new Set(before.map(claimKey));
  const holders = hookNameHolders(claims);
  const blocked: Conflict[] = [];
  for (const claim of claims) {
    const holder = holders.get(claim.prefix);
    assert.ok(holder);
    if (holder === claim) {
      continue;
    }

    // Keep the user plugin's name out of a project's cache. Changing an
    // install time alone does not change which hooks the user loses.
    const identity = [claim.prefix, claim.scope, claim.key, holder.scope, holder.key];
    blocked.push({
      scope: claim.scope,
      introducedByApply: !previous.has(claimKey(claim)) || !previous.has(claimKey(holder)),
      key: createHash("sha256").update(JSON.stringify(identity)).digest("hex"),
      line: `${forMessage(claim.key)} [${claim.scope}] does not run its hooks. ${forMessage(holder.key)} [${holder.scope}] runs the hooks for "${forMessage(claim.prefix)}".`,
    });
  }

  return blocked;
}

async function remembered(root: string, file: string): Promise<ReadonlySet<unknown>> {
  try {
    await assertPathInside(root, file, "hook conflict cache");
    const head = await readFileHead(file, 1024 * 1024);
    if (head.kind === "read" && !head.truncated) {
      const keys: unknown = JSON.parse(head.text);
      if (Array.isArray(keys)) {
        return new Set<unknown>(keys);
      }
    }
  } catch (error: unknown) {
    hookDebugLog(`hook conflict cache read failed: ${errorMessage(error)}`, "hydrate");
  }

  return new Set();
}

async function warnScope(
  load: HookConflictLoad,
  scope: Scope,
  current: readonly Conflict[],
): Promise<void> {
  const locations = locationsFor(scope, load.cwd);
  const file = path.join(locations.cacheDir, "hook-conflicts.json");
  const previous = await remembered(locations.scopeRoot, file);
  if (previous.size === current.length && current.every(({ key }) => previous.has(key))) {
    return;
  }

  // Unchanged loads take no lock. Two simultaneous starts can both see a
  // change before either acquires the lock, so read again under the lock.
  await assertPathInside(locations.scopeRoot, locations.extensionRoot, "hook conflict scope");
  await withExistingScopeLock(locations, async (assertLockHeld) => {
    const seen = await remembered(locations.scopeRoot, file);
    // Autoapply reports new claimants in its own cascade. Remember those
    // too, but warn when a removal promotes an existing claimant instead.
    const lines = current
      .filter((entry) => !entry.introducedByApply && !seen.has(entry.key))
      .map(({ line }) => line);
    notifyDiagnostic(load.ctx, load.run, "Plugin hooks blocked by a name conflict", lines);
    await assertPathInside(locations.scopeRoot, file, "hook conflict cache");
    assertLockHeld();
    await writeCacheJson(
      file,
      current.map(({ key }) => key),
    );
  });
}

/** Warns once per displaced plugin, recording only conflicts still present after the load. */
export async function warnHookConflicts(
  load: HookConflictLoad,
  before: readonly HookNameClaim[],
  scopes: readonly Scope[],
): Promise<void> {
  const current = conflicts(before, load.hooksRouting.hookNameClaims());
  for (const scope of scopes) {
    try {
      // eslint-disable-next-line no-await-in-loop -- preserve project-first notification order
      await warnScope(
        load,
        scope,
        current.filter((entry) => entry.scope === scope),
      );
    } catch (error: unknown) {
      hookDebugLog(
        `hook conflict warning or cache write failed: ${errorMessage(error)}`,
        "hydrate",
      );
    }
  }
}
