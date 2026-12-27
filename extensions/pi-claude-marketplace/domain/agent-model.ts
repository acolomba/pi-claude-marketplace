// domain/agent-model.ts
//
// D-CPL4-09: the model of a plugin's agent, chosen when the agent starts. The
// file of an agent names a virtual model of the provider `claude-plugins`,
// whose id stands for the value that the plugin wrote. This module turns a
// value into that id and back, and says which real model the value selects for
// a session. It also says which real model stands behind a session on one of
// these models, for everything outside the router that reads the session's
// model.
//
// An id holds only letters, digits, and `. _ @ ~ / -`, with `%3A` for a colon,
// because pi-subagents and Pi read `:high` at the end of a name as a thinking
// level. A value from a plugin that has another character, or that is too
// long, gives no id.
//
// `-or-nearest` keeps the bare id of a real model free: pi-subagents refuses a
// bare id that two providers offer. It says that another version of the family
// can run when the session's provider lacks the named one (D-CPL4-02).

import { resolveClaudeModel } from "./claude-model.ts";
import { canonicalModelName } from "./components/hooks/claude-model-names.ts";

import type { ModelChoice, ModelRef, ModelSnapshot } from "./claude-model.ts";
import type { ModelScope } from "./model-scope.ts";

/** The provider that Pi lists the models of the agents under. */
export const AGENT_MODEL_PROVIDER = "claude-plugins";

/** D-CPL4-03: the words that name a family, so an agent keeps to its session's version. */
const FAMILIES: ReadonlySet<string> = new Set(["opus", "sonnet", "haiku", "fable"]);

/** The words of Claude Code that an agent can name, each of which is an id. */
export const AGENT_MODEL_WORDS: readonly string[] = [...FAMILIES, "best", "opusplan"];

const MAX_ID_LENGTH = 200;

const LONG_CONTEXT = "[1m]";
const LONG_CONTEXT_ID = "-1m";
const FULL_ID_SUFFIX = "-or-nearest";
const FULL_ID = /^claude-[\w.@-]+$/;
const PROVIDER_AND_ID = /^[\w.@~:-]+\/[\w.@~:/-]+$/;

/** What the `model` value of an agent asks for. `unusable` names no model at all. */
export type AgentModel =
  | { readonly kind: "none" }
  | { readonly kind: "inherit" }
  | { readonly kind: "unusable" }
  | { readonly kind: "model"; readonly id: string };

function modelId(value: string): string | undefined {
  const lower = value.toLowerCase();
  const long = lower.endsWith(LONG_CONTEXT);
  const word = long ? lower.slice(0, -LONG_CONTEXT.length) : lower;
  if (AGENT_MODEL_WORDS.includes(word)) {
    return long ? `${word}${LONG_CONTEXT_ID}` : word;
  }

  const plain = long ? value.slice(0, -LONG_CONTEXT.length) : value;
  if (FULL_ID.test(plain)) {
    return `${plain}${FULL_ID_SUFFIX}`;
  }

  return PROVIDER_AND_ID.test(value) ? value.replaceAll(":", "%3A") : undefined;
}

/** D-CPL4-09: reads the `model` value of an agent's file. */
export function agentModelOf(value: string | undefined): AgentModel {
  const text = value?.trim() ?? "";
  if (text === "") {
    return { kind: "none" };
  }

  if (text.toLowerCase() === "inherit") {
    return { kind: "inherit" };
  }

  const id = modelId(text);
  return id === undefined || id.length > MAX_ID_LENGTH
    ? { kind: "unusable" }
    : { kind: "model", id };
}

function valueOf(id: string): string {
  if (id.includes("/")) {
    return id.replaceAll("%3A", ":");
  }

  return id.endsWith(FULL_ID_SUFFIX)
    ? id.slice(0, -FULL_ID_SUFFIX.length)
    : id.replace(/-1m$/, LONG_CONTEXT);
}

/**
 * The value that `id` stands for, or `undefined` for a text that no value
 * gives, such as an id of another program.
 */
export function agentModelValue(id: string): string | undefined {
  const value = valueOf(id);
  const model = agentModelOf(value);
  return model.kind === "model" && model.id === id ? value : undefined;
}

/** Whether `name`, a `provider/id` from a call or a result, names one of our models. */
export function isAgentModelName(name: string): boolean {
  return name.trim().toLowerCase().startsWith(`${AGENT_MODEL_PROVIDER}/`);
}

/**
 * D-CPL4-09: `name` for a reader outside Pi. A name of one of our models, with
 * its provider or without it, gives the value that the model stands for, and
 * keeps the thinking level behind its colon. Any other name stays as it is.
 */
export function outsideModelName(name: string): string {
  const ours = isAgentModelName(name);
  if (!ours && name.includes("/")) {
    return name;
  }

  const id = ours ? name.trim().slice(AGENT_MODEL_PROVIDER.length + 1) : name;
  return id.replace(/^[^:]*/, (base) => agentModelValue(base) ?? base);
}

/** The models of `models` that a request can run on, without the virtual ones of this extension. */
export function physicalModels<M extends ModelRef>(models: readonly M[]): readonly M[] {
  return models.filter(({ provider }) => provider !== AGENT_MODEL_PROVIDER);
}

/** The models that a choice reads, and the real model of the session that starts the agent. */
export interface AgentModelSources<M> {
  readonly snapshot: Pick<ModelSnapshot<M>, "all" | "available">;
  readonly parent: M | undefined;
  /** The user's list of models for subagents, while the settings enforce one. */
  readonly scope?: ModelScope | undefined;
}

