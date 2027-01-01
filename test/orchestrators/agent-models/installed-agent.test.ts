import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  agentFileModel,
  AgentsIndexUnreadError,
  DroppedRowError,
  findInstalledAgent,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { plainRow, writeIndex } from "../../bridges/agents/agent-grant-seeds.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { AgentsIndexRow } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";

const PLAIN = "pi-claude-marketplace-demo-plain";

function rowOf(
  targetPath: string,
  members: Partial<Pick<AgentsIndexRow, "generatedName" | "originalModel" | "warnings">> = {},
): AgentsIndexRow {
  return { ...plainRow(targetPath), ...members };
}

describe("findInstalledAgent", () => {
  for (const [declaredName, generatedName] of [
    ["tools:helper", "pi-claude-marketplace-tools-helper"],
    ["team:demo:helper", "pi-claude-marketplace-team:demo-helper"],
    ["team:demo:review:helper", "pi-claude-marketplace-team:demo-review-helper"],
  ] as const) {
    test(`finds ${declaredName} by its declared name and file name alone`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "installed-agent-prefix-");
      const locations = locationsFor("user", cwd);
      const row = {
        ...plainRow("/agents/helper.md"),
        plugin: "acme",
        sourceAgent: "helper",
        declaredName,
        generatedName,
        originalModel: "haiku",
      };
      await writeIndex(locations, [row]);
      const context = { cwd, projectTrusted: true };

      // act
      const declared = await findInstalledAgent(declaredName, context);
      const alias = await findInstalledAgent(generatedName, context);
      const entry = await findInstalledAgent("acme:helper", context);

      // assert
      assert.deepStrictEqual(declared?.row, row);
      assert.deepStrictEqual(alias?.row, row);
      assert.strictEqual(entry, undefined);
    });
  }

  for (const name of ["demo:plain", PLAIN]) {
    test(`D-CPL4-05: the name ${name} finds the agent of the user scope`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
      const locations = locationsFor("user", cwd);
      await writeIndex(locations, [rowOf("/agents/plain.md", { originalModel: "haiku" })]);

      // act
      const found = await findInstalledAgent(name, { cwd, projectTrusted: true });

      // assert
      assert.strictEqual(found?.row.targetPath, "/agents/plain.md");
      assert.strictEqual(found.locations.agentsDir, locations.agentsDir);
      assert.deepStrictEqual(agentFileModel(found.row), { kind: "value", value: "haiku" });
    });
  }

  for (const { projectTrusted, target } of [
    { projectTrusted: true, target: "/project/plain.md" },
    { projectTrusted: false, target: "/user/plain.md" },
  ]) {
    test(`D-LOC-01: with the project trusted ${String(projectTrusted)}, the agent is ${target}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
      await writeIndex(locationsFor("user", cwd), [rowOf("/user/plain.md")]);
      await writeIndex(locationsFor("project", cwd), [rowOf("/project/plain.md")]);

      // act
      const found = await findInstalledAgent("demo:plain", { cwd, projectTrusted });

      // assert
      assert.strictEqual(found?.row.targetPath, target);
    });
  }

  for (const { words, projectRows, target } of [
    { words: "the agent of the project", projectRows: true, target: "/project/plain.md" },
    { words: "no agent of the user", projectRows: false, target: undefined },
  ]) {
    test(`D-CPL4-04: a start without the user's agents finds ${words}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
      await writeIndex(locationsFor("user", cwd), [rowOf("/user/plain.md")]);
      await writeIndex(
        locationsFor("project", cwd),
        projectRows ? [rowOf("/project/plain.md")] : [],
      );

      // act
      const found = await findInstalledAgent("demo:plain", {
        cwd,
        projectTrusted: true,
        userScope: false,
      });

      // assert
      assert.strictEqual(found?.row.targetPath, target);
    });
  }

  test("D-SI-01: a project whose folder is the agent folder has the agent of the user scope", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
    const project = locationsFor("project", cwd);
    await writeIndex(project, [rowOf("/shared/plain.md")]);
    process.env.PI_CODING_AGENT_DIR = path.join(cwd, ".pi");

    // act
    const found = await findInstalledAgent("demo:plain", { cwd, projectTrusted: true });

    // assert
    assert.strictEqual(found?.locations.scope, "user");
  });

  test("D-CF4-01: the name of a nested agent finds its own row", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
    await writeIndex(locationsFor("user", cwd), [
      rowOf("/agents/plain.md"),
      rowOf("/agents/nested.md", {
        generatedName: "pi-claude-marketplace-demo-review-plain",
      }),
    ]);

    // act
    const found = await findInstalledAgent("demo:review:plain", { cwd, projectTrusted: true });

    // assert
    assert.strictEqual(found?.row.targetPath, "/agents/nested.md");
  });

  for (const name of ["reviewer", "demo:other", "demo:..:plain"]) {
    test(`D-CPL4-05: the name ${name} finds no agent`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
      await writeIndex(locationsFor("user", cwd), [rowOf("/agents/plain.md")]);

      // act
      const found = await findInstalledAgent(name, { cwd, projectTrusted: true });

      // assert
      assert.strictEqual(found, undefined);
    });
  }

  test("AG-4: an index with a dropped row that does not hold the name throws", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
    await writeIndex(locationsFor("user", cwd), [{ plugin: "demo" }]);

    // act
    const act = findInstalledAgent("demo:plain", { cwd, projectTrusted: true });

    // assert
    await assert.rejects(act, (error: unknown) => {
      assert.ok(error instanceof DroppedRowError);
      assert.strictEqual(error.name, "DroppedRowError");
      assert.strictEqual(error.message, "the user scope's agents index holds a dropped row");
      return true;
    });
  });

  test("D-CPL4-05: an index that is no JSON throws", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "installed-agent-");
    const { extensionRoot } = locationsFor("user", cwd);
    await mkdir(extensionRoot, { recursive: true });
    await writeFile(path.join(extensionRoot, "agents-index.json"), "{");

    // act
    const act = findInstalledAgent("demo:plain", { cwd, projectTrusted: true });

    // assert
    await assert.rejects(act, (error: unknown) => {
      assert.ok(error instanceof AgentsIndexUnreadError);
      assert.strictEqual(error.scope, "user");
      assert.ok(error.cause instanceof TypeError);
      return true;
    });
  });
});

