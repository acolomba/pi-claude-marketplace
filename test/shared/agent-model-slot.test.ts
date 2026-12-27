import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  agentModelsOffered,
  forgetMainModel,
  mainModel,
  offerAgentModels,
  offerAgentStarts,
  offeredModelIds,
  registerOfferedModels,
  registerOfferedStarts,
  rememberInheritedModel,
  rememberMainModel,
  rememberSessionModel,
  sessionModel,
  startingModel,
} from "../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { AgentModelsPi } from "../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";

// The name is the contract between two copies of this extension's modules.
const KEY = Symbol.for("pi-claude-marketplace.agent-models.v1");

/** What stands for an open main session in the slot. */
const MAIN = { session: "main" };

const childPi: AgentModelsPi = {
  on: () => () => undefined,
  registerVirtualModel: () => undefined,
};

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
  { label: "no ids", held: { sessions: new Map(), mains: new Map() } },
  { label: "a list of sessions", held: { ids: new Set(), sessions: [], mains: new Map() } },
  {
    label: "a function that is a text",
    held: { register: "x", ids: new Set(), sessions: new Map(), mains: new Map() },
  },
  {
    label: "a handler that is a text",
    held: { starts: "x", ids: new Set(), sessions: new Map(), mains: new Map() },
  },
  {
    label: "an inherited model of another type",
    held: { ids: new Set(), sessions: new Map(), mains: new Map(), inherited: 5 },
  },
  { label: "a list of main sessions", held: { ids: new Set(), sessions: new Map(), mains: [] } },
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

describe("agentModelsOffered", () => {
  test("D-CPL4-09: a slot with a model of a session and no function offers nothing", () => {
    // arrange
    const slot = {};
    rememberMainModel(MAIN, "faux/main", slot);

    // act
    const offered = agentModelsOffered(slot);

    // assert
    assert.strictEqual(offered, false);
  });

  test("D-CPL4-09: a slot with the function offers the models", () => {
    // arrange
    const slot = {};
    offerAgentModels(() => undefined, [], slot);

    // act
    const offered = agentModelsOffered(slot);

    // assert
    assert.strictEqual(offered, true);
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
    const lines = captureDebugLog(t);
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
      const lines = captureDebugLog(t);

      // act
      registerOfferedModels(childPi, slot);

      // assert
      assert.deepStrictEqual(lines, []);
    });
  }
});

