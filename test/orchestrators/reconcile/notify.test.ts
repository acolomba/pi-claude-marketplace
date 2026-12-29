import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import { UninstallRefusedError } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import {
  blockedMoveOutcomes,
  buildReconcileAppliedCascade,
  buildReconcilePendingNotification,
  convergedMoveOutcomes,
  dependencyInstallRows,
  enabledMoveOutcome,
  isReconcilePlanListEmpty,
  planListNeedsApply,
  recordedVersionEntries,
  resolvePendingForceInstalls,
  type PendingInstallCandidate,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  DependencyCascadeError,
  GitCommandError,
  serializeCauseChain,
  WorkflowClaimsUnreadableError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  discoveryWarning,
  hygieneWarning,
} from "../../../extensions/pi-claude-marketplace/shared/staging-warnings.ts";

import type { PerEntryOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type { PlannedMove } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts";
import type { ReconcileAppliedMsg } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts";
import type {
  PlannedPluginInstall,
  ReconcilePlan,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { ContentReason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { MarketplaceRows } from "../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

/**
 * DIFF-02 / RECON-04 projection owner. Both entrypoints are pure functions of
 * plain data, so every case supplies complete case-local inputs and compares the
 * complete returned message. Expected messages are authored by hand from the
 * closed reason / status vocabularies -- never by calling a production
 * projector, formatter, or classifier.
 */

type AppliedCascade = ReturnType<typeof buildReconcileAppliedCascade>;

const LAYER_GAP_CAUSE = new Error("the local layer declares alpha@mp without its marketplace");
type PlannedActions = Partial<Omit<ReconcilePlan, "scope">>;

function reconcilePlan(scope: Scope, actions: PlannedActions = {}): ReconcilePlan {
  return {
    scope,
    marketplacesToAdd: [...(actions.marketplacesToAdd ?? [])],
    marketplacesToRemove: [...(actions.marketplacesToRemove ?? [])],
    pluginsToInstall: [...(actions.pluginsToInstall ?? [])],
    pluginsToUninstall: [...(actions.pluginsToUninstall ?? [])],
    pluginsToEnable: [...(actions.pluginsToEnable ?? [])],
    pluginsToDisable: [...(actions.pluginsToDisable ?? [])],
    pluginsToDependencyDisable: [...(actions.pluginsToDependencyDisable ?? [])],
    pluginsToDependencyInstall: [...(actions.pluginsToDependencyInstall ?? [])],
    sourceMismatches: [...(actions.sourceMismatches ?? [])],
  };
}

/**
 * One canonical outcome per `PerEntryOutcome` kind, keyed by that kind. The
 * mapped key set is what pins the table to the union: a kind added to
 * `PerEntryOutcome` without a cell here fails to compile, and a cell whose
 * outcome does not match its key fails to compile too.
 */
type AppliedOutcomeRows = {
  readonly [K in PerEntryOutcome["kind"]]: {
    readonly outcome: Extract<PerEntryOutcome, { kind: K }>;
    readonly expected: AppliedCascade;
  };
};

function appliedOutcomeRows(): AppliedOutcomeRows {
  return {
    "mp-added": {
      outcome: { kind: "mp-added", scope: "project", marketplace: "mp" },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [{ name: "mp", scope: "project", status: "added", plugins: [] }],
      },
    },
    "mp-removed": {
      outcome: { kind: "mp-removed", scope: "project", marketplace: "mp" },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [{ name: "mp", scope: "project", status: "removed", plugins: [] }],
      },
    },
    "mp-add-failed": {
      outcome: {
        kind: "mp-add-failed",
        scope: "project",
        marketplace: "mp",
        reason: "network unreachable",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            status: "failed",
            severity: "error",
            plugins: [],
            reasons: ["network unreachable"],
          },
        ],
      },
    },
    "mp-remove-failed": {
      outcome: {
        kind: "mp-remove-failed",
        scope: "project",
        marketplace: "mp",
        reason: "plugins remain",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            status: "failed",
            severity: "error",
            plugins: [],
            reasons: ["plugins remain"],
          },
        ],
      },
    },
    "mp-remove-partial": {
      outcome: { kind: "mp-remove-partial", scope: "project", marketplace: "mp" },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          { name: "mp", scope: "project", status: "failed", severity: "error", plugins: [] },
        ],
      },
    },
    "plugin-installed": {
      outcome: {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: ["agents"],
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "cr",
                version: "1.0.0",
                dependencies: ["agents"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "plugin-backfilled": {
      outcome: {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [{ kind: "mcp", runEvery: "adapter" }],
        installable: true,
        unsupported: [],
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "cr",
                version: "1.0.0",
                dependencies: [{ kind: "mcp", runEvery: "adapter" }],
                reasons: ["components now supported"],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "plugin-key-changed": {
      outcome: {
        kind: "plugin-key-changed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reasons: ["removed from marketplace"],
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "skipped",
                name: "cr",
                reasons: ["removed from marketplace"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "plugin-uninstalled": {
      outcome: {
        kind: "plugin-uninstalled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "uninstalled",
                name: "cr",
                version: "1.0.0",
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "plugin-enabled": {
      outcome: {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "installed",
                name: "cr",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "plugin-disabled": {
      outcome: {
        kind: "plugin-disabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "disabled",
                name: "cr",
                version: "1.0.0",
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "plugin-dependency-disabled": {
      outcome: {
        kind: "plugin-dependency-disabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        reasons: ["dependency unsatisfied"],
        cause: new Error('Install "vault@mp" or uninstall "cr@mp"'),
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "disabled",
                name: "cr",
                version: "1.0.0",
                reasons: ["dependency unsatisfied"],
                cause: new Error('Install "vault@mp" or uninstall "cr@mp"'),
                severity: "warning",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "plugin-install-failed": {
      outcome: {
        kind: "plugin-install-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "not in manifest",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "cr",
                reasons: ["not in manifest"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "plugin-uninstall-failed": {
      outcome: {
        kind: "plugin-uninstall-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "not installed",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "cr",
                reasons: ["not installed"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "plugin-enable-failed": {
      outcome: {
        kind: "plugin-enable-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "no longer installable",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "cr",
                reasons: ["no longer installable"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "plugin-disable-failed": {
      outcome: {
        kind: "plugin-disable-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "lock held",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "cr",
                reasons: ["lock held"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "plugin-declarer-unreadable": {
      outcome: {
        kind: "plugin-declarer-unreadable",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "not in manifest",
        cause: new Error(
          "cannot read the dependencies of cr@mp: not declared by its marketplace, and its installed copy cannot be read",
        ),
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "cr",
                reasons: ["not in manifest"],
                cause: new Error(
                  "cannot read the dependencies of cr@mp: not declared by its marketplace, and its installed copy cannot be read",
                ),
                severity: "warning",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "plugin-converged": {
      outcome: {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        row: {
          status: "updated",
          name: "cr",
          scope: "project",
          from: "1.0.0",
          to: "1.1.0",
          dependencies: [],
          severity: "info",
          needsReload: true,
        },
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "updated",
                name: "cr",
                scope: "project",
                from: "1.0.0",
                to: "1.1.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
      },
    },
    "source-mismatch": {
      outcome: {
        kind: "source-mismatch",
        cause: "source-mismatch",
        scope: "project",
        marketplace: "mp",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            status: "failed",
            severity: "error",
            plugins: [],
            reasons: ["source mismatch"],
          },
        ],
      },
    },
    "invalid-block": {
      outcome: {
        kind: "invalid-block",
        scope: "project",
        basename: "claude-plugins.json",
        reason: "invalid manifest",
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "claude-plugins.json",
            scope: "project",
            status: "failed",
            severity: "error",
            plugins: [],
            reasons: ["invalid manifest"],
          },
        ],
      },
    },
    "layer-marketplace-gap": {
      outcome: {
        kind: "layer-marketplace-gap",
        scope: "project",
        basename: "claude-plugins.local.json",
        cause: LAYER_GAP_CAUSE,
      },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "claude-plugins.local.json",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "claude-plugins.local.json",
                reasons: ["invalid manifest"],
                cause: LAYER_GAP_CAUSE,
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },
    "config-written": {
      outcome: { kind: "config-written", scope: "project", basename: "claude-plugins.json" },
      expected: {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          { name: "claude-plugins.json", scope: "project", status: "added", plugins: [] },
        ],
      },
    },
  };
}

type AppliedOutcomeCell = AppliedOutcomeRows[PerEntryOutcome["kind"]];
type PluginOutcomeCell = AppliedOutcomeRows[Extract<PerEntryOutcome["kind"], `plugin-${string}`>];

function isPluginCell(cell: AppliedOutcomeCell): cell is PluginOutcomeCell {
  return cell.outcome.kind.startsWith("plugin-");
}

/** A cell's hand-authored cascade with the reasons of each plugin row rewritten. */
function withRowReasons(
  expected: AppliedCascade,
  reasons: (own: readonly ContentReason[]) => readonly ContentReason[],
): AppliedCascade {
  const blocks: readonly MarketplaceRows<ReconcileAppliedMsg>[] = expected.marketplaces;
  return {
    ...expected,
    marketplaces: blocks.map((block) => ({
      ...block,
      plugins: block.plugins.map((row): ReconcileAppliedMsg => ({
        ...row,
        reasons: reasons(row.reasons ?? []),
      })),
    })),
  };
}

describe("buildReconcileAppliedCascade", () => {
  for (const [kind, { outcome, expected }] of Object.entries(appliedOutcomeRows())) {
    test(`projects the complete cascade for a ${kind} outcome`, () => {
      // arrange
      const outcomes = [outcome];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(cascade, expected);
    });
  }

  for (const cell of Object.values(appliedOutcomeRows()).filter(isPluginCell)) {
    test(`DATA-01: a ${cell.outcome.kind} outcome marked data kept ends its row's reasons with data kept`, () => {
      // arrange
      const outcomes: readonly PerEntryOutcome[] = [{ ...cell.outcome, dataKept: true }];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(
        cascade,
        withRowReasons(cell.expected, (own) => [...own, "data kept"]),
      );
    });
  }

  for (const cell of Object.values(appliedOutcomeRows()).filter(isPluginCell)) {
    test(`WISO-04: a ${cell.outcome.kind} outcome marked workflow kept ends its row's reasons with workflow kept`, () => {
      // arrange
      const outcomes: readonly PerEntryOutcome[] = [{ ...cell.outcome, workflowKept: true }];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(
        cascade,
        withRowReasons(cell.expected, (own) => [...own, "workflow kept"]),
      );
    });
  }

  test("a changed key carries the catalog cause", () => {
    // arrange
    const cause = new Error("catalog policy");

    // act
    const cascade = buildReconcileAppliedCascade([
      {
        kind: "plugin-key-changed",
        marketplace: "mp",
        scope: "project",
        plugin: "gone",
        reasons: ["removed from marketplace"],
        cause,
      },
    ]);

    // assert
    assert.partialDeepStrictEqual(cascade.marketplaces[0]?.plugins, [
      { name: "gone", status: "skipped", cause },
    ]);
  });
  test("an uninstall explains the catalog removal before data retention", () => {
    // arrange
    const cause = new Error("catalog policy");

    // act
    const cascade = buildReconcileAppliedCascade([
      {
        kind: "plugin-uninstalled",
        marketplace: "mp",
        scope: "project",
        plugin: "gone",
        dataKept: true,
        reasons: ["removed from marketplace"],
        cause,
      },
    ]);

    // assert
    assert.deepEqual(cascade.marketplaces[0]?.plugins, [
      {
        name: "gone",
        status: "uninstalled",
        reasons: ["removed from marketplace", "data kept"],
        cause,
        severity: "info",
        needsReload: true,
      },
    ]);
  });

  test("WISO-04 / DATA-01: an outcome marked both ways says data kept, then workflow kept", () => {
    // arrange
    const { outcome, expected } = appliedOutcomeRows()["plugin-uninstalled"];
    const outcomes: readonly PerEntryOutcome[] = [
      { ...outcome, workflowKept: true, dataKept: true },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(
      cascade,
      withRowReasons(expected, () => ["data kept", "workflow kept"]),
    );
  });

  test("DATA-01: a dependency install marked data kept says dependency installed, then data kept", () => {
    // arrange
    const { outcome, expected } = appliedOutcomeRows()["plugin-installed"];
    const outcomes: readonly PerEntryOutcome[] = [
      { ...outcome, dependencyInstalled: true, dataKept: true },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(
      cascade,
      withRowReasons(expected, () => ["dependency installed", "data kept"]),
    );
  });

  test("returns no marketplace blocks for an empty outcome list", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, { kind: "reconcile-applied-cascade", marketplaces: [] });
  });

  test("RST-06: sorts the written config's block by name among the marketplace blocks", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "mp-added", scope: "project", marketplace: "fixtures" },
      { kind: "config-written", scope: "project", basename: "claude-plugins.json" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        { name: "claude-plugins.json", scope: "project", status: "added", plugins: [] },
        { name: "fixtures", scope: "project", status: "added", plugins: [] },
      ],
    });
  });

  test("keeps the marketplace reasons brace off a partial remove while a failed remove keeps its own", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "mp-remove-partial", scope: "user", marketplace: "partial-mp" },
      {
        kind: "mp-remove-failed",
        scope: "user",
        marketplace: "stuck-mp",
        reason: "plugins remain",
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "partial-mp",
          scope: "user",
          status: "failed",
          severity: "error",
          plugins: [],
        },
        {
          name: "stuck-mp",
          scope: "user",
          status: "failed",
          severity: "error",
          plugins: [],
          reasons: ["plugins remain"],
        },
      ],
    });
  });

  test("renders the structural marketplace-absent marker as the not-found content reason", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "mp-remove-failed",
        scope: "user",
        marketplace: "absent-mp",
        reason: "marketplace not added",
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "absent-mp",
          scope: "user",
          status: "failed",
          severity: "error",
          plugins: [],
          reasons: ["not found"],
        },
      ],
    });
  });

  test("attaches the redacted diagnostic to an invalid-config block as a synthetic child row", () => {
    // arrange
    const cause = new Error("schema validation failed for marketplaces");
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "claude-plugins.json",
        reason: "invalid manifest",
        cause,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "claude-plugins.json",
          scope: "project",
          status: "failed",
          severity: "error",
          reasons: ["invalid manifest"],
          plugins: [
            {
              status: "failed",
              name: "claude-plugins.json",
              reasons: ["invalid manifest"],
              cause,
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  for (const { cause, outcome, subject, reasons, children } of [
    {
      cause: "source-mismatch",
      outcome: {
        kind: "source-mismatch",
        cause: "source-mismatch",
        scope: "user",
        marketplace: "mp",
      },
      subject: "mp",
      reasons: ["source mismatch"],
      children: [],
    },
    {
      cause: "unknown-stored",
      outcome: {
        kind: "source-mismatch",
        cause: "unknown-stored",
        scope: "user",
        marketplace: "mp",
      },
      subject: "mp",
      reasons: ["source mismatch"],
      children: [],
    },
    {
      cause: "dangling-reference",
      outcome: {
        kind: "source-mismatch",
        cause: "dangling-reference",
        scope: "user",
        marketplace: "phantom-mp",
        plugin: "cr",
      },
      subject: "phantom-mp",
      reasons: ["dangling reference"],
      children: [
        {
          status: "failed",
          name: "cr",
          reasons: ["dangling reference"],
          severity: "error",
          needsReload: false,
        },
      ],
    },
    {
      cause: "malformed-plugin-key",
      outcome: {
        kind: "source-mismatch",
        cause: "malformed-plugin-key",
        scope: "user",
        rawKey: "my-plugin",
      },
      subject: "my-plugin",
      reasons: ["source mismatch"],
      children: [],
    },
  ] satisfies readonly {
    cause: string;
    outcome: PerEntryOutcome;
    subject: string;
    reasons: readonly string[];
    children: readonly unknown[];
  }[]) {
    test(`names ${subject} and reports ${reasons.join(", ")} for the ${cause} cause`, () => {
      // arrange
      const outcomes = [outcome];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(cascade, {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: subject,
            scope: "user",
            status: "failed",
            severity: "error",
            reasons,
            plugins: children,
          },
        ],
      });
    });
  }

  test("omits the version slot from an install row whose outcome carries no version", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        dependencies: [],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              dependencies: [],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("raises an install row to warning and names one malformed token per degraded kind", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        degradedKinds: ["command", "skill"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: ["malformed skill", "malformed command"],
              severity: "warning",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("names an orphaned rewake handler on an install row without moving its severity", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        orphanRewake: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: ["orphan rewake"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("emits the orphan token before the malformed tokens on one install row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        orphanRewake: true,
        degradedKinds: ["skill"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: ["orphan rewake", "malformed skill"],
              severity: "warning",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("D-09-09: names a reload-installed dependency on its install row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "secrets-vault",
        version: "1.0.0",
        dependencies: [],
        dependencyInstalled: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert -- no cause key: the register's success rows carry none.
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "secrets-vault",
              version: "1.0.0",
              dependencies: [],
              reasons: ["dependency installed"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("TAGS-02: names a dependency that fell back to its current copy on its install row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "secrets-vault",
        version: "1.0.0",
        dependencies: [],
        dependencyInstalled: true,
        dependencyCurrentCopy: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "secrets-vault",
              version: "1.0.0",
              dependencies: [],
              reasons: ["dependency installed", "dependency current copy"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("D-09-09: an outcome without the flag renders byte-identically to today", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert -- no reasons brace (NREG-01).
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("D-09-09: orders dependency installed before orphan rewake, then degraded kinds", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "secrets-vault",
        version: "1.0.0",
        dependencies: [],
        dependencyInstalled: true,
        orphanRewake: true,
        degradedKinds: ["skill"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "secrets-vault",
              version: "1.0.0",
              dependencies: [],
              reasons: ["dependency installed", "orphan rewake", "malformed skill"],
              severity: "warning",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("projects a re-enable that dropped component kinds as a partially-installed row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        unsupported: ["lspServers"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "partially-installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: ["lsp"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("omits the version slot from a partially-installed re-enable row that carries no version", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        unsupported: ["hooks"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "partially-installed",
              name: "cr",
              dependencies: [],
              reasons: ["unsupported hooks"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("omits the version slot from a clean re-enable row that carries no version", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "plugin-enabled", scope: "project", marketplace: "mp", plugin: "cr" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              dependencies: [],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("raises a re-enable row to warning when its own ledger malformed a component", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        degradedKinds: ["skill"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: ["malformed skill"],
              severity: "warning",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("declares both companion dependencies on a re-enable that staged agents and MCP servers", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        stagedAgents: true,
        stagedMcpServers: { kind: "mcp", runEvery: "adapter" },
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("WDEP-02: declares the workflows dependency LAST on a re-enable that staged all three kinds", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        stagedAgents: true,
        stagedMcpServers: { kind: "mcp", runEvery: "adapter" },
        stagedWorkflows: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }, "workflows"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("WDEP-02: a re-enable that staged no workflow declares no host-engine dependency", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        stagedAgents: true,
        stagedWorkflows: false,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              version: "1.0.0",
              dependencies: ["agents"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("carries every re-enable degradation signal and dependency on one partially-installed row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        unsupported: ["lspServers"],
        orphanRewake: true,
        degradedKinds: ["command", "skill"],
        stagedAgents: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "partially-installed",
              name: "cr",
              version: "1.0.0",
              dependencies: ["agents"],
              reasons: ["orphan rewake", "malformed skill", "malformed command", "lsp"],
              severity: "warning",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("projects a still-degraded backfill as a partially-installed row at info severity", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        installable: false,
        unsupported: ["lspServers"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "partially-installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: ["components now supported", "lsp"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("omits the version slot from a still-degraded backfill row that carries no version", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        dependencies: [],
        installable: false,
        unsupported: [],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "partially-installed",
              name: "cr",
              dependencies: [],
              reasons: ["components now supported"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("omits the version slot from a fully promoted backfill row that carries no version", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        dependencies: [],
        installable: true,
        unsupported: [],
        orphanRewake: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "cr",
              dependencies: [],
              reasons: ["components now supported", "orphan rewake"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("raises a backfill row to warning when its own ledger malformed a component", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        installable: false,
        unsupported: ["themes"],
        orphanRewake: true,
        degradedKinds: ["command"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "partially-installed",
              name: "cr",
              version: "1.0.0",
              dependencies: [],
              reasons: [
                "components now supported",
                "orphan rewake",
                "malformed command",
                "unsupported component",
              ],
              severity: "warning",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  for (const { row, outcome, expectedRow } of [
    {
      row: "install",
      outcome: {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        hookTypeMismatch: true,
        hookMatcherMismatch: true,
      },
      expectedRow: {
        status: "installed",
        name: "cr",
        version: "1.0.0",
        dependencies: [],
        reasons: ["hook type mismatch", "hook matcher mismatch"],
        severity: "info",
        needsReload: true,
      },
    },
    {
      row: "enable",
      outcome: {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        hookTypeMismatch: true,
        hookMatcherMismatch: true,
      },
      expectedRow: {
        status: "installed",
        name: "cr",
        version: "1.0.0",
        dependencies: [],
        reasons: ["hook type mismatch", "hook matcher mismatch"],
        severity: "info",
        needsReload: true,
      },
    },
    {
      row: "backfill",
      outcome: {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        installable: true,
        unsupported: [],
        hookTypeMismatch: true,
        hookMatcherMismatch: true,
      },
      expectedRow: {
        status: "installed",
        name: "cr",
        version: "1.0.0",
        dependencies: [],
        reasons: ["components now supported", "hook type mismatch", "hook matcher mismatch"],
        severity: "info",
        needsReload: true,
      },
    },
  ] satisfies readonly {
    row: string;
    outcome: PerEntryOutcome;
    expectedRow: ReconcileAppliedMsg;
  }[]) {
    test(`HTYP-01 / HEVT-02 / D-RG1-02: names the hook type and matcher mismatches on the ${row} row at info severity`, () => {
      // arrange
      const outcomes: readonly PerEntryOutcome[] = [outcome];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(cascade, {
        kind: "reconcile-applied-cascade",
        marketplaces: [{ name: "mp", scope: "project", plugins: [expectedRow] }],
      });
    });
  }

  for (const { row, outcome, expectedRow } of [
    {
      row: "install",
      outcome: {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        orphanRewake: true,
        hookTypeMismatch: true,
        hookMatcherMismatch: true,
        degradedKinds: ["skill"],
      },
      expectedRow: {
        status: "installed",
        name: "cr",
        version: "1.0.0",
        dependencies: [],
        reasons: [
          "orphan rewake",
          "hook type mismatch",
          "hook matcher mismatch",
          "malformed skill",
        ],
        severity: "warning",
        needsReload: true,
      },
    },
    {
      row: "enable",
      outcome: {
        kind: "plugin-enabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        unsupported: ["lspServers"],
        orphanRewake: true,
        hookTypeMismatch: true,
        hookMatcherMismatch: true,
        degradedKinds: ["skill"],
      },
      expectedRow: {
        status: "partially-installed",
        name: "cr",
        version: "1.0.0",
        dependencies: [],
        reasons: [
          "orphan rewake",
          "hook type mismatch",
          "hook matcher mismatch",
          "malformed skill",
          "lsp",
        ],
        severity: "warning",
        needsReload: true,
      },
    },
    {
      row: "backfill",
      outcome: {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        version: "1.0.0",
        dependencies: [],
        installable: false,
        unsupported: ["themes"],
        orphanRewake: true,
        hookTypeMismatch: true,
        hookMatcherMismatch: true,
        degradedKinds: ["command"],
      },
      expectedRow: {
        status: "partially-installed",
        name: "cr",
        version: "1.0.0",
        dependencies: [],
        reasons: [
          "components now supported",
          "orphan rewake",
          "hook type mismatch",
          "hook matcher mismatch",
          "malformed command",
          "unsupported component",
        ],
        severity: "warning",
        needsReload: true,
      },
    },
  ] satisfies readonly {
    row: string;
    outcome: PerEntryOutcome;
    expectedRow: ReconcileAppliedMsg;
  }[]) {
    test(`HTYP-01 / HEVT-02: puts hook type mismatch, then hook matcher mismatch, after orphan rewake and before the malformed tokens on the ${row} row`, () => {
      // arrange
      const outcomes: readonly PerEntryOutcome[] = [outcome];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(cascade, {
        kind: "reconcile-applied-cascade",
        marketplaces: [{ name: "mp", scope: "project", plugins: [expectedRow] }],
      });
    });
  }

  test("D-05-16: carries the refusal cause on a plugin-uninstall-failed row that names one", () => {
    // arrange
    const cause = new UninstallRefusedError(
      "unreadable",
      "cannot read the dependencies of keeper@mp: not declared by its marketplace, and its installed copy cannot be read",
    );
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-uninstall-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "orphan",
        reason: "unreadable",
        cause,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "failed",
              name: "orphan",
              reasons: ["unreadable"],
              cause,
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  for (const kind of ["plugin-uninstall-failed", "plugin-disable-failed"] as const) {
    test(`D-SI-02: carries the refused workflow removal as the cause of a ${kind} row`, () => {
      // arrange
      const cause = new WorkflowClaimsUnreadableError("project");
      const outcomes: readonly PerEntryOutcome[] = [
        {
          kind,
          scope: "user",
          marketplace: "mp",
          plugin: "demo",
          reason: "unreadable",
          cause,
        },
      ];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(cascade, {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "demo",
                reasons: ["unreadable"],
                cause,
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      });
    });
  }

  test("D-05-16: renders no cause child on a plugin-install-failed row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-install-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "permission denied",
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "failed",
              name: "cr",
              reasons: ["permission denied"],
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("REC-06: renders the narrowed reasons a plugin-install-failed row carries", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-install-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reason: "no longer installable",
        reasons: ["unsupported hooks", "lsp"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "failed",
              name: "cr",
              reasons: ["unsupported hooks", "lsp"],
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("RESV-06: carries the dependency-cascade cause on a plugin-install-failed row that names one", () => {
    // arrange
    const cause = new DependencyCascadeError(
      'Dependency "missing@mp" is not declared by its marketplace.',
      "missing@mp",
    );
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-install-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "hello",
        reason: "dependency failed",
        cause,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "failed",
              name: "hello",
              reasons: ["dependency failed"],
              cause,
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  for (const kind of ["plugin-install-failed", "plugin-enable-failed"] as const) {
    test(`carries the rollback phases of a ${kind} row that left them`, () => {
      // arrange
      const cause = new Error("mcp-adapter.json could not be read");
      const rollbackPartials = [
        { phase: "skills", cause: new Error("EACCES: permission denied, unlink 'data.txt'") },
        { phase: "agents" },
      ];
      const outcomes: readonly PerEntryOutcome[] = [
        {
          kind,
          scope: "project",
          marketplace: "mp",
          plugin: "hello",
          reason: "rollback partial",
          cause,
          rollbackPartials,
        },
      ];

      // act
      const cascade = buildReconcileAppliedCascade(outcomes);

      // assert
      assert.deepStrictEqual(cascade, {
        kind: "reconcile-applied-cascade",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "failed",
                name: "hello",
                reasons: ["rollback partial"],
                cause,
                rollbackPartial: rollbackPartials,
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      });
    });
  }

  test("MIM-03: gives a plugin-install-failed row with an empty rollback list no phase rows", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-install-failed",
        scope: "project",
        marketplace: "mp",
        plugin: "hello",
        reason: "unreadable",
        rollbackPartials: [],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "failed",
              name: "hello",
              reasons: ["unreadable"],
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("omits the version slot from an uninstall row whose outcome carries no version", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "plugin-uninstalled", scope: "project", marketplace: "mp", plugin: "cr" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [{ status: "uninstalled", name: "cr", severity: "info", needsReload: true }],
        },
      ],
    });
  });

  test("names the author-declared cause and the enable remedy on an install-disabled row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-disabled",
        scope: "project",
        marketplace: "mp",
        plugin: "cr",
        reasons: ["installs disabled"],
        enableHint: true,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "disabled",
              name: "cr",
              reasons: ["installs disabled"],
              enableHint: true,
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("folds two outcomes for one marketplace into a single block in apply order", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "fresh",
        dependencies: [],
      },
      {
        kind: "plugin-backfilled",
        scope: "project",
        marketplace: "mp",
        plugin: "promoted",
        dependencies: [],
        installable: false,
        unsupported: ["lspServers"],
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "installed",
              name: "fresh",
              dependencies: [],
              severity: "info",
              needsReload: true,
            },
            {
              status: "partially-installed",
              name: "promoted",
              dependencies: [],
              reasons: ["components now supported", "lsp"],
              severity: "info",
              needsReload: true,
            },
          ],
        },
      ],
    });
  });

  test("orders two marketplace blocks by name regardless of outcome order", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "mp-added", scope: "user", marketplace: "zebra" },
      { kind: "mp-removed", scope: "user", marketplace: "alpha" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        { name: "alpha", scope: "user", status: "removed", plugins: [] },
        { name: "zebra", scope: "user", status: "added", plugins: [] },
      ],
    });
  });

  test("orders two same-name marketplace blocks project before user", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "mp-added", scope: "user", marketplace: "shared" },
      { kind: "mp-added", scope: "project", marketplace: "shared" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        { name: "shared", scope: "project", status: "added", plugins: [] },
        { name: "shared", scope: "user", status: "added", plugins: [] },
      ],
    });
  });
});

const DEMO_MOVE: PlannedMove = {
  scope: "project",
  marketplace: "mp",
  plugin: "demo",
  fromVersion: "1.0.0",
  toVersion: "1.1.0",
  revisionChanged: true,
  grew: false,
  partial: false,
};

const UPDATE_BASE = { name: "demo", declaresAgents: false, declaresMcp: false } as const;

describe("blockedMoveOutcomes", () => {
  test("D-12: reports a range hold and a consent decline with the rows pending lists", () => {
    // arrange
    const convergence = {
      moves: [DEMO_MOVE],
      holds: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "lib",
          version: "1.0.0",
          cause:
            'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"',
        },
      ],
      declines: [
        {
          scope: "user",
          marketplace: "mp",
          plugin: "styled",
          version: "1.0.0",
          unsupported: ["outputStyles"],
        },
      ],
    } as const;

    // act
    const outcomes = blockedMoveOutcomes(convergence);

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "lib",
        row: {
          status: "skipped",
          name: "lib",
          version: "1.0.0",
          reasons: ["dependents constrain"],
          cause: new Error(
            'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"',
          ),
          severity: "warning",
          needsReload: false,
        },
      },
      {
        kind: "plugin-converged",
        scope: "user",
        marketplace: "mp",
        plugin: "styled",
        row: {
          status: "partially-upgradable",
          name: "styled",
          version: "1.0.0",
          reasons: ["unsupported component"],
          catalogHint: true,
          severity: "warning",
          needsReload: false,
        },
      },
    ]);
  });

  test("reports nothing for a plan with no blocked move", () => {
    // act
    const outcomes = blockedMoveOutcomes({ moves: [DEMO_MOVE], holds: [], declines: [] });

    // assert
    assert.deepStrictEqual(outcomes, []);
  });
});

describe("enabledMoveOutcome", () => {
  test("APPLY1-01 / WR-02: a held-down record moved and enabled reports the move's updated row", () => {
    // act
    const outcome = enabledMoveOutcome({ ...DEMO_MOVE, grew: true });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "plugin-converged",
      scope: "project",
      marketplace: "mp",
      plugin: "demo",
      row: {
        status: "updated",
        name: "demo",
        scope: "project",
        from: DEMO_MOVE.fromVersion,
        to: DEMO_MOVE.toVersion,
        dependencies: [],
        reasons: ["components now supported"],
        severity: "info",
        needsReload: true,
      },
    });
  });

  test("D-MB-07: a held-down record moved and enabled carries the soft dependencies its enable staged", () => {
    // act
    const outcome = enabledMoveOutcome(DEMO_MOVE, {
      kind: "plugin-enabled",
      scope: "project",
      marketplace: "mp",
      plugin: "demo",
      version: "1.1.0",
      stagedAgents: true,
      stagedWorkflows: true,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      kind: "plugin-converged",
      scope: "project",
      marketplace: "mp",
      plugin: "demo",
      row: {
        status: "updated",
        name: "demo",
        scope: "project",
        from: DEMO_MOVE.fromVersion,
        to: DEMO_MOVE.toVersion,
        dependencies: ["agents", "workflows"],
        severity: "info",
        needsReload: true,
      },
    });
  });
});

describe("convergedMoveOutcomes", () => {
  test("D-08: an updated move reports update's row without the range disclosure", () => {
    // arrange
    const notice = {
      kind: "comments-dropped",
      scope: "project",
      file: "mcp-adapter.json",
    } as const;

    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "updated",
      resourcesChanged: true,
      fromVersion: "1.0.0",
      toVersion: "1.1.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      declaresWorkflows: true,
      constraint: {
        disclosure: 'constrained to the combined range (>=1.0.0) -- required by "app@mp"',
        fellBackToCurrentCopy: true,
      },
      mcpConfigNotices: [notice],
    });

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "updated",
          name: "demo",
          scope: "project",
          from: "1.0.0",
          to: "1.1.0",
          dependencies: ["workflows"],
          severity: "info",
          needsReload: true,
        },
        mcpConfigNotices: [notice],
      },
    ]);
  });

  test("PKD-02: an updated move carries its package note as a staging warning", () => {
    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "updated",
      resourcesChanged: true,
      fromVersion: "1.0.0",
      toVersion: "1.1.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      declaresWorkflows: false,
      constraint: undefined,
      stagingWarnings: [discoveryWarning("Plugin dependency install failed (npm): E404")],
      packageNote: "Plugin dependency install failed (npm): E404",
    });

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "updated",
          name: "demo",
          scope: "project",
          from: "1.0.0",
          to: "1.1.0",
          dependencies: [],
          severity: "info",
          needsReload: true,
        },
        stagingWarnings: [discoveryWarning("Plugin dependency install failed (npm): E404")],
      },
    ]);
  });

  test("D-08: a partial record's move that drops a kind reports the partially-installed row at info", () => {
    // act
    const outcomes = convergedMoveOutcomes(
      { ...DEMO_MOVE, partial: true },
      {
        ...UPDATE_BASE,
        partition: "updated",
        resourcesChanged: true,
        fromVersion: "1.0.0",
        toVersion: "1.1.0",
        stagedAgentNames: [],
        stagedMcpServerNames: [],
        declaresWorkflows: false,
        constraint: undefined,
        partialDegrade: { kinds: ["outputStyles"], newlyDegraded: false },
      },
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "partially-installed",
          name: "demo",
          scope: "project",
          version: "1.1.0",
          from: "1.0.0",
          dependencies: [],
          reasons: ["unsupported component"],
          severity: "info",
          needsReload: true,
        },
      },
    ]);
  });

  test("WCONV-03: a revision move whose supported set grew leads its updated row with the growth marker", () => {
    // act
    const outcomes = convergedMoveOutcomes(
      { ...DEMO_MOVE, grew: true },
      {
        ...UPDATE_BASE,
        partition: "updated",
        resourcesChanged: true,
        fromVersion: "1.0.0",
        toVersion: "1.1.0",
        stagedAgentNames: [],
        stagedMcpServerNames: [],
        declaresWorkflows: false,
        constraint: undefined,
      },
    );

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "updated",
          name: "demo",
          scope: "project",
          from: "1.0.0",
          to: "1.1.0",
          dependencies: [],
          reasons: ["components now supported"],
          severity: "info",
          needsReload: true,
        },
      },
    ]);
  });

  test("WCONV-03: a grown partial record's move puts the growth marker before the dropped kinds", () => {
    // act
    const outcomes = convergedMoveOutcomes(
      { ...DEMO_MOVE, partial: true, grew: true },
      {
        ...UPDATE_BASE,
        partition: "updated",
        resourcesChanged: true,
        fromVersion: "1.0.0",
        toVersion: "1.1.0",
        stagedAgentNames: [],
        stagedMcpServerNames: [],
        declaresWorkflows: false,
        constraint: undefined,
        partialDegrade: { kinds: ["outputStyles"], newlyDegraded: false },
      },
    );

    // assert
    assert.deepStrictEqual(
      outcomes.map((outcome) => outcome.row.reasons),
      [["components now supported", "unsupported component"]],
    );
  });

  test("a move the runner found at the recorded revision reports nothing", () => {
    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "unchanged",
      fromVersion: "1.0.0",
      toVersion: "1.0.0",
      declaresWorkflows: false,
      constraint: undefined,
    });

    // assert
    assert.deepStrictEqual(outcomes, []);
  });

  test("D-12: a range hold the runner met reports the hold row with its cause", () => {
    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "skipped",
      fromVersion: "1.0.0",
      notes: [
        'version 1.1.0 falls outside what the combined range admits (~1.0.0) -- required by "app@mp"',
      ],
      reasons: ["dependents constrain"],
      declaresWorkflows: false,
    });

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "skipped",
          name: "demo",
          version: "1.0.0",
          reasons: ["dependents constrain"],
          cause: new Error(
            'version 1.1.0 falls outside what the combined range admits (~1.0.0) -- required by "app@mp"',
          ),
          severity: "warning",
          needsReload: false,
        },
      },
    ]);
  });

  test("a skip with no cause and no recorded version names the planned version and its reason", () => {
    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "skipped",
      notes: [],
      reasons: ["already disabled"],
      declaresWorkflows: false,
    });

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "skipped",
          name: "demo",
          version: "1.0.0",
          reasons: ["already disabled"],
          severity: "warning",
          needsReload: false,
        },
      },
    ]);
  });

  test("D-12 / D-24: a consent decline the runner met reports the decline row with the catalog hint", () => {
    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "skipped",
      fromVersion: "1.0.0",
      notes: ['Plugin "demo" is no longer installable: contains outputStyles'],
      reasons: ["unsupported component"],
      partialUpgradable: true,
      declaresWorkflows: false,
    });

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "partially-upgradable",
          name: "demo",
          version: "1.0.0",
          reasons: ["unsupported component"],
          catalogHint: true,
          severity: "warning",
          needsReload: false,
        },
      },
    ]);
  });

  test("D-13 / T-55-02-02: a failed move reports its reason and the planned move, never the raw error", () => {
    // arrange
    const notice = { kind: "left-unchanged", scope: "project", file: "mcp.json" } as const;

    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "failed",
      fromVersion: "1.0.0",
      notes: ["EACCES: permission denied, open '/secret/path'"],
      reasons: ["permission denied"],
      cause: new Error("EACCES: permission denied, open '/secret/path'"),
      declaresWorkflows: false,
      mcpConfigNotices: [notice],
    });

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        row: {
          status: "failed",
          name: "demo",
          version: "1.1.0",
          from: "1.0.0",
          reasons: ["permission denied"],
          severity: "error",
          needsReload: false,
        },
        mcpConfigNotices: [notice],
      },
    ]);
  });

  test("D-PL1-23: an updated and a failed move carry the runner's tagged staging warnings", () => {
    // arrange
    const stagingWarnings = [discoveryWarning("skill skipped"), hygieneWarning("index rebuilt")];

    // act
    const moved = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "updated",
      resourcesChanged: true,
      fromVersion: "1.0.0",
      toVersion: "1.1.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      declaresWorkflows: false,
      constraint: undefined,
      stagingWarnings,
    });
    const failed = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "failed",
      notes: [],
      reasons: ["permission denied"],
      declaresWorkflows: false,
      stagingWarnings,
    });

    // assert
    assert.deepStrictEqual(
      [...moved, ...failed].map((outcome) => ({
        status: outcome.row.status,
        stagingWarnings: outcome.stagingWarnings,
      })),
      [
        { status: "updated", stagingWarnings },
        { status: "failed", stagingWarnings },
      ],
    );
  });

  test("a failed move with no classified reason renders an empty brace", () => {
    // act
    const outcomes = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "failed",
      notes: ["boom"],
      declaresWorkflows: false,
    });

    // assert
    assert.deepStrictEqual(outcomes[0]?.row, {
      status: "failed",
      name: "demo",
      version: "1.1.0",
      from: "1.0.0",
      reasons: [],
      severity: "error",
      needsReload: false,
    });
  });
});

