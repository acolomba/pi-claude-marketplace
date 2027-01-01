/**
 * @fileoverview Steps that publish plugins, shared by every plugin verb: the
 * plugins a git repository on the git host holds, the plugins a marketplace
 * offers from those repositories, the skill repositories a repository holds
 * as submodules, the planted submodules that git refuses or cannot fetch, and
 * the changes to a plugin a marketplace already offers.
 *
 * The first statement of a git repository's plugins, or of a skill
 * repository's skills, publishes it, and each later one publishes a new
 * revision. A marketplace offers git plugins after
 * the repositories hold them. A step that changes a plugin the marketplace
 * already offers, such as giving it a component Pi does not support, an
 * agent, or an executable file, follows the plugins the marketplace offers.
 * One `Then` reads the file outside a marketplace that a published plugin's
 * manifest links to, which only that publishing step writes. The other checks
 * that the command of a planted submodule URL never wrote its file.
 */

import assert from "node:assert/strict";
import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  readlink,
  rm,
  stat,
} from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import {
  gitPluginEntry,
  offerGitPlugins,
  publishPluginRepository,
  pushLinkedManifest,
  pushLinkedSkillFile,
  pushPluginRepository,
  readGitPluginOffers,
  readRepositoryPlugins,
  repositoryPluginRoot,
} from "../../lib/git-plugin.ts";
import {
  assertPushedSubmodule,
  attachSubmodule,
  attachSubmoduleByPath,
  COMMAND_SUBMODULE_URL,
  latestRevision,
  plantSubmodule,
  publishSkillRepository,
  pushSkillRepository,
  readRepositorySkills,
  siblingUrl,
  SUBMODULE_COMMAND_MARKER,
  submoduleEntries,
} from "../../lib/git-submodules.ts";
import { runFailingGit, runGit } from "../../lib/hermetic-git.ts";
import { LINKED_SKILL_TARGET } from "../../lib/path-marketplace.ts";
import { pdfDocument } from "../../lib/pdf-document.ts";
import {
  linkPublishedManifest,
  linkPublishedSkillFile,
  publishAgent,
  publishOutputStyle,
  publishReadOnlySkillDirectory,
  readOnlySkillRemovalError,
  removePublishedOutputStyle,
  removePublishedPluginManifest,
  restoreDirectoryWrites,
  rewritePublishedManifest,
  writePublishedPluginFile,
  writePublishedPluginFiles,
} from "../../lib/published-marketplace.ts";
import { READ_ONLY_SKILL_REMOVAL_ERROR_TOKEN } from "../../lib/run-tokens.ts";

import type { GitPluginRepository, RepositoryPlugin } from "../../lib/git-plugin.ts";
import type { RepositorySkill } from "../../lib/git-submodules.ts";
import type { PublishedMarketplace } from "../../lib/published-marketplace.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// The work trees of plugin repositories live apart from the marketplaces, so
// a repository and a marketplace never share one.
const PLUGIN_REPOSITORIES_DIRECTORY = "plugin-repositories";

/**
 * Publishes the git repository `name` holding `plugins` the first time a
 * scenario names it, in a work tree its release removes, and pushes a new
 * revision of it every later time.
 */
async function publishRepositoryRevision(
  world: ScenarioWorld,
  name: string,
  plugins: readonly RepositoryPlugin[],
): Promise<GitPluginRepository> {
  const recorded = world.gitRepository(name);
  if (recorded !== undefined) {
    return pushPluginRepository(recorded, plugins);
  }

  const workTree = path.join(world.tokens.home, PLUGIN_REPOSITORIES_DIRECTORY, name);
  world.onRelease(() => rm(workTree, { recursive: true, force: true }));
  return publishPluginRepository(world.gitHost, workTree, name, plugins);
}

