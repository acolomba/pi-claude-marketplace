// bridges/hooks/model-switch-cost.ts
//
// The cost fields of a PostModelSwitch input (HEVT-01, D-RG3-03). Each value
// is an estimate from Pi's model data: the prompt cache lifetimes, in
// seconds, and the prices, in US dollars per million tokens, that the model's
// provider or the user's model settings declare. Claude Code prices a switch
// from its own price list, so a value can differ from Claude Code's and from
// what the provider charges. Each rule is Pi's own: the retention rule of its
// cache warming, and the tier rule and the one-hour write rate of its cost
// calculation. A field whose inputs Pi does not have is left out, never sent
// as 0 or null.

import type { ModelSelectEvent } from "../../platform/pi-api.ts";

const ONE_MILLION = 1_000_000;

/**
 * The prompt cache retention that Pi uses: `long` only when
 * `PI_CACHE_RETENTION` is `long` in `env`, else `short`.
 */
export function cacheRetention(
  env: Readonly<Record<string, string | undefined>>,
): "short" | "long" {
  return env.PI_CACHE_RETENTION === "long" ? "long" : "short";
}

/**
 * The `cache_ttl` of a switch to `model`: `5m` for a cache lifetime of 300
 * seconds and `1h` for one of 3600 seconds, at `retention`. Any other
 * lifetime, or none, has no Claude Code value.
 */
export function cacheTtl(
  model: Pick<ModelSelectEvent["model"], "promptCache"> | undefined,
  retention: "short" | "long",
): "5m" | "1h" | undefined {
  const seconds = model?.promptCache?.[retention];
  if (seconds === 300) {
    return "5m";
  }

  return seconds === 3600 ? "1h" : undefined;
}

// The rates of the highest tier whose threshold `tokens` exceed, else the
// base rates, as Pi's cost calculation picks them.
function tierRates(
  cost: ModelSelectEvent["model"]["cost"],
  tokens: number,
): { readonly input: number; readonly cacheWrite: number } {
  let rates: { readonly input: number; readonly cacheWrite: number } = cost;
  let threshold = -1;
  for (const tier of cost.tiers ?? []) {
    if (tokens > tier.inputTokensAbove && tier.inputTokensAbove > threshold) {
      rates = tier;
      threshold = tier.inputTokensAbove;
    }
  }

  return rates;
}

/**
 * The `estimated_cache_write_usd` of a switch to `model`: the cost of writing
 * `contextTokens` to its prompt cache, at the cache write rate for `5m` and
 * at twice the input rate for `1h`. It is left out when the tokens or the
 * lifetime is unknown, when the model has no price, or when the inputs give
 * no finite, non-negative amount.
 */
export function estimatedCacheWriteUsd(
  model: Pick<ModelSelectEvent["model"], "cost"> | undefined,
  contextTokens: number | undefined,
  ttl: "5m" | "1h" | undefined,
): number | undefined {
  if (model === undefined || contextTokens === undefined || ttl === undefined) {
    return undefined;
  }

  const rates = tierRates(model.cost, contextTokens);
  if (rates.input === 0 && rates.cacheWrite === 0) {
    return undefined;
  }

  const rate = ttl === "5m" ? rates.cacheWrite : rates.input * 2;
  const usd = (contextTokens * rate) / ONE_MILLION;
  return Number.isFinite(usd) && usd >= 0 ? usd : undefined;
}