describe("buildReconcilePendingNotification", () => {
  test("returns no marketplace blocks for an empty plan list", () => {
    // arrange
    const plans: readonly ReconcilePlan[] = [];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, { marketplaces: [] });
  });

  test("returns no marketplace blocks for a plan whose buckets are all empty", () => {
    // arrange
    const plans = [reconcilePlan("project")];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, { marketplaces: [] });
  });

  test("previews a marketplace replacement as an add instead of a source failure", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        marketplacesToAdd: [
          { scope: "project", marketplace: "mp", source: "acme/tools", configSource: "base" },
        ],
        sourceMismatches: [
          {
            scope: "project",
            cause: "source-mismatch",
            marketplace: "mp",
            declaredSource: "acme/tools",
            recordedSource: "acme/old",
          },
        ],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          status: "will add",
          severity: "info",
          needsReload: false,
          plugins: [],
        },
      ],
    });
  });

  test("D-20: rides a planned install of a newly added marketplace on its will-add header", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        marketplacesToAdd: [
          { scope: "project", marketplace: "mp", source: "acme/tools", configSource: "base" },
        ],
        pluginsToInstall: [
          { scope: "project", plugin: "cr", marketplace: "mp", configSource: "base" },
        ],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          status: "will add",
          severity: "info",
          needsReload: false,
          plugins: [{ status: "will install", name: "cr" }],
        },
      ],
    });
  });

  test("D-20: synthesizes one will-uninstall child per recorded plugin of a will-remove marketplace", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        marketplacesToRemove: [{ scope: "project", marketplace: "old-mp", plugins: ["p1", "p2"] }],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "old-mp",
          scope: "project",
          status: "will remove",
          severity: "info",
          needsReload: false,
          plugins: [
            { status: "will uninstall", name: "p1" },
            { status: "will uninstall", name: "p2" },
          ],
        },
      ],
    });
  });

  test("a key alone needs apply, and follows an uninstall with a cause", () => {
    // arrange
    const cause = new Error("catalog policy");
    const reasons = ["removed from marketplace"] as const;
    const plan = {
      ...reconcilePlan("project"),
      keysToChange: [{ marketplace: "mp", from: "old", installed: false, reasons }],
    };

    // act
    const needsApply = planListNeedsApply([plan]);
    const pending = buildReconcilePendingNotification(
      [
        {
          ...plan,
          pluginsToUninstall: [
            { marketplace: "mp", plugin: "gone", scope: "project", reasons, cause },
          ],
        },
      ],
      new Set(),
      new Map(),
    );

    // assert
    assert.equal(needsApply, true);
    assert.deepEqual(pending.marketplaces[0]?.plugins, [
      { status: "will uninstall", name: "gone", reasons, cause },
      { status: "skipped", name: "old", reasons, severity: "info", needsReload: false },
    ]);
  });

  test("PRN-02: each will-uninstall row names the version its scope recorded", () => {
    // arrange
    const plugin = (
      version: string,
    ): ExtensionState["marketplaces"][string]["plugins"][string] => ({
      version,
      resolvedSource: "/plugins/p",
      compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
      resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
      enabled: true,
      provenance: "explicit",
      installedAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      hookEntries: [],
      mcpServerConfigs: [],
      mcpBundle: false,
      dependencyDisabled: false,
      userConfig: null,
      compatibilityBasis: "neutral",
    });
    const marketplace = (
      name: string,
      plugins: ExtensionState["marketplaces"][string]["plugins"],
    ): ExtensionState["marketplaces"][string] => ({
      name,
      scope: "project",
      source: { kind: "path", path: `/marketplaces/${name}` },
      addedFromCwd: "/workspace",
      manifestPath: `/marketplaces/${name}/.claude-plugin/marketplace.json`,
      marketplaceRoot: `/marketplaces/${name}`,
      plugins,
      lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
    });
    const state: ExtensionState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        "old-mp": marketplace("old-mp", { p1: plugin("1.0.0") }),
        mp: marketplace("mp", { cr: plugin("2.1.0") }),
      },
    };
    const plans = [
      reconcilePlan("project", {
        marketplacesToRemove: [{ scope: "project", marketplace: "old-mp", plugins: ["p1"] }],
        pluginsToUninstall: [{ scope: "project", plugin: "cr", marketplace: "mp" }],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(
      plans,
      new Set<string>(),
      new Map(recordedVersionEntries("project", state)),
    );

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [{ status: "will uninstall", name: "cr", version: "2.1.0" }],
        },
        {
          name: "old-mp",
          scope: "project",
          status: "will remove",
          severity: "info",
          needsReload: false,
          plugins: [{ status: "will uninstall", name: "p1", version: "1.0.0" }],
        },
      ],
    });
  });

  test("D-20: previews a marketplace removal with no recorded plugins as a bare will-remove header", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        marketplacesToRemove: [{ scope: "project", marketplace: "old-mp", plugins: [] }],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "old-mp",
          scope: "project",
          status: "will remove",
          severity: "info",
          needsReload: false,
          plugins: [],
        },
      ],
    });
  });

  for (const { bucket, actions, expectedRow } of [
    {
      bucket: "pluginsToInstall",
      actions: {
        pluginsToInstall: [
          { scope: "project", plugin: "cr", marketplace: "mp", configSource: "base" },
        ],
      },
      expectedRow: { status: "will install", name: "cr" },
    },
    {
      bucket: "pluginsToUninstall",
      actions: { pluginsToUninstall: [{ scope: "project", plugin: "cr", marketplace: "mp" }] },
      expectedRow: { status: "will uninstall", name: "cr" },
    },
    {
      bucket: "pluginsToDisable",
      actions: { pluginsToDisable: [{ scope: "project", plugin: "cr", marketplace: "mp" }] },
      expectedRow: { status: "will disable", name: "cr" },
    },
    {
      bucket: "pluginsToEnable",
      actions: { pluginsToEnable: [{ scope: "project", plugin: "cr", marketplace: "mp" }] },
      expectedRow: { status: "will enable", name: "cr" },
    },
    {
      // WR-02: the held-down bucket previews the same action the
      // config-driven disable bucket does, so the projection gives it the
      // same token rather than a new one.
      bucket: "pluginsToDependencyDisable",
      actions: {
        pluginsToDependencyDisable: [
          {
            scope: "project",
            plugin: "cr",
            marketplace: "mp",
            dependency: "dep@mp",
            kind: "missing",
          },
        ],
      },
      expectedRow: { status: "will disable", name: "cr" },
    },
    {
      // D-09-12: the dependency-install bucket previews the same action the
      // config-driven install bucket does, so the projection gives it the
      // same token rather than a new one.
      bucket: "pluginsToDependencyInstall",
      actions: {
        pluginsToDependencyInstall: [
          {
            scope: "project",
            plugin: "cr",
            marketplace: "mp",
            ranges: [],
            requiredBy: "dependent@mp",
            declarers: ["dependent@mp"],
          },
        ],
      },
      expectedRow: { status: "will install", name: "cr" },
    },
  ] satisfies readonly {
    bucket: string;
    actions: PlannedActions;
    expectedRow: { status: string; name: string };
  }[]) {
    test(`projects ${bucket} as a ${expectedRow.status} child under a bare header`, () => {
      // arrange
      const plans = [reconcilePlan("project", actions)];

      // act
      const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

      // assert
      assert.deepStrictEqual(pending, {
        marketplaces: [{ name: "mp", scope: "project", plugins: [expectedRow] }],
      });
    });
  }

  test("D-09-12: previews a dependency install as a bare will-install row", () => {
    // arrange -- a bucket entry never matches a `resolvePendingForceInstalls`
    // key, so the row carries no `partial` modifier.
    const plans = [
      reconcilePlan("project", {
        pluginsToDependencyInstall: [
          {
            scope: "project",
            plugin: "secrets-vault",
            marketplace: "mp",
            ranges: ["^2.0.0"],
            requiredBy: "deploy-kit@mp",
            declarers: ["deploy-kit@mp"],
          },
        ],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [{ status: "will install", name: "secrets-vault" }],
        },
      ],
    });
  });

  for (const { cause, mismatch, subject, reasons, children } of [
    {
      cause: "source-mismatch",
      mismatch: {
        scope: "project",
        cause: "source-mismatch",
        marketplace: "mp",
        declaredSource: "acme/new",
        recordedSource: "https://github.com/acme/old",
      },
      subject: "mp",
      reasons: ["source mismatch"],
      children: [],
    },
    {
      cause: "unknown-stored",
      mismatch: {
        scope: "project",
        cause: "unknown-stored",
        marketplace: "mp",
        declaredSource: "acme/new",
        recordedSource: "[object Object]",
      },
      subject: "mp",
      reasons: ["source mismatch"],
      children: [],
    },
    {
      cause: "dangling-reference",
      mismatch: {
        scope: "project",
        cause: "dangling-reference",
        marketplace: "phantom-mp",
        plugin: "cr",
      },
      subject: "phantom-mp",
      reasons: ["dangling reference"],
      children: [
        {
          status: "failed",
          name: "cr",
          reasons: ["dangling reference"],
          severity: "error",
          needsReload: false,
        },
      ],
    },
    {
      cause: "malformed-plugin-key",
      mismatch: { scope: "project", cause: "malformed-plugin-key", rawKey: "my-plugin" },
      subject: "my-plugin",
      reasons: ["source mismatch"],
      children: [],
    },
  ] satisfies readonly {
    cause: string;
    mismatch: ReconcilePlan["sourceMismatches"][number];
    subject: string;
    reasons: readonly string[];
    children: readonly unknown[];
  }[]) {
    test(`previews ${subject} as failed with ${reasons.join(", ")} for the ${cause} cause`, () => {
      // arrange
      const plans = [reconcilePlan("project", { sourceMismatches: [mismatch] })];

      // act
      const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

      // assert
      assert.deepStrictEqual(pending, {
        marketplaces: [
          {
            name: subject,
            scope: "project",
            status: "failed",
            severity: "error",
            reasons,
            plugins: children,
          },
        ],
      });
    });
  }

  test("keeps two dangling plugins of one undeclared marketplace individually attributable", () => {
    // arrange
    const plans = [
      reconcilePlan("user", {
        sourceMismatches: [
          { scope: "user", cause: "dangling-reference", marketplace: "phantom-mp", plugin: "cr" },
          { scope: "user", cause: "dangling-reference", marketplace: "phantom-mp", plugin: "cr2" },
        ],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "phantom-mp",
          scope: "user",
          status: "failed",
          severity: "error",
          reasons: ["dangling reference"],
          plugins: [
            {
              status: "failed",
              name: "cr",
              reasons: ["dangling reference"],
              severity: "error",
              needsReload: false,
            },
            {
              status: "failed",
              name: "cr2",
              reasons: ["dangling reference"],
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("orders blocks from separate plans by name regardless of plan order", () => {
    // arrange
    const plans = [
      reconcilePlan("user", {
        pluginsToInstall: [
          { scope: "user", plugin: "z1", marketplace: "zebra", configSource: "base" },
        ],
      }),
      reconcilePlan("project", {
        pluginsToInstall: [
          { scope: "project", plugin: "a1", marketplace: "alpha", configSource: "base" },
        ],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "alpha",
          scope: "project",
          plugins: [{ status: "will install", name: "a1" }],
        },
        {
          name: "zebra",
          scope: "user",
          plugins: [{ status: "will install", name: "z1" }],
        },
      ],
    });
  });

  test("orders two same-name blocks project before user", () => {
    // arrange
    const plans = [
      reconcilePlan("user", {
        pluginsToInstall: [
          { scope: "user", plugin: "u1", marketplace: "shared", configSource: "base" },
        ],
      }),
      reconcilePlan("project", {
        pluginsToInstall: [
          { scope: "project", plugin: "p1", marketplace: "shared", configSource: "base" },
        ],
      }),
    ];

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "shared",
          scope: "project",
          plugins: [{ status: "will install", name: "p1" }],
        },
        {
          name: "shared",
          scope: "user",
          plugins: [{ status: "will install", name: "u1" }],
        },
      ],
    });
  });

  test("stamps the partial modifier only on the install whose key is in the force set", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        pluginsToInstall: [
          { scope: "project", plugin: "cr", marketplace: "mp", configSource: "base" },
        ],
      }),
      reconcilePlan("user", {
        pluginsToInstall: [
          { scope: "user", plugin: "cr", marketplace: "mp", configSource: "base" },
        ],
      }),
    ];
    const forceInstallKeys = new Set<string>(["project\u0000mp\u0000cr"]);

    // act
    const pending = buildReconcilePendingNotification(plans, forceInstallKeys, new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [{ status: "will install", name: "cr", partial: true }],
        },
        {
          name: "mp",
          scope: "user",
          plugins: [{ status: "will install", name: "cr" }],
        },
      ],
    });
  });

  test("a pending move lists the old and new component names without a growth marker", () => {
    // arrange
    const move = {
      scope: "project",
      marketplace: "mp",
      plugin: "demo",
      fromVersion: "1.0.0",
      toVersion: "1.0.0",
      revisionChanged: false,
      grew: false,
      partial: false,
      componentNames: { from: "demo", to: "tools" },
    } as const;

    // act
    const pending = buildReconcilePendingNotification(
      [reconcilePlan("project")],
      new Set(),
      new Map(),
      { moves: [move], holds: [], declines: [] },
    );

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "will update",
              name: "demo",
              from: "1.0.0",
              to: "1.0.0",
              componentNames: { from: "demo", to: "tools" },
            },
          ],
        },
      ],
    });
  });

  test("D-14: previews a catalog move as a will-update row with its version arrow", () => {
    // arrange
    const plans = [reconcilePlan("project")];
    const moves = [
      {
        scope: "project",
        marketplace: "mp",
        plugin: "demo",
        fromVersion: "1.0.0",
        toVersion: "1.1.0",
        revisionChanged: true,
        grew: false,
        partial: false,
      },
    ] as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), {
      moves,
      holds: [],
      declines: [],
    });

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [{ status: "will update", name: "demo", from: "1.0.0", to: "1.1.0" }],
        },
      ],
    });
  });

  test("D-10 / WCONV-03: a growth-only move carries the components-now-supported marker", () => {
    // arrange
    const plans = [reconcilePlan("project")];
    const moves = [
      {
        scope: "project",
        marketplace: "mp",
        plugin: "hello",
        fromVersion: "1.0.0",
        toVersion: "1.0.0",
        revisionChanged: false,
        grew: true,
        partial: false,
      },
    ] as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), {
      moves,
      holds: [],
      declines: [],
    });

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            {
              status: "will update",
              name: "hello",
              from: "1.0.0",
              to: "1.0.0",
              reasons: ["components now supported"],
            },
          ],
        },
      ],
    });
  });

  test("D-12 / D-24: previews a range hold and a consent decline as update's warning rows after the moves", () => {
    // arrange
    const plans = [reconcilePlan("project")];
    const convergence = {
      moves: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "demo",
          fromVersion: "1.0.0",
          toVersion: "1.1.0",
          revisionChanged: true,
          grew: false,
          partial: false,
        },
      ],
      holds: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "lib",
          version: "1.0.0",
          cause:
            'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"',
        },
      ],
      declines: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "styled",
          version: "1.0.0",
          unsupported: ["outputStyles", "lspServers"],
        },
      ],
    } as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), convergence);

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            { status: "will update", name: "demo", from: "1.0.0", to: "1.1.0" },
            {
              status: "skipped",
              name: "lib",
              version: "1.0.0",
              reasons: ["dependents constrain"],
              cause: new Error(
                'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"',
              ),
              severity: "warning",
              needsReload: false,
            },
            {
              status: "partially-upgradable",
              name: "styled",
              version: "1.0.0",
              reasons: ["unsupported component", "lsp"],
              catalogHint: true,
              severity: "warning",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("D-PL2-02: lists a config install before the moves and a dependency install after them", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        pluginsToInstall: [
          { scope: "project", plugin: "fresh", marketplace: "mp", configSource: "base" },
        ],
        pluginsToDependencyInstall: [
          {
            scope: "project",
            plugin: "extra",
            marketplace: "mp",
            ranges: [],
            requiredBy: "zcore@mp",
            declarers: ["zcore@mp"],
          },
        ],
      }),
    ];
    const convergence = {
      moves: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "zcore",
          fromVersion: "1.0.0",
          toVersion: "2.0.0",
          revisionChanged: true,
          grew: false,
          partial: false,
        },
      ],
      holds: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "lib",
          version: "1.0.0",
          cause: "held by app@mp",
        },
      ],
      declines: [],
    } as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), convergence);

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            { status: "will install", name: "fresh" },
            { status: "will update", name: "zcore", from: "1.0.0", to: "2.0.0" },
            { status: "will install", name: "extra" },
            {
              status: "skipped",
              name: "lib",
              version: "1.0.0",
              reasons: ["dependents constrain"],
              cause: new Error("held by app@mp"),
              severity: "warning",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("D-PL2-16: lists an enable that waits on a dependency install after it and before the holds", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        pluginsToEnable: [{ scope: "project", plugin: "ready", marketplace: "mp" }],
        pluginsToDependencyInstall: [
          {
            scope: "project",
            plugin: "vault",
            marketplace: "mp",
            ranges: [],
            requiredBy: "app@mp",
            declarers: ["app@mp"],
          },
        ],
      }),
    ];
    const convergence = {
      moves: [],
      holds: [
        { scope: "project", marketplace: "mp", plugin: "lib", version: "1.0.0", cause: "held" },
      ],
      declines: [],
    } as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), convergence, [
      { key: "app@mp", enable: { scope: "project", plugin: "app", marketplace: "mp" } },
    ]);

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            { status: "will enable", name: "ready" },
            { status: "will install", name: "vault" },
            { status: "will enable", name: "app" },
            {
              status: "skipped",
              name: "lib",
              version: "1.0.0",
              reasons: ["dependents constrain"],
              cause: new Error("held"),
              severity: "warning",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });

  test("D-PL2-18: lists a waiting record's move and its enable as two rows after the dependency install, and a deferred move with its enable as one", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        pluginsToDependencyInstall: [
          {
            scope: "project",
            plugin: "cdep",
            marketplace: "mp",
            ranges: [],
            requiredBy: "alib@mp",
            declarers: ["alib@mp"],
          },
        ],
      }),
    ];
    const move = (plugin: string) =>
      ({
        scope: "project",
        marketplace: "mp",
        plugin,
        fromVersion: "1.0.0",
        toVersion: "2.0.0",
        revisionChanged: true,
        grew: false,
        partial: false,
      }) as const;
    const convergence = { moves: [move("ready")], holds: [], declines: [] } as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), convergence, [
      {
        key: "alib@mp",
        move: move("alib"),
        enable: { scope: "project", plugin: "alib", marketplace: "mp" },
        waiting: true,
      },
      { key: "bapp@mp", move: move("bapp") },
      {
        key: "capp@mp",
        move: move("capp"),
        enable: { scope: "project", plugin: "capp", marketplace: "mp" },
      },
    ]);

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            { status: "will update", name: "ready", from: "1.0.0", to: "2.0.0" },
            { status: "will install", name: "cdep" },
            { status: "will update", name: "alib", from: "1.0.0", to: "2.0.0" },
            { status: "will enable", name: "alib" },
            { status: "will update", name: "bapp", from: "1.0.0", to: "2.0.0" },
            { status: "will update", name: "capp", from: "1.0.0", to: "2.0.0" },
          ],
        },
      ],
    });
  });

  test("D-PL2-25: lists a record whose installed copy cannot be used as its failed row, after the plan's rows and before the catalog moves", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        pluginsToEnable: [{ scope: "project", plugin: "ready", marketplace: "mp" }],
      }),
    ];
    const convergence = {
      moves: [
        {
          scope: "project",
          marketplace: "mp",
          plugin: "zcore",
          fromVersion: "1.0.0",
          toVersion: "2.0.0",
          revisionChanged: true,
          grew: false,
          partial: false,
        },
      ],
      holds: [],
      declines: [],
    } as const;
    const cause = new Error("widget copy refused");

    // act
    const pending = buildReconcilePendingNotification(
      plans,
      new Set(),
      new Map(),
      convergence,
      [],
      [
        {
          kind: "plugin-declarer-unreadable",
          scope: "project",
          marketplace: "mp",
          plugin: "widget",
          reason: "unreadable manifest",
          cause,
        },
      ],
    );

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          plugins: [
            { status: "will enable", name: "ready" },
            {
              status: "failed",
              name: "widget",
              reasons: ["unreadable manifest"],
              cause,
              severity: "warning",
              needsReload: false,
            },
            { status: "will update", name: "zcore", from: "1.0.0", to: "2.0.0" },
          ],
        },
      ],
    });
  });

  test("D-14 / UPR-02: a same-version move names its commits after the plan's rows", () => {
    // arrange
    const fromCommit = "a".repeat(40);
    const toCommit = "b".repeat(40);
    const plans = [
      reconcilePlan("user", {
        pluginsToInstall: [
          { scope: "user", plugin: "ins", marketplace: "mp", configSource: "base" },
        ],
      }),
    ];
    const moves = [
      {
        scope: "user",
        marketplace: "mp",
        plugin: "ghp",
        fromVersion: "1.0.0",
        toVersion: "1.0.0",
        fromCommit,
        toCommit,
        revisionChanged: true,
        grew: false,
        partial: false,
      },
    ] as const;

    // act
    const pending = buildReconcilePendingNotification(plans, new Set(), new Map(), {
      moves,
      holds: [],
      declines: [],
    });

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "mp",
          scope: "user",
          plugins: [
            { status: "will install", name: "ins" },
            {
              status: "will update",
              name: "ghp",
              from: "1.0.0",
              to: "1.0.0",
              commits: { from: fromCommit, to: toCommit },
            },
          ],
        },
      ],
    });
  });

  test("folds every planned action of one scope into name-ordered blocks", () => {
    // arrange
    const plans = [
      reconcilePlan("project", {
        marketplacesToRemove: [{ scope: "project", marketplace: "gone-mp", plugins: ["g1"] }],
        pluginsToInstall: [
          { scope: "project", plugin: "ins", marketplace: "mp", configSource: "base" },
        ],
        pluginsToUninstall: [{ scope: "project", plugin: "rem", marketplace: "mp" }],
        pluginsToEnable: [{ scope: "project", plugin: "en", marketplace: "mp" }],
        pluginsToDisable: [{ scope: "project", plugin: "dis", marketplace: "mp" }],
        sourceMismatches: [
          { scope: "project", cause: "dangling-reference", marketplace: "phantom", plugin: "dang" },
        ],
      }),
    ];
    const forceInstallKeys = new Set<string>(["project\u0000mp\u0000ins"]);

    // act
    const pending = buildReconcilePendingNotification(plans, forceInstallKeys, new Map());

    // assert
    assert.deepStrictEqual(pending, {
      marketplaces: [
        {
          name: "gone-mp",
          scope: "project",
          status: "will remove",
          severity: "info",
          needsReload: false,
          plugins: [{ status: "will uninstall", name: "g1" }],
        },
        {
          name: "mp",
          scope: "project",
          plugins: [
            { status: "will install", name: "ins", partial: true },
            { status: "will uninstall", name: "rem" },
            { status: "will disable", name: "dis" },
            { status: "will enable", name: "en" },
          ],
        },
        {
          name: "phantom",
          scope: "project",
          status: "failed",
          severity: "error",
          reasons: ["dangling reference"],
          plugins: [
            {
              status: "failed",
              name: "dang",
              reasons: ["dangling reference"],
              severity: "error",
              needsReload: false,
            },
          ],
        },
      ],
    });
  });
});

