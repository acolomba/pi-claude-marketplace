// bridges/commands/discover.ts
//
// Bridge primitive: enumerate `*.md` files under each declared
// `componentPaths.commands` entry, RECURSING into subdirectories. Returns a
// deterministic `DiscoveredCommand[]` plus a `warnings[]` channel for D-07
// soft-fails and for every entry the walk had to skip.
//
// Order is DFS pre-order: entries are name-sorted within one directory, and
// a subdirectory is walked in full at the point its own name sorts to. The
// array is NOT sorted by generated name. Order is load-bearing -- it IS the
// first-wins tiebreak below -- so a reader who assumes a flat sort
// mispredicts which side of a collision survives.
//
// CM-4: discovery is recursive. A file at `commands/build/web.md` is
// discovered with sourceName "build/web" and generatedName
// "<plugin>:build:web", one colon per path segment.
//
// That convention follows Claude Code's behavior, not its documentation. Claude Code
// loaded with `--plugin-dir` registers `acme:build:web` for that file and
// `acme:build:web:prod` for `commands/build/web/prod.md`, as the `slash_commands` field
// of the `system`/`init` message it emits under `--output-format stream-json` shows. Its
// documentation says otherwise: it calls the plugin `commands` field flat and gives a
// command name as "file name without extension". Do not cite the nested-skills
// passage here either -- a nested plugin SKILL is not registered by Claude
// Code at all, so it is the one component kind that demonstrably does not
// work the same way. The CM-2 elision is performed by
// `domain/name.ts::generatedCommandName`.
//
// D-07 (COMP-01): iterates over the array shape. First-wins dedup by
// generated command name (`<plugin>:<command>` per RN-1); a second
// occurrence is skipped with a warning naming the winner. Both directions
// collide: another `componentPaths.commands` entry, or two files under the
// SAME entry, since `acme-tools/lint.md` and `tools/lint.md` both name
// `acme:tools:lint` under D-141-01.
//
// A command path may include dot names and links within the manifest
// boundary. Use the link for the name and the checked target for reads.
// D-CF3-05: a declared command file takes its name from its basename.
//
// D-CF3-03: after the declared paths, the walk reads the entries of an
// object-map `commands` declaration (`componentPaths.commandMap`) in declared
// order. A `source` entry that names a command file is one command named
// `<plugin>:<key>`, the key named as a source name. A directory `source` is
// walked as a declared directory and its key is ignored. A `content` entry
// of `plugin.json` is an inline command named the same way; a marketplace
// entry's `content` entry is dropped with a warning (D-CF3-04). A key Claude
// Code would refuse, a source that is missing or is not a command file, and
// a second key on a file already loaded are skipped with a warning. Because
// the declared paths come first, a declared file wins a name it shares with
// a map key.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { componentTarget } from "../../domain/component-target.ts";
import { copyManifestBoundary, type ManifestBoundary } from "../../domain/manifest-containment.ts";
import { generatedCommandName } from "../../domain/name.ts";
import { commandSizeWarning } from "../../domain/skill-source-frontmatter.ts";
import { commandMapKeyRefusal } from "../../shared/command-map-key.ts";
import { CommandNameError } from "../../shared/errors-bridges.ts";
import { causeChainTrailer, errorMessage, isErrnoException } from "../../shared/errors.ts";
import { isPlainMarkdownFile, readDirEntriesTolerant } from "../../shared/fs-utils.ts";
import { showHiddenCharacters } from "../../shared/hidden-characters.ts";

import type { CommandMapEntry, MaterializablePlugin } from "../../domain/resolver-types.ts";
import type { CommandOverrides, DiscoveredCommand } from "./types.ts";
import type { Dirent, Stats } from "node:fs";

/** D-07 return shape: `{ discovered, warnings }`. */
export interface DiscoverPluginCommandsResult {
  readonly discovered: readonly DiscoveredCommand[];
  readonly warnings: readonly string[];
}

