/** @fileoverview The way from a command about marketplaces in the browser to its typed handler. */

import { captureTuiPresentations } from "../../../shared/notification-dispatch.ts";
import { type AddCommand, marketArgs, type MarketCommand } from "../../browser/market-command.ts";
import { generationProbeFor, runThroughScopeRootsGate } from "../../scope-roots-gate.ts";
import { runThroughStateGenerationGate } from "../../state-generation-gate.ts";

import type { ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { TuiPresentation } from "../../../shared/notification-dispatch.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type { SelectedCommandRoute, SubcommandHandler } from "../../router.ts";
import type { AddHandler } from "../marketplace/add.ts";

/** The typed handlers of the commands about marketplaces, by their keys in the router. */
export interface MarketActionHandlers {
  readonly bootstrap: SubcommandHandler;
  readonly marketplaceAdd: AddHandler;
  readonly marketplaceRemove: SubcommandHandler;
  readonly marketplaceUpdate: SubcommandHandler;
  readonly marketplaceAutoupdate: SubcommandHandler;
  readonly marketplaceNoautoupdate: SubcommandHandler;
}

/** Runs a handler behind the same gates as a typed command (ISO-01, GEN-03). */
export async function runThroughGates(
  route: Extract<SelectedCommandRoute, { readonly handler: SubcommandHandler }>,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<void> {
  await runThroughScopeRootsGate(route, ctx, run, (view) =>
    runThroughStateGenerationGate(
      route,
      ctx,
      run,
      () => route.handler(route.args, ctx, run, view),
      generationProbeFor(view),
    ),
  );
}

/** Gives the handler its source beside the arguments. */
function withSource(
  { marketplaceAdd }: MarketActionHandlers,
  { source }: AddCommand,
): SubcommandHandler {
  return (args, ctx, run, view) => marketplaceAdd(args, ctx, run, view, source);
}

export function runMarketCommand(
  handlers: MarketActionHandlers,
  command: MarketCommand,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<readonly TuiPresentation[]> {
  const args = marketArgs(command);
  const route =
    command.action === "bootstrap"
      ? ({ commandId: "plugin bootstrap", handler: handlers.bootstrap, args } as const)
      : ({ commandId: "marketplace add", handler: withSource(handlers, command), args } as const);
  return captureTuiPresentations(ctx, run, (derived) => runThroughGates(route, ctx, derived));
}
