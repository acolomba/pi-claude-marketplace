import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { listedToolNames as definingListedToolNames } from "../../../extensions/pi-claude-marketplace/bridges/agents/convert.ts";
import { discoverPluginAgents as definingDiscoverPluginAgents } from "../../../extensions/pi-claude-marketplace/bridges/agents/discover.ts";
import {
  needsAgentRewrite as definingNeedsAgentRewrite,
  outdatedAgents as definingOutdatedAgents,
  rewriteAgents as definingRewriteAgents,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts";
import {
  abortPreparedAgents,
  assertAgentCommitTargets,
  assertAgentTargetsFree,
  commitPreparedAgents,
  discoverPluginAgents,
  grantNoticesAfterSave,
  listedToolNames,
  leftOutNotices,
  needsAgentRewrite,
  outdatedAgents,
  prepareStagePluginAgents,
  rewriteAgents,
  unstagePluginAgents,
  withToldGrants,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/index.ts";
import {
  grantNoticesAfterSave as definingGrantNoticesAfterSave,
  leftOutNotices as definingLeftOutNotices,
  withToldGrants as definingWithToldGrants,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts";
import {
  abortPreparedAgents as definingAbortPreparedAgents,
  assertAgentCommitTargets as definingAssertAgentCommitTargets,
  commitPreparedAgents as definingCommitPreparedAgents,
  prepareStagePluginAgents as definingPrepareStagePluginAgents,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/stage.ts";
import { assertAgentTargetsFree as definingAssertAgentTargetsFree } from "../../../extensions/pi-claude-marketplace/bridges/agents/target-check.ts";
import { unstagePluginAgents as definingUnstagePluginAgents } from "../../../extensions/pi-claude-marketplace/bridges/agents/unstage.ts";

import type {
  AgentOptionsLookup as DefiningAgentOptionsLookup,
  AgentRewriteInput as DefiningAgentRewriteInput,
  MemoryServersLookup as DefiningMemoryServersLookup,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts";
import type * as AgentsBarrel from "../../../extensions/pi-claude-marketplace/bridges/agents/index.ts";
import type {
  AgentOptionsLookup as BarrelAgentOptionsLookup,
  AgentRewriteInput as BarrelAgentRewriteInput,
  MemoryServersLookup as BarrelMemoryServersLookup,
  PreparedAgentsStaging as BarrelPreparedAgentsStaging,
} from "../../../extensions/pi-claude-marketplace/bridges/agents/index.ts";
import type { PreparedAgentsStaging as DefiningPreparedAgentsStaging } from "../../../extensions/pi-claude-marketplace/bridges/agents/types.ts";

type Same<Left, Right> = [Left] extends [Right] ? ([Right] extends [Left] ? true : false) : false;
type PreparedAgentsNoop = Extract<BarrelPreparedAgentsStaging, { kind: "noop" }>;
type PreparedAgentsStaged = Extract<BarrelPreparedAgentsStaging, { kind: "staged" }>;

void (true satisfies Same<BarrelAgentOptionsLookup, DefiningAgentOptionsLookup>);
void (true satisfies Same<BarrelAgentRewriteInput, DefiningAgentRewriteInput>);
void (true satisfies Same<BarrelMemoryServersLookup, DefiningMemoryServersLookup>);
void (true satisfies Same<BarrelPreparedAgentsStaging, DefiningPreparedAgentsStaging>);
void (true satisfies Same<PreparedAgentsNoop["kind"], "noop">);
void (true satisfies Same<PreparedAgentsStaged["kind"], "staged">);
void ({
  kind: "noop",
  result: { stagedNames: [], recorded: [], warnings: [], failed: [], notices: [] },
} satisfies BarrelPreparedAgentsStaging);

// @ts-expect-error staging internals require narrowing to the staged handle
void ("/staging" satisfies BarrelPreparedAgentsStaging["stagingDir"]);
// @ts-expect-error an agent preparation handle has a closed discriminant set
void ({ kind: "missing" } satisfies BarrelPreparedAgentsStaging);
// @ts-expect-error the barrel keeps the staged implementation type private
void ({} satisfies { readonly retired?: AgentsBarrel.PreparedAgentsStaged });
// @ts-expect-error the barrel does not export the internal marker prefix
void ({} satisfies { readonly retired?: typeof AgentsBarrel.GENERATED_AGENT_PREFIX });
// @ts-expect-error the barrel keeps the current marker in its defining module
void ({} satisfies { readonly retired?: typeof AgentsBarrel.GENERATED_AGENT_MARKER });

describe("abortPreparedAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedAbortPreparedAgents = definingAbortPreparedAgents;

    // act
    const agentsAbortPreparedAgents = abortPreparedAgents;

    // assert
    assert.strictEqual(agentsAbortPreparedAgents, expectedAbortPreparedAgents);
  });
});

describe("assertAgentCommitTargets", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedAssertAgentCommitTargets = definingAssertAgentCommitTargets;

    // act
    const agentsAssertAgentCommitTargets = assertAgentCommitTargets;

    // assert
    assert.strictEqual(agentsAssertAgentCommitTargets, expectedAssertAgentCommitTargets);
  });
});

