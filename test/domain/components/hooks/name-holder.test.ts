import assert from "node:assert/strict";
import test from "node:test";

import {
  type HookNameClaim,
  hookNameHolders,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/name-holder.ts";

const first: HookNameClaim = {
  scope: "project",
  prefix: "tools",
  installedAt: "10",
  key: "b@market",
};
const user: HookNameClaim = { ...first, scope: "user", installedAt: "2" };
const capital = { ...first, prefix: "Tools", key: "other@market" };

for (const { title, claims, expected } of [
  { title: "no plugin holds a name without a claim", claims: [], expected: [] },
  {
    title: "the user scope precedes an earlier project install",
    claims: [first, { ...user, key: "c@market" }],
    expected: [{ ...user, key: "c@market" }],
  },
  { title: "the user copy of the same plugin wins", claims: [first, user], expected: [user] },
  {
    title: "install times compare as text before the key",
    claims: [first, { ...first, installedAt: "2", key: "a@market" }],
    expected: [first],
  },
  {
    title: "the first key breaks a tie",
    claims: [first, { ...first, key: "c@market" }],
    expected: [first],
  },
  { title: "case distinguishes hook names", claims: [first, capital], expected: [first, capital] },
]) {
  test(title, () => {
    // arrange
    const holders = new Map(expected.map((claim) => [claim.prefix, claim]));

    // act
    const forward = hookNameHolders(claims);
    const backward = hookNameHolders([...claims].reverse());

    // assert
    assert.deepStrictEqual(forward, holders);
    assert.deepStrictEqual(backward, holders);
  });
}
