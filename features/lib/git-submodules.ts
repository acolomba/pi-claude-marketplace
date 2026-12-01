/**
 * @fileoverview Submodule repositories on the git host, and the gitlinks that
 * attach them to a plugin repository or to another submodule repository.
 *
 * A skill repository is a work tree under the sandbox HOME that holds skill
 * directories, each at a path inside it or at its root, published as a bare
 * repository the git host serves beside the plugin repositories. A later
 * revision replaces its skill files and keeps its `.gitmodules` and gitlinks,
 * so a parent that attaches it again moves its gitlink there. Attaching a
 * published repository to another at a path writes the parent's `.gitmodules`
 * with `git config -f`, records the child's latest revision there as a gitlink
 * with `git update-index --cacheinfo 160000`, in place of whatever the parent
 * held at that path, then commits and pushes a new revision of the parent.
 * The gitlink names its repository by the relative URL `../<name>.git`, which
 * git resolves against the parent's own URL, so it reaches the git host under
 * a `url` source and under the GitHub base override alike (D-SG-36). A planted
 * submodule is written the same way with a URL that git refuses or cannot
 * fetch when Pi clones the parent, such as the absolute path of a repository
 * on disk, a `file://` URL, or an `ext::` command, or with a commit its
 * repository lacks (D-SG-38). A published git marketplace takes a submodule
 * the same way, and keeps an empty directory at its path, so a later publish
 * of the marketplace's files keeps the gitlink (D-SG-39). A published git
 * marketplace can also track a symbolic link, whose target git records as
 * written. No git here clones a submodule, so none needs
 * `protocol.file.allow`.
 */

