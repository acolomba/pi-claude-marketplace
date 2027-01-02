// orchestrators/agent-models/agent-start.ts
//
// D-CPL-08: which agents a call starts, which value decides the model of each
// one, and the real model that the call then names. The file of an agent names
// no model, so an agent that a workflow, `/run`, or another extension starts
// runs on the model that pi-subagents gives an agent without one.
//
// pi-subagents ranks the model of the call before the user's
// `subagents.agentOverridesByProvider` and `subagents.agentOverrides`, those
// before the agent's file, and `subagents.defaultModel` last (D-CPL4-04). This
// module reads them in that order and from the files that pi-subagents reads:
// those of the folder and the `agentScope` of the call.
//
// D-CPL4-04: `CLAUDE_CODE_SUBAGENT_MODEL` stands before
// `subagents.defaultModel`, for the agents that a plugin installed. The rule
// for the family of the conversation belongs to an agent's file and to a call,
// so `opus` there gives the newest one also in a session on an older one. The
// value of the variable goes nowhere but into a warning.
//
// A model without a provider is looked for at the provider that
// `subagents.defaultProvider` or an override of the agent prefers, before the
// session's, as in pi-subagents (D-CPL4-04).
//
// A value of a call or of a setting that names a model of Pi's registry is left
// to pi-subagents. The file of an agent and the variable name such a model only
// with its provider.
//
// D-CPL-08: an agent that runs in another program, such as Claude Code, gets the
// model of its call as the model wrote it, because the name is for that program.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { agentToolRefusal } from "../../bridges/agents/frontmatter.ts";
import { bindBackgroundAgent, takeAgentBinding } from "../../bridges/hooks/background-agent.ts";
import {
  createHookToolView,
  SUBAGENT_LAUNCH_TOOL_NAME,
} from "../../bridges/hooks/mcp-tool-view.ts";
import {
  resolveAgentModel,
  resolveSubagentModel,
  sessionStandIn,
} from "../../domain/agent-model.ts";
import { namesClaudeModel } from "../../domain/claude-model.ts";
import { SUBAGENT_TOOL_NAME } from "../../domain/components/hooks/agent-call.ts";
import {
  agentOverrideOf,
  modelScopeOf,
  subagentDefaultModelOf,
  subagentProviderOf,
} from "../../domain/model-scope.ts";
import { parseFrontmatter, THINKING_LEVELS } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { noSuchTool } from "../run-settings/mcp-limits.ts";
import { agentEntries, requestedAgent } from "../run-settings/start-limits.ts";

import { runsAgentFile, runsOutsidePi, usesPiRunner } from "./agent-file.ts";
import { agentFileModel, AgentsIndexUnreadError, findInstalledAgent } from "./installed-agent.ts";
import { projectRootOf, readScopeSettings } from "./scope-settings.ts";

import type { HookToolView } from "../../bridges/hooks/mcp-tool-view.ts";
import type { AgentModelChoice, AgentModelReason } from "../../domain/agent-model.ts";
import type { ModelRef } from "../../domain/claude-model.ts";
import type { ModelScope, ModelScopeSettings } from "../../domain/model-scope.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  PiModel,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../platform/pi-api.ts";
import type { Scope } from "../../shared/types.ts";
import type { AgentEntry } from "../run-settings/start-limits.ts";
import type { AgentFileSources } from "./agent-file.ts";
import type { AgentFileModel, AgentPlace } from "./installed-agent.ts";
import type { ReadScopeSettings } from "./scope-settings.ts";

/** The variable of Pi's environment that names the model of the subagents without one. */
export const SUBAGENT_MODEL_VARIABLE = "CLAUDE_CODE_SUBAGENT_MODEL";

/** What a start reads of the session that makes it. */
export interface AgentStartContext extends Pick<
  ExtensionContext,
  "cwd" | "isProjectTrusted" | "model"
> {
  readonly modelRegistry: Pick<ExtensionContext["modelRegistry"], "getAll" | "getAvailable">;
  readonly scopedModels: readonly Pick<ExtensionContext["scopedModels"][number], "model">[];
}

/** An agent that does not run on the model that its value names. */
export interface AgentModelFallback {
  readonly agent: string;
  /** The value as its author wrote it. */
  readonly written: string;
  readonly reason: AgentModelReason;
  /** Set when the value is that of `CLAUDE_CODE_SUBAGENT_MODEL`. */
  readonly source?: "variable";
}

