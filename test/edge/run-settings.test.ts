import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import {
  judgedToolCall,
  registerRunSettings,
  registerRunSettingsEarly,
} from "../../extensions/pi-claude-marketplace/edge/run-settings.ts";
import { createToolLimitJudge } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { piModel } from "../platform/pi-model-seed.ts";

import type { SessionBranch } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type { ToolLimitJudge } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";
import type { PluginNamesCache } from "../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type {
  AgentSettledEvent,
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  MessageStartEvent,
  ModelSelectEvent,
  PiModel,
  SessionStartEvent,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/** A plugin name table that the judge may not read. */
function idleNames(): Pick<PluginNamesCache, "get"> {
  return mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
}

type Listener<E, R = void> = (event: E, ctx: ExtensionContext) => R;

/**
 * A run record that writes each call it gets to `calls`, and runs `fault`
 * after each call when a case passes one. An async step of the record runs
 * `fault` as a rejection. Its limits are `limits`, and `agentLimitLost`
 * answers whether they were too large for the variable. A session start keeps
 * its lookup in `lookups`.
 */
function recordingRecord(
  fault?: () => never,
  limits: readonly string[] = [],
  agentLimitLost = false,
): {
  readonly record: RunRecord;
  readonly calls: string[];
  readonly lookups: Parameters<RunRecord["sessionStarted"]>[2][];
} {
  const calls: string[] = [];
  const lookups: Parameters<RunRecord["sessionStarted"]>[2][] = [];
  const called = (call: string): void => {
    calls.push(call);
    fault?.();
  };

  const calledAsync = (call: string): Promise<void> => {
    try {
      called(call);
      return Promise.resolve();
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- NFR-2: the fault may be a value that is no Error
      return Promise.reject(err);
    }
  };

  return {
    record: {
      expect: (text) => {
        called(`expect ${text}`);
      },
      messageStarted: (text, model) =>
        calledAsync(`message started ${text} on ${model?.id ?? "no model"}`),
      start: () => {
        called("start");
      },
      settle: (model) => calledAsync(`settle on ${model?.id ?? "no model"}`),
      sessionStarted: (branch, model, lookup) => {
        lookups.push(lookup);
        return calledAsync(
          `session started with ${String(branch.length)} entries on ${model?.id ?? "no model"}`,
        );
      },
      inputArrived: (queued) => {
        called(`input arrived, queued ${String(queued)}`);
      },
      runStarting: (prompt, model) =>
        calledAsync(`run starting ${prompt ?? "with no prompt"} on ${model?.id ?? "no model"}`),
      modelSelected: (model) => {
        called(`model selected ${model.id}`);
      },
      limits: () => limits,
      agentLimitLost: () => agentLimitLost,
    },
    calls,
    lookups,
  };
}

/** A listener that runs the captured one, and fails when none was captured. */
function capturedListener<E, R = void>(
  captured: { readonly value: Listener<E, R> | undefined },
  name: string,
): Listener<E, R> {
  return (event, ctx) => {
    if (captured.value === undefined) {
      throw new Error(`the handler registered no ${name} listener`);
    }

    return captured.value(event, ctx);
  };
}

type ToolCallListener = Listener<ToolCallEvent, Promise<ToolCallEventResult | undefined>>;

/** A judge that no case may reach. */
function idleJudge(): ToolLimitJudge {
  return mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
}

/**
 * A judge that the handler may only ask, once, whether the load inherited
 * limits, which it did not.
 */
function quietJudge(): ToolLimitJudge {
  const judge = idleJudge();
  when(() => judge.inheritsLimits())
    .thenReturn(false)
    .times(1);
  return judge;
}

