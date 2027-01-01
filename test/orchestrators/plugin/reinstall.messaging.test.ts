import assert from "node:assert/strict";
import test from "node:test";

import { mock, verify, when } from "strong-mock";

import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  REINSTALL_CONTEXT,
  narrowReasons,
  renderReinstallPartitionAndNotify,
  reinstalledRowFromOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts";
import { MarketplaceInLocalLayerOnlyError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { type Severity } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import {
  runWithAllLoaded,
  runWithNothingLoaded,
  runWithSoftDeps,
} from "../../shared/notification-run-seeds.ts";

import type {
  ReinstallFailedOutcome,
  ReinstallPluginOutcome,
  ReinstallReinstalledOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";

// reinstall's row union is module-private; the public carrier of its
// `reinstalled` arm is the row composer's own return type.
void ({
  status: "reinstalled",
  name: "alpha",
  dependencies: [],
  severity: "info",
  needsReload: true,
} satisfies ReturnType<typeof reinstalledRowFromOutcome>);
void ({
  status: "reinstalled",
  name: "alpha",
  severity: "info",
  needsReload: true,
  // @ts-expect-error reinstalled messages require a dependency inventory
} satisfies ReturnType<typeof reinstalledRowFromOutcome>);
void ({
  partition: "skipped",
  name: "alpha",
  marketplace: "official",
  scope: "project",
  notes: [],
  // @ts-expect-error only failed outcomes can carry the manual-recovery class
  failureClass: "manual-recovery",
} satisfies ReinstallPluginOutcome);

interface ExpectedNotification {
  readonly message: string;
  readonly severity?: Severity;
}

interface NotifyHarness {
  readonly ctx: ExtensionContext;
  readonly run: NotificationRun;
  readonly ui: ExtensionContext["ui"];
}

function createNotifyHarness(expected: ExpectedNotification): NotifyHarness {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  const ui = mock<ExtensionContext["ui"]>({ exactParams: true, name: "extension UI" });
  when(() => ctx.mode)
    .thenReturn("tui")
    .once();
  when(() => ctx.ui)
    .thenReturn(ui)
    .once();
  if (expected.severity === undefined) {
    when(() => {
      ui.notify(expected.message);
    }).thenReturn(undefined);
  } else {
    when(() => {
      ui.notify(expected.message, expected.severity);
    }).thenReturn(undefined);
  }

  return { ctx, run: runWithNothingLoaded(), ui };
}

test("reinstalledRowFromOutcome omits empty version, matching scope, reasons, and dependencies", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "",
    fromVersion: "",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    degradedKinds: [],
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    severity: "info",
    needsReload: true,
  });
});

test("reinstalledRowFromOutcome orders agent dependency and degraded reasons with a row scope", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: ["reviewer"],
    stagedMcpServerNames: [],
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
    degradedKinds: ["command", "skill", "command"],
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, "user", runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: ["agents"],
    version: "2.0.0",
    scope: "user",
    reasons: ["malformed skill", "malformed command"],
    severity: "warning",
    needsReload: true,
  });
});

test("reinstalledRowFromOutcome projects an MCP-only dependency", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "mcp-only",
    marketplace: "official",
    scope: "user",
    version: "1.0.0",
    fromVersion: "1.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: ["docs"],
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithAllLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "mcp-only",
    dependencies: [{ kind: "mcp", runEvery: "adapter" }],
    version: "1.0.0",
    severity: "info",
    needsReload: true,
  });
});

test("reinstalledRowFromOutcome preserves agents before MCP when both dependencies apply", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "both",
    marketplace: "official",
    scope: "user",
    version: "1.0.0",
    fromVersion: "1.0.0",
    stagedAgentNames: ["reviewer"],
    stagedMcpServerNames: ["docs"],
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithAllLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "both",
    dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
    version: "1.0.0",
    severity: "info",
    needsReload: true,
  });
});

test("WDEP-02: reinstalledRowFromOutcome places the workflows dependency LAST", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "all-three",
    marketplace: "official",
    scope: "user",
    version: "1.0.0",
    fromVersion: "1.0.0",
    stagedAgentNames: ["reviewer"],
    stagedMcpServerNames: ["docs"],
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: true,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithAllLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "all-three",
    dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }, "workflows"],
    version: "1.0.0",
    severity: "info",
    needsReload: true,
  });
});

