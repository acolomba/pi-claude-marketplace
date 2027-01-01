import assert from "node:assert/strict";
import { test } from "node:test";

import { withUltrathink } from "../../extensions/pi-claude-marketplace/domain/ultrathink.ts";

test("adds one instruction to the rendered text when the author repeats the keyword", () => {
  // arrange
  const authored = "Ultrathink. Review $ARGUMENTS. Ultrathink!";
  const rendered = "Ultrathink. Review billing. Ultrathink!";

  // act
  const prompt = withUltrathink(authored, rendered, undefined);

  // assert
  assert.equal(
    prompt,
    "Ultrathink. Review billing. Ultrathink!\n\nThink deeply about this task before answering.",
  );
});

test("a zero leaves the keyword enabled", () => {
  // arrange
  const body = "Please ultrathink";

  // act
  const prompt = withUltrathink(body, body, "0");

  // assert
  assert.equal(prompt, "Please ultrathink\n\nThink deeply about this task before answering.");
});

test("a one preserves the rendered text when the author uses the keyword", () => {
  // arrange
  const rendered = "Review billing. ultrathink";

  // act
  const prompt = withUltrathink("Review $ARGUMENTS. ultrathink", rendered, "1");

  // assert
  assert.equal(prompt, rendered);
});

test("a keyword from an argument leaves the rendered text alone", () => {
  // arrange
  const rendered = "Review ultrathink.";

  // act
  const prompt = withUltrathink("Review $ARGUMENTS.", rendered, undefined);

  // assert
  assert.equal(prompt, rendered);
});

test("ignores the keyword inside longer words", () => {
  // arrange
  const body = "preultrathink ultrathinking ultrathink_1";

  // act
  const prompt = withUltrathink(body, body, undefined);

  // assert
  assert.equal(prompt, body);
});
