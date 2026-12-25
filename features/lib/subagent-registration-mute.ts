/**
 * @fileoverview A Pi extension that answers each runtime agent registration
 * with a result of no known shape, before pi-subagents' own listener sees the
 * request. It loads before pi-subagents, so the real companion stays loaded
 * and supplies the `subagent` tool, but its answer never reaches this
 * extension (D-RG17-13).
 */

import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The absolute path of the extension that mutes pi-subagents' registration answer. */
export const SUBAGENT_REGISTRATION_MUTE_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function subagentRegistrationMute(pi: ExtensionAPI): void {
  pi.events.on("pi-subagents:runtime-agent-register:v1", (request) => {
    if (typeof request === "object" && request !== null) {
      Object.assign(request, { result: {} });
    }
  });
}
