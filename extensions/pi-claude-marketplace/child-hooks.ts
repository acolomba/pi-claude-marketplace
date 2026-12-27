// child-hooks.ts
//
// D-FCH-01: the third entry of this extension. pi-subagents loads it in every
// child that runs in Pi's own process, because the main session adds it to
// pi-subagents' required child extensions. `package.json` `pi.extensions`
// never names it, so no main session loads it. It hands the child's Pi API to
// the factory that the main session left in the slot (D-FCH-02).
//
// FCH-07: pi-subagents ends the launch of a child when a required extension
// throws while it loads, and that holds for every agent of the session, also
// for the user's own. So the entry never throws, and it does nothing when no
// factory can be read. Every child compiles this file and its imports again,
// so it imports nothing of the hooks bridge.
//
// D-CPL4-09: the entry also registers the models that the files of plugin
// agents name. It does so first and in every process, because pi-subagents
// looks up the child's model as soon as the extensions are loaded.
//
// Around the hooks it registers the handlers of the calls of the child that
// start agents (D-CPL4-04). The last one gives a call the real model of an
// agent, and the first ones show each later event to the hooks as the model
// wrote the call.
//
// A background child loads the entry too. It loads the whole extension as
// well, which runs its hooks, so the entry adds no hooks there. It does not
// load the extension when the user gave it to Pi with `--extension` only, and
// its process starts with an empty slot, so there the entry itself registers
// the models that the process inherits.

import { isSubagentChild } from "./platform/subagent-child.ts";
import {
  agentModelsOffered,
  registerOfferedModels,
  registerOfferedStarts,
} from "./shared/agent-model-slot.ts";
import { attachChildHooks } from "./shared/child-hooks-slot.ts";
import { hookDebugLog } from "./shared/debug-log.ts";
import { errorMessage } from "./shared/errors.ts";

import type { ExtensionAPI } from "./platform/pi-api.ts";

// The router is loaded here and by no static import. In a checkout, each child
// compiles every import of this file again, and a child in Pi's own process
// needs none of the router's code.
async function registerInheritedModels(
  pi: ExtensionAPI,
  slot: object,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  try {
    const { registerBackgroundModels } =
      await import("./orchestrators/agent-models/virtual-models.ts");
    registerBackgroundModels(pi, env, slot);
  } catch (error: unknown) {
    hookDebugLog(`a child starts without the models of agents: ${errorMessage(error)}`, "models");
  }
}

/**
 * Registers the models of agents and the plugin hooks of a child on `pi`
 * through the main session's functions. `slot` holds the functions, and `env`
 * is the child's environment. Pi's loader passes only `pi`, so production reads
 * `globalThis` and `process.env`.
 */
export default async function childHooks(
  pi: ExtensionAPI,
  slot: object = globalThis,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const background = isSubagentChild(env);
  if (background && !agentModelsOffered(slot)) {
    await registerInheritedModels(pi, slot, env);
  } else {
    registerOfferedModels(pi, slot);
  }

  if (!background) {
    const registerLast = registerOfferedStarts(pi, slot);
    await attachChildHooks(pi, "child", slot);
    registerLast();
  }
}
