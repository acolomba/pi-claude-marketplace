import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { cloneMarketplaceCheckout } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts";
import {
  GitCommandError,
  MarketplaceCommitRefusedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { SymlinkRefusedError } from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { createGitOpsFake, recordedCalls } from "../../platform/git-ops-fake.ts";
import { createGitTestDirectory } from "../../platform/git-test-repository.ts";

import type { GitAuthBundle } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type { PinnedCommitCheckout } from "../../../extensions/pi-claude-marketplace/platform/git.ts";

const HTTPS_URL = "https://git.example/acme/tools.git";
const HTTP_URL = "http://git.example/acme/tools.git";
const PINNED = "0123456789abcdef0123456789abcdef01234567";
const STAGING = "/memory/staging";

function gitFor(pinnedCheckoutAnswer?: PinnedCommitCheckout): ReturnType<typeof createGitOpsFake> {
  return createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [HTTPS_URL, HTTP_URL],
    remoteRefs: { pinned: PINNED },
    ...(pinnedCheckoutAnswer !== undefined && { pinnedCheckoutAnswer }),
  });
}

test("clones the default branch at depth 1 when the source names no ref", async () => {
  // arrange
  const git = gitFor();

  // act
  await cloneMarketplaceCheckout({ gitOps: git.gitOps, dir: STAGING, url: HTTPS_URL });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir: STAGING, url: HTTPS_URL }],
  });
});

test("clones a branch ref as one branch at depth 1 with the attempt's auth", async () => {
  // arrange
  const git = gitFor();
  const auth = { host: "git.example" } satisfies GitAuthBundle;

  // act
  await cloneMarketplaceCheckout({
    gitOps: git.gitOps,
    dir: STAGING,
    url: HTTPS_URL,
    ref: "stable",
    auth,
  });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir: STAGING, url: HTTPS_URL, ref: "stable", singleBranch: true, auth }],
  });
});

test("D-SG-40: clones a commit-id ref with its whole history and the blob filter over https, then checks the commit out", async () => {
  // arrange
  const git = gitFor();
  const auth = { host: "git.example" } satisfies GitAuthBundle;

  // act
  await cloneMarketplaceCheckout({
    gitOps: git.gitOps,
    dir: STAGING,
    url: HTTPS_URL,
    ref: PINNED,
    auth,
  });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir: STAGING, url: HTTPS_URL, commitPin: { blobFilter: true }, auth }],
    checkoutPinnedCommit: [{ dir: STAGING, sha: PINNED, auth }],
  });
  assert.deepStrictEqual(
    { head: git.state.head, branch: git.state.branch },
    {
      head: PINNED,
      branch: undefined,
    },
  );
});

test("D-SG-40: clones a commit-id ref with no blob filter over http", async () => {
  // arrange
  const git = gitFor();

  // act
  await cloneMarketplaceCheckout({ gitOps: git.gitOps, dir: STAGING, url: HTTP_URL, ref: PINNED });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir: STAGING, url: HTTP_URL, commitPin: { blobFilter: false } }],
    checkoutPinnedCommit: [{ dir: STAGING, sha: PINNED }],
  });
});

test("D-SG-40: refuses a commit no branch or tag holds as not-contained", async () => {
  // arrange
  const git = gitFor({ kind: "not-contained" });

  // act & assert
  await assert.rejects(
    () =>
      cloneMarketplaceCheckout({ gitOps: git.gitOps, dir: STAGING, url: HTTPS_URL, ref: PINNED }),
    (error: unknown) => {
      assert.ok(error instanceof MarketplaceCommitRefusedError);
      assert.deepStrictEqual(
        { refusal: error.refusal, sha: error.sha, cause: error.cause },
        { refusal: "not-contained", sha: PINNED, cause: undefined },
      );
      return true;
    },
  );
});

test("D-SG-40: refuses an id git would not point HEAD at as not-a-commit, with git's error as the cause", async () => {
  // arrange
  const gitError = new GitCommandError(
    { kind: "failed" },
    { operation: "update-ref --no-deref", exitCode: 128 },
  );
  const git = gitFor({ kind: "head-refused", cause: gitError });

  // act & assert
  await assert.rejects(
    () =>
      cloneMarketplaceCheckout({ gitOps: git.gitOps, dir: STAGING, url: HTTPS_URL, ref: PINNED }),
    (error: unknown) => {
      assert.ok(error instanceof MarketplaceCommitRefusedError);
      assert.deepStrictEqual(
        { refusal: error.refusal, sha: error.sha, cause: error.cause },
        { refusal: "not-a-commit", sha: PINNED, cause: gitError },
      );
      return true;
    },
  );
});

