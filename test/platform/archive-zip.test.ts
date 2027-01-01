import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import {
  extractMcpBundle,
  materializeArchive,
} from "../../extensions/pi-claude-marketplace/platform/archive-zip.ts";
import { pluginArchive } from "../../features/lib/plugin-archive.ts";

const REQUEST = { url: "https://plugins.example/plugin.zip" };
const MANIFEST = ".claude-plugin/plugin.json";
const PLUGIN = '{"name":"scan"}';

async function stage(t: TestContext, zip: Buffer<ArrayBuffer>) {
  const work = await mkdtemp(join(tmpdir(), "archive-zip-"));
  t.after(() => rm(work, { recursive: true, force: true }));
  const tree = join(work, "tree");
  await mkdir(tree);
  t.mock.method(globalThis, "fetch", () => Promise.resolve(new Response(zip)));
  return { work, tree };
}

test("selects a single enclosing directory as the plugin root", async (t) => {
  // arrange
  const zip = pluginArchive([{ name: "scan/" }, { name: "scan/" + MANIFEST, text: PLUGIN }]);
  const { work, tree } = await stage(t, zip);

  // act
  const root = await materializeArchive(REQUEST, work, tree);

  // assert
  assert.strictEqual(root, join(tree, "scan"));
  assert.deepStrictEqual(await readFile(join(root, MANIFEST)), Buffer.from(PLUGIN));
});

const INVALID = new Error("The plugin archive is invalid or exceeds the extraction limits.");
const UNSAFE = new Error("The plugin archive contains an unsafe path.");
const LINK_MODE = 0o120777;

test("keeps a top-level plugin and its internal link at the exact limits", async (t) => {
  // arrange
  const zip = pluginArchive([
    { name: "skills/", mode: 0o040755 },
    { name: "skills/scan", text: "scan", mode: 0o100755 },
    { name: "link", text: "skills/scan", mode: LINK_MODE },
  ]);
  const { work, tree } = await stage(t, zip);

  // act
  const root = await materializeArchive(REQUEST, work, tree, new AbortController().signal, {
    entries: 3,
    fileBytes: 11,
    totalBytes: 15,
  });

  // assert
  assert.strictEqual(root, tree);
  assert.deepStrictEqual(await readFile(join(root, "link")), Buffer.from("scan"));
});

for (const { description, member, error } of [
  { description: "traversal", member: { name: "../outside" }, error: UNSAFE },
  { description: "an absolute path", member: { name: "/outside" }, error: UNSAFE },
  { description: "a backslash", member: { name: "dir\\file" }, error: UNSAFE },
  {
    description: "an escaping link",
    member: { name: "link", mode: LINK_MODE, text: ".." },
    error: UNSAFE,
  },
  { description: "a duplicate", member: { name: MANIFEST }, error: INVALID },
  { description: "a file over a directory", member: { name: ".claude-plugin" }, error: INVALID },
  { description: "an encrypted file", member: { name: "file", encrypted: true }, error: INVALID },
  { description: "a pipe", member: { name: "pipe", mode: 0o010644 }, error: INVALID },
  { description: "a directory with contents", member: { name: "dir/", text: "x" }, error: INVALID },
  {
    description: "a directory with file attributes",
    member: { name: "dir/", mode: 0o100644 },
    error: INVALID,
  },
  {
    description: "a member longer than declared",
    member: { name: "file", size: 1, text: "abc" },
    error: INVALID,
  },
  {
    description: "a member shorter than declared",
    member: { name: "file", size: 9, text: "abc" },
    error: INVALID,
  },
  {
    description: "a corrupt file",
    member: { name: "file", text: "abc", checksum: 1 },
    error: INVALID,
  },
  {
    description: "an expansion greater than fifty times the ZIP size",
    member: { name: "file", text: "x".repeat(50000) },
    error: INVALID,
  },
]) {
  test(`refuses ${description} at the end of an archive`, async (t) => {
    // arrange
    const { work, tree } = await stage(
      t,
      pluginArchive([{ name: MANIFEST, text: PLUGIN }, member]),
    );

    // act & assert
    await assert.rejects(materializeArchive(REQUEST, work, tree), error);
  });
}

test("rejects a link to the enclosing directory that would leave the selected plugin", async (t) => {
  // arrange
  const { work, tree } = await stage(
    t,
    pluginArchive([
      { name: "scan/" + MANIFEST, text: PLUGIN },
      { name: "scan/link", mode: LINK_MODE, text: ".." },
    ]),
  );

  // act & assert
  await assert.rejects(materializeArchive(REQUEST, work, tree), UNSAFE);
});

for (const [description, zip] of [
  ["an empty ZIP", pluginArchive([])],
  ["unreadable ZIP bytes", Buffer.from("malformed")],
  ["a doubly nested plugin", pluginArchive([{ name: "a/b/" + MANIFEST, text: PLUGIN }])],
  ["a loose file", pluginArchive([{ name: "file" }])],
  [
    "two plugin directories",
    pluginArchive([
      { name: "a/" + MANIFEST, text: PLUGIN },
      { name: "b/" + MANIFEST, text: PLUGIN },
    ]),
  ],
] as const) {
  test(`refuses ${description}`, async (t) => {
    // arrange
    const { work, tree } = await stage(t, zip);

    // act & assert
    await assert.rejects(materializeArchive(REQUEST, work, tree), INVALID);
  });
}

for (const limits of [
  { entries: 1, fileBytes: 2, totalBytes: 4 },
  { entries: 2, fileBytes: 1, totalBytes: 4 },
  { entries: 2, fileBytes: 2, totalBytes: 3 },
]) {
  test(`rejects a member over the limits ${JSON.stringify(limits)}`, async (t) => {
    // arrange
    const { work, tree } = await stage(
      t,
      pluginArchive([
        { name: MANIFEST, text: "{}" },
        { name: "other", text: "ab" },
      ]),
    );

    // act & assert
    await assert.rejects(materializeArchive(REQUEST, work, tree, undefined, limits), INVALID);
  });
}

test("a bundle keeps its own manifest at the archive root", async (t) => {
  // arrange
  const zip = pluginArchive([{ name: "manifest.json", text: PLUGIN }]);
  const { work, tree } = await stage(t, zip);
  const file = join(work, "server.mcpb");
  await writeFile(file, zip);

  // act
  await extractMcpBundle(file, tree);

  // assert
  assert.strictEqual(await readFile(join(tree, "manifest.json"), "utf8"), PLUGIN);
});
