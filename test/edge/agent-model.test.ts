import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createAgentModelNotice,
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

const RPC = { mode: "rpc" } as ExtensionContext;

/** One warning diagnostic as an RPC client receives it. */
function warningOf(header: string, line: string): Record<string, unknown> {
  return {
    schemaVersion: 1,
    kind: "diagnostic",
    origin: { kind: "hook" },
    severity: "warning",
    needsReload: false,
    header,
    lines: [line],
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

  test("D-CPL4-05: the same agent and value warn once, and another value warns again", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, { ...FALLBACK, written: "gpt-6" });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-5".'),
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-6".'),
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
    assert.strictEqual(entries.length, 2);
  });

  test("D-CPL4-05: the warning shows a hidden character of an agent's name by its code point", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...FALLBACK, agent: "demo\u001b[31m" });

    // assert
    const [entry] = entries as { header: string }[];
    assert.doesNotMatch(entry?.header ?? "", /\p{Cc}/u);
    assert.match(entry?.header ?? "", /^The agent demo.*\[31m runs on this session's model\.$/);
  });

  test("T-04-39: the warning cuts a long name of an agent", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...FALLBACK, agent: "a".repeat(5_000) });

    // assert
    const [entry] = entries as { header: string }[];
    assert.ok((entry?.header.length ?? 0) < 300);
  });

  test("NFR-2: a notice that cannot be shown leaves one debug line and does not throw", (t) => {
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

    // assert
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /agent model warning not shown/);
  });
});

type Handler = (event: unknown, ctx: ExtensionContext) => unknown;

/** A Pi API that keeps its handlers. */
interface HandlerPi {
  readonly pi: ExtensionAPI;
  readonly fire: (event: string, payload: unknown, ctx: ExtensionContext) => Promise<unknown>;
  readonly events: () => readonly string[];
}

function handlerPi(): HandlerPi {
  const handlers = new Map<string, Handler>();
  return {
    pi: {
      on: (event: string, handler: Handler) => {
        handlers.set(event, handler);
      },
    } as unknown as ExtensionAPI,
    fire: async (event, payload, ctx) => await handlers.get(event)?.(payload, ctx),
    events: () => [...handlers.keys()],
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
  readonly sources: AgentStartSources;
}

/** A maker of readers that answer with `read`, and the readers that it made. */
function readersOf(read: AgentStarts["read"]): {
  readonly create: (pi: ExtensionAPI, sources: AgentStartSources) => AgentStarts;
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

function callOf(input: Record<string, unknown>): object {
  return { type: "tool_call", toolName: "subagent", input };
}

/** A read that gives each task of the call the model `model` and `fallback`. */
function eachTask(model: string | undefined, fallback?: AgentModelFallback): AgentStarts["read"] {
  return ({ input }) =>
    Promise.resolve(
      (input as { tasks: Record<string, unknown>[] }).tasks.map((fields) => ({
        fields,
        model,
        fallback,
      })),
    );
}

const KNOWN = (): boolean => true;

describe("registerAgentStarts", () => {
  test("D-CPL4-05: a call warns of each of its fallbacks and is not refused", async () => {
    // arrange
    const main = handlerPi();
    const calls: unknown[] = [];
    const { create } = readersOf(eachTask(undefined, FALLBACK));
    registerAgentStarts(main.pi, recordingNotice(calls), KNOWN, {}, create);

    // act
    const answer = await main.fire("tool_call", callOf({ tasks: [{}, {}] }), CTX);

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(calls, [FALLBACK, FALLBACK]);
  });

  test("D-CPL4-09: a call gets the model in its fields, and every other field stays", async () => {
    // arrange
    const main = handlerPi();
    const { create } = readersOf(eachTask("faux/claude-haiku-5-5"));
    registerAgentStarts(main.pi, recordingNotice([]), KNOWN, {}, create);
    const input = {
      async: false,
      model: "opus",
      tasks: [{ agent: "a", task: "Review.", model: "haiku", label: "x" }, { agent: "b" }],
    };

    // act
    const answer = await main.fire("tool_call", callOf(input), CTX);

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(input, {
      async: false,
      model: "opus",
      tasks: [
        { agent: "a", task: "Review.", model: "faux/claude-haiku-5-5", label: "x" },
        { agent: "b", model: "faux/claude-haiku-5-5" },
      ],
    });
  });

  test("D-CPL4-09: a start without a model for it keeps its fields as they are", async () => {
    // arrange
    const main = handlerPi();
    const { create } = readersOf(eachTask(undefined));
    registerAgentStarts(main.pi, recordingNotice([]), KNOWN, {}, create);
    const input = { tasks: [{ agent: "a", model: "haiku" }, { agent: "b" }] };

    // act
    await main.fire("tool_call", callOf(input), CTX);

    // assert
    assert.deepStrictEqual(input, { tasks: [{ agent: "a", model: "haiku" }, { agent: "b" }] });
  });

  test("NFR-2: a read that fails leaves one debug line and lets the call run", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const main = handlerPi();
    const calls: unknown[] = [];
    const { create } = readersOf(() => Promise.reject(new SyntaxError("settings")));
    registerAgentStarts(main.pi, recordingNotice(calls), KNOWN, {}, create);

    // act
    const answer = await main.fire("tool_call", callOf({}), CTX);

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(calls, []);
    assert.deepStrictEqual(logged, [
      "[models] the models of a call's agents are not known: settings",
    ]);
  });

  test("D-CPL4-09: a new session forgets what was shown and gives its children a handler without a warning", async () => {
    // arrange
    const main = handlerPi();
    const child = handlerPi();
    const calls: unknown[] = [];
    const slot = {};
    const { create, made } = readersOf(eachTask("faux/scripted", FALLBACK));
    registerAgentStarts(main.pi, recordingNotice(calls), () => false, slot, create);
    const input = { tasks: [{ agent: "a" }] };

    // act
    await main.fire("session_start", { type: "session_start" }, CTX);
    registerOfferedStarts(child.pi, slot);
    await child.fire("tool_call", callOf(input), CTX);

    // assert
    assert.deepStrictEqual(calls, ["forget"]);
    assert.deepStrictEqual(input, { tasks: [{ agent: "a", model: "faux/scripted" }] });
    assert.deepStrictEqual(child.events(), ["tool_call"]);
    assert.deepStrictEqual(
      made.map(({ pi, sources: { childrenKnow, place } }) => [
        pi === main.pi,
        childrenKnow(),
        place,
      ]),
      [
        [true, false, undefined],
        [false, true, { cwd: "/project", projectTrusted: true }],
      ],
    );
  });
});

describe("registerBackgroundAgentStarts", () => {
  test("D-CPL4-09: a background child writes the model and shows no warning", async () => {
    // arrange
    const child = handlerPi();
    const { create, made } = readersOf(eachTask("faux/scripted", FALLBACK));
    registerBackgroundAgentStarts(child.pi, create);
    const input = { tasks: [{ agent: "a" }] };

    // act
    const answer = await child.fire("tool_call", callOf(input), CTX);

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(input, { tasks: [{ agent: "a", model: "faux/scripted" }] });
    assert.deepStrictEqual(child.events(), ["tool_call"]);
    assert.deepStrictEqual(
      made.map(({ sources }) => sources.childrenKnow()),
      [true],
    );
  });
});
