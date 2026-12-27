// shared/agent-model-slot.ts
//
// D-CPL4-04: how a child in Pi's own process gets the handlers of the calls that
// start agents. Pi loads an extension's modules again for each child, so a
// module's own state is never the main session's. The one place both share is
// `globalThis`, so the function that registers the handlers stands there, under
// a symbol of this extension. A later load replaces it.
//
// T-04-15: any extension in Pi's process can reach the slot, as it can reach
// `process.env`. The value is checked each time it is read, and a value of
// another shape counts as none.
//
// Each function takes the slot as a defaulted last parameter, so a test passes
// an object of its own. Production passes nothing.

import { hookDebugLog } from "./debug-log.ts";
import { errorMessage } from "./errors.ts";

import type { ExtensionAPI } from "../platform/pi-api.ts";

const AGENT_STARTS_KEY = Symbol.for("pi-claude-marketplace.agent-starts.v1");

/**
 * Registers the handlers of the calls that start agents that come before the
 * hooks on the Pi API of a child, and answers the function that registers the
 * one after them.
 */
export type RegisterAgentStarts = (pi: ExtensionAPI) => () => void;

/** Puts `starts` into `slot` for the children. A slot that refuses it leaves them without. */
export function offerAgentStarts(starts: RegisterAgentStarts, slot: object = globalThis): void {
  Reflect.set(slot, AGENT_STARTS_KEY, starts);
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
 * throws, because a throw would end the start of the child.
 */
export function registerOfferedStarts(pi: ExtensionAPI, slot: object = globalThis): () => void {
  let registerLast: (() => void) | undefined;
  registerForCalls(() => {
    const starts: unknown = Reflect.get(slot, AGENT_STARTS_KEY);
    registerLast = typeof starts === "function" ? (starts as RegisterAgentStarts)(pi) : undefined;
  });
  return () => {
    registerForCalls(() => registerLast?.());
  };
}
