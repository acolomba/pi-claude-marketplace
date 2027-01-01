// domain/context-injection.ts
//
// D-CF1-02: Claude Code's dynamic context injection. In the body of a skill or
// command, after argument substitution, each `` !`cmd` `` and each ```` ```! ````
// block runs as a shell command and its output replaces the pattern before the
// content reaches the model. A command that fails aborts the invocation with a
// `ContextInjectionError`, and nothing reaches the model; the edge reports the
// error through the notify chokepoint (IL-2). Pi has no permission modes, so
// every command runs, as in Claude Code's `bypassPermissions` mode.
//
// The command runner is a port (`ShellRun`), so this module never starts a
// process; the edge passes a runner built by platform/prompt-shell.ts.
// D-CF1-03: only user-invoked skills and commands reach this module. A skill
// file that the model reads by itself gets its variables filled, but its `!`
// commands never run.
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

const SHELL_TOOL_NAMES = { bash: "Bash", powershell: "PowerShell" } as const;

interface Injection {
  readonly raw: string;
  readonly command: string;
}

// A command that is ready to run.
interface BuiltInjection extends Injection {
  // The pattern as its author wrote it, for a message.
  readonly pattern: string;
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

function toInjection(raw: string, command: string): Injection {
  return { raw, command: command.trim().replaceAll("\r\n", "\n") };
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
    found.push(toInjection(text.slice(open, end), text.slice(open + FENCE_OPEN.length, close)));
    open = text.indexOf(FENCE_OPEN, end);
  }

  return found;
}

// Group 1 always takes part in a match, so String() only narrows the type.
function inlineInjections(text: string): Injection[] {
  return [...maskCodeSpans(text).matchAll(INLINE_PATTERN)].map((match) =>
    toInjection(match[0], String(match[1])),
  );
}

// Fenced blocks first, then inline patterns, skipping empty commands.
function findInjections(text: string): Injection[] {
  const inline = text.includes("!`") ? inlineInjections(text) : [];
  return [...fencedInjections(text), ...inline].filter((injection) => injection.command !== "");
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
// Ignore quoted arguments when checking for a following command.
const QUOTED_ARGUMENT = /'[^']*'|"(?:[^"\\]|\\.)*"/gu;
const COMMON_SEARCH = /^(?:[ef]?grep|rg|git[ \t]+(?:diff|grep))(?:[ \t]|$)/u;
const BASH_SEARCH = /^(?:find|diff|test|\[)(?:[ \t]|$)/u;
const POWERSHELL_SEARCH = /^findstr(?:[ \t]|$)/iu;

function acceptsMiss(command: string, shell: "bash" | "powershell"): boolean {
  if (/[;&|\r\n]/u.test(command.replace(QUOTED_ARGUMENT, ""))) {
    return false;
  }

  const specific = shell === "bash" ? BASH_SEARCH : POWERSHELL_SEARCH;
  return COMMON_SEARCH.test(command) || specific.test(command);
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
  return findInjections(text).reduce(
    (stripped, injection) => stripped.replace(injection.raw, "!"),
    text,
  );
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
    raw: injection.raw,
    command,
    pattern: marks.authored(injection.raw),
    holdsValue: command !== injection.command,
  };
}

/**
 * D-CF1-02: runs every `!` command in `text` through `run`, all at once, and
 * replaces the first remaining occurrence of each pattern with its output,
 * fenced blocks first. Rejects with a `ContextInjectionError` when a command
 * fails, is interrupted, or cannot start.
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
): Promise<string> {
  const injections = findInjections(text).map((injection) => buildInjection(injection, marks));
  const outputs = await Promise.all(injections.map((injection) => runInjection(injection, run)));
  // A replacer function keeps `$&` and similar sequences in an output literal.
  return injections.reduce(
    (expanded, injection, index) => expanded.replace(injection.raw, () => String(outputs[index])),
    text,
  );
}
