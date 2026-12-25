// Unit test for the cost fields of a PostModelSwitch input (HEVT-01, D-RG3-03).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  cacheRetention,
  cacheTtl,
  estimatedCacheWriteUsd,
  promptCacheWarm,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-switch-cost.ts";

import type {
  ExtensionContext,
  ModelSelectEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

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
    {
      label: "a lifetime longer than the one hour",
      model: { promptCache: { short: 7200 } },
    },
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

type Entry = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>[number];

const OPUS = {
  provider: "anthropic",
  id: "claude-opus-4-6",
  promptCache: { short: 300, long: 3600 },
};

const ANSWERED_AT = "2026-12-15T10:00:00.000Z";

const ANSWERED_MS = Date.parse(ANSWERED_AT);

const NO_USAGE = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 0,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

function answer(provider: string, model: string, timestamp = ANSWERED_AT): Entry {
  return {
    type: "message",
    id: `answer-${model}`,
    parentId: null,
    timestamp,
    message: {
      role: "assistant",
      content: [],
      api: "anthropic-messages",
      provider,
      model,
      usage: NO_USAGE,
      stopReason: "stop",
      timestamp: 0,
    },
  };
}

function usage(kind: string, provider: string, model: string, timestamp = ANSWERED_AT): Entry {
  return {
    type: "usage",
    id: `usage-${kind}`,
    parentId: null,
    timestamp,
    kind,
    provider,
    model,
    usage: NO_USAGE,
  };
}

function prompt(): Entry {
  return {
    type: "message",
    id: "prompt",
    parentId: null,
    timestamp: ANSWERED_AT,
    message: { role: "user", content: "hello", timestamp: 0 },
  };
}

function modelChange(): Entry {
  return {
    type: "model_change",
    id: "change",
    parentId: null,
    timestamp: ANSWERED_AT,
    provider: "anthropic",
    modelId: "claude-opus-4-6",
  };
}

describe("promptCacheWarm", () => {
  test("is warm while the model's last answer is younger than its cache lifetime", () => {
    // act
    const warm = promptCacheWarm(
      [answer("anthropic", "claude-opus-4-6")],
      OPUS,
      "short",
      ANSWERED_MS + 299_999,
    );

    // assert
    assert.strictEqual(warm, true);
  });

  test("is cold once the model's last answer is as old as its cache lifetime", () => {
    // act
    const warm = promptCacheWarm(
      [answer("anthropic", "claude-opus-4-6")],
      OPUS,
      "short",
      ANSWERED_MS + 300_000,
    );

    // assert
    assert.strictEqual(warm, false);
  });

  test("reads the long cache lifetime under the long retention", () => {
    // act
    const warm = promptCacheWarm(
      [answer("anthropic", "claude-opus-4-6")],
      OPUS,
      "long",
      ANSWERED_MS + 3_599_999,
    );

    // assert
    assert.strictEqual(warm, true);
  });

  test("counts a cache warming request after the last answer as the latest touch", () => {
    // arrange
    const branch = [
      answer("anthropic", "claude-opus-4-6"),
      usage("cache_warm", "anthropic", "claude-opus-4-6", "2026-12-15T10:04:00.000Z"),
    ];

    // act
    const warm = promptCacheWarm(branch, OPUS, "short", ANSWERED_MS + 400_000);

    // assert
    assert.strictEqual(warm, true);
  });

  test("is left out when the last answer's timestamp does not parse", () => {
    // act
    const warm = promptCacheWarm(
      [answer("anthropic", "claude-opus-4-6", "not a time")],
      OPUS,
      "short",
      ANSWERED_MS,
    );

    // assert
    assert.strictEqual(warm, undefined);
  });

  test("is left out when the last answer's timestamp lies in the future", () => {
    // act
    const warm = promptCacheWarm(
      [answer("anthropic", "claude-opus-4-6")],
      OPUS,
      "short",
      ANSWERED_MS - 1,
    );

    // assert
    assert.strictEqual(warm, undefined);
  });

  test("is warm when the last answer is from the same millisecond", () => {
    // act
    const warm = promptCacheWarm(
      [answer("anthropic", "claude-opus-4-6")],
      OPUS,
      "short",
      ANSWERED_MS,
    );

    // assert
    assert.strictEqual(warm, true);
  });

  test("is cold when the branch is empty", () => {
    // act
    const warm = promptCacheWarm([], OPUS, "short", ANSWERED_MS);

    // assert
    assert.strictEqual(warm, false);
  });

  for (const { label, entry } of [
    { label: "a prompt", entry: prompt() },
    { label: "an answer of another model", entry: answer("anthropic", "claude-haiku-4-5") },
    { label: "an answer of another provider", entry: answer("bedrock", "claude-opus-4-6") },
    { label: "another kind of usage", entry: usage("compaction", "anthropic", "claude-opus-4-6") },
    {
      label: "a cache warming request of another model",
      entry: usage("cache_warm", "anthropic", "claude-haiku-4-5"),
    },
    {
      label: "a cache warming request of another provider",
      entry: usage("cache_warm", "bedrock", "claude-opus-4-6"),
    },
    { label: "a model change", entry: modelChange() },
  ]) {
    test(`is cold when the branch holds only ${label}`, () => {
      // act
      const warm = promptCacheWarm([entry], OPUS, "short", ANSWERED_MS + 1000);

      // assert
      assert.strictEqual(warm, false);
    });
  }

  for (const { label, model } of [
    { label: "no previous model", model: undefined },
    {
      label: "a previous model with no lifetime for the retention",
      model: { provider: "anthropic", id: "claude-opus-4-6", promptCache: { long: 3600 } },
    },
    {
      label: "a previous model with no prompt cache",
      model: { provider: "anthropic", id: "claude-opus-4-6" },
    },
  ]) {
    test(`leaves the value out for ${label}`, () => {
      // act
      const warm = promptCacheWarm(
        [answer("anthropic", "claude-opus-4-6")],
        model,
        "short",
        ANSWERED_MS + 1000,
      );

      // assert
      assert.strictEqual(warm, undefined);
    });
  }
});
