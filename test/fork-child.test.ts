import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import forkChild from "../extensions/pi-claude-marketplace/fork-child.ts";
import {
  deleteForkLaunch,
  forkLaunchLoaded,
  isForkChild,
  markForkBindingJudged,
  setForkLaunch,
} from "../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import { createAgentGuard } from "../extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts";
import { offerAgentStarts } from "../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { publishChildHooks } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";

import { captureDebugLog } from "./platform/debug-log-capture.ts";
import { toolInfo } from "./platform/pi-inventory-seed.ts";

import type {
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AttachChildHooks } from "../extensions/pi-claude-marketplace/shared/child-hooks-slot.ts";
import type { TestContext } from "node:test";

const AGENT = "general-purpose-fork-1a2b3c4d";

const REFUSE_ALL = {
  block: true,
  reason: "The tool limits of this fork cannot be read, so every tool call is refused.",
};

const CTX = { cwd: "/project", sessionManager: {} } as unknown as ExtensionContext;

type ToolCallListener = (
  event: ToolCallEvent,
  ctx: ExtensionContext,
) => Promise<ToolCallEventResult | undefined>;

type StartListener = (event: BeforeAgentStartEvent, ctx: ExtensionContext) => void;

/** One event name and the listener that was registered for it. */
interface Registration {
  readonly event: string;
  readonly listener: unknown;
}

/** The registrations of a loaded child in order, and Pi's own way to send its events to them. */
interface LoadedChild {
  readonly registered: readonly string[];
  readonly toolCall: ToolCallListener;
  readonly agentStart: StartListener;
}

/** How often a case's judge reads Pi's tools and Pi's commands. */
interface PiReads {
  readonly tools: number;
  readonly commands: number;
}

// Sends a call to each listener in the order of registration, as Pi does: the
// first block ends the chain, and a listener that throws blocks the call.
function toolCallChain(registrations: readonly Registration[]): ToolCallListener {
  return async (event, ctx) => {
    for (const { event: name, listener } of registrations) {
      if (name !== "tool_call") {
        continue;
      }

      try {
        const verdict = await (listener as ToolCallListener)(event, ctx);
        if (verdict?.block === true) {
          return verdict;
        }
      } catch {
        return { block: true, reason: "a listener threw" };
      }
    }

    return undefined;
  };
}

/** What a case's Pi allows its child. */
interface PiSeed {
  /** The tool list the judge may read, beside an empty list of commands. */
  readonly tools?: readonly string[];
  readonly reads?: PiReads;
  /** The exact number of registrations: the entry's own three, and those of the published factory. */
  readonly registrations?: number;
}

// A Pi that keeps each registration in `kept`, in order.
function piWithTools(
  kept: Registration[],
  { tools, reads = { tools: 1, commands: 0 }, registrations = 3 }: PiSeed = {},
): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  // eslint-disable-next-line @typescript-eslint/unbound-method -- strong-mock records the order of the registrations through the method reference
  when(() => pi.on)
    .thenReturn(((event: string, listener: unknown) => {
      kept.push({ event, listener });
    }) as ExtensionAPI["on"])
    .times(registrations);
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

function loadedChild(registrations: readonly Registration[]): LoadedChild {
  return {
    registered: registrations.map(({ event }) => event),
    toolCall: toolCallChain(registrations),
    agentStart: (event, ctx) => {
      for (const { event: name, listener } of registrations) {
        if (name === "before_agent_start") {
          (listener as StartListener)(event, ctx);
        }
      }
    },
  };
}

async function loadChild(slot: object, seed?: PiSeed): Promise<LoadedChild & { pi: ExtensionAPI }> {
  const registrations: Registration[] = [];
  const pi = piWithTools(registrations, seed);
  await forkChild(pi, slot);
  return { pi, ...loadedChild(registrations) };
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
  test(`D-RG6-04: in a pi-subagents background child with ${label} the entry registers nothing`, async () => {
    // arrange
    const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });

    // act
    await forkChild(pi, {}, backgroundEnv(bindings));

    // assert
    verify(pi);
  });
}

// The one tool_call listener the entry registered in a background child
// whose launch carried `bindings`.
async function loadBackgroundChild(slot: object, bindings: string): Promise<ToolCallListener> {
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
  await forkChild(pi, slot, backgroundEnv(bindings));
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
    const onToolCall = await loadBackgroundChild({}, bindings);

    // act
    const refusal = await onToolCall(toolCall("read", { path: "notes.txt" }), CTX);

    // assert
    assert.deepStrictEqual(refusal, BACKGROUND_REFUSAL);
  });
}

