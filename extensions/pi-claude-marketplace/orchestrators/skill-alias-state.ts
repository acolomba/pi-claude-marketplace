// orchestrators/skill-alias-state.ts
//
// D-CF2-02: the slash names a user can type for a bridged skill besides
// `/skill:<generated name>`. They are exactly Claude Code's names for the
// skill, which install stored in the record line of each staged `SKILL.md`
// (`readSkillRecord`); this module reads them back at session time and never
// reads the plugin source.
//
// D-CF2-02, extended to commands: a bridged command with a frontmatter `name`
// also answers to `<plugin>:<name>` and, for a name with no `:`, the bare
// `<name>`, as Claude Code names it.
// The staged command keeps its source frontmatter, so its names are read from
// the staged file at session time with the skills' own rule
// (`frontmatterNameAliases`).
//
// D-PG11-01: a bridged command also answers to the name Claude Code gives
// it, `<plugin>:<path>:<file>` with nothing elided, which install stored in the
// command's record (`readCommandRecord`). The Pi name keeps the
// D-141-01 elision, so `demo/commands/demo-lint.md` is `/demo:lint` and also
// answers to `/demo:demo-lint`. When the stored name is the Pi name, the
// reserved names below drop it. A frontmatter `name` replaces the path name in
// Claude Code, so a command that sets one does not answer to the stored name
// (`declaresFrontmatterName`). A command staged before D-PG11-01 has no
// stored name and gets this alias when its plugin is staged again; this
// module only reads.
//
// A name goes to the first skill or command that claims it, in loader order:
// the user root before the project root, and state order within a root. Every
// skill claims before any command, so a command alias never takes a name a
// skill already answers to. SK-6: a name that a Pi command of another source
// already has stays with that command.
//
// D-PG11-09: the same read of a staged file gives the menu text of each
// alias, the target's own `description` and `argument-hint`. A staged skill
// and a staged command keep both keys, and a skill's `description` already
// holds its `when_to_use` fold. Pi's terminal menu shows the text on an alias
// row only; Pi's own row of a skill has no place for the hint.
//
// D-PG6-18 / D-PG6-19: the same read pass gives the typed-line resolver the
// Claude-form name of each loaded bridged skill and the bridged commands Pi
// loaded. One cache (`createPluginNamesCache`) holds the table of a directory
// and trust state for a session, and the alias handler and the resolver share it.
//
// D-RG8-04: the same read pass gives the items that the user may not type
// (D-RG8-03), and the alias menu leaves them out. Their aliases stay in the
// table, so a typed refusal finds the item of an alias; the refusal reads the
// item's staged file itself when the line is typed (D-RG8-02).
//
// D-RG5-04: a scope whose state cannot be read is left out, and a loaded staged
// file that no longer reads or parses gives no name. The table says that it is
// incomplete, because a `Skill(<name>)` limit cannot tell the names of such
// items. An interrupted update can also leave stored names under a different
// prefix. Those files count as unread too. An incomplete table is not cached.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { readCommandRecord } from "../bridges/commands/command-record.ts";
import {
  declaresFrontmatterName,
  frontmatterNameAliases,
  readSkillRecord,
} from "../bridges/skills/skill-names.ts";
import { componentPrefix } from "../domain/name.ts";
import { isUserInvocable } from "../domain/user-invocable.ts";
import { loadState } from "../persistence/state-io.ts";
import { getAgentDir, parseFrontmatter } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { displayText } from "../shared/display-text.ts";
import { errorMessage } from "../shared/errors.ts";

import type { ExtensionAPI } from "../platform/pi-api.ts";

export interface SkillAliasState {
  readonly marketplaces: Readonly<
    Record<
      string,
      {
        readonly plugins: Readonly<
          Record<
            string,
            {
              readonly manifestName?: string | undefined;
              readonly resources: {
                readonly skills: readonly string[];
                readonly prompts?: readonly string[];
              };
            }
          >
        >;
      }
    >
  >;
}

export interface SkillAliasDependencies {
  readonly loadState: (extensionRoot: string) => Promise<SkillAliasState>;
  readonly getAgentDir: () => string;
  readonly readFile: (file: string) => Promise<string>;
}

