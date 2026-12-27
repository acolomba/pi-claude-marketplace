// shared/agent-model-slot.ts
//
// D-CPL4-09: what the sessions of one process share about the models of
// agents. Pi loads an extension's modules again for each child, so a module's
// own state is never the main session's. The one place both share is
// `globalThis`, so the state stands there, under a symbol of this extension.
//
// It holds the function that registers the models on a child's Pi API, the one
// that registers the handlers of the calls that start agents, the ids of the
// models, and the real model of each session, so an agent
// can follow the session that starts it. A later load replaces the function
// and keeps the rest, because a child of the earlier load can still run.
//
// One process can hold two main sessions: the file of an agent can name this
// whole package as an extension, and then its child has a load of its own that
// acts as a main session. A program that uses Pi's SDK can also open several.
// So each main session keeps its own model here until it ends.
//
// T-04-15: any extension in Pi's process can reach the slot, as it can reach
// `process.env`. The value is checked each time it is read, and a value of
// another shape counts as none. A model in it is only a name to look up in
// Pi's registry.
//
// Each function takes the slot as a defaulted last parameter, so a test passes
// an object of its own. Production passes nothing.

import { hookDebugLog } from "./debug-log.ts";
import { errorMessage } from "./errors.ts";

import type { ExtensionAPI } from "../platform/pi-api.ts";

const AGENT_MODELS_KEY = Symbol.for("pi-claude-marketplace.agent-models.v1");

/** The number of sessions whose model is kept. The oldest leaves first. */
const MAX_SESSIONS = 256;

/** What the models of agents use of a session's Pi API. */
export type AgentModelsPi = Pick<ExtensionAPI, "on" | "registerVirtualModel">;

/** Registers the models of agents on the Pi API of a child. */
export type RegisterAgentModels = (pi: AgentModelsPi) => void;

/**
 * Registers the handlers of the calls that start agents that come before the
 * hooks on the Pi API of a child, and answers the function that registers the
 * one after them.
 */
export type RegisterAgentStarts = (pi: ExtensionAPI) => () => void;

interface AgentModelState {
  register: RegisterAgentModels | undefined;
  starts: RegisterAgentStarts | undefined;
  readonly ids: Set<string>;
  /** The model of each session, as `provider/id` or none, by the session's file. */
  readonly sessions: Map<string, string | undefined>;
  /** The model that this process inherited from the session that started it, as `provider/id`. */
  inherited: string | undefined;
  /** The model of each open main session, as `provider/id` or none. The last one kept its model last. */
  readonly mains: Map<object, string | undefined>;
}

function isOptionalFunction(value: unknown): boolean {
  return value === undefined || typeof value === "function";
}

