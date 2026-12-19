/**
 * Who may save a workflow in the folder of a scope (D-SI-02, WISO-01).
 *
 * The project scope and the user scope can save their workflows in one folder.
 * The workflow engine reads the user's folder in every project, so a project
 * may save a workflow only while the two folders are known to be distinct.
 */

import { workflowDirsRelation } from "../persistence/workflow-dirs.ts";
import { WorkflowFolderSharedError } from "../shared/errors.ts";

import type { Scope } from "../shared/types.ts";

/**
 * Throws `WorkflowFolderSharedError` when the project scope of `cwd` would save
 * `workflows`, the generated names of `plugin` (`<plugin>@<marketplace>`), in
 * the user's workflow folder, or in a folder that may be the user's. Reads
 * only. The user scope and a plugin with no workflows always pass, and neither
 * asks how the folders relate.
 */
export async function assertWorkflowFolderFree(
  input: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly plugin: string;
    readonly workflows: readonly string[];
  },
  relate: typeof workflowDirsRelation = workflowDirsRelation,
): Promise<void> {
  if (input.scope === "user" || input.workflows.length === 0) {
    return;
  }

  const relation = await relate(input.cwd);
  if (relation.kind !== "distinct") {
    throw new WorkflowFolderSharedError(input.plugin, relation.kind);
  }
}
