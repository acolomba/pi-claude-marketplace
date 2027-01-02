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
// Around the hooks it registers the handlers of the calls of the child that
// start agents (D-CPL4-04). The last one gives a call the real model of an
// agent, and the first ones show each later event to the hooks as the model
// wrote the call.
//
// A background child also offers its hooks to children in its own process.
// Its own entry loads before the offer exists, so it attaches nothing twice.

import { registerOfferedStarts } from "./shared/agent-model-slot.ts";
import { attachChildHooks } from "./shared/child-hooks-slot.ts";

import type { ExtensionAPI } from "./platform/pi-api.ts";

/**
 * Registers the plugin hooks of a child, with the handlers of its calls that
 * start agents, on `pi` through the main session's functions. `slot` holds the
 * functions. Pi's loader passes only `pi`, so production reads `globalThis`.
 */
export default async function childHooks(
  pi: ExtensionAPI,
  slot: object = globalThis,
): Promise<void> {
  const registerLast = registerOfferedStarts(pi, slot);
  await attachChildHooks(pi, "child", slot);
  registerLast();
}
