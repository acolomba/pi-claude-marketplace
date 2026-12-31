import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { RUN_SETTINGS_ENTRY_TYPE } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";
import { createRunRecord } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import { createOwnModelSwitches } from "../../../extensions/pi-claude-marketplace/shared/own-model-switch.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import type { RunSettings } from "../../../extensions/pi-claude-marketplace/domain/run-settings.ts";
import type { SessionBranch } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";
import type { RunRecord } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts";
import type {
  ExtensionAPI,
  PiModel,
  ThinkingLevel,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { OwnModelSwitches } from "../../../extensions/pi-claude-marketplace/shared/own-model-switch.ts";

type RecordPort = Pick<
  ExtensionAPI,
  "appendEntry" | "getThinkingLevel" | "setThinkingLevel" | "setModel"
>;

/** How the stand-in for Pi answers a model switch. */
type SwitchAnswer =
  "switch" | "refuse" | "throw" | "reject" | "reject with text" | "switch, then throw" | "hold";

/**
 * The model side of the session: its model at the start, the level Pi sets
 * at a switch, how Pi answers each switch in call order (`switch` once the
 * list runs out), and the mark that each switch call records the state of. A
 * `hold` switch waits for `release()`, then switches.
 */
interface SessionModel {
  readonly model?: PiModel;
  readonly levelAtSwitch?: ThinkingLevel;
  readonly answers?: readonly SwitchAnswer[];
  readonly mark?: OwnModelSwitches;
}

const FAUX = piModel(true);
const HAIKU: PiModel = { ...piModel(true, { high: null }), id: "claude-haiku-5-5" };
const OPUS: PiModel = { ...piModel(false), id: "claude-opus-5-5" };

/** The models of an open entry while a typed start's switch to HAIKU holds. */
const ON_HAIKU = {
  restoreModel: { provider: "faux", id: "faux-1" },
  model: { provider: "faux", id: "claude-haiku-5-5" },
};

/**
 * A session level that the record reads and sets, with every level it set in
 * `set`, every entry it appended in `entries`, both in call order in `calls`,
 * and the count of its reads in `reads()`. `keep` stands for Pi's clamp: the
 * level Pi keeps for a level it is set to. `choose` stands for the user
 * picking a level, and `pick` for the user picking a model. A model switch
 * writes `model <id>` to `calls`, with whether the mark held its target, and
 * as Pi does sets the model, then the level `levelAtSwitch`.
 */
function sessionLevel(
  level: ThinkingLevel,
  keep: (next: ThinkingLevel) => ThinkingLevel = (next) => next,
  { model = FAUX, levelAtSwitch, answers = [], mark }: SessionModel = {},
): {
  readonly pi: RecordPort;
  readonly set: ThinkingLevel[];
  readonly entries: unknown[];
  readonly calls: string[];
  readonly reads: () => number;
  readonly choose: (chosen: ThinkingLevel) => void;
  readonly model: () => PiModel;
  readonly pick: (picked: PiModel) => void;
  readonly release: () => void;
} {
  let current = level;
  let currentModel = model;
  let reads = 0;
  let switches = 0;
  let release = (): void => undefined;
  const set: ThinkingLevel[] = [];
  const entries: unknown[] = [];
  const calls: string[] = [];
  const takeModel = (target: PiModel): void => {
    currentModel = target;
    current = levelAtSwitch ?? current;
  };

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
      setModel: (target) => {
        const marked = mark === undefined ? "" : ` marked ${String(mark.isOwn(target))}`;
        calls.push(`model ${target.id}${marked}`);
        const answer = answers[switches] ?? "switch";
        switches += 1;
        switch (answer) {
          case "switch":
            takeModel(target);
            return Promise.resolve(true);
          case "refuse":
            return Promise.resolve(false);
          case "throw":
            throw new TypeError("no key");
          case "reject":
            return Promise.reject(new RangeError("no key"));
          case "reject with text":
            // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a rejection that is not an Error is the case
            return Promise.reject("no key");
          case "switch, then throw":
            takeModel(target);
            throw new Error("session file");
          case "hold":
            return new Promise((resolve) => {
              release = () => {
                takeModel(target);
                resolve(true);
              };
            });
        }
      },
    },
    set,
    entries,
    calls,
    reads: () => reads,
    choose: (chosen) => {
      current = chosen;
    },
    model: () => currentModel,
    pick: (picked) => {
      currentModel = picked;
    },
    release: () => {
      release();
    },
  };
}

/** A lookup that a heal of no model may not call. */
function noLookup(): PiModel | undefined {
  return assert.fail("the heal looked up a model");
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
  createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

  // assert
  assert.deepStrictEqual(
    { reads: level.reads(), set: level.set, entries: level.entries },
    { reads: 0, set: [], entries: [] },
  );
});

describe("projectedModel", () => {
  test("uses the first matching target without consuming the start and restores the next turn", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    const settings = { effort: undefined, limits: [] };
    record.expect("review", settings, HAIKU);
    record.expect("review now", settings, OPUS);

    // act
    const projected = record.projectedModel("review now", FAUX);
    const before = [...level.calls];
    await record.runStarting("review now", FAUX);
    await record.messageStarted("review now", FAUX);
    const actual = level.model();
    await record.settle(actual);
    const next = record.projectedModel("Thanks.", level.model());

    // assert
    assert.deepStrictEqual(
      { projected, before, actual, next },
      { projected: HAIKU, before: [], actual: HAIKU, next: FAUX },
    );
  });

  test("a rewritten prompt uses the last unmatched target unless its own start overrides it", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    const settings = { effort: undefined, limits: [] };
    record.expect("review", settings, HAIKU);
    record.expect("rewrite", settings, OPUS);
    record.expect("notes", settings);

    // act
    const models = ["review", "other", "notes", undefined].map((prompt) =>
      record.projectedModel(prompt, FAUX),
    );
    const missing = record.projectedModel("review", undefined);

    // assert
    assert.deepStrictEqual(models, [HAIKU, OPUS, OPUS, FAUX]);
    assert.strictEqual(missing, undefined);
  });
});