/** An agent of a plugin whose model cannot be looked up, by the name that the call gives it. */
export interface UnreadAgentModel {
  readonly agent: string;
  readonly reason: "unread";
  /** The scope whose record of the installed agents is damaged, when the failure names it. */
  readonly scope: Scope | undefined;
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
  /** The text for the `model` of these fields. */
  readonly model: string;
  readonly fallback: AgentModelFallback | undefined;
}

/** A value that names a Claude model, or the one of an agent's file, for a start. */
interface AskedModel {
  readonly value: string;
  /** The thinking level that stands behind a name, with its colon, or an empty text. */
  readonly level: string;
  /** Set when the value is that of `CLAUDE_CODE_SUBAGENT_MODEL`. */
  readonly source?: "variable" | undefined;
}

function modelName({ provider, id }: ModelRef): string {
  return `${provider}/${id}`;
}

function levelOf(name: string): string {
  const level = THINKING_LEVELS.find((candidate) => name.endsWith(`:${candidate}`));
  return level === undefined ? "" : `:${level}`;
}

/** What a value is resolved with: the session and the provider that the settings prefer. */
interface ModelSource {
  readonly ctx: AgentStartContext;
  readonly provider: string | undefined;
}

// The provider that the settings prefer for the agent `agent`, or for each
// agent without a name. pi-subagents does not mind its letter case.
function modelSource(
  settings: ModelScopeSettings,
  agent: string | undefined,
  ctx: AgentStartContext,
): ModelSource {
  const named = subagentProviderOf(settings, agent, ctx.model?.provider)?.toLowerCase();
  const provider = ctx.modelRegistry
    .getAll()
    .find((model) => model.provider.toLowerCase() === named)?.provider;
  return { ctx, provider };
}

// The model that pi-subagents finds for `name`: by its full name, else by its
// id at the preferred provider, else by an id that one provider offers.
function listedModel(name: string, { ctx, provider }: ModelSource): ModelRef | undefined {
  const preferred = provider ?? ctx.model?.provider;
  const wanted = name.toLowerCase();
  const models = ctx.modelRegistry.getAvailable();
  const sameId = models.filter(({ id }) => id.toLowerCase() === wanted);
  return (
    models.find((model) => modelName(model).toLowerCase() === wanted) ??
    sameId.find((model) => model.provider === preferred) ??
    (sameId.length === 1 ? sameId[0] : undefined)
  );
}

// The Claude model that the text of a call or of a setting asks for. Without one,
// pi-subagents finds the model itself, and `inherit` or an empty text gives the
// model of the session.
function namedModel(text: string, source: ModelSource): AskedModel | undefined {
  const name = text.trim();
  if (listedModel(name, source) !== undefined) {
    return undefined;
  }

  const level = levelOf(name);
  const value = name.slice(0, name.length - level.length);
  return namesClaudeModel(value) && listedModel(value, source) === undefined
    ? { value, level }
    : undefined;
}

/** An installed agent by the name that pi-subagents gives it, and the model of its file. */
interface InstalledAgent {
  /** The file that its plugin installed. */
  readonly file: string;
  readonly name: string;
  readonly generatedName: string;
  readonly model: AgentFileModel;
  readonly refusal: string | undefined;
}

// Whether `requested` has the form of a name that the extension gives an agent.
function isPluginAgentName(requested: string): boolean {
  return requested.includes(":") || requested.startsWith("pi-claude-marketplace-");
}

// The installed agent that a start names. An index that cannot answer leaves one
// debug line, and the answer for the name of a plugin's agent says so.
async function installedAgent(
  requested: string,
  place: AgentPlace,
): Promise<InstalledAgent | UnreadAgentModel | undefined> {
  try {
    const found = await findInstalledAgent(requested, agentsPlace(place));
    if (found === undefined) {
      return undefined;
    }

    const { row } = found;
    const held = row.mcpImplementation === "adapter" ? row.mcpForms.adapter : row.mcpForms.builtin;
    const { frontmatter } = parseFrontmatter(held.frontmatter);
    const { name } = frontmatter;
    const { generatedName } = row;
    return {
      file: row.targetPath,
      name: typeof name === "string" ? name : generatedName,
      generatedName,
      model: agentFileModel(row),
      refusal: agentToolRefusal(requested, frontmatter),
    };
  } catch (error: unknown) {
    hookDebugLog(`the agent of a call cannot be looked up: ${errorMessage(error)}`, "models");
    const scope = error instanceof AgentsIndexUnreadError ? error.scope : undefined;
    return isPluginAgentName(requested) ? { agent: requested, reason: "unread", scope } : undefined;
  }
}

