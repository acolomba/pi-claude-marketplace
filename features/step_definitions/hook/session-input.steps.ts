/** @fileoverview Checks prompt correlation and transcript privacy with and without a saved session. */

import assert from "node:assert/strict";
import { lstat, readFile } from "node:fs/promises";
import path from "node:path";

import { Then } from "@cucumber/cucumber";

import { HOOK_RUNS_LOG, type HookRun } from "../../lib/hook-recorder.ts";

import type { ScenarioWorld } from "../../support/world.ts";

function checkedRuns(world: ScenarioWorld) {
  const turn = world.requireTurn();
  const runs = (turn.logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
  const first = runs[0]?.stdin;
  assert.ok(first && typeof first.prompt_id === "string");
  assert.match(
    first.prompt_id,
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u,
  );
  assert.deepStrictEqual(
    runs.map(({ event }) => event),
    ["UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop"],
  );
  for (const { event, stdin, environment } of runs) {
    assert.deepStrictEqual(
      [stdin.prompt_id, stdin.scratchpad_dir, stdin.transcript_path, stdin.session_id],
      [first.prompt_id, first.scratchpad_dir, first.transcript_path, first.session_id],
    );
    assert.strictEqual(environment.CLAUDE_EFFORT, "low");
    assert.deepStrictEqual(
      [stdin.model, stdin.context_window, stdin.effort],
      event === "UserPromptSubmit"
        ? [undefined, undefined, undefined]
        : ["mapped", { context_window_size: 128000 }, { level: "low" }],
    );
  }

  return { first, runs };
}

Then(
  "the hooks share prompt_id and scratchpad_dir and the tool and stop hooks receive context_window and low effort",
  async function (this: ScenarioWorld) {
    const { first, runs } = checkedRuns(this);
    assert.ok(
      typeof first.scratchpad_dir === "string" && typeof first.transcript_path === "string",
    );
    assert.ok((await lstat(first.scratchpad_dir)).isDirectory());
    assert.strictEqual(path.dirname(first.transcript_path), path.dirname(first.scratchpad_dir));
    const rows = (await readFile(first.transcript_path, "utf8"))
      .trim()
      .split("\n")
      .map(
        (line) =>
          JSON.parse(line) as {
            type: string;
            sessionId: string;
            message: { role: string; content: unknown };
          },
      );
    const id = runs[1]?.stdin.tool_use_id;
    assert.ok(typeof id === "string" && id.length > 0);
    assert.deepStrictEqual(
      rows.map(({ type, sessionId, message }) => [sessionId, type, message.role, message.content]),
      [
        [first.session_id, "user", "user", "run one echo"],
        [
          first.session_id,
          "assistant",
          "assistant",
          [{ type: "tool_use", id, name: "Bash", input: { command: "echo one" } }],
        ],
        [
          first.session_id,
          "user",
          "user",
          [
            {
              type: "tool_result",
              tool_use_id: id,
              is_error: false,
              content: "one\n",
            },
          ],
        ],
        [first.session_id, "assistant", "assistant", [{ type: "text", text: "Done." }]],
      ],
    );
    this.markTurnCompared();
  },
);

Then(
  "the hooks share prompt_id and keep low effort without writing a transcript or scratchpad",
  async function (this: ScenarioWorld) {
    const { runs } = checkedRuns(this);
    for (const { stdin } of runs) {
      assert.strictEqual(stdin.transcript_path, "");
      assert.strictEqual("scratchpad_dir" in stdin, false);
      assert.strictEqual("agent_transcript_path" in stdin, false);
    }

    await Promise.all(
      ["user", "project"].map(async (scope) => {
        const folder = path.join(
          this.scopeRoot(scope),
          "pi-claude-marketplace",
          "data",
          "_shared",
          "hook-sessions",
        );
        await assert.rejects(lstat(folder), { code: "ENOENT" });
      }),
    );

    this.markTurnCompared();
  },
);
