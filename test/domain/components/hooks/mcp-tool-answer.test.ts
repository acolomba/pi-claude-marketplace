import assert from "node:assert/strict";
import { test } from "node:test";

import { mcpAnswerText } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts";

const DENY = '{"hookSpecificOutput":{"permissionDecision":"deny"}}';
const CONTEXT = '{"hookSpecificOutput":{"additionalContext":"notes"}}';
const IMAGE = { type: "image", data: "aGk=", mimeType: "image/png" };
const STRUCTURE = { hookSpecificOutput: { permissionDecision: "deny" } };

function texts(...lines: string[]) {
  return lines.map((text) => ({ type: "text", text }));
}

for (const { name, mcpResult, text } of [
  { name: "one JSON denial", mcpResult: { content: texts(DENY) }, text: DENY },
  { name: "one plain text", mcpResult: { content: texts("fine") }, text: "fine" },
  {
    name: "a text beside a structured denial",
    mcpResult: { content: texts("fine"), structuredContent: STRUCTURE },
    text: "fine",
  },
  {
    name: "a structured denial alone",
    mcpResult: { content: [], structuredContent: STRUCTURE },
    text: "",
  },
  {
    name: "a JSON denial marked as an error",
    mcpResult: { content: texts(DENY), isError: true },
    text: DENY,
  },
  {
    name: "a JSON denial before a second text",
    mcpResult: { content: texts(DENY, "fine") },
    text: `${DENY}\nfine`,
  },
  {
    name: "a text before a JSON denial",
    mcpResult: { content: texts("fine", DENY) },
    text: `fine\n${DENY}`,
  },
  { name: "an image", mcpResult: { content: [IMAGE] }, text: "[image]" },
  {
    name: "an image before a JSON denial",
    mcpResult: { content: [IMAGE, ...texts(DENY)] },
    text: `[image]\n${DENY}`,
  },
  { name: "an empty list", mcpResult: { content: [] }, text: "" },
  { name: "JSON with context", mcpResult: { content: texts(CONTEXT) }, text: CONTEXT },
  { name: "an empty JSON object", mcpResult: { content: texts("{}") }, text: "{}" },
]) {
  test(`D-RG14-03: reads ${name} from the server's own result`, () => {
    // arrange
    const answer = { content: texts("(empty result)"), details: { mcpResult } };

    // act
    const reading = mcpAnswerText(answer);

    // assert
    assert.strictEqual(reading, text);
  });
}

for (const { name, answer, text } of [
  {
    name: "a long text whose raw result the adapter left out",
    answer: { content: texts("long"), details: { mcpResult: { omitted: true } } },
    text: "long",
  },
  {
    name: "a long text without the structure that the adapter adds",
    answer: { content: texts("long", "structuredContent:\n{}"), details: {} },
    text: "long",
  },
  {
    name: "an image beside a long text",
    answer: { content: [IMAGE, ...texts("long")] },
    text: "[image]\nlong",
  },
  { name: "an empty list without details", answer: { content: [] }, text: "" },
  {
    name: "nothing from a text that the adapter cut",
    answer: {
      content: texts("Output truncated"),
      details: { outputGuard: { truncated: true } },
    },
    text: undefined,
  },
  {
    name: "the server's own text beside a cut one",
    answer: {
      content: texts("cut"),
      details: { mcpResult: { content: texts("whole") }, outputGuard: { truncated: true } },
    },
    text: "whole",
  },
]) {
  test(`D-RG14-03: reads ${name}`, () => {
    // act
    const reading = mcpAnswerText(answer);

    // assert
    assert.strictEqual(reading, text);
  });
}
