// domain/skill-discovery.ts
//
// SK-5 / D-10: enumerate skill subdirs that contain `SKILL.md`.
//
// Behavior:
//   - Sort entries by `name.localeCompare` for deterministic ordering.
//   - Read linked folders and skill files within the manifest boundary.
//   - D-07 (COMP-01): iterate over `componentPaths.skills: readonly string[]`
//     (array shape). First-wins dedup by the name the folder generates; the second
//     occurrence of a collision surfaces via `warnings[]` rather than
//     throwing. RN-6 / D-141-04: that holds in both directions -- two skill
//     dirs under ONE declared entry that elide to the same generated name
//     (plugin `acme` with `acme-foo/` and `foo/`) take the same first-wins
//     skip as two dirs under separate entries. Nothing throws on a
//     generated-name collision. `domain/name.ts::assertSafeName` still
//     guards the source name itself.
//   - D-CF2-04: the conventional `skills` entry is read before the declared
//     entries, which keep their own order, so the `skills/` copy of a skill
//     wins the first-wins dedup over a declared path's copy, as in Claude
//     Code. The resolver's order is left as it is.
//   - A declared `componentPaths.skills` element that is ITSELF a skill dir
//     (contains `SKILL.md` directly, rather than being a parent of skill
//     subdirs) is discovered as a single skill, threaded through the same
//     first-wins dedup. Callers may point `skills` straight at one skill dir.
//   - D-CF2-03 (FG-08): a skill whose upstream name `<plugin>:<dir>` (D-CF2-02
//     item 1) equals the upstream name `<plugin>:<file basename>` of a
//     top-level command of the same plugin is not discovered. Claude Code
//     lets the command keep the name and hides the skill from the
//     user and the model; discovery skips it with a warning, in the style of
//     the D-07 duplicate warning, so the user learns it was dropped. The skip
//     comes before the generated-name dedup, so a shadowed skill claims no
//     generated name. The command names come from this module's own name
//     helpers, never from the commands bridge (fallow boundary zones).
//
//   - D-SKN-01: a skill is named in Pi as Pi names a skill, from the `name`
//     of its frontmatter, and from its folder when it has no usable `name`.
//     The plugin prefix and the SK-2 elision apply to both. The dedup above
//     runs on the folder names first, so no skill is dropped for its `name`.
//     Then each skill, in discovery order, takes the name its `name` gives
//     it, unless that is the folder name of a skill or a name an earlier
//     skill took; such a skill keeps its folder name, without a warning. The
//     folder names are all different, so every skill has its own Pi name.
//     Claude Code loads two skills that share a `name` (`Qqn`), and
//     so does this module.
//
// SK-2 elision is delegated to `domain/name.ts::generatedSkillName`; this
// module is purely the discovery/filter step.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { stripBom } from "../shared/bom.ts";
import { commandMapKeyRefusal } from "../shared/command-map-key.ts";
import { frontmatterSizeWarning } from "../shared/frontmatter-size.ts";
import { isPlainMarkdownFile, readDirEntriesTolerant } from "../shared/fs-utils.ts";

import { componentTarget } from "./component-target.ts";
import { copyManifestBoundary, type ManifestBoundary } from "./manifest-containment.ts";
import { assertSafeName, generatedCommandName, generatedSkillName } from "./name.ts";
import { commandSizeWarning, parseSkillSourceFrontmatter } from "./skill-source-frontmatter.ts";

import type { CommandMapEntry, MaterializablePlugin } from "./resolver-types.ts";
import type { Dirent, Stats } from "node:fs";

/** A skill enumerated by `discoverPluginSkills` (one entry per source skill dir). */
export interface DiscoveredSkill {
  /** Directory name in the source plugin (e.g. `acme-knowledge`, `helper`). */
  readonly sourceName: string;
  /**
   * D-SKN-01: the name of the skill in Pi, with SK-2 elision applied. It is
   * `<plugin>-<name>` from the frontmatter `name` when that name is usable
   * and no other skill of the plugin has it, and `<plugin>-<folder>`
   * otherwise (e.g. `acme-knowledge`, `acme-helper`).
   */
  readonly generatedName: string;
  /** Absolute path to the source skill directory. */
  readonly skillDir: string;
  /** Checked target of a linked SKILL.md. */
  readonly skillFile?: string;
}

/**
 * D-07 return shape: `{ discovered, warnings }`. Callers (the skills bridge
 * `prepareStageSkills`) thread `warnings` through the bridge's existing
 * warnings channel; duplicate-generated-name soft-fails surface here rather
 * than throwing.
 */