/**
 * APL-04 / D-14: one plan action per bucket `/claude:plugin apply` would act
 * on. A source mismatch is not among them: `apply` cannot fix it.
 */
const CHANGE_BUCKETS = [
  {
    bucket: "a marketplace add on its own",
    actions: {
      marketplacesToAdd: [
        { scope: "project", marketplace: "mp", source: "acme/tools", configSource: "base" },
      ],
    },
  },
  {
    bucket: "a marketplace removal carrying recorded plugins",
    actions: {
      marketplacesToRemove: [{ scope: "project", marketplace: "old-mp", plugins: ["p1"] }],
    },
  },
  {
    bucket: "a marketplace removal with no recorded plugins",
    actions: {
      marketplacesToRemove: [{ scope: "project", marketplace: "old-mp", plugins: [] }],
    },
  },
  {
    bucket: "a planned install",
    actions: {
      pluginsToInstall: [
        { scope: "project", plugin: "cr", marketplace: "mp", configSource: "base" },
      ],
    },
  },
  {
    bucket: "a planned uninstall",
    actions: { pluginsToUninstall: [{ scope: "project", plugin: "cr", marketplace: "mp" }] },
  },
  {
    bucket: "a planned enable",
    actions: { pluginsToEnable: [{ scope: "project", plugin: "cr", marketplace: "mp" }] },
  },
  {
    bucket: "a planned disable",
    actions: { pluginsToDisable: [{ scope: "project", plugin: "cr", marketplace: "mp" }] },
  },
  {
    // WR-02: the load-time held-down bucket is an action the next reload
    // performs, so a scope carrying only this bucket must not report as a
    // steady state.
    bucket: "a planned dependency disable",
    actions: {
      pluginsToDependencyDisable: [
        {
          scope: "project",
          plugin: "cr",
          marketplace: "mp",
          dependency: "dep@mp",
          kind: "missing",
        },
      ],
    },
  },
  {
    // MISS-01 / D-09-12: the dependency-install bucket is an action the
    // next reload performs, so a scope carrying only this bucket must not
    // report as a steady state.
    bucket: "a planned dependency install",
    actions: {
      pluginsToDependencyInstall: [
        {
          scope: "project",
          plugin: "cr",
          marketplace: "mp",
          ranges: [],
          requiredBy: "dependent@mp",
          declarers: ["dependent@mp"],
        },
      ],
    },
  },
] satisfies readonly { bucket: string; actions: PlannedActions }[];

