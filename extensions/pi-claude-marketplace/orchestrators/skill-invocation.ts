// orchestrators/skill-invocation.ts
//
// D-CF2-06: what the model receives when the user types a bridged skill. The
// skill is the `SKILL.md` this extension staged and Pi loaded; its body is
// filled with the typed arguments as Claude Code's `T2e` fills it
// (D-CF1-01) and framed in Pi's own `<skill>` block, so Pi's native
// expansion, which appends the raw arguments after the block, never runs.
//
// D-CF1-02 / T-01-22: the `!` commands run after the substitution, once, in
// the session's working directory, so a typed argument cannot form a command
// (the argument core escapes a word-initial `!`) and command output is never
// scanned again. T-01-24: a failed command, an oversized invocation, or a
// missing Bash aborts the invocation with Claude Code's message, and nothing
// reaches the model.
//
// D-PO2-02: an option's value goes into the text after every other step
// (`content-fill.ts`), so nothing that a value holds is read or run.
// D-PO2-03 / D-PO2-07: an option with no usable value, and a value that a
// command cannot take, abort the invocation too.
//
// D-CF1-03: a skill the user types gets the whole invocation. When the model
// reads a staged `SKILL.md` on its own with Pi's read tool, `fillSkillRead` fills the same
// `${CLAUDE_*}` values and empties the arguments as for an invocation with none, but runs no `!`
// command: the model's read is not an invocation, and Claude Code's Skill tool path has no Pi
// equivalent. It fills only a text that is still the skill's own, never one a PostToolUse hook
// wrote (D-CF1-03). A skill outside this extension's two staged skills directories, such as the
// user's own Pi skill, is `not-bridged` and keeps Pi's expansion.
//
// D-PO2-01: `fillSkillRead` fills the option values too. D-PO2-07: an option with no usable value
// anywhere in the body refuses every read that would start the skill, also a read of a part that
// names no option, and nothing of the skill starts.
//
// PG-SKILL-01 / D-PG11-07: a typed skill, by `/skill:` or by an alias, gets the files its body
// mentions, read after its `!` commands ran, so an aborted invocation reads none. The mentions
// come from the body with its variables filled and no argument substituted (D-PG11-02). The file
// blocks go inside the skill block, before the closing line, because Pi shows text after that
// line as the user's own message (D-PG11-05). The model's read of a staged `SKILL.md` attaches
// nothing.
//
// D-RG5-05 / FMRUN-01 / FMRUN-02: Pi has no Skill tool, so the model starts a skill by reading its
// staged `SKILL.md`. `stagedSkillStart` gives the run settings of that skill and, D-RG10-01, the
// start of its frontmatter hooks for the read result, under the same file and trust rules as the
// fill.
//
// D-RG6-01: a whole read of a skill whose frontmatter forks starts the fork (`stagedSkillFork`),
// under the same file and trust rules.
//
// D-RG8-06: a skill whose staged frontmatter sets `disable-model-invocation: true` is not started
// by the model's read, as Claude Code's model gets only the text of such a file through its Read
// tool. The read keeps the plain file: no fill, no run settings, no hooks, and no fork. The test
// reads the file, so the fill, the start, and the fork each apply it to the file they read
// (`modelMayStart`); `stagedSkillName` tests only the path.

import path from "node:path";

import { toolPaths } from "../bridges/hooks/tool-input.ts";
import { readSkillRecord } from "../bridges/skills/skill-names.ts";
import {
  claudeEffort,
  InvocationTooLargeError,
  parseArgumentNames,
  substituteArguments,
} from "../domain/argument-substitution.ts";
import { forkFrontmatterOf, skillForkTask } from "../domain/fork-plan.ts";
import { parseSkillEffort, runSettingsOf } from "../domain/run-settings.ts";
import { withUltrathink } from "../domain/ultrathink.ts";
import { spellsTrue } from "../domain/user-invocable.ts";
import { parseFrontmatter, readToolReturns } from "../platform/pi-api.ts";
import { bashMissingMessage, selectPromptShell } from "../platform/prompt-shell.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import {
  isStartRefusal,
  modelContentFill,
  renderInvocationContent,
  STAGED_FILES,
} from "./content-fill.ts";
import { skillHooksStartOf } from "./skill-hooks.ts";

