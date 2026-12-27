import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  offerAgentModels,
  offeredModelIds,
  registerOfferedModels,
  rememberMainModel,
  rememberSessionModel,
  startingModel,
} from "../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";

import type { AgentModelsPi } from "../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import type { TestContext } from "node:test";

// The name is the contract between two copies of this extension's modules.
const KEY = Symbol.for("pi-claude-marketplace.agent-models.v1");

const DEBUG_VARIABLE = "PI_CLAUDE_MARKETPLACE_DEBUG";

const childPi: AgentModelsPi = { on: () => () => undefined, registerVirtualModel: () => undefined };

/** Turns the debug log on for a case and collects its lines. */
function debugLines(t: TestContext): string[] {
  const previous = process.env[DEBUG_VARIABLE];
  t.after(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(process.env, DEBUG_VARIABLE);
    } else {
      process.env[DEBUG_VARIABLE] = previous;
    }
  });
  process.env[DEBUG_VARIABLE] = "1";
  const lines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    lines.push(String(line));
  });
  return lines;
}

function throwingSlot(): object {
  return new Proxy(
    {},
    {
      get: () => {
        throw new Error("no read");
      },
      set: () => {
        throw new Error("no write");
      },
    },
  );
}

/** Values that no load of this version puts into the slot. */
const MALFORMED: ReadonlyArray<{ readonly label: string; readonly held: unknown }> = [
  { label: "a string", held: "models" },
  { label: "null", held: null },
  { label: "no ids", held: { sessions: new Map() } },
  { label: "a list of sessions", held: { ids: new Set(), sessions: [] } },
  {
    label: "a function that is a text",
    held: { register: "x", ids: new Set(), sessions: new Map() },
  },
  { label: "a main model of another type", held: { ids: new Set(), sessions: new Map(), main: 5 } },
];

describe("offerAgentModels", () => {
  test("D-CPL4-09: a later load replaces the function and keeps the ids and the sessions", () => {
    // arrange
    const slot = {};
    const calls: string[] = [];
    offerAgentModels(() => calls.push("first"), ["opus"], slot);
    rememberSessionModel("/sessions/main.jsonl", "faux/a", slot);

    // act
    offerAgentModels(() => calls.push("second"), ["haiku", "opus"], slot);

    // assert
    registerOfferedModels(childPi, slot);
    assert.deepStrictEqual(calls, ["second"]);
    assert.deepStrictEqual(offeredModelIds(slot), ["opus", "haiku"]);
    assert.strictEqual(startingModel("/sessions/main.jsonl", slot), "faux/a");
  });

  for (const { label, held } of MALFORMED) {
    test(`T-04-15: an offer replaces a malformed value (${label})`, () => {
      // arrange
      const slot = { [KEY]: held };

      // act
      offerAgentModels(() => undefined, ["opus"], slot);

      // assert
      assert.deepStrictEqual(offeredModelIds(slot), ["opus"]);
    });
  }

  test("T-04-16: a slot that refuses the write holds no models, and the offer does not throw", () => {
    // arrange
    const slot = throwingSlot();

    // act
    offerAgentModels(() => undefined, ["opus"], slot);

    // assert
    assert.deepStrictEqual(offeredModelIds(slot), []);
  });
});

describe("offeredModelIds", () => {
  test("D-CPL4-09: an empty slot holds no ids", () => {
    // act
    const ids = offeredModelIds({});

    // assert
    assert.deepStrictEqual(ids, []);
  });
});

describe("registerOfferedModels", () => {
  test("D-CPL4-09: the function in the slot gets the child's Pi API", () => {
    // arrange
    const slot = {};
    const given: AgentModelsPi[] = [];
    offerAgentModels((pi) => given.push(pi), [], slot);

    // act
    registerOfferedModels(childPi, slot);

    // assert
    assert.strictEqual(given.length, 1);
    assert.strictEqual(given[0], childPi);
  });

  test("T-04-16: a function that throws leaves one debug line", (t) => {
    // arrange
    const slot = {};
    const lines = debugLines(t);
    offerAgentModels(
      () => {
        throw new Error("no registry");
      },
      [],
      slot,
    );

    // act
    registerOfferedModels(childPi, slot);

    // assert
    assert.deepStrictEqual(lines, [
      "[models] a child starts without the models of agents: no registry",
    ]);
  });

  for (const { label, slot } of [
    { label: "an empty slot", slot: {} },
    { label: "a slot that throws", slot: throwingSlot() },
    ...MALFORMED.map(({ label, held }) => ({ label, slot: { [KEY]: held } })),
  ]) {
    test(`T-04-16: ${label} registers nothing and says nothing`, (t) => {
      // arrange
      const lines = debugLines(t);

      // act
      registerOfferedModels(childPi, slot);

      // assert
      assert.deepStrictEqual(lines, []);
    });
  }
});

describe("rememberSessionModel", () => {
  test("D-CPL4-03: the slot keeps the models of 256 sessions, and the oldest leaves first", () => {
    // arrange
    const slot = {};
    for (let index = 0; index < 256; index += 1) {
      rememberSessionModel(`/sessions/${index}.jsonl`, `faux/${index}`, slot);
    }

    rememberSessionModel("/sessions/0.jsonl", "faux/again", slot);

    // act
    rememberSessionModel("/sessions/new.jsonl", "faux/new", slot);

    // assert
    assert.deepStrictEqual(
      ["0", "1", "2", "new"].map((name) => startingModel(`/sessions/${name}.jsonl`, slot)),
      ["faux/again", undefined, "faux/2", "faux/new"],
    );
  });
});

describe("startingModel", () => {
  for (const { label, file, model } of [
    { label: "a known session is its own", file: "/sessions/child.jsonl", model: "faux/child" },
    {
      label: "an unknown session is the main session's",
      file: "/sessions/x.jsonl",
      model: "faux/main",
    },
    {
      label: "a child without a parent is the main session's",
      file: undefined,
      model: "faux/main",
    },
  ]) {
    test(`D-CPL4-03: the starting model of ${label}`, () => {
      // arrange
      const slot = {};
      rememberMainModel("faux/main", slot);
      rememberSessionModel("/sessions/child.jsonl", "faux/child", slot);

      // act
      const starting = startingModel(file, slot);

      // assert
      assert.strictEqual(starting, model);
    });
  }

  test("D-CPL4-03: a main session on a virtual model gives none", () => {
    // arrange
    const slot = {};
    rememberMainModel("faux/main", slot);
    rememberMainModel(undefined, slot);

    // act
    const starting = startingModel(undefined, slot);

    // assert
    assert.strictEqual(starting, undefined);
  });

  test("D-CPL4-03: an empty slot gives none", () => {
    // act
    const starting = startingModel("/sessions/child.jsonl", {});

    // assert
    assert.strictEqual(starting, undefined);
  });
});
