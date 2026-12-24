import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import forkChild from "../extensions/pi-claude-marketplace/fork-child.ts";
import {
  forkLaunchLoaded,
  markForkBindingJudged,
  setForkLaunch,
} from "../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { createAgentGuard } from "../extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts";

import { toolInfo } from "./platform/pi-inventory-seed.ts";

import type {
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

const AGENT = "general-purpose-fork-1a2b3c4d";

const REFUSE_ALL = {
  block: true,
  reason: "The tool limits of this fork cannot be read, so every tool call is refused.",
};

const CTX = { cwd: "/project" } as unknown as ExtensionContext;

type ToolCallListener = (
  event: ToolCallEvent,
  ctx: ExtensionContext,
) => Promise<ToolCallEventResult | undefined>;

type StartListener = (event: BeforeAgentStartEvent, ctx: ExtensionContext) => void;

/** The two listeners the entry registered, and the order of the registrations. */
interface LoadedChild {
  readonly registered: string[];
  readonly toolCall: ToolCallListener;
  readonly agentStart: StartListener;
}

/** How often a case's judge reads Pi's tools and Pi's commands. */
interface PiReads {
  readonly tools: number;
  readonly commands: number;
}

// A Pi on which the entry may register exactly two listeners, which it
// records in order; `tools` is the tool list the judge may read, beside an
// empty list of commands.
function piWithTools(
  registered: string[],
  listeners: Map<string, unknown>,
  tools?: readonly string[],
  reads: PiReads = { tools: 1, commands: 0 },
): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- strong-mock records the order of the registrations through the method reference
  when(() => pi.on)
    .thenReturn(((event: string, listener: unknown) => {
      registered.push(event);
      listeners.set(event, listener);
    }) as ExtensionAPI["on"])
    .times(2);
  if (tools !== undefined) {
    when(() => pi.getAllTools())
      .thenReturn(
        tools.map((name) => ({
          ...toolInfo(name),
          sourceInfo: { ...toolInfo(name).sourceInfo, path: "<inline:pi-subagents:fanout-child>" },
        })),
      )
      .times(reads.tools);
  }

  if (reads.commands > 0) {
    when(() => pi.getCommands())
      .thenReturn([])
      .times(reads.commands);
  }

  return pi;
}

function loadChild(
  slot: object,
  tools?: readonly string[],
  reads?: PiReads,
): LoadedChild & { pi: ExtensionAPI } {
  const registered: string[] = [];
  const listeners = new Map<string, unknown>();
  const pi = piWithTools(registered, listeners, tools, reads);
  forkChild(pi, slot);
  return {
    pi,
    registered,
    toolCall: listeners.get("tool_call") as ToolCallListener,
    agentStart: listeners.get("before_agent_start") as StartListener,
  };
}

function startEvent(customPrompt?: string): BeforeAgentStartEvent {
  return {
    type: "before_agent_start",
    messageType: "user",
    prompt: "Write the notes.",
    systemPrompt: "",
    systemPromptOptions: { customPrompt },
  } as BeforeAgentStartEvent;
}

const TAGGED = startEvent(`<active_agent name="${AGENT}"/>\n\nYou run a task.`);

function toolCall(toolName: string, input: Record<string, unknown>): ToolCallEvent {
  return { type: "tool_call", toolCallId: "call-1", toolName, input };
}

const WRITE_CALL = toolCall("write", { path: "out.txt", content: "changed" });

function setChildMarker(t: TestContext, value: string | undefined): void {
  const previous = process.env.PI_SUBAGENT_CHILD;
  if (value === undefined) {
    delete process.env.PI_SUBAGENT_CHILD;
  } else {
    process.env.PI_SUBAGENT_CHILD = value;
  }

  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_SUBAGENT_CHILD;
    } else {
      process.env.PI_SUBAGENT_CHILD = previous;
    }
  });
}

const BACKGROUND_REFUSAL = {
  block: true,
  reason: "This extension did not load in the child of this fork, so every tool call is refused.",
};

/** The environment of a pi-subagents background child whose launch carried `bindings`. */
function backgroundEnv(bindings?: string): NodeJS.ProcessEnv {
  return {
    PI_SUBAGENT_CHILD: "1",
    ...(bindings === undefined ? {} : { PI_SUBAGENT_EXTENSION_BINDINGS: bindings }),
  };
}

for (const { label, bindings } of [
  { label: "no binding", bindings: undefined },
  {
    label: "a binding with no rule",
    bindings:
      '{"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":[]}}',
  },
]) {
  // eslint-disable-next-line sonarjs/assertions-in-tests -- the strict mock throws on any call, and verify proves none was made
  test(`D-RG6-04: in a pi-subagents background child with ${label} the entry registers nothing`, () => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });

    // act
    forkChild(pi, {}, backgroundEnv(bindings));

    // assert
    verify(pi);
  });
}

