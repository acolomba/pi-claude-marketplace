import assert from "node:assert/strict";
import test from "node:test";

import {
  appendCause,
  leftOutNote,
  optionalNote,
  withRowNote,
  noteCause,
  constraintCauseFor,
  skippedCause,
  revisionCommits,
  revisionVersionSlot,
  updatedRowFromOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts";

import type {
  PluginUpdateSkippedOutcome,
  PluginUpdateUnchangedOutcome,
  PluginUpdateUpdatedOutcome,
  RevisionMove,
} from "../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { McpDependency } from "../../../extensions/pi-claude-marketplace/shared/concerns/soft-dep.ts";

// D-P3-10: an MCP dependency that renders the `requires pi-mcp-adapter` marker.
const ADAPTER_MCP: McpDependency = { kind: "mcp", runEvery: "adapter" };
// `as const` keeps the literal `false` from widening to `boolean` in the outcome literals.
const NO_MCP = false as const;

const COMMIT_A = "a".repeat(40);
const COMMIT_B = "b".repeat(40);

test("composes agent and MCP dependencies in declared display order", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: true,
    declaresMcp: ADAPTER_MCP,
    fromVersion: "1.0.0",
    name: "alpha",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: ["pi-claude-marketplace-alpha-review"],
    stagedMcpServerNames: ["alpha-server"],
    toVersion: "2.0.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
    from: "1.0.0",
    name: "alpha",
    needsReload: true,
    scope: "user",
    severity: "info",
    status: "updated",
    to: "2.0.0",
  });
});

test("composes agent-only dependencies without an MCP marker", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: true,
    declaresMcp: NO_MCP,
    fromVersion: "2.0.0",
    name: "beta",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: ["pi-claude-marketplace-beta-review"],
    stagedMcpServerNames: [],
    toVersion: "2.1.0",
  };
  const severity = { partiallyInstalled: "warning" as const, updated: "warning" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: ["agents"],
    from: "2.0.0",
    name: "beta",
    needsReload: true,
    scope: "project",
    severity: "warning",
    status: "updated",
    to: "2.1.0",
  });
});

test("composes MCP-only dependencies without an agent marker", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: ADAPTER_MCP,
    fromVersion: "3.0.0",
    name: "gamma",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: ["gamma-server"],
    toVersion: "3.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [{ kind: "mcp", runEvery: "adapter" }],
    from: "3.0.0",
    name: "gamma",
    needsReload: true,
    scope: "project",
    severity: "info",
    status: "updated",
    to: "3.1.0",
  });
});

test("composes no dependencies and truly omits clean optional reasons", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "4.0.0",
    name: "delta",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "4.1.0",
  };
  const severity = { partiallyInstalled: "warning" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "4.0.0",
    name: "delta",
    needsReload: true,
    scope: "user",
    severity: "info",
    status: "updated",
    to: "4.1.0",
  });
  assert.strictEqual(Object.hasOwn(row, "reasons"), false);
});

test("WDEP-02: composes the workflows dependency LAST behind agents and MCP", () => {
  // arrange
  const outcome = {
    declaresAgents: true,
    declaresMcp: ADAPTER_MCP,
    fromVersion: "1.0.0",
    name: "epsilon",
    constraint: undefined,
    declaresWorkflows: true,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: ["pi-claude-marketplace-epsilon-review"],
    stagedMcpServerNames: ["epsilon-server"],
    toVersion: "1.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row.dependencies, [
    "agents",
    { kind: "mcp", runEvery: "adapter" },
    "workflows",
  ]);
});

test("WDEP-02: an update that declares no workflow carries no host-engine dependency", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "1.0.0",
    name: "zeta",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "1.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row.dependencies, []);
});

test("warns when only the component names change on an updated row", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "5.0.0",
    name: "epsilon",
    componentNames: { from: "old", to: "tools" },
    partialDegrade: { kinds: [], newlyDegraded: true },
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "5.1.0",
  };
  const severity = { partiallyInstalled: "warning" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "5.0.0",
    name: "epsilon",
    componentNames: { from: "old", to: "tools" },
    cause: new Error(
      "Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.",
    ),
    needsReload: true,
    scope: "user",
    severity: "warning",
    status: "updated",
    to: "5.1.0",
  });
  assert.strictEqual(Object.hasOwn(row, "reasons"), false);
});

