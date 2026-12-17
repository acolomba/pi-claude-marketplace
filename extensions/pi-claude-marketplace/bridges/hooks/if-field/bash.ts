// bridges/hooks/if-field/bash.ts
//
// MATCH-03 hand-authored Bash subcommand parser for upstream Claude Code's
// permission-rule contract (`code.claude.com/docs/en/permissions` § "Bash" /
// § "Process wrappers" / § "Compound commands"), with the forms that
// sandboxed runs of Claude Code 2.1.348 showed (D-RG5-04).
//
// Split / head / recurse rules:
//   - Compound separators (longest first to honor precedence): `&&`,
//     `||`, `|&`, `|`, `&`, `;`, newline, and an unquoted `(` or `)`, so a
//     subshell, a `case` arm, and a function body are judged as their own
//     commands. `$(...)`, `<(...)`, and `>(...)` stay whole inside their
//     piece. Single + double quotes prevent splitting; backticks do NOT
//     prevent splitting (recursed).
//   - Each piece is judged as written, with its unquoted blanks read as one
//     space, and again after each head that runs the rest of the words:
//     a reserved word (`!`, `{`, `if`, `then`, `elif`, `else`, `do`,
//     `while`, `until`), a `NAME=value` assignment, or a process wrapper
//     with its own options (`timeout`, `time`, `nice`, `nohup`, `stdbuf`,
//     bare `xargs`, `env`, `sudo`, `command`, `exec`), by its name or its
//     path. `xargs -n1 grep pattern` stays `xargs` (NOT `grep`), and
//     `command -v rm` runs nothing.
//   - A command name is also judged as the shell reads it: without its
//     quotes and backslashes, so `r''m`, `"rm"`, and `\rm` are `rm`, and
//     with a variable that an earlier `NAME=value` command of the call sets,
//     so `R=rm; $R a` is `rm a`. A name that holds any other expansion, such
//     as `$R` with no such command, `$(...)`, or `$'rm'`, cannot be read:
//     a hook's `if` runs the hook, and a tool limit leaves the command.
//     A hook's `if` also runs the hook for `eval` and a shell `-c` whose
//     code holds such an expansion.
//   - A tool limit also judges a command by its name without its path, so
//     `/bin/rm a` is `rm a` there; a hook's `if` does not.
//   - A tool limit also judges the commands of the script of a `sh`, `bash`,
//     `zsh`, `dash`, or `ksh` `-c` call when the script runs `rm` or
//     `rmdir` (`parseShellScripts`). A hook's `if` does not.
//   - Recursive subcommand extraction: `$(...)` and backtick `` `...` ``
//     bodies are recursively parsed and each inner subcommand is checked
//     independently. Process substitution `<(...)` / `>(...)` is NOT
//     recursed (treated as literal text in the surrounding subcommand).
//   - `find -exec` is opaque: `find -exec rm {} \;` matches as `find`,
//     NOT as `rm` -- the `-exec` argument is not recursively parsed.
//     Same for `find -delete`.
//   - Specificity-override: patterns more specific than `<command> *`
//     (e.g. `Bash(git push *)`) fire on `$()`/backticks/`$VAR`
//     interpolation in the command, even when no subcommand matches
//     directly (matches upstream's "patterns more specific than the
//     command name run the hook anyway on interpolation").
//   - `eval` with code that can be read stays as written, as in Claude
//     Code, so `eval rm a` is not `rm a`.
//
// Fail-open: returning `{ ok: false, reason }` is the dispatch signal to
// fire the hook regardless (upstream's "best-effort, not a security
// boundary" contract per MATCH-03 §3). `parseBashSubcommands` catches
// every internal error and surfaces it through the discriminated
// `ParseResult`; consumers read `!ok` as fire-the-hook.
//
// Stack-overflow guard: nested `$()` / backtick recursion is capped at
// `MAX_RECURSION_DEPTH = 8`. Pathological input (deeply nested command
// substitution) returns `{ ok: false, reason }` and falls open per
// D-61-04.
//
// IL-2 / channel discipline: no `ctx.ui.notify`, no `process.stdout` /
// `process.stderr` writes. The fall-open warning seam lives in the
// dispatch consult, which calls `hookDebugLog` once per fall-open event.