/** D-PG11-09: the text an alias row of Pi's terminal menu shows for its target. */
export interface AliasMenuText {
  readonly description: string | undefined;
  readonly argumentHint: string | undefined;
}

/** What a plugin alias stands for: a bridged skill or a bridged command, with its menu text. */
export type PluginAliasTarget =
  | { readonly kind: "skill"; readonly generatedName: string; readonly menu: AliasMenuText }
  | { readonly kind: "command"; readonly name: string; readonly menu: AliasMenuText };

const DEFAULT_DEPENDENCIES: SkillAliasDependencies = {
  loadState,
  getAgentDir,
  readFile: (file) => readFile(file, "utf8"),
};

/** A skill or command of the state whose staged file Pi has loaded. */
interface LoadedEntry {
  readonly prefix: string;
  /** The generated skill name, or the command's Pi name. */
  readonly name: string;
  readonly file: string;
}

/** How one kind of bridged resource is found and named. */
interface AliasKind {
  /** The Pi command source that loads the kind. */
  readonly source: "skill" | "prompt";
  /** The names a plugin record lists for the kind. */
  readonly resources: (record: {
    readonly skills: readonly string[];
    readonly prompts?: readonly string[];
  }) => readonly string[];
  /** The staged file of `name` under the scope root `root`. */
  readonly stagedFile: (root: string, name: string) => string;
  /** The names the entry claims, read from its staged frontmatter. */
  readonly storedNames: (frontmatter: Record<string, unknown>) => readonly string[];
  readonly names: (
    entry: LoadedEntry,
    frontmatter: Record<string, unknown>,
    stored: readonly string[],
  ) => readonly string[];
}

/**
 * D-CF2-02 / T-02-17: the stored names in the forms install writes for a skill
 * of `pluginName`: names under the plugin's own prefix, and the one bare
 * frontmatter name. A record that claims other names was not written by
 * install for this plugin, so those names are dropped.
 */
function installedForms(pluginName: string, names: readonly string[]): readonly string[] {
  const prefix = `${pluginName}:`;
  const bare = names.find((name) => !name.includes(":"));
  return names.filter((name) => name.startsWith(prefix) || name === bare);
}

/**
 * The directory under the scope root `root` where install stages the
 * resources that Pi loads from `source`: the skills or the prompt templates.
 */
export function stagedResourcesDir(root: string, source: "skill" | "prompt"): string {
  return path.join(
    root,
    "pi-claude-marketplace",
    "resources",
    source === "skill" ? "skills" : "prompts",
  );
}

const SKILL_KIND: AliasKind = {
  source: "skill",
  resources: (record) => record.skills,
  stagedFile: (root, name) => path.join(stagedResourcesDir(root, "skill"), name, "SKILL.md"),
  // RMV-04 / D-CF2-02: a staged file with no stored names claims no name.
  storedNames: (frontmatter) => readSkillRecord(frontmatter)?.names ?? [],
  names: (entry, _frontmatter, stored) => installedForms(entry.prefix, stored),
};

/**
 * D-PG11-01 / T-02-17: the path name stored in the record of a command of
 * `pluginName`, in the form install writes: under the plugin's own prefix and
 * with no whitespace. A record that stores another name was not written by
 * install for this plugin, so the name is dropped. A frontmatter `name`
 * replaces the path name in Claude Code, so it is dropped then too.
 */
function storedClaudeName(
  pluginName: string,
  frontmatter: Record<string, unknown>,
  name: string | undefined,
): readonly string[] {
  if (declaresFrontmatterName(frontmatter.name)) {
    return [];
  }

  return name?.startsWith(`${pluginName}:`) === true && !/\s/.test(name) ? [name] : [];
}

const COMMAND_KIND: AliasKind = {
  source: "prompt",
  resources: (record) => record.prompts ?? [],
  stagedFile: (root, name) => path.join(stagedResourcesDir(root, "prompt"), `${name}.md`),
  storedNames: (frontmatter) => {
    const name = readCommandRecord(frontmatter)?.claudeName;
    return name === undefined ? [] : [name];
  },
  names: (entry, frontmatter, stored) => [
    ...storedClaudeName(entry.prefix, frontmatter, stored[0]),
    ...frontmatterNameAliases(entry.prefix, frontmatter.name),
  ],
};

