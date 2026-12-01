import assert from "node:assert/strict";
import { mkdir, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { checkSubmoduleCommits } from "../../extensions/pi-claude-marketplace/orchestrators/submodule-check.ts";
import {
  GitCommandError,
  SubmoduleCheckError,
  SubmoduleCommitMismatchError,
} from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { SymlinkRefusedError } from "../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import {
  createGitTestDirectory,
  createGitTestRepository,
  gitTestCheckout,
} from "../platform/git-test-repository.ts";
import {
  hermeticGitProcess,
  recordingGitProcess,
  systemGitOps,
} from "../platform/system-git-ops.ts";

import type { GitOps } from "../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";

/** Lets the fixture git clone local repositories as submodules. */
const FILE_ALLOWED = ["-c", "protocol.file.allow=always"];

/** A recursive clone whose submodule `libs/sub` has the nested submodule `deep`. */
interface SubmoduleClone {
  readonly dir: string;
  readonly subOid: string;
  readonly subFirstOid: string;
  readonly deepOid: string;
  readonly deepFirstOid: string;
}

/**
 * D-SG-36: builds `deep`, `sub` (which holds `deep` at `deep`), and a parent
 * that holds `sub` at `libs/sub`, all as local repositories, and returns a
 * recursive clone of the parent with every level checked out.
 */
async function twoLevelClone(t: TestContext): Promise<SubmoduleClone> {
  const deep = await createGitTestRepository(t, { boundary: "local" });
  const deepOid = await deep.commit([{ filepath: "deep.txt", contents: "deep\n" }], "deep");
  const sub = await createGitTestRepository(t, { boundary: "local" });
  await sub.run(...FILE_ALLOWED, "submodule", "add", "-q", deep.dir, "deep");
  const subOid = await sub.commitAll("attach deep");
  const parent = await createGitTestRepository(t, { boundary: "local" });
  await parent.run(...FILE_ALLOWED, "submodule", "add", "-q", sub.dir, "libs/sub");
  await parent.commitAll("attach sub");
  const root = await createGitTestDirectory(t, { boundary: "local" });
  const dir = path.join(root, "clone");
  await gitTestCheckout(root).run(
    ...FILE_ALLOWED,
    "clone",
    "-q",
    "--recurse-submodules",
    parent.dir,
    dir,
  );
  return {
    dir,
    subOid,
    subFirstOid: sub.initialOid,
    deepOid,
    deepFirstOid: deep.initialOid,
  };
}

/** The production git port on a hermetic system git, with each request recorded. */
async function recordedGitOps(t: TestContext): Promise<{
  readonly gitOps: GitOps;
  readonly requests: ReturnType<typeof recordingGitProcess>["requests"];
}> {
  const recording = recordingGitProcess(await hermeticGitProcess(t));
  return { gitOps: systemGitOps(recording.gitProcess), requests: recording.requests };
}

/** Each recorded request as its directory from `dir` and its command words. */
function commandsFrom(
  dir: string,
  requests: ReturnType<typeof recordingGitProcess>["requests"],
): string[] {
  return requests.map((request) =>
    [
      path.relative(dir, request.cwd ?? dir) || ".",
      request.subcommand,
      ...(request.options ?? []),
      ...(request.operands ?? []),
    ].join(" "),
  );
}

/** Asserts that `checking` rejects with a `SubmoduleCheckError` of these fields. */
async function rejectsAsCheckError(
  checking: Promise<void>,
  expected: { readonly detail: string; readonly path: string; readonly cause: unknown },
): Promise<void> {
  await assert.rejects(checking, (error: unknown) => {
    assert.ok(error instanceof SubmoduleCheckError);
    assert.deepStrictEqual(
      { detail: error.detail, path: error.path, cause: error.cause },
      expected,
    );
    return true;
  });
}

test("D-SG-36: a clone whose submodules are at their recorded commits passes, and each level is checked", async (t) => {
  // arrange
  const clone = await twoLevelClone(t);
  const { gitOps, requests } = await recordedGitOps(t);

  // act
  await checkSubmoduleCommits(gitOps, clone.dir);

  // assert
  assert.deepStrictEqual(commandsFrom(clone.dir, requests), [
    ". ls-files -s -z",
    ". rev-parse --verify --quiet HEAD:libs/sub",
    "libs/sub rev-parse --verify --quiet HEAD^{commit}",
    "libs/sub ls-files -s -z",
    "libs/sub rev-parse --verify --quiet HEAD:deep",
    "libs/sub/deep rev-parse --verify --quiet HEAD^{commit}",
    "libs/sub/deep ls-files -s -z",
  ]);
});

