// orchestrators/fork/plugin-agent.ts
//
// FMRUN-04 / D-RG6-03: the agent a fork runs, from the `agent` value of its
// frontmatter. The value matches Claude Code's names as exact strings: no
// value, `general-purpose`, `Explore`, `Plan`, or an installed plugin agent's
// `<plugin>:<agent>`. Any other value runs as `general-purpose`, with Claude
// Code's debug line.
//
// A plugin agent is found in the agents index of the project scope, while that
// scope loads, then of the user scope (`agent-models/installed-agent.ts`).
// NFR-10: its generated file is read only from inside the scope's agents
// directory.
//
// Corrupt data fails closed: when an index or the generated file cannot be
// read, or an index with a dropped row has no matching row, the agent is
// `unreadable` and the fork must not run without the author's prompt and tool
// list. A project scope that does not read hides what would shadow the user
// scope, so it fails too. One debug line names the failure class.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { agentToolRefusal } from "../../bridges/agents/frontmatter.ts";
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
import { parseFrontmatter } from "../../platform/pi-api.ts";
import { compactOutput } from "../../shared/child-output.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import {
  agentFileModel,
  AgentsIndexUnreadError,
  DroppedRowError,
  findInstalledAgent,
} from "../agent-models/installed-agent.ts";

import type { ForkAgentDefinition } from "../../domain/fork-agent.ts";
import type { AgentFileModel, AgentPlace } from "../agent-models/installed-agent.ts";

/** The agent of one fork: its Claude Code name and the definition it runs. */
export interface ResolvedForkAgent {
  readonly claudeName: string;
  readonly definition: ForkAgentDefinition;
  /** The reason a fork cannot run with the requested tools. */
  readonly refusal?: string;
  /** The model that a plugin gave its agent; absent for a built-in agent. */
  readonly model?: AgentFileModel;
  /**
   * D-CPL4-04: set for an agent that names no model and takes the one of
   * `CLAUDE_CODE_SUBAGENT_MODEL`, which `Explore` and `Plan` do not.
   */
  readonly takesVariable?: true;
}

/** How the resolution reads a generated agent file. */
export interface ForkAgentReads {
  readonly readText: (file: string) => Promise<string>;
}

const FILE_READS: ForkAgentReads = { readText: (file) => readFile(file, "utf8") };

const BUILT_IN_AGENTS: ReadonlyMap<string, () => ForkAgentDefinition> = new Map([
  [CLAUDE_EXPLORE, exploreAgent],
  [CLAUDE_PLAN, planAgent],
]);

// T-06-10: the most UTF-16 code units of an `agent` value a debug line shows.
const MAX_SHOWN_AGENT_LENGTH = 128;

function generalPurpose(): ResolvedForkAgent {
  return {
    claudeName: CLAUDE_GENERAL_PURPOSE,
    definition: generalPurposeAgent(),
    takesVariable: true,
  };
}

function shownAgent(agent: string): string {
  return cutAtCodePoint(compactOutput(agent), MAX_SHOWN_AGENT_LENGTH);
}

// OBS-01: a failure is named by its class, since its message may name a path.
// A dropped row's message is fixed text.
function failureReason(error: unknown): string {
  if (error instanceof DroppedRowError) {
    return error.message;
  }

  const cause = error instanceof AgentsIndexUnreadError ? error.cause : error;
  return cause instanceof Error ? cause.name : typeof cause;
}

// The copy of the plugin agent named `agent` and the model that its plugin gave
// it, or undefined when no scope that loads has such a row.
async function pluginAgent(
  agent: string,
  place: AgentPlace,
  reads: ForkAgentReads,
): Promise<Omit<ResolvedForkAgent, "claudeName"> | undefined> {
  const installed = await findInstalledAgent(agent, place);
  if (installed === undefined) {
    return undefined;
  }

  const { row, locations } = installed;
  await assertPathInside(locations.agentsDir, row.targetPath, "agent target path");
  const { frontmatter, body } = parseFrontmatter(await reads.readText(row.targetPath));
  const model = agentFileModel(row);
  const refusal = agentToolRefusal(agent, frontmatter);
  return {
    definition: pluginAgentCopy(frontmatter, body, path.dirname(row.targetPath)),
    model,
    ...(refusal === undefined ? {} : { refusal }),
    ...(model.kind === "none" && { takesVariable: true }),
  };
}

/**
 * D-RG6-03: the agent that the fork of `skillName` runs for its `agent`
 * value. A value that names no available agent runs as `general-purpose`, and
 * a plugin agent that cannot be read is `unreadable`.
 */
export async function resolveForkAgent(
  skillName: string,
  agent: string | undefined,
  place: AgentPlace,
  reads: ForkAgentReads = FILE_READS,
): Promise<ResolvedForkAgent | "unreadable"> {
  if (agent === undefined || agent === "" || agent === CLAUDE_GENERAL_PURPOSE) {
    return generalPurpose();
  }

  const builtIn = BUILT_IN_AGENTS.get(agent);
  if (builtIn !== undefined) {
    return { claudeName: agent, definition: builtIn() };
  }

  let installed: Awaited<ReturnType<typeof pluginAgent>>;
  try {
    installed = agent.includes(":") ? await pluginAgent(agent, place, reads) : undefined;
  } catch (error) {
    hookDebugLog(
      `Forked command ${skillName}: agent '${shownAgent(agent)}' did not read (${failureReason(error)}), so the fork failed`,
      "fork",
    );
    return "unreadable";
  }

  if (installed === undefined) {
    hookDebugLog(
      `Forked command ${skillName}: agent '${shownAgent(agent)}' is not available as a fork base, running on 'general-purpose'`,
      "fork",
    );
    return generalPurpose();
  }

  return { claudeName: agent, ...installed };
}
