import assert from "node:assert/strict";
import { test } from "node:test";

import {
  lastRunSettingsEntry,
  RUN_SETTINGS_ENTRY_TYPE,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";

import type { SessionBranch } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";

type BranchEntry = SessionBranch[number];

function customEntry(id: string, customType: string, data: unknown): BranchEntry {
  return {
    type: "custom",
    id,
    parentId: null,
    timestamp: "2026-12-16T00:00:00Z",
    customType,
    data,
  };
}

function levelEntry(id: string): BranchEntry {
  return {
    type: "thinking_level_change",
    id,
    parentId: null,
    timestamp: "2026-12-16T00:00:00Z",
    thinkingLevel: "high",
  };
}

const OPEN = { state: "open", restore: "medium", set: "high" };

test("D-RG5-02: reads the open entry that is the last run settings entry of the branch", () => {
  // arrange
  const branch = [
    customEntry("e1", RUN_SETTINGS_ENTRY_TYPE, { state: "closed" }),
    customEntry("e2", RUN_SETTINGS_ENTRY_TYPE, OPEN),
    levelEntry("e3"),
  ];

  // act
  const entry = lastRunSettingsEntry(branch);

  // assert
  assert.deepStrictEqual(entry, OPEN);
});

test("D-RG5-02: reads a closed entry that follows an open one", () => {
  // arrange
  const branch = [
    customEntry("e1", RUN_SETTINGS_ENTRY_TYPE, OPEN),
    customEntry("e2", RUN_SETTINGS_ENTRY_TYPE, { state: "closed" }),
  ];

  // act
  const entry = lastRunSettingsEntry(branch);

  // assert
  assert.deepStrictEqual(entry, { state: "closed" });
});

test("D-RG5-02: a branch with no run settings entry reads as none", () => {
  // arrange
  const branch = [levelEntry("e1")];

  // act
  const entry = lastRunSettingsEntry(branch);

  // assert
  assert.strictEqual(entry, undefined);
});

test("D-RG5-02: an entry of another custom type never counts", () => {
  // arrange
  const branch = [
    customEntry("e1", RUN_SETTINGS_ENTRY_TYPE, OPEN),
    customEntry("e2", "claude-plugin", { state: "closed" }),
  ];

  // act
  const entry = lastRunSettingsEntry(branch);

  // assert
  assert.deepStrictEqual(entry, OPEN);
});

test("D-RG5-02: a later unreadable entry hides an earlier open one", () => {
  // arrange
  const branch = [
    customEntry("e1", RUN_SETTINGS_ENTRY_TYPE, OPEN),
    customEntry("e2", RUN_SETTINGS_ENTRY_TYPE, { state: "open" }),
  ];

  // act
  const entry = lastRunSettingsEntry(branch);

  // assert
  assert.strictEqual(entry, undefined);
});

for (const { label, data } of [
  { label: "an open entry with an extra key", data: { ...OPEN, limits: ["Bash"] } },
  { label: "a closed entry with an extra key", data: { state: "closed", restore: "medium" } },
  { label: "an unknown level", data: { state: "open", restore: "medium", set: "ultra" } },
  { label: "an unknown state", data: { state: "paused" } },
  { label: "a data value that is no object", data: "open" },
  { label: "no data", data: undefined },
]) {
  test(`D-RG5-02: ${label} does not parse`, () => {
    // arrange
    const branch = [customEntry("e1", RUN_SETTINGS_ENTRY_TYPE, data)];

    // act
    const entry = lastRunSettingsEntry(branch);

    // assert
    assert.strictEqual(entry, undefined);
  });
}