describe("registerOfferedStarts", () => {
  test("D-CPL4-09: the function in the slot gets the child's Pi API, and a later one replaces it", () => {
    // arrange
    const slot = {};
    const pi = childPi as ExtensionAPI;
    const asked: unknown[] = [];
    const startsThat =
      (label: string) =>
      (api: ExtensionAPI): (() => void) => {
        asked.push([label, api === pi]);
        return () => asked.push(`${label} last`);
      };

    offerAgentStarts(startsThat("first"), slot);
    offerAgentStarts(startsThat("second"), slot);

    // act
    const registerLast = registerOfferedStarts(pi, slot);
    asked.push("hooks");
    registerLast();

    // assert
    assert.deepStrictEqual(asked, [["second", true], "hooks", "second last"]);
  });

  test("T-04-16: an empty slot registers nothing", (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    registerOfferedStarts(childPi as ExtensionAPI, {})();

    // assert
    assert.deepStrictEqual(logged, []);
  });

  for (const { words, starts } of [
    {
      words: "before the hooks",
      starts: () => {
        throw new Error("no registry");
      },
    },
    {
      words: "after the hooks",
      starts: () => () => {
        throw new Error("no registry");
      },
    },
  ]) {
    test(`T-04-16: a function that throws ${words} leaves one debug line`, (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const slot = {};
      offerAgentStarts(starts, slot);

      // act
      registerOfferedStarts(childPi as ExtensionAPI, slot)();

      // assert
      assert.deepStrictEqual(logged, [
        "[models] the calls of a child keep their models: no registry",
      ]);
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

describe("mainModel", () => {
  test("D-CPL4-09: each main session keeps a model of its own", () => {
    // arrange
    const slot = {};
    rememberMainModel(MAIN, "faux/first", slot);
    rememberMainModel({}, "faux/second", slot);

    // act
    const model = mainModel(MAIN, slot);

    // assert
    assert.strictEqual(model, "faux/first");
  });

  test("D-CPL4-09: an empty slot keeps none", () => {
    // act
    const model = mainModel(MAIN, {});

    // assert
    assert.strictEqual(model, undefined);
  });
});

describe("forgetMainModel", () => {
  test("D-CPL4-09: at the end of the second main session, the first one is left", () => {
    // arrange
    const slot = {};
    const second = {};
    rememberMainModel(MAIN, "faux/first", slot);
    rememberMainModel(second, "faux/second", slot);

    // act
    const left = forgetMainModel(second, slot);

    // assert
    assert.strictEqual(left, true);
    assert.strictEqual(startingModel(undefined, slot), "faux/first");
  });

  for (const { label, slot } of [
    { label: "the only main session", slot: {} },
    { label: "a session in a slot that refuses the write", slot: throwingSlot() },
  ]) {
    test(`D-CPL4-09: at the end of ${label}, none is left`, () => {
      // arrange
      rememberMainModel(MAIN, "faux/main", slot);

      // act
      const left = forgetMainModel(MAIN, slot);

      // assert
      assert.strictEqual(left, false);
      assert.strictEqual(startingModel(undefined, slot), undefined);
    });
  }
});

describe("sessionModel", () => {
  for (const { label, file, model } of [
    { label: "a session that is known", file: "/sessions/child.jsonl", model: "faux/child" },
    { label: "a session that is unknown", file: "/sessions/x.jsonl", model: undefined },
    { label: "a session without a file", file: undefined, model: undefined },
  ]) {
    test(`D-CPL4-03: ${label} runs on ${String(model)}`, () => {
      // arrange
      const slot = {};
      rememberMainModel(MAIN, "faux/main", slot);
      rememberSessionModel("/sessions/child.jsonl", "faux/child", slot);

      // act
      const known = sessionModel(file, slot);

      // assert
      assert.strictEqual(known, model);
    });
  }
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
      rememberMainModel(MAIN, "faux/main", slot);
      rememberSessionModel("/sessions/child.jsonl", "faux/child", slot);

      // act
      const starting = startingModel(file, slot);

      // assert
      assert.strictEqual(starting, model);
    });
  }

  for (const { label, file, model } of [
    { label: "a known session", file: "/sessions/child.jsonl", model: "faux/child" },
    { label: "an unknown session", file: "/sessions/x.jsonl", model: "faux/inherited" },
  ]) {
    test(`D-CPL4-03: beside the model that the process inherited, ${label} gives ${model}`, () => {
      // arrange
      const slot = {};
      rememberMainModel(MAIN, "faux/main", slot);
      rememberInheritedModel("faux/inherited", slot);
      rememberSessionModel("/sessions/child.jsonl", "faux/child", slot);

      // act
      const starting = startingModel(file, slot);

      // assert
      assert.strictEqual(starting, model);
    });
  }

  test("D-CPL4-03: a known session whose model is not known gives none", () => {
    // arrange
    const slot = {};
    rememberMainModel(MAIN, "faux/main", slot);
    rememberSessionModel("/sessions/second.jsonl", undefined, slot);

    // act
    const starting = startingModel("/sessions/second.jsonl", slot);

    // assert
    assert.strictEqual(starting, undefined);
  });

  test("D-CPL4-09: with two main sessions open, a child without a parent follows the one that kept its model last", () => {
    // arrange
    const slot = {};
    rememberMainModel(MAIN, "faux/first", slot);
    rememberMainModel({}, "faux/second", slot);
    rememberMainModel(MAIN, "faux/again", slot);

    // act
    const starting = startingModel(undefined, slot);

    // assert
    assert.strictEqual(starting, "faux/again");
  });

  test("D-CPL4-03: a main session on a virtual model gives none", () => {
    // arrange
    const slot = {};
    rememberMainModel(MAIN, "faux/main", slot);
    rememberMainModel(MAIN, undefined, slot);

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