for (const { companion, declares, dependency, loaded } of [
  {
    companion: "pi-subagents",
    declares: { declaresAgents: true, declaresMcp: false, declaresWorkflows: false },
    dependency: "agents",
    loaded: {
      piSubagentsLoaded: false,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
  },
  {
    companion: "pi-mcp-adapter",
    declares: {
      declaresAgents: false,
      declaresMcp: { kind: "mcp", runEvery: "adapter" },
      declaresWorkflows: false,
    },
    dependency: { kind: "mcp", runEvery: "adapter" },
    loaded: {
      piSubagentsLoaded: true,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
  },
  {
    companion: "the workflow engine",
    declares: { declaresAgents: false, declaresMcp: false, declaresWorkflows: true },
    dependency: "workflows",
    loaded: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: false,
    },
  },
] as const) {
  test(`SEV-01: a reinstall whose declared ${companion} is unloaded raises the row to warning`, () => {
    // arrange
    const outcome: ReinstallReinstalledOutcome = {
      partition: "reinstalled",
      resourcesChanged: true,
      name: "alpha",
      marketplace: "official",
      scope: "user",
      version: "1.0.0",
      fromVersion: "1.0.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      ...declares,
    };

    // act
    const row = reinstalledRowFromOutcome(outcome, undefined, runWithSoftDeps(loaded).softDeps);

    // assert
    assert.deepStrictEqual(row, {
      status: "reinstalled",
      name: "alpha",
      dependencies: [dependency],
      version: "1.0.0",
      severity: "warning",
      needsReload: true,
    });
  });
}

test("WDEP-02: a reinstall declaring no workflow carries no host-engine dependency", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "none",
    marketplace: "official",
    scope: "user",
    version: "1.0.0",
    fromVersion: "1.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row.dependencies, []);
});

test("UPR-03: a reinstall that moved its version composes the arrow from the replaced version", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "1.1.0",
    fromVersion: "1.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "1.1.0",
    from: "1.0.0",
    severity: "info",
    needsReload: true,
  });
});

test("REI-01: a reinstall at the recorded revision composes the single version", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    componentNames: { from: "alpha", to: "tools" },
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "1.0.0",
    fromVersion: "1.0.0",
    fromCommit: "1111111111111111111111111111111111111111",
    toCommit: "1111111111111111111111111111111111111111",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    componentNames: { from: "alpha", to: "tools" },
    name: "alpha",
    dependencies: [],
    version: "1.0.0",
    severity: "info",
    needsReload: true,
  });
});

test("UPR-02: a reinstall onto a new commit at the same version names both commits", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "1.0.0",
    fromVersion: "1.0.0",
    fromCommit: "1111111111111111111111111111111111111111",
    toCommit: "2222222222222222222222222222222222222222",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "1.0.0",
    from: "1.0.0",
    commits: {
      from: "1111111111111111111111111111111111111111",
      to: "2222222222222222222222222222222222222222",
    },
    severity: "info",
    needsReload: true,
  });
});

test("UPR-03: renderReinstallPartitionAndNotify draws the arrow for a reinstall that moved its version", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "● official [project]",
      "  ● alpha v1.0.0 → v1.1.0 (reinstalled)",
      "",
      "/reload to pick up changes",
    ].join("\n"),
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "reinstalled",
      resourcesChanged: true,
      name: "alpha",
      marketplace: "official",
      scope: "project",
      version: "1.1.0",
      fromVersion: "1.0.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

/**
 * Outcome-to-row projection is command-private: the public operation that
 * carries it is `renderReinstallPartitionAndNotify`, so each projection case
 * below states the exact notification bytes and severity that projection
 * produces. The row scope is not a case axis here -- the operation groups
 * outcomes by `(scope, marketplace)`, so a row's scope always matches its
 * marketplace block and the bracket is always suppressed.
 */
