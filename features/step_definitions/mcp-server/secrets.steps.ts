/**
 * @fileoverview Steps about the secrets of a plugin's MCP servers: the command
 * in an mcp-adapter.json entry that prints a secret (D-PO5-02).
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Then } from "@cucumber/cucumber";

import { MCP_STUB_SERVER } from "../../lib/mcp-stub-server.ts";
import { projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

/** The program that the command starts. */
const PRINT_OPTION = fileURLToPath(
  new URL("../../../extensions/pi-claude-marketplace/print-option.ts", import.meta.url),
);

/** An env value that starts a program with one argument, in the form of a POSIX shell. */
const COMMAND = /^!'(?<node>[^']+)' '(?<program>[^']+)' (?<argument>[A-Za-z0-9_-]+)$/u;

/** Returns what the argument of a secret's command says, and every other value as it is. */
function decodedCommand(value: string): unknown {
  const { node, program, argument } = COMMAND.exec(value)?.groups ?? {};
  if (argument === undefined) {
    return value;
  }

  assert.deepStrictEqual([node, program], [process.execPath, PRINT_OPTION]);
  return JSON.parse(Buffer.from(argument, "base64url").toString("utf8")) as unknown;
}

// D-PO5-02: the argument of the command names a plugin, two files, and an
// option, and it is not encrypted. The whole entry is compared, so a value of
// the secret in any field fails here.
Then(
  "the mcp-adapter.json entry {string} of the {word} scope is this, apart from the stub's command and path, and its secret commands decoded:",
  async function (this: ScenarioWorld, entryName: string, scope: string, text: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const { mcpServers } = JSON.parse(await readFile(file, "utf8")) as {
      mcpServers: Record<
        string,
        { command: string; args: string[]; env: Record<string, string> } | undefined
      >;
    };
    const { command, args = [], env = {}, ...fields } = mcpServers[entryName] ?? {};
    assert.deepStrictEqual([command, args[0]], [process.execPath, MCP_STUB_SERVER]);
    const shown = {
      args: args.slice(1),
      env: Object.fromEntries(
        Object.entries(env).map(([name, value]) => [name, decodedCommand(value)]),
      ),
      ...fields,
    };
    assert.strictEqual(projectTokens("text", JSON.stringify(shown, null, 2), this.tokens), text);
  },
);
