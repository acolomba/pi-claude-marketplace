import assert from "node:assert/strict";
import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { aggregateDiscoveredResources } from "../../extensions/pi-claude-marketplace/orchestrators/discover.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { AggregateResourcesDiscoverError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, stateFor } from "./scope-state-seeds.ts";

import type { ScopedLocations } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { TestContext } from "node:test";

interface TestLocations {
  readonly root: string;
  readonly user: ScopedLocations;
  readonly project: ScopedLocations;
}

async function makeTestLocations(t: TestContext, prefix: string): Promise<TestLocations> {
  const { root } = await createHermeticEnvironment(t, prefix);

  return {
    root,
    user: locationsFor("user", root),
    project: locationsFor("project", path.join(root, "project")),
  };
}

async function stageSkill(locations: ScopedLocations, name: string): Promise<void> {
  const skillDirectory = path.join(locations.skillsTargetDir, name);
  await mkdir(skillDirectory, { recursive: true });
  await writeFile(
    path.join(skillDirectory, "SKILL.md"),
    `---
name: ${name}
---
body`,
  );
}

async function stagePrompt(locations: ScopedLocations, name: string): Promise<void> {
  await mkdir(locations.promptsTargetDir, { recursive: true });
  await writeFile(
    path.join(locations.promptsTargetDir, `${name}.md`),
    `# ${name}
`,
  );
}

async function writeRecord(locations: ScopedLocations, content: string): Promise<void> {
  await mkdir(locations.extensionRoot, { recursive: true });
  await writeFile(locations.stateJsonPath, content);
}

/** GEN-02: a record one generation past the one this build reads. */
const OTHER_GENERATION_RECORD = JSON.stringify({
  schemaVersion: STATE_SCHEMA_VERSION + 1,
  marketplaces: {},
});

function errorCode(cause: unknown): string | undefined {
  if (
    typeof cause !== "object" ||
    cause === null ||
    !("code" in cause) ||
    typeof cause.code !== "string"
  ) {
    return undefined;
  }

  return cause.code;
}

test("aggregateDiscoveredResources keeps scope order and sorts within each resource directory", async (t) => {
  // arrange
  const { user, project } = await makeTestLocations(t, "resources-discover-order-");
  await stageSkill(user, "zulu");
  await stageSkill(user, "alpha");
  await stageSkill(project, "aardvark");
  await stagePrompt(user, "zulu");
  await stagePrompt(user, "alpha");
  await stagePrompt(project, "aardvark");

  // act
  const discoveredResources = await aggregateDiscoveredResources(user, project);

  // assert
  assert.deepEqual(discoveredResources, {
    skillPaths: [
      path.join(user.skillsTargetDir, "alpha"),
      path.join(user.skillsTargetDir, "zulu"),
      path.join(project.skillsTargetDir, "aardvark"),
    ],
    promptPaths: [
      path.join(user.promptsTargetDir, "alpha.md"),
      path.join(user.promptsTargetDir, "zulu.md"),
      path.join(project.promptsTargetDir, "aardvark.md"),
    ],
  });
  assert.equal(Object.isFrozen(discoveredResources.skillPaths), true);
  assert.equal(Object.isFrozen(discoveredResources.promptPaths), true);
});

test("T-02-17: aggregateDiscoveredResources leaves out an untrusted project's skills and prompts", async (t) => {
  // arrange
  const { user, project } = await makeTestLocations(t, "resources-discover-untrusted-");
  await stageSkill(user, "alpha");
  await stageSkill(project, "aardvark");
  await stagePrompt(user, "alpha");
  await stagePrompt(project, "aardvark");

  // act
  const discoveredResources = await aggregateDiscoveredResources(user, undefined);

  // assert
  assert.deepEqual(discoveredResources, {
    skillPaths: [path.join(user.skillsTargetDir, "alpha")],
    promptPaths: [path.join(user.promptsTargetDir, "alpha.md")],
  });
});

