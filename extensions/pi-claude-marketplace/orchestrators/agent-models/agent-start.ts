// orchestrators/agent-models/agent-start.ts
//
// D-CPL4-05: which agents a call starts, which value decides the model of each
// one, and what that value selects now. pi-subagents ranks the model of the
// call before the user's `subagents.agentOverridesByProvider` and
// `subagents.agentOverrides`, those before the agent's file, and
// `subagents.defaultModel` last (D-CPL4-04). This module reads them in that
// order and from the files that pi-subagents reads: those of the folder and
// the `agentScope` of the call.
//
// D-CPL4-04: `CLAUDE_CODE_SUBAGENT_MODEL` stands before
// `subagents.defaultModel`, for the agents that a plugin installed. Only the
// `subagent` tool takes it, because no other start lets an extension choose
// the model.
//
// An agent whose value names a model of Pi's registry is none of our concern.
// The others run on the model that the router chooses in the child, and this
// module asks the same rule in the session that starts them.
//
// D-CPL4-09: a call gets the real model of that answer in two more situations. A
// child that does not load the models of agents could not find one of ours by
// its name, and `subagents.modelScope` judges a model by its name.

import path from "node:path";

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
import { projectRootOf, readScopeSettings } from "./scope-settings.ts";
import { subagentDefaultOf } from "./subagent-default.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type { AgentModelChoice, AgentModelReason } from "../../domain/agent-model.ts";
import type { ModelRef, ModelSnapshot } from "../../domain/claude-model.ts";
import type { ModelScope, ModelScopeSettings } from "../../domain/model-scope.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  ToolCallEvent,
} from "../../platform/pi-api.ts";
import type { AgentEntry } from "../run-settings/start-limits.ts";
import type { AgentFileModel, AgentPlace } from "./installed-agent.ts";
import type { ReadScopeSettings } from "./scope-settings.ts";
import type { SubagentDefault } from "./subagent-default.ts";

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
  /** Set when the value is that of `CLAUDE_CODE_SUBAGENT_MODEL`. */
  readonly source?: "variable";
}

/** What the handler of a call does for one agent that the call starts. */
export interface AgentModelStart {
  /** The fields of the call that name the agent, as the call holds them. */
  readonly fields: Record<string, unknown>;
  /** The place of these fields among the entries of the call. */
  readonly index: number;
  /** The names by which pi-subagents can call the agent. */
  readonly agents: readonly string[];
  /** The `model` of these fields, else the one of the call around them. */
  readonly asked: unknown;
  /** The text for the `model` of these fields, or `undefined` to leave them alone. */
  readonly model: string | undefined;
  readonly fallback: AgentModelFallback | undefined;
}

/**
 * The model that a start asks for: a value of ours, the model of the session,
 * a value that names no model, or a model that pi-subagents finds itself. The
 * `level` is the thinking level that stands behind a name, with its colon.
 */
type Wanted = Exclude<AgentFileModel, { readonly kind: "none" }> & { readonly level?: string };

type OurWanted = Exclude<Wanted, { readonly kind: "real" }>;

const SESSION: OurWanted = { kind: "session" };
const REAL: Wanted = { kind: "real" };

function modelName({ provider, id }: ModelRef): string {
  return `${provider}/${id}`;
}

function levelOf(name: string): string {
  const level = THINKING_LEVELS.find((candidate) => name.endsWith(`:${candidate}`));
  return level === undefined ? "" : `:${level}`;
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

  const whole = listedModel(name, ctx);
  const level = whole === undefined ? levelOf(name) : "";
  const model = whole ?? listedModel(name.slice(0, name.length - level.length), ctx);
  const value = model?.provider === AGENT_MODEL_PROVIDER ? agentModelValue(model.id) : undefined;
  return value === undefined ? REAL : { kind: "virtual", value, written: value, level };
}

/** An installed agent by the name that pi-subagents gives it, and the model of its file. */
interface InstalledAgent {
  readonly name: string;
  readonly generatedName: string;
  readonly model: AgentFileModel;
  /** Whether the plugin wrote no model and the generated file has none. */
  readonly namesNone: boolean;
}

