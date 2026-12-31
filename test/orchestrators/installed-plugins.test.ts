import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  enabledPlugins,
  installedPromptFields,
} from "../../extensions/pi-claude-marketplace/orchestrators/installed-plugins.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, seedState, stateFor } from "./scope-state-seeds.ts";

test("reads enabled user plugins before project plugins and skips an unreadable scope", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "enabled-plugins-");
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  const first = pluginRecord("first", true);
  const second = pluginRecord("second", true);
  await seedState(
    user.extensionRoot,
    stateFor("user", cwd, { first, off: pluginRecord("off", false) }),
  );
  await seedState(project.extensionRoot, stateFor("project", cwd, { second }));

  // act
  const both = await enabledPlugins(user, project);
  const userOnly = await enabledPlugins(user, undefined);
  await writeFile(path.join(user.extensionRoot, "state.json"), "{");
  const readable = await enabledPlugins(user, project);

  // assert
  assert.deepStrictEqual(both, [first, second]);
  assert.deepStrictEqual(userOnly, [first]);
  assert.deepStrictEqual(readable, [second]);
});

test("stores only the prompt settings supplied by the installed version", () => {
  // arrange
  const outputStyles = [
    {
      name: "tools:short",
      description: "",
      prompt: "Be brief.",
      keepCodingInstructions: true,
      forceForPlugin: false,
    },
  ];
  const resolved = { name: "tools", mainAgent: "tools:writer", outputStyles };

  // act
  const provided = installedPromptFields(resolved);
  const absent = installedPromptFields({});

  // assert
  assert.deepStrictEqual(provided, { mainAgent: "tools:writer", outputStyles });
  assert.deepStrictEqual(absent, {});
});
