/**
 * @fileoverview A Pi extension that stands in for another extension's tool
 * named `subagent`. The repository's `package.json` is the nearest one above
 * this file, so the hooks bridge does not take the tool for pi-subagents'
 * own (D-RG4-01).
 */

import { fileURLToPath } from "node:url";

import Type from "typebox";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/** The absolute path of the extension that registers the foreign `subagent` tool. */
export const FOREIGN_SUBAGENT_TOOL_EXTENSION = fileURLToPath(import.meta.url);

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function foreignSubagentTool(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "subagent",
    label: "Foreign subagent",
    description: "A tool of another extension that borrows the name subagent.",
    parameters: Type.Object({ agent: Type.String(), task: Type.String() }),
    execute: () =>
      Promise.resolve({
        content: [{ type: "text", text: "foreign subagent ran" }],
        details: undefined,
      }),
  });
}
