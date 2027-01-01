// orchestrators/command-invocation.ts
//
// D-CF3-06: what the model receives when the user types a bridged slash
// command. The command is the prompt template this extension staged and Pi
// loaded. Its body is filled with the typed arguments as Claude Code's
// `T2e` fills it (D-CF1-01), so Pi's own 1-based expansion never runs on it.
//
// D-CF1-02 / T-01-22: the `!` commands run after the substitution, once, in
// the session's working directory, so a typed argument cannot form a command
// (the argument core escapes a word-initial `!`). T-01-24: a failed command,
// an oversized invocation, a missing Bash, a project Pi does not trust, and a
// staged file that cannot be read refuse the invocation, and nothing reaches
// the model.
//
// D-PO2-02: an option's value goes into the text after the `!` commands ran
// (`content-fill.ts`), so nothing that a value holds is read or run. A command
// that the model runs gets the values last too (D-PO2-01). The listing shows a
// reference as the file holds it.
// D-PO2-03 / D-PO2-07: an option with no usable value, and a value that a
// command cannot take, refuse the invocation too.
//
// D-CF1-03: a command the user types, and a command the model runs with the
// `run_plugin_command` tool (`expandStagedCommand`, which runs no `!` command),
// reach this module. A prompt template outside this extension's two staged
// prompts directories, such as the user's own, is `not-staged` and keeps Pi's
// expansion.
//
// D-LOC-01: a project command runs, and the model's tool lists it, only when
// Pi trusts the project (`ctx.isProjectTrusted()`).
//
// PG-SKILL-01 / D-PG11-07: a typed command gets the files its body mentions,
// read after its `!` commands ran, so a refused invocation reads none. The
// mentions come from the body with its variables filled and no argument
// substituted (D-PG11-02). The `run_plugin_command` result attaches nothing.
//
// FMRUN-04 / D-RG6-01: a command whose frontmatter forks carries its fork,
// whose task is the filled text itself: a command has no base-directory line.

import path from "node:path";

import { readCommandRecord } from "../bridges/commands/command-record.ts";
import { truncate1536 } from "../bridges/skills/frontmatter-degrade.ts";
import {
  claudeEffort,
  parseArgumentNames,
  substituteArguments,
} from "../domain/argument-substitution.ts";
import { descriptionFallback } from "../domain/description-fallback.ts";
import { forkFrontmatterOf } from "../domain/fork-plan.ts";
import { parseSkillEffort, runSettingsOf } from "../domain/run-settings.ts";
import { spellsTrue } from "../domain/user-invocable.ts";
import { parseFrontmatter } from "../platform/pi-api.ts";
import { bashMissingMessage, selectPromptShell } from "../platform/prompt-shell.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import {
  isStartRefusal,
  modelContentFill,
  renderTypedContent,
  STAGED_FILES,
} from "./content-fill.ts";

import type { ShellRun } from "../domain/context-injection.ts";
import type { ForkInvocation } from "../domain/fork-plan.ts";
import type { RunSettings } from "../domain/run-settings.ts";
import type { ExtensionAPI, InputEvent } from "../platform/pi-api.ts";
import type { ReloadCommand } from "../shared/session-host.ts";
import type { Scope } from "../shared/types.ts";
import type {
  ContentStartDependencies,
  ModelContentDependencies,
  StagedFileReads,
} from "./content-fill.ts";
import type { ContentItem } from "./content-options.ts";

/**
 * D-CF3-01: the name of the tool the model runs a plugin command with, close
 * to Claude Code's Skill tool for commands.
 */
export const RUN_PLUGIN_COMMAND_TOOL = "run_plugin_command";

/** One typed invocation of a slash command, such as `/demo:greet Ada`. */
export interface CommandInvocationRequest {
  /** Pi's commands, as `pi.getCommands()` returns them. */
  readonly commands: ReturnType<ExtensionAPI["getCommands"]>;
  /** The command name, the typed token without its slash, such as `demo:greet`. */
  readonly name: string;
  /** The slash token as the user typed it, such as `/demo:greet`. */
  readonly typed: string;
  /** The rest of the line, trimmed; `""` when the user typed no arguments. */
  readonly args: string;
  readonly cwd: string;
  /** Whether Pi trusts the project at `cwd` (`ctx.isProjectTrusted()`). */
  readonly projectTrusted: boolean;
  readonly sessionId: string;
  /** Pi's session thinking level, which `${CLAUDE_EFFORT}` follows. */
  readonly thinkingLevel: string | undefined;
  /**
   * RELOADCMD-D1: the command the refusals name to reload, from
   * `reloadCommandFor`; undefined in a one-shot run.
   */
  readonly reloadCommand: ReloadCommand | undefined;
}

