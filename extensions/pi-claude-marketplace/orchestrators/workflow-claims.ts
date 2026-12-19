/**
 * Who may save a workflow in the folder of a scope, and who holds a name there
 * (D-SI-02, WISO-01, WISO-02).
 *
 * The project scope and the user scope can save their workflows in one folder.
 * The workflow engine reads the user's folder in every project, so a project
 * may save a workflow only while the two folders are known to be distinct. In
 * one folder, a name belongs to the scope whose enabled record claims it. A
 * disabled record keeps its names (ENBL-18) but has no file, so it claims none.
 */

import { locationsFor } from "../persistence/locations.ts";
import { loadState } from "../persistence/state-io.ts";
import { workflowDirsRelation } from "../persistence/workflow-dirs.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage, WorkflowFolderSharedError } from "../shared/errors.ts";

import type { ExtensionState } from "../persistence/state-io.ts";
import type { WorkflowHolder } from "../shared/errors-bridges.ts";
import type { Scope } from "../shared/types.ts";

/**
 * The workflow names a scope's enabled records claim, or `unreadable`. Exported
 * because the signature of `otherScopeWorkflowClaims` names it.
 */
export type WorkflowClaims =
  { readonly kind: "read"; readonly names: ReadonlySet<string> } | { readonly kind: "unreadable" };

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

/**
 * Reads the workflow names that the scope other than `scope` claims. Takes no
 * lock and writes nothing, so a placement never waits for the other scope. A
 * missing installation record claims no names. Never throws: any failure is
 * `unreadable`.
 */
export async function otherScopeWorkflowClaims(
  cwd: string,
  scope: Scope,
  load: typeof loadState = loadState,
): Promise<WorkflowClaims> {
  const other = otherScope(scope);
  try {
    const state = await load(locationsFor(other, cwd).extensionRoot);
    return { kind: "read", names: claimedWorkflows(state) };
  } catch (err) {
    hookDebugLog(`workflow claims of the ${other} scope: ${errorMessage(err)}`, "workflows");
    return { kind: "unreadable" };
  }
}

/**
 * Says which scope holds the generated name `workflow`, for a placement in
 * `scope` that found the name occupied. `state` is the snapshot of `scope`
 * without the record of the plugin that is placing. The other scope is asked
 * only when the two folders are not distinct, because only then can its file be
 * there. Never throws: `unknown` also means that the answer could not be read.
 */
export async function workflowHolderOf(
  workflow: string,
  input: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly state: ExtensionState;
    readonly relate?: typeof workflowDirsRelation | undefined;
    readonly readClaims?: typeof otherScopeWorkflowClaims | undefined;
  },
): Promise<WorkflowHolder> {
  const { cwd, scope, state } = input;
  const { relate = workflowDirsRelation, readClaims = otherScopeWorkflowClaims } = input;
  if (claimedWorkflows(state).has(workflow)) {
    return scope;
  }

  try {
    const relation = await relate(cwd);
    if (relation.kind === "distinct") {
      return "unknown";
    }

    const claims = await readClaims(cwd, scope);
    return claims.kind === "read" && claims.names.has(workflow) ? otherScope(scope) : "unknown";
  } catch (err) {
    hookDebugLog(`holder of the workflow ${workflow}: ${errorMessage(err)}`, "workflows");
    return "unknown";
  }
}

function otherScope(scope: Scope): Scope {
  return scope === "user" ? "project" : "user";
}

function claimedWorkflows(state: ExtensionState): ReadonlySet<string> {
  const records = Object.values(state.marketplaces).flatMap(({ plugins }) =>
    Object.values(plugins),
  );
  return new Set(
    records.filter(({ enabled }) => enabled).flatMap(({ resources }) => resources.workflows),
  );
}
