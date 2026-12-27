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
// A background child runs in a process of its own, so the session that starts
// one leaves its real model and the ids in a variable first. A child in Pi's
// own process shares the environment of the main Pi, so it puts the main
// session's model back once it has no such call open. Pi sends the end of a
// call also when a hook, a limit, or the user stopped it before it ran.
//
// Inside one run the model stays: only a message of the user makes the router
// choose again.

import {
  AGENT_MODEL_PROVIDER,
  AGENT_MODEL_WORDS,
  agentModelOf,
  agentModelValue,
  physicalModels,
  realModel,
  resolveAgentModel,
} from "../../domain/agent-model.ts";
import { modelScopeOf } from "../../domain/model-scope.ts";
import { THINKING_LEVELS, softDepStatus } from "../../platform/pi-api.ts";
import {
  agentModelsOffered,
  forgetMainModel,
  mainModel,
  offerAgentModels,
  offeredModelIds,
  rememberInheritedModel,
  rememberMainModel,
  rememberSessionModel,
  sessionModel,
  startingModel,
} from "../../shared/agent-model-slot.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { clearChildModels, readChildModels, writeChildModels } from "./child-models.ts";
import { createScopeSettingsReader } from "./scope-settings.ts";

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
import type { ReadScopeSettings } from "./scope-settings.ts";

/** A real model of Pi's registry, as a route answers with it. */
type RealModel = ModelRoute["model"];

/** What the router reads of Pi's context. */
export interface ModelsContext extends Pick<ExtensionContext, "cwd" | "isProjectTrusted"> {
  readonly model: ModelRef | undefined;
  readonly modelRegistry: Pick<ExtensionContext["modelRegistry"], "getAll" | "getAvailable">;
  readonly sessionManager: Pick<
    ExtensionContext["sessionManager"],
    "getBranch" | "getHeader" | "getSessionFile"
  >;
}

/** The tools whose call starts agents. */
const START_TOOLS: ReadonlySet<string> = new Set(["subagent", "subagent_workflow", "workflow"]);

/** Whether a call of the tool `name` starts agents. */
export function startsAgents(name: string): boolean {
  return START_TOOLS.has(name);
}

/** The state that the sessions of this process share, the environment of their children, and the settings files. */
interface Process {
  readonly slot: object;
  readonly env: NodeJS.ProcessEnv;
  readonly readSettings: ReadScopeSettings;
}

/** The session that registered a model. */
interface Registrant {
  /** The main session, or a child, which has a session above it. */
  readonly kind: "main" | "child";
  readonly pi: AgentModelsPi;
  readonly process: Process;
}

function modelName({ provider, id }: ModelRef): string {
  return `${provider}/${id}`;
}

function isAgentModel({ provider }: ModelRef): boolean {
  return provider === AGENT_MODEL_PROVIDER;
}

/** Whether the session of `ctx` runs on the model `asked`. */
function runsOn({ model }: ModelsContext, asked: ModelRef): boolean {
  return model !== undefined && modelName(model) === modelName(asked);
}

/**
 * D-CPL4-03: the `provider/id` of the session that starts the agent, for a
 * request for `asked`. A real model of `ctx` is that of the main session, whose
 * registry a step of the workflow engine shares. While the main session is on a
 * virtual model, its own request has no session above it, and a step follows
 * the real model behind that one.
 */
function parentName(
  ctx: ModelsContext,
  asked: ModelRef,
  { kind, process }: Registrant,
): string | undefined {
  if (ctx.model !== undefined && !isAgentModel(ctx.model)) {
    return modelName(ctx.model);
  }

  if (kind === "child") {
    return startingModel(ctx.sessionManager.getHeader()?.parentSession, process.slot);
  }

  const behind = runsOn(ctx, asked) ? undefined : realModel<ModelRef>(ctx.model, ctx);
  return behind === undefined ? undefined : modelName(behind);
}

// D-CPL4-09: the user's list of models for subagents. It governs a child of
// pi-subagents only, and the router knows the list for all agents and not that
// of one agent. The reader keeps the last list of a file that breaks. With a
// folder that cannot be looked up, no list is known, and none counts.
function scopeFor(
  ctx: ModelsContext,
  { kind, process }: Registrant,
  parent: ModelRef | undefined,
): ReturnType<typeof modelScopeOf> {
  if (kind === "main") {
    return undefined;
  }

  try {
    return modelScopeOf(process.readSettings(ctx.cwd, ctx.isProjectTrusted()), { parent });
  } catch {
    hookDebugLog(
      "the settings with subagents.modelScope cannot be found, so no list counts",
      "models",
    );
    return undefined;
  }
}

