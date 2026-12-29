/**
 * @fileoverview Steps about the secrets file of a scope, `claude-plugins.secrets.json`,
 * and about the places where a secret must not stand.
 *
 * The setup step, the rewrite step, and the move step stand for a hand edit. The
 * setup step and the rewrite step write the whole text of the file with the mode
 * that the user gave it, and the text can be no JSON. The move step takes a value out of the user's
 * claude-plugins.json. The link step leaves a link in the place of that file,
 * which no write of the extension follows, and the step after it puts the file
 * back. The check step compares the whole text and the mode, so a load that
 * changes either one fails (D-PO4-01). The steps that take a text expand the
 * folder tokens, because a secret stands under the folder of its marketplace
 * (D-PO-06).
 *
 * The search step lists every file of the sandbox that holds a text, so a file
 * that nobody thought of shows up in the list (D-PO4-05). The saved session step
 * states each result that Pi keeps, which proves that the search read them. No
 * failure of the two shows the text around a hit.
 */

import assert from "node:assert/strict";
import {
  chmod,
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { savedOptionsKey } from "../../lib/published-marketplace.ts";
import { expandFolders, projectTokens } from "../../lib/run-tokens.ts";
import { latestSessionFile, sessionsFolder } from "../../lib/saved-sessions.ts";

import type { ScenarioWorld } from "../../support/world.ts";

function secretsPath(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "claude-plugins.secrets.json");
}

// The text of the file and the permission bits of its mode, in octal digits.
async function secretsFileOf(file: string): Promise<{ text: string; mode: string }> {
  const text = await readFile(file, "utf8");
  const { mode } = await stat(file);
  return { text, mode: (mode & 0o777).toString(8) };
}

async function writeSecretsFile(file: string, text: string, mode: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
  await chmod(file, Number.parseInt(mode, 8));
  assert.deepStrictEqual(await secretsFileOf(file), { text, mode });
}

async function writeSecretsText(
  world: ScenarioWorld,
  scope: string,
  mode: string,
  text: string,
): Promise<void> {
  await writeSecretsFile(secretsPath(world, scope), expandFolders(text, world.tokens), mode);
}

// Every file below `folder` whose bytes hold `text`. It follows no link: the
// target is a file of its own, or lies outside the sandbox.
async function filesHolding(folder: string, text: string): Promise<readonly string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
  const holds = await Promise.all(files.map(async (file) => (await readFile(file)).includes(text)));
  return files.filter((_file, index) => holds[index]);
}

// The command, the kind, and the severity of each result that Pi keeps in a saved
// session, as the extension appended them.
function sessionResults(text: string): readonly (readonly string[])[] {
  return text
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as SessionEntry)
    .filter(({ customType }) => customType === "claude-plugin")
    .map(({ data }) => [
      String(data?.origin.commandId),
      String(data?.kind),
      String(data?.severity),
    ]);
}

/** The members of a saved session's entry that a result has. */
interface SessionEntry {
  readonly customType?: string;
  readonly data?: {
    readonly origin: { readonly commandId?: string };
    readonly kind: string;
    readonly severity: string;
  };
}

Given(
  "the user has written the secrets file of the {word} scope by hand with the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    await writeSecretsText(this, scope, mode, text);
  },
);

// NFR-10: a user who keeps the file in a synced folder leaves such a link, and it
// makes the write of claude-plugins.json fail after the file was read.
Given(
  "the user has moved the claude-plugins.json of the {word} scope to {string} beside it and left a symbolic link in its place",
  async function (this: ScenarioWorld, scope: string, name: string) {
    const link = path.join(this.scopeRoot(scope), "claude-plugins.json");
    await rename(link, path.join(path.dirname(link), name));
    await symlink(name, link);
    assert.strictEqual((await lstat(link)).isSymbolicLink(), true, `${link} is not a link`);
  },
);

When(
  "the user puts the file {string} back in the place of the link at the claude-plugins.json of the {word} scope",
  async function (this: ScenarioWorld, name: string, scope: string) {
    const link = path.join(this.scopeRoot(scope), "claude-plugins.json");
    await rename(path.join(path.dirname(link), name), link);
    assert.strictEqual((await lstat(link)).isFile(), true, `${link} is not a file`);
  },
);

// D-PO1-06: an edit with no command after pi started, so only a load can tell pi of it.
When(
  "the user rewrites the secrets file of the {word} scope by hand with the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    await writeSecretsText(this, scope, mode, text);
  },
);

/** The part of the user's claude-plugins.json that holds the saved options. */
interface SavedOptionsConfig {
  readonly pluginConfigs: Record<string, { readonly options: Record<string, unknown> }>;
}

// D-PO4-04: an edit of the two files with no command, so only a load can tell pi
// that the value is a secret now.
When(
  "the user moves the option {string} of the plugin {string} by hand from claude-plugins.json to a secrets file with the mode {word}",
  async function (this: ScenarioWorld, key: string, plugin: string, mode: string) {
    const configFile = path.join(this.scopeRoot("user"), "claude-plugins.json");
    const config = JSON.parse(await readFile(configFile, "utf8")) as SavedOptionsConfig;
    const savedKey = savedOptionsKey(plugin, (name) => this.requirePublished(name));
    const options = config.pluginConfigs[savedKey]?.options ?? {};
    const value = options[key];
    assert.ok(typeof value === "string", `expected a saved text for the option ${key}`);
    Reflect.deleteProperty(options, key);
    await writeFile(configFile, `${JSON.stringify(config, null, 2)}\n`);
    const saved = `{ ${JSON.stringify(key)}: ${JSON.stringify(value)} }`;
    const entry = `${JSON.stringify(savedKey)}: { "options": ${saved} }`;
    await writeSecretsFile(secretsPath(this, "user"), `{ "pluginSecrets": { ${entry} } }`, mode);
  },
);

Then(
  "the secrets file of the {word} scope has the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    assert.deepStrictEqual(await secretsFileOf(secretsPath(this, scope)), {
      text: expandFolders(text, this.tokens),
      mode,
    });
  },
);

Then(
  "the saved session holds these results:",
  async function (this: ScenarioWorld, table: DataTable) {
    const file = await latestSessionFile(sessionsFolder(this.tokens));
    const rows = sessionResults(await readFile(file, "utf8"));
    assert.deepStrictEqual([["command", "kind", "severity"], ...rows], table.raw());
  },
);

// Pi writes nothing between two commands, so the files stay as they are while
// the step reads them.
Then(
  "of all files below the home, the agent folder, and the project, these hold {string}:",
  async function (this: ScenarioWorld, text: string, table: DataTable) {
    const { home, agentDir, projectDir } = this.tokens;
    const found = await Promise.all(
      [home, agentDir, projectDir].map((folder) => filesHolding(folder, text)),
    );
    const rows = [...new Set(found.flat())]
      .map((file) => projectTokens("file", file, this.tokens))
      .sort((left, right) => left.localeCompare(right))
      .map((file) => [file]);
    assert.deepStrictEqual([["file"], ...rows], table.raw());
  },
);
