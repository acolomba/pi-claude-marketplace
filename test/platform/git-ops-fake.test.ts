import assert from "node:assert/strict";
import { describe, test, type TestContext } from "node:test";

import { GitCommandError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";

import {
  GITLINK_OID,
  GIT_OPS_CASE_NAMES,
  MISSING_OID,
  gitOpsContractCases,
  registerGitOpsContract,
  type GitOpsContractParticipant,
  type GitOpsFactory,
} from "./git-ops-contract.ts";
import { createGitOpsFake, recordedCalls } from "./git-ops-fake.ts";

import type { GitAuthBundle } from "../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";

const REMOTE_URL = "https://git.example.invalid/owner/repo.git";
const INITIAL_OID = "1111111111111111111111111111111111111111";
const UPDATED_OID = "2222222222222222222222222222222222222222";
/** The commit a fake made with no `updatedOid` holds as its remote HEAD. */
const UPDATED_OID_OF_FAKE = "0000000000000000000000000000000000000002";
const README_BLOB_OID = "3333333333333333333333333333333333333333";
const SUBMODULE_DIR = "/memory/submodules";

function createFakeParticipant(): GitOpsContractParticipant {
  const git = createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [REMOTE_URL],
    initialOid: INITIAL_OID,
    updatedOid: UPDATED_OID,
    remoteHead: UPDATED_OID,
    worktreeDir: "/memory/worktree",
    listRemotesResult: { kind: "origin", url: REMOTE_URL },
    absentCommits: [MISSING_OID],
    indexEntries: {
      "/memory/clone": [{ mode: "100644", oid: README_BLOB_OID, path: "README.md" }],
      [SUBMODULE_DIR]: [
        { mode: "100644", oid: README_BLOB_OID, path: ".gitmodules" },
        { mode: "100644", oid: README_BLOB_OID, path: "README.md" },
        { mode: "160000", oid: GITLINK_OID, path: "libs/sub" },
        { mode: "120000", oid: README_BLOB_OID, path: "link" },
        { mode: "100644", oid: README_BLOB_OID, path: "plugin.json" },
      ],
    },
    gitlinkCommits: { [SUBMODULE_DIR]: { "libs/sub": GITLINK_OID } },
    submodulePaths: { [SUBMODULE_DIR]: ["libs/sub", "vendor/big", "libs/sub", ""] },
    grepAnswer: { [SUBMODULE_DIR]: true },
  });

  return {
    gitOps: git.gitOps,
    worktreeDir: "/memory/worktree",
    cloneDir: "/memory/clone",
    remoteUrl: REMOTE_URL,
    initialOid: INITIAL_OID,
    updatedOid: UPDATED_OID,
    readFile: (dir, filepath) => git.readFile(dir, filepath),
    copyGitDir: async () => {
      await Promise.resolve();
      return "/memory/copy";
    },
    unfetchedCommit: async () => {
      await Promise.resolve();
      return { dir: "/memory/worktree", sha: UPDATED_OID };
    },
    emptyGitmodules: async () => {
      await Promise.resolve();
      return "/memory/worktree";
    },
    submoduleRepository: async () => {
      await Promise.resolve();
      return SUBMODULE_DIR;
    },
  };
}

function createNoFetchCommitGitOpsFake(): GitOpsContractParticipant {
  const participant = createFakeParticipant();
  return {
    ...participant,
    gitOps: {
      ...participant.gitOps,
      async fetchCommit() {
        await Promise.resolve();
      },
    },
  };
}

