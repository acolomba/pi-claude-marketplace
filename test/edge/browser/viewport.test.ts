/** @fileoverview Geometry of the visible part of lists and documents. */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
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
