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
// extension's `pi.setModel` the same `set`, so all three read `command`.
// Pi's `restore` runs no hook. A resumed session runs the hooks with source
// `resume` after its SessionStart hooks, when `model-resume.ts` finds that
// the restored model differs from the model a fresh start uses; that run
// starts here like a switch's, and nothing waits for it (NFR-2).
//
// A matcher is tested against Claude Code's canonical name of the target
// model, and a model with no canonical name runs every hook (D-RG3-01).
//
// The input carries the cost fields that `model-switch-cost.ts` estimates
// from Pi's model data and the session branch, with the retention that
// `PI_CACHE_RETENTION` names when the switch happens (D-RG3-03). A switch
// reads the branch once, and only when a PostModelSwitch hook is routed.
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
import { resumedModelSwitch } from "./model-resume.ts";
import {
  cacheRetention,
  cacheTtl,
  estimatedCacheWriteUsd,
  promptCacheWarm,
} from "./model-switch-cost.ts";

import type { ExtensionAPI, ExtensionContext, ModelSelectEvent } from "../../platform/pi-api.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { PostModelSwitchEvent } from "./payloads/post-model-switch.ts";
import type { HooksRuntime } from "./runtime.ts";

type SwitchSource = Exclude<ModelSelectEvent["source"], "restore">;

const TERMINAL_SOURCES: Readonly<Record<SwitchSource, PostModelSwitchEvent["source"]>> = {
  set: "command",
  cycle: "picker",
};

type MeasuredFields = Pick<
  PostModelSwitchEvent,
  "context_tokens" | "prompt_cache_warm" | "cache_ttl" | "estimated_cache_write_usd"
>;

// The models of one switch, the session branch, and the time of the switch.
interface SwitchView {
  readonly from: ModelSelectEvent["model"] | undefined;
  readonly to: ModelSelectEvent["model"] | undefined;
  readonly branch: ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;
  readonly now: number;
}

// The clock and the environment of a switch. `clock` gives the time in
// milliseconds since the epoch, and `env` names the cache retention.
interface SwitchSurroundings {
  readonly clock: () => number;
  readonly env: Readonly<Record<string, string | undefined>>;
}

// The surroundings that `options` names, defaulted to the process's own.
function surroundingsOf(options: {
  readonly clock?: () => number;
  readonly env?: Readonly<Record<string, string | undefined>>;
}): SwitchSurroundings {
  return { clock: options.clock ?? Date.now, env: options.env ?? process.env };
}

// The context tokens of the session and the cost fields of the switch, each
// left out when Pi does not know it.
function measuredFields(
  ctx: ExtensionContext,
  view: SwitchView,
  env: SwitchSurroundings["env"],
): MeasuredFields {
  const tokens = ctx.getContextUsage()?.tokens;
  const contextTokens = typeof tokens === "number" ? tokens : undefined;
  const retention = cacheRetention(env);
  const warm = promptCacheWarm(view.branch, view.from, retention, view.now);
  const ttl = cacheTtl(view.to, retention);
  const usd = estimatedCacheWriteUsd(view.to, contextTokens, ttl);
  return {
    ...(contextTokens === undefined ? {} : { context_tokens: contextTokens }),
    ...(warm === undefined ? {} : { prompt_cache_warm: warm }),
    ...(ttl === undefined ? {} : { cache_ttl: ttl }),
    ...(usd === undefined ? {} : { estimated_cache_write_usd: usd }),
  };
}

function postModelSwitchEvent(
  event: ModelSelectEvent,
  source: PostModelSwitchEvent["source"],
  ctx: ExtensionContext,
  surroundings: SwitchSurroundings,
): PostModelSwitchEvent {
  return {
    ...(event.previousModel === undefined ? {} : { from_model: event.previousModel.id }),
    to_model: event.model.id,
    requested_model: event.model.id,
    source,
    ...measuredFields(
      ctx,
      {
        from: event.previousModel,
        to: event.model,
        branch: ctx.sessionManager.getBranch(),
        now: surroundings.clock(),
      },
      surroundings.env,
    ),
  };
}