test("preserves orphan, malformed, and dropped reason order on a partial row", () => {
  // arrange
  const outcome = {
    declaresAgents: true,
    declaresMcp: ADAPTER_MCP,
    degradedKinds: ["command", "skill", "command"] as const,
    fromVersion: "6.0.0",
    name: "zeta",
    componentNames: { from: "old", to: "tools" },
    orphanRewake: true,
    partialDegrade: {
      kinds: ["hooks", "lspServers", "commands", "hooks"],
      newlyDegraded: false,
    },
    constraint: undefined,
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: ["pi-claude-marketplace-zeta-review"],
    stagedMcpServerNames: ["zeta-server"],
    toVersion: "6.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
    name: "zeta",
    componentNames: { from: "old", to: "tools" },
    cause: new Error(
      "Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.",
    ),
    needsReload: true,
    reasons: [
      "orphan rewake",
      "malformed skill",
      "malformed command",
      "unsupported hooks",
      "lsp",
      "unsupported component",
    ],
    scope: "project",
    severity: "warning",
    status: "partially-installed",
    from: "6.0.0",
    version: "6.1.0",
  });
});

test("raises a clean updated row only for malformed written content", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    degradedKinds: ["command"] as const,
    fromVersion: "7.0.0",
    name: "eta",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "7.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "7.0.0",
    name: "eta",
    needsReload: true,
    reasons: ["malformed command"],
    scope: "user",
    severity: "warning",
    status: "updated",
    to: "7.1.0",
  });
});

test("retains base info severity for an already degraded partial update", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "8.0.0",
    name: "theta",
    partialDegrade: { kinds: ["hooks"], newlyDegraded: false },
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "8.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    name: "theta",
    needsReload: true,
    reasons: ["unsupported hooks"],
    scope: "project",
    severity: "info",
    status: "partially-installed",
    from: "8.0.0",
    version: "8.1.0",
  });
});

test("retains base warning severity for a newly degraded partial update", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "9.0.0",
    name: "iota",
    partialDegrade: { kinds: ["lspServers"], newlyDegraded: true },
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "9.1.0",
  };
  const severity = { partiallyInstalled: "warning" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    name: "iota",
    needsReload: true,
    reasons: ["lsp"],
    scope: "user",
    severity: "warning",
    status: "partially-installed",
    from: "9.0.0",
    version: "9.1.0",
  });
});

test("reports orphan rewake without overriding clean base severity", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "10.0.0",
    name: "kappa",
    orphanRewake: true,
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "10.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "10.0.0",
    name: "kappa",
    needsReload: true,
    reasons: ["orphan rewake"],
    scope: "project",
    severity: "info",
    status: "updated",
    to: "10.1.0",
  });
});

test("HTYP-01 / HEVT-02 / D-RG1-02: names the hook type and matcher mismatches on both row forms without moving the base severity", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    declaresWorkflows: false,
    fromVersion: "2.0.0",
    hookMatcherMismatch: true,
    hookTypeMismatch: true,
    name: "mu",
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "2.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const clean = updatedRowFromOutcome(outcome, "user", severity);
  const partial = updatedRowFromOutcome(
    { ...outcome, partialDegrade: { kinds: ["lspServers"], newlyDegraded: false } },
    "user",
    severity,
  );

  // assert
  assert.deepStrictEqual(
    [clean.reasons, clean.severity, partial.reasons, partial.severity],
    [
      ["hook type mismatch", "hook matcher mismatch"],
      "info",
      ["hook type mismatch", "hook matcher mismatch", "lsp"],
      "info",
    ],
  );
});

test("HTYP-01 / HEVT-02: puts the hook type and matcher mismatches after orphan rewake and before the malformed kinds", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    declaresWorkflows: false,
    degradedKinds: ["skill"] as const,
    fromVersion: "3.0.0",
    hookMatcherMismatch: true,
    hookTypeMismatch: true,
    name: "nu",
    orphanRewake: true,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "3.1.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row.reasons, [
    "orphan rewake",
    "hook type mismatch",
    "hook matcher mismatch",
    "malformed skill",
  ]);
});

