import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  addressTransport,
  planMarketplaceClone,
} from "../../../extensions/pi-claude-marketplace/domain/github-transport.ts";
import {
  githubSource,
  parsePluginSource,
  type UrlSource,
} from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  DEFAULT_RENAME_OPS,
  installedRootsInside,
  KEEP_MARKETPLACE_ON_FAILURE_VARIABLE,
  keepMarketplaceOnFailure,
  MARKETPLACE_MANIFEST_MARKER,
  marketplaceRefreshPlans,
  ownershipMarkerPath,
  refreshCloneBySwap,
  type CloneSwapArgs,
  type RefreshPlans,
  type RenameOps,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  CleanupLeakError,
  GitCommandError,
  GitHubTransportsFailedError,
  InvalidGitHubBaseUrlError,
  MarketplaceCommitRefusedError,
  StoredCredentialRejectedError,
  type GitFailure,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createRemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createGitOpsFake, recordedCalls } from "../../platform/git-ops-fake.ts";

import type { TransportPlan } from "../../../extensions/pi-claude-marketplace/domain/github-transport.ts";
import type {
  GitAuthBundle,
  GitOps,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { RemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";

const REMOTE_URL = "https://git.example/acme/tools.git";
const COMMIT_A = "a".repeat(40);
const COMMIT_B = "b".repeat(40);
const MANIFEST_A = '{"name":"tools","revision":"a"}\n';
const MANIFEST_B = '{"name":"tools","revision":"b"}\n';
const MANIFEST_C = '{"name":"tools","revision":"c"}\n';
const OWNERSHIP_MARKER = '{\n  "generatedBy": "pi-claude-marketplace"\n}\n';

const AUTH: GitAuthBundle = { host: "git.example" };

interface Swap {
  readonly locations: ScopedLocations;
  readonly liveDir: string;
  readonly backupDir: string;
  readonly stagingDir: string;
  readonly stagingRoot: string;
}

async function swapRoot(t: TestContext): Promise<Swap> {
  const root = await mkdtemp(path.join(os.tmpdir(), "clone-swap-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const locations = locationsFor("project", path.join(root, "project"));
  return {
    locations,
    liveDir: await locations.sourceCloneDir("tools"),
    backupDir: await locations.sourceBackupDir("tools"),
    stagingDir: await locations.sourceSwapStagingDir("tools"),
    stagingRoot: path.join(locations.extensionRoot, "sources-staging"),
  };
}

/** A checkout tree whose manifest is `manifest`, as a clone writes it. */
async function writeCheckout(dir: string, manifest: string): Promise<void> {
  await mkdir(path.join(dir, ".claude-plugin"), { recursive: true });
  await mkdir(path.join(dir, ".git"), { recursive: true });
  await writeFile(path.join(dir, ".claude-plugin", "marketplace.json"), manifest);
  await writeFile(path.join(dir, ".git", "HEAD"), "ref: refs/heads/main\n");
}

/** The tree a clone of the remote writes, kept outside the extension root. */
async function remoteTree(t: TestContext, manifest: string): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "clone-swap-remote-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeCheckout(dir, manifest);
  return dir;
}

async function manifestOf(dir: string): Promise<string> {
  return readFile(path.join(dir, ".claude-plugin", "marketplace.json"), "utf8");
}

async function entriesOf(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).sort((left, right) => left.localeCompare(right));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw err;
  }
}

function gitAt(options: {
  readonly localHead: string;
  readonly remoteHead: string;
  readonly cloneFrom: string;
  readonly cloneError?: Error;
  readonly lsRemoteError?: Error;
}) {
  return createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [REMOTE_URL],
    initialOid: options.localHead,
    remoteHead: options.remoteHead,
    cloneFixture: { boundary: "local", sourceDir: options.cloneFrom },
    ...(options.cloneError === undefined ? {} : { cloneError: options.cloneError }),
    ...(options.lsRemoteError === undefined
      ? {}
      : { resolveRemoteRefError: options.lsRemoteError }),
  });
}

/** A clone shape that makes the depth-1 clone of the ref, or of the default branch. */
const plainCloneShape: CloneSwapArgs["cloneShape"] = ({ gitOps, dir, url, ref, auth }) =>
  gitOps.clone({
    dir,
    url,
    ...(ref !== undefined && { ref, singleBranch: true }),
    ...(auth !== undefined && { auth }),
  });

/**
 * OQ-4: the plans of a refresh that lists and clones `url` once, with no
 * note, over the transport git uses for it.
 */
function oneAttemptPlans(url: string): RefreshPlans {
  const plan = (): Promise<TransportPlan> =>
    Promise.resolve({
      first: { transport: addressTransport(url), url },
      after: () => Promise.resolve(undefined),
    });
  return { freshness: plan, reclone: plan, cloneShape: plainCloneShape };
}

/** D-SG-40: the refresh plans of the url marketplace at `REMOTE_URL`, whose checkout is `liveDir`. */
function remoteUrlRefreshPlans(liveDir: string, gitOps: GitOps): RefreshPlans {
  return marketplaceRefreshPlans(
    parsePluginSource(REMOTE_URL) as UrlSource,
    { probe: () => Promise.resolve("configured") },
    { liveDir, gitOps },
  );
}

function swapArgs(
  swap: Swap,
  gitOps: GitOps,
  overrides: Partial<
    Pick<
      CloneSwapArgs,
      | "ref"
      | "onReplaced"
      | "removalOps"
      | "renameOps"
      | "keepOnUnreachable"
      | "liveMarker"
      | "ownershipMarker"
      | "carryOver"
      | "freshness"
      | "reclone"
      | "cloneShape"
      | "checkStaging"
      | "notes"
      | "subject"
      | "surface"
    >
  > = {},
): CloneSwapArgs {
  return {
    liveDir: swap.liveDir,
    backupDir: swap.backupDir,
    stagingDir: swap.stagingDir,
    ...oneAttemptPlans(REMOTE_URL),
    surface: "marketplace",
    gitOps,
    auth: AUTH,
    liveMarker: MARKETPLACE_MANIFEST_MARKER,
    keepOnUnreachable: false,
    ownershipMarker: true,
    carryOver: [],
    removalOps: createRemovalOps(),
    renameOps: DEFAULT_RENAME_OPS,
    ...overrides,
  };
}