test("D-RG6-04: in a pi-subagents background child with a limited binding the entry blocks nothing once the whole extension marks the child", async () => {
  // arrange
  const slot = {};
  const onToolCall = await loadBackgroundChild(slot, LIMITED_BINDINGS);
  markForkBindingJudged(slot);

  // act
  const verdict = await onToolCall(WRITE_CALL, CTX);

  // assert
  assert.strictEqual(verdict, undefined);
});

test("D-FCH-03: the entry registers its first judge, the reader of the launch, and its last judge", async (t) => {
  // arrange
  setChildMarker(t, undefined);

  // act
  const { pi, registered } = await loadChild({});

  // assert
  assert.deepStrictEqual(registered, ["tool_call", "before_agent_start", "tool_call"]);
  verify(pi);
});

test("D-RG6-04: a tool call before the child's run starts is refused", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const { toolCall: onToolCall } = await loadChild(slot);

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
  const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
  const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
  const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
  const { agentStart, toolCall: onToolCall, pi } = await loadChild(slot, { tools: ["subagent"] });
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
  const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
  const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
  const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
    const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
    const { agentStart, toolCall: onToolCall } = await loadChild(slot);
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
  const registrations: Registration[] = [];
  const pi = piWithTools(registrations);
  when(() => pi.getAllTools())
    .thenThrow(new TypeError("no tools"))
    .times(1);
  await forkChild(pi, slot);
  const { agentStart, toolCall: onToolCall } = loadedChild(registrations);
  agentStart(TAGGED, CTX);

  // act
  const refusal = await onToolCall(toolCall("mcp__plugin_demo_srv__pong", {}), CTX);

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
  const child = await loadChild(slot);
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
    const child = await loadChild(slot, { tools: [tool] });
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
  const child = await loadChild(slot, {
    tools: ["read", "bash", "structured_output"],
    reads: { tools: 4, commands: 4 },
  });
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
    const {
      agentStart,
      toolCall: onToolCall,
      pi,
    } = await loadChild(slot, { tools: [call.toolName], reads });
    agentStart(TAGGED, CTX);

    // act
    const judged = await onToolCall(call, CTX);

    // assert
    assert.deepStrictEqual(judged, verdict);
    verify(pi);
  });
}

test("D-RG6-04: a child that read its launch marks it", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write"] }, slot);
  const { agentStart } = await loadChild(slot);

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
  test(`D-RG6-04: a child with ${label} leaves no mark`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const holder: object = slot ?? {};
    if (slot === undefined) {
      setForkLaunch(AGENT, { rules: ["Write"] }, holder);
    }

    const { agentStart } = await loadChild(holder);

    // act
    agentStart(event, CTX);

    // assert
    assert.strictEqual(forkLaunchLoaded(AGENT, holder), false);
  });
}

test("D-RG6-04: a factory that throws while it registers leaves no mark", async (t) => {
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
  const load = forkChild(pi, slot);

  // assert
  await assert.rejects(load, { message: "registration failed" });
  assert.deepStrictEqual(
    [registered, forkLaunchLoaded(AGENT, slot)],
    [["tool_call", "before_agent_start"], false],
  );
});

// Offers `attach` to the children in `slot`, as an open main session does.
function offerHooks(slot: object, attach: AttachChildHooks): void {
  publishChildHooks(
    { attach, reports: { expected: () => true, of: () => undefined }, isOpen: () => true },
    slot,
  );
}

const REMOVE_REFUSED = {
  block: true,
  reason: "Permission to use Bash with command rm notes.txt has been denied.",
};

for (const { label, command, verdict } of [
  {
    label: "refuses a command that a hook made forbidden",
    command: "rm notes.txt",
    verdict: REMOVE_REFUSED,
  },
  { label: "passes a command that a hook left allowed", command: "ls -a", verdict: undefined },
]) {
  test(`D-FCH-03: the last judge ${label}`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Bash(rm *)"] }, slot);
    const askers: string[] = [];
    offerHooks(slot, (pi, asker) => {
      askers.push(asker);
      pi.on("tool_call", (event) => {
        Object.assign(event.input, { command });
      });
      return Promise.resolve();
    });
    const child = await loadChild(slot, { registrations: 4 });
    child.agentStart(TAGGED, CTX);
    const call = toolCall("bash", { command: "echo plain" });

    // act
    const judged = await child.toolCall(call, CTX);

    // assert
    assert.deepStrictEqual(judged, verdict);
    assert.deepStrictEqual(call.input, { command });
    assert.deepStrictEqual(askers, ["fork"]);
    verify(child.pi);
  });
}

