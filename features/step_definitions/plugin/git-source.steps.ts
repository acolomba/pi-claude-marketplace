/**
 * @fileoverview Steps about git-source plugins: a repository plugin that
 * declares no version, and the commit the copy an installed plugin runs from
 * holds.
 *
 * An installed git plugin runs from its own copy under `plugin-clones/`,
 * named by a hash of the clone URL and the commit, never from the URL-keyed
 * mirror a fetch refreshes (GIT-01). A refresh moves a stale mirror aside to
 * `plugin-clones-backup/` before its new clone moves in (D-SG-10), so the
 * read-only folder steps make that move fail and let it succeed again. The
 * earlier-version steps give a mirror the git settings of a clone that an
 * earlier version made with `isomorphic-git` (SG-MIG-01), or take its
 * submodules away, as an earlier version cloned it (D-SG-36), and make the
 * release-tag copy of a git marketplace that an earlier version made with no
 * submodules (D-SG-39). The submodules step reads the submodules a mirror
 * holds.
 */

import assert from "node:assert/strict";
import { chmod, mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { isPlainObject } from "../../lib/field-rows.ts";
import {
  EARLIER_VERSION_GIT_SETTINGS,
  giveEarlierVersionGitSettings,
  giveEarlierVersionSubmoduleState,
  pluginMirrorOf,
  readCloneSubmodules,
  writeEarlierVersionTagCopy,
} from "../../lib/git-clones.ts";
import { pushGitRepository } from "../../lib/git-marketplace.ts";
import { pushTagOnlyRevision, readRepositoryPlugins } from "../../lib/git-plugin.ts";
import { runGit } from "../../lib/hermetic-git.ts";
import { rewritePublishedManifest } from "../../lib/published-marketplace.ts";
import { expandTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const PER_COMMIT_KEY = /^[0-9a-f]{12}-[0-9a-f]{12}$/u;

/** The key of a URL-keyed mirror under `plugin-clones/`, which names no commit. */
const MIRROR_KEY = /^[0-9a-f]{12}$/u;

// The folder that holds the scope's plugin mirrors and per-commit copies.
function pluginClonesFolderOf(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "pi-claude-marketplace", "plugin-clones");
}

// The mirror of the git repository `name` in `scope`, and the scratch HOME its
// git runs with.
async function repositoryMirror(
  world: ScenarioWorld,
  name: string,
  scope: string,
): Promise<{ readonly mirror: string; readonly gitHome: string }> {
  const repository = world.requireGitRepository(name);
  const mirror = await pluginMirrorOf(
    path.join(world.scopeRoot(scope), "pi-claude-marketplace"),
    world.gitHost.repositoryUrl(repository.name, repository.owner),
    repository.gitHome,
  );
  return { mirror, gitHome: repository.gitHome };
}

// Asserts that `call` fails with `code` from `syscall`, and returns its message.
async function refusalMessage(call: Promise<void>, code: string, syscall: string): Promise<string> {
  let message = "";
  await assert.rejects(call, (error: NodeJS.ErrnoException) => {
    assert.deepStrictEqual({ code: error.code, syscall: error.syscall }, { code, syscall });
    message = error.message;
    return true;
  });
  return message;
}

async function changePublishedManifest(
  world: ScenarioWorld,
  plugin: string,
  name: string,
  change: (manifest: Record<string, unknown>) => void,
): Promise<void> {
  const repository = world.requireGitRepository(name);
  const offered = repository.plugins.find((candidate) => candidate.name === plugin);
  assert.ok(offered !== undefined, `the git repository ${name} holds no plugin ${plugin}`);
  const manifestFile = path.join(
    repository.workTree,
    offered.path,
    ".claude-plugin",
    "plugin.json",
  );
  const manifest = JSON.parse(await readFile(manifestFile, "utf8")) as Record<string, unknown>;
  change(manifest);
  await writeFile(manifestFile, JSON.stringify(manifest));
  await pushGitRepository(repository.workTree, repository.gitHome);
  const revision = await runGit(repository.workTree, repository.gitHome, "rev-parse", "HEAD");
  world.recordGitRepository({ ...repository, revisions: [...repository.revisions, revision] });
  const published = await runGit(
    repository.bareRepository,
    repository.gitHome,
    "show",
    `main:${path.posix.join(offered.path, ".claude-plugin", "plugin.json")}`,
  );
  assert.deepStrictEqual(JSON.parse(published), manifest);
}

Given(
  "the git-source plugin {string} of the git repository {string} declares no version",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    await changePublishedManifest(this, plugin, name, (manifest) => {
      delete manifest.version;
    });
  },
);

Given(
  "the git-source plugin {string} of the git repository {string} declares the claude code range {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, range: string) {
    await changePublishedManifest(this, plugin, name, (manifest) => {
      manifest.engines = { "claude-code": range };
    });
  },
);

