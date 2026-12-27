import assert from "node:assert/strict";
import fs from "node:fs";
import { access, chmod, mkdir, readFile, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  deletePluginSecrets,
  loadSecretsFile,
  secretsOf,
  writePluginSecrets,
  type SecretsFile,
} from "../../extensions/pi-claude-marketplace/persistence/secrets-io.ts";
import { SymlinkRefusedError } from "../../extensions/pi-claude-marketplace/shared/path-safety.ts";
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

/** Parses a text as the file holds it, so a key such as `__proto__` is an own key. */
function parsed(text: string): Readonly<Record<string, unknown>> {
  return JSON.parse(text) as Readonly<Record<string, unknown>>;
}

describe("deletePluginSecrets", () => {
  for (const { label, content, pluginIds, expected } of [
    {
      label: "keeps the value and the place of every other plugin and member",
      content: {
        note: 1,
        pluginSecrets: {
          "zebra@fixtures": { token: "dummy-value-8" },
          "demo@fixtures": { token: SECRET },
          "amber@fixtures": 7,
        },
        future: [null, { a: true }],
      },
      pluginIds: ["demo@fixtures"],
      expected: {
        note: 1,
        pluginSecrets: { "zebra@fixtures": { token: "dummy-value-8" }, "amber@fixtures": 7 },
        future: [null, { a: true }],
      },
    },
    {
      label: "deletes several plugins and an id that is not there",
      content: {
        pluginSecrets: { "a@fixtures": {}, "b@fixtures": { token: SECRET }, "c@fixtures": {} },
      },
      pluginIds: ["c@fixtures", "absent@fixtures", "a@fixtures"],
      expected: { pluginSecrets: { "b@fixtures": { token: SECRET } } },
    },
    {
      label: "deletes an entry that is a text, a list, or null",
      content: {
        pluginSecrets: {
          "text@fixtures": SECRET,
          "list@fixtures": [SECRET],
          "null@fixtures": null,
          "other@fixtures": {},
        },
      },
      pluginIds: ["text@fixtures", "list@fixtures", "null@fixtures"],
      expected: { pluginSecrets: { "other@fixtures": {} } },
    },
    {
      label: "takes out a pluginSecrets with no entry left and keeps the other members",
      content: { pluginSecrets: { "demo@fixtures": { token: SECRET } }, note: 1 },
      pluginIds: ["demo@fixtures"],
      expected: { note: 1 },
    },
    {
      label: "keeps the file when nothing is left in it",
      content: { pluginSecrets: { "demo@fixtures": { token: SECRET } } },
      pluginIds: ["demo@fixtures"],
      expected: {},
    },
    {
      label: "adds no pluginSecrets to a content without one",
      content: { note: 1 },
      pluginIds: ["demo@fixtures"],
      expected: { note: 1 },
    },
  ]) {
    test(`${label} (D-PO4-06)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-delete-");
      const user = locationsFor("user", cwd);
      await writeFile(user.secretsJsonPath, "old");
      await chmod(user.secretsJsonPath, 0o644);
      const contentBefore = structuredClone(content);
      const renameSpy = t.mock.method(fs, "rename");

      // act
      await deletePluginSecrets(user, content, pluginIds);

      // assert
      assert.strictEqual(
        await readFile(user.secretsJsonPath, "utf8"),
        `${JSON.stringify(expected, null, 2)}\n`,
      );
      assert.strictEqual((await stat(user.secretsJsonPath)).mode & 0o777, 0o600);
      assert.strictEqual(renameSpy.mock.callCount(), 1);
      assert.deepStrictEqual(content, contentBefore);
    });
  }

  test("keeps the key __proto__ of another plugin and of another member (D-PO4-06)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-delete-proto-");
    const user = locationsFor("user", cwd);
    const content = parsed(
      '{"__proto__":{"a":1},"pluginSecrets":{"__proto__":{"b":2},"demo@fixtures":{}}}',
    );

    // act
    await deletePluginSecrets(user, content, ["demo@fixtures"]);

    // assert
    assert.deepStrictEqual(
      parsed(await readFile(user.secretsJsonPath, "utf8")),
      parsed('{"__proto__":{"a":1},"pluginSecrets":{"__proto__":{"b":2}}}'),
    );
  });

  test("refuses a pluginSecrets that is no object, and writes nothing (D-PO4-06)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-delete-shape-");
    const user = locationsFor("user", cwd);

    // act
    await assert.rejects(
      () => deletePluginSecrets(user, { pluginSecrets: [SECRET] }, ["demo@fixtures"]),
      new TypeError('"pluginSecrets" in claude-plugins.secrets.json is not an object'),
    );

    // assert
    await assert.rejects(access(user.secretsJsonPath), { code: "ENOENT" });
  });

  test("refuses a link at the place of the file, and leaves the file behind it (NFR-10)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-delete-link-");
    const user = locationsFor("user", cwd);
    const target = path.join(cwd, "synced.json");
    await writeFile(target, "outside");
    await symlink(target, user.secretsJsonPath);

    // act
    await assert.rejects(
      () => deletePluginSecrets(user, { pluginSecrets: {} }, ["demo@fixtures"]),
      SymlinkRefusedError,
    );

    // assert
    assert.strictEqual(await readFile(target, "utf8"), "outside");
  });
});

describe("writePluginSecrets", () => {
  for (const { label, content, remove, expected } of [
    {
      label: "takes out one key and keeps the value and the place of everything else",
      content: {
        note: 1,
        pluginSecrets: {
          "zebra@fixtures": { mode: "dummy-value-8" },
          "demo@fixtures": { size: 3, mode: SECRET, token: "dummy-value-9" },
          "amber@fixtures": 7,
        },
        future: [null, { a: true }],
      },
      remove: ["mode"],
      expected: {
        note: 1,
        pluginSecrets: {
          "zebra@fixtures": { mode: "dummy-value-8" },
          "demo@fixtures": { size: 3, token: "dummy-value-9" },
          "amber@fixtures": 7,
        },
        future: [null, { a: true }],
      },
    },
    {
      label: "takes out several keys and changes nothing for a key that is not there",
      content: { pluginSecrets: { "demo@fixtures": { mode: SECRET, token: "t", count: "3" } } },
      remove: ["count", "absent", "mode"],
      expected: { pluginSecrets: { "demo@fixtures": { token: "t" } } },
    },
    {
      label: "takes the entry out with its last key",
      content: { pluginSecrets: { "demo@fixtures": { mode: SECRET }, "other@fixtures": {} } },
      remove: ["mode"],
      expected: { pluginSecrets: { "other@fixtures": {} } },
    },
    {
      label: "takes pluginSecrets out with its last entry",
      content: { note: 1, pluginSecrets: { "demo@fixtures": { mode: SECRET } } },
      remove: ["mode"],
      expected: { note: 1 },
    },
    {
      label: "adds no entry for a plugin without one",
      content: { pluginSecrets: { "other@fixtures": { mode: SECRET } } },
      remove: ["mode"],
      expected: { pluginSecrets: { "other@fixtures": { mode: SECRET } } },
    },
  ]) {
    test(`${label} (D-PO4-02)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-write-");
      const user = locationsFor("user", cwd);
      await writeFile(user.secretsJsonPath, "old");
      await chmod(user.secretsJsonPath, 0o644);
      const contentBefore = structuredClone(content);
      const renameSpy = t.mock.method(fs, "rename");

      // act
      await writePluginSecrets(user, content, "demo@fixtures", { set: new Map(), remove });

      // assert
      assert.strictEqual(
        await readFile(user.secretsJsonPath, "utf8"),
        `${JSON.stringify(expected, null, 2)}\n`,
      );
      assert.strictEqual((await stat(user.secretsJsonPath)).mode & 0o777, 0o600);
      assert.strictEqual(renameSpy.mock.callCount(), 1);
      assert.deepStrictEqual(content, contentBefore);
    });
  }

  for (const { label, content, set, remove, expected } of [
    {
      label: "saves the first secret in the content of an absent file",
      content: {},
      set: new Map([["token", SECRET]]),
      remove: [],
      expected: { pluginSecrets: { "demo@fixtures": { token: SECRET } } },
    },
    {
      label: "adds an entry and a key after what stands there",
      content: { pluginSecrets: { "other@fixtures": { mode: "dummy-value-8" } }, note: 1 },
      set: new Map([
        ["token", SECRET],
        ["pin", "7"],
      ]),
      remove: [],
      expected: {
        pluginSecrets: {
          "other@fixtures": { mode: "dummy-value-8" },
          "demo@fixtures": { token: SECRET, pin: "7" },
        },
        note: 1,
      },
    },
    {
      label: "replaces a key in its place, takes another one out, and adds a new one last",
      content: {
        pluginSecrets: {
          "demo@fixtures": { size: 3, token: "dummy-value-6", mode: "old", note: null },
          "other@fixtures": {},
        },
      },
      set: new Map([
        ["pin", "7"],
        ["token", SECRET],
      ]),
      remove: ["mode"],
      expected: {
        pluginSecrets: {
          "demo@fixtures": { size: 3, token: SECRET, note: null, pin: "7" },
          "other@fixtures": {},
        },
      },
    },
  ]) {
    test(`${label} (D-PO4-03)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-set-");
      const user = locationsFor("user", cwd);
      const contentBefore = structuredClone(content);
      const renameSpy = t.mock.method(fs, "rename");

      // act
      await writePluginSecrets(user, content, "demo@fixtures", { set, remove });

      // assert
      assert.strictEqual(
        await readFile(user.secretsJsonPath, "utf8"),
        `${JSON.stringify(expected, null, 2)}\n`,
      );
      assert.strictEqual((await stat(user.secretsJsonPath)).mode & 0o777, 0o600);
      assert.strictEqual(renameSpy.mock.callCount(), 1);
      assert.deepStrictEqual(content, contentBefore);
    });
  }

  test("saves a key named __proto__ as a key of the entry (D-PO4-03)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-set-proto-");
    const user = locationsFor("user", cwd);
    const set = new Map([["__proto__", SECRET]]);

    // act
    await writePluginSecrets(user, {}, "demo@fixtures", { set, remove: [] });

    // assert
    assert.strictEqual(
      await readFile(user.secretsJsonPath, "utf8"),
      `{
  "pluginSecrets": {
    "demo@fixtures": {
      "__proto__": "${SECRET}"
    }
  }
}
`,
    );
  });

  for (const { label, content, message } of [
    {
      label: "a pluginSecrets that is no object",
      content: { pluginSecrets: [SECRET] },
      message: '"pluginSecrets" in claude-plugins.secrets.json is not an object',
    },
    {
      label: "an entry that is a text",
      content: { pluginSecrets: { "demo@fixtures": SECRET } },
      message:
        'the entry "demo@fixtures" of "pluginSecrets" in claude-plugins.secrets.json is not an object',
    },
    {
      label: "an entry that is null",
      content: { pluginSecrets: { "demo@fixtures": null } },
      message:
        'the entry "demo@fixtures" of "pluginSecrets" in claude-plugins.secrets.json is not an object',
    },
  ]) {
    test(`refuses ${label}, and writes nothing (D-PO4-01)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-write-shape-");
      const user = locationsFor("user", cwd);

      // act
      await assert.rejects(
        () =>
          writePluginSecrets(user, content, "demo@fixtures", { set: new Map(), remove: ["mode"] }),
        new TypeError(message),
      );

      // assert
      await assert.rejects(access(user.secretsJsonPath), { code: "ENOENT" });
    });
  }

  test("refuses a link at the place of the file, and leaves the file behind it (NFR-10)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-write-link-");
    const user = locationsFor("user", cwd);
    const target = path.join(cwd, "synced.json");
    await writeFile(target, "outside");
    await symlink(target, user.secretsJsonPath);

    // act
    await assert.rejects(
      () =>
        writePluginSecrets(user, { pluginSecrets: {} }, "demo@fixtures", {
          set: new Map([["token", SECRET]]),
          remove: [],
        }),
      SymlinkRefusedError,
    );

    // assert
    assert.strictEqual(await readFile(target, "utf8"), "outside");
  });
});
