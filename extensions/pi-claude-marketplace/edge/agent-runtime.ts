/** @fileoverview Applies an installed agent's fields inside the child that owns each model request. */

import { agentContext } from "../orchestrators/agent-context.ts";
import { runsAgentFile } from "../orchestrators/agent-models/agent-file.ts";
import { agentGatewayRefusal } from "../orchestrators/agent-models/agent-start.ts";
import { findInstalledAgent } from "../orchestrators/agent-models/installed-agent.ts";
import { readQualifiedSkillPreloads } from "../orchestrators/agent-models/qualified-skills.ts";
import { projectRootOf, readScopeSettings } from "../orchestrators/agent-models/scope-settings.ts";
import { isForkChild, readForkLaunch, recordForkLimit } from "../orchestrators/fork/fork-launch.ts";
import { parseFrontmatter } from "../platform/pi-api.ts";
import { activeAgentName } from "../platform/subagent-child.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import { applyAgentRequest } from "./agent-request.ts";

import type { AgentPlace } from "../orchestrators/agent-models/installed-agent.ts";
import type { ForkLaunch } from "../orchestrators/fork/fork-launch.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";

type Fields = Readonly<Record<string, unknown>>;

export interface ChildSource {
  readonly lane: "child" | "fork" | "background";
  readonly backgroundAgent?: string | undefined;
  readonly projectTrusted?: boolean | undefined;
  readonly slot?: object;
}

interface ChildIdentity {
  readonly name: string;
  readonly fork: boolean;
  readonly launch?: ForkLaunch;
}

function identity(
  name: string,
  source: ChildSource,
  ctx: ExtensionContext,
): ChildIdentity | undefined {
  if (source.lane === "fork") {
    const read = readForkLaunch(name, source.slot);
    if (read.kind !== "launch" || read.launch.hooks === undefined) {
      return undefined;
    }

    return { name: read.launch.hooks.claudeAgent, fork: true, launch: read.launch };
  }

  // Both entries load in a waiting fork. Only the fork's entry owns the run.
  if (source.lane === "child" && isForkChild(ctx.sessionManager, source.slot)) {
    return undefined;
  }

  return { name: source.backgroundAgent ?? name, fork: source.backgroundAgent !== undefined };
}

// pi-subagents trims the selected body and prefixes the active agent tag.
// Never look for the binding inside a skill, memory note, or user instruction.
const BINDING =
  /^<active_agent [^\n]+\/>\n\n(<!-- pi-claude-marketplace:(user|project):([^\s]+) -->(?:\n|$))/u;

async function installedFields(
  child: ChildIdentity,
  place: AgentPlace,
  binding: RegExpExecArray | null,
): Promise<{ fields: Fields; generatedName?: string } | undefined> {
  if (child.fork && !child.name.includes(":")) {
    return { fields: {} };
  }

  const scope = binding?.[2];
  const projectTrusted = place.projectTrusted && scope !== "user";
  const userScope = scope === "project" ? false : undefined;
  const installed = await findInstalledAgent(child.name, {
    cwd: place.cwd,
    projectTrusted,
    userScope,
  });
  if (installed === undefined) {
    return undefined;
  }

  const { row } = installed;
  if (binding && binding[3] !== encodeURIComponent(row.generatedName)) {
    return undefined;
  }

  if (
    !child.fork &&
    !runsAgentFile(row.targetPath, child.name, row.declaredName ?? child.name, {
      projectRoot: projectTrusted ? place.cwd : undefined,
      userScope,
      settings: readScopeSettings(place.cwd, projectTrusted),
    })
  ) {
    return undefined;
  }

  if (!binding && !child.fork) {
    return { fields: {} };
  }

  const form = row.mcpImplementation === "adapter" ? row.mcpForms.adapter : row.mcpForms.builtin;
  return {
    fields: parseFrontmatter(form.frontmatter).frontmatter,
    generatedName: row.generatedName,
  };
}

async function limitWindow(
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  window: unknown,
): Promise<void> {
  const model = ctx.model;
  if (
    model !== undefined &&
    typeof window === "number" &&
    Number.isSafeInteger(window) &&
    window >= 100_000 &&
    window < model.contextWindow
  ) {
    // Pi's native auto-compaction runs between turns. Manual compaction aborts the child.
    await pi.setModel({ ...model, contextWindow: window });
  }
}

/** Installs per-run handlers for a foreground child, a waiting fork, or a detached Pi. */
export function registerAgentRuntime(pi: ExtensionAPI, source: ChildSource): void {
  let fields: Fields = {};
  let launch: ForkLaunch | undefined;
  let turns = 0;

  pi.on("before_agent_start", async (event, ctx) => {
    turns = 0;
    fields = {};
    launch = undefined;
    const active = activeAgentName(event.systemPromptOptions);
    if (typeof active !== "string") {
      return undefined;
    }

    const child = identity(active, source, ctx);
    if (child === undefined) {
      return undefined;
    }

    try {
      const trusted = source.projectTrusted ?? ctx.isProjectTrusted();
      const root = trusted ? projectRootOf(ctx.cwd) : undefined;
      const place = { cwd: root ?? ctx.cwd, projectTrusted: root !== undefined };
      const { customPrompt, appendSystemPrompt } = event.systemPromptOptions;
      const binding = BINDING.exec(customPrompt ?? "") ?? BINDING.exec(appendSystemPrompt);
      const settings = await installedFields(child, place, binding);
      if (settings === undefined) {
        return undefined;
      }

      fields = settings.fields;
      launch = child.launch;
      await limitWindow(pi, ctx, fields.autoCompactWindow);

      const context = await agentContext(
        ctx.cwd,
        fields,
        child.fork,
        child.name,
        settings.generatedName,
      );
      const marker = binding?.[1];
      const original = marker ? event.systemPrompt.replace(marker, "") : event.systemPrompt;
      const prompt = await readQualifiedSkillPreloads(fields.qualifiedSkills, place, original);
      return context === "" && prompt === event.systemPrompt
        ? undefined
        : { systemPrompt: context === "" ? prompt : [prompt, context].join("\n\n") };
    } catch {
      hookDebugLog("Could not read the child agent settings.", "models");
      return undefined;
    }
  });

  pi.on("turn_end", (event, ctx) => {
    const { message } = event;
    if (
      message.role === "assistant" &&
      (message.stopReason === "error" || message.stopReason === "aborted")
    ) {
      return;
    }

    turns++;
    if (
      typeof fields.maxTurns === "number" &&
      turns >= fields.maxTurns &&
      event.toolResults.length > 0
    ) {
      if (launch !== undefined) {
        recordForkLimit(launch, turns);
      }

      ctx.abort();
    }
  });

  pi.on("before_provider_request", (event, ctx) => {
    if (ctx.model?.api === "anthropic-messages") {
      applyAgentRequest(event.payload, fields);
    }
  });
  pi.on("tool_call", (event) => agentGatewayRefusal(fields, event));
}
