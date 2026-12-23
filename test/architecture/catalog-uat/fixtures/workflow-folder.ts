import { notifyWorkflowFolderShared } from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { resolveRawSurface } from "../../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type { WorkflowFolderSharedSurface } from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { CatalogFixture, FixtureMap } from "../fixture-types.ts";

/**
 * One workflow folder warning as a catalog fixture. `emit` sends it through
 * the public helper that the load calls (WISO-05), and `present` resolves the
 * same surface. The warning has severity `warning` (D-15, PMOD-01).
 */
function workflowFolderFixture(surface: WorkflowFolderSharedSurface): CatalogFixture {
  return {
    pi: piWithBothLoaded(),
    expectedSeverity: "warning",
    emit: (ctx, run): void => {
      notifyWorkflowFolderShared(ctx, run, surface.relation, surface.plugins);
    },
    present: () => resolveRawSurface(surface),
  };
}

const PLUGINS = ["review@tools", "triage@tools"];

/** Catalog fixtures for the warning that project workflows show in every project (D-SI-02). */
export const WORKFLOW_FOLDER_FIXTURES: FixtureMap = {
  "workflow-folder-shared": {
    shared: workflowFolderFixture({
      kind: "workflow-folder-shared",
      relation: "shared",
      plugins: PLUGINS,
    }),
    uncertain: workflowFolderFixture({
      kind: "workflow-folder-shared",
      relation: "uncertain",
      plugins: PLUGINS,
    }),
  },
};
