// domain/agent-model.ts
//
// D-CPL-08: the Pi model that a `model` value selects for a subagent. The value
// is the one of the agent's file, of the call that starts it, or of the user's
// settings. The rule is that of a skill's model, inside the user's list of
// models for subagents.

import { resolveClaudeModel } from "./claude-model.ts";
import { canonicalModelName } from "./components/hooks/claude-model-names.ts";

import type { ModelChoice, ModelRef, ModelSnapshot } from "./claude-model.ts";
import type { ModelScope } from "./model-scope.ts";

/** D-CPL4-03: the words that name a family, so an agent keeps to its session's version. */
const FAMILIES: ReadonlySet<string> = new Set(["opus", "sonnet", "haiku", "fable"]);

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
 * D-CPL4-05: the model of the session for an agent whose value selects none for
 * `reason`. T-04-34: it asks only a strict list, as pi-subagents only warns
 * about an agent without a model of its own.
 */
export function sessionStandIn<M extends ModelRef>(
  session: M | undefined,
  reason: AgentModelReason,
  scope: ModelScope | undefined,
): AgentModelChoice<M> {
  if (session === undefined) {
    return { kind: "unavailable", reason };
  }

  return scope?.refuses(session) === true
    ? { kind: "unavailable", reason: "scope" }
    : { kind: "session", model: session, reason };
}

/**
 * D-CPL4-02: the model that `value` selects by the rule of a skill's model, with
 * its step down, else the session's (D-CPL4-05). T-04-34: it chooses only
 * among the models that `scope` allows.
 */
export function resolveSubagentModel<M extends ModelRef>(
  value: string,
  snapshot: ModelSnapshot<M>,
  scope?: ModelScope,
): AgentModelChoice<M> {
  const available = snapshot.available.filter((model) => scope?.allows(model) ?? true);
  const choice = resolveClaudeModel(value, { ...snapshot, available });
  return choice.kind === "model"
    ? choice
    : sessionStandIn(snapshot.session, reasonOf(resolveClaudeModel(value, snapshot)), scope);
}

/**
 * The model that an agent with the `model` value `value` runs on.
 * D-CPL4-03: a family that the session runs on gives the session's model.
 * D-CPL4-04: another provider that the settings prefer comes first when it has
 * a model of the family.
 */
export function resolveAgentModel<M extends ModelRef>(
  value: string,
  snapshot: ModelSnapshot<M>,
  scope?: ModelScope,
): AgentModelChoice<M> {
  const { session, provider, available } = snapshot;
  if (session === undefined || !namesFamilyOf(value, session) || scope?.allows(session) === false) {
    return resolveSubagentModel(value, snapshot, scope);
  }

  const preferred = available.filter(
    (model) => model.provider === provider && provider !== session.provider,
  );
  const choice = resolveSubagentModel(value, { ...snapshot, available: preferred }, scope);
  return choice.kind === "model" ? choice : { kind: "model", model: session };
}
