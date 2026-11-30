// domain/submodule-selection.ts
//
// D-SG-39: which submodules of a marketplace clone hold its plugin files, as
// Claude Code 2.1.295 and later choose them before it fetches any (upstream
// `H1o`'s selection, through `xvi`). The rule reads the manifest leniently
// (upstream `Pvi`): only an object with a `plugins` array counts, and of each
// entry only a string `source`. A source `.` is the root plugin; a source that
// starts with `./` names a plugin path, normalized as upstream `i9e` does (a
// backslash read as `/`, the path normalized, its outer slashes dropped, and
// lower-cased), and a path that climbs out with `..` is dropped. Any other
// source, an object source included, names no path. It never goes through the
// strict manifest loader or `parsePluginSource`, which accept other spellings
// and would select other submodules.
//
// A submodule is selected when it contains a plugin path or a plugin path
// contains it, compared without case (upstream `Ivi`). Every submodule is
// selected (`"all"`) when the manifest cannot be read, does not parse, or has
// no `plugins` array, when it names more than 10,000 plugin paths, when the
// selected paths, joined by spaces, pass 24,000 characters, and, until the
// root plugin's own checks are ported, when it has a root plugin.
//
// Claude Code also applies a manifest's `metadata.pluginRoot` to its plugin
// sources first. Pi's manifest has no such field, so the rule reads each
// source as written.
//
// The module is pure: the caller reads the manifest text and the submodule
// paths and passes them in.

import path from "node:path";

/** Every submodule, or the paths of the selected ones, in their recorded order. */
export type SubmoduleSelection = readonly string[] | "all";

/** What the selection reads: the candidate submodules and the manifest text. */
export interface SubmoduleSelectionInput {
  /** The submodule paths that both `.gitmodules` and the index record. */
  readonly submodules: readonly string[];
  /** The text of the marketplace manifest, or undefined when it could not be read. */
  readonly manifest: string | undefined;
}

/** Upstream's ceiling on the plugin paths one manifest may name. */
const PLUGIN_PATH_LIMIT = 10_000;

/** Upstream's ceiling on the selected paths, joined by spaces, in characters. */
const SELECTION_LENGTH_LIMIT = 24_000;

/** The plugin paths a manifest names, and whether it has a root plugin. */
interface ManifestPluginPaths {
  readonly paths: readonly string[];
  readonly root: boolean;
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

/** The parsed manifest text, or undefined when it does not parse. */
function parsedManifest(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** The string `source` of a manifest entry, or undefined when it has none. */
function entrySource(entry: unknown): string | undefined {
  const source = isJsonObject(entry) ? entry.source : undefined;
  return typeof source === "string" ? source : undefined;
}

/**
 * Upstream `Pvi`: the distinct plugin paths of the manifest `text`, and
 * whether it has a root plugin, or undefined when it cannot be read that way
 * or names more than 10,000 paths.
 */
function manifestPluginPaths(text: string): ManifestPluginPaths | undefined {
  const document = parsedManifest(text);
  if (!isJsonObject(document) || !Array.isArray(document.plugins)) {
    return undefined;
  }

  const paths = new Set<string>();
  let root = false;
  for (const entry of document.plugins as readonly unknown[]) {
    const source = entrySource(entry);
    const pluginPath = source === undefined ? undefined : pluginPathOf(source);
    if (pluginPath === "") {
      root = true;
    } else if (pluginPath !== undefined) {
      paths.add(pluginPath);
    }
  }

  return paths.size > PLUGIN_PATH_LIMIT ? undefined : { paths: [...paths], root };
}

/**
 * Upstream `Ivi`: the submodules that contain one of `pluginPaths` or that
 * one of them contains, compared without case, in their recorded order.
 */
function submodulesHolding(
  submodules: readonly string[],
  pluginPaths: readonly string[],
): readonly string[] {
  const prefixes = pluginPaths.map((pluginPath) => `${pluginPath}/`);
  return submodules.filter((submodule) => {
    const prefix = `${submodule.toLowerCase()}/`;
    return prefixes.some(
      (pluginPrefix) => prefix.startsWith(pluginPrefix) || pluginPrefix.startsWith(prefix),
    );
  });
}

/**
 * D-SG-39: the submodules of a marketplace clone to fetch, for the candidate
 * `submodules` and the manifest text: `[]` when none holds a plugin path,
 * their paths when some do, and `"all"` for an unreadable manifest, a root
 * plugin, or a selection past upstream's caps.
 */
export function selectMarketplaceSubmodules(input: SubmoduleSelectionInput): SubmoduleSelection {
  return selectedPaths(input) ?? "all";
}

/** The selected submodule paths, or undefined when every submodule is fetched. */
function selectedPaths(input: SubmoduleSelectionInput): readonly string[] | undefined {
  if (input.submodules.length === 0) {
    return [];
  }

  const plugins = input.manifest === undefined ? undefined : manifestPluginPaths(input.manifest);
  if (plugins === undefined || plugins.root) {
    return undefined;
  }

  const selected = submodulesHolding(input.submodules, plugins.paths);
  return selected.join(" ").length > SELECTION_LENGTH_LIMIT ? undefined : selected;
}
