// domain/submodule-selection.ts
//
// D-SG-39: which submodules of a marketplace clone hold its plugin files, as
// Claude Code chooses them before it fetches any (upstream
// `H1o`'s selection, through `xvi`). The rule reads the manifest leniently
// (upstream `Pvi`): only an object with a `plugins` array counts, and of each
// entry only a string `source`. A source `.` is the root plugin; a source that
// starts with `./` names a plugin path, normalized as upstream `i9e` does (a
// backslash read as `/`, the path normalized, its outer slashes dropped, and
// lower-cased), and a path that climbs out with `..` is dropped. A `./` source
// that normalizes to nothing, such as `./`, is the root plugin too. Any other
// source, an object source included, names no path. It never goes through the
// strict manifest loader or `parsePluginSource`, which accept other spellings
// and would select other submodules. Like upstream, the JSON read drops a
// leading byte order mark.
//
// The tracked links of the clone add paths too, for every manifest (upstream
// `Ovi`): a link whose target is relative adds the target's path, which is
// the link's folder joined with the target and normalized like a plugin
// path. An absolute target, POSIX or Windows, adds nothing. The rule reads
// a link's target as text and never follows the link.
//
// A submodule is selected when it contains a plugin path or a plugin path
// contains it, compared without case (upstream `Ivi`). Every submodule is
// selected (`"all"`) when the manifest cannot be read, does not parse, or has
// no `plugins` array, when it names more than 10,000 plugin paths, when the
// tracked links cannot be read safely, and when the selected paths, joined
// by spaces, pass 24,000 characters.
//
// A root plugin gets every submodule or none (upstream `M1o`, `Cvi`, `Mvi`).
// A `SKILL.md` at the clone root gives every submodule. Otherwise the plugin
// paths gain the component directories and every path that a string of the
// root entry, of a `plugin.json`, or of a config file names: a `./x` path, or
// an `x` after the plugin root variable in any of its shell, PowerShell, or
// batch spellings (`$CLAUDE_PLUGIN_ROOT/x`, `${CLAUDE_PLUGIN_ROOT}/x`,
// `$env:CLAUDE_PLUGIN_ROOT\x`, `%CLAUDE_PLUGIN_ROOT%\x`, quoted or not). A
// file that does not parse or cannot be read, a string of the entry or of a
// `plugin.json` that is the plugin root itself (`.` or `./`), or more than
// 10,000 paths give every submodule. When a path then touches a submodule,
// every submodule is fetched. Otherwise the index decides: when a file under
// the top-level names of the manifest, the read files, and the paths holds a
// submodule path, in any case and with either slash, every submodule is
// fetched, and when none does, none is. A failed search, or patterns and
// files that join to more than 24,000 characters, fetch every submodule.
//
// A source of one bare word is first placed under the manifest's
// `metadata.pluginRoot`, by the two functions that the catalog reader uses
// (D-CPL5-08). Every other source is read as written.
//
// The module is pure: the caller reads the manifest text and the submodule
// paths and passes them in, with the tracked links, the reads of a root
// plugin, and the index search as functions. The rule reads the links only
// once the manifest reads, and the rest only for a root plugin.

import path from "node:path";

import { declaredPluginRoot, entrySourceUnderRoot } from "./manifest.ts";

/** Every submodule, or the paths of the selected ones, in their recorded order. */
export type SubmoduleSelection = readonly string[] | "all";

/** A file of the root plugin as the caller read it: its text, absent, or unreadable. */
export type RootPluginFileRead = { readonly text: string } | "absent" | "unreadable";

/** The reads of a root plugin, which the rule makes only when the manifest has one. */
export interface RootPluginReads {
  /** Whether the clone root holds anything at `SKILL.md`. */
  readonly holdsSkill: () => Promise<boolean>;
  /** The file at the POSIX path `file` inside the clone. */
  readonly readFile: (file: string) => Promise<RootPluginFileRead>;
}

