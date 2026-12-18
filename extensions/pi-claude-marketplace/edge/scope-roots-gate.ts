// edge/scope-roots-gate.ts
//
// ISO-03, D-SI-01: while this project's `.pi` folder is, or may be, the Pi
// agent folder, the two scopes share one record store, so a command that
// writes one scope also writes the other. Every such command refuses before
// its handler runs, for both scopes, and the refusal names the way out. The
// gate runs before the generation gate, so a shared store of another
// generation reports the overlap first. It computes the relation afresh for
// each command from the command's own working folder, takes no lock, and
// writes nothing.

import { scopeRootsProbe } from "../orchestrators/scope-roots.ts";
import { notifyScopeRootsRefused } from "../shared/notification-dispatch.ts";

import type { ExtensionCommandContext } from "../platform/pi-api.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { CommandId, SelectedCommandRoute } from "./router.ts";

// Help reads no state, and reload only asks Pi to reload; the load that
// follows reads the scopes on its own terms.
const UNGATED_COMMAND_IDS: ReadonlySet<CommandId> = new Set<CommandId>([
  "plugin help",
  "marketplace help",
  "plugin reload",
]);

/**
 * Runs `dispatch` while the scope roots are two folders; otherwise it emits
 * one refusal as the command's outcome. A usage error and an ungated command
 * run with no probe.
 */
export async function runThroughScopeRootsGate(
  route: SelectedCommandRoute,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  dispatch: () => Promise<void>,
  probe: typeof scopeRootsProbe = scopeRootsProbe,
): Promise<void> {
  if (!("handler" in route) || UNGATED_COMMAND_IDS.has(route.commandId)) {
    return dispatch();
  }

  const relation = await probe(ctx.cwd);
  if (relation.kind === "distinct") {
    return dispatch();
  }

  notifyScopeRootsRefused(ctx, run, relation.kind);
}