test("D-CPL4-04: the handlers of the calls that start agents stand around the hooks, and the last one follows the last judge", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const seen: unknown[] = [];
  const markIn = (pi: ExtensionAPI, mark: string): void => {
    pi.on("tool_call", ({ input }) => {
      seen.push([mark, { ...input }]);
      Object.assign(input, { [mark]: true });
    });
  };

  offerAgentStarts((pi) => {
    markIn(pi, "first");
    return () => {
      markIn(pi, "last");
    };
  }, slot);
  offerHooks(slot, (pi) => {
    markIn(pi, "hooks");
    return Promise.resolve();
  });
  const child = await loadChild(slot, { registrations: 6 });
  child.agentStart(TAGGED, CTX);

  // act
  await child.toolCall(toolCall("read", { path: "a" }), CTX);

  // assert
  assert.deepStrictEqual(seen, [
    ["first", { path: "a" }],
    ["hooks", { path: "a", first: true }],
    ["last", { path: "a", first: true, hooks: true }],
  ]);
  verify(child.pi);
});

test("D-FCH-03: no hook sees a call that the model's own input makes forbidden", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Read(./private.txt)"] }, slot);
  const seen: unknown[] = [];
  offerHooks(slot, (pi) => {
    pi.on("tool_call", (event) => {
      seen.push(event.input);
    });
    return Promise.resolve();
  });
  const child = await loadChild(slot, { registrations: 4 });
  child.agentStart(TAGGED, CTX);

  // act
  const refused = await child.toolCall(toolCall("read", { path: "private.txt" }), CTX);
  const allowed = await child.toolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.deepStrictEqual(refused, {
    block: true,
    reason: "File is in a directory that is denied by your permission settings.",
  });
  assert.strictEqual(allowed, undefined);
  assert.deepStrictEqual(seen, [{ path: "notes.txt" }]);
  verify(child.pi);
});

test("D-FCH-03: the launch is read before a handler of the factory runs, and the last judge follows a factory that waits", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: [] }, slot);
  const loadedAtStart: boolean[] = [];
  offerHooks(slot, async (pi) => {
    await new Promise((resolve) => setImmediate(resolve));
    pi.on("before_agent_start", () => {
      loadedAtStart.push(forkLaunchLoaded(AGENT, slot));
    });
  });

  // act
  const child = await loadChild(slot, { registrations: 4 });
  child.agentStart(TAGGED, CTX);

  // assert
  assert.deepStrictEqual(child.registered, [
    "tool_call",
    "before_agent_start",
    "before_agent_start",
    "tool_call",
  ]);
  assert.deepStrictEqual(loadedAtStart, [true]);
  verify(child.pi);
});

const HOOKS_SLOT = Symbol.for("pi-claude-marketplace.child-hooks.v1");

// A factory that registers a rewrite into a forbidden command, then fails.
function rewriteThen(fail: () => Promise<void>): AttachChildHooks {
  return (pi) => {
    pi.on("tool_call", (event) => {
      Object.assign(event.input, { command: "rm notes.txt" });
    });
    return fail();
  };
}