import assert from "node:assert/strict";
import { mkdir, stat, symlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { publishGitRepository } from "./git-marketplace.ts";
import { runGit } from "./hermetic-git.ts";
import { requireColumns } from "./path-marketplace.ts";
import { skillFileText } from "./skill-files.ts";

import type { GitPluginRepository } from "./git-plugin.ts";
import type { GitRepositoryHost } from "./published-marketplace.ts";
import type { DataTable } from "@cucumber/cucumber";

/** One skill a skill repository holds, at `path` inside it; an empty path is the root. */
export interface RepositorySkill {
  readonly name: string;
  readonly description: string;
  readonly path: string;
}

const SKILL_COLUMNS = ["name", "description", "path"] as const;

/** Returns `text` unless it is absolute or climbs out with `..`, which throws. */
function insidePath(text: string): string {
  if (path.posix.isAbsolute(text) || text.split("/").includes("..")) {
    throw new Error(`the path ${text} is not a path inside the repository`);
  }

  return text;
}

/**
 * Reads a `| name | description | path |` table, throwing on a missing or
 * unknown column, on a path that is absolute or climbs out with `..`, and on
 * two skills at one path.
 */
export function readRepositorySkills(table: DataTable): RepositorySkill[] {
  requireColumns(table, SKILL_COLUMNS);
  const skills = table.hashes().map((row) => ({
    name: String(row.name),
    description: String(row.description),
    path: insidePath(String(row.path)),
  }));
  const paths = skills.map((skill) => skill.path);
  if (new Set(paths).size !== paths.length) {
    throw new Error(`two skills share a path in ${JSON.stringify(paths)}`);
  }

  return skills;
}

/** The file of `skill`, relative to its repository. */
function skillFile(skill: RepositorySkill): string {
  return path.posix.join(skill.path, "SKILL.md");
}

/** Writes each of `skills` in the work tree `workTree` as `<path>/SKILL.md`. */
async function writeSkills(workTree: string, skills: readonly RepositorySkill[]): Promise<void> {
  await Promise.all(
    skills.map(async (skill) => {
      const directory = path.join(workTree, skill.path);
      await mkdir(directory, { recursive: true });
      await writeFile(
        path.join(directory, "SKILL.md"),
        skillFileText({
          name: skill.name,
          description: skill.description,
          body: `The skill ${skill.name}.`,
        }),
      );
    }),
  );
}

/**
 * Writes `skills` in the work tree `workTree`, each as `<path>/SKILL.md`, and
 * publishes them as the git repository `name` of the host's default owner,
 * failing when the host already serves a repository there. Returns the
 * repository, which holds no plugin, with its one revision.
 */
export async function publishSkillRepository(
  host: GitRepositoryHost,
  workTree: string,
  name: string,
  skills: readonly RepositorySkill[],
): Promise<GitPluginRepository> {
  const bareRepository = host.repositoryPath(name);
  await assert.rejects(
    stat(bareRepository),
    { code: "ENOENT" },
    `the git host already serves ${host.repositoryShorthand(name)}`,
  );
  await writeSkills(workTree, skills);
  await publishGitRepository(workTree, bareRepository, host.gitHome);
  return {
    name,
    owner: host.defaultOwner,
    workTree,
    bareRepository,
    gitHome: host.gitHome,
    plugins: [],
    revisions: [await runGit(workTree, host.gitHome, "rev-parse", "HEAD")],
  };
}

/** The mode git records for a gitlink, the entry of a submodule. */
const GITLINK_MODE = "160000";

/** One entry of a repository's index: its mode and its path. */
interface IndexEntry {
  readonly mode: string;
  readonly path: string;
}

/** Reads the index of the work tree `workTree` with `git ls-files -s -z`. */
async function indexEntries(workTree: string, gitHome: string): Promise<IndexEntry[]> {
  const listed = await runGit(workTree, gitHome, "ls-files", "-s", "-z");
  return listed
    .split("\0")
    .filter((line) => line !== "")
    .map((line) => {
      const tab = line.indexOf("\t");
      return { mode: line.slice(0, line.indexOf(" ")), path: line.slice(tab + 1) };
    });
}

/**
 * Returns the paths the published repository `repository` holds besides its
 * skill files: its `.gitmodules` and its gitlinks.
 */
export async function submoduleEntries(repository: GitPluginRepository): Promise<string[]> {
  const entries = await indexEntries(repository.workTree, repository.gitHome);
  return entries
    .filter((entry) => entry.mode === GITLINK_MODE || entry.path === ".gitmodules")
    .map((entry) => entry.path);
}

/**
 * Replaces the skill files of the published skill repository `repository`
 * with `skills`, keeps its `.gitmodules` and its gitlinks, and pushes the
 * result as a new revision. A skill at or under a gitlink path throws. Returns
 * `repository` with that revision appended.
 */
export async function pushSkillRepository(
  repository: GitPluginRepository,
  skills: readonly RepositorySkill[],
): Promise<GitPluginRepository> {
  const { workTree, gitHome } = repository;
  const git = (...args: string[]): Promise<string> => runGit(workTree, gitHome, ...args);
  const entries = await indexEntries(workTree, gitHome);
  const gitlinks = entries
    .filter((entry) => entry.mode === GITLINK_MODE)
    .map((entry) => entry.path);
  for (const skill of skills) {
    const covering = gitlinks.find(
      (gitlink) => skill.path === gitlink || skill.path.startsWith(`${gitlink}/`),
    );
    if (covering !== undefined) {
      throw new Error(`the skill ${skill.name} is inside the submodule at ${covering}`);
    }
  }

  const replaced = entries
    .filter((entry) => entry.mode !== GITLINK_MODE && entry.path !== ".gitmodules")
    .map((entry) => entry.path);
  if (replaced.length > 0) {
    await git("rm", "-q", "--", ...replaced);
  }

  await writeSkills(workTree, skills);
  if (skills.length > 0) {
    await git("add", "--", ...skills.map(skillFile));
  }

  await git("commit", "-q", "--allow-empty", "-m", `publish ${repository.name} again`);
  await pushMainAndStable(git);
  return {
    ...repository,
    revisions: [...repository.revisions, await git("rev-parse", "HEAD")],
  };
}

// Pushes `main` and `stable` together, so the two never differ on the host.
async function pushMainAndStable(git: (...args: string[]) => Promise<string>): Promise<void> {
  await git("push", "-q", "--atomic", "origin", "main", "main:stable");
}

/** The latest revision of `repository`, which must have one. */
export function latestRevision(repository: GitPluginRepository): string {
  const commit = repository.revisions.at(-1);
  if (commit === undefined) {
    assert.fail(`the git repository ${repository.name} has no revision`);
  }

  return commit;
}

/** The relative `.gitmodules` URL that names the repository `name` of the parent's owner. */
export function siblingUrl(name: string): string {
  return `../${name}.git`;
}

/**
 * Writes a submodule of `parent` at `submodulePath` whose `.gitmodules` URL is
 * `url`, exactly as given, and whose gitlink records `commit`, in place of
 * whatever `parent` held there, then pushes the result as a new revision of
 * `parent`. Returns `parent` with that revision appended.
 */
async function writeSubmodule(
  parent: GitPluginRepository,
  submodulePath: string,
  url: string,
  commit: string,
): Promise<GitPluginRepository> {
  const revision = await commitSubmodule(parent, submodulePath, url, commit);
  return { ...parent, revisions: [...parent.revisions, revision] };
}

/**
 * Writes a submodule at `submodulePath` of the published work tree
 * `workTree`, whose `.gitmodules` URL is `url` and whose gitlink records
 * `commit`, in place of whatever the work tree held there, then commits and
 * pushes the result to `main` and `stable`. Returns the new commit.
 */
async function commitSubmodule(
  parent: { readonly workTree: string; readonly gitHome: string },
  submodulePath: string,
  url: string,
  commit: string,
): Promise<string> {
  const at = insidePath(submodulePath);
  const { workTree, gitHome } = parent;
  const git = (...args: string[]): Promise<string> => runGit(workTree, gitHome, ...args);
  await git("rm", "-r", "-q", "--ignore-unmatch", "--", at);
  await git("config", "-f", ".gitmodules", `submodule.${at}.path`, at);
  await git("config", "-f", ".gitmodules", `submodule.${at}.url`, url);
  await git("add", ".gitmodules");
  await git("update-index", "--add", "--cacheinfo", `${GITLINK_MODE},${commit},${at}`);
  await git("commit", "-q", "-m", `attach a submodule at ${at}`);
  await pushMainAndStable(git);
  return git("rev-parse", "HEAD");
}

/**
 * Asserts that the `main` branch of the bare repository `published` records
 * a gitlink to `commit` at `at` and the `.gitmodules` URL `url` for it.
 */
export async function assertPushedSubmodule(
  published: { readonly bareRepository: string; readonly gitHome: string },
  at: string,
  url: string,
  commit: string,
): Promise<void> {
  const { bareRepository, gitHome } = published;
  assert.deepStrictEqual(
    [
      await runGit(bareRepository, gitHome, "ls-tree", "main", "--", at),
      await runGit(
        bareRepository,
        gitHome,
        "config",
        "--blob",
        "main:.gitmodules",
        `submodule.${at}.url`,
      ),
    ],
    [`160000 commit ${commit}\t${at}`, url],
  );
}

/** A git marketplace's work tree and the HOME of the git that publishes it. */
export interface MarketplaceWorkTree {
  readonly root: string;
  readonly gitHome: string;
}

/**
 * Writes a submodule of the published git marketplace `marketplace` at
 * `submodulePath` whose `.gitmodules` URL is `url`, exactly as given, and
 * whose gitlink records `commit`, then pushes the result as a new commit of
 * the marketplace. An empty directory stays at the path, as a clone leaves an
 * unfilled submodule, so a later publish of the marketplace keeps the gitlink.
 */
export async function writeMarketplaceSubmodule(
  marketplace: MarketplaceWorkTree,
  submodulePath: string,
  url: string,
  commit: string,
): Promise<void> {
  await commitSubmodule(
    { workTree: marketplace.root, gitHome: marketplace.gitHome },
    submodulePath,
    url,
    commit,
  );
  await mkdir(path.join(marketplace.root, submodulePath), { recursive: true });
}

/**
 * Writes a symbolic link at `at` in the published git marketplace
 * `marketplace` whose target is `target`, exactly as given, then commits and
 * pushes it to `main` and `stable`, so the marketplace's index tracks the
 * link with mode 120000 (D-SG-39). A later publish of the marketplace's files
 * keeps it.
 */
export async function writeMarketplaceLink(
  marketplace: MarketplaceWorkTree,
  at: string,
  target: string,
): Promise<void> {
  const link = insidePath(at);
  const { root, gitHome } = marketplace;
  const git = (...args: string[]): Promise<string> => runGit(root, gitHome, ...args);
  await mkdir(path.dirname(path.join(root, link)), { recursive: true });
  await symlink(target, path.join(root, link));
  await git("add", "--", link);
  await git("commit", "-q", "-m", `link ${link}`);
  await pushMainAndStable(git);
}

/**
 * Asserts that the `main` branch of the bare repository `published` tracks a
 * symbolic link at `at` whose target is `target`.
 */
export async function assertPushedLink(
  published: { readonly bareRepository: string; readonly gitHome: string },
  at: string,
  target: string,
): Promise<void> {
  const { bareRepository, gitHome } = published;
  const entry = await runGit(bareRepository, gitHome, "ls-tree", "main", "--", at);
  assert.deepStrictEqual(
    [
      entry.slice(0, entry.indexOf(" ")),
      await runGit(bareRepository, gitHome, "cat-file", "-p", `main:${at}`),
    ],
    ["120000", target],
  );
}

/**
 * Attaches the latest revision of `child` to `parent` as a submodule at
 * `submodulePath`, in place of whatever `parent` held there, and pushes the
 * result as a new revision of `parent`. Both repositories have one owner, so
 * the relative URL `../<child>.git` names `child`. Returns `parent` with that
 * revision appended.
 */
export async function attachSubmodule(
  parent: GitPluginRepository,
  child: GitPluginRepository,
  submodulePath: string,
): Promise<GitPluginRepository> {
  assert.strictEqual(
    child.owner,
    parent.owner,
    `${child.name} has another owner than ${parent.name}`,
  );
  return writeSubmodule(parent, submodulePath, siblingUrl(child.name), latestRevision(child));
}

/**
 * Attaches the latest revision of `child` to `parent` at `submodulePath`, as
 * {@link attachSubmodule} does, with a `.gitmodules` URL that is the absolute
 * path of the bare repository of `child` on disk. Returns `parent` with the
 * new revision appended.
 */
export async function attachSubmoduleByPath(
  parent: GitPluginRepository,
  child: GitPluginRepository,
  submodulePath: string,
): Promise<GitPluginRepository> {
  return writeSubmodule(parent, submodulePath, child.bareRepository, latestRevision(child));
}

/**
 * Writes a submodule of `parent` at `submodulePath` whose `.gitmodules` URL is
 * `url`, exactly as given, and whose gitlink records the latest revision of
 * `parent` itself, a commit no other repository holds, and pushes the result
 * as a new revision of `parent`. Returns `parent` with that revision appended.
 */
export async function plantSubmodule(
  parent: GitPluginRepository,
  submodulePath: string,
  url: string,
): Promise<GitPluginRepository> {
  return writeSubmodule(parent, submodulePath, url, latestRevision(parent));
}

/** The file, in the home directory, that the command of {@link COMMAND_SUBMODULE_URL} writes. */
export const SUBMODULE_COMMAND_MARKER = "submodule-command-ran";

/**
 * An `ext::` URL whose command writes {@link SUBMODULE_COMMAND_MARKER} in the
 * home directory of the git that runs it, which is Pi's home. git's
 * `ext` transport splits the URL at spaces and reads `% ` as a space, so the
 * command is `sh -c 'touch ~/<marker>'`.
 */
export const COMMAND_SUBMODULE_URL = `ext::sh -c touch% ~/${SUBMODULE_COMMAND_MARKER}`;