/** Registers the late handlers on a strict Pi mock, in order, and captures their listeners. */
function register(
  record: RunRecord,
  judge: ToolLimitJudge = idleJudge(),
): {
  readonly pi: ExtensionAPI;
  readonly messageStart: Listener<MessageStartEvent, Promise<void>>;
  readonly settled: Listener<AgentSettledEvent, Promise<void>>;
  readonly runStart: Listener<BeforeAgentStartEvent, Promise<void>>;
  readonly modelSelect: Listener<ModelSelectEvent>;
  readonly toolCall: ToolCallListener;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const messageStart = It.willCapture<Listener<MessageStartEvent, Promise<void>>>("message start");
  const settled = It.willCapture<Listener<AgentSettledEvent, Promise<void>>>("agent settled");
  const runStart =
    It.willCapture<Listener<BeforeAgentStartEvent, Promise<void>>>("before agent start");
  const modelSelect = It.willCapture<Listener<ModelSelectEvent>>("model select");
  const toolCall = It.willCapture<ToolCallListener>("tool call");
  when(() => {
    pi.on("message_start", messageStart);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("agent_settled", settled);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("before_agent_start", runStart);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("model_select", modelSelect);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("tool_call", toolCall);
  })
    .thenReturn()
    .times(1);
  registerRunSettings(pi, record, judge);
  return {
    pi,
    messageStart: capturedListener(messageStart, "message start"),
    settled: capturedListener(settled, "agent settled"),
    runStart: capturedListener(runStart, "before agent start"),
    modelSelect: capturedListener(modelSelect, "model select"),
    toolCall: capturedListener(toolCall, "tool call"),
  };
}

/** Registers the early handlers on a strict Pi mock and captures their listeners. */
function registerEarly(
  record: RunRecord,
  judge: ToolLimitJudge = idleJudge(),
): {
  readonly pi: ExtensionAPI;
  readonly sessionStart: Listener<SessionStartEvent, Promise<void>>;
  readonly input: Listener<InputEvent, InputEventResult>;
  readonly toolCall: ToolCallListener;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const sessionStart = It.willCapture<Listener<SessionStartEvent, Promise<void>>>("session start");
  const input = It.willCapture<Listener<InputEvent, InputEventResult>>("input");
  const toolCall = It.willCapture<ToolCallListener>("early tool call");
  when(() => {
    pi.on("session_start", sessionStart);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("input", input);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("tool_call", toolCall);
  })
    .thenReturn()
    .times(1);
  registerRunSettingsEarly(pi, record, judge);
  return {
    pi,
    sessionStart: capturedListener(sessionStart, "session start"),
    input: capturedListener(input, "input"),
    toolCall: capturedListener(toolCall, "early tool call"),
  };
}

/** A context that a run start reads its model from once. */
function runContext(model: PiModel | undefined): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.model)
    .thenReturn(model)
    .times(1);
  return ctx;
}

function userRunStart(prompt: string): BeforeAgentStartEvent {
  return {
    type: "before_agent_start",
    messageType: "user",
    prompt,
    systemPrompt: "",
    systemPromptOptions: {},
  } as BeforeAgentStartEvent;
}

const CUSTOM_START_FIELDS = {
  type: "before_agent_start",
  messageType: "custom",
  message: { role: "custom", customType: "note", content: "go", display: false, timestamp: 1 },
  systemPrompt: "",
  systemPromptOptions: {},
} as BeforeAgentStartEvent;

// The custom start also holds a prompt, so a handler that reads `prompt`
// whatever the message type passes it on.
const customStartWithPrompt = { ...CUSTOM_START_FIELDS, prompt: "<skill>review</skill>" };
const CUSTOM_RUN_START: BeforeAgentStartEvent = customStartWithPrompt;

function input(streamingBehavior?: "steer" | "followUp"): InputEvent {
  return streamingBehavior === undefined
    ? { type: "input", text: "go", source: "rpc" }
    : { type: "input", text: "go", source: "rpc", streamingBehavior };
}

const FAUX = piModel(true);
const HAIKU: PiModel = { ...piModel(true), id: "claude-haiku-5-5" };

const MODEL_SELECTED: ModelSelectEvent = {
  type: "model_select",
  model: piModel(true),
  previousModel: undefined,
  source: "set",
};

/** A context whose session branch and model a session start reads once. */
function branchContext(branch: SessionBranch, model?: PiModel): ExtensionContext {
  const sessionManager = mock<ExtensionContext["sessionManager"]>({
    exactParams: true,
    name: "session manager",
  });
  when(() => sessionManager.getBranch())
    .thenReturn(branch)
    .times(1);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.sessionManager)
    .thenReturn(sessionManager)
    .times(1);
  when(() => ctx.model)
    .thenReturn(model)
    .times(1);
  return ctx;
}