test("renderReinstallPartitionAndNotify projects a clean reinstalled row with a reload trailer", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "● official [project]",
      "  ● alpha v1.0.0 (reinstalled)",
      "",
      "/reload to pick up changes",
    ].join("\n"),
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "reinstalled",
      resourcesChanged: true,
      name: "alpha",
      marketplace: "official",
      scope: "project",
      version: "1.0.0",
      fromVersion: "1.0.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("SEV-01: the reinstall cascade reports an unloaded declared companion as needing attention", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation needs attention.",
      "",
      "● official [user]",
      "  ● alpha v1.0.0 (reinstalled) {requires pi-subagents, requires pi-mcp-adapter}",
      "",
      "Plugin reinstall: 1 warning",
      "",
      "/reload to pick up changes",
    ].join("\n"),
    severity: "warning",
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "reinstalled",
      resourcesChanged: true,
      name: "alpha",
      marketplace: "official",
      scope: "user",
      version: "1.0.0",
      fromVersion: "1.0.0",
      stagedAgentNames: ["reviewer"],
      stagedMcpServerNames: ["docs"],
      declaresAgents: true,
      declaresMcp: { kind: "mcp", runEvery: "adapter" },
      declaresWorkflows: false,
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "plural");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify preserves ordered idempotent skip reasons", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "● official [project]",
      "  ⊘ alpha (skipped) {up-to-date, already installed, already disabled}",
    ].join("\n"),
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "skipped",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: ["up-to-date", "already installed", "already disabled"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify gives an opaque skipped note warning severity", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation needs attention.",
      "",
      "● official [project]",
      "  ⊘ alpha (skipped) {unreadable}",
    ].join("\n"),
    severity: "warning",
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "skipped",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: ["opaque"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify gives an empty skipped reason set warning severity", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation needs attention.",
      "",
      "● official [project]",
      "  ⊘ alpha (skipped)",
    ].join("\n"),
    severity: "warning",
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "skipped",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: [],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify gives manual recovery precedence over typed reasons", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation needs attention.",
      "",
      "● official [user]",
      "  ⊘ alpha (manual recovery) {rollback partial}",
    ].join("\n"),
    severity: "warning",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "alpha",
      marketplace: "official",
      scope: "user",
      notes: ["EACCES: permission denied"],
      failureClass: "manual-recovery",
      reasons: ["permission denied"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify preserves typed failed reasons over the note fallback", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● official [project]",
      "  ⊘ alpha (failed) {permission denied, source missing}",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: ["opaque"],
      reasons: ["permission denied", "source missing"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify replaces an empty typed failed reason set with unreadable", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● official [project]",
      "  ⊘ alpha (failed) {unreadable}",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: ["rollback failed"],
      reasons: [],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("SRC-01: an empty typed failed reason set with a cause renders no reason token and the cause line", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● official [project]",
      "  ⊘ alpha v1.0.0 (failed)",
      "    cause: mirror gone",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      fromVersion: "1.0.0",
      notes: ["mirror gone"],
      reasons: [],
      cause: new Error("mirror gone"),
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify narrows a rollback note for an ordinary failure", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● official [project]",
      "  ⊘ alpha (failed) {rollback partial}",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: ["rollback failed at commands"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("FIX-03: a failed reinstall that carries a cause renders its cause line", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● mp [project]",
      "  ⊘ hello (failed) {marketplace in local layer only}",
      "    cause: The marketplace mp is declared only in the local config (claude-plugins.local.json). Run the command again with --local.",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "hello",
      marketplace: "mp",
      scope: "project",
      notes: ["refused"],
      reasons: ["marketplace in local layer only"],
      cause: new MarketplaceInLocalLayerOnlyError("mp"),
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

for (const { move, subject } of [
  { move: { fromVersion: "1.0.0", toVersion: "1.1.0" }, subject: "hello v1.0.0 → v1.1.0" },
  {
    move: {
      fromVersion: "1.0.0",
      toVersion: "1.0.0",
      fromCommit: "1111111111111111111111111111111111111111",
      toCommit: "2222222222222222222222222222222222222222",
    },
    subject: "hello v1.0.0 (1111111) → v1.0.0 (2222222)",
  },
  { move: { fromVersion: "1.0.0", toVersion: "1.0.0" }, subject: "hello v1.0.0" },
  { move: { fromVersion: "1.0.0" }, subject: "hello v1.0.0" },
] as const) {
  test(`UPR-03: a failed reinstall that knew its move renders ${subject}`, () => {
    // arrange
    const harness = createNotifyHarness({
      message: [
        "A plugin operation has failed.",
        "",
        "● mp [project]",
        `  ⊘ ${subject} (failed) {lock held}`,
      ].join("\n"),
      severity: "error",
    });
    const outcomes: readonly ReinstallFailedOutcome[] = [
      {
        partition: "failed",
        name: "hello",
        marketplace: "mp",
        scope: "project",
        ...move,
        notes: ["refused"],
        reasons: ["lock held"],
      },
    ];

    // act
    renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

    // assert
    verify(harness.ctx);
    verify(harness.ui);
  });
}

for (const [reason, note] of [
  ["dependents constrain", "no version satisfies ^1.0.0 (app@mp)"],
  ["not in manifest", 'Renamed to "new" in the "mp" marketplace'],
] as const) {
  test(`a ${reason} skip names the cause when it has notes`, () => {
    // arrange
    const harness = createNotifyHarness({
      message: [
        "A plugin operation needs attention.",
        "",
        "● mp [project]",
        `  ⊘ hello (skipped) {${reason}}`,
        `    cause: ${note}`,
      ].join("\n"),
      severity: "warning",
    });
    const outcomes: readonly ReinstallPluginOutcome[] = [
      {
        partition: "skipped",
        name: "hello",
        marketplace: "mp",
        scope: "project",
        ...(reason === "not in manifest"
          ? { catalogNote: note, notes: [reason] }
          : { notes: [note] }),
        reasons: [reason],
      },
    ];

    // act
    renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

    // assert
    verify(harness.ctx);
    verify(harness.ui);
  });

  test(`a ${reason} skip with no notes renders no cause line`, () => {
    // arrange
    const harness = createNotifyHarness({
      message: [
        "A plugin operation needs attention.",
        "",
        "● mp [project]",
        `  ⊘ hello (skipped) {${reason}}`,
      ].join("\n"),
      severity: "warning",
    });
    const outcomes: readonly ReinstallPluginOutcome[] = [
      {
        partition: "skipped",
        name: "hello",
        marketplace: "mp",
        scope: "project",
        notes: [],
        reasons: [reason],
      },
    ];

    // act
    renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

    // assert
    verify(harness.ctx);
    verify(harness.ui);
  });
}

test("D-18-10: a commit failure renders the aggregate cause and one child per failed bridge", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● mp [project]",
      "  ⊘ hello (failed) {rollback partial}",
      "    cause: replace failed",
      "    [skills] (rollback failed)",
      "      cause: skills refused",
      "    [workflows] (rollback failed)",
      "      cause: workflows refused",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallFailedOutcome[] = [
    {
      partition: "failed",
      name: "hello",
      marketplace: "mp",
      scope: "project",
      notes: ["replace failed"],
      reasons: ["rollback partial"],
      cause: new Error("replace failed"),
      rollbackPartial: [
        { phase: "skills", cause: new Error("skills refused") },
        { phase: "workflows", cause: new Error("workflows refused") },
      ],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("narrowReasons returns independent empty results for absent and empty notes", () => {
  // arrange
  const noNotes = undefined;
  const emptyNotes: readonly string[] = [];

  // act
  const absent = narrowReasons(noNotes);
  const empty = narrowReasons(emptyNotes);

  // assert
  assert.deepStrictEqual(absent, []);
  assert.deepStrictEqual(empty, []);
  assert.notStrictEqual(absent, empty);
});

test("narrowReasons preserves every exact known note in input order", () => {
  // arrange
  const notes = [
    "not installed",
    "not in manifest",
    "up-to-date",
    "already installed",
    "already disabled",
  ] as const;

  // act
  const reasons = narrowReasons(notes);

  // assert
  assert.deepStrictEqual(reasons, [
    "not installed",
    "not in manifest",
    "up-to-date",
    "already installed",
    "already disabled",
  ]);
  assert.equal(Object.isFrozen(reasons), true);
});

test("narrowReasons applies cached-manifest, generic not-found, rollback, and unknown fallbacks", () => {
  // arrange
  const notes = [
    "alpha not found in cached manifest",
    "beta not found on disk",
    "rollback failed",
    "opaque",
  ] as const;

  // act
  const reasons = narrowReasons(notes);

  // assert
  assert.deepStrictEqual(reasons, [
    "not in manifest",
    "not found",
    "rollback partial",
    "unreadable",
  ]);
  assert.equal(Object.isFrozen(reasons), true);
});

test("narrowReasons preserves duplicates and returns frozen independent arrays", () => {
  // arrange
  const notes = ["not installed", "opaque", "not installed"] as const;

  // act
  const first = narrowReasons(notes);
  const second = narrowReasons(notes);

  // assert
  assert.deepStrictEqual(first, ["not installed", "unreadable", "not installed"]);
  assert.deepStrictEqual(second, ["not installed", "unreadable", "not installed"]);
  assert.notStrictEqual(first, second);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(second), true);
});

test("renderReinstallPartitionAndNotify emits the empty single-cardinality cascade", () => {
  // arrange
  const harness = createNotifyHarness({ message: "(no marketplaces)" });
  const outcomes: readonly ReinstallPluginOutcome[] = [];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("renderReinstallPartitionAndNotify sorts case-insensitive names and scopes while preserving block row order", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● acme [project]",
      "  ● p-first v2.0.0 (reinstalled) {requires pi-subagents, requires pi-mcp-adapter}",
      "  ⊘ p-second (skipped) {already installed}",
      "",
      "● Acme [user]",
      "  ⊘ u-first (skipped) {up-to-date}",
      "  ⊘ u-second (manual recovery) {rollback partial}",
      "",
      "● Beta [user]",
      "  ⊘ beta-failed (failed) {source missing}",
      "",
      "Plugin reinstall: 1 failure, 2 warnings, 2 successes",
      "",
      "/reload to pick up changes",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "skipped",
      name: "u-first",
      marketplace: "Acme",
      scope: "user",
      notes: ["up-to-date"],
    },
    {
      partition: "failed",
      name: "beta-failed",
      marketplace: "Beta",
      scope: "user",
      notes: ["missing"],
      reasons: ["source missing"],
    },
    {
      partition: "reinstalled",
      resourcesChanged: true,
      name: "p-first",
      marketplace: "acme",
      scope: "project",
      version: "2.0.0",
      fromVersion: "2.0.0",
      stagedAgentNames: ["reviewer"],
      stagedMcpServerNames: ["docs"],
      declaresAgents: true,
      declaresMcp: { kind: "mcp", runEvery: "adapter" },
      declaresWorkflows: false,
    },
    {
      partition: "failed",
      name: "u-second",
      marketplace: "Acme",
      scope: "user",
      notes: ["rollback failed"],
      failureClass: "manual-recovery",
    },
    {
      partition: "skipped",
      name: "p-second",
      marketplace: "acme",
      scope: "project",
      notes: ["already installed"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "plural");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("UPR-04: renderReinstallPartitionAndNotify renders a single missing target as failed with no tally or reload", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● official [project]",
      "  ⊘ alpha (failed) {not installed}",
    ].join("\n"),
    severity: "error",
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "failed",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: ["not installed"],
      reasons: ["not installed"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single");

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("WLIF-06: a retired workflow command takes the tail token and raises the row", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    degradedKinds: ["skill"],
    staleWorkflowCommand: true,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  // The malformed kinds come first and the stale-command token last, the same
  // order the enable and update rows use.
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    reasons: ["malformed skill", "stale workflow command"],
    severity: "warning",
    needsReload: true,
  });
});

test("D-RG17-17: the kept data stands between the component reasons and the stale-command token", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    degradedKinds: ["skill"],
    partialDegrade: { kinds: ["hooks"], newlyDegraded: false },
    staleWorkflowCommand: true,
    dataKept: true,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row.reasons, [
    "malformed skill",
    "unsupported hooks",
    "data kept",
    "stale workflow command",
  ]);
});

test("D-RG17-17: the kept data alone leaves the row at info", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    dataKept: true,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    reasons: ["data kept"],
    severity: "info",
    needsReload: true,
  });
});

test("WLIF-06: the token raises a row that has no other reason of its own", () => {
  // arrange
  // Nothing is degraded, so the raise can only come from this axis.
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    staleWorkflowCommand: true,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    reasons: ["stale workflow command"],
    severity: "warning",
    needsReload: true,
  });
});

test("WLIF-06: a reinstall that retired nothing renders no reasons key", () => {
  // arrange
  // The axis is absent. The `reasons` key must be ABSENT rather than
  // present-and-empty, which keeps the row bytes unchanged.
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    severity: "info",
    needsReload: true,
  });
  assert.equal(Object.hasOwn(row, "reasons"), false, "no present-and-empty reasons key");
});

