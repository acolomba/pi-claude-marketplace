import assert from "node:assert/strict";
import { test } from "node:test";

import {
  offerAgentStarts,
  registerOfferedStarts,
} from "../../extensions/pi-claude-marketplace/shared/agent-model-slot.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { ExtensionAPI } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

// The name is the contract between two copies of this extension's modules.
const KEY = Symbol.for("pi-claude-marketplace.agent-starts.v1");

const childPi = {} as ExtensionAPI;

test("D-CPL4-04: the function in the slot gets the child's Pi API, and a later one replaces it", () => {
  // arrange
  const slot = {};
  const asked: unknown[] = [];
  function startsThat(label: string): (api: ExtensionAPI) => () => void {
    return (api) => {
      asked.push([label, api === childPi]);
      return () => asked.push(`${label} last`);
    };
  }

  offerAgentStarts(startsThat("first"), slot);
  offerAgentStarts(startsThat("second"), slot);

  // act
  const registerLast = registerOfferedStarts(childPi, slot);
  asked.push("hooks");
  registerLast();

  // assert
  assert.deepStrictEqual(asked, [["second", true], "hooks", "second last"]);
});

for (const { label, slot } of [
  { label: "an empty slot", slot: {} },
  { label: "a slot with a value that is no function", slot: { [KEY]: "starts" } },
]) {
  test(`T-04-16: ${label} registers nothing and says nothing`, (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    registerOfferedStarts(childPi, slot)();

    // assert
    assert.deepStrictEqual(logged, []);
  });
}

test("D-CPL4-04: a slot that refuses the function leaves the children without it", () => {
  // arrange
  const slot = Object.freeze({});
  const asked: string[] = [];

  // act
  offerAgentStarts(() => {
    asked.push("before");
    return () => asked.push("after");
  }, slot);
  registerOfferedStarts(childPi, slot)();

  // assert
  assert.deepStrictEqual(asked, []);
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
    registerOfferedStarts(childPi, slot)();

    // assert
    assert.deepStrictEqual(logged, [
      "[models] the calls of a child keep their models: no registry",
    ]);
  });
}
