import assert from "node:assert/strict";
import { mkdir, readdir, realpath, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { runMarketplaceSubmoduleStep } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/submodule-step.ts";
import {
  GitCommandError,
  SubmoduleCheckError,
  SubmoduleCommitMismatchError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { HttpsGitHost } from "../../../features/lib/https-git-host/server.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createGitOpsFake, recordedCalls } from "../../platform/git-ops-fake.ts";
import {
  createGitTestDirectory,
  createGitTestRepository,
} from "../../platform/git-test-repository.ts";
import { hermeticGitProcess, systemGitOps } from "../../platform/system-git-ops.ts";

import type {
  GitAuthBundle,
  GitOps,
} from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import type { IndexEntry } from "../../../extensions/pi-claude-marketplace/platform/git.ts";
import type { GitTestCommitFile } from "../../platform/git-test-repository.ts";

const COMMIT = "0123456789abcdef0123456789abcdef01234567";
const PLUGIN_MANIFEST = JSON.stringify({
  name: "tools",
  owner: { name: "fixtures" },
  plugins: [{ name: "a", source: "./plugins/a" }],
});

/** A gitlink entry of the index at `entryPath`. */
function gitlink(entryPath: string): IndexEntry {
  return { mode: "160000", oid: COMMIT, path: entryPath };
}

/** A new empty clone directory, removed after the case. */
async function cloneDir(t: TestContext): Promise<string> {
  return realpath(await createGitTestDirectory(t, { boundary: "local" }));
}

/** Writes `text` at `file` inside `dir`, making its folders. */
async function writeIn(dir: string, file: string, text: string | Buffer): Promise<void> {
  await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
  await writeFile(path.join(dir, file), text);
}

/** A clone with a `.gitmodules` file and the manifest `manifest`, when given. */
async function cloneWith(t: TestContext, manifest?: string): Promise<string> {
  const dir = await cloneDir(t);
  await writeIn(dir, ".gitmodules", "");
  if (manifest !== undefined) {
    await writeIn(dir, path.join(".claude-plugin", "marketplace.json"), manifest);
  }

  return dir;
}

/** The fake git port answering `paths` and `entries` for `dir`. */
function gitFor(
  dir: string,
  answers: {
    readonly paths?: readonly string[];
    readonly entries?: readonly IndexEntry[];
    readonly fillError?: Error;
  } = {},
): ReturnType<typeof createGitOpsFake> {
  return createGitOpsFake({
    boundary: "memory",
    submodulePaths: { [dir]: answers.paths ?? ["plugins/a", "vendor/big"] },
    indexEntries: { [dir]: answers.entries ?? [gitlink("plugins/a"), gitlink("vendor/big")] },
    ...(answers.fillError !== undefined && {
      updateSubmodulesErrors: { network: answers.fillError },
    }),
  });
}

/** `gitOps` with one read replaced by a rejection with `error`. */
function failingRead(
  gitOps: GitOps,
  read: "readSubmodulePaths" | "listIndexEntries",
  error: Error,
): GitOps {
  return { ...gitOps, [read]: () => Promise.reject(error) };
}

/** A git failure of a local read. */
function gitReadFailure(): GitCommandError {
  return new GitCommandError({ kind: "failed" }, { operation: "ls-files -s", exitCode: 128 });
}

test("D-SG-39: a clone with no .gitmodules runs no git and logs nothing", async (t) => {
  // arrange
  const dir = await cloneDir(t);
  const git = gitFor(dir);
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    { calls: {}, logged: [] },
  );
});

test("D-SG-39: a .gitmodules that records no path runs no other git and logs nothing", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  const git = gitFor(dir, { paths: [] });
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    { calls: { readSubmodulePaths: [{ dir }] }, logged: [] },
  );
});

