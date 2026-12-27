/**
 * @fileoverview Steps about the secrets file of a scope, `claude-plugins.secrets.json`.
 *
 * The setup step and the move step stand for a hand edit. The setup step writes
 * the whole text of the file with the mode that the user gave it, and the text
 * can be no JSON. The move step takes a value out of the user's
 * claude-plugins.json. The link step leaves a link in the place of that file,
 * which no write of the extension follows, and the step after it puts the file
 * back. The check step compares the whole text and the mode, so a load that
 * changes either one fails (D-PO4-01).
 */

import assert from "node:assert/strict";
import { chmod, lstat, mkdir, readFile, rename, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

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

Given(
  "the user has written the secrets file of the {word} scope by hand with the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    await writeSecretsFile(secretsPath(this, scope), text, mode);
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
    const options = config.pluginConfigs[plugin]?.options ?? {};
    const value = options[key];
    assert.ok(typeof value === "string", `expected a saved text for the option ${key}`);
    Reflect.deleteProperty(options, key);
    await writeFile(configFile, `${JSON.stringify(config, null, 2)}\n`);
    const entry = `${JSON.stringify(plugin)}: { ${JSON.stringify(key)}: ${JSON.stringify(value)} }`;
    await writeSecretsFile(secretsPath(this, "user"), `{ "pluginSecrets": { ${entry} } }`, mode);
  },
);

Then(
  "the secrets file of the {word} scope has the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    assert.deepStrictEqual(await secretsFileOf(secretsPath(this, scope)), { text, mode });
  },
);