const SOURCE_MISMATCH_ACTIONS = {
  sourceMismatches: [{ scope: "project", cause: "malformed-plugin-key", rawKey: "my-plugin" }],
} satisfies PlannedActions;

describe("isReconcilePlanListEmpty", () => {
  test("reports an empty plan list as empty", () => {
    // arrange
    const plans: readonly ReconcilePlan[] = [];

    // act
    const planListEmpty = isReconcilePlanListEmpty(plans);

    // assert
    assert.strictEqual(planListEmpty, true);
  });

  test("reports two all-empty plans as empty", () => {
    // arrange
    const plans = [reconcilePlan("project"), reconcilePlan("user")];

    // act
    const planListEmpty = isReconcilePlanListEmpty(plans);

    // assert
    assert.strictEqual(planListEmpty, true);
  });

  for (const { bucket, actions } of [
    ...CHANGE_BUCKETS,
    { bucket: "a source mismatch", actions: SOURCE_MISMATCH_ACTIONS },
  ] satisfies readonly { bucket: string; actions: PlannedActions }[]) {
    test(`reports a plan carrying ${bucket} as not empty`, () => {
      // arrange
      const plans = [reconcilePlan("project", actions)];

      // act
      const planListEmpty = isReconcilePlanListEmpty(plans);

      // assert
      assert.strictEqual(planListEmpty, false);
    });
  }
});