test("D-SG-39: fetches the submodule that holds a plugin path with the attempt's auth, then checks it", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  await mkdir(path.join(dir, ".git", "modules"), { recursive: true });
  const git = gitFor(dir, {
    paths: ["plugins/a", "vendor/big", "docs/notes"],
    entries: [
      gitlink("vendor/big"),
      { mode: "100644", oid: COMMIT, path: "docs/notes" },
      gitlink("plugins/a"),
    ],
  });
  const auth = { host: "git.example" } satisfies GitAuthBundle;
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir, auth });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: {
        readSubmodulePaths: [{ dir }],
        listIndexEntries: [{ dir }, { dir }],
        updateSubmodules: [{ dir, lane: "network", select: ["plugins/a"], auth }],
      },
      logged: ["[git] marketplace clone: 2 submodules recorded, fetching 1"],
    },
  );
});

test("D-SG-39: a recorded path that the index holds as no gitlink is no candidate, so nothing is fetched", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  const git = gitFor(dir, {
    paths: ["plugins/a"],
    entries: [{ mode: "100644", oid: COMMIT, path: "plugins/a" }],
  });
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: { readSubmodulePaths: [{ dir }], listIndexEntries: [{ dir }] },
      logged: ["[git] marketplace clone: 0 submodules recorded, fetching 0"],
    },
  );
});

test("D-SG-39: a manifest whose plugins sit beside every submodule fetches none", async (t) => {
  // arrange
  const dir = await cloneWith(t, JSON.stringify({ plugins: [{ source: "./other" }] }));
  const git = gitFor(dir);
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: { readSubmodulePaths: [{ dir }], listIndexEntries: [{ dir }] },
      logged: ["[git] marketplace clone: 2 submodules recorded, fetching 0"],
    },
  );
});

test("D-SG-39: a .gitmodules that is not a regular file fetches every submodule without reading git", async (t) => {
  // arrange
  const dir = await cloneDir(t);
  await mkdir(path.join(dir, ".gitmodules"));
  const git = gitFor(dir);
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: { updateSubmodules: [{ dir, lane: "network", select: "all" }] },
      logged: ["[git] marketplace clone: an unknown number of submodules recorded, fetching all"],
    },
  );
});

test("D-SG-39: a .gitmodules that lstat cannot read fetches every submodule", async (t) => {
  // arrange
  const root = await cloneDir(t);
  await symlink("loop", path.join(root, "loop"));
  const dir = path.join(root, "loop");
  const git = gitFor(dir, { entries: [] });
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: {
        updateSubmodules: [{ dir, lane: "network", select: "all" }],
        listIndexEntries: [{ dir }],
      },
      logged: [
        "[git] the .gitmodules of the marketplace clone could not be inspected, fetching every submodule: ELOOP: too many symbolic links encountered, lstat '.gitmodules'",
        "[git] marketplace clone: an unknown number of submodules recorded, fetching all",
      ],
    },
  );
});

test("D-SG-39: a failed read of the .gitmodules paths fetches every submodule without listing the index", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  const git = gitFor(dir);
  const gitOps = failingRead(git.gitOps, "readSubmodulePaths", gitReadFailure());
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: { updateSubmodules: [{ dir, lane: "network", select: "all" }] },
      logged: [
        "[git] the .gitmodules paths of the marketplace clone could not be read, fetching every submodule: git ls-files -s failed (failed)",
        "[git] marketplace clone: an unknown number of submodules recorded, fetching all",
      ],
    },
  );
});

test("D-SG-39: a failed index listing fetches every submodule", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  const git = gitFor(dir);
  const gitOps = failingRead(git.gitOps, "listIndexEntries", gitReadFailure());
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: {
        readSubmodulePaths: [{ dir }],
        updateSubmodules: [{ dir, lane: "network", select: "all" }],
      },
      logged: [
        "[git] the index of the marketplace clone could not be listed, fetching every submodule: git ls-files -s failed (failed)",
        "[git] marketplace clone: an unknown number of submodules recorded, fetching all",
      ],
    },
  );
});