/** What to do with the typed text. */
export type CommandInvocationOutcome =
  | { readonly kind: "not-staged" }
  | {
      readonly kind: "send";
      readonly text: string;
      readonly images?: NonNullable<InputEvent["images"]>;
      /** FMRUN-01: the settings of the run the text starts, from the command's frontmatter. */
      readonly settings: RunSettings | undefined;
      /** FMRUN-04: the fork the command's frontmatter asks for, whose task is `text`. */
      readonly fork: ForkInvocation | undefined;
    }
  | { readonly kind: "refuse"; readonly message: string };

/** A prompt command Pi loaded from a file this extension staged. */
interface StagedCommand {
  readonly file: string;
  /** The scope whose staged prompts directory holds the file. */
  readonly scope: Scope;
}

/** A staged command file, split as Pi's loader splits it. */
interface CommandFile {
  readonly frontmatter: Readonly<Record<string, unknown>>;
  readonly body: string;
}

/** A staged command read for one invocation. */
interface ReadyCommand {
  readonly kind: "ready";
  readonly file: CommandFile;
  readonly scope: Scope;
}

/** A command read for one invocation, or the outcome that ends it early. */
type PreparedCommand = ReadyCommand | CommandInvocationOutcome;

function refusal(message: string): CommandInvocationOutcome {
  return { kind: "refuse", message };
}

/**
 * Finds the prompt command `request.name` and the scope whose staged prompts
 * directory holds its file. A command Pi loaded from any other file is not
 * this extension's.
 */
function locateStagedCommand(
  request: Pick<CommandInvocationRequest, "commands" | "name" | "cwd">,
  agentDir: string,
): StagedCommand | undefined {
  const listed = request.commands.find(
    (entry) => entry.source === "prompt" && entry.name === request.name,
  );
  if (listed === undefined) {
    return undefined;
  }

  // ISO-01 / D-SI-01: the user root is tried first. The two staged paths are
  // equal only when the scope roots are one folder spelled the same way, and
  // a shared store is the user scope's; distinct roots never match both.
  const file = path.resolve(listed.sourceInfo.path);
  const scopeRoots: ReadonlyArray<readonly [Scope, string]> = [
    ["user", agentDir],
    ["project", path.join(request.cwd, ".pi")],
  ];
  const staged = scopeRoots.find(
    ([, root]) =>
      path.resolve(root, "pi-claude-marketplace", "resources", "prompts", `${request.name}.md`) ===
      file,
  );
  return staged === undefined ? undefined : { file, scope: staged[0] };
}

/**
 * D-CF3-06 / D-CF3-10: the `${CLAUDE_*}` values a typed argument or the body
 * may name. Install filled the body's path variables, and the project
 * directory at project scope only (CM-3, SUB-02); at user scope this step
 * fills it (D-PG10-16). These values reach a typed argument that names one,
 * as upstream. The plugin root and data come from the record install stored
 * in the staged frontmatter. A command has no skill directory, so
 * `${CLAUDE_SKILL_DIR}` stays literal.
 */
function commandVariables(
  request: CommandInvocationRequest,
  frontmatter: Readonly<Record<string, unknown>>,
): Readonly<Record<string, string>> {
  const variables: Record<string, string> = {
    CLAUDE_SESSION_ID: request.sessionId,
    CLAUDE_EFFORT: parseSkillEffort(frontmatter.effort) ?? claudeEffort(request.thinkingLevel),
    // D-PG10-16: a user command's staged body keeps the literal, so this step fills it.
    CLAUDE_PROJECT_DIR: request.cwd,
  };

  const record = readCommandRecord(frontmatter);
  if (record !== undefined) {
    variables.CLAUDE_PLUGIN_ROOT = record.pluginRoot;
    variables.CLAUDE_PLUGIN_DATA = record.pluginData;
  }

  return variables;
}

/**
 * Runs the `!` commands of a filled body with the shell the frontmatter
 * `shell` chooses, in the session's directory and the host's environment.
 * Returns `undefined` when that shell is a Bash this machine lacks.
 */
function contextShell(
  request: CommandInvocationRequest,
  frontmatter: Readonly<Record<string, unknown>>,
  dependencies: Pick<ContentStartDependencies, "host" | "runShell">,
): ShellRun | undefined {
  const { host } = dependencies;
  const choice = selectPromptShell(
    typeof frontmatter.shell === "string" ? frontmatter.shell : undefined,
    host,
  );
  if (choice.kind !== "shell") {
    return undefined;
  }

  return async (line) =>
    dependencies.runShell({ command: line, shell: choice.shell, cwd: request.cwd, env: host.env });
}

/** D-PO2-01: the command as the item whose plugin gives the option values. */
function contentItemOf({ name, cwd }: CommandInvocationRequest, scope: Scope): ContentItem {
  return { kind: "prompts", name, scope, cwd };
}

