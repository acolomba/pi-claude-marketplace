import assert from "node:assert/strict";
import { AsyncResource } from "node:async_hooks";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { createEventBus } from "@earendil-works/pi-coding-agent";

import { onMcpToolReached } from "../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import { callMcpTool } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";

import { captureDebugLog } from "./debug-log-capture.ts";

import type {
  McpReachedCall,
  McpUncheckedCall,
} from "../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import type { PiEventBus } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CHANNEL = "pi-mcp-adapter:tool-approval-request";
const TOOL_CALL_CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";

type Claim = (handler: () => unknown) => boolean;

function approvalRequest(): Readonly<Record<string, unknown>> {
  return {
    requestId: "request-1",
    serverName: "plugin_demo_srv_",
    originalToolName: "get-it",
    prefixedToolName: "mcp__plugin_demo_srv__get-it",
    args: { text: "hello" },
    origin: "proxy",
    supportsDenyReason: true,
  };
}

// The adapter's side of one request: the first claim made during the emit answers after
// it, and a request that nobody claims gives "unclaimed".
function askForApproval(
  bus: PiEventBus,
  request: Readonly<Record<string, unknown>> = approvalRequest(),
): Promise<unknown> {
  let isEmitting = true;
  let answer: (() => unknown) | undefined;
  bus.emit(CHANNEL, {
    ...request,
    claim: (handler: () => unknown) => {
      if (!isEmitting || answer !== undefined) {
        return false;
      }

      answer = handler;
      return true;
    },
  });
  isEmitting = false;
  return Promise.resolve().then(answer ?? ((): unknown => "unclaimed"));
}

for (const { origin, isToolCall } of [
  { origin: "direct", isToolCall: true },
  { origin: "proxy", isToolCall: true },
  { origin: "resource", isToolCall: true },
  { origin: "script", isToolCall: false },
  { origin: "iframe", isToolCall: false },
]) {
  test(`gives the check the server, the tool, and the arguments of a call from "${origin}" (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const calls: McpReachedCall[] = [];
    onMcpToolReached(bus, (call) => {
      calls.push(call);
      return undefined;
    });

    // act
    const decision = await askForApproval(bus, { ...approvalRequest(), origin });

    // assert
    assert.strictEqual(decision, "unclaimed");
    assert.deepStrictEqual(calls, [
      {
        requestId: "request-1",
        server: "plugin_demo_srv_",
        tool: "get-it",
        shownName: "mcp__plugin_demo_srv__get-it",
        args: { text: "hello" },
        origin,
        isToolCall,
      },
    ]);
  });
}

test("gives the check a call whose request shows no name of the tool (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  const calls: McpReachedCall[] = [];
  onMcpToolReached(bus, (call) => {
    calls.push(call);
    return undefined;
  });
  const { prefixedToolName: _, ...request } = approvalRequest();

  // act
  await askForApproval(bus, request);

  // assert
  assert.deepStrictEqual(calls, [
    {
      requestId: "request-1",
      server: "plugin_demo_srv_",
      tool: "get-it",
      args: { text: "hello" },
      origin: "proxy",
      isToolCall: true,
    },
  ]);
});

for (const { title, refusal, expected } of [
  { title: "lets a call go on", refusal: undefined, expected: "abstain" },
  {
    title: "refuses a call with its reason",
    refusal: { reason: "not here" },
    expected: { decision: "deny", reason: "not here" },
  },
  { title: "refuses a call without a reason", refusal: {}, expected: "deny" },
]) {
  test(`answers the adapter for a check that ${title} (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    onMcpToolReached(bus, () => () => Promise.resolve(refusal));

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.deepStrictEqual(decision, expected);
  });
}