for (const read of ["readSubmodulePaths", "listIndexEntries"] as const) {
  test(`D-SG-39: an error of ${read} that is no git failure propagates and fetches nothing`, async (t) => {
    // arrange
    const dir = await cloneWith(t, PLUGIN_MANIFEST);
    const git = gitFor(dir);
    const error = new RangeError("not a git failure");
    const gitOps = failingRead(git.gitOps, read, error);

    // act & assert
    await assert.rejects(runMarketplaceSubmoduleStep(gitOps, { dir }), (thrown: unknown) => {
      assert.strictEqual(thrown, error);
      return true;
    });
    assert.deepStrictEqual(git.state.calls.updateSubmodules, []);
  });
}

for (const { label, plant } of [
  { label: "is missing", plant: async (_dir: string): Promise<void> => {} },
  {
    label: "is a directory",
    plant: (dir: string) =>
      mkdir(path.join(dir, ".claude-plugin", "marketplace.json"), { recursive: true }),
  },
  {
    label: "sits under a file",
    plant: (dir: string) => writeIn(dir, ".claude-plugin", PLUGIN_MANIFEST),
  },
  {
    label: "is a link",
    plant: async (dir: string) => {
      await writeIn(dir, "real.json", PLUGIN_MANIFEST);
      await mkdir(path.join(dir, ".claude-plugin"));
      await symlink(
        path.join(dir, "real.json"),
        path.join(dir, ".claude-plugin", "marketplace.json"),
      );
    },
  },
  {
    label: "sits under a link",
    plant: async (dir: string) => {
      await writeIn(dir, path.join("real", "marketplace.json"), PLUGIN_MANIFEST);
      await symlink(path.join(dir, "real"), path.join(dir, ".claude-plugin"));
    },
  },
  {
    label: "is over 5 MiB",
    plant: (dir: string) =>
      writeIn(
        dir,
        path.join(".claude-plugin", "marketplace.json"),
        PLUGIN_MANIFEST.padEnd(5 * 1024 * 1024 + 1, " "),
      ),
  },
]) {
  test(`D-SG-39: a manifest that ${label} fetches every submodule`, async (t) => {
    // arrange
    const dir = await cloneWith(t);
    await plant(dir);
    const git = gitFor(dir);

    // act
    await runMarketplaceSubmoduleStep(git.gitOps, { dir });

    // assert
    assert.deepStrictEqual(git.state.calls.updateSubmodules, [
      { dir, lane: "network", select: "all" },
    ]);
  });
}

test("D-SG-39: reads a manifest of exactly 5 MiB", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST.padEnd(5 * 1024 * 1024, " "));
  const git = gitFor(dir);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(git.state.calls.updateSubmodules, [
    { dir, lane: "network", select: ["plugins/a"] },
  ]);
});

test("D-SG-39: a failed fill fails the step and runs no commit check", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  await mkdir(path.join(dir, ".git", "modules"), { recursive: true });
  const fillError = new GitCommandError(
    { kind: "repository-not-found" },
    { operation: "submodule update", exitCode: 1 },
  );
  const git = gitFor(dir, { fillError });

  // act & assert
  await assert.rejects(runMarketplaceSubmoduleStep(git.gitOps, { dir }), (error: unknown) => {
    assert.strictEqual(error, fillError);
    return true;
  });
  assert.deepStrictEqual(git.state.calls.listIndexEntries, [{ dir }]);
});

test("D-SG-36, D-SG-39: a filled submodule at another commit than the clone records fails the step", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  await mkdir(path.join(dir, ".git", "modules"), { recursive: true });
  await writeIn(dir, path.join("plugins", "a", ".git"), "gitdir: ../../.git/modules/a\n");
  const checkedOut = "fedcba9876543210fedcba9876543210fedcba98";
  const git = createGitOpsFake({
    boundary: "memory",
    initialOid: checkedOut,
    submodulePaths: { [dir]: ["plugins/a"] },
    indexEntries: { [dir]: [gitlink("plugins/a")] },
    gitlinkCommits: { [dir]: { "plugins/a": COMMIT } },
  });

  // act & assert
  await assert.rejects(runMarketplaceSubmoduleStep(git.gitOps, { dir }), (error: unknown) => {
    assert.ok(error instanceof SubmoduleCommitMismatchError);
    assert.deepStrictEqual(
      { path: error.path, actual: error.actual, recorded: error.recorded },
      { path: "plugins/a", actual: checkedOut, recorded: COMMIT },
    );
    return true;
  });
});