/**
 * D-07 first-wins skip. Names the WINNING source rather than blaming an
 * earlier `componentPaths.commands` entry: since CM-4 made discovery
 * recursive the two sides of a collision are just as often two files under
 * one entry, and naming the winner is true either way and more useful.
 */
function duplicateWarning(
  sourceName: string,
  commandsDir: string,
  generatedName: string,
  winningSourceName: string,
): string {
  return (
    `command source "${sourceName}" in "${commandsDir}" elides to generated name ` +
    `"${generatedName}", already produced by command source "${winningSourceName}"; ` +
    `ignoring duplicate.`
  );
}

function relFrom(base: string, target: string): string {
  return path.relative(base, target).split(path.sep).join("/");
}

function unreadableDirWarning(dir: string, base: string, err: unknown): string {
  return (
    `command subdirectory "${relFrom(base, dir)}" in "${base}" cannot be read: ` +
    `${errorMessage(err)}; skipping subdirectory.`
  );
}

function unreadableFileWarning(file: string, base: string, err: unknown): string {
  return (
    `command file "${relFrom(base, file)}" in "${base}" cannot be read: ` +
    `${errorMessage(err)}; skipping file.`
  );
}

function badNameWarning(err: CommandNameError): string {
  return `${err.message} -- ${causeChainTrailer(err)}; skipping file.`;
}

/**
 * The errnos a single walk step answers with a skip instead of an install
 * failure.
 *
 * All four describe the entry, not the machine. A permission refusal
 * (EACCES, or EPERM on Windows) is a plugin-shape problem the author can
 * fix; ENOENT and ENOTDIR mean the entry `readdir` reported changed shape
 * or vanished before the walk reached it. Every other errno -- EIO on
 * failing storage, EMFILE when the process is out of descriptors, ENOMEM --
 * says the read itself is unreliable, so it propagates and fails the
 * install rather than quietly installing a subset of the plugin.
 */
const TOLERATED_WALK_ERRNOS: ReadonlySet<string> = new Set([
  "EACCES",
  "EPERM",
  "ENOENT",
  "ENOTDIR",
]);

function isToleratedWalkError(err: unknown): boolean {
  return isErrnoException(err) && TOLERATED_WALK_ERRNOS.has(err.code);
}

/**
 * Reads one directory of the walk. The two levels answer a read failure
 * differently.
 *
 * The declared `commands/` directory itself keeps `readDirEntriesTolerant`:
 * an absent directory (ENOENT) or a file in its place (ENOTDIR) means the
 * plugin declares no commands, and every other errno propagates as an
 * install failure.
 *
 * A subdirectory is a different question. It was found by `readdir`, so it
 * exists; a failure to read it (EACCES on a mode-000 directory, for example)
 * is a plugin-shape problem that must not abort the install. Skip it and
 * report it through the same `warnings[]` channel the D-07 first-wins skips
 * use.
 */
async function readWalkEntries(dir: string, base: string, warnings: string[]): Promise<Dirent[]> {
  if (dir === base) {
    return await readDirEntriesTolerant(dir);
  }

  try {
    return await readdir(dir, { withFileTypes: true, encoding: "utf8" });
  } catch (err) {
    if (!isToleratedWalkError(err)) {
      throw err;
    }

    warnings.push(unreadableDirWarning(dir, base, err));
    return [];
  }
}

/**
 * `generatedCommandName` with the directory context restored.
 *
 * `domain/name.ts` is a pure module: it knows the failing segment but not
 * the directory the file came from, so its label names only the source. The
 * throw site and the call site each hold half of the answer, and the call
 * site is where they meet. `CommandNameError` carries both, and the reason
 * rides `Error.cause`.
 *
 * The error is returned, not thrown: the one caller skips the file and
 * reports it on `warnings`, so it reads the typed value directly instead of
 * narrowing an `unknown` catch binding back to this class.
 */
