import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  omissionLine,
  versionLine,
} from "../../../extensions/pi-claude-marketplace/edge/browser/update-form.ts";

import type { PluginInfoRow } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

describe("versionLine", () => {
  for (const { title, installed, offer, expected } of [
    {
      title: "both versions of a newer offer",
      installed: "1.0.0",
      offer: "2.0.0",
      expected: "Update available: 1.0.0 → 2.0.0",
    },
    {
      title: "one version that is installed and offered",
      installed: "1.0.0",
      offer: "1.0.0",
      expected: "Installed and offered: 1.0.0",
    },
    {
      title: "that nobody knows the offered version",
      installed: "1.0.0",
      offer: undefined,
      expected: "Installed: 1.0.0. The offered version is not known here.",
    },
    {
      title: "that the offer declares no version",
      installed: "1.0.0",
      offer: "hash-2ea95f85703d",
      expected: "Installed: 1.0.0. The offered version is not known here.",
    },
    {
      title: "that the installed plugin has no version",
      installed: "",
      offer: "2.0.0",
      expected: "Offered: 2.0.0. The installed plugin has no version.",
    },
    {
      title: "nothing without any version",
      installed: "hash-2ea95f85703d",
      offer: undefined,
      expected: "",
    },
  ]) {
    test("PBL-07: says " + title, () => {
      // act
      const line = versionLine(installed, offer);

      // assert
      assert.equal(line, expected);
    });
  }

  test("PBL-07: a version of a catalog cannot draw a control character", () => {
    // act
    const line = versionLine("1.0.0", "2.0.0\u001b[31m");

    // assert
    assert.equal(line, "Update available: 1.0.0 → 2.0.0 [31m");
  });
});

describe("omissionLine", () => {
  const row = { name: "app", componentsResolved: false } as const;
  const partial = { ...row, status: "partially-available" } as const;
  const lead = "The offered version leaves parts out: ";
  for (const { title, offer, expected } of [
    { title: "nothing of an offer that nobody knows", offer: undefined, expected: "" },
    {
      title: "nothing of an offer that Pi can use whole",
      offer: { ...row, status: "available", reasons: ["requires mcp"] },
      expected: "",
    },
    {
      title: "nothing of a plugin that is not installed in part from this offer",
      offer: { ...row, status: "partially-installed", reasons: ["unsupported hooks"] },
      expected: "",
    },
    {
      title: "the one kind that is left out",
      offer: { ...partial, reasons: ["unsupported hooks"] },
      expected: lead + "unsupported hooks.",
    },
    {
      title: "several kinds, and no option without a value",
      offer: { ...partial, reasons: ["lsp", "options not set", "unsupported mcp"] },
      expected: lead + "lsp, unsupported mcp.",
    },
    {
      title: "nothing when only an option has no value",
      offer: { ...partial, reasons: ["options not set"] },
      expected: "",
    },
    { title: "nothing without a reason", offer: partial, expected: "" },
  ] satisfies { title: string; offer: PluginInfoRow | undefined; expected: string }[]) {
    test("D-RG17-17: says " + title, () => {
      // act
      const line = omissionLine(offer);

      // assert
      assert.equal(line, expected);
    });
  }
});
