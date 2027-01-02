import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createAgentModelNotice,
  registerAgentDiscovery,
  registerAgentStarts,
  registerBackgroundAgentStarts,
} from "../../extensions/pi-claude-marketplace/edge/agent-model.ts";
import { registerOfferedStarts } from "../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { AgentModelNotice } from "../../extensions/pi-claude-marketplace/edge/agent-model.ts";
import type {
  AgentModelFallback,
  AgentStarts,
  AgentStartSources,
} from "../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const FALLBACK: AgentModelFallback = {
  agent: "demo:reviewer",
  written: "gpt-5",
  reason: "unknown",
};

const UNREAD = { agent: "demo:reviewer", reason: "unread", scope: "user" } as const;

const RPC = { mode: "rpc" } as ExtensionContext;

/** One warning diagnostic as an RPC client receives it. */
function warningOf(header: string, ...lines: string[]): Record<string, unknown> {
  return {
    schemaVersion: 1,
    kind: "diagnostic",
    origin: { kind: "hook" },
    severity: "warning",
    needsReload: false,
    header,
    lines,
  };
}

const REVIEWER_HEADER = "The agent demo:reviewer runs on this session's model.";

/** A Pi API that keeps the entries of an RPC client. */
function entryPi(entries: unknown[]): ExtensionAPI {
  return {
    getAllTools: () => [],
    getCommands: () => [],
    appendEntry: (_type: string, payload: unknown) => {
      entries.push(payload);
    },
  } as unknown as ExtensionAPI;
}

describe("createAgentModelNotice", () => {
  for (const { fallback, line } of [
    { fallback: FALLBACK, line: 'pi has no model named "gpt-5".' },
    {
      fallback: { ...FALLBACK, written: "opus", reason: "no-key" as const },
      line: 'No provider with a key offers the model "opus".',
    },
    {
      fallback: { ...FALLBACK, written: "opus", reason: "scope" as const },
      line: 'The setting subagents.modelScope allows no model for "opus".',
    },
  ]) {
    test(`D-CPL4-05: the reason ${fallback.reason} shows its line`, () => {
      // arrange
      const entries: unknown[] = [];
      const notice = createAgentModelNotice(entryPi(entries));

      // act
      notice.warn(RPC, fallback);

      // assert
      assert.deepStrictEqual(entries, [warningOf(REVIEWER_HEADER, line)]);
    });
  }

  test("D-CPL4-05: an agent whose model cannot be looked up warns once and names the repair", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, UNREAD);
    notice.warn(RPC, UNREAD);

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(
        "The model that the plugin gave the agent demo:reviewer cannot be read.",
        "The record of the installed agents in the user scope is damaged, so pi-subagents chooses the model.",
        "To repair it, run /claude:plugin reset --scope user --keep-data, then /reload.",
      ),
    ]);
  });

  test("D-CPL4-05: a failure that names no scope names the repair of both scopes", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...UNREAD, scope: undefined });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(
        "The model that the plugin gave the agent demo:reviewer cannot be read.",
        "The record of the installed agents is damaged, so pi-subagents chooses the model.",
        "To repair it, run /claude:plugin reset --keep-data, then /reload.",
      ),
    ]);
  });

  test("D-CPL4-04: a value of the variable gets a second line that names the variable", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...FALLBACK, source: "variable" });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(
        REVIEWER_HEADER,
        'pi has no model named "gpt-5".',
        "CLAUDE_CODE_SUBAGENT_MODEL names it.",
      ),
    ]);
  });

  test("T-04-30: the warning shows the control characters of a value of the variable by their code points and cuts a long one", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, {
      ...FALLBACK,
      written: `\u001b[31m\n${"a".repeat(10_000)}`,
      source: "variable",
    });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(
        REVIEWER_HEADER,
        `pi has no model named "\\u001b[31m\\n${"a".repeat(58)}...".`,
        "CLAUDE_CODE_SUBAGENT_MODEL names it.",
      ),
    ]);
  });

  test("D-CPL4-05: the same agent and value warn once, and another value or agent warns again", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, { ...FALLBACK, written: "gpt-6" });
    notice.warn(RPC, { ...FALLBACK, agent: "demo:planner" });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-5".'),
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-6".'),
      warningOf(
        "The agent demo:planner runs on this session's model.",
        'pi has no model named "gpt-5".',
      ),
    ]);
  });

  test("D-CPL4-05: after forget the same agent and value warn again", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));
    notice.warn(RPC, FALLBACK);

    // act
    notice.forget();
    notice.warn(RPC, FALLBACK);

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-5".'),
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-5".'),
    ]);
  });

  test("D-CPL4-05: the warning shows a hidden character of an agent's name by its code point", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...FALLBACK, agent: "demo\u001b[31m" });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(
        "The agent demo\\u{1B}[31m runs on this session's model.",
        'pi has no model named "gpt-5".',
      ),
    ]);
  });

  test("T-04-39: the warning cuts a long name of an agent", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...FALLBACK, agent: "a".repeat(5_000) });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(
        `The agent ${"a".repeat(200)} runs on this session's model.`,
        'pi has no model named "gpt-5".',
      ),
    ]);
  });

  test("D-SG-35: the warning replaces a credential in the name of an agent before the cut", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));
    const words = "a ".repeat(75);
    const keyForm = ["sk-ant", "api03", `${"x".repeat(93)}AA`].join("-");

    // act
    notice.warn(RPC, { ...FALLBACK, agent: `${words}${keyForm}` });

    // assert
    const [entry] = entries as { header: string }[];
    assert.strictEqual(entry?.header, `The agent ${words}*** runs on this session's model.`);
  });

  test("NFR-2: a notice that cannot be shown leaves a debug line each time and does not throw", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const notice = createAgentModelNotice({
      ...entryPi([]),
      appendEntry: () => {
        throw new RangeError("stale");
      },
    });

    // act
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, FALLBACK);

    // assert
    const line = "[models] agent model warning not shown: stale";
    assert.deepStrictEqual(logged, [line, line]);
  });
});