test("D-18-06: a reinstall names its malformed kinds before the kinds it left out", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    degradedKinds: ["skill"],
    partialDegrade: { kinds: ["hooks"], newlyDegraded: false },
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    reasons: ["malformed skill", "unsupported hooks"],
    severity: "warning",
    needsReload: true,
  });
});

test("D-18-06: an already partial record's reinstall names the left-out kind at info", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    partialDegrade: { kinds: ["lspServers"], newlyDegraded: false },
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    reasons: ["lsp"],
    severity: "info",
    needsReload: true,
  });
});

test("D-18-06: a reinstall that newly left a kind out raises a row that has no other reason", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "2.0.0",
    fromVersion: "2.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    partialDegrade: { kinds: ["lspServers"], newlyDegraded: true },
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    reasons: ["lsp"],
    severity: "warning",
    needsReload: true,
  });
});

test("D-10-15 / D-18-07: a reinstall that landed the marketplace's current copy names it first at info, with its range on the cause line", () => {
  // arrange
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "alpha",
    marketplace: "official",
    scope: "project",
    version: "1.1.0",
    fromVersion: "1.1.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    constraint: {
      disclosure: 'constrained to the combined range (^1.0.0) -- required by "app@official"',
      fellBackToCurrentCopy: true,
    },
    partialDegrade: { kinds: ["lspServers"], newlyDegraded: false },
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "alpha",
    dependencies: [],
    version: "1.1.0",
    reasons: ["dependency current copy", "lsp"],
    cause: new Error('constrained to the combined range (^1.0.0) -- required by "app@official"'),
    severity: "info",
    needsReload: true,
  });
});

