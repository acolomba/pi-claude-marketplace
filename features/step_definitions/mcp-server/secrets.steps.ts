/**
 * @fileoverview Steps about the secrets of a plugin's MCP servers: the command
 * in an mcp-adapter.json entry that prints a secret, the state of an entry
 * after the user's Node moved (D-PO5-02), the servers that the file names, what
 * other processes hold while a server uses a secret (OPTSEC-02), an entry of
 * the user that has the name of a server without an entry, pi-mcp-adapter's own
 * command that turns a server off and on, every start of a stub server
 * (D-PO5-03), and Pi's own tool search, which gives the model such a server's
 * tools (D-PO5-04).
 */

import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { hookMcpCallScript } from "../../lib/hook-mcp-calls.ts";
import { mcpImplementationLaunch } from "../../lib/mcp-implementation.ts";
import { MCP_STUB_SERVER, readStubRequests } from "../../lib/mcp-stub-server.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { readModelScript, writeModelScript } from "../../lib/scripted-model/script.ts";
import { readTextIfPresent } from "../../lib/turn-records.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

/** The program that the command starts. */
const PRINT_OPTION = fileURLToPath(
  new URL("../../../extensions/pi-claude-marketplace/print-option.ts", import.meta.url),
);

/** An env or header value that starts a program with one argument, in the form of a POSIX shell. */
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

function decodedCommands(values: Readonly<Record<string, string>>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, decodedCommand(value)]),
  );
}

/** The fields of an entry of `mcp-adapter.json` that the steps read. */
interface AdapterEntry {
  readonly url?: string;
  readonly command?: string;
  readonly args?: readonly string[];
  readonly env?: Readonly<Record<string, string>>;
  readonly headers?: Readonly<Record<string, string>>;
}

/** The entry `name` in the `mcp-adapter.json` of a scope, which must hold one. */
async function adapterEntry(
  world: ScenarioWorld,
  scope: string,
  name: string,
): Promise<AdapterEntry> {
  const file = path.join(world.scopeRoot(scope), "mcp-adapter.json");
  const { mcpServers } = JSON.parse(await readFile(file, "utf8")) as {
    mcpServers: Record<string, AdapterEntry | undefined>;
  };
  const entry = mcpServers[name];
  return entry ?? assert.fail(`${file} holds no entry "${name}"`);
}

// D-PO5-01: which servers have an entry. An entry can hold a value, so a
// failure shows the keys only.
async function adapterServerNames(world: ScenarioWorld, scope: string): Promise<string[]> {
  const text = await readTextIfPresent(path.join(world.scopeRoot(scope), "mcp-adapter.json"));
  const { mcpServers } = JSON.parse(text ?? '{"mcpServers":{}}') as { mcpServers: object };
  return Object.keys(mcpServers);
}

Then(
  "the mcp-adapter.json file of the {word} scope names these mcp servers:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const names = await adapterServerNames(this, scope);
    assert.deepStrictEqual([["name"], ...names.map((name) => [name])], table.raw());
  },
);

Then(
  "the mcp-adapter.json file of the {word} scope names no mcp server",
  async function (this: ScenarioWorld, scope: string) {
    assert.deepStrictEqual(await adapterServerNames(this, scope), []);
  },
);

// D-PO5-02: an update of Node can move its executable, so an entry from before
// the update names a file that is gone. Every other byte of the file stays.
Given(
  "the secret commands of the mcp-adapter.json entry {string} of the {word} scope name the node {string}",
  async function (this: ScenarioWorld, entryName: string, scope: string, node: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const doc = JSON.parse(await readFile(file, "utf8")) as {
      mcpServers: Record<string, { env: Record<string, string> } | undefined>;
    };
    const env = doc.mcpServers[entryName]?.env ?? {};
    const commands = Object.entries(env).filter(([, value]) => COMMAND.test(value));
    assert.notStrictEqual(commands.length, 0, `${entryName} has no secret command`);
    for (const [name, value] of commands) {
      env[name] = value.replace(process.execPath, node);
    }

    await writeFile(file, `${JSON.stringify(doc, null, 2)}\n`);
  },
);

// D-PO5-03: the way out that the notice on a taken name gives. Every other
// member of the file stays.
When(
  "the user removes the mcp server {string} from the mcp-adapter.json file of the {word} scope",
  async function (this: ScenarioWorld, entryName: string, scope: string) {
    const file = path.join(this.scopeRoot(scope), "mcp-adapter.json");
    const doc = JSON.parse(await readFile(file, "utf8")) as { mcpServers: Record<string, unknown> };
    const { [entryName]: removed, ...mcpServers } = doc.mcpServers;
    assert.notStrictEqual(removed, undefined, `${file} holds no entry "${entryName}"`);
    await writeFile(file, `${JSON.stringify({ ...doc, mcpServers }, null, 2)}\n`);
  },
);

// D-PO5-04: pi-mcp-adapter leaves Pi's own tool search off, and a tool of a
// server without an entry reaches the model under its name in Pi only through
// that search. Every other member of the user's Pi settings stays. Pi reads
// them when it starts.
Given("the user has turned on pi's tool search", async function (this: ScenarioWorld) {
  const file = path.join(this.tokens.agentDir, "settings.json");
  const before = await readTextIfPresent(file);
  this.onRelease(() => (before === undefined ? rm(file) : writeFile(file, before)));
  const { defaultTools, ...others } = JSON.parse(before ?? "{}") as Record<string, unknown>;
  assert.strictEqual(defaultTools, undefined, `${file} names default tools`);
  const after = JSON.stringify({ ...others, defaultTools: ["+tool_search"] });
  await writeFile(file, `${after}\n`);
});

