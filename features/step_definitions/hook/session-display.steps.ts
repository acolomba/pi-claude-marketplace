/** @fileoverview Observe session titles in hook input and a waiting hook's terminal status. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { Then, When } from "@cucumber/cucumber";

import { HOOK_RUNS_LOG, type HookRun } from "../../lib/hook-recorder.ts";
import { lastScriptReply } from "../../lib/scripted-model/terminal-turn.ts";

import type { ScenarioWorld } from "../../support/world.ts";

When(
  "the user types {string} in pi's terminal and releases the hook {string} when {string} appears",
  async function (this: ScenarioWorld, line: string, hook: string, status: string) {
    const tui = this.requireTuiSession();
    const reply = await lastScriptReply(this.profileHarness());
    const mark = tui.markOutput();
    tui.sendLine(line);
    await tui.waitForScreen((lines) => lines.some((row) => row.includes(status)), 30000, status);
    assert.match(hook, /^[a-z0-9-]+$/u);
    const directory = path.join(this.tokens.home, "hook-releases");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, hook), "", { flag: "wx" });
    await tui.waitForTextAfter(reply, mark, 30000);
  },
);

Then(
  "the prompt hook reads the session title {string}",
  function (this: ScenarioWorld, title: string) {
    const runs = (this.requireTurn().logs.get(HOOK_RUNS_LOG) ?? []) as readonly HookRun[];
    assert.deepStrictEqual(
      runs.filter((run) => run.event === "UserPromptSubmit").map((run) => run.stdin.session_title),
      [title],
    );
    this.markTurnCompared();
  },
);

Then(
  "the hook sets the terminal title to {string}, sends {string} and rings the bell once",
  function (this: ScenarioWorld, title: string, message: string) {
    assert.strictEqual(
      this.requireTuiSession().sequenceCount(
        "\u001b]0;" + title + "\u0007\u001b]9;" + message + "\u0007\u0007",
      ),
      1,
    );
  },
);
