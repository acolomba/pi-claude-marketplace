import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createRunRecord } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import type {
  ExtensionAPI,
  ThinkingLevel,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type LevelPort = Pick<ExtensionAPI, "getThinkingLevel" | "setThinkingLevel">;

/**
 * A session level that the record reads and sets, with every level it set in
 * `set` and the count of its reads in `reads()`. `keep` stands for Pi's clamp:
 * the level Pi keeps for a level it is set to. `choose` stands for the user
 * picking a level.
 */
function sessionLevel(
  level: ThinkingLevel,
  keep: (next: ThinkingLevel) => ThinkingLevel = (next) => next,
): {
  readonly pi: LevelPort;
  readonly set: ThinkingLevel[];
  readonly reads: () => number;
  readonly choose: (chosen: ThinkingLevel) => void;
} {
  let current = level;
  let reads = 0;
  const set: ThinkingLevel[] = [];
  return {
    pi: {
      getThinkingLevel: () => {
        reads += 1;
        return current;
      },
      setThinkingLevel: (next) => {
        set.push(next);
        current = keep(next);
      },
    },
    set,
    reads: () => reads,
    choose: (chosen) => {
      current = chosen;
    },
  };
}

test("FMRUN-01: creating the record calls nothing on pi", () => {
  // arrange
  const level = sessionLevel("medium");

  // act
  createRunRecord(level.pi);

  // assert
  assert.deepStrictEqual({ reads: level.reads(), set: level.set }, { reads: 0, set: [] });
});

describe("messageStarted", () => {
  test("FMRUN-01: opens the record at the user message whose text is the pending text", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.expect("<skill>review</skill>", { effort: "high" });

    // act
    record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("FMRUN-01: opens the record at a user message whose text starts with the pending text", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.expect("<skill>review</skill>", { effort: "high" });

    // act
    record.messageStarted("<skill>review</skill>\n[image 1]", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
  });

  test("FMRUN-01: a user message that matches no pending start opens nothing", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.expect("<skill>review</skill>", { effort: "high" });

    // act
    record.messageStarted("Thanks.", undefined);
    record.settle();

    // assert
    assert.deepStrictEqual({ reads: level.reads(), set: level.set }, { reads: 0, set: [] });
  });

  test("FMRUN-01: a pending start opens the record only once", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.expect("<skill>review</skill>", { effort: "high" });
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
    const record = createRunRecord(level.pi);

    // act
    record.start({ effort: "high" }, undefined);
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-01: settings with no effort open the record and set no level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);

    // act
    record.start({ effort: undefined }, undefined);
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-01: two starts end at the second effort, and the end restores the first level once", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);

    // act
    record.start({ effort: "high" }, undefined);
    record.start({ effort: "low" }, undefined);
    const during = level.pi.getThinkingLevel();
    record.settle();

    // assert
    assert.strictEqual(during, "low");
    assert.deepStrictEqual(level.set, ["high", "low", "medium"]);
  });
});

describe("settle", () => {
  test("FMRUN-03: gives the session its level back at the end of the run", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.start({ effort: "high" }, undefined);

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "medium");
  });

  test("D-RG5-02: keeps a level that the user chose during the run", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.start({ effort: "high" }, undefined);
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
    const record = createRunRecord(level.pi);
    record.start({ effort: "high" }, undefined);
    record.settle();
    level.choose("xhigh");

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "xhigh");
  });

  test("FMRUN-03: drops every pending start", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.expect("<skill>review</skill>", { effort: "high" });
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
    const record = createRunRecord(level.pi);

    // act
    record.start({ effort: "low" }, piModel(true, { low: null }));

    // assert
    assert.deepStrictEqual(level.set, ["minimal"]);
  });

  test("D-RG5-02: sets the effort itself when the model supports no lower level above off", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);

    // act
    record.start({ effort: "low" }, piModel(true, { minimal: null, low: null }));

    // assert
    assert.deepStrictEqual(level.set, ["low"]);
  });

  test("D-RG5-02: sets no level when the nearest supported level is the current one", () => {
    // arrange
    const level = sessionLevel("minimal");
    const record = createRunRecord(level.pi);

    // act
    record.start({ effort: "low" }, piModel(true, { low: null }));
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-02: restores the session level when the level Pi kept is still current", () => {
    // arrange
    const level = sessionLevel("high", (next) => (next === "low" ? "medium" : next));
    const record = createRunRecord(level.pi);
    record.start({ effort: "low" }, piModel(true, { minimal: null, low: null }));

    // act
    record.settle();

    // assert
    assert.deepStrictEqual(level.set, ["low", "high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("D-RG5-02: a pending start runs for the model of its user message", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi);
    record.expect("<skill>review</skill>", { effort: "high" });

    // act
    record.messageStarted("<skill>review</skill>", piModel(true, { high: null }));

    // assert
    assert.deepStrictEqual(level.set, []);
  });
});