/** The names and the menu text that the staged file of one loaded entry gives. */
interface EntryClaim {
  readonly entry: LoadedEntry;
  readonly names: readonly string[];
  readonly menu: AliasMenuText;
  /** D-RG8-03: whether the user may type the entry; a file that cannot be read stays invocable. */
  readonly userInvocable: boolean;
  /** D-RG5-04: whether the staged file did not read or parse, so it gave no name. */
  readonly unread: boolean;
}

/** A frontmatter value as menu text: a string with text, as pi-tui shows one. */
function menuString(value: unknown): string | undefined {
  const text = typeof value === "string" ? displayText(value) : "";
  return text === "" ? undefined : text;
}

/** A frontmatter value that `String()` shows as its own text. */
function isScalar(value: unknown): value is string | number | boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

/**
 * D-PG11-09: a staged `argument-hint` as menu text. Claude Code reads
 * the field with `String()`, so a number, a boolean, or a list of scalars
 * shows as its text, and `[change]` shows `change`. A mapping, or a list that
 * holds one or another list, gives no hint here, where Claude Code would show
 * the text of an object.
 */
function argumentHint(value: unknown): string | undefined {
  if (Array.isArray(value)) {
    return value.every(isScalar) ? menuString(String(value)) : undefined;
  }

  return isScalar(value) ? menuString(String(value)) : undefined;
}

/** D-PG11-09: the menu text of a staged skill or command. */
function menuText(frontmatter: Record<string, unknown>): AliasMenuText {
  return {
    description: menuString(frontmatter.description),
    argumentHint: argumentHint(frontmatter["argument-hint"]),
  };
}

/** The claim of the staged file of `entry`; no name when it cannot be read. */
async function entryClaim(
  kind: AliasKind,
  entry: LoadedEntry,
  dependencies: Pick<SkillAliasDependencies, "readFile">,
): Promise<EntryClaim> {
  let frontmatter: Record<string, unknown>;
  try {
    frontmatter = parseFrontmatter(await dependencies.readFile(entry.file)).frontmatter;
  } catch (err) {
    hookDebugLog(`skill aliases skip ${entry.file}: ${errorMessage(err)}`, "skills");
    return {
      entry,
      names: [],
      menu: { description: undefined, argumentHint: undefined },
      userInvocable: true,
      unread: true,
    };
  }

  const stored = kind.storedNames(frontmatter);
  const unread = stored.length > 0 && !stored.some((name) => name.startsWith(`${entry.prefix}:`));
  return {
    entry,
    names: unread ? [] : kind.names(entry, frontmatter, stored),
    menu: menuText(frontmatter),
    userInvocable: isUserInvocable(frontmatter),
    unread,
  };
}

/** The entries of the state under `root` whose staged file Pi has loaded, in state order. */
function loadedEntries(
  kind: AliasKind,
  state: SkillAliasState,
  root: string,
  loadedPaths: ReadonlySet<string>,
): readonly LoadedEntry[] {
  return Object.values(state.marketplaces)
    .flatMap((marketplace) => Object.entries(marketplace.plugins))
    .flatMap(([pluginName, plugin]) =>
      kind.resources(plugin.resources).map((name) => ({
        prefix: componentPrefix(pluginName, plugin),
        name,
        file: path.resolve(kind.stagedFile(root, name)),
      })),
    )
    .filter((entry) => loadedPaths.has(entry.file));
}

/** One scope root whose state could be read. */
interface ReadScope {
  readonly root: string;
  readonly state: SkillAliasState;
}

/**
 * The scope roots whose state can be read, user first, and whether a state
 * could not be read. T-02-17: the project root is read only when Pi trusts the
 * project (`projectTrusted`), as Claude Code loads no project-scope plugin
 * before the workspace is trusted.
 */
