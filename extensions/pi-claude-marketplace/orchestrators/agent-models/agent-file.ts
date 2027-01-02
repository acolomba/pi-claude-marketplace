// orchestrators/agent-models/agent-file.ts
//
// D-CPL-09: the file that pi-subagents runs for the name of an agent. The user
// can have an agent with the name of a plugin's agent, and pi-subagents then
// runs the one that ranks higher. The model of the plugin's agent belongs to
// the plugin's file only. pi-subagents exports no lookup, so this module finds
// the file by the rules of its `src/agents/agents.js`: the folders of the user
// come before those of the project, and the last file with the name wins.
//
// It reads Pi's agents folder and the folders that rank above it. The other
// sources rank below each file of a plugin: the agents of pi-subagents and of
// packages, `PI_SUBAGENT_EXTRA_AGENT_DIRS`, and the user's `agentScanDirs`.
//
// An agent can run in a program outside Pi, such as Claude Code, which takes
// the model of a call as the model wrote it. pi-subagents installs six such
// agents, and the frontmatter of the user's own ones says so. For them, the
// folders of the user below those of a plugin count too, and only the agents of
// a package do not.
//
// A file that pi-subagents refuses for a field that this module does not read
// still counts here. The call then stays as its author wrote it.

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { GENERATED_AGENT_MARKER } from "../../bridges/agents/marker.ts";
import { subagentFoldersOf } from "../../domain/model-scope.ts";
import { getAgentDir } from "../../platform/pi-api.ts";
import { isPathInside } from "../../shared/path-containment.ts";

import type { ModelScopeSettings } from "../../domain/model-scope.ts";
import type { Dirent } from "node:fs";

/** What decides which folders pi-subagents reads. */
export interface AgentFileSources {
  /** The root of the project whose agents count, or `undefined` for none. */
  readonly projectRoot: string | undefined;
  /** `false` for a start that asks for the agents of the project only. */
  readonly userScope?: false | undefined;
  readonly settings: ModelScopeSettings;
}

/** The folders below an agents folder that pi-subagents never reads. */
const SKIPPED_FOLDERS: ReadonlySet<string> = new Set([
  ".git",
  "node_modules",
  ".pi",
  "sync-backups",
]);

/** The values of a field whose text stands in the lines below it. */
const BLOCK_VALUES: ReadonlySet<string> = new Set(["", ">", ">-", "|", "|-"]);

/** The agents of pi-subagents 0.91.0 that run in another program. */
const OUTSIDE_AGENTS: ReadonlySet<string> = new Set([
  "claude-code",
  "claude-code-writer",
  "codex-exec",
  "codex-exec-writer",
  "cursor-agent",
  "cursor-agent-writer",
]);

