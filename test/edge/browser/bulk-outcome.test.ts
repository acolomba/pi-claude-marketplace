import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  bulkReport,
  bulkText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";

import type { CommandRow } from "../../../extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts";
import type { ResolvedRow } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import type { Reason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

const quiet = { severity: "info", needsReload: false } as const;

function inTools(row: ResolvedRow): CommandRow {
  return { marketplace: "tools", scope: "project", row };
}

const moved = (name: string, from = "1.0.0", to = "2.0.0") =>
  inTools({ ...quiet, name, status: "updated", from, to, reasons: [] });
const skipped = (name: string, ...reasons: Reason[]) =>
  inTools({ ...quiet, name, status: "skipped", reasons });
const needing = (name: string, ...reasons: Reason[]) =>
  inTools({ ...quiet, name, status: "partially-upgradable", reasons });

/** The result and the lines of the message for the rows of an update. */
function resultOf(rows: readonly CommandRow[], market = "") {
  const report = bulkReport(rows);
  return report && bulkText(report, market);
}

describe("Update of several plugins", () => {
  for (const { title, rows, market, text, causes } of [
    {
      title: "one plugin that moved",
      rows: [moved("app")],
      text: "Updated 1 plugin.",
      causes: ["app@tools [project]: 1.0.0 \u2192 2.0.0."],
    },
    {
      title: "plugins of a marketplace that moved",
      rows: [moved("app"), moved("lib", "1.0.0", "1.0.0")],
      market: "tools",
      text: "Updated 2 plugins of tools.",
      causes: ["app@tools [project]: 1.0.0 \u2192 2.0.0.", "lib@tools [project]: updated."],
    },
    {
      title: "plugins that stayed beside one that moved",
      rows: [
        moved("app"),
        needing("lib", "unsupported hooks", "lsp"),
        skipped("off", "already disabled"),
      ],
      text: "Updated 1 plugin. Needs Partial: lib. Disabled, not installed: off.",
      causes: [
        "app@tools [project]: 1.0.0 \u2192 2.0.0.",
        "lib@tools [project]: needs Partial (unsupported hooks, lsp).",
        "off@tools [project]: disabled. The offered version is recorded, nothing installed.",
      ],
    },
    {
      title: "plugins that all stayed",
      rows: [needing("lib")],
      text: "Nothing updated. Needs Partial: lib.",
      causes: ["lib@tools [project]: needs Partial."],
    },
    {
      title: "plugins of a marketplace that all stayed",
      rows: [skipped("off", "already disabled")],
      market: "tools",
      text: "Nothing updated for tools. Disabled, not installed: off.",
      causes: [
        "off@tools [project]: disabled. The offered version is recorded, nothing installed.",
      ],
    },
    { title: "nothing to do", rows: [], text: "Already up to date.", causes: [] },
    {
      title: "nothing to do in a marketplace",
      rows: [],
      market: "tools",
      text: "The plugins of tools are already up to date.",
      causes: [],
    },
  ]) {
    test("PBL-07: says what happened to " + title, () => {
      // act
      const result = resultOf(rows, market);

      // assert
      assert.deepStrictEqual(result, { text, causes, isError: false });
    });
  }

  test("PBL-07: gives no report when a row has no place in the result", () => {
    // act
    const report = bulkReport([moved("app"), skipped("lib", "no longer installable")]);

    // assert
    assert.equal(report, undefined);
  });
});