// The one tool_call listener the entry registered in a background child
// whose launch carried `bindings`.
function loadBackgroundChild(slot: object, bindings: string): ToolCallListener {
  const registered: string[] = [];
  const listeners = new Map<string, unknown>();
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- strong-mock records the registration through the method reference
  when(() => pi.on)
    .thenReturn(((event: string, listener: unknown) => {
      registered.push(event);
      listeners.set(event, listener);
    }) as ExtensionAPI["on"])
    .times(1);
  forkChild(pi, slot, backgroundEnv(bindings));
  verify(pi);
  assert.deepStrictEqual(registered, ["tool_call"]);
  return listeners.get("tool_call") as ToolCallListener;
}

const LIMITED_BINDINGS =
  '{"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":["Write"]}}';

for (const { label, bindings } of [
  { label: "a binding that holds a rule", bindings: LIMITED_BINDINGS },
  { label: "a binding that cannot be read", bindings: '{"pi-claude-marketplace/1":{"rules":1}}' },
]) {
  test(`D-RG6-04: in a pi-subagents background child with ${label} the entry refuses a call while the whole extension has not marked the child`, async () => {
    // arrange
    const onToolCall = loadBackgroundChild({}, bindings);

    // act
    const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

    // assert
    assert.deepStrictEqual(refusal, BACKGROUND_REFUSAL);
  });
}

test("D-RG6-04: in a pi-subagents background child with a limited binding the entry blocks nothing once the whole extension marks the child", async () => {
  // arrange
  const slot = {};
  const onToolCall = loadBackgroundChild(slot, LIMITED_BINDINGS);
  markForkBindingJudged(slot);

  // act
  const verdict = await onToolCall(WRITE_CALL, CTX);

  // assert
  assert.strictEqual(verdict, undefined);
});

test("D-RG6-04: the entry registers tool_call first and before_agent_start second", (t) => {
  // arrange
  setChildMarker(t, undefined);

  // act
  const { pi, registered } = loadChild({});

  // assert
  assert.deepStrictEqual(registered, ["tool_call", "before_agent_start"]);
  verify(pi);
});

test("D-RG6-04: a tool call before the child's run starts is refused", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const { toolCall: onToolCall } = loadChild(slot);

  // act
  const refusal = await onToolCall(WRITE_CALL, CTX);

  // assert
  assert.deepStrictEqual(refusal, REFUSE_ALL);
});

test("FMRUN-02: a launch that limits Write refuses a write call with the text of the main session's own run", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write"] }, slot);
  const { agentStart, toolCall: onToolCall } = loadChild(slot);
  agentStart(TAGGED, CTX);

  // act
  const refusal = await onToolCall(WRITE_CALL, CTX);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Write has been denied.",
  });
});

test("FMRUN-02: a launch that limits Write leaves a read call", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write"] }, slot);
  const { agentStart, toolCall: onToolCall } = loadChild(slot);
  agentStart(TAGGED, CTX);

  // act
  const verdict = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.strictEqual(verdict, undefined);
});

test("D-RG6-04: a launch with no rule leaves every call", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const { agentStart, toolCall: onToolCall } = loadChild(slot);
  agentStart(TAGGED, CTX);

  // act
  const verdict = await onToolCall(WRITE_CALL, CTX);

  // assert
  assert.strictEqual(verdict, undefined);
});

test("D-RG6-04: a launch whose rules end with Agent refuses a subagent call that starts one child", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write", "Agent"] }, slot);
  const { agentStart, toolCall: onToolCall, pi } = loadChild(slot, ["subagent"]);
  agentStart(TAGGED, CTX);

  // act
  const refusal = await onToolCall(
    toolCall("subagent", { agent: "general-purpose", task: "Work." }),
    CTX,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Agent has been denied.",
  });
  verify(pi);
});

test("D-RG6-04: a child whose agent name has no launch refuses every call", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch("another-fork-00000000", { rules: [] }, slot);
  const { agentStart, toolCall: onToolCall } = loadChild(slot);
  agentStart(TAGGED, CTX);

  // act
  const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.deepStrictEqual(refusal, REFUSE_ALL);
});

test("D-RG6-04: a second run of a child whose agent name has no launch refuses every call after a first run that had one", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const { agentStart, toolCall: onToolCall } = loadChild(slot);
  agentStart(TAGGED, CTX);
  agentStart(startEvent('<active_agent name="another-fork-00000000"/>'), CTX);

  // act
  const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.deepStrictEqual(refusal, REFUSE_ALL);
});