test("D-10-15 / D-10-13: an in-range current-copy fallback names itself and its range on the success row", () => {
  // arrange
  const outcome = {
    constraint: {
      disclosure: "already the highest version ^1.0.0 admits",
      fellBackToCurrentCopy: true,
    },
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "1.0.0",
    name: "shared-lib",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "1.5.0",
  };
  const severity = { partiallyInstalled: "warning" as const, updated: "warning" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "1.0.0",
    name: "shared-lib",
    needsReload: true,
    reasons: ["dependency current copy"],
    cause: new Error("already the highest version ^1.0.0 admits"),
    scope: "user",
    severity: "warning",
    status: "updated",
    to: "1.5.0",
  });
});

test("D-10-15: all four written axes emit in the documented order on one row", () => {
  // arrange -- current copy, orphan rewake, the malformed kinds, then the
  // dropped kinds; a token appended instead of prepended moves the array.
  const outcome = {
    constraint: {
      disclosure: 'constrained to the combined range (^1.0.0) -- required by "alpha@mp"',
      fellBackToCurrentCopy: true,
    },
    declaresAgents: true,
    declaresMcp: ADAPTER_MCP,
    degradedKinds: ["command", "skill"] as const,
    fromVersion: "1.0.0",
    name: "shared-lib",
    orphanRewake: true,
    partialDegrade: { kinds: ["hooks", "lspServers"], newlyDegraded: false },
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: ["pi-claude-marketplace-shared-lib-review"],
    stagedMcpServerNames: ["shared-lib-server"],
    toVersion: "1.5.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert -- D-10-13: the partial form carries the disclosure as its cause
  // line, as the clean form does.
  assert.deepStrictEqual(row, {
    cause: new Error('constrained to the combined range (^1.0.0) -- required by "alpha@mp"'),
    dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
    name: "shared-lib",
    needsReload: true,
    reasons: [
      "dependency current copy",
      "orphan rewake",
      "malformed skill",
      "malformed command",
      "unsupported hooks",
      "lsp",
    ],
    scope: "project",
    severity: "warning",
    status: "partially-installed",
    from: "1.0.0",
    version: "1.5.0",
  });
});

test("an outcome with no constraint produces a message with no reasons key at all", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "1.0.0",
    name: "shared-lib",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "1.5.0",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.strictEqual(Object.hasOwn(row, "reasons"), false);
});

function skippedOutcome(
  overrides: Partial<PluginUpdateSkippedOutcome> = {},
): PluginUpdateSkippedOutcome {
  return {
    declaresWorkflows: false,
    partition: "skipped",
    name: "hello",
    notes: [],
    reasons: [],
    declaresAgents: false,
    declaresMcp: NO_MCP,
    ...overrides,
  };
}

for (const [reasons, notes, catalogNote, expected] of [
  [[], [], "removed", "removed"],
  [["dependents constrain"], ["held"], "renamed", "renamed"],
  [["dependents constrain"], ["held"], undefined, "held"],
] as const) {
  test(`uses ${expected} for a skipped row with notes ${notes.join()} and catalog note ${catalogNote}`, () => {
    // arrange
    const outcome = skippedOutcome({
      reasons,
      notes,
      ...(catalogNote !== undefined && { catalogNote }),
    });

    // act
    const cause = skippedCause(reasons, notes, catalogNote);
    const rowCause = constraintCauseFor(outcome);

    // assert
    assert.equal(cause?.message, expected);
    assert.equal(rowCause?.message, expected);
  });
}

test("UPDT-02: constraintCauseFor composes an Error from a held outcome's joined notes", () => {
  // arrange
  const outcome = skippedOutcome({
    reasons: ["dependents constrain"],
    notes: ['the declared ranges admit no version in common -- required by "alpha@mp"'],
  });

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.ok(cause instanceof Error);
  assert.strictEqual(
    cause.message,
    'the declared ranges admit no version in common -- required by "alpha@mp"',
  );
});

test("D-CPL5-08: constraintCauseFor composes an Error from the refusal of a skipped outcome", () => {
  // arrange
  const outcome = skippedOutcome({
    reasons: ["no longer installable"],
    notes: ['Plugin "hello" is no longer installable: malformed marketplace entry'],
    refusal: "malformed marketplace entry: strict: must be boolean",
  });

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.deepStrictEqual(cause, new Error("malformed marketplace entry: strict: must be boolean"));
});

test("constraintCauseFor returns undefined for an outcome not held by the constraint gate", () => {
  // arrange
  const outcome = skippedOutcome({ reasons: ["up-to-date"], notes: [] });

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.strictEqual(cause, undefined);
});