Given(
  "the git repository {string} holds these plugins:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    const repository = await publishRepositoryRevision(this, name, readRepositoryPlugins(table));
    this.recordGitRepository(repository);
    assert.strictEqual(
      await runGit(repository.bareRepository, repository.gitHome, "rev-parse", "main"),
      repository.revisions.at(-1),
    );
  },
);

Given(
  "the git repository {string} holds these plugins with no manifest:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    const plugins = readRepositoryPlugins(table).map((plugin) => ({
      ...plugin,
      withoutManifest: true as const,
    }));
    const repository = await publishRepositoryRevision(this, name, plugins);
    this.recordGitRepository(repository);
    const pushed = await Promise.all(
      plugins.map((plugin) =>
        runGit(
          repository.bareRepository,
          repository.gitHome,
          "ls-tree",
          "main",
          "--",
          path.posix.join(plugin.path, ".claude-plugin", "plugin.json"),
        ),
      ),
    );
    assert.deepStrictEqual(
      pushed,
      plugins.map(() => ""),
      `a plugin of ${name} still has a pushed manifest`,
    );
  },
);

/**
 * Publishes the skill repository `name` holding `skills` the first time a
 * scenario names it, in a work tree its release removes, and pushes a new
 * revision of it every later time.
 */
async function publishSkillRevision(
  world: ScenarioWorld,
  name: string,
  skills: readonly RepositorySkill[],
): Promise<GitPluginRepository> {
  const recorded = world.gitRepository(name);
  if (recorded !== undefined) {
    return pushSkillRepository(recorded, skills);
  }

  const workTree = path.join(world.tokens.home, PLUGIN_REPOSITORIES_DIRECTORY, name);
  world.onRelease(() => rm(workTree, { recursive: true, force: true }));
  return publishSkillRepository(world.gitHost, workTree, name, skills);
}

// D-SG-36: a skill repository is published beside the plugin repositories
// and recorded with them, so a later step can attach it. A later statement
// publishes a new revision that keeps the repository's own submodules, so
// attaching it again moves the gitlink of its parent.
Given(
  "the git repository {string} holds these skills:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    const skills = readRepositorySkills(table);
    const repository = await publishSkillRevision(this, name, skills);
    this.recordGitRepository(repository);
    const pushed = await runGit(
      repository.bareRepository,
      repository.gitHome,
      "ls-tree",
      "-r",
      "--name-only",
      "main",
    );
    assert.deepStrictEqual(
      pushed.split("\n").sort(),
      [
        ...skills.map((skill) => path.posix.join(skill.path, "SKILL.md")),
        ...(await submoduleEntries(repository)),
      ].sort(),
    );
  },
);

Given(
  "the git repository {string} holds the git repository {string} as a submodule at {string}",
  async function (this: ScenarioWorld, parent: string, child: string, at: string) {
    const attached = this.requireGitRepository(child);
    const repository = await attachSubmodule(this.requireGitRepository(parent), attached, at);
    this.recordGitRepository(repository);
    await assertPushedSubmodule(repository, at, siblingUrl(child), latestRevision(attached));
  },
);

// D-SG-38: the `.gitmodules` URL is the absolute path of the child's bare
// repository on disk, which git refuses for a submodule when Pi clones the
// parent.
Given(
  "the git repository {string} holds the git repository {string} as a submodule at {string}, named by its absolute path",
  async function (this: ScenarioWorld, parent: string, child: string, at: string) {
    const attached = this.requireGitRepository(child);
    const repository = await attachSubmoduleByPath(this.requireGitRepository(parent), attached, at);
    this.recordGitRepository(repository);
    await assertPushedSubmodule(repository, at, attached.bareRepository, latestRevision(attached));
  },
);

/**
 * Plants a submodule of the git repository `parent` at `at` whose
 * `.gitmodules` URL is `url` and whose gitlink records a commit of `parent`
 * itself, which no other repository holds, records the new revision, and
 * checks that it was pushed.
 */
