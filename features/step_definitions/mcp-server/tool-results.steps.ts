/**
 * @fileoverview Steps about the results of MCP tools that Pi keeps in its saved
 * session (D-PO5-06).
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { type DataTable, Then } from "@cucumber/cucumber";

import { latestSessionFile, sessionsFolder } from "../../lib/saved-sessions.ts";

import type { ScenarioWorld } from "../../support/world.ts";

/** The members that a saved session's entry of a tool result has. */
interface ToolResultEntry {
  readonly message?: {
    readonly role: string;
    readonly toolName?: string;
    readonly content?: readonly { readonly text?: string }[];
  };
}

// The tool that finds an MCP tool gives a result of its own, which no server made.
Then(
  "the saved session holds these mcp tool results under the mcp implementation:",
  async function (this: ScenarioWorld, table: DataTable) {
    const text = await readFile(await latestSessionFile(sessionsFolder(this.tokens)), "utf8");
    const results = text
      .split("\n")
      .filter((line) => line !== "")
      .flatMap((line) => {
        const { message } = JSON.parse(line) as ToolResultEntry;
        return message?.role === "toolResult" && message.toolName !== "tool_search"
          ? [[String(message.toolName), (message.content ?? []).map((part) => part.text).join("")]]
          : [];
      });
    const [, ...rows] = table.raw();
    const expected = rows
      .filter(([profile]) => profile === this.mcpProfile)
      .map(([, ...cells]) => cells);
    assert.deepStrictEqual(results, expected);
  },
);