const STARTED: SessionStartEvent = { type: "session_start", reason: "startup" };

const OPEN_ENTRY: SessionBranch[number] = {
  type: "custom",
  id: "e1",
  parentId: null,
  timestamp: "2026-12-16T00:00:00Z",
  customType: "claude-run-settings",
  data: { state: "open", restore: "medium", set: "high" },
};

/** A context that a user message start reads its model from once. */
function modelContext(model: PiModel | undefined): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.model)
    .thenReturn(model)
    .times(1);
  return ctx;
}

function userMessage(content: string | { type: "text"; text: string }[]): MessageStartEvent {
  return { type: "message_start", message: { role: "user", content, timestamp: 1 } };
}

const SETTLED: AgentSettledEvent = { type: "agent_settled", aborted: false };

for (const { label, content } of [
  { label: "string content", content: "<skill>review</skill>" },
  {
    label: "text parts, joined with no separator",
    content: [
      { type: "text" as const, text: "<skill>" },
      { type: "text" as const, text: "review</skill>" },
    ],
  },
]) {
  test(`FMRUN-01: passes the ${label} of a user message to the record`, async () => {
    // arrange
    const { record, calls } = recordingRecord();
    const ctx = modelContext(piModel(true));
    const { pi, messageStart } = register(record);

    // act
    await messageStart(userMessage(content), ctx);

    // assert
    assert.deepStrictEqual(calls, ["message started <skill>review</skill> on faux-1"]);
    verify(pi);
    verify(ctx);
  });
}

test("FMRUN-01: leaves out the image parts of a user message", async () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = modelContext(undefined);
  const { messageStart } = register(record);
  const event: MessageStartEvent = {
    type: "message_start",
    message: {
      role: "user",
      content: [
        { type: "text", text: "look" },
        { type: "image", data: "a", mimeType: "image/png" },
      ],
      timestamp: 1,
    },
  };

  // act
  await messageStart(event, ctx);

  // assert
  assert.deepStrictEqual(calls, ["message started look on no model"]);
  verify(ctx);
});

test("FMRUN-01: an assistant message start reaches no record", async () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { messageStart } = register(record);
  const event: MessageStartEvent = {
    type: "message_start",
    message: {
      role: "assistant",
      content: [],
      api: "faux",
      provider: "faux",
      model: "faux-1",
      usage: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
      stopReason: "stop",
      timestamp: 1,
    },
  };

  // act
  await messageStart(event, ctx);

  // assert
  assert.deepStrictEqual(calls, []);
});

test("FMRUN-03: closes the record at the end of the run on the session's model", async () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = modelContext(piModel(true));
  const { settled } = register(record);

  // act
  await settled(SETTLED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["settle on faux-1"]);
  verify(ctx);
});

test("NFR-2: a message start whose record rejects returns with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record, calls } = recordingRecord(() => {
    throw new RangeError("no level");
  });
  const ctx = modelContext(undefined);
  const { messageStart } = register(record);

  // act
  await messageStart(userMessage("go"), ctx);

  // assert
  assert.deepStrictEqual(calls, ["message started go on no model"]);
  verify(ctx);
  assert.deepStrictEqual(diagnostics, ["[run-settings] message_start failed: RangeError"]);
});

test("NFR-2: an end of the run whose record rejects with a value that is no Error returns with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record, calls } = recordingRecord(() => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: a thrown value that is no Error
    throw "lost";
  });
  const ctx = modelContext(undefined);
  const { settled } = register(record);

  // act
  await settled(SETTLED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["settle on no model"]);
  assert.deepStrictEqual(diagnostics, ["[run-settings] agent_settled failed: string"]);
});

test("FMRUN-03 / D-RG7-04: a session start passes the session branch and model to the record and awaits it", async () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = branchContext([OPEN_ENTRY], HAIKU);
  const { pi, sessionStart } = registerEarly(record);

  // act
  await sessionStart(STARTED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["session started with 1 entries on claude-haiku-5-5"]);
  verify(pi);
  verify(ctx);
});

