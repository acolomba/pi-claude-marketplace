import { physicalModels, realModel } from "../../domain/agent-model.ts";
import { resolveClaudeModel } from "../../domain/claude-model.ts";
import { shownValue } from "../../domain/invocation-frontmatter.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { ModelChoice } from "../../domain/claude-model.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";

/** A model of Pi's registry. The model of a session has a wider type, which no request takes. */
export type RegistryModel = ReturnType<ExtensionContext["modelRegistry"]["getAll"]>[number];

/**
 * The model of a choice, with one debug line when it has another version than
 * the wanted one (D-CPL4-09). `cause` says who lacks that version, and the
 * line puts its name right after it.
 */
function chosenModel(
  choice: Extract<ModelChoice<RegistryModel>, { kind: "model" }>,
  cause: string,
): RegistryModel {
  const { model, wanted } = choice;
  if (wanted !== undefined) {
    hookDebugLog(`${cause} ${wanted}, so ${model.provider}/${model.id} runs`);
  }

  return model;
}

/**
 * D-RG12-02: an explicit choice can go to another provider, when this session's has no model of
 * the family. Defaults stay on this session's provider.
 * D-CPL4-02: the default can be an older Haiku of that provider.
 * D-CPL4-09: a hook never runs on a model of the plugin agents, and a session
 * on one of them counts with the real model behind it.
 */
export function selectPromptModel(
  raw: unknown,
  ctx: ExtensionContext,
  handlerType: "prompt" | "agent" = "prompt",
): RegistryModel | undefined {
  const { modelRegistry } = ctx;
  const session = realModel(ctx.model, ctx);
  if (!session) {
    return undefined;
  }

  const all = physicalModels(modelRegistry.getAll());
  const available = physicalModels(modelRegistry.getAvailable());
  const sameProvider = (candidate: typeof session) => candidate.provider === session.provider;
  const local = available.filter(sameProvider);
  const sessionModel = local.find((candidate) => candidate.id === session.id);
  const current =
    sessionModel ?? all.find((candidate) => sameProvider(candidate) && candidate.id === session.id);
  if (raw !== undefined) {
    const explicit = resolveClaudeModel(raw, { session: current, all, available });
    if (explicit.kind === "model") {
      return chosenModel(
        explicit,
        `${handlerType}: requested model ${shownValue(raw)}: ${explicit.model.provider} has no`,
      );
    }

    hookDebugLog(`${handlerType}: requested model unavailable, trying the session provider`);
  }

  const haiku = resolveClaudeModel("haiku", {
    session: current,
    all: all.filter(sameProvider),
    available: local,
  });
  return haiku.kind === "model"
    ? chosenModel(haiku, `${handlerType}: default model: the session provider lacks`)
    : sessionModel;
}
