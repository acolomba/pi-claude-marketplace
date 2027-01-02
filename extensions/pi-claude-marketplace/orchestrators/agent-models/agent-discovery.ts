import { realpath } from "node:fs/promises";
import path from "node:path";

import { GENERATED_AGENT_PREFIX } from "../../bridges/agents/marker.ts";
import { agentDescriptionOf } from "../../domain/model-scope.ts";
import { loadAgentsIndex } from "../../persistence/agents-index-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { sessionRecords } from "../../persistence/project-disables.ts";
import { isRecordedButDisabled, loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { projectScopeLoads } from "../scope-roots.ts";
import { recordedPlugins } from "../skill-hooks.ts";

import { winningAgentDescriptions } from "./agent-file.ts";
import { projectRootOf, readScopeSettings } from "./scope-settings.ts";

import type { AgentsIndexRow } from "../../persistence/agents-index-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { PluginInstallRecord } from "../../persistence/state-io.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";

/** Session settings that select plugin agents and their descriptions. */
export interface AgentContext extends Pick<ExtensionContext, "cwd" | "isProjectTrusted"> {
  readonly model?: { readonly provider: string } | undefined;
}

async function installedFile(locations: ScopedLocations, row: AgentsIndexRow) {
  const { targetPath, generatedName, declaredName } = row;
  if (
    !generatedName.startsWith(GENERATED_AGENT_PREFIX) ||
    path.dirname(targetPath) !== locations.agentsDir ||
    path.basename(targetPath) !== `${generatedName}.md`
  ) {
    return undefined;
  }

  try {
    await assertPathInside(locations.scopeRoot, targetPath, "plugin agent");
    return { file: await realpath(targetPath), declaredName };
  } catch {
    // A missing or linked file cannot supply a plugin description.
    return undefined;
  }
}

async function enabledFiles(locations: ScopedLocations, projectLoads: boolean) {
  try {
    const { agents } = await loadAgentsIndex(locations);
    if (agents.length === 0) {
      return [];
    }

    const state = await sessionRecords(
      await loadState(locations.extensionRoot),
      locations,
      projectLoads,
    );
    const owners = recordedPlugins<PluginInstallRecord>(state).filter(
      ({ plugin }) => !isRecordedButDisabled(plugin),
    );
    const enabled = agents.filter((row) =>
      owners.some(
        ({ marketplace, pluginId, plugin }) =>
          marketplace === row.marketplace &&
          pluginId === row.plugin &&
          plugin.resources.agents.includes(row.generatedName),
      ),
    );
    const files = await Promise.all(enabled.map((row) => installedFile(locations, row)));
    return files.filter((file) => file !== undefined);
  } catch {
    hookDebugLog(`Could not list the agents of the ${locations.scope} scope.`, "models");
    return [];
  }
}

async function availableAgents(ctx: AgentContext): Promise<ReadonlyMap<string, string>> {
  const agents = new Map<string, string>();
  try {
    const root = ctx.isProjectTrusted() ? projectRootOf(ctx.cwd) : undefined;
    const cwd = root ?? ctx.cwd;
    const projectLoads = await projectScopeLoads(cwd, root !== undefined);
    const files = await enabledFiles(locationsFor("user", cwd), projectLoads);
    if (projectLoads) {
      files.push(...(await enabledFiles(locationsFor("project", cwd), projectLoads)));
    }

    if (files.length === 0) {
      return agents;
    }

    const settings = readScopeSettings(ctx.cwd, projectLoads);
    const winners = winningAgentDescriptions({
      projectRoot: projectLoads ? root : undefined,
      settings,
    });
    for (const entry of files) {
      const winner = winners.get(entry.file);
      // Older rows have only the generated file name. The file holds the scoped name.
      if (!winner || (entry.declaredName !== undefined && entry.declaredName !== winner.name)) {
        continue;
      }

      const description = agentDescriptionOf(
        settings,
        winner.name,
        ctx.model?.provider,
        winner.description,
      );
      if (description !== undefined) {
        agents.set(winner.name, description);
      }
    }
  } catch {
    hookDebugLog("Could not read the settings for plugin agents.", "models");
  }

  return agents;
}

/** Checks whether this session can start a plugin agent by its scoped name. */
export async function isPluginAgent(name: string, ctx: AgentContext): Promise<boolean> {
  return (await availableAgents(ctx)).has(name);
}

function mentions(prompt: string, agents: ReadonlyMap<string, string>): Set<string> {
  const requested = new Set<string>();
  for (const [mention] of prompt.matchAll(/(?<![^\s([{])@agent-\S+/gu)) {
    const token = mention.slice("@agent-".length);
    let end = token.length;
    if (!agents.has(token)) {
      while (end > 0 && ".,!?:;)}]".includes(token.charAt(end - 1))) {
        end--;
      }
    }

    const name = token.slice(0, end);
    if (agents.has(name)) {
      requested.add(name);
    }
  }

  return requested;
}

/** Lists the agents for the parent model and asks it to delegate each explicit mention. */
export async function pluginAgentPrompt(
  prompt: string,
  ctx: AgentContext,
): Promise<string | undefined> {
  const agents = await availableAgents(ctx);
  if (agents.size === 0) {
    return undefined;
  }

  const lines = [
    "Use the subagent tool to delegate to these plugin agents.",
    "To name a single plugin run, give it a unique label such as reviewer. " +
      "Leave agentScope, cwd and machine unset. Use 1 to 80 characters, including one outside 0-9, a-f, A-F and hyphens. " +
      "In this session use that label as id with subagent_steer while running or subagent_resume after completion.",
  ];
  for (const [name, description] of agents) {
    lines.push(JSON.stringify({ name, description }));
  }

  for (const name of mentions(prompt, agents)) {
    lines.push(
      `The user requested ${name}. Call subagent with agent ${JSON.stringify(name)} and a task based on the full message.`,
    );
  }

  return lines.join("\n");
}