function nameCommandInDir(
  pluginName: string,
  sourceName: string,
  base: string,
):
  | { readonly ok: true; readonly name: string }
  | { readonly ok: false; readonly error: CommandNameError } {
  try {
    return { ok: true, name: generatedCommandName(pluginName, sourceName) };
  } catch (err) {
    return { ok: false, error: new CommandNameError(sourceName, base, { cause: err }) };
  }
}

/**
 * One non-directory entry of the walk.
 *
 * Two things can go wrong per file, and neither may abort the install (a
 * tree that installs today must keep installing):
 *
 *   - The `lstat` behind `isPlainMarkdownFile` fails. A mode-0444 directory
 *     is readable but not searchable, so `readdir` lists its children and
 *     every `lstat` on one of them returns EACCES.
 *   - The relative path does not produce a valid generated name. D-141-02
 *     keeps the head verbatim when elision would empty it, so what remains
 *     is a segment that fails RN-2 on its own -- an ASCII control character
 *     or a literal backslash in a path component.
 *
 * Both skip the one file and report it on `warnings`.
 */
async function collectCommandFile(args: {
  dir: string;
  entry: Dirent;
  full: string;
  source: string;
  base: string;
  pluginName: string;
  out: DiscoveredCommand[];
  warnings: string[];
}): Promise<void> {
  const { dir, entry, full, base, pluginName, out, warnings } = args;

  let plain: boolean;
  try {
    plain = entry.isSymbolicLink()
      ? entry.name.endsWith(".md")
      : await isPlainMarkdownFile(dir, entry);
  } catch (err) {
    if (!isToleratedWalkError(err)) {
      throw err;
    }

    warnings.push(unreadableFileWarning(full, base, err));
    return;
  }

  if (!plain) {
    return;
  }

  const sourceName = args.source.slice(0, -3); // strip ".md"

  // Per-segment validation (including path-separator rejection) happens
  // inside generatedCommandName, which splits the `/`-separated sourceName
  // and validates each segment. The full sourceName intentionally contains
  // `/` for nested files, so it MUST NOT be passed to assertSafeName here.
  const named = nameCommandInDir(pluginName, sourceName, base);
  if (!named.ok) {
    warnings.push(badNameWarning(named.error));
    return;
  }

  out.push({ kind: "file", sourceName, generatedName: named.name, commandFile: full });
}

/** Walks the checked folder while keeping the names the plugin gave its links. */
async function walkCommandsDir(
  dir: string,
  pluginName: string,
  out: DiscoveredCommand[],
  warnings: string[],
  boundary: ManifestBoundary,
  prefix = "",
  parents: readonly string[] = [],
): Promise<void> {
  const base = parents[0] ?? dir;
  const entries = await readWalkEntries(dir, base, warnings);
  const ancestors = [...parents, dir];
  for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(dir, entry.name);
    const target = entry.isSymbolicLink()
      ? // eslint-disable-next-line no-await-in-loop -- report skipped links in discovery order
        await componentTarget(boundary, file, warnings, ancestors)
      : { path: file, stats: entry };
    const source = prefix + entry.name;
    if (target?.stats.isDirectory()) {
      // eslint-disable-next-line no-await-in-loop -- preserve depth-first order
      await walkCommandsDir(
        target.path,
        pluginName,
        out,
        warnings,
        boundary,
        source + "/",
        ancestors,
      );
    } else if (target?.stats.isFile()) {
      // eslint-disable-next-line no-await-in-loop -- preserve first-wins order
      await collectCommandFile({
        dir,
        entry,
        full: target.path,
        source,
        base,
        pluginName,
        out,
        warnings,
      });
    }
  }
}

/**
 * D-CF3-05: the warning for a declared commands path that is neither a
 * directory nor a command file. It names the path relative to the plugin
 * root, in the walk's wording.
 */
function declaredPathWarning(declared: string, pluginRoot: string, reason: string): string {
  return `declared command path "${relFrom(pluginRoot, declared)}" in "${pluginRoot}" ${reason}; skipping path.`;
}

