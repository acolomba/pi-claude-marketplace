import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { RUN_SETTINGS_ENTRY_TYPE } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";
import { createRunRecord } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import type { SessionBranch } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";
import type { RunRecord } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type {
  ExtensionAPI,
  ThinkingLevel,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type RecordPort = Pick<ExtensionAPI, "appendEntry" | "getThinkingLevel" | "setThinkingLevel">;

/**
 * A session level that the record reads and sets, with every level it set in
 * `set`, every entry it appended in `entries`, both in call order in `calls`,
 * and the count of its reads in `reads()`. `keep` stands for Pi's clamp: the
 * level Pi keeps for a level it is set to. `choose` stands for the user
 * picking a level.
 */
function sessionLevel(
  level: ThinkingLevel,
  keep: (next: ThinkingLevel) => ThinkingLevel = (next) => next,
): {
  readonly pi: RecordPort;
  readonly set: ThinkingLevel[];
  readonly entries: unknown[];
  readonly calls: string[];
  readonly reads: () => number;
  readonly choose: (chosen: ThinkingLevel) => void;
} {
  let current = level;
  let reads = 0;
  const set: ThinkingLevel[] = [];
  const entries: unknown[] = [];
  const calls: string[] = [];
  return {
    pi: {
      appendEntry: (customType, data) => {
        entries.push({ customType, data });
        calls.push(`entry ${JSON.stringify(data)}`);
      },
      getThinkingLevel: () => {
        reads += 1;
        return current;
      },
      setThinkingLevel: (next) => {
        set.push(next);
        calls.push(`set ${next}`);
        current = keep(next);
      },
    },
    set,
    entries,
    calls,
    reads: () => reads,
    choose: (chosen) => {
      current = chosen;
    },
  };
}

function runEntry(data: unknown): { readonly customType: string; readonly data: unknown } {
  return { customType: "claude-run-settings", data };
}

function branchOf(...data: unknown[]): SessionBranch {
  return data.map((entryData, index) => ({
    type: "custom",
    id: `e${String(index)}`,
    parentId: null,
    timestamp: "2026-12-16T00:00:00Z",
    customType: RUN_SETTINGS_ENTRY_TYPE,
    data: entryData,
  }));
}

test("FMRUN-01: creating the record calls nothing on pi", () => {
  // arrange
  const level = sessionLevel("medium");

  // act
  createRunRecord(level.pi, { env: {} });

  // assert
  assert.deepStrictEqual(
    { reads: level.reads(), set: level.set, entries: level.entries },
    { reads: 0, set: [], entries: [] },
  );
});

describe("messageStarted", () => {
  test("FMRUN-01: opens the record at the user message whose text is the pending text", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("FMRUN-02: a typed start runs and adds its limits while a Skill limit is open", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: undefined, limits: ["Skill"] }, undefined);
    record.expect("<skill>review</skill>", { effort: "high", limits: ["Write"] });

    // act
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(
      { set: level.set, limits: record.limits() },
      { set: ["high"], limits: ["Skill", "Write"] },
    );
  });

  test("FMRUN-01: opens the record at a user message whose text starts with the pending text", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.messageStarted("<skill>review</skill>\n[image 1]", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
  });

  test("FMRUN-01: a user message that matches no pending start opens nothing", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.messageStarted("Thanks.", undefined);
    record.settle();

    // assert
    assert.deepStrictEqual({ reads: level.reads(), set: level.set }, { reads: 0, set: [] });
  });

  test("FMRUN-01: a pending start opens the record only once", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });
    record.messageStarted("<skill>review</skill>", undefined);
    level.choose("low");

    // act
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "low");
  });
});

