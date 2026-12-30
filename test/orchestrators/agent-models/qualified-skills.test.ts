import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { readQualifiedSkillPreloads } from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/qualified-skills.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { pluginRecord, seedState, stateFor } from "../scope-state-seeds.ts";

import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

async function installBook(
  locations: ScopedLocations,
  skills: string[],
  enabled = true,
): Promise<void> {
  const record = pluginRecord("/plugins/book", enabled);
  await seedState(
    locations.extensionRoot,
    stateFor(locations.scope, locations.cwd, {
      catalogEntry: {
        ...record,
        manifestName: "book",
        resources: { ...record.resources, skills },
        userConfig: {
          mode: { type: "string", title: "Mode", description: "Mode.", default: "short" },
          token: { type: "string", title: "Token", description: "Token.", sensitive: true },
        },
      },
    }),
  );
}

async function stageSkill(
  locations: ScopedLocations,
  name: string,
  aliases: string[],
  body: string,
  fields = "description: Read this.",
  preload?: false,
): Promise<string> {
  const folder = path.join(locations.skillsTargetDir, name);
  await mkdir(folder, { recursive: true });
  const record = { names: aliases, pluginRoot: "/plugins/book", pluginData: "/data/book", preload };
  const text = `---\n${fields}\npi-claude-marketplace: ${JSON.stringify(record)}\n---\n${body}\n`;
  await writeFile(path.join(folder, "SKILL.md"), text);
  return folder;
}

test("reads the current files in request order, once per skill, with the owner's options", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-foreign-");
  const locations = locationsFor("user", cwd);
  await installBook(locations, ["book-one", "book-two"]);
  const first = await stageSkill(locations, "book-one", ["book:first", "book:one"], "First.");
  const second = await stageSkill(
    locations,
    "book-two",
    ["book:two"],
    "Use ${user_config.mode} and ${user_config.token}.",
  );
  const names = ["book:missing", "book:two", "book:first", "book:one"];

  // act
  const preloads = await readQualifiedSkillPreloads(
    names,
    { cwd, projectTrusted: false },
    "Review.",
  );

  // assert
  assert.strictEqual(
    preloads,
    [
      "Review.",
      `Base directory for this skill: ${second}\n\nUse short and [sensitive option 'token' not available in skill content].`,
      `Base directory for this skill: ${first}\n\nFirst.`,
    ].join("\n\n"),
  );
});

test("inserts foreign skills before local sections and appends any remaining skills", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-mixed-");
  const locations = locationsFor("user", cwd);
  await installBook(locations, ["book-one", "book-two"]);
  const first = await stageSkill(locations, "book-one", ["book:first", "book:one"], "First.");
  const second = await stageSkill(locations, "book-two", ["book:two"], "Second.");
  const local = "Base directory for this skill: /s/demo-one";
  const prompt = `Review.\n\n${local}\n\nLocal.`;
  const names = [
    "book:missing",
    "book:one",
    { before: local },
    "book:first",
    "book:two",
    { before: "Base directory for this skill: /s/removed" },
    null,
    {},
    { before: false },
    { before: "Local." },
  ];

  // act
  const result = await readQualifiedSkillPreloads(names, { cwd, projectTrusted: false }, prompt);

  // assert
  assert.strictEqual(
    result,
    [
      "Review.",
      `Base directory for this skill: ${first}\n\nFirst.`,
      local,
      "Local.",
      `Base directory for this skill: ${second}\n\nSecond.`,
    ].join("\n\n"),
  );
});

test("a trusted project can supply a skill that the user scope lacks", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-project-");
  const project = locationsFor("project", cwd);
  await installBook(project, ["book-one"]);
  const folder = await stageSkill(project, "book-one", ["book:one"], "Local.");
  const names = ["book:one"];

  // act
  const trusted = await readQualifiedSkillPreloads(names, { cwd, projectTrusted: true }, "Review.");
  const untrusted = await readQualifiedSkillPreloads(
    names,
    { cwd, projectTrusted: false },
    "Review.",
  );

  // assert
  assert.strictEqual(trusted, `Review.\n\nBase directory for this skill: ${folder}\n\nLocal.`);
  assert.strictEqual(untrusted, "Review.");
});

test("ignores missing, unmarked, hidden and linked skills and claims under another plugin's name", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-skip-");
  const locations = locationsFor("user", cwd);
  await installBook(locations, ["missing", "bare", "hidden", "link", "other", "fallback"]);
  const bare = await stageSkill(locations, "bare", [], "Bare.");
  await writeFile(path.join(bare, "SKILL.md"), "---\ndescription: Bare.\n---\nBare.");
  await stageSkill(
    locations,
    "hidden",
    ["book:hidden"],
    "Hidden.",
    "disable-model-invocation: true",
  );
  const external = await stageSkill(locations, "external", ["book:link"], "Secret.");
  await symlink(external, path.join(locations.skillsTargetDir, "link"), "dir");
  await stageSkill(locations, "other", ["other:claim"], "Other.");
  await stageSkill(
    locations,
    "fallback",
    ["book:fallback"],
    "Skipped.",
    "description: Fallback.",
    false,
  );
  const names = [
    "book:missing",
    "book:fallback",
    "book:bare",
    "book:hidden",
    "book:link",
    "other:claim",
  ];

  // act
  const preloads = await readQualifiedSkillPreloads(
    names,
    { cwd, projectTrusted: false },
    "Review.",
  );

  // assert
  assert.strictEqual(preloads, "Review.");
});

test("ignores a disabled plugin and an unreadable scope", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "agent-disabled-");
  const user = locationsFor("user", cwd);
  const project = locationsFor("project", cwd);
  await installBook(user, ["book-one"], false);
  await stageSkill(user, "book-one", ["book:one"], "Disabled.");
  await mkdir(project.extensionRoot, { recursive: true });
  await writeFile(project.stateJsonPath, "{");

  // act
  const preloads = await readQualifiedSkillPreloads(
    ["book:one"],
    { cwd, projectTrusted: true },
    "Review.",
  );

  // assert
  assert.strictEqual(preloads, "Review.");
});

for (const names of [undefined, [true, "plain"]]) {
  test(`skips a field without qualified names (${String(names)})`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "agent-no-skill-");

    // act
    const preloads = await readQualifiedSkillPreloads(
      names,
      { cwd, projectTrusted: false },
      "Review.",
    );

    // assert
    assert.strictEqual(preloads, "Review.");
  });
}