describe("messageStarted", () => {
  test("FMRUN-01: opens the record at the user message whose text is the pending text", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("FMRUN-02: a typed start runs and adds its limits while a Skill limit is open", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: ["Skill"] }, undefined);
    record.expect("<skill>review</skill>", { effort: "high", limits: ["Write"] });

    // act
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(
      { set: level.set, limits: record.limits() },
      { set: ["high"], limits: ["Skill", "Write"] },
    );
  });

  test("FMRUN-01: opens the record at a user message whose text starts with the pending text", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    await record.messageStarted("<skill>review</skill>\n[image 1]", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
  });

  test("FMRUN-01: a user message that matches no pending start opens nothing", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    await record.messageStarted("Thanks.", undefined);
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual({ reads: level.reads(), set: level.set }, { reads: 0, set: [] });
  });

  test("FMRUN-01: a pending start opens the record only once", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });
    await record.messageStarted("<skill>review</skill>", undefined);
    level.choose("low");

    // act
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "low");
  });
});

describe("start", () => {
  test("D-RG5-02: an effort equal to the current level sets no level", async () => {
    // arrange
    const level = sessionLevel("high");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: [] }, undefined);
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-01: settings with no effort open the record and set no level", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: undefined, limits: ["Write"] }, undefined);
    const during = record.limits();
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual({ during, set: level.set }, { during: ["Write"], set: [] });
  });

  test("D-RG5-01: two starts end at the second effort, and the end restores the first level once", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: [] }, undefined);
    record.start({ effort: "low", limits: [] }, undefined);
    const during = level.pi.getThinkingLevel();
    await record.settle(undefined);

    // assert
    assert.strictEqual(during, "low");
    assert.deepStrictEqual(level.set, ["high", "low", "medium"]);
  });

  test("D-RG5-02: appends an open entry with the level to restore and the level it sets before it sets the level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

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
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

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
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: [] }, undefined);
    record.start({ effort: undefined, limits: [] }, undefined);

    // assert
    assert.deepStrictEqual(level.entries, []);
  });

  test("D-RG5-02: a later start keeps the level the user chose since the record set one, as the level to restore", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("low");

    // act
    record.start({ effort: "max", limits: [] }, undefined);
    const during = level.pi.getThinkingLevel();
    await record.settle(undefined);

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

  test("D-RG5-02: a later start with no effort keeps the level the user chose since the record set one", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("low");

    // act
    record.start({ effort: undefined, limits: ["Write"] }, undefined);
    level.choose("high");
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("D-RG7-01: a start with a model and an effort sets the effort and switches no model", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: [], model: "haiku" }, FAUX);

    // assert
    assert.deepStrictEqual(level.calls, [
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "high" })}`,
      "set high",
    ]);
    assert.strictEqual(level.model(), FAUX);
  });

  test("D-RG7-01: a start with only a model reads, sets, appends, and writes nothing", () => {
    // arrange
    const level = sessionLevel("low");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: undefined, limits: [], model: "haiku" }, FAUX);

    // assert
    assert.deepStrictEqual(
      { reads: level.reads(), calls: level.calls, env, limits: record.limits() },
      { reads: 0, calls: [], env: {}, limits: [] },
    );
  });

  test("D-RG7-01: a start with only a model leaves an open record unchanged", async () => {
    // arrange
    const level = sessionLevel("low");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: ["Write"] }, FAUX);
    level.choose("minimal");
    const calls = [...level.calls];
    const reads = level.reads();

    // act
    record.start({ effort: undefined, limits: [], model: "haiku" }, FAUX);
    const envAfterStart = { ...env };
    const limitsAfterStart = record.limits();
    await record.settle(FAUX);

    // assert
    assert.deepStrictEqual(
      {
        reads: level.reads() - reads,
        calls: level.calls.slice(calls.length),
        envAfterStart,
        limitsAfterStart,
      },
      {
        reads: 1,
        calls: [`entry ${JSON.stringify({ state: "closed" })}`],
        envAfterStart: { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: JSON.stringify(["Write"]) },
        limitsAfterStart: ["Write"],
      },
    );
  });

  test("D-RG7-01: a typed start of settings with only a model still switches the model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect(
      "<skill>review</skill>",
      { effort: undefined, limits: [], model: "haiku" },
      HAIKU,
    );

    // act
    await record.messageStarted("<skill>review</skill>", FAUX);

    // assert
    assert.deepStrictEqual(
      { switches: level.calls.filter((call) => call.startsWith("model ")), model: level.model() },
      { switches: ["model claude-haiku-5-5"], model: HAIKU },
    );
  });
});

describe("settle", () => {
  test("FMRUN-03: gives the session its level back at the end of the run", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "medium");
  });

  test("D-RG5-02: keeps a level that the user chose during the run", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("low");

    // act
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "low");
  });

  test("FMRUN-03: closes the record, so a second end restores nothing", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    await record.settle(undefined);
    level.choose("xhigh");

    // act
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high", "medium"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "xhigh");
  });

  test("FMRUN-03: appends a closed entry after it gives the level back", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.calls, [
      'entry {"state":"open","restore":"medium","set":"high"}',
      "set high",
      "set medium",
      'entry {"state":"closed"}',
    ]);
  });

  test("FMRUN-03: a run that appended no entry appends none at its end", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: [] }, undefined);

    // act
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.entries, []);
  });

  test("FMRUN-03: drops every pending start", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });
    await record.settle(undefined);

    // act
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });
});

describe("start for a model", () => {
  test("D-RG5-02: sets the nearest lower level that the model supports", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "low", limits: [] }, piModel(true, { low: null }));

    // assert
    assert.deepStrictEqual(level.set, ["minimal"]);
  });

  test("D-RG5-02: sets the effort itself when the model supports no lower level above off", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "low", limits: [] }, piModel(true, { minimal: null, low: null }));

    // assert
    assert.deepStrictEqual(level.set, ["low"]);
  });

  test("D-RG5-02: sets no level when the nearest supported level is the current one", async () => {
    // arrange
    const level = sessionLevel("minimal");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "low", limits: [] }, piModel(true, { low: null }));
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-02: restores the session level when the level Pi kept is still current", async () => {
    // arrange
    const level = sessionLevel("high", (next) => (next === "low" ? "medium" : next));
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "low", limits: [] }, piModel(true, { minimal: null, low: null }));

    // act
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, ["low", "high"]);
    assert.strictEqual(level.pi.getThinkingLevel(), "high");
  });

  test("D-RG5-02: leaves the level alone and appends no entry for a model that cannot think", async () => {
    // arrange
    const level = sessionLevel("off", () => "off");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: [] }, piModel(false));
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.calls, []);
  });

  test("D-RG5-02: a pending start runs for the model of its user message", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    await record.messageStarted("<skill>review</skill>", piModel(true, { high: null }));

    // assert
    assert.deepStrictEqual(level.set, []);
  });
});

describe("sessionStarted", () => {
  test("FMRUN-03: drops the open record without touching the level", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    await record.sessionStarted(branchOf(), FAUX, noLookup);
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "medium", set: "high" }),
    ]);
  });

  test("FMRUN-03: drops every pending start", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    await record.sessionStarted(branchOf(), FAUX, noLookup);
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("D-RG5-02: restores the level of an open last entry while the level it set is current, then closes it", async () => {
    // arrange
    const level = sessionLevel("high");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    await record.sessionStarted(
      branchOf({ state: "open", restore: "medium", set: "high" }),
      FAUX,
      noLookup,
    );

    // assert
    assert.deepStrictEqual(level.calls, ["set medium", 'entry {"state":"closed"}']);
    assert.deepStrictEqual(level.entries, [runEntry({ state: "closed" })]);
  });

  test("D-RG5-02: keeps a level other than the one an open last entry set, and closes the entry", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    await record.sessionStarted(
      branchOf({ state: "open", restore: "medium", set: "high" }),
      FAUX,
      noLookup,
    );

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
    test(`D-RG5-02: ${label} heals nothing`, async () => {
      // arrange
      const level = sessionLevel("high");
      const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

      // act
      await record.sessionStarted(branch, FAUX, noLookup);

      // assert
      assert.deepStrictEqual({ reads: level.reads(), calls: level.calls }, { reads: 0, calls: [] });
    });
  }

  const OPEN_ON_HAIKU = { state: "open", restore: "medium", set: "high", ...ON_HAIKU };

  /**
   * A lookup over a registry that holds `models`, of which those in `keyed`
   * have a key, that writes each lookup to `calls`.
   */
  function registryLookup(
    calls: string[],
    models: readonly PiModel[],
    keyed: readonly PiModel[] = models,
  ): (ref: { readonly provider: string; readonly id: string }) => PiModel | undefined {
    return (ref) => {
      calls.push(`lookup ${ref.provider}/${ref.id}`);
      const found = models.find((model) => model.provider === ref.provider && model.id === ref.id);
      return found !== undefined && keyed.includes(found) ? found : undefined;
    };
  }

  test("D-RG7-04: switches back to the model to restore of an open last entry while the session is on its model, then heals the level", async () => {
    // arrange
    const mark = createOwnModelSwitches();
    const level = sessionLevel("high", undefined, { model: HAIKU, levelAtSwitch: "minimal", mark });
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: mark });

    // act
    await record.sessionStarted(
      branchOf(OPEN_ON_HAIKU),
      HAIKU,
      registryLookup(level.calls, [FAUX, HAIKU]),
    );

    // assert
    assert.deepStrictEqual(
      { model: level.model(), calls: level.calls },
      {
        model: FAUX,
        calls: [
          "lookup faux/faux-1",
          "model faux-1 marked true",
          "set medium",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
      },
    );
  });

  test("D-RG7-04: the heal keeps a level the user chose after the run on the model it gives back", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { model: HAIKU, levelAtSwitch: "minimal" });
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    await record.sessionStarted(
      branchOf(OPEN_ON_HAIKU),
      HAIKU,
      registryLookup(level.calls, [FAUX, HAIKU]),
    );

    // assert
    assert.deepStrictEqual(level.calls, [
      "lookup faux/faux-1",
      "model faux-1",
      "set low",
      `entry ${JSON.stringify({ state: "closed" })}`,
    ]);
  });

  test("D-RG7-04: an open last entry whose model is not the session's switches no model and heals the level", async () => {
    // arrange
    const level = sessionLevel("high", undefined, { model: OPUS });
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    await record.sessionStarted(
      branchOf(OPEN_ON_HAIKU),
      OPUS,
      registryLookup(level.calls, [FAUX, HAIKU]),
    );

    // assert
    assert.deepStrictEqual(
      { model: level.model(), calls: level.calls },
      { model: OPUS, calls: ["set medium", `entry ${JSON.stringify({ state: "closed" })}`] },
    );
  });

  for (const { label, registry, keyed } of [
    { label: "that the registry does not hold", registry: [HAIKU], keyed: [HAIKU] },
    { label: "without a key", registry: [FAUX, HAIKU], keyed: [HAIKU] },
  ]) {
    test(`T-07-07: a model to restore ${label} switches no model, with one debug line, and heals the level`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const level = sessionLevel("high", undefined, { model: HAIKU });
      const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

      // act
      await record.sessionStarted(
        branchOf(OPEN_ON_HAIKU),
        HAIKU,
        registryLookup(level.calls, registry, keyed),
      );

      // assert
      assert.deepStrictEqual(
        { model: level.model(), calls: level.calls, diagnostics },
        {
          model: HAIKU,
          calls: [
            "lookup faux/faux-1",
            "set medium",
            `entry ${JSON.stringify({ state: "closed" })}`,
          ],
          diagnostics: ["[run-settings] model heal skipped: no model to restore with a key"],
        },
      );
    });
  }

  for (const { label, entry } of [
    { label: "an entry with no models", entry: { state: "open", restore: "medium", set: "high" } },
    {
      label: "an entry with a model to restore and no model",
      entry: { state: "open", restore: "medium", set: "high", restoreModel: ON_HAIKU.restoreModel },
    },
  ]) {
    test(`D-RG7-04: ${label} heals the level only`, async () => {
      // arrange
      const level = sessionLevel("high", undefined, { model: HAIKU });
      const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

      // act
      await record.sessionStarted(
        branchOf(entry),
        HAIKU,
        registryLookup(level.calls, [FAUX, HAIKU]),
      );

      // assert
      assert.deepStrictEqual(
        { model: level.model(), calls: level.calls },
        { model: HAIKU, calls: ["set medium", `entry ${JSON.stringify({ state: "closed" })}`] },
      );
    });
  }

  for (const { label, thrown, kind } of [
    { label: "an error", thrown: new TypeError("no registry"), kind: "TypeError" },
    { label: "a value that is no Error", thrown: "lost", kind: "string" },
  ]) {
    test(`NFR-2: a heal whose lookup throws ${label} switches no model, with one debug line, and heals the level`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const level = sessionLevel("high", undefined, { model: HAIKU });
      const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

      // act
      await record.sessionStarted(branchOf(OPEN_ON_HAIKU), HAIKU, () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- NFR-2: one row throws a value that is no Error
        throw thrown;
      });

      // assert
      assert.deepStrictEqual(
        { model: level.model(), calls: level.calls, diagnostics },
        {
          model: HAIKU,
          calls: ["set medium", `entry ${JSON.stringify({ state: "closed" })}`],
          diagnostics: [`[run-settings] model heal skipped: lookup failed: ${kind}`],
        },
      );
    });
  }

  test("NFR-2: a heal whose switch Pi rejects still heals the level, with one debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("low", undefined, { model: HAIKU, answers: ["reject"] });
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    await record.sessionStarted(
      branchOf(OPEN_ON_HAIKU),
      HAIKU,
      registryLookup(level.calls, [FAUX, HAIKU]),
    );

    // assert
    assert.deepStrictEqual(
      { model: level.model(), calls: level.calls, diagnostics },
      {
        model: HAIKU,
        calls: [
          "lookup faux/faux-1",
          "model faux-1",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
        diagnostics: ["[run-settings] model switch failed: RangeError"],
      },
    );
  });

  test("D-RG7-04: a run that a new session aborts gives the session's model back at its end, and the new session heals nothing", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted("<skill>review</skill>", FAUX);

    // act
    await record.settle(level.model());
    await record.sessionStarted(branchOf(), level.model(), noLookup);

    // assert
    assert.deepStrictEqual(
      { model: level.model(), switches: level.calls.filter((call) => call.startsWith("model ")) },
      { model: FAUX, switches: ["model claude-haiku-5-5", "model faux-1"] },
    );
  });
});

describe("inputArrived", () => {
  test("FMRUN-03: an idle input drops every pending start", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.inputArrived(false);
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, []);
  });

  test("FMRUN-03: a pending start that a failed prompt left opens nothing at the next idle prompt", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    record.inputArrived(false);
    await record.runStarting("Thanks.", undefined);
    await record.messageStarted("Thanks.", undefined);

    // assert
    assert.deepStrictEqual({ set: level.set, entries: level.entries }, { set: [], entries: [] });
  });

  test("FMRUN-03: two skills queued during a run keep their starts until their messages start", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.inputArrived(true);
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });
    record.inputArrived(true);
    record.expect("<skill>audit</skill>", { effort: "max", limits: [] });

    // act
    await record.messageStarted("<skill>review</skill>", undefined);
    await record.messageStarted("<skill>audit</skill>", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high", "max"]);
  });
});

describe("messageStarted", () => {
  test("FMRUN-03: a queued start that begins before an earlier one keeps the earlier one pending", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: undefined, limits: ["Write"] });
    record.expect("<skill>audit</skill>", { effort: undefined, limits: ["Bash"] });

    // act
    await record.messageStarted("<skill>audit</skill>", undefined);
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(record.limits(), ["Bash", "Write"]);
  });
});

describe("runStarting", () => {
  test("FMRUN-03: closes a record that is still open when the next run starts", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    await record.runStarting("Thanks.", undefined);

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
    test(`FMRUN-01: a pending start that the prompt ${label} waits for its user message`, async () => {
      // arrange
      const level = sessionLevel("medium");
      const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
      record.expect("<skill>review</skill>", { effort: "high", limits: [] });

      // act
      await record.runStarting(prompt, undefined);
      const atRunStart = [...level.set];
      await record.messageStarted(prompt, undefined);

      // assert
      assert.deepStrictEqual({ atRunStart, set: level.set }, { atRunStart: [], set: ["high"] });
    });
  }

  test("FMRUN-01: a pending start whose text a later handler rewrote opens the record at the start of its run, with one debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: "high", limits: [] });

    // act
    await record.runStarting("Rewritten review.", undefined);
    await record.messageStarted("Rewritten review.", undefined);

    // assert
    assert.deepStrictEqual(level.set, ["high"]);
    assert.deepStrictEqual(diagnostics, [
      "[run-settings] before_agent_start opened a start that no user message matched",
    ]);
  });

  test("FMRUN-03: closes the old record before it opens a start that no user message matched", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    record.expect("<skill>audit</skill>", { effort: "max", limits: [] });

    // act
    await record.runStarting("Rewritten audit.", undefined);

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

  for (const { label, failure, kind } of [
    { label: "throws an error", failure: new Error("session file"), kind: "Error" },
    { label: "throws a text", failure: "session file", kind: "string" },
  ]) {
    test(`FMRUN-02: a close of the old record that ${label} at the run start still opens a start that no user message matched, with one debug line`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const level = sessionLevel("medium");
      const record = createRunRecord(
        {
          ...level.pi,
          appendEntry: (customType, data) => {
            if (JSON.stringify(data) === JSON.stringify({ state: "closed" })) {
              // eslint-disable-next-line @typescript-eslint/only-throw-error -- a throw that is not an Error is the case
              throw failure;
            }

            level.pi.appendEntry(customType, data);
          },
        },
        { env: {}, ownSwitches: createOwnModelSwitches() },
      );
      record.start({ effort: "high", limits: [] }, undefined);
      record.expect("<skill>audit</skill>", { effort: "max", limits: ["Write"] });

      // act
      await record.runStarting("Rewritten audit.", undefined);

      // assert
      assert.deepStrictEqual(
        { limits: record.limits(), level: level.pi.getThinkingLevel(), diagnostics },
        {
          limits: ["Write"],
          level: "max",
          diagnostics: [
            `[run-settings] the close at the run start failed: ${kind}`,
            "[run-settings] before_agent_start opened a start that no user message matched",
          ],
        },
      );
    });
  }

  test("D-RG7-04: a typed start whose text a later handler rewrote switches the session to its model at the start of its run", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: undefined, limits: [] }, HAIKU);

    // act
    await record.runStarting("Rewritten review.", FAUX);

    // assert
    assert.deepStrictEqual(
      { model: level.model(), calls: level.calls },
      {
        model: HAIKU,
        calls: [
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU })}`,
          "model claude-haiku-5-5",
        ],
      },
    );
  });

  test("D-RG7-04: a typed start that the prompt matches switches no model before its user message", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: undefined, limits: [] }, HAIKU);

    // act
    await record.runStarting("<skill>review</skill>", FAUX);
    const atRunStart = level.model();
    await record.messageStarted("<skill>review</skill>", FAUX);

    // assert
    assert.deepStrictEqual(
      { atRunStart, model: level.model() },
      { atRunStart: FAUX, model: HAIKU },
    );
  });

  test("D-RG7-04: a start that the run start opens after a typed one starts on the typed start's model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: undefined, limits: [] }, HAIKU);
    record.expect("<skill>audit</skill>", { effort: "high", limits: [] });

    // act
    await record.runStarting("Rewritten review and audit.", FAUX);

    // assert
    assert.deepStrictEqual(level.set, ["medium"]);
  });

  test("FMRUN-03: a run that a custom message starts only closes the record", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    record.expect("<skill>review</skill>", { effort: "max", limits: [] });

    // act
    await record.runStarting(undefined, undefined);
    const afterRunStart = [...level.set];
    await record.messageStarted("<skill>review</skill>", undefined);

    // assert
    assert.deepStrictEqual(
      { afterRunStart, set: level.set },
      { afterRunStart: ["high", "medium"], set: ["high", "medium", "max"] },
    );
  });
});

