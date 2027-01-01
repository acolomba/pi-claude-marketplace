// bridges/agents/discover.ts
//
// AG-1 / AG-6: discover and parse the agent files of a plugin. Lives in a
// dedicated module so convert.ts stays pure.
//
// D-CF4-01: each agents folder is walked recursively, as Claude Code walks a
// plugin's `agents/` folder. The folders between the agents folder and a file
// become the agent's namespace (`agents/review/security.md` is
// `<plugin>:review:security`). A file is an agent when its name ends in `.md`
// in any case; only a lower-case `.md` is cut from the name, so `UPPER.MD`
// stays `UPPER.MD`. Dotfiles and dot-folders are agents and namespaces like
// any other. A folder whose namespace already has 32 segments is not read.
//
// A link may name an agent file or folder inside the manifest boundary.
// The link names the agent and the target supplies its contents.
//
// A declared path ending in lower-case .md gives one agent with no namespace.
// Claude Code refuses a declared folder, which Pi walks.
//
// sourceHash is computed over RAW BYTES (not utf8 text) so the digest
// survives BOM and line-ending normalization.
//
// D-07 (COMP-01): the signature is `agentsDirs: readonly string[]` for
// symmetry with the skills/commands bridges. First-discovered generated names
// win within and across paths; later duplicates surface with both full
// source paths in `warnings[]`. RN-4 ownership conflicts are enforced in
// `bridges/agents/stage.ts::prepareStagePluginAgents` (NOT duplicated here --
// that's the wrong layer; this module knows nothing about marketplace
// ownership).

import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { componentTarget } from "../../domain/component-target.ts";
import { copyManifestBoundary, type ManifestBoundary } from "../../domain/manifest-containment.ts";
import { assertSafeName, declaredAgentName, generatedAgentName } from "../../domain/name.ts";
import { frontmatterSizeWarning } from "../../shared/frontmatter-size.ts";
import { readDirEntriesTolerant } from "../../shared/fs-utils.ts";

import { readAgentFrontmatter } from "./frontmatter.ts";

import type { DiscoveredAgent } from "./types.ts";

/** D-07 return shape: `{ discovered, warnings }`. */
export interface DiscoverPluginAgentsResult {
  readonly discovered: readonly DiscoveredAgent[];
  readonly warnings: readonly string[];
}

/** D-CF4-01: Claude Code does not read a folder this many segments deep. */
const MAX_AGENT_NAMESPACE_DEPTH = 32;

/** D-CF4-01: an agent file's extension, matched in any case. */
const AGENT_FILE_EXTENSION = /\.md$/iu;

/** One agent file the walk found, with the folders that lead to it. */
interface AgentFile {
  readonly name: string;
  readonly path: string;
  readonly namespace: readonly string[];
}

function duplicateWarning(
  incumbent: DiscoveredAgent,
  sourceName: string,
  sourcePath: string,
): string {
  return (
    `agent source "${sourceName}" at "${sourcePath}" duplicates generated name ` +
    `"${incumbent.generatedName}" already produced by agent source "${incumbent.sourceName}" ` +
    `at "${incumbent.sourcePath}"; keeping first discovered source.`
  );
}

// D-PG7-04: the note for an agent whose frontmatter did not parse after the
// repair. It names the agent as `subagent list` shows it, never by its path,
// because the staging diagnostic cuts a line at a redacted path, and keeps
// only the first line of the parser's message, so the note is one line.
function unparseableWarning(
  pluginName: string,
  sourceName: string,
  namespace: readonly string[],
  parseError: string,
): string {
  const firstLineEnd = `${parseError}\n`.indexOf("\n");
  const reason = parseError.slice(0, firstLineEnd).trim().replace(/:$/, "");
  return (
    `agent "${declaredAgentName(pluginName, sourceName, namespace)}": its source frontmatter ` +
    `could not be parsed (${reason}); the agent is loaded with no frontmatter fields, so its ` +
    `tools, model, and description settings are not applied.`
  );
}

// Yields the agent files under `dir` depth first, each folder's entries in
// `localeCompare` order with files and subfolders interleaved, so the AG-12
// winner of a shared generated name is fixed.
async function* agentFilesIn(
  dir: string,
  namespace: readonly string[],
  boundary: ManifestBoundary,
  warnings: string[],
  parents: readonly string[],
): AsyncGenerator<AgentFile, void, undefined> {
  if (namespace.length >= MAX_AGENT_NAMESPACE_DEPTH) {
    return;
  }

  const entries = await readDirEntriesTolerant(dir);
  const ancestors = [...parents, dir];
  for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
    const entryPath = path.join(dir, entry.name);
    const target = entry.isSymbolicLink()
      ? // eslint-disable-next-line no-await-in-loop -- preserve warning order during depth-first discovery
        await componentTarget(boundary, entryPath, warnings, ancestors)
      : { path: entryPath, stats: entry };
    if (target?.stats.isDirectory()) {
      yield* agentFilesIn(target.path, [...namespace, entry.name], boundary, warnings, ancestors);
    } else if (target?.stats.isFile() && AGENT_FILE_EXTENSION.test(entry.name)) {
      yield { path: target.path, name: entry.name, namespace };
    }
  }
}

