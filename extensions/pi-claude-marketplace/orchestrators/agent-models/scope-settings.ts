// orchestrators/agent-models/scope-settings.ts
//
// D-CPL-08: the settings that pi-subagents reads the models of agents and its
// list of models from. Pi gives an extension the settings of the user and of
// the project merged, while pi-subagents takes the whole list of the project
// when the project has one. So the starts read the two files themselves, and
// find the project as `findConfiguredProjectRoot` of pi-subagents'
// `src/agents/agents.js` does.

import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { projectRootPolicyOf } from "../../domain/model-scope.ts";
import { getAgentDir } from "../../platform/pi-api.ts";

import type { ModelScopeSettings } from "../../domain/model-scope.ts";

/** Reads the settings that hold for the subagents of a session in `cwd`. */
export type ReadScopeSettings = (cwd: string, projectTrusted: boolean) => ModelScopeSettings;

function readSettings(directory: string): unknown {
  const file = path.join(directory, "settings.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
}

function isDirectory(directory: string): boolean {
  return statSync(directory, { throwIfNoEntry: false })?.isDirectory() === true;
}

/** The real path of `directory`, or `undefined` when it is no folder. */
function realFolder(directory: string): string | undefined {
  return isDirectory(directory) ? realpathSync(directory) : undefined;
}

/** `directory` and each folder above it, the nearest first. */
function withAncestors(directory: string): string[] {
  const parent = path.dirname(directory);
  return parent === directory ? [directory] : [directory, ...withAncestors(parent)];
}

/** Lists candidate projects nearest first, stopping before the user's home folder. */
export function projectRoots(cwd: string): string[] {
  const folders = withAncestors(cwd);
  const home = realFolder(os.homedir());
  const end = folders.findIndex((folder) => home !== undefined && realFolder(folder) === home);
  return folders
    .slice(0, end === -1 ? folders.length : end)
    .filter((folder) => [".pi", ".agents"].some((name) => isDirectory(path.join(folder, name))));
}

/** Finds the nearest checkout for a child that starts inside the project. */
export function nearestGitRoot(cwd: string): string | undefined {
  return withAncestors(cwd).find(holdsGit);
}

function holdsGit(folder: string): boolean {
  return existsSync(path.join(folder, ".git"));
}

/**
 * The project of `cwd` for pi-subagents, or `undefined` for none: the nearest
 * folder, unless the settings of one of the folders name the root of the git
 * checkout. It throws for a settings file that it cannot read.
 */
export function projectRootOf(cwd: string): string | undefined {
  const roots = projectRoots(cwd);
  const [nearest] = roots;
  for (const [index, root] of roots.entries()) {
    const policy = projectRootPolicyOf(readSettings(path.join(root, ".pi")));
    if (policy === "nearest") {
      return nearest;
    }

    if (policy === "git-root") {
      const gitRoot = nearestGitRoot(cwd);
      return (
        roots.slice(index).find((candidate) => candidate === gitRoot) ??
        (holdsGit(root) ? root : nearest)
      );
    }
  }

  return nearest;
}

/**
 * The settings of the user, and those of the project of `cwd` when Pi trusts
 * it. It throws for a file that it cannot read, as pi-subagents does.
 */
export function readScopeSettings(cwd: string, projectTrusted: boolean): ModelScopeSettings {
  const user = readSettings(getAgentDir());
  const root = projectTrusted ? projectRootOf(cwd) : undefined;
  return root === undefined ? { user } : { user, project: readSettings(path.join(root, ".pi")) };
}
