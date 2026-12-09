/**
 * @fileoverview Writes the skills of a published plugin: one `SKILL.md` per
 * skill, at `skills/<name>/SKILL.md` inside the plugin (HAR-07), either built
 * from a name, a description, and a body, or written as a whole text. Also
 * edits a staged `SKILL.md` by hand, as a user would.
 */

import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { writePublishedPluginFile, writePublishedPluginFiles } from "./published-marketplace.ts";

import type { PublishedMarketplace } from "./published-marketplace.ts";

/** A skill of a plugin: its name, its description, and the body after its frontmatter. */
export interface PluginSkill {
  readonly name: string;
  readonly description: string;
  readonly body: string;
}

/** Returns the text of the `SKILL.md` of `skill`: its frontmatter, then its body. */
export function skillFileText(skill: PluginSkill): string {
  return `---\nname: ${skill.name}\ndescription: ${skill.description}\n---\n\n${skill.body}\n`;
}

/**
 * Writes `skill` into the published plugin `plugin`, which must not hold it
 * yet, and returns the path of its `SKILL.md`.
 */
export async function publishSkill(
  published: PublishedMarketplace,
  plugin: string,
  skill: PluginSkill,
): Promise<string> {
  return writePublishedPluginFile(
    published,
    plugin,
    path.join("skills", skill.name, "SKILL.md"),
    skillFileText(skill),
  );
}

/**
 * Writes `text` as the whole `SKILL.md` of the skill directory `directory` in
 * the published plugin `plugin`, replacing a file that exists, and returns
 * the path of that `SKILL.md`.
 */
export async function publishSkillFile(
  published: PublishedMarketplace,
  plugin: string,
  directory: string,
  text: string,
): Promise<string> {
  const file = path.join("skills", directory, "SKILL.md");
  await writePublishedPluginFiles(published, plugin, { [file]: text });
  return path.join(published.root, "plugins", plugin, file);
}

/** The top-level frontmatter key of the names install stores in a staged `SKILL.md`. */
const STORED_NAMES_KEY = "pi-claude-marketplace";

/** Whether `line` is the top-level line of the names install stores. */
export function isStoredNamesLine(line: string): boolean {
  return line.startsWith(`${STORED_NAMES_KEY}:`);
}

/**
 * Removes the one top-level line of `STORED_NAMES_KEY` from the frontmatter of
 * the staged `SKILL.md` at `file`, through a temporary file and a rename, and
 * throws when the frontmatter holds no such line or more than one.
 */
export async function removeStoredSkillNames(file: string): Promise<void> {
  const lines = (await readFile(file, "utf8")).split("\n");
  const frontmatter = lines.slice(0, lines.indexOf("---", 1));
  const count = frontmatter.filter(isStoredNamesLine).length;
  if (count !== 1) {
    throw new Error(`${file} holds ${count} stored names lines, not 1`);
  }

  const stored = frontmatter.findIndex(isStoredNamesLine);
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, lines.filter((_, index) => index !== stored).join("\n"), {
      flag: "wx",
    });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}