type Handler = (event: unknown, ctx: ExtensionContext) => unknown;

/** A Pi API that keeps its handlers. */
interface HandlerPi {
  readonly pi: ExtensionAPI;
  /** Runs the handlers of `event` in order, as Pi does, and gives their answers. */
  readonly fire: (event: string, payload: unknown, ctx: ExtensionContext) => Promise<unknown[]>;
  readonly events: () => readonly string[];
}

function handlerPi(): HandlerPi {
  const handlers: (readonly [string, Handler])[] = [];
  return {
    pi: {
      on: (event: string, handler: Handler) => {
        handlers.push([event, handler]);
      },
    } as unknown as ExtensionAPI,
    fire: async (event, payload, ctx) => {
      const answers: unknown[] = [];
      for (const [name, handler] of handlers) {
        if (name === event) {
          answers.push(await handler(payload, ctx));
        }
      }

      return answers;
    },
    events: () => handlers.map(([event]) => event),
  };
}

/** A notice that keeps what it is asked. */
function recordingNotice(calls: unknown[]): AgentModelNotice {
  return {
    warn: (_ctx, fallback) => {
      calls.push(fallback);
    },
    forget: () => {
      calls.push("forget");
    },
  };
}

/** One reader that {@link readersOf} made. */
interface MadeReader {
  readonly pi: ExtensionAPI;
  readonly sources: AgentStartSources | undefined;
}

/** A maker of readers that answer with `read`, and the readers that it made. */
function readersOf(read: AgentStarts["read"]): {
  readonly create: (pi: ExtensionAPI, sources?: AgentStartSources) => AgentStarts;
  readonly made: MadeReader[];
} {
  const made: MadeReader[] = [];
  return {
    made,
    create: (pi, sources) => {
      made.push({ pi, sources });
      return { read };
    },
  };
}

const CTX = {
  mode: "rpc",
  cwd: "/project",
  isProjectTrusted: () => true,
} as unknown as ExtensionContext;

const CALL_ID = "call-1";

function callOf(input: Record<string, unknown>): object {
  return { type: "tool_call", toolCallId: CALL_ID, toolName: "subagent", input };
}

const HAIKU = "faux/claude-haiku-5-5";

/** A read that gives each task of the call the model `model` and `fallback`. */
function eachTask(model: string, fallback?: AgentModelFallback): AgentStarts["read"] {
  return ({ input }) =>
    Promise.resolve(
      (input as { tasks: Record<string, unknown>[] }).tasks.map((fields, index) => ({
        fields,
        index: index + 1,
        agents: [String(fields.agent)],
        asked: fields.model,
        model,
        fallback,
      })),
    );
}

/** The events of one Pi API, in the order of their handlers. */
const AROUND = ["session_start", "tool_call", "tool_result", "tool_call"];

/**
 * A main session whose hooks stand between its handlers. `seen` holds the input
 * that the hooks saw of each event.
 */
