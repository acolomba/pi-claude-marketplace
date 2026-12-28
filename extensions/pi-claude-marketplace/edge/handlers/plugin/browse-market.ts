/** @fileoverview The way from a command about marketplaces in the browser to its typed handler. */

import { captureTuiPresentations } from "../../../shared/notification-dispatch.ts";
import { marketArgs, type MarketCommand } from "../../browser/market-command.ts";
import { generationProbeFor, runThroughScopeRootsGate } from "../../scope-roots-gate.ts";
import { runThroughStateGenerationGate } from "../../state-generation-gate.ts";

import type { AddFact } from "../../../orchestrators/marketplace/add.ts";
import type { ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { TuiPresentation } from "../../../shared/notification-dispatch.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type { SelectedCommandRoute, SubcommandHandler } from "../../router.ts";
import type { AddHandler } from "../marketplace/add.ts";
import type { BootstrapHandler } from "./bootstrap.ts";

/** The typed handlers of the commands about marketplaces, by their keys in the router. */
export interface MarketActionHandlers {
  readonly bootstrap: BootstrapHandler;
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

/** Captures the saved result alongside the rows that the typed handler prints. */
export async function runMarketCommand(
  handlers: MarketActionHandlers,
  command: MarketCommand,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<{ items: readonly TuiPresentation[]; fact: AddFact | undefined }> {
  let fact: AddFact | undefined;
  const onOutcome = (saved: AddFact) => {
    fact = saved;
  };

  const handler: SubcommandHandler = (args, context, derived, view) =>
    command.action === "bootstrap"
      ? handlers.bootstrap(args, context, derived, view, onOutcome)
      : handlers.marketplaceAdd(args, context, derived, view, command.source, onOutcome);
  const args = marketArgs(command);
  const route =
    command.action === "bootstrap"
      ? ({ commandId: "plugin bootstrap", handler, args } as const)
      : ({ commandId: "marketplace add", handler, args } as const);
  const items = await captureTuiPresentations(ctx, run, (derived) =>
    runThroughGates(route, ctx, derived),
  );
  return { items, fact };
}