/** A rename that fails with `error` when it moves `from`, and renames otherwise. */
function renameFailingFrom(from: string, error: Error): RenameOps {
  return {
    rename: (source, target) =>
      source === from ? Promise.reject(error) : DEFAULT_RENAME_OPS.rename(source, target),
  };
}

function errnoError(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(`${code}: rename refused`), { code, syscall: "rename" });
}

test("D-SG-10: a stale checkout is cloned into staging and swapped in with the ownership marker", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  let replacedCount = 0;

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, {
      onReplaced: () => {
        replacedCount += 1;
      },
    }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.strictEqual(await readFile(ownershipMarkerPath(swap.liveDir), "utf8"), OWNERSHIP_MARKER);
  assert.strictEqual(replacedCount, 1);
  assert.deepStrictEqual(git.state.calls.resolveRef, [{ dir: swap.liveDir, ref: "HEAD" }]);
  assert.deepStrictEqual(git.state.calls.resolveRemoteRef, [{ url: REMOTE_URL, auth: AUTH }]);
  assert.deepStrictEqual(git.state.calls.clone, [
    { dir: swap.stagingDir, url: REMOTE_URL, auth: AUTH },
  ]);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("MA-12 / D-SG-10: a mirror swap writes no ownership marker into its new clone", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, {
      liveMarker: path.join(".git", "HEAD"),
      ownershipMarker: false,
    }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(await entriesOf(path.join(swap.liveDir, ".git")), ["HEAD"]);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-SG-10: a checkout at the remote's commit is current and nothing is cloned or written", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(git.state.calls.clone, []);
  assert.deepStrictEqual(await entriesOf(swap.locations.extensionRoot), ["sources"]);
});

test("D-SG-10: a branch ref asks the remote for that ref and clones that branch alone", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { ref: "main" }));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.deepStrictEqual(git.state.calls.resolveRemoteRef, [
    { url: REMOTE_URL, ref: "main", auth: AUTH },
  ]);
  assert.deepStrictEqual(
    git.state.calls.clone.map(({ ref, singleBranch }) => ({ ref, singleBranch })),
    [{ ref: "main", singleBranch: true }],
  );
});

for (const { title, ref, expectedKind, cloneCount } of [
  {
    title: "a full-SHA ref equal to HEAD is current",
    ref: COMMIT_A.toUpperCase(),
    expectedKind: "current",
    cloneCount: 0,
  },
  {
    title: "a full-SHA ref other than HEAD is stale",
    ref: COMMIT_B,
    expectedKind: "replaced",
    cloneCount: 1,
  },
] as const) {
  test(`D-SG-10: ${title} and asks the remote nothing`, async (t) => {
    // arrange
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const git = gitAt({
      localHead: COMMIT_A,
      remoteHead: COMMIT_B,
      cloneFrom: await remoteTree(t, MANIFEST_B),
    });

    // act
    const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { ref }));

    // assert
    assert.deepStrictEqual(swapped, { kind: expectedKind });
    assert.deepStrictEqual(git.state.calls.resolveRemoteRef, []);
    assert.strictEqual(git.state.calls.clone.length, cloneCount);
  });
}

test("D-SG-40: a stale checkout pinned to a commit is cloned again at that commit and asks the remote nothing", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, {
      ...remoteUrlRefreshPlans(swap.liveDir, git.gitOps),
      ref: COMMIT_B,
    }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.strictEqual(await readFile(ownershipMarkerPath(swap.liveDir), "utf8"), OWNERSHIP_MARKER);
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    resolveRef: [{ dir: swap.liveDir, ref: "HEAD" }],
    clone: [{ dir: swap.stagingDir, url: REMOTE_URL, commitPin: { blobFilter: true }, auth: AUTH }],
    checkoutPinnedCommit: [{ dir: swap.stagingDir, sha: COMMIT_B, auth: AUTH }],
  });
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-SG-40: a checkout at the commit it is pinned to is current, and nothing is cloned or asked", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, {
      ...remoteUrlRefreshPlans(swap.liveDir, git.gitOps),
      ref: COMMIT_A,
    }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(recordedCalls(git.state.calls), {
    resolveRef: [{ dir: swap.liveDir, ref: "HEAD" }],
  });
  assert.deepStrictEqual(await entriesOf(swap.locations.extensionRoot), ["sources"]);
});

test("D-SG-40, D-SG-10: a pinned re-clone whose commit no branch holds leaves the live checkout and removes its staging", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [REMOTE_URL],
    initialOid: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFixture: { boundary: "local", sourceDir: await remoteTree(t, MANIFEST_B) },
    pinnedCheckoutAnswer: { kind: "not-contained" },
  });

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(
      swapArgs(swap, git.gitOps, {
        ...remoteUrlRefreshPlans(swap.liveDir, git.gitOps),
        ref: COMMIT_B,
      }),
    ),
    (error: unknown) => {
      assert.ok(error instanceof MarketplaceCommitRefusedError);
      assert.strictEqual(error.refusal, "not-contained");
      assert.strictEqual(error.sha, COMMIT_B);
      return true;
    },
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-SG-10: an unreadable HEAD is stale and asks the remote nothing", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const gitOps: GitOps = {
    ...git.gitOps,
    resolveRef: () =>
      Promise.reject(new GitCommandError({ kind: "not-a-repository" }, { operation: "rev-parse" })),
  };

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(git.state.calls.resolveRemoteRef, []);
});

test("D-SG-10: a missing checkout is cloned again into its place", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(git.state.calls.resolveRef, []);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

test("D-SG-10: a failed clone leaves the live checkout untouched and removes its staging", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const cloneError = new GitCommandError(
    { kind: "network" },
    { operation: "clone --depth", exitCode: 128 },
  );
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    cloneError,
  });

  // act & assert
  await assert.rejects(refreshCloneBySwap(swapArgs(swap, git.gitOps)), (error: unknown) => {
    assert.strictEqual(error, cloneError);
    return true;
  });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