test("NFR-2: a session start whose record rejects resolves with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record, calls } = recordingRecord(() => {
    throw new TypeError("no branch");
  });
  const ctx = branchContext([]);
  const { sessionStart } = registerEarly(record);

  // act
  await sessionStart(STARTED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["session started with 0 entries on no model"]);
  assert.deepStrictEqual(diagnostics, ["[run-settings] session_start failed: TypeError"]);
});

/**
 * The lookup that a session start passes to the record, over a registry that
 * finds `found` for the provider and the id of `FAUX`, and that has a
 * key for it when `keyed` holds. The registry is read only through the lookup.
 */
async function sessionLookup(
  found: PiModel | undefined,
  keyed?: boolean,
): Promise<Parameters<RunRecord["sessionStarted"]>[2]> {
  const { record, lookups } = recordingRecord();
  const registry = mock<ExtensionContext["modelRegistry"]>({
    exactParams: true,
    name: "model registry",
  });
  when(() => registry.find(FAUX.provider, FAUX.id))
    .thenReturn(found)
    .times(1);
  if (found !== undefined && keyed !== undefined) {
    when(() => registry.hasConfiguredAuth(It.matches((model) => model === found)))
      .thenReturn(keyed)
      .times(1);
  }

  const ctx = branchContext([OPEN_ENTRY], HAIKU);
  when(() => ctx.modelRegistry)
    .thenReturn(registry)
    // The lookup reads the registry again to check the key of a model it found.
    .times(found === undefined ? 1 : 2);
  const { sessionStart } = registerEarly(record);
  await sessionStart(STARTED, ctx);
  const [lookup] = lookups;
  assert.ok(lookup !== undefined, "the record got no lookup");
  return lookup;
}

for (const { label, found, keyed, model } of [
  { label: "a model of the registry with a key", found: FAUX, keyed: true, model: FAUX },
  { label: "no model for a model of the registry without a key", found: FAUX, keyed: false },
  { label: "no model for a model that the registry does not hold", found: undefined },
]) {
  test(`D-RG7-04 / T-07-07: the lookup of a session start gives ${label}`, async () => {
    // arrange
    const lookup = await sessionLookup(found, keyed);

    // act
    const result = lookup({ provider: "faux", id: "faux-1" });

    // assert
    assert.strictEqual(result, model);
  });
}

for (const { label, behavior, idle, queued } of [
  { label: "an idle input", behavior: undefined, idle: true, queued: false },
  { label: "a steer", behavior: "steer" as const, idle: undefined, queued: true },
  { label: "a follow-up", behavior: "followUp" as const, idle: undefined, queued: true },
  { label: "an input with no delivery mode during a run", idle: false, queued: true },
]) {
  test(`FMRUN-03: ${label} reaches the record as queued ${String(queued)} and continues`, () => {
    // arrange
    const { record, calls } = recordingRecord();
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    if (idle !== undefined) {
      when(() => ctx.isIdle())
        .thenReturn(idle)
        .times(1);
    }

    const { pi, input: inputListener } = registerEarly(record);

    // act
    const outcome = inputListener(input(behavior), ctx);

    // assert
    assert.deepStrictEqual(outcome, { action: "continue" });
    assert.deepStrictEqual(calls, [`input arrived, queued ${String(queued)}`]);
    verify(pi);
    verify(ctx);
  });
}

test("FMRUN-03: a run that a user prompt starts passes the prompt and the model to the record", async () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = runContext(piModel(true));
  const { runStart } = register(record);

  // act
  await runStart(userRunStart("<skill>review</skill>"), ctx);

  // assert
  assert.deepStrictEqual(calls, ["run starting <skill>review</skill> on faux-1"]);
  verify(ctx);
});

test("FMRUN-03: a run that a custom message starts passes no prompt to the record", async () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = runContext(undefined);
  const { runStart } = register(record);

  // act
  await runStart(CUSTOM_RUN_START, ctx);

  // assert
  assert.deepStrictEqual(calls, ["run starting with no prompt on no model"]);
});