/** The `type` of a `runner` that starts another program, in the text of the field. */
const OUTSIDE_RUNNER = /(?:^|[\s{,"'])type["']?\s*:\s*["']?external-(?:cli|job)\b/;

/** One file that defines an agent, by the names that pi-subagents gives it. */
interface AgentFile {
  readonly file: string;
  readonly description: string;
  readonly generated: boolean;
  /** The name of the agent, behind the one of its `package` when it has one. */
  readonly name: string;
  readonly localName: string;
  readonly aliases: readonly string[];
  /** Whether the agent runs in a program outside Pi. */
  readonly runsOutside: boolean;
  /** True for the default runner or an explicit Pi runner. */
  readonly native: boolean;
}

function isFolder(file: string): boolean {
  try {
    return statSync(file).isDirectory();
  } catch {
    return false;
  }
}

/** The real path of `file`, or `file` itself while nothing stands there. */
function realPath(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

/** What `folder` holds. One that cannot be read holds nothing. */
function entriesOf(folder: string): Dirent[] {
  try {
    return readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

// The value of the last line at the left edge that sets `key`, with one pair of
// quotes around it taken off, or the lines below it for a block.
function fieldOf(lines: readonly string[], key: string): string {
  const at = lines.map((line) => line.startsWith(`${key}:`)).lastIndexOf(true);
  const raw = (lines[at] ?? "").slice(key.length + 1).trim();
  const value = /^(["'])(.*)\1$/.exec(raw)?.[2] ?? raw;
  if (at === -1 || !BLOCK_VALUES.has(value)) {
    return value;
  }

  // A remark is text in a block, and nothing below an empty value.
  const below = lines.slice(at + 1).filter((line) => value !== "" || !/^\s*#/.test(line));
  const end = below.findIndex((line) => /^\S/.test(line));
  return below
    .slice(0, end === -1 ? below.length : end)
    .join(" ")
    .trim();
}

// The name of an agent behind the one of its `package`, or `undefined` for a
// package that pi-subagents refuses together with its file.
function fullName(name: string, packageField: string): string | undefined {
  if (packageField === "") {
    return name;
  }

  const packageName = packageField
    .trim()
    .toLowerCase()
    .replaceAll(/\s+/g, "-")
    .replaceAll(/[^a-z0-9.-]/g, "")
    .replaceAll(/-+/g, "-")
    .replaceAll(/\.+/g, ".")
    .replace(/^[-.]+/, "")
    .replace(/(?<![-.])[-.]+$/, "");
  return /^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)*$/.test(packageName)
    ? `${packageName}.${name}`
    : undefined;
}

/**
 * The agent that `file` defines, or `undefined` for a file without a usable name
 * or a description and for one that cannot be read. pi-subagents reads the
 * frontmatter line by line and not as YAML, so this does the same.
 */
function agentIn(file: string): AgentFile | undefined {
  let text: string;
  try {
    text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  } catch {
    return undefined;
  }

  const end = text.startsWith("---") ? text.indexOf("\n---", 3) : -1;
  const lines = end === -1 ? [] : text.slice(4, end).split("\n");
  const localName = fieldOf(lines, "name");
  const name = fullName(localName, fieldOf(lines, "package"));
  const runner = fieldOf(lines, "runner");
  const description = fieldOf(lines, "description");
  return localName === "" || name === undefined || description === ""
    ? undefined
    : {
        file,
        description,
        generated: text.includes(GENERATED_AGENT_MARKER),
        name,
        localName,
        aliases: (fieldOf(lines, "aliases") || fieldOf(lines, "alias")).split(/[\s,[\]"']+/),
        runsOutside: OUTSIDE_RUNNER.test(runner),
        native: runner === "" || /^\{?\s*"?type"?\s*:\s*"?pi"?\s*\}?$/u.test(runner),
      };
}

type IsExcluded = (file: string) => boolean;

/** A folder of a setting, with the home folder for `~`. */
function folderText(entry: string): string {
  const folder = entry.trim();
  const text =
    folder === "~" || folder.startsWith("~/") ? path.join(os.homedir(), folder.slice(1)) : folder;
  return text.replaceAll(/[\\/]+/g, path.sep);
}

// `agentExcludeDirs` of the two settings files. A folder in it stands relative
// to its settings file, and counts by its path and by its real path.
function exclusionOf({ projectRoot, settings }: AgentFileSources): IsExcluded {
  const foldersIn = (base: string, file: unknown): string[] =>
    subagentFoldersOf(file, "agentExcludeDirs").map((entry) =>
      path.resolve(base, folderText(entry)),
    );
  const excluded = [
    ...foldersIn(getAgentDir(), settings.user),
    ...(projectRoot === undefined
      ? []
      : foldersIn(path.join(projectRoot, ".pi"), settings.project)),
  ];
  return (file) =>
    excluded.some(
      (folder) => isPathInside(folder, file) || isPathInside(realPath(folder), realPath(file)),
    );
}

// The folders of one entry of `agentScanDirs`, in which one `*` can stand for a
// whole folder name.
function scannedFolders(entry: string): string[] {
  const parts = folderText(entry).split(path.sep);
  const star = parts.findIndex((part) => part.includes("*"));
  if (star === -1) {
    return [path.resolve(parts.join(path.sep))];
  }

  const rest = parts.slice(star + 1);
  if (parts[star] !== "*" || rest.some((part) => part.includes("*"))) {
    return [];
  }

  const base = path.resolve(parts.slice(0, star).join(path.sep) || path.sep);
  return entriesOf(base)
    .filter((folder) => folder.isDirectory())
    .map(({ name }) => path.join(base, name, ...rest));
}

// A folder that holds a checkout or a project of its own is not part of the
// agents folder, and `.agents/skills` holds skills.
function isSkipped(parent: string, name: string): boolean {
  const folder = path.join(parent, name);
  return (
    SKIPPED_FOLDERS.has(name) ||
    (name.toLowerCase() === "skills" && path.basename(parent).toLowerCase() === ".agents") ||
    existsSync(path.join(folder, ".git")) ||
    [".pi", ".agents"].some((inner) => isFolder(path.join(folder, inner)))
  );
}

/** The files below `root` that can hold an agent, in the order of pi-subagents. */
function filesBelow(root: string, isExcluded: IsExcluded): string[] {
  const seen = new Set<string>();
  const visit = (folder: string): string[] => {
    const real = realPath(folder);
    if (seen.has(real)) {
      return [];
    }

    seen.add(real);
    return entriesOf(folder)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((entry) => ({ entry, file: path.join(folder, entry.name) }))
      .filter(({ file }) => !isExcluded(file))
      .flatMap(({ entry, file }) => {
        if (isFolder(file)) {
          return isSkipped(folder, entry.name) ? [] : visit(file);
        }

        const isDefinition = entry.name.endsWith(".md") && !entry.name.endsWith(".chain.md");
        return isDefinition && (entry.isFile() || entry.isSymbolicLink()) ? [file] : [];
      });
  };

  return isExcluded(root) ? [] : visit(root);
}

/** Pi's agents folder and the folders above it, the one that wins last. */
function agentFolders({ projectRoot, userScope, settings }: AgentFileSources): string[] {
  return [
    ...(userScope === false
      ? []
      : [path.join(getAgentDir(), "agents"), path.join(os.homedir(), ".agents")]),
    ...(projectRoot === undefined
      ? []
      : [
          ...subagentFoldersOf(settings.project, "agentScanDirs").flatMap(scannedFolders),
          path.join(projectRoot, ".agents"),
          path.join(projectRoot, ".pi", "agents"),
        ]),
  ];
}

/** The folders of the user that rank below Pi's agents folder. */
function lowFolders({ userScope, settings }: AgentFileSources, env: NodeJS.ProcessEnv): string[] {
  const extra = env.PI_SUBAGENT_EXTRA_AGENT_DIRS?.split(path.delimiter) ?? [];
  return userScope === false
    ? []
    : [
        ...extra.map((folder) => folder.trim()).filter((folder) => folder !== ""),
        ...subagentFoldersOf(settings.user, "agentScanDirs").flatMap(scannedFolders),
      ];
}

/** The agents in the files of `folders`, the one that wins first. */
function agentsOf(folders: readonly string[], sources: AgentFileSources): AgentFile[] {
  const isExcluded = exclusionOf(sources);
  // The last file with a name wins, so the files stand in the reverse order.
  return [...new Set(folders)]
    .flatMap((folder) => filesBelow(folder, isExcluded))
    .reverse()
    .map(agentIn)
    .filter((agent) => agent !== undefined);
}

function agentNamed(agents: readonly AgentFile[], requested: string): AgentFile | undefined {
  return (
    agents.find(({ name }) => name === requested) ??
    agents.find(({ localName }) => localName === requested)
  );
}

/**
 * Whether pi-subagents runs `file`, whose agent is `declared`, for a start that
 * names `requested`. The name of an agent counts before its name without its
 * `package`, and both before the other name that a file gives its agent.
 */
export function runsAgentFile(
  file: string,
  requested: string,
  declared: string,
  sources: AgentFileSources,
): boolean {
  const agents = agentsOf(agentFolders(sources), sources);
  const winner = agentNamed(agents, requested) ?? agents.find(({ name }) => name === declared);
  return winner !== undefined && realPath(winner.file) === realPath(file);
}

/** Lists the generated agents that win by name, keyed by the real path of each file. */
export function winningAgentDescriptions(
  sources: AgentFileSources,
): ReadonlyMap<string, { readonly name: string; readonly description: string }> {
  const seen = new Set<string>();
  const winners = new Map<string, Pick<AgentFile, "name" | "description">>();
  for (const { file, name, description, generated, native } of agentsOf(
    agentFolders(sources),
    sources,
  )) {
    // A user's file can take the name even when it runs outside Pi.
    if (!seen.has(name) && generated && native) {
      winners.set(realPath(file), { name, description });
    }

    seen.add(name);
  }

  return winners;
}

/** Only a resolved local definition proves the runner accepts extension bindings. */
export function usesPiRunner(requested: string, sources: AgentFileSources): boolean {
  const winner = agentNamed(agentsOf(agentFolders(sources), sources), requested);
  return winner?.native === true;
}

/**
 * Whether the agent that a start names with `requested` runs in a program
 * outside Pi. The user's file with the name of an agent of pi-subagents wins,
 * and a name wins over an alias.
 */
export function runsOutsidePi(
  requested: string,
  sources: AgentFileSources,
  env: NodeJS.ProcessEnv,
): boolean {
  const agents = agentsOf([...lowFolders(sources, env), ...agentFolders(sources)], sources);
  const named = agentNamed(agents, requested);
  return (
    named?.runsOutside ??
    (OUTSIDE_AGENTS.has(requested) ||
      agents.find(({ aliases }) => aliases.includes(requested))?.runsOutside === true)
  );
}
