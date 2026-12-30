/**
 * @fileoverview Steps that every agent feature shares: the agents a published
 * plugin holds and the pi-subagents settings that decide which agents it
 * lists (HAR-07, AGT-01, D-CF4-13, D-08). pi-subagents 0.91 lists agents to
 * the parent model only through `subagent_agents`, so no step reads a prompt
 * catalog (D-CPR-03).
 */

import assert from "node:assert/strict";
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import {
  agentFileText,
  agentRowText,
  publishAgentFile,
  publishAgentFiles,
  readAgentFileRows,
  readStagedAgentFile,
  replaceStagedAgentFile,
} from "../../lib/agent-files.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Returns `settings` with `value` set at the nested `keys`, keeping every
// other key at each level.
function withSetting(settings: JsonObject, keys: readonly string[], value: unknown): JsonObject {
  const [key, ...rest] = keys;
  if (key === undefined) {
    return settings;
  }

  if (rest.length === 0) {
    return { ...settings, [key]: value };
  }

  const inner = settings[key];
  return { ...settings, [key]: withSetting(isJsonObject(inner) ? inner : {}, rest, value) };
}

async function readTextIfPresent(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (error: unknown) {
    if (isJsonObject(error) && error.code === "ENOENT") {
      return undefined;
    }

    throw error;
  }
}

// Sets one pi-subagents setting in the user scope's `settings.json`, which Pi
// itself may already have written when the profile Pi started, and keeps
// every other key. The release restores the previous bytes, or removes the
// file when this step created it.
async function mergeUserSetting(
  world: ScenarioWorld,
  keys: readonly string[],
  value: unknown,
): Promise<void> {
  const file = path.join(world.tokens.agentDir, "settings.json");
  const previous = await readTextIfPresent(file);
  const parsed: unknown = previous === undefined ? {} : JSON.parse(previous);
  assert.ok(isJsonObject(parsed), `${file} does not hold a JSON object`);
  const merged = withSetting(parsed, keys, value);
  await writeFile(file, `${JSON.stringify(merged, null, 2)}\n`);
  world.onRelease(() =>
    previous === undefined ? rm(file, { force: true }) : writeFile(file, previous),
  );
  assert.deepStrictEqual(JSON.parse(await readFile(file, "utf8")), merged);
}

Given(
  "the published plugin {string} of the marketplace {string} has the agent {string} described as {string} with this body:",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    agent: string,
    description: string,
    body: string,
  ) {
    const published = this.requirePublished(name);
    const file = await publishAgentFile(published, plugin, { name: agent, description, body });
    assert.strictEqual(
      await readFile(file, "utf8"),
      agentFileText({ name: agent, description, body }),
    );
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has these agents:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const rows = readAgentFileRows(table);
    const files = await publishAgentFiles(this.requirePublished(name), plugin, rows);
    assert.deepStrictEqual(
      await Promise.all(files.map((file) => readFile(file, "utf8"))),
      rows.map((row) => agentRowText(row)),
    );
  },
);

// D-CF4-13: with its builtins hidden, pi-subagents lists only the agents a
// scenario installs.
Given("pi-subagents hides its builtin agents", async function (this: ScenarioWorld) {
  await mergeUserSetting(this, ["subagents", "disableBuiltins"], true);
});

// D-PG7-17: the model pi-subagents gives an agent whose file names none.
Given(
  "pi-subagents runs subagents on the model {string} by default",
  async function (this: ScenarioWorld, model: string) {
    await mergeUserSetting(this, ["subagents", "defaultModel"], model);
  },
);

// D-CPL4-04: the provider for a model that names none.
Given(
  "pi-subagents prefers the provider {string} for subagents",
  async function (this: ScenarioWorld, provider: string) {
    await mergeUserSetting(this, ["subagents", "defaultProvider"], provider);
  },
);

// D-CPL4-09: a model that the user's list leaves out stops the start.
Given(
  "pi-subagents refuses to run subagents on any model but these:",
  async function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(table.raw()[0], ["model"]);
    const allow = table.rows().flat();
    await mergeUserSetting(this, ["subagents", "modelScope"], {
      enforce: true,
      strict: true,
      allow,
    });
  },
);

// D-PG3-03: the text an earlier release generated for an installed agent,
// such as the `async: false` line it once wrote for every ordinary agent. It
// replaces the file the install wrote and keeps the agent's index row. The
// doc string holds the text without the line feed that ends the file.
Given(
  "the agents folder of the {word} scope holds the file {string} as an earlier release wrote it, with this text:",
  async function (this: ScenarioWorld, scope: string, fileName: string, text: string) {
    const earlier = `${expandTokens(text, this.tokens)}\n`;
    await replaceStagedAgentFile(this.tokens, scope, fileName, earlier);
    assert.strictEqual(await readStagedAgentFile(this.tokens, scope, fileName), earlier);
  },
);

