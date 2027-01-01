import { lstat, readdir } from "node:fs/promises";
import path from "node:path";

import { readProjectDisables } from "../persistence/project-disables.ts";
import {
  isRecordedButDisabled,
  loadState,
  type PluginInstallRecord,
} from "../persistence/state-io.ts";
import { AggregateResourcesDiscoverError, StateGenerationError } from "../shared/errors.ts";

import { recordedPlugins } from "./skill-hooks.ts";

import type { ScopedLocations } from "../persistence/locations.ts";
import type { ResourcesDiscoverFailure } from "../shared/errors.ts";
import type { Dirent } from "node:fs";

export interface DiscoveredResources {
  readonly skillPaths: readonly string[];
  readonly promptPaths: readonly string[];
}

type ResourceKind = ResourcesDiscoverFailure["kind"];

/**
 * The staged skill directories and prompt files of the user scope, then of
 * the project scope. T-02-17: `projectLocations` is `undefined` for a project
 * Pi does not trust, and its resources are then left out. D-BG-705: a scope
 * whose `state.json` this release cannot read is left out too, and its staged
 * files stay on disk. GEN-02: a scope of another generation still offers the
 * files it staged.
 */
export async function aggregateDiscoveredResources(
  userLocations: ScopedLocations,
  projectLocations: ScopedLocations | undefined,
): Promise<DiscoveredResources> {
  const skillPaths: string[] = [];
  const promptPaths: string[] = [];
  const failures: ResourcesDiscoverFailure[] = [];
  const scopes =
    projectLocations === undefined ? [userLocations] : [userLocations, projectLocations];

  for (const locations of scopes) {
    // eslint-disable-next-line no-await-in-loop -- two scopes, one state.json read each
    const hidden = await hiddenResources(locations, projectLocations);
    if (!hidden) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- two scopes, one skills-dir read each
    await collectForKind(
      locations,
      "skills",
      locations.skillsTargetDir,
      readSkillPaths,
      skillPaths,
      hidden,
      failures,
    );
    // eslint-disable-next-line no-await-in-loop -- two scopes, one prompts-dir read each
    await collectForKind(
      locations,
      "prompts",
      locations.promptsTargetDir,
      readPromptPaths,
      promptPaths,
      hidden,
      failures,
    );
  }

  if (failures.length > 0) {
    throw new AggregateResourcesDiscoverError(failures);
  }

  return {
    skillPaths: Object.freeze(skillPaths),
    promptPaths: Object.freeze(promptPaths),
  };
}

// D-BG-705: without its record, this release cannot tell which staged files
// belong to a recorded install, so it fails closed. GEN-02: a record of
// another generation is the exception: its staged skills and prompt templates
// are plain files Pi reads, as the agents and MCP entries of that scope keep
// working, so they stay offered until a reset rebuilds the scope. The snapshot
// writes nothing (APL-D1), and the catch keeps the refusal inside discovery
// (NFR-2).
async function hiddenResources(
  locations: ScopedLocations,
  project: ScopedLocations | undefined,
): Promise<ReadonlySet<string> | undefined> {
  const hidden = new Set<string>();
  try {
    const state = await loadState(locations.extensionRoot);
    if (!project || locations.scope !== "user") {
      return hidden;
    }

    const disabled = await readProjectDisables(project.cwd, true);
    for (const { pluginId, marketplace, plugin } of recordedPlugins<PluginInstallRecord>(state)) {
      if (isRecordedButDisabled(plugin) || !disabled.has(`${pluginId}@${marketplace}`)) {
        continue;
      }

      for (const skill of plugin.resources.skills) {
        hidden.add(path.join(locations.skillsTargetDir, skill));
      }

      for (const prompt of plugin.resources.prompts) {
        hidden.add(path.join(locations.promptsTargetDir, prompt + ".md"));
      }
    }
  } catch (error: unknown) {
    return error instanceof StateGenerationError ? hidden : undefined;
  }

  return hidden;
}

async function collectForKind(
  locations: ScopedLocations,
  kind: ResourceKind,
  dir: string,
  reader: (dir: string) => Promise<readonly string[]>,
  output: string[],
  hidden: ReadonlySet<string>,
  failures: ResourcesDiscoverFailure[],
): Promise<void> {
  try {
    output.push(...(await reader(dir)).filter((file) => !hidden.has(file)));
  } catch (cause) {
    const code = (cause as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return;
    }

    failures.push({ scope: locations.scope, kind, path: dir, cause });
  }
}

async function readSkillPaths(skillsDir: string): Promise<readonly string[]> {
  const entries = await readSortedDir(skillsDir);
  const paths: string[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }

    const skillDir = path.join(skillsDir, entry.name);
    // eslint-disable-next-line no-await-in-loop -- bounded by the installed skill dirs, one lstat and readdir each
    const stat = await lstat(skillDir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- bounded by the installed skill dirs, one lstat and readdir each
    const skillFile = (await readSortedDir(skillDir)).find((skillEntry) => {
      return skillEntry.name === "SKILL.md";
    });
    if (skillFile !== undefined && !skillFile.isSymbolicLink() && skillFile.isFile()) {
      paths.push(skillDir);
    }
  }

  return Object.freeze(paths);
}

async function readPromptPaths(promptsDir: string): Promise<readonly string[]> {
  const entries = await readSortedDir(promptsDir);
  const paths: string[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith(".") || !entry.name.endsWith(".md")) {
      continue;
    }

    const promptFile = path.join(promptsDir, entry.name);
    // eslint-disable-next-line no-await-in-loop -- bounded by the installed prompt files, one lstat each
    const stat = await lstat(promptFile);
    if (!stat.isSymbolicLink() && stat.isFile()) {
      paths.push(promptFile);
    }
  }

  return Object.freeze(paths);
}

async function readSortedDir(dir: string): Promise<readonly Dirent[]> {
  const entries = await readdir(dir, { withFileTypes: true, encoding: "utf8" });
  return Object.freeze([...entries].sort((a, b) => a.name.localeCompare(b.name)));
}