test("NFR-2: a run start whose record rejects returns with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record } = recordingRecord(() => {
    throw new TypeError("no level");
  });
  const ctx = runContext(undefined);
  const { runStart } = register(record);

  // act
  await runStart(userRunStart("go"), ctx);

  // assert
  assert.deepStrictEqual(diagnostics, ["[run-settings] before_agent_start failed: TypeError"]);
});

test("D-RG5-02: a model switch reaches the record", () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = runContext(FAUX);
  const { pi, modelSelect } = register(record);

  // act
  modelSelect(MODEL_SELECTED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["model selected faux-1"]);
  verify(ctx);
  verify(pi);
});

for (const { cause, live } of [
  { cause: "a hook restored the previous model", live: HAIKU },
  { cause: "the live provider differs", live: { ...FAUX, provider: "other" } },
  { cause: "the session has no live model", live: undefined },
]) {
  test(`the record ignores a stale model selection when ${cause}`, () => {
    // arrange
    const { record, calls } = recordingRecord();
    const ctx = runContext(live);
    const { pi, modelSelect } = register(record);

    // act
    modelSelect({ ...MODEL_SELECTED, previousModel: HAIKU }, ctx);

    // assert
    assert.deepStrictEqual(calls, []);
    verify(ctx);
    verify(pi);
  });
}

test("NFR-2: a model switch whose record throws returns with one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record } = recordingRecord(() => {
    throw new RangeError("no level");
  });
  const ctx = runContext(FAUX);
  const { pi, modelSelect } = register(record);

  // act
  modelSelect(MODEL_SELECTED, ctx);

  // assert
  assert.deepStrictEqual(diagnostics, ["[run-settings] model_select failed: RangeError"]);
  verify(ctx);
  verify(pi);
});

const WRITE_CALL: ToolCallEvent = {
  type: "tool_call",
  toolCallId: "call-1",
  toolName: "write",
  input: { path: "notes.txt", content: "changed" },
};

const WRITE_REFUSAL: ToolCallEventResult = {
  block: true,
  reason: "Permission to use Write has been denied.",
};

test("FMRUN-02: a tool call while the record holds no limit reads nothing and is left", async () => {
  // arrange
  const { record } = recordingRecord();
  const judge = quietJudge();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(WRITE_CALL, ctx);

  // assert
  assert.strictEqual(outcome, undefined);
  verify(pi);
  verify(judge);
  verify(ctx);
});

test("FMRUN-02: a tool call under the record's limits gets the judge's answer", async () => {
  // arrange
  const { record } = recordingRecord(undefined, ["Write", "Bash"]);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => judge.late(WRITE_CALL, ctx, ["Write", "Bash"], false))
    .thenResolve(WRITE_REFUSAL)
    .times(1);
  const { toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(WRITE_CALL, ctx);

  // assert
  assert.deepStrictEqual(outcome, WRITE_REFUSAL);
  verify(judge);
  verify(ctx);
});

test("FMRUN-02: a tool call that the judge leaves is left", async () => {
  // arrange
  const { record } = recordingRecord(undefined, ["Bash"]);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => judge.late(WRITE_CALL, ctx, ["Bash"], false))
    .thenResolve(undefined)
    .times(1);
  const { toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(WRITE_CALL, ctx);

  // assert
  assert.strictEqual(outcome, undefined);
  verify(judge);
});

for (const mode of ["tui", "print", "json", "rpc"] as const) {
  test(`D-RG5-03: a limited call in ${mode} mode is refused`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const { record } = recordingRecord(undefined, ["Write"]);
    const ctx = new Proxy(mock<ExtensionContext>({ exactParams: true, name: "context" }), {
      get(target, property, receiver): unknown {
        return property === "mode" ? mode : Reflect.get(target, property, receiver);
      },
    });
    const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
    when(() => judge.late(WRITE_CALL, ctx, ["Write"], false))
      .thenResolve(WRITE_REFUSAL)
      .times(1);
    const { toolCall } = register(record, judge);

    // act
    const outcome = await toolCall(WRITE_CALL, ctx);

    // assert
    assert.deepStrictEqual(outcome, WRITE_REFUSAL);
    assert.deepStrictEqual(diagnostics, []);
    verify(judge);
  });
}