test("D-SG-36: a re-clone checks its staging clone once before the swap", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const checked: string[] = [];

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, {
      checkStaging: async ({ gitOps, dir }) => {
        assert.strictEqual(gitOps, git.gitOps);
        checked.push(await manifestOf(dir));
      },
    }),
  );

  // assert
  assert.deepStrictEqual(
    { swapped, checked, live: await manifestOf(swap.liveDir) },
    { swapped: { kind: "replaced" }, checked: [MANIFEST_B], live: MANIFEST_B },
  );
});

test("D-SG-36: a re-clone whose check refuses it after an unanswered freshness check throws the refusal and keeps the live checkout", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    lsRemoteError: lsRemoteFailure({ kind: "network" }),
  });
  const refusal = new Error("commit check refused");

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(swapArgs(swap, git.gitOps, { checkStaging: () => Promise.reject(refusal) })),
    (error: unknown) => error === refusal,
  );
  assert.deepStrictEqual(
    {
      clones: git.state.calls.clone.length,
      live: await manifestOf(swap.liveDir),
      staging: await entriesOf(swap.stagingRoot),
    },
    { clones: 1, live: MANIFEST_A, staging: [] },
  );
});

test("MA-9: a failed clone whose staging cannot be removed appends the leak", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const cloneError = new GitCommandError(
    { kind: "network" },
    { operation: "clone --depth", exitCode: 128 },
  );
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    cloneError,
  });
  const removalOps: RemovalOps = { rm: () => Promise.reject(errnoError("EIO")) };

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(swapArgs(swap, git.gitOps, { removalOps })),
    (error: unknown) => {
      assert.ok(error instanceof CleanupLeakError);
      assert.strictEqual(error.cause, cloneError);
      assert.match(error.message, /failed to clean up marketplace clone staging at /u);
      return true;
    },
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
});

for (const code of ["EBUSY", "EPERM", "EACCES"]) {
  test(`D-SG-10: a checkout that cannot be moved aside with ${code} is kept and the staging removed`, async (t) => {
    // arrange
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const git = gitAt({
      localHead: COMMIT_A,
      remoteHead: COMMIT_B,
      cloneFrom: await remoteTree(t, MANIFEST_B),
    });
    const renameError = errnoError(code);
    let replacedCount = 0;

    // act
    const swapped = await refreshCloneBySwap(
      swapArgs(swap, git.gitOps, {
        renameOps: renameFailingFrom(swap.liveDir, renameError),
        onReplaced: () => {
          replacedCount += 1;
        },
      }),
    );

    // assert
    assert.deepStrictEqual(swapped, { kind: "kept-in-use", cause: renameError });
    assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
    assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
    assert.strictEqual(replacedCount, 0);
  });
}

test("D-SG-10: a move-aside that fails other than by use is thrown and the staging removed", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const renameError = errnoError("ENOSPC");

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(
      swapArgs(swap, git.gitOps, { renameOps: renameFailingFrom(swap.liveDir, renameError) }),
    ),
    (error: unknown) => {
      assert.strictEqual(error, renameError);
      return true;
    },
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

test("D-SG-10: a failed move-in renames the backup back, so the old checkout stays live", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const renameError = errnoError("EXDEV");
  const renameOps: RenameOps = {
    rename: (source, target) =>
      target === swap.liveDir && source !== swap.backupDir
        ? Promise.reject(renameError)
        : DEFAULT_RENAME_OPS.rename(source, target),
  };
  let replacedCount = 0;

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(
      swapArgs(swap, git.gitOps, {
        renameOps,
        onReplaced: () => {
          replacedCount += 1;
        },
      }),
    ),
    (error: unknown) => {
      assert.strictEqual(error, renameError);
      return true;
    },
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
  assert.strictEqual(replacedCount, 0);
});

test("MA-9: a failed move-in whose backup cannot be renamed back reports both leaks", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const renameError = errnoError("EXDEV");
  const renameOps: RenameOps = {
    rename: (source, target) =>
      target === swap.liveDir
        ? Promise.reject(renameError)
        : DEFAULT_RENAME_OPS.rename(source, target),
  };
  const removalOps: RemovalOps = { rm: () => Promise.reject(errnoError("EIO")) };

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(swapArgs(swap, git.gitOps, { renameOps, removalOps })),
    (error: unknown) => {
      assert.ok(error instanceof CleanupLeakError);
      assert.strictEqual(error.cause, renameError);
      assert.match(
        error.message,
        /failed to restore marketplace checkout .+; failed to clean up marketplace clone staging at /u,
      );
      return true;
    },
  );
  assert.strictEqual(await manifestOf(swap.backupDir), MANIFEST_A);
});

test("D-SG-10: a missing checkout whose clone cannot move in is thrown with no backup to restore", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const renameError = errnoError("EXDEV");

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(
      swapArgs(swap, git.gitOps, {
        renameOps: { rename: () => Promise.reject(renameError) },
      }),
    ),
    (error: unknown) => {
      assert.strictEqual(error, renameError);
      return true;
    },
  );
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.liveDir)), []);
});

test("D-SG-10: a backup that cannot be deleted after the swap still reports the replacement", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const removalOps: RemovalOps = {
    rm: (target, options) =>
      target === swap.backupDir
        ? Promise.reject(errnoError("EIO"))
        : createRemovalOps().rm(target, options),
  };

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { removalOps }));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.strictEqual(await manifestOf(swap.backupDir), MANIFEST_A);
});

function lsRemoteFailure(failure: GitFailure): GitCommandError {
  return new GitCommandError(failure, { operation: "ls-remote", exitCode: 128 });
}

test("D-SG-10 / NFR-3: a backup beside no checkout is renamed back before the freshness check", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.backupDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
  assert.deepStrictEqual(git.state.calls.clone, []);
});