async function readScopes(
  cwd: string,
  projectTrusted: boolean,
  resolved: SkillAliasDependencies,
): Promise<{ readonly scopes: readonly ReadScope[]; readonly unreadScope: boolean }> {
  const roots = [resolved.getAgentDir(), ...(projectTrusted ? [path.join(cwd, ".pi")] : [])];
  const scopes: ReadScope[] = [];
  for (const root of roots) {
    let state: SkillAliasState;
    try {
      // eslint-disable-next-line no-await-in-loop -- two scope roots, one state read each
      state = await resolved.loadState(path.join(root, "pi-claude-marketplace"));
    } catch (err) {
      hookDebugLog(`skill aliases skip the state under ${root}: ${errorMessage(err)}`, "skills");
      continue;
    }

    scopes.push({ root, state });
  }

  return { scopes, unreadScope: scopes.length < roots.length };
}

/** The claims of the loaded entries of `kind`, user root first, state order within a root. */
async function kindClaims(
  kind: AliasKind,
  commands: ReturnType<ExtensionAPI["getCommands"]>,
  scopes: readonly ReadScope[],
  resolved: SkillAliasDependencies,
): Promise<readonly EntryClaim[]> {
  const loadedPaths = new Set(
    commands
      .filter((command) => command.source === kind.source)
      .map((command) => path.resolve(command.sourceInfo.path)),
  );
  const entries = scopes.flatMap(({ root, state }) =>
    loadedEntries(kind, state, root, loadedPaths),
  );
  return Promise.all(entries.map((entry) => entryClaim(kind, entry, resolved)));
}

/**
 * D-CF2-02: maps each name that a claim holds to the claim. The first claim
 * wins, and a name in `reserved`, which a Pi command of another source has,
 * is never mapped (SK-6).
 */
function claimedAliases(
  claims: readonly EntryClaim[],
  reserved: ReadonlySet<string>,
): ReadonlyMap<string, EntryClaim> {
  const aliases = new Map<string, EntryClaim>();
  for (const claim of claims) {
    for (const alias of claim.names) {
      if (!reserved.has(alias) && !aliases.has(alias)) {
        aliases.set(alias, claim);
      }
    }
  }

  return aliases;
}

/**
 * D-PG6-19: the Claude-form name of each loaded bridged skill or command, by
 * its generated or Pi name: the first name it claims under its plugin's
 * prefix. For a skill it is the stored identity `<plugin>:<directory>`, and
 * for a command the stored Claude Code name, or `<plugin>:<name>` when its
 * frontmatter sets a `name` (D-PG11-01). An entry staged with no record has
 * none. It is the entry's own name even when another claimant took it as an
 * alias.
 */
function claudeNames(claims: readonly EntryClaim[]): ReadonlyMap<string, ClaudeFormName> {
  const names = new Map<string, ClaudeFormName>();
  for (const { entry, names: claimed } of claims) {
    const own = claimed.find((name) => name.startsWith(`${entry.prefix}:`));
    if (own !== undefined) {
      names.set(entry.name, { name: own, prefix: entry.prefix });
    }
  }

  return names;
}

/** D-RG8-03: a claim whose staged frontmatter the user may not type. */
function refused(claim: EntryClaim): boolean {
  return !claim.userInvocable;
}

/** A qualified skill or command name and its full plugin prefix, which may contain colons. */
export interface ClaudeFormName {
  readonly name: string;
  readonly prefix: string;
}

/** The names a user can type for the bridged skills and commands Pi has loaded. */
export interface PluginNames {
  /**
   * D-CF2-02: every name a loaded bridged skill stored, mapped to its generated
   * name, then each name that a loaded bridged command answers to and no skill
   * claimed, mapped to the command's Pi name: the Claude Code name its record
   * stores (D-PG11-01), then the names its frontmatter `name` gives it. A
   * command alias never displaces a name a skill answers to. Each target
   * carries the menu text of the entry that claimed the alias (D-PG11-09).
   */
  readonly aliases: ReadonlyMap<string, PluginAliasTarget>;
  /** D-PG6-19: the Claude-form name of each loaded bridged skill, by its generated name. */
  readonly skills: ReadonlyMap<string, ClaudeFormName>;
  /** D-PG6-19: the Pi names of the loaded bridged commands. */
  readonly commands: ReadonlySet<string>;
  /**
   * D-RG5-04: the Claude-form name of each loaded bridged command, by its Pi
   * name, which can differ by the D-141-01 elision, by the Windows separator,
   * and by a frontmatter `name`.
   */
  readonly commandClaudeNames: ReadonlyMap<string, ClaudeFormName>;
  /**
   * D-RG8-03 / D-RG8-04: the Pi names of the loaded bridged skills
   * (`skill:<generated name>`) and commands (the template name) whose staged
   * frontmatter is not user-invocable. A staged file that cannot be read is
   * not listed.
   */
  readonly notUserInvocable: ReadonlySet<string>;
  /**
   * D-RG5-04: whether the state of a scope root or a loaded staged file could
   * not be read, so the table may lack the names of loaded skills and commands.
   */
  readonly incomplete: boolean;
}