test("constraintCauseFor returns undefined for a held reason carrying no notes", () => {
  // arrange
  const outcome = skippedOutcome({ reasons: ["dependents constrain"], notes: [] });

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.strictEqual(cause, undefined);
});

test("D-10-13: constraintCauseFor composes an Error from an unchanged outcome's disclosure", () => {
  // arrange
  const outcome: PluginUpdateUnchangedOutcome = {
    partition: "unchanged",
    name: "shared-lib",
    fromVersion: "1.5.0",
    toVersion: "1.5.0",
    declaresAgents: false,
    declaresMcp: NO_MCP,
    declaresWorkflows: false,
    constraint: {
      disclosure:
        'already the highest version the combined range admits (<=1.5.0) -- required by "alpha@mp"',
      fellBackToCurrentCopy: false,
    },
  };

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.ok(cause instanceof Error);
  assert.strictEqual(
    cause.message,
    'already the highest version the combined range admits (<=1.5.0) -- required by "alpha@mp"',
  );
});

test("D-10-13 / D-10-17a: constraintCauseFor composes an Error from an updated outcome's disclosure", () => {
  // arrange
  const outcome = {
    partition: "updated" as const,
    resourcesChanged: true,
    name: "lib",
    fromVersion: "1.0.0",
    toVersion: "1.1.0",
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    declaresAgents: false,
    declaresMcp: NO_MCP,
    declaresWorkflows: false,
    constraint: {
      disclosure: 'constrained to the combined range (^1.0.0) -- required by "app@tools"',
      fellBackToCurrentCopy: false,
    },
  };

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.deepStrictEqual(
    cause,
    new Error('constrained to the combined range (^1.0.0) -- required by "app@tools"'),
  );
});

test("constraintCauseFor returns undefined for an unconstrained unchanged outcome", () => {
  // arrange
  const outcome: PluginUpdateUnchangedOutcome = {
    declaresWorkflows: false,
    partition: "unchanged",
    name: "shared-lib",
    fromVersion: "1.5.0",
    toVersion: "1.5.0",
    declaresAgents: false,
    declaresMcp: NO_MCP,
    constraint: undefined,
  };

  // act
  const cause = constraintCauseFor(outcome);

  // assert
  assert.strictEqual(cause, undefined);
});

test("WLIF-06: a retired workflow command takes the tail token and raises the row", () => {
  // arrange
  const outcome = {
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "1.0.0",
    name: "alpha",
    constraint: undefined,
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    staleWorkflowCommand: true,
    toVersion: "1.0.1",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "1.0.0",
    name: "alpha",
    needsReload: true,
    reasons: ["stale workflow command"],
    scope: "user",
    // The update WAS carried out; the desired state is not reached until the
    // reload. That is the middle band of the severity model, and it overrides
    // the caller's `info` base exactly as the malformed axis does.
    severity: "warning",
    status: "updated",
    to: "1.0.1",
  });
});

test("WLIF-06: an update that retired nothing renders the row it always rendered", () => {
  // arrange -- the SAME outcome as the case above with the axis absent. The
  // key must be ABSENT rather than present-and-empty, which is what preserves
  // the brace-less bytes (NREG-01).
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "1.0.0",
    name: "alpha",
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    toVersion: "1.0.1",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.deepStrictEqual(row, {
    dependencies: [],
    from: "1.0.0",
    name: "alpha",
    needsReload: true,
    scope: "user",
    severity: "info",
    status: "updated",
    to: "1.0.1",
  });
  assert.equal(Object.hasOwn(row, "reasons"), false, "no present-and-empty reasons key");
});

