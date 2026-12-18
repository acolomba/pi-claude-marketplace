// edge/run-model.ts
//
// FMRUN-05 / D-RG7-02: the Pi model that a typed start's `model` value names,
// resolved once at the start from Pi's registry. The registry is in memory, so
// a resolve reads no key and reaches no network (NFR-5).

import { resolveClaudeModel } from "../domain/claude-model.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import type { ModelChoice, ModelSnapshot } from "../domain/claude-model.ts";
import type { ExtensionContext, PiModel } from "../platform/pi-api.ts";

/**
 * D-RG7-02: the model of Pi's registry that `raw` names and that has a key,
 * or `undefined` for no value, for a value that names no model this user can
 * run, and for a registry read that throws, which writes one debug line
 * (NFR-2). No value reads nothing of the registry.
 */
export function resolveRunModel(
  ctx: Pick<ExtensionContext, "model" | "modelRegistry">,
  raw: string | undefined,
): PiModel | undefined {
  if (raw === undefined) {
    return undefined;
  }

  let choice: ModelChoice<PiModel>;
  try {
    const snapshot: ModelSnapshot<PiModel> = {
      session: ctx.model,
      all: ctx.modelRegistry.getAll(),
      available: ctx.modelRegistry.getAvailable(),
    };
    choice = resolveClaudeModel(raw, snapshot);
  } catch (err) {
    const kind = err instanceof Error ? err.name : typeof err;
    hookDebugLog(`model lookup failed: ${kind}`, "run-settings");
    return undefined;
  }

  return choice.kind === "model" ? choice.model : undefined;
}