function declaredFileRefusal(declared: string, stats: Stats): string | undefined {
  if (!stats.isFile()) {
    return "is not a regular file";
  }

  return declared.endsWith(".md") ? undefined : "is not a markdown file";
}

/**
 * D-CF3-05: the commands that one declared `componentPaths.commands` entry
 * holds. A directory is walked recursively, a command file is one command
 * named from its basename, and every other path is skipped with a warning.
 * The caller folds the result into its first-wins sets in declared order.
 */
async function discoverDeclaredPath(
  declared: string,
  boundary: ManifestBoundary,
  pluginName: string,
  warnings: string[],
): Promise<DiscoveredCommand[]> {
  const found: DiscoveredCommand[] = [];
  const { pluginRoot } = boundary;
  const target = await componentTarget(boundary, declared, warnings);
  if (target === undefined) {
    return found;
  }

  if (target.stats.isDirectory()) {
    await walkCommandsDir(target.path, pluginName, found, warnings, boundary);
    return found;
  }

  const refusal = declaredFileRefusal(declared, target.stats);
  if (refusal !== undefined) {
    warnings.push(declaredPathWarning(declared, pluginRoot, refusal));
    return found;
  }

  const sourceName = path.basename(declared).slice(0, -3); // strip ".md"
  const named = nameCommandInDir(pluginName, sourceName, path.dirname(declared));
  if (!named.ok) {
    warnings.push(badNameWarning(named.error));
    return found;
  }

  found.push({ kind: "file", sourceName, generatedName: named.name, commandFile: target.path });
  return found;
}

/**
 * D-CF3-03: the warning for a command map entry the walk skips, in the
 * walk's wording. It names the key and no absolute path: the install row
 * already names the plugin, and the paths it quotes are relative to the
 * plugin root.
 */
function mapEntryWarning(key: string, reason: string): string {
  return showHiddenCharacters(`command map entry "${key}" ${reason}; skipping entry.`);
}

/**
 * D-CF3-03: the generated name of a map key, or why the key cannot name a
 * command. The key is a source name, so CM-2 elision applies and a `/` opens
 * a `:` segment, as for a nested file.
 */
function nameMapKey(
  pluginName: string,
  key: string,
): { readonly ok: true; readonly name: string } | { readonly ok: false; readonly reason: string } {
  const refusal = commandMapKeyRefusal(key);
  if (refusal !== undefined) {
    return { ok: false, reason: refusal };
  }

  try {
    return { ok: true, name: generatedCommandName(pluginName, key) };
  } catch (err) {
    return {
      ok: false,
      reason: `cannot name a command (${errorMessage(err).replace(/\.$/u, "")})`,
    };
  }
}

/** What one command map entry adds to the discovery. */
interface MapEntryDiscovery {
  readonly found: readonly DiscoveredCommand[];
  /** The key that names the found command; absent for a walked directory. */
  readonly key?: string;
}

type SourceMapEntry = Extract<CommandMapEntry, { readonly source: string }>;
type InlineMapEntry = Extract<CommandMapEntry, { readonly content: string }>;

/** D-CF3-03: the overrides a map entry gives its command, when it gives any. */
function mapEntryOverrides(mapEntry: CommandMapEntry): { readonly overrides?: CommandOverrides } {
  const { description, argumentHint, model } = mapEntry;
  const overrides: CommandOverrides = {
    ...(description !== undefined && { description }),
    ...(argumentHint !== undefined && { argumentHint }),
    ...(model !== undefined && { model }),
  };
  return Object.keys(overrides).length === 0 ? {} : { overrides };
}

/**
 * D-CF3-03: the commands a `source` entry holds. A directory is walked as a
 * declared directory, and its key and overrides are ignored, as Claude Code
 * does. A command file is one command named after the key, carrying
 * the overrides. A bad key or a source that is not a command file skips the
 * entry with a warning.
 */
