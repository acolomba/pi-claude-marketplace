// orchestrators/agent-models/agent-start.ts
//
// D-CPL4-05: which agents a call starts, which value decides the model of each
// one, and what that value selects now. pi-subagents ranks the model of the
// call before the user's `subagents.agentOverridesByProvider` and
// `subagents.agentOverrides`, those before the agent's file, and
// `subagents.defaultModel` last (D-CPL4-04). This module reads them in that
// order and from the files that pi-subagents reads.
//
// An agent whose value names a model of Pi's registry is none of our concern.
// The others run on the model that the router chooses in the child, and this
// module asks the same rule in the session that starts them.

import {
  createHookToolView,
  SUBAGENT_LAUNCH_TOOL_NAME,
} from "../../bridges/hooks/mcp-tool-view.ts";
import {
  AGENT_MODEL_PROVIDER,
  agentModelValue,
  physicalModels,
  realModel,
  resolveAgentModel,
} from "../../domain/agent-model.ts";
import { SUBAGENT_TOOL_NAME } from "../../domain/components/hooks/agent-call.ts";
import { agentOverrideOf, modelScopeOf, subagentDefaultModelOf } from "../../domain/model-scope.ts";
import { parseFrontmatter, THINKING_LEVELS } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { agentEntries, requestedAgent } from "../run-settings/start-limits.ts";

import { agentFileModel, findInstalledAgent } from "./installed-agent.ts";
import { readScopeSettings } from "./scope-settings.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type { AgentModelChoice, AgentModelReason } from "../../domain/agent-model.ts";
import type { ModelRef } from "../../domain/claude-model.ts";
import type { ModelScope, ModelScopeSettings } from "../../domain/model-scope.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  ToolCallEvent,
} from "../../platform/pi-api.ts";
import type { AgentEntry } from "../run-settings/start-limits.ts";
import type { AgentFileModel } from "./installed-agent.ts";
import type { ReadScopeSettings } from "./scope-settings.ts";

/** What a start reads of the session that makes it. */
export type AgentStartContext = Pick<
  ExtensionContext,
  "cwd" | "isProjectTrusted" | "model" | "modelRegistry" | "scopedModels" | "sessionManager"
>;

/** An agent that does not run on the model that its value names. */
export interface AgentModelFallback {
  readonly agent: string;
  /** The value as its author wrote it. */
  readonly written: string;
  readonly reason: AgentModelReason;
}

/**
 * The model that a start asks for: a value of ours, the model of the session,
 * a value that names no model, or a model that pi-subagents finds itself.
 */
type Wanted = Exclude<AgentFileModel, { readonly kind: "none" }>;

const SESSION: Wanted = { kind: "session" };
const REAL: Wanted = { kind: "real" };

function modelName({ provider, id }: ModelRef): string {
  return `${provider}/${id}`;
}

function withoutLevel(name: string): string {
  const level = THINKING_LEVELS.find((candidate) => name.endsWith(`:${candidate}`));
  return level === undefined ? name : name.slice(0, -level.length - 1);
}

// The model that pi-subagents finds for `name`: by its full name, else by its
// id at the provider of the session, else by an id that one provider offers.
function listedModel(name: string, ctx: AgentStartContext): ModelRef | undefined {
  const wanted = name.toLowerCase();
  const models = ctx.modelRegistry.getAvailable();
  const sameId = models.filter(({ id }) => id.toLowerCase() === wanted);
  return (
    models.find((model) => modelName(model).toLowerCase() === wanted) ??
    sameId.find(({ provider }) => provider === ctx.model?.provider) ??
    (sameId.length === 1 ? sameId[0] : undefined)
  );
}

// What the text of a call or of a setting asks for. `inherit` and an empty
// text give the model of the session, as in pi-subagents.
function namedModel(text: string, ctx: AgentStartContext): Wanted {
  const name = text.trim();
  if (name === "" || name === "inherit") {
    return SESSION;
  }

  const model = listedModel(name, ctx) ?? listedModel(withoutLevel(name), ctx);
  const value = model?.provider === AGENT_MODEL_PROVIDER ? agentModelValue(model.id) : undefined;
  return value === undefined ? REAL : { kind: "virtual", value, written: value };
}