describe("planListNeedsApply", () => {
  test("reports an empty plan list as needing no apply", () => {
    // arrange
    const plans: readonly ReconcilePlan[] = [];

    // act
    const needsApply = planListNeedsApply(plans);

    // assert
    assert.strictEqual(needsApply, false);
  });

  for (const { bucket, actions } of CHANGE_BUCKETS) {
    test(`reports a plan carrying ${bucket} as needing apply`, () => {
      // arrange
      const plans = [reconcilePlan("project"), reconcilePlan("user", actions)];

      // act
      const needsApply = planListNeedsApply(plans);

      // assert
      assert.strictEqual(needsApply, true);
    });
  }

  test("reports a plan carrying only a source mismatch as needing no apply", () => {
    // arrange
    const plans = [reconcilePlan("project", SOURCE_MISMATCH_ACTIONS)];

    // act
    const needsApply = planListNeedsApply(plans);

    // assert
    assert.strictEqual(needsApply, false);
  });
});

describe("resolvePendingForceInstalls", () => {
  const install: PlannedPluginInstall = {
    scope: "project",
    plugin: "cr",
    marketplace: "mp",
    configSource: "base",
  };

  test("collects the tuple key of an install whose candidate resolves partially available", async (t) => {
    // arrange
    const marketplaceRoot = await mkdtemp(path.join(tmpdir(), "reconcile-force-"));
    t.after(() => rm(marketplaceRoot, { recursive: true, force: true }));
    await mkdir(path.join(marketplaceRoot, "cr", "skills"), { recursive: true });
    await writeFile(path.join(marketplaceRoot, "cr", ".lsp.json"), "{}", "utf8");
    const plans = [reconcilePlan("project", { pluginsToInstall: [install] })];
    const locate = (): Promise<PendingInstallCandidate> =>
      Promise.resolve({
        marketplaceRoot,
        marketplaceSource: undefined,
        manifestEntry: { name: "cr", source: "./cr", version: "1.0.0" },
      });

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(forceInstallKeys, new Set(["project\u0000mp\u0000cr"]));
  });

  for (const { mcpImplementation, preview, expectedKeys } of [
    { mcpImplementation: "builtin", preview: "partial", expectedKeys: ["project\u0000mp\u0000cr"] },
    { mcpImplementation: "adapter", preview: "whole", expectedKeys: [] },
  ] as const) {
    test(`D-P3-15: previews an install with an sse server as ${preview} under ${mcpImplementation}`, async (t) => {
      // arrange
      const marketplaceRoot = await mkdtemp(path.join(tmpdir(), "reconcile-force-sse-"));
      t.after(() => rm(marketplaceRoot, { recursive: true, force: true }));
      await mkdir(path.join(marketplaceRoot, "cr"), { recursive: true });
      await writeFile(
        path.join(marketplaceRoot, "cr", ".mcp.json"),
        JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
        "utf8",
      );
      const plans = [reconcilePlan("project", { pluginsToInstall: [install] })];
      const locate = (): Promise<PendingInstallCandidate> =>
        Promise.resolve({
          marketplaceRoot,
          marketplaceSource: undefined,
          manifestEntry: { name: "cr", source: "./cr", version: "1.0.0" },
        });

      // act
      const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, mcpImplementation);

      // assert
      assert.deepStrictEqual(forceInstallKeys, new Set(expectedKeys));
    });
  }

  test("leaves a hosted marketplace's relative entry out of the partial installs", async (t) => {
    // arrange
    const marketplaceRoot = await mkdtemp(path.join(tmpdir(), "reconcile-hosted-"));
    t.after(() => rm(marketplaceRoot, { recursive: true, force: true }));
    await mkdir(path.join(marketplaceRoot, "cr"), { recursive: true });
    await writeFile(path.join(marketplaceRoot, "cr", ".lsp.json"), "{}", "utf8");
    const plans = [reconcilePlan("project", { pluginsToInstall: [install] })];
    const hostedUrl = "https://h.example/acme/tools/marketplace.json";
    const locate = (): Promise<PendingInstallCandidate> =>
      Promise.resolve({
        marketplaceRoot,
        marketplaceSource: { kind: "hosted", raw: hostedUrl, url: hostedUrl },
        manifestEntry: { name: "cr", source: "./cr", version: "1.0.0" },
      });

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(forceInstallKeys, new Set());
  });

  test("collects the key of an install whose binaries count for an official marketplace", async (t) => {
    // arrange
    const marketplaceRoot = await mkdtemp(path.join(tmpdir(), "reconcile-official-"));
    t.after(() => rm(marketplaceRoot, { recursive: true, force: true }));
    await mkdir(path.join(marketplaceRoot, "cr", "skills"), { recursive: true });
    const plans = [
      reconcilePlan("project", {
        pluginsToInstall: [{ ...install, marketplace: "claude-plugins-official" }],
      }),
    ];
    const locate = (): Promise<PendingInstallCandidate> =>
      Promise.resolve({
        marketplaceRoot,
        marketplaceSource: undefined,
        manifestEntry: {
          name: "cr",
          source: "./cr",
          version: "1.0.0",
          binaries: { tool: "https://example.com/tool" },
        },
      });

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(
      forceInstallKeys,
      new Set(["project\u0000claude-plugins-official\u0000cr"]),
    );
  });

  test("collects no key for an install whose candidate resolves installable", async (t) => {
    // arrange
    const marketplaceRoot = await mkdtemp(path.join(tmpdir(), "reconcile-clean-"));
    t.after(() => rm(marketplaceRoot, { recursive: true, force: true }));
    await mkdir(path.join(marketplaceRoot, "cr"), { recursive: true });
    const plans = [reconcilePlan("project", { pluginsToInstall: [install] })];
    const locate = (): Promise<PendingInstallCandidate> =>
      Promise.resolve({
        marketplaceRoot,
        marketplaceSource: undefined,
        manifestEntry: { name: "cr", source: "./cr", version: "1.0.0" },
      });

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(forceInstallKeys, new Set());
  });

  test("collects no key when the candidate cannot be located offline", async () => {
    // arrange
    const plans = [reconcilePlan("project", { pluginsToInstall: [install] })];
    const locate = (): Promise<PendingInstallCandidate | undefined> => Promise.resolve(undefined);

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(forceInstallKeys, new Set());
  });

  test("collects no key when resolving the candidate throws", async (t) => {
    // arrange
    const marketplaceRoot = await mkdtemp(path.join(tmpdir(), "reconcile-throw-"));
    t.after(() => rm(marketplaceRoot, { recursive: true, force: true }));
    // A regular file standing where the marketplace clone root belongs makes the
    // offline resolve fail with ENOTDIR rather than a missing-path verdict.
    const notADirectory = path.join(marketplaceRoot, "not-a-directory");
    await writeFile(notADirectory, "x", "utf8");
    const plans = [reconcilePlan("project", { pluginsToInstall: [install] })];
    const locate = (): Promise<PendingInstallCandidate> =>
      Promise.resolve({
        marketplaceRoot: notADirectory,
        marketplaceSource: undefined,
        manifestEntry: { name: "cr", source: "./cr", version: "1.0.0" },
      });

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(forceInstallKeys, new Set());
  });

  test("collects no key for a plan that has no planned installs", async () => {
    // arrange
    const plans = [reconcilePlan("project")];
    const locate = (): Promise<PendingInstallCandidate | undefined> => Promise.resolve(undefined);

    // act
    const forceInstallKeys = await resolvePendingForceInstalls(plans, locate, "adapter");

    // assert
    assert.deepStrictEqual(forceInstallKeys, new Set());
  });
});