test("D-SG-10 / NFR-3: a checkout without its manifest beside a backup is removed and the backup restored", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.backupDir, MANIFEST_A);
  await mkdir(path.join(swap.liveDir, ".git"), { recursive: true });
  await writeFile(path.join(swap.liveDir, "half-moved.txt"), "partial\n");
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.deepStrictEqual(await entriesOf(swap.liveDir), [".claude-plugin", ".git"]);
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-SG-10 / NFR-3: a backup beside a valid checkout is removed and the checkout kept", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_B);
  await writeCheckout(swap.backupDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_B,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-SG-10 / NFR-3: a refresh removes the staging directory an interrupted refresh left, and leaves other staging alone", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  await writeCheckout(swap.stagingDir, MANIFEST_C);
  await writeFile(path.join(swap.stagingDir, "half-written"), "left by a killed clone\n");
  const otherRun = path.join(swap.stagingRoot, "123e4567-e89b-12d3-a456-426614174000");
  await writeCheckout(otherRun, MANIFEST_C);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), [path.basename(otherRun)]);
});

test("D-SG-10 / NFR-3: a current checkout still loses the staging directory an interrupted refresh left", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  await writeCheckout(swap.stagingDir, MANIFEST_C);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

for (const value of [undefined, "", "   ", "0", "false", "no", "off", "2"]) {
  test(`D-SG-15: ${JSON.stringify(value)} reads false`, () => {
    // arrange
    const env = value === undefined ? {} : { [KEEP_MARKETPLACE_ON_FAILURE_VARIABLE]: value };

    // act
    const keep = keepMarketplaceOnFailure(env);

    // assert
    assert.strictEqual(keep, false);
  });
}

for (const value of ["1", " TRUE ", "yes", "On"]) {
  test(`D-SG-15: ${JSON.stringify(value)} reads true`, () => {
    // arrange
    const env = { [KEEP_MARKETPLACE_ON_FAILURE_VARIABLE]: value };

    // act
    const keep = keepMarketplaceOnFailure(env);

    // assert
    assert.strictEqual(keep, true);
  });
}

test("D-SG-15: the keep variable is read from the process environment by default", (t) => {
  // arrange
  const hadValue = Object.hasOwn(process.env, KEEP_MARKETPLACE_ON_FAILURE_VARIABLE);
  const previous = process.env[KEEP_MARKETPLACE_ON_FAILURE_VARIABLE];
  t.after(() => {
    if (hadValue) {
      process.env[KEEP_MARKETPLACE_ON_FAILURE_VARIABLE] = previous;
    } else {
      Reflect.deleteProperty(process.env, KEEP_MARKETPLACE_ON_FAILURE_VARIABLE);
    }
  });
  process.env[KEEP_MARKETPLACE_ON_FAILURE_VARIABLE] = "yes";

  // act
  const keep = keepMarketplaceOnFailure();

  // assert
  assert.strictEqual(keep, true);
});

for (const failure of [
  { kind: "network" },
  { kind: "timeout", timeoutMs: 120_000 },
  { kind: "https-auth", detail: "no-credential" },
  { kind: "repository-not-found" },
] as const satisfies readonly GitFailure[]) {
  test(`D-SG-15: an ls-remote failing as ${failure.kind} keeps a valid checkout and clones nothing`, async (t) => {
    // arrange
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const lsRemoteError = lsRemoteFailure(failure);
    const git = gitAt({
      localHead: COMMIT_A,
      remoteHead: COMMIT_B,
      cloneFrom: await remoteTree(t, MANIFEST_B),
      lsRemoteError,
    });

    // act
    const swapped = await refreshCloneBySwap(
      swapArgs(swap, git.gitOps, { keepOnUnreachable: true }),
    );

    // assert
    assert.deepStrictEqual(swapped, { kind: "kept-stale", cause: lsRemoteError });
    assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
    assert.deepStrictEqual(git.state.calls.clone, []);
  });
}

for (const failure of [
  { kind: "git-missing", detail: "not-found" },
  { kind: "refused-input" },
  { kind: "aborted" },
] as const satisfies readonly GitFailure[]) {
  test(`D-SG-15: an ls-remote failing as ${failure.kind} is thrown and nothing is kept or cloned`, async (t) => {
    // arrange
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const lsRemoteError = lsRemoteFailure(failure);
    const git = gitAt({
      localHead: COMMIT_A,
      remoteHead: COMMIT_B,
      cloneFrom: await remoteTree(t, MANIFEST_B),
      lsRemoteError,
    });

    // act & assert
    await assert.rejects(
      refreshCloneBySwap(swapArgs(swap, git.gitOps, { keepOnUnreachable: true })),
      (error: unknown) => {
        assert.strictEqual(error, lsRemoteError);
        return true;
      },
    );
    assert.deepStrictEqual(git.state.calls.clone, []);
  });
}

test("D-SG-15: an ls-remote whose stored credential the host refused keeps a valid checkout", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const lsRemoteError = new StoredCredentialRejectedError(
    "git.example",
    lsRemoteFailure({ kind: "https-auth", detail: "rejected" }),
  );
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    lsRemoteError,
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { keepOnUnreachable: true }));

  // assert
  assert.deepStrictEqual(swapped, { kind: "kept-stale", cause: lsRemoteError });
  assert.deepStrictEqual(git.state.calls.clone, []);
});

test("GHB-03: an invalid GitHub base from the ls-remote is thrown, not kept", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const lsRemoteError = new InvalidGitHubBaseUrlError(
    "PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL",
    "scheme",
  );
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    lsRemoteError,
  });

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(swapArgs(swap, git.gitOps, { keepOnUnreachable: true })),
    (error: unknown) => {
      assert.strictEqual(error, lsRemoteError);
      return true;
    },
  );
  assert.deepStrictEqual(git.state.calls.clone, []);
});