test("WLIF-06: all four axes at once emit in one brace in the established order", () => {
  // arrange
  const outcome = {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    degradedKinds: ["skill" as const],
    fromVersion: "1.0.0",
    name: "alpha",
    orphanRewake: true,
    partialDegrade: { kinds: ["monitors"], newlyDegraded: false },
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    staleWorkflowCommand: true,
    toVersion: "1.0.1",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert -- orphan rewake, then the malformed kinds, then the dropped kinds,
  // then the stale-command token at the tail. A reader scanning a column of
  // rows meets each token in the same position on every surface.
  assert.deepStrictEqual(row, {
    dependencies: [],
    name: "alpha",
    needsReload: true,
    reasons: [
      "orphan rewake",
      "malformed skill",
      "unsupported component",
      "stale workflow command",
    ],
    scope: "user",
    severity: "warning",
    status: "partially-installed",
    from: "1.0.0",
    version: "1.0.1",
  });
});

test("WLIF-06: the dropped-kind row raises on the stale token alone", () => {
  // arrange -- the caller's base is `info` for BOTH forms and nothing is
  // malformed, so the raise here can only come from the stale-command axis.
  const outcome = {
    declaresAgents: false,
    declaresMcp: NO_MCP,
    fromVersion: "1.0.0",
    name: "alpha",
    partialDegrade: { kinds: ["monitors"], newlyDegraded: false },
    constraint: undefined,
    declaresWorkflows: false,
    partition: "updated" as const,
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    staleWorkflowCommand: true,
    toVersion: "1.0.1",
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "user", severity);

  // assert
  assert.equal(row.severity, "warning");
  assert.deepStrictEqual(row.reasons, ["unsupported component", "stale workflow command"]);
});

// A clean updated outcome over `move`, as the swap stamps it.
function updatedOutcomeOver(move: RevisionMove): PluginUpdateUpdatedOutcome {
  return {
    constraint: undefined,
    declaresAgents: false,
    declaresMcp: NO_MCP,
    declaresWorkflows: false,
    name: "ghp",
    partition: "updated",
    resourcesChanged: true,
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    ...move,
  };
}

const REVISION_COMMIT_CASES: readonly {
  readonly title: string;
  readonly move: RevisionMove;
  readonly expected: { readonly from: string; readonly to: string } | undefined;
}[] = [
  {
    title: "UPR-02: revisionCommits names both commits of a same-version move",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A, toCommit: COMMIT_B },
    expected: { from: COMMIT_A, to: COMMIT_B },
  },
  {
    title: "UPR-02: revisionCommits names none when the version moved",
    move: { fromVersion: "1.0.0", toVersion: "1.1.0", fromCommit: COMMIT_A, toCommit: COMMIT_B },
    expected: undefined,
  },
  {
    title: "UPR-02: revisionCommits names none when one side has no commit",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A },
    expected: undefined,
  },
  {
    title: "UPR-02: revisionCommits names none when the commits are equal",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A, toCommit: COMMIT_A },
    expected: undefined,
  },
];

for (const { title, move, expected } of REVISION_COMMIT_CASES) {
  test(title, () => {
    // act
    const commits = revisionCommits(move);

    // assert
    assert.deepStrictEqual(commits, expected);
  });
}

test("UPR-02: an updated row at the same version names the moved commits", () => {
  // arrange
  const outcome = updatedOutcomeOver({
    fromVersion: "1.0.0",
    toVersion: "1.0.0",
    fromCommit: COMMIT_A,
    toCommit: COMMIT_B,
  });
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    commits: { from: COMMIT_A, to: COMMIT_B },
    dependencies: [],
    from: "1.0.0",
    name: "ghp",
    needsReload: true,
    scope: "project",
    severity: "info",
    status: "updated",
    to: "1.0.0",
  });
});

const PLAIN_ARROW_MOVES: readonly { readonly title: string; readonly move: RevisionMove }[] = [
  {
    title: "equal commits at the same version",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A, toCommit: COMMIT_A },
  },
  {
    title: "different commits at different versions",
    move: { fromVersion: "1.0.0", toVersion: "1.1.0", fromCommit: COMMIT_A, toCommit: COMMIT_B },
  },
  {
    title: "a commit on the record side only",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A },
  },
  {
    title: "a commit on the candidate side only",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0", toCommit: COMMIT_B },
  },
  {
    title: "a path source with no commits",
    move: { fromVersion: "1.0.0", toVersion: "1.0.0" },
  },
  {
    title: "equal commit versions from one commit",
    move: {
      fromVersion: "aaaaaaaaaaaa",
      toVersion: "aaaaaaaaaaaa",
      fromCommit: COMMIT_A,
      toCommit: COMMIT_A,
    },
  },
  {
    title: "different commit versions",
    move: {
      fromVersion: "aaaaaaaaaaaa",
      toVersion: "bbbbbbbbbbbb",
      fromCommit: COMMIT_A,
      toCommit: COMMIT_B,
    },
  },
  {
    title: "hash- versions, which carry no commit",
    move: { fromVersion: "hash-aaaaaaaaaaaa", toVersion: "hash-bbbbbbbbbbbb" },
  },
];