async function* agentFilesAt(
  agentsPath: string,
  boundary: ManifestBoundary,
  warnings: string[],
): AsyncGenerator<AgentFile, void, undefined> {
  const target = await componentTarget(boundary, agentsPath, warnings);
  if (target?.stats.isDirectory()) {
    yield* agentFilesIn(target.path, [], boundary, warnings, []);
  } else if (target?.stats.isFile() && agentsPath.endsWith(".md")) {
    yield { path: target.path, name: path.basename(agentsPath), namespace: [] };
  }
}

// Reads one agent file and records it in `seenByGenerated`, unless an earlier
// file already produced its generated name (AG-12), which `warnings` reports.
async function collectAgentFile(
  pluginName: string,
  file: AgentFile,
  seenByGenerated: Map<string, DiscoveredAgent>,
  warnings: string[],
): Promise<void> {
  const sourcePath = file.path;
  const bytes = await readFile(sourcePath);
  const text = bytes.toString("utf8");
  const warning = frontmatterSizeWarning(text, [...file.namespace, file.name].join("/"));
  if (warning !== undefined) {
    warnings.push(warning);
    return;
  }

  const sourceHash = createHash("sha256").update(bytes).digest("hex");
  const { raw, body, parseError } = readAgentFrontmatter(text);
  const fileName = file.name;
  const stem = fileName.endsWith(".md") ? fileName.slice(0, -3) : fileName;
  const declaredName = raw.name?.trim() ?? "";
  const sourceName = declaredName === "" || declaredName.length > 256 ? stem : declaredName;
  assertSafeName(sourceName, `agent name in ${sourcePath}`);

  const generatedName = generatedAgentName(pluginName, sourceName, file.namespace);
  const incumbent = seenByGenerated.get(generatedName);
  if (incumbent !== undefined) {
    warnings.push(duplicateWarning(incumbent, sourceName, sourcePath));
    return;
  }

  if (parseError !== undefined) {
    warnings.push(unparseableWarning(pluginName, sourceName, file.namespace, parseError));
  }

  seenByGenerated.set(generatedName, {
    sourceName,
    generatedName,
    sourcePath,
    ...(file.namespace.length > 0 && { namespace: file.namespace }),
    sourceHash,
    raw,
    body,
  });
}

/**
 * AG-1 / AG-6 / D-CF4-01: discover a plugin's agent files.
 *
 * - A missing agents path, or one that runs through a file, gives no agent;
 *   the other paths still contribute.
 * - Walks each folder recursively in `localeCompare` order; skips files whose name does not end in `.md` in any case (T-03-27).
 * - sourceHash over raw bytes for BOM/line-ending tolerance.
 * - D-PG7-05: `sourceName` takes the trimmed `name` field. If it is missing,
 *   blank or longer than 256 characters, the file name without a lower-case
 *   `.md` supplies the name. The folders become `namespace`.
 * - AG-12: first-discovered generated names win within and across paths;
 *   later duplicates warn with both full paths. Discovery owns this policy.
 * - D-PG7-04: an agent whose frontmatter cannot be parsed, even after the
 *   repair, is kept with no fields and one note in `warnings` that names it
 *   and says its frontmatter settings are not applied. A skipped duplicate
 *   gets only its duplicate warning.
 */
export async function discoverPluginAgents(input: {
  pluginName: string;
  agentsDirs: readonly string[];
  boundary?: ManifestBoundary | undefined;
}): Promise<DiscoverPluginAgentsResult> {
  const { pluginName, agentsDirs } = input;

  const seenByGenerated = new Map<string, DiscoveredAgent>();
  const warnings: string[] = [];

  for (const agentsPath of agentsDirs) {
    const boundary = input.boundary ?? copyManifestBoundary(path.dirname(agentsPath));
    // eslint-disable-next-line no-await-in-loop -- AG-12: the first-discovered name wins the shared map
    for await (const file of agentFilesAt(agentsPath, boundary, warnings)) {
      await collectAgentFile(pluginName, file, seenByGenerated, warnings);
    }
  }

  return {
    discovered: Object.freeze([...seenByGenerated.values()]),
    warnings: Object.freeze(warnings),
  };
}