async function plantSubmoduleRevision(
  world: ScenarioWorld,
  parent: string,
  at: string,
  url: string,
): Promise<void> {
  const published = world.requireGitRepository(parent);
  const repository = await plantSubmodule(published, at, url);
  world.recordGitRepository(repository);
  await assertPushedSubmodule(repository, at, url, latestRevision(published));
}

// D-SG-38: the `.gitmodules` URL is written as the scenario gives it.
Given(
  "the git repository {string} holds a submodule at {string} with the url {string}",
  async function (this: ScenarioWorld, parent: string, at: string, url: string) {
    await plantSubmoduleRevision(this, parent, at, url);
  },
);

// The gitlink names the child by its relative URL, as an attached
// submodule does, but records a commit of the parent, which the child's
// repository does not hold.
Given(
  "the git repository {string} holds the git repository {string} as a submodule at {string}, at a commit it does not hold",
  async function (this: ScenarioWorld, parent: string, child: string, at: string) {
    const attached = this.requireGitRepository(child);
    const commit = latestRevision(this.requireGitRepository(parent));
    await runFailingGit(attached.bareRepository, attached.gitHome, {}, "cat-file", "-e", commit);
    await plantSubmoduleRevision(this, parent, at, siblingUrl(child));
  },
);

// The gitlink names, by its relative URL, a repository of the
// parent's owner that the git host does not serve.
Given(
  "the git repository {string} holds a submodule at {string} from the git repository {string}, which the git host does not have",
  async function (this: ScenarioWorld, parent: string, at: string, child: string) {
    assert.strictEqual(this.gitRepository(child), undefined);
    await assert.rejects(stat(this.gitHost.repositoryPath(child)), { code: "ENOENT" });
    await plantSubmoduleRevision(this, parent, at, siblingUrl(child));
  },
);

// D-SG-38: the `.gitmodules` URL is an `ext::` command that would
// write a file in Pi's home directory. No such file may exist beforehand.
Given(
  "the git repository {string} holds a submodule at {string} whose url runs a command",
  async function (this: ScenarioWorld, parent: string, at: string) {
    await assert.rejects(stat(path.join(this.tokens.home, SUBMODULE_COMMAND_MARKER)), {
      code: "ENOENT",
    });
    await plantSubmoduleRevision(this, parent, at, COMMAND_SUBMODULE_URL);
  },
);

// Files that a plugin's manifest links to from outside its repository live
// apart from the work trees, which a later revision replaces.
const LINKED_MANIFESTS_DIRECTORY = "linked-manifests";

/**
 * Asserts that `file`, inside the work tree of `published`, is a symbolic
 * link, and that the `main` branch of its bare repository holds it as a link.
 */
async function assertPushedLink(
  published: {
    readonly workTree: string;
    readonly bareRepository: string;
    readonly gitHome: string;
  },
  file: string,
): Promise<void> {
  const { workTree, bareRepository, gitHome } = published;
  const relative = path.relative(workTree, file).split(path.sep).join("/");
  assert.strictEqual((await lstat(file)).isSymbolicLink(), true, `${relative} is not a link`);
  const entry = await runGit(bareRepository, gitHome, "ls-tree", "main", "--", relative);
  assert.strictEqual(entry.split(" ")[0], "120000", `${relative} is not a pushed link`);
}

/**
 * Pushes the manifest of the plugin `plugin` of the git repository `name` as
 * a link to `target`, records the revision, and checks that the work tree and
 * the pushed revision both hold the manifest as a link.
 */
async function pushLinkedManifestRevision(
  world: ScenarioWorld,
  name: string,
  plugin: string,
  target: string,
): Promise<void> {
  const repository = await pushLinkedManifest(world.requireGitRepository(name), plugin, target);
  world.recordGitRepository(repository);
  await assertPushedLink(
    repository,
    path.join(repositoryPluginRoot(repository, plugin), ".claude-plugin", "plugin.json"),
  );
}

