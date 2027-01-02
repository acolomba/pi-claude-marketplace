// domain/context-injection.ts
//
// D-CF1-02: Claude Code's dynamic context injection. In the body of a skill or
// command, after argument substitution, each `` !`cmd` `` and each ```` ```! ````
// block runs as a shell command and its output replaces the pattern before the
// content reaches the model. A command that fails aborts the invocation with a
// `ContextInjectionError`, and nothing reaches the model; the edge reports the
// error through the notify chokepoint (IL-2). Hooks check each enabled command
// before any command starts. A stop cancels the whole invocation.
//
// The command runner is a port (`ShellRun`), so this module never starts a
// process; the edge passes a runner built by platform/prompt-shell.ts.
// D-CPL12-01: typed starts and explicit plugin command calls reach this
// module. A model reading a skill file never runs its commands.
//
// The parser, the order, the replacement, and the texts follow Claude Code
// (`FUr`, `TGe`, `d$o`, `qTn`, `MRr`). Bash joins its streams before execution.
// PowerShell can also supply separate diagnostics.

/** What happened to one command. */
export type ShellRunResult =
  | {
      readonly kind: "exited";
      readonly code: number | null;
      readonly stdout: string;
      readonly stderr: string;
      readonly shell: "bash" | "powershell";
    }
  | { readonly kind: "interrupted" }
  | { readonly kind: "not-started"; readonly message: string };

/** Runs one command and resolves with what happened; never rejects. */
export type ShellRun = (command: string) => Promise<ShellRunResult>;

/** Why a command aborted the invocation. */
export type ContextInjectionFailure = "failed" | "interrupted" | "not-started";

/** D-CF1-02: a `!` command that did not succeed, with Claude Code's message. */
export class ContextInjectionError extends Error {
  /** The pattern as written, such as `` !`git status` ``. */
  readonly pattern: string;
  readonly reason: ContextInjectionFailure;

  constructor(pattern: string, reason: ContextInjectionFailure, message: string) {
    super(message);
    this.name = "ContextInjectionError";
    this.pattern = pattern;
    this.reason = reason;
  }
}

// A fenced block runs from ```! to the next ```. Claude Code finds it with
// /```!\s*\n?([\s\S]*?)\n?```/g; the command is trimmed, so the text between
// the two markers gives the same command without that regex's backtracking.
const FENCE_OPEN = "```!";
const FENCE_CLOSE = "```";