test("D-SG-36: a clone with no .git/modules runs no git", async (t) => {
  // arrange
  const clone = await twoLevelClone(t);
  const root = await createGitTestDirectory(t, { boundary: "local" });
  const plain = path.join(root, "plain");
  await gitTestCheckout(root).run(...FILE_ALLOWED, "clone", "-q", clone.dir, plain);
  const { gitOps, requests } = await recordedGitOps(t);

  // act
  await checkSubmoduleCommits(gitOps, plain);

  // assert
  assert.deepStrictEqual(requests, []);
});

for (const { label, plant, path: shown, actual, recorded } of [
  {
    label: "a submodule checked out at another commit",
    plant: (clone: SubmoduleClone) => path.join(clone.dir, "libs", "sub"),
    path: "libs/sub",
    actual: (clone: SubmoduleClone) => clone.subFirstOid,
    recorded: (clone: SubmoduleClone) => clone.subOid,
  },
  {
    label: "a nested submodule checked out at another commit",
    plant: (clone: SubmoduleClone) => path.join(clone.dir, "libs", "sub", "deep"),
    path: "libs/sub/deep",
    actual: (clone: SubmoduleClone) => clone.deepFirstOid,
    recorded: (clone: SubmoduleClone) => clone.deepOid,
  },
]) {
  test(`D-SG-36: refuses ${label} as a commit mismatch`, async (t) => {
    // arrange
    const clone = await twoLevelClone(t);
    await gitTestCheckout(plant(clone)).run("checkout", "-q", "--detach", "HEAD~1");
    const { gitOps } = await recordedGitOps(t);

    // act & assert
    await assert.rejects(checkSubmoduleCommits(gitOps, clone.dir), (error: unknown) => {
      assert.ok(error instanceof SubmoduleCommitMismatchError);
      assert.deepStrictEqual(
        { path: error.path, actual: error.actual, recorded: error.recorded },
        { path: shown, actual: actual(clone), recorded: recorded(clone) },
      );
      return true;
    });
  });
}

for (const { label, plant, detail, path: shown, line } of [
  {
    label: "a submodule whose parent directory is a symlink",
    plant: async (dir: string) => {
      await rename(path.join(dir, "libs"), path.join(dir, "libs-real"));
      await symlink("libs-real", path.join(dir, "libs"));
    },
    detail: "blocked",
    path: "libs/sub",
    line: "submodule libs/sub is, or is under, a symlink or a file",
  },
  {
    label: "a nested submodule path that is a file",
    plant: async (dir: string) => {
      await rm(path.join(dir, "libs", "sub", "deep"), { recursive: true, force: true });
      await writeFile(path.join(dir, "libs", "sub", "deep"), "a file\n");
    },
    detail: "blocked",
    path: "libs/sub/deep",
    line: "submodule libs/sub/deep is, or is under, a symlink or a file",
  },
  {
    label: "a submodule whose .git entry is gone while its files stay",
    plant: (dir: string) => rm(path.join(dir, "libs", "sub", ".git")),
    detail: "untracked",
    path: "libs/sub",
    line: "submodule libs/sub holds files but has no .git entry",
  },
]) {
  test(`D-SG-36: refuses ${label} and writes the detail to the debug log`, async (t) => {
    // arrange
    const clone = await twoLevelClone(t);
    await plant(clone.dir);
    const { gitOps } = await recordedGitOps(t);
    const logged = captureDebugLog(t);

    // act
    const checking = checkSubmoduleCommits(gitOps, clone.dir);

    // assert
    await rejectsAsCheckError(checking, { detail, path: shown, cause: undefined });
    assert.deepStrictEqual(logged, [`[git] could not check the submodules of a clone: ${line}`]);
  });
}

