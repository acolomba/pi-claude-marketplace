import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  clearChildModels,
  readChildModels,
  writeChildModels,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/child-models.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

const VARIABLE = "PI_CLAUDE_MARKETPLACE_AGENT_MODELS";
const MAX_BYTES = 16_384;

/** `count` ids of `length` characters whose names stand in order. */
function idsOf(count: number, length: number): string[] {
  return Array.from({ length: count }, (_value, index) =>
    `faux/${String(index).padStart(3, "0")}`.padEnd(length, "m"),
  );
}

describe("writeChildModels", () => {
  for (const { words, parent, text } of [
    {
      words: "the model of the session and the ids in the order of their names",
      parent: "faux/scripted",
      text: '{"parent":"faux/scripted","ids":["claude-opus-5-5-or-nearest","faux/a","faux/b"]}',
    },
    {
      words: "only the ids while the session has no real model",
      parent: undefined,
      text: '{"ids":["claude-opus-5-5-or-nearest","faux/a","faux/b"]}',
    },
  ]) {
    test(`D-CPL4-09: the variable holds ${words}, without the six words`, (t) => {
      // arrange
      const env: NodeJS.ProcessEnv = {};
      const logged = captureDebugLog(t);

      // act
      writeChildModels(env, {
        parent,
        ids: ["opus", "faux/b", "faux/a", "best", "claude-opus-5-5-or-nearest"],
      });

      // assert
      assert.deepStrictEqual(env, { [VARIABLE]: text });
      assert.deepStrictEqual(logged, []);
    });
  }

  test("T-04-15: the first 200 ids stay, with one debug line for the others", (t) => {
    // arrange
    const env: NodeJS.ProcessEnv = {};
    const logged = captureDebugLog(t);
    const ids = idsOf(201, 10);

    // act
    writeChildModels(env, { parent: undefined, ids: [...ids].reverse() });

    // assert
    assert.deepStrictEqual(readChildModels(env), { ids: ids.slice(0, 200) });
    assert.deepStrictEqual(logged, [
      "[models] background children know 200 of the 201 models that agents name",
    ]);
  });

  test("T-04-15: the ids that fit into 16384 bytes stay, with one debug line for the others", (t) => {
    // arrange
    const env: NodeJS.ProcessEnv = {};
    const logged = captureDebugLog(t);
    const ids = idsOf(100, 200);

    // act
    writeChildModels(env, { parent: "faux/scripted", ids });

    // assert
    assert.deepStrictEqual(readChildModels(env), {
      parent: "faux/scripted",
      ids: ids.slice(0, 80),
    });
    assert.deepStrictEqual(logged, [
      "[models] background children know 80 of the 100 models that agents name",
    ]);
  });
});

test("clearChildModels removes the variable and nothing else", () => {
  // arrange
  const env: NodeJS.ProcessEnv = { PATH: "/bin" };
  writeChildModels(env, { parent: "faux/scripted", ids: [] });

  // act
  clearChildModels(env);

  // assert
  assert.deepStrictEqual(env, { PATH: "/bin" });
});

describe("readChildModels", () => {
  test("D-CPL4-09: without the variable a child inherits nothing", (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    const models = readChildModels({});

    // assert
    assert.deepStrictEqual(models, { ids: [] });
    assert.deepStrictEqual(logged, []);
  });

  test("T-04-15: an id of another form stays out", () => {
    // arrange
    const ids = ["claude-opus-5-5", "faux/a", "Opus", "faux/a:high", "faux/b%2Fc", "line\nbreak"];

    // act
    const models = readChildModels({ [VARIABLE]: JSON.stringify({ parent: "p/m", ids }) });

    // assert
    assert.deepStrictEqual(models, { parent: "p/m", ids: ["faux/a"] });
  });

  for (const { words, text, failure } of [
    { words: "no JSON", text: "{secret", failure: "not JSON" },
    { words: "a list", text: "[]", failure: "another shape" },
    { words: "ids that are a text", text: '{"ids":"opus"}', failure: "another shape" },
    { words: "a parent that is a number", text: '{"parent":5,"ids":[]}', failure: "another shape" },
    {
      words: "201 ids",
      text: JSON.stringify({ ids: idsOf(201, 10) }),
      failure: "another shape",
    },
    {
      words: "one byte over 16384",
      text: `{"ids":[]}${" ".repeat(MAX_BYTES + 1 - '{"ids":[]}'.length)}`,
      failure: "too large",
    },
  ]) {
    test(`T-04-15: a value with ${words} gives nothing, and the debug line does not repeat it`, (t) => {
      // arrange
      const logged = captureDebugLog(t);

      // act
      const models = readChildModels({ [VARIABLE]: text });

      // assert
      assert.deepStrictEqual(models, { ids: [] });
      assert.deepStrictEqual(logged, [
        `[models] inherited models of agents cannot be read: ${failure}`,
      ]);
    });
  }

  test("T-04-15: a value of 16384 bytes is read", () => {
    // arrange
    const text = '{"parent":"p/m","ids":[]}'.padEnd(MAX_BYTES);

    // act
    const models = readChildModels({ [VARIABLE]: text });

    // assert
    assert.deepStrictEqual(models, { parent: "p/m", ids: [] });
  });
});
