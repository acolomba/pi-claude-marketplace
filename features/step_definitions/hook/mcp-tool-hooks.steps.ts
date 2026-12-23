/**
 * @fileoverview Steps about the calls that a hook of the type `mcp_tool` makes
 * to a stub MCP server: the server that a user configured, whose records name
 * the plugin `user`, the answers a server gives, and the tool calls it
 * received.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import {
  HOOK_MCP_TOOL_SERVER,
  type StubAnswer,
  writeStubAnswers,
} from "../../lib/hook-mcp-tool-server.ts";
import { writeMcpAdapterOverride } from "../../lib/mcp-server-files.ts";
import { readStubRequests } from "../../lib/mcp-stub-server.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const ANSWER_COLUMNS = ["text", "characters", "error", "delay seconds"];

function stubAnswer([text = "", characters = "", error = "", delay = ""]: string[]): StubAnswer {
  assert.ok(
    (text === "") !== (characters === ""),
    "an answer has a text or a number of characters",
  );
  assert.match(characters, /^\d*$/u);
  assert.match(error, /^(?:true)?$/u);
  assert.match(delay, /^(?:\d+(?:\.\d+)?)?$/u);
  return {
    ...(characters === "" ? { text } : { characters: Number(characters) }),
    ...(error === "" ? {} : { error: true }),
    ...(delay === "" ? {} : { delaySeconds: Number(delay) }),
  };
}

Given(
  "the user has configured the hooks' stub mcp server {string} in the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, server: string, scope: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const written = await writeMcpAdapterOverride(file, server, {
      command: process.execPath,
      args: [HOOK_MCP_TOOL_SERVER, "echo", "user", server],
    });
    assert.strictEqual(await readFile(file, "utf8"), written);
  },
);

Given(
  "the hooks' stub mcp server {string} of the plugin {string} gives these answers:",
  async function (this: ScenarioWorld, server: string, plugin: string, table: DataTable) {
    const [columns, ...rows] = table.raw();
    assert.deepStrictEqual(columns, ANSWER_COLUMNS);
    await writeStubAnswers(this.profileHarness(), plugin, server, rows.map(stubAnswer));
  },
);

Then(
  "the hooks' stub mcp server {string} of the plugin {string} has received these tool calls:",
  async function (this: ScenarioWorld, server: string, plugin: string, table: DataTable) {
    const requests = await readStubRequests(this.profileHarness());
    const calls = requests
      .filter(
        (request) =>
          request.plugin === plugin && request.server === server && request.method === "tools/call",
      )
      .map(({ params }) => {
        const { name, arguments: input } = params as { name: string; arguments: unknown };
        return [name, JSON.stringify(input)];
      });
    assert.deepStrictEqual([["tool", "arguments"], ...calls], table.raw());
  },
);
