import { buildReconcileAppliedCascade } from "../../../../extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts";
import { notifyScopeOutcomes } from "../../../../extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts";
import { RESET_APPLIED_CONTEXT } from "../../../../extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts";
import { presentReconcileApplied } from "../../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type {
  PerEntryOutcome,
  PluginInstalledOutcome,
} from "../../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import type { NotificationPresentation } from "../../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import type { NotificationRun } from "../../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { NotificationMessage } from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../../extensions/pi-claude-marketplace/shared/types.ts";
import type { FixtureMap } from "../fixture-types.ts";
import type { MockCtx } from "../mock-pi.ts";

/**
 * The reset report seam for one run's outcomes. `emit` calls
 * `notifyScopeOutcomes` with `RESET_APPLIED_CONTEXT`, the call reset's report
 * reaches through `reportApplyPasses` and `notifyScopePasses`; `message` is
 * the labelled cascade that call builds, and `present` presents it under
 * reset's own row policies (D-NBC-01).
 */
function resetSeam(outcomes: readonly PerEntryOutcome[]): {
  readonly message: NotificationMessage;
  readonly emit: (ctx: MockCtx, run: NotificationRun) => void;
  readonly present: (run: NotificationRun) => NotificationPresentation;
} {
  const message = {
    ...buildReconcileAppliedCascade(outcomes),
    label: RESET_APPLIED_CONTEXT.Messaging.label,
    cardinality: "plural" as const,
  };
  return {
    message,
    emit: (ctx, run): void => {
      notifyScopeOutcomes(ctx, run, outcomes, RESET_APPLIED_CONTEXT);
    },
    present: (run) => presentReconcileApplied(run, message, RESET_APPLIED_CONTEXT.rowPolicies),
  };
}

function marketplaceAdded(scope: Scope, marketplace: string): PerEntryOutcome {
  return { kind: "mp-added", scope, marketplace };
}

function marketplaceRemoved(scope: Scope, marketplace: string): PerEntryOutcome {
  return { kind: "mp-removed", scope, marketplace };
}

function pluginInstalled(
  scope: Scope,
  marketplace: string,
  plugin: string,
  version: string,
): PluginInstalledOutcome {
  return { kind: "plugin-installed", scope, marketplace, plugin, version, dependencies: [] };
}

/** RST-07: a plugin the rebuild recorded that no row names, which the install step brought in. */
function dependencyInstalled(
  scope: Scope,
  marketplace: string,
  plugin: string,
  version: string,
): PerEntryOutcome {
  return { ...pluginInstalled(scope, marketplace, plugin, version), dependencyInstalled: true };
}

/** RST-07: a plugin recorded before the sweep that the rebuild did not bring back. */
function pluginUninstalled(
  scope: Scope,
  marketplace: string,
  plugin: string,
  version: string,
): PerEntryOutcome {
  return { kind: "plugin-uninstalled", scope, marketplace, plugin, version };
}

/**
 * D-NBC-01 / RST-07: a reset over both scopes, in the order reset pushes its
 * rows: the user rebuild, then the project rebuild, then the project rows the
 * rebuild leaves out (the dependency it brought in, and the plugin and
 * marketplace the config no longer declares).
 */
const REBUILT_OUTCOMES: readonly PerEntryOutcome[] = [
  marketplaceAdded("user", "fixtures"),
  pluginInstalled("user", "fixtures", "alpha", "1.0.0"),
  marketplaceAdded("project", "tools"),
  pluginInstalled("project", "tools", "app", "1.0.0"),
  dependencyInstalled("project", "tools", "lib", "1.2.0"),
  pluginUninstalled("project", "extras", "helper", "1.0.0"),
  marketplaceRemoved("project", "extras"),
];

/**
 * D-NBC-02 / DATA-01: under `--keep-data`, reset stamps `dataKept` on every
 * plugin row of the run, as `reportedAccumulators` in reset.ts does.
 */
function withDataKept(outcomes: readonly PerEntryOutcome[]): PerEntryOutcome[] {
  return outcomes.map((outcome) =>
    outcome.kind.startsWith("plugin-") && "plugin" in outcome
      ? { ...outcome, dataKept: true }
      : outcome,
  );
}

/**
 * D-NBC-05 / RST-08: the one row of a project scope the sweep refused, named
 * by `state.json`. The cause holds the relative name the sweep's redaction
 * leaves.
 */
function stateJsonRefused(reason: "unreadable" | "lock held", cause: string): PerEntryOutcome {
  return {
    kind: "invalid-block",
    scope: "project",
    basename: "state.json",
    reason,
    cause: new Error(cause),
  };
}

/** Catalog fixtures for the `/claude:plugin reset` report (D-NBC-01, RST-07). */
export const PLUGIN_RESET_FIXTURES: FixtureMap = {
  "/claude:plugin reset": {
    "rebuilt-cascade": {
      pi: piWithBothLoaded(),
      ...resetSeam(REBUILT_OUTCOMES),
    },
    "data-kept": {
      pi: piWithBothLoaded(),
      ...resetSeam(withDataKept(REBUILT_OUTCOMES)),
    },
    "config-written": {
      pi: piWithBothLoaded(),
      ...resetSeam([
        { kind: "config-written", scope: "project", basename: "claude-plugins.json" },
        marketplaceAdded("project", "fixtures"),
        pluginInstalled("project", "fixtures", "demo", "1.0.0"),
      ]),
    },
    "plugin-renamed": {
      pi: piWithBothLoaded(),
      ...resetSeam([
        marketplaceAdded("project", "mp"),
        {
          kind: "plugin-uninstalled",
          scope: "project",
          marketplace: "mp",
          plugin: "deploy-kit",
          version: "1.0.0",
          reasons: ["renamed"],
          cause: new Error('renamed to "deploy-tools" in the marketplace "mp"'),
        },
        pluginInstalled("project", "mp", "deploy-tools", "1.1.0"),
      ]),
    },
    "refused-unreadable-state": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      ...resetSeam([
        stateJsonRefused(
          "unreadable",
          "state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data",
        ),
      ]),
    },
    "refused-lock-held": {
      pi: piWithBothLoaded(),
      expectedSeverity: "error",
      ...resetSeam([
        stateJsonRefused(
          "lock held",
          "Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes.",
        ),
        marketplaceAdded("user", "fixtures"),
        pluginInstalled("user", "fixtures", "alpha", "1.0.0"),
      ]),
    },
    "nothing-to-change": {
      pi: piWithBothLoaded(),
      message: { kind: "reconcile-pending-empty", command: "reset" },
    },
  },
};
