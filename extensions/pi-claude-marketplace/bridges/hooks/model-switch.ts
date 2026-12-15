// bridges/hooks/model-switch.ts
//
// Runs the PostModelSwitch bucket when Pi selects another model (HEVT-01).
// Pi awaits a `model_select` handler inside its model switch, so the handler
// starts the hooks and returns before they finish, and no error leaves it
// (NFR-2).
//
// Claude Code names the source of a switch `command`, `picker`, `sdk`, or
// `resume` (D-RG3-04). In RPC mode every switch comes from the client, which
// is Claude Code's `sdk`. In the other modes Pi's `set` reads `command` and its
// `cycle` reads `picker`; Pi gives `/model`, its model selector, and another
// extension's `pi.setModel` the same `set`, so all three read `command`. A
// model that Pi restores from a session runs no hook here.
//
// A matcher is tested against Claude Code's canonical name of the target
// model, and a model with no canonical name runs every hook (D-RG3-01).
//
// Each dispatched switch puts its hook run in the runtime's model-switch
// slot, which the next run start waits for, so the context of the last
// switch's hooks reaches the next request (D-RG3-05).
//
// When a switch's run settles, the user sees what its hooks say and how they
// failed, and the model sees none of it (HEVT-03). A `continue: false` and a
// JSON block decision change nothing (D-RG3-05). A run whose bridge
// generation went stale has no outcomes, so it shows nothing.

import { canonicalModelName } from "../../domain/components/hooks/claude-model-names.ts";
import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";

import { collectBucketOutcomes, contextValues, showOutcomeNotices } from "./dispatch.ts";
import { hookMatchLabel } from "./hook-labels.ts";

import type { ExtensionAPI, ExtensionContext, ModelSelectEvent } from "../../platform/pi-api.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { PostModelSwitchEvent } from "./payloads/post-model-switch.ts";
import type { HooksRuntime } from "./runtime.ts";

type SwitchSource = Exclude<ModelSelectEvent["source"], "restore">;

const TERMINAL_SOURCES: Readonly<Record<SwitchSource, PostModelSwitchEvent["source"]>> = {
  set: "command",
  cycle: "picker",
};

function postModelSwitchEvent(
  event: ModelSelectEvent,
  source: PostModelSwitchEvent["source"],
  ctx: ExtensionContext,
): PostModelSwitchEvent {
  const contextTokens = ctx.getContextUsage()?.tokens;
  return {
    ...(event.previousModel === undefined ? {} : { from_model: event.previousModel.id }),
    to_model: event.model.id,
    requested_model: event.model.id,
    source,
    ...(typeof contextTokens === "number" ? { context_tokens: contextTokens } : {}),
  };
}

function showSwitchNotices(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  canonical: string | undefined,
  outcomes: readonly BucketOutcome[],
): void {
  const stops = outcomes.filter(({ result }) => result.kind === "stop").length;
  if (stops > 0) {
    hookDebugLog(`PostModelSwitch: ${stops} continue false answer(s) ignored`);
  }

  const label =
    canonical === undefined ? "PostModelSwitch" : hookMatchLabel("PostModelSwitch", canonical);
  showOutcomeNotices(runtime, ctx, pi, "PostModelSwitch", label, outcomes);
}

function startModelSwitchHooks(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  executor: HookExecutor | undefined,
  event: ModelSelectEvent,
  ctx: ExtensionContext,
): void {
  if (event.source === "restore") {
    return;
  }

  const bucket = runtime.getRoutingBucket("PostModelSwitch");
  if (bucket.length === 0) {
    return;
  }

  const source = ctx.mode === "rpc" ? "sdk" : TERMINAL_SOURCES[event.source];
  const switched = postModelSwitchEvent(event, source, ctx);
  const canonical = canonicalModelName(event.model.id);
  runtime.beginModelSwitch(
    collectBucketOutcomes(
      runtime,
      bucket,
      switched,
      ctx,
      pi,
      (entry) => canonical === undefined || matcherFiresOnCommandName(entry.matcher, canonical),
      executor,
    )
      .then((outcomes) => {
        showSwitchNotices(pi, runtime, ctx, canonical, outcomes);
        return contextValues(outcomes);
      })
      .catch((error: unknown) => {
        hookDebugLog(`PostModelSwitch: hook run failed: ${errorMessage(error)}`);
        return [];
      }),
  );
}

/**
 * The `model_select` handler of one bridge generation: it starts the
 * PostModelSwitch hooks of a switch and returns before they finish.
 */
export function modelSelectHandlerFor(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  capturedGeneration: number,
  executor?: HookExecutor,
): (event: ModelSelectEvent, ctx: ExtensionContext) => void {
  return (event, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    try {
      startModelSwitchHooks(pi, runtime, executor, event, ctx);
    } catch (error: unknown) {
      hookDebugLog(`PostModelSwitch: dispatch failed: ${errorMessage(error)}`);
    }
  };
}
