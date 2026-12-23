import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  mcpCutAnswerRefusal,
  mcpFailureText,
  mcpStrictText,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-failure.ts";

const TAIL =
  " and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.";
const DETAILS =
  " Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.";

describe("mcpFailureText", () => {
  for (const { cause, text } of [
    { cause: "tool-error", text: "The MCP tool returned an error." },
    { cause: "not-connected", text: "MCP server 'plugin:demo:guard' not connected" },
    { cause: "call-failed", text: "The call to the MCP server failed." },
    {
      cause: "invalid-json",
      text: "The MCP tool's answer looks like JSON, but is not a valid hook output.",
    },
    {
      cause: "no-output",
      text: "The MCP tool's answer is not a hook's JSON output, {} or empty.",
    },
    {
      cause: "no-text",
      text: 'MCP tool "check" on server "plugin:demo:guard" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.',
    },
    { cause: "timeout", text: "Hook cancelled" },
  ] as const) {
    test(`D-RG14-03: words the cause ${cause} without the server's text`, () => {
      // arrange
      const server = "plugin:demo:guard";
      const tool = "check";

      // act
      const line = mcpFailureText(cause, server, tool);

      // assert
      assert.strictEqual(line, text);
    });
  }
});

describe("mcpStrictText", () => {
  for (const { cause, detail } of [
    { cause: "tool-error", detail: `The MCP tool returned an error.${DETAILS}` },
    { cause: "not-connected", detail: "MCP server 'plugin:demo:guard' not connected" },
    { cause: "call-failed", detail: `The call to the MCP server failed.${DETAILS}` },
    {
      cause: "invalid-json",
      detail: `The MCP tool's answer looks like JSON, but is not a valid hook output.${DETAILS}`,
    },
    {
      cause: "no-output",
      detail: `The MCP tool's answer is not a hook's JSON output, {} or empty.${DETAILS}`,
    },
    { cause: "no-text", detail: `The call to the MCP server failed.${DETAILS}` },
    { cause: "timeout", detail: "" },
  ] as const) {
    test(`D-RG14-05: words the block of a strict hook for the cause ${cause}`, () => {
      // arrange
      const server = "plugin:demo:guard";

      // act
      const strict = mcpStrictText(cause, server);

      // assert
      assert.deepStrictEqual(strict, { tail: TAIL, detail });
    });
  }
});

describe("mcpCutAnswerRefusal", () => {
  test("D-RG14-05: refuses the guarded call with the cause", () => {
    // act
    const refusal = mcpCutAnswerRefusal("the answer had no text");

    // assert
    assert.strictEqual(
      refusal,
      "a PreToolUse mcp_tool hook could not run (the answer had no text); refusing rather than skipping that gate",
    );
  });
});
