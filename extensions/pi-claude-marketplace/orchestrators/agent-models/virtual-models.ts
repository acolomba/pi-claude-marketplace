// orchestrators/agent-models/virtual-models.ts
//
// D-CPL4-09: the virtual models that the files of plugin agents name, and the
// router that chooses the real model of each request. Pi asks the router in
// the process that sends the request, so an agent follows the model of its
// session and the keys of the moment.
//
// A main Pi registers the models only when a session has started, and only
// beside another model with a key. Otherwise Pi could start on one of them by
// itself, and no request would work. The models of a child must stand before
// pi-subagents looks up the child's model, so a child registers them while its
// extensions load.
//
// Inside one run the model stays: only a message of the user makes the router
// choose again.

import {
  AGENT_MODEL_PROVIDER,
  AGENT_MODEL_WORDS,
  agentModelOf,
  agentModelValue,
  physicalModels,
  resolveAgentModel,
} from "../../domain/agent-model.ts";
import { THINKING_LEVELS, softDepStatus } from "../../platform/pi-api.ts";
import {
  offerAgentModels,
  offeredModelIds,
  rememberMainModel,
  rememberSessionModel,
  startingModel,
} from "../../shared/agent-model-slot.ts";

import type { AgentModelChoice } from "../../domain/agent-model.ts";
import type { ModelRef } from "../../domain/claude-model.ts";
import type {
  ExtensionContext,
  ExtensionVirtualModel,
  ModelRoute,
  ModelRouteRequest,
  PiInventory,
} from "../../platform/pi-api.ts";
import type { AgentModelsPi } from "../../shared/agent-model-slot.ts";

/** A real model of Pi's registry, as a route answers with it. */
type RealModel = ModelRoute["model"];

/** What the router reads of Pi's context. */
export interface ModelsContext {
  readonly model: ModelRef | undefined;
  readonly modelRegistry: Pick<ExtensionContext["modelRegistry"], "getAll" | "getAvailable">;
  readonly sessionManager: Pick<ExtensionContext["sessionManager"], "getHeader" | "getSessionFile">;
}

/** Which session registered a model: the main one, or a child that has a session above it. */
type Registrant = "main" | "child";

function modelName({ provider, id }: ModelRef): string {
  return `${provider}/${id}`;
}

function isAgentModel({ provider }: ModelRef): boolean {
  return provider === AGENT_MODEL_PROVIDER;
}

/**
 * D-CPL4-03: the `provider/id` of the session that starts the agent. A real
 * model of `ctx` is that of the main session, whose registry a step of the
 * workflow engine shares. A main session on a virtual model has no session
 * above it.
 */
function parentName(ctx: ModelsContext, registrant: Registrant, slot: object): string | undefined {
  if (ctx.model !== undefined && !isAgentModel(ctx.model)) {
    return modelName(ctx.model);
  }

  return registrant === "main"
    ? undefined
    : startingModel(ctx.sessionManager.getHeader()?.parentSession, slot);
}

// The model of `choice`, or a sentence for the user, which Pi shows as the
// error of the request.
function chosenModel(id: string, choice: AgentModelChoice<RealModel>): RealModel {
  if (choice.kind === "unavailable") {
    throw new Error(
      `No model with a key can run ${AGENT_MODEL_PROVIDER}/${id}. Choose a model with /model, or sign in to a provider.`,
    );
  }

  return choice.model;
}

/** Keeps the real model of the session of `ctx`, for the agents that it starts. */
function rememberModel(
  ctx: Pick<ModelsContext, "sessionManager">,
  model: ModelRef,
  registrant: Registrant,
  slot: object,
): void {
  if (registrant === "main") {
    rememberMainModel(modelName(model), slot);
    return;
  }

  const file = ctx.sessionManager.getSessionFile();
  if (file !== undefined) {
    rememberSessionModel(file, modelName(model), slot);
  }
}