export interface DiscoverPluginSkillsResult {
  readonly discovered: readonly DiscoveredSkill[];
  /**
   * D-SKN-01: the Pi name of each skill that its frontmatter `name` names,
   * keyed by the name its folder generates. A same-plugin reference spells
   * the folder, and this map leads it to the installed name.
   */
  readonly skillsByFolderName: ReadonlyMap<string, string>;
  readonly warnings: readonly string[];
}

/** A skill directory that passed the D-07 dedup, before D-SKN-01 names it. */
interface AdmittedSkill {
  readonly frontmatterName: string | undefined;
  readonly sourceName: string;
  /** `<plugin>-<folder>` with SK-2 elision applied. */
  readonly folderGeneratedName: string;
  readonly skillDir: string;
  /** Checked target of a linked SKILL.md. */
  readonly skillFile?: string;
}

/**
 * The state one discovery threads through every skills entry: the plugin's
 * command names (D-CF2-03), the directories already reached (MANF-03), the
 * winner of each folder name (D-07), and the warnings.
 */
interface SkillDiscovery {
  readonly boundary: ManifestBoundary;
  readonly pluginName: string;
  readonly commandNames: ReadonlySet<string>;
  readonly seenByGenerated: Map<string, AdmittedSkill>;
  readonly seenByDir: Set<string>;
  readonly warnings: string[];
}

/**
 * D-CF2-02 item 1: the upstream name of the skill directory `directoryName`.
 * Case is kept and nothing is elided.
 */
export function skillIdentityName(pluginName: string, directoryName: string): string {
  return `${pluginName}:${directoryName.replaceAll(/[^a-zA-Z0-9_-]/g, "-")}`;
}

/** Only a command with a readable header within the limit can hide a skill. */
async function commandFits(file: string): Promise<boolean> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch {
    return false;
  }

  return commandSizeWarning(text, file) === undefined;
}

/**
 * Whether `entry` is a command file. The commands bridge reads the same
 * directory and reports a file it cannot inspect; such a file names no
 * installed command, so it names none here either.
 */
async function isCommandFile(
  directory: string,
  entry: Dirent,
  boundary: ManifestBoundary,
): Promise<boolean> {
  try {
    if (entry.isSymbolicLink()) {
      const target = await componentTarget(boundary, path.join(directory, entry.name), []);
      return (
        target?.stats.isFile() === true &&
        entry.name.endsWith(".md") &&
        (await commandFits(target.path))
      );
    }

    return (
      (await isPlainMarkdownFile(directory, entry)) &&
      (await commandFits(path.join(directory, entry.name)))
    );
  } catch {
    return false;
  }
}

/** The `.md` basenames directly inside `directory`, without their extension. */
async function directoryBasenames(
  directory: string,
  boundary: ManifestBoundary,
): Promise<readonly string[]> {
  const entries = await readDirEntriesTolerant(directory);
  const verdicts = await Promise.all(
    entries.map((entry) => isCommandFile(directory, entry, boundary)),
  );
  return entries.filter((_, index) => verdicts[index]).map((entry) => entry.name.slice(0, -3));
}

/** A command the bridge cannot inspect claims no skill alias. */
async function commandTarget(boundary: ManifestBoundary, file: string) {
  return componentTarget(boundary, file, []).catch(() => undefined);
}

function isDeclaredCommandFile(target: string, stats: Stats): boolean {
  return stats.isFile() && target.endsWith(".md");
}

async function declaredBasenames(
  declared: string,
  boundary: ManifestBoundary,
): Promise<readonly string[]> {
  const target = await commandTarget(boundary, declared);
  if (target === undefined) {
    return [];
  }

  if (target.stats.isDirectory()) {
    return directoryBasenames(target.path, boundary);
  }

  return isDeclaredCommandFile(declared, target.stats) && (await commandFits(target.path))
    ? [path.basename(declared).slice(0, -3)]
    : [];
}

/**
 * Whether `key` can name a command of `pluginName`: the commands bridge
 * refuses the same keys (D-CF3-03).
 */
function isNameableMapKey(pluginName: string, key: string): boolean {
  if (commandMapKeyRefusal(key) !== undefined) {
    return false;
  }

  try {
    generatedCommandName(pluginName, key);
    return true;
  } catch {
    return false;
  }
}