Given(
  "the git repository {string} has a revision only the tag {string} reaches, holding these plugins:",
  async function (this: ScenarioWorld, name: string, tag: string, table: DataTable) {
    const repository = await pushTagOnlyRevision(
      this.requireGitRepository(name),
      readRepositoryPlugins(table),
      tag,
    );
    this.recordGitRepository(repository);
    const { bareRepository, gitHome } = repository;
    assert.deepStrictEqual(
      [
        await runGit(bareRepository, gitHome, "rev-parse", `refs/tags/${tag}`),
        await runGit(bareRepository, gitHome, "branch", "--contains", `refs/tags/${tag}`),
      ],
      [repository.revisions.at(-1), ""],
    );
  },
);

/**
 * Sets `fields` on the source of the git plugin `plugin` that the marketplace
 * `name` offers, republishes the manifest, and asserts the entry it now holds.
 */
async function changeGitPluginSource(
  world: ScenarioWorld,
  name: string,
  plugin: string,
  fields: Record<string, string>,
): Promise<void> {
  const published = world.requirePublished(name);
  const manifest = JSON.parse(await readFile(published.manifestPath, "utf8")) as {
    plugins: Array<{ name: string; source: unknown }>;
  };
  const entry = manifest.plugins.find((candidate) => candidate.name === plugin);
  assert.ok(
    entry !== undefined && isPlainObject(entry.source),
    `the marketplace ${name} offers no git plugin ${plugin}`,
  );
  entry.source = { ...entry.source, ...fields };
  await rewritePublishedManifest(published, JSON.stringify(manifest, null, 2));
  const written = JSON.parse(await readFile(published.manifestPath, "utf8")) as typeof manifest;
  assert.deepStrictEqual(
    written.plugins.find((candidate) => candidate.name === plugin),
    entry,
  );
}

Given(
  "the marketplace {string} names the ref {string} for the plugin {string}",
  async function (this: ScenarioWorld, name: string, ref: string, plugin: string) {
    await changeGitPluginSource(this, name, plugin, { ref });
  },
);

// A sha no repository revision has, so the clone the install makes lacks it.
const ABSENT_COMMIT = "0123456789abcdef0123456789abcdef01234567";

Given(
  "the marketplace {string} pins the plugin {string} to a commit its repository lacks",
  async function (this: ScenarioWorld, name: string, plugin: string) {
    assert.strictEqual(this.gitRepositoryServing(plugin).revisions.includes(ABSENT_COMMIT), false);
    await changeGitPluginSource(this, name, plugin, { sha: ABSENT_COMMIT });
  },
);

Given(
  "the marketplace {string} pins the plugin {string} to the commit {string}",
  async function (this: ScenarioWorld, name: string, plugin: string, commit: string) {
    await changeGitPluginSource(this, name, plugin, { sha: expandTokens(commit, this.tokens) });
  },
);

// D-SG-10: a refresh moves a stale mirror to `plugin-clones-backup/<key>`
// before its new clone moves in. With the folder read-only, that rename fails
// with EACCES. The step makes the same rename of the scope's one mirror and
// records its message, and a run whose user bypasses permission bits fails
// here rather than passing.
Given(
  "the folder that holds the plugin mirrors of the {word} scope is read-only",
  async function (this: ScenarioWorld, scope: string) {
    const folder = pluginClonesFolderOf(this, scope);
    const mirrors = (await readdir(folder)).filter((entry) => MIRROR_KEY.test(entry));
    assert.strictEqual(mirrors.length, 1, `plugin mirrors of the ${scope} scope: ${mirrors}`);
    const [mirror = ""] = mirrors;
    const backup = path.join(path.dirname(folder), "plugin-clones-backup", mirror);
    await mkdir(path.dirname(backup), { recursive: true });
    this.onRelease(() => chmod(folder, 0o755));
    await chmod(folder, 0o555);
    assert.strictEqual((await stat(folder)).mode & 0o777, 0o555);
    await refusalMessage(writeFile(path.join(folder, "write-probe"), ""), "EACCES", "open");
    this.recordErrorMessage(
      "{read-only plugin mirror folder rename error}",
      await refusalMessage(rename(path.join(folder, mirror), backup), "EACCES", "rename"),
    );
  },
);

// SG-MIG-01, D-SG-11: an `isomorphic-git` clone records `core.symlinks=false`,
// `core.ignorecase=true`, `core.filemode=false`, and the wildcard fetch refspec
// `+refs/heads/*:refs/remotes/origin/*`; a per-commit copy copies them with the
// mirror's `.git`.
Given(
  "the plugin mirror of the git repository {string} in the {word} scope has the git settings an earlier version made",
  async function (this: ScenarioWorld, name: string, scope: string) {
    const { mirror, gitHome } = await repositoryMirror(this, name, scope);
    assert.deepStrictEqual(
      await giveEarlierVersionGitSettings(mirror, gitHome),
      EARLIER_VERSION_GIT_SETTINGS,
    );
  },
);

