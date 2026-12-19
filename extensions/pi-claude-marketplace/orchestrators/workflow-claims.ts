/**
 * Who may save a workflow in the folder of a scope, and who holds a name there
 * (D-SI-02, WISO-01 to WISO-05).
 *
 * The project scope and the user scope can save their workflows in one folder.
 * The workflow engine reads the user's folder in every project, so a project
 * may save a workflow only while the two folders are known to be distinct. In
 * one folder, a name belongs to the scope whose enabled record claims it. A
 * disabled record keeps its names (ENBL-18) but has no file, so it claims none.
 * An enable that stops before it saves its record can still leave a file there,
 * which a removal takes only from a folder of the scope's own (WISO-06).
 *
 * While `PI_CODING_AGENT_DIR` is unset, the user's folder is also the folder of
 * the project in the home folder. So every user-scope check reads that
 * project's claims, whatever folder Pi runs in (WISO-03).
 *
 * Two cases stay unseen. Another project's `.pi/workflows` can link to the
 * user's folder, and no record says which projects do. And a command in the
 * home project while the variable is set cannot tell whether the user's records
 * name files in the home project's folder, because a record does not say where
 * its files went; with two distinct folders, neither scope refuses the other
 * (WISO-06).
 */

import { locationsFor } from "../persistence/locations.ts";
import { isRecordedButDisabled, loadState } from "../persistence/state-io.ts";
import {
  defaultWorkflowDirRelation,
  userWorkflowFolderProject,
  workflowDirsRelation,
} from "../persistence/workflow-dirs.ts";
import { compareNames } from "../shared/compare-name-scope.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { WorkflowTargetOccupiedError } from "../shared/errors-bridges.ts";
import {
  errorMessage,
  WorkflowClaimsUnreadableError,
  WorkflowFolderSharedError,
} from "../shared/errors.ts";

import type { ExtensionState, PluginInstallRecord } from "../persistence/state-io.ts";
import type { WorkflowHolder } from "../shared/errors-bridges.ts";
import type { WorkflowClaimant } from "../shared/errors.ts";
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

/**
 * What a removal of one plugin does with its workflows: it removes the files of
 * `previousWorkflowNames`, except the names in `keep`. Exported because the
 * signatures of `planWorkflowRemoval` and `planWorkflowUndo` name it.
 */
export interface WorkflowRemoval {
  readonly previousWorkflowNames: readonly string[];
  readonly keep: ReadonlySet<string>;
}

/**
 * The part of an installation record that says which workflows it holds.
 * Exported because the signatures of `planWorkflowRemoval` and
 * `planWorkflowUndo` name it.
 */
export type WorkflowRecord = Pick<PluginInstallRecord, "enabled"> & {
  readonly resources: Pick<PluginInstallRecord["resources"], "workflows">;
};

/** What the other scope's installation record holds, or `unreadable`. */
type OtherScopeRecords =
  { readonly kind: "read"; readonly state: ExtensionState } | { readonly kind: "unreadable" };

/** Who claims each name beside the scope that asks, and whose record could not be read. */
interface OtherClaims {
  readonly claimants: ReadonlyMap<string, WorkflowClaimant>;
  readonly unreadable: WorkflowClaimant | undefined;
}

/**
 * Refuses to save `workflows`, the generated names of `plugin`
 * (`<plugin>@<marketplace>`), in a folder that another claimant uses, or may
 * use. Reads only. A plugin with no workflows always passes. `state` is
 * `installed` when `plugin` has an enabled record in `scope`, which decides the
 * advice of the refusal.
 *
 * For the project scope of `cwd`, throws `WorkflowFolderSharedError` unless the
 * two folders are distinct. The user scope may save in a shared folder, but
 * only while the names that the project there claims can be read. If they
 * cannot, throws `WorkflowClaimsUnreadableError` (D-SI-02).
 */
export async function assertWorkflowFolderFree(
  input: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly plugin: string;
    readonly state: "new" | "installed";
    readonly workflows: readonly string[];
  },
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<void> {
  const { cwd, scope, plugin, state, workflows } = input;
  if (workflows.length === 0) {
    return;
  }

  if (scope === "user") {
    await readableClaimants(cwd, scope, relate, readClaims);
    return;
  }

  const relation = await relate(cwd);
  if (relation.kind !== "distinct") {
    throw new WorkflowFolderSharedError(plugin, relation.kind, state);
  }
}

