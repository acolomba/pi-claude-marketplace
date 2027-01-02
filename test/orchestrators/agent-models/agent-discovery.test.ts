import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  isPluginAgent,
  pluginAgentPrompt,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-discovery.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { plainRow, writeIndex } from "../../bridges/agents/agent-grant-seeds.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { pluginRecord, seedState, stateFor } from "../scope-state-seeds.ts";

import type { AgentContext } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-discovery.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

const HEADER =
  "Use the subagent tool to delegate to these plugin agents.\n" +
  "To name a single plugin run, give it a unique label such as reviewer. " +
  "Leave agentScope, cwd and machine unset. Use 1 to 80 characters, including one outside 0-9, a-f, A-F and hyphens. " +
  "In this session use that label as id with subagent_steer while running or subagent_resume after completion.";

async function install(
  locations: ScopedLocations,
  description: string,
  { enabled = true, name = "demo:plain", earlier = false } = {},
) {
  const generatedName = "pi-claude-marketplace-demo-plain";
  const target = path.join(locations.agentsDir, `${generatedName}.md`);
  const record = pluginRecord("/demo", enabled);
  record.resources.agents = [generatedName];
  await seedState(
    locations.extensionRoot,
    stateFor(locations.scope, locations.cwd, { demo: record }),
  );
  const row = {
    ...plainRow(target),
    marketplace: "catalog",
    declaredName: earlier ? undefined : name,
  };
  await writeIndex(locations, [row]);
  await mkdir(locations.agentsDir, { recursive: true });
  await writeFile(
    target,
    [
      "---",
      `name: ${name}`,
      `description: ${description}`,
      "provenance:",
      "  generatedBy: pi-claude-marketplace",
      "---",
      "Private agent instructions.",
    ].join("\n"),
  );
  return row;
}

describe("pluginAgentPrompt", () => {
  test("a trusted project can hide a user agent for the current provider", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-override-");
    await install(locationsFor("user", cwd), "User");
    const project = locationsFor("project", cwd);
    await mkdir(project.scopeRoot);
    await writeFile(
      path.join(project.scopeRoot, "settings.json"),
      JSON.stringify({
        subagents: { agentOverridesByProvider: { faux: { "demo:plain": { disabled: true } } } },
      }),
    );
    const model = { provider: "faux" };

    // act
    const trusted = await pluginAgentPrompt("@agent-demo:plain", {
      cwd,
      model,
      isProjectTrusted: () => true,
    });
    const untrusted = await pluginAgentPrompt("Help.", {
      cwd,
      model,
      isProjectTrusted: () => false,
    });

    // assert
    assert.equal(trusted, undefined);
    assert.equal(untrusted, HEADER + '\n{"name":"demo:plain","description":"User"}');
  });

  test("shows a nested agent and delegates a repeated mention once without copying the message", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-mention-");
    await install(locationsFor("user", cwd), 'Review "config"', { name: "team:demo:review:plain" });
    const prompt = "Ask @agent-team:demo:review:plain, then @agent-team:demo:review:plain again.";

    // act
    const guidance = await pluginAgentPrompt(prompt, { cwd, isProjectTrusted: () => false });

    // assert
    assert.equal(
      guidance,
      [
        HEADER,
        '{"name":"team:demo:review:plain","description":"Review \\"config\\""}',
        'The user requested team:demo:review:plain. Call subagent with agent "team:demo:review:plain" and a task based on the full message.',
      ].join("\n"),
    );
  });

  test("lists a user agent from an earlier install without treating a partial name or email as a mention", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-email-");
    await install(locationsFor("user", cwd), "User", { earlier: true });
    await install(locationsFor("project", cwd), "Project");

    // act
    const guidance = await pluginAgentPrompt("a@agent-demo:plain @agent-demo:plain-old", {
      cwd,
      isProjectTrusted: () => false,
    });

    // assert
    assert.equal(guidance, HEADER + '\n{"name":"demo:plain","description":"User"}');
  });

  test("lists only the trusted project's winner when both scopes provide the same name", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-winner-");
    await install(locationsFor("user", cwd), "User");
    await install(locationsFor("project", cwd), "Project");
    const folder = path.join(cwd, "src");
    await mkdir(folder);

    // act
    const guidance = await pluginAgentPrompt("Help.", {
      cwd: folder,
      isProjectTrusted: () => true,
    });

    // assert
    assert.equal(guidance, HEADER + '\n{"name":"demo:plain","description":"Project"}');
  });

  test("leaves out a user plugin that the project disables", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-disabled-");
    await install(locationsFor("user", cwd), "User");
    const project = locationsFor("project", cwd);
    await mkdir(project.scopeRoot);
    await writeFile(project.baseConfigJsonPath, '{"plugins":{"demo@catalog":{"enabled":false}}}');

    // act
    const guidance = await pluginAgentPrompt("@agent-demo:plain", {
      cwd,
      isProjectTrusted: () => true,
    });

    // assert
    assert.equal(guidance, undefined);
  });

  test("a corrupt user index leaves the trusted project's agent available", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-index-");
    const user = locationsFor("user", cwd);
    await install(user, "User");
    await writeFile(user.agentsIndexPath, "{");
    await install(locationsFor("project", cwd), "Project");

    // act
    const guidance = await pluginAgentPrompt("Help.", { cwd, isProjectTrusted: () => true });

    // assert
    assert.equal(guidance, HEADER + '\n{"name":"demo:plain","description":"Project"}');
  });
});