for (const origin of ["script", "iframe"]) {
  test(`refuses a call from "${origin}" with no reason (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    onMcpToolReached(bus, () => () => Promise.resolve({ reason: "not here" }));

    // act
    const decision = await askForApproval(bus, { ...approvalRequest(), origin });

    // assert
    assert.strictEqual(decision, "deny");
  });
}

for (const { title, checkFor } of [
  {
    title: "cannot start",
    checkFor: () => {
      throw new Error("no context");
    },
  },
  { title: "fails", checkFor: () => () => Promise.reject(new Error("no context")) },
]) {
  test(`refuses a call whose check ${title} (D-PO5-04)`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const bus = createEventBus();
    onMcpToolReached(bus, checkFor);

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.deepStrictEqual(decision, {
      decision: "deny",
      reason: "The hooks for this call could not be checked.",
    });
    assert.deepStrictEqual(logged, ["[mcp] mcp-approval: a check failed: no context"]);
  });
}

for (const { title, refusal, expected } of [
  {
    title: "asks the next extension about a call that the check lets go on",
    refusal: undefined,
    expected: "allow_once",
  },
  {
    title: "does not ask the next extension about a call that the check refuses",
    refusal: {},
    expected: "deny",
  },
]) {
  test(`${title} (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const claims: boolean[] = [];
    onMcpToolReached(bus, () => () => Promise.resolve(refusal));
    for (const decision of ["allow_once", "deny"]) {
      bus.on(CHANNEL, (request) => {
        claims.push((request as { readonly claim: Claim }).claim(() => decision));
      });
    }

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.strictEqual(decision, expected);
    assert.deepStrictEqual(claims, [true, false]);
  });
}

test("takes no claim once the check has started (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  let claimLate: Claim | undefined;
  let isTaken: boolean | undefined;
  onMcpToolReached(bus, () => () => {
    isTaken = claimLate?.(() => "deny");
    return Promise.resolve(undefined);
  });
  bus.on(CHANNEL, (request) => {
    claimLate = (handler) => (request as { readonly claim: Claim }).claim(handler);
  });

  // act
  const decision = await askForApproval(bus);

  // assert
  assert.deepStrictEqual([decision, isTaken], ["abstain", false]);
});

for (const { title, defer } of [
  { title: "in a microtask", defer: queueMicrotask },
  {
    title: "in a tick",
    defer: (claim: () => void) => {
      process.nextTick(claim);
    },
  },
]) {
  for (const isLoadedFirst of [false, true]) {
    const order = isLoadedFirst ? "first" : "later";
    test(`counts no permission that an extension loaded ${order} claims ${title} after the request (D-PO5-04)`, async () => {
      // arrange
      const bus = createEventBus();
      const claimLate = (request: unknown): void => {
        defer(() => {
          (request as { readonly claim: Claim }).claim(() => "allow_once");
        });
      };

      if (isLoadedFirst) {
        bus.on(CHANNEL, claimLate);
      }

      onMcpToolReached(bus, () => () => Promise.resolve(undefined));
      if (!isLoadedFirst) {
        bus.on(CHANNEL, claimLate);
      }

      // act
      // A tick comes before the microtasks only when no microtask sends the request.
      const decision = await new Promise((resolve) => {
        setTimeout(() => {
          resolve(askForApproval(bus));
        }, 0);
      });

      // assert
      assert.strictEqual(decision, "abstain");
    });
  }
}