// D-SG-36: an earlier version cloned every plugin mirror with
// `--no-recurse-submodules`, so the mirror holds no module store and leaves
// each submodule directory empty.
Given(
  "the plugin mirror of the git repository {string} in the {word} scope has no submodules, as an earlier version cloned it",
  async function (this: ScenarioWorld, name: string, scope: string) {
    const { mirror, gitHome } = await repositoryMirror(this, name, scope);
    const submodules = await giveEarlierVersionSubmoduleState(mirror, gitHome);
    assert.notStrictEqual(submodules.length, 0, `${name} declares no submodule`);
    assert.deepStrictEqual(
      submodules.map(({ state }) => state),
      submodules.map(() => "not cloned"),
    );
  },
);

// D-SG-09, D-SG-39: an earlier version copied a git marketplace's `.git`
// and checked the tag out with no submodule step, under the per-commit key of
// the marketplace's canonical clone URL. A github marketplace's canonical URL
// is `https://github.com/<owner>/<repository>`.
Given(
  "the release tag {string} of the marketplace {string} has a copy in the {word} scope with no submodules, as an earlier version made it",
  async function (this: ScenarioWorld, tag: string, name: string, scope: string) {
    const published = this.requirePublished(name);
    if (published.kind !== "github") {
      assert.fail(`the marketplace ${name} is published as a ${published.kind} source, not github`);
    }

    const { owner, repository, bareRepository, gitHome } = published;
    const extensionRoot = path.join(this.scopeRoot(scope), "pi-claude-marketplace");
    const checkout = path.join(extensionRoot, "sources", name);
    const submodules = await writeEarlierVersionTagCopy({
      extensionRoot,
      canonicalUrl: `https://github.com/${owner}/${repository}`,
      repository: bareRepository,
      commit: await runGit(bareRepository, gitHome, "rev-parse", `${tag}^{commit}`),
      origin: await runGit(checkout, gitHome, "config", "--get", "remote.origin.url"),
      gitHome,
    });
    assert.notStrictEqual(submodules.length, 0, `${name} declares no submodule at ${tag}`);
    assert.deepStrictEqual(
      submodules.map(({ state }) => state),
      submodules.map(() => "not cloned"),
    );
  },
);

When(
  "the folder that holds the plugin mirrors of the {word} scope becomes writable again",
  async function (this: ScenarioWorld, scope: string) {
    const folder = pluginClonesFolderOf(this, scope);
    await chmod(folder, 0o755);
    assert.strictEqual((await stat(folder)).mode & 0o777, 0o755);
  },
);

Then(
  "the git-source plugin {string} installed in the {word} scope runs revision {int} of its repository",
  async function (this: ScenarioWorld, plugin: string, scope: string, revision: number) {
    const extensionRoot = path.join(this.scopeRoot(scope), "pi-claude-marketplace");
    const state = JSON.parse(await readFile(path.join(extensionRoot, "state.json"), "utf8")) as {
      readonly marketplaces: Record<string, { readonly plugins: Record<string, unknown> }>;
    };
    const records = Object.values(state.marketplaces).flatMap((marketplace) =>
      Object.entries(marketplace.plugins)
        .filter(([recorded]) => recorded === plugin)
        .map(([, record]) => record),
    );
    assert.strictEqual(records.length, 1, `records of ${plugin}: ${records.length}`);
    const [record] = records;
    const resolvedSource =
      isPlainObject(record) && "resolvedSource" in record ? record.resolvedSource : undefined;
    assert.ok(typeof resolvedSource === "string", `the record of ${plugin} names no source`);
    const clonesDirectory = path.join(extensionRoot, "plugin-clones");
    const [key = ""] = path.relative(clonesDirectory, resolvedSource).split(path.sep);
    assert.match(key, PER_COMMIT_KEY, `${plugin} runs from ${resolvedSource}`);
    const repository = this.gitRepositoryServing(plugin);
    assert.strictEqual(
      await runGit(path.join(clonesDirectory, key), repository.gitHome, "rev-parse", "HEAD"),
      repository.revisions[revision - 1],
    );
  },
);

Then(
  "the plugin mirror of the git repository {string} in the {word} scope holds these submodules:",
  async function (this: ScenarioWorld, name: string, scope: string, table: DataTable) {
    const { mirror, gitHome } = await repositoryMirror(this, name, scope);
    const submodules = await readCloneSubmodules(mirror, gitHome);
    assert.deepStrictEqual(
      [["path", "state"], ...submodules.map(({ path: at, state }) => [at, state])],
      table.raw(),
    );
  },
);