test("D-RG6-04: a child whose prompt names no agent refuses every call", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const { agentStart, toolCall: onToolCall } = loadChild(slot);
  agentStart(startEvent("You run a task."), CTX);

  // act
  const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.deepStrictEqual(refusal, REFUSE_ALL);
});

for (const { label, event } of [
  {
    label: "a malformed agent tag",
    event: startEvent(`<active_agent name="${AGENT}"/>\nYou run a task.`),
  },
  {
    label: "two sections that name two agents",
    event: {
      ...TAGGED,
      systemPromptOptions: {
        customPrompt: `<active_agent name="${AGENT}"/>\n\n`,
        appendSystemPrompt: '<active_agent name="Explore-fork-5e6f7081"/>\n\n',
      },
    } as BeforeAgentStartEvent,
  },
]) {
  test(`D-RG6-04: a child whose prompt has ${label} refuses every call`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const slot = {};
    setForkLaunch(AGENT, { rules: [] }, slot);
    const { agentStart, toolCall: onToolCall } = loadChild(slot);
    agentStart(event, CTX);

    // act
    const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

    // assert
    assert.deepStrictEqual(refusal, REFUSE_ALL);
  });
}

for (const { label, slot } of [
  {
    label: "a slot that holds a plain object",
    slot: { [Symbol.for("pi-claude-marketplace.fork-launch.v1")]: { [AGENT]: { rules: [] } } },
  },
  {
    label: "a launch whose rules are no list",
    slot: {
      [Symbol.for("pi-claude-marketplace.fork-launch.v1")]: new Map([[AGENT, { rules: "Write" }]]),
    },
  },
]) {
  test(`D-RG6-04: a child that reads ${label} refuses every call`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const { agentStart, toolCall: onToolCall } = loadChild(slot);
    agentStart(TAGGED, CTX);

    // act
    const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

    // assert
    assert.deepStrictEqual(refusal, REFUSE_ALL);
  });
}

test("NFR-2: a judge that throws refuses the call with the main session's text", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["mcp__plugin_demo_srv"] }, slot);
  const registered: string[] = [];
  const listeners = new Map<string, unknown>();
  const pi = piWithTools(registered, listeners);
  when(() => pi.getAllTools())
    .thenThrow(new TypeError("no tools"))
    .times(1);
  forkChild(pi, slot);
  (listeners.get("before_agent_start") as StartListener)(TAGGED, CTX);

  // act
  const refusal = await (listeners.get("tool_call") as ToolCallListener)(
    toolCall("mcp__plugin_demo_srv__pong", {}),
    CTX,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use mcp__plugin_demo_srv__pong has been denied.",
  });
  verify(pi);
});

test("a hook child confirms only its own launch and enforces a denied read", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  const acquire = createAgentGuard(() => ["Read"], { slot });
  const first = acquire("pcm-judge-1", CTX);
  const second = acquire("pcm-judge-2", CTX);
  assert.ok(first && second);
  assert.deepStrictEqual(first.tools, ["grep", "find", "ls"]);
  assert.deepStrictEqual(first.excludeTools, ["read"]);
  const child = loadChild(slot);
  const read = toolCall("read", { path: "private.txt" });

  // act
  const before = await child.toolCall(read, CTX);
  child.agentStart(startEvent('<active_agent name="wrong"/>\n\nCheck.'), CTX);
  const wrong = await child.toolCall(read, CTX);
  const unconfirmed = first.loaded();
  child.agentStart(startEvent('<active_agent name="pcm-judge-1"/>\n\nCheck.'), CTX);
  const denied = await child.toolCall(read, CTX);
  const confirmed = first.loaded();
  const other = second.loaded();
  second.release();
  const retained = first.loaded();
  first.release();

  // assert
  assert.deepStrictEqual([before, wrong], [REFUSE_ALL, REFUSE_ALL]);
  assert.deepStrictEqual(denied, {
    block: true,
    reason: "Permission to use Read has been denied.",
  });
  assert.deepStrictEqual(
    [unconfirmed, confirmed, other, retained, first.loaded()],
    [false, true, false, true, false],
  );
  verify(child.pi);
});

