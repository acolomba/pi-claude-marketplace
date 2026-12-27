import assert from "node:assert/strict";
import { test } from "node:test";

import { optionDeleteLines } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts";

import type { OptionDeleteOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts";

for (const { title, outcome, lines } of [
  {
    title: "names the plugin and the step for another project",
    outcome: { scope: "project", deleted: ["demo@catalog"] },
    lines: [
      "Deleted the saved options of demo@catalog. If another project uses demo@catalog, " +
        "save its options there again with /claude:plugin configure demo@catalog KEY=VALUE.",
    ],
  },
  {
    title: "names several plugins in one sentence",
    outcome: { scope: "project", deleted: ["demo@catalog", "lib@catalog"] },
    lines: [
      "Deleted the saved options of demo@catalog, lib@catalog. If another project uses one of " +
        "these plugins, save its options there again with /claude:plugin configure.",
    ],
  },
  {
    title: "says nothing about a deletion in the user scope",
    outcome: { scope: "user", deleted: ["demo@catalog"] },
    lines: [],
  },
  {
    title: "says nothing when nothing was deleted",
    outcome: { scope: "project", deleted: [] },
    lines: [],
  },
] satisfies readonly {
  readonly title: string;
  readonly outcome: OptionDeleteOutcome;
  readonly lines: readonly string[];
}[]) {
  test(`D-PO4-06: ${title}`, () => {
    // arrange
    const expectedLines = lines;

    // act
    const said = optionDeleteLines(outcome);

    // assert
    assert.deepStrictEqual(said, expectedLines);
  });
}