/**
 * D-CF1-01 / D-CF1-02: fills the body with the typed arguments and the
 * invocation variables, then replaces each `!` command with its output.
 * D-PO2-02: then fills the option values. PG-SKILL-01: then appends the files
 * that the body with only its variables filled mentions (D-PG11-02). Throws
 * the errors of `renderTypedContent`.
 */
async function renderCommand(
  request: CommandInvocationRequest,
  { file, scope }: ReadyCommand,
  dependencies: ContentStartDependencies,
): Promise<CommandInvocationOutcome> {
  const variables = commandVariables(request, file.frontmatter);
  const authored = substituteArguments({
    body: file.body,
    args: undefined,
    argumentNames: [],
    variables,
  });
  const substituted = substituteArguments({
    body: file.body,
    args: request.args,
    argumentNames: parseArgumentNames(file.frontmatter.arguments),
    variables,
  });
  const run = contextShell(request, file.frontmatter, dependencies);
  if (run === undefined) {
    return refusal(bashMissingMessage(request.typed));
  }

  const item = contentItemOf(request, scope);
  const images: NonNullable<InputEvent["images"]> = [];
  const text = await renderTypedContent(
    { authored, substituted, item, run, images, projectTrusted: request.projectTrusted },
    dependencies,
  );
  return sendOutcome(file.frontmatter, text, images);
}

/** The outcome that sends `text`, with the settings and the fork of the command's frontmatter. */
function sendOutcome(
  frontmatter: Readonly<Record<string, unknown>>,
  text: string,
  images: NonNullable<InputEvent["images"]> = [],
): CommandInvocationOutcome {
  const fork = forkFrontmatterOf(frontmatter);
  return {
    kind: "send",
    text,
    ...(images.length === 0 ? {} : { images }),
    settings: runSettingsOf(frontmatter),
    fork: fork === undefined ? undefined : { frontmatter: fork, task: text },
  };
}

/** T-01-24 / D-PO2-07: a start refusal refuses with its message; any other error propagates. */
function refusalFor(error: unknown): CommandInvocationOutcome {
  if (isStartRefusal(error)) {
    return refusal(error.message);
  }

  throw error;
}

/**
 * The refusal for a project command in a project Pi does not trust. It names
 * the host's reload command, and none in a one-shot run (RELOADCMD-D1).
 */
function untrustedCommandMessage(request: CommandInvocationRequest): string {
  const reload = request.reloadCommand === undefined ? "" : `, then run ${request.reloadCommand}`;
  return `The command ${request.typed} belongs to the project ${request.cwd}, which Pi does not trust. Trust the project folder${reload} to use it.`;
}

/**
 * The refusal for a staged command file that cannot be read. It names the
 * host's reload command, and none in a one-shot run (RELOADCMD-D1).
 */
function unreadableCommandMessage(request: CommandInvocationRequest, error: unknown): string {
  const reload =
    request.reloadCommand === undefined
      ? ""
      : ` Run ${request.reloadCommand} to load the installed commands again.`;
  return `Cannot read the command ${request.typed}: ${errorMessage(error)}.${reload}`;
}

/** Finds the staged command, refuses it in an untrusted project, and reads its file. */
async function prepareCommand(
  request: CommandInvocationRequest,
  dependencies: StagedFileReads,
): Promise<PreparedCommand> {
  const command = locateStagedCommand(request, dependencies.getAgentDir());
  if (command === undefined) {
    return { kind: "not-staged" };
  }

  // D-LOC-01: Claude Code loads no project-scope plugin before the workspace
  // is trusted. A project command Pi still lists was discovered while the
  // project was trusted, so it refuses until the next reload.
  if (command.scope === "project" && !request.projectTrusted) {
    return refusal(untrustedCommandMessage(request));
  }

  // A file that changed after Pi loaded it, such as one an uninstall removed
  // before the next reload, refuses the invocation: Pi's own expansion would
  // send the body it cached, with its `!` commands not run.
  return dependencies
    .readFile(command.file)
    .then((text): PreparedCommand => ({
      kind: "ready",
      file: parseFrontmatter(text),
      scope: command.scope,
    }))
    .catch((error: unknown) => refusal(unreadableCommandMessage(request, error)));
}

/**
 * D-CF3-06: builds what the model receives for a typed staged command,
 * reports that the command is not one this extension staged, or refuses it
 * with Claude Code's message (T-01-24). A project command in a project Pi
 * does not trust, a staged file that cannot be read or parsed, and an option
 * with no usable value (D-PO2-07) refuse too. A failure other than these
 * propagates.
 */
export async function invokeStagedCommand(
  request: CommandInvocationRequest,
  dependencies: ContentStartDependencies,
): Promise<CommandInvocationOutcome> {
  const prepared = await prepareCommand(request, dependencies);
  return prepared.kind === "ready"
    ? renderCommand(request, prepared, dependencies).catch(refusalFor)
    : prepared;
}

