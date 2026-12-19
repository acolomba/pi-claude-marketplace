import assert from "node:assert/strict";
import { test } from "node:test";

import { createOwnModelSwitches } from "../../extensions/pi-claude-marketplace/shared/own-model-switch.ts";

const HAIKU = { provider: "faux", id: "claude-haiku-5-5" };

test("D-RG7-05: a mark with no begun switch holds no model", () => {
  // arrange
  const switches = createOwnModelSwitches();

  // act
  const own = switches.isOwn(HAIKU);

  // assert
  assert.strictEqual(own, false);
});

test("D-RG7-05: a begun switch marks its model by provider and id", () => {
  // arrange
  const switches = createOwnModelSwitches();
  switches.begin(HAIKU);

  // act
  const own = {
    same: switches.isOwn({ provider: "faux", id: "claude-haiku-5-5" }),
    otherId: switches.isOwn({ provider: "faux", id: "faux-1" }),
    otherProvider: switches.isOwn({ provider: "other", id: "claude-haiku-5-5" }),
  };

  // assert
  assert.deepStrictEqual(own, { same: true, otherId: false, otherProvider: false });
});

test("D-RG7-05: the end of a switch clears the mark", () => {
  // arrange
  const switches = createOwnModelSwitches();
  switches.begin(HAIKU);

  // act
  switches.end();

  // assert
  assert.strictEqual(switches.isOwn(HAIKU), false);
});

test("D-RG7-05: a second begun switch replaces the model the mark holds", () => {
  // arrange
  const switches = createOwnModelSwitches();
  switches.begin(HAIKU);

  // act
  switches.begin({ provider: "faux", id: "faux-1" });

  // assert
  assert.deepStrictEqual(
    { first: switches.isOwn(HAIKU), second: switches.isOwn({ provider: "faux", id: "faux-1" }) },
    { first: false, second: true },
  );
});

test("D-RG7-05: two marks hold their models apart", () => {
  // arrange
  const first = createOwnModelSwitches();
  const second = createOwnModelSwitches();

  // act
  first.begin(HAIKU);

  // assert
  assert.deepStrictEqual(
    { first: first.isOwn(HAIKU), second: second.isOwn(HAIKU) },
    {
      first: true,
      second: false,
    },
  );
});