function sessionWithHooks(read: AgentStarts["read"]): {
  readonly main: HandlerPi;
  readonly seen: unknown[];
} {
  const main = handlerPi();
  const seen: unknown[] = [];
  const registerLast = registerAgentStarts(
    main.pi,
    recordingNotice([]),
    {},
    readersOf(read).create,
  );
  for (const event of ["tool_call", "tool_result"] as const) {
    main.pi.on(event as "tool_call", ({ input }) => {
      seen.push(structuredClone(input));
    });
  }

  registerLast();
  return { main, seen };
}

describe("registerAgentStarts", () => {
  test("blocks a call that would start an agent with only unknown tools", async () => {
    // arrange
    const main = handlerPi();
    const calls: unknown[] = [];
    const refusal = 'Agent "demo:bot" cannot start. Unknown tools: Missing.';
    const { create } = readersOf(() => Promise.resolve([{ refusal }]));
    registerAgentStarts(main.pi, recordingNotice(calls), {}, create)();

    // act
    const answers = await main.fire("tool_call", callOf({ agent: "demo:bot" }), CTX);

    // assert
    assert.deepStrictEqual(answers, [undefined, { block: true, reason: refusal }]);
    assert.deepStrictEqual(calls, []);
  });

  test("D-CPL4-05: a call warns of each of its fallbacks and is not refused", async () => {
    // arrange
    const main = handlerPi();
    const calls: unknown[] = [];
    const { create } = readersOf(eachTask(HAIKU, FALLBACK));
    registerAgentStarts(main.pi, recordingNotice(calls), {}, create)();

    // act
    const answers = await main.fire("tool_call", callOf({ tasks: [{}, {}] }), CTX);

    // assert
    assert.deepStrictEqual(answers, [undefined, undefined]);
    assert.deepStrictEqual(calls, [FALLBACK, FALLBACK]);
  });

  test("D-CPL4-05: a call warns of an agent whose model cannot be looked up and stays as it is", async () => {
    // arrange
    const main = handlerPi();
    const calls: unknown[] = [];
    const { create } = readersOf(() => Promise.resolve([UNREAD]));
    registerAgentStarts(main.pi, recordingNotice(calls), {}, create)();
    const input = { agent: "demo:reviewer", task: "Review." };

    // act
    await main.fire("tool_call", callOf(input), CTX);

    // assert
    assert.deepStrictEqual(calls, [UNREAD]);
    assert.deepStrictEqual(input, { agent: "demo:reviewer", task: "Review." });
  });

  test("D-CPL-08: a call gets the model in its fields, and every other field stays", async () => {
    // arrange
    const main = handlerPi();
    const { create } = readersOf(eachTask(HAIKU));
    registerAgentStarts(main.pi, recordingNotice([]), {}, create)();
    const input = {
      async: false,
      model: "opus",
      tasks: [{ agent: "a", task: "Review.", model: "haiku", label: "x" }, { agent: "b" }],
    };

    // act
    const answers = await main.fire("tool_call", callOf(input), CTX);

    // assert
    assert.deepStrictEqual(answers, [undefined, undefined]);
    assert.deepStrictEqual(input, {
      async: false,
      model: "opus",
      tasks: [
        { agent: "a", task: "Review.", model: HAIKU, label: "x" },
        { agent: "b", model: HAIKU },
      ],
    });
  });

  test("NFR-2: a read that fails leaves one debug line and lets the call run", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const main = handlerPi();
    const calls: unknown[] = [];
    const { create } = readersOf(() => Promise.reject(new SyntaxError("settings")));
    registerAgentStarts(main.pi, recordingNotice(calls), {}, create)();

    // act
    const answers = await main.fire("tool_call", callOf({}), CTX);

    // assert
    assert.deepStrictEqual(answers, [undefined, undefined]);
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(logged, [
      "[models] the models of a call's agents are not known: settings",
    ]);
  });

  test("D-CPL-08: a new session forgets what was shown and gives its children a handler without a warning", async () => {
    // arrange
    const main = handlerPi();
    const child = handlerPi();
    const calls: unknown[] = [];
    const slot = {};
    const { create, made } = readersOf(eachTask("faux/scripted", FALLBACK));
    registerAgentStarts(main.pi, recordingNotice(calls), slot, create)();
    const input = { tasks: [{ agent: "a" }] };
    const untrusted = { ...CTX, isProjectTrusted: () => false };

    // act
    await main.fire("session_start", { type: "session_start" }, untrusted);
    registerOfferedStarts(child.pi, slot)();
    await child.fire("tool_call", callOf(input), CTX);

    // assert
    assert.deepStrictEqual(calls, ["forget"]);
    assert.deepStrictEqual(input, { tasks: [{ agent: "a", model: "faux/scripted" }] });
    assert.deepStrictEqual(child.events(), AROUND);
    assert.deepStrictEqual(
      made.map(({ pi, sources }) => [pi === main.pi, sources?.projectTrusted]),
      [
        [true, undefined],
        [false, false],
      ],
    );
  });

  test("D-CPL4-04: the hooks see a call and its result as the model wrote them, and the tool gets the model", async () => {
    // arrange
    const { main, seen } = sessionWithHooks(eachTask(HAIKU));
    const input = { tasks: [{ agent: "a" }, { agent: "b", model: "opus" }] };
    const written = structuredClone(input);

    // act
    await main.fire("tool_call", callOf(input), CTX);
    await main.fire("tool_result", { toolCallId: CALL_ID, input }, CTX);

    // assert
    assert.deepStrictEqual(seen, [written, written]);
    assert.deepStrictEqual(input, {
      tasks: [
        { agent: "a", model: HAIKU },
        { agent: "b", model: HAIKU },
      ],
    });
  });

  test("D-CPL4-04: the hooks see the launch of a child as the model wrote its entry, also after the result", async () => {
    // arrange
    const { main, seen } = sessionWithHooks((event) =>
      event.toolName === "subagent" ? eachTask(HAIKU)(event, CTX) : Promise.resolve([]),
    );
    const input = { tasks: [{ agent: "a" }] };
    await main.fire("tool_call", callOf(input), CTX);
    await main.fire("tool_result", { toolCallId: CALL_ID, input }, CTX);

    // act
    await main.fire(
      "tool_call",
      {
        toolCallId: "launch-1",
        parentToolCallId: CALL_ID,
        toolName: "subagent_launch",
        input: { agent: "a", task: "Review.", model: HAIKU },
      },
      CTX,
    );

    // assert
    assert.deepStrictEqual(seen.at(-1), { agent: "a", task: "Review." });
  });

  test("D-CPL4-04: the hooks see the launch of each of two children of one agent with the model of its own task", async () => {
    // arrange
    const { main, seen } = sessionWithHooks((event) =>
      event.toolName === "subagent" ? eachTask(HAIKU)(event, CTX) : Promise.resolve([]),
    );
    const input = {
      tasks: [
        { agent: "a", task: "Review.", model: "haiku" },
        { agent: "a", task: "Plan." },
      ],
    };
    await main.fire("tool_call", callOf(input), CTX);
    const launch = (toolCallId: string, task: string): object => ({
      toolCallId,
      parentToolCallId: CALL_ID,
      toolName: "subagent_launch",
      input: { agent: "a", task, model: HAIKU },
    });

    // act
    await main.fire("tool_call", launch("launch-1", "Review."), CTX);
    await main.fire("tool_call", launch("launch-2", "Plan."), CTX);

    // assert
    assert.deepStrictEqual(seen.slice(-2), [
      { agent: "a", task: "Review.", model: "haiku" },
      { agent: "a", task: "Plan." },
    ]);
  });

  test("D-CPL4-04: a result of a call without a change keeps its own input", async () => {
    // arrange
    const { main } = sessionWithHooks(() => Promise.resolve([]));
    const input = { tasks: [{ agent: "a", model: HAIKU }] };
    await main.fire("tool_call", callOf(input), CTX);
    const result = { toolCallId: CALL_ID, input };

    // act
    await main.fire("tool_result", result, CTX);

    // assert
    assert.strictEqual(result.input, input);
  });

  test("D-CPL4-04: a new session forgets the changed calls", async () => {
    // arrange
    const { main } = sessionWithHooks(eachTask(HAIKU));
    const input = { tasks: [{ agent: "a" }] };
    await main.fire("tool_call", callOf(input), CTX);
    const result = { toolCallId: CALL_ID, input };

    // act
    await main.fire("session_start", { type: "session_start" }, CTX);
    await main.fire("tool_result", result, CTX);

    // assert
    assert.strictEqual(result.input, input);
  });

  test("T-04-32: a notice that throws leaves one debug line, and the hooks still see the result as the model wrote the call", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const main = handlerPi();
    const { create } = readersOf(eachTask(HAIKU, FALLBACK));
    const notice: AgentModelNotice = {
      warn: () => {
        throw new RangeError("stale");
      },
      forget: () => undefined,
    };
    registerAgentStarts(main.pi, notice, {}, create)();
    const input = { tasks: [{ agent: "a" }] };
    const result = { toolCallId: CALL_ID, input };

    // act
    const answers = await main.fire("tool_call", callOf(input), CTX);
    await main.fire("tool_result", result, CTX);

    // assert
    assert.deepStrictEqual(answers, [undefined, undefined]);
    assert.deepStrictEqual(result.input, { tasks: [{ agent: "a" }] });
    assert.deepStrictEqual(logged, ["[models] the models of a call's agents are not known: stale"]);
  });

  test("T-04-32: a result that cannot be copied leaves one debug line and keeps its input", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const main = handlerPi();
    registerAgentStarts(main.pi, recordingNotice([]), {}, readersOf(eachTask(HAIKU)).create)();
    await main.fire("tool_call", callOf({ tasks: [{ agent: "a" }] }), CTX);
    const input = { tasks: [() => undefined] };
    const result = { toolCallId: CALL_ID, input };

    // act
    await main.fire("tool_result", result, CTX);

    // assert
    assert.strictEqual(result.input, input);
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /could not be cloned/);
  });
});