for (const { answer, expected } of [
  { answer: "deny", expected: "deny" },
  {
    answer: { decision: "deny", reason: "not here" },
    expected: { decision: "deny", reason: "not here" },
  },
  { answer: "allow_once", expected: "abstain" },
  { answer: "allow_for_session", expected: "abstain" },
]) {
  test(`answers ${JSON.stringify(expected)} for ${JSON.stringify(answer)} of an extension whose listener has a context of its own (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    onMcpToolReached(bus, () => () => Promise.resolve(undefined));
    bus.on(
      CHANNEL,
      AsyncResource.bind((request: unknown) => {
        (request as { readonly claim: Claim }).claim(() => answer);
      }),
    );

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.deepStrictEqual(decision, expected);
  });
}

test("keeps the denial of an extension that sends a request itself before it claims (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  let isInner = false;
  onMcpToolReached(bus, () => () => Promise.resolve(undefined));
  bus.on(CHANNEL, (request) => {
    if (isInner) {
      return;
    }

    isInner = true;
    void askForApproval(bus, { ...approvalRequest(), requestId: "request-2" });
    isInner = false;
    (request as { readonly claim: Claim }).claim(() => "deny");
  });

  // act
  const decision = await askForApproval(bus);

  // assert
  assert.strictEqual(decision, "deny");
});

test("asks every check of a call, one after the other (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  const asked: string[] = [];
  for (const [name, refusal] of [
    ["first", undefined],
    ["second", undefined],
    ["third", { reason: "not here" }],
  ] as const) {
    onMcpToolReached(bus, () => () => {
      asked.push(name);
      return Promise.resolve(refusal);
    });
  }

  // act
  const decision = await askForApproval(bus);

  // assert
  assert.deepStrictEqual(
    [decision, asked],
    [{ decision: "deny", reason: "not here" }, ["first", "second", "third"]],
  );
});

for (const { title, isAborted, expected } of [
  { title: "does not ask the next extension once the user stopped", isAborted: true, expected: [] },
  {
    title: "asks the next extension while the user did not stop",
    isAborted: false,
    expected: ["next"],
  },
]) {
  test(`${title} the call (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const stop = new AbortController();
    const asked: string[] = [];
    onMcpToolReached(bus, () => () => {
      if (isAborted) {
        stop.abort();
      }

      return Promise.resolve(undefined);
    });
    bus.on(CHANNEL, (request) => {
      (request as { readonly claim: Claim }).claim(() => {
        asked.push("next");
        return "deny";
      });
    });

    // act
    const decision = await askForApproval(bus, { ...approvalRequest(), signal: stop.signal });

    // assert
    assert.deepStrictEqual([decision, asked], ["deny", expected]);
  });
}

for (const { title, hold } of [
  { title: "froze it", hold: (request: object) => Object.freeze(request) },
  {
    title: "keeps its claim",
    hold: (request: object) => {
      const { claim } = request as { readonly claim: Claim };
      Object.defineProperty(request, "claim", { get: () => claim, set: () => undefined });
    },
  },
]) {
  test(`leaves a request to the next extension when another one ${title} (D-PO5-04)`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const bus = createEventBus();
    bus.on(CHANNEL, (request) => {
      hold(request as object);
    });
    onMcpToolReached(bus, () => () => Promise.resolve(undefined));
    bus.on(CHANNEL, (request) => {
      (request as { readonly claim: Claim }).claim(() => "deny");
    });

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.strictEqual(decision, "deny");
    assert.deepStrictEqual(logged, [
      "[mcp] mcp-approval: no hook judges a call to plugin_demo_srv_, because another extension answers its request or locked it",
    ]);
  });
}

test("leaves a call to the extension that claimed it first (D-PO5-04)", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createEventBus();
  bus.on(CHANNEL, (request) => {
    (request as { readonly claim: Claim }).claim(() => "allow_once");
  });
  onMcpToolReached(bus, () => () => Promise.resolve({ reason: "not here" }));

  // act
  const decision = await askForApproval(bus);

  // assert
  assert.strictEqual(decision, "allow_once");
  assert.deepStrictEqual(logged, [
    "[mcp] mcp-approval: no hook judges a call to plugin_demo_srv_, because another extension answers its request or locked it",
  ]);
});

test("checks no call of this extension itself (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  onMcpToolReached(bus, () => () => Promise.resolve({ reason: "not here" }));
  bus.on(TOOL_CALL_CHANNEL, (request) => {
    (request as { result?: unknown }).result = Promise.resolve()
      .then(() => askForApproval(bus, { ...approvalRequest(), origin: "script" }))
      .then((decision) => ({
        ok: true,
        result: { content: [{ type: "text", text: decision }] },
      }));
  });

  // act
  const outcome = await callMcpTool(bus, { server: "plugin_demo_srv_", tool: "get-it", args: {} });

  // assert
  assert.deepStrictEqual(outcome, {
    kind: "result",
    content: [{ type: "text", text: "unclaimed" }],
  });
});

test("checks a call that an extension makes after a call of this extension that started it (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  let later: Promise<unknown> | undefined;
  onMcpToolReached(bus, () => () => Promise.resolve({}));
  bus.on(TOOL_CALL_CHANNEL, (request) => {
    later = setImmediate().then(() =>
      askForApproval(bus, { ...approvalRequest(), origin: "script" }),
    );
    (request as { result?: unknown }).result = Promise.resolve({
      ok: true,
      result: { content: [] },
    });
  });

  // act
  await callMcpTool(bus, { server: "plugin_demo_srv_", tool: "open", args: {} });
  const decision = await later;

  // assert
  assert.strictEqual(decision, "deny");
});