async function discoverMapSource(
  mapEntry: SourceMapEntry,
  boundary: ManifestBoundary,
  pluginName: string,
  warnings: string[],
): Promise<MapEntryDiscovery> {
  const { pluginRoot } = boundary;
  const sourceFile = path.resolve(pluginRoot, mapEntry.source);
  const warningCount = warnings.length;
  const target = await componentTarget(boundary, sourceFile, warnings);
  if (target?.stats.isDirectory()) {
    const walked: DiscoveredCommand[] = [];
    await walkCommandsDir(target.path, pluginName, walked, warnings, boundary);
    return { found: walked };
  }

  const named = nameMapKey(pluginName, mapEntry.key);
  if (!named.ok) {
    warnings.push(mapEntryWarning(mapEntry.key, named.reason));
    return { found: [] };
  }

  const relative = relFrom(pluginRoot, sourceFile);
  if (target === undefined) {
    if (warningCount === warnings.length) {
      warnings.push(mapEntryWarning(mapEntry.key, `names "${relative}", which does not exist`));
    }

    return { found: [] };
  }

  const refusal = declaredFileRefusal(sourceFile, target.stats);
  if (refusal !== undefined) {
    warnings.push(mapEntryWarning(mapEntry.key, `names "${relative}", which ${refusal}`));
    return { found: [] };
  }

  const command: DiscoveredCommand = {
    kind: "file",
    sourceName: mapEntry.key,
    generatedName: named.name,
    commandFile: target.path,
    ...mapEntryOverrides(mapEntry),
  };
  return { found: [command], key: mapEntry.key };
}

/**
 * D-CF3-03: the inline command a `content` entry holds. Claude Code
 * loads `content` only from `plugin.json`; a marketplace entry's is dropped,
 * here with a warning (D-CF3-04). A bad key skips the entry with a warning.
 */
function discoverMapContent(
  mapEntry: InlineMapEntry,
  pluginName: string,
  warnings: string[],
): MapEntryDiscovery {
  if (mapEntry.origin === "entry") {
    warnings.push(
      mapEntryWarning(mapEntry.key, 'sets "content", which a marketplace entry cannot declare'),
    );
    return { found: [] };
  }

  const named = nameMapKey(pluginName, mapEntry.key);
  if (!named.ok) {
    warnings.push(mapEntryWarning(mapEntry.key, named.reason));
    return { found: [] };
  }

  const command: DiscoveredCommand = {
    kind: "inline",
    sourceName: mapEntry.key,
    generatedName: named.name,
    content: mapEntry.content,
    ...mapEntryOverrides(mapEntry),
  };
  return { found: [command], key: mapEntry.key };
}

/** The first-wins sets of one discovery, and its warnings. */
interface DiscoveryState {
  readonly byGenerated: Map<string, DiscoveredCommand>;
  /**
   * Keyed on the absolute source file of each admitted command. Two
   * componentPaths.commands entries that overlap -- "commands" and
   * "commands/build", say -- reach the same file at two different depths, so
   * it generates two DIFFERENT names and generated-name dedup cannot see it.
   * Keep the first admitted discovery silently; distinct files that generate
   * the same name still produce a warning. WR-02: a file whose command lost
   * its generated name was never loaded, so it claims no entry here.
   */
  readonly byFile: Map<string, DiscoveredCommand>;
  readonly warnings: string[];
}

/**
 * Whether `command` reads a file an earlier command already loaded. A file
 * found again is dropped silently, except when a map key names it: D-CF3-03
 * warns that the key loses to the command that loaded the file first. An
 * inline command reads no file, so it is never a repeat.
 */
function repeatsLoadedFile(
  state: DiscoveryState,
  command: DiscoveredCommand,
  where: string,
  mapKey: string | undefined,
): boolean {
  if (command.kind === "inline") {
    return false;
  }

  const fileWinner = state.byFile.get(command.commandFile);
  if (fileWinner === undefined) {
    return false;
  }

  if (mapKey !== undefined) {
    const file = relFrom(where, command.commandFile);
    state.warnings.push(
      mapEntryWarning(
        mapKey,
        `names "${file}", already loaded as command source "${fileWinner.sourceName}"`,
      ),
    );
  }

  return true;
}

