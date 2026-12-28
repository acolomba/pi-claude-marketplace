import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { mock, when } from "strong-mock";

import { bootstrapEnd } from "../../../extensions/pi-claude-marketplace/edge/browser/market-outcome.ts";
import {
  captureTuiPresentations,
  notify,
  notifyUsageError,
} from "../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type {
  ContentReason,
  MarketplaceNotificationMessage,
} from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

const official = {
  name: "claude-plugins-official",
  scope: "user",
  severity: "info",
  plugins: [],
} as const;
const added: MarketplaceNotificationMessage = { ...official, status: "added" };
const skipped: MarketplaceNotificationMessage = {
  ...official,
  status: "skipped",
  reasons: ["already added"],
};
const failed: MarketplaceNotificationMessage = {
  ...official,
  status: "failed",
  severity: "error",
};
/** The shape of a failed add whose cause the user has to read. */
function failedWith(
  reasons: readonly ContentReason[],
  cause: Error,
): MarketplaceNotificationMessage {
  return {
    ...failed,
    plugins: [
      {
        status: "failed",
        name: "anthropics/claude-plugins-official",
        reasons,
        cause,
        marketplaceSubject: true,
        severity: "error",
        needsReload: false,
      },
    ],
  };
}

/** What the browser gets from a handler that says these rows and can then throw. */
function saying(rows: readonly MarketplaceNotificationMessage[], error?: Error) {
  return captured((ctx, run) => {
    if (rows.length) {
      notify(ctx, run, { marketplaces: rows });
    }

    if (error) {
      throw error;
    }
  });
}

function captured(say: (ctx: NotificationContext, run: NotificationRun) => void) {
  const ctx = mock<NotificationContext>({ exactParams: true, name: "notification context" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .anyTimes();
  return captureTuiPresentations(ctx, runWithNothingLoaded(), async (run) => {
    await Promise.resolve();
    say(ctx, run);
  });
}

describe("PBM-03: the end of a Bootstrap", () => {
  const addedText = "Added marketplace claude-plugins-official.";
  const unexpected = "Command failed unexpectedly.";
  for (const { title, items, expected } of [
    {
      title: "that added the marketplace",
      items: () => saying([added]),
      expected: { text: addedText, causes: [], isError: false, mayRetry: false },
    },
    {
      title: "that found the marketplace says that it was there before",
      items: () => saying([skipped]),
      expected: {
        text: "Marketplace claude-plugins-official is already added.",
        causes: [],
        isError: false,
        mayRetry: false,
      },
    },
    {
      title: "that failed for a reason of its own row",
      items: () => saying([{ ...failed, reasons: ["source missing"] as const }]),
      expected: {
        text: "Bootstrap failed: source missing.",
        causes: [],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that failed for the reasons of the row below",
      items: () =>
        saying([
          failedWith(
            ["lock held", "unreadable"],
            new Error("Retry after it completes", { cause: new Error("Lock held") }),
          ),
        ]),
      expected: {
        text: "Bootstrap failed: lock held, unreadable.",
        causes: ["Retry after it completes", "Lock held"],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that failed without a reason",
      items: () => saying([failed]),
      expected: { text: "Bootstrap failed.", causes: [], isError: true, mayRetry: true },
    },
    {
      title: "whose handler threw",
      items: () => saying([], new Error("broken", { cause: new Error("disk full") })),
      expected: {
        text: unexpected,
        causes: ["broken", "disk full"],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "whose handler threw after it had added the marketplace",
      items: () => saying([added], new Error("broken")),
      expected: {
        text: addedText + " " + unexpected,
        causes: ["broken"],
        isError: true,
        mayRetry: false,
      },
    },
    {
      title: "that has no row says the first line and keeps the rest",
      items: () =>
        captured((ctx, run) => {
          notifyUsageError(ctx, run, {
            message: "Refused.",
            usage: "Usage: /claude:plugin bootstrap",
          });
        }),
      expected: {
        text: "Refused.",
        causes: ["Usage: /claude:plugin bootstrap"],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that said nothing",
      items: () => Promise.resolve([]),
      expected: {
        text: "The command reported no outcome.",
        causes: [],
        isError: true,
        mayRetry: true,
      },
    },
    {
      title: "that only had something without a text",
      items: () => Promise.resolve(captured(() => undefined)),
      expected: {
        text: "The command reported no outcome.",
        causes: [],
        isError: true,
        mayRetry: true,
      },
    },
  ]) {
    test(title, async () => {
      // arrange
      const given = await items();

      // act
      const result = bootstrapEnd(given);

      // assert
      assert.deepStrictEqual(result, expected);
    });
  }

  test("shows no credential, no path and no control character of a cause", async () => {
    // arrange
    const cause = new Error(
      "git printed: https://alice:hunter2@github.com/x \u001b[31mdenied\u202e in /home/alice/secret",
    );
    const items = await saying([failedWith(["network unreachable"], cause)]);

    // act
    const result = bootstrapEnd(items);

    // assert
    assert.equal(result.text, "Bootstrap failed: network unreachable.");
    assert.equal(result.causes.length, 1);
    assert.match(result.causes[0] ?? "", /^git printed: https:\/\/.*github\.com\/x .*denied/u);
    assert.doesNotMatch(result.causes.join(" "), /alice|hunter2|\/home|[\p{Cc}\p{Bidi_Control}]/u);
  });
});
