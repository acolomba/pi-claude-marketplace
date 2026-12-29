/**
 * @fileoverview Steps that publish local marketplaces by source kind, or as
 * Claude Code's official marketplace on the git host, and add them to a
 * scope or record them as an earlier version added them, shared by every
 * marketplace verb.
 *
 * A scenario publishes a marketplace once, naming its source kind, and that
 * step offers no plugins. Stating the plugins it offers, with or without the
 * dependencies each declares, republishes it as the same kind, so a scenario
 * states the kind before the plugins, and the plugins before the marketplaces
 * they may depend on. A scenario can also state plugins that a url marketplace
 * offers from its own repository, as git-subdir sources at the url it names,
 * and tag the current commit of a url, github, or git-folder marketplace as a
 * plugin's release, `<plugin>--v<version>`, which a later publish moves past
 * (TAGS-01). A url or github marketplace can also hold a published git
 * repository as a submodule, or track a symbolic link, which a later publish
 * keeps (D-SG-39).
 */

import assert from "node:assert/strict";
import { readFile, rm, stat } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given } from "@cucumber/cucumber";

import { recordedMarketplace, recordLocalMarketplace } from "../../lib/earlier-version-state.ts";
import {
  offerGitPlugins,
  ownRepositoryEntry,
  readOwnRepositoryOffers,
} from "../../lib/git-plugin.ts";
import {
  assertPushedLink,
  assertPushedSubmodule,
  latestRevision,
  siblingUrl,
  writeMarketplaceLink,
  writeMarketplaceSubmodule,
} from "../../lib/git-submodules.ts";
import { runGit } from "../../lib/hermetic-git.ts";
import {
  numberedPlugins,
  numberedPluginsDescribed,
  numberedWords,
  readOfferedPlugins,
  readOfferedPluginsWithDependencies,
  readOfferedPluginsWithDescriptions,
  writeMarketplace,
} from "../../lib/path-marketplace.ts";
import { runCommand } from "../../lib/pi-commands.ts";
import {
  allowDependenciesOn,
  describeMarketplace,
  describeMarketplaceBranch,
  describeMarketplaceTag,
  invalidateManifest,
  publishAnthropicsMarketplace,
  publishExternalMarketplace,
  publishHostedMarketplace,
  publishMarketplace,
  publishOfficialMarketplace,
  publishOwnerMarketplace,
  removePublishedPlugin,
  removePublishedSource,
  republishMarketplace,
  requireFreeRoot,
  rewritePublishedManifest,
  setDefaultBranch,
  tagPublishedCommit,
  writePublishedMarketplaceFiles,
} from "../../lib/published-marketplace.ts";
import { expandTokens } from "../../lib/run-tokens.ts";

import type { OfferedPlugin } from "../../lib/path-marketplace.ts";
import type { GitPublication, SourceKind } from "../../lib/published-marketplace.ts";
import type { ScenarioWorld } from "../../support/world.ts";

/**
 * Commits the marketplace `name`, offering `plugins`, on a branch started from
 * `main`, tags that commit `tag`, pushes the tag alone, and deletes the
 * branch, so only the tag reaches the commit. Returns the commit.
 */
async function pushTagOnlyMarketplaceRevision(
  published: GitPublication,
  name: string,
  plugins: readonly OfferedPlugin[],
  tag: string,
): Promise<string> {
  const { root, gitHome, manifestPath } = published;
  const branch = `tag-only-${tag}`;
  await runGit(root, gitHome, "checkout", "-q", "-b", branch, "main");
  await writeMarketplace(root, name, plugins, manifestPath);
  await runGit(root, gitHome, "add", "-A");
  await runGit(root, gitHome, "commit", "-q", "-m", `publish ${tag}`);
  await runGit(root, gitHome, "tag", tag);
  const revision = await runGit(root, gitHome, "rev-parse", "HEAD");
  await runGit(root, gitHome, "push", "-q", "origin", `refs/tags/${tag}`);
  await runGit(root, gitHome, "checkout", "-q", "-f", "main");
  await runGit(root, gitHome, "branch", "-q", "-D", branch);
  return revision;
}