test("D-10-13: a reinstall a dependent's range admitted names the range on its cause line", () => {
  // arrange
  const disclosure = 'constrained to the combined range (^1.0.0) -- required by "app@tools"';
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "lib",
    marketplace: "tools",
    scope: "project",
    version: "1.0.0",
    fromVersion: "1.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    constraint: { disclosure, fellBackToCurrentCopy: false },
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.deepStrictEqual(row, {
    status: "reinstalled",
    name: "lib",
    dependencies: [],
    version: "1.0.0",
    cause: new Error(disclosure),
    severity: "info",
    needsReload: true,
  });
});

test("A saved data warning keeps the constraint that chose the new version", () => {
  // arrange
  const disclosure = 'constrained to ^1.0.0 -- required by "app@tools"';
  const outcome: ReinstallReinstalledOutcome = {
    partition: "reinstalled",
    resourcesChanged: true,
    name: "lib",
    marketplace: "tools",
    scope: "project",
    version: "1.1.0",
    fromVersion: "1.0.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    dataCleanupFailed: true,
    constraint: { disclosure, fellBackToCurrentCopy: false },
  };

  // act
  const row = reinstalledRowFromOutcome(outcome, undefined, runWithNothingLoaded().softDeps);

  // assert
  assert.equal(row.status, "reinstalled");
  assert.equal(row.severity, "warning");
  assert.equal(row.needsReload, true);
  assert.deepStrictEqual(
    row.cause,
    new Error("Saved data may remain", { cause: new Error(disclosure) }),
  );
});