/**
 * D-CF3-03: the names one command map entry holds. A `source` that is a
 * directory is a declared directory and its key is ignored; a `source` that
 * is a command file, or a `content` entry of `plugin.json` (a marketplace
 * entry's is dropped, D-CF3-04), is named after its key when the key is valid.
 *
 * This names `<plugin>:<key>` for every valid key. `bridges/commands/discover.ts`
 * skips a key whose file an earlier command already loaded, or whose generated
 * name repeats, so here a skill alias can be suppressed that no command
 * replaces. That over-suppression is accepted: it can only hide a skill alias,
 * never expose a skill that a command should hide.
 */
async function mapEntryNames(
  pluginName: string,
  boundary: ManifestBoundary,
  mapEntry: CommandMapEntry,
): Promise<readonly string[]> {
  if ("content" in mapEntry) {
    return mapEntry.origin === "manifest" &&
      isNameableMapKey(pluginName, mapEntry.key) &&
      commandSizeWarning(mapEntry.content, mapEntry.key) === undefined
      ? [`${pluginName}:${mapEntry.key}`]
      : [];
  }

  const sourceFile = path.resolve(boundary.pluginRoot, mapEntry.source);
  const target = await commandTarget(boundary, sourceFile);
  if (target === undefined) {
    return [];
  }

  if (target.stats.isDirectory()) {
    return (await directoryBasenames(target.path, boundary)).map(
      (basename) => `${pluginName}:${basename}`,
    );
  }

  return isDeclaredCommandFile(sourceFile, target.stats) &&
    (await commandFits(target.path)) &&
    isNameableMapKey(pluginName, mapEntry.key)
    ? [`${pluginName}:${mapEntry.key}`]
    : [];
}

/**
 * D-CF2-03: the upstream names of the commands of a plugin. A declared
 * `commandPaths` entry, resolved against `pluginRoot` unless absolute, gives
 * `<plugin>:<file basename>` for itself when it is a command file and for
 * each top-level command file when it is a directory (D-CF3-05). Each valid
 * `commandMap` key gives `<plugin>:<key>` (D-CF3-03). A nested command's name
 * holds a `:` that no skill identity can hold, so only the top level is read.
 * A missing path names none.
 */
export async function commandUpstreamNames(
  pluginName: string,
  pluginRoot: string,
  commandPaths: readonly string[],
  commandMap: readonly CommandMapEntry[] = [],
  boundary = copyManifestBoundary(pluginRoot),
): Promise<ReadonlySet<string>> {
  const declared = await Promise.all(
    commandPaths.map((commandPath) =>
      declaredBasenames(path.resolve(pluginRoot, commandPath), boundary),
    ),
  );
  const mapped = await Promise.all(
    commandMap.map((mapEntry) => mapEntryNames(pluginName, boundary, mapEntry)),
  );
  return new Set([
    ...declared.flat().map((basename) => `${pluginName}:${basename}`),
    ...mapped.flat(),
  ]);
}

async function collectSkill(
  discovery: SkillDiscovery,
  sourceName: string,
  skillDir: string,
  warnDir: string,
): Promise<boolean> {
  const file = path.join(skillDir, "SKILL.md");
  const target = await componentTarget(discovery.boundary, file, discovery.warnings);
  if (!target?.stats.isFile()) {
    return false;
  }

  await admitSkill(discovery, sourceName, skillDir, warnDir, target.path);
  return true;
}

/**
 * D-07 first-wins skip. Names the WINNING source rather than blaming an
 * earlier `componentPaths.skills` entry: under D-141-04 the two sides of a
 * collision are just as often two subdirs of ONE entry (`acme-foo/` and
 * `foo/` in plugin `acme`), where there is no earlier entry to blame. Naming
 * the winner is true either way and more useful. Matches the commands
 * bridge's warning of the same shape.
 */
function duplicateWarning(
  sourceName: string,
  skillsDir: string,
  generatedName: string,
  winningSourceName: string,
): string {
  return (
    `skill source "${sourceName}" in "${skillsDir}" elides to generated name ` +
    `"${generatedName}", already produced by skill source "${winningSourceName}"; ` +
    `ignoring duplicate.`
  );
}

/**
 * D-CF2-03 skip. It names no directory, so the whole line survives the
 * absolute-path redaction of the install notification.
 */
function shadowedByCommandWarning(sourceName: string, identityName: string): string {
  return (
    `skill source "${sourceName}" has the same name "${identityName}"` +
    ` as a command of the plugin; ignoring the skill.`
  );
}

/**
 * Admits the skill directory `skillDir`, named `sourceName`, unless an
 * earlier entry already reached it (MANF-03, silent), a command of the plugin
 * has its upstream name (D-CF2-03), or an earlier skill has its generated name
 * (D-07 / D-141-04). `warnDir` is the directory the duplicate warning names:
 * the parent for a subdir, the skill dir itself for a declared skill dir.
 */