for (const { title, keepOnUnreachable, liveMarker } of [
  {
    title: "without the keep variable",
    keepOnUnreachable: false,
    liveMarker: path.join(".claude-plugin", "marketplace.json"),
  },
  {
    title: "with the keep variable but no manifest in the checkout",
    keepOnUnreachable: true,
    liveMarker: path.join(".claude-plugin", "absent.json"),
  },
]) {
  test(`D-SG-15: an unreachable remote ${title} is cloned again and the check's failure thrown`, async (t) => {
    // arrange
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const lsRemoteError = lsRemoteFailure({ kind: "network" });
    const cloneError = new GitCommandError(
      { kind: "network" },
      { operation: "clone --depth", exitCode: 128 },
    );
    const git = gitAt({
      localHead: COMMIT_A,
      remoteHead: COMMIT_B,
      cloneFrom: await remoteTree(t, MANIFEST_B),
      lsRemoteError,
      cloneError,
    });

    // act & assert
    await assert.rejects(
      refreshCloneBySwap(swapArgs(swap, git.gitOps, { keepOnUnreachable, liveMarker })),
      (error: unknown) => {
        assert.strictEqual(error, lsRemoteError);
        return true;
      },
    );
    assert.strictEqual(git.state.calls.clone.length, 1);
    assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  });
}

for (const { title, remoteHead, ref, expectedKind } of [
  {
    title: "a stale checkout is cloned again",
    remoteHead: COMMIT_B,
    ref: undefined,
    expectedKind: "replaced",
  },
  {
    title: "a current checkout is current",
    remoteHead: COMMIT_A,
    ref: undefined,
    expectedKind: "current",
  },
  {
    title: "a full-SHA ref other than HEAD is cloned again",
    remoteHead: COMMIT_A,
    ref: COMMIT_B,
    expectedKind: "replaced",
  },
] as const) {
  test(`D-SG-15: with the keep variable, ${title}`, async (t) => {
    // arrange
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const git = gitAt({
      localHead: COMMIT_A,
      remoteHead,
      cloneFrom: await remoteTree(t, MANIFEST_B),
    });

    // act
    const swapped = await refreshCloneBySwap(
      swapArgs(swap, git.gitOps, {
        keepOnUnreachable: true,
        ...(ref === undefined ? {} : { ref }),
      }),
    );

    // assert
    assert.deepStrictEqual(swapped, { kind: expectedKind });
  });
}

/** An installed plugin's packages, as its package manager left them. */
async function writePackages(pluginRoot: string, marker: string): Promise<void> {
  await mkdir(path.join(pluginRoot, "node_modules", "dep"), { recursive: true });
  await writeFile(path.join(pluginRoot, "node_modules", "dep", "index.js"), marker);
}

async function packagesOf(pluginRoot: string): Promise<string> {
  return readFile(path.join(pluginRoot, "node_modules", "dep", "index.js"), "utf8");
}

/** A remote tree that holds the plugin roots `roots`, with no packages. */
async function remoteTreeWithPlugins(t: TestContext, roots: readonly string[]): Promise<string> {
  const dir = await remoteTree(t, MANIFEST_B);
  for (const pluginRoot of roots) {
    await mkdir(path.join(dir, pluginRoot), { recursive: true });
  }

  return dir;
}

test("D-PL9-10: an installed plugin's packages move from the old checkout into the new one", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  await writePackages(path.join(swap.liveDir, "plugins", "pkp"), "old packages\n");
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTreeWithPlugins(t, [path.join("plugins", "pkp")]),
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { carryOver: [path.join("plugins", "pkp")] }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.strictEqual(await packagesOf(path.join(swap.liveDir, "plugins", "pkp")), "old packages\n");
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-PL9-10: packages of a plugin root the new checkout lacks are not carried", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  await writePackages(path.join(swap.liveDir, "plugins", "gone"), "old packages\n");
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTreeWithPlugins(t, []),
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { carryOver: [path.join("plugins", "gone")] }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.deepStrictEqual(await entriesOf(path.join(swap.liveDir, "plugins")), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("D-PL9-10: a plugin root whose new checkout already has packages keeps its own", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  const pluginRoot = path.join("plugins", "pkp");
  await writeCheckout(swap.liveDir, MANIFEST_A);
  await writePackages(path.join(swap.liveDir, pluginRoot), "old packages\n");
  const remote = await remoteTreeWithPlugins(t, [pluginRoot]);
  await writePackages(path.join(remote, pluginRoot), "committed packages\n");
  const git = gitAt({ localHead: COMMIT_A, remoteHead: COMMIT_B, cloneFrom: remote });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { carryOver: [pluginRoot] }));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await packagesOf(path.join(swap.liveDir, pluginRoot)), "committed packages\n");
});

test("D-PL9-10: a plugin root with no packages in the old checkout carries nothing", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  const pluginRoot = path.join("plugins", "pkp");
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTreeWithPlugins(t, [pluginRoot]),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { carryOver: [pluginRoot] }));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.deepStrictEqual(await entriesOf(path.join(swap.liveDir, pluginRoot)), []);
});

test("D-PL9-10: a packages move that fails still reports the replacement", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  const pluginRoot = path.join("plugins", "pkp");
  await writeCheckout(swap.liveDir, MANIFEST_A);
  await writePackages(path.join(swap.liveDir, pluginRoot), "old packages\n");
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTreeWithPlugins(t, [pluginRoot]),
  });
  const packagesFrom = path.join(swap.backupDir, pluginRoot, "node_modules");

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, {
      carryOver: [pluginRoot],
      renameOps: renameFailingFrom(packagesFrom, errnoError("EXDEV")),
    }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(await entriesOf(path.join(swap.liveDir, pluginRoot)), []);
  assert.deepStrictEqual(await entriesOf(path.dirname(swap.backupDir)), []);
});

test("NFR-10: a plugin root outside the checkout carries nothing", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const outside = path.join(swap.locations.extensionRoot, "outside");
  await writePackages(outside, "outside packages\n");
  const git = gitAt({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTreeWithPlugins(t, []),
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { carryOver: [path.join("..", "..", "outside")] }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await packagesOf(outside), "outside packages\n");
  assert.deepStrictEqual(await entriesOf(swap.liveDir), [".claude-plugin", ".git"]);
});

