/** @fileoverview Counts real child requests to the local provider across pi-subagents launch modes. */

import assert from "node:assert/strict";
import { realpath } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Then, When } from "@cucumber/cucumber";

import { FIXTURE_TIMEOUT_MS, realStarts } from "../../lib/real-subagent-child.ts";

import type { RealStart } from "../../lib/real-subagent-child.ts";
import type { ScenarioWorld } from "../../support/world.ts";

When(
  'pi-subagents runs an agent with "maxTurns" set to 2 in both modes and a waiting fork',
  { timeout: FIXTURE_TIMEOUT_MS },
  async function (this: ScenarioWorld) {
    const { git, environment } = await this.oneShotPiLaunch();
    const calls = Array.from({ length: 3 }, () => ({
      tool: "bash",
      arguments: { command: "echo next" },
    }));
    const start = (name: string, background: boolean): RealStart => ({
      calls: [
        {
          tool: "subagent",
          arguments: { agent: "demo:counter", task: realStarts.taskText(name), async: background },
        },
      ],
      children: { [realStarts.taskMarker(name)]: calls },
      refusal: "This operation was aborted",
    });
    const runs = await realStarts.run({
      mcpProfile: this.mcpProfile,
      piPath: git.PATH,
      compileCache: await realpath(path.join(environment.TMPDIR, "jiti")),
      register: (release) => {
        this.onRelease(release);
      },
      agents: [
        {
          name: "counter",
          frontmatter: [
            ["maxTurns", "2"],
            ["tools", "Bash"],
          ],
          body: "Keep calling Bash.",
          calls: [],
        },
      ],
      forkSkills: [
        {
          name: "count",
          text: "---\nname: count\ndescription: Counts.\ncontext: fork\nagent: demo:counter\nbackground: false\n---\nKeep counting.",
          calls: [],
        },
      ],
      starts: {
        foreground: start("front", false),
        background: start("back", true),
        fork: {
          typed: "/skill:demo-count",
          children: { [realStarts.forkMarker("count")]: calls },
          refusal: "2-turn limit",
        },
      },
    });
    for (const [name, run] of Object.entries(runs)) {
      this.limitedAgentCalls.set(name, Object.values(run.models).flat().length);
    }

    assert.ok(runs.fork);
    this.limitedForkRecords = runs.fork.records;
  },
);

Then(
  "the child model receives these numbers of calls and the fork reports its limit:",
  function (this: ScenarioWorld, table: DataTable) {
    assert.deepStrictEqual(
      [
        ["start", "calls"],
        ...Array.from(this.limitedAgentCalls, ([name, count]) => [name, String(count)]),
      ],
      table.raw(),
    );
    assert.match(
      this.limitedForkRecords,
      /Partial result: this agent stopped at its 2-turn limit before finishing\./u,
    );
  },
);