describe("dependencyInstallRows", () => {
  test("D-PL2-09: an installed dependency becomes apply's installed row under its full key", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "other",
        plugin: "lib",
        version: "1.0.0",
        dependencies: [{ kind: "mcp", runEvery: "adapter" }],
        dependencyInstalled: true,
        orphanRewake: true,
      },
    ];

    // act
    const rows = dependencyInstallRows(outcomes);

    // assert
    assert.deepStrictEqual(rows, [
      {
        status: "installed",
        name: "lib@other",
        version: "1.0.0",
        dependencies: [{ kind: "mcp", runEvery: "adapter" }],
        reasons: ["dependency installed", "orphan rewake"],
        severity: "info",
        needsReload: true,
      },
    ]);
  });

  test("D-PL2-11: a refused dependency install becomes apply's failed row with its cause, under its full key", () => {
    // arrange
    const cause = new DependencyCascadeError(
      'Dependency "missing@other" is not declared by its marketplace.',
      "missing@other",
    );
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-install-failed",
        scope: "project",
        marketplace: "other",
        plugin: "lib",
        reason: "dependency failed",
        cause,
      },
    ];

    // act
    const rows = dependencyInstallRows(outcomes);

    // assert
    assert.deepStrictEqual(rows, [
      {
        status: "failed",
        name: "lib@other",
        reasons: ["dependency failed"],
        cause,
        severity: "error",
        needsReload: false,
      },
    ]);
  });

  test("D-PL2-20: a scope read that threw becomes apply's failed state.json row with its cause", () => {
    // arrange
    const cause = new Error("state lock held");
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "state.json",
        reason: "lock held",
        cause,
      },
    ];

    // act
    const rows = dependencyInstallRows(outcomes);

    // assert
    assert.deepStrictEqual(rows, [
      {
        status: "failed",
        name: "state.json",
        reasons: ["lock held"],
        cause,
        severity: "error",
        needsReload: false,
      },
    ]);
  });

  test("D-NBC-06 / LAYER-06: a config that stopped the read pass becomes apply's failed row of each file it names", () => {
    // arrange
    const missingBase = new Error("The base config (claude-plugins.json) is missing.");
    const layerGap = new Error("The local config declares lib@other.");
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "invalid-block",
        scope: "project",
        basename: "claude-plugins.json",
        reason: "not found",
        cause: missingBase,
      },
      {
        kind: "layer-marketplace-gap",
        scope: "project",
        basename: "claude-plugins.local.json",
        cause: layerGap,
      },
    ];

    // act
    const rows = dependencyInstallRows(outcomes);

    // assert
    assert.deepStrictEqual(rows, [
      {
        status: "failed",
        name: "claude-plugins.json",
        reasons: ["not found"],
        cause: missingBase,
        severity: "error",
        needsReload: false,
      },
      {
        status: "failed",
        name: "claude-plugins.local.json",
        reasons: ["invalid manifest"],
        cause: layerGap,
        severity: "error",
        needsReload: false,
      },
    ]);
  });

  test("maps an outcome the step does not produce to no row", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "plugin-uninstalled", scope: "project", marketplace: "other", plugin: "lib" },
    ];

    // act
    const rows = dependencyInstallRows(outcomes);

    // assert
    assert.deepStrictEqual(rows, []);
  });
});