/**
 * Whether a file of the clone's index among `files` holds one of `patterns`,
 * as a fixed string in any case, or undefined when the search failed.
 */
export type SubmoduleIndexSearch = (
  patterns: readonly string[],
  files: readonly string[],
) => Promise<boolean | undefined>;

/** A link the clone's index tracks: its POSIX path and its target, as written. */
export interface TrackedLink {
  readonly path: string;
  readonly target: string;
}

/** What the selection reads: the candidate submodules, the manifest text, and the clone's reads. */
export interface SubmoduleSelectionInput {
  /** The submodule paths that both `.gitmodules` and the index record. */
  readonly submodules: readonly string[];
  /** The text of the marketplace manifest, or undefined when it could not be read. */
  readonly manifest: string | undefined;
  /** The tracked links of the clone, or undefined when they cannot be read safely. */
  readonly trackedLinks: () => Promise<readonly TrackedLink[] | undefined>;
  /** The reads of a root plugin. */
  readonly rootPlugin: RootPluginReads;
  /** The index search a root plugin with no path in a submodule asks. */
  readonly searchIndex: SubmoduleIndexSearch;
}

/** Upstream's ceiling on the plugin paths one manifest may name. */
const PLUGIN_PATH_LIMIT = 10_000;

/** Upstream's ceiling on the selected paths, joined by spaces, in characters. */
const SELECTION_LENGTH_LIMIT = 24_000;

/** The manifest the rule reads, as a POSIX path inside the clone. */
const MANIFEST_FILE = ".claude-plugin/marketplace.json";

/**
 * The two places of a root plugin's `plugin.json` (upstream `x1o`). In these,
 * as in the root entry, a string that is the plugin root itself selects every
 * submodule.
 */
const PLUGIN_JSON_FILES = [".claude-plugin/plugin.json", "plugin.json"] as const;

/** The files of a root plugin the rule reads after its `plugin.json` (upstream `Rvi`). */
const CONFIG_FILES = [".mcp.json", ".lsp.json", "hooks/hooks.json", "monitors/monitors.json"];

/** Every file of a root plugin the rule reads, the `plugin.json` places first. */
const ROOT_PLUGIN_FILES = [...PLUGIN_JSON_FILES, ...CONFIG_FILES];

/** The component directories a root plugin may hold (upstream `vvi`). */
const COMPONENT_DIRECTORIES = [
  "commands",
  "skills",
  "agents",
  "hooks",
  "themes",
  "output-styles",
  "monitors",
  "workflows",
  "bin",
  "hljs",
];

/** A `.` that starts a string or follows a character that is neither a dot nor a word character. */
const DOT_PREFIX = String.raw`(?:^|[^.\w])\.`;

/**
 * The plugin root variable as `$NAME`, `${NAME}`, `$env:NAME`, or `%NAME%`,
 * optionally closed by a quote.
 */
const VARIABLE_PREFIX = String.raw`(?:\$(?:env:)?\{?|%)CLAUDE_PLUGIN_ROOT[}%]?["']?`;

/**
 * A plugin path inside a string (upstream `Cvi`): either prefix, then a slash
 * or a backslash, then the path, up to a space, a quote, a backtick, `$`,
 * `,`, `;`, `:`, a bracket, or a backslash.
 */
const PLUGIN_ROOT_PATH = new RegExp(
  String.raw`(?:${DOT_PREFIX}|${VARIABLE_PREFIX})[/\\]([^\s"'${"`"}$,;:()[\]{}\\]+)`,
  "g",
);

/** A string that starts with `./` or `.\`, which is itself a relative path, as `.` is. */
const RELATIVE_PATH = /^\.[/\\]/;

/** The plugin paths a manifest names, and the values of each root plugin entry. */
interface ManifestPlugins {
  readonly paths: ReadonlySet<string>;
  /** For each root plugin entry, the values of its fields other than `source`. */
  readonly rootEntries: readonly (readonly unknown[])[];
}