describe("a typed start on a model", () => {
  const REVIEW = "<skill>review</skill>";

  // A record whose pending typed start of REVIEW targets `target`.
  function typedRecord(
    level: ReturnType<typeof sessionLevel>,
    settings: RunSettings,
    target: PiModel,
    mark = createOwnModelSwitches(),
  ): RunRecord {
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: mark });
    record.expect(REVIEW, settings, target);
    return record;
  }

  test("FMRUN-05: reads the level before it switches the session to the start's model", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { levelAtSwitch: "medium" });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);

    // act
    await record.messageStarted(REVIEW, FAUX);

    // assert
    assert.deepStrictEqual(level.calls, [
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU })}`,
      "model claude-haiku-5-5",
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "medium", ...ON_HAIKU })}`,
    ]);
    assert.strictEqual(level.model(), HAIKU);
  });

  test("FMRUN-05: sets the effort after the switch, clamped against the start's model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);

    // act
    await record.messageStarted(REVIEW, FAUX);

    // assert
    assert.deepStrictEqual(level.calls, [
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU })}`,
      "model claude-haiku-5-5",
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "medium", ...ON_HAIKU })}`,
      "set medium",
    ]);
  });

  test("D-RG7-04: a start on the session's own model switches no model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, piModel(true));

    // act
    await record.messageStarted(REVIEW, FAUX);

    // assert
    assert.deepStrictEqual(level.calls, [
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "high" })}`,
      "set high",
    ]);
  });

  test("D-RG7-04: a start while the session has no model switches no model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);

    // act
    await record.messageStarted(REVIEW, undefined);

    // assert
    assert.deepStrictEqual(level.calls, [
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "high" })}`,
      "set high",
    ]);
  });

  test("D-RG7-05: the mark holds the target while Pi switches and is clear once the switch ends", async () => {
    // arrange
    const mark = createOwnModelSwitches();
    const level = sessionLevel("low", undefined, { mark });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU, mark);

    // act
    await record.messageStarted(REVIEW, FAUX);

    // assert
    assert.deepStrictEqual(
      { switches: level.calls.filter((call) => call.startsWith("model ")), own: mark.isOwn(HAIKU) },
      { switches: ["model claude-haiku-5-5 marked true"], own: false },
    );
  });

  for (const { answer, line } of [
    { answer: "refuse", line: "model switch failed: no configured key" },
    { answer: "throw", line: "model switch failed: TypeError" },
    { answer: "reject", line: "model switch failed: RangeError" },
    { answer: "reject with text", line: "model switch failed: string" },
  ] as const) {
    test(`NFR-2: a switch that Pi answers with ${answer} runs the start on the session's model, with one debug line`, async (t) => {
      // arrange
      const diagnostics = captureDebugLog(t);
      const mark = createOwnModelSwitches();
      const level = sessionLevel("low", undefined, { answers: [answer], mark });
      const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU, mark);

      // act
      await record.messageStarted(REVIEW, FAUX);

      // assert
      assert.deepStrictEqual(
        { calls: level.calls, own: mark.isOwn(HAIKU), model: level.model(), diagnostics },
        {
          calls: [
            `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU })}`,
            "model claude-haiku-5-5 marked true",
            `entry ${JSON.stringify({ state: "open", restore: "low", set: "high", ...ON_HAIKU })}`,
            "set high",
          ],
          own: false,
          model: FAUX,
          diagnostics: [`[run-settings] ${line}`],
        },
      );
    });
  }

  test("FMRUN-05: the end of the run gives the session's model back, then its level", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(level.calls.slice(4), [
      "model faux-1",
      "set low",
      `entry ${JSON.stringify({ state: "closed" })}`,
    ]);
    assert.strictEqual(level.model(), FAUX);
  });

  test("D-RG7-04: the end of the run keeps a level the user chose on the start's model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    level.choose("minimal");

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(level.calls.slice(4), [
      "model faux-1",
      "set minimal",
      `entry ${JSON.stringify({ state: "closed" })}`,
    ]);
  });

  test("D-RG7-04: the end of the run on a model the user picked switches no model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    level.pick(OPUS);
    level.choose("medium");
    record.modelSelected(OPUS);

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(level.calls.slice(4), [
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "medium" })}`,
      "set low",
      `entry ${JSON.stringify({ state: "closed" })}`,
    ]);
    assert.strictEqual(level.model(), OPUS);
  });

  test("NFR-2: a switch back that Pi refuses leaves the session on the start's model, with one debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("low", undefined, { answers: ["switch", "refuse"] });
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { model: level.model(), tail: level.calls.slice(4), diagnostics },
      {
        model: HAIKU,
        tail: ["model faux-1", "set low", `entry ${JSON.stringify({ state: "closed" })}`],
        diagnostics: ["[run-settings] model switch failed: no configured key"],
      },
    );
  });

  test("D-RG7-04: a refused switch of a second start still gives the model from before the run back", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { answers: ["switch", "refuse"] });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    record.expect("<skill>audit</skill>", { effort: undefined, limits: [] }, OPUS);
    await record.messageStarted(REVIEW, FAUX);
    await record.messageStarted("<skill>audit</skill>", level.model());

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { model: level.model(), switches: level.calls.filter((call) => call.startsWith("model ")) },
      {
        model: FAUX,
        switches: ["model claude-haiku-5-5", "model claude-opus-5-5", "model faux-1"],
      },
    );
  });

  test("NFR-2: a switch that fails after Pi took the start's model still gives the model and level back", async () => {
    // arrange
    const level = sessionLevel("low", undefined, {
      levelAtSwitch: "medium",
      answers: ["switch, then throw"],
    });
    const record = typedRecord(level, { effort: undefined, limits: ["Write"] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    const afterStart = level.model();

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { afterStart, model: level.model(), calls: level.calls },
      {
        afterStart: HAIKU,
        model: FAUX,
        calls: [
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU })}`,
          "model claude-haiku-5-5",
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "medium", ...ON_HAIKU })}`,
          "model faux-1",
          "set low",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
      },
    );
  });

  test("D-RG7-04: a second typed start in one run gives back the session's model from before the first", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    record.expect("<skill>plan</skill>", { effort: undefined, limits: [] }, OPUS);
    await record.messageStarted(REVIEW, FAUX);
    await record.messageStarted("<skill>plan</skill>", level.model());

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      level.calls.filter((call) => call.startsWith("model ")),
      ["model claude-haiku-5-5", "model claude-opus-5-5", "model faux-1"],
    );
    assert.strictEqual(level.model(), FAUX);
  });

  test("D-RG7-04: the end of a run whose last typed start switched to the model from before the run switches no model and gives the level back", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { levelAtSwitch: "medium" });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    record.expect("<skill>plan</skill>", { effort: undefined, limits: [] }, FAUX);
    await record.messageStarted(REVIEW, FAUX);
    await record.messageStarted("<skill>plan</skill>", level.model());

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      {
        model: level.model(),
        switches: level.calls.filter((call) => call.startsWith("model ")),
        tail: level.calls.slice(-2),
      },
      {
        model: FAUX,
        switches: ["model claude-haiku-5-5", "model faux-1"],
        tail: ["set low", `entry ${JSON.stringify({ state: "closed" })}`],
      },
    );
  });

  test("D-RG7-04: a typed start after the user picked a model in the run gives back the picked model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    record.expect("<skill>plan</skill>", { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    level.pick(OPUS);
    record.modelSelected(OPUS);
    await record.messageStarted("<skill>plan</skill>", level.model());

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      level.calls.filter((call) => call.startsWith("model ")),
      ["model claude-haiku-5-5", "model claude-haiku-5-5", "model claude-opus-5-5"],
    );
    assert.strictEqual(level.model(), OPUS);
  });

  test("D-RG7-04: a typed start after the user picked a model in a run that an effort opened gives back the picked model", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    record.start({ effort: "high", limits: [] }, FAUX);
    level.pick(OPUS);
    record.modelSelected(OPUS);
    await record.messageStarted(REVIEW, level.model());

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { switches: level.calls.filter((call) => call.startsWith("model ")), model: level.model() },
      { switches: ["model claude-haiku-5-5", "model claude-opus-5-5"], model: OPUS },
    );
  });

  test("D-RG7-04: a typed start in a run that opened with no model gives back the model it switched from", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    record.start({ effort: "high", limits: [] }, undefined);
    await record.messageStarted(REVIEW, OPUS);

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      level.calls.filter((call) => call.startsWith("model ")),
      ["model claude-haiku-5-5", "model claude-opus-5-5"],
    );
  });

  test("D-RG7-04: a user who picks another model and then the start's model again keeps the start's model at the end", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: "high", limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    level.pick(OPUS);
    record.modelSelected(OPUS);
    level.pick(HAIKU);
    record.modelSelected(HAIKU);

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { model: level.model(), tail: level.calls.slice(4) },
      {
        model: HAIKU,
        tail: [
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "medium" })}`,
          "set low",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
      },
    );
  });

  test("D-RG7-05: a switch that the mark holds keeps the end of the run switching back", async () => {
    // arrange
    const mark = createOwnModelSwitches();
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU, mark);
    await record.messageStarted(REVIEW, FAUX);
    mark.begin(HAIKU);
    record.modelSelected(HAIKU);
    mark.end(HAIKU);

    // act
    await record.settle(level.model());

    // assert
    assert.strictEqual(level.model(), FAUX);
  });

  test("D-RG5-01: a run start while the end of the run still switches back switches no model again", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { answers: ["switch", "hold"] });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    const settling = record.settle(level.model());

    // act
    const starting = record.runStarting("Thanks.", level.model());
    level.release();
    await starting;
    await settling;

    // assert
    assert.deepStrictEqual(
      level.calls.filter((call) => call.startsWith("model ")),
      ["model claude-haiku-5-5", "model faux-1"],
    );
    assert.strictEqual(level.model(), FAUX);
  });

  test("D-RG5-01: a run start waits for the end of the run that still switches back", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { answers: ["switch", "hold"] });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    const settling = record.settle(level.model());
    const order: string[] = [];

    // act
    const starting = record.runStarting("Thanks.", level.model()).then(() => {
      order.push("run started");
    });
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
    order.push("switch back ends");
    level.release();
    await starting;
    await settling;

    // assert
    assert.deepStrictEqual(order, ["switch back ends", "run started"]);
  });

  test("D-RG5-01: a typed start that a run start opens while the end of the run still switches back starts from the model the close gave back", async () => {
    // arrange
    const mark = createOwnModelSwitches();
    const level = sessionLevel("low", undefined, { answers: ["switch", "hold"], mark });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU, mark);
    await record.messageStarted(REVIEW, FAUX);
    const settling = record.settle(level.model());
    record.expect("<skill>plan</skill>", { effort: undefined, limits: [] }, OPUS);
    const starting = record.runStarting("Rewritten plan.", level.model());
    level.release();
    await starting;
    await settling;

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { switches: level.calls.filter((call) => call.startsWith("model ")), model: level.model() },
      {
        switches: [
          "model claude-haiku-5-5 marked true",
          "model faux-1 marked true",
          "model claude-opus-5-5 marked true",
          "model faux-1 marked true",
        ],
        model: FAUX,
      },
    );
  });

  test("FMRUN-02: a run start after a close under way that fails still opens a start that no user message matched", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { answers: ["switch", "hold"] });
    const record = createRunRecord(
      {
        ...level.pi,
        appendEntry: (customType, data) => {
          if (JSON.stringify(data) === JSON.stringify({ state: "closed" })) {
            throw new Error("session file");
          }

          level.pi.appendEntry(customType, data);
        },
      },
      { env: {}, ownSwitches: createOwnModelSwitches() },
    );
    record.expect(REVIEW, { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    const settling = record.settle(level.model());
    record.expect("<skill>plan</skill>", { effort: undefined, limits: ["Write"] });

    // act
    const starting = record.runStarting("Rewritten plan.", level.model());
    level.release();
    await assert.rejects(settling, { message: "session file" });
    await starting;

    // assert
    assert.deepStrictEqual(record.limits(), ["Write"]);
  });

  test("D-RG7-04: a switch to the start's model that ends after a pick of the user gives the pick back at the end, with one debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("low", undefined, { answers: ["hold"] });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    const starting = record.messageStarted(REVIEW, FAUX);
    level.pick(OPUS);
    record.modelSelected(OPUS);
    level.release();
    await starting;

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      { model: level.model(), calls: level.calls, diagnostics },
      {
        model: OPUS,
        calls: [
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU })}`,
          "model claude-haiku-5-5",
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "low" })}`,
          `entry ${JSON.stringify({ state: "open", restore: "low", set: "low", ...ON_HAIKU, restoreModel: { provider: "faux", id: "claude-opus-5-5" } })}`,
          "model claude-opus-5-5",
          "set low",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
        diagnostics: [
          "[run-settings] a model pick during the switch to the start's model becomes the model to give back",
        ],
      },
    );
  });

  test("D-RG7-04: a pick of the user that Pi runs after it took the start's model stays after the run, with one debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("low", undefined, { answers: ["switch", "hold"] });
    const record = typedRecord(level, { effort: undefined, limits: [] }, OPUS);
    record.expect("<skill>plan</skill>", { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    const starting = record.messageStarted("<skill>plan</skill>", level.model());
    level.release();
    level.pick(OPUS);
    record.modelSelected(OPUS);
    await starting;

    // act
    await record.settle(level.model());

    // assert
    assert.deepStrictEqual(
      {
        model: level.model(),
        switches: level.calls.filter((call) => call.startsWith("model ")),
        diagnostics,
      },
      {
        model: OPUS,
        switches: ["model claude-opus-5-5", "model claude-haiku-5-5"],
        diagnostics: [
          "[run-settings] a model pick during the switch to the start's model becomes the model to give back",
        ],
      },
    );
  });

  test("D-RG7-04: a pick of the user while the end of the run switches back wins, and the session's level comes back, with one debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const mark = createOwnModelSwitches();
    const level = sessionLevel("low", undefined, {
      levelAtSwitch: "medium",
      answers: ["switch", "hold"],
      mark,
    });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU, mark);
    await record.messageStarted(REVIEW, FAUX);

    // act
    const settling = record.settle(level.model());
    level.pick(OPUS);
    record.modelSelected(OPUS);
    level.release();
    await settling;

    // assert
    assert.deepStrictEqual(
      { model: level.model(), tail: level.calls.slice(3), diagnostics },
      {
        model: OPUS,
        tail: [
          "model faux-1 marked true",
          "model claude-opus-5-5 marked true",
          "set low",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
        diagnostics: [
          "[run-settings] a model pick during the switch back wins over the model to restore",
        ],
      },
    );
  });

  test("D-RG7-04: a newer pick of the user while the record switches to an earlier pick at the end of the run wins, with one more debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const mark = createOwnModelSwitches();
    const level = sessionLevel("low", undefined, { answers: ["switch", "hold", "hold"], mark });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU, mark);
    await record.messageStarted(REVIEW, FAUX);
    const settling = record.settle(level.model());
    level.pick(OPUS);
    record.modelSelected(OPUS);
    level.release();
    await new Promise((resolve) => {
      setImmediate(resolve);
    });

    // act
    level.pick(HAIKU);
    record.modelSelected(HAIKU);
    level.release();
    await settling;

    // assert
    assert.deepStrictEqual(
      { model: level.model(), tail: level.calls.slice(2), diagnostics },
      {
        model: HAIKU,
        tail: [
          "model faux-1 marked true",
          "model claude-opus-5-5 marked true",
          "model claude-haiku-5-5 marked true",
          "set low",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
        diagnostics: [
          "[run-settings] a model pick during the switch back wins over the model to restore",
          "[run-settings] a newer model pick during the switch to a pick wins over it",
        ],
      },
    );
  });

  test("NFR-2: a switch to the pick of the user that Pi refuses after the switch back leaves the session's model and level, with one more debug line", async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const level = sessionLevel("low", undefined, {
      levelAtSwitch: "medium",
      answers: ["switch", "hold", "refuse"],
    });
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);

    // act
    const settling = record.settle(level.model());
    level.pick(OPUS);
    record.modelSelected(OPUS);
    level.release();
    await settling;

    // assert
    assert.deepStrictEqual(
      {
        model: level.model(),
        level: level.pi.getThinkingLevel(),
        tail: level.calls.slice(3),
        diagnostics,
      },
      {
        model: FAUX,
        level: "low",
        tail: [
          "model faux-1",
          "model claude-opus-5-5",
          "set low",
          `entry ${JSON.stringify({ state: "closed" })}`,
        ],
        diagnostics: [
          "[run-settings] a model pick during the switch back wins over the model to restore",
          "[run-settings] model switch failed: no configured key",
        ],
      },
    );
  });

  test("D-RG5-01: a start that the run start opens takes the model the close gave back", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = typedRecord(level, { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted(REVIEW, FAUX);
    record.expect("<skill>plan</skill>", { effort: "high", limits: [] });

    // act
    await record.runStarting("Rewritten plan.", level.model());

    // assert
    assert.deepStrictEqual(level.calls.slice(2), [
      "model faux-1",
      "set low",
      `entry ${JSON.stringify({ state: "closed" })}`,
      `entry ${JSON.stringify({ state: "open", restore: "low", set: "high" })}`,
      "set high",
    ]);
  });
});

