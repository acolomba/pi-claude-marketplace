// orchestrators/typed-expansion.ts
//
// PG-HOOK-06 / D-PG6-18: names the prompt template or skill that a typed line
// expands, so the hooks bridge runs the UserPromptExpansion hooks before the
// line expands. A hook must be told the command the line will expand to, so
// the precedence is that of the two edge handlers that expand it, the skill
// alias handler (`edge/skill-aliases.ts`) and the command invocation handler
// (`edge/command-invocation.ts`): a Pi command of another source keeps its
// name, a template named like the token is that template, `/skill:` names a
// skill Pi lists, and any other token is looked up in the plugin alias table.
//
// D-PG6-19: `command_name` is the Claude-form name, which the plugin name
// table holds for a bridged skill; a bridged command keeps its Pi name, and an
// item of no plugin its bare name. `command_source` is `plugin` for a bridged
// item, and otherwise the settings source of the Pi scope that loaded it.
// When the table cannot be loaded, a listed template or skill still resolves,
// with the name Pi has and no source, and an alias resolves to nothing, as
// the alias handler, which reads the same failed load, does not expand it.
//
// D-RG8-01 / D-RG8-02: the same lookup names the item of a typed line that
// the user may not type, so the refusal and the expansion agree on what a
// token names. The refusal reads the item's staged file when the line is
// typed, so it judges the file as it is now, whatever the session's table
// holds. An alias still needs the table; when the table cannot be loaded, the
// alias handler expands no alias either.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { isUserInvocable } from "../domain/user-invocable.ts";
import { getAgentDir, parseFrontmatter } from "../platform/pi-api.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { isPathInside } from "../shared/path-containment.ts";

import { projectScopeLoads } from "./scope-roots.ts";
import { aliasPiName, stagedResourcesDir } from "./skill-alias-state.ts";

import type { TypedExpansion, TypedExpansionResolver } from "../bridges/hooks/index.ts";
import type { ExtensionAPI, ExtensionContext } from "../platform/pi-api.ts";
import type {
  PluginAliasTarget,
  PluginNames,
  PluginNamesCache,
  SkillAliasDependencies,
} from "./skill-alias-state.ts";

type Command = ReturnType<ExtensionAPI["getCommands"]>[number];

const SKILL_PREFIX = "skill:";

/** The token as Pi splits a typed slash line: the text up to the first whitespace. */
const SLASH_TOKEN = /^\/(\S+)(?=\s|$)/;

function expansion(
  commandName: string,
  commandArgs: string,
  commandSource: string | undefined,
): TypedExpansion {
  return {
    commandName,
    commandArgs,
    ...(commandSource === undefined ? {} : { commandSource }),
  };
}

/** D-PG6-19: Claude Code's `command_source` for an item of a Pi scope; a temporary one has none. */
function scopeSource(command: Command): string | undefined {
  switch (command.sourceInfo.scope) {
    case "user":
      return "userSettings";
    case "project":
      return "projectSettings";
    case "temporary":
      return undefined;
  }
}

/** The Claude-form name of a listed item this extension bridged, or nothing for the user's own. */
function bridgedName(command: Command, piName: string, names: PluginNames): string | undefined {
  if (command.source === "skill") {
    return names.skills.get(piName)?.name;
  }

  return names.commands.has(piName) ? piName : undefined;
}

/** A template or skill that Pi lists, under its Pi name `piName`. */
function listedExpansion(
  command: Command,
  piName: string,
  args: string,
  names: PluginNames | undefined,
): TypedExpansion {
  if (names === undefined) {
    return expansion(piName, args, undefined);
  }

  const claudeName = bridgedName(command, piName, names);
  return claudeName === undefined
    ? expansion(piName, args, scopeSource(command))
    : expansion(claudeName, args, "plugin");
}