import type { ForkInvocation } from "../domain/fork-plan.ts";
import type { RunSettings } from "../domain/run-settings.ts";
import type { ExtensionAPI, InputEvent } from "../platform/pi-api.ts";
import type { ReloadCommand } from "../shared/session-host.ts";
import type {
  ContentStartDependencies,
  ModelContentDependencies,
  StagedFileReads,
} from "./content-fill.ts";
import type { ContentItem } from "./content-options.ts";
import type { SkillHooksStart } from "./skill-hooks.ts";

/** One typed invocation of `/skill:<generatedName>` or of an alias of it. */
export interface SkillInvocationRequest {
  /** Pi's commands, as `pi.getCommands()` returns them. */
  readonly commands: ReturnType<ExtensionAPI["getCommands"]>;
  readonly generatedName: string;
  /** The slash token as the user typed it, such as `/skill:demo-greet`. */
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

/**
 * What to do with the typed text. An `ok` outcome carries the settings that
 * the skill's frontmatter gives its run (FMRUN-01), the fork it asks for,
 * whose task comes from the same fill as the text (FMRUN-04), and the start
 * of its frontmatter hooks (D-RG10-01).
 */
export type SkillInvocationOutcome =
  | { readonly kind: "not-bridged" }
  | {
      readonly kind: "ok";
      readonly hooks: SkillHooksStart | undefined;
      readonly text: string;
      readonly images?: NonNullable<InputEvent["images"]>;
      readonly settings: RunSettings | undefined;
      readonly fork: ForkInvocation | undefined;
    }
  | { readonly kind: "abort"; readonly message: string };

/** A staged skill that Pi loaded, with the scope root it was staged under. */
interface BridgedSkill {
  readonly name: string;
  readonly location: string;
  readonly baseDir: string;
  readonly projectScope: boolean;
}

function stagedSkillPath(root: string, generatedName: string): string {
  return path.resolve(
    root,
    "pi-claude-marketplace",
    "resources",
    "skills",
    generatedName,
    "SKILL.md",
  );
}

/** Finds the loaded skill when its file is one this extension staged. */
function findBridgedSkill(
  request: Pick<SkillInvocationRequest, "commands" | "generatedName" | "cwd">,
  agentDir: string,
): BridgedSkill | undefined {
  const name = `skill:${request.generatedName}`;
  const command = request.commands.find(
    (candidate) => candidate.source === "skill" && candidate.name === name,
  );
  if (command === undefined) {
    return undefined;
  }

  // ISO-01 / D-SI-01: the user root is tested first. The two staged paths are
  // equal only when the scope roots are one folder spelled the same way, and
  // a shared store is the user scope's; distinct roots never match both.
  const loaded = path.resolve(command.sourceInfo.path);
  const userScope = loaded === stagedSkillPath(agentDir, request.generatedName);
  const projectScope =
    !userScope && loaded === stagedSkillPath(path.join(request.cwd, ".pi"), request.generatedName);
  if (!userScope && !projectScope) {
    return undefined;
  }

  // Pi frames a skill with the directory of its file. `sourceInfo.baseDir`
  // names the directory of the extension that discovered the skill instead.
  return {
    name: request.generatedName,
    location: command.sourceInfo.path,
    baseDir: path.dirname(command.sourceInfo.path),
    projectScope,
  };
}

/** D-CF2-06: the `${CLAUDE_*}` values a typed argument or the body may name. */
function invocationVariables(
  request: Pick<SkillInvocationRequest, "cwd" | "sessionId" | "thinkingLevel">,
  skill: BridgedSkill,
  frontmatter: Readonly<Record<string, unknown>>,
): Readonly<Record<string, string>> {
  const record = readSkillRecord(frontmatter);
  return {
    CLAUDE_SESSION_ID: request.sessionId,
    CLAUDE_EFFORT: parseSkillEffort(frontmatter.effort) ?? claudeEffort(request.thinkingLevel),
    CLAUDE_SKILL_DIR: skill.baseDir,
    // D-PG10-16: a user skill's staged file keeps the literal, so this step fills it.
    CLAUDE_PROJECT_DIR: request.cwd,
    ...(record === undefined
      ? {}
      : { CLAUDE_PLUGIN_ROOT: record.pluginRoot, CLAUDE_PLUGIN_DATA: record.pluginData }),
  };
}

/** D-PO2-01: the skill as the item whose plugin gives the option values. */
function contentItemOf(skill: BridgedSkill, cwd: string): ContentItem {
  return {
    kind: "skills",
    name: skill.name,
    scope: skill.projectScope ? "project" : "user",
    cwd,
  };
}

/** Pi's own skill block (`_expandSkillCommand`), with no arguments after it. */
function skillBlock(skill: BridgedSkill, body: string): string {
  return (
    `<skill name="${skill.name}" location="${skill.location}">\n` +
    `References are relative to ${skill.baseDir}.\n\n${body}\n</skill>`
  );
}

/** The staged file of a skill, split as Pi's loader splits it. */
interface ParsedSkill {
  readonly frontmatter: Readonly<Record<string, unknown>>;
  readonly body: string;
}

/**
 * D-CF2-06: substitutes, then runs the `!` commands with the shell the
 * frontmatter `shell` chooses (D-CF1-01, D-CF1-02). D-PO2-02: then fills the
 * option values. PG-SKILL-01: then puts the files that the body with only its
 * variables filled mentions inside the skill block (D-PG11-02, D-PG11-05).
 * Throws the errors of `renderInvocationContent`.
 */
async function fillSkill(
  request: SkillInvocationRequest,
  skill: BridgedSkill,
  parsed: ParsedSkill,
  dependencies: ContentStartDependencies,
): Promise<SkillInvocationOutcome> {
  const body = parsed.body.trim();
  const variables = invocationVariables(request, skill, parsed.frontmatter);
  const authored = substituteArguments({ body, args: undefined, argumentNames: [], variables });
  const substituted = substituteArguments({
    body,
    args: request.args,
    argumentNames: parseArgumentNames(parsed.frontmatter.arguments),
    variables,
  });
  const requested = parsed.frontmatter.shell;
  const choice = selectPromptShell(
    typeof requested === "string" ? requested : undefined,
    dependencies.host,
  );
  if (choice.kind === "bash-missing") {
    return { kind: "abort", message: bashMissingMessage(request.typed) };
  }

  const { cwd } = request;
  const images: NonNullable<InputEvent["images"]> = [];
  const rendered = await renderInvocationContent(
    {
      commandName: readSkillRecord(parsed.frontmatter)?.names[0] ?? skill.name,
      shell: choice.shell,
      authored,
      substituted,
      images,
      projectTrusted: request.projectTrusted,
      item: contentItemOf(skill, cwd),
    },
    dependencies,
  );
  const filled = withUltrathink(
    body,
    rendered,
    dependencies.host.env.CLAUDE_CODE_DISABLE_ULTRATHINK,
  );
  const fork = forkFrontmatterOf(parsed.frontmatter);
  dependencies.skillStarted?.(skill.location);
  return {
    kind: "ok",
    hooks: skillHooksStartOf(skill.name, skill.location, parsed.frontmatter),
    text: skillBlock(skill, filled),
    ...(images.length === 0 ? {} : { images }),
    settings: runSettingsOf(parsed.frontmatter),
    fork:
      fork === undefined
        ? undefined
        : { frontmatter: fork, task: skillForkTask(skill.baseDir, filled) },
  };
}

/**
 * The abort message for a project skill in a project Pi does not trust. It
 * names the host's reload command, and none in a one-shot run (RELOADCMD-D1).
 */
function untrustedProjectMessage(request: SkillInvocationRequest): string {
  const reload = request.reloadCommand === undefined ? "" : `, then run ${request.reloadCommand}`;
  return `The skill ${request.typed} belongs to the project ${request.cwd}, which Pi does not trust. Trust the project folder${reload} to use it.`;
}

/**
 * The abort message for a staged skill file that cannot be read or parsed. It
 * names the host's reload command, and none in a one-shot run (RELOADCMD-D1).
 */
function unreadableSkillMessage(request: SkillInvocationRequest, error: unknown): string {
  const reload =
    request.reloadCommand === undefined
      ? ""
      : ` Run ${request.reloadCommand} to load the installed skills again.`;
  return `Cannot read the skill ${request.typed}: ${errorMessage(error)}.${reload}`;
}

/**
 * D-CF2-06: builds what the model receives for a typed bridged skill, reports
 * that the skill is not one this extension staged, or aborts with Claude
 * Code's message (T-01-24). A project skill in a project Pi does not trust,
 * a staged file that cannot be read or parsed, and an option with no usable
 * value (D-PO2-07) abort too. A failure other than these propagates.
 */
export async function invokeBridgedSkill(
  request: SkillInvocationRequest,
  dependencies: ContentStartDependencies,
): Promise<SkillInvocationOutcome> {
  const skill = findBridgedSkill(request, dependencies.getAgentDir());
  if (skill === undefined) {
    return { kind: "not-bridged" };
  }

  // T-02-17: Claude Code loads no project-scope plugin before the workspace
  // is trusted, and resource discovery leaves an untrusted project's skills
  // out. A skill Pi still lists here was discovered while the project was
  // trusted, so it aborts until the next reload and runs nothing.
  if (skill.projectScope && !request.projectTrusted) {
    return { kind: "abort", message: untrustedProjectMessage(request) };
  }

  // A file that changed after Pi loaded it, such as one an uninstall,
  // disable, or update removed before the next reload, aborts the invocation: Pi's
  // own expansion would send the body with its `!` commands not run.
  let parsed: ParsedSkill;
  try {
    parsed = parseFrontmatter(await dependencies.readFile(skill.location));
  } catch (error) {
    return { kind: "abort", message: unreadableSkillMessage(request, error) };
  }

  try {
    return await fillSkill(request, skill, parsed, dependencies);
  } catch (error) {
    if (isStartRefusal(error)) {
      return { kind: "abort", message: error.message };
    }

    throw error;
  }
}

/** A read of a file by the model's read tool, as Pi reports its result. */
export interface SkillReadRequest {
  /** Pi's commands, as `pi.getCommands()` returns them. */
  readonly commands: ReturnType<ExtensionAPI["getCommands"]>;
  /** The absolute path the read tool read. */
  readonly file: string;
  /** The text the model is to get, as the read tool's result holds it. */
  readonly text: string;
  /** The read tool call's `offset`, the 1-based first line, when it is a number. */
  readonly offset: number | undefined;
  /** The read tool call's `limit`, the most lines to read, when it is a number. */
  readonly limit: number | undefined;
  readonly cwd: string;
  /** Whether Pi trusts the project at `cwd` (`ctx.isProjectTrusted()`). */
  readonly projectTrusted: boolean;
  readonly sessionId: string;
  /** Pi's session thinking level, which `${CLAUDE_EFFORT}` follows. */
  readonly thinkingLevel: string | undefined;
}

/**
 * The 0-based index of the first body line of `content`, found as Pi's
 * frontmatter parser finds the closing fence: the first line after the first
 * that starts with `---`, when the text starts with `---`. A text without a
 * closed frontmatter is all body.
 */
function bodyStartLine(content: string): number {
  const lines = content.split("\n");
  if (!content.startsWith("---")) {
    return 0;
  }

  const close = lines.findIndex((line, index) => index > 0 && line.startsWith("---"));
  return close === -1 ? 0 : close + 1;
}

/**
 * The staged skill that `file` names, when Pi loaded it from one of this
 * extension's two staged skills directories.
 */
function readSkill(
  request: Pick<SkillReadRequest, "commands" | "file" | "cwd">,
  agentDir: string,
): BridgedSkill | undefined {
  if (path.basename(request.file) !== "SKILL.md") {
    return undefined;
  }

  const skill = findBridgedSkill(
    {
      commands: request.commands,
      generatedName: path.basename(path.dirname(request.file)),
      cwd: request.cwd,
    },
    agentDir,
  );
  return skill !== undefined && path.resolve(skill.location) === request.file ? skill : undefined;
}

/**
 * D-RG5-05: the generated name of the staged skill whose loaded `SKILL.md`
 * `file` is, or `undefined` for any other file. This is the one path test of
 * whether a read names a plugin skill. It reads no file, so a skill with
 * `disable-model-invocation: true` passes it, and the fill, the settings, and
 * the fork leave that skill out after they read its file (D-RG8-06).
 */
export function stagedSkillName(
  request: Pick<SkillReadRequest, "commands" | "file" | "cwd">,
  dependencies: Pick<StagedFileReads, "getAgentDir"> = STAGED_FILES,
): string | undefined {
  return readSkill(request, dependencies.getAgentDir())?.name;
}

/**
 * The file a read tool call names: the staged skill that one of the spellings
 * Pi's read tool tries names, or else the path as written (`toolPaths`). The
 * read's fill, its start, and the `Skill` limit all resolve a read with it,
 * and a path limit judges the same spellings, so they agree on the file
 * (D-RG5-05). A relative path starts at `from`, which is `cwd` unless the read
 * tool runs in another folder, as that of a child can.
 */
export function skillReadPath(
  {
    commands,
    requested,
    cwd,
    home,
    from = cwd,
  }: Pick<SkillReadRequest, "commands" | "cwd"> & {
    readonly requested: string;
    readonly home: string;
    readonly from?: string;
  },
  dependencies: Pick<StagedFileReads, "getAgentDir"> = STAGED_FILES,
): string {
  const files = toolPaths(requested, from, home);
  const staged = files.find(
    (file) => stagedSkillName({ commands, file, cwd }, dependencies) !== undefined,
  );
  return staged ?? files[0];
}

/**
 * The staged skill that `file` names, unless it is a project skill in a
 * project Pi does not trust (T-02-17).
 */
function trustedReadSkill(
  request: Pick<SkillReadRequest, "commands" | "file" | "cwd" | "projectTrusted">,
  agentDir: string,
): BridgedSkill | undefined {
  const skill = readSkill(request, agentDir);
  return skill === undefined || (skill.projectScope && !request.projectTrusted) ? undefined : skill;
}

/**
 * D-RG8-06: whether a model's read may start the skill of `frontmatter`. A
 * skill with `disable-model-invocation: true` is not started by the model,
 * with the strict test that Pi's own skill loader uses for the field.
 */
function modelMayStart(frontmatter: Readonly<Record<string, unknown>>): boolean {
  return !spellsTrue(frontmatter["disable-model-invocation"]);
}

/**
 * The 0-based index of the first file line a read returned. Pi's read tool
 * starts at line `offset`, counted from 1, and at the first line when the
 * offset is absent or not positive.
 */
function readStartLine(offset: number | undefined): number {
  return offset !== undefined && offset > 0 ? offset - 1 : 0;
}

/** A read of a staged skill whose text is still the skill's own, with its body lines filled. */
interface FilledRead {
  readonly kind: "filled";
  readonly skill: BridgedSkill;
  readonly frontmatter: Readonly<Record<string, unknown>>;
  /** The file's text as the read tool read it. */
  readonly content: string;
  /** The returned lines before the body, which stay as they are. */
  readonly head: readonly string[];
  /** The returned body lines, filled. */
  readonly body: string;
}

/**
 * What the model's read of a staged skill gives it: the filled text, or the
 * reason why the skill does not start (D-PO2-07).
 */
export type SkillReadFill =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "refused"; readonly message: string };