describe("D-SG-22: apply's rows and blocks name the transport of each GitHub clone", () => {
  const CLONE = {
    note: "ssh-not-configured",
    url: "https://github.com/acme/demo.git",
    retries: ["git@github.com:acme/demo.git"],
  } as const;
  const where = { scope: "project", marketplace: "mp", plugin: "demo" } as const;

  test("an added and a failed marketplace block name the clone of their add", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "mp-added", scope: "project", marketplace: "mp", clone: CLONE },
      {
        kind: "mp-add-failed",
        scope: "user",
        marketplace: "mp",
        reason: "network unreachable",
        clone: CLONE,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        { name: "mp", scope: "project", status: "added", clone: CLONE, plugins: [] },
        {
          name: "mp",
          scope: "user",
          status: "failed",
          severity: "error",
          plugins: [],
          reasons: ["network unreachable"],
          clone: CLONE,
        },
      ],
    });
  });

  test("an installed, an enabled, a failed install, and a failed enable row name their clones", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "plugin-installed", ...where, version: "1.0.0", dependencies: [], clone: CLONE },
      { kind: "plugin-enabled", ...where, plugin: "kit", version: "1.0.0", clone: CLONE },
      {
        kind: "plugin-enabled",
        ...where,
        plugin: "part",
        unsupported: ["hooks"],
        clone: CLONE,
      },
      {
        kind: "plugin-install-failed",
        ...where,
        plugin: "gone",
        reason: "network unreachable",
        clone: CLONE,
      },
      {
        kind: "plugin-enable-failed",
        ...where,
        plugin: "stuck",
        reason: "network unreachable",
        clone: CLONE,
      },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade.marketplaces[0]?.plugins, [
      {
        status: "installed",
        name: "demo",
        clone: CLONE,
        version: "1.0.0",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
      {
        status: "installed",
        name: "kit",
        clone: CLONE,
        version: "1.0.0",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
      {
        status: "partially-installed",
        name: "part",
        clone: CLONE,
        dependencies: [],
        reasons: ["unsupported hooks"],
        severity: "info",
        needsReload: true,
      },
      {
        status: "failed",
        name: "gone",
        clone: CLONE,
        reasons: ["network unreachable"],
        severity: "error",
        needsReload: false,
      },
      {
        status: "failed",
        name: "stuck",
        clone: CLONE,
        reasons: ["network unreachable"],
        severity: "error",
        needsReload: false,
      },
    ]);
  });

  test("installed and partially installed rows keep the component names an enable or backfill changed", () => {
    // arrange
    const componentNames = { from: "demo", to: "tools" };
    const enable = { kind: "plugin-enabled", ...where, componentNames } as const;
    const backfill = {
      kind: "plugin-backfilled",
      ...where,
      dependencies: [],
      componentNames,
      version: "1.0.0",
    } as const;
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "plugin-installed", ...where, dependencies: [], componentNames },
      enable,
      { ...enable, unsupported: ["hooks"] },
      { ...backfill, installable: true, unsupported: [] },
      { ...backfill, installable: false, unsupported: ["hooks"] },
    ];
    const row = {
      name: "demo",
      componentNames: { from: "demo", to: "tools" },
      dependencies: [],
      severity: "info",
      needsReload: true,
    };

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade.marketplaces[0]?.plugins, [
      { ...row, status: "installed" },
      { ...row, status: "installed" },
      { ...row, status: "partially-installed", reasons: ["unsupported hooks"] },
      { ...row, status: "installed", version: "1.0.0", reasons: ["components now supported"] },
      {
        ...row,
        status: "partially-installed",
        version: "1.0.0",
        reasons: ["components now supported", "unsupported hooks"],
      },
    ]);
  });

  test("a backfill names the clone of its move on both arms", () => {
    // arrange
    const backfill = {
      kind: "plugin-backfilled",
      ...where,
      version: "1.0.0",
      dependencies: [],
      clone: CLONE,
    } as const;
    const outcomes: readonly PerEntryOutcome[] = [
      { ...backfill, installable: true, unsupported: [] },
      { ...backfill, plugin: "part", installable: false, unsupported: ["hooks"] },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade.marketplaces[0]?.plugins, [
      {
        status: "installed",
        name: "demo",
        clone: CLONE,
        version: "1.0.0",
        dependencies: [],
        reasons: ["components now supported"],
        severity: "info",
        needsReload: true,
      },
      {
        status: "partially-installed",
        name: "part",
        clone: CLONE,
        version: "1.0.0",
        dependencies: [],
        reasons: ["components now supported", "unsupported hooks"],
        severity: "info",
        needsReload: true,
      },
    ]);
  });

  test("an install-disabled row names the clone its install ran, and a toggle disable names none", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-disabled",
        ...where,
        version: "1.0.0",
        reasons: ["installs disabled"],
        enableHint: true,
        clone: CLONE,
      },
      { kind: "plugin-disabled", ...where, plugin: "kit" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade.marketplaces[0]?.plugins, [
      {
        status: "disabled",
        name: "demo",
        version: "1.0.0",
        reasons: ["installs disabled"],
        enableHint: true,
        clone: CLONE,
        severity: "info",
        needsReload: true,
      },
      { status: "disabled", name: "kit", severity: "info", needsReload: true },
    ]);
  });

  test("a failed uninstall and a failed disable name no clone", () => {
    // arrange
    const outcomes: readonly PerEntryOutcome[] = [
      { kind: "plugin-uninstall-failed", ...where, reason: "permission denied" },
      { kind: "plugin-disable-failed", ...where, plugin: "kit", reason: "permission denied" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(
      cascade.marketplaces[0]?.plugins.map((row) => "clone" in row),
      [false, false],
    );
  });

  test("a held-down record moved and enabled names the clone its enable ran", () => {
    // act
    const outcome = enabledMoveOutcome(
      { ...DEMO_MOVE, componentNames: { from: "demo", to: "planned" } },
      {
        kind: "plugin-enabled",
        ...where,
        version: "1.1.0",
        clone: CLONE,
        componentNames: { from: "demo", to: "actual" },
      },
    );

    // assert
    assert.deepStrictEqual(outcome.row, {
      status: "updated",
      name: "demo",
      clone: CLONE,
      componentNames: { from: "demo", to: "actual" },
      scope: "project",
      from: DEMO_MOVE.fromVersion,
      to: DEMO_MOVE.toVersion,
      dependencies: [],
      severity: "info",
      needsReload: true,
    });
  });
});

