import assert from "node:assert/strict";
import { test } from "node:test";

import {
  installOutcome,
  omissionNotes,
} from "../../../extensions/pi-claude-marketplace/edge/browser/install-outcome.ts";

import type { InstallOutcome } from "../../../extensions/pi-claude-marketplace/edge/browser/install-outcome.ts";
import type { InstallMsg } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts";
import type {
  PluginNotificationMessage,
  Reason,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

interface Row {
  readonly reasons: readonly Reason[];
  readonly outcome: InstallOutcome | undefined;
}

// The type asks for every status of an install, and for each of them once.
const ends = {
  installed: { reasons: [], outcome: { kind: "installed" } },
  "partially-installed": {
    reasons: ["requires mcp", "unsupported mcp", "lsp"],
    outcome: { kind: "partial", omitted: ["lsp", "unsupported mcp"] },
  },
  disabled: { reasons: ["installs disabled"], outcome: { kind: "installed" } },
  "partially-available": { reasons: ["lsp"], outcome: { kind: "needs-partial" } },
  unavailable: { reasons: ["malformed mcp"], outcome: { kind: "unavailable" } },
  failed: { reasons: ["lock held"], outcome: { kind: "failed" } },
} as const satisfies Record<InstallMsg["status"], Row>;

type Status = PluginNotificationMessage["status"];

for (const [status, { reasons, outcome }] of [
  ...(Object.entries(ends) as [Status, Row][]),
  ["installed", { reasons: ["already installed"], outcome: { kind: "installed" } }],
  ["installed", { reasons: ["dependency promoted"], outcome: { kind: "installed" } }],
  [
    "partially-installed",
    {
      reasons: ["options not set", "unsupported hooks", "unsupported component"],
      outcome: {
        kind: "partial",
        omitted: ["unsupported component", "unsupported hooks", "options not set"],
      },
    },
  ],
  ["partially-installed", { reasons: [], outcome: { kind: "partial", omitted: [] } }],
  ["disabled", { reasons: [], outcome: undefined }],
  ["failed", { reasons: ["already installed"], outcome: { kind: "already installed" } }],
  [
    "skipped",
    { reasons: ["already installed in base layer"], outcome: { kind: "already installed" } },
  ],
  ["updated", { reasons: [], outcome: undefined }],
] as [Status, Row][]) {
  test(`PBL-01: ${status} with [${reasons.join(", ")}] ends as ${outcome?.kind ?? "nothing"}`, () => {
    // act
    const end = installOutcome(status, reasons);

    // assert
    assert.deepStrictEqual(end, outcome);
  });
}

test("reports content left out and unset options separately", () => {
  // act & assert
  assert.deepStrictEqual(omissionNotes([]), []);
  assert.deepStrictEqual(omissionNotes(["unsupported hooks", "options not set"]), [
    "Omitted: unsupported hooks.",
    "Some options are not set.",
  ]);
});
