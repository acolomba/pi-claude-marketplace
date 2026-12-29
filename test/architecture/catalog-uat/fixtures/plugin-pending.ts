import { piWithAllLoaded, piWithBothLoaded } from "../mock-pi.ts";

import type { FixtureMap } from "../fixture-types.ts";

/**
 * Catalog fixtures for the plugin pending command surface. APL-04 / D-14: each
 * state with a `will ...` row sets `needsApply`, as the pending composer does.
 */
export const PLUGIN_PENDING_FIXTURES: FixtureMap = {
  "/claude:plugin pending": {
    "empty-steady-state": {
      pi: piWithBothLoaded(),
      // Dedicated standalone variant; the renderer hard-codes the advisory
      // body line so the byte form cannot drift from the catalog state.
      message: { kind: "reconcile-pending-empty", command: "pending" },
    },
    // WR-06: the retained workflow staging advisory on the standalone arm. The
    // line carries the tree's directory NAME and its envelope count and
    // interpolates no absolute path (T-53-02-02), which is also what makes it
    // pinnable by byte equality at all.
    "empty-steady-state-retained-workflow-staging": {
      pi: piWithAllLoaded(),
      message: {
        kind: "reconcile-pending-empty",
        command: "pending",
        retainedWorkflows: [{ name: "9f1c4d2a-3b7e", envelopeCount: 2 }],
      },
    },
    // D-20: `apply` adds the declared marketplace, so its header carries the
    // pending-tense `will add` status above the child install.
    "mp-add-plugin-install": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "new-mp",
            scope: "user",
            status: "will add",
            plugins: [{ status: "will install", name: "new-plugin" }],
          },
        ],
      },
    },
    // FSTAT-06 / D-66-04: a pending child install whose no-network candidate
    // resolves `partially-available` carries the `partial` modifier, rendering
    // `(will partially install)` in place of `(will install)`. A render modifier,
    // not a new token; a catalog move is its own `will update` token (D-14).
    "mp-add-plugin-partial-install": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "new-mp",
            scope: "user",
            status: "will add",
            plugins: [{ status: "will install", name: "degraded-plugin", partial: true }],
          },
        ],
      },
    },
    "plugin-pending-uninstall": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [{ status: "will uninstall", name: "old-plugin", version: "1.0.0" }],
          },
        ],
      },
    },
    // WR-06: both pending arms format the same observed name and count.
    "plugin-pending-uninstall-retained-workflow-staging": {
      pi: piWithAllLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [{ status: "will uninstall", name: "old-plugin", version: "1.0.0" }],
          },
        ],
        retainedWorkflows: [{ name: "9f1c4d2a-3b7e", envelopeCount: 2 }],
      },
    },
    "plugin-pending-removed-from-marketplace": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                name: "old-kit",
                version: "1.0.0",
                status: "will uninstall",
                reasons: ["removed from marketplace"],
              },
              {
                name: "old-linter",
                version: "2.0.0",
                status: "will uninstall",
                reasons: ["removed from marketplace"],
                cause: new Error(
                  'the marketplace "mp" sets "forceRemoveDeletedPlugins" and no longer lists the plugin',
                ),
              },
              {
                status: "skipped",
                name: "old-theme",
                reasons: ["removed from marketplace"],
                severity: "info",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    "plugin-pending-renamed": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              { name: "deploy-tools", status: "will install" },
              {
                name: "deploy-kit",
                version: "1.0.0",
                status: "will uninstall",
                reasons: ["renamed"],
                cause: new Error('renamed to "deploy-tools" in the marketplace "mp"'),
              },
            ],
          },
        ],
      },
    },

    // D-20: `apply` removes a recorded marketplace no config declares, so its
    // header carries `will remove` above one `(will uninstall)` row per
    // recorded plugin.
    "marketplace-remove-with-installed-plugins": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "old-mp",
            scope: "user",
            status: "will remove",
            plugins: [
              { status: "will uninstall", name: "p1", version: "1.0.0" },
              { status: "will uninstall", name: "p2", version: "2.3.0" },
            ],
          },
        ],
      },
    },
    // D-20: the remove itself is a listed change, so a marketplace with no
    // recorded plugin still shows its header.
    "marketplace-remove-no-plugins": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [{ name: "old-mp", scope: "user", status: "will remove", plugins: [] }],
      },
    },
    "enable-disable-transitions": {
      // The will-enable bucket is populated only by the
      // recorded-but-disabled marker; the catalog fixture is hand-constructed
      // (not routed through planReconcile) so the enable-bucket wiring can
      // land against an exercised path.
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              { status: "will enable", name: "to-enable" },
              { status: "will disable", name: "to-disable" },
            ],
          },
        ],
      },
    },
    // APL-02 / D-10 / D-14: a recorded plugin whose catalog candidate differs
    // from its record is a move `apply` makes, previewed with the updated row's
    // version arrow.
    "plugin-pending-update": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [{ status: "will update", name: "demo", from: "1.0.0", to: "1.1.0" }],
          },
        ],
      },
    },
    // UPR-02: a move at the same version to a new commit names both commits.
    "plugin-pending-update-same-version-commits": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "will update",
                name: "demo",
                from: "1.0.0",
                to: "1.0.0",
                componentNames: { from: "demo", to: "tools" },
                commits: {
                  from: "a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0",
                  to: "2222333344445555666677778888999900001111",
                },
              },
            ],
          },
        ],
      },
    },
    // D-10 / WCONV-03: a strictly grown supported set is a move at the same
    // version, marked as a backfilled row is.
    "plugin-pending-update-growth": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        marketplaces: [
          {
            name: "mp",
            scope: "user",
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
      },
    },
    "plugin-pending-update-component-names": {
      pi: piWithBothLoaded(),
      message: {
        needsApply: true,
        label: "Reconcile pending",
        cardinality: "plural",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "will update",
                name: "demo",
                from: "1.0.0",
                to: "1.0.0",
                componentNames: { from: "demo", to: "tools" },
              },
              {
                status: "will update",
                name: "hello",
                from: "1.0.0",
                to: "1.1.0",
                componentNames: { from: "hello", to: "kit" },
              },
            ],
          },
        ],
      },
    },
    // D-12 / D-23: a catalog move a dependent's range does not admit stays put
    // with update's range-hold row. No tag is listed, so the catalog version
    // alone is judged. A held move changes nothing, so it asks for no apply.
    "plugin-pending-update-held": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "warning",
                needsReload: false,
                name: "lib",
                version: "1.0.0",
                reasons: ["dependents constrain"],
                cause: new Error(
                  'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@mp"',
                ),
              },
            ],
          },
        ],
      },
    },
    // D-12 / D-24: a clean record whose catalog candidate would drop components
    // stays put with update's decline row; the hint names the per-plugin
    // consent command, because `apply` and `pending` take no `--partial`.
    "plugin-pending-update-partial-consent": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "partially-upgradable",
                severity: "warning",
                needsReload: false,
                name: "demo",
                version: "1.0.0",
                reasons: ["unsupported component"],
                catalogHint: true,
              },
            ],
          },
        ],
      },
    },
    "source-mismatch": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            status: "failed",
            severity: "error",
            needsReload: false,
            reasons: ["source mismatch"],
            plugins: [],
          },
        ],
      },
    },
    "invalid-config-abort": {
      // CFG-03: the marketplace `name` is the file BASENAME
      // (never the absolute path -- T-53-02-02 information-disclosure
      // mitigation). The orchestrator passes path.basename(filePath).
      // I5: one failed child named by the basename carries the redacted
      // parse detail, the only row that can carry a cause.
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        marketplaces: [
          {
            name: "claude-plugins.json",
            scope: "project",
            status: "failed",
            severity: "error",
            needsReload: false,
            reasons: ["invalid manifest"],
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "claude-plugins.json",
                reasons: ["invalid manifest"],
                cause: new Error(
                  "JSON parse failed: Expected property name or '}' in JSON at position 1 (line 1 column 2)",
                ),
              },
            ],
          },
        ],
      },
    },

    // LAYER-06: the same layer error in the pending diff; pending plans
    // nothing for the scope. The file heads its block with no status, so the
    // one failed row is the one error the tally counts.
    "pending-layer-marketplace-undeclared": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Reconcile pending",
        cardinality: "plural",
        marketplaces: [
          {
            name: "claude-plugins.local.json",
            scope: "project",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "claude-plugins.local.json",
                reasons: ["invalid manifest"],
                cause: new Error(
                  "The local config (claude-plugins.local.json) declares helper@official, but only the base config (claude-plugins.json) declares its marketplace. Run /claude:plugin marketplace add <source> --local --scope project with the source the base config declares, or remove the plugin from the local config.",
                ),
              },
            ],
          },
        ],
      },
    },
  },
};