test("REINSTALL_CONTEXT declares complete row policies", () => {
  // arrange
  const expectedPolicies = {
    reinstalled: { markers: true, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
    "manual recovery": { markers: false, contentReasons: true },
  };

  // act
  const policies = REINSTALL_CONTEXT.rowPolicies;

  // assert
  assert.deepStrictEqual(policies, expectedPolicies);
});

test("D-SG-22: each reinstall row names its own subject's clone, a skipped and a manual-recovery row too", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation has failed.",
      "",
      "● official [project]",
      "  ● alpha v1.0.0 (reinstalled)",
      "    Cloning via SSH: git@github.com:acme/alpha.git",
      "  ⊘ beta (failed) {network error}",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/beta.git",
      "    HTTPS clone failed, retrying with SSH: git@github.com:acme/beta.git",
      "  ⊘ gamma (skipped) {up-to-date}",
      "    Cloning via HTTPS: https://github.com/acme/gamma.git",
      "  ⊘ delta (manual recovery) {rollback partial}",
      "    Cloning via HTTPS: https://github.com/acme/delta.git",
      "",
      "Plugin reinstall: 1 failure, 1 warning, 2 successes",
      "",
      "/reload to pick up changes",
    ].join("\n"),
    severity: "error",
  });
  const notes = createGitHubCloneNotes();
  notes.record("alpha@official", { note: "via-ssh", url: "git@github.com:acme/alpha.git" });
  notes.record("beta@official", {
    note: "ssh-not-configured",
    url: "https://github.com/acme/beta.git",
    retries: ["git@github.com:acme/beta.git"],
  });
  for (const name of ["gamma", "delta"]) {
    notes.record(`${name}@official`, {
      note: "via-https",
      url: `https://github.com/acme/${name}.git`,
    });
  }

  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "reinstalled",
      resourcesChanged: true,
      name: "alpha",
      marketplace: "official",
      scope: "project",
      version: "1.0.0",
      fromVersion: "1.0.0",
      stagedAgentNames: [],
      stagedMcpServerNames: [],
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
    },
    {
      partition: "failed",
      name: "beta",
      marketplace: "official",
      scope: "project",
      notes: [],
      reasons: ["network error"],
    },
    {
      partition: "skipped",
      name: "gamma",
      marketplace: "official",
      scope: "project",
      notes: ["up-to-date"],
    },
    {
      partition: "failed",
      name: "delta",
      marketplace: "official",
      scope: "project",
      notes: [],
      failureClass: "manual-recovery",
      reasons: [],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "plural", () => notes);

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("D-SG-22: a held skipped row names its clone above the holders' cause line", () => {
  // arrange
  const holders =
    'version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "app@official"';
  const harness = createNotifyHarness({
    message: [
      "A plugin operation needs attention.",
      "",
      "● official [project]",
      "  ⊘ alpha (skipped) {dependents constrain}",
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/alpha.git",
      `    cause: ${holders}`,
    ].join("\n"),
    severity: "warning",
  });
  const notes = createGitHubCloneNotes();
  notes.record("alpha@official", {
    note: "ssh-not-configured",
    url: "https://github.com/acme/alpha.git",
  });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "skipped",
      name: "alpha",
      marketplace: "official",
      scope: "project",
      notes: [holders],
      reasons: ["dependents constrain"],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "single", () => notes);

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});

test("D-SG-22: a skipped or manual-recovery row whose subject cloned nothing names no clone", () => {
  // arrange
  const harness = createNotifyHarness({
    message: [
      "A plugin operation needs attention.",
      "",
      "● official [project]",
      "  ⊘ gamma (skipped) {up-to-date}",
      "  ⊘ delta (manual recovery) {rollback partial}",
      "",
      "Plugin reinstall: 1 warning, 1 success",
    ].join("\n"),
    severity: "warning",
  });
  const notes = createGitHubCloneNotes();
  notes.record("alpha@official", { note: "via-ssh", url: "git@github.com:acme/alpha.git" });
  const outcomes: readonly ReinstallPluginOutcome[] = [
    {
      partition: "skipped",
      name: "gamma",
      marketplace: "official",
      scope: "project",
      notes: ["up-to-date"],
    },
    {
      partition: "failed",
      name: "delta",
      marketplace: "official",
      scope: "project",
      notes: [],
      failureClass: "manual-recovery",
      reasons: [],
    },
  ];

  // act
  renderReinstallPartitionAndNotify(harness.ctx, harness.run, outcomes, "plural", () => notes);

  // assert
  verify(harness.ctx);
  verify(harness.ui);
});
