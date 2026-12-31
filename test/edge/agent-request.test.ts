import assert from "node:assert/strict";
import { test } from "node:test";

import { applyAgentRequest } from "../../extensions/pi-claude-marketplace/edge/agent-request.ts";

test("one hour applies to cache markers and leaves a tool schema and its arguments alone", () => {
  // arrange
  const block = { cache_control: { type: "ephemeral" } };
  const payload = structuredClone({
    ...block,
    system: [block, {}, null],
    tools: [{ ...block, input_schema: structuredClone(block) }],
    messages: [
      { content: [{ ...block, input: structuredClone(block) }] },
      { content: "text" },
      null,
    ],
  });

  // act
  applyAgentRequest(payload, { cacheTtl: "1h" });

  // assert
  const hour = { cache_control: { type: "ephemeral", ttl: "1h" } };
  assert.deepStrictEqual(payload, {
    ...hour,
    system: [hour, {}, null],
    tools: [{ ...hour, input_schema: block }],
    messages: [{ content: [{ ...hour, input: block }] }, { content: "text" }, null],
  });
});

test("five minutes uses the default lifetime and numeric effort keeps the output format", () => {
  // arrange
  const payload = {
    cache_control: { type: "ephemeral", ttl: "1h" },
    output_config: { format: "json", effort: "high" },
  };

  // act
  applyAgentRequest(payload, { cacheTtl: "5m", numericEffort: true });

  // assert
  assert.deepStrictEqual(payload, {
    cache_control: { type: "ephemeral" },
    output_config: { format: "json" },
  });
});

test("numeric effort removes named per-turn markers without changing actual messages", () => {
  // arrange
  const marker = { role: "system", content: [], output_config: { effort: "low" } };
  const kept = [
    null,
    { role: "user" },
    { role: "system", content: "text" },
    { role: "system", content: ["text"] },
    { role: "system", content: [] },
    { role: "system", content: [], output_config: {} },
  ];
  const payload = { output_config: { effort: "low" }, messages: [marker, ...kept, marker] };

  // act
  applyAgentRequest(payload, { numericEffort: true });

  // assert
  assert.deepStrictEqual(payload, { messages: kept });
});

test("a missing output configuration and unsupported payloads remain intact", () => {
  // arrange
  const values = [null, false, [], { cache_control: { type: "other" } }];

  // act
  for (const value of values) {
    applyAgentRequest(value, { numericEffort: true, cacheTtl: "1h" });
  }

  // assert
  assert.deepStrictEqual(values, [null, false, [], { cache_control: { type: "other" } }]);
});