for (const { title, move } of PLAIN_ARROW_MOVES) {
  test(`UPR-02 / NREG-01: an updated row over ${title} names no commits`, () => {
    // arrange
    const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

    // act
    const row = updatedRowFromOutcome(updatedOutcomeOver(move), "project", severity);

    // assert
    assert.deepStrictEqual(row, {
      dependencies: [],
      from: move.fromVersion,
      name: "ghp",
      needsReload: true,
      scope: "project",
      severity: "info",
      status: "updated",
      to: move.toVersion,
    });
  });
}

const VERSION_SLOTS: readonly {
  readonly title: string;
  readonly known: Partial<RevisionMove>;
  readonly expected: ReturnType<typeof revisionVersionSlot>;
}[] = [
  { title: "no version known gives no version fields", known: {}, expected: {} },
  {
    title: "only the installed version gives that version alone",
    known: { fromVersion: "1.0.0" },
    expected: { version: "1.0.0" },
  },
  {
    title: "only the attempted version gives that version alone",
    known: { toVersion: "1.1.0" },
    expected: { version: "1.1.0" },
  },
  {
    title: "a moved version gives the arrow",
    known: { fromVersion: "1.0.0", toVersion: "1.1.0" },
    expected: { version: "1.1.0", from: "1.0.0" },
  },
  {
    title: "the same version and no commits gives the version alone",
    known: { fromVersion: "1.0.0", toVersion: "1.0.0" },
    expected: { version: "1.0.0" },
  },
  {
    title: "the same version and the same commit gives the version alone",
    known: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A, toCommit: COMMIT_A },
    expected: { version: "1.0.0" },
  },
  {
    title: "the same version and two commits gives the arrow with both commits",
    known: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A, toCommit: COMMIT_B },
    expected: { version: "1.0.0", from: "1.0.0", commits: { from: COMMIT_A, to: COMMIT_B } },
  },
  {
    title: "the same version and a commit on the to side only gives the version alone",
    known: { fromVersion: "1.0.0", toVersion: "1.0.0", toCommit: COMMIT_B },
    expected: { version: "1.0.0" },
  },
  {
    title: "the same version and a commit on the from side only gives the version alone",
    known: { fromVersion: "1.0.0", toVersion: "1.0.0", fromCommit: COMMIT_A },
    expected: { version: "1.0.0" },
  },
  {
    title: "a moved version with commits gives the arrow without commits",
    known: { fromVersion: "1.0.0", toVersion: "1.1.0", fromCommit: COMMIT_A, toCommit: COMMIT_B },
    expected: { version: "1.1.0", from: "1.0.0" },
  },
  {
    title: "an empty installed version gives no arrow",
    known: { fromVersion: "", toVersion: "1.1.0" },
    expected: { version: "1.1.0" },
  },
];

for (const { title, known, expected } of VERSION_SLOTS) {
  test(`UPR-03: ${title}`, () => {
    // act
    const slot = revisionVersionSlot(known);

    // assert
    assert.deepStrictEqual(slot, expected);
  });
}

test("UPR-02 / UPR-03: a partial update at the same version names the moved commits", () => {
  // arrange
  const outcome = {
    ...updatedOutcomeOver({
      fromVersion: "1.0.0",
      toVersion: "1.0.0",
      fromCommit: COMMIT_A,
      toCommit: COMMIT_B,
    }),
    partialDegrade: { kinds: ["lsp"], newlyDegraded: false },
  };
  const severity = { partiallyInstalled: "info" as const, updated: "info" as const };

  // act
  const row = updatedRowFromOutcome(outcome, "project", severity);

  // assert
  assert.deepStrictEqual(row, {
    commits: { from: COMMIT_A, to: COMMIT_B },
    dependencies: [],
    from: "1.0.0",
    name: "ghp",
    needsReload: true,
    reasons: ["unsupported component"],
    scope: "project",
    severity: "info",
    status: "partially-installed",
    version: "1.0.0",
  });
});