/** An installed agent by the name that pi-subagents gives it, and the model of its file. */
interface InstalledAgent {
  readonly name: string;
  readonly model: AgentFileModel;
}

// The installed agent that a start names. An index that cannot answer counts
// as none and leaves one debug line.
async function installedAgent(
  requested: string,
  ctx: AgentStartContext,
): Promise<InstalledAgent | undefined> {
  try {
    const found = await findInstalledAgent(requested, {
      cwd: ctx.cwd,
      projectTrusted: ctx.isProjectTrusted(),
    });
    if (found === undefined) {
      return undefined;
    }

    const { row } = found;
    const held = row.mcpImplementation === "adapter" ? row.mcpForms.adapter : row.mcpForms.builtin;
    const { frontmatter } = parseFrontmatter(held.frontmatter);
    const { name } = frontmatter;
    return {
      name: typeof name === "string" ? name : row.generatedName,
      model: agentFileModel(frontmatter, row.originalModel),
    };
  } catch (error: unknown) {
    hookDebugLog(`the agent of a call cannot be looked up: ${errorMessage(error)}`, "models");
    return undefined;
  }
}

// D-CPL4-04: the model of a start whose call names none.
function configuredModel(
  { name, model }: InstalledAgent,
  settings: ModelScopeSettings,
  ctx: AgentStartContext,
): Wanted {
  const override = agentOverrideOf(settings, name, ctx.model?.provider);
  if (typeof override === "string") {
    return namedModel(override, ctx);
  }

  // `false` takes the model of the file away, and with it the default.
  if (override === false) {
    return SESSION;
  }

  return model.kind === "none" ? namedModel(subagentDefaultModelOf(settings) ?? "", ctx) : model;
}

/** What the model of one agent resolves to in the session that starts it. */
interface Selection {
  readonly choice: AgentModelChoice<PiModel>;
  readonly fallback: AgentModelFallback | undefined;
}

// The value that a start wants, resolved by the rule of the router. A value
// that names no model runs on the session's model, and so does an agent that
// asks for it. A strict list without that model stops the child, and
// pi-subagents says why.
function select(
  wanted: Exclude<Wanted, { readonly kind: "real" }>,
  agent: string,
  scope: ModelScope | undefined,
  ctx: AgentStartContext,
): Selection {
  const parent = realModel(ctx.model, ctx);
  if (wanted.kind === "virtual") {
    const snapshot = {
      all: physicalModels(ctx.modelRegistry.getAll()),
      available: physicalModels(ctx.modelRegistry.getAvailable()),
    };
    const choice = resolveAgentModel(wanted.value, { snapshot, parent, scope });
    return {
      choice,
      fallback:
        choice.kind === "session"
          ? { agent, written: wanted.written, reason: choice.reason }
          : undefined,
    };
  }

  if (parent === undefined || scope?.refuses(parent) === true) {
    return { choice: { kind: "unavailable", reason: "scope" }, fallback: undefined };
  }

  return {
    choice: { kind: "session", model: parent, reason: "unknown" },
    fallback:
      wanted.kind === "unusable"
        ? { agent, written: wanted.written, reason: "unknown" }
        : undefined,
  };
}

// The user's list of models as pi-subagents reads it here: `inherit` in it
// stands for the name of the session's model, also of one of ours.
function scopeFor(
  settings: ModelScopeSettings,
  ctx: AgentStartContext,
  agent?: string,
): ModelScope | undefined {
  return modelScopeOf(settings, {
    parent: ctx.model,
    scoped: ctx.scopedModels.map(({ model }) => model),
    ...(agent === undefined ? {} : { agent }),
  });
}

// The settings, read at the first use and once.
function settingsOnce(
  ctx: AgentStartContext,
  readSettings: ReadScopeSettings,
): () => ModelScopeSettings {
  let settings: ModelScopeSettings | undefined;
  return () => (settings ??= readSettings(ctx.cwd, ctx.isProjectTrusted()));
}