for (const { label, plant } of [
  {
    label: "an empty nested submodule directory",
    plant: async (dir: string) => {
      const deep = path.join(dir, "libs", "sub", "deep");
      await rm(deep, { recursive: true, force: true });
      await mkdir(deep);
    },
  },
  {
    label: "a missing nested submodule directory",
    plant: (dir: string) => rm(path.join(dir, "libs", "sub", "deep"), { recursive: true }),
  },
]) {
  test(`D-SG-36: skips ${label}`, async (t) => {
    // arrange
    const clone = await twoLevelClone(t);
    await plant(clone.dir);
    const { gitOps, requests } = await recordedGitOps(t);

    // act
    await checkSubmoduleCommits(gitOps, clone.dir);

    // assert
    assert.deepStrictEqual(commandsFrom(clone.dir, requests), [
      ". ls-files -s -z",
      ". rev-parse --verify --quiet HEAD:libs/sub",
      "libs/sub rev-parse --verify --quiet HEAD^{commit}",
      "libs/sub ls-files -s -z",
    ]);
  });
}

test("D-SG-36: refuses a submodule whose HEAD git cannot read, with git's failure as the cause", async (t) => {
  // arrange
  const clone = await twoLevelClone(t);
  await writeFile(path.join(clone.dir, "libs", "sub", ".git"), "gitdir: missing-store\n");
  const { gitOps } = await recordedGitOps(t);

  // act & assert
  await assert.rejects(checkSubmoduleCommits(gitOps, clone.dir), (error: unknown) => {
    assert.ok(error instanceof SubmoduleCheckError);
    assert.ok(error.cause instanceof GitCommandError);
    assert.deepStrictEqual(
      { detail: error.detail, path: error.path, operation: error.cause.operation },
      { detail: "unreadable", path: "libs/sub", operation: "rev-parse --verify" },
    );
    return true;
  });
});

const READ_FAILURE = new Error("read refused");

for (const { label, override, path: shown, cause, line } of [
  {
    label: "a clone whose submodule list cannot be read",
    override: (dir: string, ops: GitOps): Partial<GitOps> => ({
      listIndexEntries: (opts) =>
        opts.dir === dir ? Promise.reject(READ_FAILURE) : ops.listIndexEntries(opts),
    }),
    path: "",
    cause: READ_FAILURE,
    line: "the submodule list of the repository could not be read: read refused",
  },
  {
    label: "a submodule whose own submodule list cannot be read",
    override: (dir: string, ops: GitOps): Partial<GitOps> => ({
      listIndexEntries: (opts) =>
        opts.dir === dir ? ops.listIndexEntries(opts) : Promise.reject(READ_FAILURE),
    }),
    path: "libs/sub",
    cause: READ_FAILURE,
    line: "submodule libs/sub could not be read: read refused",
  },
  {
    label: "a submodule whose recorded commit cannot be read",
    override: (): Partial<GitOps> => ({
      readGitlinkCommit: () => Promise.reject(READ_FAILURE),
    }),
    path: "libs/sub",
    cause: READ_FAILURE,
    line: "submodule libs/sub could not be read: read refused",
  },
  {
    label: "a submodule whose parent records no commit for it",
    override: (): Partial<GitOps> => ({
      readGitlinkCommit: () => Promise.resolve(undefined),
    }),
    path: "libs/sub",
    cause: undefined,
    line: "submodule libs/sub could not be read: its parent repository records no commit for it",
  },
  {
    label: "a submodule with no checked-out commit",
    override: (dir: string, ops: GitOps): Partial<GitOps> => ({
      resolveRef: (opts) =>
        opts.dir === path.join(dir, "libs", "sub")
          ? Promise.resolve(undefined)
          : ops.resolveRef(opts),
    }),
    path: "libs/sub",
    cause: undefined,
    line: "submodule libs/sub could not be read: it has no checked-out commit",
  },
]) {
  test(`D-SG-36: refuses ${label} as unreadable and writes the detail to the debug log`, async (t) => {
    // arrange
    const clone = await twoLevelClone(t);
    const { gitOps: ops } = await recordedGitOps(t);
    const gitOps: GitOps = { ...ops, ...override(clone.dir, ops) };
    const logged = captureDebugLog(t);

    // act
    const checking = checkSubmoduleCommits(gitOps, clone.dir);

    // assert
    await rejectsAsCheckError(checking, { detail: "unreadable", path: shown, cause });
    assert.deepStrictEqual(logged, [`[git] could not check the submodules of a clone: ${line}`]);
  });
}