// An inline !`cmd` at the start of a line or after whitespace; group 1 is the
// command. It runs on the masked text, so a pattern inside a code span is skipped.
const INLINE_PATTERN = /(?<=^|\s)!`([^`]+)`/gm;

// An ordinary inline code span, which the mask blanks unless `!` or a backtick
// comes right before it.
const CODE_SPAN = /`[^`\n]+`/g;

// The blank lines at the start of a command's stdout.
const LEADING_BLANK_LINES = /^(\s*\n)+/;

/** The hook tool name of the selected shell. */
export const SHELL_TOOL_NAMES = { bash: "Bash", powershell: "PowerShell" } as const;

interface Injection {
  readonly start: number;
  readonly raw: string;
  readonly command: string;
}

/** A hook checks the exact command. User notices keep option references intact. */
export interface InjectionCheck {
  readonly command: string;
  readonly displayCommand: string;
  /** One-based position in launch order. */
  readonly index: number;
}

/** A veto applies to one command. A stop applies to the entire invocation. */
export type InjectionDecision =
  | { readonly kind: "allow" }
  | { readonly kind: "block"; readonly reason: string }
  | { readonly kind: "stop"; readonly reason: string };

export type CheckCommand = (input: InjectionCheck) => Promise<InjectionDecision>;

// A command that is ready to run.
interface BuiltInjection extends Injection {
  // The pattern as its author wrote it, for a message.
  readonly pattern: string;
  readonly displayCommand: string;
  // Whether the command holds an option value (D-PO2-03).
  readonly holdsValue: boolean;
}

// Blanks each ordinary code span, keeping its backticks and its length.
function maskCodeSpans(text: string): string {
  return text.replace(CODE_SPAN, (span: string, offset: number) => {
    const before = text[offset - 1];
    return before === "!" || before === "`" ? span : `\`${" ".repeat(span.length - 2)}\``;
  });
}

function toInjection(start: number, raw: string, command: string): Injection {
  return { start, raw, command: command.trim().replaceAll("\r\n", "\n") };
}

function fencedInjections(text: string): Injection[] {
  const found: Injection[] = [];
  let open = text.indexOf(FENCE_OPEN);
  while (open !== -1) {
    const close = text.indexOf(FENCE_CLOSE, open + FENCE_OPEN.length);
    if (close === -1) {
      break;
    }

    const end = close + FENCE_CLOSE.length;
    found.push(
      toInjection(open, text.slice(open, end), text.slice(open + FENCE_OPEN.length, close)),
    );
    open = text.indexOf(FENCE_OPEN, end);
  }

  return found;
}

// Group 1 always takes part in a match, so String() only narrows the type.
function inlineInjections(text: string): Injection[] {
  return [...maskCodeSpans(text).matchAll(INLINE_PATTERN)].map((match) =>
    toInjection(match.index, match[0], String(match[1])),
  );
}

// Fenced blocks first, then inline patterns, skipping empty commands.
function findInjections(text: string): Injection[] {
  const fences = fencedInjections(text);
  const inline = text.includes("!`") ? inlineInjections(text) : [];
  // D-CPL12-06: discard overlaps before hooks or execution. Both scans are
  // in source order, so each fence only needs to be passed once.
  let index = 0;
  const outside = inline.filter(({ start, raw }) => {
    let fence = fences[index];
    while (fence !== undefined && fence.start + fence.raw.length <= start) {
      index += 1;
      fence = fences[index];
    }

    return fence === undefined || start + raw.length <= fence.start;
  });
  return [...fences, ...outside].filter((injection) => injection.command !== "");
}

// Fenced commands start first. Copy the text in source order so a literal
// example or the output of another command cannot take a match.
function replaceInjections(
  text: string,
  patterns: readonly Injection[],
  outputAt: (index: number) => string,
): string {
  const ordered = [...patterns.entries()].sort(([, left], [, right]) => left.start - right.start);
  const parts: string[] = [];
  let cursor = 0;
  for (const [index, pattern] of ordered) {
    parts.push(text.slice(cursor, pattern.start), outputAt(index));
    cursor = pattern.start + pattern.raw.length;
  }

  parts.push(text.slice(cursor));
  return parts.join("");
}

function successOutput(stdout: string, stderr: string, shell: "bash" | "powershell"): string {
  const output = [stdout.replace(LEADING_BLANK_LINES, "").trimEnd(), stderr.trim()]
    .filter((part) => part !== "")
    .join("\n");
  return output === "" ? `(${SHELL_TOOL_NAMES[shell]} completed with no output)` : output;
}

function failureOutput(stdout: string, stderr: string): string {
  const parts = [stdout.trim()];
  if (stderr.trim() !== "") {
    parts.push(`[stderr]\n${stderr.trim()}`);
  }

  return parts.filter((part) => part !== "").join("\n");
}

// Gives the failure message of a command that ran for `pattern`.
type FailureText = (pattern: string, detail: string) => string;

const PLAIN_FAILURE: Readonly<Record<"failed" | "not-started", FailureText>> = {
  failed: (pattern, detail) => `Shell command failed for pattern "${pattern}": ${detail}`,
  "not-started": (_pattern, detail) => `[Error]\n${detail}`,
};

// D-PO2-03 / D-PO1-09: the output of a command and the reason why it did not
// start can hold the option value that the command holds, so neither is shown.
const VALUE_FAILURE: Readonly<Record<"failed" | "not-started", FailureText>> = {
  failed: (pattern) =>
    `Shell command failed for pattern "${pattern}": its output is not shown, ` +
    "because the command holds the value of a plugin option",
  "not-started": (pattern) =>
    `Shell command could not start for pattern "${pattern}": the reason is not shown, ` +
    "because the command holds the value of a plugin option",
};

// Only a single search or comparison may treat exit 1 as a normal result.
const COMMON_SEARCH = /^(?:[ef]?grep|rg|git[ \t]+(?:diff|grep))(?:[ \t]|$)/u;
const BASH_SEARCH = /^(?:find|diff|test|\[)(?:[ \t]|$)/u;
const POWERSHELL_SEARCH = /^findstr(?:[ \t]|$)/iu;

// A pipe or ampersand can belong to a redirection such as 2>&1. Read both
// characters together so an escaped > cannot hide a following separator.
function hasSeparator(command: string, shell: "bash" | "powershell"): boolean {
  const escape = shell === "bash" ? "\\" : "`";
  const redirects = shell === "bash" ? [">&", "<&", "&>", ">|"] : [">&"];
  let quote = "";
  for (let index = 0; index < command.length; index++) {
    const character = command.charAt(index);
    if (character === escape && quote !== "'") {
      index++;
    } else if (quote !== "") {
      if (character === quote) {
        quote = "";
      }
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (redirects.includes(command.slice(index, index + 2))) {
      index++;
    } else if (";&|\r\n".includes(character)) {
      return true;
    }
  }

  return false;
}

function acceptsMiss(command: string, shell: "bash" | "powershell"): boolean {
  const specific = shell === "bash" ? BASH_SEARCH : POWERSHELL_SEARCH;
  return (COMMON_SEARCH.test(command) || specific.test(command)) && !hasSeparator(command, shell);
}

function outputOf(
  { command, pattern, holdsValue }: BuiltInjection,
  result: ShellRunResult,
): string {
  const failure = holdsValue ? VALUE_FAILURE : PLAIN_FAILURE;
  switch (result.kind) {
    case "exited":
      if (result.code === 0 || (result.code === 1 && acceptsMiss(command, result.shell))) {
        return successOutput(result.stdout, result.stderr, result.shell);
      }

      throw new ContextInjectionError(
        pattern,
        "failed",
        failure.failed(pattern, failureOutput(result.stdout, result.stderr)),
      );
    case "interrupted":
      throw new ContextInjectionError(
        pattern,
        "interrupted",
        `Shell command interrupted for pattern "${pattern}": [Command interrupted]`,
      );
    case "not-started":
      throw new ContextInjectionError(
        pattern,
        "not-started",
        failure["not-started"](pattern, result.message),
      );
  }
}

async function runInjection(injection: BuiltInjection, run: ShellRun): Promise<string> {
  return outputOf(injection, await run(injection.command));
}

/**
 * D-PG11-02: `text` with each `!` command pattern that would run replaced by
 * one `!`, which stands for the output that replaces it in Claude Code. The
 * stand-in is not whitespace, so text right after a pattern stays in the
 * pattern's token, as it does after the output.
 */
export function withoutContextInjections(text: string): string {
  return replaceInjections(text, findInjections(text), () => "!");
}

/** How a text whose option values are marks gives its commands (D-PO2-03). */
export interface CommandMarks {
  /** Gives the command to run for a command as the text holds it. */
  readonly command: (text: string) => string;
  /** Gives a part of the text as its author wrote it, for a message. */
  readonly authored: (text: string) => string;
}

function buildInjection(injection: Injection, marks: CommandMarks): BuiltInjection {
  const command = marks.command(injection.command);
  return {
    ...injection,
    command,
    pattern: marks.authored(injection.raw),
    displayCommand: marks.authored(injection.command),
    holdsValue: command !== injection.command,
  };
}

// A stop cancels the invocation immediately. A block still lets siblings run.
async function checkCommands(
  injections: readonly BuiltInjection[],
  check: CheckCommand,
): Promise<InjectionDecision[]> {
  const answers: InjectionDecision[] = [];
  for (const [index, injection] of injections.entries()) {
    // eslint-disable-next-line no-await-in-loop -- a stop prevents all later hook calls
    const answer = await check({
      command: injection.command,
      displayCommand: injection.displayCommand,
      index: index + 1,
    });
    if (answer.kind === "stop") {
      const detail = answer.reason === "" ? "" : `: ${answer.reason}`;
      throw new ContextInjectionError(
        injection.pattern,
        "not-started",
        `Operation stopped by hook${detail}`,
      );
    }

    answers.push(answer);
  }

  return answers;
}

/**
 * D-CF1-02: starts all `!` commands together, fenced blocks first, and puts
 * each output in the place of its command. Rejects with a `ContextInjectionError`
 * when a command fails, is interrupted, or cannot start.
 *
 * D-PO2-03: every command is built through `marks` before the first one runs,
 * so an option value that a command cannot take stops all of them. The error
 * of a command that holds an option value shows neither the value nor what
 * the command printed.
 */
export async function expandContextInjections(
  text: string,
  run: ShellRun,
  marks: CommandMarks,
  policy?: {
    readonly disabled: () => Promise<boolean>;
    readonly preflight?: CheckCommand;
    readonly format: (output: string) => Promise<string>;
  },
): Promise<string> {
  const patterns = findInjections(text);
  if (patterns.length === 0) {
    return text;
  }

  if (await policy?.disabled()) {
    return replaceInjections(text, patterns, () => "[shell command execution disabled by policy]");
  }

  const injections = patterns.map((injection) => buildInjection(injection, marks));
  const answers = policy?.preflight ? await checkCommands(injections, policy.preflight) : [];
  const outputs = await Promise.all(
    injections.map(async (injection, index) => {
      const answer = answers[index];
      if (answer?.kind === "block") {
        return `[not run: blocked by hook: ${answer.reason}]`;
      }

      const output = await runInjection(injection, run);
      return policy ? policy.format(output) : output;
    }),
  );
  return replaceInjections(text, patterns, (index) => String(outputs[index]));
}
