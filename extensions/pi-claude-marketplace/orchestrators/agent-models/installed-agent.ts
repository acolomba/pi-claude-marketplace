// orchestrators/agent-models/installed-agent.ts
//
// D-CPL4-05: the installed agent that a call or a fork names, from the index
// of its scope, and what the `model` line of its generated file says. The
// project scope comes first, and only while it loads (D-LOC-01, D-SI-01).
//
// A row keeps no namespace (D-CF4-01), so a row matches a declared name when
// both its declared name and its generated name are those of the name's
// namespace. pi-subagents also knows an agent by its generated name.

import { AGENT_MODEL_PROVIDER, agentModelOf, agentModelValue } from "../../domain/agent-model.ts";
import { declaredAgentName, generatedAgentName } from "../../domain/name.ts";
import { loadAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { projectScopeLoads } from "../scope-roots.ts";

import type { AgentsIndexRow } from "../../persistence/agents-index-io.ts";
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
 * What the `model` line of a generated agent file says. `none` has no line, so
 * pi-subagents' own default holds. `session` and `unusable` have an empty one,
 * which gives the session's model. `real` names a model of Pi's registry, as an
 * earlier release wrote it.
 */
export type AgentFileModel =
  | { readonly kind: "none" }
  | { readonly kind: "session" }
  | { readonly kind: "unusable"; readonly written: string }
  | { readonly kind: "virtual"; readonly value: string; readonly written: string }
  | { readonly kind: "real" };

/** A scope whose agents index dropped a row and names the agent in no other. */
export class DroppedRowError extends Error {
  constructor(scope: Scope) {
    super(`the ${scope} scope's agents index holds a dropped row`);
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

async function scopeRow(
  scope: Scope,
  agent: string,
  cwd: string,
): Promise<InstalledAgentRow | undefined> {
  const locations = locationsFor(scope, cwd);
  const index = await loadAgentsIndex(locations);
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
 * name, or `undefined` when no plugin installed one. It throws for an index
 * that cannot answer.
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

/**
 * What the `model` line of the frontmatter of a generated file says.
 * `originalModel` is the value that the plugin wrote, as the row holds it.
 */
export function agentFileModel(
  frontmatter: Readonly<Record<string, unknown>>,
  originalModel: string | undefined,
): AgentFileModel {
  if (!Object.hasOwn(frontmatter, "model")) {
    return { kind: "none" };
  }

  const { model } = frontmatter;
  if (typeof model !== "string" || model === "") {
    return originalModel !== undefined && agentModelOf(originalModel).kind === "unusable"
      ? { kind: "unusable", written: originalModel }
      : { kind: "session" };
  }

  const prefix = `${AGENT_MODEL_PROVIDER}/`;
  const value = model.startsWith(prefix) ? agentModelValue(model.slice(prefix.length)) : undefined;
  return value === undefined
    ? { kind: "real" }
    : { kind: "virtual", value, written: originalModel ?? value };
}
