import assert from "node:assert/strict";
import test from "node:test";

import { showHiddenCharacters } from "../../extensions/pi-claude-marketplace/shared/hidden-characters.ts";

for (const { label, text, shown } of [
  { label: "plain text", text: "review it", shown: "review it" },
  { label: "a C0 control", text: "a\u001bb", shown: "a\\u{1B}b" },
  { label: "a C1 control", text: "a\u009bb", shown: "a\\u{9B}b" },
  { label: "a bidi override", text: "a\u202eb", shown: "a\\u{202E}b" },
  {
    label: "a line and a paragraph separator",
    text: "a\u2028b\u2029",
    shown: "a\\u{2028}b\\u{2029}",
  },
  { label: "a format character outside the BMP", text: "a\u{E0001}", shown: "a\\u{E0001}" },
]) {
  test(`T-03-25: shows ${label} by its code point`, () => {
    // act
    const shownText = showHiddenCharacters(text);

    // assert
    assert.strictEqual(shownText, shown);
  });
}
