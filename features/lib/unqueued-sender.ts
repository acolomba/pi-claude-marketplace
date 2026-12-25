import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that sends one user message with no delivery mode during
 * a run, as another extension can. Pi runs the `input` handlers and then refuses
 * the message. A profile Pi loads this one after the extension under test, so
 * its own `input` handler tells that the other handlers saw the message, and
 * the tool result waits for that, before the next queued message starts.
 */
export const UNQUEUED_SENDER_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function unqueuedSender(pi: ExtensionAPI): void {
  let seen: (() => void) | undefined;
  let sent = false;

  pi.on("input", (event) => {
    if (event.source === "extension") {
      seen?.();
    }

    return { action: "continue" };
  });

  pi.on("tool_result", async () => {
    if (sent) {
      return;
    }

    sent = true;
    const delivered = new Promise<void>((resolve) => {
      seen = resolve;
    });
    pi.sendUserMessage("Also note this.");
    await delivered;
  });
}
