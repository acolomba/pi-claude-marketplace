import { fileURLToPath } from "node:url";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that puts a line of context before each prompt, as an
 * extension that rewrites the user's input does. Pi runs the `input` handlers
 * in load order, and a profile Pi loads this one after the extension under
 * test, so the line that the extension finished is the one it rewrites.
 */
export const INPUT_REWRITER_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function inputRewriter(pi: ExtensionAPI): void {
  pi.on("input", (event) => ({
    action: "transform",
    text: `Context: the notes are short.\n\n${event.text}`,
  }));
}