/** The plugin paths the rule matches, and for a root plugin the files of the index search. */
interface PluginPaths {
  readonly paths: readonly string[];
  readonly searchFiles?: readonly string[];
}

/**
 * Upstream `i9e`: `text` as a plugin path, `""` for the root, or undefined
 * for a path that climbs out of the clone.
 */
function normalizedPluginPath(text: string): string | undefined {
  const normalized = path.posix
    .normalize(text.replaceAll("\\", "/"))
    // `normalize` leaves at most one slash at each end.
    .replace(/^\/|\/$/g, "")
    .toLowerCase();
  if (normalized === "." || normalized === "") {
    return "";
  }

  return normalized === ".." || normalized.startsWith("../") ? undefined : normalized;
}

/**
 * The plugin path a manifest entry's `source` names: `""` for the root
 * plugin, a normalized path for a `./` source, or undefined for any other.
 */
function pluginPathOf(source: string): string | undefined {
  if (source === ".") {
    return "";
  }

  return source.startsWith("./") ? normalizedPluginPath(source) : undefined;
}

/** Whether `value` is a JSON object, not an array or null. */
function isJsonObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * The JSON value of `text` without a leading byte order mark, or null when
 * the text is empty or does not parse.
 */
function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text.startsWith("\uFEFF") ? text.slice(1) : text);
  } catch {
    return null;
  }
}

/** The plugin path a manifest entry names, or undefined when it names none. */
function entryPluginPath(
  entry: Readonly<Record<string, unknown>>,
  pluginRoot: string | undefined,
): string | undefined {
  const source = entrySourceUnderRoot(entry.source, pluginRoot);
  return typeof source === "string" ? pluginPathOf(source) : undefined;
}

/** The values of the fields of the manifest entry `entry` other than `source`. */
function entryValues(entry: Readonly<Record<string, unknown>>): readonly unknown[] {
  return Object.entries(entry).flatMap(([key, value]) => (key === "source" ? [] : [value]));
}

/**
 * Upstream `Pvi`: the distinct plugin paths of the manifest `text` and the
 * values of its root plugin entries, or undefined when it cannot be read that
 * way.
 */
function manifestPlugins(text: string): ManifestPlugins | undefined {
  const document = parsedJson(text);
  if (!isJsonObject(document) || !Array.isArray(document.plugins)) {
    return undefined;
  }

  const pluginRoot = declaredPluginRoot(document);
  const paths = new Set<string>();
  const rootEntries: (readonly unknown[])[] = [];
  for (const entry of (document.plugins as readonly unknown[]).filter((entry) =>
    isJsonObject(entry),
  )) {
    const pluginPath = entryPluginPath(entry, pluginRoot);
    if (pluginPath === "") {
      rootEntries.push(entryValues(entry));
    } else if (pluginPath !== undefined) {
      paths.add(pluginPath);
    }
  }

  return { paths, rootEntries };
}

/** Every string inside the JSON value `value`, at any depth. */
function stringsIn(value: unknown): readonly string[] {
  const strings: string[] = [];
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const next = pending.pop();
    if (typeof next === "string") {
      strings.push(next);
    } else if (typeof next === "object" && next !== null) {
      for (const member of Object.values(next)) {
        pending.push(member);
      }
    }
  }

  return strings;
}

/**
 * Adds the plugin path `candidate` names to `candidates`. Answers false when
 * it is the plugin root and `refusesRoot`, or when the candidates pass
 * 10,000.
 */
function addCandidate(candidates: Set<string>, candidate: string, refusesRoot: boolean): boolean {
  const pluginPath = normalizedPluginPath(candidate);
  if (pluginPath === undefined) {
    return true;
  }

  if (pluginPath === "") {
    return !refusesRoot;
  }

  candidates.add(pluginPath);
  return candidates.size <= PLUGIN_PATH_LIMIT;
}

/**
 * Adds every plugin path the string `text` names to `candidates`: each match
 * of the plugin path pattern, and `text` itself when it is a relative path.
 * Answers false when the rule must fetch every submodule, which a string that
 * is the plugin root itself does when `refusesRoot`.
 */