describe("agentFileModel", () => {
  for (const { words, members, expected } of [
    { words: "no value", members: {}, expected: { kind: "none" } },
    { words: "inherit", members: { originalModel: " Inherit " }, expected: { kind: "session" } },
    {
      words: "a word",
      members: { originalModel: "Opus" },
      expected: { kind: "value", value: "Opus" },
    },
  ]) {
    test(`D-CPL-08: ${words} of the plugin gives the kind ${expected.kind}`, () => {
      // act
      const model = agentFileModel(rowOf("/agents/plain.md", members));

      // assert
      assert.deepStrictEqual(model, expected);
    });
  }

  for (const { originalModel, expected } of [
    { originalModel: "gpt-5", expected: { kind: "none" } },
    { originalModel: " openai/gpt-5 ", expected: { kind: "none" } },
    { originalModel: "fable", expected: { kind: "value", value: "fable" } },
    { originalModel: " Opus ", expected: { kind: "value", value: " Opus " } },
  ]) {
    test(`D-CPL4-07: the value ${originalModel} that an earlier release did not know gives the kind ${expected.kind}`, () => {
      // arrange
      const warnings = [
        "source description was missing or empty -- using fallback",
        `unknown model "${originalModel}" -- omitted from generated frontmatter`,
      ];

      // act
      const model = agentFileModel(rowOf("/agents/plain.md", { originalModel, warnings }));

      // assert
      assert.deepStrictEqual(model, expected);
    });
  }
});
