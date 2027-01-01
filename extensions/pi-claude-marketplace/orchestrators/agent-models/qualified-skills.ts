import { readFile } from "node:fs/promises";
import path from "node:path";

import { skippedPreload } from "../../bridges/agents/skill-preload.ts";
import { readSkillRecord } from "../../bridges/skills/skill-names.ts";
import { assertSafeName, componentPrefix } from "../../domain/name.ts";
import { fillAgentOptions, namesOption } from "../../domain/option-fill.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { sessionRecords } from "../../persistence/project-disables.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { isRecordedButDisabled, loadState, recordedOptionsOf } from "../../persistence/state-io.ts";
import { parseFrontmatter } from "../../platform/pi-api.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { projectScopeLoads } from "../scope-roots.ts";
import { recordedPlugins } from "../skill-hooks.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { RecordedPlugin } from "../skill-hooks.ts";
import type { AgentPlace } from "./installed-agent.ts";

// A reference picks an alias. Only the install record supplies a folder name.
async function readStagedSkill(locations: ScopedLocations, name: string) {
  try {
    assertSafeName(name);
    const file = path.join(locations.skillsTargetDir, name, "SKILL.md");
    await assertPathInside(locations.scopeRoot, file, "agent skill");
    const { frontmatter, body } = parseFrontmatter(await readFile(file, "utf8"));
    const record = readSkillRecord(frontmatter);
    if (
      record === undefined ||
      record.preload === false ||
      skippedPreload(frontmatter) !== undefined
    ) {
      return undefined;
    }

    return {
      aliases: record.names,
      text: `Base directory for this skill: ${path.dirname(file)}\n\n${body.trim()}`,
    };
  } catch {
    // A skill can disappear between the index read and the start of the child.
    return undefined;
  }
}

async function addPluginSkills(
  locations: ScopedLocations,
  { pluginId, plugin, origin }: RecordedPlugin<PluginInstallRecord>,
  names: readonly string[],
  matches: Map<string, string>,
): Promise<void> {
  const files = plugin.resources.skills.map((name) => readStagedSkill(locations, name));
  const skills = await Promise.all(files);
  for (const skill of skills) {
    if (skill === undefined) {
      continue;
    }

    const aliases = names.filter((alias) => skill.aliases.includes(alias) && !matches.has(alias));
    let text = skill.text;
    if (aliases.length > 0 && namesOption(text)) {
      // eslint-disable-next-line no-await-in-loop -- only a matching skill needs its own plugin's options
      const saved = await readSavedOptions(locationsFor("user", locations.cwd));
      text = fillAgentOptions(
        text,
        recordedOptionsOf(plugin, saved.of(optionOwnerOf(pluginId, origin))),
      );
    }

    for (const alias of aliases) {
      matches.set(alias, text);
    }
  }
}

async function addScopePreloads(
  locations: ScopedLocations,
  requested: readonly string[],
  matches: Map<string, string>,
  projectLoads: boolean,
): Promise<void> {
  let state: ExtensionState;
  try {
    state = await sessionRecords(await loadState(locations.extensionRoot), locations, projectLoads);
  } catch {
    // An unreadable scope supplies no trusted names.
    return;
  }

  for (const owner of recordedPlugins<PluginInstallRecord>(state)) {
    const { pluginId, plugin } = owner;
    const prefix = `${componentPrefix(pluginId, plugin)}:`;
    const names = requested.filter((name) => name.startsWith(prefix));
    if (isRecordedButDisabled(plugin) || names.length === 0) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- plugins claim names in the order Pi loads them
    await addPluginSkills(locations, owner, names, matches);
  }
}

function isLocalHeader(entry: unknown): entry is { before: string } {
  return (
    typeof entry === "object" &&
    entry !== null &&
    "before" in entry &&
    typeof entry.before === "string" &&
    entry.before.startsWith("Base directory for this skill: ")
  );
}

// Search only the original prompt so text from a foreign skill cannot move a later insertion.
function insertPreloads(
  prompt: string,
  entries: readonly unknown[],
  matches: ReadonlyMap<string, string>,
): string {
  const lines = "\n" + prompt + "\n";
  const seen = new Set<string>();
  const pending: string[] = [];
  const sections: string[] = [];
  let start = 0;
  for (const entry of entries) {
    if (typeof entry === "string") {
      const text = matches.get(entry);
      if (text !== undefined && !seen.has(text)) {
        seen.add(text);
        pending.push(text);
      }
    } else if (isLocalHeader(entry)) {
      const at = lines.indexOf("\n" + entry.before + "\n", start);
      if (at >= 0) {
        sections.push(prompt.slice(start, at), [...pending, ""].join("\n\n"));
        pending.length = 0;
        start = at;
      }
    }
  }

  sections.push(prompt.slice(start));
  return [sections.join(""), ...pending].join("\n\n");
}

/** Reads other plugins' skills afresh for each launch, in the order the agent names them. */
export async function readQualifiedSkillPreloads(
  raw: unknown,
  place: AgentPlace,
  systemPrompt: string,
): Promise<string> {
  const entries: unknown[] = Array.isArray(raw) ? raw.slice(0, 32) : [];
  const names = entries.filter(
    (name): name is string => typeof name === "string" && name.includes(":"),
  );
  if (names.length === 0) {
    return systemPrompt;
  }

  const matches = new Map<string, string>();
  const projectLoads = await projectScopeLoads(place.cwd, place.projectTrusted);
  await addScopePreloads(locationsFor("user", place.cwd), names, matches, projectLoads);
  if (projectLoads) {
    await addScopePreloads(locationsFor("project", place.cwd), names, matches, projectLoads);
  }

  return insertPreloads(systemPrompt, entries, matches);
}