// D-PO2-05: the file of an installed agent after the user edited it by hand,
// with its index row kept. The doc string holds the text without the line feed
// that ends the file.
Given(
  "the user has edited the file {string} in the agents folder of the {word} scope to hold this text:",
  async function (this: ScenarioWorld, fileName: string, scope: string, text: string) {
    const edited = `${expandTokens(text, this.tokens)}\n`;
    await replaceStagedAgentFile(this.tokens, scope, fileName, edited);
    assert.strictEqual(await readStagedAgentFile(this.tokens, scope, fileName), edited);
  },
);

const CLAUDE_STAND_IN = `#!${process.execPath}
const args = process.argv.slice(2);
if (args.includes("--version")) {
  console.log("2.1.259 (Claude Code)");
} else if (args.includes("--help")) {
  console.log(
    "Claude Code - starts an interactive session --print --input-format stream-json --verbose " +
      "--permission-mode plan --tools --strict-mcp-config --mcp-config --setting-sources " +
      "--no-session-persistence --disable-slash-commands --no-chrome",
  );
} else {
  const result = "The model is " + args[args.indexOf("--model") + 1] + ".";
  console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false, result }));
}
`;

// D-CPL4-07: the index row that an earlier release wrote for an agent whose
// `model` it did not know, with the warning that only such a row holds.
Given(
  "an earlier release installed the agent {string} in the user scope and did not know its model {string}",
  async function (this: ScenarioWorld, generatedName: string, model: string) {
    const file = path.join(this.scopeRoot("user"), "pi-claude-marketplace", "agents-index.json");
    const index = JSON.parse(await readFile(file, "utf8")) as { readonly agents: JsonObject[] };
    const row = index.agents.find((agent) => agent.generatedName === generatedName);
    assert.strictEqual(row?.originalModel, model);
    row.warnings = [`unknown model "${model}" -- omitted from generated frontmatter`];
    await writeFile(file, `${JSON.stringify(index, null, 2)}\n`);
  },
);

// D-CPL4-05: a damaged row of the agents index. The load drops it and keeps the
// others, so nothing says which agent it named.
Given(
  "the record of the installed agent {string} in the {word} scope is damaged",
  async function (this: ScenarioWorld, generatedName: string, scope: string) {
    const file = path.join(this.scopeRoot(scope), "pi-claude-marketplace", "agents-index.json");
    const index = JSON.parse(await readFile(file, "utf8")) as { readonly agents: JsonObject[] };
    const row = index.agents.find((agent) => agent.generatedName === generatedName);
    assert.ok(row !== undefined);
    row.sourceAgent = null;
    await writeFile(file, `${JSON.stringify(index, null, 2)}\n`);
  },
);

// D-CPL-08: an agent whose runner is a program outside pi. The program answers
// the version and the help that pi-subagents asks for, and it answers a task
// with the value of its `--model` option.
Given(
  "the user's own agent {string} runs in a stand-in for claude code that answers with the model that it gets",
  async function (this: ScenarioWorld, name: string) {
    const program = path.join(this.tokens.home, "claude-stand-in");
    await writeFile(program, CLAUDE_STAND_IN);
    await chmod(program, 0o755);
    const agents = path.join(this.scopeRoot("user"), "agents");
    await mkdir(agents, { recursive: true });
    const lines = [
      "---",
      `name: ${name}`,
      "description: Asks Claude Code.",
      "runner:",
      "  type: external-cli",
      "  adapter: claude-code",
      `  command: ${program}`,
      "---",
      "",
      "Answer the task.",
      "",
    ];
    await writeFile(path.join(agents, `${name}.md`), lines.join("\n"));
  },
);

// D-RG6-03: the file of an installed agent after damage, with its index row
// kept. The doc string holds the text without the line feed that ends the file.
Given(
  "the agents folder of the {word} scope holds the file {string} damaged, with this text:",
  async function (this: ScenarioWorld, scope: string, fileName: string, text: string) {
    await replaceStagedAgentFile(this.tokens, scope, fileName, `${text}\n`);
  },
);

// The whole text of the agent file that the agents bridge staged for pi-subagents
// in the agents folder of a scope, with the run tokens projected. The doc
// string holds the text without the line feed that ends the file.
Then(
  "the agents folder of the {word} scope holds the file {string} with this text:",
  async function (this: ScenarioWorld, scope: string, fileName: string, expected: string) {
    const text = await readStagedAgentFile(this.tokens, scope, fileName);
    assert.strictEqual(projectTokens("text", text, this.tokens), `${expected}\n`);
  },
);
