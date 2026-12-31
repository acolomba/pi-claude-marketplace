/** @fileoverview Applies the main agent to the session after plugin reconciliation. */

import { resolveClaudeModel } from "../domain/claude-model.ts";
import { loadMainAgent, type MainAgent } from "../orchestrators/main-agent.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";
import type { OwnModelSwitches } from "../shared/own-model-switch.ts";
import type { AgentModelNotice } from "./agent-model.ts";

async function selectModel(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  switches: OwnModelSwitches,
  notice: AgentModelNotice,
  agent: MainAgent,
) {
  const written = agent.model;
  if (written === undefined) {
    return;
  }

  const choice = resolveClaudeModel(written, {
    session: ctx.model,
    all: ctx.modelRegistry.getAll(),
    available: ctx.modelRegistry.getAvailable(),
  });
  if (choice.kind === "unavailable") {
    notice.warn(ctx, { agent: agent.name, written, reason: choice.reason });
  } else if (choice.kind === "model") {
    switches.begin(choice.model);
    try {
      if (!(await pi.setModel(choice.model))) {
        notice.warn(ctx, { agent: agent.name, written, reason: "no-key" });
      }
    } finally {
      switches.end(choice.model);
    }
  }
}

/** Registers the startup flag and applies the chosen agent on each turn. */
export function registerMainAgent(
  pi: ExtensionAPI,
  switches: OwnModelSwitches,
  notice: AgentModelNotice,
  readAgent = loadMainAgent,
): {
  readonly load: (ctx: ExtensionContext, projectLoads: boolean) => Promise<void>;
  readonly limits: () => readonly string[];
  readonly registerLimits: () => void;
} {
  let agent: MainAgent | undefined;
  pi.registerFlag("agent", {
    type: "string",
    description: "Run the session as an installed plugin agent.",
  });
  pi.on("before_agent_start", ({ systemPromptOptions }) => {
    if (agent === undefined) {
      return;
    }

    if (agent.prompt !== "") {
      systemPromptOptions.customPrompt = agent.prompt;
    }

    if (agent.limits.includes("Skill")) {
      systemPromptOptions.skills = [];
    }

    systemPromptOptions.selectedTools = systemPromptOptions.selectedTools.filter(agent.allows);
  });

  return {
    load: async (ctx: ExtensionContext, projectLoads: boolean) => {
      agent = undefined;
      try {
        agent = await readAgent(ctx.cwd, projectLoads, pi.getFlag("agent"), pi);
        if (agent !== undefined) {
          await selectModel(pi, ctx, switches, notice, agent);
        }
      } catch {
        hookDebugLog("Could not apply the main agent settings.", "models");
      }
    },
    limits: () => agent?.limits ?? [],
    registerLimits: () => {
      pi.on("tool_call", (event) => agent?.check(event));
    },
  };
}