/** The debug line of a read whose text stays as it is because `step` failed. */
function logKeptRead(skill: BridgedSkill, step: "read" | "substitute", err: unknown): void {
  hookDebugLog(
    `a skill read fill could not ${step} ${skill.location}: ${errorMessage(err)}`,
    "skills",
  );
}

/**
 * The staged file of `skill`, or `undefined` for one that cannot be read or
 * parsed, and for one that the model may not start (D-RG8-06).
 */
async function startableSkill(
  skill: BridgedSkill,
  dependencies: StagedFileReads,
): Promise<(ParsedSkill & Pick<FilledRead, "content">) | undefined> {
  try {
    const content = await dependencies.readFile(skill.location);
    const { frontmatter, body } = parseFrontmatter(content);
    return modelMayStart(frontmatter) ? { content, frontmatter, body } : undefined;
  } catch (err) {
    logKeptRead(skill, "read", err);
    return undefined;
  }
}

/**
 * The lines of the read's text before and in the body, or `undefined` when the
 * text is not what Pi's read tool returns for `content`, or holds no body line.
 */
async function ownLines(
  request: SkillReadRequest,
  skill: BridgedSkill,
  content: string,
): Promise<{ readonly head: readonly string[]; readonly body: readonly string[] } | undefined> {
  const call = { file: request.file, offset: request.offset, limit: request.limit };
  try {
    if (!(await readToolReturns(call, content, request.text))) {
      return undefined;
    }
  } catch (err) {
    logKeptRead(skill, "read", err);
    return undefined;
  }

  const lines = request.text.split("\n");
  const bodyFrom = Math.max(0, bodyStartLine(content) - readStartLine(request.offset));
  return bodyFrom >= lines.length
    ? undefined
    : { head: lines.slice(0, bodyFrom), body: lines.slice(bodyFrom) };
}

