import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { registerSecretResults } from "../../extensions/pi-claude-marketplace/edge/secret-results.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { SecretValues } from "../../extensions/pi-claude-marketplace/orchestrators/secret-values.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolResultEvent,
  ToolResultEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const TOKEN = "dummy-value-7";
const CWD = "/work/project";

type ToolResultListener = (
  event: ToolResultEvent,
  ctx: ExtensionContext,
) => Promise<ToolResultEventResult | undefined> | undefined;

/** The secrets of the trusted project at `CWD`, and none of any other place. */
const secrets: SecretValues = {
  known: (cwd, projectTrusted) =>
    Promise.resolve(new Set(cwd === CWD && projectTrusted ? [TOKEN] : [])),
};

/** Registers the handler with `known` on a strict Pi mock and gives its listener. */
function register(known: SecretValues = secrets): {
  readonly pi: ExtensionAPI;
  readonly listener: ToolResultListener;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const listener = It.willCapture<ToolResultListener>("tool result");
  when(() => {
    pi.on("tool_result", listener);
  })
    .thenReturn()
    .times(1);
  registerSecretResults(pi, known);
  assert.ok(listener.value !== undefined, "the handler registered no tool result listener");
  return { pi, listener: listener.value };
}

/** The context of a trusted project, whose folder and trust the handler reads once. */
function trustedContext(): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn(CWD)
    .times(1);
  when(() => ctx.isProjectTrusted())
    .thenReturn(true)
    .times(1);
  return ctx;
}

/** The result of `toolName` whose one text is `text`. */
function resultOf(
  toolName: string,
  text: string,
  members: Partial<Pick<ToolResultEvent, "details" | "structuredContent">> = {},
): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: "call-1",
    toolName,
    input: {},
    content: [{ type: "text", text }],
    isError: false,
    details: undefined,
    ...members,
  };
}

for (const toolName of ["mcp", "mcp__x", "mcp__x__y"]) {
  test(`D-PO5-06: replaces a secret in all members of a result of ${toolName}`, async () => {
    // arrange
    const { pi, listener } = register();
    const ctx = trustedContext();
    const event = resultOf(toolName, `got ${TOKEN}`, {
      details: { raw: [TOKEN] },
      structuredContent: { answer: TOKEN },
    });

    // act
    const replaced = await listener(event, ctx);

    // assert
    assert.deepStrictEqual(replaced, {
      content: [{ type: "text", text: "got [secret]" }],
      details: { raw: ["[secret]"] },
      structuredContent: { answer: "[secret]" },
    });
    verify(pi);
    verify(ctx);
  });
}

test("D-PO5-06: gives no structured content for a result without one", async () => {
  // arrange
  const { listener } = register();

  // act
  const replaced = await listener(resultOf("mcp__x__y", TOKEN), trustedContext());

  // assert
  assert.deepStrictEqual(replaced, {
    content: [{ type: "text", text: "[secret]" }],
    details: undefined,
  });
});

for (const { member, event, expected } of [
  {
    member: "details",
    event: resultOf("mcp", "plain", {
      details: { raw: TOKEN },
      structuredContent: { answer: "plain" },
    }),
    expected: { details: { raw: "[secret]" }, structuredContent: { answer: "plain" } },
  },
  {
    member: "structured content",
    event: resultOf("mcp", "plain", {
      details: { raw: "plain" },
      structuredContent: { answer: TOKEN },
    }),
    expected: { details: { raw: "plain" }, structuredContent: { answer: "[secret]" } },
  },
]) {
  test(`D-PO5-06: gives all members of a result that holds a secret in its ${member} only`, async () => {
    // arrange
    const { listener } = register();

    // act
    const replaced = await listener(event, trustedContext());

    // assert
    assert.deepStrictEqual(replaced, { content: [{ type: "text", text: "plain" }], ...expected });
  });
}

test("D-PO5-06: gives nothing for a result that holds no secret", async () => {
  // arrange
  const { listener } = register();
  const event = resultOf("mcp__x__y", "plain", { details: {}, structuredContent: ["plain"] });

  // act
  const replaced = await listener(event, trustedContext());

  // assert
  assert.strictEqual(replaced, undefined);
});

test("D-PO5-06: leaves the result of the bash tool as it is and reads no secret for it", async () => {
  // arrange
  const known = mock<SecretValues>({ exactParams: true, name: "secret values" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { listener } = register(known);

  // act
  const replaced = await listener(resultOf("bash", TOKEN), ctx);

  // assert
  assert.strictEqual(replaced, undefined);
  verify(known);
  verify(ctx);
});

for (const { title, failure, kind } of [
  { title: "an error", failure: new TypeError(TOKEN), kind: "TypeError" },
  { title: "a value that is no error", failure: TOKEN, kind: "string" },
]) {
  test(`NFR-2 / D-PO1-09: does not throw when the read of the secrets fails with ${title}`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { listener } = register({
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a row covers a rejection that is no error.
      known: () => Promise.reject(failure),
    });

    // act
    const replaced = await listener(resultOf("mcp", TOKEN), trustedContext());

    // assert
    assert.strictEqual(replaced, undefined);
    assert.deepStrictEqual(logged, [`[mcp] secrets in a tool result were not replaced: ${kind}`]);
  });
}
