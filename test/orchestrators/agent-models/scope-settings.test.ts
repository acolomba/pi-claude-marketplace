import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import {
  createScopeSettingsReader,
  projectRootOf,
  readScopeSettings,
} from "../../../extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { TestContext } from "node:test";

/** Settings that name their folder, and the rule for the root of a project when `policy` has one. */
function settingsOf(name: string, policy?: "nearest" | "git-root"): object {
  return { name, ...(policy && { subagents: { projectRootResolution: policy } }) };
}

/**
 * A home folder with the checkout `work/repo` and the folder `work/repo/app/src`.
 * `settings` gives the settings file of folders below `work`, and `folders`
 * names empty folders below it.
 */
async function createProject(
  t: TestContext,
  settings: Readonly<Record<string, object>>,
  folders: readonly string[] = [],
): Promise<string> {
  const { agentDir, home } = await createHermeticEnvironment(t, "scope-settings-");
  const work = path.join(home, "work");
  const cwd = path.join(work, "repo", "app", "src");
  await mkdir(cwd, { recursive: true });
  await writeFile(path.join(agentDir, "settings.json"), JSON.stringify(settingsOf("user")));
  for (const folder of folders) {
    await mkdir(path.join(work, folder), { recursive: true });
  }

  for (const [folder, value] of Object.entries(settings)) {
    const directory = path.join(work, folder, ".pi");
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "settings.json"), JSON.stringify(value));
  }

  return cwd;
}

const REPO = settingsOf("repo");
const APP = settingsOf("app");
const REPO_GIT = settingsOf("repo", "git-root");

for (const { words, settings, folders, project } of [
  {
    words: "the nearest folder with settings is the project",
    settings: { repo: REPO, "repo/app": APP },
    project: APP,
  },
  {
    words: "a nearer folder with .agents is the project, which then has no settings",
    settings: { repo: REPO },
    folders: ["repo/app/.agents"],
    project: undefined,
  },
  {
    words: "git-root names the checkout above a nearer folder",
    settings: { repo: REPO_GIT, "repo/app": APP },
    folders: ["repo/.git"],
    project: REPO_GIT,
  },
  {
    words: "nearest in a nearer folder wins over git-root above it",
    settings: { repo: REPO_GIT, "repo/app": settingsOf("app", "nearest") },
    folders: ["repo/.git"],
    project: settingsOf("app", "nearest"),
  },
  {
    words: "git-root names its own checkout when the nearest one is no project",
    settings: { repo: REPO_GIT, "repo/app": APP },
    folders: ["repo/.git", "repo/app/src/.git"],
    project: REPO_GIT,
  },
  {
    words: "git-root without a checkout leaves the nearest folder",
    settings: { repo: REPO_GIT, "repo/app": APP },
    project: APP,
  },
]) {
  test(`D-CPL4-09: ${words}`, async (t) => {
    // arrange
    const cwd = await createProject(t, settings, folders);

    // act
    const read = readScopeSettings(cwd, true);

    // assert
    assert.deepStrictEqual(read, { user: settingsOf("user"), project });
  });
}

for (const { words, settings, root } of [
  { words: "a folder above it", settings: { repo: REPO }, root: path.join("..", "..") },
  { words: "no folder", settings: {}, root: undefined },
]) {
  test(`D-CPL4-04: the project of a folder is ${words}`, async (t) => {
    // arrange
    const cwd = await createProject(t, settings);

    // act
    const found = projectRootOf(cwd);

    // assert
    assert.strictEqual(found, root === undefined ? undefined : path.resolve(cwd, root));
  });
}

test("D-CPL4-09: a project that Pi does not trust adds no settings", async (t) => {
  // arrange
  const cwd = await createProject(t, { repo: REPO });

  // act
  const read = readScopeSettings(cwd, false);

  // assert
  assert.deepStrictEqual(read, { user: settingsOf("user") });
});

