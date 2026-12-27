// orchestrators/agent-models/subagent-default.ts
//
// D-CPL4-04: `CLAUDE_CODE_SUBAGENT_MODEL`, the model of the subagents for which
// neither the start nor the agent names one. It stands before the model of the
// conversation.
//
// The rule for the family of the conversation belongs to an agent's file, so
// `opus` gives the newest one of the session's provider also in a session on an
// older one. The value of the variable goes nowhere but into a warning. A start
// gets a model of Pi's registry that has a key and that the user's list for
// subagents allows.

import { agentModelOf, allowedModel } from "../../domain/agent-model.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { AgentModelReason } from "../../domain/agent-model.ts";
import type { ModelRef, ModelSnapshot } from "../../domain/claude-model.ts";
import type { ModelScope } from "../../domain/model-scope.ts";

/** The variable of Pi's environment that names the model. */
export const SUBAGENT_MODEL_VARIABLE = "CLAUDE_CODE_SUBAGENT_MODEL";

/** What the variable gives: no model, a model, or why its value cannot run. */
export type SubagentDefault<M> =
  | { readonly kind: "none" }
  | { readonly kind: "model"; readonly model: M }
  | {
      readonly kind: "unusable";
      /** The value without the spaces around it. */
      readonly written: string;
      readonly reason: AgentModelReason;
    };

/** What the variable selects from. */
export interface SubagentDefaultSources<M> {
  /** The real models of Pi. */
  readonly snapshot: ModelSnapshot<M>;
  /** The user's list for the agent. */
  readonly scope: ModelScope | undefined;
}

/**
 * What the variable of `env` gives now. No value, only spaces, and `inherit`
 * in any letter case give none, and then nothing asks for the `sources`. A
 * model of another version than the value names leaves one debug line.
 */
export function subagentDefaultOf<M extends ModelRef>(
  env: NodeJS.ProcessEnv,
  sources: () => SubagentDefaultSources<M>,
): SubagentDefault<M> {
  const written = env[SUBAGENT_MODEL_VARIABLE]?.trim() ?? "";
  const { kind } = agentModelOf(written);
  if (kind === "none" || kind === "inherit") {
    return { kind: "none" };
  }

  if (kind === "unusable") {
    return { kind: "unusable", written, reason: "unknown" };
  }

  const { snapshot, scope } = sources();
  const choice = allowedModel(written, snapshot, scope);
  if (choice.kind === "unavailable") {
    return { kind: "unusable", written, reason: choice.reason };
  }

  const { model, wanted } = choice;
  if (wanted !== undefined) {
    hookDebugLog(
      `${SUBAGENT_MODEL_VARIABLE} gives ${model.provider}/${model.id}: ${model.provider} has no ${wanted} that can run`,
      "models",
    );
  }

  return { kind: "model", model };
}