function isOptionalText(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isState(value: unknown): value is AgentModelState {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const { register, starts, ids, sessions, inherited, mains } = value as Partial<
    Record<keyof AgentModelState, unknown>
  >;
  return (
    isOptionalFunction(register) &&
    isOptionalFunction(starts) &&
    ids instanceof Set &&
    sessions instanceof Map &&
    isOptionalText(inherited) &&
    mains instanceof Map
  );
}

function standingState(slot: object): AgentModelState | undefined {
  try {
    const held: unknown = Reflect.get(slot, AGENT_MODELS_KEY);
    return isState(held) ? held : undefined;
  } catch {
    return undefined;
  }
}

// The state in `slot`, or a new one that takes the place of a value that
// cannot be read. A slot that refuses the write leaves a state that no one shares.
function sharedState(slot: object): AgentModelState {
  const standing = standingState(slot);
  if (standing !== undefined) {
    return standing;
  }

  const state: AgentModelState = {
    register: undefined,
    starts: undefined,
    ids: new Set(),
    sessions: new Map(),
    inherited: undefined,
    mains: new Map(),
  };
  try {
    Reflect.set(slot, AGENT_MODELS_KEY, state);
  } catch {
    // The children then find no models, as in a session without this extension.
  }

  return state;
}

/** Puts `register` into `slot` for the children, and adds `ids` to those that stand there. */
export function offerAgentModels(
  register: RegisterAgentModels,
  ids: Iterable<string>,
  slot: object = globalThis,
): void {
  const state = sharedState(slot);
  state.register = register;
  for (const id of ids) {
    state.ids.add(id);
  }
}

/** Whether `slot` holds the function that registers the models. */
export function agentModelsOffered(slot: object = globalThis): boolean {
  return standingState(slot)?.register !== undefined;
}

/** The ids that stand in `slot`. */
export function offeredModelIds(slot: object = globalThis): readonly string[] {
  return [...(standingState(slot)?.ids ?? [])];
}

/**
 * Registers the models on the child's `pi` through the function in `slot`. It
 * never throws, because a throw would end the start of the child. An empty
 * slot registers nothing, and a failure leaves one debug line.
 */
export function registerOfferedModels(pi: AgentModelsPi, slot: object = globalThis): void {
  try {
    standingState(slot)?.register?.(pi);
  } catch (error: unknown) {
    hookDebugLog(`a child starts without the models of agents: ${errorMessage(error)}`, "models");
  }
}

/** Puts `starts` into `slot` for the children. */
export function offerAgentStarts(starts: RegisterAgentStarts, slot: object = globalThis): void {
  sharedState(slot).starts = starts;
}

// Runs `register` for a child, and leaves one debug line for a failure.
function registerForCalls(register: () => void): void {
  try {
    register();
  } catch (error: unknown) {
    hookDebugLog(`the calls of a child keep their models: ${errorMessage(error)}`, "models");
  }
}

/**
 * Registers the handlers before the hooks on the child's `pi` through the
 * function in `slot`, and answers the function for the one after them. Neither
 * throws, for the same reason as {@link registerOfferedModels}.
 */
export function registerOfferedStarts(pi: ExtensionAPI, slot: object = globalThis): () => void {
  let registerLast: (() => void) | undefined;
  registerForCalls(() => {
    registerLast = standingState(slot)?.starts?.(pi);
  });
  return () => {
    registerForCalls(() => registerLast?.());
  };
}

/** Keeps `model`, a `provider/id` or none, as the model of the session with the file `file`. */
export function rememberSessionModel(
  file: string,
  model: string | undefined,
  slot: object = globalThis,
): void {
  const { sessions } = sharedState(slot);
  sessions.delete(file);
  sessions.set(file, model);
  const [oldest] = sessions.keys();
  if (sessions.size > MAX_SESSIONS && oldest !== undefined) {
    sessions.delete(oldest);
  }
}

/** Keeps `model`, a `provider/id`, as the one that this process inherited. */
export function rememberInheritedModel(model: string, slot: object = globalThis): void {
  sharedState(slot).inherited = model;
}

/** Keeps `model`, a `provider/id` or none, as the model of the open main session `owner`. */
export function rememberMainModel(
  owner: object,
  model: string | undefined,
  slot: object = globalThis,
): void {
  const { mains } = sharedState(slot);
  mains.delete(owner);
  mains.set(owner, model);
}

/** The `provider/id` that the main session `owner` keeps, when it is known. */
export function mainModel(owner: object, slot: object = globalThis): string | undefined {
  return standingState(slot)?.mains.get(owner);
}

/** Forgets the main session `owner`, which ended. Returns whether another one is open. */
export function forgetMainModel(owner: object, slot: object = globalThis): boolean {
  const { mains } = sharedState(slot);
  mains.delete(owner);
  return mains.size > 0;
}

/** The `provider/id` that the session with the file `file` runs on, when it is known. */
export function sessionModel(
  file: string | undefined,
  slot: object = globalThis,
): string | undefined {
  return file === undefined ? undefined : standingState(slot)?.sessions.get(file);
}

/**
 * The `provider/id` of the session that started a child whose header names
 * `parentFile`: the model of that session's file, else the one that this
 * process inherited, else that of the main session which kept its model last.
 */
export function startingModel(
  parentFile: string | undefined,
  slot: object = globalThis,
): string | undefined {
  const state = standingState(slot);
  if (state === undefined) {
    return undefined;
  }

  const { sessions, inherited, mains } = state;
  return parentFile !== undefined && sessions.has(parentFile)
    ? sessions.get(parentFile)
    : (inherited ?? [...mains.values()].at(-1));
}
