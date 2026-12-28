/**
 * @fileoverview Steps about a user's own choices for a plugin's MCP server
 * across the plugin verbs that rewrite its entry, including a request timeout
 * the user wrote (D-08-01, D-08-02, D-CF6-09, D-PG1-11), the fields the user
 * wrote that beat this extension's defaults or that the closed table never
 * writes (D-PG9-03, D-PG9-05), the user's enable of a server the user had
 * disabled, a field that the user removed (D-PO1-06), and the whole
 * mcp-adapter.json file as the user keeps it (AFILE-06, D-08-02).
 */

import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given } from "@cucumber/cucumber";

import { writeMcpAdapterOverride } from "../../lib/mcp-server-files.ts";
import { expandTokens } from "../../lib/run-tokens.ts";
import { writeScenarioFile } from "../../lib/scenario-file.ts";

import type { ScenarioWorld } from "../../support/world.ts";

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Removes one field of the entry under `key` and keeps every other member.
// Returns the value that the field had.
async function removeEntryField(
  world: ScenarioWorld,
  scope: string,
  key: string,
  field: string,
): Promise<unknown> {
  const file = path.join(world.scopeRoot(scope), "mcp-adapter.json");
  const doc: unknown = JSON.parse(await readFile(file, "utf8"));
  const servers: unknown = isRecord(doc) ? doc.mcpServers : undefined;
  assert.ok(isRecord(doc) && isRecord(servers), `${file} holds no mcpServers object`);
  const entry = servers[key];
  assert.ok(isRecord(entry) && Object.hasOwn(entry, field), `${key} has no ${field} in ${file}`);
  const { [field]: removed, ...edited } = entry;
  const text = `${JSON.stringify({ ...doc, mcpServers: { ...servers, [key]: edited } }, null, 2)}\n`;
  await writeFile(file, text);
  assert.strictEqual(await readFile(file, "utf8"), text);
  return removed;
}

// The user's own edit of a plugin server's entry, under the key that
// pi-mcp-adapter shows for it, such as `plugin_demo_stub_`. The scenario
// observes the disabled choice, request timeout, or other fields through the
// adapter entry.
Given(
  "the user has disabled the mcp server {string} in the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, key: string, scope: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const written = await writeMcpAdapterOverride(file, key, { disabled: true });
    assert.strictEqual(await readFile(file, "utf8"), written);
  },
);

Given(
  "the user has set the request timeout of the mcp server {string} to {int} ms in the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, key: string, timeoutMs: number, scope: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const written = await writeMcpAdapterOverride(file, key, { requestTimeoutMs: timeoutMs });
    assert.strictEqual(await readFile(file, "utf8"), written);
  },
);

Given(
  "the user has written these fields on the mcp server {string} in the mcp-adapter.json file of the {word} scope:",
  async function (this: ScenarioWorld, key: string, scope: string, fieldsText: string) {
    const fields: unknown = JSON.parse(fieldsText);
    if (!isRecord(fields)) {
      throw new Error(`the user's fields are not a JSON object: ${fieldsText}`);
    }

    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const written = await writeMcpAdapterOverride(file, key, fields);
    assert.strictEqual(await readFile(file, "utf8"), written);
  },
);

// pi-mcp-adapter's `/mcp-adapter enable <key>` removes `disabled` from
// the entry under the key and keeps every other member, the marker included.
Given(
  "the user has enabled the mcp server {string} in the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, key: string, scope: string) {
    assert.strictEqual(await removeEntryField(this, scope, key, "disabled"), true);
  },
);

Given(
  "the user has removed the field {string} from the mcp server {string} in the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, field: string, key: string, scope: string) {
    await removeEntryField(this, scope, key, field);
  },
);

// AFILE-04: a comment that the user keeps in a file which holds the entries of
// installed plugins. The next rewrite of the file drops it, with a notice.
Given(
  "the user has added a comment to the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const text = `// my servers\n${await readFile(file, "utf8")}`;
    await writeFile(file, text);
    assert.strictEqual(await readFile(file, "utf8"), text);
  },
);

// The whole file as the user keeps it, such as a choice another plugin
// stored (D-08-02). The file must not exist yet.
Given(
  "the user has written the mcp-adapter.json file of the {word} scope with this text:",
  async function (this: ScenarioWorld, scope: string, text: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    await mkdir(path.dirname(file), { recursive: true });
    await writeScenarioFile(this, file, expandTokens(text, this.tokens));
  },
);
