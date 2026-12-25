import assert from "node:assert/strict";
import test from "node:test";

import { isUserKey } from "../../../extensions/pi-claude-marketplace/bridges/hooks/terminal-key.ts";

const ESC = "\u001b";
const BEL = "\u0007";

for (const { label, data } of [
  { label: "a printable character", data: "a" },
  { label: "a kitty key repeat", data: `${ESC}[97;1:2u` },
  { label: "a carriage return", data: "\r" },
  { label: "a lone escape byte", data: ESC },
  { label: "the tab byte", data: "\t" },
  { label: "a bracketed paste", data: `${ESC}[200~pasted text${ESC}[201~` },
  {
    label: "a bracketed paste of text that looks like a key release",
    data: `${ESC}[200~90:62:3F${ESC}[201~`,
  },
  { label: "a focus report followed by a character", data: `${ESC}[Ia` },
  { label: "an unknown sequence", data: `${ESC}[1;5R` },
  { label: "an X10 mouse report cut short", data: `${ESC}[M ` },
]) {
  test(`D-RG9-01: reads ${label} as a user key`, () => {
    // act
    const isKey = isUserKey(data);

    // assert
    assert.strictEqual(isKey, true);
  });
}

for (const { label, data } of [
  { label: "an empty chunk", data: "" },
  { label: "a focus-in report", data: `${ESC}[I` },
  { label: "a focus-out report", data: `${ESC}[O` },
  { label: "an SGR mouse press", data: `${ESC}[<0;10;5M` },
  { label: "an SGR mouse release", data: `${ESC}[<0;10;5m` },
  { label: "an X10 mouse report", data: `${ESC}[M !!` },
  { label: "a cell-size reply", data: `${ESC}[6;20;10t` },
  { label: "a primary device-attribute reply", data: `${ESC}[?62;22c` },
  { label: "a secondary device-attribute reply", data: `${ESC}[>1;10;0c` },
  { label: "a keyboard-flags reply", data: `${ESC}[?1u` },
  { label: "an OSC reply ended by BEL", data: `${ESC}]11;rgb:0000/0000/0000${BEL}` },
  { label: "an OSC reply ended by ESC backslash", data: `${ESC}]11;rgb:ffff/ffff/ffff${ESC}\\` },
  { label: "a character key release", data: `${ESC}[97;1:3u` },
  { label: "an arrow key release", data: `${ESC}[1;1:3A` },
  { label: "a tilde key release", data: `${ESC}[3;1:3~` },
  {
    label: "a chunk that holds only reports",
    data: `${ESC}[I${ESC}[<35;4;2M${ESC}[97;1:3u${ESC}[O`,
  },
]) {
  test(`D-RG9-01: reads ${label} as no user key`, () => {
    // act
    const isKey = isUserKey(data);

    // assert
    assert.strictEqual(isKey, false);
  });
}