test("D-SG-36, D-SG-39: a submodule commit check that cannot list the filled clone fails the step", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  await mkdir(path.join(dir, ".git", "modules"), { recursive: true });
  const git = gitFor(dir);
  const failure = gitReadFailure();
  let filled = false;
  const gitOps: GitOps = {
    ...git.gitOps,
    async updateSubmodules(options) {
      await git.gitOps.updateSubmodules(options);
      filled = true;
    },
    listIndexEntries: (options) =>
      filled ? Promise.reject(failure) : git.gitOps.listIndexEntries(options),
  };

  // act & assert
  await assert.rejects(runMarketplaceSubmoduleStep(gitOps, { dir }), (error: unknown) => {
    assert.ok(error instanceof SubmoduleCheckError);
    assert.deepStrictEqual(
      { detail: error.detail, path: error.path, cause: error.cause },
      { detail: "unreadable", path: "", cause: failure },
    );
    return true;
  });
});

/** A manifest whose one plugin is the clone root. */
const ROOT_MANIFEST = JSON.stringify({
  name: "tools",
  owner: { name: "fixtures" },
  plugins: [{ name: "root", source: "./" }],
});

/** The index search a root plugin with no path in the fake's submodules asks. */
function rootSearchOf(dir: string): {
  readonly dir: string;
  readonly patterns: readonly string[];
  readonly files: readonly string[];
} {
  return {
    dir,
    patterns: [
      "plugins/a",
      "plugins\\a",
      "plugins\\\\a",
      "vendor/big",
      "vendor\\big",
      "vendor\\\\big",
    ],
    files: [
      ".claude-plugin",
      "plugin.json",
      ".mcp.json",
      ".lsp.json",
      "hooks",
      "monitors",
      "commands",
      "skills",
      "agents",
      "themes",
      "output-styles",
      "workflows",
      "bin",
      "hljs",
    ],
  };
}

test("D-SG-39: a root plugin whose files name no submodule searches the index and fetches none", async (t) => {
  // arrange
  const dir = await cloneWith(t, ROOT_MANIFEST);
  const git = gitFor(dir);
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { calls: recordedCalls(git.state.calls), logged },
    {
      calls: {
        readSubmodulePaths: [{ dir }],
        listIndexEntries: [{ dir }],
        grepCached: [rootSearchOf(dir)],
      },
      logged: ["[git] marketplace clone: 2 submodules recorded, fetching 0"],
    },
  );
});

test("D-SG-39: a root plugin whose index names a submodule fetches every submodule", async (t) => {
  // arrange
  const dir = await cloneWith(t, ROOT_MANIFEST);
  const git = createGitOpsFake({
    boundary: "memory",
    submodulePaths: { [dir]: ["plugins/a", "vendor/big"] },
    indexEntries: { [dir]: [gitlink("plugins/a"), gitlink("vendor/big")] },
    grepAnswer: { [dir]: true },
  });

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { searches: git.state.calls.grepCached, fills: git.state.calls.updateSubmodules },
    { searches: [rootSearchOf(dir)], fills: [{ dir, lane: "network", select: "all" }] },
  );
});