/** A record of the scope whose plugin root is `resolvedSource`. */
function marketplacesWithRoots(
  ...resolvedSources: readonly string[]
): Parameters<typeof installedRootsInside>[1] {
  return {
    tools: {
      source: { source: "url", url: REMOTE_URL },
      plugins: Object.fromEntries(
        resolvedSources.map((resolvedSource, index) => [`p${String(index)}`, { resolvedSource }]),
      ),
    },
  } as unknown as Parameters<typeof installedRootsInside>[1];
}

test("D-PL9-10 / NFR-10: the installed roots inside a checkout are its records' roots relative to it", () => {
  // arrange
  const liveDir = path.join(os.tmpdir(), "scope", "sources", "tools");
  const marketplaces = marketplacesWithRoots(
    path.join(liveDir, "plugins", "pkp"),
    liveDir,
    path.dirname(liveDir),
    path.join(path.dirname(liveDir), "other", "plugin"),
  );

  // act
  const roots = installedRootsInside(liveDir, marketplaces);

  // assert
  assert.deepStrictEqual(roots, [path.join("plugins", "pkp"), ""]);
});

const SSH_URL = "git@github.com:acme/tools.git";
const HTTPS_URL = "https://github.com/acme/tools.git";

/**
 * The plans of an `owner/repo` source whose probe found the user's ssh
 * authenticated: SSH first, HTTPS after. `made` counts the plans the swap made.
 */
function sshFirstPlans(): { readonly plans: RefreshPlans; readonly made: () => number } {
  let made = 0;
  const plan: RefreshPlans["freshness"] = () => {
    made += 1;
    return planMarketplaceClone({
      source: githubSource("acme/tools"),
      probe: () => Promise.resolve("configured"),
    });
  };

  return {
    plans: { freshness: plan, reclone: plan, cloneShape: plainCloneShape },
    made: () => made,
  };
}

/** An ssh failure of the git host, as GitHub refuses a key it does not know. */
function sshFailure(operation: string): GitCommandError {
  return new GitCommandError(
    { kind: "ssh-auth", detail: "publickey" },
    { operation, exitCode: 128 },
  );
}

/**
 * A git port over both GitHub URLs whose `ls-remote` and clone of each URL in
 * `failing` reject with an ssh failure. A failing clone first leaves a file in
 * its target, as a killed clone can. `log` holds every request in order.
 */
function gitOverBoth(options: {
  readonly localHead: string;
  readonly remoteHead: string;
  readonly cloneFrom: string;
  readonly failing?: { readonly lsRemote?: readonly string[]; readonly clone?: readonly string[] };
}) {
  const git = createGitOpsFake({
    boundary: "memory",
    allowedRemoteUrls: [SSH_URL, HTTPS_URL],
    initialOid: options.localHead,
    remoteHead: options.remoteHead,
    cloneFixture: { boundary: "local", sourceDir: options.cloneFrom },
  });
  const log: { readonly request: string; readonly url: string; readonly auth: boolean }[] = [];
  const gitOps: GitOps = {
    ...git.gitOps,
    async resolveRemoteRef(lsRemoteOptions) {
      const { url } = lsRemoteOptions;
      log.push({ request: "ls-remote", url, auth: lsRemoteOptions.auth !== undefined });
      if (options.failing?.lsRemote?.includes(url) === true) {
        throw sshFailure("ls-remote");
      }

      return git.gitOps.resolveRemoteRef(lsRemoteOptions);
    },
    async clone(cloneOptions) {
      const { url } = cloneOptions;
      log.push({ request: "clone", url, auth: cloneOptions.auth !== undefined });
      if (options.failing?.clone?.includes(url) === true) {
        await mkdir(cloneOptions.dir, { recursive: true });
        await writeFile(path.join(cloneOptions.dir, "half-cloned"), "left by a failed clone\n");
        throw sshFailure("clone --depth");
      }

      await git.gitOps.clone(cloneOptions);
    },
  };
  return { gitOps, log };
}

test("SG-SSH-02: a freshness check over ssh that answers asks nothing over https", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans, made } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, plans));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.deepStrictEqual(git.log, [{ request: "ls-remote", url: SSH_URL, auth: false }]);
  assert.strictEqual(made(), 1);
});

test("SG-SSH-02, OQ-4: a freshness check whose ssh attempt fails asks again over https with the auth bundle", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    failing: { lsRemote: [SSH_URL] },
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, plans));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.deepStrictEqual(git.log, [
    { request: "ls-remote", url: SSH_URL, auth: false },
    { request: "ls-remote", url: HTTPS_URL, auth: true },
  ]);
});

test("SG-SSH-02: a stale checkout makes a second plan and re-clones over ssh first", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans, made } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  const notes = createGitHubCloneNotes();

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { ...plans, notes, subject: "tools" }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
  assert.deepStrictEqual(git.log, [
    { request: "ls-remote", url: SSH_URL, auth: false },
    { request: "clone", url: SSH_URL, auth: false },
  ]);
  assert.strictEqual(made(), 2);
  assert.deepStrictEqual(notes.noteFor("tools"), { note: "via-ssh", url: SSH_URL });
});

test("SG-SSH-02, NFR-1: a re-clone whose ssh attempt fails empties staging and clones over https", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    failing: { clone: [SSH_URL] },
  });
  const notes = createGitHubCloneNotes();

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { ...plans, notes, subject: "tools" }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.deepStrictEqual(await entriesOf(swap.liveDir), [".claude-plugin", ".git"]);
  assert.deepStrictEqual(git.log, [
    { request: "ls-remote", url: SSH_URL, auth: false },
    { request: "clone", url: SSH_URL, auth: false },
    { request: "clone", url: HTTPS_URL, auth: true },
  ]);
  assert.deepStrictEqual(notes.noteFor("tools"), {
    note: "via-ssh",
    url: SSH_URL,
    retries: [HTTPS_URL],
  });
});