test("NFR-2: a judge that throws refuses the call while a limit is open, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record } = recordingRecord(undefined, ["Bash"]);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => judge.late(WRITE_CALL, ctx, ["Bash"], false))
    .thenReject(new TypeError("no tools"))
    .times(1);
  const { toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(WRITE_CALL, ctx);

  // assert
  assert.deepStrictEqual(outcome, WRITE_REFUSAL);
  assert.deepStrictEqual(diagnostics, ["[run-settings] tool_call of write failed: TypeError"]);
  verify(judge);
});

test("NFR-2: a judge that throws a value that is no Error refuses the call by the name the model called", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record } = recordingRecord(undefined, ["Agent"]);
  const call: ToolCallEvent = {
    type: "tool_call",
    toolCallId: "call-2",
    toolName: "subagent",
    input: { agent: "runner", task: "go" },
  };
  const judge: ToolLimitJudge = {
    early: () => Promise.resolve(undefined),
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- NFR-2: a rejected value that is no Error
    late: () => Promise.reject("lost"),
    inheritsLimits: () => false,
  };
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(call, ctx);

  // assert
  assert.deepStrictEqual(outcome, {
    block: true,
    reason: "Permission to use subagent has been denied.",
  });
  assert.deepStrictEqual(diagnostics, ["[run-settings] tool_call of subagent failed: string"]);
});

const MCP_CALL: ToolCallEvent = {
  type: "tool_call",
  toolCallId: "call-3",
  toolName: "mcp__plugin_demo_srv__pong",
  input: {},
};

const MCP_REFUSAL: ToolCallEventResult = {
  block: true,
  reason: "Error: No such tool available: mcp__plugin_demo_srv__pong",
};

test("FMRUN-02: an early tool call while the record holds no limit reads nothing and is left", async () => {
  // arrange
  const { record } = recordingRecord();
  const judge = quietJudge();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { pi, toolCall } = registerEarly(record, judge);

  // act
  const outcome = await toolCall(MCP_CALL, ctx);

  // assert
  assert.strictEqual(outcome, undefined);
  verify(pi);
  verify(judge);
  verify(ctx);
});

test("D-RG5-03: an early tool call under the record's limits gets the early judge's answer", async () => {
  // arrange
  const { record } = recordingRecord(undefined, ["mcp__plugin_demo_srv__pong"]);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => judge.early(MCP_CALL, ctx, ["mcp__plugin_demo_srv__pong"]))
    .thenResolve(MCP_REFUSAL)
    .times(1);
  const { toolCall } = registerEarly(record, judge);

  // act
  const outcome = await toolCall(MCP_CALL, ctx);

  // assert
  assert.deepStrictEqual(outcome, MCP_REFUSAL);
  verify(judge);
  verify(ctx);
});

test("NFR-2: an early judge that throws refuses the call while a limit is open, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record } = recordingRecord(undefined, ["mcp__plugin_demo_srv__pong"]);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => judge.early(MCP_CALL, ctx, ["mcp__plugin_demo_srv__pong"]))
    .thenReject(new RangeError("no session"))
    .times(1);
  const { toolCall } = registerEarly(record, judge);

  // act
  const outcome = await toolCall(MCP_CALL, ctx);

  // assert
  assert.deepStrictEqual(outcome, {
    block: true,
    reason: "Permission to use mcp__plugin_demo_srv__pong has been denied.",
  });
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] tool_call of mcp__plugin_demo_srv__pong failed: RangeError",
  ]);
});

