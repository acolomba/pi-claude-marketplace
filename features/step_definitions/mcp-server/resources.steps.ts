/**
 * @fileoverview Steps about the resources of a plugin's MCP server: a stub
 * server that offers one static text resource, which the model lists and reads
 * through the active MCP implementation (PG-MCP-08, D-PG9-10).
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { publishStubMcpServer, stubMcpFileText } from "../../lib/mcp-server-files.ts";
import { STUB_RESOURCE_VARIABLE } from "../../lib/mcp-stub-server.ts";
import { callMessageRows, modelCallsOf } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} has the stub mcp server {string} with the text resource {string}",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    server: string,
    resource: string,
  ) {
    const stub = { plugin, server, env: { [STUB_RESOURCE_VARIABLE]: resource } };
    const file = await publishStubMcpServer(this.requirePublished(name), stub);
    assert.strictEqual(await readFile(file, "utf8"), stubMcpFileText(stub));
  },
);

const LISTED_RESOURCES = "list_mcp_resources returned: ";

// Every resource of the result of Pi's `list_mcp_resources`, the last tool
// result of the turn. Its other members are Pi's own, so the step drops them.
Then(
  "the model's last tool call lists these mcp resources:",
  function (this: ScenarioWorld, table: DataTable) {
    const results = callMessageRows(modelCallsOf(this.requireTurn().logs)).filter(
      ([, role]) => role === "tool result",
    );
    const text = results.at(-1)?.[2] ?? "";
    assert.ok(text.startsWith(LISTED_RESOURCES), `the last tool call lists no resources: ${text}`);
    const { resources } = JSON.parse(text.slice(LISTED_RESOURCES.length)) as {
      resources: readonly { server: string; uri: string }[];
    };
    const rows = resources.map(({ server, uri }) => [server, uri]);
    assert.deepStrictEqual([["server", "uri"], ...rows], table.raw());
    this.markTurnCompared();
  },
);