/**
 * The read of `request` with its body lines filled, its refusal, or
 * `undefined` when the read fill keeps the text (see `fillSkillRead`). The
 * read fill and a read that forks share it, so a fork's task holds the body
 * the read fill gives.
 */
async function filledRead(
  request: SkillReadRequest,
  dependencies: ModelContentDependencies,
): Promise<FilledRead | Extract<SkillReadFill, { kind: "refused" }> | undefined> {
  const skill = trustedReadSkill(request, dependencies.getAgentDir());
  if (skill === undefined) {
    return undefined;
  }

  const staged = await startableSkill(skill, dependencies);
  if (staged === undefined) {
    return undefined;
  }

  const { content, frontmatter } = staged;
  try {
    // D-PO2-07: the whole body is judged before the returned text is looked at.
    const fill = await modelContentFill(
      staged.body,
      contentItemOf(skill, request.cwd),
      dependencies,
    );
    const lines = await ownLines(request, skill, content);
    if (lines === undefined) {
      return undefined;
    }

    const body = substituteArguments({
      body: lines.body.join("\n"),
      args: "",
      argumentNames: parseArgumentNames(frontmatter.arguments),
      variables: invocationVariables(request, skill, frontmatter),
    });
    const filled = fill(body);
    dependencies.skillStarted?.(skill.location);
    return { kind: "filled", skill, frontmatter, content, head: lines.head, body: filled };
  } catch (err) {
    if (err instanceof InvocationTooLargeError) {
      logKeptRead(skill, "substitute", err);
      return undefined;
    }

    if (isStartRefusal(err)) {
      return { kind: "refused", message: err.message };
    }

    throw err;
  }
}