/**
 * D-CPL4-04: the value of the variable of `env` without the spaces around it,
 * or `undefined` for none. `inherit` in any letter case counts as none.
 */
export function subagentModelVariable(env: NodeJS.ProcessEnv): string | undefined {
  const value = env[SUBAGENT_MODEL_VARIABLE]?.trim() ?? "";
  return value === "" || value.toLowerCase() === "inherit" ? undefined : value;
}

// D-CPL4-04: the model of a start whose call names none. The model `false` of
// an override takes the model of the file away, and with it the default.
function configuredModel(
  { name, model }: InstalledAgent,
  settings: ModelScopeSettings,
  source: ModelSource,
  env: NodeJS.ProcessEnv,
): AskedModel | undefined {
  const override = agentOverrideOf(settings, name, source.ctx.model?.provider);
  if (override !== undefined) {
    return override === false ? undefined : namedModel(override, source);
  }

  if (model.kind !== "none") {
    return model.kind === "value" ? { value: model.value, level: "" } : undefined;
  }

  const variable = subagentModelVariable(env);
  return variable === undefined
    ? namedModel(subagentDefaultModelOf(settings) ?? "", source)
    : { value: variable, level: "", source: "variable" };
}

/** What the model of one agent resolves to in the session that starts it. */
interface Selection {
  readonly choice: AgentModelChoice<PiModel>;
  readonly fallback: AgentModelFallback | undefined;
}

// The model that a value selects now. The session's model stands in for one
// that cannot run. A strict list without that model stops the child, and
// pi-subagents says why.
function select(
  { value, source }: Omit<AskedModel, "level">,
  agent: string,
  scope: ModelScope | undefined,
  { ctx: { model: session, modelRegistry }, provider }: ModelSource,
): Selection {
  const snapshot = {
    session,
    provider,
    all: modelRegistry.getAll(),
    available: modelRegistry.getAvailable(),
  };
  const resolve = source === "variable" ? resolveSubagentModel : resolveAgentModel;
  const choice = resolve<PiModel>(value, snapshot, scope);
  if (choice.kind === "model" && choice.wanted !== undefined) {
    const { model, wanted } = choice;
    hookDebugLog(
      `the model of an agent is ${modelName(model)}: ${model.provider} has no ${wanted} that can run`,
      "models",
    );
  }

  return {
    choice,
    fallback:
      choice.kind === "session"
        ? { agent, written: value, reason: choice.reason, ...(source && { source }) }
        : undefined,
  };
}

// The user's list of models as pi-subagents reads it here.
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

/** Where a load looks for agents and settings. */
export interface AgentStartSources {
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
  readonly env: NodeJS.ProcessEnv;
}

type Fields = Readonly<Record<string, unknown>>;

// pi-subagents reads the agents and the settings of the folder that the call
// names, else those of its session. A step can name a folder of its own, which
// starts at the call's. Only the options of the call can name an `agentScope`.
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

// The text for the `model` of a call. `inherit` gives the model of the session,
// and keeps `subagents.defaultModel` off the agent, so that the warning is
// true. It takes no thinking level, so there the name of that model stands.
// pi-subagents refuses a model in a call that the user's list leaves out, so
// such a one is never written.
function callModel(
  choice: AgentModelChoice<PiModel>,
  level: string,
  scope: ModelScope | undefined,
): string {
  if (choice.kind === "model") {
    return `${modelName(choice.model)}${level}`;
  }

  return level !== "" && choice.kind === "session" && scope?.allows(choice.model) !== false
    ? `${modelName(choice.model)}${level}`
    : "inherit";
}

// The agent files that count for a start in `place`. The folders that the user's
// settings exclude count for each start.
function agentFilesOf(place: AgentPlace, settingsIn: CallSources["settingsIn"]): AgentFileSources {
  const { cwd, projectTrusted, userScope } = agentsPlace(place);
  return {
    projectRoot: projectTrusted ? cwd : undefined,
    userScope,
    settings: settingsIn({ ...place, userScope: undefined }),
  };
}