/** Republishes the marketplace `name` as its recorded kind, offering `plugins`. */
async function offer(
  world: ScenarioWorld,
  name: string,
  plugins: readonly OfferedPlugin[],
): Promise<void> {
  await republishMarketplace(world.requirePublished(name), name, plugins);
}

Given(
  "the marketplace {string} is published as a {source kind} source",
  async function (this: ScenarioWorld, name: string, kind: SourceKind) {
    if (this.publishedMarketplace(name) !== undefined) {
      assert.fail(`the marketplace ${name} is already published in this scenario`);
    }

    const root = await requireFreeRoot(this.publicationSites, name, kind);
    this.onRelease(() => rm(root, { recursive: true, force: true }));
    this.recordPublished(name, await publishMarketplace(this.publicationSites, name, kind, []));
  },
);

// D-PL5-33: Claude Code reads any https URL that names no git repository as a
// catalog, so the served file name may end in `.json` in any letter case.
Given(
  "the marketplace {string} is published as a hosted source served as {string}",
  async function (this: ScenarioWorld, name: string, file: string) {
    if (this.publishedMarketplace(name) !== undefined) {
      assert.fail(`the marketplace ${name} is already published in this scenario`);
    }

    const root = await requireFreeRoot(this.publicationSites, name, "hosted");
    this.onRelease(() => rm(root, { recursive: true, force: true }));
    const published = await publishHostedMarketplace(this.publicationSites, name, file);
    this.recordPublished(name, published);
    assert.strictEqual(published.source.endsWith(`/${name}/${file}`), true, published.source);
  },
);

/**
 * Publishes the marketplace `name` with `publish`, as a github source on the
 * git host, and records it for the scenario.
 */
async function publishGitHubRepository(
  world: ScenarioWorld,
  name: string,
  publish: typeof publishAnthropicsMarketplace,
): Promise<void> {
  if (world.publishedMarketplace(name) !== undefined) {
    assert.fail(`the marketplace ${name} is already published in this scenario`);
  }

  world.onRelease(() =>
    rm(path.join(world.marketplacesRoot, name), { recursive: true, force: true }),
  );
  const published = await publish(world.publicationSites, name);
  world.recordPublished(name, published);
  assert.strictEqual((await stat(published.bareRepository)).isDirectory(), true);
}

Given(
  "the marketplace {string} is published as the official marketplace",
  async function (this: ScenarioWorld, name: string) {
    await publishGitHubRepository(this, name, publishOfficialMarketplace);
  },
);

Given(
  "the marketplace {string} is published by the anthropics organization",
  async function (this: ScenarioWorld, name: string) {
    await publishGitHubRepository(this, name, publishAnthropicsMarketplace);
  },
);

Given(
  "the marketplace {string} is published as a github source of the owner {string}",
  async function (this: ScenarioWorld, name: string, owner: string) {
    await publishGitHubRepository(this, name, (sites, marketplace) =>
      publishOwnerMarketplace(sites, marketplace, owner),
    );
  },
);

Given(
  "the marketplace {string} is published as an external manifest",
  async function (this: ScenarioWorld, name: string) {
    assert.strictEqual(this.publishedMarketplace(name), undefined);
    const root = await requireFreeRoot(this.publicationSites, name, "file");
    this.onRelease(() => rm(root, { recursive: true, force: true }));
    this.recordPublished(name, await publishExternalMarketplace(this.marketplacesRoot, name));
  },
);

Given(
  "the marketplace {string} offers these plugins:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    await offer(this, name, readOfferedPlugins(table));
  },
);

Given(
  "the marketplace {string} offers {int} numbered plugins",
  async function (this: ScenarioWorld, name: string, count: number) {
    await offer(this, name, numberedPlugins(count));
  },
);

