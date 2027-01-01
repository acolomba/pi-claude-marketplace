import assert from "node:assert/strict";
import { lstat, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import { createArchiveWriter } from "../../extensions/pi-claude-marketplace/platform/archive-writer.ts";

async function folder(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), "archive-tree-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function* contents(...chunks: string[]) {
  for (const chunk of chunks) {
    yield Promise.resolve(Buffer.from(chunk));
  }
}

test("rejects traversal before creating a directory", async (t) => {
  // arrange
  const writer = createArchiveWriter(await folder(t));

  // act & assert
  await assert.rejects(writer.directory("folder/../escape"), Error);
});

test("keeps executable files and relative links within exact budgets", async (t) => {
  // arrange
  const root = await folder(t);
  const writer = createArchiveWriter(root, { entries: 4, fileBytes: 3, totalBytes: 5 });

  // act
  await writer.directory("bin/");
  await writer.link("bin/run", "../app");
  await writer.file("app", contents("ab", "c"), 3, 0o7777);
  await writer.file("doc", contents("de"), 2);
  await writer.finish();

  // assert
  assert.deepStrictEqual(await readFile(join(root, "bin/run")), Buffer.from("abc"));
  assert.strictEqual((await lstat(join(root, "app"))).mode & 0o7777, 0o700);
  assert.strictEqual((await lstat(join(root, "doc"))).mode & 0o7777, 0o600);
});

for (const name of [
  "../x",
  "/x",
  "C:/x",
  "a\\x",
  "//host/path",
  "a\0b",
  "a/./b",
  "a//b",
  "file/",
]) {
  test(`rejects unsafe file ${JSON.stringify(name)}`, async (t) => {
    // arrange
    const writer = createArchiveWriter(await folder(t));

    // act & assert
    await assert.rejects(writer.file(name, contents(), 0), { message: "Invalid archive path." });
  });
}

for (const { size, body } of [
  { size: 0, body: "x" },
  { size: 2, body: "x" },
  { size: -1, body: "" },
  { size: 1.5, body: "" },
  { size: 3, body: "abc" },
]) {
  test(`leaves no partial file for ${body.length} bytes declared as ${size} under a two-byte cap`, async (t) => {
    // arrange
    const root = await folder(t);
    const writer = createArchiveWriter(root, { entries: 1, fileBytes: 2, totalBytes: 4 });

    // act
    const write = writer.file("doc", contents(body), size);

    // assert
    await assert.rejects(write, Error);
    assert.deepStrictEqual(await readdir(root), []);
  });
}

test("refuses one file over the entry limit", async (t) => {
  // arrange
  const writer = createArchiveWriter(await folder(t), { entries: 1, fileBytes: 1, totalBytes: 1 });
  await writer.directory("a");

  // act & assert
  await assert.rejects(writer.file("b", contents(), 0), {
    message: "Duplicate or excess archive entry.",
  });
});

test("refuses one byte over the total limit", async (t) => {
  // arrange
  const writer = createArchiveWriter(await folder(t), { entries: 2, fileBytes: 1, totalBytes: 1 });
  await writer.file("a", contents("x"), 1);

  // act & assert
  await assert.rejects(writer.file("b", contents("y"), 1), {
    message: "Archive exceeds the size limit.",
  });
});

test("rejects collisions between directory and file entries", async (t) => {
  // arrange
  const writer = createArchiveWriter(await folder(t));
  await writer.directory("a/");

  // act & assert
  await assert.rejects(writer.file("a", contents(), 0), {
    message: "Duplicate or excess archive entry.",
  });
});

test("never replaces an existing file", async (t) => {
  // arrange
  const root = await folder(t);
  const writer = createArchiveWriter(root);
  await writeFile(join(root, "a"), "original");

  // act
  const write = writer.file("a", contents("x"), 1);

  // assert
  await assert.rejects(write, { code: "EEXIST" });
  assert.deepStrictEqual(await readFile(join(root, "a")), Buffer.from("original"));
});

test("rejects a symlink as the extraction root", async (t) => {
  // arrange
  const root = await folder(t);
  const link = join(root, "redirect");
  await symlink(root, link);
  const writer = createArchiveWriter(link);

  // act & assert
  await assert.rejects(writer.directory("escape"), { message: "Invalid archive root." });
});

test("never creates a directory under a linked parent", async (t) => {
  // arrange
  const root = await folder(t);
  const other = await folder(t);
  await symlink(other, join(root, "redirect"));
  const writer = createArchiveWriter(root);

  // act
  const write = writer.directory("redirect/subdir");

  // assert
  await assert.rejects(write, { name: "SymlinkRefusedError" });
  assert.deepStrictEqual(await readdir(other), []);
});

for (const target of ["", "../escape", "/file", "C:/file"]) {
  test(`rejects an unsafe link to ${JSON.stringify(target)}`, async (t) => {
    // arrange
    const writer = createArchiveWriter(await folder(t));

    // act & assert
    await assert.rejects(writer.link("a", target), { message: "Invalid archive link." });
  });
}

test("validates the physical target of a link", async (t) => {
  // arrange
  const root = await folder(t);
  const other = await folder(t);
  await symlink(other, join(root, "redirect"));
  const writer = createArchiveWriter(root);
  await writer.link("a", "redirect");

  // act & assert
  await assert.rejects(writer.finish(), { message: "Archive link leaves its root." });
});

test("fails closed when a pending link conflicts with a parent directory", async (t) => {
  // arrange
  const root = await folder(t);
  const writer = createArchiveWriter(root);
  await writer.link("child", ".");
  await writer.file("child/file", contents(), 0);

  // act
  const finish = writer.finish();

  // assert
  await assert.rejects(finish, { code: "EEXIST" });
  assert.deepStrictEqual(await readdir(root), ["child"]);
});
