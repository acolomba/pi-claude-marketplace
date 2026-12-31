import { readFileSync } from "node:fs";
import path from "node:path";

import { getAgentDir } from "../../platform/pi-api.ts";

import type { ExtensionContext } from "../../platform/pi-api.ts";

interface Provider {
  readonly models?: readonly { readonly id: string; readonly cost?: unknown }[];
  readonly modelOverrides?: Readonly<Record<string, { readonly cost?: unknown }>>;
}

/** Identifies the source of a known price without reading any provider credentials into the hook. */
export function modelPricing(
  registry: ExtensionContext["modelRegistry"],
  model: Pick<NonNullable<ExtensionContext["model"]>, "id" | "provider">,
): "configured" | "catalog" {
  const { provider, id } = model;
  if (registry.getRegisteredProviderConfig(provider)?.models?.some((entry) => entry.id === id)) {
    return "configured";
  }

  try {
    const settings = JSON.parse(readFileSync(path.join(getAgentDir(), "models.json"), "utf8")) as {
      providers?: Record<string, Provider>;
    };
    const definition = settings.providers?.[provider];
    if (
      definition?.modelOverrides?.[id]?.cost ||
      definition?.models?.some((entry) => entry.id === id && entry.cost)
    ) {
      return "configured";
    }
  } catch {
    // Pi can use its catalog when models.json is missing or unreadable.
  }

  return "catalog";
}