Given(
  "the marketplace {string} offers {int} numbered plugins, and {int} to {int} have a description",
  async function (this: ScenarioWorld, name: string, count: number, first: number, last: number) {
    await offer(this, name, numberedPluginsDescribed(count, first, last));
  },
);

Given(
  "the marketplace {string} offers {string} with a description of {int} numbered words",
  async function (this: ScenarioWorld, name: string, plugin: string, count: number) {
    await offer(this, name, [
      { name: plugin, version: "1.0.0", description: numberedWords(count) },
    ]);
  },
);

Given(
  "the marketplace {string} offers these plugins with dependencies:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    await offer(this, name, readOfferedPluginsWithDependencies(table));
  },
);

Given(
  "the marketplace {string} offers these plugins with descriptions:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    await offer(this, name, readOfferedPluginsWithDescriptions(table));
  },
);

// D-SG-09: the revision is recorded as one of the marketplace repository's
// own, so `{<name> revision <n>}` stands for the version a plugin of the
// marketplace records at the tag.
Given(
  "the marketplace {string} has a revision only the tag {string} reaches, offering these plugins:",
  async function (this: ScenarioWorld, name: string, tag: string, table: DataTable) {
    const published = this.requirePublished(name);
    if (published.kind !== "url" && published.kind !== "github") {
      assert.fail(`the marketplace ${name} is published as a ${published.kind} source, not git`);
    }

    const revision = await pushTagOnlyMarketplaceRevision(
      published,
      name,
      readOfferedPlugins(table),
      tag,
    );
    const { owner, root, bareRepository, gitHome } = published;
    const revisions = this.gitRepository(name)?.revisions ?? [];
    this.recordGitRepository({
      name,
      owner,
      workTree: root,
      bareRepository,
      gitHome,
      plugins: [],
      revisions: [...revisions, revision],
    });
    assert.deepStrictEqual(
      [
        await runGit(bareRepository, gitHome, "rev-parse", `refs/tags/${tag}^{commit}`),
        await runGit(bareRepository, gitHome, "branch", "--contains", revision),
      ],
      [revision, ""],
    );
  },
);

/**
 * Returns `url` without its trailing slashes and then one trailing `.git`, the
 * form a url marketplace's identity takes.
 */
function repositoryIdentity(url: string): string {
  let rest = url;
  while (rest.endsWith("/")) {
    rest = rest.slice(0, -1);
  }

  return rest.endsWith(".git") ? rest.slice(0, -".git".length) : rest;
}

// D-SEED-01: the marketplace publishes the plugins' files, then offers each
// one from its own repository, so a pinned entry names a commit that holds
// them. A github marketplace's identity names github.com, which no git-host
// url matches, so only a url marketplace offers its own repository.
Given(
  "the marketplace {string} offers these plugins from its own repository:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    const published = this.requirePublished(name);
    if (published.kind !== "url") {
      assert.fail(`the marketplace ${name} is published as a ${published.kind} source, not url`);
    }

    const offers = readOwnRepositoryOffers(table);
    await republishMarketplace(published, name, offers);
    const commit = await runGit(published.root, published.gitHome, "rev-parse", "HEAD");
    const entries = offers.map((offered) => {
      const url = expandTokens(offered.url, this.tokens);
      assert.strictEqual(repositoryIdentity(url), repositoryIdentity(published.source), url);
      return ownRepositoryEntry(offered, url, commit);
    });
    const republished = await readFile(published.manifestPath, "utf8");
    await rewritePublishedManifest(published, offerGitPlugins(republished, entries));
    // The republish offers exactly these plugins, so the entries are the whole list.
    const { plugins } = JSON.parse(await readFile(published.manifestPath, "utf8")) as {
      plugins: unknown;
    };
    assert.deepStrictEqual(plugins, entries);
  },
);

Given(
  "the marketplace {string} no longer holds the files of the plugin {string}",
  async function (this: ScenarioWorld, name: string, plugin: string) {
    const published = this.requirePublished(name);
    await removePublishedPlugin(published, plugin);
    await assert.rejects(stat(path.join(published.root, "plugins", plugin)), { code: "ENOENT" });
  },
);