function addCandidatesOf(candidates: Set<string>, text: string, refusesRoot: boolean): boolean {
  const named = [...text.matchAll(PLUGIN_ROOT_PATH)].flatMap((match) => match.slice(1));
  const relative = text === "." || RELATIVE_PATH.test(text);
  return (relative ? [...named, text] : named).every((candidate) =>
    addCandidate(candidates, candidate, refusesRoot && candidate === text),
  );
}

/** Upstream `M1o`: adds the plugin paths every string inside `value` names to `candidates`. */
function collectCandidates(candidates: Set<string>, value: unknown, refusesRoot: boolean): boolean {
  return stringsIn(value).every((text) => addCandidatesOf(candidates, text, refusesRoot));
}

/** Adds the plugin paths of one read root plugin file; an absent file adds nothing. */
function collectFromFile(
  candidates: Set<string>,
  read: RootPluginFileRead,
  refusesRoot: boolean,
): boolean {
  if (read === "absent") {
    return true;
  }

  const document = read === "unreadable" ? null : parsedJson(read.text);
  return document !== null && collectCandidates(candidates, document, refusesRoot);
}

/**
 * The plugin paths that the root entries and the root plugin's files name,
 * or undefined when the clone root holds a `SKILL.md` or the rule must fetch
 * every submodule.
 */
async function rootPluginCandidates(
  rootEntries: readonly (readonly unknown[])[],
  reads: RootPluginReads,
): Promise<ReadonlySet<string> | undefined> {
  if (await reads.holdsSkill()) {
    return undefined;
  }

  const candidates = new Set<string>();
  if (!collectCandidates(candidates, rootEntries, true)) {
    return undefined;
  }

  const files = await Promise.all(ROOT_PLUGIN_FILES.map((file) => reads.readFile(file)));
  const collected = files.every((read, index) =>
    collectFromFile(candidates, read, index < PLUGIN_JSON_FILES.length),
  );
  return collected ? candidates : undefined;
}

/** The first segment of the plugin path `pluginPath`. */
function topLevelName(pluginPath: string): string {
  const slash = pluginPath.indexOf("/");
  return slash === -1 ? pluginPath : pluginPath.slice(0, slash);
}

/**
 * The files of a root plugin's index search: the top-level names of the
 * manifest, of each file the rule reads, and of every plugin path, once each.
 */
function searchFilesOf(paths: Iterable<string>): readonly string[] {
  return [...new Set([MANIFEST_FILE, ...ROOT_PLUGIN_FILES, ...paths].map(topLevelName))];
}

/**
 * The plugin paths of the manifest `text`, and for a root plugin also the
 * component directories, the paths its files name, and the files of its index
 * search, or undefined when every submodule is fetched.
 */
async function pluginPathsOf(
  text: string,
  reads: RootPluginReads,
): Promise<PluginPaths | undefined> {
  const plugins = manifestPlugins(text);
  if (plugins === undefined) {
    return undefined;
  }

  if (plugins.rootEntries.length === 0) {
    return plugins.paths.size > PLUGIN_PATH_LIMIT ? undefined : { paths: [...plugins.paths] };
  }

  const candidates = await rootPluginCandidates(plugins.rootEntries, reads);
  if (candidates === undefined) {
    return undefined;
  }

  const paths = new Set([...plugins.paths, ...COMPONENT_DIRECTORIES, ...candidates]);
  return paths.size > PLUGIN_PATH_LIMIT
    ? undefined
    : { paths: [...paths], searchFiles: searchFilesOf(paths) };
}

/**
 * Upstream `Ovi`: the path the tracked link at `link` points to, its folder
 * joined with `target` and normalized like a plugin path, or undefined for
 * an absolute target, POSIX or Windows, or one that climbs out of the clone.
 */