// The model of `choice`, or a sentence for the user, which Pi shows as the
// error of the request. A hook can read it too, so it names the value and not
// our model.
function chosenModel(value: string, choice: AgentModelChoice<RealModel>): RealModel {
  if (choice.kind === "unavailable") {
    throw new Error(
      choice.reason === "scope"
        ? `The setting subagents.modelScope allows no model that can run ${value}. Add one to its allow list.`
        : `No model with a key can run ${value}. Choose a model with /model, or sign in to a provider.`,
    );
  }

  return choice.model;
}

// D-CPL4-09: one debug line for a value that does not give the model that it
// names. It names the id and the reason only.
function reportChoice(id: string, choice: AgentModelChoice<RealModel>): void {
  if (choice.kind === "session") {
    hookDebugLog(
      `${AGENT_MODEL_PROVIDER}/${id} runs on the session's model ${modelName(choice.model)}: ${choice.reason}`,
      "models",
    );
  } else if (choice.kind === "model" && choice.wanted !== undefined) {
    hookDebugLog(
      `${AGENT_MODEL_PROVIDER}/${id} runs on ${modelName(choice.model)}: ${choice.model.provider} has no ${choice.wanted} that can run`,
      "models",
    );
  }
}

/** Leaves `parent` as the model that the next background child of this process inherits. */
function publish(parent: string | undefined, { slot, env }: Process): void {
  writeChildModels(env, { parent, ids: offeredModelIds(slot) });
}

/** Keeps `model`, the real model of the session of `ctx` or none, for the agents that it starts. */
function rememberModel(
  ctx: Pick<ModelsContext, "sessionManager">,
  model: string | undefined,
  { kind, pi, process }: Registrant,
): void {
  const file = ctx.sessionManager.getSessionFile();
  if (file !== undefined) {
    rememberSessionModel(file, model, process.slot);
  }

  if (kind === "main") {
    rememberMainModel(pi, model, process.slot);
    publish(model, process);
  }
}

function route(
  value: string,
  request: ModelRouteRequest,
  ctx: ModelsContext,
  registrant: Registrant,
): ModelRoute {
  const { model: asked, reason, thinkingLevel } = request;
  const held = reason === "user" ? undefined : (request.failed ?? request.previous);
  if (held !== undefined) {
    return { model: held.model, thinkingLevel };
  }

  const available = physicalModels(ctx.modelRegistry.getAvailable());
  const starting = parentName(ctx, asked, registrant);
  const parent = available.find((model) => modelName(model) === starting);
  const choice = resolveAgentModel(value, {
    snapshot: { all: physicalModels(ctx.modelRegistry.getAll()), available },
    parent,
    scope: scopeFor(ctx, registrant, parent),
  });
  const model = chosenModel(value, choice);
  reportChoice(asked.id, choice);
  // A step of the workflow engine asks for a model that is not its session's.
  if (runsOn(ctx, asked)) {
    rememberModel(ctx, modelName(model), registrant);
  }

  return { model, thinkingLevel };
}

function registerModel(id: string, registrant: Registrant): void {
  const value = agentModelValue(id);
  if (value === undefined) {
    return;
  }

  const definition: ExtensionVirtualModel = {
    provider: AGENT_MODEL_PROVIDER,
    id,
    name: `Agent model ${value}`,
    thinkingLevels: THINKING_LEVELS,
    route: (request, ctx) => route(value, request, ctx, registrant),
  };
  registrant.pi.registerVirtualModel(definition);
}

// The real model of the child of `ctx`, once it is known.
function ownModel(ctx: ModelsContext, slot: object): string | undefined {
  return ctx.model === undefined || isAgentModel(ctx.model)
    ? sessionModel(ctx.sessionManager.getSessionFile(), slot)
    : modelName(ctx.model);
}