for (const { label, plant } of [
  { label: "a file", plant: (dir: string) => writeIn(dir, "SKILL.md", "# root\n") },
  { label: "a directory", plant: (dir: string) => mkdir(path.join(dir, "SKILL.md")) },
  { label: "a dangling link", plant: (dir: string) => symlink("gone", path.join(dir, "SKILL.md")) },
]) {
  test(`D-SG-39: a root SKILL.md that is ${label} fetches every submodule without searching the index`, async (t) => {
    // arrange
    const dir = await cloneWith(t, ROOT_MANIFEST);
    await plant(dir);
    const git = gitFor(dir);

    // act
    await runMarketplaceSubmoduleStep(git.gitOps, { dir });

    // assert
    assert.deepStrictEqual(
      { searches: git.state.calls.grepCached, fills: git.state.calls.updateSubmodules },
      { searches: [], fills: [{ dir, lane: "network", select: "all" }] },
    );
  });
}

/** A plugin.json that names no path. */
const QUIET_PLUGIN_JSON = JSON.stringify({ name: "root" });

/** The lane and selection of one submodule fill, without its directory. */
interface FillRow {
  readonly lane: "network";
  readonly select: "all";
}

/** The one fill of every submodule. */
const FILL_ALL: readonly FillRow[] = [{ lane: "network", select: "all" }];

/** No fill. */
const NO_FILL: readonly FillRow[] = [];

for (const { label, plant, outcome, fills } of [
  {
    label: "a plugin.json that names a path inside a submodule",
    plant: (dir: string) => writeIn(dir, "plugin.json", '{"run": "./vendor/big/run.sh"}'),
    outcome: "fetches every submodule",
    fills: FILL_ALL,
  },
  {
    label: "a .claude-plugin/plugin.json that is a link",
    plant: async (dir: string) => {
      await writeIn(dir, "real.json", QUIET_PLUGIN_JSON);
      await symlink(path.join(dir, "real.json"), path.join(dir, ".claude-plugin", "plugin.json"));
    },
    outcome: "fetches every submodule",
    fills: FILL_ALL,
  },
  {
    label: "a hooks.json under a linked hooks folder",
    plant: async (dir: string) => {
      await writeIn(dir, path.join("real", "hooks.json"), "{}");
      await symlink(path.join(dir, "real"), path.join(dir, "hooks"));
    },
    outcome: "fetches every submodule",
    fills: FILL_ALL,
  },
  {
    label: "a hooks.json under a hooks file",
    plant: (dir: string) => writeIn(dir, "hooks", "{}"),
    outcome: "fetches none",
    fills: NO_FILL,
  },
  {
    label: "a plugin.json that is a directory",
    plant: (dir: string) => mkdir(path.join(dir, "plugin.json")),
    outcome: "fetches every submodule",
    fills: FILL_ALL,
  },
  {
    label: "a plugin.json over 1 MiB",
    plant: (dir: string) =>
      writeIn(dir, "plugin.json", QUIET_PLUGIN_JSON.padEnd(1024 * 1024 + 1, " ")),
    outcome: "fetches every submodule",
    fills: FILL_ALL,
  },
  {
    label: "a plugin.json of exactly 1 MiB",
    plant: (dir: string) => writeIn(dir, "plugin.json", QUIET_PLUGIN_JSON.padEnd(1024 * 1024, " ")),
    outcome: "fetches none",
    fills: NO_FILL,
  },
  {
    label: "a .mcp.json that names a path inside a submodule",
    plant: (dir: string) =>
      writeIn(dir, ".mcp.json", '{"command": "${CLAUDE_PLUGIN_ROOT}/plugins/a/server"}'),
    outcome: "fetches every submodule",
    fills: FILL_ALL,
  },
] satisfies readonly {
  label: string;
  plant: (dir: string) => Promise<void>;
  outcome: string;
  fills: readonly FillRow[];
}[]) {
  test(`D-SG-39: a root plugin with ${label} ${outcome}`, async (t) => {
    // arrange
    const dir = await cloneWith(t, ROOT_MANIFEST);
    await plant(dir);
    const git = gitFor(dir);

    // act
    await runMarketplaceSubmoduleStep(git.gitOps, { dir });

    // assert
    assert.deepStrictEqual(
      git.state.calls.updateSubmodules,
      fills.map((fill) => ({ dir, ...fill })),
    );
  });
}

