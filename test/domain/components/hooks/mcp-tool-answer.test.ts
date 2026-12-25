import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  hookOutputForm,
  mcpAnswerText,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts";

const DENY = '{"hookSpecificOutput":{"permissionDecision":"deny"}}';
const CONTEXT = '{"hookSpecificOutput":{"additionalContext":"notes"}}';
const IMAGE = { type: "image", data: "aGk=", mimeType: "image/png" };
const STRUCTURE = { hookSpecificOutput: { permissionDecision: "deny" } };

function texts(...lines: string[]) {
  return lines.map((text) => ({ type: "text", text }));
}

const REPORT = "[Resource: scan://report]\nrrr";
const LONG = "é".repeat(8_500);

// What pi-mcp-adapter keeps of an answer over its limit for the raw result.
function summary(...parts: (string | { readonly type: string })[]) {
  return {
    omitted: true,
    contentBlocks: parts.length,
    contentSummary: parts.map((part) =>
      typeof part === "string"
        ? { type: "text", bytes: Buffer.byteLength(part), lines: 1, textOmitted: true }
        : { ...part, omitted: true },
    ),
  };
}

describe("mcpAnswerText", () => {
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
      name: "a long text",
      answer: { content: texts(LONG), details: { mcpResult: summary(LONG) } },
      text: LONG,
    },
    {
      name: "a denial before a large resource",
      answer: {
        content: texts(DENY, REPORT),
        details: { mcpResult: summary(DENY, { type: "resource" }) },
      },
      text: DENY,
    },
    {
      name: "a denial after a large resource, a link and a sound",
      answer: {
        content: texts(REPORT, "[Resource Link: report]", "[Audio content: audio/wav]", DENY),
        details: {
          mcpResult: summary(
            { type: "resource" },
            { type: "resource_link" },
            { type: "audio" },
            DENY,
          ),
        },
      },
      text: DENY,
    },
    {
      name: "a long text without the structure that the adapter adds",
      answer: {
        content: texts(LONG, "structuredContent:\n{}"),
        details: { mcpResult: summary(LONG) },
      },
      text: LONG,
    },
    {
      name: "a last text of the server that looks like an added structure",
      answer: {
        content: texts(LONG, "structuredContent:\n{}"),
        details: { mcpResult: summary(LONG, "structuredContent:\n{}") },
      },
      text: `${LONG}\nstructuredContent:\n{}`,
    },
    {
      name: "nothing from a large structured denial alone",
      answer: { content: texts(DENY), details: { mcpResult: summary() } },
      text: "",
    },
    {
      name: "a large image beside a text",
      answer: {
        content: [IMAGE, ...texts("fine")],
        details: { mcpResult: summary({ type: "image" }, "fine") },
      },
      text: "[image]\nfine",
    },
    {
      name: "an answer whose list of parts the adapter shortened as cut",
      answer: {
        content: texts(DENY, REPORT),
        details: { mcpResult: summary(DENY, { type: "omitted" }) },
      },
      text: undefined,
    },
    {
      name: "an answer without a list of its parts as cut",
      answer: { content: texts(DENY), details: { mcpResult: { omitted: true } } },
      text: undefined,
    },
    {
      name: "an answer without the server's result as cut",
      answer: { content: texts(DENY), details: {} },
      text: undefined,
    },
    { name: "an answer without details as cut", answer: { content: texts(DENY) }, text: undefined },
    {
      name: "a text that the adapter added words to as cut",
      answer: {
        content: texts(`${DENY}\n\nInteractive UI is open.`),
        details: { mcpResult: summary(DENY) },
      },
      text: undefined,
    },
    {
      name: "an answer whose parts are not where the list says as cut",
      answer: {
        content: texts(REPORT, "and more", DENY),
        details: { mcpResult: summary({ type: "resource" }, DENY) },
      },
      text: undefined,
    },
    {
      name: "an answer with fewer parts than the list as cut",
      answer: {
        content: texts(REPORT),
        details: { mcpResult: summary({ type: "resource" }, DENY) },
      },
      text: undefined,
    },
    {
      name: "a text that the adapter cut as cut",
      answer: {
        content: texts("Output truncated"),
        details: { mcpResult: summary(), outputGuard: { truncated: true } },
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
});

describe("hookOutputForm", () => {
  for (const event of ["PreToolUse", "PostToolUse"] as const) {
    const named = (fields: object) =>
      JSON.stringify({ hookSpecificOutput: { hookEventName: event, ...fields } });

    for (const { form, answers } of [
      {
        form: "usable",
        answers: [
          "",
          " \n",
          "{}",
          "  {}  ",
          '{"continue":true}',
          '{"suppressOutput":true}',
          '{"stopReason":"done"}',
          '{"decision":"approve"}',
          '{"decision":"block","reason":"no"}',
          '{"systemMessage":"note"}',
          '{"terminalSequence":"x"}',
          '{"foo":1,"systemMessage":"note"}',
          named({}),
          named({ additionalContext: "note", extra: 1 }),
          named({ permissionDecision: "allow", updatedInput: { command: "date" } }),
          named({ permissionDecision: "deny", permissionDecisionReason: "no" }),
          named({ permissionDecision: "ask" }),
          named({ permissionDecision: "defer" }),
        ],
      },
      {
        form: "invalid",
        answers: [
          '{"continue":"yes"}',
          '{"continue":null}',
          '{"suppressOutput":"yes"}',
          '{"stopReason":5}',
          '{"decision":"maybe"}',
          '{"decision":null}',
          '{"reason":5}',
          '{"decision":"approve","reason":5}',
          '{"systemMessage":5}',
          '{"terminalSequence":5}',
          '{"hookSpecificOutput":"text"}',
          '{"hookSpecificOutput":null}',
          '{"hookSpecificOutput":[]}',
          '{"hookSpecificOutput":{}}',
          '{"hookSpecificOutput":{"permissionDecision":"deny"}}',
          '{"hookSpecificOutput":{"hookEventName":"Stop","additionalContext":"note"}}',
          named({ additionalContext: 5 }),
        ],
      },
      {
        form: "none",
        answers: [
          "looks fine",
          "{broken",
          "{broken}",
          "[1]",
          "true",
          '"text"',
          '{"a":1}\n{"b":2}',
          '{"foo":1}',
          '{"reason":"no"}',
          '{"async":true}',
        ],
      },
    ] as const) {
      for (const answer of answers) {
        test(`D-RG14-03: reads ${JSON.stringify(answer)} of a ${event} hook as ${form}`, () => {
          // act
          const reading = hookOutputForm(answer, event);

          // assert
          assert.strictEqual(reading, form);
        });
      }
    }
  }

  for (const fields of [
    { permissionDecision: "maybe" },
    { permissionDecision: null },
    { permissionDecision: "allow", permissionDecisionReason: 5 },
    { permissionDecision: "allow", updatedInput: "date" },
    { updatedInput: ["date"] },
    { updatedInput: null },
  ]) {
    for (const { event, form } of [
      { event: "PreToolUse", form: "invalid" },
      { event: "PostToolUse", form: "usable" },
    ] as const) {
      test(`D-RG14-03: reads ${JSON.stringify(fields)} of a ${event} hook as ${form}`, () => {
        // arrange
        const answer = JSON.stringify({ hookSpecificOutput: { hookEventName: event, ...fields } });

        // act
        const reading = hookOutputForm(answer, event);

        // assert
        assert.strictEqual(reading, form);
      });
    }
  }
});
