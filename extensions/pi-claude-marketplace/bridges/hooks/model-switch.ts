// bridges/hooks/model-switch.ts
//
// Pi selects the model before it awaits `model_select`. A PreModelSwitch
// refusal restores the previous session model with pi.setModel. Pi can
// already have saved a new default, which the extension leaves alone.
// PostModelSwitch runs in the background for a switch that stands (HEVT-01).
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
// reads the branch once, and only when a switch hook is routed.
//
// A switch that the extension makes itself, for a skill's or a command's
// model, runs no hook, as in Claude Code (D-RG7-05). The factory passes the
// mark that holds the target of such a switch while Pi runs it, and the
// handler skips a switch to the model that the mark holds at that moment. So
// a switch by the user to another model still runs its hooks.
//
// Each PostModelSwitch dispatch puts its hook run in the runtime's model-switch
// slot, which the next run start waits for, so the context of the last
// switch's hooks reaches the next request (D-RG3-05).
//
// When PostModelSwitch settles, the user sees what its hooks say and how they
// failed, and the model sees none of it (HEVT-03). A `continue: false` and a
// JSON block decision change nothing (D-RG3-05). A run whose bridge
// generation went stale has no outcomes, so it shows nothing.

import { canonicalModelName } from "../../domain/components/hooks/claude-model-names.ts";
import { usesNetwork } from "../../domain/components/hooks/handler-types.ts";
import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice } from "../../shared/notification-dispatch.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";
import { createOwnModelSwitches } from "../../shared/own-model-switch.ts";

import { collectBucketOutcomes, contextValues, showOutcomeNotices } from "./dispatch.ts";
import { hookMatchLabel } from "./hook-labels.ts";
import { modelPricing } from "./model-pricing.ts";
import { resumedModelSwitch } from "./model-resume.ts";
import {
  cacheRetention,
  cacheTtl,
  estimatedCacheWriteUsd,
  promptCacheWarm,
} from "./model-switch-cost.ts";
import { modelSwitchRefusal } from "./model-switch-decision.ts";

import type { ExtensionAPI, ExtensionContext, ModelSelectEvent } from "../../platform/pi-api.ts";
import type { OwnModelSwitches } from "../../shared/own-model-switch.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { PostModelSwitchEvent } from "./payloads/post-model-switch.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

type SwitchSource = Exclude<ModelSelectEvent["source"], "restore">;

const TERMINAL_SOURCES: Readonly<Record<SwitchSource, PostModelSwitchEvent["source"]>> = {
  set: "command",
  cycle: "picker",
};

type MeasuredFields = Pick<
  PostModelSwitchEvent,
  "context_tokens" | "prompt_cache_warm" | "cache_ttl" | "estimated_cache_write_usd" | "pricing"
>;

// The models of one switch, the session branch, and the time of the switch.
interface SwitchView {
  readonly from: ModelSelectEvent["model"] | undefined;
  readonly to: ModelSelectEvent["model"] | undefined;
  readonly branch: ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;
  readonly now: number;
}