describe("start", () => {
  test("D-RG5-02: an effort equal to the current level sets no level", () => {
    // arrange
    const level = sessionLevel("high");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: [] }, undefined);
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-01: settings with no effort open the record and set no level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: undefined, limits: [] }, undefined);
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-01: two starts end at the second effort, and the end restores the first level once", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: [] }, undefined);
    record.start({ effort: "low", limits: [] }, undefined);
    const during = level.pi.getThinkingLevel();
    record.settle();

    // assert
    assert.strictEqual(during, "low");
    assert.deepStrictEqual(level.set, ["high", "low", "medium"]);
  });
  test("D-RG5-02: appends an open entry with the level to restore and the level it sets before it sets the level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: [] }, undefined);

    // assert
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "medium", set: "high" }),
    ]);
    assert.deepStrictEqual(level.calls, [
      'entry {"state":"open","restore":"medium","set":"high"}',
      "set high",
    ]);
  });

  test("D-RG5-02: appends one more open entry with the level Pi kept when Pi keeps another one", () => {
    // arrange
    const level = sessionLevel("low", (next) => (next === "high" ? "medium" : next));
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: [] }, undefined);

    // assert
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "low", set: "high" }),
      runEntry({ state: "open", restore: "low", set: "medium" }),
    ]);
  });

  test("D-RG5-02: a start that sets no level appends no entry", () => {
    // arrange
    const level = sessionLevel("high");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: [] }, undefined);
    record.start({ effort: undefined, limits: [] }, undefined);

    // assert
    assert.deepStrictEqual(level.entries, []);
  });

  test("D-RG5-02: a later start keeps the level the user chose since the record set one, as the level to restore", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("low");

    // act
    record.start({ effort: "max", limits: [] }, undefined);
    const during = level.pi.getThinkingLevel();
    record.settle();

    // assert
    assert.strictEqual(during, "max");
    assert.deepStrictEqual(level.set, ["high", "max", "low"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "low");
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "medium", set: "high" }),
      runEntry({ state: "open", restore: "low", set: "max" }),
      runEntry({ state: "closed" }),
    ]);
  });

  test("D-RG5-02: a later start with no effort keeps the level the user chose since the record set one", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("low");

    // act
    record.start({ effort: undefined, limits: [] }, undefined);
    level.choose("high");
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });
});

describe("settle", () => {
  test("FMRUN-03: gives the session its level back at the end of the run", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "medium");
  });

  test("D-RG5-02: keeps a level that the user chose during the run", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("low");

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "low");
  });

  test("FMRUN-03: closes the record, so a second end restores nothing", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    record.settle();
    level.choose("xhigh");

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "xhigh");
  });

  test("FMRUN-03: appends a closed entry after it gives the level back", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.calls, [
      'entry {"state":"open","restore":"medium","set":"high"}',
      "set high",
      "set medium",
      'entry {"state":"closed"}',
    ]);
  });

  test("FMRUN-03: a run that appended no entry appends none at its end", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: undefined, limits: [] }, undefined);

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.entries, []);
  });

  test("FMRUN-03: drops every pending start", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });
    record.settle();

    // act
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });
});

describe("start for a model", () => {
  test("D-RG5-02: sets the nearest lower level that the model supports", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "low", limits: [] }, piModel(true, { low: null }));

    // assert
    assert.deepStrictEqual(level.set, ["minimal"]);
  });

  test("D-RG5-02: sets the effort itself when the model supports no lower level above off", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "low", limits: [] }, piModel(true, { minimal: null, low: null }));

    // assert
    assert.deepStrictEqual(level.set, ["low"]);
  });

  test("D-RG5-02: sets no level when the nearest supported level is the current one", () => {
    // arrange
    const level = sessionLevel("minimal");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "low", limits: [] }, piModel(true, { low: null }));
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-02: restores the session level when the level Pi kept is still current", () => {
    // arrange
    const level = sessionLevel("high", (next) => (next === "low" ? "medium" : next));
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "low", limits: [] }, piModel(true, { minimal: null, low: null }));

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["low", "high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("D-RG5-02: leaves the level alone and appends no entry for a model that cannot think", () => {
    // arrange
    const level = sessionLevel("off", () => "off");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: [] }, piModel(false));
    record.settle();

    // assert
    assert.deepStrictEqual(level.calls, []);
  });

  test("D-RG5-02: a pending start runs for the model of its user message", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.messageStarted("<skill>review</skill>", piModel(true, { high: null }));

    // assert
    assert.deepStrictEqual(level.set, []);
  });
});

describe("sessionStarted", () => {
  test("FMRUN-03: drops the open record without touching the level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    record.sessionStarted(branchOf());
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "medium", set: "high" }),
    ]);
  });

  test("FMRUN-03: drops every pending start", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.sessionStarted(branchOf());
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-02: restores the level of an open last entry while the level it set is current, then closes it", () => {
    // arrange
    const level = sessionLevel("high");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.sessionStarted(branchOf({ state: "open", restore: "medium", set: "high" }));

    // assert
    assert.deepStrictEqual(level.calls, ["set medium", 'entry {"state":"closed"}']);
    assert.deepStrictEqual(level.entries, [runEntry({ state: "closed" })]);
  });

  test("D-RG5-02: keeps a level other than the one an open last entry set, and closes the entry", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.sessionStarted(branchOf({ state: "open", restore: "medium", set: "high" }));

    // assert
    assert.deepStrictEqual(level.calls, ['entry {"state":"closed"}']);
    assert.strictEqual(level.pi.getThinkingLevel(), "low");
  });

  for (const { label, branch } of [
    { label: "a branch with no run settings entry", branch: branchOf() },
    {
      label: "a closed last entry",
      branch: branchOf({ state: "open", restore: "medium", set: "high" }, { state: "closed" }),
    },
    {
      label: "a last entry that does not parse",
      branch: branchOf({ state: "open", restore: "medium", set: "high" }, { state: "open" }),
    },
  ]) {
    test(`D-RG5-02: ${label} heals nothing`, () => {
      // arrange
      const level = sessionLevel("high");
      const record = createRunRecord(level.pi, { env: {} });

      // act
      record.sessionStarted(branch);

      // assert
      assert.deepStrictEqual({ reads: level.reads(), calls: level.calls }, { reads: 0, calls: [] });
    });
  }
});

