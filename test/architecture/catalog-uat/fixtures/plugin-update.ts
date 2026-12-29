import {
  earlierReleaseNote,
  engineRangeError,
  localFolderEngineNote,
} from "../../../../extensions/pi-claude-marketplace/domain/engine-range.ts";
import { UPDATE_CONTEXT } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/update.messaging.ts";
import { presentUpdateNoOp } from "../../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import { notifyUpdateNoOpWithContext } from "../../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import { connectionRefused, fixtureGitFailure } from "../git-failure.ts";
import { piWithAllLoaded, piWithBothLoaded } from "../mock-pi.ts";

import type { NotificationPresentation } from "../../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import type { NotificationRun } from "../../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type {
  NotificationMessage,
  PluginNotificationMessage,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { MarketplaceRows } from "../../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import type { FixtureMap } from "../fixture-types.ts";
import type { MockCtx } from "../mock-pi.ts";

/**
 * The one `partially-upgradable` row a bulk update declines; the fixture's
 * message, its no-op emission, and its presentation all read it.
 */
const SKIP_PARTIALLY_UPGRADABLE_ROWS = [
  {
    name: "mp",
    scope: "project",
    plugins: [
      {
        status: "partially-upgradable",
        severity: "info",
        needsReload: false,
        partialHint: true,
        name: "hello",
        version: "1.0.0",
        reasons: ["lsp"],
      },
    ],
  },
] as const;

/**
 * The update no-op seam pair for one set of surviving rows, stated once.
 * `emit` calls `notifyUpdateNoOpWithContext`, the seam bulk update calls;
 * `present` presents the message that seam builds from the same rows, label,
 * cardinality, and row policies, so the JSON strategy converts the value the
 * text bytes came from.
 */
function updateNoOpSeam<
  Msg extends PluginNotificationMessage & { status: keyof typeof UPDATE_CONTEXT.rowPolicies },
>(rows: readonly MarketplaceRows<Msg>[]) {
  return {
    emit: (ctx: MockCtx, run: NotificationRun): void => {
      notifyUpdateNoOpWithContext(ctx, run, UPDATE_CONTEXT, rows, "plural");
    },
    present: (run: NotificationRun): NotificationPresentation =>
      presentUpdateNoOp(
        run,
        { marketplaces: rows, label: UPDATE_CONTEXT.Messaging.label, cardinality: "plural" },
        UPDATE_CONTEXT.rowPolicies,
      ),
  };
}

/**
 * The `official` block both bulk update states render: one update, and one
 * plugin whose source the host connection could not reach (SRC-01).
 */
const OFFICIAL_MIXED_BLOCK: MarketplaceRows<PluginNotificationMessage> = {
  name: "official",
  scope: "user",
  plugins: [
    {
      status: "updated",
      severity: "info",
      needsReload: true,
      name: "alpha",
      from: "0.5.0",
      to: "1.0.0",
      dependencies: [],
    },
    {
      status: "failed",
      severity: "error",
      needsReload: false,
      name: "delta",
      version: "1.0.0",
      reasons: ["network unreachable"],
      cause: connectionRefused("ls-remote", "https://git.example.com/acme/delta.git"),
    },
  ],
};

/** Catalog fixtures for the plugin update command surface. */
export const PLUGIN_UPDATE_FIXTURES: FixtureMap = {
  "/claude:plugin update": {
    // SCOPE-01: `update <plugin>@<mp> --scope <scope>` where the container sits
    // one scope over. The plugin is the subject and the brace names where the
    // container really is -- the scope word is the OPPOSITE of the bracket.
    "update-not-installed-cross-scope": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "failed",
                name: "hello",
                reasons: ["not installed", "marketplace in project scope"],
                severity: "error",
                needsReload: false,
              },
            ],
          },
        ],
      },
    },

    // UGRM-01: the bulk-update up-to-date `beta` row is suppressed at the
    // orchestrator, so the fixture omits it. UGRM-02: the `tally` override owns
    // the success category (one realized `updated` row -> `1 updated`); the
    // failure category still folds in from the rows -> `1 failure, 1 updated`.
    "single-mp-mixed": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 1 },
        marketplaces: [OFFICIAL_MIXED_BLOCK],
      },
    },

    // UGRM-02: the override carries a 0 success count (zero `updated` rows), so
    // the resolved tally drops the success category and the failure math is
    // unchanged -- the summary stays byte-identical at `Plugin update: 1
    // failure`. Proves the override does not perturb a failure-only cascade.
    "failed-with-rollback-partial": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 0 },
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "delta",
                from: "0.9.0",
                version: "1.0.0",
                reasons: ["rollback partial"],
                cause: new Error("orchestrator failed mid-staging"),
                rollbackPartial: [
                  {
                    phase: "phase3a",
                    cause: new Error("failed to remove staged agent: EACCES"),
                  },
                  { phase: "phase3b", cause: new Error("orphan path: /.../delta.bak") },
                ],
              },
            ],
          },
        ],
      },
    },

    // UGRM-01/UGRM-02: an all-up-to-date bulk update suppresses every per-plugin
    // row (and drops the now-empty marketplace headers), leaving an empty
    // cascade. The never-silent `Plugin update: nothing to update` headline is
    // emitted by the ORCHESTRATOR (`notifyUpdateNoOpWithContext` ->
    // `emitUpdateNoOpCascade`), NOT the `notify()` renderer -- so this fixture
    // drives the orchestrator no-op seam via `emit`. Info severity, no
    // reload-hint.
    "all-up-to-date-noop": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "plural",
        marketplaces: [],
      },
      ...updateNoOpSeam([]),
    },

    // UGRM-01: the up-to-date `beta` row is suppressed. UGRM-02: two realized
    // `updated` rows (`helper` + `alpha`) -> `tally` count 2; the one `failed`
    // row composes ahead -> `1 failure, 2 updated`.
    "bare-multi-mp": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 2 },
        marketplaces: [
          {
            name: "local-mp",
            scope: "project",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "helper",
                from: "0.5.0",
                to: "1.0.0",
                dependencies: [],
              },
            ],
          },
          OFFICIAL_MIXED_BLOCK,
        ],
      },
    },

    // UGRM-02: two realized `updated` rows across the per-scope blocks -> `tally`
    // count 2 -> `Plugin update: 2 updated` (no suppression -- no up-to-date
    // rows here; only the verb/count grammar changes).
    "same-mp-both-scopes": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 2 },
        marketplaces: [
          {
            name: "official",
            scope: "project",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "alpha",
                from: "0.9.0",
                to: "1.0.0",
                dependencies: [],
              },
            ],
          },
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "beta",
                from: "0.5.0",
                to: "1.0.0",
                dependencies: [],
              },
            ],
          },
        ],
      },
    },

    // SNM-35: an update arrow with PI-7 hashes on BOTH sides renders the
    // git-style short SHAs `#2ea95f8 → v#1c3d9a0` (bare from, v-prefixed
    // to per composeVersionArrow's asymmetry; D-23-05).
    "hash-version-arrow": {
      pi: piWithBothLoaded(),
      // UGRM-02: one realized `updated` row -> `tally` count 1 -> `Plugin
      // update: 1 updated`.
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 1 },
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "hashed-plugin",
                from: "hash-2ea95f85703d",
                to: "hash-1c3d9a0bbef1",
                dependencies: [],
              },
            ],
          },
        ],
      },
    },

    // D-78-06 / PURL-06: a git-source update from `<12hex>OLD` to `<12hex>NEW`
    // renders the version arrow as `v#<7hex> → v#<7hex>` through the SAME
    // composeVersionArrow -> renderVersion -> formatShaVersionForDisplay path the
    // hash-version arrow uses (`a1b2c3d4e5f6` -> `v#a1b2c3d`,
    // `222233334445` -> `v#2222333`). Verify-only: no render code changes.
    "sha-version-arrow": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 1 },
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "git-plugin",
                from: "a1b2c3d4e5f6",
                to: "222233334445",
                dependencies: [],
              },
            ],
          },
        ],
      },
    },

    "update-optional-dependency-installed": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                name: "app",
                from: "1.0.0",
                to: "2.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
              {
                status: "installed",
                name: "helper@official",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        label: "Plugin update",
        cardinality: "plural",
      },
    },

    "update-optional-dependency-left-out": {
      pi: piWithBothLoaded(),
      message: {
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                name: "app",
                from: "1.0.0",
                to: "2.0.0",
                dependencies: [],
                cause: new Error(
                  "left out: helper@official, uninstalled or turned off earlier; install it by name to get it back",
                ),
                severity: "info",
                needsReload: true,
              },
            ],
          },
        ],
        label: "Plugin update",
        cardinality: "single",
      },
    },

    // UPR-02: a same-version move to a new commit names both short commits.
    "update-same-version-new-commit": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 1 },
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "git-plugin",
                from: "1.0.0",
                to: "1.0.0",
                componentNames: { from: "git-plugin", to: "tools" },
                commits: {
                  from: "a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0",
                  to: "2222333344445555666677778888999900001111",
                },
                dependencies: [],
              },
            ],
          },
        ],
      },
    },

    "update-component-names": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 2 },
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "acme-tools",
                from: "1.0.0",
                to: "1.0.0",
                componentNames: { from: "acme-tools", to: "tools" },
                dependencies: [],
              },
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "demo",
                from: "1.0.0",
                to: "2.0.0",
                componentNames: { from: "demo", to: "kit" },
                dependencies: [],
              },
            ],
          },
        ],
      },
    },

    // WARN-01 / WR-12 / D-99-03: a component the update's own ledger degraded
    // names its kind on the `(updated)` row and takes the info -> warning raise,
    // matching the install / enable / reinstall arms. Distinct from the
    // dropped-kind axis below, which renders `(partially-installed)`.
    "update-degraded-component": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "warning",
                needsReload: true,
                name: "alpha",
                from: "1.0.0",
                to: "1.0.1",
                dependencies: [],
                reasons: ["malformed skill"],
              },
            ],
          },
        ],
      },
    },

    // WLIF-06: the new version withdrew or renamed a workflow the old one
    // declared. The FOURTH independent axis on this partition, last in the
    // brace, and the second one that moves the severity channel -- for a
    // different reason than the malformed axis: this is a shortfall in what the
    // update achieved, not a component it wrote in degraded form.
    "update-stale-workflow-command": {
      pi: piWithAllLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "warning",
                needsReload: true,
                name: "alpha",
                from: "1.0.0",
                to: "1.0.1",
                dependencies: [],
                reasons: ["stale workflow command"],
              },
            ],
          },
        ],
      },
    },

    // SURF-05 / D-63-08 / WR-01: the update verb's orphan-rewake row. Same token
    // and same info severity as the install / enable / backfill rows -- the
    // config bug names itself in the brace and moves no severity channel.
    "update-orphan-rewake": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "alpha",
                from: "1.0.0",
                to: "1.0.1",
                dependencies: [],
                reasons: ["orphan rewake"],
              },
            ],
          },
        ],
      },
    },

    // CR-01 / WARN-01 / FSTAT-07: the dropped-kind and malformed-component axes
    // firing on one ledger run. The drop picks the row FORM
    // (`partially-installed`, post-update version, no arrow); the malformed
    // component adds its token to the same brace, in the install row's emit
    // order (malformed first). Both cascade surfaces compose this through the
    // one `updatedRowFromOutcome` seam, so neither can name one axis and
    // swallow the other.
    "update-degraded-and-dropped": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "partially-installed",
                severity: "warning",
                needsReload: true,
                name: "alpha",
                scope: "user",
                from: "1.0.0",
                version: "1.0.1",
                dependencies: [],
                reasons: ["malformed skill", "unsupported component"],
              },
            ],
          },
        ],
      },
    },

    // SEV-04 / D-69-02 / XSURF-03: a TARGETED `update <plugin>@<marketplace>`
    // that declines a partially-upgradable candidate (no `--partial`) is actionable
    // -> warning. The decline flips to the `partially-upgradable` token (consistent
    // with how `list` describes the same plugin) carrying the list-consistent
    // degrade reason + the update-worded `--partial` trailer (partialHint). Single
    // cardinality, so no trailing tally; the cascade carries the `needs
    // attention` summary line.
    "decline-partially-upgradable-targeted": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "partially-upgradable",
                severity: "warning",
                needsReload: false,
                partialHint: true,
                name: "hello",
                version: "1.0.0",
                reasons: ["lsp"],
              },
            ],
          },
        ],
      },
    },

    // SEV-04 / D-69-02 / XSURF-03: a BULK `update @<marketplace>` that skips the
    // same partially-upgradable candidate the user did NOT target is benign -> info.
    // Same `partially-upgradable` token + `--partial` trailer as the targeted form; no
    // summary line; the plural tally counts the info skip among its successes.
    // UGRM-01/UGRM-02: a bulk update whose only non-`updated` row is a benign
    // info `(partially-upgradable)` decline (partition `skipped`, 0 updated, 0
    // failures/warnings) is a zero-realized-transition cascade. The Phase-73
    // `(partially-upgradable) {lsp}` body row + `--partial` trailer still render, but
    // the headline is the never-silent `Plugin update: nothing to update`
    // constant -- emitted by the ORCHESTRATOR (`notifyUpdateNoOpWithContext`),
    // NOT by the tally (a `tally {count: 0}` override resolves no success
    // category, dropping the line = the byte-drift defect). So this fixture drives
    // the orchestrator no-op seam via `emit`, keeping the Phase-73 row as the
    // body. Info severity, no reload-hint.
    "skip-partially-upgradable-bulk": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "plural",
        marketplaces: SKIP_PARTIALLY_UPGRADABLE_ROWS,
      },
      ...updateNoOpSeam(SKIP_PARTIALLY_UPGRADABLE_ROWS),
    },

    // WR-04 / D-98-04: a targeted `update` against a DISABLED record that is
    // ALREADY degraded and whose candidate re-resolves `partially-available`.
    // The record-derived gate admits it with no flag typed and the D-UPD
    // short-circuit refreshes the record's metadata while staging nothing.
    // WR-02: the row names why nothing was materialized rather than claiming
    // `up-to-date` in the very call that moved the pin -- both tokens are
    // inherited closed-set members, and `already disabled` is idempotent, so the
    // row keeps its info severity. No trailer.
    "disabled-record-refresh": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "project",
            plugins: [
              {
                status: "skipped",
                severity: "info",
                needsReload: false,
                name: "hello",
                reasons: ["already disabled"],
              },
            ],
          },
        ],
      },
    },

    // UPDT-02 / D-10-09 / D-10-11: the update-preflight constraint gate held
    // this plugin to versions its installed dependents jointly admit --
    // disjoint declared ranges, so nothing satisfies both. The cause line
    // names both declarers in key order and marks the disabled one.
    "update-held-by-dependents": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "warning",
                needsReload: false,
                name: "shared-lib",
                version: "1.0.0",
                reasons: ["dependents constrain"],
                cause: new Error(
                  'the declared ranges admit no version in common (^1.0.0, ^2.0.0) -- required by "alpha@mp", "beta@mp" (currently disabled)',
                ),
              },
            ],
          },
        ],
      },
    },

    // UPDT-01 / UPDT-02 / D-10-01 stage two: the fetched version (a no-tag
    // repository's resolved candidate) landed outside the combined range.
    // The cause line names ONLY the rejecting dependent -- a second,
    // satisfied dependent is absent from the line, which is the point of
    // this state: naming a dependent whose range the fetched version DOES
    // satisfy would send the user to the wrong plugin.
    "update-held-out-of-range": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "warning",
                needsReload: false,
                name: "shared-lib",
                version: "1.0.0",
                reasons: ["dependents constrain"],
                cause: new Error(
                  'version 2.0.0 falls outside what the combined range admits (<=1.5.0) -- required by "alpha@mp"',
                ),
              },
            ],
          },
        ],
      },
    },

    "update-renamed-plugin": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                name: "formatter",
                version: "1.0.0",
                severity: "warning",
                needsReload: false,
                reasons: ["not in manifest"],
                cause: new Error('Renamed to "code-formatter" in the "official" marketplace'),
              },
            ],
          },
        ],
      },
    },

    "update-held-by-engines": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "tools",
            scope: "project",
            plugins: [
              {
                status: "skipped",
                severity: "warning",
                needsReload: false,
                name: "tool",
                version: "1.0.0",
                reasons: ["engines mismatch"],
                cause: engineRangeError("tool", "2.0.0", { range: ">=2.1.400", needsNewer: true }),
              },
            ],
          },
        ],
      },
    },

    "update-with-engines-note": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "tools",
            scope: "project",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "tool",
                from: "1.0.0",
                to: "2.0.0",
                dependencies: [],

                cause: new Error(
                  localFolderEngineNote("tool", "2.0.0", { range: ">=2.1.400", needsNewer: true }),
                ),
              },
            ],
          },
        ],
      },
    },

    "update-with-earlier-release": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "tools",
            scope: "project",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "lib",
                from: "1.0.0",
                to: "1.1.0-0123456789ab",
                dependencies: [],
                cause: new Error(
                  'constrained to the combined range (^1.1.0) -- required by "app@tools"',
                  {
                    cause: new Error(
                      earlierReleaseNote("1.1.0", {
                        version: "1.2.0",
                        misfit: { range: ">=2.1.400", needsNewer: true },
                      }),
                    ),
                  },
                ),
              },
            ],
          },
        ],
      },
    },

    // D-CPL5-08: the plugin stays installed, and the cause names the field and the rule.
    "update-refused-marketplace-entry": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "warning",
                needsReload: false,
                name: "shared-lib",
                version: "1.0.0",
                reasons: ["no longer installable"],
                cause: new Error("malformed marketplace entry: strict: must be boolean"),
              },
            ],
          },
        ],
      },
    },

    // D-CPL5-08: the plugin stays installed at the version of its record.
    "update-unparseable-plugin-json": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "warning",
                needsReload: false,
                name: "shared-lib",
                version: "1.0.0",
                reasons: ["unparseable"],
                cause: new Error("plugin.json is not valid JSON"),
              },
            ],
          },
        ],
      },
    },

    // D-10-14 / D-10-15: a constrained path source with no satisfying
    // marketplace tag fell back to the marketplace's current copy, and it
    // landed in range. Reuses the install cascade's existing `{dependency
    // current copy}` token -- the same fact, the same phrase.
    "update-current-copy": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "updated",
                severity: "info",
                needsReload: true,
                name: "formatter",
                from: "1.0.0",
                to: "1.5.0",
                dependencies: [],
                reasons: ["dependency current copy"],
                cause: new Error(
                  'constrained to the combined range (^1.0.0) -- required by "alpha@mp"',
                ),
              },
            ],
          },
        ],
      },
    },

    "update-takes-hook-name": {
      pi: piWithBothLoaded(),
      expectedSeverity: "warning",
      message: {
        marketplaces: [
          {
            name: "acme",
            scope: "user",
            plugins: [
              {
                name: "acme-tools",
                severity: "warning",
                needsReload: true,
                dependencies: [],
                status: "updated",
                from: "1.0.0",
                to: "1.1.0",
                componentNames: { from: "acme-tools", to: "tools" },
                cause: new Error(
                  'the hooks of core@other [project] no longer run: "tools" is also the name of this plugin, and one plugin per name runs its hooks',
                ),
              },
            ],
          },
        ],
      },
    },

    // D-10-13: a `--partial` update a dependent's range admitted discloses the
    // range on its cause line, as the clean form above does.
    "update-partial-current-copy": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "partially-installed",
                severity: "info",
                needsReload: true,
                name: "formatter",
                from: "1.0.0",
                version: "1.5.0",
                dependencies: [],
                reasons: ["dependency current copy", "lsp"],
                cause: new Error(
                  'constrained to the combined range (^1.0.0) -- required by "alpha@mp"',
                ),
              },
            ],
          },
        ],
      },
    },

    // D-10-13: the plugin is already at the highest version its dependents
    // jointly admit. The row keeps its existing `{up-to-date}` brace and
    // discloses the range and its holders on the cause line -- no second
    // token and no catalog churn.
    "update-up-to-date-constrained": {
      pi: piWithBothLoaded(),
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            plugins: [
              {
                status: "skipped",
                severity: "info",
                needsReload: false,
                name: "shared-lib",
                reasons: ["up-to-date"],
                cause: new Error(
                  'already the highest version the combined range admits (<=1.5.0) -- required by "alpha@mp"',
                ),
              },
            ],
          },
        ],
      },
    },

    // SRC-01: a missing path source fails before any candidate, at the
    // installed version, with no cause line.
    "update-source-missing": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "hello",
                version: "1.0.0",
                reasons: ["source missing"],
              },
            ],
          },
        ],
      },
    },

    // SRC-01: install's host ladder names the refusal. Every row keeps its
    // cause line, the authentication row included, with the remedy of its
    // class and git's output (D-SG-31, D-79-03 as amended).
    "update-host-failure": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "plural",
        tally: { verb: "updated", count: 0 },
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "alpha",
                version: "1.0.0",
                reasons: ["network unreachable"],
                cause: connectionRefused("ls-remote", "https://git.example.com/acme/alpha.git"),
              },
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "beta",
                version: "1.0.0",
                reasons: ["authentication required"],
                cause: fixtureGitFailure(
                  { kind: "https-auth", detail: "no-credential" },
                  {
                    operation: "ls-remote",
                    exitCode: 128,
                    stderr:
                      "fatal: could not read Username for 'https://git.example.com': terminal prompts disabled",
                    url: "https://git.example.com/acme/beta.git",
                  },
                ),
              },
            ],
          },
        ],
      },
    },

    // SRC-01: a failure no ladder classifies keeps its cause and no reason.
    "update-unclassified-failure": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        label: "Plugin update",
        cardinality: "single",
        marketplaces: [
          {
            name: "official",
            scope: "user",
            plugins: [
              {
                status: "failed",
                severity: "error",
                needsReload: false,
                name: "hello",
                version: "1.0.0",
                reasons: [],
                cause: new Error("EACCES: permission denied, scandir 'plugins/hello'"),
              },
            ],
          },
        ],
      },
    },

    // ATTR-02 / SCOPE-01 / M10 / M11: marketplace not added in the requested
    // explicit scope (or present only in the other scope) -> standalone
    // `marketplace-not-added` variant carrying the requested-scope bracket,
    // form-independent across the `<plugin>@<mp>` / `@<mp>` forms. No raw
    // throw escapes the orchestrator.
    "missing-marketplace-not-added": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "marketplace-not-added",
        name: "ghost-mp",
        scope: "user",
      } satisfies NotificationMessage,
    },

    // ATTR-02: bare `update @<marketplace>` form absent in BOTH scopes ->
    // standalone `marketplace-not-added` variant with NO bracket (the
    // absent-from-both form; no requested scope to report).
    "missing-marketplace-not-added-absent-from-both": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      message: {
        kind: "marketplace-not-added",
        name: "ghost-mp",
      } satisfies NotificationMessage,
    },
  },
};