describe("isPluginAgent", () => {
  test("a trusted agent is available by its scoped name until the user excludes its directory", async (t) => {
    // arrange
    const { cwd, agentDir } = await createHermeticEnvironment(t, "agent-settings-");
    await install(locationsFor("user", cwd), "User");
    const ctx: AgentContext = { cwd, isProjectTrusted: () => true };

    // act
    const enabled = await isPluginAgent("demo:plain", ctx);
    await writeFile(
      path.join(agentDir, "settings.json"),
      '{"subagents":{"agentExcludeDirs":["agents"]}}',
    );
    const excluded = await isPluginAgent("demo:plain", ctx);

    // assert
    assert.equal(enabled, true);
    assert.equal(excluded, false);
  });

  test("refuses a plugin that is disabled in the installation record", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-off-");
    await install(locationsFor("user", cwd), "User", { enabled: false });

    // act
    const enabled = await isPluginAgent("demo:plain", { cwd, isProjectTrusted: () => false });

    // assert
    assert.equal(enabled, false);
  });

  test("refuses to guess the winning file when settings cannot be read", async (t) => {
    // arrange
    const { cwd, agentDir } = await createHermeticEnvironment(t, "agent-config-");
    await install(locationsFor("user", cwd), "User");
    await writeFile(path.join(agentDir, "settings.json"), "{");

    // act
    const enabled = await isPluginAgent("demo:plain", { cwd, isProjectTrusted: () => false });

    // assert
    assert.equal(enabled, false);
  });

  test("a link to a generated file outside the scope cannot supply an agent", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-link-");
    const user = locationsFor("user", cwd);
    const project = locationsFor("project", cwd);
    const row = await install(project, "Project");
    await mkdir(user.agentsDir);
    const targetPath = path.join(user.agentsDir, `${row.generatedName}.md`);
    await symlink(row.targetPath, targetPath);
    const record = pluginRecord("/demo", true);
    record.resources.agents = [row.generatedName];
    await seedState(user.extensionRoot, stateFor("user", cwd, { demo: record }));
    await writeIndex(user, [{ ...row, targetPath }]);

    // act
    const enabled = await isPluginAgent("demo:plain", { cwd, isProjectTrusted: () => false });

    // assert
    assert.equal(enabled, false);
  });

  for (const changes of [
    { marketplace: "other" },
    { plugin: "other" },
    { generatedName: "other" },
    { declaredName: "demo:other" },
    { targetPath: "/different/plain.md" },
  ]) {
    test(`ignores an index row with the wrong ${Object.keys(changes).join("")}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "agent-owner-");
      const user = locationsFor("user", cwd);
      const row = await install(user, "User");
      await writeIndex(user, [{ ...row, ...changes }]);

      // act
      const enabled = await isPluginAgent("demo:plain", { cwd, isProjectTrusted: () => false });

      // assert
      assert.equal(enabled, false);
    });
  }
});