/**
 * Refuses an operation of `scope` that would replace the files of `workflows`,
 * the names its record claims now, while another claimant claims one of them too
 * (WISO-04). Reads only. A record that claims nothing always passes.
 *
 * Throws `WorkflowTargetOccupiedError` for the first such name in sorted order,
 * and `WorkflowClaimsUnreadableError` when the other claims cannot be read
 * (D-SI-02).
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

  const claimants = await readableClaimants(cwd, scope, relate, readClaims);
  for (const name of [...workflows].sort(compareNames)) {
    const claimant = claimants.get(name);
    if (claimant !== undefined) {
      throw new WorkflowTargetOccupiedError(name, claimant);
    }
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
 * Says who holds the generated name `workflow`, for a placement in `scope` that
 * found the name occupied. `state` is the snapshot of `scope` without the
 * record of the plugin that is placing. Only a claimant whose file can be in
 * the folder is asked. Never throws: `unknown` also means that the answer could
 * not be read.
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
    const { claimants } = await otherClaims(cwd, scope, relate, readClaims);
    return claimants.get(workflow) ?? "unknown";
  } catch (err) {
    hookDebugLog(`holder of the workflow ${workflow}: ${errorMessage(err)}`, "workflows");
    return "unknown";
  }
}

/**
 * Says which of `names`, the workflows a record of `scope` keeps, another
 * claimant may hold, so `scope` must not move or remove their files (WISO-03).
 * Never throws: when the folders or the claims cannot be read, it answers every
 * name (D-SI-02).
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
    const { claimants, unreadable } = await otherClaims(cwd, scope, relate, readClaims);
    return new Set(names.filter((name) => unreadable !== undefined || claimants.has(name)));
  } catch (err) {
    hookDebugLog(`workflows held beside the ${scope} scope: ${errorMessage(err)}`, "workflows");
    return new Set(names);
  }
}

/**
 * Says what a removal of the plugin with `record` does with its workflows in
 * `scope`. An enabled record gives its names, less the files another claimant
 * claims too (WISO-04); a disabled one gives what `leftoverWorkflowsOf` answers.
 *
 * Throws `WorkflowClaimsUnreadableError` when the claims beside an enabled
 * record cannot be read, so ask before the first change (D-SI-02). An undo may
 * not refuse, so it asks `planWorkflowUndo`.
 */
