import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { fileIdentity } from "../../extensions/pi-claude-marketplace/shared/file-identity.ts";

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
