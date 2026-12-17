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
//   - A tool limit also judges a command by its name without its path, so
//     `/bin/rm a` is `rm a` there; a hook's `if` does not.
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
//   - Left as written, as a model does not write them by mistake: quotes
//     inside a command name (`r''m`, `"rm"`), a name in a variable, `eval`,
//     and `sh -c`.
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

/**
 * The number of head words before the command that `words`, which start
 * with `head`, run, or 0.
 */
function headLength(head: string, words: readonly string[]): number {
  if (RESERVED_HEADS.has(head) || ASSIGNMENT_RE.test(head)) {
    return 1;
  }

  const spec = WRAPPERS.get(commandName(head));
  return spec === undefined ? 0 : wrapperLength(spec, words);
}

/**
 * The forms of one piece that a rule is judged against: the piece as
 * written, then the rest after each head that runs it. With `commandPaths`,
 * a form whose command carries a path also counts by the command's name.
 */
function commandForms(piece: string, commandPaths: boolean): string[] {
  const forms: string[] = [];
  let words = shellWords(piece);
  let head = words[0];
  while (head !== undefined) {
    forms.push(words.join(" "));
    const name = commandName(head);
    if (commandPaths && name.length > 0 && name !== head) {
      forms.push([name, ...words.slice(1)].join(" "));
    }

    const skip = headLength(head, words);
    if (skip === 0) {
      break;
    }

    words = words.slice(skip);
    head = words[0];
  }

  return forms;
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
 *      after each head, and, with `commandPaths`, by the command's name.
 *   5. Return the deduplicated subcommand list + the interpolation flag.
 */
export function parseBashSubcommands(command: string, commandPaths = false): ParseResult {
  try {
    const hasInterpolation = INTERPOLATION_RE.test(command);
    const pieces = splitOnCompoundSeparators(command);
    const recursed: string[] = [];
    for (const piece of pieces) {
      recursed.push(piece);
      pushRecursed(piece, recursed, 0);
    }

    const forms = recursed.flatMap((s) => commandForms(s, commandPaths));
    return { ok: true, subcommands: [...new Set(forms)], hasInterpolation };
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
