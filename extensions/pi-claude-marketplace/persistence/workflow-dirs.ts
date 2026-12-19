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
  return directoryRelation(
    () => ({
      user: path.resolve(locationsFor("user", cwd).workflowsSavedDir),
      project: path.resolve(locationsFor("project", cwd).workflowsSavedDir),
    }),
    { user: "user workflow folder", project: "project workflow folder" },
    identify,
  );
}