test("SG-SSH-02: a re-clone that fails over both transports names both and leaves no staging", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    failing: { clone: [SSH_URL, HTTPS_URL] },
  });

  // act
  const refresh = refreshCloneBySwap(swapArgs(swap, git.gitOps, { ...plans, surface: "plugin" }));

  // assert
  await assert.rejects(refresh, {
    name: "GitHubTransportsFailedError",
    surface: "plugin",
  });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

/** A checkout at commit A whose remote fails every request over both transports. */
async function unreachableOverBoth(t: TestContext) {
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    failing: { lsRemote: [SSH_URL, HTTPS_URL], clone: [SSH_URL, HTTPS_URL] },
  });
  return { swap, git };
}

test("D-SG-15, OQ-4: a freshness check that no attempt answers keeps a valid checkout under the keep variable", async (t) => {
  // arrange
  const { swap, git } = await unreachableOverBoth(t);

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { ...sshFirstPlans().plans, keepOnUnreachable: true }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "kept-stale", cause: sshFailure("ls-remote") });
  assert.deepStrictEqual(
    git.log.map(({ request, url }) => `${request} ${url}`),
    [`ls-remote ${SSH_URL}`, `ls-remote ${HTTPS_URL}`],
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
});

test("D-SG-15, OQ-4: without the keep variable an unanswered freshness check re-clones over the plan and throws the check's failure", async (t) => {
  // arrange
  const { swap, git } = await unreachableOverBoth(t);

  // act
  const refresh = refreshCloneBySwap(swapArgs(swap, git.gitOps, sshFirstPlans().plans));

  // assert
  await assert.rejects(refresh, sshFailure("ls-remote"));
  assert.deepStrictEqual(
    git.log.map(({ request, url }) => `${request} ${url}`),
    [`ls-remote ${SSH_URL}`, `ls-remote ${HTTPS_URL}`, `clone ${SSH_URL}`, `clone ${HTTPS_URL}`],
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

/**
 * A checkout at commit A whose remote fails every request over both
 * transports, the https clone with `httpsClone` and every other request with
 * an ssh failure. `ls-remote` over https fails with `httpsLsRemote` when it
 * is given.
 */
async function failingOverBoth(
  t: TestContext,
  failures: { readonly httpsClone: Error; readonly httpsLsRemote?: Error },
) {
  const { swap, git } = await unreachableOverBoth(t);
  const gitOps: GitOps = {
    ...git.gitOps,
    resolveRemoteRef: (options) =>
      options.url === HTTPS_URL && failures.httpsLsRemote !== undefined
        ? Promise.reject(failures.httpsLsRemote)
        : git.gitOps.resolveRemoteRef(options),
    clone: (options) =>
      options.url === HTTPS_URL ? Promise.reject(failures.httpsClone) : git.gitOps.clone(options),
  };
  return { swap, gitOps };
}

test("D-SG-22, OQ-8: a refresh whose check and re-clone fail over both transports throws the re-clone's error that names both", async (t) => {
  // arrange
  const httpsClone = new GitCommandError(
    { kind: "network" },
    { operation: "clone --depth", exitCode: 128 },
  );
  const { swap, gitOps } = await failingOverBoth(t, { httpsClone });

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(swapArgs(swap, gitOps, sshFirstPlans().plans)),
    (error: unknown) => {
      assert.ok(error instanceof GitHubTransportsFailedError);
      assert.deepStrictEqual(
        { surface: error.surface, attempts: error.attempts },
        {
          surface: "marketplace",
          attempts: [
            { transport: "ssh", url: SSH_URL, error: sshFailure("clone --depth") },
            { transport: "https", url: HTTPS_URL, error: httpsClone },
          ],
        },
      );
      return true;
    },
  );
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_A);
  assert.deepStrictEqual(await entriesOf(swap.stagingRoot), []);
});

test("GAUTH-04: a refresh whose check met a refused stored credential throws that refusal, not the re-clone's error", async (t) => {
  // arrange
  const rejected = new StoredCredentialRejectedError(
    "github.com",
    lsRemoteFailure({ kind: "https-auth", detail: "rejected" }),
  );
  const { swap, gitOps } = await failingOverBoth(t, {
    httpsClone: new GitCommandError(
      { kind: "network" },
      { operation: "clone --depth", exitCode: 128 },
    ),
    httpsLsRemote: rejected,
  });
  const plan: RefreshPlans["freshness"] = () =>
    planMarketplaceClone({
      source: githubSource("acme/tools"),
      probe: () => Promise.resolve("not-configured"),
    });

  // act & assert
  await assert.rejects(
    refreshCloneBySwap(swapArgs(swap, gitOps, { freshness: plan, reclone: plan })),
    (error: unknown) => {
      assert.strictEqual(error, rejected);
      return true;
    },
  );
});

for (const { label, subject, shown } of [
  {
    label:
      "SG-SSH-02: a freshness check logs Claude Code's line when it falls back to the other transport",
    subject: "tools",
    shown: "tools",
  },
  {
    label: "D-SG-35: a freshness check's fallback line shows the subject's credential redacted",
    subject: "https://alice:pw-word@example.test/acme/tools.git",
    shown: "https://***@example.test/acme/tools.git",
  },
]) {
  test(label, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const swap = await swapRoot(t);
    await writeCheckout(swap.liveDir, MANIFEST_A);
    const git = gitOverBoth({
      localHead: COMMIT_A,
      remoteHead: COMMIT_A,
      cloneFrom: await remoteTree(t, MANIFEST_B),
      failing: { lsRemote: [SSH_URL] },
    });

    // act
    await refreshCloneBySwap(swapArgs(swap, git.gitOps, { ...sshFirstPlans().plans, subject }));

    // assert
    assert.deepStrictEqual(logged, [
      `[git] Marketplace refresh failed with SSH for ${shown} (git ls-remote failed: ssh-auth, exit code 128), falling back to HTTPS`,
    ]);
  });
}

