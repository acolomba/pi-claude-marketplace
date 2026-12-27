/**
 * @fileoverview Steps about the secrets file of a scope, `claude-plugins.secrets.json`.
 *
 * The setup step stands for a hand edit: it writes the whole text of the file
 * with the mode that the user gave it, and the text can be no JSON. The check
 * step compares the whole text and the mode, so a load that changes either one
 * fails (D-PO4-01).
 */

import assert from "node:assert/strict";
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then } from "@cucumber/cucumber";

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

Given(
  "the user has written the secrets file of the {word} scope by hand with the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    const file = secretsPath(this, scope);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
    await chmod(file, Number.parseInt(mode, 8));
    assert.deepStrictEqual(await secretsFileOf(file), { text, mode });
  },
);

Then(
  "the secrets file of the {word} scope has the mode {word} and this text:",
  async function (this: ScenarioWorld, scope: string, mode: string, text: string) {
    assert.deepStrictEqual(await secretsFileOf(secretsPath(this, scope)), { text, mode });
  },
);
