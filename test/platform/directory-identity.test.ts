// Owner for platform/directory-identity.ts.
//
// D-SI-01, ISO-02: each `directoryIdentity` case builds its own folder tree
// under `mkdtemp` and passes the paths it made, so no case reads the
// environment or the home folder. Expected values come from Node's own
// `stat` of the folder the case made.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  directoryIdentity,
  sameDirectory,
} from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

import type { DirectoryIdentity } from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

async function createRoot(t: TestContext, label: string): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), `directory-identity-${label}-`));
  t.after(() => rm(root, { recursive: true, force: true }));
  return realpath(root);
}

describe("directoryIdentity", () => {
  test("resolves an existing folder to its real path, device, and inode", async (t) => {
    // arrange
    const root = await createRoot(t, "exists");
    const folder = path.join(root, "agent");
    await mkdir(folder);
    const { dev, ino } = await stat(folder, { bigint: true });

    // act
    const identity = await directoryIdentity(folder);

    // assert
    assert.deepStrictEqual(identity, { kind: "exists", real: folder, dev, ino });
  });

  test("resolves a link to a folder to the device and inode of the folder it names", async (t) => {
    // arrange
    const root = await createRoot(t, "link");
    const folder = path.join(root, "agent");
    const link = path.join(root, "alias");
    await mkdir(folder);
    await symlink(folder, link);
    const { dev, ino } = await stat(folder, { bigint: true });

    // act
    const identity = await directoryIdentity(link);

    // assert
    assert.deepStrictEqual(identity, { kind: "exists", real: folder, dev, ino });
  });

  test("resolves a missing folder under an existing parent to the parent's real path and its name", async (t) => {
    // arrange
    const root = await createRoot(t, "missing-leaf");
    await mkdir(path.join(root, "project"));

    // act
    const identity = await directoryIdentity(path.join(root, "project", ".pi"));

    // assert
    assert.deepStrictEqual(identity, {
      kind: "missing",
      canonical: path.join(root, "project", ".pi"),
    });
  });

  test("resolves a folder whose parent is missing too through the nearest existing parent", async (t) => {
    // arrange
    const root = await createRoot(t, "missing-tail");

    // act
    const identity = await directoryIdentity(path.join(root, "project", ".pi"));

    // assert
    assert.deepStrictEqual(identity, {
      kind: "missing",
      canonical: path.join(root, "project", ".pi"),
    });
  });

  test("resolves a missing folder under a linked parent through the folder the link names", async (t) => {
    // arrange
    const root = await createRoot(t, "linked-parent");
    const project = path.join(root, "project");
    const link = path.join(root, "alias");
    await mkdir(project);
    await symlink(project, link);

    // act
    const identity = await directoryIdentity(path.join(link, ".pi"));

    // assert
    assert.deepStrictEqual(identity, { kind: "missing", canonical: path.join(project, ".pi") });
  });

  test("cannot tell a dangling link", async (t) => {
    // arrange
    const root = await createRoot(t, "dangling-leaf");
    const link = path.join(root, "agent");
    await symlink(path.join(root, "gone"), link);

    // act
    const identity = await directoryIdentity(link);

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "dangling link" });
  });

  test("cannot tell a missing folder under a dangling link", async (t) => {
    // arrange
    const root = await createRoot(t, "dangling-parent");
    const link = path.join(root, "project");
    await symlink(path.join(root, "gone"), link);

    // act
    const identity = await directoryIdentity(path.join(link, ".pi"));

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "dangling link" });
  });

  test("cannot tell a folder under a link loop", async (t) => {
    // arrange
    const root = await createRoot(t, "loop");
    const first = path.join(root, "first");
    const second = path.join(root, "second");
    await symlink(second, first);
    await symlink(first, second);

    // act
    const identity = await directoryIdentity(path.join(first, ".pi"));

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "ELOOP" });
  });

  test("cannot tell a folder under a file", async (t) => {
    // arrange
    const root = await createRoot(t, "file");
    const file = path.join(root, "project");
    await writeFile(file, "");

    // act
    const identity = await directoryIdentity(path.join(file, ".pi"));

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "ENOTDIR" });
  });

  for (const dir of ["project/.pi", ""]) {
    test(`cannot tell the path ${JSON.stringify(dir)}, which is not absolute`, async () => {
      // arrange
      const expectedIdentity = { kind: "uncertain", reason: "not an absolute path" };

      // act
      const identity = await directoryIdentity(dir);

      // assert
      assert.deepStrictEqual(identity, expectedIdentity);
    });
  }
});

describe("sameDirectory", () => {
  const agent = { kind: "exists", real: "/home/u/.pi/agent", dev: 7n, ino: 11n } as const;
  const piFolder = { kind: "exists", real: "/home/u/.pi", dev: 7n, ino: 10n } as const;
  const missingPi = { kind: "missing", canonical: "/x/.pi" } as const;
  const unknown = { kind: "uncertain", reason: "ELOOP" } as const;

  for (const { pair, a, b, expectedRelation } of [
    {
      pair: "two spellings with one device and inode",
      a: agent,
      b: { ...agent, real: "/link/agent" },
      expectedRelation: "same",
    },
    {
      pair: "a folder and the folder inside it, ~/.pi and ~/.pi/agent (ISO-06)",
      a: piFolder,
      b: agent,
      expectedRelation: "different",
    },
    {
      pair: "two folders with one inode on two devices",
      a: agent,
      b: { ...agent, dev: 8n },
      expectedRelation: "different",
    },
    {
      pair: "two missing folders with one canonical path",
      a: missingPi,
      b: { kind: "missing", canonical: "/x/.pi" },
      expectedRelation: "same",
    },
    {
      pair: "two missing folders whose paths share a prefix, /x/.pi and /x/.pi-other",
      a: missingPi,
      b: { kind: "missing", canonical: "/x/.pi-other" },
      expectedRelation: "different",
    },
    {
      pair: "an existing folder and a missing one",
      a: agent,
      b: missingPi,
      expectedRelation: "different",
    },
    {
      pair: "an uncertain first side",
      a: unknown,
      b: agent,
      expectedRelation: "unknown",
    },
    {
      pair: "an uncertain second side",
      a: missingPi,
      b: unknown,
      expectedRelation: "unknown",
    },
  ] satisfies {
    pair: string;
    a: DirectoryIdentity;
    b: DirectoryIdentity;
    expectedRelation: ReturnType<typeof sameDirectory>;
  }[]) {
    test(`says ${expectedRelation} for ${pair}`, () => {
      // arrange
      const identities = [a, b] as const;

      // act
      const relation = sameDirectory(...identities);

      // assert
      assert.strictEqual(relation, expectedRelation);
    });
  }
});
