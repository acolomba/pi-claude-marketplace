import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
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

const POSIX_PROGRAM = "/opt/it's a $HOME `id`/print-option.cjs";
const WINDOWS_PROGRAM = "C:\\pi\\print-option.cjs";

/** What only the search for another Node on Windows reads. */
const NO_SEARCH = {
  env: {},
  fileExists: () => assert.fail("this command needs no other Node"),
} satisfies Partial<ShellHost>;

/** A machine whose PATH is `directories` and that has the files `files`. */
function searchOf(
  directories: string,
  files: readonly string[],
): Pick<ShellHost, "env" | "fileExists"> {
  return { env: { Path: directories }, fileExists: (file) => files.includes(file) };
}

for (const { title, host, start } of [
  {
    title: "names Node and the program in single quotes on a POSIX system",
    host: {
      execPath: "/opt/it's a $HOME `id`/node",
      program: POSIX_PROGRAM,
      bun: false,
      windows: false,
      ...NO_SEARCH,
    },
    start:
      String.raw`'/opt/it'\''s a $HOME ` +
      "`id`/node' " +
      String.raw`'/opt/it'\''s a $HOME ` +
      "`id`/print-option.cjs'",
  },
  {
    title: "names Node and the program in double quotes on Windows, with no backslash of a path",
    host: {
      execPath: "C:\\it's 100% me$\\node.exe",
      program: "C:\\Users\\svc$\\print-option.cjs",
      bun: false,
      windows: true,
      ...NO_SEARCH,
    },
    start: `"C:/it's 100% me$/node.exe" "C:/Users/svc$/print-option.cjs"`,
  },
  {
    title: "names the word node under Bun",
    host: {
      execPath: "/opt/bun",
      program: "/opt/print-option.ts",
      bun: true,
      windows: false,
      ...NO_SEARCH,
    },
    start: "'node' '/opt/print-option.ts'",
  },
  {
    title: "names the Node of PATH by its full path under Bun on Windows",
    host: {
      execPath: "C:\\bun.exe",
      program: WINDOWS_PROGRAM,
      bun: true,
      windows: true,
      ...searchOf(".;bin;C:\\empty;C:\\tools;C:\\later", [
        "node.exe",
        "bin\\node.exe",
        "C:\\tools\\node.exe",
        "C:\\later\\node.exe",
      ]),
    },
    start: '"C:/tools/node.exe" "C:/pi/print-option.cjs"',
  },
  {
    title: "names another Node of PATH for a path of Node with a variable of cmd.exe",
    host: {
      execPath: "C:\\a%PATH%\\node.exe",
      program: WINDOWS_PROGRAM,
      bun: false,
      windows: true,
      ...searchOf("C:\\a%PATH%;C:\\tools", ["C:\\a%PATH%\\node.exe", "C:\\tools\\node.exe"]),
    },
    start: '"C:/tools/node.exe" "C:/pi/print-option.cjs"',
  },
  {
    title: "names the place of an installed Node on Windows when PATH has none",
    host: {
      execPath: "C:\\bun.exe",
      program: WINDOWS_PROGRAM,
      bun: true,
      windows: true,
      ...searchOf("C:\\tools", []),
    },
    start: '"C:/Program Files/nodejs/node.exe" "C:/pi/print-option.cjs"',
  },
] satisfies readonly {
  readonly title: string;
  readonly host: ShellHost;
  readonly start: string;
}[]) {
  test(`D-PO5-02: ${title}`, () => {
    // act
    const command = secretFieldCommand(FIELD, host);

    // assert
    assert.strictEqual(command, `!${start} ${ARGUMENT}`);
  });
}

// base64url of `file:///C:/a%20$HOME/%60b%60/%25PATH%25/print-option.cjs`.
const HIDDEN_ADDRESS =
  "ZmlsZTovLy9DOi9hJTIwJEhPTUUvJTYwYiU2MC8lMjVQQVRIJTI1L3ByaW50LW9wdGlvbi5janM";

test("D-PO5-02: hides a path of the program that a Windows shell would change", () => {
  // act
  const command = secretFieldCommand(FIELD, {
    execPath: "C:\\node.exe",
    program: "C:\\a $HOME\\`b`\\%PATH%\\print-option.cjs",
    bun: false,
    windows: true,
    ...NO_SEARCH,
  });

  // assert
  const load = `import(Buffer.from('${HIDDEN_ADDRESS}','base64url').toString())`;
  assert.strictEqual(command, `!"C:/node.exe" -e "${load}" print-option ${ARGUMENT}`);
});

for (const folder of ["with $HOME", "with `id`", "with %PATH%"]) {
  test(
    `D-PO5-02: a shell starts the program in a folder ${folder} by its hidden path`,
    { skip: process.platform === "win32" },
    async (t) => {
      // arrange
      const place = path.join(await mkdtemp(path.join(tmpdir(), "secret-command-")), folder);
      t.after(() => rm(path.dirname(place), { recursive: true, force: true }));
      await symlink(path.dirname(PROGRAM), place);
      const secretsFile = path.join(path.dirname(place), "secrets.json");
      const entry = { marketplace: "fixtures", options: { token: "core-7" } };
      await writeFile(secretsFile, JSON.stringify({ pluginSecrets: { [FIELD.plugin]: entry } }));
      const command = secretFieldCommand(
        { ...FIELD, secretsFile },
        {
          execPath: process.execPath,
          program: path.join(place, path.basename(PROGRAM)),
          bun: false,
          windows: true,
          ...NO_SEARCH,
        },
      );

      // act
      const { stdout, status } = spawnSync(command.slice(1), { encoding: "utf8", shell: true });

      // assert
      assert.deepStrictEqual({ stdout, status }, { stdout: "core-7", status: 0 });
    },
  );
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
    title: "a command for Windows with a hidden path of the program",
    command: secretFieldCommand(FIELD, {
      execPath: "C:\\node.exe",
      program: "C:\\%PATH%\\print-option.cjs",
      bun: false,
      windows: true,
      ...NO_SEARCH,
    }),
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
