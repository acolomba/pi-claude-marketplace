import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  changeOutcome,
  changeText,
} from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";

import type { ChangeOutcome } from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";
import type {
  PluginNotificationMessage,
  Reason,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type Action = Parameters<typeof changeOutcome>[0];
type Status = PluginNotificationMessage["status"];

describe("changeOutcome", () => {
  for (const [action, status, reasons, expected] of [
    ["disable", "failed", ["enabled in local layer"], { kind: "overridden", isEnabled: true }],
    ["enable", "failed", ["disabled in local layer"], { kind: "overridden", isEnabled: false }],
    ["disable", "failed", ["dependents remain"], { kind: "needed", action: "disable" }],
    ["enable", "failed", ["dependents remain"], undefined],
    ["uninstall", "failed", ["dependents remain"], { kind: "needed", action: "uninstall" }],
    ["uninstall", "skipped", ["dependents remain"], { kind: "needed", action: "uninstall" }],
    ["uninstall", "failed", ["concurrently updated"], { kind: "changed" }],
    ["enable", "failed", ["concurrently updated"], undefined],
    ["uninstall", "skipped", ["still installed in base layer"], undefined],
    ["uninstall", "uninstalled", ["dependents unsatisfied"], undefined],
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

  test("PBL-08: a removal that would take more says what to do", () => {
    // act
    const text = changeText({ kind: "changed" }, "app", ["The question changed.", "Read it."]);

    // assert
    assert.equal(text, "The question changed. Read it.");
  });

  for (const [action, causes, expected] of [
    ["disable", [], "lib stays enabled."],
    [
      "uninstall",
      ["Uninstall a@m first, then lib@m."],
      "lib stays installed. Uninstall a@m first, then lib@m.",
    ],
    [
      "disable",
      ["Disable a@m first, then lib@m.", "More."],
      "lib stays enabled. Disable a@m first, then lib@m.",
    ],
  ] as const) {
    test(`PBL-06: a ${action} names who needs the plugin from ${causes.length} causes`, () => {
      // act
      const text = changeText({ kind: "needed", action }, "lib", causes);

      // assert
      assert.equal(text, expected);
    });
  }
});
