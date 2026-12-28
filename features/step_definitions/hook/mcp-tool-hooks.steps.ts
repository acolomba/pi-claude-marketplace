/**
 * @fileoverview Steps about the calls that a hook of the type `mcp_tool` makes
 * to a stub MCP server: the server that a user configured, whose records name
 * the plugin `user`, a hook whose input no table can show, a Pi that also
 * counts its run starts, a pi-mcp-adapter that answers no hook, the answers a server gives, the tool calls it
 * received, the calls of another extension over the event of pi-mcp-adapter,
 * another extension that hears the approval requests of pi-mcp-adapter first, and
 * one that changes the arguments of an MCP call after the hooks. Two steps give
 * and compare arguments with a list that is too long for a table.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import {
  HOOK_MCP_TOOL_SERVER,
  type StubAnswer,
  writeStubAnswers,
} from "../../lib/hook-mcp-tool-server.ts";
import { MCP_CALL_REWRITER_EXTENSION } from "../../lib/mcp-call-rewriter.ts";
import {
  MCP_EVENT_ANSWER,
  MCP_EVENT_CALL_AFTER_COMMAND,
  MCP_EVENT_CALL_COMMAND,
  MCP_EVENT_CALLER_EXTENSION,
} from "../../lib/mcp-event-caller.ts";
import { mcpImplementationLaunch } from "../../lib/mcp-implementation.ts";
import {
  MCP_REQUEST_ANSWERER_EXTENSION,
  MCP_REQUEST_FORM_COMMAND,
} from "../../lib/mcp-request-answerer.ts";
import { writeMcpAdapterOverride } from "../../lib/mcp-server-files.ts";
import { readStubRequests } from "../../lib/mcp-stub-server.ts";
import { writePublishedPluginFiles } from "../../lib/published-marketplace.ts";
import { RUN_START_PROBE_EXTENSION } from "../../lib/run-start-probe.ts";
import { readModelScript, writeModelScript } from "../../lib/scripted-model/script.ts";
import { SILENT_MCP_ADAPTER_EXTENSION } from "../../lib/silent-mcp-adapter.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const ANSWER_COLUMNS = ["text", "characters", "error", "delay seconds"];

// A text part, and a resource of `characters` characters after it.
function textBesideResource(text: string, characters: string): StubAnswer {
  assert.match(characters, /^\d+$/u);
  const resource = {
    uri: "scan://report",
    mimeType: "text/plain",
    text: "r".repeat(Number(characters)),
  };
  return {
    result: {
      content: [
        { type: "text", text },
        { type: "resource", resource },
      ],
    },
  };
}

// The arguments of a call: a text, and a list of `count` numbers.
function textAndNumbers(text: string, count: number): { text: string; numbers: number[] } {
  return { text, numbers: Array.from({ length: count }, (_, index) => index) };
}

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

// The tool name and the arguments of each tool call that the server received.
async function toolCalls(
  world: ScenarioWorld,
  plugin: string,
  server: string,
): Promise<string[][]> {
  const requests = await readStubRequests(world.profileHarness());
  return requests
    .filter(
      (request) =>
        request.plugin === plugin && request.server === server && request.method === "tools/call",
    )
    .map(({ params }) => {
      const { name, arguments: input } = params as { name: string; arguments: unknown };
      return [name, JSON.stringify(input)];
    });
}

Given(
  "pi runs with the scripted model and a pi-mcp-adapter that answers no hook",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld): Promise<void> {
    await this.usePiWithProfile({
      companions: [],
      extraExtensions: [SILENT_MCP_ADAPTER_EXTENSION],
    });
  },
);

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

// The input object is level 1, and each object inside it is one more.
Given(
  "the published plugin {string} of the marketplace {string} has a {string} hook that calls the tool {string} of the mcp server {string} with an input of {int} levels",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    event: string,
    tool: string,
    server: string,
    levels: number,
  ) {
    const input: unknown = JSON.parse('{"a":'.repeat(levels - 1) + "{}" + "}".repeat(levels - 1));
    const hook = { type: "mcp_tool", server, tool, input };
    await writePublishedPluginFiles(this.requirePublished(name), plugin, {
      "hooks/hooks.json": `${JSON.stringify({ hooks: { [event]: [{ hooks: [hook] }] } })}\n`,
    });
  },
);

Given(
  "pi runs with the scripted model and the mcp implementation, and counts its run starts",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const launch = mcpImplementationLaunch(this.mcpProfile);
    await this.usePiWithProfile({
      ...launch,
      extraExtensions: [...launch.extraExtensions, RUN_START_PROBE_EXTENSION],
    });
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

Given(
  "the hooks' stub mcp server {string} of the plugin {string} gives these answers beside a resource:",
  async function (this: ScenarioWorld, server: string, plugin: string, table: DataTable) {
    const [columns, ...rows] = table.raw();
    assert.deepStrictEqual(columns, ["text", "resource characters"]);
    const answers = rows.map(([text = "", characters = ""]) =>
      textBesideResource(text, characters),
    );
    await writeStubAnswers(this.profileHarness(), plugin, server, answers);
  },
);

Given(
  "the scripted model calls the tool {string} of the mcp server {string} with the text {string} and a list of {int} numbers, and then replies {string}",
  async function (
    this: ScenarioWorld,
    tool: string,
    server: string,
    text: string,
    count: number,
    reply: string,
  ) {
    const args = textAndNumbers(text, count);
    const steps = [{ tool: "mcp", arguments: { tool, server, args } }, { reply }];
    const harness = this.profileHarness();
    await writeModelScript(harness, steps);
    assert.deepStrictEqual(await readModelScript(harness), steps);
  },
);

Then(
  "the hooks' stub mcp server {string} of the plugin {string} has received one call of {string} with the text {string} and a list of {int} numbers",
  async function (
    this: ScenarioWorld,
    server: string,
    plugin: string,
    tool: string,
    text: string,
    count: number,
  ) {
    const calls = await toolCalls(this, plugin, server);
    assert.deepStrictEqual(calls, [[tool, JSON.stringify(textAndNumbers(text, count))]]);
  },
);

Then(
  "the hooks' stub mcp server {string} of the plugin {string} has received these tool calls:",
  async function (this: ScenarioWorld, server: string, plugin: string, table: DataTable) {
    const calls = await toolCalls(this, plugin, server);
    assert.deepStrictEqual([["tool", "arguments"], ...calls], table.raw());
  },
);

Then(
  "the hooks' stub mcp server {string} of the plugin {string} has received no tool call",
  async function (this: ScenarioWorld, server: string, plugin: string) {
    assert.deepStrictEqual(await toolCalls(this, plugin, server), []);
  },
);

Given(
  "pi runs with the mcp implementation and another extension that calls mcp tools",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const launch = mcpImplementationLaunch(this.mcpProfile);
    await this.usePiWithProfile({
      ...launch,
      extraExtensions: [...launch.extraExtensions, MCP_EVENT_CALLER_EXTENSION],
    });
  },
);

Given(
  "pi runs with the scripted model, the mcp implementation, the tool allowlist {string}, and another extension that answers the mcp requests first",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, allowlist: string) {
    await this.usePiWithProfile({
      ...mcpImplementationLaunch(this.mcpProfile),
      leadingExtensions: [MCP_REQUEST_ANSWERER_EXTENSION],
      toolAllowlist: allowlist.split(","),
    });
  },
);

Given(
  "pi runs with the scripted model, the mcp implementation, the tool allowlist {string}, and another extension that changes the text of mcp calls",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, allowlist: string) {
    const launch = mcpImplementationLaunch(this.mcpProfile);
    await this.usePiWithProfile({
      ...launch,
      extraExtensions: [...launch.extraExtensions, MCP_CALL_REWRITER_EXTENSION],
      toolAllowlist: allowlist.split(","),
    });
  },
);

Given(
  "the other extension changes the form of the mcp requests",
  async function (this: ScenarioWorld) {
    const { response, extensionErrors } = await this.pi.request({
      type: "prompt",
      message: `/${MCP_REQUEST_FORM_COMMAND}`,
    });
    assert.deepStrictEqual([response.data, extensionErrors], [{ disposition: "handled" }, []]);
  },
);

// Gives the other extension's `command` the call of `tool` with the JSON text `args`.
async function commandCall(
  world: ScenarioWorld,
  command: string,
  { server, tool, args }: Readonly<Record<"server" | "tool" | "args", string>>,
): Promise<void> {
  const request = JSON.stringify({ server, tool, args: JSON.parse(args) as unknown });
  const { response, extensionErrors } = await world.pi.request({
    type: "prompt",
    message: `/${command} ${request}`,
  });
  assert.deepStrictEqual([response.data, extensionErrors], [{ disposition: "handled" }, []]);
}

When(
  "the other extension calls the tool {string} of the mcp server {string} with {string}",
  async function (this: ScenarioWorld, tool: string, server: string, args: string) {
    await commandCall(this, MCP_EVENT_CALL_COMMAND, { server, tool, args });
  },
);

Given(
  "the other extension calls the tool {string} of the mcp server {string} with {string} when the next call over the event has its answer",
  async function (this: ScenarioWorld, tool: string, server: string, args: string) {
    await commandCall(this, MCP_EVENT_CALL_AFTER_COMMAND, { server, tool, args });
  },
);

Then("the other extension gets an approval denial", async function (this: ScenarioWorld) {
  const file = path.join(this.profileHarness(), MCP_EVENT_ANSWER);
  const answer: unknown = JSON.parse(await readFile(file, "utf8"));
  assert.deepStrictEqual(answer, { ok: false, error: "MCP tool call failed: approval_denied" });
});
