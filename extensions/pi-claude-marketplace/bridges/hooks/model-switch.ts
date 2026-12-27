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
// A hook gets the real model behind a model of the plugin agents, as the
// target of a switch and as its source, with that model's costs (D-CPL4-09).
// A switch to one of them that no model can run starts no hook, because no
// request can follow it.
//
// The input carries the cost fields that `model-switch-cost.ts` estimates
// from Pi's model data and the session branch, with the retention that
// `PI_CACHE_RETENTION` names when the switch happens (D-RG3-03). A switch
// reads the branch once, and only when a PostModelSwitch hook is routed.
//
// A switch that the extension makes itself, for a skill's or a command's
// model, runs no hook, as in Claude Code (D-RG7-05). The factory passes the
// mark that holds the target of such a switch while Pi runs it, and the
// handler skips a switch to the model that the mark holds at that moment. So
// a switch by the user to another model still runs its hooks.
//
// Each dispatched switch puts its hook run in the runtime's model-switch
// slot, which the next run start waits for, so the context of the last
// switch's hooks reaches the next request (D-RG3-05).
//
// When a switch's run settles, the user sees what its hooks say and how they
// failed, and the model sees none of it (HEVT-03). A `continue: false` and a
// JSON block decision change nothing (D-RG3-05). A run whose bridge
// generation went stale has no outcomes, so it shows nothing.

import { realModel } from "../../domain/agent-model.ts";
import { canonicalModelName } from "../../domain/components/hooks/claude-model-names.ts";
import { usesNetwork } from "../../domain/components/hooks/handler-types.ts";
import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";

import { collectBucketOutcomes, contextValues, showOutcomeNotices } from "./dispatch.ts";
import { hookMatchLabel } from "./hook-labels.ts";
import { resumedModelSwitch, sameModel } from "./model-resume.ts";
import {
  cacheRetention,
  cacheTtl,
  estimatedCacheWriteUsd,
  promptCacheWarm,
} from "./model-switch-cost.ts";

import type { ExtensionAPI, ExtensionContext, ModelSelectEvent } from "../../platform/pi-api.ts";
import type { OwnModelSwitches } from "../../shared/own-model-switch.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { ModelKey } from "./model-resume.ts";
import type { PostModelSwitchEvent } from "./payloads/post-model-switch.ts";
import type { HooksRuntime } from "./runtime.ts";

type SessionBranch = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;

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
  readonly branch: SessionBranch;
  readonly now: number;
}

/**
 * The clock and the environment of a switch, each defaulted to the process's
 * own, and the mark of the extension's own switches. `clock` gives the time in
 * milliseconds since the epoch, and `env` names the cache retention. With no
 * `ownSwitches`, every switch runs the hooks.
 */
export interface ModelSwitchOptions {
  readonly clock?: () => number;
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly ownSwitches?: OwnModelSwitches | undefined;
}

type SwitchSurroundings = Required<Pick<ModelSwitchOptions, "clock" | "env">>;

// The surroundings that `options` names, defaulted to the process's own.
function surroundingsOf(options: ModelSwitchOptions): SwitchSurroundings {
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

// D-CPL4-09: the session of `ctx` as if `branch` were its branch, for the real
// model behind one of the plugin agents' models. Only such a model needs Pi's
// registry, so the registry is read when it is asked for.
function sessionWith(
  ctx: ExtensionContext,
  branch: SessionBranch,
): Pick<ExtensionContext, "modelRegistry"> & {
  readonly sessionManager: { readonly getBranch: () => SessionBranch };
} {
  return {
    get modelRegistry() {
      return ctx.modelRegistry;
    },
    sessionManager: { getBranch: () => branch },
  };
}

// Pi saves a change of the model before it announces it, so the entries of the
// model before the switch end at the last change.
function branchBeforeSwitch(branch: SessionBranch): SessionBranch {
  const change = branch.map(({ type }) => type).lastIndexOf("model_change");
  return change === -1 ? branch : branch.slice(0, change);
}

function postModelSwitchEvent(
  event: ModelSelectEvent,
  source: PostModelSwitchEvent["source"],
  ctx: ExtensionContext,
  surroundings: SwitchSurroundings,
): PostModelSwitchEvent | undefined {
  const branch = ctx.sessionManager.getBranch();
  const to = realModel(event.model, sessionWith(ctx, branch));
  if (to === undefined) {
    hookDebugLog("PostModelSwitch: no model can run the selected one, so no hook runs");
    return undefined;
  }

  const from = realModel(event.previousModel, sessionWith(ctx, branchBeforeSwitch(branch)));
  return {
    ...(from === undefined ? {} : { from_model: from.id }),
    to_model: to.id,
    requested_model: to.id,
    source,
    ...measuredFields(ctx, { from, to, branch, now: surroundings.clock() }, surroundings.env),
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
  if (resumed === undefined) {
    return undefined;
  }

  // A fresh start has no answer yet, so its branch is empty.
  const from = realModel<ModelKey>(resumed.from, sessionWith(ctx, []));
  const to = realModel(ctx.model, sessionWith(ctx, branch));
  if (to === undefined || (from !== undefined && sameModel(from, to))) {
    return undefined;
  }

  return {
    ...(from === undefined ? {} : { from_model: from.id }),
    to_model: to.id,
    requested_model: to.id,
    source: "resume",
    ...measuredFields(
      ctx,
      {
        from: from && ctx.modelRegistry.find(from.provider, from.id),
        to,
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

  // Restoring the model is part of loading the session, which stays offline (NFR-5).
  const eligible =
    event.source === "resume"
      ? bucket.filter((entry) => !usesNetwork(entry.handlerDecl.type))
      : bucket;
  if (eligible.length === 0) {
    return;
  }

  const canonical = canonicalModelName(event.to_model);
  runtime.beginModelSwitch(
    collectBucketOutcomes(
      runtime,
      eligible,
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
 * PostModelSwitch hooks of a switch that is not the extension's own and
 * returns before they finish.
 */
export function modelSelectHandlerFor(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  capturedGeneration: number,
  executor?: HookExecutor,
  options: ModelSwitchOptions = {},
): (event: ModelSelectEvent, ctx: ExtensionContext) => void {
  return (event, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    // D-RG7-05: an own switch returns before the slot is emptied, so it keeps
    // the hook run of a user's earlier switch.
    if (options.ownSwitches?.isOwn(event.model) === true) {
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
 * (HEVT-01, D-RG3-04).
 */
export function resumeModelSwitchFor(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  capturedGeneration: number,
  executor?: HookExecutor,
  options: ModelSwitchOptions = {},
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
