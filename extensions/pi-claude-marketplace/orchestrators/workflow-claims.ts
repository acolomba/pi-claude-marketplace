/**
 * Who may save a workflow in the folder of a scope, and who holds a name there
 * (D-SI-02, WISO-01 to WISO-05).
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
import { compareNames } from "../shared/compare-name-scope.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { WorkflowTargetOccupiedError } from "../shared/errors-bridges.ts";
import {
  errorMessage,
  WorkflowClaimsUnreadableError,
  WorkflowFolderSharedError,
} from "../shared/errors.ts";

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
 * The plugins whose enabled records have workflows, or `unreadable`. Exported
 * because the signature of `otherScopePlacingPlugins` names it.
 */
export type PlacingPlugins =
  { readonly kind: "read"; readonly plugins: readonly string[] } | { readonly kind: "unreadable" };

/** What the other scope's installation record holds, or `unreadable`. */
type OtherScopeRecords =
  { readonly kind: "read"; readonly state: ExtensionState } | { readonly kind: "unreadable" };

/**
 * Refuses to save `workflows`, the generated names of `plugin`
 * (`<plugin>@<marketplace>`), in a folder that both scopes use, or may use.
 * Reads only. A plugin with no workflows always passes, and so does every
 * plugin while the two folders are distinct: then the other scope is not read.
 *
 * For the project scope of `cwd`, throws `WorkflowFolderSharedError`. The user
 * scope may save there, but only while the names that the project claims can be
 * read. If they cannot, throws `WorkflowClaimsUnreadableError` (D-SI-02).
 */
export async function assertWorkflowFolderFree(
  input: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly plugin: string;
    readonly workflows: readonly string[];
  },
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<void> {
  const { cwd, scope, plugin, workflows } = input;
  if (workflows.length === 0) {
    return;
  }

  const relation = await relate(cwd);
  if (relation.kind === "distinct") {
    return;
  }

  if (scope === "project") {
    throw new WorkflowFolderSharedError(plugin, relation.kind);
  }

  await readableClaims(cwd, scope, readClaims);
}

/**
 * Refuses an operation of `scope` that would replace the files of `workflows`,
 * the names its record claims now, while the other scope claims one of them too
 * (WISO-04). Reads only. A record that claims nothing always passes, and so
 * does every record while the two folders are distinct: then the other scope is
 * not read.
 *
 * Throws `WorkflowTargetOccupiedError` for the first such name in sorted order,
 * and `WorkflowClaimsUnreadableError` when the other scope's claims cannot be
 * read (D-SI-02).
 */
export async function assertSoleWorkflowClaimant(
  input: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly workflows: readonly string[];
  },
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<void> {
  const { cwd, scope, workflows } = input;
  if (workflows.length === 0) {
    return;
  }

  const relation = await relate(cwd);
  if (relation.kind === "distinct") {
    return;
  }

  const names = await readableClaims(cwd, scope, readClaims);
  const taken = workflows.filter((name) => names.has(name)).sort(compareNames)[0];
  if (taken !== undefined) {
    throw new WorkflowTargetOccupiedError(taken, otherScope(scope));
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
  const records = await otherScopeRecords(cwd, scope, load);
  return records.kind === "read"
    ? { kind: "read", names: claimedWorkflows(records.state) }
    : records;
}

/**
 * Reads which plugins keep workflows in the folder of the scope other than
 * `scope`: the sorted `<plugin>@<marketplace>` ids of its enabled records that
 * have at least one workflow (WISO-05). Takes no lock and writes nothing. A
 * missing installation record names no plugins. Never throws: any failure is
 * `unreadable`.
 */
export async function otherScopePlacingPlugins(
  cwd: string,
  scope: Scope,
  load: typeof loadState = loadState,
): Promise<PlacingPlugins> {
  const records = await otherScopeRecords(cwd, scope, load);
  return records.kind === "read"
    ? { kind: "read", plugins: placingPlugins(records.state) }
    : records;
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

/**
 * Says which of `names`, the workflows a record of `scope` keeps, the other
 * scope may hold, so `scope` must not move or remove their files (WISO-03).
 * That is the names the other scope claims, and none while the two folders are
 * distinct: then the other scope is not read. Never throws: when the folders
 * or the claims cannot be read, it answers every name (D-SI-02).
 */
export async function workflowKeepFor(
  cwd: string,
  scope: Scope,
  names: readonly string[],
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<ReadonlySet<string>> {
  if (names.length === 0) {
    return new Set();
  }

  try {
    const relation = await relate(cwd);
    if (relation.kind === "distinct") {
      return new Set();
    }

    const claims = await readClaims(cwd, scope);
    return new Set(claims.kind === "read" ? names.filter((name) => claims.names.has(name)) : names);
  } catch (err) {
    hookDebugLog(
      `workflows the ${otherScope(scope)} scope holds: ${errorMessage(err)}`,
      "workflows",
    );
    return new Set(names);
  }
}

/** The names the other scope claims; throws `WorkflowClaimsUnreadableError` when they cannot be read. */
async function readableClaims(
  cwd: string,
  scope: Scope,
  readClaims: typeof otherScopeWorkflowClaims,
): Promise<ReadonlySet<string>> {
  const claims = await readClaims(cwd, scope);
  if (claims.kind === "unreadable") {
    throw new WorkflowClaimsUnreadableError(otherScope(scope));
  }

  return claims.names;
}

/** The installation record of the scope other than `scope`; any failure is `unreadable`. */
async function otherScopeRecords(
  cwd: string,
  scope: Scope,
  load: typeof loadState,
): Promise<OtherScopeRecords> {
  const other = otherScope(scope);
  try {
    return { kind: "read", state: await load(locationsFor(other, cwd).extensionRoot) };
  } catch (err) {
    hookDebugLog(`workflow claims of the ${other} scope: ${errorMessage(err)}`, "workflows");
    return { kind: "unreadable" };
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

function placingPlugins(state: ExtensionState): readonly string[] {
  return Object.entries(state.marketplaces)
    .flatMap(([marketplace, { plugins }]) =>
      Object.entries(plugins)
        .filter(([, { enabled, resources }]) => enabled && resources.workflows.length > 0)
        .map(([plugin]) => `${plugin}@${marketplace}`),
    )
    .sort(compareNames);
}
