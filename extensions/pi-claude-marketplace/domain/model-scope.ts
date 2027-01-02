// domain/model-scope.ts
//
// T-04-34: `subagents.modelScope` of Pi's settings lists the models that a
// subagent may use. pi-subagents refuses a call that names another one, so the
// model that a call gets is chosen from the list. This module reads the setting
// by the rules of pi-subagents' `src/runs/shared/model-scope.js`.
//
// It also reads the settings that give an agent a model of its own:
// `agentOverrides` ranks before the agent's file and `defaultModel` behind it
// (D-CPL4-04). And it reads the settings that name the provider for a model
// without one (D-CPL4-04), the folders of agents, and how the root of a project
// is found (D-CPL-09).
//
// The `modelScope` of the project replaces the whole one of the user, as in
// pi-subagents: a project that sets only a part of it takes over no other part.

import type { ModelRef } from "./claude-model.ts";

/** A model of the parent session, as `provider/id`. */
const INHERIT_PATTERN = "inherit";

/** The models that the parent session's own model list names. */
const SCOPED_PATTERN = "scoped";

/** The two settings files that can hold a list, each as parsed JSON, or `undefined` without a file. */
export interface ModelScopeSettings {
  readonly user: unknown;
  /** The settings of the project, which count only while Pi trusts it. */
  readonly project?: unknown;
}

/** The user's list of models, while the settings enforce one. */
export interface ModelScope {
  /** Whether the list holds `model`. */
  readonly allows: (model: ModelRef) => boolean;
  /** Whether the list leaves `model` out and `strict` refuses it for that. */
  readonly refuses: (model: ModelRef) => boolean;
}

/** What the two reserved patterns stand for, and the agent whose own list also counts. */
export interface ModelScopeSources {
  /** The model of the session that starts the agent. */
  readonly parent: ModelRef | undefined;
  /** That session's `scopedModels`. An empty or a missing list stands for `parent`. */
  readonly scoped?: readonly ModelRef[];
  readonly agent?: string;
}

/** One list with its own switches. A part of another shape counts as absent. */
interface ScopeRule {
  readonly enforce: boolean | undefined;
  readonly strict: boolean | undefined;
  readonly allow: readonly string[];
}

type JsonObject = Readonly<Record<string, unknown>>;

function objectMember(value: unknown, key: string): unknown {
  return typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.hasOwn(value, key)
    ? (value as JsonObject)[key]
    : undefined;
}

function booleanMember(value: unknown, key: string): boolean | undefined {
  const member = objectMember(value, key);
  return typeof member === "boolean" ? member : undefined;
}

function ruleOf(value: unknown): ScopeRule {
  const allow: unknown = objectMember(value, "allow");
  const isList = Array.isArray(allow) && allow.every((entry) => typeof entry === "string");
  return {
    enforce: booleanMember(value, "enforce"),
    strict: booleanMember(value, "strict"),
    allow: isList ? allow.map((entry: string) => entry.trim()).filter((entry) => entry !== "") : [],
  };
}

function modelName({ provider, id }: ModelRef): string {
  return `${provider}/${id}`;
}

// A reserved pattern without a model stays as it is, so it allows nothing.
function expandedPattern(pattern: string, { parent, scoped = [] }: ModelScopeSources): string[] {
  if (pattern === SCOPED_PATTERN && scoped.length > 0) {
    return scoped.map(modelName);
  }

  return (pattern === SCOPED_PATTERN || pattern === INHERIT_PATTERN) && parent !== undefined
    ? [modelName(parent)]
    : [pattern];
}

/**
 * T-04-35: whether `name` has the form of `pattern`, in any letter case, where
 * `*` stands for any text. It looks for the texts between the stars one after
 * another and never goes back, so many stars take no long time.
 */
function matchesPattern(name: string, pattern: string): boolean {
  const text = name.toLowerCase();
  const [start = "", ...rest] = pattern.toLowerCase().split("*");
  const end = rest.pop();
  if (end === undefined) {
    return text === start;
  }

  if (!text.startsWith(start)) {
    return false;
  }

  let position = start.length;
  for (const part of rest) {
    const found = text.indexOf(part, position);
    if (found === -1) {
      return false;
    }

    position = found + part.length;
  }

  return text.length - end.length >= position && text.endsWith(end);
}

function subagentsMember(settings: unknown, key: string): unknown {
  return objectMember(objectMember(settings, "subagents"), key);
}

/**
 * The folder that the settings of a project name as the root of a project, or
 * `undefined` when they name none.
 */
export function projectRootPolicyOf(settings: unknown): "nearest" | "git-root" | undefined {
  const policy = subagentsMember(settings, "projectRootResolution");
  return policy === "nearest" || policy === "git-root" ? policy : undefined;
}

/** The folders of agents that one settings file names under `key`. */
export function subagentFoldersOf(
  settings: unknown,
  key: "agentScanDirs" | "agentExcludeDirs",
): readonly string[] {
  const folders: unknown = subagentsMember(settings, key);
  return Array.isArray(folders)
    ? folders.filter(
        (folder): folder is string => typeof folder === "string" && folder.trim() !== "",
      )
    : [];
}