describe("createGitOpsFake", () => {
  registerGitOpsContract(async () => {
    await Promise.resolve();
    return createFakeParticipant();
  });

  test("blocks a remote that was not explicitly allowed", async () => {
    // arrange
    const git = createGitOpsFake({ boundary: "memory" });

    // act
    const resolution = git.gitOps.resolveRemoteRef({
      url: "https://unplanned.example.invalid/repo.git",
    });

    // assert
    await assert.rejects(resolution, {
      name: "Error",
      message:
        "createGitOpsFake blocked unplanned remote https://unplanned.example.invalid/repo.git",
    });
  });

  test("rejects a checkout of a name the clone does not hold as a missing local ref", async () => {
    // arrange
    const git = createGitOpsFake({ boundary: "memory" });

    // act
    const checkout = git.gitOps.checkout({ dir: "/memory/worktree", ref: "nosuch" });

    // assert
    await assert.rejects(checkout, (error: unknown) => {
      assert.ok(error instanceof GitCommandError);
      assert.deepStrictEqual(
        { failure: error.failure, operation: error.operation, exitCode: error.exitCode },
        { failure: { kind: "local-ref-missing" }, operation: "checkout -f", exitCode: 128 },
      );
      return true;
    });
  });

  test("SG-TRN-02: rejects a fetch of a commit the remote does not hold as commit-missing", async () => {
    // arrange
    const git = createGitOpsFake({ boundary: "memory" });

    // act
    const fetching = git.gitOps.fetchCommit({ dir: "/memory/worktree", sha: MISSING_OID });

    // assert
    await assert.rejects(fetching, (error: unknown) => {
      assert.ok(error instanceof GitCommandError);
      assert.deepStrictEqual(
        { failure: error.failure, operation: error.operation },
        { failure: { kind: "commit-missing" }, operation: "fetch --depth" },
      );
      return true;
    });
  });

  test("records complete public operation calls", async () => {
    // arrange
    const git = createGitOpsFake({
      boundary: "memory",
      allowedRemoteUrls: [REMOTE_URL],
    });

    // act
    await git.gitOps.fetchCommit({ dir: "/memory/worktree", sha: UPDATED_OID_OF_FAKE });
    await git.gitOps.checkout({ dir: "/memory/copy", ref: "feature", fromCopiedGitDir: true });
    await git.gitOps.resolveRemoteRef({ url: REMOTE_URL, ref: "main" });

    // assert
    assert.deepStrictEqual(git.state.calls, {
      clone: [],
      fetchCommit: [{ dir: "/memory/worktree", sha: UPDATED_OID_OF_FAKE }],
      checkout: [{ dir: "/memory/copy", ref: "feature", fromCopiedGitDir: true }],
      checkoutPinnedCommit: [],
      updateSubmodules: [],
      listIndexEntries: [],
      readGitlinkCommit: [],
      readSubmodulePaths: [],
      grepCached: [],
      resolveRef: [],
      resolveRemoteRef: [{ url: REMOTE_URL, ref: "main" }],
    });
  });

  test("D-SG-36: fails a submodule fill on the lane the case names and records each fill", async () => {
    // arrange
    const auth = { host: "git.example.invalid" } satisfies GitAuthBundle;
    const refused = new GitCommandError(
      { kind: "protocol-refused" },
      { operation: "submodule update", exitCode: 1 },
    );
    const git = createGitOpsFake({
      boundary: "memory",
      updateSubmodulesErrors: { local: refused },
    });

    // act
    const local = git.gitOps.updateSubmodules({ dir: "/memory/copy", lane: "local" });
    await assert.rejects(local, (error: unknown) => error === refused);
    await git.gitOps.updateSubmodules({
      dir: "/memory/copy",
      lane: "network",
      select: ["plugins/a"],
      auth,
    });

    // assert
    assert.deepStrictEqual(git.state.calls.updateSubmodules, [
      { dir: "/memory/copy", lane: "local" },
      { dir: "/memory/copy", lane: "network", select: ["plugins/a"], auth },
    ]);
    const [, network] = git.state.calls.updateSubmodules;
    assert.strictEqual(network?.lane === "network" ? network.auth : undefined, auth);
  });

  test("D-SG-36: answers each directory's index entries and gitlink commits and records each read", async () => {
    // arrange
    const gitlink = { mode: "160000", oid: UPDATED_OID, path: "libs/sub" };
    const git = createGitOpsFake({
      boundary: "memory",
      indexEntries: { "/memory/clone": [gitlink] },
      gitlinkCommits: { "/memory/clone": { "libs/sub": UPDATED_OID } },
    });

    // act
    const entries = await git.gitOps.listIndexEntries({ dir: "/memory/clone" });
    const otherEntries = await git.gitOps.listIndexEntries({ dir: "/memory/other" });
    const commit = await git.gitOps.readGitlinkCommit({ dir: "/memory/clone", path: "libs/sub" });
    const otherCommit = await git.gitOps.readGitlinkCommit({
      dir: "/memory/other",
      path: "libs/sub",
    });

    // assert
    assert.deepStrictEqual(
      {
        entries,
        otherEntries,
        commit,
        otherCommit,
        listed: git.state.calls.listIndexEntries,
        read: git.state.calls.readGitlinkCommit,
      },
      {
        entries: [gitlink],
        otherEntries: [],
        commit: UPDATED_OID,
        otherCommit: undefined,
        listed: [{ dir: "/memory/clone" }, { dir: "/memory/other" }],
        read: [
          { dir: "/memory/clone", path: "libs/sub" },
          { dir: "/memory/other", path: "libs/sub" },
        ],
      },
    );
  });

  test("D-SG-39: answers each directory's submodule paths and grep answer and records each read", async () => {
    // arrange
    const git = createGitOpsFake({
      boundary: "memory",
      submodulePaths: { "/memory/clone": ["libs/sub", "libs/sub"] },
      grepAnswer: { "/memory/clone": true, "/memory/broken": undefined },
    });
    const search = { patterns: ["libs/sub"], files: ["plugin.json"] };

    // act
    const paths = await git.gitOps.readSubmodulePaths({ dir: "/memory/clone" });
    const otherPaths = await git.gitOps.readSubmodulePaths({ dir: "/memory/other" });
    const found = await git.gitOps.grepCached({ dir: "/memory/clone", ...search });
    const failed = await git.gitOps.grepCached({ dir: "/memory/broken", ...search });
    const missed = await git.gitOps.grepCached({ dir: "/memory/other", ...search });

    // assert
    assert.deepStrictEqual(
      {
        paths,
        otherPaths,
        found,
        failed,
        missed,
        read: git.state.calls.readSubmodulePaths,
        searched: git.state.calls.grepCached,
      },
      {
        paths: ["libs/sub", "libs/sub"],
        otherPaths: [],
        found: true,
        failed: undefined,
        missed: false,
        read: [{ dir: "/memory/clone" }, { dir: "/memory/other" }],
        searched: [
          { dir: "/memory/clone", ...search },
          { dir: "/memory/broken", ...search },
          { dir: "/memory/other", ...search },
        ],
      },
    );
  });

  test("D-SG-40: answers every pinned checkout with the configured answer and records it", async () => {
    // arrange
    const auth = { host: "git.example.invalid" } satisfies GitAuthBundle;
    const refusal = new GitCommandError(
      { kind: "failed" },
      { operation: "update-ref --no-deref", exitCode: 128 },
    );
    const git = createGitOpsFake({
      boundary: "memory",
      pinnedCheckoutAnswer: { kind: "head-refused", cause: refusal },
    });

    // act
    const pinned = await git.gitOps.checkoutPinnedCommit({
      dir: "/memory/clone",
      sha: UPDATED_OID_OF_FAKE,
      auth,
    });

    // assert
    assert.deepStrictEqual(
      { pinned, head: git.state.head, calls: git.state.calls.checkoutPinnedCommit },
      {
        pinned: { kind: "head-refused", cause: refusal },
        head: "0000000000000000000000000000000000000001",
        calls: [{ dir: "/memory/clone", sha: UPDATED_OID_OF_FAKE, auth }],
      },
    );
    assert.strictEqual(git.state.calls.checkoutPinnedCommit[0]?.auth, auth);
  });

  test("records the auth bundle of every remote operation", async () => {
    // arrange
    const auth = { host: "git.example.invalid" } satisfies GitAuthBundle;
    const git = createGitOpsFake({
      boundary: "memory",
      allowedRemoteUrls: [REMOTE_URL],
    });

    // act
    await git.gitOps.clone({ dir: "/memory/clone", url: REMOTE_URL, ref: "main", auth });
    await git.gitOps.fetchCommit({
      dir: "/memory/clone",
      sha: UPDATED_OID_OF_FAKE,
      ref: "main",
      auth,
    });
    await git.gitOps.checkout({
      dir: "/memory/clone",
      ref: UPDATED_OID_OF_FAKE,
      lazyFetch: true,
      auth,
    });
    const remoteOid = await git.gitOps.resolveRemoteRef({ url: REMOTE_URL, ref: "main", auth });

    // assert
    assert.strictEqual(remoteOid, UPDATED_OID_OF_FAKE);
    assert.deepStrictEqual(git.state.calls, {
      clone: [{ dir: "/memory/clone", url: REMOTE_URL, ref: "main", auth }],
      fetchCommit: [
        {
          dir: "/memory/clone",
          sha: UPDATED_OID_OF_FAKE,
          ref: "main",
          auth,
        },
      ],
      checkout: [{ dir: "/memory/clone", ref: UPDATED_OID_OF_FAKE, lazyFetch: true, auth }],
      checkoutPinnedCommit: [],
      updateSubmodules: [],
      listIndexEntries: [],
      readGitlinkCommit: [],
      readSubmodulePaths: [],
      grepCached: [],
      resolveRef: [],
      resolveRemoteRef: [{ url: REMOTE_URL, ref: "main", auth }],
    });
    assert.strictEqual(git.state.calls.clone[0]?.auth, auth);
    assert.strictEqual(git.state.calls.fetchCommit[0]?.auth, auth);
    assert.strictEqual(git.state.calls.checkout[0]?.auth, auth);
    assert.strictEqual(git.state.calls.resolveRemoteRef[0]?.auth, auth);
  });
});