/** The index entry of a tracked link at `entryPath`. */
function trackedLink(entryPath: string): IndexEntry {
  return { mode: "120000", oid: COMMIT, path: entryPath };
}

/** The fake git port whose index also tracks a link at `plugins/x/lib`. */
function gitWithLink(dir: string): ReturnType<typeof createGitOpsFake> {
  return gitFor(dir, {
    entries: [gitlink("plugins/a"), gitlink("vendor/big"), trackedLink("plugins/x/lib")],
  });
}

/** The debug line of a tracked link under a folder that is not real. */
const LINK_NOTE =
  "[git] a tracked link in the marketplace clone is not under real directories, fetching every submodule";

test("D-SG-39: a tracked link into a submodule selects it beside the manifest's plugin paths", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  await mkdir(path.join(dir, "plugins", "x"), { recursive: true });
  await symlink("../../vendor/big", path.join(dir, "plugins", "x", "lib"));
  const git = gitWithLink(dir);
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    { fills: git.state.calls.updateSubmodules, logged },
    {
      fills: [{ dir, lane: "network", select: ["plugins/a", "vendor/big"] }],
      logged: ["[git] marketplace clone: 2 submodules recorded, fetching 2"],
    },
  );
});

for (const { label, plant, fills, logged } of [
  {
    label: "under a file",
    plant: (dir: string) => writeIn(dir, path.join("plugins", "x"), "a file"),
    fills: FILL_ALL,
    logged: [LINK_NOTE, "[git] marketplace clone: 2 submodules recorded, fetching all"],
  },
  {
    label: "under a linked folder",
    plant: async (dir: string) => {
      await mkdir(path.join(dir, "real"));
      await symlink("../../vendor/big", path.join(dir, "real", "lib"));
      await mkdir(path.join(dir, "plugins"));
      await symlink(path.join(dir, "real"), path.join(dir, "plugins", "x"));
    },
    fills: FILL_ALL,
    logged: [LINK_NOTE, "[git] marketplace clone: 2 submodules recorded, fetching all"],
  },
  {
    label: "under a missing folder",
    plant: async (_dir: string): Promise<void> => {},
    fills: FILL_ALL,
    logged: [LINK_NOTE, "[git] marketplace clone: 2 submodules recorded, fetching all"],
  },
  {
    label: "missing from real folders",
    plant: async (dir: string) => {
      await mkdir(path.join(dir, "plugins", "x"), { recursive: true });
    },
    fills: FILL_ALL,
    logged: [
      "[git] a tracked link of the marketplace clone could not be read, fetching every submodule: ENOENT: no such file or directory, readlink 'lib'",
      "[git] marketplace clone: 2 submodules recorded, fetching all",
    ],
  },
  {
    label: "held as a regular file",
    plant: (dir: string) => writeIn(dir, path.join("plugins", "x", "lib"), "../../vendor/big"),
    fills: [{ lane: "network", select: ["plugins/a"] }],
    logged: ["[git] marketplace clone: 2 submodules recorded, fetching 1"],
  },
  {
    label: "to an absolute path",
    plant: async (dir: string) => {
      await mkdir(path.join(dir, "plugins", "x"), { recursive: true });
      await symlink(path.join(dir, "vendor", "big"), path.join(dir, "plugins", "x", "lib"));
    },
    fills: [{ lane: "network", select: ["plugins/a"] }],
    logged: ["[git] marketplace clone: 2 submodules recorded, fetching 1"],
  },
] satisfies readonly {
  label: string;
  plant: (dir: string) => Promise<void>;
  fills: readonly { lane: "network"; select: "all" | readonly string[] }[];
  logged: readonly string[];
}[]) {
  test(`D-SG-39: a tracked link ${label} selects as upstream does`, async (t) => {
    // arrange
    const dir = await cloneWith(t, PLUGIN_MANIFEST);
    await plant(dir);
    const git = gitWithLink(dir);
    const debugLines = captureDebugLog(t);

    // act
    await runMarketplaceSubmoduleStep(git.gitOps, { dir });

    // assert
    assert.deepStrictEqual(
      { fills: git.state.calls.updateSubmodules, logged: debugLines },
      { fills: fills.map((fill) => ({ dir, ...fill })), logged },
    );
  });
}

