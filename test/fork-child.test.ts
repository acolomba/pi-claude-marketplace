import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import forkChild from "../extensions/pi-claude-marketplace/fork-child.ts";
import { setForkLaunch } from "../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";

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

// A Pi on which the entry may register exactly two listeners, which it
// records in order; `tools` is the tool list the judge may read.
function piWithTools(
  registered: string[],
  listeners: Map<string, unknown>,
  tools?: readonly string[],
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
      .times(1);
  }

  return pi;
}

function loadChild(slot: object, tools?: readonly string[]): LoadedChild & { pi: ExtensionAPI } {
  const registered: string[] = [];
  const listeners = new Map<string, unknown>();
  const pi = piWithTools(registered, listeners, tools);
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

// eslint-disable-next-line sonarjs/assertions-in-tests -- the strict mock throws on any call, and verify proves none was made
test("D-MB-12: under PI_SUBAGENT_CHILD=1 the entry registers nothing", (t) => {
  // arrange
  setChildMarker(t, "1");
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });

  // act
  forkChild(pi, {});

  // assert
  verify(pi);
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
