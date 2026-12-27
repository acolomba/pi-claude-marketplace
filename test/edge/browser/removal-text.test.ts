import assert from "node:assert/strict";
import test from "node:test";

import {
  chosenRemoval,
  removalLines,
} from "../../../extensions/pi-claude-marketplace/edge/browser/removal-text.ts";

const expected = {
  plugin: "app",
  marketplace: "tools",
  scope: "project",
  local: false,
  declared: true,
  retainedBy: null,
  keepData: false,
  prune: true,
} as const;

for (const { title, preview, chosen } of [
  { title: "Prune by default", preview: expected, chosen: { prune: true } },
  {
    title: "Keep data",
    preview: { ...expected, keepData: true, prune: false },
    chosen: { keepData: true },
  },
  {
    title: "no option while the other configuration keeps the plugin",
    preview: { ...expected, retainedBy: "local", keepData: true },
    chosen: {},
  },
] as const) {
  test("PBL-08: a removal names " + title, () => {
    // act
    const options = chosenRemoval(preview);

    // assert
    assert.deepStrictEqual(options, chosen);
  });
}

test("PBL-08: the question says what the removal deletes and prunes", () => {
  // act
  const lines = removalLines(expected);

  // assert
  assert.deepStrictEqual(lines, [
    "Project / Base \u00b7 app",
    "Applies to this repository. User installations are unchanged.",
    "Delete saved plugin data.",
    "Will uninstall:",
    "  app@tools",
    "Any plugins that require this plugin will be disabled on the next load.",
    "Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from both Base and Local.",
    "Reload after removal to update the active session.",
  ]);
});

test("PBL-08: the question says what the removal keeps", () => {
  // act
  const lines = removalLines({ ...expected, scope: "user", keepData: true, prune: false });

  // assert
  assert.deepStrictEqual(lines, [
    "User / Base \u00b7 app",
    "Applies to all projects using this User installation. Project installations are unchanged.",
    "Keep saved plugin data.",
    "Will uninstall:",
    "  app@tools",
    "Any plugins that require this plugin will be disabled on the next load.",
    "Leave unused dependency installations in place.",
    "Reload after removal to update the active session.",
  ]);
});

test("PBL-08: the question before the removal of one declaration names what stays", () => {
  // act
  const lines = removalLines({ ...expected, local: true, retainedBy: "base", keepData: true });

  // assert
  assert.deepStrictEqual(lines, [
    "Project / Local \u00b7 app",
    "Applies to this repository. User installations are unchanged.",
    "Remove only this declaration. The other configuration still declares this plugin\u003b its installation and saved data remain. Pruning is skipped.",
    "Will retain:",
    "  app@tools",
  ]);
});
