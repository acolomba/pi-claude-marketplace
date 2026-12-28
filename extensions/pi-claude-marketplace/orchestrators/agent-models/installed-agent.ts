// orchestrators/agent-models/installed-agent.ts
//
// D-CPL4-05: the installed agent that a call or a fork names, from the index
// of its scope, and which model its plugin gave it. The
// project scope comes first, and only while it loads (D-LOC-01, D-SI-01).
//
// A row keeps no namespace (D-CF4-01), so a row matches a declared name when
// both its declared name and its generated name are those of the name's
// namespace. pi-subagents also knows an agent by its generated name.

import { namesClaudeModel } from "../../domain/claude-model.ts";
import { declaredAgentName, generatedAgentName } from "../../domain/name.ts";
import { loadAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { errorMessage } from "../../shared/errors.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import type { AgentsIndexRow, LoadedAgentsIndex } from "../../persistence/agents-index-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { Scope } from "../../shared/types.ts";

/** Where an installed agent is looked for. */
export interface AgentPlace {
  readonly cwd: string;
  readonly projectTrusted: boolean;
  /** `false` for a start that asks for the agents of the project only. */
  readonly userScope?: false | undefined;
}

/** A row of an agents index, with the paths of its scope. */
export interface InstalledAgentRow {
  readonly row: AgentsIndexRow;
  readonly locations: ScopedLocations;
}

/**
 * The model that the plugin of an installed agent gave it. `none` is no value,
 * and `session` stands for `inherit`.
 */
export type AgentFileModel =
  | { readonly kind: "none" }
  | { readonly kind: "session" }
  | { readonly kind: "value"; readonly value: string };

/** An agents index that cannot say which model an agent has. */
export class AgentsIndexUnreadError extends Error {
  readonly scope: Scope;
  constructor(scope: Scope, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AgentsIndexUnreadError";
    this.scope = scope;
  }
}

/** A scope whose agents index dropped a row and names the agent in no other. */
export class DroppedRowError extends AgentsIndexUnreadError {
  constructor(scope: Scope) {
    super(scope, `the ${scope} scope's agents index holds a dropped row`);
    this.name = "DroppedRowError";
  }
}

// Whether `row` is the plugin agent with the declared name `agent`, whose
// namespace is the segments between its first and last `:`. A segment that no
// name may hold matches no row.
function rowDeclares(row: AgentsIndexRow, agent: string): boolean {
  const namespace = agent.split(":").slice(1, -1);
  try {
    return (
      declaredAgentName(row.plugin, row.sourceAgent, namespace) === agent &&
      generatedAgentName(row.plugin, row.sourceAgent, namespace) === row.generatedName
    );
  } catch {
    return false;
  }
}

async function agentsIndexOf(scope: Scope, locations: ScopedLocations): Promise<LoadedAgentsIndex> {
  try {
    return await loadAgentsIndex(locations);
  } catch (error: unknown) {
    throw new AgentsIndexUnreadError(scope, errorMessage(error), { cause: error });
  }
}

async function scopeRow(
  scope: Scope,
  agent: string,
  cwd: string,
): Promise<InstalledAgentRow | undefined> {
  const locations = locationsFor(scope, cwd);
  const index = await agentsIndexOf(scope, locations);
  const row = index.agents.find(
    (candidate) => candidate.generatedName === agent || rowDeclares(candidate, agent),
  );
  // AG-4: a dropped row may be the one that names the agent.
  if (row === undefined && index.corruptions.length > 0) {
    throw new DroppedRowError(scope);
  }

  return row === undefined ? undefined : { row, locations };
}

/**
 * The row of the plugin agent named `agent`, by its declared or its generated
 * name, or `undefined` when no plugin installed one. It throws an
 * {@link AgentsIndexUnreadError} for an index that cannot answer.
 */
export async function findInstalledAgent(
  agent: string,
  { cwd, projectTrusted, userScope }: AgentPlace,
): Promise<InstalledAgentRow | undefined> {
  const project = (await projectScopeLoads(cwd, projectTrusted))
    ? await scopeRow("project", agent, cwd)
    : undefined;
  return project ?? (userScope === false ? undefined : await scopeRow("user", agent, cwd));
}

// Whether an earlier release wrote the row and left the value `model` out of
// the agent file, because it knew no Claude model of that name. Its warning in
// the row is the only sign, and no other release writes that text.
function leftOutEarlier(model: string, warnings: readonly string[]): boolean {
  return (
    !namesClaudeModel(model.trim()) &&
    warnings.includes(`unknown model "${model}" -- omitted from generated frontmatter`)
  );
}

/**
 * The model of an installed agent, from its row (D-CPL-08). The `model` line of
 * the generated file does not count: it is empty for `inherit`, and an earlier
 * release wrote the Claude id there that the value meant to it. A value that
 * an earlier release left out counts as none until a command writes the agent
 * again (D-CPL4-07).
 */
export function agentFileModel({
  originalModel,
  warnings,
}: Pick<AgentsIndexRow, "originalModel" | "warnings">): AgentFileModel {
  if (originalModel === undefined || leftOutEarlier(originalModel, warnings)) {
    return { kind: "none" };
  }

  return originalModel.trim().toLowerCase() === "inherit"
    ? { kind: "session" }
    : { kind: "value", value: originalModel };
}