Given(
  "the published source of the marketplace {string} is removed",
  async function (this: ScenarioWorld, name: string) {
    await removePublishedSource(this.requirePublished(name));
  },
);

Given(
  "the marketplace {string} has the description {string}",
  async function (this: ScenarioWorld, name: string, description: string) {
    await describeMarketplace(this.requirePublished(name), description);
  },
);

Given(
  "the branch {string} of the marketplace {string} has the description {string}",
  async function (this: ScenarioWorld, branch: string, name: string, description: string) {
    await describeMarketplaceBranch(this.requirePublished(name), branch, description);
  },
);

// D-SG-10: a tag that does not exist yet is created; a later description
// moves it to a new commit, as a maintainer who force-moves a release tag.
Given(
  "the tag {string} of the marketplace {string} has the description {string}",
  async function (this: ScenarioWorld, tag: string, name: string, description: string) {
    const { local, served } = await describeMarketplaceTag(
      this.requirePublished(name),
      tag,
      description,
    );
    assert.strictEqual(served, local);
  },
);

// D-SG-10: the branch becomes the HEAD the git host advertises.
Given(
  "the default branch of the marketplace {string} is {string}",
  async function (this: ScenarioWorld, name: string, branch: string) {
    assert.strictEqual(await setDefaultBranch(this.requirePublished(name), branch), branch);
  },
);

Given(
  "the marketplace {string} publishes this manifest:",
  async function (this: ScenarioWorld, name: string, text: string) {
    await rewritePublishedManifest(this.requirePublished(name), text);
  },
);

// Writes a file at the marketplace root, outside every `plugins/` folder,
// where a marketplace entry whose source is the root keeps its skills.
Given(
  "the marketplace {string} has the file {string} at its root with this text:",
  async function (this: ScenarioWorld, name: string, file: string, text: string) {
    const published = this.requirePublished(name);
    await writePublishedMarketplaceFiles(published, { [file]: text });
    assert.strictEqual(await readFile(path.join(published.root, file), "utf8"), text);
  },
);

Given(
  "the marketplace {string} allows dependencies on the marketplace {string}",
  async function (this: ScenarioWorld, name: string, target: string) {
    await allowDependenciesOn(this.requirePublished(name), target);
  },
);

Given(
  "the marketplace {string} is added to the {word} scope",
  async function (this: ScenarioWorld, name: string, scope: string) {
    const { source } = this.requirePublished(name);
    const payload = await runCommand(
      this.pi,
      `/claude:plugin marketplace add ${source} --scope ${scope}`,
    );
    assert.strictEqual(payload.severity, "info", JSON.stringify(payload));
  },
);

Given(
  "the installation record of the {word} scope holds the marketplace {string} from its local directory",
  async function (this: ScenarioWorld, scope: string, name: string) {
    const published = this.requirePublished(name);
    if (published.kind !== "dir") {
      assert.fail(`the marketplace ${name} is published as a ${published.kind} source, not dir`);
    }

    const scopeRoot = this.scopeRoot(scope);
    const record = await recordLocalMarketplace({
      scopeRoot,
      scope,
      projectDir: this.tokens.projectDir,
      name,
      published,
    });
    assert.deepStrictEqual(await recordedMarketplace(scopeRoot, name), record);
  },
);

Given(
  "the manifest of the marketplace {string} has become invalid",
  async function (this: ScenarioWorld, name: string) {
    await invalidateManifest(name, this.requirePublished(name), "schema-invalid");
  },
);

Given(
  "the manifest of the marketplace {string} is no longer valid json",
  async function (this: ScenarioWorld, name: string) {
    await invalidateManifest(name, this.requirePublished(name), "malformed");
  },
);

