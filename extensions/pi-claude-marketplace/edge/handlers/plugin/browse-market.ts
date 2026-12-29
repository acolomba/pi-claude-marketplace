/** @fileoverview The way from a command about marketplaces in the browser to its typed handler. */

import {
  readNeeders,
  type Needers,
  type RemoveFact,
} from "../../../orchestrators/marketplace/removal-plan.ts";
import {
  captureTuiPresentations,
  notifyUsageError,
} from "../../../shared/notification-dispatch.ts";
import {
  declarationKey,
  marketArgs,
  sourceKey,
  type MarketCommand,
  type MarketTarget,
} from "../../browser/market-command.ts";
import { marketplaceUsage } from "../../router.ts";
import {
  generationProbeFor,
  runThroughScopeRootsGate,
  type GatedCommandRoute,
} from "../../scope-roots-gate.ts";
import { runThroughStateGenerationGate } from "../../state-generation-gate.ts";

import type { AddFact } from "../../../orchestrators/marketplace/add.ts";
import type { PartialAutoupdate } from "../../../orchestrators/marketplace/autoupdate.ts";
import type { ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type { MarketItem } from "../../browser/market-outcome.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { AddHandler } from "../marketplace/add.ts";
import type { AutoupdateHandler } from "../marketplace/autoupdate.ts";
import type { RemoveHandler } from "../marketplace/remove.ts";
import type { MarketplaceUpdateHandler } from "../marketplace/update.ts";
import type { BootstrapHandler } from "./bootstrap.ts";

/** The typed handlers of the commands about marketplaces, by their keys in the router. */
export interface MarketActionHandlers {
  readonly bootstrap: BootstrapHandler;
  readonly marketplaceAdd: AddHandler;
  readonly marketplaceRemove: RemoveHandler;
  readonly marketplaceUpdate: MarketplaceUpdateHandler;
  readonly marketplaceAutoupdate: AutoupdateHandler;
  readonly marketplaceNoautoupdate: AutoupdateHandler;
}

/** Runs a handler behind the same gates as a typed command (ISO-01, GEN-03). */
export async function runThroughGates(
  route: Extract<GatedCommandRoute, { readonly handler: SubcommandHandler }>,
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
): Promise<{
  items: readonly MarketItem[];
  fact: AddFact | undefined;
  partial?: readonly PartialAutoupdate[];
  removed?: RemoveFact;
  needers?: Needers;
}> {
  if (command.action === "marketplace update" && command.only) {
    return { items: await updateRest(handlers, command.only, ctx, run), fact: undefined };
  }

  const partial: PartialAutoupdate[] = [];
  let active: MarketItem["target"];
  let fact: AddFact | undefined;
  let removed: RemoveFact | undefined;
  const onOutcome = (saved: AddFact) => {
    fact = saved;
  };

  const handler: SubcommandHandler = (args, context, derived, view) => {
    if (command.action !== "bootstrap" && command.action !== "marketplace add") {
      const verbs = {
        "marketplace remove": "remove",
        "marketplace update": "update",
        "marketplace autoupdate": "autoupdate",
        "marketplace noautoupdate": "noautoupdate",
      } as const;
      const { marketplace } = command;
      if (
        marketplace !== undefined &&
        (marketplace === "" ||
          marketplace.startsWith("-") ||
          /[\p{Cc}\p{Bidi_Control}]/u.test(marketplace))
      ) {
        notifyUsageError(context, derived, {
          message: "Invalid marketplace name.",
          usage: marketplaceUsage(verbs[command.action]),
        });
        return Promise.resolve();
      }

      if (command.action === "marketplace remove") {
        return handlers.marketplaceRemove(args, context, derived, view, {
          ...(command.expected && { expected: command.expected }),
          onOutcome(saved) {
            removed = saved;
          },
        });
      }

      if (command.action === "marketplace update") {
        return handlers.marketplaceUpdate(args, context, derived, view, {
          accepts: (source, root) => sourceKey(source, root) === command.sourceKey,
          onStart(marketplace, scope) {
            active = { marketplace, scope };
          },
        });
      }

      const actions = {
        "marketplace autoupdate": handlers.marketplaceAutoupdate,
        "marketplace noautoupdate": handlers.marketplaceNoautoupdate,
      };
      return actions[command.action](args, context, derived, view, {
        onPartial(write) {
          partial.push(write);
        },
        accepts: (source, root, declaration) =>
          sourceKey(source, root) === command.sourceKey &&
          declarationKey(declaration) === command.declarationKey,
      });
    }

    return command.action === "bootstrap"
      ? handlers.bootstrap(args, context, derived, view, { onlyIfAbsent: true, onOutcome })
      : handlers.marketplaceAdd(args, context, derived, view, command.source, onOutcome);
  };

  const commandId = command.action === "bootstrap" ? "plugin bootstrap" : command.action;
  const route = { commandId, handler, args: marketArgs(command) } as const;
  const items = await captureTuiPresentations(ctx, run, (derived) =>
    runThroughGates(route, ctx, derived),
  );
  if (command.action === "marketplace remove" && removed) {
    const needers = await readNeeders({
      scope: command.scope,
      cwd: ctx.cwd,
      names: removed.removed,
    });
    return { items, fact, removed, needers };
  }

  const target = active;
  if (target) {
    return {
      items: items.map((item) =>
        item.presentation.kind === "internal-error" ? { ...item, target } : item,
      ),
      fact,
    };
  }

  return { items, fact, ...(partial.length && { partial }) };
}

/** A retry holds the lock of one scope at a time and outlives the browser that started it. */
async function updateRest(
  handlers: MarketActionHandlers,
  only: readonly MarketTarget[],
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<MarketItem[]> {
  const results: MarketItem[] = [];
  for (const target of only) {
    // eslint-disable-next-line no-await-in-loop -- Each named update takes its own scope lock.
    const { items } = await runMarketCommand(
      handlers,
      { action: "marketplace update", ...target },
      ctx,
      run,
    );
    results.push(...items.map((item) => ({ ...item, target })));
  }

  return results;
}