/**
 * The clock and the environment of a switch, each defaulted to the process's
 * own, and the mark of the extension's own switches. `clock` gives the time in
 * milliseconds since the epoch, and `env` names the cache retention.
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
    ...(usd === undefined || !view.to
      ? {}
      : { estimated_cache_write_usd: usd, pricing: modelPricing(ctx.modelRegistry, view.to) }),
  };
}

function modelSwitchEvent(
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

interface Selection {
  readonly event: ModelSelectEvent;
  readonly pi: ExtensionAPI;
  readonly ctx: ExtensionContext;
  readonly runtime: HooksRuntime;
  readonly executor: HookExecutor | undefined;
  readonly own: OwnModelSwitches;
  readonly current: () => boolean;
}

interface PendingSelection {
  readonly session: string;
  readonly event: ModelSelectEvent;
}

async function restorePreviousModel({ event, own, pi }: Selection): Promise<boolean> {
  const previous = event.previousModel;
  if (previous === undefined) {
    return false;
  }

  let restored: boolean;
  own.begin(previous);
  try {
    restored = await pi.setModel(previous);
  } catch {
    restored = false;
  } finally {
    own.end(previous);
  }

  return restored;
}

async function refusalFor(
  selection: Selection,
  bucket: readonly RoutingEntry[],
  input: () => PostModelSwitchEvent,
): Promise<string | undefined> {
  const { pi, runtime, ctx, executor, current } = selection;
  const canonical = canonicalModelName(selection.event.model.id);
  try {
    const outcomes = await collectBucketOutcomes(
      runtime,
      bucket,
      input(),
      ctx,
      pi,
      (entry) => canonical === undefined || matcherFiresOnCommandName(entry.matcher, canonical),
      executor,
    );
    if (!current()) {
      return undefined;
    }

    const label =
      canonical === undefined ? "PreModelSwitch" : hookMatchLabel("PreModelSwitch", canonical);
    showOutcomeNotices(runtime, ctx, pi, "PreModelSwitch", label, outcomes);
    const reason = await modelSwitchRefusal(
      outcomes.map(({ result }) => result),
      ctx.mode,
      selection.event.model.id,
      (title, reason) => ctx.ui.confirm(title, reason),
    );
    if (reason === undefined && current()) {
      for (const outcome of outcomes) {
        outcome.spendOnAcceptance?.();
      }
    }

    return reason;
  } catch {
    return "A PreModelSwitch hook failed before answering.";
  }
}

async function switchStands(
  selection: Selection,
  bucket: readonly RoutingEntry[],
  input: () => PostModelSwitchEvent,
): Promise<boolean> {
  const reason = await refusalFor(selection, bucket, input);
  if (!selection.current()) {
    return false;
  }

  if (reason === undefined) {
    return true;
  }

  const restored = await restorePreviousModel(selection);
  const { pi, ctx } = selection;
  const text = restored
    ? `Model switch blocked by a PreModelSwitch hook: ${reason}`
    : `Pi could not restore the previous session model. A PreModelSwitch hook refused the switch: ${reason}`;
  notifyHookNotice(
    ctx,
    openNotificationRun(pi, { kind: "hook" }),
    text,
    restored ? "warning" : "error",
  );
  return !restored;
}

/** Waits for the pre-switch decision and starts any post-switch hooks in the background. */
export function modelSelectHandlerFor(
  pi: ExtensionAPI,
  runtime: HooksRuntime,
  capturedGeneration: number,
  executor?: HookExecutor,
  options: ModelSwitchOptions = {},
): (event: ModelSelectEvent, ctx: ExtensionContext) => Promise<void> {
  const own = options.ownSwitches ?? createOwnModelSwitches();
  let pending: PendingSelection | undefined;
  return async (event, ctx) => {
    const earlier = pending;
    pending = undefined;
    if (
      capturedGeneration !== runtime.currentGeneration() ||
      event.source === "restore" ||
      own.isOwn(event.model)
    ) {
      return;
    }

    const bucket = runtime.getRoutingBucket("PreModelSwitch");
    let attempt: PendingSelection | undefined;
    try {
      const source = ctx.mode === "rpc" ? "sdk" : TERMINAL_SOURCES[event.source];
      let requested = event;
      let measured: PostModelSwitchEvent | undefined;
      function input(): PostModelSwitchEvent {
        measured ??= modelSwitchEvent(requested, source, ctx, surroundingsOf(options));
        return measured;
      }

      if (bucket.length !== 0) {
        const session = ctx.sessionManager.getSessionId();
        // Pi can accept another request while a hook runs. Both requests
        // start from the last settled model, even if the hook refuses both.
        if (earlier?.session === session) {
          requested = { ...event, previousModel: earlier.event.previousModel };
        }

        attempt = { session, event: requested };
        pending = attempt;
        // A second switch can come back to the same model before a slow hook answers.
        function current(): boolean {
          return (
            pending === attempt &&
            capturedGeneration === runtime.currentGeneration() &&
            session === ctx.sessionManager.getSessionId() &&
            ctx.model?.id === event.model.id &&
            ctx.model.provider === event.model.provider
          );
        }

        const selection = { event: requested, pi, ctx, runtime, executor, own, current };
        if (!(await switchStands(selection, bucket, input)) || !current()) {
          return;
        }
      }

      startSwitchRun(pi, runtime, executor, ctx, input);
    } catch (error: unknown) {
      const name = bucket.length === 0 ? "PostModelSwitch" : "PreModelSwitch";
      hookDebugLog(`${name}: dispatch failed: ${errorMessage(error)}`);
    } finally {
      if (pending === attempt) {
        pending = undefined;
      }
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
