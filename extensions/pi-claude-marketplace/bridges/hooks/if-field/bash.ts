// bridges/hooks/if-field/bash.ts
//
// Gives the forms of the commands of a Bash call that a `Bash(...)` rule is
// judged against, for a hook's `if` (MATCH-03) and for a tool limit
// (D-RG5-04). `shell-lexer.ts` reads the text into simple commands; this
// module reads their heads, names, variables, and shell scripts. A form is a
// command as written, and the rest of it after each head: a redirection, an
// assignment, or a process wrapper. When a hook's `if` cannot read a call,
// the hook runs (D-61-04); a limit then judges it as written.

import { errorMessage } from "../../../shared/errors.ts";

import { lexShell } from "./shell-lexer.ts";

import type { CompiledBashGlob } from "./glob.ts";
import type {
  ShellFeature,
  ShellText,
  ShellToken,
  SimpleCommand,
  VariableUse,
} from "./shell-lexer.ts";

/**
 * The forms of a call, and whether it holds a command substitution or a
 * lone variable that is not known, which makes a hook whose rule is more
 * specific than a command name run. `ok: false` makes a hook run and a
 * limit refuse (D-61-04, D-RG5-04).
 */
export type ParseResult =
  | {
      readonly ok: true;
      readonly subcommands: ReadonlyArray<string>;
      readonly hasInterpolation: boolean;
    }
  | { readonly ok: false; readonly reason: string };

const UNREADABLE = "a command cannot be read";

const MAX_HEADS = 64;
const MAX_SCRIPT_DEPTH = 8;
const MAX_FILLED_LENGTH = 1_000_000;

/** The one feature of a call that leaves it readable to a hook's `if`. */
const READABLE_FEATURE: ShellFeature = "command-substitution";

/** The one variable of the environment that Claude Code's hooks read. */
const KNOWN_ENVIRONMENT = "HOME";

