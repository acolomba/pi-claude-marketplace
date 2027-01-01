import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { hasEditableOptions } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-edit.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { pluginRecord } from "../scope-state-seeds.ts";

const SOURCE = "/sources/catalog";
const TEXT = { type: "string", title: "URL", description: "Server address." };
const FIXED = { ...TEXT, options: ["only"], default: "only" };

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