/** D-CF2-02: the expansion of an alias target, a bridged skill or command. */
function aliasExpansion(
  target: PluginAliasTarget,
  args: string,
  names: PluginNames,
): TypedExpansion {
  return target.kind === "skill"
    ? expansion(
        names.skills.get(target.generatedName)?.name ?? target.generatedName,
        args,
        "plugin",
      )
    : expansion(target.name, args, "plugin");
}

/**
 * D-PG6-18 / T-06-28: the table of the context, or nothing when it cannot be
 * loaded, which the debug line names under `label`. ISO-04: a project of a
 * shared store is not loaded, so the table holds the store once, as the user
 * scope's.
 */
async function loadNames(
  names: PluginNamesCache,
  ctx: ExtensionContext,
  label: string,
): Promise<PluginNames | undefined> {
  try {
    const cwd = ctx.cwd;
    return await names.get(cwd, await projectScopeLoads(cwd, ctx.isProjectTrusted()));
  } catch (err) {
    hookDebugLog(`${label} without the plugin names: ${errorMessage(err)}`, "skills");
    return undefined;
  }
}

/** The slash token of a typed line and the commands Pi lists. */
interface TypedToken {
  readonly token: string;
  readonly commands: readonly Command[];
}

/**
 * The slash token of `text` and Pi's command list, or nothing when the line
 * has no token or when a Pi command of another source than a template or a
 * skill, such as an extension's, keeps the token's name (SK-6).
 */
function typedToken(pi: ExtensionAPI, text: string): TypedToken | undefined {
  const token = SLASH_TOKEN.exec(text)?.[1];
  if (token === undefined) {
    return undefined;
  }

  const commands = pi.getCommands();
  return commands.some(
    (command) =>
      command.name === token && command.source !== "prompt" && command.source !== "skill",
  )
    ? undefined
    : { token, commands };
}

/** A template or skill that Pi lists, with the source that loads it. */
interface ListedCommand {
  readonly command: Command;
  readonly source: "skill" | "prompt";
}

/** What a token names: a template or skill that Pi lists, or an alias of the table. */
type NamedItem =
  | ({ readonly kind: "listed" } & ListedCommand)
  | {
      readonly kind: "alias";
      readonly target: PluginAliasTarget;
      readonly names: PluginNames;
    };

/**
 * The item a token names once the table is read: a template named like the
 * token, else for a `skill:` token the skill Pi lists under it, else the
 * alias table's target.
 */
function namedItem(
  token: string,
  commands: readonly Command[],
  names: PluginNames | undefined,
): NamedItem | undefined {
  const template = commands.find(
    (command) => command.source === "prompt" && command.name === token,
  );
  if (template !== undefined) {
    return { kind: "listed", command: template, source: "prompt" };
  }

  if (!token.startsWith(SKILL_PREFIX)) {
    const target = names?.aliases.get(token);
    return names === undefined || target === undefined
      ? undefined
      : { kind: "alias", target, names };
  }

  const skill = commands.find((command) => command.source === "skill" && command.name === token);
  return skill === undefined ? undefined : { kind: "listed", command: skill, source: "skill" };
}

/** The command a token names once the table is read: a template, a listed skill, or an alias. */
function namedExpansion(
  token: string,
  args: string,
  commands: readonly Command[],
  names: PluginNames | undefined,
): TypedExpansion | undefined {
  const named = namedItem(token, commands, names);
  if (named === undefined) {
    return undefined;
  }

  if (named.kind === "alias") {
    return aliasExpansion(named.target, args, named.names);
  }

  const piName = named.command.source === "skill" ? token.slice(SKILL_PREFIX.length) : token;
  return listedExpansion(named.command, piName, args, names);
}

/**
 * PG-HOOK-06 / D-PG6-18: the resolver of a typed line over Pi's command list
 * and the shared plugin name cache. Creating it calls nothing on `pi`.
 */
