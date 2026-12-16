import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  canHideNextChange,
  fileIdentity,
} from "../../extensions/pi-claude-marketplace/shared/file-identity.ts";

import type { FileStats } from "../../extensions/pi-claude-marketplace/shared/file-identity.ts";

const STATS = { ino: 1n, size: 2n, mtimeNs: 3n, ctimeNs: 4n } satisfies FileStats;

describe("fileIdentity", () => {
  test("holds the inode, the size, and both times", () => {
    // arrange
    const stats = STATS;

    // act
    const identity = fileIdentity(stats);

    // assert
    assert.strictEqual(identity, "1:2:3:4");
  });
});

describe("canHideNextChange", () => {
  for (const { times, mtimeNs, ctimeNs, checkedAtMs, expectedHidden } of [
    {
      times: "both times are the second of the check",
      mtimeNs: 10_000_000_000n,
      ctimeNs: 10_000_000_000n,
      checkedAtMs: 10_000,
      expectedHidden: true,
    },
    {
      times: "both times are just under two seconds old",
      mtimeNs: 10_000_000_000n,
      ctimeNs: 10_000_000_000n,
      checkedAtMs: 11_999,
      expectedHidden: true,
    },
    {
      times: "both times are two seconds old",
      mtimeNs: 10_000_000_000n,
      ctimeNs: 10_000_000_000n,
      checkedAtMs: 12_000,
      expectedHidden: false,
    },
    {
      times: "both times are after the check",
      mtimeNs: 10_000_000_000n,
      ctimeNs: 10_000_000_000n,
      checkedAtMs: 5_000,
      expectedHidden: true,
    },
    {
      times: "only the change time is recent",
      mtimeNs: 1_000_000_000n,
      ctimeNs: 10_000_000_000n,
      checkedAtMs: 10_500,
      expectedHidden: true,
    },
    {
      times: "only the modification time is recent",
      mtimeNs: 10_000_000_000n,
      ctimeNs: 1_000_000_000n,
      checkedAtMs: 10_500,
      expectedHidden: true,
    },
    {
      times: "the newer time is one nanosecond past a whole second",
      mtimeNs: 10_000_000_000n,
      ctimeNs: 10_000_000_001n,
      checkedAtMs: 10_500,
      expectedHidden: false,
    },
    {
      times: "the newer time is a whole second and the older one is not",
      mtimeNs: 9_000_000_001n,
      ctimeNs: 10_000_000_000n,
      checkedAtMs: 10_500,
      expectedHidden: true,
    },
  ]) {
    test(`D-PS-14: answers ${String(expectedHidden)} when ${times}`, () => {
      // arrange
      const stats = { mtimeNs, ctimeNs };

      // act
      const hidden = canHideNextChange(stats, checkedAtMs);

      // assert
      assert.strictEqual(hidden, expectedHidden);
    });
  }
});