for (const { title, request } of [
  { title: "nothing", request: undefined },
  {
    title: "no server",
    request: { ...approvalRequest(), serverName: undefined, claim: () => true },
  },
  { title: "no claim", request: approvalRequest() },
]) {
  test(`checks nothing for a request that holds ${title}, and logs it (D-PO5-04)`, (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const bus = createEventBus();
    const calls: McpReachedCall[] = [];
    onMcpToolReached(bus, (call) => {
      calls.push(call);
      return undefined;
    });

    // act
    bus.emit(CHANNEL, request);

    // assert
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(logged, [
      "[mcp] mcp-approval: a request of an unknown shape is not checked",
    ]);
  });
}

for (const { title, request, unchecked } of [
  {
    title: "another extension answered the request of a call with a check",
    request: approvalRequest(),
    unchecked: [{ cause: "answered", server: "plugin_demo_srv_" }],
  },
  {
    title: "a request has no tool",
    request: { ...approvalRequest(), originalToolName: undefined },
    unchecked: [{ cause: "unreadable", server: "plugin_demo_srv_" }],
  },
  {
    title: "a request has no readable server and no origin",
    request: { ...approvalRequest(), serverName: 1, origin: undefined },
    unchecked: [{ cause: "unreadable", server: undefined }],
  },
] satisfies readonly {
  readonly title: string;
  readonly request: Readonly<Record<string, unknown>>;
  readonly unchecked: readonly McpUncheckedCall[];
}[]) {
  test(`reports a call when ${title} (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const reported: McpUncheckedCall[] = [];
    bus.on(CHANNEL, (asked) => {
      (asked as { readonly claim: Claim }).claim(() => "abstain");
    });
    onMcpToolReached(
      bus,
      () => () => Promise.resolve({}),
      (call) => {
        reported.push(call);
      },
    );

    // act
    const decision = await askForApproval(bus, request);

    // assert
    assert.strictEqual(decision, "abstain");
    assert.deepStrictEqual(reported, unchecked);
  });
}

for (const request of [undefined, null, "request"]) {
  test(`reports the request ${String(request)} as unreadable (D-PO5-04)`, () => {
    // arrange
    const bus = createEventBus();
    const reported: McpUncheckedCall[] = [];
    onMcpToolReached(
      bus,
      () => undefined,
      (call) => {
        reported.push(call);
      },
    );

    // act
    bus.emit(CHANNEL, request);

    // assert
    assert.deepStrictEqual(reported, [{ cause: "unreadable", server: undefined }]);
  });
}

for (const { title, isClaimed, checkFor } of [
  { title: "a claimed request without a check", isClaimed: true, checkFor: () => undefined },
  {
    title: "a request that its check answers",
    isClaimed: false,
    checkFor: () => () => Promise.resolve(undefined),
  },
]) {
  test(`reports nothing for ${title} (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const reported: McpUncheckedCall[] = [];
    bus.on(CHANNEL, (request) => {
      if (isClaimed) {
        (request as { readonly claim: Claim }).claim(() => "abstain");
      }
    });
    onMcpToolReached(bus, checkFor, (call) => {
      reported.push(call);
    });

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.strictEqual(decision, "abstain");
    assert.deepStrictEqual(reported, []);
  });
}

test("reports no unreadable request of a call of this extension (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  const reported: McpUncheckedCall[] = [];
  onMcpToolReached(
    bus,
    () => undefined,
    (call) => {
      reported.push(call);
    },
  );
  bus.on(TOOL_CALL_CHANNEL, (request) => {
    bus.emit(CHANNEL, { origin: "script" });
    (request as { result?: unknown }).result = Promise.resolve({
      ok: true,
      result: { content: [] },
    });
  });

  // act
  await callMcpTool(bus, { server: "plugin_demo_srv_", tool: "get-it", args: {} });

  // assert
  assert.deepStrictEqual(reported, []);
});
