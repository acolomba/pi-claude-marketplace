import assert from "node:assert/strict";
import { once } from "node:events";
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  symlink,
  truncate,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { copySourceDirectory } from "../../extensions/pi-claude-marketplace/platform/source-directory.ts";

async function folders(t: TestContext) {
  const cwd = await realpath(await mkdtemp(path.join(tmpdir(), "plugin-copy-")));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const source = path.join(cwd, "plugin");
  const tree = path.join(cwd, "tree");
  await mkdir(source);
  await mkdir(tree);
  return { source, tree, cwd };
}

test("copies a skill and its local link independently of the producer", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  await mkdir(path.join(source, "skill"));
  const skill = path.join(source, "skill", "SKILL.md");
  await writeFile(skill, "one");
  await symlink("skill", path.join(source, "alias"));

  // act
  const root = await copySourceDirectory(source, tree, cwd);
  await writeFile(skill, "two");

  // assert
  assert.strictEqual(root, tree);
  assert.strictEqual(await readFile(path.join(root, "skill", "SKILL.md"), "utf8"), "one");
  assert.strictEqual(await readFile(path.join(root, "alias", "SKILL.md"), "utf8"), "one");
});

const FAILURE = "Could not copy the plugin source directory.";

for (const target of ["..", ".", "../tree"]) {
  test("refuses a link to " + target, async (t) => {
    // arrange
    const { source, tree, cwd } = await folders(t);
    await writeFile(path.join(source, "skill"), "plugin");
    await symlink(target, path.join(source, "alias"));

    // act & assert
    await assert.rejects(copySourceDirectory(source, tree, cwd), new Error(FAILURE));
  });
}

test("rejects a directory with no files", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  await mkdir(path.join(source, "skills"));

  // act & assert
  await assert.rejects(copySourceDirectory(source, tree, cwd), new Error(FAILURE));
});

test("refuses a redirected staging root", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  const alias = path.join(cwd, "alias");
  await symlink(tree, alias);
  await writeFile(path.join(source, "skill"), "plugin");

  // act & assert
  await assert.rejects(copySourceDirectory(source, alias, cwd), new Error(FAILURE));
});

test("refuses a directory that contains the session", async (t) => {
  // arrange
  const { source, tree } = await folders(t);
  await writeFile(path.join(source, "skill"), "plugin");

  // act & assert
  await assert.rejects(copySourceDirectory(source, tree, source), new Error(FAILURE));
});

test("refuses a directory that contains staging", async (t) => {
  // arrange
  const { source, cwd } = await folders(t);
  await writeFile(path.join(source, "skill"), "plugin");
  const nested = path.join(source, "nested");
  await mkdir(nested);

  // act & assert
  await assert.rejects(copySourceDirectory(source, nested, cwd), new Error(FAILURE));
});

test("counts actual bytes and refuses one extra byte", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  const file = path.join(source, "skill");
  await writeFile(file, "");
  const limit = 100000;
  const limits = { bytes: limit, entries: 2 };
  await truncate(file, limit);

  // act
  await copySourceDirectory(source, tree, cwd, undefined, limits);
  await truncate(file, limit + 1);
  const extra = path.join(cwd, "extra");
  await mkdir(extra);

  // assert
  assert.strictEqual((await stat(path.join(tree, "skill"))).size, limit);
  await assert.rejects(
    copySourceDirectory(source, extra, cwd, undefined, limits),
    new Error(FAILURE),
  );
});

test("counts directories and files toward the entry limit", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  await writeFile(path.join(source, "skill"), "plugin");
  const limits = { bytes: 100, entries: 2 };
  await mkdir(path.join(source, "folder"));

  // act
  await copySourceDirectory(source, tree, cwd, undefined, limits);
  await mkdir(path.join(source, "extra"));
  const extra = path.join(cwd, "extra");
  await mkdir(extra);

  // assert
  assert.strictEqual((await readdir(tree)).length, 2);
  await assert.rejects(
    copySourceDirectory(source, extra, cwd, undefined, limits),
    new Error(FAILURE),
  );
});
test("refuses a socket in the source directory", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  const server = createServer().listen(path.join(source, "socket"));
  t.after(() => {
    server.close();
  });
  await once(server, "listening");

  // act & assert
  await assert.rejects(copySourceDirectory(source, tree, cwd), new Error(FAILURE));
});

test("a cancelled copy writes no files", async (t) => {
  // arrange
  const { source, tree, cwd } = await folders(t);
  await writeFile(path.join(source, "skill"), "plugin");
  const signal = AbortSignal.abort();

  // act & assert
  await assert.rejects(copySourceDirectory(source, tree, cwd, signal), new Error(FAILURE));
  assert.deepStrictEqual(await readdir(tree), []);
});
