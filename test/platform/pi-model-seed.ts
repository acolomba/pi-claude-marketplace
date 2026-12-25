/**
 * A Pi model seed shared by the thinking level tests. Each call returns a
 * fresh model.
 */
import type { PiModel } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/** A model with the given reasoning flag and, when given, thinking level map. */
export function piModel(
  reasoning: boolean,
  thinkingLevelMap?: NonNullable<PiModel["thinkingLevelMap"]>,
): PiModel {
  return {
    id: "faux-1",
    name: "Faux Model",
    api: "faux",
    provider: "faux",
    baseUrl: "http://localhost:0",
    reasoning,
    ...(thinkingLevelMap === undefined ? {} : { thinkingLevelMap }),
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: 128000,
    maxTokens: 16384,
  };
}
