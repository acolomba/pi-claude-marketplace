import assert from "node:assert/strict";
import fs from "node:fs";
import { access, chmod, mkdir, readFile, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadSecretsFile,
  marketplaceHeaders,
  writeMarketplaceHeaders,
  writePluginSecrets,
} from "../../extensions/pi-claude-marketplace/persistence/secrets-io.ts";
import { SymlinkRefusedError } from "../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { SecretsFile } from "../../extensions/pi-claude-marketplace/domain/option-stores.ts";
import type { OptionOwner } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

const SECRET = "dummy-value-7";

/** The plugin `demo` of the marketplace `fixtures`, which stands in a folder. */
const DEMO: OptionOwner = {
  id: "demo@fixtures",
  key: "demo@/marketplaces/fixtures",
  marketplace: "fixtures",
};

const UNREADABLE_FILE = {
  kind: "unreadable",
  reason: "claude-plugins.secrets.json cannot be read",
} satisfies SecretsFile;

describe("loadSecretsFile", () => {
  for (const { label, text, content } of [
    { label: "an empty object", text: "{}", content: {} },
    {
      label: "a file with other members",
      text: `{"note":1,"pluginSecrets":{"demo@/marketplaces/fixtures":{"options":{"token":"${SECRET}"}}}}`,
      content: { note: 1, pluginSecrets: { [DEMO.key]: { options: { token: SECRET } } } },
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
      text: `{"pluginSecrets":{"demo@/marketplaces/fixtures":{"options":{"token":${SECRET}}}}}`,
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

describe("writePluginSecrets", () => {
  for (const { label, content, set, remove, expected } of [
    {
      label: "saves the first secret in the content of an absent file",
      content: {},
      set: new Map([["token", SECRET]]),
      remove: [],
      expected: {
        pluginSecrets: { [DEMO.key]: { marketplace: "fixtures", options: { token: SECRET } } },
      },
    },
    {
      label: "changes the entry of one plugin and keeps everything else",
      content: {
        note: 1,
        pluginSecrets: {
          "zebra@/marketplaces/fixtures": { options: { mode: "dummy-value-8" } },
          [DEMO.key]: { options: { size: 3, mode: "dummy-value-6", token: "dummy-value-9" } },
          "demo@/other/fixtures": { marketplace: "fixtures", options: { token: "dummy-value-5" } },
          "amber@fixtures": 7,
        },
        future: [null, { a: true }],
      },
      set: new Map([
        ["pin", "7"],
        ["token", SECRET],
      ]),
      remove: ["mode"],
      expected: {
        note: 1,
        pluginSecrets: {
          "zebra@/marketplaces/fixtures": { options: { mode: "dummy-value-8" } },
          [DEMO.key]: { options: { size: 3, token: SECRET, pin: "7" }, marketplace: "fixtures" },
          "demo@/other/fixtures": { marketplace: "fixtures", options: { token: "dummy-value-5" } },
          "amber@fixtures": 7,
        },
        future: [null, { a: true }],
      },
    },
    {
      label: "takes pluginSecrets out with its last entry",
      content: { note: 1, pluginSecrets: { [DEMO.key]: { options: { mode: SECRET } } } },
      set: new Map<string, string>(),
      remove: ["mode"],
      expected: { note: 1 },
    },
  ]) {
    test(`${label}, in one write with the mode 600 (D-PO4-01, D-PO4-02)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-write-");
      const user = locationsFor("user", cwd);
      await writeFile(user.secretsJsonPath, "old");
      await chmod(user.secretsJsonPath, 0o644);
      const contentBefore = structuredClone(content);
      const renameSpy = t.mock.method(fs, "rename");

      // act
      await writePluginSecrets(user, content, DEMO, { set, remove });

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

  test("gives a new file the mode 600 (D-PO4-01)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-new-");
    const user = locationsFor("user", cwd);

    // act
    await writePluginSecrets(user, {}, DEMO, { set: new Map([["token", SECRET]]), remove: [] });

    // assert
    assert.strictEqual((await stat(user.secretsJsonPath)).mode & 0o777, 0o600);
  });

  test("gives the same bytes for the same save again (NFR-3)", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "secrets-twice-");
    const user = locationsFor("user", cwd);
    const change = { set: new Map([["token", SECRET]]), remove: ["mode"] };
    const content = { pluginSecrets: { [DEMO.key]: { options: { mode: "dummy-value-6" } } } };

    // act
    await writePluginSecrets(user, content, DEMO, change);
    const first = await readFile(user.secretsJsonPath, "utf8");
    const written = JSON.parse(first) as Record<string, unknown>;
    await writePluginSecrets(user, written, DEMO, change);
    const second = await readFile(user.secretsJsonPath, "utf8");

    // assert
    assert.strictEqual(second, first);
  });

  for (const { label, pluginSecrets, message } of [
    {
      label: "a pluginSecrets that is no object",
      pluginSecrets: [SECRET],
      message: '"pluginSecrets" in claude-plugins.secrets.json is not an object',
    },
    {
      label: "an entry that is a text",
      pluginSecrets: { [DEMO.key]: SECRET },
      message:
        'the entry of demo@fixtures in "pluginSecrets" in claude-plugins.secrets.json is not an object',
    },
    {
      label: "options that are a text",
      pluginSecrets: { [DEMO.key]: { options: SECRET } },
      message: '"options" of demo@fixtures in claude-plugins.secrets.json is not an object',
    },
  ]) {
    test(`refuses ${label}, repeats no text, and writes nothing (D-PO4-01, D-PO4-05)`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "secrets-write-shape-");
      const user = locationsFor("user", cwd);
      const change = { set: new Map([["mode", "slow"]]), remove: ["token"] };

      // act
      await assert.rejects(
        () => writePluginSecrets(user, { pluginSecrets }, DEMO, change),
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
        writePluginSecrets(user, { pluginSecrets: {} }, DEMO, {
          set: new Map([["token", SECRET]]),
          remove: [],
        }),
      SymlinkRefusedError,
    );

    // assert
    assert.strictEqual(await readFile(target, "utf8"), "outside");
  });
});

describe("marketplace headers", () => {
  test("only the same scope and catalog can reuse imported headers", async (t) => {
    const { cwd } = await createHermeticEnvironment(t, "catalog-headers-");
    const user = locationsFor("user", cwd);
    const project = locationsFor("project", cwd);
    const url = "https://example.com/tools.json";
    const source = { kind: "hosted", url, raw: url } as const;
    const secured = { ...source, useStoredHeaders: true };
    const headers = { Authorization: SECRET };
    assert.deepEqual(await marketplaceHeaders(source, user), {});
    await assert.rejects(marketplaceHeaders(secured, project), /unavailable/);
    await writeMarketplaceHeaders(project, new Map([[url, headers]]));
    await writeMarketplaceHeaders(user, new Map([[url, { Authorization: "other" }]]));
    assert.deepEqual(await marketplaceHeaders(secured, project), headers);
    assert.deepEqual(await marketplaceHeaders(secured, user), { Authorization: "other" });
    await assert.rejects(
      marketplaceHeaders({ ...secured, url: url + "?other" }, project),
      /unavailable/,
    );
  });
  test("a malformed file cannot be overwritten with imported headers", async (t) => {
    const { cwd } = await createHermeticEnvironment(t, "catalog-unreadable-");
    const user = locationsFor("user", cwd);
    await writeFile(user.secretsJsonPath, "{");
    await assert.rejects(writeMarketplaceHeaders(user, new Map()), /cannot be read/);
  });
});