describe("modelSelected", () => {
  test("D-RG5-02: takes the level Pi set for a model switch as the level the record set", async () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("medium");

    // act
    record.modelSelected(piModel(true));
    await record.settle(undefined);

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
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: "high", limits: [] }, undefined);

    // act
    record.modelSelected(piModel(true));

    // assert
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "low", set: "high" }),
    ]);
  });

  test("D-RG7-05: a switch that the mark holds as the extension's own changes nothing", () => {
    // arrange
    const mark = createOwnModelSwitches();
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: mark });
    record.start({ effort: "high", limits: [] }, undefined);
    level.choose("medium");
    mark.begin(HAIKU);

    // act
    record.modelSelected(HAIKU);

    // assert
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "low", set: "high" }),
    ]);
  });

  test("D-RG7-04: a pick after a typed start appends an open entry that names no model", async () => {
    // arrange
    const level = sessionLevel("low", undefined, { answers: ["refuse"] });
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.expect("<skill>review</skill>", { effort: undefined, limits: [] }, HAIKU);
    await record.messageStarted("<skill>review</skill>", FAUX);

    // act
    record.modelSelected(OPUS);
    record.modelSelected(FAUX);

    // assert
    assert.deepStrictEqual(level.entries, [
      runEntry({ state: "open", restore: "low", set: "low", ...ON_HAIKU }),
      runEntry({ state: "open", restore: "low", set: "low" }),
    ]);
  });

  test("D-RG5-02: a switch while the open record set no level reads and changes nothing", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);
    const readsBefore = level.reads();

    // act
    record.modelSelected(piModel(true));

    // assert
    assert.deepStrictEqual(
      { reads: level.reads() - readsBefore, calls: level.calls },
      { reads: 0, calls: [] },
    );
  });

  test("D-RG5-02: a switch while no record set a level reads and changes nothing", () => {
    // arrange
    const level = sessionLevel("low");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: [] }, undefined);
    const readsBefore = level.reads();

    // act
    record.modelSelected(piModel(true));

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
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    const limits = record.limits();

    // assert
    assert.deepStrictEqual({ limits, reads: level.reads() }, { limits: [], reads: 0 });
  });

  test("FMRUN-02: a start with limits and no effort holds its limits and sets no level", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: undefined, limits: ["Write", "Bash(rm *)"] }, undefined);

    // assert
    assert.deepStrictEqual(
      { limits: record.limits(), set: level.set, entries: level.entries },
      { limits: ["Write", "Bash(rm *)"], set: [], entries: [] },
    );
  });

  test("D-RG5-01: two starts keep the last effort and the union of their limits, and the end restores the level once", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: ["Bash", "Write"] }, undefined);
    record.start({ effort: "low", limits: ["Write", "Read"] }, undefined);
    const during = { level: level.pi.getThinkingLevel(), limits: record.limits() };
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(during, { level: "low", limits: ["Bash", "Write", "Read"] });
    assert.deepStrictEqual(
      { limits: record.limits(), set: level.set },
      { limits: [], set: ["high", "low", "medium"] },
    );
  });

  test("FMRUN-03: the start of the next run drops the limits of a record left open", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    await record.runStarting("Thanks.", undefined);

    // assert
    assert.deepStrictEqual(record.limits(), []);
  });

  test("FMRUN-03: a session start drops the limits of the open record", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    await record.sessionStarted([], FAUX, noLookup);

    // assert
    assert.deepStrictEqual(record.limits(), []);
  });
});

