import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  readFileHead,
  readFileTail,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/bounded-read.ts";

async function caseDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "bounded-read-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

async function fileHolding(t: TestContext, text: string): Promise<string> {
  const file = path.join(await caseDirectory(t), "package.json");
  await writeFile(file, text);
  return file;
}

test("reads the whole text of a regular file shorter than the bound", async (t) => {
  // arrange
  const file = await fileHolding(t, '{"name":"pi-subagents"}\n');

  // act
  const head = await readFileHead(file, 64);

  // assert
  assert.deepStrictEqual(head, {
    kind: "read",
    text: '{"name":"pi-subagents"}\n',
    truncated: false,
  });
});

test("reads a file of exactly the bound as not truncated", async (t) => {
  // arrange
  const file = await fileHolding(t, "abcd");

  // act
  const head = await readFileHead(file, 4);

  // assert
  assert.deepStrictEqual(head, { kind: "read", text: "abcd", truncated: false });
});

test("reads the bound of a longer file and marks it truncated", async (t) => {
  // arrange
  const file = await fileHolding(t, "abcde");

  // act
  const head = await readFileHead(file, 4);

  // assert
  assert.deepStrictEqual(head, { kind: "read", text: "abcd", truncated: true });
});

test("finds no file at a missing path", async (t) => {
  // arrange
  const file = path.join(await caseDirectory(t), "package.json");

  // act
  const head = await readFileHead(file, 64);

  // assert
  assert.deepStrictEqual(head, { kind: "absent" });
});

test("finds no file at a path through a regular file", async (t) => {
  // arrange
  const file = path.join(await fileHolding(t, "{}"), "package.json");

  // act
  const head = await readFileHead(file, 64);

  // assert
  assert.deepStrictEqual(head, { kind: "absent" });
});

test("refuses a relative path", async (t) => {
  // arrange
  const file = path.relative(process.cwd(), await fileHolding(t, "{}"));

  // act
  const head = await readFileHead(file, 64);

  // assert
  assert.deepStrictEqual(head, { kind: "refused" });
});

test("refuses a directory", async (t) => {
  // arrange
  const directory = path.join(await caseDirectory(t), "package.json");
  await mkdir(directory);

  // act
  const head = await readFileHead(directory, 64);

  // assert
  assert.deepStrictEqual(head, { kind: "refused" });
});

test("refuses a FIFO without waiting for a writer", async (t) => {
  // arrange
  const fifo = path.join(await caseDirectory(t), "package.json");
  execFileSync("mkfifo", [fifo]);

  // act
  const head = await readFileHead(fifo, 64);

  // assert
  assert.deepStrictEqual(head, { kind: "refused" });
});

test("refuses a path whose open fails for another reason", async (t) => {
  // arrange
  const loop = path.join(await caseDirectory(t), "package.json");
  await symlink(loop, loop);

  // act
  const head = await readFileHead(loop, 64);

  // assert
  assert.deepStrictEqual(head, { kind: "refused" });
});

test("HEVT-07: reads the whole text of a file no longer than the bound from its end", async (t) => {
  // arrange
  const file = await fileHolding(t, "abcd");

  // act
  const tail = await readFileTail(file, 4);

  // assert
  assert.deepStrictEqual(tail, { kind: "read", text: "abcd", truncated: false });
});

test("HEVT-07: reads the last bytes of a longer file and marks it truncated", async (t) => {
  // arrange
  const file = await fileHolding(t, "abcde");

  // act
  const tail = await readFileTail(file, 4);

  // assert
  assert.deepStrictEqual(tail, { kind: "read", text: "bcde", truncated: true });
});

test("HEVT-07: a read of the end finds no file at a missing path and refuses a directory", async (t) => {
  // arrange
  const directory = await caseDirectory(t);
  await mkdir(path.join(directory, "folder"));

  // act
  const reads = await Promise.all([
    readFileTail(path.join(directory, "missing.jsonl"), 64),
    readFileTail(path.join(directory, "folder"), 64),
  ]);

  // assert
  assert.deepStrictEqual(reads, [{ kind: "absent" }, { kind: "refused" }]);
});
