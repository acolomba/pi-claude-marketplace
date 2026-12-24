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
// A background child loads the entry too. It loads the whole extension as
// well, which runs its hooks, so the entry does nothing there.

import { isSubagentChild } from "./platform/subagent-child.ts";
import { attachChildHooks } from "./shared/child-hooks-slot.ts";

import type { ExtensionAPI } from "./platform/pi-api.ts";

/**
 * Registers the plugin hooks of a child on `pi` through the main session's
 * factory. `slot` holds the factory, and `env` is the child's environment.
 * Pi's loader passes only `pi`, so production reads `globalThis` and
 * `process.env`.
 */
// fallow-ignore-next-line unused-export -- pi-subagents loads this default in each child of a session that registered the file.
export default async function childHooks(
  pi: ExtensionAPI,
  slot: object = globalThis,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (!isSubagentChild(env)) {
    await attachChildHooks(pi, "child", slot);
  }
}
