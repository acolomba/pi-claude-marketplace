// Unit test for the PostModelSwitch payload translator (HEVT-01, D-RG3-03).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { translatePostModelSwitch } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts";

import type {
  PostModelSwitchEvent,
  PostModelSwitchStdin,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts";
import type { TranslationContext } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";

const CONTEXT = {
  sessionId: "session-switch",
  transcriptPath: "/sessions/session-switch.jsonl",
  cwd: "/workspace/project",
} satisfies TranslationContext;

describe("translatePostModelSwitch", () => {
  test("HEVT-01: sends the common fields and every field of the switch", () => {
    // arrange
    const event: PostModelSwitchEvent = {
      from_model: "claude-sonnet-4-6",
      to_model: "claude-opus-4-6",
      requested_model: "claude-opus-4-6",
      source: "command",
      context_tokens: 1200,
      prompt_cache_warm: true,
      cache_ttl: "5m",
      estimated_cache_write_usd: 0.0045,
      pricing: "configured",
    };
    const expectedPayload = {
      session_id: "session-switch",
      transcript_path: "/sessions/session-switch.jsonl",
      cwd: "/workspace/project",
      hook_event_name: "PostModelSwitch",
      from_model: "claude-sonnet-4-6",
      to_model: "claude-opus-4-6",
      requested_model: "claude-opus-4-6",
      source: "command",
      context_tokens: 1200,
      prompt_cache_warm: true,
      cache_ttl: "5m",
      estimated_cache_write_usd: 0.0045,
      pricing: "configured",
    } satisfies PostModelSwitchStdin;

    // act
    const payload = translatePostModelSwitch(event, CONTEXT);

    // assert
    assert.deepStrictEqual(
      { payload, keys: Object.keys(payload) },
      {
        payload: expectedPayload,
        keys: [
          "session_id",
          "transcript_path",
          "cwd",
          "hook_event_name",
          "from_model",
          "to_model",
          "requested_model",
          "source",
          "context_tokens",
          "prompt_cache_warm",
          "cache_ttl",
          "estimated_cache_write_usd",
          "pricing",
        ],
      },
    );
  });

  test("D-RG3-03: leaves out the previous model, the token count, and the cost fields when the switch has none", () => {
    // arrange
    const event: PostModelSwitchEvent = {
      to_model: "gpt-5",
      requested_model: "gpt-5",
      source: "picker",
    };

    // act
    const payload = translatePostModelSwitch(event, CONTEXT);

    // assert
    assert.deepStrictEqual(Object.entries(payload), [
      ["session_id", "session-switch"],
      ["transcript_path", "/sessions/session-switch.jsonl"],
      ["cwd", "/workspace/project"],
      ["hook_event_name", "PostModelSwitch"],
      ["to_model", "gpt-5"],
      ["requested_model", "gpt-5"],
      ["source", "picker"],
    ]);
  });

  test("D-RG3-03: sends a zero token count, which Claude Code sends before the first response", () => {
    // arrange
    const event: PostModelSwitchEvent = {
      from_model: "claude-sonnet-4-6",
      to_model: "claude-opus-4-6",
      requested_model: "claude-opus-4-6",
      source: "sdk",
      context_tokens: 0,
    };

    // act
    const payload = translatePostModelSwitch(event, CONTEXT);

    // assert
    assert.strictEqual(payload.context_tokens, 0);
  });

  test("D-RG3-03: never sends null, pricing, or prompt_id", () => {
    // arrange
    const events: readonly PostModelSwitchEvent[] = [
      { to_model: "claude-opus-4-6", requested_model: "claude-opus-4-6", source: "resume" },
      {
        from_model: "claude-haiku-4-5",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "sdk",
        context_tokens: 13,
        prompt_cache_warm: false,
        cache_ttl: "1h",
        estimated_cache_write_usd: 0,
      },
    ];

    // act
    const payloads = events.map((event) => translatePostModelSwitch(event, CONTEXT));

    // assert
    assert.deepStrictEqual(
      payloads.map((payload) => ({
        nullFields: Object.entries(payload)
          .filter(([, value]) => value === null)
          .map(([key]) => key),
        pricing: Object.hasOwn(payload, "pricing"),
        promptId: Object.hasOwn(payload, "prompt_id"),
      })),
      [
        { nullFields: [], pricing: false, promptId: false },
        { nullFields: [], pricing: false, promptId: false },
      ],
    );
  });
});