test("D-CPL4-09: the folder .pi of the home folder is no project", async (t) => {
  // arrange
  const cwd = await createProject(t, {});

  // act
  const read = readScopeSettings(cwd, true);

  // assert
  assert.deepStrictEqual(read, { user: settingsOf("user") });
});

test("D-CPL4-09: a folder outside the home folder can be a project, and a missing file gives no settings", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "scope-settings-");
  await mkdir(path.join(cwd, ".pi"));

  // act
  const read = readScopeSettings(cwd, true);

  // assert
  assert.deepStrictEqual(read, { user: undefined, project: undefined });
});

test("D-CPL4-09: without a home folder on the disk each folder above can be a project", async (t) => {
  // arrange
  const { cwd, home } = await createHermeticEnvironment(t, "scope-settings-");
  process.env.HOME = path.join(home, "absent");
  await mkdir(path.join(cwd, ".pi"));
  await writeFile(path.join(cwd, ".pi", "settings.json"), JSON.stringify(REPO));

  // act
  const read = readScopeSettings(path.join(cwd, "absent"), true);

  // assert
  assert.deepStrictEqual(read, { user: undefined, project: REPO });
});

test("NFR-2: settings that are no JSON throw, as they stop pi-subagents", async (t) => {
  // arrange
  const { agentDir, cwd } = await createHermeticEnvironment(t, "scope-settings-");
  await writeFile(path.join(agentDir, "settings.json"), "{");

  // act & assert
  assert.throws(() => readScopeSettings(cwd, false), SyntaxError);
});

describe("createScopeSettingsReader", () => {
  const USER = settingsOf("user");
  const LAST =
    "[models] a settings file with subagents.modelScope cannot be read, so its last content counts";
  const ABSENT =
    "[models] a settings file with subagents.modelScope cannot be read, so it counts as absent";

  /** A folder of a project with settings, and the two settings files. */
  async function createFiles(
    t: TestContext,
  ): Promise<{ readonly cwd: string; readonly user: string; readonly project: string }> {
    const { agentDir, cwd } = await createHermeticEnvironment(t, "scope-settings-");
    const project = path.join(cwd, ".pi", "settings.json");
    await mkdir(path.dirname(project));
    await writeFile(project, JSON.stringify(REPO));
    const user = path.join(agentDir, "settings.json");
    await writeFile(user, JSON.stringify(USER));
    return { cwd, user, project };
  }

  for (const { words, broken } of [
    { words: "the user", broken: "user" },
    { words: "a trusted project", broken: "project" },
  ] as const) {
    for (const text of ["", '{"name":']) {
      test(`T-04-34: the settings of ${words} still count after their file broke to ${JSON.stringify(text)}`, async (t) => {
        // arrange
        const { cwd, ...files } = await createFiles(t);
        const read = createScopeSettingsReader();
        read(cwd, true);
        await writeFile(files[broken], text);
        const log = captureDebugLog(t);

        // act
        const settings = read(cwd, true);

        // assert
        assert.deepStrictEqual(settings, { user: USER, project: REPO });
        assert.deepStrictEqual([...new Set(log)], [LAST]);
      });
    }
  }

  test("T-04-34: a broken file that was never read counts as absent, and the other one still counts", async (t) => {
    // arrange
    const { cwd, project } = await createFiles(t);
    await writeFile(project, "{");
    const log = captureDebugLog(t);

    // act
    const settings = createScopeSettingsReader()(cwd, true);

    // assert
    assert.deepStrictEqual(settings, { user: USER, project: undefined });
    assert.deepStrictEqual([...new Set(log)], [ABSENT]);
  });

  test("T-04-34: a file that is mended or removed counts as it is", async (t) => {
    // arrange
    const { cwd, user, project } = await createFiles(t);
    const read = createScopeSettingsReader();
    read(cwd, true);
    await writeFile(user, "{");
    read(cwd, true);
    await writeFile(user, JSON.stringify(APP));
    await rm(project);

    // act
    const settings = read(cwd, true);

    // assert
    assert.deepStrictEqual(settings, { user: APP, project: undefined });
  });
});
