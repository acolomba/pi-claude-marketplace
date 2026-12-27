import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  secretFieldCommand,
  secretFieldOf,
  type ShellHost,
} from "../../../extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts";
import {
  encodeSecretField,
  type SecretField,
} from "../../../extensions/pi-claude-marketplace/domain/secret-field.ts";

const FIELD: SecretField = {
  plugin: "demo@/marketplaces/fixtures",
  secretsFile: "/home/user/claude-plugins.secrets.json",
  configFile: "/home/user/claude-plugins.json",
  fieldClass: "plain",
  parts: [{ kind: "secret", key: "token" }],
};

const ARGUMENT = encodeSecretField(FIELD);

const PROGRAM = fileURLToPath(
  new URL("../../../extensions/pi-claude-marketplace/print-option.ts", import.meta.url),
);

for (const { title, host, node, program } of [
  {
    title: "in single quotes on a POSIX system",
    host: { execPath: "/opt/it's a $HOME `id`/node", bun: false, windows: false },
    node: String.raw`'/opt/it'\''s a $HOME ` + "`id`/node'",
    program: `'${PROGRAM}'`,
  },
  {
    title: "in double quotes on Windows, with no backslash of a path",
    host: { execPath: "C:\\it's $HOME `id`\\node.exe", bun: false, windows: true },
    node: '"C:/it\'s \\$HOME \\`id\\`/node.exe"',
    program: `"${PROGRAM}"`,
  },
  {
    title: "with the word node under Bun",
    host: { execPath: "/opt/bun", bun: true, windows: false },
    node: "'node'",
    program: `'${PROGRAM}'`,
  },
] satisfies readonly {
  readonly title: string;
  readonly host: ShellHost;
  readonly node: string;
  readonly program: string;
}[]) {
  test(`D-PO5-02: names Node and the program ${title}`, () => {
    // act
    const command = secretFieldCommand(FIELD, host);

    // assert
    assert.strictEqual(command, `!${node} ${program} ${ARGUMENT}`);
  });
}

test("D-PO5-02: names the Node that runs Pi", { skip: process.platform === "win32" }, () => {
  // act
  const command = secretFieldCommand(FIELD);

  // assert
  assert.strictEqual(command, `!'${process.execPath}' '${PROGRAM}' ${ARGUMENT}`);
});

for (const { title, command } of [
  { title: "a command of this release", command: secretFieldCommand(FIELD) },
  {
    title: "a command with another path of Node and of the program",
    command: `!'/old node' 'p' ${ARGUMENT}`,
  },
  {
    title: "a command for Windows",
    command: secretFieldCommand(FIELD, { execPath: "C:\\node.exe", bun: false, windows: true }),
  },
]) {
  test(`D-PO5-02: gives the field of ${title}`, () => {
    // act
    const field = secretFieldOf(command);

    // assert
    assert.deepStrictEqual(field, FIELD);
  });
}

for (const { title, value } of [
  { title: "a command of the user", value: "!op read x" },
  { title: "a command of one word", value: "!pass" },
  { title: "a text with no exclamation mark", value: secretFieldCommand(FIELD).slice(1) },
  { title: "a value that is no text", value: [secretFieldCommand(FIELD)] },
]) {
  test(`D-PO5-02: gives no field for ${title}`, () => {
    // act
    const field = secretFieldOf(value);

    // assert
    assert.strictEqual(field, undefined);
  });
}