// Registers the models of the slot on a child's `pi`, and keeps the child's own
// real model once its session runs. The router keeps the one of a child on a
// virtual model. While this child has a call open that starts agents, a
// background child inherits this child's model. A child that ends sends no end
// of its open calls.
function registerChildModels(pi: AgentModelsPi, process: Process): void {
  const registrant: Registrant = { kind: "child", pi, process };
  for (const id of offeredModelIds(process.slot)) {
    registerModel(id, registrant);
  }

  let kept = false;
  pi.on("before_agent_start", (_event, ctx) => {
    if (!kept && ctx.model !== undefined && !isAgentModel(ctx.model)) {
      kept = true;
      rememberModel(ctx, modelName(ctx.model), registrant);
    }
  });
  const openCalls = new Set<string>();
  pi.on("tool_call", ({ toolName, toolCallId }, ctx) => {
    if (startsAgents(toolName)) {
      openCalls.add(toolCallId);
      publish(ownModel(ctx, process.slot), process);
    }
  });
  pi.on("tool_execution_end", ({ toolCallId }) => {
    if (openCalls.delete(toolCallId) && openCalls.size === 0) {
      publish(startingModel(undefined, process.slot), process);
    }
  });
  pi.on("session_shutdown", () => {
    if (openCalls.size > 0) {
      openCalls.clear();
      publish(startingModel(undefined, process.slot), process);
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

function offerToChildren(ids: readonly string[], process: Process): void {
  offerAgentModels(
    (child) => {
      registerChildModels(child, process);
    },
    ids,
    process.slot,
  );
}

/**
 * Registers the models on the `pi` of a background child, and offers them to
 * the children that it starts in its process. A process can run several
 * children, and each of them can write its own model into the variable, so
 * only the first registration reads it.
 */
export function registerBackgroundModels(
  pi: AgentModelsPi,
  env: NodeJS.ProcessEnv = globalThis.process.env,
  slot: object = globalThis,
  readSettings: ReadScopeSettings = createScopeSettingsReader(),
): void {
  const process: Process = { env, slot, readSettings };
  if (!agentModelsOffered(slot)) {
    const { parent, ids } = readChildModels(env);
    if (parent !== undefined) {
      rememberInheritedModel(parent, slot);
    }

    offerToChildren([...AGENT_MODEL_WORDS, ...ids], process);
  }

  registerChildModels(pi, process);
}

/** The models of agents in one load of a main Pi. */
export interface MainAgentModels {
  /**
   * Registers the six words and each model of `values` that this load has not
   * registered, offers them to the children, and keeps `model` as the main
   * session's. While no other model has a key, or neither pi-subagents nor the
   * workflow engine runs, it only keeps `values` for a later call, so Pi's list
   * of models stays as it is.
   */
  readonly follow: (
    ctx: ModelsContext,
    model: ModelRef | undefined,
    values?: readonly string[],
  ) => void;
  /** Gives the variable for the background children to another open main session, or removes it. */
  readonly end: () => void;
}

/** Creates the models of agents for the main session of `pi`. It reads nothing from Pi. */
export function createMainAgentModels(
  pi: AgentModelsPi & PiInventory,
  env: NodeJS.ProcessEnv = globalThis.process.env,
  slot: object = globalThis,
  readSettings: ReadScopeSettings = createScopeSettingsReader(),
): MainAgentModels {
  const process: Process = { env, slot, readSettings };
  const registrant: Registrant = { kind: "main", pi, process };
  const wanted = new Set(AGENT_MODEL_WORDS);
  const registered = new Set<string>();
  // The model of the last call, and at first a text that names none.
  let followed: string | undefined = "";

  function isWanted(ctx: ModelsContext): boolean {
    const { piSubagentsLoaded, workflowEngineLoaded } = softDepStatus(pi);
    return (
      (piSubagentsLoaded || workflowEngineLoaded) &&
      physicalModels(ctx.modelRegistry.getAvailable()).length > 0
    );
  }

  // The router keeps the real model of a session on a virtual one, so only a
  // change of the session's model drops it.
  function followModel(ctx: ModelsContext, model: ModelRef | undefined): void {
    const name = model === undefined ? undefined : modelName(model);
    const kept = name === followed ? mainModel(pi, slot) : undefined;
    rememberModel(ctx, model === undefined || isAgentModel(model) ? kept : name, registrant);
    followed = name;
  }

  return {
    follow: (ctx, model, values = []) => {
      for (const id of modelIds(values)) {
        wanted.add(id);
      }

      if (!isWanted(ctx)) {
        return;
      }

      for (const id of [...wanted].filter((candidate) => !registered.has(candidate))) {
        registerModel(id, registrant);
        registered.add(id);
      }

      offerToChildren([...wanted], process);
      followModel(ctx, model);
    },
    end: () => {
      if (forgetMainModel(pi, slot)) {
        publish(startingModel(undefined, slot), process);
      } else {
        clearChildModels(env);
      }
    },
  };
}