test("FMRUN-02: a write call under only an MCP limit reads no tool list in either handler", async () => {
  // arrange
  const { record } = recordingRecord(undefined, ["mcp__plugin_demo_srv__pong"]);
  const tools = mock<ExtensionAPI>({ exactParams: true, name: "Pi tools" });
  const judge = createToolLimitJudge(tools, idleNames(), { kind: "none" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const early = registerEarly(record, judge);
  const late = register(record, judge);

  // act
  const outcomes = [await early.toolCall(WRITE_CALL, ctx), await late.toolCall(WRITE_CALL, ctx)];

  // assert
  assert.deepStrictEqual(outcomes, [undefined, undefined]);
  verify(tools);
  verify(ctx);
});

const READ_CALL: ToolCallEvent = {
  type: "tool_call",
  toolCallId: "call-4",
  toolName: "read",
  input: { path: "notes.txt" },
};

for (const { label, inherited, call, refusal } of [
  {
    label: "an inherited Write refuses a write call with the child text",
    inherited: { kind: "rules", rules: ["Write"] } as const,
    call: WRITE_CALL,
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: write. write is disabled for this session, in subagents as well as here.",
    },
  },
  {
    label: "an unreadable inherited value refuses a read call",
    inherited: { kind: "unreadable" } as const,
    call: READ_CALL,
    refusal: {
      block: true,
      reason: "The inherited tool limits cannot be read, so every tool call is refused.",
    },
  },
]) {
  test(`D-RG5-07: through the early handler of a child with no open record, ${label}`, async () => {
    // arrange
    const { record } = recordingRecord();
    const tools = mock<ExtensionAPI>({ exactParams: true, name: "Pi tools" });
    const judge = createToolLimitJudge(tools, idleNames(), inherited);
    const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
    const { toolCall } = registerEarly(record, judge);

    // act
    const outcome = await toolCall(call, ctx);

    // assert
    assert.deepStrictEqual(outcome, refusal);
    verify(tools);
    verify(ctx);
  });
}

test("D-RG5-07: through the late handler of a child with no open record, an inherited Bash(rm *) refuses rm -f x", async () => {
  // arrange
  const { record } = recordingRecord();
  const tools = mock<ExtensionAPI>({ exactParams: true, name: "Pi tools" });
  const judge = createToolLimitJudge(tools, idleNames(), { kind: "rules", rules: ["Bash(rm *)"] });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn("/project")
    .times(1);
  const { toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(
    { type: "tool_call", toolCallId: "call-5", toolName: "bash", input: { command: "rm -f x" } },
    ctx,
  );

  // assert
  assert.deepStrictEqual(outcome, {
    block: true,
    reason: "Permission to use Bash with command rm -f x has been denied.",
  });
  verify(tools);
  verify(ctx);
});

test("D-RG5-07: the late handler passes whether the open record lost its limits to the judge", async () => {
  // arrange
  const { record } = recordingRecord(undefined, ["Write"], true);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => judge.late(WRITE_CALL, ctx, ["Write"], true))
    .thenResolve(undefined)
    .times(1);
  const { toolCall } = register(record, judge);

  // act
  const outcome = await toolCall(WRITE_CALL, ctx);

  // assert
  assert.strictEqual(outcome, undefined);
  verify(judge);
});

test("D-RG6-04: judgedToolCall with no rule and no inherited limit decides nothing", async () => {
  // arrange
  const decide = mock<() => Promise<ToolCallEventResult | undefined>>({
    exactParams: true,
    name: "decide",
  });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const handler = judgedToolCall(() => [], quietJudge(), decide);

  // act
  const outcome = await handler(WRITE_CALL, ctx);

  // assert
  assert.strictEqual(outcome, undefined);
  verify(decide);
});

test("NFR-2: judgedToolCall refuses a call whose decision throws, with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const decide = mock<
    (
      event: ToolCallEvent,
      ctx: ExtensionContext,
      rules: readonly string[],
    ) => Promise<ToolCallEventResult | undefined>
  >({ exactParams: true, name: "decide" });
  when(() => decide(WRITE_CALL, ctx, ["Write"]))
    .thenReject(new RangeError("judge failed"))
    .times(1);
  const judge = mock<ToolLimitJudge>({ exactParams: true, name: "tool limit judge" });
  const handler = judgedToolCall(() => ["Write"], judge, decide);

  // act
  const outcome = await handler(WRITE_CALL, ctx);

  // assert
  assert.deepStrictEqual(outcome, WRITE_REFUSAL);
  assert.deepStrictEqual(diagnostics, ["[run-settings] tool_call of write failed: RangeError"]);
  verify(decide);
});
