// Owner for platform/directory-identity.ts.
//
// D-SI-01, ISO-02: each `directoryIdentity` case builds its own folder tree
// under `mkdtemp` and passes the paths it made, so no case reads the
// environment or the home folder. Expected values come from Node's own
// `stat` of the folder the case made.

import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, stat, symlink, writeFile } from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  directoryIdentity,
  directoryRelation,
} from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

import type {
  DirectoryIdentity,
  DirectoryRelation,
} from "../../extensions/pi-claude-marketplace/platform/directory-identity.ts";

const filesystemPromises = createRequire(import.meta.url)(
  "node:fs/promises",
) as typeof import("node:fs/promises");

/** Makes the first `count` calls of `method` in the case `t` fail with `code`. Later calls are real. */
function failFirstCalls(
  t: TestContext,
  method: "lstat" | "realpath",
  code: string,
  count: number,
): void {
  const failure = Object.assign(new Error(code), { code });
  const methodMock = t.mock.method(filesystemPromises, method);
  for (let call = 0; call < count; call += 1) {
    methodMock.mock.mockImplementationOnce(() => Promise.reject(failure), call);
  }

  // The module binds both functions through a static ESM import, which sees a
  // mock on the CJS view only after a sync.
  syncBuiltinESMExports();
  t.after(() => {
    methodMock.mock.restore();
    syncBuiltinESMExports();
  });
}

async function createRoot(t: TestContext, label: string): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), `directory-identity-${label}-`));
  t.after(() => rm(root, { recursive: true, force: true }));
  return realpath(root);
}