test("D-SG-15, OQ-4: one freshness attempt that answers stale keeps nothing under the keep variable", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
    failing: { lsRemote: [SSH_URL] },
  });

  // act
  const swapped = await refreshCloneBySwap(
    swapArgs(swap, git.gitOps, { ...plans, keepOnUnreachable: true }),
  );

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.strictEqual(await manifestOf(swap.liveDir), MANIFEST_B);
});

test("D-SG-15: a freshness failure that says nothing about the remote is thrown before the next attempt", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans } = sshFirstPlans();
  const gitMissing = lsRemoteFailure({ kind: "git-missing", detail: "not-found" });
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });
  let lsRemotes = 0;
  const gitOps: GitOps = {
    ...git.gitOps,
    resolveRemoteRef: () => {
      lsRemotes += 1;
      return Promise.reject(gitMissing);
    },
  };

  // act
  const refresh = refreshCloneBySwap(swapArgs(swap, gitOps, plans));

  // assert
  await assert.rejects(refresh, gitMissing);
  assert.strictEqual(lsRemotes, 1);
});

test("OQ-4: a full-SHA ref makes no freshness plan, so nothing is probed", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const { plans, made } = sshFirstPlans();
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_A,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, { ...plans, ref: COMMIT_A }));

  // assert
  assert.deepStrictEqual(swapped, { kind: "current" });
  assert.strictEqual(made(), 0);
  assert.deepStrictEqual(git.log, []);
});

test("OQ-4: one attempt over an scp address carries no auth bundle", async (t) => {
  // arrange
  const swap = await swapRoot(t);
  await writeCheckout(swap.liveDir, MANIFEST_A);
  const git = gitOverBoth({
    localHead: COMMIT_A,
    remoteHead: COMMIT_B,
    cloneFrom: await remoteTree(t, MANIFEST_B),
  });

  // act
  const swapped = await refreshCloneBySwap(swapArgs(swap, git.gitOps, oneAttemptPlans(SSH_URL)));

  // assert
  assert.deepStrictEqual(swapped, { kind: "replaced" });
  assert.deepStrictEqual(git.log, [
    { request: "ls-remote", url: SSH_URL, auth: false },
    { request: "clone", url: SSH_URL, auth: false },
  ]);
});

/** CONTEXT [Identity]: an origin a checkout recorded under a URL its source no longer declares. */
const EARLIER_ORIGIN = "https://git.example/acme/earlier-name.git";

/** A live checkout whose `origin` is `origin`, or that records none when it is undefined. */
function checkoutRecording(origin: string | undefined): {
  readonly liveDir: string;
  readonly gitOps: GitOps;
} {
  const git = createGitOpsFake({
    boundary: "memory",
    listRemotesResult:
      origin === undefined ? { kind: "not-a-repo" } : { kind: "origin", url: origin },
  });
  return { liveDir: path.join(os.tmpdir(), "scope", "sources", "tools"), gitOps: git.gitOps };
}

/** D-PL5-04: a url record an earlier version wrote for a URL that now reads as a hosted catalog. */
const LEGACY_JSON_SOURCE: UrlSource = {
  kind: "url",
  raw: "https://git.example/acme/tools.json",
  url: "https://git.example/acme/tools.json",
};

test("OQ-5, D-PL5-04: a url record whose URL now reads as a hosted catalog refreshes once from its checkout's origin", async () => {
  // arrange
  const plans = marketplaceRefreshPlans(
    LEGACY_JSON_SOURCE,
    { probe: () => Promise.reject(new Error("a url refresh asks no probe")) },
    checkoutRecording(REMOTE_URL),
  );

  // act
  const plan = await plans.freshness();

  // assert
  assert.deepStrictEqual(plan.first, { transport: "https", url: REMOTE_URL });
  assert.strictEqual(plan.note, undefined);
  assert.strictEqual(await plan.after(sshFailure("ls-remote"), plan.first), undefined);
});

test("OQ-5, D-PL5-04: a legacy url record whose checkout records no origin refreshes from what it declares", async () => {
  // arrange
  const plans = marketplaceRefreshPlans(
    LEGACY_JSON_SOURCE,
    { probe: () => Promise.reject(new Error("a url refresh asks no probe")) },
    checkoutRecording(undefined),
  );

  // act
  const plan = await plans.reclone();

  // assert
  assert.deepStrictEqual(plan.first, {
    transport: "https",
    url: "https://git.example/acme/tools.json",
  });
});

test("CONTEXT [Identity], CONTEXT [Probe]: each plan of an owner/repo marketplace refresh asks the probe once", async () => {
  // arrange
  let probes = 0;
  const plans = marketplaceRefreshPlans(
    githubSource("acme/tools"),
    {
      probe: () => {
        probes += 1;
        return Promise.resolve("configured");
      },
    },
    checkoutRecording(EARLIER_ORIGIN),
  );

  // act
  const freshness = await plans.freshness();
  const reclone = await plans.reclone();

  // assert
  assert.deepStrictEqual(
    [freshness.first, reclone.first],
    [
      { transport: "ssh", url: SSH_URL },
      { transport: "ssh", url: SSH_URL },
    ],
  );
  assert.deepStrictEqual(await freshness.after(sshFailure("ls-remote"), freshness.first), {
    transport: "https",
    url: HTTPS_URL,
  });
  assert.strictEqual(probes, 2);
});

test("OQ-5: a url marketplace refresh lists and clones its clone URL alone and asks no probe", async () => {
  // arrange
  const source = parsePluginSource(REMOTE_URL) as UrlSource;
  let probes = 0;
  const plans = marketplaceRefreshPlans(
    source,
    {
      probe: () => {
        probes += 1;
        return Promise.resolve("configured");
      },
    },
    checkoutRecording(EARLIER_ORIGIN),
  );

  // act
  const plan = await plans.reclone();

  // assert
  assert.deepStrictEqual(plan.first, { transport: "https", url: REMOTE_URL });
  assert.strictEqual(await plan.after(sshFailure("clone --depth"), plan.first), undefined);
  assert.strictEqual(probes, 0);
});