for (const skipped of ["user", "project"] as const) {
  test(`GEN-02: aggregateDiscoveredResources still offers what a ${skipped} scope of another generation staged`, async (t) => {
    // arrange
    const locations = await makeTestLocations(t, `resources-discover-generation-${skipped}-`);
    const { user, project } = locations;
    const other = locations[skipped];
    await writeRecord(other, OTHER_GENERATION_RECORD);
    await stageSkill(user, "alpha");
    await stageSkill(project, "aardvark");
    await stagePrompt(user, "alpha");
    await stagePrompt(project, "aardvark");

    // act
    const discoveredResources = await aggregateDiscoveredResources(user, project);

    // assert
    assert.deepEqual(discoveredResources, {
      skillPaths: [
        path.join(user.skillsTargetDir, "alpha"),
        path.join(project.skillsTargetDir, "aardvark"),
      ],
      promptPaths: [
        path.join(user.promptsTargetDir, "alpha.md"),
        path.join(project.promptsTargetDir, "aardvark.md"),
      ],
    });
    assert.equal(await readFile(other.stateJsonPath, "utf8"), OTHER_GENERATION_RECORD);
  });
}

for (const { record, content } of [
  { record: "is not valid JSON", content: "{not json" },
  {
    record: "fails schema validation",
    content: JSON.stringify({
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {
        catalog: {
          name: "catalog",
          scope: "user",
          source: { kind: "path", raw: "./catalog", logical: "./catalog" },
          addedFromCwd: "/work",
          manifestPath: "/work/catalog/.claude-plugin/marketplace.json",
          marketplaceRoot: "/work/catalog",
          plugins: {},
          lastSuccessfulManifest: 42,
        },
      },
    }),
  },
]) {
  test(`D-BG-705: aggregateDiscoveredResources leaves out a user scope whose record ${record}`, async (t) => {
    // arrange
    const { user, project } = await makeTestLocations(t, "resources-discover-unreadable-user-");
    await writeRecord(user, content);
    await stageSkill(user, "alpha");
    await stageSkill(project, "aardvark");
    await stagePrompt(user, "alpha");
    await stagePrompt(project, "aardvark");

    // act
    const discoveredResources = await aggregateDiscoveredResources(user, project);

    // assert
    assert.deepEqual(discoveredResources, {
      skillPaths: [path.join(project.skillsTargetDir, "aardvark")],
      promptPaths: [path.join(project.promptsTargetDir, "aardvark.md")],
    });
    assert.equal(await readFile(user.stateJsonPath, "utf8"), content);
  });
}

test("aggregateDiscoveredResources excludes hidden, nonmatching, nondirectory, and symlink entries", async (t) => {
  // arrange
  const { root, user, project } = await makeTestLocations(t, "resources-discover-filter-");
  await stageSkill(user, "visible-skill");
  await stageSkill(user, ".hidden-skill");
  await writeFile(path.join(user.skillsTargetDir, "regular-file"), "not a skill directory");

  await mkdir(path.join(user.skillsTargetDir, "missing-skill-file"), { recursive: true });
  await mkdir(path.join(user.skillsTargetDir, "skill-file-directory", "SKILL.md"), {
    recursive: true,
  });

  const linkedSkillFileSource = path.join(root, "linked-skill-file-source.md");
  const skillFileLinkDirectory = path.join(user.skillsTargetDir, "skill-file-link");
  await writeFile(linkedSkillFileSource, "linked skill body");
  await mkdir(skillFileLinkDirectory, { recursive: true });
  await symlink(linkedSkillFileSource, path.join(skillFileLinkDirectory, "SKILL.md"), "file");

  const linkedSkillDirectorySource = path.join(user.skillsTargetDir, ".linked-skill-source");
  await stageSkill(user, ".linked-skill-source");
  await symlink(
    linkedSkillDirectorySource,
    path.join(user.skillsTargetDir, "linked-skill-directory"),
    "junction",
  );

  await stagePrompt(user, "visible-prompt");
  await stagePrompt(user, ".hidden-prompt");
  await writeFile(path.join(user.promptsTargetDir, "wrong-extension.txt"), "not markdown");
  await mkdir(path.join(user.promptsTargetDir, "prompt-directory.md"));
  const linkedPromptSource = path.join(user.promptsTargetDir, ".linked-prompt-source.md");
  await writeFile(linkedPromptSource, "linked prompt body");
  await symlink(linkedPromptSource, path.join(user.promptsTargetDir, "linked-prompt.md"), "file");

  // act
  const discoveredResources = await aggregateDiscoveredResources(user, project);

  // assert
  assert.deepEqual(discoveredResources, {
    skillPaths: [path.join(user.skillsTargetDir, "visible-skill")],
    promptPaths: [path.join(user.promptsTargetDir, "visible-prompt.md")],
  });
});

