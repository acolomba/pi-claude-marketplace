// edge/state-generation-gate.ts
//
// GEN-03: while either scope's `state.json` names a generation this build does
// not read, every `/claude:plugin` command except the way out refuses before
// its handler runs. The gate reads both scopes, whatever scope the command
// names, because many commands also read the other scope, and the refusal
// names each scope it found, so the user knows which one to reset. The gate
// writes nothing.

import { otherGenerationScopes } from "../orchestrators/state-generation.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyStateGenerationRefused } from "../shared/notification-dispatch.ts";

import type { OtherGeneration } from "../orchestrators/state-generation.ts";
import type { ExtensionCommandContext } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { CommandId, SelectedCommandRoute } from "./router.ts";

// The way out: reset rebuilds a scope of another generation, help reads no
// state, and reload only asks Pi to reload.
const EXEMPT_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "plugin reset",
  "plugin help",
  "plugin errors",
  "marketplace help",
  "plugin reload",
]);

/**
 * Runs `dispatch` unless a scope is of another generation; then it emits one
 * refusal per such scope, in the probe's order, as the command's outcome. A
 * usage error and an exempt command run with no probe. A probe that throws
 * runs the command as before (NFR-2).
 */
export async function runThroughStateGenerationGate(
  route: SelectedCommandRoute,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  dispatch: () => Promise<void>,
  probe: typeof otherGenerationScopes = otherGenerationScopes,
): Promise<void> {
  if (!("handler" in route) || EXEMPT_COMMAND_IDS.has(route.commandId)) {
    return dispatch();
  }

  let others: readonly OtherGeneration[];
  try {
    others = await probe(ctx.cwd);
  } catch (error: unknown) {
    hookDebugLog(`state generation check skipped: ${errorMessage(error)}`, "state");
    return dispatch();
  }

  if (others.length === 0) {
    return dispatch();
  }

  for (const other of others) {
    notifyStateGenerationRefused(ctx, run, other);
  }
}