describe("assertAgentTargetsFree", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedAssertAgentTargetsFree = definingAssertAgentTargetsFree;

    // act
    const agentsAssertAgentTargetsFree = assertAgentTargetsFree;

    // assert
    assert.strictEqual(agentsAssertAgentTargetsFree, expectedAssertAgentTargetsFree);
  });
});

describe("commitPreparedAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedCommitPreparedAgents = definingCommitPreparedAgents;

    // act
    const agentsCommitPreparedAgents = commitPreparedAgents;

    // assert
    assert.strictEqual(agentsCommitPreparedAgents, expectedCommitPreparedAgents);
  });
});

describe("discoverPluginAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedDiscoverPluginAgents = definingDiscoverPluginAgents;

    // act
    const agentsDiscoverPluginAgents = discoverPluginAgents;

    // assert
    assert.strictEqual(agentsDiscoverPluginAgents, expectedDiscoverPluginAgents);
  });
});

describe("grantNoticesAfterSave", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedGrantNoticesAfterSave = definingGrantNoticesAfterSave;

    // act
    const agentsGrantNoticesAfterSave = grantNoticesAfterSave;

    // assert
    assert.strictEqual(agentsGrantNoticesAfterSave, expectedGrantNoticesAfterSave);
  });
});

describe("leftOutNotices", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedLeftOutNotices = definingLeftOutNotices;

    // act
    const agentsLeftOutNotices = leftOutNotices;

    // assert
    assert.strictEqual(agentsLeftOutNotices, expectedLeftOutNotices);
  });
});

describe("withToldGrants", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedWithToldGrants = definingWithToldGrants;

    // act
    const agentsWithToldGrants = withToldGrants;

    // assert
    assert.strictEqual(agentsWithToldGrants, expectedWithToldGrants);
  });
});

describe("needsAgentRewrite", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedNeedsAgentRewrite = definingNeedsAgentRewrite;

    // act
    const agentsNeedsAgentRewrite = needsAgentRewrite;

    // assert
    assert.strictEqual(agentsNeedsAgentRewrite, expectedNeedsAgentRewrite);
  });
});

describe("outdatedAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedOutdatedAgents = definingOutdatedAgents;

    // act
    const agentsOutdatedAgents = outdatedAgents;

    // assert
    assert.strictEqual(agentsOutdatedAgents, expectedOutdatedAgents);
  });
});

describe("prepareStagePluginAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedPrepareStagePluginAgents = definingPrepareStagePluginAgents;

    // act
    const agentsPrepareStagePluginAgents = prepareStagePluginAgents;

    // assert
    assert.strictEqual(agentsPrepareStagePluginAgents, expectedPrepareStagePluginAgents);
  });
});

describe("rewriteAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedRewriteAgents = definingRewriteAgents;

    // act
    const agentsRewriteAgents = rewriteAgents;

    // assert
    assert.strictEqual(agentsRewriteAgents, expectedRewriteAgents);
  });
});

describe("listedToolNames", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedListedToolNames = definingListedToolNames;

    // act
    const agentsListedToolNames = listedToolNames;

    // assert
    assert.strictEqual(agentsListedToolNames, expectedListedToolNames);
  });
});

describe("unstagePluginAgents", () => {
  test("re-exports the defining binding", () => {
    // arrange
    const expectedUnstagePluginAgents = definingUnstagePluginAgents;

    // act
    const agentsUnstagePluginAgents = unstagePluginAgents;

    // assert
    assert.strictEqual(agentsUnstagePluginAgents, expectedUnstagePluginAgents);
  });
});
