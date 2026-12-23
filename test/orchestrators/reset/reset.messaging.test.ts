import assert from "node:assert/strict";
import test from "node:test";

import { RECONCILE_APPLIED_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts";
import { RESET_APPLIED_CONTEXT } from "../../../extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts";
import { notifyReconcileAppliedWithContext } from "../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { runWithNothingLoaded } from "../../shared/notification-run-seeds.ts";

import type { ContentReason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

test("the reset context shares apply's row policies under its own label", () => {
  // act
  const { Messaging, rowPolicies } = RESET_APPLIED_CONTEXT;

  // assert
  assert.deepStrictEqual(Messaging, { label: "Reset" });
  assert.strictEqual(rowPolicies, RECONCILE_APPLIED_CONTEXT.rowPolicies);
});

for (const { reasons, line } of [
  { reasons: undefined, line: "○ alpha v1.0.0 (uninstalled)" },
  { reasons: ["data kept"], line: "○ alpha v1.0.0 (uninstalled) {data kept}" },
  {
    reasons: ["data kept", "workflow kept"],
    line: "○ alpha v1.0.0 (uninstalled) {data kept, workflow kept}",
  },
] as const satisfies readonly {
  readonly reasons: readonly ContentReason[] | undefined;
  readonly line: string;
}[]) {
  test(`an applied cascade sent through the reset context tallies under Reset: ${line} (DATA-01)`, () => {
    // arrange
    const boundary = createNotificationBoundary(1);

    // act
    notifyReconcileAppliedWithContext(boundary.ctx, runWithNothingLoaded(), RESET_APPLIED_CONTEXT, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "official",
          scope: "user",
          plugins: [
            {
              status: "uninstalled",
              name: "alpha",
              version: "1.0.0",
              ...(reasons !== undefined && { reasons }),
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });

    // assert
    assert.deepStrictEqual(boundary.notifications, [
      {
        message: `● official [user]\n  ${line}\n\nReset: 1 success\n\n/reload to pick up changes`,
      },
    ]);
    boundary.verifyBoundary();
  });
}
