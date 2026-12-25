/**
 * @fileoverview A Pi extension that stands in for a pi-subagents release whose
 * answer to a delegation this extension cannot read. It registers each runtime
 * agent, acknowledges each structured delegation request with `started`, and
 * after the emit returns answers it with the request's ids and a status of no
 * known value (FMRUN-04).
 */

import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The absolute path of the extension that sends the unreadable answer. */
export const SUBAGENT_UNREADABLE_ANSWER_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function subagentUnreadableAnswer(pi: ExtensionAPI): void {
  pi.events.on("pi-subagents:runtime-agent-register:v1", (request) => {
    if (typeof request === "object" && request !== null) {
      Object.assign(request, { result: { ok: true, registration: { dispose: () => undefined } } });
    }
  });

  pi.events.on("prompt-template:subagent:request", (request) => {
    if (typeof request !== "object" || request === null) {
      return;
    }

    const { requestId, ownerRunId, nodeId }: Partial<Record<string, unknown>> = request;
    const ids = { requestId, ownerRunId, nodeId };
    pi.events.emit("prompt-template:subagent:started", ids);
    setImmediate(() => {
      pi.events.emit("prompt-template:subagent:response", { ...ids, status: "done" });
    });
  });
}