/**
 * Amends D-CF1-03: the text the model gets when its read tool returns a
 * staged `SKILL.md`. Each returned line of the skill's body is filled as a
 * typed invocation with no arguments fills it: the `${CLAUDE_*}` values, and
 * `$ARGUMENTS` and named arguments empty. No `!` command runs; its line stays
 * literal. The option values go in last, letter for letter (D-PO2-02).
 * Frontmatter lines stay as they are. Every fill is local to one line and an
 * empty argument appends nothing, so a read that starts at an offset or stops
 * at a limit gets exactly the lines a whole read would.
 *
 * D-PO2-07: a skill whose body names an option with no usable value gives
 * `refused` with the reason, whatever part the read returned, and also when a
 * hook replaced the text.
 *
 * D-CF1-03: the fill runs only while the text is still the skill's own. Pi's
 * read tool is run again on the staged file's current text with the call's
 * offset and limit, and the fill runs only when that returns exactly `text`,
 * continuation notice included. A text that a PostToolUse hook replaced
 * reaches the model as the hook wrote it, as Claude Code sends a
 * hook-replaced Read and never fills text a hook wrote.
 *
 * Returns `undefined`, and the model keeps the text it read, for any other
 * file, a project skill in a project Pi does not trust, a skill with
 * `disable-model-invocation: true` (D-RG8-06), a file that cannot be read or
 * parsed, a text that is not what Pi's read tool returns for the file, and a
 * fill past Claude Code's size limit.
 */
