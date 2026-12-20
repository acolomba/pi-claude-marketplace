// Owner for bridges/workflows/publish.ts.
//
// D-SI-02: the cases use real files in one temporary folder each. Only the
// errors that a local file system does not give come from an injected link.

import assert from "node:assert/strict";
import {
  link,
  lstat,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  publishWithoutReplace,
  unpublishLinked,
} from "../../../extensions/pi-claude-marketplace/bridges/workflows/publish.ts";

/** A folder with the staged file `staged.json`, and the path of a target that is absent. */
async function stagedFile(t: TestContext) {
  const root = await mkdtemp(path.join(tmpdir(), "workflows-publish-"));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 3 }));
  const from = path.join(root, "staged.json");
  await writeFile(from, "STAGED\n");
  return { from, root, to: path.join(root, "target.json") };
}

/** A link(2) that fails with `code`. */
function failingLink(code: string): () => Promise<void> {
  return () => Promise.reject(Object.assign(new Error(`${code}: link`), { code }));
}

describe("publishWithoutReplace", () => {
  test("D-SI-02: links the staged file to an absent target and keeps its staged name", async (t) => {
    // arrange
    const { from, root, to } = await stagedFile(t);

    // act
    const outcome = await publishWithoutReplace(from, to);

    // assert
    assert.strictEqual(outcome, "linked");
    assert.deepStrictEqual((await readdir(root)).sort(), ["staged.json", "target.json"]);
    assert.strictEqual(await readFile(to, "utf8"), "STAGED\n");
    assert.strictEqual((await lstat(to)).ino, (await lstat(from)).ino);
  });

  for (const { method, linkFile } of [
    { method: "a link", linkFile: link },
    { method: "a rename", linkFile: failingLink("EPERM") },
  ] as const) {
    test(`D-SI-02: publishing by ${method} refuses a target that another file holds, and leaves both files alone`, async (t) => {
      // arrange
      const { from, to } = await stagedFile(t);
      await writeFile(to, "THEIRS\n");

      // act & assert
      await assert.rejects(publishWithoutReplace(from, to, linkFile), { code: "EEXIST" });
      assert.strictEqual(await readFile(to, "utf8"), "THEIRS\n");
      assert.strictEqual(await readFile(from, "utf8"), "STAGED\n");
    });

    test(`D-SI-02: publishing by ${method} refuses a target that is a dangling link, and keeps the link`, async (t) => {
      // arrange
      const { from, root, to } = await stagedFile(t);
      const missing = path.join(root, "missing.json");
      await symlink(missing, to);

      // act & assert
      await assert.rejects(publishWithoutReplace(from, to, linkFile), { code: "EEXIST" });
      assert.strictEqual(await readlink(to), missing);
      await assert.rejects(lstat(missing), { code: "ENOENT" });
      assert.strictEqual(await readFile(from, "utf8"), "STAGED\n");
    });
  }

  for (const { failure, linkFile } of [
    { failure: "EPERM, as on a file system without hard links", linkFile: failingLink("EPERM") },
    { failure: "EACCES, as on Android", linkFile: failingLink("EACCES") },
    { failure: "EXDEV, as between two AFS folders", linkFile: failingLink("EXDEV") },
    {
      failure: "an error with no code",
      linkFile: () => Promise.reject(new Error("link failed")),
    },
  ]) {
    test(`WISO-06: renames the staged file when link fails with ${failure}`, async (t) => {
      // arrange
      const { from, root, to } = await stagedFile(t);

      // act
      const outcome = await publishWithoutReplace(from, to, linkFile);

      // assert
      assert.strictEqual(outcome, "renamed");
      assert.deepStrictEqual(await readdir(root), ["target.json"]);
      assert.strictEqual(await readFile(to, "utf8"), "STAGED\n");
    });
  }

  test("NFR-1: passes on the rename's own error when link and rename both fail, and moves nothing", async (t) => {
    // arrange
    const { from, root } = await stagedFile(t);
    const to = path.join(root, "missing-folder", "target.json");

    // act & assert
    await assert.rejects(publishWithoutReplace(from, to, failingLink("EACCES")), {
      code: "ENOENT",
      syscall: "rename",
    });
    assert.deepStrictEqual(await readdir(root), ["staged.json"]);
  });
});

describe("unpublishLinked", () => {
  test("D-SI-02: removes the target that is a link to the staged file, and keeps the staged file", async (t) => {
    // arrange
    const { from, root, to } = await stagedFile(t);
    await publishWithoutReplace(from, to);

    // act
    const removed = await unpublishLinked(from, to);

    // assert
    assert.strictEqual(removed, true);
    assert.deepStrictEqual(await readdir(root), ["staged.json"]);
    assert.strictEqual(await readFile(from, "utf8"), "STAGED\n");
  });

  test("D-SI-02: leaves a target that another file replaced, even one with the same bytes", async (t) => {
    // arrange
    const { from, to } = await stagedFile(t);
    await publishWithoutReplace(from, to);
    await unlink(to);
    await writeFile(to, "STAGED\n");

    // act
    const removed = await unpublishLinked(from, to);

    // assert
    assert.strictEqual(removed, false);
    assert.strictEqual(await readFile(to, "utf8"), "STAGED\n");
  });

  test("D-SI-02: leaves a symbolic link to the staged file that took the place of the target", async (t) => {
    // arrange
    const { from, to } = await stagedFile(t);
    await symlink(from, to);

    // act
    const removed = await unpublishLinked(from, to);

    // assert
    assert.strictEqual(removed, false);
    assert.strictEqual(await readlink(to), from);
  });

  test("passes on the error when the target is gone", async (t) => {
    // arrange
    const { from, to } = await stagedFile(t);

    // act & assert
    await assert.rejects(unpublishLinked(from, to), { code: "ENOENT" });
    assert.strictEqual(await readFile(from, "utf8"), "STAGED\n");
  });
});