test("aggregateDiscoveredResources soft-skips missing resource directories", async (t) => {
  // arrange
  const { user, project } = await makeTestLocations(t, "resources-discover-missing-");

  // act
  const discoveredResources = await aggregateDiscoveredResources(user, project);

  // assert
  assert.deepEqual(discoveredResources, { skillPaths: [], promptPaths: [] });
  assert.equal(Object.isFrozen(discoveredResources.skillPaths), true);
  assert.equal(Object.isFrozen(discoveredResources.promptPaths), true);
});

test("aggregateDiscoveredResources soft-skips resource paths below a regular file", async (t) => {
  // arrange
  const { user, project } = await makeTestLocations(t, "resources-discover-not-directory-");
  await mkdir(user.extensionRoot, { recursive: true });
  await writeFile(path.dirname(user.skillsTargetDir), "not a resource directory");

  // act
  const discoveredResources = await aggregateDiscoveredResources(user, project);

  // assert
  assert.deepEqual(discoveredResources, { skillPaths: [], promptPaths: [] });
});

test("aggregateDiscoveredResources aggregates all four hard read failures in traversal order", async (t) => {
  // arrange
  const { root, user, project } = await makeTestLocations(t, "resources-discover-errors-");
  const invalidTargets = {
    userSkills: path.join(root, "user-skills\0"),
    userPrompts: path.join(root, "user-prompts\0"),
    projectSkills: path.join(root, "project-skills\0"),
    projectPrompts: path.join(root, "project-prompts\0"),
  };
  const invalidUser = Object.freeze({
    ...user,
    skillsTargetDir: invalidTargets.userSkills,
    promptsTargetDir: invalidTargets.userPrompts,
  });
  const invalidProject = Object.freeze({
    ...project,
    skillsTargetDir: invalidTargets.projectSkills,
    promptsTargetDir: invalidTargets.projectPrompts,
  });

  // act
  const error: unknown = await aggregateDiscoveredResources(invalidUser, invalidProject).then(
    () => undefined,
    (cause: unknown) => cause,
  );

  // assert
  assert.ok(error instanceof AggregateResourcesDiscoverError);
  assert.deepEqual(
    error.failures.map((failure) => ({
      scope: failure.scope,
      kind: failure.kind,
      path: failure.path,
      causeType: failure.cause instanceof TypeError ? "TypeError" : "unexpected",
      causeCode: errorCode(failure.cause),
    })),
    [
      {
        scope: "user",
        kind: "skills",
        path: invalidTargets.userSkills,
        causeType: "TypeError",
        causeCode: "ERR_INVALID_ARG_VALUE",
      },
      {
        scope: "user",
        kind: "prompts",
        path: invalidTargets.userPrompts,
        causeType: "TypeError",
        causeCode: "ERR_INVALID_ARG_VALUE",
      },
      {
        scope: "project",
        kind: "skills",
        path: invalidTargets.projectSkills,
        causeType: "TypeError",
        causeCode: "ERR_INVALID_ARG_VALUE",
      },
      {
        scope: "project",
        kind: "prompts",
        path: invalidTargets.projectPrompts,
        causeType: "TypeError",
        causeCode: "ERR_INVALID_ARG_VALUE",
      },
    ],
  );
  assert.strictEqual(error.cause, error.failures[0]?.cause);
  assert.equal(Object.isFrozen(error.failures), true);
});

test("a project hides only the skills and prompts of the user plugin it turns off", async (t) => {
  // arrange
  const { root, user, project } = await makeTestLocations(t, "resources-project-disables-");
  const plugin = pluginRecord(root, true);
  plugin.resources.skills.push("hidden");
  plugin.resources.prompts.push("command");
  await writeRecord(
    user,
    JSON.stringify(stateFor("user", root, { demo: plugin, other: pluginRecord(root, true) })),
  );
  await stageSkill(user, "hidden");
  await stageSkill(user, "visible");
  await stagePrompt(user, "command");
  await stagePrompt(project, "command");
  await writeFile(
    project.baseConfigJsonPath,
    JSON.stringify({ plugins: { "demo@catalog": { enabled: false } } }),
  );

  // act
  const resources = await aggregateDiscoveredResources(user, project);

  // assert
  assert.deepEqual(resources, {
    skillPaths: [path.join(user.skillsTargetDir, "visible")],
    promptPaths: [path.join(project.promptsTargetDir, "command.md")],
  });
});