import { errorMessage } from "../../../shared/errors.ts";

import type { CompiledBashGlob } from "./glob.ts";

// ──────────────────────────────────────────────────────────────────────────
// ParseResult discriminated union
// ──────────────────────────────────────────────────────────────────────────

/**
 * Discriminated result of `parseBashSubcommands`. The `ok: false` arm is
 * the fail-open trigger -- the dispatch consult reads `!ok` as "fire the
 * hook regardless" per D-61-04. `hasInterpolation` is true iff the
 * original command contains `$(...)`, backticks, `$IDENT`, or `${VAR}`;
 * the specificity-override branch of `bashSubcommandFires` reads this
 * flag.
 */
export type ParseResult =
  | {
      readonly ok: true;
      readonly subcommands: ReadonlyArray<string>;
      readonly hasInterpolation: boolean;
    }
  | { readonly ok: false; readonly reason: string };

// ──────────────────────────────────────────────────────────────────────────
// Command heads (D-61-04, D-RG5-04)
// ──────────────────────────────────────────────────────────────────────────

/** Reserved words and group openers that the rest of their words follow. */
const RESERVED_HEADS: ReadonlySet<string> = new Set<string>([
  "!",
  "{",
  "if",
  "then",
  "elif",
  "else",
  "do",
  "while",
  "until",
]);

const ASSIGNMENT_RE = /^[A-Za-z_]\w*=/;

/**
 * How a process wrapper reads its words before the command it runs:
 * `valued` options take the next word, `stops` options make it run no
 * command of its words (`optionsStop` makes every option do so),
 * `operands` words follow the options (`timeout`'s duration), and
 * `assignments` lets `NAME=value` words follow them (`env`).
 */
interface WrapperSpec {
  readonly valued: ReadonlySet<string>;
  readonly stops: ReadonlySet<string>;
  readonly optionsStop: boolean;
  readonly operands: number;
  readonly assignments: boolean;
}

function wrapper(
  valued: readonly string[] = [],
  stops: readonly string[] = [],
  shape: Partial<Pick<WrapperSpec, "optionsStop" | "operands" | "assignments">> = {},
): WrapperSpec {
  return {
    valued: new Set(valued),
    stops: new Set(stops),
    optionsStop: shape.optionsStop ?? false,
    operands: shape.operands ?? 0,
    assignments: shape.assignments ?? false,
  };
}

/**
 * The process wrappers whose command is judged too, by their name. Claude
 * Code 2.1.348 refused `rm a` under `Bash(rm *)` behind each of them, with
 * and without their options, and a rule on the wrapper itself still
 * matched the whole command.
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
    wrapper(["-u", "--unset", "-C", "--chdir"], ["-S", "--split-string"], { assignments: true }),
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
]);

/**
 * D-RG5-04: the shells whose `-c` script a tool limit reads, and the
 * removals that make it read one. Claude Code 2.1.348 refused `sh -c 'rm a'`
 * under `Bash(rm *)` and `sh -c 'rmdir a; ls a'` under `Bash(ls *)`, and ran
 * `sh -c 'ls a'` under `Bash(ls *)` and `fish -c 'rm a'` under `Bash(rm *)`.
 */
const SCRIPT_SHELLS: ReadonlySet<string> = new Set(["sh", "bash", "zsh", "dash", "ksh"]);
const REMOVAL_FORM_RE = /^rm(?:dir)?(?: |$)/;

const SHORT_OPTIONS_RE = /^-[A-Za-z]+$/;

const VARIABLE_RE = /^\$(?:\{[A-Za-z_]\w*\}|[A-Za-z_]\w*)/;

/**
 * What the forms of one call read and collect across its commands: whether
 * a tool limit reads them, the values of the variables that its `NAME=value`
 * commands set so far, and the shell `-c` scripts that it runs.
 */
interface CommandReading {
  readonly limit: boolean;
  readonly variables: Map<string, string>;
  readonly scripts: string[];
}

// ──────────────────────────────────────────────────────────────────────────
// Interpolation regex
// ──────────────────────────────────────────────────────────────────────────

