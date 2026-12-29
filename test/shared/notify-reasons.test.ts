import assert from "node:assert/strict";
import { test } from "node:test";

import {
  companionSeverity,
  malformedReasonsForKinds,
  skipSeverity,
  type DegradeKind,
  type FailureReason,
} from "../../extensions/pi-claude-marketplace/shared/notify-reasons.ts";

import type { Reason } from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

type IsExact<Actual, Expected> = [Actual] extends [Expected]
  ? [Expected] extends [Actual]
    ? true
    : false
  : false;

void ("permission denied" satisfies FailureReason);
void ("source missing" satisfies FailureReason);
void ("network unreachable" satisfies FailureReason);
void ("authentication required" satisfies FailureReason);
void ("unreadable" satisfies FailureReason);
void ("unparseable" satisfies FailureReason);
void ("unreadable manifest" satisfies FailureReason);
void ("invalid manifest" satisfies FailureReason);
void ("malformed mcp" satisfies FailureReason);
void ("malformed skill" satisfies FailureReason);
void ("malformed command" satisfies FailureReason);
void ("not in manifest" satisfies FailureReason);
void ("rollback partial" satisfies FailureReason);
void ("lock held" satisfies FailureReason);
void ("source mismatch" satisfies FailureReason);
void ("dangling reference" satisfies FailureReason);
void ("concurrently uninstalled" satisfies FailureReason);
void ("concurrently updated" satisfies FailureReason);
void ("git missing" satisfies FailureReason);
void ("workflow folder shared" satisfies FailureReason);
void ("workflow name taken" satisfies FailureReason);
void ("cross-marketplace" satisfies Reason);
// @ts-expect-error cascade-specific reasons are not shared failure-class reasons
void ("cross-marketplace" satisfies FailureReason);
// @ts-expect-error idempotent reasons are not failure reasons
void ("up-to-date" satisfies FailureReason);
// @ts-expect-error unsupported reasons are not failure reasons
void ("unsupported source" satisfies FailureReason);
// @ts-expect-error D-PG10-06: an unset required option is an unsupported reason, not a failure
void ("options not set" satisfies FailureReason);
// @ts-expect-error declared-state reasons are not failure reasons
void ("installs disabled" satisfies FailureReason);
void ("hook type mismatch" satisfies Reason);
// @ts-expect-error D-RG1-02: a hook type mismatch is a command-private reason, not a failure
void ("hook type mismatch" satisfies FailureReason);
void ("hook matcher mismatch" satisfies Reason);
// @ts-expect-error D-RG3-02: a hook matcher mismatch is a command-private reason, not a failure
void ("hook matcher mismatch" satisfies FailureReason);
// @ts-expect-error D-SI-02: the removal verbs own workflow kept on their own rows
void ("workflow kept" satisfies FailureReason);

void ("skill" satisfies DegradeKind);
void ("command" satisfies DegradeKind);
// @ts-expect-error DegradeKind excludes component kinds without degraded frontmatter behavior
void ("hook" satisfies DegradeKind);

// OUT-08 coverage proof, observed through the contract it guards.
//
// The proof is module-private and is folded into the per-kind reason map's
// annotation, so a reason left without a topic home -- or a stray literal that
// is not a `Reason` -- collapses that map's value type to `never` and the owner
// stops compiling. What a caller can still see is the mapping's own result, and
// it is exactly the failure-class vocabulary rather than the empty type.
void (true satisfies IsExact<ReturnType<typeof malformedReasonsForKinds>[number], FailureReason>);

const skipSeverityCases = [
  {
    title: "classifies absent reasons as an actionable skip",
    reasons: undefined,
    expectedSeverity: "warning",
  },
  {
    title: "classifies an empty reason list as an actionable skip",
    reasons: [],
    expectedSeverity: "warning",
  },
  {
    title: "classifies up-to-date as an informational idempotent skip",
    reasons: ["up-to-date"],
    expectedSeverity: "info",
  },
  {
    title: "classifies already installed as an informational idempotent skip",
    reasons: ["already installed"],
    expectedSeverity: "info",
  },
  {
    title: "classifies already autoupdate as an informational idempotent skip",
    reasons: ["already autoupdate"],
    expectedSeverity: "info",
  },
  {
    title: "classifies already no autoupdate as an informational idempotent skip",
    reasons: ["already no autoupdate"],
    expectedSeverity: "info",
  },
  {
    title: "classifies already enabled as an informational idempotent skip",
    reasons: ["already enabled"],
    expectedSeverity: "info",
  },
  {
    title: "classifies already disabled as an informational idempotent skip",
    reasons: ["already disabled"],
    expectedSeverity: "info",
  },
  {
    title: "classifies a failure reason as an actionable skip",
    reasons: ["permission denied"],
    expectedSeverity: "warning",
  },
  {
    title: "classifies the cascade policy refusal as an actionable skip",
    reasons: ["cross-marketplace"],
    expectedSeverity: "warning",
  },
  {
    title: "classifies an unsupported reason as an actionable skip",
    reasons: ["unsupported source"],
    expectedSeverity: "warning",
  },
  {
    title: "D-PG10-06: classifies options not set as an actionable skip",
    reasons: ["options not set"],
    expectedSeverity: "warning",
  },
  {
    title: "classifies several idempotent reasons as an informational skip",
    reasons: ["up-to-date", "already enabled", "already disabled"],
    expectedSeverity: "info",
  },
  {
    title: "classifies repeated equal idempotent reasons as an informational skip",
    reasons: ["already installed", "already installed"],
    expectedSeverity: "info",
  },
  {
    title: "classifies an actionable reason after an idempotent reason as a warning",
    reasons: ["already installed", "source missing"],
    expectedSeverity: "warning",
  },
  {
    title: "classifies an actionable reason before an idempotent reason as a warning",
    reasons: ["source missing", "already installed"],
    expectedSeverity: "warning",
  },
  {
    title: "classifies an author-declared state reason as an actionable skip",
    reasons: ["installs disabled"],
    expectedSeverity: "warning",
  },
  {
    title: "D-10-12: classifies the held-update token as an actionable skip, never idempotent",
    reasons: ["dependents constrain"],
    expectedSeverity: "warning",
  },
] as const;

