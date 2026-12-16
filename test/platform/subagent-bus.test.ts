import assert from "node:assert/strict";
import test from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { createSubagentBus } from "../../extensions/pi-claude-marketplace/platform/subagent-bus.ts";

import type { PiEventSource } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { SubagentBus } from "../../extensions/pi-claude-marketplace/platform/subagent-bus.ts";

// A bus reader whose one handler `publish` calls, as Pi's bus does.
function busWithPublisher(): {
  readonly bus: SubagentBus;
  readonly publish: (data: unknown) => void;
} {
  const handlers: ((data: unknown) => void)[] = [];
  const events = {
    on: (_channel: string, handler: (data: unknown) => void) => {
      handlers.push(handler);
      return () => undefined;
    },
  } satisfies PiEventSource;
  const bus = createSubagentBus(events);
  return {
    bus,
    publish: (data) => {
      for (const handler of handlers) {
        handler(data);
      }
    },
  };
}

test("HEVT-07: subscribes once to subagent:async-started and knows no run before a payload", () => {
  // arrange
  const events = mock<PiEventSource>({ exactParams: true, name: "event source" });
  const handler = It.willCapture<(data: unknown) => void>("async-started handler");
  when(() => events.on("subagent:async-started", handler))
    .thenReturn(() => undefined)
    .times(1);

  // act
  const bus = createSubagentBus(events);

  // assert
  assert.strictEqual(bus.isBackgroundRun("run-1"), false);
  verify(events);
});

test("HEVT-07: a payload whose id is a string records that run and no other", () => {
  // arrange
  const { bus, publish } = busWithPublisher();

  // act
  publish({
    id: "run-1",
    toolCallId: "call-1",
    workflowKey: "task-1",
    parentWorkflowRunId: "call-1",
    mode: "single",
    pid: 42,
  });

  // assert
  assert.deepStrictEqual(
    ["run-1", "run-2", "call-1", "task-1"].map((id) => bus.isBackgroundRun(id)),
    [true, false, false, false],
  );
});

const throwingGetter = Object.defineProperty({}, "id", {
  enumerable: true,
  get() {
    throw new Error("hostile payload");
  },
});

for (const { label, payload } of [
  { label: "an id that is not a string", payload: { id: 7 } },
  { label: "no id", payload: { toolCallId: "run-1" } },
  { label: "a tool call id that is not a string", payload: { id: "run-1", toolCallId: 7 } },
  { label: "a workflow key that is not a string", payload: { id: "run-1", workflowKey: 7 } },
  {
    label: "a parent workflow run id that is not a string",
    payload: { id: "run-1", parentWorkflowRunId: 7 },
  },
  { label: "a payload that is not an object", payload: "run-1" },
  { label: "a throwing getter", payload: throwingGetter },
]) {
  test(`D-RG4-04: a payload with ${label} records nothing and does not throw`, () => {
    // arrange
    const { bus, publish } = busWithPublisher();

    // act
    publish(payload);

    // assert
    assert.strictEqual(bus.isBackgroundRun("run-1"), false);
  });
}

test("D-RG4-04: the 257th run id drops the oldest", () => {
  // arrange
  const { bus, publish } = busWithPublisher();
  for (let index = 0; index < 256; index += 1) {
    publish({ id: `run-${index}` });
  }

  // act
  publish({ id: "run-256" });

  // assert
  assert.deepStrictEqual(
    ["run-0", "run-1", "run-256"].map((id) => bus.isBackgroundRun(id)),
    [false, true, true],
  );
});

test("D-RG4-04: a run id announced again takes no second place", () => {
  // arrange
  const { bus, publish } = busWithPublisher();
  for (let index = 0; index < 256; index += 1) {
    publish({ id: `run-${index}` });
  }

  // act
  publish({ id: "run-5" });

  // assert
  assert.deepStrictEqual(
    ["run-0", "run-5", "run-255"].map((id) => bus.isBackgroundRun(id)),
    [true, true, true],
  );
});