Given(
  "the git repository {string} links the manifest of the plugin {string} to a file inside the plugin",
  async function (this: ScenarioWorld, name: string, plugin: string) {
    const pluginRoot = repositoryPluginRoot(this.requireGitRepository(name), plugin);
    await pushLinkedManifestRevision(this, name, plugin, path.join(pluginRoot, "manifest.json"));
  },
);

Given(
  "the git repository {string} links the manifest of the plugin {string} to a file outside the repository",
  async function (this: ScenarioWorld, name: string, plugin: string) {
    const directory = path.join(this.tokens.home, LINKED_MANIFESTS_DIRECTORY, name);
    this.onRelease(() => rm(directory, { recursive: true, force: true }));
    await mkdir(directory, { recursive: true });
    await pushLinkedManifestRevision(this, name, plugin, path.join(directory, "plugin.json"));
  },
);

// D-SG-11, SG-MIG-01: the revision commits the link, so a mirror holds a link
// that a copy writes as a link, or as a text file when the copy keeps the git
// settings of a mirror an earlier version made.
Given(
  "the plugin {string} of the git repository {string} links a file of its skill to another file of the skill",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const { repository, link } = await pushLinkedSkillFile(this.requireGitRepository(name), plugin);
    this.recordGitRepository(repository);
    assert.strictEqual(await readlink(link), LINKED_SKILL_TARGET);
    await assertPushedLink(repository, link);
  },
);

Given(
  "the marketplace {string} offers these plugins from git repositories:",
  async function (this: ScenarioWorld, name: string, table: DataTable) {
    const published = this.requirePublished(name);
    const entries = readGitPluginOffers(table).map((offer) =>
      gitPluginEntry(offer, this.requireGitRepository(offer.repository), this.gitHost),
    );
    const text = await readFile(published.manifestPath, "utf8");
    await rewritePublishedManifest(published, offerGitPlugins(text, entries));
    const manifest = JSON.parse(await readFile(published.manifestPath, "utf8")) as {
      plugins: Array<{ name: string }>;
    };
    assert.deepStrictEqual(
      entries.map((entry) => manifest.plugins.find((plugin) => plugin.name === entry.name)),
      entries,
    );
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has a skill with malformed frontmatter",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const published = this.requirePublished(name);
    const file = path.join("skills", `${plugin}-skill`, "SKILL.md");
    const text = "---\nname: 'one' two\n---\nBody.\n";
    await writePublishedPluginFiles(published, plugin, { [file]: text });
    assert.strictEqual(
      await readFile(path.join(published.root, "plugins", plugin, file), "utf8"),
      text,
    );
  },
);

// D-SG-11, SG-MIG-01: a git publication commits the link, so its clone holds
// a link that system git writes as a link, or as a text file in a clone whose
// settings an earlier version made.
Given(
  "the published plugin {string} of the marketplace {string} links a file of its skill to another file of the skill",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const published = this.requirePublished(name);
    const link = await linkPublishedSkillFile(published, plugin);
    assert.strictEqual(await readlink(link), LINKED_SKILL_TARGET);
    if (published.kind === "url" || published.kind === "github") {
      await assertPushedLink({ ...published, workTree: published.root }, link);
    }
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has an output style",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const file = await publishOutputStyle(this.requirePublished(name), plugin);
    assert.strictEqual((await stat(file)).isFile(), true, `${file} is not a file`);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} links its manifest to a file outside the marketplace",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const published = this.requirePublished(name);
    const directory = path.join(this.tokens.home, LINKED_MANIFESTS_DIRECTORY, name);
    this.onRelease(() => rm(directory, { recursive: true, force: true }));
    const manifest = await linkPublishedManifest(
      published,
      plugin,
      path.join(directory, `${plugin}.json`),
    );
    assert.strictEqual((await lstat(manifest)).isSymbolicLink(), true, `${manifest} is not a link`);
    const relative = path.relative(published.root, await readlink(manifest));
    assert.strictEqual(
      relative.startsWith(`..${path.sep}`),
      true,
      `the manifest link of ${plugin} stays inside the marketplace ${name}`,
    );
  },
);