/**
 * Matches any of: `$IDENT` (alpha-or-underscore start; excludes positional
 * params `$1`-`$9` which are not user-controlled interpolation),
 * `${...}`, `$(`, or a backtick. The first match on the raw command sets
 * `hasInterpolation = true` for the specificity-override rule.
 *
 * Quote-naïve by design (WR-03): a `$VAR` or backtick literal inside
 * single quotes (`echo 'literal $HOME'`, `awk '/foo/ { print $1 }'`)
 * still trips the flag. The trade-off is acceptable because the
 * specificity-override path is fail-OPEN -- a spurious flag yields an
 * extra fire, never a missed one (matches upstream's "best-effort, not
 * a security boundary" contract per MATCH-03 §3). Quote-tracking the
 * regex would add real complexity for marginal gain on a fail-OPEN
 * surface.
 */
const INTERPOLATION_RE = /\$[A-Za-z_]\w*|\$\{[^}]+\}|\$\(|`/;

const MAX_RECURSION_DEPTH = 8;

// ──────────────────────────────────────────────────────────────────────────
// Compound-separator splitter (quote-aware)
// ──────────────────────────────────────────────────────────────────────────

interface SeparatorMatch {
  readonly start: number;
  readonly end: number;
}

/**
 * Detect a compound separator starting at position `i` in `command`.
 * Returns the {start, end} bounds of the matched separator or null when
 * no separator starts at `i`. Longest-token-first precedence: `&&`/`||`/
 * `|&` are checked before single-char `|`/`&`/`;`/newline.
 */
function separatorAt(command: string, i: number): SeparatorMatch | null {
  const two = command.slice(i, i + 2);
  if (two === "&&" || two === "||" || two === "|&") {
    return { start: i, end: i + 2 };
  }

  const one = command[i];
  if (one === "|" || one === "&" || one === ";" || one === "\n" || one === "(" || one === ")") {
    return { start: i, end: i + 1 };
  }

  return null;
}

/**
 * The index past a `$(...)`, `<(...)`, or `>(...)` group that starts at
 * `i`, so the splitter keeps it whole, or past its opener when it does not
 * close, so the opener stays literal text; `i` when none starts there.
 */
function substitutionEnd(command: string, i: number): number {
  const opener = command[i];
  if ((opener !== "$" && opener !== "<" && opener !== ">") || command[i + 1] !== "(") {
    return i;
  }

  const group = readBalancedParens(command, i + 2);
  return group === null ? i + 2 : group.end + 1;
}

/**
 * Mutable quote-state cursor used by both the compound-separator splitter
 * and the balanced-paren scanner. Tracks single- and double-quote regions
 * so the scanners can skip metacharacters that appear inside quotes.
 *
 * Backticks are deliberately NOT tracked here -- they are command
 * substitution delimiters that the caller recurses into separately.
 */
interface QuoteCursor {
  inSingle: boolean;
  inDouble: boolean;
}

/**
 * Advance `qc` by one character. Returns `true` when the character was
 * consumed as part of quote-state bookkeeping (entry or exit of a
 * quoted region, or any char inside a quoted region); returns `false`
 * when the character is outside quotes and the caller may inspect it
 * for its own metacharacter handling.
 */
function consumeQuoteChar(qc: QuoteCursor, c: string | undefined): boolean {
  if (qc.inSingle) {
    if (c === "'") {
      qc.inSingle = false;
    }

    return true;
  }

  if (qc.inDouble) {
    if (c === '"') {
      qc.inDouble = false;
    }

    return true;
  }

  if (c === "'") {
    qc.inSingle = true;
    return true;
  }

  if (c === '"') {
    qc.inDouble = true;
    return true;
  }

  return false;
}

/**
 * Quote-aware splitter on compound separators. Walks the input once
 * tracking single-quote and double-quote state; emits a piece every time
 * a compound separator is encountered outside any quoted region.
 * Backticks do NOT inhibit splitting (they are recursed as command
 * substitution by the caller).
 *
 * Backslash-escape awareness (WR-04): outside single quotes a
 * backslash escapes the next character, so `find . -exec rm {} \;`
 * and `echo foo \&\& bar` do NOT split on the escaped `;` / `&&`.
 * Inside single quotes the backslash is literal per Bash semantics.
 */
function splitOnCompoundSeparators(command: string): string[] {
  const pieces: string[] = [];
  const qc: QuoteCursor = { inSingle: false, inDouble: false };
  let pieceStart = 0;
  let i = 0;
  while (i < command.length) {
    // Backslash escape outside single quotes consumes the next char so
    // an escaped separator (`\;`, `\&&`) does not split the command.
    if (!qc.inSingle && command[i] === "\\" && i + 1 < command.length) {
      i += 2;
      continue;
    }

    if (consumeQuoteChar(qc, command[i])) {
      i++;
      continue;
    }

    const groupEnd = substitutionEnd(command, i);
    if (groupEnd > i) {
      i = groupEnd;
      continue;
    }

    const sep = separatorAt(command, i);
    if (sep !== null) {
      pieces.push(command.slice(pieceStart, sep.start).trim());
      pieceStart = sep.end;
      i = sep.end;
      continue;
    }

    i++;
  }

  pieces.push(command.slice(pieceStart).trim());
  return pieces.filter((p) => p.length > 0);
}

// ──────────────────────────────────────────────────────────────────────────
// $(...) / backtick recursion
// ──────────────────────────────────────────────────────────────────────────

/**
 * Split `inner` into pieces, push each piece into `out`, and recurse
 * one level deeper to handle nested `$(...)` / backtick bodies.
 */
function emitInner(inner: string, out: string[], depth: number): void {
  const innerPieces = splitOnCompoundSeparators(inner);
  for (const p of innerPieces) {
    out.push(p);
    // fallow-ignore-next-line code-duplication -- reviewed: Bash and PowerShell parse command substitution differently, so each scanner keeps its own recursion and the two can drift apart
    pushRecursed(p, out, depth + 1);
  }
}

/**
 * Scan `text` for `$(...)` and backtick `` `...` `` command-substitution
 * bodies, parse each body recursively, and push every discovered
 * subcommand (including the bodies themselves and their nested splits)
 * into `out`. Depth-capped at `MAX_RECURSION_DEPTH` to bound pathological
 * input.
 *
 * `<(...)` and `>(...)` (process substitution) are NOT recursed -- their
 * bodies are treated as literal text in the surrounding subcommand per
 * D-61-04.
 */
function pushRecursed(text: string, out: string[], depth: number): void {
  if (depth >= MAX_RECURSION_DEPTH) {
    throw new Error("max recursion depth exceeded");
  }

  let i = 0;
  while (i < text.length) {
    // $(...): require the dollar so we don't pick up bare "(".
    // Also exclude process substitution <( and >( -- not recursed.
    if (text[i] === "$" && text[i + 1] === "(") {
      const body = readBalancedParens(text, i + 2);
      if (body === null) {
        i++;
        continue;
      }

      emitInner(text.slice(i + 2, body.end), out, depth);
      i = body.end + 1; // skip the closing ')'
      continue;
    }

    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end < 0) {
        i++;
        continue;
      }

      emitInner(text.slice(i + 1, end), out, depth);
      i = end + 1;
      continue;
    }

    i++;
  }
}

/**
 * Read a balanced parenthesis group starting at `start` (one past the
 * opening paren). Returns the position of the matching close paren on
 * success, null on unmatched. Honors quote state internally so `$('a)b')`
 * does not close prematurely.
 */
function readBalancedParens(text: string, start: number): { readonly end: number } | null {
  let depth = 1;
  const qc: QuoteCursor = { inSingle: false, inDouble: false };
  let i = start;
  while (i < text.length) {
    const c = text[i];
    if (consumeQuoteChar(qc, c)) {
      i++;
      continue;
    }

    if (c === "(") {
      depth++;
    } else if (c === ")") {
      depth--;
      if (depth === 0) {
        return { end: i };
      }
    }

    i++;
  }

  return null;
}

// ──────────────────────────────────────────────────────────────────────────
// Command heads
// ──────────────────────────────────────────────────────────────────────────

function isBlank(c: string | undefined): boolean {
  return c === " " || c === "\t";
}

// The index after the character of a word at `i`, with `qc` moved past it.
// Outside single quotes, a backslash takes the next character with it.
function wordCharEnd(text: string, i: number, qc: QuoteCursor): number {
  if (!qc.inSingle && text[i] === "\\") {
    return i + 2;
  }

  consumeQuoteChar(qc, text[i]);
  return i + 1;
}

/**
 * The words of `text`, split at unquoted spaces and tabs. A word keeps its
 * quotes and backslashes as written.
 */
function shellWords(text: string): string[] {
  const words: string[] = [];
  const qc: QuoteCursor = { inSingle: false, inDouble: false };
  let i = 0;
  while (i < text.length) {
    if (isBlank(text[i])) {
      i++;
      continue;
    }

    const start = i;
    while (i < text.length && (qc.inSingle || qc.inDouble || !isBlank(text[i]))) {
      i = wordCharEnd(text, i, qc);
    }

    words.push(text.slice(start, i));
  }

  return words;
}

/** A command word without its path, such as `rm` for `/bin/rm`. */
function commandName(word: string): string {
  return word.slice(word.lastIndexOf("/") + 1);
}

/**
 * The number of words that one word after a wrapper's name takes: 1 or 2
 * for an option, 1 for an assignment that `env` reads, 0 when the command
 * starts there, and undefined when the wrapper runs no command.
 */
function wrapperWordLength(spec: WrapperSpec, word: string): number | undefined {
  if (word.length > 1 && word.startsWith("-")) {
    if (spec.optionsStop || spec.stops.has(word)) {
      return undefined;
    }

    return spec.valued.has(word) ? 2 : 1;
  }

  return spec.assignments && ASSIGNMENT_RE.test(word) ? 1 : 0;
}

/**
 * The number of words that `spec`'s wrapper reads before the command it
 * runs, or 0 when it runs no command of its words.
 */
function wrapperLength(spec: WrapperSpec, words: readonly string[]): number {
  let at = 1;
  let word = words[at];
  while (word !== undefined) {
    if (word === "--") {
      return at + 1 + spec.operands;
    }

    const length = wrapperWordLength(spec, word);
    if (length === undefined) {
      return 0;
    }

    if (length === 0) {
      break;
    }

    at += length;
    word = words[at];
  }

  return at + spec.operands;
}

/** The text and the end of one step of `readWord`, and its double-quote state. */
interface WordStep {
  readonly text: string;
  readonly end: number;
  readonly inDouble: boolean;
}

// The value of the expansion at `i`: a variable that `variables` holds, or a
// `$` that ends the word. Any other expansion has no value that can be read.
function expansionStep(
  word: string,
  i: number,
  inDouble: boolean,
  variables: ReadonlyMap<string, string>,
): WordStep | undefined {
  const variable = VARIABLE_RE.exec(word.slice(i));
  if (variable === null) {
    return i + 1 === word.length ? { text: "$", end: i + 1, inDouble } : undefined;
  }

  const value = variables.get(variable[0].slice(1).replaceAll(/[{}]/g, ""));
  return value === undefined ? undefined : { text: value, end: i + variable[0].length, inDouble };
}

// One character or quoted part of `readWord`. Claude Code drops each
// backslash of a command name, so `\\rm` is `rm` as well as `\rm`.
function wordStep(
  word: string,
  i: number,
  inDouble: boolean,
  variables: ReadonlyMap<string, string>,
): WordStep | undefined {
  const c = word.charAt(i);
  if (c === "\\") {
    const next = word.charAt(i + 1);
    return { text: next === "\\" ? "" : next, end: i + 2, inDouble };
  }

  if (c === '"') {
    return { text: "", end: i + 1, inDouble: !inDouble };
  }

  if (c === "'" && !inDouble) {
    const close = word.indexOf("'", i + 1);
    const end = close < 0 ? word.length : close;
    return { text: word.slice(i + 1, end), end: end + 1, inDouble };
  }

  if (c === "$") {
    return expansionStep(word, i, inDouble, variables);
  }

  return c === "`" ? undefined : { text: c, end: i + 1, inDouble };
}

