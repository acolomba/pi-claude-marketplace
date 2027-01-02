// orchestrators/content-fill.ts
//
// D-PO2-02: how the option values go into a skill or a command.
//
// `renderInvocationContent` is the order of a typed skill and a typed command, from
// the text with its arguments to the text for the model:
//
// 1. Each option reference with a value becomes a mark.
// 2. The `!` commands run. A command that holds a mark gets the value itself
//    (D-PO2-03).
// 3. The values take the place of the marks, so nothing in a value ran, and no
//    command output is filled.
// 4. The files that the body and the values in it mention follow the text
//    (D-PG11-02, D-PO2-04).
//
// D-CPL12-01: explicit run_plugin_command calls share steps 1 through 3.
// Only passive skill reads use modelContentFill. They run no commands.
//
// D-PO2-07 / D-PO3-04: `isStartRefusal` names every error that stops a start
// with a message for the user. Any other error is a fault of the extension.

import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { capShellOutput } from "../bridges/hooks/context-cap.ts";
import { saveHookOutput } from "../bridges/hooks/hook-output-files.ts";
import { InvocationTooLargeError } from "../domain/argument-substitution.ts";
import {
  ContextInjectionError,
  expandContextInjections,
  SHELL_TOOL_NAMES,
} from "../domain/context-injection.ts";
import { createOptionMarks, namesOption, UNMARKED } from "../domain/option-fill.ts";
import { locationsFor } from "../persistence/locations.ts";
import { getAgentDir } from "../platform/pi-api.ts";
import {
  createPromptShellRunner,
  NODE_PROMPT_SHELL_HOST,
  NODE_PROMPT_SHELL_SPAWN,
} from "../platform/prompt-shell.ts";
import {
  ContentOptionsUnavailableError,
  OptionInCommandError,
  RefusedPluginOptionError,
  UnreadablePluginOptionsError,
  UnsetPluginOptionError,
} from "../shared/errors-bridges.ts";

import { appendMentionedFiles, NODE_MENTION_FILE_READER } from "./mention-attachments.ts";

import type { InjectionCheck, InjectionDecision } from "../domain/context-injection.ts";
import type { OptionMarks } from "../domain/option-fill.ts";
import type { InputEvent } from "../platform/pi-api.ts";
import type { PromptShell, PromptShellHost, PromptShellRunner } from "../platform/prompt-shell.ts";
import type { ContentItem, ContentOptionsHolder } from "./content-options.ts";
import type { MentionFileReader } from "./mention-attachments.ts";

/** The reads of a staged file, which are all that a start by the model needs. */
export interface StagedFileReads {
  readonly getAgentDir: () => string;
  readonly readFile: (file: string) => Promise<string>;
}

export interface ShellCheck extends InjectionCheck {
  readonly commandName: string;
  readonly toolName: "Bash" | "PowerShell";
}

/** Ask installed hooks whether this invocation can run one command. */
export type ShellPreflight = (input: ShellCheck) => Promise<InjectionDecision>;

/** The side effects of an explicit skill or command invocation. */
export interface ContentStartDependencies extends StagedFileReads {
  /** Arms the owning plugin's monitors on a successful skill dispatch. */
  readonly skillStarted?: (file: string) => void;
  /** The machine facts that choose a shell and give the commands their environment. */
  readonly host: PromptShellHost;
  readonly runShell: PromptShellRunner;
  readonly preflight?: ShellPreflight;
  readonly signal?: AbortSignal | undefined;
  readonly shellDisabled?: ContentOptionsHolder["shellDisabled"];
  /** D-PG11-08: the reads of the files a typed body mentions. */
  readonly mentions: MentionFileReader;
  /** D-PO2-01: the option values of the plugin that owns an item. */
  readonly optionsOf: ContentOptionsHolder["optionsOf"];
  /** The random part of the option marks, new for each start. */
  readonly token: () => string;
}

/** The side effects of a start by the model. */
export type ModelContentDependencies = StagedFileReads &
  Pick<ContentStartDependencies, "optionsOf" | "token" | "skillStarted">;

export const STAGED_FILES: StagedFileReads = {
  getAgentDir,
  readFile: (file) => readFile(file, "utf8"),
};

const TOKEN_BYTES = 16;

