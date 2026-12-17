import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import {
  registerRunSettings,
  registerRunSettingsEarly,
} from "../../extensions/pi-claude-marketplace/edge/run-settings.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { piModel } from "../platform/pi-model-seed.ts";

import type { SessionBranch } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";
import type { RunRecord } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type {
  AgentSettledEvent,
  ExtensionAPI,
  ExtensionContext,
  MessageStartEvent,
  PiModel,
  SessionStartEvent,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type Listener<E> = (event: E, ctx: ExtensionContext) => void;

/**
 * A run record that writes each call it gets to `calls`, and runs `fault`
 * after each call when a case passes one.
 */
function recordingRecord(fault?: () => never): {
  readonly record: RunRecord;
  readonly calls: string[];
} {
  const calls: string[] = [];
  const called = (call: string): void => {
    calls.push(call);
    fault?.();
  };

  return {
    record: {
      expect: (text) => {
        called(`expect ${text}`);
      },
      messageStarted: (text, model) => {
        called(`message started ${text} on ${model?.id ?? "no model"}`);
      },
      start: () => {
        called("start");
      },
      settle: () => {
        called("settle");
      },
      sessionStarted: (branch) => {
        called(`session started with ${String(branch.length)} entries`);
      },
    },
    calls,
  };
}

/** A listener that runs the captured one, and fails when none was captured. */
function capturedListener<E>(
  captured: { readonly value: Listener<E> | undefined },
  name: string,
): Listener<E> {
  return (event, ctx) => {
    if (captured.value === undefined) {
      throw new Error(`the handler registered no ${name} listener`);
    }

    captured.value(event, ctx);
  };
}

/** Registers the handlers on a strict Pi mock and captures both listeners. */
function register(record: RunRecord): {
  readonly pi: ExtensionAPI;
  readonly messageStart: Listener<MessageStartEvent>;
  readonly settled: Listener<AgentSettledEvent>;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const messageStart = It.willCapture<Listener<MessageStartEvent>>("message start");
  const settled = It.willCapture<Listener<AgentSettledEvent>>("agent settled");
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
  registerRunSettings(pi, record);
  return {
    pi,
    messageStart: capturedListener(messageStart, "message start"),
    settled: capturedListener(settled, "agent settled"),
  };
}

/** Registers the early handler on a strict Pi mock and captures its listener. */
function registerEarly(record: RunRecord): {
  readonly pi: ExtensionAPI;
  readonly sessionStart: Listener<SessionStartEvent>;
} {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  const sessionStart = It.willCapture<Listener<SessionStartEvent>>("session start");
  when(() => {
    pi.on("session_start", sessionStart);
  })
    .thenReturn()
    .times(1);
  registerRunSettingsEarly(pi, record);
  return { pi, sessionStart: capturedListener(sessionStart, "session start") };
}

/** A context whose session branch a session start reads once. */
function branchContext(branch: SessionBranch): ExtensionContext {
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
  test(`FMRUN-01: passes the ${label} of a user message to the record`, () => {
    // arrange
    const { record, calls } = recordingRecord();
    const ctx = modelContext(piModel(true));
    const { pi, messageStart } = register(record);

    // act
    messageStart(userMessage(content), ctx);

    // assert
    assert.deepStrictEqual(calls, ["message started <skill>review</skill> on faux-1"]);
    verify(pi);
    verify(ctx);
  });
}

test("FMRUN-01: leaves out the image parts of a user message", () => {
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
  messageStart(event, ctx);

  // assert
  assert.deepStrictEqual(calls, ["message started look on no model"]);
  verify(ctx);
});

test("FMRUN-01: an assistant message start reaches no record", () => {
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
  messageStart(event, ctx);

  // assert
  assert.deepStrictEqual(calls, []);
});

test("FMRUN-03: closes the record at the end of the run", () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { settled } = register(record);

  // act
  settled(SETTLED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["settle"]);
});

test("NFR-2: a message start whose record throws returns with one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record, calls } = recordingRecord(() => {
    throw new RangeError("no level");
  });
  const ctx = modelContext(undefined);
  const { messageStart } = register(record);

  // act
  messageStart(userMessage("go"), ctx);

  // assert
  assert.deepStrictEqual(calls, ["message started go on no model"]);
  verify(ctx);
  assert.deepStrictEqual(diagnostics, ["[run-settings] message_start failed: RangeError"]);
});

test("NFR-2: an end of the run whose record throws a value that is no Error returns with one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record, calls } = recordingRecord(() => {
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: a thrown value that is no Error
    throw "lost";
  });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const { settled } = register(record);

  // act
  settled(SETTLED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["settle"]);
  assert.deepStrictEqual(diagnostics, ["[run-settings] agent_settled failed: string"]);
});

test("FMRUN-03: a session start passes the session branch to the record", () => {
  // arrange
  const { record, calls } = recordingRecord();
  const ctx = branchContext([OPEN_ENTRY]);
  const { pi, sessionStart } = registerEarly(record);

  // act
  sessionStart(STARTED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["session started with 1 entries"]);
  verify(pi);
  verify(ctx);
});

test("NFR-2: a session start whose record throws returns with one debug line", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const { record, calls } = recordingRecord(() => {
    throw new TypeError("no branch");
  });
  const ctx = branchContext([]);
  const { sessionStart } = registerEarly(record);

  // act
  sessionStart(STARTED, ctx);

  // assert
  assert.deepStrictEqual(calls, ["session started with 0 entries"]);
  assert.deepStrictEqual(diagnostics, ["[run-settings] session_start failed: TypeError"]);
});
