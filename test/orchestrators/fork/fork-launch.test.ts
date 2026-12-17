import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  deleteForkLaunch,
  forkLaunchLoaded,
  markForkLaunchLoaded,
  readForkLaunch,
  setForkLaunch,
} from "../../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";

const LAUNCHES = Symbol.for("pi-claude-marketplace.fork-launch.v1");

const MARKS = Symbol.for("pi-claude-marketplace.fork-launch-loaded.v1");

const AGENT = "general-purpose-fork-1a2b3c4d";

describe("setForkLaunch", () => {
  test("stores a frozen copy of the launch under its name", () => {
    // arrange
    const slot = {};
    const rules = ["Write"];

    // act
    const stored = setForkLaunch(AGENT, { rules }, slot);
    rules.push("Bash");

    // assert
    assert.strictEqual(stored, "set");
    const read = readForkLaunch(AGENT, slot);
    assert.deepStrictEqual(read, { kind: "launch", launch: { rules: ["Write"] } });
    const launch = read.kind === "launch" ? read.launch : undefined;
    assert.deepStrictEqual([Object.isFrozen(launch), Object.isFrozen(launch?.rules)], [true, true]);
  });

  test("T-06-16: a name that has a launch is taken and keeps its launch", () => {
    // arrange
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Write"] }, slot);

    // act
    const stored = setForkLaunch(AGENT, { rules: [] }, slot);

    // assert
    assert.strictEqual(stored, "taken");
    assert.deepStrictEqual(readForkLaunch(AGENT, slot), {
      kind: "launch",
      launch: { rules: ["Write"] },
    });
  });

  test("T-06-13: a slot that holds something other than the launches is taken and kept", () => {
    // arrange
    const held = { other: true };
    const slot = { [LAUNCHES]: held };

    // act
    const stored = setForkLaunch(AGENT, { rules: [] }, slot);

    // assert
    assert.strictEqual(stored, "taken");
    assert.strictEqual(slot[LAUNCHES], held);
  });
});

describe("deleteForkLaunch", () => {
  test("removes only the launch of its name", () => {
    // arrange
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Write"] }, slot);
    setForkLaunch("Explore-fork-5e6f7081", { rules: ["Bash"] }, slot);

    // act
    deleteForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(
      [readForkLaunch(AGENT, slot), readForkLaunch("Explore-fork-5e6f7081", slot)],
      [{ kind: "missing" }, { kind: "launch", launch: { rules: ["Bash"] } }],
    );
  });

  test("leaves a slot with no launches as it is", () => {
    // arrange
    const slot = {};

    // act
    deleteForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(Reflect.ownKeys(slot), []);
  });
});

describe("readForkLaunch", () => {
  test("reads no launch for a name the launches do not hold", () => {
    // arrange
    const slot = {};
    setForkLaunch("Explore-fork-5e6f7081", { rules: [] }, slot);

    // act
    const launch = readForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(launch, { kind: "missing" });
  });

  for (const { label, slot } of [
    { label: "a slot that holds no launches", slot: {} },
    { label: "a slot that holds a plain object", slot: { [LAUNCHES]: { [AGENT]: { rules: [] } } } },
    {
      label: "an entry whose rules are no list of strings",
      slot: { [LAUNCHES]: new Map([[AGENT, { rules: "Write" }]]) },
    },
    {
      label: "an entry whose rules cannot be read",
      slot: {
        [LAUNCHES]: new Map([
          [
            AGENT,
            {
              get rules(): never {
                throw new Error("unreadable rules");
              },
            },
          ],
        ]),
      },
    },
  ]) {
    test(`D-RG6-04: reads ${label} as unreadable`, () => {
      // arrange
      const holder: object = slot;

      // act
      const launch = readForkLaunch(AGENT, holder);

      // assert
      assert.deepStrictEqual(launch, { kind: "unreadable" });
    });
  }
});

describe("markForkLaunchLoaded", () => {
  test("D-RG6-04: marks the name in a slot of its own", () => {
    // arrange
    const slot = {};

    // act
    markForkLaunchLoaded(AGENT, slot);

    // assert
    assert.deepStrictEqual(
      [forkLaunchLoaded(AGENT, slot), forkLaunchLoaded("Explore-fork-5e6f7081", slot)],
      [true, false],
    );
    assert.ok(Reflect.get(slot, MARKS) instanceof Set);
  });

  test("D-RG6-04: a slot of another shape keeps what it holds and holds no mark", () => {
    // arrange
    const held = [AGENT];
    const slot = { [MARKS]: held };

    // act
    markForkLaunchLoaded(AGENT, slot);

    // assert
    assert.deepStrictEqual([slot[MARKS], forkLaunchLoaded(AGENT, slot)], [held, false]);
  });
});

describe("forkLaunchLoaded", () => {
  for (const { label, slot } of [
    { label: "a slot with no marks", slot: {} },
    { label: "a slot that holds a plain object", slot: { [MARKS]: { [AGENT]: true } } },
    {
      label: "a slot whose marks cannot be read",
      slot: Object.defineProperty({}, MARKS, {
        get: () => {
          throw new Error("unreadable marks");
        },
      }),
    },
  ]) {
    test(`D-RG6-04: reads ${label} as no mark`, () => {
      // arrange
      const holder: object = slot;

      // act
      const loaded = forkLaunchLoaded(AGENT, holder);

      // assert
      assert.strictEqual(loaded, false);
    });
  }

  test("D-RG6-04: deleteForkLaunch removes the mark with the launch", () => {
    // arrange
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Write"] }, slot);
    markForkLaunchLoaded(AGENT, slot);
    markForkLaunchLoaded("Explore-fork-5e6f7081", slot);

    // act
    deleteForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(
      [forkLaunchLoaded(AGENT, slot), forkLaunchLoaded("Explore-fork-5e6f7081", slot)],
      [false, true],
    );
  });
});
