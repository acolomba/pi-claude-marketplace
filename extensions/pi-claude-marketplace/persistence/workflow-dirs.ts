// persistence/workflow-dirs.ts
//
// D-SI-02, WISO-01: whether the user scope and the project scope save their
// workflows in one folder. The scope roots can be two folders while these are
// one: when Pi runs in the home folder with `PI_CODING_AGENT_DIR` unset, both
// are `~/.pi/workflows/saved`. The workflow engine reads the user folder in
// every project, so a project's workflow there would show everywhere.
//
// The check is asynchronous and reads only, so it stays out of the synchronous
// `locationsFor`, as the check of the scope roots does.

import path from "node:path";

import { directoryIdentity, directoryRelation } from "../platform/directory-identity.ts";
import { defaultWorkflowHomeDir, workflowHomeDir } from "../platform/workflow-home.ts";

import { locationsFor } from "./locations.ts";

import type { DirectoryIdentity, DirectoryRelation } from "../platform/directory-identity.ts";

/**
 * Compares the user's saved workflow folder with the one of the project at
 * `cwd`; neither has to exist yet. Never throws: a failure of either identity
 * is `uncertain`. Each folder is resolved against the process's working folder
 * first, because Pi takes a relative `PI_CODING_AGENT_DIR` as spelled.
 */
export async function workflowDirsRelation(
  cwd: string,
  identify: (dir: string) => Promise<DirectoryIdentity> = directoryIdentity,
): Promise<DirectoryRelation> {
  return projectWorkflowDirRelation(
    cwd,
    () => locationsFor("user", cwd).workflowsSavedDir,
    identify,
  );
}

/**
 * Compares the saved workflow folder of the project at `cwd` with the one the
 * user scope has while `PI_CODING_AGENT_DIR` is unset, whatever the variable is
 * in this process. Another Pi process can run without the variable and place
 * the user's workflows there (D-SI-02). Never throws, as `workflowDirsRelation`.
 */
export async function defaultWorkflowDirRelation(cwd: string): Promise<DirectoryRelation> {
  return projectWorkflowDirRelation(
    cwd,
    () => path.join(defaultWorkflowHomeDir(), "saved"),
    directoryIdentity,
  );
}

async function projectWorkflowDirRelation(
  cwd: string,
  userDir: () => string,
  identify: (dir: string) => Promise<DirectoryIdentity>,
): Promise<DirectoryRelation> {
  return directoryRelation(
    () => ({
      user: path.resolve(userDir()),
      project: path.resolve(locationsFor("project", cwd).workflowsSavedDir),
    }),
    { user: "user workflow folder", project: "project workflow folder" },
    identify,
  );
}

/**
 * The working folder of the project whose `.pi` folder holds the user's
 * workflow folder, or `undefined` when no project but the one at `cwd` owns it
 * (D-SI-02). Such a project is in the home folder while `PI_CODING_AGENT_DIR`
 * is unset. The records of that project claim files there, whatever folder Pi
 * runs in. A `.pi` folder that is the user scope root is no project's.
 *
 * Never throws. A folder that cannot be told from another counts as a project
 * of its own, so its claims are read.
 */
export async function userWorkflowFolderProject(cwd: string): Promise<string | undefined> {
  const root = path.dirname(workflowHomeDir());
  if (path.basename(root) !== path.basename(locationsFor("project", cwd).scopeRoot)) {
    return undefined;
  }

  const [isUserRoot, isCurrentProject] = await Promise.all([
    isOneFolder(root, locationsFor("user", cwd).scopeRoot),
    isOneFolder(root, locationsFor("project", cwd).scopeRoot),
  ]);
  return isUserRoot || isCurrentProject ? undefined : path.dirname(root);
}

async function isOneFolder(root: string, scopeRoot: string): Promise<boolean> {
  const relation = await directoryRelation(
    () => ({ user: path.resolve(root), project: path.resolve(scopeRoot) }),
    { user: "workflow folder's parent", project: "scope root" },
  );
  return relation.kind === "shared";
}