// Pi loads every extension twice in a project that needs a trust decision, so
// this start gets two starts' budget.
Given(
  "pi runs with the scripted model and the mcp implementation in an untrusted project",
  { timeout: 2 * PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    await this.usePiWithProfile({
      ...mcpImplementationLaunch(this.mcpProfile),
      trust: "untrusted",
    });
  },
);

// D-PO5-03: `/mcp-adapter disable` and `enable` write the server's entry in the
// project's mcp-adapter.json. The notify of the command names that file and says
// what changed, so a refusal fails the step.
When(
  "the user turns the mcp server {string} {word} with the command of pi-mcp-adapter",
  async function (this: ScenarioWorld, entryName: string, state: string) {
    assert.ok(state === "off" || state === "on", `${state} is no state of a server`);
    const [subcommand, change] = state === "off" ? ["disable", "Disabled"] : ["enable", "Enabled"];
    const start = this.pi.recordCount();
    const { response, entries, extensionErrors, dialogs } = await this.pi.request({
      type: "prompt",
      message: `/mcp-adapter ${subcommand} ${entryName}`,
    });
    assert.deepStrictEqual(
      [response.data, entries, extensionErrors, dialogs],
      [{ disposition: "handled" }, [], [], []],
    );
    const file = path.join(this.tokens.projectDir, ".pi", "mcp-adapter.json");
    const shown = this.pi
      .recordsSince(start)
      .filter(({ type, method }) => type === "extension_ui_request" && method === "notify")
      .map(({ message }) => String(message).slice(0, String(message).indexOf(" \u2014 ")));
    assert.deepStrictEqual(shown, [`${change} server "${entryName}" in ${file}`]);
  },
);

// D-PO5-02: the argument of the command names a plugin, two files, and an
// option, and it is not encrypted. The whole entry is compared, so a value of
// the secret in any field fails here.
Then(
  "the mcp-adapter.json entry {string} of the {word} scope is this, apart from the stub's command and path, and its secret commands decoded:",
  async function (this: ScenarioWorld, entryName: string, scope: string, text: string) {
    const { command, args = [], env = {}, ...fields } = await adapterEntry(this, scope, entryName);
    assert.deepStrictEqual([command, args[0]], [process.execPath, MCP_STUB_SERVER]);
    const shown = { args: args.slice(1), env: decodedCommands(env), ...fields };
    assert.strictEqual(projectTokens("text", JSON.stringify(shown, null, 2), this.tokens), text);
  },
);

// D-PO5-01: the entry of a remote server, whose headers can hold such commands.
Then(
  "the mcp-adapter.json entry {string} of the {word} scope is this, with its secret commands decoded:",
  async function (this: ScenarioWorld, entryName: string, scope: string, text: string) {
    const { url, headers = {}, ...fields } = await adapterEntry(this, scope, entryName);
    const entry = { url, headers: decodedCommands(headers), ...fields };
    const shown = JSON.stringify(entry, null, 2);
    assert.strictEqual(projectTokens("text", shown, this.tokens), text);
  },
);

// OPTSEC-02: the calls of one turn. The two implementations name a server's
// tool differently, so the step builds each call from the server's name.
Given(
  "the scripted model calls the tool {string} of these mcp servers through the mcp implementation, then calls bash with {string}, and replies {string}:",
  async function (
    this: ScenarioWorld,
    tool: string,
    command: string,
    reply: string,
    table: DataTable,
  ) {
    const calls = table
      .hashes()
      .flatMap(({ plugin = "", server = "", arguments: args = "" }) =>
        hookMcpCallScript(this.mcpProfile, plugin, server, tool, args, reply).slice(0, -1),
      );
    const steps = [...calls, { tool: "bash", arguments: { command } }, { reply }];
    const harness = this.profileHarness();
    await writeModelScript(harness, steps);
    assert.deepStrictEqual(await readModelScript(harness), steps);
  },
);

// OPTSEC-02: a file that a process never wrote, or that lacks its environment,
// would prove nothing. A failure shows the line of HOME and no other variable.
Then(
  "these files of the harness folder each hold the environment of a process in the scenario's home:",
  async function (this: ScenarioWorld, table: DataTable) {
    const { home } = this.tokens;
    const found = await Promise.all(
      table.hashes().map(async ({ file = "" }) => {
        const text = await readFile(path.join(this.profileHarness(), file), "utf8");
        return [file, ...text.split("\n").filter((line) => line.startsWith("HOME="))];
      }),
    );
    assert.deepStrictEqual(
      found,
      table.hashes().map(({ file = "" }) => [file, `HOME=${home}`]),
    );
  },
);

// D-PO5-03: each connection that a client opened to a stub server of any
// plugin, in order. A second start of one server fails the table too.
Then(
  "of all stub mcp servers these start, one after the other:",
  async function (this: ScenarioWorld, table: DataTable) {
    const started = (await readStubRequests(this.profileHarness()))
      .filter(({ method }) => method === "initialize")
      .map(({ server, plugin }) => [server, plugin]);
    assert.deepStrictEqual([["server", "plugin argument"], ...started], table.raw());
  },
);