Given(
  "the published plugin {string} of the marketplace {string} no longer has an output style",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const directory = await removePublishedOutputStyle(this.requirePublished(name), plugin);
    await assert.rejects(stat(directory), { code: "ENOENT" }, `${directory} still exists`);
  },
);

// Both agents declare the same name, so the install keeps the first and
// skips the second (D-07).
Given(
  "the published plugin {string} of the marketplace {string} has two agents named {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, agent: string) {
    const published = this.requirePublished(name);
    const agentText = (description: string): string =>
      `---\nname: ${agent}\ndescription: ${description}\n---\n\n${description}\n`;
    const first = await writePublishedPluginFile(
      published,
      plugin,
      path.join("agents", "first.md"),
      agentText("The first agent."),
    );
    const second = await writePublishedPluginFile(
      published,
      plugin,
      path.join("agents", "second.md"),
      agentText("The second agent."),
    );
    assert.deepStrictEqual(
      [await readFile(first, "utf8"), await readFile(second, "utf8")],
      [agentText("The first agent."), agentText("The second agent.")],
    );
  },
);

// A Pi agent has no color, so staging drops the field and says so in a
// hygiene warning (D-PL1-02): a staging warning that skips nothing.
Given(
  "the published plugin {string} of the marketplace {string} has an agent {string} that sets a color",
  async function (this: ScenarioWorld, plugin: string, name: string, agent: string) {
    const text = `---\nname: ${agent}\ndescription: The ${agent} agent.\ncolor: blue\n---\n\nThe ${agent} agent.\n`;
    const file = await writePublishedPluginFile(
      this.requirePublished(name),
      plugin,
      path.join("agents", `${agent}.md`),
      text,
    );
    assert.strictEqual(await readFile(file, "utf8"), text);
  },
);

// The generated name of `skills/skill` is `<plugin>-skill`, the name of the
// plugin's own skill, and `<plugin>-skill/` sorts first, so the install keeps
// that one and skips the new one.
Given(
  "the published plugin {string} of the marketplace {string} has a second skill whose name collides with its first",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const text = "---\nname: skill\ndescription: A colliding skill.\n---\n\nColliding.\n";
    const file = await writePublishedPluginFile(
      this.requirePublished(name),
      plugin,
      path.join("skills", "skill", "SKILL.md"),
      text,
    );
    assert.strictEqual(await readFile(file, "utf8"), text);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has a read-only skill directory",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const published = this.requirePublished(name);
    const scratch = await mkdtemp(path.join(this.tokens.home, "skill-removal-"));
    this.onRelease(() => rm(scratch, { recursive: true, force: true }));
    // Releases run most recent first, so the restore runs before every removal
    // registered so far, including one of a read-only copy Pi leaves behind.
    const { home, agentDir, projectDir } = this.tokens;
    this.onRelease(() => restoreDirectoryWrites([home, agentDir, projectDir]));
    const directory = await publishReadOnlySkillDirectory(published, plugin);
    assert.strictEqual((await stat(directory)).mode & 0o777, 0o555);
    assert.deepStrictEqual(await readdir(directory), ["data.txt"]);
    const error = await readOnlySkillRemovalError(published, plugin, scratch);
    assert.deepStrictEqual([error.code, error.syscall], ["EACCES", "unlink"]);
    this.recordErrorMessage(READ_ONLY_SKILL_REMOVAL_ERROR_TOKEN, error.message);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has the agent {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, agent: string) {
    const file = await publishAgent(this.requirePublished(name), plugin, agent);
    assert.strictEqual((await stat(file)).isFile(), true, `${file} is not a file`);
  },
);