describe("D-SG-31: apply's rows show a git failure's cause", () => {
  /** A clone the git host refused with 404, whose output names a staging path. */
  function refusedClone(): GitCommandError {
    return new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      {
        operation: "clone --depth",
        exitCode: 128,
        stderr: "Cloning into '/srv/staging/9b2f0c1e'...\nfatal: repository 'x' not found",
      },
    );
  }

  test("a marketplace add with a cause takes the bare failed header over one child, and one without stays bare", () => {
    // arrange
    const cause = refusedClone();
    const outcomes: readonly PerEntryOutcome[] = [
      {
        kind: "mp-add-failed",
        scope: "project",
        marketplace: "mp",
        reason: "source missing",
        cause,
      },
      { kind: "mp-add-failed", scope: "user", marketplace: "mp", reason: "network unreachable" },
    ];

    // act
    const cascade = buildReconcileAppliedCascade(outcomes);

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "reconcile-applied-cascade",
      marketplaces: [
        {
          name: "mp",
          scope: "project",
          status: "failed",
          severity: "error",
          plugins: [
            {
              status: "failed",
              name: "mp",
              reasons: ["source missing"],
              cause,
              marketplaceSubject: true,
              severity: "error",
              needsReload: false,
            },
          ],
        },
        {
          name: "mp",
          scope: "user",
          status: "failed",
          severity: "error",
          plugins: [],
          reasons: ["network unreachable"],
        },
      ],
    });
  });

  test("a catalog move that failed on git keeps the git failure's chain, every path cut", () => {
    // act
    const [outcome] = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "failed",
      notes: [],
      reasons: ["source missing"],
      declaresWorkflows: false,
      cause: new Error("update failed", { cause: refusedClone() }),
    });

    // assert
    assert.ok(outcome?.row.status === "failed");
    assert.deepStrictEqual(serializeCauseChain(outcome.row.cause), {
      causeChain: [
        "update failed",
        "git clone --depth failed: repository-not-found, exit code 128",
        "git printed: Cloning into '9b2f0c1e'...; fatal: repository 'x' not found",
      ],
      truncated: false,
    });
  });

  test("a catalog move that failed on anything else keeps no cause", () => {
    // act
    const [outcome] = convergedMoveOutcomes(DEMO_MOVE, {
      ...UPDATE_BASE,
      partition: "failed",
      notes: [],
      reasons: ["permission denied"],
      declaresWorkflows: false,
      cause: new Error("EACCES: permission denied, open '/srv/state/state.json'"),
    });

    // assert
    assert.ok(outcome !== undefined);
    assert.equal("cause" in outcome.row, false);
  });
});

test("apply shows engine notes on installed and disabled rows", () => {
  // arrange
  const plugin = {
    plugin: "tool",
    scope: "project",
    marketplace: "tools",
    engineNote: "local copy",
  } as const;

  // act
  const cascade = buildReconcileAppliedCascade([
    { ...plugin, kind: "plugin-installed", dependencies: [] },
    { ...plugin, plugin: "off", kind: "plugin-disabled" },
  ]);

  // assert
  assert.deepEqual(
    cascade.marketplaces[0]?.plugins?.map((row) =>
      "cause" in row ? row.cause?.message : undefined,
    ),
    ["local copy", "local copy"],
  );
});

test("a scope dependency install returns optional rows by full key and leaves out moves", () => {
  // arrange
  const common = { kind: "plugin-converged", scope: "project", marketplace: "mp" } as const;
  const outcomes: PerEntryOutcome[] = [
    {
      ...common,
      plugin: "app",
      row: {
        name: "app",
        status: "installed",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
    },
    {
      ...common,
      plugin: "kit",
      row: {
        name: "kit",
        status: "disabled",
        reasons: ["installs disabled"],
        severity: "info",
        needsReload: false,
      },
    },
    {
      ...common,
      plugin: "gone",
      row: {
        name: "gone",
        status: "skipped",
        reasons: ["not in manifest"],
        severity: "warning",
        needsReload: false,
      },
    },
    {
      ...common,
      plugin: "broken",
      row: { name: "broken", status: "failed", reasons: [], severity: "error", needsReload: false },
    },
    {
      ...common,
      plugin: "move",
      row: {
        name: "move",
        status: "updated",
        from: "1",
        to: "2",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
    },
  ];

  // act
  const rows = dependencyInstallRows(outcomes);

  // assert
  assert.deepStrictEqual(
    rows.map((row) => [row.name, row.status]),
    [
      ["app@mp", "installed"],
      ["kit@mp", "disabled"],
      ["gone@mp", "skipped"],
      ["broken@mp", "failed"],
    ],
  );
});
