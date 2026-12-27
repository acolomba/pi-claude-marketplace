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

type Status = (EnableMsg | DisableMsg)["status"];

describe("changeOutcome", () => {
  for (const [status, reasons, expected] of [
    ["failed", ["enabled in local layer"], { kind: "overridden", isEnabled: true }],
    ["failed", ["disabled in local layer"], { kind: "overridden", isEnabled: false }],
    ["failed", ["lock held"], undefined],
    ["failed", [], undefined],
    ["installed", [], undefined],
    ["partially-installed", ["lsp"], undefined],
    ["disabled", [], undefined],
    ["skipped", ["already disabled"], undefined],
  ] as const satisfies [Status, readonly Reason[], ChangeOutcome | undefined][]) {
    test(`PBL-06: ${status} with [${reasons.join(", ")}] ends as ${expected?.kind ?? "nothing"}`, () => {
      // act
      const outcome = changeOutcome(status, reasons);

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
      const text = changeText({ kind: "overridden", isEnabled }, "app");

      // assert
      assert.equal(text, expected);
    });
  }
});
