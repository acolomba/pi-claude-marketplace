import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  changeOutcome,
  changeText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";

import type { ChangeOutcome } from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";
import type {
  DisableMsg,
  EnableMsg,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts";
import type { Reason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type Action = Parameters<typeof changeOutcome>[0];
type Status = (EnableMsg | DisableMsg)["status"];

describe("changeOutcome", () => {
  for (const [action, status, reasons, expected] of [
    ["disable", "failed", ["enabled in local layer"], { kind: "overridden", isEnabled: true }],
    ["enable", "failed", ["disabled in local layer"], { kind: "overridden", isEnabled: false }],
    ["disable", "failed", ["dependents remain"], { kind: "needed" }],
    ["enable", "failed", ["dependents remain"], undefined],
    ["uninstall", "failed", ["dependents remain"], undefined],
    ["disable", "failed", ["lock held"], undefined],
    ["disable", "failed", [], undefined],
    ["enable", "installed", [], undefined],
    ["enable", "partially-installed", ["lsp"], undefined],
    ["disable", "disabled", [], undefined],
    ["disable", "skipped", ["already disabled"], undefined],
  ] as const satisfies [Action, Status, readonly Reason[], ChangeOutcome | undefined][]) {
    const row = `${status} with [${reasons.join(", ")}]`;
    test(`PBL-06: ${action} that is ${row} ends as ${expected?.kind ?? "nothing"}`, () => {
      // act
      const outcome = changeOutcome(action, status, reasons);

      // assert
      assert.deepStrictEqual(outcome, expected);
    });
  }
});

describe("changeText", () => {
  for (const [isEnabled, expected] of [
    [true, "app stays enabled: Local enables it. Choose Local to disable it."],
    [false, "app stays disabled: Local disables it. Choose Local to enable it."],
  ] as const) {
    test(`TUI-S68: says what Local decides when it has enabled ${isEnabled}`, () => {
      // act
      const text = changeText({ kind: "overridden", isEnabled }, "app", ["A cause"]);

      // assert
      assert.equal(text, expected);
    });
  }

  for (const [causes, expected] of [
    [[], "lib stays enabled."],
    [
      ["Disable a@m first, then lib@m.", "More."],
      "lib stays enabled. Disable a@m first, then lib@m.",
    ],
  ] as const) {
    test(`PBL-06: names who needs the plugin from ${causes.length} causes`, () => {
      // act
      const text = changeText({ kind: "needed" }, "lib", causes);

      // assert
      assert.equal(text, expected);
    });
  }
});