/** The two settings files in the order in which pi-subagents lets one win over the other. */
function winningFirst({ user, project }: ModelScopeSettings): readonly unknown[] {
  return [project, user];
}

/**
 * What the overrides for the agent named `agent` hold under `key`, the setting
 * that wins first. The settings of the project win, and those for the session's
 * `provider` win within one file.
 */
function overrideMembers(
  settings: ModelScopeSettings,
  agent: string,
  provider: string | undefined,
  key: string,
): readonly unknown[] {
  return winningFirst(settings).flatMap((file) => {
    const byProvider =
      provider === undefined
        ? undefined
        : objectMember(subagentsMember(file, "agentOverridesByProvider"), provider);
    return [byProvider, subagentsMember(file, "agentOverrides")].map((overrides) =>
      objectMember(objectMember(overrides, agent), key),
    );
  });
}

/**
 * D-CPL4-04: the model that the user's settings give the agent named `agent`
 * for a session of `provider`: a text, `false` for a setting that takes the
 * model of the file away, or `undefined` for no setting.
 */
export function agentOverrideOf(
  settings: ModelScopeSettings,
  agent: string,
  provider: string | undefined,
): string | false | undefined {
  return overrideMembers(settings, agent, provider, "model").find(
    (model): model is string | false => typeof model === "string" || model === false,
  );
}

/** Returns the description that pi-subagents lists, or nothing when the agent is disabled. */
export function agentDescriptionOf(
  settings: ModelScopeSettings,
  agent: string,
  provider: string | undefined,
  description: string,
): string | undefined {
  const disabled = overrideMembers(settings, agent, provider, "disabled").find(
    (entry) => typeof entry === "boolean",
  );
  if (disabled) {
    return undefined;
  }

  const replacement = overrideMembers(settings, agent, provider, "description").find(
    (entry): entry is string => typeof entry === "string" && entry.trim() !== "",
  );
  return replacement?.trim() ?? description;
}

function isProviderName(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * D-CPL4-04: the provider that the user's settings prefer for a model of a
 * subagent that names none, or `undefined` to prefer the one of the session.
 * The setting for the agent named `agent` wins over the one for all agents, and
 * `false` there takes both away. `session` is the provider of the session.
 */
export function subagentProviderOf(
  settings: ModelScopeSettings,
  agent: string | undefined,
  session: string | undefined,
): string | undefined {
  const own =
    agent === undefined
      ? undefined
      : overrideMembers(settings, agent, session, "defaultProvider").find(
          (value): value is string | false => isProviderName(value) || value === false,
        );
  const preferred =
    own ??
    winningFirst(settings)
      .map((file) => subagentsMember(file, "defaultProvider"))
      .find(isProviderName);
  return preferred === false ? undefined : preferred?.trim();
}

/** The model that the user's settings give each agent whose file has no `model` line. */
export function subagentDefaultModelOf(settings: ModelScopeSettings): string | undefined {
  return winningFirst(settings)
    .map((file) => subagentsMember(file, "defaultModel"))
    .find((model): model is string => typeof model === "string");
}

// The `modelScope` that counts. pi-subagents counts one of the project only
// when it has a key that it knows.
function modelScopeValue({ user, project }: ModelScopeSettings): unknown {
  const own = subagentsMember(project, "modelScope");
  return ["enforce", "strict", "allow", "agents"].some(
    (key) => objectMember(own, key) !== undefined,
  )
    ? own
    : subagentsMember(user, "modelScope");
}

// The list of one agent. pi-subagents trims the names in the setting.
function agentMember(agents: unknown, agent: string): unknown {
  const key =
    typeof agents === "object" && agents !== null
      ? Object.keys(agents).find((name) => name.trim() === agent)
      : undefined;
  return key === undefined ? undefined : objectMember(agents, key);
}

/**
 * The list of models that `settings` enforces for a subagent, or `undefined`
 * when it enforces none. The list for all agents and the one of
 * `sources.agent` are two checks, and the second takes a missing `enforce` or
 * `strict` from the first.
 */
export function modelScopeOf(
  settings: ModelScopeSettings,
  sources: ModelScopeSources,
): ModelScope | undefined {
  const value = modelScopeValue(settings);
  const shared = ruleOf(value);
  const own =
    sources.agent === undefined
      ? undefined
      : ruleOf(agentMember(objectMember(value, "agents"), sources.agent));
  const rules = [
    shared,
    ...(own === undefined
      ? []
      : [{ ...own, enforce: own.enforce ?? shared.enforce, strict: own.strict ?? shared.strict }]),
  ]
    .filter(({ enforce, allow }) => enforce === true && allow.length > 0)
    .map(({ strict, allow }) => {
      const patterns = allow.flatMap((pattern) => expandedPattern(pattern, sources));
      return {
        strict: strict === true,
        allows: (model: ModelRef) =>
          patterns.some((pattern) => matchesPattern(modelName(model), pattern)),
      };
    });
  return rules.length === 0
    ? undefined
    : {
        allows: (model) => rules.every((rule) => rule.allows(model)),
        refuses: (model) => rules.some((rule) => rule.strict && !rule.allows(model)),
      };
}