/** D-RG8-04: the Pi name of the item that an alias names. */
export function aliasPiName(target: PluginAliasTarget): string {
  return target.kind === "skill" ? `skill:${target.generatedName}` : target.name;
}

/** D-CF2-02 / D-PG6-18: the plugin name table of a directory and trust state, in one read pass. */
export async function loadPluginNames(
  pi: ExtensionAPI,
  cwd: string,
  projectTrusted: boolean,
  dependencies: Partial<SkillAliasDependencies> = {},
): Promise<PluginNames> {
  const resolved = { ...DEFAULT_DEPENDENCIES, ...dependencies };
  const commands = pi.getCommands();
  const reserved = new Set(
    commands.filter((command) => command.source !== "skill").map((command) => command.name),
  );
  const { scopes, unreadScope } = await readScopes(cwd, projectTrusted, resolved);
  const [skillClaims, commandClaims] = await Promise.all([
    kindClaims(SKILL_KIND, commands, scopes, resolved),
    kindClaims(COMMAND_KIND, commands, scopes, resolved),
  ]);
  const aliases = new Map<string, PluginAliasTarget>();
  for (const [alias, { entry, menu }] of claimedAliases(skillClaims, reserved)) {
    aliases.set(alias, { kind: "skill", generatedName: entry.name, menu });
  }

  for (const [alias, { entry, menu }] of claimedAliases(commandClaims, reserved)) {
    if (!aliases.has(alias)) {
      aliases.set(alias, { kind: "command", name: entry.name, menu });
    }
  }

  return {
    aliases,
    skills: claudeNames(skillClaims),
    commands: new Set(commandClaims.map(({ entry }) => entry.name)),
    commandClaudeNames: claudeNames(commandClaims),
    notUserInvocable: new Set([
      ...skillClaims.filter(refused).map(({ entry }) => `skill:${entry.name}`),
      ...commandClaims.filter(refused).map(({ entry }) => entry.name),
    ]),
    incomplete: unreadScope || [...skillClaims, ...commandClaims].some(({ unread }) => unread),
  };
}

/** The plugin name table of each directory and trust state, loaded once per session. */
export interface PluginNamesCache {
  readonly get: (cwd: string, projectTrusted: boolean) => Promise<PluginNames>;
  /** Empties the cache; the `session_start` handler of the alias handler calls it. */
  readonly clear: () => void;
}

/**
 * D-PG6-18: the one cache of the plugin name table, which the alias handler and
 * the typed-line resolver share; `load` is `loadPluginNames` in production.
 * Creating it calls nothing on `pi`.
 */
export function createPluginNamesCache(
  pi: ExtensionAPI,
  load: (pi: ExtensionAPI, cwd: string, projectTrusted: boolean) => Promise<PluginNames>,
): PluginNamesCache {
  // T-02-17: the table of an untrusted project leaves out its project skills,
  // so it is kept apart from the table of the same directory once trusted.
  const cache = new Map<string, Promise<PluginNames>>();
  return {
    get: (cwd, projectTrusted) => {
      const key = `${projectTrusted ? "trusted" : "untrusted"}\0${cwd}`;
      let names = cache.get(key);
      if (names === undefined) {
        const loading = load(pi, cwd, projectTrusted);
        names = loading;
        cache.set(key, loading);
        // A rejected load, or an incomplete table, is not kept: the next
        // lookup loads the table again.
        function drop(): void {
          if (cache.get(key) === loading) {
            cache.delete(key);
          }
        }

        void loading.then((table) => {
          if (table.incomplete) {
            drop();
          }
        }, drop);
      }

      return names;
    },
    clear: () => {
      cache.clear();
    },
  };
}
