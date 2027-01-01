import assert from "node:assert/strict";
import { test } from "node:test";

import {
  autoupdateOf,
  autoupdateText,
  decidedBy,
  flipAction,
  flipLabel,
  flipCounts,
  flipPlace,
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

for (const [scope, local, on, off] of [
  ["all", false, 2, 2],
  ["project", false, 1, 1],
  ["user", false, 1, 1],
  ["all", true, 1, 1],
  ["project", true, 1, 0],
  ["user", true, 0, 1],
] as const) {
  test("PBM-05: counts " + scope + (local ? " Local declarations" : " declarations"), () => {
    // arrange
    const rows = [
      { name: "tools", scope: "project", layer: "both", autoupdateIn: { base: true } },
      { name: "tools", scope: "user", layer: "local" },
      { name: "extra", scope: "project", layer: "base" },
      { name: "claude-plugins-official", scope: "user", layer: "base" },
      { name: "stale", scope: "user", layer: "none" },
    ] as const;

    // act
    const result = flipCounts(rows, { scope, local });

    // assert
    assert.deepStrictEqual(result, { on, off, extraOn: 0, extraOff: 0, hasRecords: true });
  });
}

test("only All counts Base writes hidden by Local overrides", () => {
  // arrange
  const rows = [
    { name: "one", scope: "user", layer: "both", autoupdateIn: { base: false, local: true } },
    { name: "two", scope: "user", layer: "both", autoupdateIn: { base: true, local: false } },
    { name: "three", scope: "user", layer: "both", autoupdateIn: { local: true } },
  ] as const;

  // act
  const all = flipCounts(rows, { scope: "all", local: false });
  const local = flipCounts(rows, { scope: "user", local: true });

  // assert
  assert.deepEqual(all, { on: 2, off: 1, extraOn: 2, extraOff: 1, hasRecords: true });
  assert.deepEqual(local, { on: 2, off: 1, extraOn: 0, extraOff: 0, hasRecords: true });
});

test("PBM-05: a scope without records has no directions", () => {
  // act
  const result = flipCounts([], { scope: "project", local: false });
  const all = flipPlace({ action: "marketplace autoupdate", local: true });
  const one = flipPlace({ action: "marketplace noautoupdate", scope: "user" });

  // assert
  assert.deepStrictEqual(result, { on: 0, off: 0, extraOn: 0, extraOff: 0, hasRecords: false });
  assert.equal(all, "both scopes (Local)");
  assert.equal(one, "User scope");
});