test("D-SG-39: an unreadable manifest selects every submodule without reading the tracked links", async (t) => {
  // arrange
  const dir = await cloneWith(t);
  await writeIn(dir, path.join("plugins", "x"), "a file");
  const git = gitWithLink(dir);
  const logged = captureDebugLog(t);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir });

  // assert
  assert.deepStrictEqual(logged, ["[git] marketplace clone: 2 submodules recorded, fetching all"]);
});

/** `gitOps` with a fill that records its requests and fetches nothing. */
function withRecordedFill(gitOps: GitOps): {
  readonly gitOps: GitOps;
  readonly fills: Parameters<GitOps["updateSubmodules"]>[0][];
} {
  const fills: Parameters<GitOps["updateSubmodules"]>[0][] = [];
  return {
    gitOps: {
      ...gitOps,
      updateSubmodules: (request) => {
        fills.push(request);
        return Promise.resolve();
      },
    },
    fills,
  };
}

/**
 * D-SG-39: a repository whose work tree is a marketplace with the manifest
 * `manifest`, the submodules `vendor/lib` and `docs`, the files `files`, and
 * the links `links`, committed, so git tracks each link with mode 120000.
 */
async function marketplaceRepository(
  t: TestContext,
  manifest: string,
  contents: {
    readonly files?: readonly GitTestCommitFile[];
    readonly links?: readonly { readonly path: string; readonly target: string }[];
  },
): Promise<string> {
  const repository = await createGitTestRepository(t, { boundary: "local" });
  for (const at of ["vendor/lib", "docs"]) {
    await repository.run("config", "-f", ".gitmodules", `submodule.${at}.path`, at);
    await repository.run("config", "-f", ".gitmodules", `submodule.${at}.url`, `../${at}.git`);
    await repository.run(
      "update-index",
      "--add",
      "--cacheinfo",
      `160000,${repository.initialOid},${at}`,
    );
  }

  const links = contents.links ?? [];
  for (const link of links) {
    await mkdir(path.dirname(path.join(repository.dir, link.path)), { recursive: true });
    await symlink(link.target, path.join(repository.dir, link.path));
  }

  await repository.commit(
    [
      { filepath: ".claude-plugin/marketplace.json", contents: manifest },
      ...(contents.files ?? []),
    ],
    "marketplace",
  );
  await repository.commitPaths("submodules and links", [
    ".gitmodules",
    ...links.map((link) => link.path),
  ]);
  return realpath(repository.dir);
}

for (const { command, outcome, fills } of [
  { command: "bash Vendor\\Lib/start.sh", outcome: "fetches every submodule", fills: FILL_ALL },
  { command: "bash scripts/start.sh", outcome: "fetches none", fills: NO_FILL },
]) {
  test(`D-SG-39: on system git, a root plugin whose hook runs ${JSON.stringify(command)} ${outcome}`, async (t) => {
    // arrange
    const hooks = JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ command }] }] } });
    const dir = await marketplaceRepository(t, ROOT_MANIFEST, {
      files: [{ filepath: "hooks/hooks.json", contents: hooks }],
    });
    const recorded = withRecordedFill(systemGitOps(await hermeticGitProcess(t)));

    // act
    await runMarketplaceSubmoduleStep(recorded.gitOps, { dir });

    // assert
    assert.deepStrictEqual(
      recorded.fills,
      fills.map((fill) => ({ dir, ...fill })),
    );
  });
}

