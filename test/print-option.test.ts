import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

import {
  encodeSecretField,
  type SecretField,
} from "../extensions/pi-claude-marketplace/domain/secret-field.ts";

// The program runs when it loads, so this file starts it as a process and imports
// nothing of it. The type-only import names the tested module for the pairing check.
import type {} from "../extensions/pi-claude-marketplace/print-option.ts";

const PROGRAM = fileURLToPath(
  new URL("../extensions/pi-claude-marketplace/print-option.ts", import.meta.url),
);

const PLUGIN = "demo@/marketplaces/fixtures";

/** What one run of the program gave. */
interface Run {
  readonly output: string;
  readonly errorOutput: string;
  readonly exitCode: number | null;
}

/** Runs the program as pi-mcp-adapter does, with its standard output on `stdout`. */
function run(args: readonly string[], stdout: "pipe" | number = "pipe"): Run {
  const {
    stdout: output,
    stderr,
    status,
  } = spawnSync(process.execPath, [PROGRAM, ...args], {
    encoding: "utf8",
    stdio: ["ignore", stdout, "pipe"],
  });
  return { output, errorOutput: stderr, exitCode: status };
}

const NO_OUTPUT: Run = { output: "", errorOutput: "", exitCode: 1 };

/** The argument for the secret `token` of the plugin, in the two files of `folder`. */
function argumentFor(folder: string): string {
  const field: SecretField = {
    plugin: PLUGIN,
    secretsFile: path.join(folder, "claude-plugins.secrets.json"),
    configFile: path.join(folder, "claude-plugins.json"),
    fieldClass: "plain",
    parts: [
      { kind: "text", text: "t:" },
      { kind: "secret", key: "token" },
    ],
  };
  return encodeSecretField(field);
}

/** A folder with these files. */
async function folderWith(
  t: TestContext,
  files: Readonly<Record<string, string>> = {},
): Promise<string> {
  const folder = await mkdtemp(path.join(tmpdir(), "print-option-"));
  t.after(() => rm(folder, { recursive: true, force: true, maxRetries: 3 }));
  await Promise.all(
    Object.entries(files).map(([name, text]) => writeFile(path.join(folder, name), text)),
  );
  return folder;
}

function secretsText(token: string): string {
  return JSON.stringify({ pluginSecrets: { [PLUGIN]: { options: { token } } } });
}

for (const { title, token } of [
  { title: "a value with quotes and letters of other alphabets", token: 'it\'s "é" 漢' },
  { title: "the longest value, of three bytes for each character", token: "漢".repeat(65_536) },
]) {
  test(`D-PO5-02: prints the whole of ${title}, and nothing else`, async (t) => {
    // arrange
    const folder = await folderWith(t, { "claude-plugins.secrets.json": secretsText(token) });

    // act
    const printed = run([argumentFor(folder)]);

    // assert
    assert.deepStrictEqual(printed, { output: `t:${token}`, errorOutput: "", exitCode: 0 });
  });
}

test("D-PO5-02: prints a value of the config while there is no secrets file", async (t) => {
  // arrange
  const config = { pluginConfigs: { [PLUGIN]: { options: { token: "core-7" } } } };
  const folder = await folderWith(t, { "claude-plugins.json": JSON.stringify(config) });

  // act
  const printed = run([argumentFor(folder)]);

  // assert
  assert.deepStrictEqual(printed, { output: "t:core-7", errorOutput: "", exitCode: 0 });
});

for (const { title, args } of [
  { title: "no argument", args: [] },
  { title: "an argument that does not decode", args: ["dummy-value-7"] },
]) {
  test(`D-PO1-09: ends without a word on ${title}`, () => {
    // act
    const printed = run(args);

    // assert
    assert.deepStrictEqual(printed, NO_OUTPUT);
  });
}

for (const { title, files } of [
  { title: "both files are missing", files: {} },
  {
    title: "the secrets file is no JSON",
    files: { "claude-plugins.secrets.json": '{ "token": dummy-value-7 }' },
  },
]) {
  test(`D-PO1-09: ends without a word when ${title}`, async (t) => {
    // arrange
    const folder = await folderWith(t, files);

    // act
    const printed = run([argumentFor(folder)]);

    // assert
    assert.deepStrictEqual(printed, NO_OUTPUT);
  });
}

test("D-PO1-09: ends without a word when the output takes no text", async (t) => {
  // arrange
  const folder = await folderWith(t, {
    "claude-plugins.secrets.json": secretsText("dummy-value-7"),
  });
  const readOnly = openSync(path.join(folder, "claude-plugins.secrets.json"), "r");
  t.after(() => {
    closeSync(readOnly);
  });

  // act
  const { errorOutput, exitCode } = run([argumentFor(folder)], readOnly);

  // assert
  assert.deepStrictEqual({ errorOutput, exitCode }, { errorOutput: "", exitCode: 1 });
});
