import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { registerSecretResults } from "../../extensions/pi-claude-marketplace/edge/secret-results.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import {
  adapterCommand,
  adapterProxyTool,
  builtinMcpTool,
  forkAdapterCommand,
  toolInfo,
} from "../platform/pi-inventory-seed.ts";

import type { SecretValues } from "../../extensions/pi-claude-marketplace/orchestrators/secret-values.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  SessionStartEvent,
  ToolResultEvent,
  ToolResultEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const TOKEN = "dummy-value-7";
const CWD = "/work/project";

/** What takes the place of a result that could not be checked. */
const HIDDEN = {
  content: [
    {
      type: "text",
      text: "This result is hidden, because the check that keeps saved secrets out of it failed.",
    },
  ],
  details: {},
};

type ToolResultListener = (
  event: ToolResultEvent,
  ctx: ExtensionContext,
) => Promise<ToolResultEventResult | undefined> | undefined;

type SessionStartListener = (
  event: SessionStartEvent,
  ctx: ExtensionContext,
) => Promise<void> | undefined;

type PiTool = ReturnType<ExtensionAPI["getAllTools"]>[number];
type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

/** What Pi lists, each list read once. A list that is left out may not be read. */
interface PiLists {
  readonly tools?: readonly PiTool[];
  readonly commands?: readonly PiCommand[];
}

/** The secrets of the trusted project at `CWD`, and none of any other place. */
const secrets: SecretValues = {
  known: (cwd, projectTrusted) =>
    Promise.resolve({
      kind: "known",
      secrets: new Set(cwd === CWD && projectTrusted ? [TOKEN] : []),
    }),
};