/** The side effects of a running Pi: its agent directory, the filesystem, and this machine's shells. */
export function createContentStartDependencies(
  optionsOf: ContentOptionsHolder["optionsOf"],
  shellDisabled?: ContentOptionsHolder["shellDisabled"],
): ContentStartDependencies {
  const host = NODE_PROMPT_SHELL_HOST;
  return {
    ...STAGED_FILES,
    ...(shellDisabled && { shellDisabled }),
    host,
    runShell: createPromptShellRunner({ host, spawn: NODE_PROMPT_SHELL_SPAWN }),
    mentions: NODE_MENTION_FILE_READER,
    optionsOf,
    token: () => randomBytes(TOKEN_BYTES).toString("hex"),
  };
}

/**
 * The marks of a start whose text is `text`. A text that names no option reads
 * no record and no saved value (D-PO2-01).
 */
async function marksOf(
  text: string,
  item: ContentItem,
  dependencies: Pick<ContentStartDependencies, "optionsOf" | "token">,
): Promise<OptionMarks> {
  return namesOption(text)
    ? createOptionMarks(await dependencies.optionsOf(item), dependencies.token())
    : UNMARKED;
}

/** The texts of one invocation, and what runs its commands. */
export interface InvocationContent {
  readonly commandName: string;
  readonly shell: PromptShell;
  readonly projectTrusted: boolean;
  readonly images?: NonNullable<InputEvent["images"]>;
  /** The body with its variables filled and no argument substituted, absent for tool calls. */
  readonly authored: string | undefined;
  /** The body with its variables and the typed arguments filled. */
  readonly substituted: string;
  readonly item: ContentItem;
}

/**
 * Gives the text that the model receives for an invocation. Throws the errors
 * that `isStartRefusal` names.
 */
export async function renderInvocationContent(
  content: InvocationContent,
  dependencies: Pick<
    ContentStartDependencies,
    | "optionsOf"
    | "token"
    | "mentions"
    | "shellDisabled"
    | "preflight"
    | "runShell"
    | "host"
    | "signal"
  >,
): Promise<string> {
  const marks = await marksOf(content.substituted, content.item, dependencies);
  const { preflight, signal } = dependencies;
  const expanded = await expandContextInjections(
    marks.mark(content.substituted),
    (command) =>
      dependencies.runShell({
        command,
        shell: content.shell,
        cwd: content.item.cwd,
        env: dependencies.host.env,
        ...(signal && { signal }),
        ...(content.shell === "powershell" && {
          capture: locationsFor(content.item.scope, content.item.cwd),
        }),
      }),
    marks,
    {
      ...(preflight && {
        preflight: (input) =>
          preflight({
            ...input,
            commandName: content.commandName,
            toolName: SHELL_TOOL_NAMES[content.shell],
          }),
      }),
      disabled: async () =>
        (await dependencies.shellDisabled?.(content.item.cwd, content.projectTrusted)) ?? false,
      format: (output) =>
        capShellOutput(output, (text) =>
          saveHookOutput(
            locationsFor(content.item.scope, content.item.cwd),
            `shell-${randomUUID()}`,
            "stdout",
            text,
          ),
        ),
    },
  );
  if (content.authored === undefined) {
    return marks.fill(expanded);
  }

  return appendMentionedFiles(
    {
      authored: marks.mark(content.authored),
      fill: marks.fill,
      rendered: marks.fill(expanded),
      ...(content.images && { images: content.images }),
      cwd: content.item.cwd,
    },
    dependencies.mentions,
  );
}

/**
 * D-PO2-07: judges the whole `content` of `item`, then gives the function that
 * puts the option values into a part of it. So a part that names no refused
 * option is refused with the rest. Rejects with the errors that
 * `isStartRefusal` names, and the function throws `InvocationTooLargeError`
 * for a filled text past the size limit.
 */
export async function modelContentFill(
  content: string,
  item: ContentItem,
  dependencies: Pick<ContentStartDependencies, "optionsOf" | "token">,
): Promise<(text: string) => string> {
  const marks = await marksOf(content, item, dependencies);
  marks.mark(content);
  return (text) => marks.fill(marks.mark(text));
}

const START_REFUSALS = [
  ContextInjectionError,
  InvocationTooLargeError,
  OptionInCommandError,
  RefusedPluginOptionError,
  UnreadablePluginOptionsError,
  UnsetPluginOptionError,
  ContentOptionsUnavailableError,
] as const;

/** Whether `error` stops a start with a message for the user or the model (T-01-24, D-PO2-07, D-PO3-04). */
export function isStartRefusal(error: unknown): error is Error {
  return START_REFUSALS.some((refusal) => error instanceof refusal);
}