describe("recordedCalls", () => {
  test("SG-TRN-01: reports nothing for a fake that recorded no call", () => {
    // arrange
    const git = createGitOpsFake({ boundary: "memory" });

    // act
    const recorded = recordedCalls(git.state.calls);

    // assert
    assert.deepStrictEqual(recorded, {});
  });

  test("SG-TRN-01: reports only the member a fake recorded a call for", async () => {
    // arrange
    const git = createGitOpsFake({ boundary: "memory", allowedRemoteUrls: [REMOTE_URL] });
    await git.gitOps.clone({ dir: "/memory/clone", url: REMOTE_URL, ref: "main" });

    // act
    const recorded = recordedCalls(git.state.calls);

    // assert
    assert.deepStrictEqual(recorded, {
      clone: [{ dir: "/memory/clone", url: REMOTE_URL, ref: "main" }],
    });
  });

  test("SG-TRN-01: reports each member a fake recorded a call for", async () => {
    // arrange
    const git = createGitOpsFake({ boundary: "memory", allowedRemoteUrls: [REMOTE_URL] });
    await git.gitOps.clone({ dir: "/memory/clone", url: REMOTE_URL, ref: "main" });
    await git.gitOps.resolveRef({ dir: "/memory/clone", ref: "HEAD" });

    // act
    const recorded = recordedCalls(git.state.calls);

    // assert
    assert.deepStrictEqual(recorded, {
      clone: [{ dir: "/memory/clone", url: REMOTE_URL, ref: "main" }],
      resolveRef: [{ dir: "/memory/clone", ref: "HEAD" }],
    });
  });
});

test("the no-fetch-commit fake fails only the fetch-commit invariant", async (t) => {
  // arrange
  const failures: string[] = [];
  const createBrokenGitOps: GitOpsFactory = async (_t: TestContext) => {
    await Promise.resolve();
    return createNoFetchCommitGitOpsFake();
  };

  // act
  for (const contractCase of gitOpsContractCases) {
    try {
      await contractCase.run(createBrokenGitOps, t);
    } catch (error) {
      if (!(error instanceof assert.AssertionError)) {
        throw error;
      }

      failures.push(contractCase.name);
    }
  }

  // assert
  assert.deepStrictEqual(
    gitOpsContractCases.map((contractCase) => contractCase.name),
    GIT_OPS_CASE_NAMES,
  );
  assert.deepStrictEqual(failures, ["fetches one commit the remote holds"]);
});
