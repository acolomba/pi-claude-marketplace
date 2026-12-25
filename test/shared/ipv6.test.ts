import assert from "node:assert/strict";
import { test } from "node:test";

import { expandIpv6 } from "../../extensions/pi-claude-marketplace/shared/ipv6.ts";

for (const { host, digits } of [
  { host: "::ffff:169.254.169.254", digits: "00000000000000000000ffffa9fea9fe" },
  { host: "0:0:0:0:0:FFFF:A9FE:A9FE", digits: "00000000000000000000ffffa9fea9fe" },
  { host: "2001:db8::1", digits: "20010db8000000000000000000000001" },
  { host: "1:2:3:4:5:6:7:8", digits: "00010002000300040005000600070008" },
  { host: "::", digits: "00000000000000000000000000000000" },
]) {
  test(`expands ${host} to 32 lowercase hex digits`, () => {
    // arrange
    const address = host;

    // act
    const expanded = expandIpv6(address);

    // assert
    assert.strictEqual(expanded, digits);
  });
}

for (const host of ["::1g", "a::b::c", "::ffff:169.254.256.2", "1:2", "::1]/", "::1\n"]) {
  test(`rejects the malformed address ${JSON.stringify(host)}`, () => {
    // arrange
    const address = host;

    // act & assert
    assert.throws(() => expandIpv6(address), TypeError);
  });
}
