import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  changeOutcome,
  changeText,
  failureOf,
  lacksVersion,
  reinstallOutcome,
  updateOutcome,
  updateText,
  versionStep,
} from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";

import type {
  ChangeOutcome,
  ReinstallOutcome,
  UpdateOutcome,
} from "../../../extensions/pi-claude-marketplace/edge/browser/change-outcome.ts";
import type { ResolvedRow } from "../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import type {
  PluginNotificationMessage,
  Reason,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type Action = Parameters<typeof changeOutcome>[0];
type Status = PluginNotificationMessage["status"];

describe("failureOf", () => {
  const row = {
    name: "app",
    status: "failed",
    severity: "error",
    needsReload: false,
    reasons: ["source missing", "lock held"],
  } as const;
  for (const { title, failure, causes } of [
    { title: "only its reasons", failure: { leaks: [], rollbackPartial: [] }, causes: [] },
    {
      title: "its causes and what the command could not undo",
      failure: {
        cause: { causeChain: ["no folder"], truncated: false },
        leaks: ["a file"],
        rollbackPartial: [
          { phase: "skills", cause: { causeChain: ["no rename"], truncated: false } },
          { phase: "agents" },
        ],
      },
      causes: [
        "no folder",
        "leaked: a file",
        "[skills] (rollback failed)",
        "no rename",
        "[agents] (rollback failed)",
      ],
    },
  ] satisfies { title: string; failure: ResolvedRow["failure"]; causes: string[] }[]) {
    test("PBO-05: a failed row gives " + title, () => {
      // act
      const result = failureOf({ ...row, failure });

      // assert
      assert.deepStrictEqual(result, { reason: "source missing, lock held", causes });
    });
  }
});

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

describe("updateOutcome", () => {
  const row = { name: "app", severity: "info", needsReload: false } as const;
  for (const { title, ended, expected } of [
    {
      title: "both versions of an updated plugin",
      ended: { ...row, status: "updated", from: "1.0.0", to: "2.0.0", reasons: [] },
      expected: { kind: "updated", from: "1.0.0", to: "2.0.0" },
    },
    {
      title: "a plugin that is up to date",
      ended: { ...row, status: "skipped", reasons: ["up-to-date"] },
      expected: { kind: "current" },
    },
    {
      title: "the version of a plugin that an update left without some parts",
      ended: {
        ...row,
        status: "partially-installed",
        from: "1.0.0",
        version: "2.0.0",
        reasons: ["lsp"],
      },
      expected: { kind: "updated", from: "1.0.0", to: "2.0.0" },
    },
    {
      title: "that an update needs consent",
      ended: { ...row, status: "partially-upgradable", reasons: ["lsp"], hint: "partial-update" },
      expected: { kind: "needs-partial" },
    },
    {
      title: "that the marketplace offers the plugin no more",
      ended: { ...row, status: "skipped", version: "1.0.0", reasons: ["not in manifest"] },
      expected: { kind: "gone", version: "1.0.0" },
    },
    {
      title: "that a disabled plugin got the offered version into its record",
      ended: { ...row, status: "skipped", reasons: ["already disabled"] },
      expected: { kind: "recorded", version: "2.0.0" },
    },
    {
      title: "that a version leaves out a part that the form did not show",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["unsupported hooks"] },
      expected: { kind: "offer-changed" },
    },
    {
      title: "that another plugin holds the version back",
      ended: {
        ...row,
        status: "skipped",
        severity: "warning",
        version: "1.0.0",
        reasons: ["dependents constrain"],
      },
      expected: { kind: "held", version: "1.0.0" },
    },
    {
      title: "the version of the record when a held row does not name it",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["dependents constrain"] },
      expected: { kind: "held", version: "2.0.0" },
    },
    {
      title: "nothing in a plugin that was left out for another reason",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["not installed"] },
      expected: undefined,
    },
    {
      title: "nothing in a failure",
      ended: { ...row, status: "failed", severity: "error", reasons: ["up-to-date"] },
      expected: undefined,
    },
  ] satisfies { title: string; ended: ResolvedRow; expected: UpdateOutcome | undefined }[]) {
    test("PBL-07: reads " + title, () => {
      // act
      const outcome = updateOutcome(ended, "2.0.0");

      // assert
      assert.deepStrictEqual(outcome, expected);
    });
  }
});