export async function planWorkflowRemoval(
  cwd: string,
  scope: Scope,
  record: WorkflowRecord,
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<WorkflowRemoval> {
  const names = record.resources.workflows;
  if (isRecordedButDisabled(record)) {
    return {
      previousWorkflowNames: await leftoverWorkflowsOf(cwd, scope, names, relate, readClaims),
      keep: new Set(),
    };
  }

  return {
    previousWorkflowNames: names,
    keep: await requireWorkflowKeep({ cwd, scope, names, unchanged: "plugin" }, relate, readClaims),
  };
}

/**
 * Says which of `names`, the workflows that enabled records of `scope` hold,
 * another claimant holds too, so a removal must leave their files (WISO-04).
 * `unchanged` is what a refusal leaves alone, for its text.
 *
 * Throws `WorkflowClaimsUnreadableError` when the other claims cannot be read,
 * so ask before the first change (D-SI-02). With no names it reads nothing.
 */
export async function requireWorkflowKeep(
  input: {
    readonly cwd: string;
    readonly scope: Scope;
    readonly names: readonly string[];
    readonly unchanged: "plugin" | "scope";
  },
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<ReadonlySet<string>> {
  const { cwd, scope, names, unchanged } = input;
  if (names.length === 0) {
    return new Set();
  }

  const claimants = await readableClaimants(cwd, scope, relate, readClaims, unchanged);
  return new Set(names.filter((name) => claimants.has(name)));
}

/**
 * Says what an undo of the plugin with `record` does with its workflows in
 * `scope`. Never throws: when the claims cannot be read, it keeps every file
 * (D-SI-02). A disabled record placed nothing, so a file at one of its names is
 * not the undone command's, and stays.
 */
export async function planWorkflowUndo(
  cwd: string,
  scope: Scope,
  record: WorkflowRecord,
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<WorkflowRemoval> {
  const names = isRecordedButDisabled(record) ? [] : record.resources.workflows;
  return {
    previousWorkflowNames: names,
    keep: await workflowKeepFor(cwd, scope, names, relate, readClaims),
  };
}

/**
 * Says which of `names`, the workflows that disabled records of `scope` keep, a
 * removal may delete. Such a record has no file (ENBL-18), unless an enable
 * stopped after it placed the file and before it saved its record (WISO-06).
 * Never throws: when an answer cannot be read, it answers no name.
 *
 * The file can be the leftover only in a folder the other scope does not use,
 * and at a name that no enabled record of either scope or of the home project
 * claims. The default user workflow folder counts as used: another Pi process
 * that runs without `PI_CODING_AGENT_DIR` can be placing the user's file there
 * now, before any record claims it.
 */
export async function leftoverWorkflowsOf(
  cwd: string,
  scope: Scope,
  names: readonly string[],
  relate: typeof workflowDirsRelation = workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims = otherScopeWorkflowClaims,
): Promise<readonly string[]> {
  if (names.length === 0) {
    return [];
  }

  try {
    const relation = await relate(cwd);
    if (relation.kind !== "distinct" || !(await outsideDefaultWorkflowDir(cwd, scope))) {
      return [];
    }

    const [own, others] = await Promise.all([
      readClaims(cwd, otherScope(scope)),
      otherClaims(cwd, scope, () => Promise.resolve(relation), readClaims),
    ]);
    if (own.kind === "unreadable" || others.unreadable !== undefined) {
      return [];
    }

    return names.filter((name) => !own.names.has(name) && !others.claimants.has(name));
  } catch (err) {
    hookDebugLog(`leftover workflows of the ${scope} scope: ${errorMessage(err)}`, "workflows");
    return [];
  }
}

/** Whether `scope` is the user scope, or a project outside the default user workflow folder. */
async function outsideDefaultWorkflowDir(cwd: string, scope: Scope): Promise<boolean> {
  return scope === "user" || (await defaultWorkflowDirRelation(cwd)).kind === "distinct";
}

/**
 * Who claims each name beside `scope`. Throws `WorkflowClaimsUnreadableError`
 * when one of those records cannot be read.
 */
async function readableClaimants(
  cwd: string,
  scope: Scope,
  relate: typeof workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims,
  unchanged?: "plugin" | "scope",
): Promise<ReadonlyMap<string, WorkflowClaimant>> {
  const { claimants, unreadable } = await otherClaims(cwd, scope, relate, readClaims);
  if (unreadable !== undefined) {
    throw new WorkflowClaimsUnreadableError(unreadable, unchanged);
  }

  return claimants;
}

/**
 * Reads what may claim a file in the workflow folder of `scope` beside `scope`
 * itself: the other scope of `cwd`, unless the two folders are distinct, and,
 * for the user scope, the project that owns the user's folder (D-SI-02).
 */
async function otherClaims(
  cwd: string,
  scope: Scope,
  relate: typeof workflowDirsRelation,
  readClaims: typeof otherScopeWorkflowClaims,
): Promise<OtherClaims> {
  const [relation, owner] = await Promise.all([
    relate(cwd),
    scope === "user" ? userWorkflowFolderProject(cwd) : undefined,
  ]);
  const sources: { readonly claimant: WorkflowClaimant; readonly cwd: string }[] = [];
  if (relation.kind !== "distinct") {
    sources.push({ claimant: otherScope(scope), cwd });
  }

  if (owner !== undefined) {
    sources.push({ claimant: "home project", cwd: owner });
  }

  const answers = await Promise.all(
    sources.map(async ({ claimant, cwd: from }) => ({
      claimant,
      claims: await readClaims(from, scope),
    })),
  );
  return {
    claimants: new Map(
      answers.flatMap(({ claimant, claims }) =>
        claims.kind === "read" ? [...claims.names].map((name) => [name, claimant] as const) : [],
      ),
    ),
    unreadable: answers.find(({ claims }) => claims.kind === "unreadable")?.claimant,
  };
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