/**
 * Closes the D-CF3-01 gap: the text the model's command tool returns for a
 * staged command. The body is filled with the arguments and variables as a
 * typed invocation fills it, but its `!` commands do not run; each stays
 * literal. The option values go in last, letter for letter (D-PO2-02). The
 * same refusals as a typed invocation apply, and a command whose
 * frontmatter sets `disable-model-invocation: true` refuses with Claude Code's
 * Skill tool message, named for `toolName`.
 */
export async function expandStagedCommand(
  request: CommandInvocationRequest,
  toolName: string,
  dependencies: ModelContentDependencies,
): Promise<CommandInvocationOutcome> {
  const prepared = await prepareCommand(request, dependencies);
  if (prepared.kind !== "ready") {
    return prepared;
  }

  const { file, scope } = prepared;
  if (spellsTrue(file.frontmatter["disable-model-invocation"])) {
    return refusal(
      `Command ${request.name} cannot be used with ${toolName} due to disable-model-invocation. Ask the user to run ${request.typed} themselves; it cannot be invoked via ${toolName}. Do not replicate this command's workflow by other means; it is reserved for explicit user invocation.`,
    );
  }

  try {
    const body = substituteArguments({
      body: file.body,
      args: request.args,
      argumentNames: parseArgumentNames(file.frontmatter.arguments),
      variables: commandVariables(request, file.frontmatter),
    });
    const fill = await modelContentFill(body, contentItemOf(request, scope), dependencies);
    return sendOutcome(file.frontmatter, fill(body));
  } catch (error) {
    return refusalFor(error);
  }
}

/** A staged command the model's command tool lists, with the text it is listed with. */
export interface ModelCommand {
  readonly name: string;
  readonly text: string;
}

/** What the listing reads from Pi and the session. */
export interface ModelCommandListRequest {
  /** Pi's commands, as `pi.getCommands()` returns them. */
  readonly commands: ReturnType<ExtensionAPI["getCommands"]>;
  readonly cwd: string;
  /** Whether Pi trusts the project at `cwd` (`ctx.isProjectTrusted()`). */
  readonly projectTrusted: boolean;
}

/** A frontmatter value that is a string with text in it, or `undefined`. */
function textValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

/**
 * Claude Code's listing rule (D-CF3-01): a command is listed when its source
 * set a `description` or a `when_to_use`, and not when it sets
 * `disable-model-invocation: true`. Install wrote Claude Code's
 * fallback into a staged file whose source set no description (D-CF3-08), so
 * a staged description equal to that fallback counts as unset. The text is
 * the description, then ` - ` and `when_to_use` when set, cut at the skills'
 * 1,536-character listing cap.
 */
function listingText(file: CommandFile): string | undefined {
  if (spellsTrue(file.frontmatter["disable-model-invocation"])) {
    return undefined;
  }

  const fallback = descriptionFallback(file.body, "Plugin command");
  const description = textValue(file.frontmatter.description) ?? fallback;
  const whenToUse = textValue(file.frontmatter.when_to_use);
  if (whenToUse === undefined) {
    return description === fallback ? undefined : truncate1536(description);
  }

  return truncate1536(`${description} - ${whenToUse}`);
}

/**
 * The listed text of the Pi command `name`, or `undefined` when it is not a
 * staged command the model may see: a project command in an untrusted
 * project, a file that cannot be read or parsed, and a command the listing
 * rule leaves out.
 */
async function modelListing(
  request: ModelCommandListRequest,
  name: string,
  dependencies: StagedFileReads,
): Promise<string | undefined> {
  const command = locateStagedCommand({ ...request, name }, dependencies.getAgentDir());
  if (command === undefined || (command.scope === "project" && !request.projectTrusted)) {
    return undefined;
  }

  let file: CommandFile;
  try {
    file = parseFrontmatter(await dependencies.readFile(command.file));
  } catch (err) {
    hookDebugLog(`a command listing skips ${command.file}: ${errorMessage(err)}`, "commands");
    return undefined;
  }

  return listingText(file);
}

/**
 * Closes the D-CF3-01 gap: the staged commands Pi loaded that the model's
 * command tool lists, in Pi's order, with the text Claude Code lists each
 * with.
 */
export async function listModelCommands(
  request: ModelCommandListRequest,
  dependencies: StagedFileReads = STAGED_FILES,
): Promise<readonly ModelCommand[]> {
  const names = request.commands
    .filter((command) => command.source === "prompt")
    .map((command) => command.name);
  const texts = await Promise.all(
    names.map(async (name) => modelListing(request, name, dependencies)),
  );
  return names.flatMap((name, index) => {
    const text = texts[index];
    return text === undefined ? [] : [{ name, text }];
  });
}