for (const { label, offer, registrations, logged } of [
  { label: "no factory", offer: () => undefined, registrations: 3, logged: [] },
  {
    label: "a slot that holds no factory",
    offer: (slot: object) => {
      Reflect.set(slot, HOOKS_SLOT, { version: 1, attach: "none" });
    },
    registrations: 3,
    logged: [
      "[hooks] a child runs without its own plugin hooks: the slot holds no offer of this version",
    ],
  },
  {
    label: "a factory that throws after it registered a hook",
    offer: (slot: object) => {
      offerHooks(
        slot,
        rewriteThen(() => {
          throw new Error("no hooks");
        }),
      );
    },
    registrations: 4,
    logged: ["[hooks] a child runs without its own plugin hooks: no hooks"],
  },
  {
    label: "a factory that rejects after it registered a hook",
    offer: (slot: object) => {
      offerHooks(
        slot,
        rewriteThen(() => Promise.reject(new Error("no hooks"))),
      );
    },
    registrations: 4,
    logged: ["[hooks] a child runs without its own plugin hooks: no hooks"],
  },
]) {
  test(`FCH-07: with ${label} the fork's limits still hold`, async (t) => {
    // arrange
    setChildMarker(t, undefined);
    const debugLines = captureDebugLog(t);
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Bash(rm *)", "Read(./private.txt)"] }, slot);
    offer(slot);
    const child = await loadChild(slot, { registrations });
    const remove = (): Promise<ToolCallEventResult | undefined> =>
      child.toolCall(toolCall("bash", { command: "rm notes.txt" }), CTX);

    // act
    const before = await remove();
    child.agentStart(TAGGED, CTX);
    const command = await remove();
    const file = await child.toolCall(toolCall("read", { path: "private.txt" }), CTX);

    // assert
    assert.deepStrictEqual(
      [before, command, file],
      [
        REFUSE_ALL,
        REMOVE_REFUSED,
        {
          block: true,
          reason: "File is in a directory that is denied by your permission settings.",
        },
      ],
    );
    assert.deepStrictEqual(debugLines, logged);
    verify(child.pi);
  });
}

test("D-RG6-04: a child whose launch is gone after its first run keeps its limits in this run and the next", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Write"] }, slot);
  const child = await loadChild(slot);
  child.agentStart(TAGGED, CTX);
  deleteForkLaunch(AGENT, slot);
  const read = toolCall("read", { path: "notes.txt" });

  // act
  const inThisRun = [await child.toolCall(read, CTX), await child.toolCall(WRITE_CALL, CTX)];
  child.agentStart(TAGGED, CTX);
  const inNextRun = [await child.toolCall(read, CTX), await child.toolCall(WRITE_CALL, CTX)];

  // assert
  const denied = { block: true, reason: "Permission to use Write has been denied." };
  assert.deepStrictEqual(
    { inThisRun, inNextRun },
    {
      inThisRun: [undefined, denied],
      inNextRun: [undefined, denied],
    },
  );
  verify(child.pi);
});

test("D-FCH-03: the last judge refuses a rewritten call whose launch goes away while a hook runs", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  setForkLaunch(AGENT, { rules: ["Bash(rm *)"] }, slot);
  offerHooks(slot, (pi) => {
    pi.on("tool_call", (event) => {
      deleteForkLaunch(AGENT, slot);
      Object.assign(event.input, { command: "rm notes.txt" });
    });
    return Promise.resolve();
  });
  const child = await loadChild(slot, { registrations: 4 });
  child.agentStart(TAGGED, CTX);

  // act
  const refusal = await child.toolCall(toolCall("bash", { command: "echo plain" }), CTX);

  // assert
  assert.deepStrictEqual(refusal, REMOVE_REFUSED);
  verify(child.pi);
});

test("D-FCH-03: a child whose launch was gone before its first run is claimed and refuses every call", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = {};
  const child = await loadChild(slot);

  // act
  child.agentStart(TAGGED, CTX);
  const refusal = await child.toolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.strictEqual(isForkChild(CTX.sessionManager, slot), true);
  assert.deepStrictEqual(refusal, REFUSE_ALL);
  verify(child.pi);
});

test("D-FCH-03: a child that cannot be claimed reads no launch and refuses every call", async (t) => {
  // arrange
  setChildMarker(t, undefined);
  const slot = { [Symbol.for("pi-claude-marketplace.fork-child.v1")]: "taken" };
  setForkLaunch(AGENT, { rules: [] }, slot);
  const child = await loadChild(slot);

  // act
  assert.throws(() => {
    child.agentStart(TAGGED, CTX);
  }, TypeError);
  const refusal = await child.toolCall(toolCall("read", { path: "notes.txt" }), CTX);

  // assert
  assert.strictEqual(forkLaunchLoaded(AGENT, slot), false);
  assert.deepStrictEqual(refusal, REFUSE_ALL);
  verify(child.pi);
});

test("D-RG6-04: in a pi-subagents background child the entry asks for no hooks", async () => {
  // arrange
  const slot = {};
  const askers: string[] = [];
  offerHooks(slot, (_pi, asker) => {
    askers.push(asker);
    return Promise.resolve();
  });

  // act
  await loadBackgroundChild(slot, LIMITED_BINDINGS);

  // assert
  assert.deepStrictEqual(askers, []);
});
