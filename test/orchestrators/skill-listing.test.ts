import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { applySkillListing as listingHandler } from "../../extensions/pi-claude-marketplace/orchestrators/skill-listing.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { piModel } from "../platform/pi-model-seed.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import type {
  BeforeAgentStartEvent,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

const applySkillListing = listingHandler((_prompt, model) => model);

type Skill = BeforeAgentStartEvent["systemPromptOptions"]["skills"][number];
type Branch = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;

function listed(root: string, name: string, description: string): Skill {
  const baseDir = path.join(root, "pi-claude-marketplace", "resources", "skills", name);
  const filePath = path.join(baseDir, "SKILL.md");
  return {
    name,
    description,
    baseDir,
    filePath,
    disableModelInvocation: false,
    sourceInfo: { path: filePath, source: "extension", scope: "user", origin: "top-level" },
  };
}

async function session(t: TestContext) {
  const { cwd, agentDir } = await createHermeticEnvironment(t, "skill-listing-");
  restoreEnvironmentAfter(t, ["SLASH_COMMAND_TOOL_CHAR_BUDGET"]);
  delete process.env.SLASH_COMMAND_TOOL_CHAR_BUDGET;
  const branch: Branch = [];
  const ctx = {
    cwd,
    model: piModel(false),
    isProjectTrusted: () => false,
    sessionManager: { getBranch: () => branch },
  };
  return { ctx, branch, agentDir };
}

test("leaves an empty listing alone", async (t) => {
  // arrange
  const { ctx } = await session(t);
  const systemPromptOptions = { skills: [] };

  // act
  await applySkillListing({ systemPromptOptions, messageType: "custom" }, ctx);

  // assert
  assert.deepStrictEqual(systemPromptOptions, { skills: [] });
});

test("the default cap applies only to visible marketplace skills", async (t) => {
  // arrange
  const { ctx, agentDir } = await session(t);
  const long = "x".repeat(1537);
  const skill = listed(agentDir, "sample", long);
  const hidden = { ...listed(agentDir, "hidden", long), disableModelInvocation: true };
  const native = listed(ctx.cwd, "other", long);
  const systemPromptOptions = { skills: [{ ...native }, skill, { ...hidden }] };

  // act
  await applySkillListing({ systemPromptOptions, messageType: "custom" }, ctx);

  // assert
  assert.deepStrictEqual(systemPromptOptions.skills, [
    native,
    { ...skill, description: "x".repeat(1536) },
    hidden,
  ]);
  assert.strictEqual(skill.description, long);
});

test("a trusted project can raise the description cap and set the context share", async (t) => {
  // arrange
  const { ctx, agentDir } = await session(t);
  const project = path.join(ctx.cwd, ".pi");
  await mkdir(project);
  await writeFile(
    path.join(project, "claude-plugins.json"),
    '{"skillListingMaxDescChars":2000,"skillListingBudgetFraction":0.5}',
  );
  const skill = listed(project, "s", "a".repeat(2010));
  const other = listed(agentDir, "b", "b".repeat(1800));
  const systemPromptOptions = { skills: [skill, other] };

  // act
  await applySkillListing(
    { systemPromptOptions, messageType: "custom" },
    { ...ctx, isProjectTrusted: () => true, model: { ...ctx.model, contextWindow: 4000 } },
  );

  // assert
  assert.deepStrictEqual(systemPromptOptions.skills, [
    { ...skill, description: "a".repeat(2000) },
    other,
  ]);
});

test("a tight budget drops the least invoked description and counts XML escapes", async (t) => {
  // arrange
  const { ctx, agentDir, branch } = await session(t);
  const frequent = listed(agentDir, "frequent", "f".repeat(600));
  const rare = listed(agentDir, "rare", "&".repeat(600));
  const systemPromptOptions = { skills: [{ ...frequent }, { ...rare }] };
  process.env.SLASH_COMMAND_TOOL_CHAR_BUDGET = "2600";
  const block = `<skill name="frequent" location="${frequent.filePath}">\nA task\n</skill>`;
  const entry = { id: "1", parentId: null, timestamp: "today" };
  branch.push(
    {
      ...entry,
      type: "message",
      message: {
        role: "user",
        content: [{ type: "image", data: "", mimeType: "image/png" }],
        timestamp: 0,
      },
    },
    { ...entry, type: "model_change", provider: "faux", modelId: "faux" },
    { ...entry, type: "message", message: { role: "system", content: "Hello", timestamp: 1 } },
    { ...entry, type: "message", message: { role: "user", content: "hello", timestamp: 2 } },
    { ...entry, type: "message", message: { role: "user", content: block, timestamp: 3 } },
    {
      ...entry,
      type: "message",
      message: {
        role: "user",
        content: [
          { type: "image", data: "", mimeType: "image/png" },
          { type: "text", text: block },
        ],
        timestamp: 4,
      },
    },
    {
      ...entry,
      type: "message",
      message: {
        role: "user",
        content: `<skill name="rare" location="${rare.filePath}">\nA task\n</skill>`,
        timestamp: 5,
      },
    },
  );

  // act
  await applySkillListing({ systemPromptOptions, messageType: "custom" }, ctx);

  // assert
  assert.deepStrictEqual(systemPromptOptions.skills, [frequent, { ...rare, description: "" }]);
});

test("an invalid fixed budget falls back to one percent of the model context", async (t) => {
  // arrange
  const { ctx, agentDir } = await session(t);
  const skill = listed(agentDir, "demo", "x".repeat(1400));
  const systemPromptOptions = { skills: [skill] };
  process.env.SLASH_COMMAND_TOOL_CHAR_BUDGET = "bad";

  // act
  await applySkillListing(
    { systemPromptOptions, messageType: "custom" },
    { ...ctx, model: { ...ctx.model, contextWindow: 30000 } },
  );

  // assert
  assert.deepStrictEqual(systemPromptOptions.skills, [{ ...skill, description: "" }]);
});

test("without a model the listing has an 8000 character budget and keeps the order of tied skills", async (t) => {
  // arrange
  const { ctx, agentDir } = await session(t);
  await writeFile(path.join(agentDir, "claude-plugins.json"), '{"skillListingMaxDescChars":6000}');
  const first = listed(agentDir, "first", "x".repeat(5000));
  const last = listed(agentDir, "last", "y".repeat(5000));
  const systemPromptOptions = { skills: [{ ...first }, { ...last }] };

  // act
  await applySkillListing(
    { systemPromptOptions, messageType: "custom" },
    { ...ctx, model: undefined },
  );

  // assert
  assert.deepStrictEqual(systemPromptOptions.skills, [{ ...first, description: "" }, last]);
});

test("the pending model sets the budget only for the typed turn", async (t) => {
  // arrange
  const { ctx, agentDir } = await session(t);
  const skill = listed(agentDir, "review", "x".repeat(1400));
  const typed = { skills: [skill] };
  const next = { skills: [skill] };
  const custom = { skills: [skill] };
  const handler = listingHandler((prompt, model) =>
    prompt === "review" ? { ...ctx.model, id: "small", contextWindow: 30000 } : model,
  );

  // act
  await handler({ messageType: "user", prompt: "review", systemPromptOptions: typed }, ctx);
  await handler({ messageType: "user", prompt: "Thanks.", systemPromptOptions: next }, ctx);
  await handler({ messageType: "custom", prompt: "review", systemPromptOptions: custom }, ctx);

  // assert
  assert.deepStrictEqual(typed.skills, [{ ...skill, description: "" }]);
  assert.deepStrictEqual(next.skills, [skill]);
  assert.deepStrictEqual(custom.skills, [skill]);
});