export function createTypedExpansionResolver(
  pi: ExtensionAPI,
  names: PluginNamesCache,
): TypedExpansionResolver {
  return async (text, ctx) => {
    const typed = typedToken(pi, text);
    if (typed === undefined) {
      return undefined;
    }

    const args = text.slice(typed.token.length + 1).trim();
    return namedExpansion(
      typed.token,
      args,
      typed.commands,
      await loadNames(names, ctx, "typed expansion"),
    );
  };
}

/** D-RG8-02: the refusal of a typed line, which names the item as the user typed it. */
export interface TypedRefusal {
  readonly typedName: string;
}

/** D-RG8-02: the refusal of a typed line whose item the user may not type, or nothing. */
export type TypedRefusalResolver = (
  text: string,
  ctx: ExtensionContext,
) => Promise<TypedRefusal | undefined>;

/** The reads of a typed refusal: the user scope root and the staged file of the item. */
const DEFAULT_REFUSAL_DEPENDENCIES: Pick<SkillAliasDependencies, "getAgentDir" | "readFile"> = {
  getAgentDir,
  readFile: (file) => readFile(file, "utf8"),
};

/**
 * The template or skill that Pi lists for a named item: the item itself, or
 * for an alias the command Pi lists under the Pi name of its target. Nothing
 * when Pi lists no such command, so nothing can start.
 */
function startedCommand(named: NamedItem, commands: readonly Command[]): ListedCommand | undefined {
  if (named.kind === "listed") {
    return named;
  }

  const piName = aliasPiName(named.target);
  const source = named.target.kind === "skill" ? "skill" : "prompt";
  const command = commands.find(
    (candidate) => candidate.source === source && candidate.name === piName,
  );
  return command === undefined ? undefined : { command, source };
}

/**
 * D-RG8-02 / D-RG8-03: whether the staged file of `listed` refuses the user,
 * read now. Only a file under the staged directory of its kind in one of the
 * scope roots `roots` is a plugin's, and a file on another Windows drive is not
 * under it; the user's own skill or template is never refused. A file that
 * cannot be read or parsed refuses nothing: the start's own read of it
 * follows, and the start aborts when that read fails too.
 */
async function stagedFileRefuses(
  listed: ListedCommand,
  roots: readonly string[],
  read: SkillAliasDependencies["readFile"],
): Promise<boolean> {
  const file = path.resolve(listed.command.sourceInfo.path);
  if (!roots.some((root) => isPathInside(stagedResourcesDir(root, listed.source), file))) {
    return false;
  }

  try {
    return !isUserInvocable(parseFrontmatter(await read(file)).frontmatter);
  } catch (err) {
    hookDebugLog(`typed refusal cannot read ${file}: ${errorMessage(err)}`, "skills");
    return false;
  }
}

/**
 * D-RG8-01 / D-RG8-02: the resolver of a typed line whose skill or command the
 * user may not type, over Pi's command list and the shared plugin name cache.
 * The item a token names is judged by its staged file, read when the line is
 * typed (D-RG8-03), and the refusal names the token as typed. An alias needs
 * the table; a listed template or skill does not. Creating it calls nothing on
 * `pi`.
 */
export function createTypedRefusalResolver(
  pi: ExtensionAPI,
  names: PluginNamesCache,
  dependencies: Pick<
    SkillAliasDependencies,
    "getAgentDir" | "readFile"
  > = DEFAULT_REFUSAL_DEPENDENCIES,
): TypedRefusalResolver {
  return async (text, ctx) => {
    const typed = typedToken(pi, text);
    if (typed === undefined) {
      return undefined;
    }

    const table = await loadNames(names, ctx, "typed refusal");
    const named = namedItem(typed.token, typed.commands, table);
    const listed = named === undefined ? undefined : startedCommand(named, typed.commands);
    if (listed === undefined) {
      return undefined;
    }

    const roots = [dependencies.getAgentDir(), path.join(ctx.cwd, ".pi")];
    return (await stagedFileRefuses(listed, roots, dependencies.readFile))
      ? { typedName: typed.token }
      : undefined;
  };
}