Given(
  "the marketplace {string} source is repaired with a changed valid manifest",
  async function (this: ScenarioWorld, name: string) {
    await rewritePublishedManifest(
      this.requirePublished(name),
      JSON.stringify({
        name,
        owner: { name: "features" },
        plugins: [],
        description: "Repaired marketplace",
      }),
    );
  },
);

// TAGS-01: a release tag of a plugin the marketplace offers from a relative
// path names the marketplace repository's own commit, `<plugin>--v<version>`.
// A url or github marketplace pushes the tag to the git host, and a git-folder
// marketplace keeps it in the folder the user added (TAGS-03).
Given(
  "the marketplace {string} tags its current commit {string}",
  async function (this: ScenarioWorld, name: string, tag: string) {
    const commit = await tagPublishedCommit(this.requirePublished(name), tag);
    this.recordMarketplaceTag(name, tag, commit);
  },
);

/** The git publication of the marketplace `name`, failing for any other kind. */
function requireGitPublication(world: ScenarioWorld, name: string): GitPublication {
  const published = world.requirePublished(name);
  if (published.kind !== "url" && published.kind !== "github") {
    assert.fail(`the marketplace ${name} is published as a ${published.kind} source, not git`);
  }

  return published;
}

/**
 * Writes a submodule of the git marketplace `name` at `at` with the
 * `.gitmodules` URL `url` and a gitlink to `commit`, and checks that the
 * marketplace's repository holds it.
 */
async function writeSubmoduleOf(
  world: ScenarioWorld,
  name: string,
  at: string,
  submodule: { readonly url: string; readonly commit: string },
): Promise<void> {
  const published = requireGitPublication(world, name);
  await writeMarketplaceSubmodule(published, at, submodule.url, submodule.commit);
  await assertPushedSubmodule(published, at, submodule.url, submodule.commit);
}

// D-SG-39: the marketplace's `.gitmodules` names the repository by the
// relative URL `../<name>.git`, which git resolves against the marketplace's
// own URL, under a url source and under the GitHub base override alike.
Given(
  "the marketplace {string} holds the git repository {string} as a submodule at {string}",
  async function (this: ScenarioWorld, name: string, child: string, at: string) {
    const attached = this.requireGitRepository(child);
    assert.strictEqual(attached.owner, requireGitPublication(this, name).owner);
    await writeSubmoduleOf(this, name, at, {
      url: siblingUrl(child),
      commit: latestRevision(attached),
    });
  },
);

// D-SG-38, D-SG-39: the `.gitmodules` URL is the absolute path of the child's
// bare repository on disk, which git refuses for a submodule.
Given(
  "the marketplace {string} holds the git repository {string} as a submodule at {string}, named by its absolute path",
  async function (this: ScenarioWorld, name: string, child: string, at: string) {
    const attached = this.requireGitRepository(child);
    await writeSubmoduleOf(this, name, at, {
      url: attached.bareRepository,
      commit: latestRevision(attached),
    });
  },
);

// D-SG-39: the gitlink names, by its relative URL, a repository of the
// marketplace's owner that the git host does not serve, at the marketplace's
// own current commit.
Given(
  "the marketplace {string} holds a submodule at {string} from the git repository {string}, which the git host does not have",
  async function (this: ScenarioWorld, name: string, at: string, child: string) {
    assert.strictEqual(this.gitRepository(child), undefined);
    await assert.rejects(stat(this.gitHost.repositoryPath(child)), { code: "ENOENT" });
    const { root, gitHome } = requireGitPublication(this, name);
    await writeSubmoduleOf(this, name, at, {
      url: siblingUrl(child),
      commit: await runGit(root, gitHome, "rev-parse", "HEAD"),
    });
  },
);

// D-SG-39: a symbolic link the git marketplace tracks, whose target git
// records as written, such as a relative path into one of its submodules.
Given(
  "the marketplace {string} has a link at {string} to {string}",
  async function (this: ScenarioWorld, name: string, at: string, target: string) {
    const published = requireGitPublication(this, name);
    await writeMarketplaceLink(published, at, target);
    await assertPushedLink(published, at, target);
  },
);