/** Registers the handlers with `known` on a strict Pi mock and gives their listeners. */
function register(
  known: SecretValues = secrets,
  { tools, commands }: PiLists = {},
): {
  readonly pi: ExtensionAPI;
  readonly sessionStart: SessionStartListener;
  readonly listener: ToolResultListener;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const sessionStart = It.willCapture<SessionStartListener>("session start");
  when(() => {
    pi.on("session_start", sessionStart);
  })
    .thenReturn()
    .times(1);
  const listener = It.willCapture<ToolResultListener>("tool result");
  when(() => {
    pi.on("tool_result", listener);
  })
    .thenReturn()
    .times(1);
  if (tools !== undefined) {
    when(() => pi.getAllTools())
      .thenReturn([...tools])
      .times(1);
  }

  if (commands !== undefined) {
    when(() => pi.getCommands())
      .thenReturn([...commands])
      .times(1);
  }

  registerSecretResults(pi, known);
  assert.ok(sessionStart.value !== undefined, "no session start listener was registered");
  assert.ok(listener.value !== undefined, "no tool result listener was registered");
  return { pi, sessionStart: sessionStart.value, listener: listener.value };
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
  test(`D-PO5-06: replaces a secret in all members of a result of ${toolName} and reads no list of Pi`, async () => {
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

for (const { title, lists } of [
  {
    title: "a tool whose source is pi-mcp-adapter",
    lists: { tools: [{ ...adapterProxyTool(), name: "srv_echo" }], commands: [] },
  },
  {
    title: "a tool from the path of the adapter's command",
    lists: {
      tools: [{ ...toolInfo("srv_echo"), sourceInfo: forkAdapterCommand().sourceInfo }],
      commands: [forkAdapterCommand()],
    },
  },
  {
    title: "a tool of Pi's built-in MCP",
    lists: { tools: [toolInfo("read"), { ...builtinMcpTool(), name: "srv_echo" }] },
  },
]) {
  test(`D-PO5-06 / D-RG17-06: replaces a secret in the result of ${title} whose name has no mcp__`, async () => {
    // arrange
    const { pi, listener } = register(secrets, lists);

    // act
    const replaced = await listener(resultOf("srv_echo", TOKEN), trustedContext());

    // assert
    assert.deepStrictEqual(replaced, {
      content: [{ type: "text", text: "[secret]" }],
      details: undefined,
    });
    verify(pi);
  });
}

for (const { title, toolName, lists } of [
  {
    title: "the bash tool",
    toolName: "bash",
    lists: { tools: [toolInfo("bash")], commands: [adapterCommand()] },
  },
  { title: "a tool that Pi does not list", toolName: "gone", lists: { tools: [toolInfo("bash")] } },
]) {
  test(`D-PO5-06: leaves the result of ${title} as it is and reads no secret for it`, async () => {
    // arrange
    const known = mock<SecretValues>({ exactParams: true, name: "secret values" });
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const { pi, listener } = register(known, lists);

    // act
    const replaced = await listener(resultOf(toolName, TOKEN), ctx);

    // assert
    assert.strictEqual(replaced, undefined);
    verify(pi);
    verify(known);
    verify(ctx);
  });
}

test("D-PO5-06: reads the secrets once at the start of a session", async () => {
  // arrange
  const known = mock<SecretValues>({ exactParams: true, name: "secret values" });
  when(() => known.known(CWD, true))
    .thenResolve({ kind: "known", secrets: new Set() })
    .times(1);
  const { sessionStart } = register(known);

  // act
  await sessionStart({ type: "session_start", reason: "startup" }, trustedContext());

  // assert
  verify(known);
});

for (const { title, failure, kind } of [
  { title: "an error", failure: new TypeError(TOKEN), kind: "TypeError" },
  { title: "a value that is no error", failure: TOKEN, kind: "string" },
]) {
  test(`NFR-2 / D-PO5-06: hides a result when the read of the secrets fails with ${title}, and logs no text of it`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { sessionStart, listener } = register({
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a row covers a rejection that is no error.
      known: () => Promise.reject(failure),
    });

    // act
    await sessionStart({ type: "session_start", reason: "startup" }, trustedContext());
    const replaced = await listener(resultOf("mcp", TOKEN), trustedContext());

    // assert
    assert.deepStrictEqual(replaced, HIDDEN);
    assert.deepStrictEqual(logged, [
      `[mcp] the secrets of a session's start were not read: ${kind}`,
      `[mcp] secrets in a tool result were not replaced: ${kind}`,
    ]);
  });
}

/** A result whose content cannot be read. */
function brokenResult(): ToolResultEvent {
  return Object.defineProperty(resultOf("mcp", TOKEN), "content", {
    get: () => {
      throw new RangeError(TOKEN);
    },
  });
}

const NO_SECRETS: SecretValues = {
  known: () => Promise.resolve({ kind: "known", secrets: new Set<string>() }),
};

test("D-PO5-06: hides each result while the secrets file cannot be read, and says why", async () => {
  // arrange
  const { listener } = register({ known: () => Promise.resolve({ kind: "unreadable" }) });
  const event = resultOf("mcp", "plain", { details: { raw: "plain" } });

  // act
  const replaced = await listener(event, trustedContext());

  // assert
  const text =
    "This result is hidden, because it can hold a saved secret and the " +
    "claude-plugins.secrets.json of the user scope cannot be read. When the file is correct " +
    "again, results are shown.";
  assert.deepStrictEqual(replaced, { content: [{ type: "text", text }], details: {} });
});

for (const { title, known, expected } of [
  { title: "hides a result", known: secrets, expected: HIDDEN },
  {
    title: "leaves a result as it is for a user without a secret",
    known: NO_SECRETS,
    expected: undefined,
  },
]) {
  test(`NFR-2 / D-PO5-06: ${title} when the replacement fails`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { listener } = register(known);

    // act
    const replaced = await listener(brokenResult(), trustedContext());

    // assert
    assert.deepStrictEqual(replaced, expected);
    assert.deepStrictEqual(logged, [
      "[mcp] secrets in a tool result were not replaced: RangeError",
    ]);
  });
}

test("NFR-2 / D-PO5-06: replaces a secret in the result of a tool whose source cannot be read", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const { pi, listener } = register();
  when(() => pi.getAllTools())
    .thenThrow(new TypeError(TOKEN))
    .times(1);

  // act
  const replaced = await listener(resultOf("srv_echo", TOKEN), trustedContext());

  // assert
  assert.deepStrictEqual(replaced, {
    content: [{ type: "text", text: "[secret]" }],
    details: undefined,
  });
  assert.deepStrictEqual(logged, ["[mcp] the source of a tool was not read: TypeError"]);
  verify(pi);
});
