// orchestrators/agent-models/scope-settings.ts
//
// D-CPL4-09: the settings that pi-subagents reads its list of models from. Pi
// gives an extension the settings of the user and of the project merged, while
// pi-subagents takes the whole list of the project when the project has one.
// So the router reads the two files itself, and finds the project as
// `findConfiguredProjectRoot` of pi-subagents' `src/agents/agents.js` does.
//
// It is a file of its own beside the router, because a child without this
// extension compiles both. The router answers Pi at once, so the reads are
// synchronous, as those of pi-subagents are.
//
// pi-subagents starts nothing with a settings file that it cannot read. A file
// can also break while a subagent runs, and the router must not lift the
// user's list then, so its reader remembers what each file held (T-04-34).

import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { projectRootPolicyOf } from "../../domain/model-scope.ts";
import { getAgentDir } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { ModelScopeSettings } from "../../domain/model-scope.ts";

/** Reads the settings that hold for the subagents of a session in `cwd`. */
export type ReadScopeSettings = (cwd: string, projectTrusted: boolean) => ModelScopeSettings;

/** Reads the settings file in `directory`, or gives `undefined` without one. */
type ReadSettings = (directory: string) => unknown;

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

// The folders that can be the project of `cwd`, the nearest first. The home
// folder and the folders above it are none, because `~/.pi` belongs to the
// user.
function projectRoots(cwd: string): string[] {
  const folders = withAncestors(cwd);
  const home = realFolder(os.homedir());
  const end = folders.findIndex((folder) => home !== undefined && realFolder(folder) === home);
  return folders
    .slice(0, end === -1 ? folders.length : end)
    .filter((folder) => [".pi", ".agents"].some((name) => isDirectory(path.join(folder, name))));
}

function holdsGit(folder: string): boolean {
  return existsSync(path.join(folder, ".git"));
}

/**
 * The project of `cwd` for pi-subagents, or `undefined` for none: the nearest
 * folder, unless the settings of one of the folders name the root of the git
 * checkout. It throws what `read` throws.
 */
export function projectRootOf(
  cwd: string,
  read: (directory: string) => unknown = readSettings,
): string | undefined {
  const roots = projectRoots(cwd);
  const [nearest] = roots;
  for (const [index, root] of roots.entries()) {
    const policy = projectRootPolicyOf(read(path.join(root, ".pi")));
    if (policy === "nearest") {
      return nearest;
    }

    if (policy === "git-root") {
      const gitRoot = withAncestors(cwd).find(holdsGit);
      return (
        roots.slice(index).find((candidate) => candidate === gitRoot) ??
        (holdsGit(root) ? root : nearest)
      );
    }
  }

  return nearest;
}

/** The settings of the user, and those of the project of `cwd` when Pi trusts it, as `read` gives them. */
function scopeSettingsOf(
  cwd: string,
  projectTrusted: boolean,
  read: ReadSettings,
): ModelScopeSettings {
  const user = read(getAgentDir());
  const root = projectTrusted ? projectRootOf(cwd, read) : undefined;
  return root === undefined ? { user } : { user, project: read(path.join(root, ".pi")) };
}

/** Reads the settings as pi-subagents does. It throws for a file that it cannot read. */
export function readScopeSettings(cwd: string, projectTrusted: boolean): ModelScopeSettings {
  return scopeSettingsOf(cwd, projectTrusted, readSettings);
}

/**
 * T-04-34: creates a reader that goes on with the last content of a file that
 * it cannot read any more. A file that it never could read counts as absent.
 * Each failed read leaves one debug line, without the text of the error,
 * because that can quote the file.
 */
export function createScopeSettingsReader(): ReadScopeSettings {
  const known = new Map<string, unknown>();
  function read(directory: string): unknown {
    try {
      known.set(directory, readSettings(directory));
    } catch {
      hookDebugLog(
        `a settings file with subagents.modelScope cannot be read, so ${known.has(directory) ? "its last content counts" : "it counts as absent"}`,
        "models",
      );
    }

    return known.get(directory);
  }

  return (cwd, projectTrusted) => scopeSettingsOf(cwd, projectTrusted, read);
}
