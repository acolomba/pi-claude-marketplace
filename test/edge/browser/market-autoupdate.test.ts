import assert from "node:assert/strict";
import { test } from "node:test";

import {
  autoupdateOf,
  autoupdateText,
  decidedBy,
  flipAction,
  flipLabel,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-autoupdate.ts";

for (const [base, local, applies, origin] of [
  [undefined, undefined, undefined, "default"],
  [undefined, true, true, "set in Local"],
  [undefined, false, false, "set in Local"],
  [false, undefined, false, "set in Base"],
  [false, true, true, "set in Local"],
  [false, false, false, "set in Local"],
  [true, undefined, true, "set in Base"],
  [true, true, true, "set in Local"],
  [true, false, false, "set in Local"],
] as const) {
  for (const [name, usual] of [
    ["tools", false],
    ["claude-plugins-official", true],
  ] as const) {
    test(`PBM-05: ${name} with Base ${String(base)} and Local ${String(local)} takes ${origin}`, () => {
      // arrange
      const market = { name, layer: "both", autoupdateIn: { base, local } } as const;
      const on = applies ?? usual;

      // act
      const action = flipAction(market);
      const label = flipLabel(action);

      // assert
      assert.equal(decidedBy(market), origin === "set in Local" ? "Local" : "Base");
      assert.equal(autoupdateOf(market, true), base ?? usual);
      assert.equal(autoupdateText(market), (on ? "on" : "off") + " (" + origin + ")");
      assert.equal(action, on ? "marketplace noautoupdate" : "marketplace autoupdate");
      assert.equal(label, on ? "Disable autoupdate" : "Enable autoupdate");
    });
  }
}

test("a pair of empty declarations inherits the official default", () => {
  // act
  const value = autoupdateText({ name: "claude-plugins-official", layer: "both" });

  // assert
  assert.equal(value, "on (default)");
});

for (const layer of ["base", "local", "none"] as const) {
  test("a marketplace with layer " + layer + " needs no explanation of its default", () => {
    // arrange
    const market = { name: "tools", layer };

    // act
    const text = autoupdateText(market);

    // assert
    assert.equal(text, "off");
    assert.equal(decidedBy(market), layer === "local" ? "Local" : "Base");
  });
}
