import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { modelPricing } from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-pricing.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

for (const [label, registered, provider, source] of [
  ["an extension model", [{ id: "target" }], undefined, "configured"],
  [
    "a model defined by the user",
    [],
    { models: [{ id: "other" }, { id: "target", cost: { input: 3 } }] },
    "configured",
  ],
  [
    "a price override",
    undefined,
    { modelOverrides: { target: { cost: { input: 1 } } } },
    "configured",
  ],
  ["a provider with no custom price", [{ id: "other" }], {}, "catalog"],
  ["a missing settings file", undefined, undefined, "catalog"],
] as const) {
  test(`uses ${source} for ${label}`, async (t) => {
    // arrange
    const { agentDir } = await createHermeticEnvironment(t, "pricing-");
    if (provider) {
      await mkdir(agentDir, { recursive: true });
      await writeFile(
        path.join(agentDir, "models.json"),
        JSON.stringify({ providers: { faux: provider } }),
      );
    }

    const registry = {
      getRegisteredProviderConfig: () => ({ models: registered }),
    } as unknown as ExtensionContext["modelRegistry"];

    // act
    const pricing = modelPricing(registry, { provider: "faux", id: "target" });

    // assert
    assert.strictEqual(pricing, source);
  });
}