export async function fillSkillRead(
  request: SkillReadRequest,
  dependencies: ModelContentDependencies,
): Promise<SkillReadFill | undefined> {
  const read = await filledRead(request, dependencies);
  return read?.kind === "filled"
    ? { kind: "text", text: [...read.head, read.body].join("\n") }
    : read;
}

/** The fork that a read of a staged skill starts, with the skill's run settings for its child. */
export interface SkillReadFork {
  /** The generated name of the skill. */
  readonly name: string;
  readonly fork: ForkInvocation;
  readonly settings: RunSettings | undefined;
}

/**
 * D-RG6-01: the fork that the model's read of a staged `SKILL.md` starts,
 * when the skill's frontmatter forks. Pi has no Skill tool, so a read of the
 * whole file stands for Claude Code's Skill tool call. A read that starts
 * past the first line or stops at a limit, or whose text is not the whole
 * file as Pi's read tool returns it, starts no fork and keeps the read fill.
 * The child's task is the directory line, a blank line, and the body as the
 * read fill fills it: arguments empty and no `!` command run (D-CF1-03).
 * `undefined` for every read that `fillSkillRead` keeps or refuses, too, so
 * the read fill alone answers a refused read (D-PO2-07).
 */
export async function stagedSkillFork(
  request: SkillReadRequest,
  dependencies: ModelContentDependencies,
): Promise<SkillReadFork | undefined> {
  if ((request.offset ?? 1) > 1 || request.limit !== undefined) {
    return undefined;
  }

  const read = await filledRead(request, dependencies);
  if (read?.kind !== "filled") {
    return undefined;
  }

  const fork = forkFrontmatterOf(read.frontmatter);
  if (fork === undefined) {
    return undefined;
  }

  // Pi's read tool cuts a large file, and a cut text starts no fork.
  if (read.content !== request.text) {
    hookDebugLog(
      `skill ${read.skill.name} forks, but the read did not return its whole file, so it runs in the session`,
      "fork",
    );
    return undefined;
  }

  return {
    name: read.skill.name,
    fork: { frontmatter: fork, task: skillForkTask(read.skill.baseDir, read.body.trim()) },
    settings: runSettingsOf(read.frontmatter),
  };
}

