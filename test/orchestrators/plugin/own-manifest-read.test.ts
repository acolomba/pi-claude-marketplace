import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";

import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
} from "../../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";
import { parseEntrySource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  offeredManifestBoundary,
  readBoundedManifest,
  readInstalledManifest,
  readShownManifest,
  type OwnManifestReader,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

import type { GitPluginRootResult } from "../../../extensions/pi-claude-marketplace/domain/resolver-types.ts";

function reader(presence?: GitPluginRootResult): OwnManifestReader {
  return {
    isRegularFile: async (file) => (await stat(file)).isFile(),
    readTextFile: (file) => readFile(file, "utf8"),
    makePresenceProbe: () => () =>
      presence === undefined
        ? Promise.reject(new Error("probe failed"))
        : Promise.resolve(presence),
  };
}

async function tree(t: TestContext) {
  const ownerRoot = await mkdtemp(path.join(tmpdir(), "own-manifest-"));
  t.after(() => rm(ownerRoot, { recursive: true, force: true }));
  const root = path.join(ownerRoot, "alpha");
  await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
  const bare = path.join(root, "plugin.json");
  await writeFile(bare, '{"name":"alpha","license":"MIT"}');
  return {
    ownerRoot,
    root,
    bare,
    wrapped: path.join(root, ".claude-plugin", "plugin.json"),
    boundary: copyManifestBoundary(root),
  };
}

for (const source of [
  "./alpha",
  "./../outside",
  "./bad\0name",
  { source: "npm", package: "alpha" },
  { kind: "hosted", raw: "https://example.org/plugins.json" },
  7,
]) {
  test(`chooses the local boundary of ${JSON.stringify(source)}`, async (t) => {
    // arrange
    const { ownerRoot, root } = await tree(t);

    // act
    const result = await offeredManifestBoundary(reader(), {
      marketplaceRoot: ownerRoot,
      locations: locationsFor("user", ownerRoot),
      source: parseEntrySource(source),
    });

    // assert
    assert.deepStrictEqual(
      result,
      source === "./alpha" ? inPlaceManifestBoundary(root, ownerRoot) : undefined,
    );
  });
}

const probes: readonly (GitPluginRootResult | undefined)[] = [
  { kind: "materialized", pluginRoot: "clone", resolvedSha: "a".repeat(40) },
  { kind: "not-cached" },
  { kind: "missing-subdir", detail: "missing" },
  { kind: "escapes", detail: "outside" },
  undefined,
];
for (const probe of probes) {
  test(`the offline probe answers ${probe?.kind ?? "with an error"}`, async (t) => {
    // arrange
    const { ownerRoot } = await tree(t);
    const source = parseEntrySource({ source: "github", repo: "org/repo" });

    // act
    const result = await offeredManifestBoundary(reader(probe), {
      marketplaceRoot: ownerRoot,
      locations: locationsFor("user", ownerRoot),
      source,
    });

    // assert
    assert.deepStrictEqual(
      result,
      probe?.kind === "materialized" ? copyManifestBoundary("clone") : undefined,
    );
  });
}

const manifest = { name: "alpha", license: "MIT" };
for (const [label, plant, kind] of [
  ["missing", () => Promise.resolve(), "readable"],
  ["directory", (file: string) => mkdir(file), "readable"],
  ["dangling", (file: string) => symlink("missing", file), "readable"],
  ["loop", (file: string) => symlink(file, file), "unusable"],
  ["escape", (file: string) => symlink(path.resolve(file, "../../.."), file), "unusable"],
  ["syntax error", (file: string) => writeFile(file, "{"), "unusable"],
  ["array", (file: string) => writeFile(file, "[]"), "unusable"],
  ["null", (file: string) => writeFile(file, "null"), "unusable"],
  ["number", (file: string) => writeFile(file, "7"), "unusable"],
] as const) {
  test(`the wrapped candidate is a ${label}`, async (t) => {
    // arrange
    const { wrapped, boundary } = await tree(t);
    await plant(wrapped);

    // act
    const result = await readBoundedManifest(reader(), boundary);

    // assert
    assert.deepStrictEqual(result, kind === "readable" ? { kind, manifest } : { kind });
  });
}

test("a permission error stops the walk before the bare file", async (t) => {
  // arrange
  const { boundary } = await tree(t);
  const denied = {
    ...reader(),
    isRegularFile: (file: string) =>
      file.includes(".claude-plugin")
        ? Promise.reject(Object.assign(new Error("denied"), { code: "EACCES" }))
        : Promise.resolve(true),
  };

  // act
  const result = await readBoundedManifest(denied, boundary);

  // assert
  assert.deepStrictEqual(result, { kind: "unusable" });
});

test("an installed root outside the owner cannot open a file", async (t) => {
  // arrange
  const { boundary, root } = await tree(t);
  const opened: string[] = [];
  const recording = {
    ...reader(),
    isRegularFile: (file: string) => {
      opened.push(file);
      return Promise.resolve(true);
    },
  };

  // act
  const result = await readInstalledManifest(recording, {
    boundary,
    ownerRoot: path.join(root, "elsewhere"),
  });

  // assert
  assert.deepStrictEqual({ result, opened }, { result: { kind: "unusable" }, opened: [] });
});

test("a snapshot with no verified owner is unusable", async (t) => {
  // arrange
  const { boundary } = await tree(t);

  // act
  const read = await readInstalledManifest(reader(), { boundary, ownerRoot: undefined });

  // assert
  assert.deepStrictEqual(read, { kind: "unusable" });
});

test("a copy below a regular file is absent", async (t) => {
  // arrange
  const { bare, ownerRoot } = await tree(t);

  // act
  const result = await readInstalledManifest(reader(), {
    ownerRoot,
    boundary: copyManifestBoundary(path.join(bare, "sub")),
  });

  // assert
  assert.deepStrictEqual(result, { kind: "absent" });
});

for (const [label, offered, installed, expected] of [
  ["offered", { kind: "readable", manifest: { name: "next" } }, true, { name: "next" }],
  ["missing manifest", { kind: "absent" }, true, undefined],
  ["broken manifest", { kind: "unusable" }, true, undefined],
  ["installed only", undefined, true, manifest],
  ["no copy", undefined, false, undefined],
] as const) {
  test(`display values with ${label}`, async (t) => {
    // arrange
    const copy = await tree(t);

    // act
    const result = await readShownManifest(reader(), offered, installed ? copy : undefined);

    // assert
    assert.deepStrictEqual(result, expected);
  });
}

for (const source of [
  { source: "url", url: "https://example.org/repo" },
  { source: "git-subdir", url: "https://example.org/repo", path: "sub" },
]) {
  test(`a cached ${source.source} source is bounded by its copy`, async (t) => {
    // arrange
    const { root, ownerRoot, boundary } = await tree(t);
    const cached = reader({ kind: "materialized", pluginRoot: root, resolvedSha: "a".repeat(40) });

    // act
    const result = await offeredManifestBoundary(cached, {
      marketplaceRoot: ownerRoot,
      locations: locationsFor("user", ownerRoot),
      source: parseEntrySource(source),
    });

    // assert
    assert.deepStrictEqual(result, boundary);
  });
}