/**
 * `word` as the shell reads it, without its quotes and backslashes and with
 * the variables of `variables` filled in, or undefined when it holds an
 * expansion whose value is not known here.
 */
function readWord(word: string, variables: ReadonlyMap<string, string>): string | undefined {
  let text = "";
  let at = 0;
  let inDouble = false;
  while (at < word.length) {
    const step = wordStep(word, at, inDouble, variables);
    if (step === undefined) {
      return undefined;
    }

    text += step.text;
    at = step.end;
    inDouble = step.inDouble;
  }

  return text;
}

// A command of only `NAME=value` words sets its variables for the commands
// after it, so `R=rm; $R a` runs `rm a`.
function noteAssignments(words: readonly string[], variables: Map<string, string>): void {
  if (words.length === 0 || !words.every((word) => ASSIGNMENT_RE.test(word))) {
    return;
  }

  for (const word of words) {
    const split = word.indexOf("=");
    const value = readWord(word.slice(split + 1), variables);
    if (value === undefined) {
      variables.delete(word.slice(0, split));
    } else {
      variables.set(word.slice(0, split), value);
    }
  }
}

/** The script word of a shell call's `args`, after its `-c` option word. */
function scriptWord(args: readonly string[]): string | undefined {
  let at = 0;
  let word = args[at];
  while (word !== undefined && /^[-+]./.test(word) && word !== "--") {
    // A short option word that holds `c`, such as `-c`, `-lc`, or `-xc`.
    if (SHORT_OPTIONS_RE.test(word) && word.includes("c")) {
      return args[at + 1];
    }

    at += word === "-o" || word === "+o" ? 2 : 1;
    word = args[at];
  }

  return undefined;
}