// The model that a start asks for. An agent that no plugin installed is ours
// only when its call names one of our models.
function wantedModel(
  { model }: AgentEntry,
  installed: InstalledAgent | undefined,
  settings: () => ModelScopeSettings,
  ctx: AgentStartContext,
): Wanted {
  if (typeof model === "string") {
    return namedModel(model, ctx);
  }

  return installed === undefined ? REAL : configuredModel(installed, settings(), ctx);
}

async function startOf(
  entry: AgentEntry,
  settings: () => ModelScopeSettings,
  ctx: AgentStartContext,
): Promise<AgentModelFallback | undefined> {
  const requested = requestedAgent(entry);
  if (requested === undefined || requested === "") {
    return undefined;
  }

  const installed = await installedAgent(requested, ctx);
  const wanted = wantedModel(entry, installed, settings, ctx);
  const agent = installed?.name ?? requested;
  return wanted.kind === "real"
    ? undefined
    : select(wanted, agent, scopeFor(settings(), ctx, agent), ctx).fallback;
}

/** The tools of pi-subagents whose calls name the agents that they start. */
const AGENT_TOOLS: ReadonlySet<string> = new Set([SUBAGENT_TOOL_NAME, SUBAGENT_LAUNCH_TOOL_NAME]);

/** The reader of the calls that start agents. */
export interface AgentStarts {
  /**
   * The agents that the call `event` starts on another model than the one that
   * their value names. It reads nothing for a call of another tool, and it
   * throws for settings that cannot be read, with which pi-subagents starts
   * nothing.
   */
  readonly fallbacks: (
    event: Pick<ToolCallEvent, "toolName" | "input">,
    ctx: AgentStartContext,
  ) => Promise<readonly AgentModelFallback[]>;
}

/**
 * Creates the reader for the session of `pi`. It reads nothing from Pi.
 * D-RG4-01: it reads only the calls of pi-subagents' own tools.
 */
export function createAgentStarts(
  pi: ExtensionAPI,
  readSettings: ReadScopeSettings = readScopeSettings,
  tools: Pick<HookToolView, "agentTool"> = createHookToolView(pi),
): AgentStarts {
  return {
    fallbacks: async ({ toolName, input }, ctx) => {
      if (!AGENT_TOOLS.has(toolName) || !(await tools.agentTool(toolName))) {
        return [];
      }

      const settings = settingsOnce(ctx, readSettings);
      const starts = await Promise.all(
        agentEntries(input).map(async (entry) => startOf(entry, settings, ctx)),
      );
      return starts.filter((fallback) => fallback !== undefined);
    },
  };
}

/** The model that the definition of a fork names, and the agent that falls back. */
export interface ForkAgentModel {
  /** `undefined` leaves the definition as the agent's file has it. */
  readonly model: string | undefined;
  readonly fallback: AgentModelFallback | undefined;
}

const AS_THE_FILE: ForkAgentModel = { model: undefined, fallback: undefined };

/**
 * D-CPL4-05: the model of a fork that runs the agent `agent`, whose file has
 * the model `model`. A definition cannot hold an empty model, so an agent that
 * follows the session names the session's real model, and `inherit` lets
 * pi-subagents say why no model can run. Only the user's list for all agents
 * counts, because the agent of a fork has a new name for each run. A failure
 * leaves the definition as it is and writes one debug line.
 */
export function forkAgentModel(
  agent: string,
  model: AgentFileModel,
  ctx: AgentStartContext,
  readSettings: ReadScopeSettings = readScopeSettings,
): ForkAgentModel {
  if (model.kind === "none" || model.kind === "real") {
    return AS_THE_FILE;
  }

  try {
    const settings = readSettings(ctx.cwd, ctx.isProjectTrusted());
    const { choice, fallback } = select(model, agent, scopeFor(settings, ctx), ctx);
    return {
      model: choice.kind === "unavailable" ? "inherit" : modelName(choice.model),
      fallback,
    };
  } catch (error: unknown) {
    hookDebugLog(`the model of a fork is not known: ${errorMessage(error)}`, "models");
    return AS_THE_FILE;
  }
}