async function admitSkill(
  discovery: SkillDiscovery,
  sourceName: string,
  skillDir: string,
  warnDir: string,
  skillFile: string,
): Promise<void> {
  // Defense in depth: assertSafeName throws on path separators, control
  // chars, and ".."/".".
  assertSafeName(sourceName, `skill directory name in ${warnDir}`);

  // MANF-03 / D-01-21: a directory already reached through an earlier
  // component path is the same skill, not a duplicate.
  const resolvedDir = path.resolve(skillDir);
  if (discovery.seenByDir.has(resolvedDir)) {
    return;
  }

  discovery.seenByDir.add(resolvedDir);
  const fields = await readFrontmatterName(skillFile, sourceName);
  if (fields.warning !== undefined) {
    discovery.warnings.push(fields.warning);
    return;
  }

  const identityName = skillIdentityName(discovery.pluginName, sourceName);
  if (discovery.commandNames.has(identityName)) {
    discovery.warnings.push(shadowedByCommandWarning(sourceName, identityName));
    return;
  }

  // D-07: first-wins dedup by the name the FOLDER generates. The second
  // occurrence is a soft-fail with a descriptive warning. RN-6 / D-141-04:
  // the loser may sit in the winner's own parent -- `acme-foo/` and `foo/` in
  // plugin `acme` both generate `acme-foo` -- and it takes the same skip.
  const folderGeneratedName = generatedSkillName(discovery.pluginName, sourceName);
  const winner = discovery.seenByGenerated.get(folderGeneratedName);
  if (winner !== undefined) {
    discovery.warnings.push(
      duplicateWarning(sourceName, warnDir, folderGeneratedName, winner.sourceName),
    );
    return;
  }

  discovery.seenByGenerated.set(folderGeneratedName, {
    frontmatterName: fields.name,
    sourceName,
    folderGeneratedName,
    skillDir,
    ...(skillFile !== path.join(skillDir, "SKILL.md") && { skillFile }),
  });
}

/**
 * D-SKN-01: reads the source name, or a warning when the skill is too large.
 */
async function readFrontmatterName(
  skillFile: string,
  sourceName: string,
): Promise<{ name?: string; warning?: string }> {
  try {
    const content = await readFile(skillFile, "utf8");
    const warning = frontmatterSizeWarning(content, `${sourceName}/SKILL.md`);
    if (warning !== undefined) {
      return { warning };
    }

    const { name } = parseSkillSourceFrontmatter(stripBom(content)).parsed.frontmatter;
    return typeof name === "string" ? { name } : {};
  } catch {
    // A file that cannot be read, or a frontmatter that does not parse, has
    // no `name` to give. The folder names the skill, and staging reports the
    // failed read or degrades the skill (SKILL-01).
    return {};
  }
}

/**
 * D-SKN-01: the Pi name that the frontmatter `name` gives a skill, or
 * `undefined` for a name that cannot name one: a name with no letter or
 * digit, which would become a hash, and a name `generatedSkillName` refuses,
 * such as one with a path separator.
 */
function nameGeneratedName(pluginName: string, name: string | undefined): string | undefined {
  if (name === undefined || !/[A-Za-z0-9]/.test(name)) {
    return undefined;
  }

  try {
    return generatedSkillName(pluginName, name);
  } catch {
    // The folder names the skill.
    return undefined;
  }
}

/**
 * D-SKN-01: names each admitted skill, in discovery order. Every folder name
 * is taken before a skill claims its frontmatter name.
 */
function nameSkills(
  pluginName: string,
  admitted: readonly AdmittedSkill[],
): Pick<DiscoverPluginSkillsResult, "discovered" | "skillsByFolderName"> {
  const taken = new Set(admitted.map((skill) => skill.folderGeneratedName));
  const skillsByFolderName = new Map<string, string>();

  const discovered = admitted.map(({ folderGeneratedName, frontmatterName, ...source }) => {
    const named = nameGeneratedName(pluginName, frontmatterName);
    if (named === undefined || taken.has(named)) {
      return { ...source, generatedName: folderGeneratedName };
    }

    taken.add(named);
    skillsByFolderName.set(folderGeneratedName, named);
    return { ...source, generatedName: named };
  });

  return { discovered: Object.freeze(discovered), skillsByFolderName };
}

/**
 * Enumerates the skill subdirs of ONE `componentPaths.skills` element, in
 * stable `localeCompare` order, admitting each through `admitSkill`.
 */