for (const { tool, input, denied } of [
  { tool: "subagent", input: { agent: "explore", task: "Inspect." }, denied: "Agent" },
  { tool: "workflow", input: { script: "await agent('Inspect.');" }, denied: "Workflow" },
]) {
  test(`a confirmed hook child refuses ${denied} even without inherited limits`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const slot = {};
    const guard = createAgentGuard(() => [], { slot })(AGENT, CTX);
    assert.ok(guard);
    assert.deepStrictEqual(guard.tools, ["read", "grep", "find", "ls"]);
    const child = loadChild(slot, [tool]);
    child.agentStart(TAGGED, CTX);

    // act
    const refusal = await child.toolCall(toolCall(tool, input), CTX);

    // assert
    assert.strictEqual(guard.loaded(), true);
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Permission to use ${denied} has been denied.`,
    });
    verify(child.pi);
  });
}

test("D-RG17-06: a hook child under the rule * keeps its result tool and loses every other tool", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  const guard = createAgentGuard(() => ["*"], { slot })(AGENT, CTX);
  assert.ok(guard);
  const child = loadChild(slot, ["read", "bash", "structured_output"], { tools: 4, commands: 4 });
  child.agentStart(TAGGED, CTX);

  // act
  const answer = await child.toolCall(toolCall("structured_output", { value: { ok: true } }), CTX);
  const read = await child.toolCall(toolCall("read", { path: "private.txt" }), CTX);
  const bash = await child.toolCall(toolCall("bash", { command: "echo ok" }), CTX);

  // assert
  assert.strictEqual(answer, undefined);
  assert.deepStrictEqual(read, {
    block: true,
    reason: "Permission to use Read has been denied.",
  });
  assert.deepStrictEqual(bash, {
    block: true,
    reason: "Permission to use Bash has been denied.",
  });
  verify(child.pi);
});

for (const { rule, call, reads, verdict } of [
  {
    rule: "*",
    call: toolCall("read", { path: "notes.txt" }),
    reads: { tools: 1, commands: 1 },
    verdict: { block: true, reason: "Permission to use Read has been denied." },
  },
  {
    rule: "*",
    call: toolCall("pi_claude_marketplace_list", {}),
    reads: { tools: 2, commands: 2 },
    verdict: {
      block: true,
      reason: "Permission to use pi_claude_marketplace_list has been denied.",
    },
  },
  {
    rule: "mcp__*",
    call: toolCall("mcp__srv__echo", {}),
    reads: { tools: 2, commands: 0 },
    verdict: { block: true, reason: "Error: No such tool available: mcp__srv__echo" },
  },
  {
    rule: "mcp__*",
    call: toolCall("read", { path: "notes.txt" }),
    reads: { tools: 2, commands: 2 },
    verdict: undefined,
  },
]) {
  test(`D-RG17-06: a waiting fork's child under the rule ${rule} judges a ${call.toolName} call`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const slot = {};
    setForkLaunch(AGENT, { rules: [rule] }, slot);
    const { agentStart, toolCall: onToolCall, pi } = loadChild(slot, [call.toolName], reads);
    agentStart(TAGGED, CTX);

    // act
    const judged = await onToolCall(call, CTX);

    // assert
    assert.deepStrictEqual(judged, verdict);
    verify(pi);
  });
}

test("D-RG6-04: a child that read its launch marks it", (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write"] }, slot);
  const { agentStart } = loadChild(slot);

  // act
  agentStart(TAGGED, CTX);

  // assert
  assert.strictEqual(forkLaunchLoaded(AGENT, slot), true);
});

for (const { label, slot, event } of [
  { label: "no launch", slot: {}, event: TAGGED },
  {
    label: "an unreadable launch",
    slot: {
      [Symbol.for("pi-claude-marketplace.fork-launch.v1")]: new Map([[AGENT, { rules: 1 }]]),
    },
    event: TAGGED,
  },
  {
    label: "an unreadable name",
    slot: undefined,
    event: startEvent(`<active_agent name='${AGENT}'/>\n\nYou run a task.`),
  },
]) {
  test(`D-RG6-04: a child with ${label} leaves no mark`, (t) => {
    // arrange
    setChildMarker(t, undefined);
    const holder: object = slot ?? {};
    if (slot === undefined) {
      setForkLaunch(AGENT, { rules: ["Write"] }, holder);
    }

    const { agentStart } = loadChild(holder);

    // act
    agentStart(event, CTX);

    // assert
    assert.strictEqual(forkLaunchLoaded(AGENT, holder), false);
  });
}

test("D-RG6-04: a factory that throws while it registers leaves no mark", (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write"] }, slot);
  const registered: string[] = [];
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- strong-mock records the order of the registrations through the method reference
  when(() => pi.on)
    .thenReturn(((event: string, _listener: unknown) => {
      registered.push(event);
      if (event === "before_agent_start") {
        throw new Error("registration failed");
      }
    }) as ExtensionAPI["on"])
    .times(2);

  // act
  const load = (): void => {
    forkChild(pi, slot);
  };

  // assert
  assert.throws(load, /registration failed/u);
  assert.deepStrictEqual(
    [registered, forkLaunchLoaded(AGENT, slot)],
    [["tool_call", "before_agent_start"], false],
  );
});
