import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { GitCommandError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";

import type { GitOps } from "../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";

export interface GitOpsContractParticipant {
  readonly gitOps: GitOps;
  readonly worktreeDir: string;
  readonly cloneDir: string;
  readonly remoteUrl: string;
  readonly initialOid: string;
  readonly updatedOid: string;
  readFile(dir: string, filepath: string): Promise<string | null>;
  /**
   * Returns a new directory that holds a copy of the worktree's `.git` and no
   * index or work-tree file, as the clone cache's copy step makes one.
   */
  copyGitDir(): Promise<string>;
  /**
   * Returns a clone whose `origin` holds the commit `sha` and which does not
   * hold it yet. The real participant's origin is a `file://` repository.
   */
  unfetchedCommit(): Promise<{ readonly dir: string; readonly sha: string }>;
  /**
   * D-SG-39: returns a repository whose HEAD commits a `.gitmodules` that
   * records no submodule. The real participant's file is empty.
   */
  emptyGitmodules(): Promise<string>;
  /**
   * D-SG-36, D-SG-39: returns a repository whose HEAD commits
   * {@link SUBMODULE_GITMODULES} and a `plugin.json` that names `./libs/sub`,
   * and whose index also holds the gitlink `libs/sub` at {@link GITLINK_OID}
   * and the link `link`.
   */
  submoduleRepository(): Promise<string>;
}

export type GitOpsFactory = (
  t: TestContext,
) => GitOpsContractParticipant | Promise<GitOpsContractParticipant>;

interface GitOpsContractCase {
  readonly name: string;
  readonly run: (createGitOps: GitOpsFactory, t: TestContext) => Promise<void>;
}

export const GIT_OPS_CASE_NAMES = [
  "clones the requested branch into the requested directory",
  "clones with no checkout and leaves the work tree empty",
  "fetches one commit the remote holds",
  "checks out the requested branch and worktree",
  "checks out a commit into a copied git directory",
  "rejects a checkout of a commit the clone does not hold",
  "checks out a pinned commit a branch holds",
  "answers not-contained for a commit no branch or tag holds",
  "lists the index entries of a clone",
  "lists a gitlink and a link with their modes",
  "answers undefined for a path HEAD does not hold",
  "reads the commit a gitlink records",
  "fills no submodule in a repository that has none",
  "reads no submodule path from a .gitmodules that records none",
  "reads each submodule path in file order, a repeat and an empty value included",
  "finds no match for a pattern the index lacks",
  "finds a pattern that a named file of the index holds",
  "resolves a local ref to its commit",
  "answers undefined for a missing local ref",
  "resolves the remote HEAD commit",
  "resolves a named remote branch",
  "resolves a remote annotated tag to its peeled commit",
  "answers undefined for an unadvertised remote ref",
  "reports the origin remote url",
] as const;

// Mutable aliasing is inapplicable because GitOps returns only void or immutable string primitives.
// Global ordering is caller-owned; the port exposes per-operation effects rather than a workflow API.
// Deletion is inapplicable because GitOps has no delete operation.
// Raw HTTP, auth, filesystem cleanup, and option forwarding are production-owner mechanics.

/** A commit id that neither participant's repositories hold; the fake names it absent. */
export const MISSING_OID = "0123456789abcdef0123456789abcdef01234567";

/** The commit that the gitlink `libs/sub` of the submodule repository records. */
export const GITLINK_OID = "4444444444444444444444444444444444444444";

/**
 * D-SG-39: the `.gitmodules` of the submodule repository. It records
 * `libs/sub` twice and one empty path, which git reads back as written.
 */
export const SUBMODULE_GITMODULES = [
  '[submodule "sub"]',
  "\tpath = libs/sub",
  '[submodule "big"]',
  "\tpath = vendor/big",
  '[submodule "again"]',
  "\tpath = libs/sub",
  '[submodule "empty"]',
  "\tpath =",
  "",
].join("\n");

function observeVoid(promise: Promise<void>): Promise<unknown> {
  return promise;
}

/**
 * D-SG-40: makes a commit-pinned clone of the participant's remote, asks for
 * the pinned checkout of `sha`, then reads the clone's HEAD and `README.md`.
 */
async function checkOutPinned(
  participant: GitOpsContractParticipant,
  sha: string,
): Promise<{ readonly pinned: unknown; readonly oid: unknown; readonly contents: unknown }> {
  const dir = participant.cloneDir;
  await participant.gitOps.clone({
    dir,
    url: participant.remoteUrl,
    commitPin: { blobFilter: false },
  });
  const pinned = await participant.gitOps.checkoutPinnedCommit({ dir, sha });
  const oid = await participant.gitOps.resolveRef({ dir, ref: "HEAD" });
  const contents = await participant.readFile(dir, "README.md");
  return { pinned, oid, contents };
}

/** Clones with `options`, then reads the clone's HEAD and its `README.md`. */
async function cloneAndRead(
  participant: GitOpsContractParticipant,
  options: Omit<Parameters<GitOps["clone"]>[0], "dir" | "url">,
): Promise<{ readonly cloning: unknown; readonly oid: unknown; readonly contents: unknown }> {
  const cloning = await observeVoid(
    participant.gitOps.clone({
      dir: participant.cloneDir,
      url: participant.remoteUrl,
      ...options,
    }),
  );
  const oid = await participant.gitOps.resolveRef({ dir: participant.cloneDir, ref: "HEAD" });
  const contents = await participant.readFile(participant.cloneDir, "README.md");
  return { cloning, oid, contents };
}

export const gitOpsContractCases = [
  {
    name: "clones the requested branch into the requested directory",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const cloned = await cloneAndRead(participant, { ref: "main", singleBranch: true });

      // assert
      assert.deepStrictEqual(cloned, {
        cloning: undefined,
        oid: participant.updatedOid,
        contents: "# updated\n",
      });
    },
  },
  {
    name: "clones with no checkout and leaves the work tree empty",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const cloned = await cloneAndRead(participant, { noCheckout: true });

      // assert
      assert.deepStrictEqual(cloned, {
        cloning: undefined,
        oid: participant.updatedOid,
        contents: null,
      });
    },
  },
  {
    name: "fetches one commit the remote holds",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const { dir, sha } = await participant.unfetchedCommit();

      // act
      const fetching = await observeVoid(participant.gitOps.fetchCommit({ dir, sha }));
      const oid = await participant.gitOps.resolveRef({ dir, ref: sha });

      // assert
      assert.strictEqual(fetching, undefined);
      assert.strictEqual(oid, sha);
    },
  },
  {
    name: "checks out the requested branch and worktree",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const checkout = await observeVoid(
        participant.gitOps.checkout({ dir: participant.worktreeDir, ref: "feature" }),
      );
      const oid = await participant.gitOps.resolveRef({
        dir: participant.worktreeDir,
        ref: "HEAD",
      });
      const contents = await participant.readFile(participant.worktreeDir, "README.md");

      // assert
      assert.strictEqual(checkout, undefined);
      assert.strictEqual(oid, participant.updatedOid);
      assert.strictEqual(contents, "# updated\n");
    },
  },
  {
    name: "checks out a commit into a copied git directory",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const copyDir = await participant.copyGitDir();

      // act
      const checkout = await observeVoid(
        participant.gitOps.checkout({
          dir: copyDir,
          ref: participant.updatedOid,
          fromCopiedGitDir: true,
        }),
      );
      const oid = await participant.gitOps.resolveRef({ dir: copyDir, ref: "HEAD" });
      const contents = await participant.readFile(copyDir, "README.md");

      // assert
      assert.strictEqual(checkout, undefined);
      assert.strictEqual(oid, participant.updatedOid);
      assert.strictEqual(contents, "# updated\n");
    },
  },
  {
    name: "rejects a checkout of a commit the clone does not hold",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const checkout = participant.gitOps.checkout({
        dir: participant.worktreeDir,
        ref: MISSING_OID,
      });

      // assert
      await assert.rejects(checkout, (error: unknown) => {
        assert.ok(error instanceof GitCommandError);
        assert.deepStrictEqual(
          { kind: error.kind, operation: error.operation },
          { kind: "commit-missing", operation: "checkout -f" },
        );
        return true;
      });
    },
  },
  {
    name: "checks out a pinned commit a branch holds",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const checkedOut = await checkOutPinned(participant, participant.updatedOid);

      // assert
      assert.deepStrictEqual(checkedOut, {
        pinned: { kind: "checked-out" },
        oid: participant.updatedOid,
        contents: "# updated\n",
      });
    },
  },
  {
    name: "answers not-contained for a commit no branch or tag holds",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const checkedOut = await checkOutPinned(participant, MISSING_OID);

      // assert
      assert.deepStrictEqual(checkedOut, {
        pinned: { kind: "not-contained" },
        oid: participant.updatedOid,
        contents: null,
      });
    },
  },
  {
    // D-SG-36: the mode and path of a regular file; its blob id is the
    // participant's own, so parity covers only these two fields.
    name: "lists the index entries of a clone",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      await participant.gitOps.clone({ dir: participant.cloneDir, url: participant.remoteUrl });

      // act
      const entries = await participant.gitOps.listIndexEntries({ dir: participant.cloneDir });

      // assert
      assert.deepStrictEqual(
        entries.map(({ mode, path }) => ({ mode, path })),
        [{ mode: "100644", path: "README.md" }],
      );
    },
  },
  {
    // D-SG-36, D-SG-39: a gitlink's id is the commit it records; a blob's id
    // is the participant's own, so parity covers its mode and path only.
    name: "lists a gitlink and a link with their modes",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const dir = await participant.submoduleRepository();

      // act
      const entries = await participant.gitOps.listIndexEntries({ dir });

      // assert
      assert.deepStrictEqual(
        {
          entries: entries.map(({ mode, path }) => ({ mode, path })),
          gitlink: entries.find(({ path }) => path === "libs/sub")?.oid,
        },
        {
          entries: [
            { mode: "100644", path: ".gitmodules" },
            { mode: "100644", path: "README.md" },
            { mode: "160000", path: "libs/sub" },
            { mode: "120000", path: "link" },
            { mode: "100644", path: "plugin.json" },
          ],
          gitlink: GITLINK_OID,
        },
      );
    },
  },
  {
    name: "answers undefined for a path HEAD does not hold",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const commit = await participant.gitOps.readGitlinkCommit({
        dir: participant.worktreeDir,
        path: "libs/missing",
      });

      // assert
      assert.strictEqual(commit, undefined);
    },
  },
  {
    name: "reads the commit a gitlink records",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const dir = await participant.submoduleRepository();

      // act
      const commit = await participant.gitOps.readGitlinkCommit({ dir, path: "libs/sub" });

      // assert
      assert.strictEqual(commit, GITLINK_OID);
    },
  },
  {
    name: "fills no submodule in a repository that has none",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const filling = await observeVoid(
        participant.gitOps.updateSubmodules({ dir: participant.worktreeDir, lane: "local" }),
      );

      // assert
      assert.strictEqual(filling, undefined);
    },
  },
  {
    // D-SG-39: `--get-regexp` exits 1 for a file with no `path` record.
    name: "reads no submodule path from a .gitmodules that records none",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const dir = await participant.emptyGitmodules();

      // act
      const paths = await participant.gitOps.readSubmodulePaths({ dir });

      // assert
      assert.deepStrictEqual(paths, []);
    },
  },
  {
    name: "reads each submodule path in file order, a repeat and an empty value included",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const dir = await participant.submoduleRepository();

      // act
      const paths = await participant.gitOps.readSubmodulePaths({ dir });

      // assert
      assert.deepStrictEqual(paths, ["libs/sub", "vendor/big", "libs/sub", ""]);
    },
  },
  {
    // D-SG-39: a clean `grep -q` exit 1.
    name: "finds no match for a pattern the index lacks",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const found = await participant.gitOps.grepCached({
        dir: participant.worktreeDir,
        patterns: ["libs/sub"],
        files: ["README.md"],
      });

      // assert
      assert.strictEqual(found, false);
    },
  },
  {
    name: "finds a pattern that a named file of the index holds",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);
      const dir = await participant.submoduleRepository();

      // act
      const found = await participant.gitOps.grepCached({
        dir,
        patterns: ["libs/sub"],
        files: ["plugin.json"],
      });

      // assert
      assert.strictEqual(found, true);
    },
  },
  {
    name: "resolves a local ref to its commit",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const oid = await participant.gitOps.resolveRef({
        dir: participant.worktreeDir,
        ref: "refs/heads/feature",
      });

      // assert
      assert.strictEqual(oid, participant.updatedOid);
    },
  },
  {
    name: "answers undefined for a missing local ref",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const oid = await participant.gitOps.resolveRef({
        dir: participant.worktreeDir,
        ref: "refs/heads/missing",
      });

      // assert
      assert.strictEqual(oid, undefined);
    },
  },
  {
    name: "resolves the remote HEAD commit",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const oid = await participant.gitOps.resolveRemoteRef({ url: participant.remoteUrl });

      // assert
      assert.strictEqual(oid, participant.updatedOid);
    },
  },
  {
    name: "resolves a named remote branch",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const oid = await participant.gitOps.resolveRemoteRef({
        url: participant.remoteUrl,
        ref: "main",
      });

      // assert
      assert.strictEqual(oid, participant.updatedOid);
    },
  },
  {
    name: "resolves a remote annotated tag to its peeled commit",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const oid = await participant.gitOps.resolveRemoteRef({
        url: participant.remoteUrl,
        ref: "v1.0.0",
      });

      // assert
      assert.strictEqual(oid, participant.updatedOid);
    },
  },
  {
    name: "answers undefined for an unadvertised remote ref",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const oid = await participant.gitOps.resolveRemoteRef({
        url: participant.remoteUrl,
        ref: "missing",
      });

      // assert
      assert.strictEqual(oid, undefined);
    },
  },
  {
    // D-3-03: only the origin arm is parity-tested here. The three failure
    // arms are filesystem mechanics of the real implementation, which this
    // contract's header already excludes from parity scope.
    name: "reports the origin remote url",
    run: async (createGitOps, t) => {
      // arrange
      const participant = await createGitOps(t);

      // act
      const remotes = await participant.gitOps.listRemotes({ dir: participant.worktreeDir });

      // assert
      assert.deepStrictEqual(remotes, { kind: "origin", url: participant.remoteUrl });
    },
  },
] satisfies readonly GitOpsContractCase[];

export function registerGitOpsContract(createGitOps: GitOpsFactory): void {
  for (const contractCase of gitOpsContractCases) {
    test(contractCase.name, async (t) => {
      // arrange
      const runCase = contractCase.run;

      // act
      const completed = runCase(createGitOps, t);

      // assert
      await completed;
    });
  }
}
