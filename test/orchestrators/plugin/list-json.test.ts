import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { pluginInventory } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list-json.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

const inventory = [
  {
    name: "demo",
    scope: "user",
    plugins: [
      { name: "a", status: "disabled", scope: "project", severity: "info", needsReload: false },
      {
        name: "b",
        status: "installed",
        dependencies: [],
        version: "1",
        severity: "info",
        needsReload: false,
      },
      { name: "c", status: "available" },
    ],
  },
] as const;

test("the size counts nested files once, skips links and omits absent data", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "list-size-");
  const folder = await locationsFor("project", cwd).pluginDataDir("demo", "a");
  await mkdir(path.join(folder, "sub"), { recursive: true });
  await writeFile(path.join(folder, "sub", "large"), Buffer.alloc(1500));
  await symlink(path.join(folder, "sub"), path.join(folder, "link"), "junction");

  // act
  const rows = await pluginInventory(inventory, { cwd, dataSize: true, available: true });

  // assert
  assert.deepStrictEqual(rows, {
    installed: [
      {
        id: "a@demo",
        scope: "project",
        enabled: false,
        version: "unknown",
        dataDirSize: { bytes: 1500, human: "1.5KB" },
      },
      { id: "b@demo", scope: "user", enabled: true, version: "1" },
    ],
    available: [{ pluginId: "c@demo", name: "c", marketplaceName: "demo" }],
  });
});

test("a named measurement leaves other installed plugins in the list", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "named-size-");
  const folder = await locationsFor("user", cwd).pluginDataDir("demo", "b");
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, "text"), "hi");

  // act
  const rows = await pluginInventory(inventory, { cwd, dataSize: "b@demo" });

  // assert
  assert.deepStrictEqual(rows, [
    { id: "a@demo", scope: "project", enabled: false, version: "unknown" },
    {
      id: "b@demo",
      scope: "user",
      enabled: true,
      version: "1",
      dataDirSize: { bytes: 2, human: "2 bytes" },
    },
  ]);
});

test("a data size request fails for an uninstalled plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "missing-size-");

  // act
  const result = await pluginInventory(inventory, { cwd, dataSize: "c@demo" });

  // assert
  assert.deepStrictEqual(result, {
    command: "list",
    outcome: "failed",
    message: "--data-size names a plugin that is not installed",
  });
});

test("empty directories have no size and an exact kilobyte has no fraction", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "list-size-kb-");
  const empty = await locationsFor("project", cwd).pluginDataDir("demo", "a");
  const kb = await locationsFor("user", cwd).pluginDataDir("demo", "b");
  await mkdir(empty, { recursive: true });
  await mkdir(kb, { recursive: true });
  await writeFile(path.join(kb, "cache"), Buffer.alloc(1024));

  // act
  const rows = await pluginInventory(inventory, { cwd, dataSize: true });

  // assert
  assert.deepStrictEqual(rows, [
    { id: "a@demo", scope: "project", enabled: false, version: "unknown" },
    {
      id: "b@demo",
      scope: "user",
      enabled: true,
      version: "1",
      dataDirSize: { bytes: 1024, human: "1KB" },
    },
  ]);
});

test("plugin versions omit credentials and line breaks", async () => {
  // act
  const rows = await pluginInventory(
    [
      {
        scope: "user",
        name: "mp",
        plugins: [
          {
            status: "installed",
            severity: "info",
            needsReload: false,
            dependencies: [],
            name: "alpha",
            version: "a\nhttps://user:secret@example.com",
          },
        ],
      },
    ],
    { cwd: "." },
  );

  // assert
  assert.deepStrictEqual(rows, [
    { id: "alpha@mp", version: "a https://***@example.com", scope: "user", enabled: true },
  ]);
});

test("an unreadable marketplace fails the inventory even alongside valid plugins", async () => {
  // arrange
  const failed = {
    name: "tools",
    scope: "project",
    status: "failed",
    severity: "error",
    plugins: [],
  } as const;

  // act
  const actual = await pluginInventory([...inventory, failed], { cwd: "." });

  // assert
  assert.deepStrictEqual(actual, {
    command: "list",
    outcome: "failed",
    message: 'Could not read marketplace "tools".',
  });
});
