import { resolveClaudeModel } from "../../domain/claude-model.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import type { ExtensionContext } from "../../platform/pi-api.ts";

/** D-RG12-02: explicit choices use all providers. Defaults stay on this session's provider. */
export function selectPromptModel(
  raw: unknown,
  ctx: ExtensionContext,
  handlerType: "prompt" | "agent" = "prompt",
): ReturnType<ExtensionContext["modelRegistry"]["getAll"]>[number] | undefined {
  const { model: session, modelRegistry } = ctx;
  if (!session) {
    return undefined;
  }

  const all = modelRegistry.getAll();
  const available = modelRegistry.getAvailable();
  const sameProvider = (candidate: typeof session) => candidate.provider === session.provider;
  const local = available.filter(sameProvider);
  const sessionModel = local.find((candidate) => candidate.id === session.id);
  const current =
    sessionModel ?? all.find((candidate) => sameProvider(candidate) && candidate.id === session.id);
  if (raw !== undefined) {
    const explicit = resolveClaudeModel(raw, { session: current, all, available });
    if (explicit.kind === "model") {
      return explicit.model;
    }

    hookDebugLog(`${handlerType}: requested model unavailable, trying the session provider`);
  }

  const haiku = resolveClaudeModel("haiku", {
    session: current,
    all: all.filter(sameProvider),
    available: local,
  });
  return haiku.kind === "model" ? haiku.model : sessionModel;
}
