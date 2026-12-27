import assert from "node:assert/strict";
import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadSecretsFile,
  secretsOf,
  type SecretsFile,
} from "../../extensions/pi-claude-marketplace/persistence/secrets-io.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { SavedSecrets } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

const SECRET = "dummy-value-7";

const UNREADABLE_FILE = {
  kind: "unreadable",
  reason: "claude-plugins.secrets.json cannot be read",
} satisfies SecretsFile;

describe("loadSecretsFile", () => {
  for (const { label, text, content } of [
    { label: "an empty object", text: "{}", content: {} },
    {
      label: "a file with other members",
      text: `{"note":1,"pluginSecrets":{"demo@fixtures":{"token":"${SECRET}"}}}`,
      content: { note: 1, pluginSecrets: { "demo@fixtures": { token: SECRET } } },
    },
  ]) {
    test(`gives the content of ${label} (D-PO4-01)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-read-");
      const user = locationsFor("user", cwd);
      await writeFile(user.secretsJsonPath, text);

      // act
      const file = await loadSecretsFile(user);

      // assert
      assert.deepStrictEqual(file, { kind: "read", content });
    });
  }

  test("finds no file and creates none (D-PO4-01)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-absent-");
    const user = locationsFor("user", cwd);

    // act
    const file = await loadSecretsFile(user);

    // assert
    assert.deepStrictEqual(file, { kind: "absent" });
    await assert.rejects(() => readFile(user.secretsJsonPath), { code: "ENOENT" });
  });

  for (const { label, text } of [
    {
      label: "a broken line that holds a secret",
      text: `{"pluginSecrets":{"demo@fixtures":{"token":${SECRET}}}}`,
    },
    { label: "a bare secret as the first line", text: `${SECRET}\n{"pluginSecrets":{}}` },
    { label: "an empty file", text: "" },
    { label: "a list", text: `["${SECRET}"]` },
    { label: "a text", text: `"${SECRET}"` },
    { label: "a number", text: "7" },
    { label: "null", text: "null" },
  ]) {
    test(`says only that the file cannot be read, and logs nothing, for ${label} (OPTST-04)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-broken-");
      const user = locationsFor("user", cwd);
      await writeFile(user.secretsJsonPath, text);
      const hadDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
      t.after(() => {
        if (hadDebug === undefined) {
          delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
        } else {
          process.env.PI_CLAUDE_MARKETPLACE_DEBUG = hadDebug;
        }
      });
      const errorSpy = t.mock.method(console, "error", () => undefined);

      // act
      const file = await loadSecretsFile(user);

      // assert
      assert.deepStrictEqual(file, UNREADABLE_FILE);
      assert.deepStrictEqual(
        errorSpy.mock.calls.map((call) => call.arguments),
        [],
      );
      assert.strictEqual(await readFile(user.secretsJsonPath, "utf8"), text);
    });
  }

  test("refuses a folder at the place of the file (D-PO4-02)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-folder-");
    const user = locationsFor("user", cwd);
    await mkdir(user.secretsJsonPath);

    // act
    const file = await loadSecretsFile(user);

    // assert
    assert.deepStrictEqual(file, UNREADABLE_FILE);
  });

  test("refuses a link that has no target (D-PO4-02)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-dangling-");
    const user = locationsFor("user", cwd);
    await symlink(path.join(cwd, "missing.json"), user.secretsJsonPath);

    // act
    const file = await loadSecretsFile(user);

    // assert
    assert.deepStrictEqual(file, UNREADABLE_FILE);
  });

  test("reads the file that a link names (D-PO4-01)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-link-");
    const user = locationsFor("user", cwd);
    const target = path.join(cwd, "synced.json");
    await writeFile(target, '{"pluginSecrets":{}}');
    await symlink(target, user.secretsJsonPath);

    // act
    const file = await loadSecretsFile(user);

    // assert
    assert.deepStrictEqual(file, { kind: "read", content: { pluginSecrets: {} } });
  });
});

function fileWith(content: Readonly<Record<string, unknown>>): SecretsFile {
  return { kind: "read", content };
}

const MEMBER_NOT_AN_OBJECT: SavedSecrets = {
  kind: "unreadable",
  reason: '"pluginSecrets" in claude-plugins.secrets.json is not an object',
};

const ENTRY_NOT_AN_OBJECT: SavedSecrets = {
  kind: "unreadable",
  reason:
    'the entry "demo@fixtures" of "pluginSecrets" in claude-plugins.secrets.json is not an object',
};

describe("secretsOf", () => {
  for (const { label, file, pluginId, secrets } of [
    { label: "nothing for a missing file", file: { kind: "absent" }, secrets: undefined },
    {
      label: "the reason of a file that cannot be read",
      file: UNREADABLE_FILE,
      secrets: UNREADABLE_FILE,
    },
    { label: "nothing for a missing pluginSecrets", file: fileWith({}), secrets: undefined },
    {
      label: "a refusal of a pluginSecrets that is a text",
      file: fileWith({ pluginSecrets: SECRET }),
      secrets: MEMBER_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of a pluginSecrets that is a list",
      file: fileWith({ pluginSecrets: [SECRET] }),
      secrets: MEMBER_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of a pluginSecrets that is null",
      file: fileWith({ pluginSecrets: null }),
      secrets: MEMBER_NOT_AN_OBJECT,
    },
    {
      label: "nothing for a missing entry",
      file: fileWith({ pluginSecrets: { "other@fixtures": { token: SECRET } } }),
      secrets: undefined,
    },
    {
      label: "a refusal of an entry that is a text",
      file: fileWith({ pluginSecrets: { "demo@fixtures": SECRET } }),
      secrets: ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of an entry that is a list",
      file: fileWith({ pluginSecrets: { "demo@fixtures": [SECRET] } }),
      secrets: ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of an entry that is null",
      file: fileWith({ pluginSecrets: { "demo@fixtures": null } }),
      secrets: ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "each key as the file holds it, a key such as __proto__ included",
      file: fileWith({
        pluginSecrets: {
          "demo@fixtures": JSON.parse(`{"token":"${SECRET}","__proto__":7}`) as unknown,
        },
      }),
      secrets: {
        kind: "values",
        values: new Map<string, unknown>([
          ["token", SECRET],
          ["__proto__", 7],
        ]),
      },
    },
    {
      label: "nothing for an id that every object inherits",
      file: fileWith({ pluginSecrets: {} }),
      pluginId: "constructor",
      secrets: undefined,
    },
  ] satisfies readonly {
    readonly label: string;
    readonly file: SecretsFile;
    readonly pluginId?: string;
    readonly secrets: SavedSecrets | undefined;
  }[]) {
    test(`gives ${label} (D-PO4-02)`, () => {
      // act
      const found = secretsOf(file, pluginId ?? "demo@fixtures");

      // assert
      assert.deepStrictEqual(found, secrets);
    });
  }
});