// Claude Code runs a hook whatever its `if` for `eval` and a shell `-c` whose
// code holds an expansion that cannot be read.
function codeUnreadable(
  name: string,
  args: readonly string[],
  variables: ReadonlyMap<string, string>,
): boolean {
  if (name === "eval") {
    return args.some((word) => readWord(word, variables) === undefined);
  }

  const script = SCRIPT_SHELLS.has(name) ? scriptWord(args) : undefined;
  return script !== undefined && readWord(script, variables) === undefined;
}

/**
 * The command name of `words` as the shell reads it. For a hook's `if`, a
 * name or code that cannot be read throws, so the hook runs; a tool limit
 * gets undefined and judges the command as written only.
 */
function readCommandName(
  head: string,
  args: readonly string[],
  reading: CommandReading,
): string | undefined {
  const name = readWord(head, reading.variables);
  if (
    !reading.limit &&
    (name === undefined || codeUnreadable(commandName(name), args, reading.variables))
  ) {
    throw new Error("a command cannot be read");
  }

  return name;
}

// A tool limit keeps the script of a shell `-c` call that can be read.
function noteScript(name: string, args: readonly string[], reading: CommandReading): void {
  const script = reading.limit && SCRIPT_SHELLS.has(name) ? scriptWord(args) : undefined;
  const text = script === undefined ? undefined : readWord(script, reading.variables);
  if (text !== undefined) {
    reading.scripts.push(text);
  }
}