test("D-SG-39: on system git, a committed link into a submodule selects that submodule", async (t) => {
  // arrange
  const dir = await marketplaceRepository(t, PLUGIN_MANIFEST, {
    links: [{ path: "plugins/a/lib", target: "../../vendor/lib" }],
  });
  const recorded = withRecordedFill(systemGitOps(await hermeticGitProcess(t)));

  // act
  await runMarketplaceSubmoduleStep(recorded.gitOps, { dir });

  // assert
  assert.deepStrictEqual(recorded.fills, [{ dir, lane: "network", select: ["vendor/lib"] }]);
});

/**
 * D-SG-39: the https git host serving `acme/tools`, whose manifest offers
 * `./plugins/a`, with the submodule `plugins/a` from `alpha` and the submodule
 * `vendor/big` from `big`, both at relative URLs.
 */
async function servedMarketplace(t: TestContext): Promise<{
  readonly host: HttpsGitHost;
  readonly gitOps: GitOps;
}> {
  const host = await HttpsGitHost.start(await cloneDir(t));
  t.after(() => host.close());
  const oids = new Map<string, string>();
  for (const name of ["alpha", "big"]) {
    const repository = await createGitTestRepository(t, { boundary: "local" });
    oids.set(name, await repository.commit([{ filepath: `${name}.txt`, contents: name }], name));
    await repository.cloneBare(host.repositoryPath(name));
  }

  const tools = await createGitTestRepository(t, { boundary: "local" });
  for (const [at, name] of [
    ["plugins/a", "alpha"],
    ["vendor/big", "big"],
  ] as const) {
    await tools.run("config", "-f", ".gitmodules", `submodule.${at}.path`, at);
    await tools.run("config", "-f", ".gitmodules", `submodule.${at}.url`, `../${name}.git`);
    await tools.run("update-index", "--add", "--cacheinfo", `160000,${oids.get(name)},${at}`);
  }

  await tools.commit(
    [{ filepath: ".claude-plugin/marketplace.json", contents: PLUGIN_MANIFEST }],
    "manifest",
  );
  await tools.commitPaths("submodules", [".gitmodules"]);
  await tools.cloneBare(host.repositoryPath("tools"));
  const gitProcess = await hermeticGitProcess(t, { GIT_SSL_CAINFO: host.certificatePath });
  return { host, gitOps: systemGitOps(gitProcess) };
}

test("D-SG-39: on system git, fetches the plugin's submodule and asks the host for no other", async (t) => {
  // arrange
  const { host, gitOps } = await servedMarketplace(t);
  const dir = path.join(await cloneDir(t), "clone");
  await gitOps.clone({ dir, url: host.repositoryUrl("tools") });
  const window = host.mark();

  // act
  await runMarketplaceSubmoduleStep(gitOps, { dir });

  // assert
  assert.deepStrictEqual(
    {
      paths: host.requestsSince(window).requests.map((request) => request.path),
      filled: (await readdir(path.join(dir, "plugins", "a"))).sort(),
      skipped: await readdir(path.join(dir, "vendor", "big")),
    },
    {
      paths: [
        "/acme/alpha.git/info/refs?service=git-upload-pack",
        "/acme/alpha.git/git-upload-pack",
        "/acme/alpha.git/git-upload-pack",
      ],
      filled: [".git", "README.md", "alpha.txt"],
      skipped: [],
    },
  );
});

test("a sparse checkout never reads or fetches submodules", async (t) => {
  // arrange
  const dir = await cloneWith(t, PLUGIN_MANIFEST);
  const git = gitFor(dir);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir, source: { sparsePaths: ["plugins"] } });

  // assert
  assert.deepStrictEqual(recordedCalls(git.state.calls), {});
});

test("the custom catalog selects submodules even when there is no default catalog", async (t) => {
  // arrange
  const dir = await cloneWith(t);
  await writeIn(dir, "catalog/tools.json", PLUGIN_MANIFEST);
  const git = gitFor(dir);

  // act
  await runMarketplaceSubmoduleStep(git.gitOps, { dir, source: { path: "catalog/tools.json" } });

  // assert
  assert.deepStrictEqual(git.state.calls.updateSubmodules, [
    { dir, lane: "network", select: ["plugins/a"] },
  ]);
});
