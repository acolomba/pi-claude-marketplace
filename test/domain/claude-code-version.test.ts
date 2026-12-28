import assert from "node:assert/strict";
import { test } from "node:test";

import { CLAUDE_CODE_VERSION } from "../../extensions/pi-claude-marketplace/domain/claude-code-version.ts";

test("follows a stable release with three numeric parts", () => {
  // arrange
  const release = /^\d+\.\d+\.\d+$/u;

  // act
  const version = CLAUDE_CODE_VERSION;

  // assert
  assert.match(version, release);
});