/**
 * The words that `words`, which start with `head`, run after their head,
 * with the forms of `words` by their command's read name pushed on `forms`;
 * none when the head runs no other command.
 */
function commandRest(
  head: string,
  words: readonly string[],
  reading: CommandReading,
  forms: string[],
): readonly string[] {
  const args = words.slice(1);
  if (RESERVED_HEADS.has(head) || ASSIGNMENT_RE.test(head)) {
    return args;
  }

  const name = readCommandName(head, args, reading);
  if (name === undefined) {
    return [];
  }

  const bare = commandName(name);
  forms.push([name, ...args].join(" "));
  if (reading.limit && bare.length > 0) {
    forms.push([bare, ...args].join(" "));
  }

  noteScript(bare, args, reading);
  const spec = WRAPPERS.get(bare);
  const skip = spec === undefined ? 0 : wrapperLength(spec, words);
  return skip === 0 ? [] : words.slice(skip);
}

/**
 * The forms of one piece that a rule is judged against: the piece as
 * written, then the rest after each head that runs it, each also by its
 * command's read name and, for a tool limit, by that name without its path.
 */
function commandForms(piece: string, reading: CommandReading): string[] {
  const forms: string[] = [];
  let words: readonly string[] = shellWords(piece);
  noteAssignments(words, reading.variables);
  let head = words[0];
  while (head !== undefined) {
    forms.push(words.join(" "));
    words = commandRest(head, words, reading, forms);
    head = words[0];
  }

  return forms;
}