test("D-SG-36: refuses a gitlink whose path the filesystem cannot read, with that failure as the cause", async (t) => {
  // arrange
  const clone = await twoLevelClone(t);
  const { gitOps: ops } = await recordedGitOps(t);
  const longName = "n".repeat(300);
  const gitOps: GitOps = {
    ...ops,
    listIndexEntries: () =>
      Promise.resolve([{ mode: "160000", oid: clone.subOid, path: longName }]),
  };

  // act & assert
  await assert.rejects(checkSubmoduleCommits(gitOps, clone.dir), (error: unknown) => {
    assert.ok(error instanceof SubmoduleCheckError);
    assert.deepStrictEqual(
      {
        detail: error.detail,
        path: error.path,
        code: (error.cause as NodeJS.ErrnoException).code,
      },
      { detail: "unreadable", path: longName, code: "ENAMETOOLONG" },
    );
    return true;
  });
});

test("NFR-10: refuses a submodule whose path leaves the clone through a link made after the walk", async (t) => {
  // arrange
  const clone = await twoLevelClone(t);
  const { gitOps: ops } = await recordedGitOps(t);
  const gitOps: GitOps = {
    ...ops,
    async resolveRef(opts) {
      const head = await ops.resolveRef(opts);
      await rename(path.join(clone.dir, "libs"), path.join(clone.dir, "libs-real"));
      await symlink("libs-real", path.join(clone.dir, "libs"));
      return head;
    },
  };

  // act & assert
  await assert.rejects(checkSubmoduleCommits(gitOps, clone.dir), (error: unknown) => {
    assert.ok(error instanceof SubmoduleCheckError);
    assert.ok(error.cause instanceof SymlinkRefusedError);
    assert.deepStrictEqual(
      { detail: error.detail, path: error.path, link: error.cause.linkPath },
      { detail: "blocked", path: "libs/sub", link: path.join(clone.dir, "libs") },
    );
    return true;
  });
});

test("NFR-10: names a containment read that fails for another reason in the debug detail", async (t) => {
  // arrange
  const clone = await twoLevelClone(t);
  const { gitOps: ops } = await recordedGitOps(t);
  const gitOps: GitOps = {
    ...ops,
    async resolveRef(opts) {
      const head = await ops.resolveRef(opts);
      await rm(path.join(clone.dir, "libs"), { recursive: true, force: true });
      await writeFile(path.join(clone.dir, "libs"), "a file\n");
      return head;
    },
  };
  const logged = captureDebugLog(t);

  // act
  await assert.rejects(checkSubmoduleCommits(gitOps, clone.dir), (error: unknown) => {
    assert.ok(error instanceof SubmoduleCheckError);
    assert.deepStrictEqual(
      { detail: error.detail, path: error.path },
      { detail: "blocked", path: "libs/sub" },
    );
    return true;
  });

  // assert
  assert.deepStrictEqual(logged, [
    "[git] could not check the submodules of a clone: submodule libs/sub could not be checked for containment: ENOTDIR: not a directory, lstat 'sub'",
  ]);
});

test("D-SG-36: a clone whose .git/modules cannot be read for another reason is still checked", async (t) => {
  // arrange
  const root = await createGitTestDirectory(t, { boundary: "local" });
  const cloneRoot = path.join(root, "n".repeat(300));
  const listed: string[] = [];
  const { gitOps: ops } = await recordedGitOps(t);
  const gitOps: GitOps = {
    ...ops,
    listIndexEntries: (opts) => {
      listed.push(opts.dir);
      return Promise.resolve([]);
    },
  };

  // act
  await checkSubmoduleCommits(gitOps, cloneRoot);

  // assert
  assert.deepStrictEqual(listed, [cloneRoot]);
});

test("D-SG-36: entries that are not gitlinks are not checked", async (t) => {
  // arrange
  const root = await createGitTestDirectory(t, { boundary: "local" });
  await mkdir(path.join(root, ".git", "modules"), { recursive: true });
  const { gitOps: ops } = await recordedGitOps(t);
  const gitOps: GitOps = {
    ...ops,
    listIndexEntries: () =>
      Promise.resolve([
        { mode: "100644", oid: "a".repeat(40), path: "README.md" },
        { mode: "120000", oid: "b".repeat(40), path: "link" },
      ]),
    readGitlinkCommit: () => assert.fail("a file or a link records no submodule commit"),
  };

  // act
  await checkSubmoduleCommits(gitOps, root);

  // assert
  assert.deepStrictEqual(await readdir(root), [".git"]);
});