describe("the variable of a background child", () => {
  test("D-RG5-07: a start that adds limits writes the record's rules, each once", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });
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
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });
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
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: "high", limits: [] }, undefined);

    // assert
    assert.deepStrictEqual(env, {});
  });

  test("D-RG5-07: rules over 65,536 bytes set no variable", () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = {};
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.start({ effort: undefined, limits: ["x".repeat(65_536)] }, undefined);

    // assert
    assert.deepStrictEqual(env, {});
  });

  for (const { label, close } of [
    {
      label: "the end of the run",
      close: (record: RunRecord): Promise<void> => record.settle(undefined),
    },
    {
      label: "the start of the next run",
      close: (record: RunRecord): Promise<void> => record.runStarting("Thanks.", undefined),
    },
    {
      label: "a session start",
      close: (record: RunRecord): Promise<void> => {
        return record.sessionStarted([], FAUX, noLookup);
      },
    },
  ]) {
    test(`D-RG5-07: ${label} removes the variable`, async () => {
      // arrange
      const level = sessionLevel("medium");
      const env: NodeJS.ProcessEnv = { PI_SUBAGENT_PARENT_SESSION: "s1" };
      const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });
      record.start({ effort: undefined, limits: ["Write"] }, undefined);

      // act
      await close(record);

      // assert
      assert.deepStrictEqual(env, { PI_SUBAGENT_PARENT_SESSION: "s1" });
    });
  }

  test("D-RG5-07: a session start removes a variable that the record did not set", async () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Write"]' };
    const record = createRunRecord(level.pi, { env, ownSwitches: createOwnModelSwitches() });

    // act
    await record.sessionStarted([], FAUX, noLookup);

    // assert
    assert.deepStrictEqual(env, {});
  });

  test("D-RG5-07: a child's record never writes or removes the variable", async () => {
    // arrange
    const level = sessionLevel("medium");
    const env: NodeJS.ProcessEnv = { PI_CLAUDE_MARKETPLACE_RUN_SETTINGS: '["Read"]' };
    const record = createRunRecord(level.pi, {
      env,
      child: true,
      ownSwitches: createOwnModelSwitches(),
    });

    // act
    await record.sessionStarted([], FAUX, noLookup);
    record.start({ effort: "high", limits: ["Write"] }, undefined);
    const during = record.limits();
    await record.runStarting("Thanks.", undefined);
    record.start({ effort: undefined, limits: ["Bash"] }, undefined);
    await record.settle(undefined);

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
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });

    // act
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // assert
    assert.strictEqual(record.agentLimitLost(), false);
  });

  test("D-RG5-07: a record whose limits grew too large for the variable reports the lost limit while it is open", async () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, { env: {}, ownSwitches: createOwnModelSwitches() });
    record.start({ effort: undefined, limits: ["Write"] }, undefined);

    // act
    record.start({ effort: undefined, limits: ["x".repeat(65_536)] }, undefined);
    const open = record.agentLimitLost();
    await record.settle(undefined);

    // assert
    assert.deepStrictEqual(
      { open, closed: record.agentLimitLost() },
      { open: true, closed: false },
    );
  });

  test("D-RG5-07: a child's record never reports a lost limit", () => {
    // arrange
    const level = sessionLevel("medium");
    const record = createRunRecord(level.pi, {
      env: {},
      child: true,
      ownSwitches: createOwnModelSwitches(),
    });

    // act
    record.start({ effort: undefined, limits: ["x".repeat(65_536)] }, undefined);

    // assert
    assert.strictEqual(record.agentLimitLost(), false);
  });
});