/**
 * Folds one found command into the first-wins sets. `where` is the declared
 * path the command came from, or the plugin root for a map entry. A
 * generated name found again warns, in the map's wording for a map key
 * (D-07). Only an admitted command claims its source file.
 */
async function admitCommand(
  state: DiscoveryState,
  command: DiscoveredCommand,
  where: string,
  mapKey: string | undefined,
): Promise<void> {
  if (repeatsLoadedFile(state, command, where, mapKey)) {
    return;
  }

  // D-07 first-wins dedup by generated command name.
  const winner = state.byGenerated.get(command.generatedName);
  if (winner === undefined) {
    // Staging owns read errors so the ledger can report and roll back a failed command.
    const text =
      command.kind === "file"
        ? await readFile(command.commandFile, "utf8").catch(() => "")
        : command.content;
    const warning = commandSizeWarning(
      text,
      command.kind === "file" ? path.basename(command.commandFile) : command.sourceName,
    );
    if (warning !== undefined) {
      state.warnings.push(warning);
      return;
    }

    state.byGenerated.set(command.generatedName, command);
    if (command.kind === "file") {
      state.byFile.set(command.commandFile, command);
    }

    return;
  }

  state.warnings.push(
    mapKey === undefined
      ? duplicateWarning(command.sourceName, where, command.generatedName, winner.sourceName)
      : mapEntryWarning(
          mapKey,
          `elides to generated name "${command.generatedName}", already produced by command source "${winner.sourceName}"`,
        ),
  );
}

/**
 * Discovers the plugin's commands: each declared `componentPaths.commands`
 * entry in order, then each entry of the D-CF3-03 object map in declared
 * order, so a declared path's file wins a name it shares with a map key.
 */
export async function discoverPluginCommands(input: {
  pluginName: string;
  resolved: MaterializablePlugin;
}): Promise<DiscoverPluginCommandsResult> {
  // The resolver populates componentPaths.commands with one element per
  // declared (or implicit-by-convention) commands directory or, under
  // D-CF3-05, declared command file. Empty array means the plugin has no
  // commands -- return the empty discovered + no warnings.
  const { pluginRoot, componentPaths } = input.resolved;
  const boundary = input.resolved.boundary ?? copyManifestBoundary(pluginRoot);
  const state: DiscoveryState = { byGenerated: new Map(), byFile: new Map(), warnings: [] };

  for (const commandsRel of componentPaths.commands) {
    const commandsDir = path.isAbsolute(commandsRel)
      ? commandsRel
      : path.resolve(pluginRoot, commandsRel);

    // eslint-disable-next-line no-await-in-loop -- first-seen path wins the shared dedup sets
    const found = await discoverDeclaredPath(
      commandsDir,
      boundary,
      input.pluginName,
      state.warnings,
    );
    for (const command of found) {
      // eslint-disable-next-line no-await-in-loop -- the first command admitted claims the name
      await admitCommand(state, command, commandsDir, undefined);
    }
  }

  for (const mapEntry of componentPaths.commandMap ?? []) {
    const { found, key } =
      "source" in mapEntry
        ? // eslint-disable-next-line no-await-in-loop -- first-seen entry wins the shared dedup sets
          await discoverMapSource(mapEntry, boundary, input.pluginName, state.warnings)
        : discoverMapContent(mapEntry, input.pluginName, state.warnings);
    for (const command of found) {
      // eslint-disable-next-line no-await-in-loop -- the first command admitted claims the name
      await admitCommand(state, command, pluginRoot, key);
    }
  }

  return {
    discovered: Object.freeze([...state.byGenerated.values()]),
    warnings: Object.freeze(state.warnings),
  };
}
