import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { versionLine } from "../../../extensions/pi-claude-marketplace/edge/browser/update-form.ts";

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
