import assert from "node:assert/strict";
import test from "node:test";

import {
  bootstrap,
  isMarketCommand,
  marketArgs,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-command.ts";

test("PBM-03: Bootstrap adds the official marketplace to User and takes no argument", () => {
  // act
  const args = marketArgs(bootstrap);

  // assert
  assert.deepStrictEqual(bootstrap, {
    action: "bootstrap",
    marketplace: "claude-plugins-official",
    scope: "user",
  });
  assert.equal(args, "");
});

for (const { action, expected } of [
  { action: "bootstrap", expected: true },
  { action: "fetch", expected: false },
  { action: "update", expected: false },
  { action: "install", expected: false },
]) {
  test("tells " + action + " apart from the commands about marketplaces", () => {
    // act
    const isMarket = isMarketCommand({ action });

    // assert
    assert.equal(isMarket, expected);
  });
}