describe("inputArrived", () => {
  test("FMRUN-03: an idle input drops every pending start", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.inputArrived(false);
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("FMRUN-03: a pending start that a failed prompt left opens nothing at the next idle prompt", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.inputArrived(false);
    record.runStarting("Thanks.", undefined);
    record.messageStarted("Thanks.", undefined);

    // assert
    assert.deepStrictEqual({ set: level.set, entries: level.entries }, { set: [], entries: [] });
  });

  test("FMRUN-03: two skills queued during a run keep their starts until their messages start", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.inputArrived(true);
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });
    record.inputArrived(true);
    record.expect("<skill>audit</skill>", { effort: "max", limits: [] });

    // act
    record.messageStarted("<skill>review</skill>", undefined);
    record.messageStarted("<skill>audit</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high", "max"]);
  });
});

describe("runStarting", () => {
  test("FMRUN-03: closes a record that is still open when the next run starts", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    record.runStarting("Thanks.", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "medium", set: "high" }),
      runEntry({ state: "closed" }),
    ]);
  });

  for (const { label, prompt } of [
    { label: "equals", prompt: "<skill>review</skill>" },
    { label: "starts with", prompt: "<skill>review</skill>\n[image 1]" },
  ]) {
    test(`FMRUN-01: a pending start that the prompt ${label} waits for its user message`, () => {
      // arrange
      const level = sessionLevel("medium");
      const record = createRunRecord(level.pi, { env: {} });
      record.expect("<skill>review</skill>", { effort: "high", limits: [] });

      // act
      record.runStarting(prompt, undefined);
      const atRunStart = [...level.set];
      record.messageStarted(prompt, undefined);

      // assert
      assert.deepStrictEqual({ atRunStart, set: level.set }, { atRunStart: [], set: ["high"] });
    });
  }

  test("FMRUN-01: a pending start whose text a later handler rewrote opens the record at the start of its run, with one debug line", (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.runStarting("Rewritten review.", undefined);
    record.messageStarted("Rewritten review.", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.deepStrictEqual(diagnostics, [
      "[run-settings] before_agent_start opened a start that no user message matched",
    ]);
  });

  test("FMRUN-03: closes the old record before it opens a start that no user message matched", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    record.expect("<skill>audit</skill>", { effort: "max", limits: [] });

    // act
    record.runStarting("Rewritten audit.", undefined);

    // assert
    assert.deepStrictEqual(level.calls, [
      'entry {"state":"open","restore":"medium","set":"high"}',
      "set high",
      "set medium",
      'entry {"state":"closed"}',
      'entry {"state":"open","restore":"medium","set":"max"}',
      "set max",
    ]);
  });

  test("FMRUN-03: a run that a custom message starts only closes the record", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    record.expect("<skill>review</skill>", { effort: "max", limits: [] });

    // act
    record.runStarting(undefined, undefined);
    const afterRunStart = [...level.set];
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(
      { afterRunStart, set: level.set },
      { afterRunStart: ["high", "medium"], set: ["high", "medium", "max"] },
    );
  });
});

describe("modelSelected", () => {
  test("D-RG5-02: takes the level Pi set for a model switch as the level the record set", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("medium");

    // act
    record.modelSelected();
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high", "low"]);
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "low", set: "high" }),
      runEntry({ state: "open", restore: "low", set: "medium" }),
      runEntry({ state: "closed" }),
    ]);
  });

  test("D-RG5-02: a switch that keeps the level the record set appends nothing", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    record.modelSelected();

    // assert
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "low", set: "high" }),
    ]);
  });

  test("D-RG5-02: a switch while no record set a level reads and changes nothing", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: undefined, limits: [] }, undefined);
    const readsBefore = level.reads();

    // act
    record.modelSelected();

    // assert
    assert.deepStrictEqual(
      { reads: level.reads() - readsBefore, calls: level.calls },
      { reads: 0, calls: [] },
    );
  });
});