function resumedSwitchEvent(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  surroundings: SwitchSurroundings,
): PostModelSwitchEvent | undefined {
  const branch = ctx.sessionManager.getBranch();
  const resumed = resumedModelSwitch({
    branch,
    current: ctx.model,
    settings: pi.getSettings(),
    scoped: ctx.scopedModels.map(({ model }) => model),
    registry: ctx.modelRegistry,
  });
  return resumed === undefined
    ? undefined
    : {
        from_model: resumed.from.id,
        to_model: resumed.to.id,
        requested_model: resumed.to.id,
        source: "resume",
        ...measuredFields(
          ctx,
          {
            from: ctx.modelRegistry.find(resumed.from.provider, resumed.from.id),
            to: ctx.model,
            branch,
            now: surroundings.clock(),
          },
          surroundings.env,
        ),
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

// Starts the PostModelSwitch run of the switch that `switched` builds, which
// it builds only when a hook is routed, and puts the run in the slot. The slot
// is emptied first, so a switch that starts no run never leaves an older
// switch's text for the next request. A run never rejects: a failure is
// logged and leaves no context.
function startSwitchRun(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  executor: HookExecutor | undefined,
  ctx: ExtensionContext,
  switched: () => PostModelSwitchEvent | undefined,
): void {
  runtime.clearModelSwitch();
  const bucket = runtime.getRoutingBucket("PostModelSwitch");
  if (bucket.length === 0) {
    return;
  }

  const event = switched();
  if (event === undefined) {
    return;
  }

  const canonical = canonicalModelName(event.to_model);
  runtime.beginModelSwitch(
    collectBucketOutcomes(
      runtime,
      bucket,
      event,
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

function startModelSwitchHooks(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  executor: HookExecutor | undefined,
  event: ModelSelectEvent,
  ctx: ExtensionContext,
  surroundings: SwitchSurroundings,
): void {
  if (event.source === "restore") {
    return;
  }

  const source = ctx.mode === "rpc" ? "sdk" : TERMINAL_SOURCES[event.source];
  startSwitchRun(pi, runtime, executor, ctx, () =>
    postModelSwitchEvent(event, source, ctx, surroundings),
  );
}

/**
 * The `model_select` handler of one bridge generation: it starts the
 * PostModelSwitch hooks of a switch and returns before they finish.
 * `options.clock` gives the time of the switch in milliseconds since the
 * epoch, and `options.env` names the cache retention; they default to the
 * process's clock and environment.
 */
export function modelSelectHandlerFor(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  capturedGeneration: number,
  executor?: HookExecutor,
  options: {
    readonly clock?: () => number;
    readonly env?: Readonly<Record<string, string | undefined>>;
  } = {},
): (event: ModelSelectEvent, ctx: ExtensionContext) => void {
  return (event, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    try {
      startModelSwitchHooks(pi, runtime, executor, event, ctx, surroundingsOf(options));
    } catch (error: unknown) {
      hookDebugLog(`PostModelSwitch: dispatch failed: ${errorMessage(error)}`);
    }
  };
}

/**
 * The resume check of one bridge generation, which the `session_start`
 * handler calls after the SessionStart hooks of a resumed session: it starts
 * the PostModelSwitch hooks with source `resume` when the restored model
 * differs from the model a fresh start uses, and returns before they finish
 * (HEVT-01, D-RG3-04). `options` is as for `modelSelectHandlerFor`.
 */
export function resumeModelSwitchFor(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  capturedGeneration: number,
  executor?: HookExecutor,
  options: {
    readonly clock?: () => number;
    readonly env?: Readonly<Record<string, string | undefined>>;
  } = {},
): (ctx: ExtensionContext) => void {
  return (ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    try {
      startSwitchRun(pi, runtime, executor, ctx, () =>
        resumedSwitchEvent(pi, ctx, surroundingsOf(options)),
      );
    } catch (error: unknown) {
      hookDebugLog(`PostModelSwitch: resume check failed: ${errorMessage(error)}`);
    }
  };
}
