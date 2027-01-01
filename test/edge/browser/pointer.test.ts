/** @fileoverview Which target a press and its release belong to. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  PointerTracker,
  type HitTarget,
} from "../../../extensions/pi-claude-marketplace/edge/browser/pointer.ts";

function recordedTargets() {
  const runs: string[] = [];
  function target(name: string, place: Omit<HitTarget, "run">): HitTarget {
    return { ...place, run: () => runs.push(name) };
  }

  return { runs, target };
}

describe("PointerTracker", () => {
  test("runs the target of the current frame once, on the release", () => {
    // arrange
    const { runs, target } = recordedTargets();
    const pointer = new PointerTracker();

    // act
    pointer.press(4, 2, [target("old frame", { x: 4, y: 2, width: 3 })]);
    const beforeRelease = [...runs];
    const targets = [target("new frame", { x: 4, y: 2, width: 3 })];
    pointer.release(6, 2, targets)?.();
    pointer.release(6, 2, targets)?.();

    // assert
    assert.deepStrictEqual([beforeRelease, runs], [[], ["new frame"]]);
  });

  for (const { title, x, y } of [
    { title: "left of the target", x: 3, y: 2 },
    { title: "right of the target", x: 7, y: 2 },
    { title: "above the target", x: 4, y: 1 },
    { title: "below the target", x: 4, y: 3 },
  ]) {
    test("runs nothing for a press or a release " + title, () => {
      // arrange
      const { target } = recordedTargets();
      const targets = [target("only", { x: 4, y: 2, width: 3 })];
      const pointer = new PointerTracker();

      // act
      pointer.press(x, y, targets);
      const pressedBeside = pointer.release(4, 2, targets);
      pointer.press(4, 2, targets);
      const releasedBeside = pointer.release(x, y, targets);

      // assert
      assert.deepStrictEqual([pressedBeside, releasedBeside], [undefined, undefined]);
    });
  }

  for (const { title, replacement } of [
    { title: "another row", replacement: { x: 4, y: 3, width: 9 } },
    { title: "another start column", replacement: { x: 5, y: 2, width: 9 } },
    { title: "another part", replacement: { x: 4, y: 2, width: 9, part: "lint" } },
    { title: "no part", replacement: { x: 4, y: 2, width: 9 } },
  ]) {
    test("TUI-S83: a target with " + title + " is not the one that took the press", () => {
      // arrange
      const { target } = recordedTargets();
      const pointer = new PointerTracker();

      // act
      pointer.press(6, 2, [target("app", { x: 4, y: 2, width: 9, part: "app" })]);
      const run = pointer.release(6, replacement.y, [target("other", replacement)]);

      // assert
      assert.equal(run, undefined);
    });
  }

  test("the first of two targets on one cell takes the press", () => {
    // arrange
    const { runs, target } = recordedTargets();
    const targets = [
      target("box", { x: 4, y: 2, width: 3 }),
      target("row", { x: 2, y: 2, width: 40 }),
    ];
    const pointer = new PointerTracker();

    // act
    pointer.press(5, 2, targets);
    pointer.release(4, 2, targets)?.();
    pointer.press(5, 2, targets);
    const boxToRow = pointer.release(7, 2, targets);

    // assert
    assert.deepStrictEqual([runs, boxToRow], [["box"], undefined]);
  });

  test("cancel ends a press and a drag", () => {
    // arrange
    const { target } = recordedTargets();
    const targets = [target("only", { x: 4, y: 2, width: 3 })];
    const pointer = new PointerTracker();

    // act
    pointer.press(4, 2, targets);
    const pressed = pointer.capturing;
    pointer.cancel();
    const canceled = [pointer.capturing, pointer.release(4, 2, targets)];
    pointer.hold(2);
    const held = [pointer.capturing, pointer.grab];
    pointer.cancel();
    const dropped = [pointer.capturing, pointer.grab];

    // assert
    assert.deepStrictEqual(
      { pressed, canceled, held, dropped },
      { pressed: true, canceled: [false, undefined], held: [true, 2], dropped: [false, undefined] },
    );
  });

  test("a press starts from a clean state after a drag that lost its release", () => {
    // arrange
    const pointer = new PointerTracker();
    pointer.hold(0);

    // act
    pointer.press(4, 2, []);

    // assert
    assert.deepStrictEqual([pointer.capturing, pointer.grab], [false, undefined]);
  });

  test("a release ends a drag and runs nothing", () => {
    // arrange
    const { target } = recordedTargets();
    const pointer = new PointerTracker();
    pointer.hold(0);

    // act
    const run = pointer.release(4, 2, [target("only", { x: 4, y: 2, width: 3 })]);

    // assert
    assert.deepStrictEqual([run, pointer.capturing], [undefined, false]);
  });
});