/** What the model's read of a staged `SKILL.md` starts: the skill's run settings and its hooks. */
export interface SkillReadStart {
  readonly settings: RunSettings | undefined;
  readonly hooks: SkillHooksStart | undefined;
}

/**
 * The start that the model's read of a staged `SKILL.md` gives, from that
 * file's frontmatter: the skill's run settings (D-RG5-05) and the start of
 * its frontmatter hooks (D-RG10-01), which gives none for a skill that forks.
 * `undefined` for any other file, a project skill in a project Pi does not
 * trust, a skill with `disable-model-invocation: true` (D-RG8-06), and a file
 * that cannot be read or parsed.
 */
export async function stagedSkillStart(
  request: Pick<SkillReadRequest, "commands" | "file" | "cwd" | "projectTrusted">,
  dependencies: StagedFileReads = STAGED_FILES,
): Promise<SkillReadStart | undefined> {
  const skill = trustedReadSkill(request, dependencies.getAgentDir());
  if (skill === undefined) {
    return undefined;
  }

  try {
    const { frontmatter } = parseFrontmatter(await dependencies.readFile(skill.location));
    return modelMayStart(frontmatter)
      ? {
          settings: runSettingsOf(frontmatter),
          hooks: skillHooksStartOf(skill.name, skill.location, frontmatter),
        }
      : undefined;
  } catch (err) {
    const kind = err instanceof Error ? err.name : typeof err;
    hookDebugLog(`a skill read start could not read the skill: ${kind}`, "run-settings");
    return undefined;
  }
}
