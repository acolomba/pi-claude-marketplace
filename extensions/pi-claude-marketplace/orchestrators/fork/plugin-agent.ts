// orchestrators/fork/plugin-agent.ts
//
// FMRUN-04 / D-RG6-03: the agent a fork runs, from the `agent` value of its
// frontmatter. The value matches Claude Code's names as exact strings: no
// value, `general-purpose`, `Explore`, `Plan`, or an installed plugin agent's
// `<plugin>:<agent>`. Any other value runs as `general-purpose`, with Claude
// Code's debug line.
//
// A plugin agent is found in the agents index of the project scope, in a
// trusted project only, then of the user scope. A row keeps no namespace
// (D-CF4-01), so a row matches when both its declared name and its generated
// name are those of the value's namespace. NFR-10: its generated file is read
// only from inside the scope's agents directory.
//
// Corrupt data fails closed: when an index or the generated file cannot be
// read, or an index with a dropped row has no matching row, the agent is
// `unreadable` and the fork must not run without the author's prompt and tool
// list. A project scope that does not read hides what would shadow the user
// scope, so it fails too. One debug line names the failure class.

import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  CLAUDE_EXPLORE,
  CLAUDE_GENERAL_PURPOSE,
  CLAUDE_PLAN,
  cutAtCodePoint,
  exploreAgent,
  generalPurposeAgent,
  planAgent,
  pluginAgentCopy,
} from "../../domain/fork-agent.ts";
import { declaredAgentName, generatedAgentName } from "../../domain/name.ts";
import { loadAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { parseFrontmatter } from "../../platform/pi-api.ts";
import { compactOutput } from "../../shared/child-output.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import type { ForkAgentDefinition } from "../../domain/fork-agent.ts";
import type { AgentsIndexRow } from "../../persistence/agents-index-io.ts";
import type { Scope } from "../../shared/types.ts";

/** The agent of one fork: its Claude Code name and the definition it runs. */
export interface ResolvedForkAgent {
  readonly claudeName: string;
  readonly definition: ForkAgentDefinition;
}

/** Where a fork looks for a plugin agent. */
export interface ForkAgentPlace {
  readonly cwd: string;
  readonly projectTrusted: boolean;
}

/** How the resolution reads a generated agent file. */
export interface ForkAgentReads {
  readonly readText: (file: string) => Promise<string>;
}

const FILE_READS: ForkAgentReads = { readText: (file) => readFile(file, "utf8") };

const BUILT_IN_AGENTS: ReadonlyMap<string, () => ForkAgentDefinition> = new Map([
  [CLAUDE_GENERAL_PURPOSE, generalPurposeAgent],
  [CLAUDE_EXPLORE, exploreAgent],
  [CLAUDE_PLAN, planAgent],
]);

// T-06-10: the most UTF-16 code units of an `agent` value a debug line shows.
const MAX_SHOWN_AGENT_LENGTH = 128;

function generalPurpose(): ResolvedForkAgent {
  return { claudeName: CLAUDE_GENERAL_PURPOSE, definition: generalPurposeAgent() };
}

function shownAgent(agent: string): string {
  return cutAtCodePoint(compactOutput(agent), MAX_SHOWN_AGENT_LENGTH);
}

/** A scope whose agents index dropped a row and names the agent in no other. */
class DroppedRowError extends Error {
  constructor(scope: Scope) {
    super(`the ${scope} scope's agents index holds a dropped row`);
    this.name = "DroppedRowError";
  }
}

// OBS-01: a failure is named by its class, since its message may name a path.
// A dropped row's message is fixed text.
function failureReason(error: unknown): string {
  if (error instanceof DroppedRowError) {
    return error.message;
  }

  return error instanceof Error ? error.name : typeof error;
}

// Whether `row` is the plugin agent named `agent`, whose namespace is the
// segments between its first and last `:`. A segment that no name may hold
// matches no row.
function rowNames(row: AgentsIndexRow, agent: string): boolean {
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

// The copy of the plugin agent named `agent` in `scope`, or undefined when the
// scope's agents index has no such row.
async function scopeAgent(
  scope: Scope,
  agent: string,
  cwd: string,
  reads: ForkAgentReads,
): Promise<ForkAgentDefinition | undefined> {
  const locations = locationsFor(scope, cwd);
  const index = await loadAgentsIndex(locations);
  const row = index.agents.find((candidate) => rowNames(candidate, agent));
  if (row === undefined) {
    // AG-4: a dropped row may be the one that names the agent.
    if (index.corruptions.length > 0) {
      throw new DroppedRowError(scope);
    }

    return undefined;
  }

  await assertPathInside(locations.agentsDir, row.targetPath, "agent target path");
  const { frontmatter, body } = parseFrontmatter(await reads.readText(row.targetPath));
  return pluginAgentCopy(frontmatter, body, path.dirname(row.targetPath));
}

async function pluginAgent(
  agent: string,
  { cwd, projectTrusted }: ForkAgentPlace,
  reads: ForkAgentReads,
): Promise<ForkAgentDefinition | undefined> {
  const project = projectTrusted ? await scopeAgent("project", agent, cwd, reads) : undefined;
  return project ?? (await scopeAgent("user", agent, cwd, reads));
}

/**
 * D-RG6-03: the agent that the fork of `skillName` runs for its `agent`
 * value. A value that names no available agent runs as `general-purpose`, and
 * a plugin agent that cannot be read is `unreadable`.
 */
export async function resolveForkAgent(
  skillName: string,
  agent: string | undefined,
  place: ForkAgentPlace,
  reads: ForkAgentReads = FILE_READS,
): Promise<ResolvedForkAgent | "unreadable"> {
  if (agent === undefined || agent === "") {
    return generalPurpose();
  }

  const builtIn = BUILT_IN_AGENTS.get(agent);
  if (builtIn !== undefined) {
    return { claudeName: agent, definition: builtIn() };
  }

  let definition: ForkAgentDefinition | undefined;
  try {
    definition = agent.includes(":") ? await pluginAgent(agent, place, reads) : undefined;
  } catch (error) {
    hookDebugLog(
      `Forked command ${skillName}: agent '${shownAgent(agent)}' did not read (${failureReason(error)}), so the fork failed`,
      "fork",
    );
    return "unreadable";
  }

  if (definition === undefined) {
    hookDebugLog(
      `Forked command ${skillName}: agent '${shownAgent(agent)}' is not available as a fork base, running on 'general-purpose'`,
      "fork",
    );
    return generalPurpose();
  }

  return { claudeName: agent, definition };
}