// The installed agent that a start names. An index that cannot answer counts
// as none and leaves one debug line.
async function installedAgent(
  requested: string,
  place: AgentPlace,
): Promise<InstalledAgent | undefined> {
  try {
    const found = await findInstalledAgent(requested, agentsPlace(place));
    if (found === undefined) {
      return undefined;
    }

    const { row } = found;
    const held = row.mcpImplementation === "adapter" ? row.mcpForms.adapter : row.mcpForms.builtin;
    const { frontmatter } = parseFrontmatter(held.frontmatter);
    const { name } = frontmatter;
    const { generatedName, originalModel } = row;
    const model = agentFileModel(frontmatter, originalModel);
    return {
      name: typeof name === "string" ? name : generatedName,
      generatedName,
      model,
      namesNone: model.kind === "none" && originalModel === undefined,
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

function realModels(ctx: AgentStartContext): ModelSnapshot<PiModel> {
  return {
    session: realModel(ctx.model, ctx),
    all: physicalModels(ctx.modelRegistry.getAll()),
    available: physicalModels(ctx.modelRegistry.getAvailable()),
  };
}

// The value that a start wants, resolved by the rule of the router. A value
// that names no model runs on the session's model, and so does an agent that
// asks for it. A strict list without that model stops the child, and
// pi-subagents says why.
function select(
  wanted: OurWanted,
  agent: string,
  scope: ModelScope | undefined,
  ctx: AgentStartContext,
): Selection {
  const snapshot = realModels(ctx);
  const { session: parent } = snapshot;
  if (wanted.kind === "virtual") {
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

/** Where a load looks for agents and settings, and what its children find. */
export interface AgentStartSources {
  /** Whether the children of the session load the models of agents. */
  readonly childrenKnow: () => boolean;
  /** Whether Pi trusts the project, by default the answer of the session. */
  readonly projectTrusted?: boolean | undefined;
  /** The environment that holds `CLAUDE_CODE_SUBAGENT_MODEL`. */
  readonly env?: NodeJS.ProcessEnv | undefined;
  readonly readSettings?: ReadScopeSettings | undefined;
  readonly tools?: Pick<HookToolView, "agentTool"> | undefined;
}

/** What the starts of one call share. */
interface CallSources {
  readonly ctx: AgentStartContext;
  /** Where pi-subagents looks for the agent of `fields`. */
  readonly placeOf: (fields: Fields) => AgentPlace;
  /** The settings that count in `place`, read once for each folder. */
  readonly settingsIn: (place: AgentPlace) => ModelScopeSettings;
  /** Whether the call can take a model, which one of `subagent_launch` cannot. */
  readonly takesModel: boolean;
  readonly childrenKnow: () => boolean;
  readonly env: NodeJS.ProcessEnv;
}

type Fields = Readonly<Record<string, unknown>>;

// pi-subagents reads the agents and the settings of the folder that the call
// names, else those of its session. A step can name a folder of its own, from
// the call's, and only the options of the call an `agentScope`.
function placesOf(
  input: Fields,
  cwd: string,
  projectTrusted: boolean,
): (fields: Fields) => AgentPlace {
  const folderOf = (base: string, { cwd: named }: Fields): string =>
    typeof named === "string" ? path.resolve(base, named) : base;
  const around = folderOf(cwd, input);
  const { options } = input;
  const agentScope: unknown =
    typeof options === "object" && options !== null && "agentScope" in options
      ? options.agentScope
      : undefined;
  return (fields) => ({
    cwd: fields === input ? around : folderOf(around, fields),
    projectTrusted: projectTrusted && agentScope !== "user",
    userScope: agentScope === "project" ? false : undefined,
  });
}

function settingsOnce(readSettings: ReadScopeSettings): CallSources["settingsIn"] {
  const read = new Map<string, ModelScopeSettings>();
  return ({ cwd, projectTrusted, userScope }) => {
    const settings = read.get(cwd) ?? readSettings(cwd, projectTrusted);
    read.set(cwd, settings);
    return userScope === false ? { ...settings, user: undefined } : settings;
  };
}

// The folder whose `.pi` holds the agents of the project of `place`. Without a
// project, pi-subagents knows only those of the user.
function agentsPlace(place: AgentPlace): AgentPlace {
  const root = place.projectTrusted ? projectRootOf(place.cwd) : undefined;
  return root === undefined ? { ...place, projectTrusted: false } : { ...place, cwd: root };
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

// D-CPL4-09: the text that gives a start the model of the session. `inherit`
// lets pi-subagents judge that model by its own rule. It names one of ours in a
// session on one of ours, and it takes no thinking level, so there the real
// model stands, if the user's list allows it.
function sessionModelText(
  level: string,
  choice: AgentModelChoice<PiModel>,
  scope: ModelScope | undefined,
  ctx: AgentStartContext,
): string {
  const needsName = ctx.model?.provider === AGENT_MODEL_PROVIDER || level !== "";
  return needsName && choice.kind === "session" && scope?.allows(choice.model) !== false
    ? `${modelName(choice.model)}${level}`
    : "inherit";
}

// D-CPL4-09: the text for the `model` of a call. pi-subagents refuses a model
// in a call that the user's list leaves out, so such a one is never written.
function callModel(
  wanted: OurWanted,
  { choice }: Selection,
  scope: ModelScope | undefined,
  ctx: AgentStartContext,
): string | undefined {
  const { level = "" } = wanted;
  if (choice.kind === "model") {
    return `${modelName(choice.model)}${level}`;
  }

  const text = sessionModelText(level, choice, scope, ctx);
  return text === "inherit" && wanted.kind !== "virtual" ? undefined : text;
}

/** What a call writes for one agent, and whether that agent falls back. */
type StartModel = Pick<AgentModelStart, "model" | "fallback">;

// D-CPL4-04: what the variable gives an agent. The model of the session is
// written too, so that `subagents.defaultModel` does not make the warning false.
function variableStart(
  given: Exclude<SubagentDefault<PiModel>, { readonly kind: "none" }>,
  agent: string,
  scope: ModelScope | undefined,
  ctx: AgentStartContext,
): StartModel {
  if (given.kind === "model") {
    return { model: modelName(given.model), fallback: undefined };
  }

  const selection = selectSession(given, agent, scope, ctx);
  return {
    model: sessionModelText("", selection.choice, scope, ctx),
    fallback: selection.fallback,
  };
}

// D-CPL4-04: the model of the session for an agent whose variable cannot run.
function selectSession(
  { written, reason }: Extract<SubagentDefault<PiModel>, { readonly kind: "unusable" }>,
  agent: string,
  scope: ModelScope | undefined,
  ctx: AgentStartContext,
): Selection {
  const { choice } = select(SESSION, agent, scope, ctx);
  return {
    choice,
    fallback:
      choice.kind === "session" ? { agent, written, reason, source: "variable" } : undefined,
  };
}

// D-CPL4-04: whether neither the call, nor the user's settings, nor the agent
// names a model.
function isOpen(
  { model }: AgentEntry,
  { name, namesNone }: InstalledAgent,
  settings: () => ModelScopeSettings,
  ctx: AgentStartContext,
): boolean {
  return (
    model === undefined &&
    namesNone &&
    agentOverrideOf(settings(), name, ctx.model?.provider) === undefined
  );
}

async function startOf(
  entry: AgentEntry,
  index: number,
  sources: CallSources,
): Promise<AgentModelStart | undefined> {
  const requested = requestedAgent(entry);
  if (requested === undefined || requested === "") {
    return undefined;
  }

  const { ctx, placeOf, settingsIn, takesModel, childrenKnow, env } = sources;
  const { fields, model: asked } = entry;
  const place = placeOf(fields);
  const settings = (): ModelScopeSettings => settingsIn(place);
  const installed = await installedAgent(requested, place);
  const agent = installed?.name ?? requested;
  const agents = [requested, agent, installed?.generatedName ?? agent];
  if (takesModel && installed !== undefined && isOpen(entry, installed, settings, ctx)) {
    const scope = scopeFor(settings(), ctx, agent);
    const given = subagentDefaultOf(env, () => ({ snapshot: realModels(ctx), scope }));
    if (given.kind !== "none") {
      return { fields, index, agents, asked, ...variableStart(given, agent, scope, ctx) };
    }
  }

  const wanted = wantedModel(entry, installed, settings, ctx);
  if (wanted.kind === "real") {
    return undefined;
  }

  const scope = scopeFor(settings(), ctx, agent);
  const selection = select(wanted, agent, scope, ctx);
  const needsModel = takesModel && (scope !== undefined || !childrenKnow());
  return {
    fields,
    index,
    agents,
    asked,
    model: needsModel ? callModel(wanted, selection, scope, ctx) : undefined,
    fallback: selection.fallback,
  };
}

/** The tools of pi-subagents whose calls name the agents that they start. */
const AGENT_TOOLS: ReadonlySet<string> = new Set([SUBAGENT_TOOL_NAME, SUBAGENT_LAUNCH_TOOL_NAME]);

/** The reader of the calls that start agents. */
export interface AgentStarts {
  /**
   * The agents that the call `event` starts and whose model is our concern.
   * It reads nothing for a call of another tool, and it throws for settings
   * that cannot be read, with which pi-subagents starts nothing.
   */
  readonly read: (
    event: Pick<ToolCallEvent, "toolName" | "input">,
    ctx: AgentStartContext,
  ) => Promise<readonly AgentModelStart[]>;
}

/**
 * Creates the reader for the session of `pi`. It reads nothing from Pi.
 * D-RG4-01: it reads only the calls of pi-subagents' own tools.
 */
export function createAgentStarts(
  pi: ExtensionAPI,
  {
    childrenKnow,
    projectTrusted,
    env = process.env,
    readSettings = readScopeSettings,
    tools = createHookToolView(pi),
  }: AgentStartSources,
): AgentStarts {
  return {
    read: async ({ toolName, input }, ctx) => {
      if (!AGENT_TOOLS.has(toolName) || !(await tools.agentTool(toolName))) {
        return [];
      }

      const sources: CallSources = {
        ctx,
        placeOf: placesOf(input, ctx.cwd, projectTrusted ?? ctx.isProjectTrusted()),
        settingsIn: settingsOnce(readSettings),
        takesModel: toolName === SUBAGENT_TOOL_NAME,
        childrenKnow,
        env,
      };
      const starts = await Promise.all(
        agentEntries(input).map(async (entry, index) => startOf(entry, index, sources)),
      );
      return starts.filter((start) => start !== undefined);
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

// The model that a definition names for `selection`. A definition cannot hold an
// empty model, so an agent that follows the session names the session's real
// model, and `inherit` lets pi-subagents say why no model can run.
function forkModelOf({ choice, fallback }: Selection): ForkAgentModel {
  return {
    model: choice.kind === "unavailable" ? "inherit" : modelName(choice.model),
    fallback,
  };
}

// The model of a fork by `work`. A failure leaves the definition as it is and
// writes one debug line.
function guardedForkModel(work: () => ForkAgentModel): ForkAgentModel {
  try {
    return work();
  } catch (error: unknown) {
    hookDebugLog(`the model of a fork is not known: ${errorMessage(error)}`, "models");
    return AS_THE_FILE;
  }
}

// Only the user's list for all agents counts for a fork, because its agent has a
// new name for each run.
function forkScope(
  ctx: AgentStartContext,
  readSettings: ReadScopeSettings,
): ModelScope | undefined {
  return scopeFor(readSettings(ctx.cwd, ctx.isProjectTrusted()), ctx);
}

/**
 * D-CPL4-05: the model of a fork that runs the agent `agent`, whose file has
 * the model `model`, or none for an agent of Claude Code.
 */
export function forkAgentModel(
  agent: string,
  model: AgentFileModel | undefined,
  ctx: AgentStartContext,
  readSettings: ReadScopeSettings = readScopeSettings,
): ForkAgentModel {
  if (model === undefined || model.kind === "none" || model.kind === "real") {
    return AS_THE_FILE;
  }

  return guardedForkModel(() =>
    forkModelOf(select(model, agent, forkScope(ctx, readSettings), ctx)),
  );
}

/**
 * D-CPL4-04: the model of a fork whose skill and whose agent `agent` name none,
 * by the variable of `env`.
 */
export function forkVariableModel(
  agent: string,
  ctx: AgentStartContext,
  env: NodeJS.ProcessEnv,
  readSettings: ReadScopeSettings = readScopeSettings,
): ForkAgentModel {
  return guardedForkModel(() => {
    const scope = (): ModelScope | undefined => forkScope(ctx, readSettings);
    const given = subagentDefaultOf(env, () => ({ snapshot: realModels(ctx), scope: scope() }));
    if (given.kind === "none") {
      return AS_THE_FILE;
    }

    return given.kind === "model"
      ? { model: modelName(given.model), fallback: undefined }
      : forkModelOf(selectSession(given, agent, scope(), ctx));
  });
}