describe("reinstallOutcome", () => {
  const row = { name: "app", severity: "info", needsReload: false } as const;
  for (const { title, ended, expected } of [
    {
      title: "both versions of a reinstalled plugin",
      ended: { ...row, status: "reinstalled", from: "1.0.0", version: "2.0.0", reasons: [] },
      expected: { kind: "reinstalled", from: "1.0.0", to: "2.0.0" },
    },
    {
      title: "that a disabled plugin stays as it is",
      ended: { ...row, status: "skipped", reasons: ["already disabled"] },
      expected: { kind: "disabled" },
    },
    {
      title: "that the reinstall would omit an undisclosed part",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["unsupported hooks"] },
      expected: { kind: "offer-changed" },
    },
    {
      title: "that another plugin holds the version back",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["dependents constrain"] },
      expected: { kind: "held", version: "1.5.0" },
    },
    {
      title: "that the marketplace offers the plugin no more",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["not in manifest"] },
      expected: { kind: "gone", version: "1.5.0" },
    },
    {
      title: "nothing in a plugin that was left out for another reason",
      ended: { ...row, status: "skipped", severity: "warning", reasons: ["not installed"] },
      expected: undefined,
    },
    {
      title: "nothing in a failure",
      ended: { ...row, status: "failed", severity: "error", reasons: ["already disabled"] },
      expected: undefined,
    },
  ] satisfies { title: string; ended: ResolvedRow; expected: ReinstallOutcome | undefined }[]) {
    test("ENBL-05, D-RG17-17: reads " + title, () => {
      // act
      const outcome = reinstallOutcome(ended, "1.5.0");

      // assert
      assert.deepStrictEqual(outcome, expected);
    });
  }
});

describe("lacksVersion", () => {
  for (const [change, expected] of [
    [undefined, false],
    [{ kind: "current" }, false],
    [{ kind: "reinstalled" }, false],
    [{ kind: "recorded" }, true],
    [{ kind: "held" }, true],
    [{ kind: "gone" }, true],
    [{ kind: "held", version: "1.0.0" }, false],
  ] as const) {
    test(`PBL-07: is ${String(expected)} for ${JSON.stringify(change) ?? "no outcome"}`, () => {
      // act
      const lacks = lacksVersion(change);

      // assert
      assert.equal(lacks, expected);
    });
  }
});

describe("updateText", () => {
  for (const [outcome, expected] of [
    [{ kind: "current" }, "app is already up to date."],
    [{ kind: "needs-partial" }, "app needs Force update. Info lists what it omits."],
    [{ kind: "offer-changed" }, "The offer changed. Check it again."],
    [
      { kind: "recorded", version: "2.0.0" },
      "app is disabled: version 2.0.0 recorded, nothing installed.",
    ],
    [{ kind: "disabled" }, "app is disabled: nothing reinstalled."],
    [{ kind: "recorded" }, "app is disabled: the offered version is recorded, nothing installed."],
    [{ kind: "gone", version: "1.0.0" }, "app stays at 1.0.0. tools does not offer it any more."],
    [
      { kind: "gone", version: "hash-2ea95f85703d" },
      "app stays installed. tools does not offer it any more.",
    ],
  ] as const) {
    test("PBL-07: says " + expected, () => {
      // act
      const text = updateText(outcome, "app", "tools");

      // assert
      assert.equal(text, expected);
    });
  }
});

describe("updateText of a held update", () => {
  for (const [version, causes, expected] of [
    ["1.0.0", [], "app stays at 1.0.0."],
    ["1.0.0", ["top needs 1.x", "More"], "app stays at 1.0.0: top needs 1.x."],
    ["hash-2ea95f85703d", ["top needs 1.x"], "app stays installed: top needs 1.x."],
  ] as const) {
    test("PBL-07: says " + expected, () => {
      // act
      const text = updateText({ kind: "held", version }, "app", "tools", causes);

      // assert
      assert.equal(text, expected);
    });
  }
});

describe("versionStep", () => {
  for (const { title, step, expected } of [
    { title: "two versions", step: { from: "1.0.0", to: "2.0.0" }, expected: ": 1.0.0 → 2.0.0" },
    { title: "two equal versions", step: { from: "1.0.0", to: "1.0.0" }, expected: "" },
    { title: "a hash before", step: { from: "hash-2ea95f85703d", to: "2.0.0" }, expected: "" },
    { title: "an empty version after", step: { from: "1.0.0", to: "" }, expected: "" },
    { title: "no version", step: {}, expected: "" },
  ]) {
    test("PBL-07: says of " + title + JSON.stringify(expected), () => {
      // act
      const text = versionStep(step);

      // assert
      assert.equal(text, expected);
    });
  }
});
