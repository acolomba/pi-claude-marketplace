/** @fileoverview Geometry of the visible part of lists and documents. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  offsetAt,
  pageMove,
  rangeText,
  scrollGlyph,
  thumbOf,
  windowOf,
} from "../../../extensions/pi-claude-marketplace/edge/browser/viewport.ts";

describe("windowOf", () => {
  for (const { title, heights, room, cursor, offset, expected } of [
    {
      title: "is empty for an empty list",
      heights: [],
      room: 4,
      cursor: 0,
      offset: 0,
      expected: { offset: 0, end: 0, lastOffset: 0 },
    },
    {
      title: "shows the only entry",
      heights: [2],
      room: 4,
      cursor: 0,
      offset: 0,
      expected: { offset: 0, end: 1, lastOffset: 0 },
    },
    {
      title: "fills the room exactly",
      heights: [2, 2, 2],
      room: 4,
      cursor: 0,
      offset: 0,
      expected: { offset: 0, end: 2, lastOffset: 1 },
    },
    {
      title: "leaves out an entry that fits only in part",
      heights: [2, 2, 2],
      room: 5,
      cursor: 1,
      offset: 0,
      expected: { offset: 0, end: 2, lastOffset: 1 },
    },
    {
      title: "keeps the offset while the cursor is in view",
      heights: [1, 1, 1, 1, 1],
      room: 2,
      cursor: 2,
      offset: 1,
      expected: { offset: 1, end: 3, lastOffset: 3 },
    },
    {
      title: "moves down by whole entries to reach the cursor",
      heights: [1, 2, 1, 2, 1],
      room: 3,
      cursor: 3,
      offset: 0,
      expected: { offset: 2, end: 4, lastOffset: 3 },
    },
    {
      title: "moves up to a cursor above the offset",
      heights: [1, 1, 1, 1],
      room: 2,
      cursor: 0,
      offset: 2,
      expected: { offset: 0, end: 2, lastOffset: 2 },
    },
    {
      title: "returns to the last full page when the room grows",
      heights: [1, 1, 1, 1],
      room: 3,
      cursor: 3,
      offset: 3,
      expected: { offset: 1, end: 4, lastOffset: 1 },
    },
    {
      title: "draws an entry that is taller than the room alone",
      heights: [2, 2, 2],
      room: 1,
      cursor: 1,
      offset: 0,
      expected: { offset: 1, end: 2, lastOffset: 2 },
    },
  ]) {
    test(title, () => {
      // act
      const visible = windowOf({
        length: heights.length,
        heightAt: (index) => heights[index] ?? Number.NaN,
        room,
        cursor,
        offset,
      });

      // assert
      assert.deepStrictEqual(visible, expected);
    });
  }

  test("PBC-07: consecutive pages neither skip nor repeat an entry", () => {
    // arrange
    const heights = Array.from({ length: 2000 }, (_, i) => (i % 3 ? 2 : 1));
    const pages: number[][] = [];

    // act
    for (let start = 0; start < heights.length;) {
      const { offset, end } = windowOf({
        length: heights.length,
        heightAt: (index) => heights[index] ?? Number.NaN,
        room: 7,
        cursor: start,
        offset: start,
      });
      pages.push(heights.map((_, index) => index).slice(Math.max(offset, start), end));
      start = end;
    }

    // assert
    assert.deepStrictEqual(
      pages.flat(),
      heights.map((_, index) => index),
    );
  });
});

describe("thumbOf", () => {
  for (const { title, offset, total, expected } of [
    {
      title: "starts below the upper arrow",
      offset: 0,
      total: 40,
      expected: { start: 1, size: 2 },
    },
    { title: "stands in the middle", offset: 15, total: 40, expected: { start: 4, size: 2 } },
    { title: "ends above the lower arrow", offset: 30, total: 40, expected: { start: 7, size: 2 } },
    { title: "keeps one cell", offset: 0, total: 2000, expected: { start: 1, size: 1 } },
  ]) {
    test(title, () => {
      // act
      const thumb = thumbOf({ room: 10, shown: 10, total, offset, lastOffset: total - 10 });

      // assert
      assert.deepStrictEqual(thumb, expected);
    });
  }
});

describe("offsetAt", () => {
  // The thumb has 2 of the 8 cells between the arrows, so it travels 6 cells.
  const state = { room: 10, shown: 10, total: 40, offset: 9, lastOffset: 30 };
  for (const { title, row, grab, expected } of [
    { title: "the first cell of the track is the first entry", row: 1, grab: 0, expected: 0 },
    { title: "the last place of the thumb is the last page", row: 7, grab: 0, expected: 30 },
    { title: "a cell between is in proportion", row: 4, grab: 0, expected: 15 },
    { title: "the grabbed cell stays under the pointer", row: 5, grab: 1, expected: 15 },
    { title: "a pointer above the scrollbar stops at the start", row: -9, grab: 1, expected: 0 },
    { title: "a pointer below the scrollbar stops at the end", row: 99, grab: 0, expected: 30 },
  ]) {
    test(title, () => {
      // act
      const offset = offsetAt(row, grab, state);

      // assert
      assert.equal(offset, expected);
    });
  }

  for (const { row, expected } of [
    { row: 1, expected: 0 },
    { row: 2, expected: 1 },
  ]) {
    test("a thumb that fills its track reaches offset " + String(expected), () => {
      // act
      const offset = offsetAt(row, 0, { room: 4, shown: 4, total: 4, offset: 0, lastOffset: 1 });

      // assert
      assert.equal(offset, expected);
    });
  }
});

describe("pageMove", () => {
  test("TUI-S39: pages down and up through 40 entries to both ends", () => {
    // arrange
    const list = { capacity: 14, lastOffset: 26, length: 40 };
    const places = [{ cursor: 0, offset: 0 }];

    // act
    for (const direction of [1, 1, 1, 1, -1, -1, -1, -1] as const) {
      places.push(pageMove({ ...list, ...places.at(-1)! }, direction));
    }

    // assert
    assert.deepStrictEqual(places, [
      { cursor: 0, offset: 0 },
      { cursor: 14, offset: 14 },
      { cursor: 28, offset: 26 },
      { cursor: 39, offset: 26 },
      { cursor: 39, offset: 26 },
      { cursor: 25, offset: 12 },
      { cursor: 11, offset: 0 },
      { cursor: 0, offset: 0 },
      { cursor: 0, offset: 0 },
    ]);
  });

  for (const { length, capacity, down, up } of [
    { length: 0, capacity: 0, down: { cursor: 0, offset: 0 }, up: { cursor: 0, offset: 0 } },
    { length: 1, capacity: 1, down: { cursor: 0, offset: 0 }, up: { cursor: 0, offset: 0 } },
    { length: 14, capacity: 14, down: { cursor: 13, offset: 0 }, up: { cursor: 0, offset: 0 } },
    { length: 15, capacity: 14, down: { cursor: 14, offset: 1 }, up: { cursor: 0, offset: 0 } },
  ]) {
    test("reaches both ends of " + String(length) + " entries", () => {
      // arrange
      const list = { length, capacity, lastOffset: length - capacity };

      // act
      const last = pageMove({ ...list, cursor: 0, offset: 0 }, 1);
      const first = pageMove({ ...list, ...pageMove({ ...list, ...last }, -1) }, -1);

      // assert
      assert.deepStrictEqual([last, first], [down, up]);
    });
  }
});

for (const { place, start, glyphs } of [
  { place: "first", start: 1, glyphs: "↑┃┃│││↓" },
  { place: "last", start: 4, glyphs: "↑│││┃┃↓" },
]) {
  test("scrollGlyph draws the arrows around a thumb in the " + place + " place", () => {
    // act
    const drawn = Array.from({ length: 7 }, (_, row) => scrollGlyph(row, 7, { start, size: 2 }));

    // assert
    assert.equal(drawn.join(""), glyphs);
  });
}

test("rangeText counts from one", () => {
  // act
  const text = rangeText(0, 14, 40);

  // assert
  assert.equal(text, "1\u201314 of 40");
});