/** The deduplicated forms of the commands of `command`, read for `reading`. */
function readCommands(command: string, reading: CommandReading): string[] {
  const pieces = splitOnCompoundSeparators(command);
  const recursed: string[] = [];
  for (const piece of pieces) {
    recursed.push(piece);
    pushRecursed(piece, recursed, 0);
  }

  return [...new Set(recursed.flatMap((piece) => commandForms(piece, reading)))];
}

function freshReading(limit: boolean): CommandReading {
  return { limit, variables: new Map(), scripts: [] };
}

// The forms of each script in `scripts` that runs a removal, with the
// scripts that it runs in turn.
function removalScriptForms(scripts: readonly string[], depth: number): string[] {
  if (depth >= MAX_RECURSION_DEPTH && scripts.length > 0) {
    throw new Error("max recursion depth exceeded");
  }

  return scripts.flatMap((script) => {
    const reading = freshReading(true);
    const forms = readCommands(script, reading);
    forms.push(...removalScriptForms(reading.scripts, depth + 1));
    return forms.some((form) => REMOVAL_FORM_RE.test(form)) ? forms : [];
  });
}

// ──────────────────────────────────────────────────────────────────────────
// Public entry: parseBashSubcommands
// ──────────────────────────────────────────────────────────────────────────

/**
 * Pure-and-total per the discriminated `ParseResult` contract: any
 * thrown internal error is caught and surfaced as `{ ok: false, reason }`.
 * The dispatch consult fails open on `!ok` (D-61-04).
 *
 * Algorithm:
 *   1. Compute `hasInterpolation` on the raw command.
 *   2. Quote-aware split on compound separators.
 *   3. For each piece, push the piece itself, then recurse into `$(...)`
 *      and backtick bodies (depth-capped at `MAX_RECURSION_DEPTH`).
 *   4. Expand every accumulated subcommand into its forms: as written,
 *      after each head, by the command's read name, and, with `limit`, by
 *      that name without its path. Without `limit`, a command that cannot
 *      be read gives `{ ok: false }`, so the hook runs.
 *   5. Return the deduplicated subcommand list + the interpolation flag.
 */
export function parseBashSubcommands(command: string, limit = false): ParseResult {
  try {
    const hasInterpolation = INTERPOLATION_RE.test(command);
    return { ok: true, subcommands: readCommands(command, freshReading(limit)), hasInterpolation };
  } catch (err) {
    return { ok: false, reason: errorMessage(err) };
  }
}

/**
 * D-RG5-04: for a tool limit, the forms of the commands of each `sh`,
 * `bash`, `zsh`, `dash`, or `ksh` `-c` script of `command` that runs `rm`
 * or `rmdir`, nested scripts included, as `parseBashSubcommands` reads them
 * with `limit`. Claude Code refuses a call whose script holds a command that
 * a rule matches only then. A script nested past `MAX_RECURSION_DEPTH`
 * gives `{ ok: false }`.
 */
export function parseShellScripts(command: string): ParseResult {
  try {
    const reading = freshReading(true);
    readCommands(command, reading);
    const subcommands = [...new Set(removalScriptForms(reading.scripts, 0))];
    return {
      ok: true,
      subcommands,
      hasInterpolation: subcommands.some((form) => INTERPOLATION_RE.test(form)),
    };
  } catch (err) {
    return { ok: false, reason: errorMessage(err) };
  }
}

// ──────────────────────────────────────────────────────────────────────────
// bashSubcommandFires (specificity-override)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Single-subcommand match with the D-61-04 specificity-override rule.
 *
 *   1. Direct match via `glob.test(subcommand)` -> fire.
 *   2. Specificity-override: if `hasInterpolation` is true AND the
 *      pattern is NOT command-name-only (e.g. `Bash(git push *)` vs.
 *      `Bash(git *)`), fire regardless. Upstream: "patterns more
 *      specific than the command name run the hook anyway on `$()` /
 *      backticks / `$VAR`" -- fail-open on uncertain context.
 *
 * Returns false when neither branch applies.
 */
export function bashSubcommandFires(
  glob: CompiledBashGlob,
  subcommand: string,
  hasInterpolation: boolean,
): boolean {
  if (glob.test(subcommand)) {
    return true;
  }

  if (hasInterpolation && !glob.isCommandNameOnly) {
    return true;
  }

  return false;
}