/**
 * Why a value selects no model. `scope` says that the user's list of models
 * for subagents leaves out the one that it would select.
 */
export type AgentModelReason =
  Extract<ModelChoice<ModelRef>, { readonly kind: "unavailable" }>["reason"] | "scope";

/**
 * What an agent runs on: the model that its value selects, the model of its
 * session with the reason why the value selects none, or no model.
 */
export type AgentModelChoice<M> =
  | { readonly kind: "model"; readonly model: M; readonly wanted?: string }
  | { readonly kind: "session"; readonly model: M; readonly reason: AgentModelReason }
  | { readonly kind: "unavailable"; readonly reason: AgentModelReason };

/** An {@link AgentModelChoice} that never falls back to the session's model. */
export type AllowedModel<M> = Exclude<AgentModelChoice<M>, { readonly kind: "session" }>;

/** Whether `value` names the family of `model`, by the model's canonical Claude name. */
function namesFamilyOf(value: string, model: ModelRef): boolean {
  const word = value.trim().toLowerCase();
  const name = canonicalModelName(model.id);
  return FAMILIES.has(word) && (name?.split("-").includes(word) ?? false);
}

// Why no allowed model fits, from the choice without the scope.
function reasonOf(unscoped: ModelChoice<ModelRef>): AgentModelReason {
  if (unscoped.kind === "model") {
    return "scope";
  }

  return unscoped.kind === "none" ? "unknown" : unscoped.reason;
}

/**
 * T-04-34: the model that `value` selects by the rule of a skill's model among
 * those that `scope` allows, or why it selects none. `snapshot.available`
 * still holds the models that the scope leaves out.
 */
export function allowedModel<M extends ModelRef>(
  value: string,
  snapshot: ModelSnapshot<M>,
  scope: ModelScope | undefined,
): AllowedModel<M> {
  const available = snapshot.available.filter((model) => scope?.allows(model) ?? true);
  const choice = resolveClaudeModel(value, { ...snapshot, available });
  return choice.kind === "model"
    ? choice
    : { kind: "unavailable", reason: reasonOf(resolveClaudeModel(value, snapshot)) };
}

/**
 * The model that an agent with the `model` value `value` runs on.
 * D-CPL4-03: a family that the session runs on gives the session's model.
 * D-CPL4-02: else the value selects a model by the rule of a skill's model,
 * with its step down. D-CPL4-05: else the session's model stands in for it.
 * T-04-34: the first two choose only among the models that the scope allows.
 * The third asks only a strict one, as pi-subagents only warns about an agent
 * without a model of its own.
 */
export function resolveAgentModel<M extends ModelRef>(
  value: string,
  { snapshot, parent, scope }: AgentModelSources<M>,
): AgentModelChoice<M> {
  if (parent !== undefined && namesFamilyOf(value, parent) && scope?.allows(parent) !== false) {
    return { kind: "model", model: parent };
  }

  const choice = allowedModel(value, { ...snapshot, session: parent }, scope);
  if (choice.kind === "model") {
    return choice;
  }

  if (parent !== undefined && scope?.refuses(parent) === true) {
    return { kind: "unavailable", reason: "scope" };
  }

  return parent === undefined ? choice : { kind: "session", model: parent, reason: choice.reason };
}

/** What `realModel` reads of a session, in the form of Pi's context. */
export interface ModelSession<M> {
  readonly modelRegistry: {
    readonly getAll: () => readonly M[];
    readonly getAvailable: () => readonly M[];
  };
  readonly sessionManager: {
    readonly getBranch: () => ReadonlyArray<{
      readonly type: string;
      readonly message?: {
        readonly role: string;
        readonly provider?: string;
        readonly model?: string;
      };
    }>;
  };
}

type SessionBranch = ReturnType<ModelSession<ModelRef>["sessionManager"]["getBranch"]>;

// The real model of the last answer since the session's last change of its
// model. An older answer came from the model before that change.
function answeringModel(branch: SessionBranch): ModelRef | undefined {
  for (const { type, message } of [...branch].reverse()) {
    if (type === "model_change") {
      return undefined;
    }

    const { role, provider, model: id } = message ?? {};
    if (role === "assistant" && provider !== undefined && id !== undefined) {
      return provider === AGENT_MODEL_PROVIDER ? undefined : { provider, id };
    }
  }

  return undefined;
}

/**
 * D-CPL4-09: the real model behind `model`, the model of `session`. A real
 * model stands for itself, and then nothing of the session is read. A session
 * on one of our models runs on the model that answered last since it was
 * chosen. Before the first answer, or when Pi no longer has that model, it is
 * the one that the id selects now. `undefined` says that no model can run.
 */
export function realModel<M extends ModelRef>(
  model: M | undefined,
  session: ModelSession<M>,
): M | undefined {
  if (model?.provider !== AGENT_MODEL_PROVIDER) {
    return model;
  }

  const { modelRegistry, sessionManager } = session;
  const all = physicalModels(modelRegistry.getAll());
  const answered = answeringModel(sessionManager.getBranch());
  const known = all.find(
    ({ provider, id }) => provider === answered?.provider && id === answered.id,
  );
  if (known !== undefined) {
    return known;
  }

  const value = agentModelValue(model.id);
  if (value === undefined) {
    return undefined;
  }

  const available = physicalModels(modelRegistry.getAvailable());
  const choice = resolveAgentModel(value, { snapshot: { all, available }, parent: undefined });
  return choice.kind === "model" ? choice.model : undefined;
}