for (const { title, reasons, expectedSeverity } of skipSeverityCases) {
  test(title, () => {
    // arrange
    const expectedSkipSeverity = expectedSeverity;

    // act
    const severity = skipSeverity(reasons);

    // assert
    assert.strictEqual(severity, expectedSkipSeverity);
  });
}

const companionSeverityCases = [
  {
    title: "keeps info when no companion is declared and neither companion is loaded",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "warns when only agents are declared and neither companion is loaded",
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "warns when only MCP is declared and neither companion is loaded",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "warns when both companions are declared and neither companion is loaded",
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "keeps info when no companion is declared and only MCP is loaded",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "warns when only agents are declared and only MCP is loaded",
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "keeps info when only MCP is declared and loaded",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "warns when agents are also declared but only MCP is loaded",
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "keeps info when no companion is declared and only agents are loaded",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "keeps info when only agents are declared and loaded",
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "warns when only MCP is declared and only agents are loaded",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "warns when MCP is also declared but only agents are loaded",
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "keeps info when no companion is declared and both companions are loaded",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "keeps info when only agents are declared and both companions are loaded",
    declaresAgents: true,
    declaresMcp: false,
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "keeps info when only MCP is declared and both companions are loaded",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "keeps info when both companions are declared and loaded",
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    // SEV-01 / WDEP-04: the workflows axis. The envelopes are written either
    // way, so the shortfall is a severity raise and never a failure.
    title: "raises to warning when workflows are declared and the host engine is absent",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: true,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: false,
    },
    expectedSeverity: "warning",
  },
  {
    title: "keeps info when workflows are declared and the host engine is loaded",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: true,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    // The third disjunct COMPOSES with the other two rather than replacing
    // them: two unloaded companions still reach warning through their own arms.
    title: "raises to warning for two unloaded companions while the host engine is loaded",
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: true,
    probe: {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "D-MB-07: keeps info for servers both implementations run under pi-mcp-adapter",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "both" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "D-MB-07: keeps info for servers both implementations run under Pi's built-in MCP",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "both" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "builtin",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "D-MB-07: warns for servers both implementations run with no MCP implementation",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "both" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "none",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "D-MB-07: warns for a server only pi-mcp-adapter runs under Pi's built-in MCP",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "builtin",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "D-MB-07: keeps info for a server only Pi's built-in MCP runs under it",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "builtin" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "builtin",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "info",
  },
  {
    title: "D-MB-07: warns for a server only Pi's built-in MCP runs under pi-mcp-adapter",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "builtin" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
  {
    title: "D-MB-07: warns for servers split between the implementations under pi-mcp-adapter",
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "split" },
    declaresWorkflows: false,
    probe: {
      piSubagentsLoaded: true,
      mcpImplementation: "adapter",
      workflowEngineLoaded: true,
    },
    expectedSeverity: "warning",
  },
] as const;

for (const {
  title,
  declaresAgents,
  declaresMcp,
  declaresWorkflows,
  probe,
  expectedSeverity,
} of companionSeverityCases) {
  test(title, () => {
    // arrange
    const expectedCompanionSeverity = expectedSeverity;

    // act
    const severity = companionSeverity({ declaresAgents, declaresMcp, declaresWorkflows }, probe);

    // assert
    assert.strictEqual(severity, expectedCompanionSeverity);
  });
}

const malformedReasonCases = [
  {
    title: "returns no malformed reasons when degraded kinds are absent",
    kinds: undefined,
    expectedReasons: [],
  },
  {
    title: "returns no malformed reasons for an empty degraded-kind list",
    kinds: [],
    expectedReasons: [],
  },
  {
    title: "maps a degraded skill to its failure reason",
    kinds: ["skill"],
    expectedReasons: ["malformed skill"],
  },
  {
    title: "maps a degraded command to its failure reason",
    kinds: ["command"],
    expectedReasons: ["malformed command"],
  },
  {
    title: "maps adjacent degraded kinds in canonical skill-before-command order",
    kinds: ["skill", "command"],
    expectedReasons: ["malformed skill", "malformed command"],
  },
  {
    title: "keeps canonical malformed-reason order for reversed degraded kinds",
    kinds: ["command", "skill"],
    expectedReasons: ["malformed skill", "malformed command"],
  },
  {
    title: "deduplicates equal degraded kinds without changing canonical order",
    kinds: ["skill", "command", "skill", "command"],
    expectedReasons: ["malformed skill", "malformed command"],
  },
] as const;

for (const { title, kinds, expectedReasons } of malformedReasonCases) {
  test(title, () => {
    // arrange
    const expectedMalformedReasons = [...expectedReasons];

    // act
    const malformedReasons = malformedReasonsForKinds(kinds);

    // assert
    assert.deepStrictEqual(malformedReasons, expectedMalformedReasons);
  });
}

void ("engines mismatch" satisfies FailureReason);
// @ts-expect-error D-CPL5-09: an explicit removal succeeds.
void ("removed from marketplace" satisfies FailureReason);
// @ts-expect-error D-CPL5-09: a rename succeeds.
void ("renamed" satisfies FailureReason);
