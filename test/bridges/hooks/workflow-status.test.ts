import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { WORKFLOW_STATUS_READER } from "../../../extensions/pi-claude-marketplace/bridges/hooks/workflow-status.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

const { read: readWorkflowStatus, wait: waitForNextRead } = WORKFLOW_STATUS_READER;

async function runDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "workflow-status-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

async function runHolding(t: TestContext, text: string): Promise<string> {
  const directory = await runDirectory(t);
  await writeFile(path.join(directory, "status.json"), text);
  return directory;
}

// A step of pi-subagents' status, with output lines and tool calls that the
// read leaves out.
function step(workflowKey: string, async: unknown): Readonly<Record<string, unknown>> {
  return {
    workflowKey,
    agent: "demo:plain",
    status: "running",
    sessionFile: `/runs/${workflowKey}.jsonl`,
    runId: `run-${workflowKey}`,
    async,
    recentOutput: ["Secret output line."],
    recentTools: [{ tool: "bash", args: "Secret command." }],
  };
}

// A `workflowChildren` row of pi-subagents' status.
function child(childId: string, state: string): Readonly<Record<string, unknown>> {
  return {
    childId,
    state,
    runId: `run-${childId}`,
    agent: "demo:plain",
    sessionName: "Secret task text.",
    sessionFile: `/runs/${childId}.jsonl`,
    model: "provider/model",
  };
}

function statusText(fields: Readonly<Record<string, unknown>>): string {
  return JSON.stringify({ runId: "workflow-1", mode: "workflow", cwd: "/project", ...fields });
}

describe("read", () => {
  test("HEVT-07: keeps the state and the row of each child whose step runs in pi's process", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({
        state: "running",
        steps: [step("task-1", false), step("task-2", true), step("task-3", undefined)],
        workflowChildren: {
          version: 1,
          children: [
            child("task-1", "completed"),
            child("task-2", "running"),
            child("task-3", "running"),
          ],
        },
      }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.deepStrictEqual(status, {
      state: "running",
      rows: [
        {
          childId: "task-1",
          state: "completed",
          runId: "run-task-1",
          agent: "demo:plain",
          sessionFile: "/runs/task-1.jsonl",
        },
      ],
    });
  });

  test("HEVT-07: a row with no run id, agent, or session file keeps only its key and state", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({
        state: "running",
        steps: [step("task-1", false)],
        workflowChildren: {
          children: [{ childId: "task-1", state: "running", runId: "", agent: 7 }],
        },
      }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.deepStrictEqual(status, {
      state: "running",
      rows: [{ childId: "task-1", state: "running" }],
    });
  });

  test("HEVT-07: a row with no key or no state, a step with no key, and a row that is not an object give no row", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({
        state: "running",
        steps: [step("task-1", false), { async: false }, "task-2"],
        workflowChildren: {
          children: [{ childId: "task-1" }, { state: "running" }, null, ["task-1"]],
        },
      }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.deepStrictEqual(status, { state: "running", rows: [] });
  });

  test("HEVT-07: a child whose earlier result a relaunched workflow reuses gives no row", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({
        state: "complete",
        steps: [{ ...step("task-1", false), reused: true }, step("task-2", false)],
        workflowChildren: {
          children: [
            { childId: "task-1", state: "completed" },
            { childId: "task-2", state: "completed" },
          ],
        },
      }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.deepStrictEqual(status, {
      state: "complete",
      rows: [{ childId: "task-2", state: "completed" }],
    });
  });

  test("HEVT-07: a status with no workflowChildren gives no row", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({ state: "complete", steps: [step("task-1", false)] }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.deepStrictEqual(status, { state: "complete", rows: [] });
  });

  test("HEVT-07: a status with no state gives no status", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({ steps: [step("task-1", false)], workflowChildren: { children: [] } }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.strictEqual(status, undefined);
  });

  test("HEVT-07: a status that is a JSON array gives no status", async (t) => {
    // arrange
    const directory = await runHolding(t, "[]");

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.strictEqual(status, undefined);
  });

  test("HEVT-07: text that is not JSON gives no status", async (t) => {
    // arrange
    const directory = await runHolding(t, '{"state":"running",');

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.strictEqual(status, undefined);
  });

  test("HEVT-07: a missing status file gives no status", async (t) => {
    // arrange
    const directory = await runDirectory(t);

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.strictEqual(status, undefined);
  });

  test("HEVT-07: a status path that is a directory gives no status", async (t) => {
    // arrange
    const directory = await runDirectory(t);
    await mkdir(path.join(directory, "status.json"));

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.strictEqual(status, undefined);
  });

  test("HEVT-07: a relative run directory gives no status", async () => {
    // act
    const status = await readWorkflowStatus("runs/workflow-1");

    // assert
    assert.strictEqual(status, undefined);
  });

  test("HEVT-07: a status file over 8 MiB gives no status", async (t) => {
    // arrange
    const directory = await runHolding(
      t,
      statusText({ state: "running", padding: "x".repeat(8 * 1024 * 1024) }),
    );

    // act
    const status = await readWorkflowStatus(directory);

    // assert
    assert.strictEqual(status, undefined);
  });
});

describe("wait", () => {
  test("HEVT-07: calls the next read after half a second", (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const calls: string[] = [];

    // act
    waitForNextRead(() => {
      calls.push("read");
      return Promise.resolve();
    });
    t.mock.timers.tick(499);
    const early = [...calls];
    t.mock.timers.tick(1);

    // assert
    assert.deepStrictEqual(early, []);
    assert.deepStrictEqual(calls, ["read"]);
  });

  test("HEVT-07: the wait keeps no process alive", () => {
    // arrange
    const timers = (): number =>
      process.getActiveResourcesInfo().filter((resource) => resource === "Timeout").length;
    const before = timers();

    // act
    waitForNextRead(() => Promise.resolve());

    // assert
    assert.strictEqual(timers(), before);
  });

  const thrown: readonly { label: string; failure: unknown; named: string }[] = [
    { label: "an error", failure: new TypeError("read failed"), named: "TypeError" },
    { label: "a string", failure: "read failed", named: "string" },
  ];
  for (const { label, failure, named } of thrown) {
    test(`NFR-2: a next read that rejects with ${label} ends at the timer`, async (t) => {
      // arrange
      t.mock.timers.enable({ apis: ["setTimeout"] });
      const rejections: unknown[] = [];
      const onRejection = (reason: unknown): void => {
        rejections.push(reason);
      };

      process.on("unhandledRejection", onRejection);
      t.after(() => process.off("unhandledRejection", onRejection));
      const logged = captureDebugLog(t);
      // `throwIfAborted` throws the reason as it is, also one that is no Error.
      waitForNextRead(() =>
        Promise.resolve().then(() => {
          AbortSignal.abort(failure).throwIfAborted();
        }),
      );

      // act
      t.mock.timers.tick(500);
      await new Promise((resolve) => {
        setImmediate(resolve);
      });

      // assert
      assert.deepStrictEqual(rejections, []);
      assert.deepStrictEqual(logged, [
        `[hooks] SubagentStart: a timed status read failed (${named})`,
      ]);
    });
  }
});