function route(
  value: string,
  request: ModelRouteRequest,
  ctx: ModelsContext,
  registrant: Registrant,
  slot: object,
): ModelRoute {
  const { model: asked, reason, thinkingLevel } = request;
  const held = reason === "user" ? undefined : (request.failed ?? request.previous);
  if (held !== undefined) {
    return { model: held.model, thinkingLevel };
  }

  const available = physicalModels(ctx.modelRegistry.getAvailable());
  const parent = parentName(ctx, registrant, slot);
  const choice = resolveAgentModel(value, {
    snapshot: { all: physicalModels(ctx.modelRegistry.getAll()), available },
    parent: available.find((model) => modelName(model) === parent),
  });
  const model = chosenModel(asked.id, choice);
  // A step of the workflow engine asks for a model that is not its session's.
  if (ctx.model !== undefined && modelName(ctx.model) === modelName(asked)) {
    rememberModel(ctx, model, registrant, slot);
  }

  return { model, thinkingLevel };
}

function registerModel(pi: AgentModelsPi, id: string, registrant: Registrant, slot: object): void {
  const value = agentModelValue(id);
  if (value === undefined) {
    return;
  }

  const definition: ExtensionVirtualModel = {
    provider: AGENT_MODEL_PROVIDER,
    id,
    name: `Agent model ${value}`,
    thinkingLevels: THINKING_LEVELS,
    route: (request, ctx) => route(value, request, ctx, registrant, slot),
  };
  pi.registerVirtualModel(definition);
}

// Registers the models of `slot` on a child's `pi`, and keeps the child's own
// real model once its session runs. The router keeps the one of a child on a
// virtual model.
function registerChildModels(pi: AgentModelsPi, slot: object): void {
  for (const id of offeredModelIds(slot)) {
    registerModel(pi, id, "child", slot);
  }

  let kept = false;
  pi.on("before_agent_start", (_event, ctx) => {
    if (!kept && ctx.model !== undefined && !isAgentModel(ctx.model)) {
      kept = true;
      rememberModel(ctx, ctx.model, "child", slot);
    }
  });
}

/** The ids that `values` give, for the values that name a model. */
function modelIds(values: Iterable<string>): string[] {
  return [...values].flatMap((value) => {
    const model = agentModelOf(value);
    return model.kind === "model" ? [model.id] : [];
  });
}

/** The models of agents in one load of a main Pi. */
export interface MainAgentModels {
  /**
   * Registers each model that this load has not registered, offers them to the
   * children, and keeps `model` as the main session's. It does nothing while no
   * other model has a key, or when neither pi-subagents nor the workflow engine
   * runs, so Pi's list of models stays as it is.
   */
  readonly follow: (ctx: ModelsContext, model: ModelRef | undefined) => void;
}

/**
 * Creates the models of agents for the main session of `pi`, one for each of
 * `values` that names a model. It reads nothing from Pi.
 */
export function createMainAgentModels(
  pi: AgentModelsPi & PiInventory,
  slot: object = globalThis,
  values: readonly string[] = AGENT_MODEL_WORDS,
): MainAgentModels {
  const registered = new Set<string>();

  function isWanted(ctx: ModelsContext): boolean {
    const { piSubagentsLoaded, workflowEngineLoaded } = softDepStatus(pi);
    return (
      (piSubagentsLoaded || workflowEngineLoaded) &&
      physicalModels(ctx.modelRegistry.getAvailable()).length > 0
    );
  }

  return {
    follow: (ctx, model) => {
      if (!isWanted(ctx)) {
        return;
      }

      const ids = modelIds(values);
      for (const id of ids.filter((candidate) => !registered.has(candidate))) {
        registerModel(pi, id, "main", slot);
        registered.add(id);
      }

      offerAgentModels(
        (child) => {
          registerChildModels(child, slot);
        },
        ids,
        slot,
      );
      if (model === undefined || isAgentModel(model)) {
        rememberMainModel(undefined, slot);
      } else {
        rememberModel(ctx, model, "main", slot);
      }
    },
  };
}
