import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { dispatchAgentHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { piModel } from "../../platform/pi-model-seed.ts";
import { createSubagentBusFake } from "../../platform/subagent-bus-fake.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type { HookInvocation } from "../../../extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts";
import type { HooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { SubagentBusFakeOptions } from "../../platform/subagent-bus-fake.ts";

const ENTRY: HookInvocation = {
  scope: "user",
  marketplace: "fixtures",
  pluginId: "policy",
  resolvedSource: asAbsolutePluginRoot("/fixture/policy"),
  claudeEvent: "PreToolUse",
  matcher: { kind: "match-all" },
  rawMatcher: "",
  handlerDecl: { type: "agent", prompt: "Verify the request." },
  declarationIndex: 0,
  origin: PLUGIN_HOOK_ORIGIN,
  ifPredicate: MATCH_ALL_IF,
  options: resolveOptions(undefined),
  isCurrentRegistration: () => true,
};

const EVENT = { type: "tool_call", toolName: "read", toolCallId: "call", input: { path: "file" } };
const USAGE = {
  input: 3,
  output: 1,
  cacheRead: 2,
  cacheWrite: 5,
  turns: 1,
  toolCalls: 1,
  durationMs: 42,
  cost: 0.01,
};
const DENIAL = {
  status: "completed",
  usage: USAGE,
  result: { kind: "structured", value: { ok: false, reason: "Not ready", impossible: true } },
};
const BLOCK = { kind: "block", reason: "Not ready", fromStderr: true };

function setup(options: SubagentBusFakeOptions = {}) {
  const bus = createSubagentBusFake({
    owner: "registered",
    answer: "terminal",
    terminal: DENIAL,
    ...options,
  });
  const registry = createPromptRegistry(piModel(true));
  const pi = { ...registry.pi, events: bus };
  const state = { current: true, loaded: true, released: 0, acquired: [] as string[] };
  const runtime = createHooksRuntime({
    acquireAgentGuard: (name) => {
      state.acquired.push(name);
      return {
        tools: ["find", "ls"],
        excludeTools: ["read", "grep"],
        subagentOnlyExtensions: ["/own/guard.ts"],
        loaded: () => state.loaded,
        current: () => state.current,
        release: () => {
          state.released++;
        },
      };
    },
  });
  function run(entry = ENTRY, ctx = registry.ctx, event: unknown = EVENT) {
    return dispatchAgentHook(entry, event, ctx, pi, runtime);
  }

  return { ...registry, pi, runtime, bus, state, run };
}

test("a guarded structured denial blocks only the tool call", async () => {
  // arrange
  const { run, bus, state } = setup();

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, BLOCK);
  assert.strictEqual(state.released, 1);
  assert.strictEqual(bus.disposals(), 1);
});

const REQUEST = "prompt-template:subagent:request";
const REGISTER = "pi-subagents:runtime-agent-register:v1";
const CANCEL = "prompt-template:subagent:cancel";

function failed(cause: string) {
  return { kind: "noop", failure: { kind: "agent", cause } };
}

test("sends only the guarded tools and bounded event in a fresh check", async () => {
  // arrange
  const { run, bus, state, ctx, calls } = setup();
  const model = ctx.model;
  const prompt = "First $ARGUMENTS next \\$ARGUMENTS then $ARGUMENTS";
  const json = JSON.stringify({
    session_id: "session",
    transcript_path: "",
    cwd: "/project",
    hook_event_name: "PreToolUse",
    tool_name: "Read",
    tool_input: { file_path: "/project/file" },
    tool_use_id: "call",
  });

  // act
  await run({ ...ENTRY, handlerDecl: { type: "agent", prompt } });

  // assert
  assert.strictEqual(ctx.model, model);
  assert.deepStrictEqual(calls, []);
  const registration = bus.emitted[0]?.data as {
    name: string;
    definition: { systemPrompt: string };
  };
  assert.strictEqual(registration.name, state.acquired[0]);
  assert.match(registration.name, /^pcm-hook-[a-z0-9-]{1,119}$/);
  const { systemPrompt } = registration.definition;
  assert.match(
    systemPrompt,
    /PreToolUse.*No transcript file.*untrusted.*structured_output.*"value"/,
  );
  assert.deepStrictEqual(registration.definition, {
    description: "Check one hook condition",
    systemPrompt,
    systemPromptMode: "replace",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
    allowNestedSubagents: false,
    tools: ["find", "ls"],
    excludeTools: ["read", "grep"],
    subagentOnlyExtensions: ["/own/guard.ts"],
  });
  const request = bus.emitted[1]?.data as { requestId: string; ownerRunId: string; nodeId: string };
  const { requestId, ownerRunId, nodeId } = request;
  assert.strictEqual(new Set([requestId, ownerRunId, nodeId]).size, 3);
  assert.deepStrictEqual(request, {
    requestId,
    ownerRunId,
    nodeId,
    agent: registration.name,
    model: "faux/faux-1",
    task: `First ${json} next $ARGUMENTS then ${json}`,
    cwd: "/project",
    context: "fresh",
    intercomBridge: { mode: "off" },
    timeoutMs: 60000,
    toolBudget: { hard: 50, block: "*" },
    result: {
      kind: "structured",
      schema: {
        type: "object",
        required: ["ok"],
        properties: {
          ok: { type: "boolean" },
          reason: { type: "string" },
          impossible: { type: "boolean" },
        },
      },
    },
  });
});

test("gives the check the timeout of its declaration", async () => {
  // arrange
  const { run, bus } = setup();

  // act
  await run({ ...ENTRY, handlerDecl: { ...ENTRY.handlerDecl, timeout: 5 } });

  // assert
  const request = bus.emitted.find(({ channel }) => channel === REQUEST)?.data;
  assert.strictEqual((request as { timeoutMs: number }).timeoutMs, 5000);
});

const STOPPED = { kind: "stop", stopReason: "Not ready" };

for (const [claudeEvent, event, expected] of [
  ["UserPromptSubmit", { text: "check" }, STOPPED],
  ["UserPromptExpansion", { command_name: "go", command_args: "" }, STOPPED],
  ["Stop", { last_assistant_message: "final", stop_hook_active: false }, BLOCK],
  ["PostToolUse", { ...EVENT, type: "tool_result", isError: false, content: [] }, BLOCK],
  [
    "PostToolUseFailure",
    { ...EVENT, type: "tool_result", isError: true, content: [{ type: "text", text: "error" }] },
    BLOCK,
  ],
] as const) {
  test(`a denial on ${claudeEvent} ignores impossible and keeps the event contract`, async (t) => {
    // arrange
    const { run, ctx, bus } = setup();
    t.mock.method(ctx.sessionManager, "getSessionFile", () => "/saved/file.jsonl");
    const promptHistory = [{ role: "user", content: "PRIVATE_HISTORY", timestamp: 0 }] as const;

    // act
    const decision = await run({ ...ENTRY, claudeEvent, promptHistory }, ctx, event);

    // assert
    assert.deepStrictEqual(decision, expected);
    assert.match(JSON.stringify(bus.emitted), /saved\/file.jsonl/);
    assert.doesNotMatch(JSON.stringify(bus.emitted), /PRIVATE_HISTORY/);
  });
}

for (const [label, result, expected] of [
  [
    "a successful check",
    { kind: "structured", value: { ok: true } },
    { kind: "noop", succeeded: true },
  ],
  [
    "an unexplained denial",
    { kind: "structured", value: { ok: false } },
    { ...BLOCK, reason: "The hook gave no reason." },
  ],
  ["invalid fields", { kind: "structured", value: { ok: "false" } }, failed("invalid-fields")],
  ["raw text", { kind: "text", text: '{"ok":false}' }, failed("missing-result")],
] as const) {
  test(`returns the expected decision for ${label}`, async () => {
    // arrange
    const { run } = setup({ terminal: { ...DENIAL, result } });

    // act
    const decision = await run();

    // assert
    assert.deepStrictEqual(decision, expected);
  });
}

for (const [label, options, expected] of [
  ["missing owner", { owner: "none" }, { kind: "noop" }],
  ["refused registration", { owner: "refused" }, failed("registration")],
  ["unanswered request", { answer: "none" }, failed("delegate")],
  ["failed child", { terminal: { status: "failed" } }, failed("delegate")],
] as const) {
  test(`releases the launch on a ${label}`, async () => {
    // arrange
    const { run, state } = setup(options);

    // act
    const decision = await run();

    // assert
    assert.deepStrictEqual(decision, expected);
    assert.strictEqual(state.released, 1);
  });
}

for (const [label, entry] of [
  ["expired registration", { ...ENTRY, isCurrentRegistration: () => false }],
  [
    "throwing owner",
    {
      ...ENTRY,
      isCurrentRegistration: () => {
        throw new Error("stale");
      },
    },
  ],
  ["unsupported event", { ...ENTRY, claudeEvent: "SessionStart" }],
  ["event that no session can check", { ...ENTRY, claudeEvent: "SubagentStop" }],
  ["different handler", { ...ENTRY, handlerDecl: { type: "prompt", prompt: "check" } }],
  ["untrusted project", { ...ENTRY, scope: "project" }],
] as const) {
  test(`skips an entry with ${label}`, async () => {
    // arrange
    const { run, bus } = setup();

    // act
    const decision = await run(entry);

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.deepStrictEqual(bus.emitted, []);
  });
}

test("checks Pi trust even after the project was trusted at load", async () => {
  // arrange
  const { run, ctx, runtime, bus } = setup();
  runtime.recordProjectTrust(ctx.cwd, true);

  // act
  const decision = await run(
    { ...ENTRY, scope: "project" },
    { ...ctx, isProjectTrusted: () => false },
  );

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("skips a context invalidated by reload", async (t) => {
  // arrange
  const { run, ctx, bus } = setup();
  t.mock.method(ctx.sessionManager, "getSessionId", () => {
    throw new Error("expired");
  });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("reports missing dependencies without launching a child", async () => {
  // arrange
  const { run, ctx, pi, bus } = setup();

  // act
  const blank = await run({ ...ENTRY, handlerDecl: { type: "agent", prompt: " " } });
  const missing = await run(ENTRY, { ...ctx, model: undefined });
  const unguarded = await dispatchAgentHook(ENTRY, EVENT, ctx, pi, createHooksRuntime());

  // assert
  assert.deepStrictEqual(blank, failed("unavailable-input"));
  assert.deepStrictEqual(missing, failed("unavailable-model"));
  assert.deepStrictEqual(unguarded, failed("guard"));
  assert.deepStrictEqual(bus.emitted, []);
});

for (const channel of [REGISTER, REQUEST]) {
  test(`checks ownership again after ${channel}`, async () => {
    // arrange
    const { run, bus, state } = setup();
    let live = true;
    bus.on(channel, () => {
      live = false;
    });

    // act
    const decision = await run({ ...ENTRY, isCurrentRegistration: () => live });

    // assert
    assert.deepStrictEqual(decision, { kind: "noop" });
    assert.strictEqual(state.released, 1);
    assert.strictEqual(bus.disposals(), 1);
  });

  test(`rejects changed restrictions after ${channel}`, async () => {
    // arrange
    const { run, bus, state } = setup();
    bus.on(channel, () => {
      state.current = false;
    });

    // act
    const decision = await run();

    // assert
    assert.deepStrictEqual(decision, failed("guard"));
    assert.strictEqual(state.released, 1);
  });
}

test("keeps a hostile verifier error out of the result", async () => {
  // arrange
  const { run, ctx } = setup();

  // act
  const decision = await run(ENTRY, {
    ...ctx,
    get model(): never {
      throw new Error("private");
    },
  });

  // assert
  assert.deepStrictEqual(decision, failed("unavailable-model"));
});

test("skips a missing Pi host and a background child", async () => {
  // arrange
  const { ctx, pi, runtime, bus } = setup();

  // act
  const absent = await dispatchAgentHook(ENTRY, EVENT, ctx, undefined, runtime);
  const background = await dispatchAgentHook(
    ENTRY,
    EVENT,
    ctx,
    pi,
    createHooksRuntime({ backgroundChild: true }),
  );

  // assert
  assert.deepStrictEqual(absent, { kind: "noop" });
  assert.deepStrictEqual(background, { kind: "noop" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("a completion without the child guard mark cannot decide", async () => {
  // arrange
  const { run, state } = setup();
  state.loaded = false;

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, failed("guard"));
});

test("skips an already cancelled check before registering a child", async () => {
  // arrange
  const { run, ctx, bus } = setup();

  // act
  const decision = await run(ENTRY, { ...ctx, signal: AbortSignal.abort() });

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("a completed check above the tool limit has no verdict", async () => {
  // arrange
  const { run } = setup({ terminal: { ...DENIAL, usage: { ...USAGE, toolCalls: 51 } } });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, failed("tool-budget"));
});

for (const { stop, cancel } of [
  {
    stop: "caller",
    cancel: (_runtime: HooksRuntime, caller: AbortController) => {
      caller.abort();
    },
  },
  {
    stop: "generation",
    cancel: (runtime: HooksRuntime) => {
      runtime.advanceGeneration();
    },
  },
  {
    stop: "shutdown",
    cancel: (runtime: HooksRuntime) => {
      runtime.cancelAgentChecks();
    },
  },
]) {
  test(`a silent peer cannot hold the event on ${stop} cancellation`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { run, runtime, bus, ctx, state } = setup({ answer: "started" });
    const caller = new AbortController();
    const pending = run(ENTRY, { ...ctx, signal: caller.signal });

    // act
    cancel(runtime, caller);
    const cancels = bus.emitted.filter(({ channel }) => channel === CANCEL).length;

    // assert
    assert.strictEqual(cancels, 1);
    assert.deepStrictEqual(await pending, { kind: "noop" });
    assert.strictEqual(bus.disposals(), 1);
    assert.strictEqual(state.released, 1);
  });
}

test("a missing companion never starts an inline fallback", async () => {
  // arrange
  const { run, bus, calls } = setup({ owner: "none" });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(calls, []);
  assert.strictEqual(bus.emitted.length, 1);
});

test("D-RG17-13: a loaded pi-subagents that does not answer the registration fails the check", async (t) => {
  // arrange
  const root = await mkdtemp(path.join(tmpdir(), "dispatch-agent-owner-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(path.join(root, "package.json"), JSON.stringify({ name: "pi-subagents" }));
  const { pi, runtime, ctx } = setup({ owner: "none" });
  const listed = {
    name: "subagent",
    sourceInfo: { path: path.join(root, "index.ts") },
  };
  const loaded = Object.assign(pi, { getAllTools: () => [listed] });

  // act
  const decision = await dispatchAgentHook(ENTRY, EVENT, ctx, loaded, runtime);

  // assert
  assert.deepStrictEqual(decision, failed("registration"));
});

test("D-RG17-13: a subagent tool whose source proves nothing still reports the failed registration", async () => {
  // arrange
  const { pi, runtime, ctx } = setup({ owner: "none" });
  const listed = { name: "subagent", sourceInfo: { path: "<inline:other>" } };
  const unproven = Object.assign(pi, { getAllTools: () => [listed] });

  // act
  const decision = await dispatchAgentHook(ENTRY, EVENT, ctx, unproven, runtime);

  // assert
  assert.deepStrictEqual(decision, failed("registration"));
});

test("tracks overlapping peer completions separately in reverse order", async () => {
  // arrange
  const { run, bus, state } = setup({ answer: "started" });
  const tracked: Promise<unknown>[] = [];
  const entry = {
    ...ENTRY,
    trackPrompt: (promise: Promise<unknown>) => {
      tracked.push(promise);
    },
  };
  const first = run(entry);
  const second = run(entry);
  const requests = bus.emitted
    .filter(({ channel }) => channel === REQUEST)
    .map(({ data }) => (data as { requestId: string }).requestId);
  assert.ok(requests[0] && requests[1]);

  // act
  bus.respond(requests[1], DENIAL);
  bus.respond(requests[0], { ...DENIAL, result: { kind: "structured", value: { ok: true } } });

  // assert
  assert.deepStrictEqual(await first, { kind: "noop", succeeded: true });
  assert.deepStrictEqual(await second, BLOCK);
  assert.strictEqual(new Set(state.acquired).size, 2);
  assert.strictEqual(new Set(tracked).size, 2);
  assert.strictEqual(bus.disposals(), 2);
});

test("a hostile result getter cannot leak the child error", async () => {
  // arrange
  const value = {
    get ok(): never {
      throw new Error("PRIVATE");
    },
  };
  const { run } = setup({ terminal: { ...DENIAL, result: { kind: "structured", value } } });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, failed("invalid-fields"));
});

test("a replaced session during model lookup cannot register a child", async (t) => {
  // arrange
  const { run, ctx, runtime, bus } = setup();
  t.mock.method(ctx.modelRegistry, "getAvailable", () => {
    runtime.advanceGeneration();
    return [piModel(true)];
  });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, { kind: "noop" });
  assert.deepStrictEqual(bus.emitted, []);
});

test("a structured denial charges the live parent once", async () => {
  // arrange
  const { run, reports } = setup();

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, BLOCK);
  assert.deepStrictEqual(reports, [
    {
      kind: "claude_hook",
      provider: "faux",
      model: "faux-1",
      note: "agent hook policy/PreToolUse",
      usage: {
        input: 3,
        output: 1,
        cacheRead: 2,
        cacheWrite: 5,
        totalTokens: 11,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0.01 },
      },
    },
  ]);
});

for (const [label, terminal] of [
  ["success", { ...DENIAL, result: { kind: "structured", value: { ok: true } } }],
  ["invalid answer", { ...DENIAL, result: { kind: "text", text: "not a verdict" } }],
  ["failure", { ...DENIAL, status: "failed" }],
  ["cancellation", { ...DENIAL, status: "cancelled" }],
  ["overrun", { ...DENIAL, usage: { ...USAGE, toolCalls: 51 } }],
] as const) {
  test(`accounts for a reported ${label} once despite progress and duplicate replies`, async () => {
    // arrange
    const { run, bus, reports } = setup({ answer: "started" });
    const pending = run();
    const request = bus.emitted.find(({ channel }) => channel === REQUEST)?.data as {
      requestId: string;
      ownerRunId: string;
      nodeId: string;
    };
    const { requestId, ownerRunId, nodeId } = request;

    // act
    for (const tokens of [5, 11]) {
      bus.emitRaw("prompt-template:subagent:update", {
        requestId,
        ownerRunId,
        nodeId,
        tokens,
        usage: USAGE,
      });
    }

    const before = [...reports];
    bus.respond(requestId, { ...terminal, model: "other/effective" });
    bus.respond(requestId, terminal);
    await pending;

    // assert
    assert.deepStrictEqual(before, []);
    assert.strictEqual(reports.length, 1);
    assert.strictEqual(reports[0]?.provider, "other");
    assert.strictEqual(reports[0]?.model, "effective");
    assert.strictEqual(reports[0]?.usage.totalTokens, 11);
  });
}

type ReplaceOwner = (t: TestContext, ctx: ExtensionContext, runtime: HooksRuntime) => void;

const OWNER_REPLACEMENTS: readonly { readonly change: string; readonly replace: ReplaceOwner }[] = [
  {
    change: "session",
    replace: (t, ctx) => {
      t.mock.method(ctx.sessionManager, "getSessionId", () => "new");
    },
  },
  {
    change: "generation",
    replace: (_t, _ctx, runtime) => {
      runtime.advanceGeneration();
    },
  },
  {
    change: "shutdown",
    replace: (_t, _ctx, runtime) => {
      runtime.cancelAgentChecks();
    },
  },
  {
    change: "invalidated context",
    replace: (t, ctx) => {
      t.mock.method(ctx.sessionManager, "getSessionId", () => {
        throw new Error("expired");
      });
    },
  },
];

for (const { change, replace } of OWNER_REPLACEMENTS) {
  test(`ignores a reported charge after ${change} replacement`, async (t) => {
    // arrange
    const { run, ctx, reports, runtime } = setup();
    const pending = run();

    // act
    replace(t, ctx, runtime);
    const decision = await pending;

    // assert
    assert.deepStrictEqual(reports, []);
    assert.deepStrictEqual(decision, { kind: "noop" });
  });
}

interface Authority {
  readonly ctx: ExtensionContext;
  readonly runtime: HooksRuntime;
  readonly caller: AbortController;
  readonly registration: { live: boolean };
}

for (const { change, lose } of [
  {
    change: "trust",
    lose: ({ ctx, runtime }: Authority) => {
      runtime.recordProjectTrust(ctx.cwd, false);
    },
  },
  {
    change: "registration",
    lose: ({ registration }: Authority) => {
      registration.live = false;
    },
  },
  {
    change: "caller",
    lose: ({ caller }: Authority) => {
      caller.abort();
    },
  },
]) {
  test(`the live session still owns a terminal report after losing ${change}`, async () => {
    // arrange
    const { run, ctx, reports, runtime } = setup();
    runtime.recordProjectTrust(ctx.cwd, true);
    const caller = new AbortController();
    const registration = { live: true };
    const pending = run(
      { ...ENTRY, scope: "project", isCurrentRegistration: () => registration.live },
      { ...ctx, signal: caller.signal },
    );

    // act
    lose({ ctx, runtime, caller, registration });
    const decision = await pending;

    // assert
    assert.strictEqual(reports.length, 1);
    assert.deepStrictEqual(decision, { kind: "noop" });
  });
}

test("a cancellation before any terminal report adds no estimate", async () => {
  // arrange
  const { run, ctx, reports, bus } = setup({ answer: "started" });
  const caller = new AbortController();
  const pending = run(ENTRY, { ...ctx, signal: caller.signal });

  // act
  caller.abort();
  await pending;

  // assert
  assert.deepStrictEqual(reports, []);
  assert.strictEqual(bus.listenerCount("prompt-template:subagent:response"), 0);
});

test("an append error cannot change the decision or cause a retry", async (t) => {
  // arrange
  const { run, pi } = setup();
  const append = t.mock.method(pi, "appendUsage", () => {
    throw new Error("PRIVATE");
  });

  // act
  const decision = await run();

  // assert
  assert.deepStrictEqual(decision, BLOCK);
  assert.strictEqual(append.mock.callCount(), 1);
});
