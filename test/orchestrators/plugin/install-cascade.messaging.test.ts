import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import {
  CASCADE_CONTEXT,
  cascadeFailureCause,
  cascadeFailureReasons,
  composeCascadeFailureMessage,
  composeCascadeMemberRow,
  composeCascadeMemberRows,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts";
import {
  causeChainTrailer,
  DependencyCascadeError,
  DirectoryPinUnsatisfiedError,
  GitCommandError,
  InstallMarketplaceAddError,
  EngineRangeError,
  WorkflowFolderSharedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { notifyWithContext } from "../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import { runWithSoftDeps } from "../../shared/notification-run-seeds.ts";

import type {
  CascadeFailureSubject,
  CascadeInstalledRow,
  CascadeMsg,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts";
import type { InstallMsg } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts";
import type {
  NotificationContext,
  SoftDepStatus,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/**
 * test/orchestrators/plugin/install-cascade.messaging.test.ts -- the
 * dependency cascade's rendered-byte contract (RESV-01 / RESV-06).
 *
 * Every case drives the composed rows through `notifyWithContext` and the
 * cascade's own `CommandContext`, then compares the WHOLE emitted notification
 * rather than one row of it. That is deliberate: a filtered assertion would
 * conceal a second block, a missing member row, or a reload trailer that fired
 * when nothing landed. The expected strings here are the same bytes
 * `docs/output-catalog.md` records for the matching catalog state, which the
 * catalog contract independently drives through the dispatcher.
 */

const PROBE_BOTH_LOADED: SoftDepStatus = {
  workflowEngineLoaded: false,
  piSubagentsLoaded: true,
  mcpImplementation: "adapter",
};
const PROBE_NO_AGENTS: SoftDepStatus = {
  workflowEngineLoaded: false,
  piSubagentsLoaded: false,
  mcpImplementation: "adapter",
};

/** One captured emission: the composed body plus the severity argument. */
interface Emission {
  readonly message: string;
  readonly severity: "info" | "warning" | "error";
}

/**
 * Drive one cascade block through the real dispatch seam and capture what
 * reached the host. `info` is reported as the word rather than as the absent
 * second argument so a case states its severity in the same shape whatever it
 * expects.
 */
function emit(rows: readonly CascadeMsg[], softDeps: SoftDepStatus): Emission {
  const captured: Emission[] = [];
  const ctx: NotificationContext = {
    mode: "tui",
    hasUI: true,
    ui: {
      notify: (message: string, severity?: "info" | "warning" | "error"): void => {
        captured.push({ message, severity: severity ?? "info" });
      },
    },
  };

  notifyWithContext(
    ctx,
    runWithSoftDeps(softDeps),
    CASCADE_CONTEXT,
    [{ name: "official", scope: "user", plugins: rows }],
    undefined,
    "single",
  );

  const [emitted] = captured;
  assert.ok(emitted !== undefined, "a cascade block emits exactly one notification");
  assert.strictEqual(captured.length, 1, "a cascade block emits exactly one notification");
  return emitted;
}

const ROOT_KEY = "helper@official";
const ROOT_ROW: InstallMsg = {
  status: "installed",
  name: "helper",
  dependencies: [],
  version: "1.0.0",
  severity: "info",
  needsReload: true,
};

function member(overrides: Partial<CascadeInstalledRow> = {}): CascadeInstalledRow {
  return {
    key: "formatter@tools",
    version: "2.1.0",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    fellBackToCurrentCopy: false,
    reEnabledFromRecord: false,
    ...overrides,
  };
}

function failureRows(subject: CascadeFailureSubject): readonly CascadeMsg[] {
  return composeCascadeFailureMessage({
    scope: "user",
    rootKey: ROOT_KEY,
    rootName: "helper",
    subject,
  });
}

describe("CASCADE_CONTEXT", () => {
  test("adds exactly the RESV-05 skipped and UPD-DEP-D1 updated policies to install's own row policies", () => {
    // arrange
    const expectedPolicyStatuses = [
      "disabled",
      "failed",
      "installed",
      "partially-available",
      "partially-installed",
      "skipped",
      "unavailable",
      "updated",
    ];

    // act
    const shape = {
      label: CASCADE_CONTEXT.Messaging.label,
      policyStatuses: Object.keys(CASCADE_CONTEXT.rowPolicies).sort(),
    };

    // assert
    assert.deepStrictEqual(shape, {
      label: "Plugin install",
      policyStatuses: expectedPolicyStatuses,
    });
  });
});

describe("composeCascadeMemberRows", () => {
  test("a partial dependency reports its unsupported kinds while its dependent stays installed", () => {
    // arrange
    const installed = [member({ unsupported: ["outputStyles", "themes", "lspServers"] })];

    // act
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed,
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // assert
    assert.deepStrictEqual(rows, [
      {
        status: "partially-installed",
        name: "formatter@tools",
        dependencies: [],
        version: "2.1.0",
        reasons: ["unsupported component", "lsp"],
        severity: "info",
        needsReload: true,
      },
      {
        status: "installed",
        name: "helper",
        dependencies: [],
        version: "1.0.0",
        severity: "info",
        needsReload: true,
      },
    ]);
  });

  test("a plugin that declares nothing renders the single row it always did", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ● helper v1.0.0 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("RESV-01 / RESV-05 one row per member, with the skip readable apart from the install", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member()],
      alreadyInstalled: [{ key: "linter@tools", version: "3.0.0" }],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-cascade-success` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ● formatter@tools v2.1.0 (installed)",
        "  ● helper v1.0.0 (installed)",
        "  ⊘ linter@tools v3.0.0 (skipped) {already installed}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("UPD-DEP-D1 a dependency moved into range reports its move in place of the skip", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [],
      alreadyInstalled: [{ key: "linter@tools", version: "3.0.0" }],
      probe: PROBE_BOTH_LOADED,
      moved: [
        {
          status: "updated",
          name: "linter@tools",
          from: "2.0.0",
          to: "3.0.0",
          dependencies: [],
          severity: "info",
          needsReload: true,
        },
      ],
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ● helper v1.0.0 (installed)",
        "  ● linter@tools v2.0.0 → v3.0.0 (updated)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("EDEP-03 a re-enabled member renders an installed row naming the state change", () => {
    // arrange: `linter` was already installed and disabled; this run
    // re-materialized it through its own record (D-08-02). The row is
    // `installed`, not `skipped` -- the record changed and something was
    // materialized -- and it carries both facts this command is responsible
    // for: the dependency was already here, and it is enabled now.
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [
        member({
          key: "linter@tools",
          version: "3.0.0",
          reEnabledFromRecord: true,
          componentNames: { from: "old", to: "linter" },
        }),
      ],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ● helper v1.0.0 (installed)",
        "  ● linter@tools v3.0.0 (installed) {already installed, dependency enabled}",
        "    component names: old: → linter:",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("EDEP-03 a left-alone member stays the bare idempotent skip", () => {
    // arrange: `linter` is already installed and ENABLED -- the control for
    // the re-enabled case above. An enabled record is a walk wall, so it
    // reaches only this loop and the skip stays the single benign token.
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [],
      alreadyInstalled: [{ key: "linter@tools", version: "3.0.0" }],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ● helper v1.0.0 (installed)",
        "  ⊘ linter@tools v3.0.0 (skipped) {already installed}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("the root's own closure entry renders once, not twice", () => {
    // arrange: the cascade's phase array ENDS at the root, so the root is a
    // member of `installed` as well as the subject of `rootRow`.
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member({ key: ROOT_KEY, version: "1.0.0" }), member()],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const names = rows.map((row) => row.name);

    // assert
    assert.deepStrictEqual(names, ["formatter@tools", "helper"]);
  });

  test("EDEP-03 a re-enabled member takes its alphabetical place beside the root, unchanged by the new arm", () => {
    // arrange: `aardvark@tools` sorts before `helper` -- the row order comes
    // from the canonical name-then-scope comparator, not from which loop
    // composed the row.
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member({ key: "aardvark@tools", version: "1.0.0", reEnabledFromRecord: true })],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const names = rows.map((row) => row.name);

    // assert
    assert.deepStrictEqual(names, ["aardvark@tools", "helper"]);
  });

  test("SEV-01 a member's unloaded companion marks its own row and raises the block", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [
        member({ declaresAgents: true, declaresMcp: { kind: "mcp", runEvery: "adapter" } }),
      ],
      alreadyInstalled: [],
      probe: PROBE_NO_AGENTS,
    });

    // act
    const emitted = emit(rows, PROBE_NO_AGENTS);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "warning",
      message: [
        "A plugin operation needs attention.",
        "",
        "● official [user]",
        "  ● formatter@tools v2.1.0 (installed) {requires pi-subagents}",
        "  ● helper v1.0.0 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("WDEP-04 a member declaring workflows marks its row when the host engine is absent", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member({ declaresWorkflows: true })],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "warning",
      message: [
        "A plugin operation needs attention.",
        "",
        "● official [user]",
        "  ● formatter@tools v2.1.0 (installed) {requires pi-dynamic-workflows}",
        "  ● helper v1.0.0 (installed)",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("RESV-05 a skipped member the snapshot records no version for renders bare", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [],
      alreadyInstalled: [{ key: "linter@tools", version: undefined }],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ● helper v1.0.0 (installed)",
        "  ⊘ linter@tools (skipped) {already installed}",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("TAGS-02 / D-07-03 a member that fell back to the marketplace's current copy names it as a quiet note", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member({ fellBackToCurrentCopy: true })],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const installedRow = rows.find((row) => row.name === "formatter@tools");
    const rootRow = rows.find((row) => row.name === "helper");

    // assert: an exact array equality, so a failure-class token riding along
    // would fail the assertion.
    assert.ok(installedRow?.status === "installed");
    assert.deepStrictEqual(installedRow.reasons, ["dependency current copy"]);
    assert.strictEqual(installedRow.severity, "info");
    // the requesting plugin's own row is untouched.
    assert.deepStrictEqual(rootRow, ROOT_ROW);
  });

  test("TAGS-02 / D-07-03 the fallback never overwrites a genuine companion degradation", () => {
    // arrange: the SAME fallback member also declares an unloaded companion --
    // the fallback names itself without raising or lowering the companion
    // probe's own verdict.
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member({ fellBackToCurrentCopy: true, declaresAgents: true })],
      alreadyInstalled: [],
      probe: PROBE_NO_AGENTS,
    });

    // act
    const installedRow = rows.find((row) => row.name === "formatter@tools");

    // assert
    assert.ok(installedRow?.status === "installed");
    assert.deepStrictEqual(installedRow.reasons, ["dependency current copy"]);
    assert.strictEqual(installedRow.severity, "warning");
  });

  test("TAGS-02 a member that did NOT fall back renders byte-identically to today's row", () => {
    // arrange
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member({ fellBackToCurrentCopy: false })],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
    });

    // act
    const installedRow = rows.find((row) => row.name === "formatter@tools");

    // assert: no `reasons` key at all -- not an empty array.
    assert.ok(installedRow?.status === "installed");
    assert.ok(!("reasons" in installedRow), "a non-fallback row carries no reasons key");
  });
});

describe("composeCascadeMemberRow", () => {
  for (const { title, signals, reasons, severity } of [
    {
      title: "a malformed skill warns without an unloaded companion",
      signals: { degradedKinds: ["skill"] },
      reasons: ["malformed skill"],
      severity: "warning",
    },
    {
      title: "a malformed command warns without an unloaded companion",
      signals: { degradedKinds: ["command"] },
      reasons: ["malformed command"],
      severity: "warning",
    },
    {
      title: "malformed reasons are ordered and deduplicated after orphan rewake",
      signals: { orphanRewake: true, degradedKinds: ["command", "skill", "command", "skill"] },
      reasons: ["orphan rewake", "malformed skill", "malformed command"],
      severity: "warning",
    },
    {
      title: "orphan rewake with no degraded kinds stays informational",
      signals: { orphanRewake: true, degradedKinds: [] },
      reasons: ["orphan rewake"],
      severity: "info",
    },
    {
      title: "HTYP-01 / D-RG1-02: a hook type mismatch alone stays informational",
      signals: { hookTypeMismatch: true },
      reasons: ["hook type mismatch"],
      severity: "info",
    },
    {
      title:
        "HTYP-01: a hook type mismatch sits after orphan rewake and before the malformed reasons",
      signals: { orphanRewake: true, hookTypeMismatch: true, degradedKinds: ["skill"] },
      reasons: ["orphan rewake", "hook type mismatch", "malformed skill"],
      severity: "warning",
    },
    {
      title: "HEVT-02 / D-RG1-02: a hook matcher mismatch alone stays informational",
      signals: { hookMatcherMismatch: true },
      reasons: ["hook matcher mismatch"],
      severity: "info",
    },
    {
      title: "HEVT-02: a hook matcher mismatch sits after the hook type mismatch, once",
      signals: { orphanRewake: true, hookTypeMismatch: true, hookMatcherMismatch: true },
      reasons: ["orphan rewake", "hook type mismatch", "hook matcher mismatch"],
      severity: "info",
    },
  ] satisfies ReadonlyArray<{
    title: string;
    signals: Partial<CascadeInstalledRow>;
    reasons: readonly string[];
    severity: "info" | "warning";
  }>) {
    test(title, () => {
      // arrange
      const installed = member(signals);

      // act
      const row = composeCascadeMemberRow(installed, PROBE_BOTH_LOADED);

      // assert
      assert.deepStrictEqual(row, {
        status: "installed",
        name: "formatter@tools",
        dependencies: [],
        version: "2.1.0",
        reasons,
        severity,
        needsReload: true,
      });
    });
  }

  for (const { title, origin, reasons } of [
    {
      title: "a degraded partial dependency preserves its current-copy reason",
      origin: { fellBackToCurrentCopy: true },
      reasons: [
        "dependency current copy",
        "orphan rewake",
        "malformed skill",
        "malformed command",
        "unsupported component",
        "lsp",
      ],
    },
    {
      title: "a degraded partial dependency preserves its re-enable reasons",
      origin: { reEnabledFromRecord: true },
      reasons: [
        "already installed",
        "dependency enabled",
        "orphan rewake",
        "malformed skill",
        "malformed command",
        "unsupported component",
        "lsp",
      ],
    },
  ]) {
    test(title, () => {
      // arrange
      const installed = member({
        ...origin,
        orphanRewake: true,
        degradedKinds: ["command", "skill", "skill"],
        unsupported: ["outputStyles", "themes", "lspServers"],
      });

      // act
      const row = composeCascadeMemberRow(installed, PROBE_BOTH_LOADED);

      // assert
      assert.deepStrictEqual(row, {
        status: "partially-installed",
        name: "formatter@tools",
        dependencies: [],
        version: "2.1.0",
        reasons,
        severity: "warning",
        needsReload: true,
      });
    });
  }

  for (const { title, origin, reasons } of [
    {
      title: "a partial dependency preserves its current-copy reason and companion warning",
      origin: { fellBackToCurrentCopy: true },
      reasons: ["dependency current copy", "unsupported component"],
    },
    {
      title: "a partial dependency preserves its re-enable reasons and companion warning",
      origin: { reEnabledFromRecord: true },
      reasons: ["already installed", "dependency enabled", "unsupported component"],
    },
  ]) {
    test(title, () => {
      // arrange
      const installed = member({ ...origin, declaresAgents: true, unsupported: ["outputStyles"] });

      // act
      const row = composeCascadeMemberRow(installed, PROBE_NO_AGENTS);

      // assert
      assert.deepStrictEqual(row, {
        status: "partially-installed",
        name: "formatter@tools",
        dependencies: ["agents"],
        version: "2.1.0",
        reasons,
        severity: "warning",
        needsReload: true,
      });
    });
  }

  test("UPD-DEP-D1 a member installed from its marketplace's current copy names the fallback", () => {
    // act
    const row = composeCascadeMemberRow(
      member({ declaresMcp: { kind: "mcp", runEvery: "adapter" }, fellBackToCurrentCopy: true }),
      PROBE_BOTH_LOADED,
    );

    // assert
    assert.deepStrictEqual(row, {
      status: "installed",
      name: "formatter@tools",
      dependencies: [{ kind: "mcp", runEvery: "adapter" }],
      version: "2.1.0",
      reasons: ["dependency current copy"],
      severity: "info",
      needsReload: true,
    });
  });
});

describe("composeCascadeFailureMessage", () => {
  test("RESV-04 a cycle renders the whole chain including the repeated key", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "cycle",
        chain: [ROOT_KEY, "formatter@tools", "linter@tools", "formatter@tools"],
        unmaterialized: ["linter@tools"],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-cycle` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {dependency cycle}",
        "    cause: Dependency cycle: helper@official -> formatter@tools -> linter@tools -> formatter@tools.",
        "  ⊘ helper (failed) {dependency failed}",
        "  ⊘ linter@tools (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("a cycle the walk reported with no chain still renders one coherent row", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: { ok: false, reason: "cycle", chain: [] },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the subject falls back to the root, so the block names the plugin
    // the user typed rather than rendering a nameless row.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ helper (failed) {dependency cycle}",
        "    cause: Dependency cycle: .",
      ].join("\n"),
    });
  });

  test("RESV-02 an unadded marketplace names the marketplace and the command that adds it", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "marketplace-not-added",
        key: "formatter@tools",
        marketplace: "tools",
        requiredBy: ROOT_KEY,
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-marketplace-not-added` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {dependency marketplace not added}",
        '    cause: Dependency "formatter@tools" requires marketplace "tools", which is not added. Run marketplace add <source> to add it.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("XMKT-01 a foreign refusal names its declarer and root marketplace with both remedies", () => {
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "cross-marketplace",
        key: "formatter@tools",
        requiredBy: "bridge@beta",
        marketplace: "tools",
        rootMarketplace: "official",
      },
    };

    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {cross-marketplace}",
        '    cause: Dependency "formatter@tools", declared by "bridge@beta", is from marketplace "tools", which root marketplace "official" does not allow. Install "formatter@tools" manually first, or add "tools" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "official".',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("XMKT-01 a policy refusal on the root key emits one failed subject row", () => {
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "cross-marketplace",
        key: ROOT_KEY,
        requiredBy: "bridge@beta",
        marketplace: "official",
        rootMarketplace: "alpha",
      },
    };

    const rows = failureRows(subject);
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    assert.strictEqual(rows.length, 1);
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ helper (failed) {cross-marketplace}",
        '    cause: Dependency "helper@official", declared by "bridge@beta", is from marketplace "official", which root marketplace "alpha" does not allow. Install "helper@official" manually first, or add "official" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "alpha".',
      ].join("\n"),
    });
    assert.deepStrictEqual(
      rows.map((row) => row.needsReload),
      [false],
    );
  });

  test("a dependency its marketplace does not declare reuses the inherited token", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: { ok: false, reason: "not-found", key: "formatter@tools", requiredBy: ROOT_KEY },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-not-in-manifest` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {not in manifest}",
        '    cause: Dependency "formatter@tools" is not declared by its marketplace.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("an unusable declaration on the requesting plugin renders one row, not two", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "unusable-declaration",
        key: ROOT_KEY,
        detail: "dependencies.0: Invalid input",
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-unusable-declaration` bytes. One
    // subject cannot be the reason for itself, so there is no second row.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ helper (failed) {invalid manifest}",
        '    cause: Plugin "helper@official" declares an unusable dependency (dependencies.0: Invalid input).',
      ].join("\n"),
    });
  });

  for (const { label, invalidPart, half } of [
    {
      label: "plugin name",
      invalidPart: "plugin",
      half: "the plugin's name does not; the marketplace's maintainer can rename it",
    },
    {
      label: "marketplace name",
      invalidPart: "marketplace",
      half: "the marketplace's name does not; the marketplace's maintainer can rename it",
    },
    {
      label: "plugin and marketplace names",
      invalidPart: "both",
      half: "they do not; the marketplace's maintainer can rename both",
    },
  ] as const) {
    test(`CAS-02 / D-PL3-14 a requesting plugin whose id breaks the token rule in its ${label} renders Claude Code's invalid-id cause`, () => {
      // arrange
      const subject: CascadeFailureSubject = {
        kind: "closure",
        failure: { ok: false, reason: "invalid-root-id", key: ROOT_KEY, invalidPart },
      };

      // act
      const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

      // assert
      assert.deepStrictEqual(emitted, {
        severity: "error",
        message: [
          "A plugin operation has failed.",
          "",
          "● official [user]",
          "  ⊘ helper (failed) {invalid manifest}",
          `    cause: Plugin "helper@official" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here ${half}.`,
        ].join("\n"),
      });
    });
  }

  test("D-PL3-14 the invalid-id cause escapes a format character in the plugin id", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "invalid-root-id",
        key: "_hel\u202eper@official",
        invalidPart: "plugin",
      },
    };

    // act
    const cause = cascadeFailureCause(subject, ROOT_KEY);

    // assert
    assert.strictEqual(
      cause.message,
      String.raw`Plugin "_hel\u202eper@official" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here the plugin's name does not; the marketplace's maintainer can rename it.`,
    );
  });

  test("D-PL3-14 the invalid-id row escapes a format character in the plugin name", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "invalid-root-id",
        key: "_hel\u202eper@official",
        invalidPart: "plugin",
      },
    };

    // act
    const emitted = emit(
      composeCascadeFailureMessage({
        scope: "user",
        rootKey: "_hel\u202eper@official",
        rootName: "_hel\u202eper",
        subject,
      }),
      PROBE_BOTH_LOADED,
    );

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        String.raw`  ⊘ _hel\u202eper (failed) {invalid manifest}`,
        String.raw`    cause: Plugin "_hel\u202eper@official" cannot be installed, because its id is invalid: Each part of a plugin id (plugin@marketplace) may use only the letters a-z and A-Z, digits, ".", "_" and "-", and must start with a letter or digit. Here the plugin's name does not; the marketplace's maintainer can rename it.`,
      ].join("\n"),
    });
  });

  test("RESV-03 contradictory declarations name the joined declared ranges", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "contradictory-declarations",
        key: "formatter@tools",
        range: "^1.0.0, ^2.0.0",
        detail: "inputs 1 and 2 do not overlap",
        unmaterialized: ["linter@tools"],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-version-conflict` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {version conflict}",
        '    cause: Dependency "formatter@tools" has contradictory version constraints ^1.0.0, ^2.0.0 (inputs 1 and 2 do not overlap).',
        "  ⊘ helper (failed) {dependency failed}",
        "  ⊘ linter@tools (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-05 an unsatisfied installed copy carries its recorded version beside the token", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-installed-version-conflict` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-07 an unsatisfied installed copy's cause cuts its recorded version at 64 characters", () => {
    // arrange
    const recordedVersion = `1.0.0-${"z".repeat(74)}`;
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion,
      },
    };

    // act
    const cause = cascadeFailureCause(subject, ROOT_KEY);

    // assert
    assert.strictEqual(
      cause.message,
      `Dependency "formatter@tools" is installed at version 1.0.0-${"z".repeat(58)}…, which does not satisfy ^2.0.0.`,
    );
  });

  test("UPD-DEP-D1 / CAS-06 an installed copy the requested plugin declares that cannot move names why and the update to run", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
        moveRefusal: "no release moves it",
        declaredBy: [ROOT_KEY],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: no release moves it. To look for a version in range, run /claude:plugin update formatter@tools.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-06 a move refusal that already ends with a period gets no second one before the update hint", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
        moveRefusal: "no release moves it.",
        declaredBy: [ROOT_KEY],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: no release moves it. To look for a version in range, run /claude:plugin update formatter@tools.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-06 a move refusal names no update when the requested plugin does not declare the dependency", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
        moveRefusal: "no release moves it",
        declaredBy: ["other@official"],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: no release moves it',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-06 a move refusal names no update when no declaring plugin is known", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
        moveRefusal: "no release moves it",
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: no release moves it',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-06 a move refusal update would meet too names no update", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
        moveRefusal:
          "Cannot replace agent target with non-previous content at pi-claude-marketplace-formatter-helper.md",
        declaredBy: [ROOT_KEY],
        updateBlocked: true,
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: Cannot replace agent target with non-previous content at pi-claude-marketplace-formatter-helper.md',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-06 an installed copy no move was judged for names no update", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: "formatter@tools",
        range: "^2.0.0",
        recordedVersion: "1.0.0",
        declaredBy: [ROOT_KEY],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools v1.0.0 (failed) {already installed, version conflict}",
        '    cause: Dependency "formatter@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-03 a constraint no release tag satisfies names the constraint", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: { kind: "no-matching-tag", key: "formatter@tools", range: "^2.0.0" },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-no-matching-version` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {no matching version}",
        '    cause: Dependency "formatter@tools" has no release tag satisfying ^2.0.0.',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-03 a classified listing failure reuses the probe's own transport token", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "tag-listing-failed",
        key: "formatter@tools",
        range: "^2.0.0",
        classification: "authentication required",
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-tag-listing-failed` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {authentication required}",
        '    cause: Dependency "formatter@tools" could not be checked against ^2.0.0 (authentication required).',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-03 an unclassifiable listing failure falls back to the inherited unreadable", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "tag-listing-failed",
        key: "formatter@tools",
        range: "^2.0.0",
        classification: undefined,
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {unreadable}",
        '    cause: Dependency "formatter@tools" could not be checked against ^2.0.0 (tag listing failed).',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-03 an unreadable range is attributed to the declaration, not the document", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-invalid",
        key: "formatter@tools",
        range: "nope",
        detail: "input 1 of 1 is not a valid version range",
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-invalid-version-constraint` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {invalid version constraint}",
        '    cause: Dependency "formatter@tools" declares an unparseable version constraint nope (input 1 of 1 is not a valid version range).',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-03 a combination past a cap names the cap that tripped", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-too-complex",
        key: "formatter@tools",
        range: "1.0.0||1.0.1",
        detail: "total input 5400 characters exceeds the 4096 character cap",
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-constraint-too-complex` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {constraint too complex}",
        '    cause: Dependency "formatter@tools" declares version constraints too complex to combine (total input 5400 characters exceeds the 4096 character cap).',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-06 a member whose own ledger threw carries the ledger's error and no brace", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new Error("failed to stage skill a-fmt: EACCES"),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert: the catalog's `dependency-install-failed` bytes.
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed)",
        "    cause: failed to stage skill a-fmt: EACCES",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("INR-01 / D-SG-31 a member whose clone the git host refused names the host's reason and shows git's output", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new GitCommandError(
        { kind: "repository-not-found", httpStatus: 404 },
        {
          operation: "clone",
          exitCode: 128,
          stderr:
            "Cloning into '/home/u/.pi/agent/pi-claude-marketplace/plugin-clones/mirror-1'...\n" +
            "fatal: repository 'https://127.0.0.1:1/acme/fmt.git/' not found",
        },
      ),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {source missing}",
        "    cause: git clone failed: repository-not-found, exit code 128 -> git printed: " +
          "Cloning into 'mirror-1'...; fatal: repository 'https://127.0.0.1:1/acme/fmt.git/' not found",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("D-SG-31 the requesting plugin's own clone failure shows its remedy and git's output", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: ROOT_KEY,
      error: new GitCommandError(
        { kind: "ssh-auth", detail: "publickey" },
        {
          operation: "clone",
          exitCode: 128,
          stderr: "git@github.com: Permission denied (publickey).",
          remote: { url: "git@github.com:acme/helper.git", gitHub: true },
        },
      ),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "A plugin operation has failed.",
        "",
        "● official [user]",
        "  ⊘ helper (failed) {authentication required}",
        "    cause: git clone failed: ssh-auth, exit code 128 -> SSH authentication with GitHub " +
          "failed. Make sure that your SSH keys are set up for GitHub, or use an HTTPS URL. -> " +
          "git printed: git@github.com: Permission denied (publickey).",
      ].join("\n"),
    });
  });

  test("INR-01 / D-MF-04 a member whose marketplace add failed names the add's reason and shows its chain", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new InstallMarketplaceAddError("source missing", "marketplace add failed", {
        cause: new Error("git printed: fatal: repository not found"),
      }),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {source missing}",
        "    cause: marketplace add failed -> git printed: fatal: repository not found",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("GV-01 a plugin directory member outside its range names a version conflict", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new DirectoryPinUnsatisfiedError({
        plugin: "formatter",
        manifestVersion: "1.0.0",
        ranges: "^2.0.0",
        requiredBy: ["helper"],
      }),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {version conflict}",
        '    cause: "formatter" from the Anthropic Directory is pinned to its listed commit (version 1.0.0), which does not satisfy ^2.0.0 required by "helper".',
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("reports the range refusal on the install-cascade row", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new EngineRangeError("needs another release", {
        plugin: "formatter",
        version: undefined,
        misfit: { range: ">99", needsNewer: true },
      }),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {engines mismatch}",
        "    cause: needs another release",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("WISO-01: a member whose workflow folder is refused reads the refusal's reason", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new WorkflowFolderSharedError("formatter@tools", "shared"),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {workflow folder shared}",
        "    cause: formatter@tools has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder.",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("RESV-06 a rollback failure redacts paths and names the phases it left behind", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new Error("failed to stage skill a-fmt: EACCES"),
      rollbackPartials: [
        {
          phase: "skills",
          msg: "EACCES removing a-fmt",
          cause: new Error("EACCES removing /private/scope/a-fmt", {
            cause: new Error("unlink /private/scope/state.json"),
          }),
        },
        { phase: "agents", msg: "removal reported no error" },
      ],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {rollback partial}",
        "    cause: failed to stage skill a-fmt: EACCES",
        "    [skills] (rollback failed)",
        "      cause: EACCES removing a-fmt -> unlink state.json",
        "    [agents] (rollback failed)",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-01 / D-PL3-02 a walk failure gives each listed dependency a cause-less dependency-failed row", () => {
    // arrange: the list also names the failing key and the root, which keep
    // their own rows and get no second one.
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "not-found",
        key: "base@tools",
        requiredBy: "lib@tools",
        unmaterialized: ["lib@tools", "base@tools", ROOT_KEY],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ base@tools (failed) {not in manifest}",
        '    cause: Dependency "base@tools" is not declared by its marketplace.',
        "  ⊘ helper (failed) {dependency failed}",
        "  ⊘ lib@tools (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-01 / D-PL3-02 a constraint failure gives each listed dependency a dependency-failed row in name order", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "contradictory-declarations",
        key: "lib@tools",
        range: "^1.0.0, ^2.0.0",
        detail: "no version satisfies all 2 declared ranges",
        unmaterialized: ["mid@tools", "aux@tools"],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ aux@tools (failed) {dependency failed}",
        "  ⊘ helper (failed) {dependency failed}",
        "  ⊘ lib@tools (failed) {version conflict}",
        '    cause: Dependency "lib@tools" has contradictory version constraints ^1.0.0, ^2.0.0 (no version satisfies all 2 declared ranges).',
        "  ⊘ mid@tools (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("CAS-01 a failure of the requesting plugin itself renders its row beside the listed dependencies", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: {
        kind: "range-conflict",
        why: "contradictory-declarations",
        key: ROOT_KEY,
        range: ">=2.0.0, <1.0.0",
        detail: "no version satisfies all 2 declared ranges",
        unmaterialized: ["formatter@tools"],
      },
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed) {dependency failed}",
        "  ⊘ helper (failed) {version conflict}",
        '    cause: Dependency "helper@official" has contradictory version constraints >=2.0.0, <1.0.0 (no version satisfies all 2 declared ranges).',
      ].join("\n"),
    });
  });

  test("CAS-01 / D-PL3-03 a member failure gives the members it rolled back or never reached a dependency-failed row", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new Error("failed to stage skill a-fmt: EACCES"),
      version: "1.2.3",
      rollbackPartials: [],
      unmaterialized: ["linter@tools", "aux@tools"],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ aux@tools (failed) {dependency failed}",
        "  ⊘ formatter@tools v1.2.3 (failed)",
        "    cause: failed to stage skill a-fmt: EACCES",
        "  ⊘ helper (failed) {dependency failed}",
        "  ⊘ linter@tools (failed) {dependency failed}",
      ].join("\n"),
    });
  });

  test("D-PL3-15 a listed member whose move another row reports gets no dependency-failed row", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new Error("failed to stage skill a-fmt: EACCES"),
      rollbackPartials: [],
      unmaterialized: ["linter@tools", "aux@tools"],
    };

    // act
    const rows = composeCascadeFailureMessage({
      scope: "user",
      rootKey: ROOT_KEY,
      rootName: "helper",
      subject,
      moved: [{ name: "linter@tools" }],
    });

    // assert
    assert.deepStrictEqual(
      rows.map((row) => row.name),
      ["aux@tools", "formatter@tools", "helper"],
    );
  });

  test("T-03-48 a dependency's ledger failure names no absolute path", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new Error(
        "EACCES: permission denied, copyfile '/home/u/p/.pi/staging/a-fmt/notes.md'",
        {
          cause: new Error("open '/home/u/p/.pi/staging/a-fmt/notes.md'"),
        },
      ),
      rollbackPartials: [],
    };

    // act
    const emitted = emit(failureRows(subject), PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "error",
      message: [
        "Some plugin operations have failed.",
        "",
        "● official [user]",
        "  ⊘ formatter@tools (failed)",
        "    cause: EACCES: permission denied, copyfile '[redacted path]' -> open 'notes.md'",
        "  ⊘ helper (failed) {dependency failed}",
      ].join("\n"),
    });
  });
});

describe("cascadeFailureCause", () => {
  test("XMKT-01 carries the transitive declarer and original policy root into the thrown cause", () => {
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: {
        ok: false,
        reason: "cross-marketplace",
        key: "formatter@tools",
        requiredBy: "bridge@beta",
        marketplace: "tools",
        rootMarketplace: "official",
      },
    };

    const thrown = cascadeFailureCause(subject, ROOT_KEY);
    const rows = failureRows(subject);
    const failed = rows.find((row) => row.name === "formatter@tools");

    assert.ok(thrown instanceof DependencyCascadeError);
    assert.strictEqual(thrown.key, "formatter@tools");
    assert.strictEqual(
      thrown.message,
      'Dependency "formatter@tools", declared by "bridge@beta", is from marketplace "tools", which root marketplace "official" does not allow. Install "formatter@tools" manually first, or add "tools" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "official".',
    );
    assert.ok(failed !== undefined && "cause" in failed);
    assert.strictEqual(failed.cause?.message, thrown.message);
    assert.deepStrictEqual(
      rows.map((row) => row.needsReload),
      [false, false],
    );
    assert.deepStrictEqual(
      rows.map((row) => row.severity),
      ["error", "error"],
    );
  });

  test("hands the orchestrator the same Error the rendered row carries", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: { kind: "no-matching-tag", key: "formatter@tools", range: "^2.0.0" },
    };

    // act
    const thrown = cascadeFailureCause(subject, ROOT_KEY);
    const rendered = failureRows(subject).find((row) => row.name === "formatter@tools");

    // assert: RESV-06 -- a constraint failure is DependencyCascadeError, keyed
    // to the failing dependency, so a reconcile-driven outcome can classify it
    // as {dependency failed}.
    assert.ok(thrown instanceof DependencyCascadeError);
    assert.strictEqual(thrown.key, "formatter@tools");
    assert.strictEqual(
      thrown.message,
      'Dependency "formatter@tools" has no release tag satisfying ^2.0.0.',
    );
    assert.ok(rendered !== undefined && "cause" in rendered);
    assert.strictEqual(rendered.cause?.message, thrown.message);
  });

  test("RESV-06 wraps a closure failure's cause in DependencyCascadeError keyed to the failing dependency", () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: { ok: false, reason: "not-found", key: "formatter@tools", requiredBy: ROOT_KEY },
    };

    // act
    const thrown = cascadeFailureCause(subject, ROOT_KEY);

    // assert
    assert.ok(thrown instanceof DependencyCascadeError);
    assert.strictEqual(thrown.key, "formatter@tools");
    assert.strictEqual(
      thrown.message,
      'Dependency "formatter@tools" is not declared by its marketplace.',
    );
  });

  test("RESV-06 hands the requesting plugin's own ledger failure through untouched", () => {
    // arrange: subject.key === rootKey -- the ledger's own error IS the fact,
    // so classification for a plugin's own (non-dependency) failure is
    // unaffected.
    const error = new Error("staging failed");
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: ROOT_KEY,
      error,
      rollbackPartials: [],
    };

    // act
    const thrown = cascadeFailureCause(subject, ROOT_KEY);

    // assert
    assert.strictEqual(thrown, error);
  });

  test("RESV-06 wraps a dependency's own ledger failure in DependencyCascadeError with the cause-chain trailer byte-identical", () => {
    // arrange
    const error = new Error("staging failed", { cause: new Error("EACCES") });
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error,
      rollbackPartials: [],
    };

    // act
    const thrown = cascadeFailureCause(subject, ROOT_KEY);

    // assert: chaining `error` itself would repeat its message as two
    // consecutive links, so the wrapper reuses `error`'s own message and
    // takes its onward chain -- the rendered trailer equals `error`'s own.
    assert.ok(thrown instanceof DependencyCascadeError);
    assert.strictEqual(thrown.key, "formatter@tools");
    assert.strictEqual(causeChainTrailer(thrown), causeChainTrailer(error));
  });

  test("RESV-06 / D-SG-31 wraps a dependency's git failure with its remedy, git's output, and onward links", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "timeout", timeoutMs: 1000 },
      { operation: "clone --depth", stderr: "Cloning into '/srv/clones/mirror-1'..." },
      { cause: new Error("aborted at /srv/clones/mirror-1") },
    );
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error,
      rollbackPartials: [],
    };

    // act
    const thrown = cascadeFailureCause(subject, ROOT_KEY);

    // assert
    assert.ok(thrown instanceof DependencyCascadeError);
    assert.deepStrictEqual(
      { key: thrown.key, trailer: causeChainTrailer(thrown) },
      {
        key: "formatter@tools",
        trailer:
          "cause: git clone --depth timed out after 1000 ms -> This extension stopped git after " +
          "1 second, the time limit for one git command. A large repository can need more " +
          "time. To raise the limit, start Pi with CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS set to a " +
          "number of milliseconds, for example 300000 for 5 minutes. -> git printed: Cloning " +
          "into 'mirror-1'... -> aborted at mirror-1",
      },
    );
  });
});

describe("D-SG-22: clone notes on the cascade's rows", () => {
  test("each installed row names its own clone, and a skipped member names none", () => {
    // arrange
    const notes = createGitHubCloneNotes();
    notes.record(ROOT_KEY, { note: "via-ssh", url: "git@github.com:acme/helper.git" });
    notes.record("formatter@tools", {
      note: "ssh-not-configured",
      url: "https://github.com/acme/formatter.git",
    });
    notes.record("linter@tools", { note: "via-https", url: "https://github.com/acme/linter.git" });
    notes.record("aux@tools", { note: "via-ssh", url: "git@github.com:acme/aux.git" });
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: ROOT_ROW,
      installed: [member(), member({ key: "linter@tools", version: "1.0.0" })],
      alreadyInstalled: [{ key: "aux@tools", version: "3.0.0" }],
      probe: PROBE_BOTH_LOADED,
      notes,
    });

    // act
    const emitted = emit(rows, PROBE_BOTH_LOADED);

    // assert
    assert.deepStrictEqual(emitted, {
      severity: "info",
      message: [
        "● official [user]",
        "  ⊘ aux@tools v3.0.0 (skipped) {already installed}",
        "  ● formatter@tools v2.1.0 (installed)",
        "    SSH not configured, cloning via HTTPS: https://github.com/acme/formatter.git",
        "  ● helper v1.0.0 (installed)",
        "    Cloning via SSH: git@github.com:acme/helper.git",
        "  ● linter@tools v1.0.0 (installed)",
        "    Cloning via HTTPS: https://github.com/acme/linter.git",
        "",
        "/reload to pick up changes",
      ].join("\n"),
    });
  });

  test("DFEN-04: a disabled requesting plugin's row names its own clone and keeps its reason and hint", () => {
    // arrange
    const notes = createGitHubCloneNotes();
    notes.record(ROOT_KEY, { note: "via-ssh", url: "git@github.com:acme/helper.git" });
    notes.record("formatter@tools", { note: "via-https", url: "https://github.com/acme/f.git" });
    const disabled: InstallMsg = {
      status: "disabled",
      name: "helper",
      version: "1.0.0",
      reasons: ["installs disabled"],
      severity: "info",
      needsReload: false,
      enableHint: true,
    };

    // act
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: disabled,
      installed: [],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
      notes,
    });

    // assert
    assert.deepStrictEqual(rows, [
      { ...disabled, clone: { note: "via-ssh", url: "git@github.com:acme/helper.git" } },
    ]);
  });

  test("DFEN-04: a disabled requesting plugin's row stays the same row when its key has no note", () => {
    // arrange
    const notes = createGitHubCloneNotes();
    notes.record("formatter@tools", { note: "via-https", url: "https://github.com/acme/f.git" });
    const disabled: InstallMsg = {
      status: "disabled",
      name: "helper",
      version: "1.0.0",
      reasons: ["installs disabled"],
      severity: "info",
      needsReload: false,
      enableHint: true,
    };

    // act
    const rows = composeCascadeMemberRows({
      scope: "user",
      rootKey: ROOT_KEY,
      rootRow: disabled,
      installed: [],
      alreadyInstalled: [],
      probe: PROBE_BOTH_LOADED,
      notes,
    });

    // assert
    assert.strictEqual(rows.length, 1);
    assert.strictEqual(rows[0], disabled);
  });

  test("a dependency whose clone failed names its attempts under its own failed row", () => {
    // arrange
    const notes = createGitHubCloneNotes();
    notes.record("formatter@tools", {
      note: "ssh-not-configured",
      url: "https://github.com/acme/formatter.git",
      retries: ["git@github.com:acme/formatter.git"],
    });
    const subject: CascadeFailureSubject = {
      kind: "member",
      key: "formatter@tools",
      error: new Error("clone failed"),
      rollbackPartials: [],
    };

    // act
    const rows = composeCascadeFailureMessage({
      scope: "user",
      rootKey: ROOT_KEY,
      rootName: "helper",
      subject,
      notes,
    });

    // assert
    assert.deepStrictEqual(
      rows.map((row) => ({ name: row.name, clone: "clone" in row ? row.clone : undefined })),
      [
        {
          name: "formatter@tools",
          clone: {
            note: "ssh-not-configured",
            url: "https://github.com/acme/formatter.git",
            retries: ["git@github.com:acme/formatter.git"],
          },
        },
        { name: "helper", clone: undefined },
      ],
    );
  });

  test("the requesting plugin's dependency-failed row names the clone it made before its dependency failed", () => {
    // arrange
    const notes = createGitHubCloneNotes();
    notes.record(ROOT_KEY, { note: "via-https", url: "https://github.com/acme/helper.git" });
    const subject: CascadeFailureSubject = {
      kind: "closure",
      failure: { ok: false, reason: "not-found", key: "formatter@tools", requiredBy: ROOT_KEY },
    };

    // act
    const rows = composeCascadeFailureMessage({
      scope: "user",
      rootKey: ROOT_KEY,
      rootName: "helper",
      subject,
      notes,
    });

    // assert
    assert.deepStrictEqual(
      rows.map((row) => ({
        name: row.name,
        reasons: row.reasons,
        clone: "clone" in row ? row.clone : undefined,
      })),
      [
        { name: "formatter@tools", reasons: ["not in manifest"], clone: undefined },
        {
          name: "helper",
          reasons: ["dependency failed"],
          clone: { note: "via-https", url: "https://github.com/acme/helper.git" },
        },
      ],
    );
  });
});

test("only the dependency with an engine note has a cause", () => {
  // arrange
  const dependency = member({ engineNote: "local copy" });

  // act
  const noted = composeCascadeMemberRow(dependency, PROBE_BOTH_LOADED);
  const plain = composeCascadeMemberRow(member(), PROBE_BOTH_LOADED);

  // assert
  assert.equal(noted.cause?.message, "local copy");
  assert.equal(Object.hasOwn(plain, "cause"), false);
});

test("sorts optional rows among the other cascade members", () => {
  // arrange
  const optional = { declined: [], rows: [{ ...ROOT_ROW, name: "guest@tools" }] } as const;

  // act
  const rows = composeCascadeMemberRows({
    scope: "user",
    rootKey: ROOT_KEY,
    rootRow: ROOT_ROW,
    installed: [member({})],
    alreadyInstalled: [],
    probe: PROBE_BOTH_LOADED,
    optional,
  });

  // assert
  assert.deepStrictEqual(
    rows.map((row) => row.name),
    ["formatter@tools", "guest@tools", "helper"],
  );
});

for (const requiredBy of [undefined, "mid@tools"]) {
  test(`a disabled dependency is attributed to ${requiredBy ?? "the root"}`, () => {
    // arrange
    const subject: CascadeFailureSubject = {
      kind: "constraint",
      failure: { kind: "dependency-off", key: "lib@tools", requiredBy, unmaterialized: [] },
    };

    // act
    const reasons = cascadeFailureReasons(subject, ROOT_KEY);
    const cause = cascadeFailureCause(subject, ROOT_KEY);

    // assert
    assert.deepStrictEqual(reasons, [
      requiredBy === undefined ? "dependency unsatisfied" : "dependency failed",
    ]);
    assert.ok(cause.message.includes(`which "${requiredBy ?? ROOT_KEY}" needs, is turned off`));
  });
}

test("left-out notes follow the declaring root, member and moved dependency", () => {
  // arrange
  const names = [ROOT_KEY, "formatter@tools", "move@tools"];
  const declined = names.map((declarer, i) => ({ declarer, key: `opt${i}@tools` }));

  // act
  const rows = composeCascadeMemberRows({
    scope: "user",
    rootKey: ROOT_KEY,
    rootRow: ROOT_ROW,
    installed: [member({})],
    moved: [{ ...ROOT_ROW, name: "move@tools" }],
    alreadyInstalled: [],
    probe: PROBE_BOTH_LOADED,
    optional: { rows: [], declined },
  });

  // assert
  assert.deepStrictEqual(
    rows.map((row) => ("cause" in row ? row.cause?.message.split(",")[0] : undefined)),
    ["left out: opt1@tools", "left out: opt0@tools", "left out: opt2@tools"],
  );
});