const ASSIGNMENT_RE = /^[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=/;
const NAME_RE = /^[A-Za-z_]\w*$/;
const SHORT_CLUSTER_RE = /^-[A-Za-z]{2,}$/;
const SHORT_OPTIONS_RE = /^-[A-Za-z]+$/;
const VARIABLE_RE = /^\$[A-Za-z_]\w*/;

/**
 * How a process wrapper reads its words before the command it runs:
 * `valued` options take the next word, `stops` options make it run no
 * command of its words (`optionsStop` makes every option do so),
 * `operands` words follow the options (`timeout`'s duration), `assignments`
 * lets `NAME=value` words follow them (`env`), and `loneDash` reads `-` as
 * an option (`env -`).
 */
interface WrapperSpec {
  readonly valued: ReadonlySet<string>;
  readonly stops: ReadonlySet<string>;
  readonly optionsStop: boolean;
  readonly operands: number;
  readonly assignments: boolean;
  readonly loneDash: boolean;
}

type WrapperShape = Partial<
  Pick<WrapperSpec, "optionsStop" | "operands" | "assignments" | "loneDash">
>;

function wrapper(
  valued: readonly string[] = [],
  stops: readonly string[] = [],
  shape: WrapperShape = {},
): WrapperSpec {
  return {
    valued: new Set(valued),
    stops: new Set(stops),
    optionsStop: shape.optionsStop ?? false,
    operands: shape.operands ?? 0,
    assignments: shape.assignments ?? false,
    loneDash: shape.loneDash ?? false,
  };
}

/**
 * The process wrappers whose command is judged too, by their name. Claude
 * Code refuses `rm a` under `Bash(rm *)` behind each of them, with and
 * without their options, and a rule on the wrapper itself still matches the
 * whole command (D-RG5-04).
 */
const WRAPPERS: ReadonlyMap<string, WrapperSpec> = new Map([
  ["timeout", wrapper(["-s", "--signal", "-k", "--kill-after"], [], { operands: 1 })],
  ["time", wrapper()],
  ["nice", wrapper(["-n", "--adjustment"])],
  ["nohup", wrapper()],
  ["stdbuf", wrapper(["-i", "-o", "-e", "--input", "--output", "--error"])],
  ["xargs", wrapper([], [], { optionsStop: true })],
  [
    "env",
    wrapper(["-u", "--unset", "-C", "--chdir", "-a", "--argv0"], ["-S", "--split-string"], {
      assignments: true,
      loneDash: true,
    }),
  ],
  [
    "sudo",
    wrapper(
      ["-u", "--user", "-g", "--group", "-C", "--close-from", "-D", "--chdir", "-h", "--host"]
        .concat(["-p", "--prompt", "-r", "--role", "-t", "--type", "-T", "--command-timeout"])
        .concat(["-U", "--other-user"]),
      ["-e", "--edit", "-l", "--list", "-v", "--validate", "-V", "--version", "-K"],
    ),
  ],
  ["command", wrapper([], ["-v", "-V"])],
  ["exec", wrapper(["-a"])],
  ["builtin", wrapper()],
]);

/**
 * D-RG5-04: the shells whose `-c` script a tool limit reads, and the
 * removals that make it read one. Claude Code refuses `sh -c 'rm a'` under
 * `Bash(rm *)` and `sh -c 'rmdir a; ls a'` under `Bash(ls *)`, and runs
 * `sh -c 'ls a'` under `Bash(ls *)` and `fish -c 'rm a'` under `Bash(rm *)`.
 */
const SCRIPT_SHELLS: ReadonlySet<string> = new Set(["sh", "bash", "zsh", "dash", "ksh"]);
const VALUE_LONG_OPTIONS: ReadonlySet<string> = new Set(["--rcfile", "--init-file"]);
const REMOVAL_FORM_RE = /^rm(?:dir)?(?: |$)/;

/**
 * The commands whose `NAME=value` words set a variable, and whether a hook's
 * `if` reads them too: Claude Code reads `local R=rm; $R a` as `rm a` for a
 * limit and as a name that cannot be read for a hook.
 */
const DECLARATIONS: ReadonlyMap<string, boolean> = new Map([
  ["export", true],
  ["declare", true],
  ["typeset", true],
  ["readonly", true],
  ["local", false],
]);

/** The commands that set the variables they name to a value the text does not hold. */
const UNKNOWN_SETTERS: ReadonlySet<string> = new Set(["read", "unset", "mapfile", "readarray"]);

/**
 * What the forms of one call read and collect across its commands: whether
 * a tool limit reads them, the values of its variables so far (null for a
 * variable that the call sets to a value that is not known), the shell `-c`
 * scripts it runs, how much text its variables may still fill in, and whether
 * a hook reads a lone variable that is not known.
 */
interface CommandReading {
  readonly limit: boolean;
  readonly variables: Map<string, string | null>;
  readonly scripts: string[];
  readonly fill: FillBudget;
  loneUnknown: boolean;
}

/**
 * The characters of variable values that the words of one call, its nested
 * scripts included, may still take. A few short assignments can double a
 * value many times over, so a call that takes more cannot be read.
 */
interface FillBudget {
  left: number;
}

function freshReading(limit: boolean, budget?: FillBudget): CommandReading {
  const fill = budget ?? { left: MAX_FILLED_LENGTH };
  return { limit, variables: new Map(), scripts: [], fill, loneUnknown: false };
}

// ──────────────────────────────────────────────────────────────────────────
// Words as the shell reads them
// ──────────────────────────────────────────────────────────────────────────

/** The text and the end of one step of `readWord`, and its double-quote state. */
interface WordStep {
  readonly text: string;
  readonly end: number;
  readonly inDouble: boolean;
}

// The value of the expansion at `i`: a variable whose value is known, or a
// `$` that ends the word. Any other expansion has no value that can be read.
function expansionStep(
  word: string,
  i: number,
  inDouble: boolean,
  reading: CommandReading,
): WordStep | undefined {
  const variable = VARIABLE_RE.exec(word.slice(i));
  if (variable === null) {
    return i + 1 === word.length ? { text: "$", end: i + 1, inDouble } : undefined;
  }

  const value = reading.variables.get(variable[0].slice(1));
  if (typeof value !== "string") {
    return undefined;
  }

  reading.fill.left -= value.length;
  if (reading.fill.left < 0) {
    throw new Error("variable values too long");
  }

  return { text: value, end: i + variable[0].length, inDouble };
}

// One character or quoted part of `readWord`. Claude Code drops each
// backslash of a command name, so `\\rm` is `rm` as well as `\rm`, and it
// cannot read a name that a backslash-newline splits.
function wordStep(
  word: string,
  i: number,
  inDouble: boolean,
  reading: CommandReading,
): WordStep | undefined {
  const c = word.charAt(i);
  if (c === "\\") {
    const next = word.charAt(i + 1);
    return next === "\n" ? undefined : { text: next === "\\" ? "" : next, end: i + 2, inDouble };
  }

  if (c === '"') {
    return { text: "", end: i + 1, inDouble: !inDouble };
  }

  // The lexer closes every quote; `Math.max` only keeps the walk moving.
  if (c === "'" && !inDouble) {
    const close = Math.max(word.indexOf("'", i + 1), i);
    return { text: word.slice(i + 1, close), end: close + 1, inDouble };
  }

  if (c === "$") {
    return expansionStep(word, i, inDouble, reading);
  }

  return c === "`" ? undefined : { text: c, end: i + 1, inDouble };
}

/**
 * `word` as the shell reads it, without its quotes and backslashes and with
 * the known variables filled in, or undefined when it holds an expansion
 * whose value is not known here.
 */
function readWord(word: string, reading: CommandReading): string | undefined {
  let text = "";
  let at = 0;
  let inDouble = false;
  while (at < word.length) {
    const step = wordStep(word, at, inDouble, reading);
    if (step === undefined) {
      return undefined;
    }

    text += step.text;
    at = step.end;
    inDouble = step.inDouble;
  }

  return text;
}

/** An option or assignment word of a wrapper or a shell without its quotes. */
function withoutQuotes(word: string): string {
  return word.replaceAll(/["'\\]/g, "");
}

/** A command word without its path, such as `rm` for `/bin/rm`. */
function commandName(word: string): string {
  return word.slice(word.lastIndexOf("/") + 1);
}

// ──────────────────────────────────────────────────────────────────────────
// Variables
// ──────────────────────────────────────────────────────────────────────────

/**
 * Sets `name` to `value`. A variable that a scoped command sets, that holds
 * no value that can be read, or that the call sets to two values is not
 * known from then on, as in Claude Code.
 */
function setVariable(
  variables: Map<string, string | null>,
  name: string,
  value: string | undefined,
  scoped: boolean,
): void {
  const known = variables.get(name);
  const unknown = scoped || value === undefined || (known !== undefined && known !== value);
  variables.set(name, unknown ? null : value);
}

function noteAssignment(word: string, reading: CommandReading, scoped: boolean): void {
  const split = word.indexOf("=");
  const head = word.slice(0, split);
  const cut = head.search(/[[+]/);
  const name = cut < 0 ? head : head.slice(0, cut);
  const raw = word.slice(split + 1);
  const value = name === head && !raw.startsWith("(") ? readWord(raw, reading) : undefined;
  setVariable(reading.variables, name, value, scoped);
}

// The variables that `command` sets for the commands after it: a command of
// only `NAME=value` words, a declaration, a `for` loop's name, or a `read`.
function noteVariables(command: SimpleCommand, reading: CommandReading): void {
  for (const name of command.assigns) {
    reading.variables.set(name, null);
  }

  const words = command.tokens.filter((token) => !token.redirect).map((token) => token.text);
  const [first = "", ...args] = words;
  if (ASSIGNMENT_RE.test(first) && args.every((word) => ASSIGNMENT_RE.test(word))) {
    for (const word of words) {
      noteAssignment(word, reading, command.scoped);
    }

    return;
  }

  const declaration = DECLARATIONS.get(first);
  if (declaration !== undefined && (declaration || reading.limit)) {
    for (const word of args.filter((arg) => ASSIGNMENT_RE.test(arg))) {
      noteAssignment(word, reading, command.scoped);
    }
  } else if (UNKNOWN_SETTERS.has(first)) {
    for (const word of args.filter((arg) => NAME_RE.test(arg))) {
      reading.variables.set(word, null);
    }
  }
}

/**
 * Claude Code's hooks read `$HOME` and a variable that the call sets to a
 * known value. A word that is only an unquoted variable that the call does
 * not set reads like a command substitution; any other variable that is
 * not known, such as `"$x"`, `$x/y`, a `for` loop's name, or one in a
 * `[[ ... ]]` test, a redirection's target, or an assignment's value, makes
 * the call unreadable. A tool limit judges the words as written.
 */
function checkVariables(command: SimpleCommand, reading: CommandReading): void {
  const test = command.tokens[0]?.text === "[[";
  for (const token of command.tokens) {
    for (const use of token.variables) {
      checkVariable(use, !test && !use.quoted && token.text === `$${use.name}`, reading);
    }
  }
}

function checkVariable(use: VariableUse, lone: boolean, reading: CommandReading): void {
  const value = reading.variables.get(use.name);
  if (value === null || (value === undefined && use.name !== KNOWN_ENVIRONMENT && !lone)) {
    throw new Error(UNREADABLE);
  }

  if (value === undefined && use.name !== KNOWN_ENVIRONMENT) {
    reading.loneUnknown = true;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Heads and forms
// ──────────────────────────────────────────────────────────────────────────

// The number of words that one option cluster of a wrapper takes, such as
// 2 for `sudo -iu root`, or undefined when it holds an option that stops.
function clusterLength(spec: WrapperSpec, word: string): number | undefined {
  for (let at = 1; at < word.length; at++) {
    const option = `-${word.charAt(at)}`;
    if (spec.stops.has(option)) {
      return undefined;
    }

    if (spec.valued.has(option)) {
      return at === word.length - 1 ? 2 : 1;
    }
  }

  return 1;
}

/**
 * The number of words that one word after a wrapper's name takes: 1 or 2
 * for an option, 1 for a word with a `=`, which `env` reads as an
 * assignment, 0 when the command starts there, and undefined when the
 * wrapper runs no command.
 */
function wrapperWordLength(spec: WrapperSpec, word: string): number | undefined {
  if (word === "-" || !word.startsWith("-")) {
    const takes = word === "-" ? spec.loneDash : spec.assignments && word.includes("=");
    return takes ? 1 : 0;
  }

  if (spec.optionsStop || spec.stops.has(word)) {
    return undefined;
  }

  if (spec.valued.has(word)) {
    return 2;
  }

  return SHORT_CLUSTER_RE.test(word) ? clusterLength(spec, word) : 1;
}

// The index of the word `count` words after `at`, past the redirections
// between them, or the token count when there are fewer words.
function skipWords(tokens: readonly ShellToken[], at: number, count: number): number {
  let index = at;
  for (let left = count; left > 0 && index < tokens.length; left--) {
    do {
      index++;
    } while (tokens[index]?.redirect === true);
  }

  return index;
}

/**
 * The index of the token where the command that `spec`'s wrapper at `head`
 * runs starts, or the token count when it runs no command of its words. A
 * redirection may stand between any two words of the wrapper.
 */
function wrappedHead(spec: WrapperSpec, tokens: readonly ShellToken[], head: number): number {
  let at = skipWords(tokens, head, 1);
  for (let token = tokens[at]; token !== undefined; token = tokens[at]) {
    const word = withoutQuotes(token.text);
    if (word === "--") {
      return skipWords(tokens, at, 1 + spec.operands);
    }

    const length = wrapperWordLength(spec, word);
    if (length === undefined) {
      return tokens.length;
    }

    if (length === 0) {
      break;
    }

    at = skipWords(tokens, at, length);
  }

  return skipWords(tokens, at, spec.operands);
}

/** The script word of a shell call's `args`: its first operand when an option word holds `-c`. */
function scriptWord(args: readonly string[]): string | undefined {
  let at = 0;
  let script = false;
  for (;;) {
    const word = withoutQuotes(args[at] ?? "");
    if (!/^[-+]./.test(word)) {
      break;
    }

    at++;
    if (word === "--") {
      break;
    }

    // A short option word, such as `-lc` or `-eo pipefail`, whose `o` and
    // `O` each take the next word as a value.
    if (SHORT_OPTIONS_RE.test(word.replace(/^\+/, "-"))) {
      script ||= word.startsWith("-") && word.includes("c");
      at += word.replaceAll(/[^oO]/g, "").length;
    } else if (VALUE_LONG_OPTIONS.has(word)) {
      at++;
    }
  }

  return script ? args[at] : undefined;
}

// Claude Code runs a hook whatever its `if` for `eval` and a shell `-c` whose
// code holds an expansion that cannot be read.
function codeUnreadable(name: string, args: readonly string[], reading: CommandReading): boolean {
  if (name === "eval") {
    return args.some((word) => readWord(word, reading) === undefined);
  }

  const script = scriptWord(args);
  return script !== undefined && readWord(script, reading) === undefined;
}

/** One command's tokens, joined once, and the offset of each token in the text. */
interface JoinedCommand {
  readonly tokens: readonly ShellToken[];
  readonly text: string;
  readonly offsets: readonly number[];
}

function joinCommand(tokens: readonly ShellToken[]): JoinedCommand {
  const offsets: number[] = [];
  let at = 0;
  for (const token of tokens) {
    offsets.push(at);
    at += token.text.length + 1;
  }

  return { tokens, text: tokens.map((token) => token.text).join(" "), offsets };
}

/** The text of `command` from its token `at` on. */
function restOf(command: JoinedCommand, at: number): string {
  const offset = command.offsets[at];
  return offset === undefined ? "" : command.text.slice(offset);
}

function wordsFrom(command: JoinedCommand, at: number): string[] {
  return command.tokens
    .slice(at)
    .filter((token) => !token.redirect)
    .map((token) => token.text);
}

/**
 * The command name `word` at `head` as the shell reads it. For a hook's
 * `if`, a name or code that cannot be read throws, so the hook runs; a tool
 * limit gets undefined and judges the command as written only.
 */
function readCommandName(
  command: JoinedCommand,
  head: number,
  word: string,
  reading: CommandReading,
): string | undefined {
  const name = readWord(word, reading);
  const bare = commandName(name ?? "");
  const code = bare === "eval" || SCRIPT_SHELLS.has(bare);
  if (
    !reading.limit &&
    (name === undefined || (code && codeUnreadable(bare, wordsFrom(command, head + 1), reading)))
  ) {
    throw new Error(UNREADABLE);
  }

  return name;
}

// A tool limit keeps the script of a shell `-c` call that can be read.
function noteScript(
  command: JoinedCommand,
  head: number,
  bare: string,
  reading: CommandReading,
): void {
  const script =
    reading.limit && SCRIPT_SHELLS.has(bare) ? scriptWord(wordsFrom(command, head + 1)) : undefined;
  const text = script === undefined ? undefined : readWord(script, reading);
  if (text !== undefined) {
    reading.scripts.push(text);
  }
}

/**
 * The token after the head at `head`, with the forms of the command by its
 * read name pushed on `forms`; the token count when the head runs no other
 * command.
 */
function nextHead(
  command: JoinedCommand,
  head: number,
  reading: CommandReading,
  forms: string[],
): number {
  const token = command.tokens[head];
  if (token === undefined || token.redirect || ASSIGNMENT_RE.test(token.text)) {
    return head + 1;
  }

  const end = command.tokens.length;
  const name = readCommandName(command, head, token.text, reading);
  if (name === undefined) {
    return end;
  }

  const rest = restOf(command, head + 1);
  const bare = commandName(name);
  forms.push(rest === "" ? name : `${name} ${rest}`);
  if (reading.limit && bare.length > 0) {
    forms.push(rest === "" ? bare : `${bare} ${rest}`);
  }

  noteScript(command, head, bare, reading);
  const spec = WRAPPERS.get(bare);
  return spec === undefined ? end : wrappedHead(spec, command.tokens, head);
}

/**
 * The forms of one command that a rule is judged against: the command as
 * written, then the rest after each head, each also by its command's read
 * name and, for a tool limit, by that name without its path.
 */
function commandForms(command: SimpleCommand, reading: CommandReading): string[] {
  if (!reading.limit) {
    checkVariables(command, reading);
  }

  noteVariables(command, reading);
  const joined = joinCommand(command.tokens);
  const forms: string[] = [];
  let heads = 0;
  for (let head = 0; head < joined.tokens.length; head = nextHead(joined, head, reading, forms)) {
    heads++;
    if (heads > MAX_HEADS) {
      throw new Error("too many heads in one command");
    }

    forms.push(restOf(joined, head));
  }

  return forms;
}

// Claude Code's hooks cannot read a call with any feature but a command
// substitution, such as a heredoc that expands, a `{ }` group, or `case`.
function hiddenFeature(features: ReadonlySet<ShellFeature>): boolean {
  return [...features].some((feature) => feature !== READABLE_FEATURE);
}

/** The deduplicated forms of the commands of `text`, read for `reading`. */
function readCommands(text: ShellText, reading: CommandReading): string[] {
  if (!reading.limit && hiddenFeature(text.features)) {
    throw new Error(UNREADABLE);
  }

  return [...new Set(text.commands.flatMap((command) => commandForms(command, reading)))];
}

// The forms of each script in `scripts` that runs a removal, with the
// scripts that it runs in turn.
function removalScriptForms(scripts: readonly string[], fill: FillBudget, depth: number): string[] {
  if (depth >= MAX_SCRIPT_DEPTH && scripts.length > 0) {
    throw new Error("max recursion depth exceeded");
  }

  return [...new Set(scripts)].flatMap((script) => {
    const reading = freshReading(true, fill);
    const forms = readCommands(lexShell(script), reading);
    forms.push(...removalScriptForms(reading.scripts, fill, depth + 1));
    return forms.some((form) => REMOVAL_FORM_RE.test(form)) ? forms : [];
  });
}

/**
 * The forms of the commands of `command`, for a tool limit with `limit`.
 * Text that cannot be read gives `{ ok: false }`.
 */
export function parseBashSubcommands(command: string, limit = false): ParseResult {
  try {
    const text = lexShell(command);
    const reading = freshReading(limit);
    const subcommands = readCommands(text, reading);
    return {
      ok: true,
      subcommands,
      hasInterpolation: text.features.has(READABLE_FEATURE) || reading.loneUnknown,
    };
  } catch (err) {
    return { ok: false, reason: errorMessage(err) };
  }
}

/**
 * D-RG5-04: for a tool limit, the forms of the commands of each `sh`,
 * `bash`, `zsh`, `dash`, or `ksh` `-c` script of `command` that runs `rm`
 * or `rmdir`, nested scripts included. Claude Code refuses a call whose
 * script holds a command that a rule matches only then.
 */
export function parseShellScripts(command: string): ParseResult {
  try {
    const reading = freshReading(true);
    readCommands(lexShell(command), reading);
    const subcommands = [...new Set(removalScriptForms(reading.scripts, reading.fill, 0))];
    return { ok: true, subcommands, hasInterpolation: false };
  } catch (err) {
    return { ok: false, reason: errorMessage(err) };
  }
}

/**
 * Whether a hook's `if` fires on one form: when the rule matches it, or when
 * the call holds a command substitution or a lone variable that is not
 * known and the rule is more specific than a command name, as in Claude
 * Code (D-61-04).
 */
export function bashSubcommandFires(
  glob: CompiledBashGlob,
  subcommand: string,
  hasInterpolation: boolean,
): boolean {
  return glob.test(subcommand) || (hasInterpolation && !glob.isCommandNameOnly);
}