// The installed agent that a start runs. An agent of the user with its name can
// take its place, and the file of that one is not ours to read (D-CPL-09).
async function runningAgent(
  requested: string,
  place: AgentPlace,
  settingsIn: CallSources["settingsIn"],
): Promise<{ installed?: InstalledAgent; unread?: UnreadAgentModel }> {
  const installed = await installedAgent(requested, place);
  if (installed === undefined) {
    return {};
  }

  if ("reason" in installed) {
    return { unread: installed };
  }

  const { file, name } = installed;
  return runsAgentFile(file, requested, name, agentFilesOf(place, settingsIn)) ? { installed } : {};
}

function settingsFields(input: unknown): Fields {
  if (input === undefined) {
    return {};
  }

  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new TypeError("Invalid subagent settings");
  }

  return input as Fields;
}

// A call can select a different provider. Only a local agent under every
// provider can safely exchange a managed worktree for a local folder.
function allowsLocalFolder(settings: unknown, name: string): boolean {
  const subagents = settingsFields(settingsFields(settings).subagents);
  const providers = settingsFields(subagents.agentOverridesByProvider);
  return [subagents.agentOverrides, ...Object.values(providers)].every((overrides) => {
    const agent = settingsFields(settingsFields(overrides)[name]);
    return (agent.machine === undefined || agent.machine === false) && agent.disabled !== true;
  });
}

/**
 * Returns the installed file and its worktree default when a direct call can run its plugin agent in local Pi.
 * A machine pin makes the companion interpret the same path on another machine.
 */
export async function localPluginAgent(
  requested: string,
  cwd: string,
  projectTrusted: boolean,
): Promise<{ readonly file: string; readonly worktree: boolean } | undefined> {
  const place = { cwd, projectTrusted };
  const settingsIn = settingsOnce(readScopeSettings);
  try {
    const { installed } = await runningAgent(requested, place, settingsIn);
    if (
      installed?.name !== requested ||
      installed.refusal !== undefined ||
      !usesPiRunner(requested, agentFilesOf(place, settingsIn))
    ) {
      return undefined;
    }

    const { frontmatter } = parseFrontmatter(await readFile(installed.file, "utf8"));
    const settings = settingsIn(place);
    const local =
      frontmatter.name === requested &&
      frontmatter.package === undefined &&
      frontmatter.machine === undefined &&
      allowsLocalFolder(settings.user, requested) &&
      allowsLocalFolder(settings.project, requested);
    return local
      ? { file: installed.file, worktree: frontmatter.claudeWorktree === true }
      : undefined;
  } catch {
    return undefined;
  }
}

/** What the handler knows about one agent before a call starts. */
export type AgentModelStartResult =
  AgentModelStart | UnreadAgentModel | { readonly refusal: string };

async function startOf(
  entry: AgentEntry,
  index: number,
  sources: CallSources,
  launch: boolean,
): Promise<AgentModelStartResult | undefined> {
  const requested = requestedAgent(entry);
  if (requested === undefined || requested === "") {
    return undefined;
  }

  const { ctx, placeOf, settingsIn } = sources;
  const { fields, model: named } = entry;
  const place = placeOf(fields);
  const { installed, unread } = await runningAgent(requested, place, settingsIn);
  if (installed?.refusal !== undefined) {
    return { refusal: installed.refusal };
  }

  if (launch) {
    return undefined;
  }

  // Only the handler after PreToolUse knows which runner the call now names.
  if (
    takeAgentBinding(fields) &&
    fields.async !== false &&
    usesPiRunner(requested, agentFilesOf(place, settingsIn))
  ) {
    await bindBackgroundAgent(fields);
  }

  if (typeof named !== "string" && installed === undefined) {
    return unread;
  }

  const agent = installed?.name ?? requested;
  const settings = settingsIn(place);
  const source = modelSource(settings, agent, ctx);
  const asked =
    typeof named === "string"
      ? namedModel(named, source)
      : installed && configuredModel(installed, settings, source, sources.env);
  if (
    asked === undefined ||
    (installed === undefined &&
      runsOutsidePi(requested, agentFilesOf(place, settingsIn), sources.env))
  ) {
    return undefined;
  }

  const scope = scopeFor(settings, ctx, agent);
  const { choice, fallback } = select(asked, agent, scope, source);
  return {
    fields,
    index,
    agents: [requested, agent, installed?.generatedName ?? agent],
    asked: named,
    model: callModel(choice, asked.level, scope),
    fallback,
  };
}

