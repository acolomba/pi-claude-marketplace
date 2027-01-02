import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { inPlaceManifestBoundary } from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";
import { readMonitors } from "../../extensions/pi-claude-marketplace/domain/monitors.ts";

async function pluginRoot(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "plugin-monitor-"));
  t.after(async () => rm(directory, { recursive: true, force: true }));
  const root = path.join(directory, "plugin");
  await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(root, "monitors"));
  return root;
}

const STATUS = { name: "status", command: "watch", description: "Build status" };

function manifest(monitors: unknown): string {
  return JSON.stringify({ name: "build", experimental: { monitors } });
}

test("the wrapped manifest takes precedence and only the first monitor of each name starts", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  await writeFile(path.join(root, "plugin.json"), manifest([]));
  await writeFile(
    path.join(root, ".claude-plugin", "plugin.json"),
    manifest([
      STATUS,
      { ...STATUS, command: "ignored" },
      { ...STATUS, name: "events", when: "always" },
      { ...STATUS, name: "deploy", when: "on-skill-invoke:release" },
    ]),
  );

  // act
  const monitors = await readMonitors(root);

  // assert
  assert.deepStrictEqual(monitors, [
    STATUS,
    { ...STATUS, name: "events" },
    { ...STATUS, name: "deploy", skill: "release" },
  ]);
});

test("an explicit JSON file replaces the conventional file", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  await writeFile(path.join(root, "plugin.json"), manifest("./explicit.json"));
  await writeFile(path.join(root, "explicit.json"), JSON.stringify([STATUS]));
  await writeFile(path.join(root, "monitors", "monitors.json"), "[]");

  // act
  const monitors = await readMonitors(root);

  // assert
  assert.deepStrictEqual(monitors, [STATUS]);
});

test("a plugin without a manifest can declare monitors by convention", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  await writeFile(path.join(root, "monitors", "monitors.json"), JSON.stringify([STATUS]));

  // act
  const monitors = await readMonitors(root);

  // assert
  assert.deepStrictEqual(monitors, [STATUS]);
});

test("invalid entries and shell commands that read user options cannot start", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  await writeFile(
    path.join(root, "plugin.json"),
    manifest([
      { name: "missing", command: "watch" },
      { ...STATUS, name: "unknown", extra: 1 },
      { ...STATUS, name: "blank", command: " " },
      { ...STATUS, name: "invalid", when: "on-skill-invoke:" },
      { ...STATUS, name: "option", command: "watch ${user_config.token}" },
      STATUS,
    ]),
  );

  // act
  const monitors = await readMonitors(root);

  // assert
  assert.deepStrictEqual(monitors, [STATUS]);
});

for (const [scenario, contents] of [
  ["malformed JSON", "{"],
  ["a non-object manifest", "null"],
  ["a missing file", manifest("./missing.json")],
  ["a path without the relative prefix", manifest("monitors/monitors.json")],
  ["an empty declaration", manifest([])],
  ["an invalid path", manifest("./bad\0file.json")],
] as const) {
  test(`${scenario} prevents fallback to the conventional file`, async (t) => {
    // arrange
    const root = await pluginRoot(t);
    await writeFile(path.join(root, ".claude-plugin", "plugin.json"), contents);
    await writeFile(path.join(root, "monitors", "monitors.json"), JSON.stringify([STATUS]));

    // act
    const monitors = await readMonitors(root);

    // assert
    assert.deepStrictEqual(monitors, []);
  });
}

test("a linked monitor file outside the plugin cannot supply a command", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  const outside = path.join(root, "..", "outside.json");
  await writeFile(outside, JSON.stringify([STATUS]));
  await symlink(outside, path.join(root, "monitors", "monitors.json"));

  // act
  const monitors = await readMonitors(root);

  // assert
  assert.deepStrictEqual(monitors, []);
});

test("the resolver reads the default path when the manifest is absent", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  const readText = t.mock.fn((_file: string) => Promise.resolve(JSON.stringify([STATUS])));

  // act
  const monitors = await readMonitors(root, { manifest: null, readText });

  // assert
  assert.deepStrictEqual(monitors, [STATUS]);
  assert.deepStrictEqual(
    readText.mock.calls.map((call) => call.arguments),
    [[path.join(root, "monitors", "monitors.json")]],
  );
});

test("the resolver uses the inline declaration it already read", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  const readText = t.mock.fn(() => Promise.resolve("[]"));

  // act
  const monitors = await readMonitors(root, {
    manifest: { experimental: { monitors: [STATUS] } },
    readText,
  });

  // assert
  assert.deepStrictEqual(monitors, [STATUS]);
  assert.strictEqual(readText.mock.callCount(), 0);
});

test("a path plugin can use a monitor from a manifest linked inside the marketplace", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  const marketplace = path.dirname(root);
  const target = path.join(marketplace, "shared.json");
  await writeFile(target, manifest([STATUS]));
  await symlink(target, path.join(root, "plugin.json"));

  // act
  const monitors = await readMonitors(inPlaceManifestBoundary(root, marketplace));

  // assert
  assert.deepStrictEqual(monitors, [STATUS]);
});

test("the marketplace boundary does not apply to a monitor file named in the manifest", async (t) => {
  // arrange
  const root = await pluginRoot(t);
  const marketplace = path.dirname(root);
  const target = path.join(marketplace, "outside.json");
  await writeFile(target, JSON.stringify([STATUS]));
  await writeFile(path.join(root, "plugin.json"), manifest("./source.json"));
  await symlink(target, path.join(root, "source.json"));

  // act
  const monitors = await readMonitors(inPlaceManifestBoundary(root, marketplace));

  // assert
  assert.deepStrictEqual(monitors, []);
});