// D-CF6-01: with no plugin.json, Claude Code reads the marketplace entry as
// the plugin's manifest.
Given(
  "the published plugin {string} of the marketplace {string} has no plugin.json",
  async function (this: ScenarioWorld, plugin: string, name: string) {
    const file = await removePublishedPluginManifest(this.requirePublished(name), plugin);
    await assert.rejects(stat(file), { code: "ENOENT" });
  },
);

/**
 * Writes `text` to the file `file` of the published plugin `plugin`,
 * replacing one that exists, reads it back, and returns its path.
 */
async function writePluginText(
  published: PublishedMarketplace,
  plugin: string,
  file: string,
  text: string,
): Promise<string> {
  await writePublishedPluginFiles(published, plugin, { [file]: text });
  const target = path.join(published.root, "plugins", plugin, file);
  assert.strictEqual(await readFile(target, "utf8"), text);
  return target;
}

// Writes any file of a published plugin by its path, replacing one that
// exists, such as the plugin's own `.claude-plugin/plugin.json`.
Given(
  "the published plugin {string} of the marketplace {string} has the file {string} with this text:",
  async function (this: ScenarioWorld, plugin: string, name: string, file: string, text: string) {
    await writePluginText(this.requirePublished(name), plugin, file, text);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has the pdf {string} with one page per line:",
  async function (this: ScenarioWorld, plugin: string, name: string, file: string, text: string) {
    await writePluginText(this.requirePublished(name), plugin, file, pdfDocument(text.split("\n")));
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has the pdf {string} padded to {int} bytes",
  async function (this: ScenarioWorld, plugin: string, name: string, file: string, bytes: number) {
    const pdf = pdfDocument(["Oversized."]);
    const padded = pdf.replace("startxref", " ".repeat(bytes - pdf.length) + "startxref");
    assert.equal(Buffer.byteLength(padded), bytes);
    await writePluginText(this.requirePublished(name), plugin, file, padded);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has the png image {string}",
  async function (this: ScenarioWorld, plugin: string, name: string, file: string) {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQI12P4z8DwHwAFAAH/cpxSZwAAAABJRU5ErkJggg==",
      "base64",
    );
    const target = await writePublishedPluginFile(this.requirePublished(name), plugin, file, png);
    assert.deepStrictEqual(await readFile(target), png);
  },
);

// D-PG10-17: an executable file of a published plugin, such as `bin/hello`.
// A git publication commits the file before the mode changes, so its clone
// would not carry the mode.
Given(
  "the published plugin {string} of the marketplace {string} has the executable file {string} with this text:",
  async function (this: ScenarioWorld, plugin: string, name: string, file: string, text: string) {
    const published = this.requirePublished(name);
    if (published.kind !== "dir" && published.kind !== "file") {
      throw new Error(`an executable file needs a dir or file publication, not ${published.kind}`);
    }

    const target = await writePluginText(published, plugin, file, text);
    await chmod(target, 0o755);
    assert.strictEqual((await stat(target)).mode & 0o777, 0o755);
  },
);

// D-PL2-17, D-PL2-24: a refused manifest is read through its link only to
// decide the refusal, so the file outside keeps the text the publication wrote.
Then(
  "the file outside the marketplace that the published plugin {string} of the marketplace {string} links its manifest to holds this text:",
  async function (this: ScenarioWorld, plugin: string, name: string, text: string) {
    const target = path.join(this.tokens.home, LINKED_MANIFESTS_DIRECTORY, name, `${plugin}.json`);
    assert.strictEqual(await readFile(target, "utf8"), text);
  },
);

// D-SG-38: the command of a submodule URL never ran, so the file it
// would write in Pi's home directory does not exist.
Then("the command of the submodule url has not run", async function (this: ScenarioWorld) {
  await assert.rejects(stat(path.join(this.tokens.home, SUBMODULE_COMMAND_MARKER)), {
    code: "ENOENT",
  });
});
