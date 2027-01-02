import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  installedManifest,
  readPluginJson,
} from "../../extensions/pi-claude-marketplace/domain/installed-manifest.ts";
import { inPlaceManifestBoundary } from "../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";

async function pluginRoot(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "installed-manifest-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const root = path.join(directory, "plugin");
  await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
  return root;
}

describe("installedManifest", () => {
  test("only a plugin installed in place can use a manifest elsewhere in its marketplace", async (t) => {
    // arrange
    const root = await pluginRoot(t);
    const marketplace = path.dirname(root);
    const target = path.join(marketplace, "shared.json");
    await writeFile(target, '{"name":"shared"}');
    await symlink(target, path.join(root, ".claude-plugin", "plugin.json"));
    await writeFile(path.join(root, "plugin.json"), '{"name":"bare"}');

    // act
    const manifest = await installedManifest(inPlaceManifestBoundary(root, marketplace));

    // assert
    assert.deepStrictEqual(manifest, { name: "shared" });
    await assert.rejects(installedManifest(root), /inside the plugin/);
  });

  test("a manifest is optional", async (t) => {
    // arrange
    const root = await pluginRoot(t);

    // act
    const manifest = await installedManifest(root);

    // assert
    assert.deepStrictEqual(manifest, {});
  });

  test("a dangling wrapped manifest link leaves the bare manifest in effect", async (t) => {
    // arrange
    const root = await pluginRoot(t);
    await symlink("missing.json", path.join(root, ".claude-plugin", "plugin.json"));
    await writeFile(path.join(root, "plugin.json"), '{"name":"bare"}');

    // act
    const manifest = await installedManifest(root);

    // assert
    assert.deepStrictEqual(manifest, { name: "bare" });
  });

  test("a directory at the wrapped path leaves the bare manifest in effect", async (t) => {
    // arrange
    const root = await pluginRoot(t);
    await mkdir(path.join(root, ".claude-plugin", "plugin.json"));
    await writeFile(path.join(root, "plugin.json"), '{"name":"bare"}');

    // act
    const manifest = await installedManifest(root);

    // assert
    assert.deepStrictEqual(manifest, { name: "bare" });
  });

  test("an unreadable wrapped manifest prevents fallback to the bare manifest", async (t) => {
    // arrange
    const root = await pluginRoot(t);
    const wrapped = path.join(root, ".claude-plugin", "plugin.json");
    await writeFile(wrapped, '{"name":"wrapped"}');
    await chmod(wrapped, 0o000);
    await writeFile(path.join(root, "plugin.json"), '{"name":"bare"}');

    // act & assert
    await assert.rejects(installedManifest(root), { code: "EACCES" });
  });
});

describe("readPluginJson", () => {
  test("a parent path cannot read a file outside the plugin", async (t) => {
    // arrange
    const root = await pluginRoot(t);

    // act & assert
    await assert.rejects(readPluginJson(root, "../other.json"), /escapes the plugin root/);
  });

  test("a symbolic link cannot read a file outside the plugin", async (t) => {
    // arrange
    const root = await pluginRoot(t);
    const outside = path.join(root, "..", "outside.json");
    await writeFile(outside, "{}");
    await symlink(outside, path.join(root, "linked.json"));

    // act & assert
    await assert.rejects(readPluginJson(root, "linked.json"), /inside the plugin/);
  });

  test("the resolver reads the resolved target of a local link", async (t) => {
    // arrange
    const root = await pluginRoot(t);
    await writeFile(path.join(root, "local.json"), "[]");
    await symlink("local.json", path.join(root, "linked.json"));
    const readText = t.mock.fn((_file: string) => Promise.resolve('["local"]'));

    // act
    const config = await readPluginJson(root, "linked.json", readText);

    // assert
    assert.deepStrictEqual(config, ["local"]);
    assert.deepStrictEqual(
      readText.mock.calls.map((call) => call.arguments),
      [[path.join(root, "local.json")]],
    );
  });
});