describe("registerBackgroundAgentStarts", () => {
  test("D-CPL-08: a background child writes the model and shows no warning", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const child = handlerPi();
    const { create } = readersOf(eachTask("faux/scripted", FALLBACK));
    registerBackgroundAgentStarts(child.pi, create)();
    const input = { tasks: [{ agent: "a" }] };

    // act
    const answers = await child.fire("tool_call", callOf(input), CTX);

    // assert
    assert.deepStrictEqual(answers, [undefined, undefined]);
    assert.deepStrictEqual(input, { tasks: [{ agent: "a", model: "faux/scripted" }] });
    assert.deepStrictEqual(child.events(), AROUND);
    assert.deepStrictEqual(logged, []);
  });
});

describe("registerAgentDiscovery", () => {
  test("reads the prompt only for a selected companion and preserves earlier instructions", async () => {
    // arrange
    const main = handlerPi();
    const prompts: string[] = [];
    let own = false;
    registerAgentDiscovery(
      main.pi,
      (name) => Promise.resolve(own && name === "subagent"),
      (prompt) => {
        prompts.push(prompt);
        return Promise.resolve(prompt === "empty" ? undefined : "Agents");
      },
    );
    const sections = { prior: "Earlier" };
    const selectedTools: string[] = [];
    const start = async (text: string, forceSystemPrompt?: string) => {
      await main.fire("input", { source: "rpc", text }, CTX);
      return main.fire(
        "before_agent_start",
        {
          messageType: "user",
          prompt: "Expanded text",
          systemPrompt: "Earlier",
          systemPromptOptions: { sections, selectedTools, forceSystemPrompt },
        },
        CTX,
      );
    };

    // act
    const inactive = await start("inactive");
    selectedTools.push("subagent");
    const foreign = await start("foreign");
    own = true;
    const empty = await start("empty");
    const forced = await start("list", "Earlier");
    const listed = await start("request");

    // assert
    assert.deepStrictEqual(prompts, ["empty", "list", "request"]);
    assert.deepStrictEqual(
      [inactive, foreign, empty, listed],
      [[undefined], [undefined], [undefined], [undefined]],
    );
    assert.deepStrictEqual(forced, [{ systemPrompt: "Earlier\n\nAgents" }]);
    assert.deepStrictEqual(sections, { prior: "Earlier", plugin_agents: "Agents" });
  });

  test("does not treat a custom message or extension input as an explicit mention", async () => {
    // arrange
    const main = handlerPi();
    const prompts: string[] = [];
    registerAgentDiscovery(
      main.pi,
      () => Promise.resolve(true),
      (prompt) => {
        prompts.push(prompt);
        return Promise.resolve(undefined);
      },
    );
    const systemPromptOptions = { selectedTools: ["subagent"], sections: {} };

    // act
    await main.fire("input", { source: "interactive", text: "earlier" }, CTX);
    await main.fire("before_agent_start", { messageType: "custom", systemPromptOptions }, CTX);
    await main.fire("input", { source: "extension", text: "generated" }, CTX);
    await main.fire("before_agent_start", { messageType: "user", systemPromptOptions }, CTX);

    // assert
    assert.deepStrictEqual(prompts, ["", ""]);
  });
});