describe("directoryIdentity", () => {
  test("reports an uncertain identity for a regular file", async (t) => {
    // arrange
    const root = await createRoot(t, "regular-file");
    const file = path.join(root, "agent");
    await writeFile(file, "");

    // act
    const identity = await directoryIdentity(file);

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "not a directory" });
  });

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

  test("resolves a missing folder under an existing parent to the parent's real path, device, and inode, and its name", async (t) => {
    // arrange
    const root = await createRoot(t, "missing-leaf");
    await mkdir(path.join(root, "project"));
    const { dev, ino } = await stat(path.join(root, "project"), { bigint: true });

    // act
    const identity = await directoryIdentity(path.join(root, "project", ".pi"));

    // assert
    assert.deepStrictEqual(identity, {
      kind: "missing",
      canonical: path.join(root, "project", ".pi"),
      dev,
      ino,
      tail: ".pi",
    });
  });

  test("resolves a folder whose parent is missing too through the nearest existing parent", async (t) => {
    // arrange
    const root = await createRoot(t, "missing-tail");
    const { dev, ino } = await stat(root, { bigint: true });

    // act
    const identity = await directoryIdentity(path.join(root, "project", ".pi"));

    // assert
    assert.deepStrictEqual(identity, {
      kind: "missing",
      canonical: path.join(root, "project", ".pi"),
      dev,
      ino,
      tail: path.join("project", ".pi"),
    });
  });

  test("resolves a missing folder under a linked parent through the folder the link names", async (t) => {
    // arrange
    const root = await createRoot(t, "linked-parent");
    const project = path.join(root, "project");
    const link = path.join(root, "alias");
    await mkdir(project);
    await symlink(project, link);
    const { dev, ino } = await stat(project, { bigint: true });

    // act
    const identity = await directoryIdentity(path.join(link, ".pi"));

    // assert
    assert.deepStrictEqual(identity, {
      kind: "missing",
      canonical: path.join(project, ".pi"),
      dev,
      ino,
      tail: ".pi",
    });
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

  // D-SI-02: two Pi processes can make one workflow folder at the same moment.
  test("resolves a folder that another process makes during the check", async (t) => {
    // arrange
    const root = await createRoot(t, "appeared");
    const dir = path.join(root, "saved");
    await mkdir(dir);
    const { dev, ino } = await stat(dir, { bigint: true });
    failFirstCalls(t, "realpath", "ENOENT", 1);

    // act
    const identity = await directoryIdentity(dir);

    // assert
    assert.deepStrictEqual(identity, { kind: "exists", real: dir, dev, ino });
  });

  test("ISO-03: cannot tell a folder that is there but does not resolve, even when it is resolved again", async (t) => {
    // arrange
    const root = await createRoot(t, "changing");
    const dir = path.join(root, "saved");
    await mkdir(dir);
    failFirstCalls(t, "realpath", "ENOENT", 2);

    // act
    const identity = await directoryIdentity(dir);

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "changed during the check" });
  });

  test("cannot tell a missing folder that cannot be looked up", async (t) => {
    // arrange
    const root = await createRoot(t, "lookup");
    failFirstCalls(t, "lstat", "EACCES", 1);

    // act
    const identity = await directoryIdentity(path.join(root, "saved"));

    // assert
    assert.deepStrictEqual(identity, { kind: "uncertain", reason: "EACCES" });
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

describe("directoryRelation", () => {
  type Identify = (dir: string) => Promise<DirectoryIdentity>;

  const dirs = { user: "/link/user", project: "/link/project" } as const;
  const labels = { user: "user folder", project: "project folder" } as const;
  const agent = { kind: "exists", real: "/home/u/.pi/agent", dev: 7n, ino: 11n } as const;
  const piFolder = { kind: "exists", real: "/home/u/.pi", dev: 7n, ino: 10n } as const;
  const missingPi = {
    kind: "missing",
    canonical: "/x/.pi",
    dev: 7n,
    ino: 20n,
    tail: ".pi",
  } as const;
  const missingAgent = {
    kind: "missing",
    canonical: "/home/u/.pi/agent",
    dev: piFolder.dev,
    ino: piFolder.ino,
    tail: "agent",
  } as const;
  const loop = { kind: "uncertain", reason: "ELOOP" } as const;

  for (const { pair, user, project, expectedRelation } of [
    {
      pair: "two spellings with one device and inode",
      user: agent,
      project: { ...agent, real: "/link/agent" },
      expectedRelation: { kind: "shared" },
    },
    {
      pair: "a folder and the folder inside it, ~/.pi and ~/.pi/agent (ISO-06)",
      user: agent,
      project: piFolder,
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "two folders with one inode on two devices",
      user: agent,
      project: { ...agent, dev: 8n },
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "two missing folders with one canonical path",
      user: missingPi,
      project: { ...missingPi },
      expectedRelation: { kind: "shared" },
    },
    {
      pair: "two missing folders whose one parent two mounts reach (ISO-02)",
      user: missingPi,
      project: { ...missingPi, canonical: "/mnt/x/.pi" },
      expectedRelation: { kind: "shared" },
    },
    {
      pair: "two missing folders of one name under two parents",
      user: missingPi,
      project: { ...missingPi, canonical: "/y/.pi", ino: 21n },
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "two missing folders of one name under parents with one inode on two devices",
      user: missingPi,
      project: { ...missingPi, canonical: "/y/.pi", dev: 8n },
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "one missing path whose parent is made between the two checks",
      user: { ...missingPi, canonical: "/x/.pi/workflows/saved", tail: ".pi/workflows/saved" },
      project: { ...missingPi, canonical: "/x/.pi/workflows/saved", ino: 22n, tail: "saved" },
      expectedRelation: { kind: "shared" },
    },
    {
      pair: "an existing folder and a missing folder inside it",
      user: piFolder,
      project: missingAgent,
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "two missing folders whose paths share a prefix, /x/.pi and /x/.pi-other",
      user: missingPi,
      project: { ...missingPi, canonical: "/x/.pi-other", tail: ".pi-other" },
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "an existing folder and a missing one",
      user: agent,
      project: missingPi,
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "a missing folder and an existing one",
      user: missingPi,
      project: agent,
      expectedRelation: { kind: "distinct" },
    },
    {
      pair: "one path, missing for the user and then made before the project's check",
      user: missingAgent,
      project: agent,
      expectedRelation: { kind: "shared" },
    },
    {
      pair: "one path, missing for the project and then made before the user's check",
      user: agent,
      project: missingAgent,
      expectedRelation: { kind: "shared" },
    },
    {
      pair: "a user folder that cannot be told",
      user: loop,
      project: agent,
      expectedRelation: { kind: "uncertain", reason: "user folder: ELOOP" },
    },
    {
      pair: "a project folder that cannot be told",
      user: missingPi,
      project: loop,
      expectedRelation: { kind: "uncertain", reason: "project folder: ELOOP" },
    },
  ] satisfies {
    pair: string;
    user: DirectoryIdentity;
    project: DirectoryIdentity;
    expectedRelation: DirectoryRelation;
  }[]) {
    test(`is ${expectedRelation.kind} for ${pair}`, async () => {
      // arrange
      const identify = mock<Identify>({ exactParams: true, name: "identify" });
      when(() => identify("/link/user")).thenResolve(user);
      when(() => identify("/link/project")).thenResolve(project);

      // act
      const relation = await directoryRelation(() => dirs, labels, identify);

      // assert
      assert.deepStrictEqual(relation, expectedRelation);
      verify(identify);
    });
  }

  test("is uncertain with the error's message when an identity check throws", async () => {
    // arrange
    const identify = mock<Identify>({ exactParams: true, name: "identify" });
    when(() => identify("/link/user")).thenReject(new Error("identity failed"));
    when(() => identify("/link/project")).thenResolve(agent);

    // act
    const relation = await directoryRelation(() => dirs, labels, identify);

    // assert
    assert.deepStrictEqual(relation, { kind: "uncertain", reason: "identity failed" });
    verify(identify);
  });

  test("is uncertain with the error's message when the folder paths cannot be worked out", async () => {
    // arrange
    const failingDirs = (): typeof dirs => {
      throw new Error("no home folder");
    };

    // act
    const relation = await directoryRelation(failingDirs, labels);

    // assert
    assert.deepStrictEqual(relation, { kind: "uncertain", reason: "no home folder" });
  });

  test("reads the folders themselves when no identity check is given", async (t) => {
    // arrange
    const root = await createRoot(t, "relation");
    await symlink(root, path.join(root, "alias"));

    // act
    const relation = await directoryRelation(
      () => ({ user: path.join(root, "saved"), project: path.join(root, "alias", "saved") }),
      labels,
    );

    // assert
    assert.deepStrictEqual(relation, { kind: "shared" });
  });
});
