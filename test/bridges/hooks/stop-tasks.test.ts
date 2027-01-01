import assert from "node:assert/strict";
import test from "node:test";

import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { stopTasks } from "../../../extensions/pi-claude-marketplace/bridges/hooks/stop-tasks.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function host(
  runs: unknown,
  options: { loaded?: boolean; wrongId?: boolean; silent?: boolean } = {},
) {
  const listeners = new Map<string, (reply: unknown) => void>();
  const pi = {
    getAllTools: () => (options.loaded === false ? [] : [{ name: "subagent" }]),
    events: {
      on(name: string, listener: (reply: unknown) => void) {
        listeners.set(name, listener);
        return () => listeners.delete(name);
      },
      emit(
        channel: string,
        { version, requestId, method }: { version: number; requestId: string; method: string },
      ) {
        assert.deepStrictEqual(
          [channel, version, method],
          ["subagents:rpc:v1:request", 1, "status"],
        );
        if (!options.silent) {
          listeners.get(`subagents:rpc:v1:reply:${requestId}`)?.({
            version,
            requestId: options.wrongId ? "wrong" : requestId,
            success: true,
            data: { asyncSnapshot: { version, runs } },
          });
        }
      },
    },
  } as unknown as ExtensionAPI;
  return { pi, listeners };
}

test("reports active subagents and workflows from the parent, with descriptions capped at 1000 characters", async () => {
  // arrange
  const { pi, listeners } = host([
    {
      id: "a",
      kind: "subagent",
      state: "running",
      label: "Inspect files",
      children: [{ agent: "reviewer" }],
    },
    { id: "b", kind: "workflow", state: "queued", label: "tests" },
    { id: "c", kind: "subagent", state: "complete", label: "done" },
    { id: "d", kind: "subagent", state: "running", label: "x".repeat(1002) },
  ]);

  // act
  const fields = await stopTasks(createHooksRuntime(), pi, {} as ExtensionContext);

  // assert
  assert.deepStrictEqual(fields, {
    tasks: {
      background_tasks: [
        {
          id: "a",
          type: "subagent",
          status: "running",
          description: "Inspect files",
          agent_type: "reviewer",
        },
        { id: "b", type: "workflow", status: "pending", description: "tests", name: "tests" },
        {
          id: "d",
          type: "subagent",
          status: "running",
          description: "x".repeat(1000) + "… [+2 chars]",
          agent_type: "x".repeat(1002),
        },
      ],
      session_crons: [],
    },
  });
  assert.strictEqual(listeners.size, 0);
});

for (const [reason, options] of [
  ["absent", { loaded: false }],
  ["another request", { wrongId: true }],
  ["silent", { silent: true }],
  ["invalid", {}],
  ["background", { backgroundChild: true }],
] as const) {
  test(`omits task fields when the parent registry is unavailable (${reason})`, async () => {
    // arrange
    const { pi, listeners } = host(reason === "invalid" ? null : [], {
      ...options,
      loaded: reason !== "absent",
    });
    const runtime = createHooksRuntime({ backgroundChild: reason === "background" });

    // act
    const fields = await stopTasks(runtime, pi, {} as ExtensionContext);

    // assert
    assert.deepStrictEqual(fields, {});
    assert.strictEqual(listeners.size, 0);
  });
}

test("does not query a host without a bus", async () => {
  // act
  const fields = await stopTasks(createHooksRuntime(), {} as ExtensionAPI, {} as ExtensionContext);

  // assert
  assert.deepStrictEqual(fields, {});
});