test("D-SG-40: refuses a HEAD that reads another value as not-a-commit, with no cause", async () => {
  // arrange
  const git = gitFor({ kind: "head-refused" });

  // act & assert
  await assert.rejects(
    () =>
      cloneMarketplaceCheckout({ gitOps: git.gitOps, dir: STAGING, url: HTTPS_URL, ref: PINNED }),
    (error: unknown) => {
      assert.ok(error instanceof MarketplaceCommitRefusedError);
      assert.deepStrictEqual(
        { refusal: error.refusal, sha: error.sha, cause: error.cause },
        { refusal: "not-a-commit", sha: PINNED, cause: undefined },
      );
      return true;
    },
  );
});

/** A staging directory holding a `.gitmodules` and a manifest that offers `./plugins/a`. */
async function stagingWithSubmodules(t: TestContext): Promise<string> {
  const dir = await createGitTestDirectory(t, { boundary: "local" });
  await writeFile(path.join(dir, ".gitmodules"), "");
  await mkdir(path.join(dir, ".claude-plugin"));
  await writeFile(
    path.join(dir, ".claude-plugin", "marketplace.json"),
    JSON.stringify({ plugins: [{ source: "./plugins/a" }] }),
  );
  return dir;
}

/** The fake git port whose clone `dir` records the submodules `plugins/a` and `vendor/big`. */
function submoduleGitFor(
  dir: string,
  pinnedCheckoutAnswer?: PinnedCommitCheckout,
): ReturnType<typeof createGitOpsFake> {
  return createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [HTTPS_URL],
    remoteRefs: { pinned: PINNED },
    submodulePaths: { [dir]: ["plugins/a", "vendor/big"] },
    indexEntries: {
      [dir]: ["plugins/a", "vendor/big"].map((entryPath) => ({
        mode: "160000",
        oid: PINNED,
        path: entryPath,
      })),
    },
    ...(pinnedCheckoutAnswer !== undefined && { pinnedCheckoutAnswer }),
  });
}

test("D-SG-39: fetches the plugin's submodule with the attempt's auth after the depth-1 clone", async (t) => {
  // arrange
  const dir = await stagingWithSubmodules(t);
  const git = submoduleGitFor(dir);
  const auth = { host: "git.example" } satisfies GitAuthBundle;

  // act
  await cloneMarketplaceCheckout({ gitOps: git.gitOps, dir, url: HTTPS_URL, auth });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir, url: HTTPS_URL, auth }],
    readSubmodulePaths: [{ dir }],
    listIndexEntries: [{ dir }],
    updateSubmodules: [{ dir, lane: "network", select: ["plugins/a"], auth }],
  });
});

test("D-SG-39, D-SG-40: fetches the plugin's submodule after the commit-pinned checkout", async (t) => {
  // arrange
  const dir = await stagingWithSubmodules(t);
  const git = submoduleGitFor(dir);

  // act
  await cloneMarketplaceCheckout({ gitOps: git.gitOps, dir, url: HTTPS_URL, ref: PINNED });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir, url: HTTPS_URL, commitPin: { blobFilter: true } }],
    checkoutPinnedCommit: [{ dir, sha: PINNED }],
    readSubmodulePaths: [{ dir }],
    listIndexEntries: [{ dir }],
    updateSubmodules: [{ dir, lane: "network", select: ["plugins/a"] }],
  });
});

test("D-SG-39, D-SG-40: a refused commit runs no submodule step", async (t) => {
  // arrange
  const dir = await stagingWithSubmodules(t);
  const git = submoduleGitFor(dir, { kind: "not-contained" });

  // act & assert
  await assert.rejects(
    cloneMarketplaceCheckout({ gitOps: git.gitOps, dir, url: HTTPS_URL, ref: PINNED }),
    MarketplaceCommitRefusedError,
  );
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    clone: [{ dir, url: HTTPS_URL, commitPin: { blobFilter: true } }],
    checkoutPinnedCommit: [{ dir, sha: PINNED }],
  });
});

for (const ref of ["main", PINNED]) {
  test(`passes the chosen sparse folders to the clone of ${ref}`, async () => {
    // arrange
    const git = gitFor();
    const source = { path: "catalog/tools.json", sparsePaths: ["catalog", "plugins"] };

    // act
    await cloneMarketplaceCheckout({
      gitOps: git.gitOps,
      dir: STAGING,
      url: HTTPS_URL,
      ref,
      source,
    });

    // assert
    assert.deepStrictEqual(git.state.calls.clone, [
      {
        dir: STAGING,
        url: HTTPS_URL,
        sparsePaths: ["catalog", "plugins"],
        ...(ref === PINNED
          ? { commitPin: { blobFilter: true } }
          : { ref: "main", singleBranch: true }),
      },
    ]);
  });
}

test("a custom catalog cannot follow a link outside the checkout", async (t) => {
  // arrange
  const git = gitFor();
  const dir = await createGitTestDirectory(t, { boundary: "local" });
  await symlink("..", path.join(dir, "catalog"), "dir");

  // act & assert
  await assert.rejects(
    cloneMarketplaceCheckout({
      gitOps: git.gitOps,
      dir,
      url: HTTPS_URL,
      source: { path: "catalog/tools.json" },
    }),
    SymlinkRefusedError,
  );
});