function linkTargetPath(link: string, target: string): string | undefined {
  if (path.posix.isAbsolute(target) || path.win32.isAbsolute(target)) {
    return undefined;
  }

  return normalizedPluginPath(path.posix.join(path.posix.dirname(link), target));
}

/** The paths the tracked links `links` point to, each link that adds one once. */
function linkedPaths(links: readonly TrackedLink[]): readonly string[] {
  return links.flatMap((link) => {
    const linked = linkTargetPath(link.path, link.target);
    return linked === undefined ? [] : [linked];
  });
}

/**
 * Upstream `Ivi`: the submodules that contain one of `pluginPaths` or that
 * one of them contains, compared without case, in their recorded order. The
 * root path contains every submodule.
 */
function submodulesHolding(
  submodules: readonly string[],
  pluginPaths: readonly string[],
): readonly string[] {
  const prefixes = pluginPaths.map((pluginPath) => (pluginPath === "" ? "" : `${pluginPath}/`));
  return submodules.filter((submodule) => {
    const prefix = `${submodule.toLowerCase()}/`;
    return prefixes.some(
      (pluginPrefix) => prefix.startsWith(pluginPrefix) || pluginPrefix.startsWith(prefix),
    );
  });
}

/**
 * Upstream `Mvi`: whether a file among `files` holds the path of one of
 * `submodules`, with `/`, with `\`, or with `\\`, or undefined when the
 * search failed or its patterns and files join to more than 24,000
 * characters.
 */
async function indexNamesSubmodule(
  submodules: readonly string[],
  files: readonly string[],
  searchIndex: SubmoduleIndexSearch,
): Promise<boolean | undefined> {
  const patterns = [
    ...new Set(
      submodules.flatMap((submodule) => [
        submodule,
        submodule.replaceAll("/", "\\"),
        submodule.replaceAll("/", "\\\\"),
      ]),
    ),
  ];
  if ([...patterns, ...files].join(" ").length > SELECTION_LENGTH_LIMIT) {
    return undefined;
  }

  return searchIndex(patterns, files);
}

/**
 * A root plugin's answer when its paths select only some submodules: every
 * one when a path touches a submodule, and otherwise none only when the index
 * search finds no submodule path.
 */
async function rootPluginSelection(
  input: SubmoduleSelectionInput,
  selected: readonly string[],
  searchFiles: readonly string[],
): Promise<readonly string[] | undefined> {
  if (selected.length > 0) {
    return undefined;
  }

  const named = await indexNamesSubmodule(input.submodules, searchFiles, input.searchIndex);
  return named === false ? [] : undefined;
}

/**
 * D-SG-39: the submodules of a marketplace clone to fetch, for the candidate
 * `submodules` and the manifest text: `[]` when none holds a plugin path,
 * their paths when some do, and `"all"` for an unreadable manifest, a root
 * plugin that may use one, or a selection past upstream's caps.
 */
export async function selectMarketplaceSubmodules(
  input: SubmoduleSelectionInput,
): Promise<SubmoduleSelection> {
  return (await selectedPaths(input)) ?? "all";
}

/** The selected submodule paths, or undefined when every submodule is fetched. */
async function selectedPaths(
  input: SubmoduleSelectionInput,
): Promise<readonly string[] | undefined> {
  if (input.submodules.length === 0) {
    return [];
  }

  const plugins =
    input.manifest === undefined
      ? undefined
      : await pluginPathsOf(input.manifest, input.rootPlugin);
  const links = plugins === undefined ? undefined : await input.trackedLinks();
  if (plugins === undefined || links === undefined) {
    return undefined;
  }

  const selected = submodulesHolding(input.submodules, [...plugins.paths, ...linkedPaths(links)]);
  const answer =
    plugins.searchFiles === undefined || selected.length === input.submodules.length
      ? selected
      : await rootPluginSelection(input, selected, plugins.searchFiles);
  return answer === undefined || answer.join(" ").length > SELECTION_LENGTH_LIMIT
    ? undefined
    : answer;
}
