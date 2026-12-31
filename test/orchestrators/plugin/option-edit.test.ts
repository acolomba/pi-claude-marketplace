import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  hasEditableOptions,
  readOptionEditor,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-edit.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { pluginRecord, savedKey, seedState, stateFor } from "../scope-state-seeds.ts";

import type { PluginInstallRecord } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

const TARGET = { plugin: "demo", marketplace: "catalog" };
const SOURCE = "/sources/catalog";
const TEXT = { type: "string", title: "URL", description: "Server address." };
const SECRET_TEXT = { ...TEXT, sensitive: true };
const TOKEN = { ...SECRET_TEXT, title: "Token" };
const FIXED = { ...TEXT, options: ["only"], default: "only" };

async function seed(
  cwd: string,
  scope: Scope,
  userConfig: PluginInstallRecord["userConfig"],
  source = SOURCE,
) {
  const demo = { ...pluginRecord(`${source}/demo`, false), userConfig };
  const locations = locationsFor(scope, cwd);
  await seedState(locations.extensionRoot, stateFor(scope, source, { demo }));
  return locations;
}

describe("hasEditableOptions", () => {
  for (const { label, userConfig, commandHook, shown } of [
    { label: "a plugin without options", userConfig: null, commandHook: true, shown: false },
    { label: "an empty schema", userConfig: {}, commandHook: true, shown: false },
    {
      label: "a fixed choice with other hooks",
      userConfig: { choice: FIXED },
      commandHook: false,
      shown: false,
    },
    {
      label: "a fixed choice with a command hook",
      userConfig: { choice: FIXED },
      commandHook: true,
      shown: true,
    },
    {
      label: "a choice without a default",
      userConfig: { choice: { ...TEXT, options: ["only"], required: true } },
      commandHook: false,
      shown: true,
    },
    { label: "a text field", userConfig: { url: TEXT }, commandHook: false, shown: true },
  ]) {
    test(`sets the Configure action to ${shown} for ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "form-actions-");
      const record = { ...pluginRecord(SOURCE, false), userConfig, commandHook };

      // act
      const offered = await hasEditableOptions(cwd, "user", "demo", record);

      // assert
      assert.strictEqual(offered, shown);
    });
  }

  test("ignores another installation's staged command for an older disabled record", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-disabled-");
    const record = { ...pluginRecord(SOURCE, false), userConfig: { choice: FIXED } };
    record.resources.hooks.push("demo");
    const folder = path.join(locationsFor("project", cwd).hooksDir, "demo");
    await mkdir(folder, { recursive: true });
    const hooks = { Stop: [{ hooks: [{ type: "command", command: "true" }] }] };
    await writeFile(path.join(folder, "hooks.json"), JSON.stringify(hooks));

    // act
    const offered = await hasEditableOptions(cwd, "project", "demo", record);

    // assert
    assert.strictEqual(offered, false);
  });

  for (const { label, hooks, shown } of [
    {
      label: "a command",
      hooks: { Stop: [{ hooks: [{ type: "command", command: "true" }] }] },
      shown: true,
    },
    {
      label: "only a prompt",
      hooks: { Stop: [{ hooks: [{ type: "prompt", prompt: "Check." }] }] },
      shown: false,
    },
    { label: "an invalid config", hooks: { Stop: "invalid" }, shown: false },
    { label: "no staged file", hooks: undefined, shown: false },
  ]) {
    test(`sets the fixed choice action to ${shown} for an older install with ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "form-staged-");
      const record = { ...pluginRecord(SOURCE, true), userConfig: { choice: FIXED } };
      record.resources.hooks.push("demo");
      if (hooks !== undefined) {
        const folder = path.join(locationsFor("project", cwd).hooksDir, "demo");
        await mkdir(folder, { recursive: true });
        await writeFile(path.join(folder, "hooks.json"), JSON.stringify(hooks));
      }

      // act
      const offered = await hasEditableOptions(cwd, "project", "demo", record);

      // assert
      assert.strictEqual(offered, shown);
    });
  }
});