async function collectSkillSubdirs(discovery: SkillDiscovery, skillsDir: string): Promise<void> {
  const entries = await readDirEntriesTolerant(skillsDir);
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of sorted) {
    if (entry.name.startsWith(".") || (!entry.isDirectory() && !entry.isSymbolicLink())) {
      continue;
    }

    const candidate = path.join(skillsDir, entry.name);
    // eslint-disable-next-line no-await-in-loop -- preserve warning order
    const target = await componentTarget(discovery.boundary, candidate, discovery.warnings);
    if (target?.stats.isDirectory()) {
      // eslint-disable-next-line no-await-in-loop -- first-seen folder claims its name
      await collectSkill(discovery, entry.name, target.path, skillsDir);
    }
  }
}

/**
 * D-CF2-04: the conventional `skills` entry first, then every other
 * entry in its own order. The resolver appends the conventional folder after
 * the declared paths, but Claude Code keeps the `skills/` copy of a
 * skill that a declared path repeats, so discovery reads that folder first.
 */
function skillsFolderFirst(skillsDirs: readonly string[]): readonly string[] {
  return [
    ...skillsDirs.filter((skillsRel) => skillsRel === "skills"),
    ...skillsDirs.filter((skillsRel) => skillsRel !== "skills"),
  ];
}

/**
 * Enumerate skill subdirs in `resolved.componentPaths.skills`. The array
 * may be empty (no skills declared and no implicit-by-convention) or
 * contain one or more relative-or-absolute paths.
 *
 * Path resolution: a relative element is joined against
 * `resolved.pluginRoot`; an absolute element is used verbatim. The resolved
 * path may legally be missing (ENOENT-graceful per SK-5).
 *
 * Returns an empty array when no entries qualify. The resolver
 * guarantees `componentPaths` is populated for installable plugins (W-03:
 * no defensive fallback; trust the resolver contract).
 */
export async function discoverPluginSkills(input: {
  pluginName: string;
  resolved: Pick<MaterializablePlugin, "pluginRoot" | "componentPaths" | "boundary">;
}): Promise<DiscoverPluginSkillsResult> {
  const { pluginName, resolved } = input;

  // MANF-03 / D-01-21: `seenByDir` is keyed on the RESOLVED skill directory.
  // Two `componentPaths.skills` entries can reach one physical directory at
  // two different depths -- `skills/help` and the implicit-by-convention
  // `skills` above it -- and the resolver cannot collapse them, because each
  // is a legitimately distinct relative path. One directory reached twice is
  // one skill, not a collision, so it is skipped in silence. Two DIFFERENT
  // directories that merely elide to the same generated name keep their
  // D-141-04 warning. `path.resolve` is what makes the two lookups
  // comparable: a declared entry may carry a trailing separator that the
  // entry-level `path.join` never produces.
  //
  // `seenByGenerated` is the first-wins dedup by the name each folder
  // generates, across ALL declared skills dirs and within each one (D-141-04).
  const discovery: SkillDiscovery = {
    boundary: resolved.boundary ?? copyManifestBoundary(resolved.pluginRoot),
    pluginName,
    commandNames: await commandUpstreamNames(
      pluginName,
      resolved.pluginRoot,
      resolved.componentPaths.commands,
      resolved.componentPaths.commandMap,
      resolved.boundary,
    ),
    seenByGenerated: new Map<string, AdmittedSkill>(),
    seenByDir: new Set<string>(),
    warnings: [],
  };

  for (const skillsRel of skillsFolderFirst(resolved.componentPaths.skills)) {
    const skillsDir = path.isAbsolute(skillsRel)
      ? skillsRel
      : path.join(resolved.pluginRoot, skillsRel);

    // eslint-disable-next-line no-await-in-loop -- preserve warning order
    const target = await componentTarget(discovery.boundary, skillsDir, discovery.warnings);
    if (!target?.stats.isDirectory()) {
      continue;
    }

    const name = skillsDir === resolved.pluginRoot ? pluginName : path.basename(skillsDir);
    // eslint-disable-next-line no-await-in-loop -- a skill folder claims its own name before any child
    if (!(await collectSkill(discovery, name, target.path, skillsDir))) {
      // eslint-disable-next-line no-await-in-loop -- first-seen folder claims its name
      await collectSkillSubdirs(discovery, target.path);
    }
  }

  return {
    ...nameSkills(pluginName, [...discovery.seenByGenerated.values()]),
    warnings: Object.freeze(discovery.warnings),
  };
}