/** The reader of the calls that start agents. */
export interface AgentStarts {
  /**
   * The agents that the call `event` starts and that get a model from us, and
   * those whose model cannot be looked up or whose tools prevent a start. It
   * reads nothing for a call of another tool, and it throws for settings that
   * cannot be read, with which pi-subagents starts nothing.
   */
  readonly read: (
    event: Pick<ToolCallEvent, "toolName" | "input">,
    ctx: AgentStartContext,
  ) => Promise<readonly AgentModelStartResult[]>;
}

/**
 * Creates the reader for the session of `pi`. It reads nothing from Pi.
 * D-RG4-01: it reads only the calls of pi-subagents' own tool. A call of its
 * `subagent_launch`, for a child of a workflow, takes no model from a handler.
 */
export function createAgentStarts(
  pi: ExtensionAPI,
  {
    projectTrusted,
    env = process.env,
    readSettings = readScopeSettings,
    tools = createHookToolView(pi),
  }: AgentStartSources = {},
): AgentStarts {
  return {
    read: async ({ toolName, input }, ctx) => {
      const launch = toolName === SUBAGENT_LAUNCH_TOOL_NAME;
      if ((!launch && toolName !== SUBAGENT_TOOL_NAME) || !(await tools.agentTool(toolName))) {
        return [];
      }

      const sources: CallSources = {
        ctx,
        placeOf: placesOf(input, ctx.cwd, projectTrusted ?? ctx.isProjectTrusted()),
        settingsIn: settingsOnce(readSettings),
        env,
      };
      const starts = await Promise.all(
        agentEntries(input).map(async (entry, index) => startOf(entry, index, sources, launch)),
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

/**
 * D-CPL4-05: the model of a fork that runs the agent `agent`, whose plugin gave
 * it `model`, or none for an agent of Claude Code. `variable` is the value of
 * {@link SUBAGENT_MODEL_VARIABLE} for an agent and a skill that name none
 * (D-CPL4-04). A definition cannot hold an empty model, so an agent that
 * follows the session names the session's model, and `inherit` lets pi-subagents
 * say why no model can run. A failure leaves the definition as it is and writes
 * one debug line.
 */
export function forkAgentModel(
  agent: string,
  {
    model,
    variable,
  }: { readonly model?: AgentFileModel | undefined; readonly variable?: string | undefined },
  ctx: AgentStartContext,
  readSettings: ReadScopeSettings = readScopeSettings,
): ForkAgentModel {
  const value = model?.kind === "value" ? model.value : variable;
  if (value === undefined && model?.kind !== "session") {
    return AS_THE_FILE;
  }

  try {
    // Only the settings for all agents count, because the agent of a fork has a
    // new name for each run.
    const settings = readSettings(ctx.cwd, ctx.isProjectTrusted());
    const scope = scopeFor(settings, ctx);
    const source = variable === undefined ? undefined : "variable";
    const { choice, fallback } =
      value === undefined
        ? { choice: sessionStandIn(ctx.model, "unknown", scope), fallback: undefined }
        : select({ value, source }, agent, scope, modelSource(settings, undefined, ctx));
    return {
      model: choice.kind === "unavailable" ? "inherit" : modelName(choice.model),
      fallback,
    };
  } catch (error: unknown) {
    hookDebugLog(`the model of a fork is not known: ${errorMessage(error)}`, "models");
    return AS_THE_FILE;
  }
}

/**
 * A server deny also covers the adapter's shared gateway. When the call
 * names no server, the adapter can route it to any server with that tool.
 */
export function agentGatewayRefusal(
  { deniedMcpServers }: Readonly<Record<string, unknown>>,
  event: Pick<ToolCallEvent, "toolName" | "input">,
): ToolCallEventResult | undefined {
  if (event.toolName !== "mcp" || typeof deniedMcpServers !== "string") {
    return undefined;
  }

  const { tool, server, action, cancelTask } = event.input as Record<string, unknown>;
  if (action !== undefined || cancelTask !== undefined || !tool) {
    return undefined;
  }

  if (
    typeof server === "string" &&
    server !== "" &&
    !deniedMcpServers.split(",").includes(server)
  ) {
    return undefined;
  }

  return noSuchTool(typeof tool === "string" ? tool : event.toolName);
}