describe("readOptionEditor", () => {
  test("keeps a disabled plugin's fixed choice editable for its command hook", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-command-");
    const demo = {
      ...pluginRecord(SOURCE, false),
      userConfig: { choice: FIXED },
      commandHook: true,
    };
    await seedState(locationsFor("user", cwd).extensionRoot, stateFor("user", SOURCE, { demo }));

    // act
    const editor = await readOptionEditor(cwd, TARGET, "configure");

    // assert
    assert.deepStrictEqual(editor?.fields, [{ key: "choice", option: FIXED, set: false }]);
  });

  test("asks for every unset field after install when a required field has no default", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-install-");
    const required = { ...TOKEN, required: true };
    const loc = await seed(cwd, "user", { old: TEXT, token: required, url: TEXT, choice: FIXED });
    await writeFile(
      loc.baseConfigJsonPath,
      JSON.stringify({
        pluginConfigs: { [savedKey("demo@catalog", SOURCE)]: { options: { old: "saved" } } },
      }),
    );

    // act
    const editor = await readOptionEditor(cwd, { ...TARGET, scope: "user" }, "install");

    // assert
    assert.deepStrictEqual(editor?.fields, [
      { key: "token", option: required, set: false },
      { key: "url", option: TEXT, set: false },
      { key: "choice", option: FIXED, set: false },
    ]);
  });

  test("keeps saved secrets and sensitive defaults out of the form in both scopes", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-masked-");
    const loc = await seed(cwd, "user", {
      token: { ...TOKEN, default: "secret-default" },
      extra: TOKEN,
    });
    await seed(cwd, "project", { extra: TEXT, old: TEXT, url: TEXT });
    const key = savedKey("demo@catalog", SOURCE);
    await writeFile(
      loc.baseConfigJsonPath,
      JSON.stringify({ pluginConfigs: { [key]: { options: { extra: "masked", url: "local" } } } }),
    );
    await writeFile(
      loc.secretsJsonPath,
      JSON.stringify({ pluginSecrets: { [key]: { options: { old: "secret" } } } }),
      { mode: 0o600 },
    );

    // act
    const editor = await readOptionEditor(cwd, TARGET, "configure");

    // assert
    assert.deepStrictEqual(editor?.fields, [
      { key: "token", option: TOKEN, set: false },
      { key: "extra", option: SECRET_TEXT, set: true },
      { key: "old", option: TEXT, set: true },
      { key: "url", option: TEXT, current: "local", set: true },
    ]);
    assert.deepStrictEqual(
      editor?.expected.map(({ scope }) => scope),
      ["user", "project"],
    );
  });

  test("passes the reason for an unusable secret to the form without its text", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-refusal-");
    const pin = { ...TOKEN, type: "number", title: "PIN" };
    const loc = await seed(cwd, "user", { pin });
    const key = savedKey("demo@catalog", SOURCE);
    await writeFile(
      loc.secretsJsonPath,
      JSON.stringify({ pluginSecrets: { [key]: { options: { pin: "invalid-secret" } } } }),
      { mode: 0o600 },
    );

    // act
    const editor = await readOptionEditor(cwd, TARGET, "configure");

    // assert
    assert.deepStrictEqual(editor?.fields, [
      { key: "pin", option: pin, set: false, problem: "pin: It takes a number." },
    ]);
  });

  test("enable asks about unset defaults only in the scope that it enabled", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-enable-");
    const loc = await seed(cwd, "user", { other: TEXT });
    await seed(cwd, "project", { choice: FIXED, url: TEXT });
    await writeFile(
      loc.baseConfigJsonPath,
      JSON.stringify({
        pluginConfigs: { [savedKey("demo@catalog", SOURCE)]: { options: { url: "local" } } },
      }),
    );

    // act
    const editor = await readOptionEditor(cwd, { ...TARGET, scope: "project" }, "enable");

    // assert
    assert.deepStrictEqual(editor?.fields, [{ key: "choice", option: FIXED, set: false }]);
  });

  test("a scoped configure uses only that source when both scopes have the plugin", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-source-");
    await seed(cwd, "user", { url: TOKEN });
    await seed(cwd, "project", { url: TEXT }, "/sources/project");

    // act
    const ambiguous = await readOptionEditor(cwd, TARGET, "configure");
    const editor = await readOptionEditor(cwd, { ...TARGET, scope: "project" }, "configure");

    // assert
    assert.strictEqual(ambiguous, undefined);
    assert.deepStrictEqual(editor?.fields, [{ key: "url", option: TEXT, set: false }]);
    assert.deepStrictEqual(
      editor?.expected.map(({ scope }) => scope),
      ["project"],
    );
  });

  for (const { label, userConfig, trigger } of [
    { label: "a malformed declaration", userConfig: { broken: {} }, trigger: "configure" },
    { label: "no options", userConfig: null, trigger: "configure" },
    { label: "a fixed choice", userConfig: { choice: FIXED }, trigger: "configure" },
    {
      label: "a required option with a default",
      userConfig: { url: { ...TEXT, default: "local", required: true } },
      trigger: "install",
    },
    { label: "only optional fields", userConfig: { url: TEXT }, trigger: "install" },
  ] as const) {
    test(`${trigger} opens no form for ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "form-skipped-");
      await seed(cwd, "project", userConfig);

      // act
      const editor = await readOptionEditor(cwd, TARGET, trigger);

      // assert
      assert.strictEqual(editor, undefined);
    });
  }

  test("enable skips a plugin whose only field is set", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-set-");
    const loc = await seed(cwd, "user", { url: TEXT });
    await writeFile(
      loc.baseConfigJsonPath,
      JSON.stringify({
        pluginConfigs: { [savedKey("demo@catalog", SOURCE)]: { options: { url: "local" } } },
      }),
    );

    // act
    const editor = await readOptionEditor(cwd, TARGET, "enable");

    // assert
    assert.strictEqual(editor, undefined);
  });

  test("an unreadable store prevents the form from showing any fields", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-unreadable-");
    const loc = await seed(cwd, "user", { url: TEXT });
    await writeFile(loc.baseConfigJsonPath, "{");

    // act
    const editor = await readOptionEditor(cwd, TARGET, "configure");

    // assert
    assert.strictEqual(editor, undefined);
  });

  test("a broken installation record prevents the form from opening", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "form-broken-");
    const loc = locationsFor("user", cwd);
    await mkdir(loc.extensionRoot, { recursive: true });
    await writeFile(loc.stateJsonPath, "{");

    // act
    const editor = await readOptionEditor(cwd, TARGET, "configure");

    // assert
    assert.strictEqual(editor, undefined);
  });
});
