// Unit test for the cost fields of a PostModelSwitch input (HEVT-01, D-RG3-03).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  cacheRetention,
  cacheTtl,
  estimatedCacheWriteUsd,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-switch-cost.ts";

import type { ModelSelectEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Cost = ModelSelectEvent["model"]["cost"];

function priced(input: number, cacheWrite: number, tiers?: Cost["tiers"]): { cost: Cost } {
  return {
    cost: {
      input,
      output: 15,
      cacheRead: 0.3,
      cacheWrite,
      ...(tiers === undefined ? {} : { tiers }),
    },
  };
}

describe("cacheRetention", () => {
  for (const { value, retention } of [
    { value: "long", retention: "long" },
    { value: "short", retention: "short" },
    { value: "none", retention: "short" },
    { value: "LONG", retention: "short" },
  ] as const) {
    test(`reads PI_CACHE_RETENTION ${value} as the ${retention} retention`, () => {
      // act
      const read = cacheRetention({ PI_CACHE_RETENTION: value });

      // assert
      assert.strictEqual(read, retention);
    });
  }

  test("reads no PI_CACHE_RETENTION as the short retention", () => {
    // act
    const read = cacheRetention({});

    // assert
    assert.strictEqual(read, "short");
  });
});

describe("cacheTtl", () => {
  const anthropic = { promptCache: { short: 300, long: 3600 } };

  test("gives 5m for the short lifetime of 300 seconds", () => {
    // act
    const ttl = cacheTtl(anthropic, "short");

    // assert
    assert.strictEqual(ttl, "5m");
  });

  test("gives 1h for the long lifetime of 3600 seconds under the long retention", () => {
    // act
    const ttl = cacheTtl(anthropic, "long");

    // assert
    assert.strictEqual(ttl, "1h");
  });

  for (const { label, model } of [
    { label: "a lifetime Claude Code has no name for", model: { promptCache: { short: 600 } } },
    { label: "no lifetime for the retention", model: { promptCache: { long: 3600 } } },
    { label: "no prompt cache", model: {} },
    { label: "no model", model: undefined },
  ]) {
    test(`leaves the lifetime out for ${label}`, () => {
      // act
      const ttl = cacheTtl(model, "short");

      // assert
      assert.strictEqual(ttl, undefined);
    });
  }
});

describe("estimatedCacheWriteUsd", () => {
  test("prices a 5m write at the cache write rate per million tokens", () => {
    // act
    const usd = estimatedCacheWriteUsd(priced(3, 3.75), 2000, "5m");

    // assert
    assert.strictEqual(usd, 0.0075);
  });

  test("prices a 1h write at twice the input rate per million tokens", () => {
    // act
    const usd = estimatedCacheWriteUsd(priced(3, 3.75), 2000, "1h");

    // assert
    assert.strictEqual(usd, 0.012);
  });

  test("prices zero context tokens at 0", () => {
    // act
    const usd = estimatedCacheWriteUsd(priced(3, 3.75), 0, "5m");

    // assert
    assert.strictEqual(usd, 0);
  });

  test("takes the rates of the highest tier whose threshold the tokens exceed", () => {
    // arrange
    const model = priced(3, 3.75, [
      { input: 6, output: 22.5, cacheRead: 0.6, cacheWrite: 7.5, inputTokensAbove: 200_000 },
      { input: 5, output: 20, cacheRead: 0.5, cacheWrite: 6, inputTokensAbove: 100_000 },
    ]);

    // act
    const usd = estimatedCacheWriteUsd(model, 250_000, "5m");

    // assert
    assert.strictEqual(usd, 1.875);
  });

  test("keeps the base rates when the tokens equal a tier's threshold", () => {
    // arrange
    const model = priced(3, 3.75, [
      { input: 6, output: 22.5, cacheRead: 0.6, cacheWrite: 7.5, inputTokensAbove: 200_000 },
    ]);

    // act
    const usd = estimatedCacheWriteUsd(model, 200_000, "1h");

    // assert
    assert.strictEqual(usd, 1.2);
  });

  test("prices a write at a zero cache write rate as 0 when the input rate is not 0", () => {
    // act
    const usd = estimatedCacheWriteUsd(priced(3, 0), 2000, "5m");

    // assert
    assert.strictEqual(usd, 0);
  });

  for (const { label, model, tokens, ttl } of [
    { label: "unknown context tokens", model: priced(3, 3.75), tokens: undefined, ttl: "5m" },
    { label: "an unknown lifetime", model: priced(3, 3.75), tokens: 2000, ttl: undefined },
    { label: "a model with no price", model: priced(0, 0), tokens: 2000, ttl: "1h" },
    { label: "no model", model: undefined, tokens: 2000, ttl: "5m" },
    { label: "a negative amount", model: priced(3, -3.75), tokens: 2000, ttl: "5m" },
    { label: "an amount that is not finite", model: priced(Infinity, 0), tokens: 2000, ttl: "1h" },
  ] as const) {
    test(`leaves the estimate out for ${label}`, () => {
      // act
      const usd = estimatedCacheWriteUsd(model, tokens, ttl);

      // assert
      assert.strictEqual(usd, undefined);
    });
  }
});