describe("limits", () => {
  test("FMRUN-02: a record that no start opened has no limits", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    const limits = record.limits();

    // assert
    assert.deepStrictEqual({ limits, reads: level.reads() }, { limits: [], reads: 0 });
  });

  test("FMRUN-02: a start with limits and no effort holds its limits and sets no level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: undefined, limits: ["Write", "Bash(rm *)"] }, undefined);

    // assert
    assert.deepStrictEqual(
      { limits: record.limits(), set: level.set, entries: level.entries },
      { limits: ["Write", "Bash(rm *)"], set: [], entries: [] },
    );
  });

  test("D-RG5-01: two starts keep the last effort and the union of their limits, and the end restores the level once", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: "high", limits: ["Bash", "Write"] }, undefined);
    record.start({ effort: "low", limits: ["Write", "Read"] }, undefined);
    const during = { level: level.pi.getThinkingLevel(), limits: record.limits() };
    record.settle();

    // assert
    assert.deepStrictEqual(during, { level: "low", limits: ["Bash", "Write", "Read"] });
    assert.deepStrictEqual(
      { limits: record.limits(), set: level.set },
      { limits: [], set: ["high", "low", "medium"] },
    );
  });

  test("FMRUN-03: the start of the next run drops the limits of a record left open", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.runStarting("Thanks.", undefined);

    // assert
    assert.deepStrictEqual(record.limits(), []);
  });

  test("FMRUN-03: a session start drops the limits of the open record", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.sessionStarted([]);

    // assert
    assert.deepStrictEqual(record.limits(), []);
  });
});

describe("the variable of a background child", () => {
  test("D-RG5-07: a start that adds limits writes the record's rules, each once", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.start({ effort: "high", limits: ["Write", "Bash(rm *)"] }, undefined);

    // assert
    assert.deepStrictEqual(env, { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write","Bash(rm *)"]' });
  });

  test("D-RG5-07: a start that adds no limit leaves the variable as it is", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);
    env.PI_CLAUDE_MARKETPLACE_RUN_SETTINGS = "kept";

    // act
    record.start({ effort: "high", limits: ["Write"] }, undefined);

    // assert
    assert.deepStrictEqual(env, { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: "kept" });
  });

  test("D-RG5-07: a start with only an effort sets no variable", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env });

    // act
    record.start({ effort: "high", limits: [] }, undefined);

    // assert
    assert.deepStrictEqual(env, {});
  });

  test("D-RG5-07: rules over 65,536 bytes set no variable", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.start({ effort: undefined, limits: ["x".repeat(65_536)] }, undefined);

    // assert
    assert.deepStrictEqual(env, {});
  });

  for (const { label, close } of [
    {
      label: "the end of the run",
      close: (record: RunRecord): void => {
        record.settle();
      },
    },
    {
      label: "the start of the next run",
      close: (record: RunRecord): void => {
        record.runStarting("Thanks.", undefined);
      },
    },
    {
      label: "a session start",
      close: (record: RunRecord): void => {
        record.sessionStarted([]);
      },
    },
  ]) {
    test(`D-RG5-07: ${label} removes the variable`, () => {
      // arrange
      const level = sessionLevel("medium");
      const env: NodeJS.ProcessEnv = { PI_SUBAGENT_PARENT_SESSION: "s1" };
      const record = createRunRecord(level.pi, { env });
      record.start({ effort: undefined, limits: ["Write"] }, undefined);

      // act
      close(record);

      // assert
      assert.deepStrictEqual(env, { PI_SUBAGENT_PARENT_SESSION: "s1" });
    });
  }

  test("D-RG5-07: a session start removes a variable that the record did not set", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write"]' };
    const record = createRunRecord(level.pi, { env });

    // act
    record.sessionStarted([]);

    // assert
    assert.deepStrictEqual(env, {});
  });

  test("D-RG5-07: a child's record never writes or removes the variable", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Read"]' };
    const record = createRunRecord(level.pi, { env, child: true });

    // act
    record.sessionStarted([]);
    record.start({ effort: "high", limits: ["Write"] }, undefined);
    const during = record.limits();
    record.runStarting("Thanks.", undefined);
    record.start({ effort: undefined, limits: ["Bash"] }, undefined);
    record.settle();

    // assert
    assert.deepStrictEqual(
      { during, env },
      { during: ["Write"], env: { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Read"]' } },
    );
  });
});

describe("agentLimitLost", () => {
  test("D-RG5-07: a record whose limits fit the variable has lost no limit", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });

    // act
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // assert
    assert.strictEqual(record.agentLimitLost(), false);
  });

  test("D-RG5-07: a record whose limits grew too large for the variable reports the lost limit while it is open", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {} });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.start({ effort: undefined, limits: ["x".repeat(65_536)] }, undefined);
    const open = record.agentLimitLost();
    record.settle();

    // assert
    assert.deepStrictEqual(
      { open, closed: record.agentLimitLost() },
      { open: true, closed: false },
    );
  });

  test("D-RG5-07: a child's record never reports a lost limit", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, child: true });

    // act
    record.start({ effort: undefined, limits: ["x".repeat(65_536)] }, undefined);

    // assert
    assert.strictEqual(record.agentLimitLost(), false);
  });
});
