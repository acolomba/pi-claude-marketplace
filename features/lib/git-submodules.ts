/**
 * @fileoverview Submodule repositories on the git host, and the gitlinks that
 * attach them to a plugin repository or to another submodule repository.
 *
 * A skill repository is a work tree under the sandbox HOME that holds skill
 * directories, each at a path inside it or at its root, published as a bare
 * repository the git host serves beside the plugin repositories. Attaching a
 * published repository to another at a path writes the parent's `.gitmodules`
 * with `git config -f`, records the child's latest revision there as a gitlink
 * with `git update-index --cacheinfo 160000`, in place of whatever the parent
 * held at that path, then commits and pushes a new revision of the parent.
 * The gitlink names its repository by the relative URL `../<name>.git`, which
 * git resolves against the parent's own URL, so it reaches the git host under
 * a `url` source and under the GitHub base override alike (D-SG-36). No git
 * here clones a submodule, so none needs `protocol.file.allow`.
 */

import assert from "node:assert/strict";
import { mkdir, stat, writeFile } from "node:fs/promises";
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
  const at = insidePath(submodulePath);
  const commit = child.revisions.at(-1);
  if (commit === undefined) {
    assert.fail(`the git repository ${child.name} has no revision`);
  }

  const { workTree, gitHome } = parent;
  const git = (...args: string[]): Promise<string> => runGit(workTree, gitHome, ...args);
  await git("rm", "-r", "-q", "--ignore-unmatch", "--", at);
  await git("config", "-f", ".gitmodules", `submodule.${at}.path`, at);
  await git("config", "-f", ".gitmodules", `submodule.${at}.url`, `../${child.name}.git`);
  await git("add", ".gitmodules");
  await git("update-index", "--add", "--cacheinfo", `160000,${commit},${at}`);
  await git("commit", "-q", "-m", `attach ${child.name} at ${at}`);
  await git("push", "-q", "--atomic", "origin", "main", "main:stable");
  return {
    ...parent,
    revisions: [...parent.revisions, await git("rev-parse", "HEAD")],
  };
}