test("appends a note to an empty cause or a chain without changing earlier errors", () => {
  // arrange
  const first = new Error("first");
  const pair = new Error("first", { cause: new Error("second") });

  // act
  const single = appendCause(undefined, "first");
  const double = appendCause(first, "second");
  const triple = appendCause(pair, "third");

  // assert
  assert.deepStrictEqual(single, new Error("first"));
  assert.deepStrictEqual(double, pair);
  assert.deepStrictEqual(
    triple,
    new Error("first", { cause: new Error("second", { cause: new Error("third") }) }),
  );
  assert.deepStrictEqual(first, new Error("first"));
  assert.deepStrictEqual(pair, new Error("first", { cause: new Error("second") }));
});

test("noteCause keeps a missing note absent and wraps a present one", () => {
  // arrange
  const note = "local copy";

  // act
  const absent = noteCause(undefined);
  const present = noteCause(note);

  // assert
  assert.deepEqual(absent, {});
  assert.deepEqual(present, { cause: new Error(note) });
});

for (const partial of [false, true]) {
  for (const disclosed of [false, true]) {
    test(`shows the name warning after any constraint (partial ${partial}, disclosure ${disclosed})`, () => {
      // arrange
      const outcome = {
        ...updatedOutcomeOver({ fromVersion: "1", toVersion: "2" }),
        componentNames: { from: "app", to: "tools" },
        ...(partial && { partialDegrade: { kinds: ["lsp"], newlyDegraded: false } }),
        ...(disclosed && { constraint: { disclosure: "Limited", fellBackToCurrentCopy: false } }),
      };
      const severity = { partiallyInstalled: "info", updated: "info" } as const;

      // act
      const row = updatedRowFromOutcome(outcome, "project", severity);

      // assert
      const note = new Error(
        "Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.",
      );
      assert.deepEqual(row.cause, disclosed ? new Error("Limited", { cause: note }) : note);
    });
  }
}

test("a declined optional dependency follows the other notes on its parent's row", () => {
  // arrange
  const declined = [
    { key: "one@mp", declarer: "app@mp" },
    { key: "one@mp", declarer: "kit@mp" },
    { key: "two@mp", declarer: "kit@mp" },
  ];
  const row = noteCause("name", undefined, "release");

  // act
  const single = leftOutNote(declined, "app@mp");
  const noted = withRowNote(row, single);

  // assert
  assert.strictEqual(
    single,
    "left out: one@mp, uninstalled or turned off earlier; install it by name to get it back",
  );
  assert.strictEqual(
    leftOutNote(declined),
    "left out: one@mp, two@mp, uninstalled or turned off earlier; install them by name to get them back",
  );
  assert.strictEqual(
    leftOutNote([{ key: "bad\nkey", declarer: "app@mp" }]),
    "left out: 1 other plugin, uninstalled or turned off earlier; install it by name to get it back",
  );
  assert.strictEqual(leftOutNote(declined, "other@mp"), undefined);
  assert.strictEqual(withRowNote(row, undefined), row);
  assert.strictEqual(noted.cause?.message, "name");
  const release = noted.cause?.cause;
  assert.ok(release instanceof Error);
  assert.strictEqual(release.message, "release");
  assert.deepStrictEqual(release.cause, new Error(single));
});

for (const disclosed of [false, true]) {
  test(`shows declined optional plugins last (earlier notes: ${disclosed})`, () => {
    // arrange
    const outcome = {
      ...updatedOutcomeOver({ fromVersion: "1", toVersion: "2" }),
      leftOut: "left out: helper@mp",
      ...(disclosed && {
        componentNames: { from: "app", to: "tools" },
        constraint: { disclosure: "Limited", fellBackToCurrentCopy: false },
      }),
    };

    // act
    const row = updatedRowFromOutcome(outcome, "project", {
      partiallyInstalled: "info",
      updated: "info",
    });

    // assert
    const note = new Error("left out: helper@mp");
    assert.deepEqual(
      row.cause,
      disclosed
        ? new Error("Limited", {
            cause: new Error(
              "Update references to the old names. Check agent memory folders and disabled MCP servers before reloading.",
              { cause: note },
            ),
          })
        : note,
    );
  });
}

test("joins the optional-read warning after a declined dependency note", () => {
  // act & assert
  assert.strictEqual(optionalNote(undefined, undefined), undefined);
  assert.strictEqual(optionalNote("Left out", undefined), "Left out");
  assert.strictEqual(optionalNote(undefined, "Could not check."), "Could not check.");
  assert.strictEqual(optionalNote("Left out", "Could not check."), "Left out. Could not check.");
});
