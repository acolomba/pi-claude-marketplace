/**
 * @fileoverview Writes the former saved workflows directory of a project the
 * way earlier releases left it (D-BG-13).
 *
 * Releases 0.20.0 to 0.21.0 saved a project's workflows under the workflow
 * engine's own storage, in `projects/<key>/saved/`. Commit `bdbb5f23`
 * (D-LOC-01), first released in 0.22.0, moved them into the project's
 * `.pi/workflows/saved/`, and a later reset must still remove what those
 * releases left in the former directory (RST-05).
 *
 * The engine's storage root is `<agent dir>/workflows` because the harness
 * sets `PI_CODING_AGENT_DIR`. The key is the engine's project key, which this
 * module writes again from the engine's source: the slug of the project
 * directory's name, a dash, and the first 12 hex digits of the SHA-256 of the
 * project's path. Every path starts at the directories its caller names, which
 * lie in the scenario's sandbox.
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, mkdir, realpath, rm } from "node:fs/promises";
import path from "node:path";

import { jsonObject, readObject } from "./earlier-version-state.ts";
import { writeScenarioFile } from "./scenario-file.ts";

// The engine's key of the project at the resolved path `projectPath`. The
// dash trim runs before the 48-character slice, as in the engine.
function engineProjectKey(projectPath: string): string {
  const name = path.basename(projectPath) || "project";
  const slug = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9._-]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 48);
  const hash = createHash("sha256").update(projectPath).digest("hex").slice(0, 12);
  return `${slug || "project"}-${hash}`;
}

// The engine's directory of the project at `projectDir`. Pi runs in the
// physical path of the project, so the engine hashes that path.
async function formerProjectDirectory(agentDir: string, projectDir: string): Promise<string> {
  const key = engineProjectKey(await realpath(projectDir));
  return path.join(agentDir, "workflows", "projects", key);
}

/** The former saved workflows directory of the project at `projectDir`. */
export async function formerSavedWorkflowsDirectory(
  agentDir: string,
  projectDir: string,
): Promise<string> {
  return path.join(await formerProjectDirectory(agentDir, projectDir), "saved");
}

// Every name in the `resources.workflows` of every plugin record of the
// `state.json` under `scopeRoot`.
async function recordedWorkflowNames(scopeRoot: string): Promise<readonly string[]> {
  const stateFile = path.join(scopeRoot, "pi-claude-marketplace", "state.json");
  const state = await readObject(stateFile);
  const names: string[] = [];
  for (const marketplace of Object.values(jsonObject(state.marketplaces, stateFile))) {
    const plugins = jsonObject(jsonObject(marketplace, stateFile).plugins, stateFile);
    for (const plugin of Object.values(plugins)) {
      const resources = jsonObject(jsonObject(plugin, stateFile).resources, stateFile);
      const workflows: unknown = resources.workflows;
      assert.ok(Array.isArray(workflows), `a plugin record of ${stateFile} has no workflows`);
      names.push(...workflows.map(String));
    }
  }

  return names;
}

/**
 * Copies the saved workflow of each name the plugin records of the scope at
 * `scopeRoot` hold, byte for byte, from the project's `.pi/workflows/saved/`
 * into the former saved workflows directory, and writes the user's file
 * `userFile` with `userText` beside them. Fails when the records name no
 * workflow. Removes the directories it created when the scenario ends, and
 * returns the names it copied.
 */
export async function plantFormerSavedWorkflows(args: {
  readonly world: { onRelease(release: () => Promise<void> | void): void };
  readonly scopeRoot: string;
  readonly agentDir: string;
  readonly projectDir: string;
  readonly userFile: string;
  readonly userText: string;
}): Promise<readonly string[]> {
  const { world, scopeRoot, agentDir, projectDir, userFile, userText } = args;
  const names = await recordedWorkflowNames(scopeRoot);
  assert.notDeepStrictEqual(names, [], "the installation record names no workflow");
  const projectDirectory = await formerProjectDirectory(agentDir, projectDir);
  const directory = path.join(projectDirectory, "saved");
  const created = await mkdir(projectDirectory, { recursive: true });
  world.onRelease(() => rm(created ?? directory, { recursive: true, force: true }));
  await mkdir(directory);
  await Promise.all(
    names.map((name) =>
      copyFile(
        path.join(projectDir, ".pi", "workflows", "saved", `${name}.json`),
        path.join(directory, `${name}.json`),
        constants.COPYFILE_EXCL,
      ),
    ),
  );
  await writeScenarioFile(world, path.join(directory, userFile), userText);
  return names;
}
