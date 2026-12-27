import assert from "node:assert/strict";
import test from "node:test";

import { IF_PREFIX_TARGETS } from "../../../extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts";

test("maps every permission prefix to its Pi tools in an if field and as a limit", () => {
  // arrange
  const expectedTargets = {
    Bash: {
      piEvents: new Set(["bash"]),
      extractTarget: "command",
    },
    PowerShell: {
      piEvents: new Set(["powershell"]),
      extractTarget: "command",
    },
    Read: {
      piEvents: new Set(["read"]),
      limitEvents: new Set(["read", "grep", "find", "ls", "edit", "write"]),
      extractTarget: "path",
    },
    Edit: {
      piEvents: new Set(["edit"]),
      limitEvents: new Set(["edit", "write"]),
      extractTarget: "path",
    },
    Write: {
      piEvents: new Set(["write"]),
      limitEvents: new Set(["write"]),
      extractTarget: "path",
    },
  };

  // act
  const targets = IF_PREFIX_TARGETS;

  // assert
  assert.deepStrictEqual(targets, expectedTargets);
});

test("publishes unique permission prefixes in matching precedence", () => {
  // arrange
  const expectedPrefixes = ["Bash", "PowerShell", "Read", "Edit", "Write"];

  // act
  const prefixes = Object.keys(IF_PREFIX_TARGETS);

  // assert
  assert.deepStrictEqual(prefixes, expectedPrefixes);
  assert.strictEqual(new Set(prefixes).size, prefixes.length);
});
