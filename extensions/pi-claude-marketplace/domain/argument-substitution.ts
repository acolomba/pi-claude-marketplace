// domain/argument-substitution.ts
//
// Port of Claude Code's argument substitution `T2e` (D-CF1-01), with
// the value and body transforms that plugin skills and commands pass to it:
// the variable pass `FZt`, the `!` guard `xM`, and the value wrapper `m1t`.
//
// Scope (D-CF1-03): the extension calls this for skills and
// commands the user invokes, and, with no arguments, for the body lines of a
// staged skill file that the model reads with Pi's read tool.
//
// Residuals recorded under D-CF1-01:
// - Pi writes `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`,
//   `${CLAUDE_SKILL_DIR}`, and `${CLAUDE_PROJECT_DIR}` into the body at
//   install. Upstream fills them here and wraps them, so a path holding `$1`
//   or `$ARGUMENTS` is read by the `$` passes only in Pi. At user scope the
//   staged body keeps `${CLAUDE_PROJECT_DIR}`, and this pass fills it
//   (D-PG10-16).
// - `${user_config.KEY}` stays as written here, also one that the user types.
//   A typed start puts the option's value in after every other step
//   (`domain/option-fill.ts`, D-PO2-02), so no pass reads what a value holds.
//   A default that the stage wrote into the body (D-PG10-13) is part of the
//   author's text, and these passes read it.
// - `${CLAUDE_EFFORT}` follows Pi's session thinking level alone; frontmatter
//   `effort` has no effect on bridged skills and commands (D-CF1-05).

import { splitArguments } from "./shell-words.ts";

// Stands for a literal "$" until the last step, so no later pass reads it.
const LITERAL_DOLLAR = "￿";
// Brackets an inserted value, so no later pass reads it.
const WRAP = "￾";
// Replaces a marker character that was already in the text.
const REPLACEMENT = "�";

const MAX_CHARACTERS = 4_000_000;
const MAX_ARGUMENT_NAMES = 64;
const MAX_ARGUMENT_NAME_LENGTH = 64;

// `FZt` fills these in this order; any other `${...}` stays literal.
const VARIABLE_NAMES = [
  "CLAUDE_PLUGIN_ROOT",
  "CLAUDE_PROJECT_DIR",
  "CLAUDE_PLUGIN_DATA",
  "CLAUDE_SKILL_DIR",
  "CLAUDE_SESSION_ID",
  "CLAUDE_EFFORT",
] as const;

/**
 * The effort levels Claude Code gives `${CLAUDE_EFFORT}`, each also a Pi
 * thinking level of the same name.
 */
export const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

/** The effort levels Claude Code gives `${CLAUDE_EFFORT}`. */
export type ClaudeEffort = (typeof CLAUDE_EFFORTS)[number];

// Pi thinking levels with no Claude counterpart (`off`, `minimal`) map to the
// lowest effort (D-CF1-01).
const EFFORT_BY_THINKING_LEVEL = new Map<string, ClaudeEffort>([
  ["off", "low"],
  ["minimal", "low"],
  ...CLAUDE_EFFORTS.map((effort) => [effort, effort] as const),
]);

/**
 * Thrown when a body and the values filled into it pass Claude Code's limit of
 * 4,000,000 characters (D-CF1-01). The message is Claude Code's own.
 */
export class InvocationTooLargeError extends Error {
  readonly size: number;
  readonly limit: number;

  constructor(size: number) {
    super(
      "This skill, command or hook and the arguments filled into it add up to more than 4,000,000 characters. Use shorter arguments or fewer placeholders such as $ARGUMENTS.",
    );
    this.name = "InvocationTooLargeError";
    this.size = size;
    this.limit = MAX_CHARACTERS;
  }
}

/** The inputs of one substitution, matching `T2e`'s parameters. */
export interface ArgumentSubstitution {
  readonly body: string;
  /** The raw argument text; `undefined` when the user typed no arguments. */
  readonly args: string | undefined;
  /** Names from frontmatter `arguments`, through `parseArgumentNames`. */
  readonly argumentNames: readonly string[];
  /** Values for `${CLAUDE_*}` variables, filled in the body and the arguments. */
  readonly variables: Readonly<Record<string, string>>;
  /** Append `ARGUMENTS: <args>` when nothing was substituted (default true). */
  readonly append?: boolean;
}

interface NamedArgument {
  readonly name: string;
  readonly index: number;
}

interface SubstitutionState {
  readonly args: string;
  readonly words: readonly string[];
  readonly variables: Readonly<Record<string, string>>;
  size: number;
  substituted: boolean;
}

function escapeRegExp(text: string): string {
  return text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
}

// `m1t`
function wrapValue(value: string): string {
  const protectedValue = value
    .replaceAll(LITERAL_DOLLAR, REPLACEMENT)
    .replaceAll(WRAP, REPLACEMENT)
    .replaceAll("$", LITERAL_DOLLAR);
  return WRAP + protectedValue + WRAP;
}

// `FZt`, limited to the variables Pi supplies.
function applyVariables(
  text: string,
  variables: Readonly<Record<string, string>>,
  wrap: (value: string) => string,
): string {
  let filled = text;
  for (const name of VARIABLE_NAMES) {
    const value = variables[name];
    if (value !== undefined) {
      filled = filled.replaceAll(`\${${name}}`, () => wrap(value));
    }
  }

  return filled;
}

// `xM`: an argument value cannot form a new `!` command pattern.
function guardBangs(value: string): string {
  return value
    .replaceAll("`!", "` !")
    .replaceAll("!`", "! `")
    .replaceAll(/(^|\s)!/gm, String.raw`$1\!`);
}

// `xM` sees only the value, so it cannot see a `!` on either side of it. This
// separates the pair in both directions: a `!` in the body directly before a
// value that starts with a backtick, and a `!` that ends a value when the body
// has a backtick right after it. The second case matters when the body holds
// two values, as in ``Run `$0` and `$1` `` with args `x! y`: without it the
// `!` that ends `x!` and the opening backtick of the next span would pair into
// a `!` backtick command. The separation `guardBangs` uses goes after the
// value's wrap markers (T-01-22).
function separateBangBeforeValue(body: string): string {
  return body.replaceAll(new RegExp(`!(${WRAP}+)\``, "g"), "!$1 `");
}

/**
 * Checks the size of an invocation's text, in UTF-16 code units, before the
 * text is built (D-CF1-01).
 *
 * @throws InvocationTooLargeError past 4,000,000 characters.
 */
export function assertInvocationSize(size: number): void {
  if (size > MAX_CHARACTERS) {
    throw new InvocationTooLargeError(size);
  }
}

function insertValue(state: SubstitutionState, raw = ""): string {
  const value = guardBangs(applyVariables(raw, state.variables, (variable) => variable));
  state.size += Math.max(raw.length, value.length);
  assertInvocationSize(state.size);
  return wrapValue(value);
}

function substitute(state: SubstitutionState, typed: string | undefined): string {
  state.substituted = true;
  return insertValue(state, typed);
}

function namedArguments(argumentNames: readonly string[]): readonly NamedArgument[] {
  return argumentNames
    .map((name, index) => ({ name, index }))
    .filter(({ name }) => name !== "" && name.length <= MAX_ARGUMENT_NAME_LENGTH)
    .slice(0, MAX_ARGUMENT_NAMES)
    .sort((left, right) => right.name.length - left.name.length);
}

function protectEscapedDollars(body: string, names: readonly NamedArgument[]): string {
  const targets = [
    String.raw`\d`,
    "ARGUMENTS",
    ...names.map(({ name }) => String.raw`${escapeRegExp(name)}(?![\[\w])`),
  ];
  const escaped = new RegExp(String.raw`(?<!\\)\\\$(?=${targets.join("|")})`, "g");
  return body.replaceAll(escaped, LITERAL_DOLLAR);
}

function replaceNamedArguments(
  body: string,
  state: SubstitutionState,
  names: readonly NamedArgument[],
): string {
  let filled = body;
  for (const { name, index } of names) {
    const placeholder = new RegExp(String.raw`\$${escapeRegExp(name)}(?![\[\w])`, "g");
    filled = filled.replaceAll(placeholder, () => substitute(state, state.words[index]));
  }

  return filled;
}

function replaceIndexedArguments(body: string, state: SubstitutionState): string {
  return body.replaceAll(/\$ARGUMENTS\[(\d+)\]/g, (matched, index: string) => {
    const word = state.words[Number(index)];
    return word === undefined ? LITERAL_DOLLAR + matched.slice(1) : substitute(state, word);
  });
}

function replacePositionalArguments(body: string, state: SubstitutionState): string {
  return body.replaceAll(/\$(\d+)(?!\w)/g, (matched, index: string) => {
    const word = state.words[Number(index)];
    return word === undefined ? matched : substitute(state, word);
  });
}

function replaceRawArguments(body: string, state: SubstitutionState): string {
  return body.replaceAll("$ARGUMENTS", () => substitute(state, state.args));
}

function appendArguments(body: string, state: SubstitutionState, append: boolean): string {
  return !state.substituted && append && state.args !== ""
    ? `${body}\n\nARGUMENTS: ${insertValue(state, state.args)}`
    : body;
}

/**
 * Fill a skill or command body with the user's arguments, as Claude Code's
 * `T2e` does (D-CF1-01). With no arguments, only the variables are
 * filled. Otherwise, in order: `\$` before a digit, `ARGUMENTS`, or a declared
 * name becomes a literal `$`; then named `$name`, `$ARGUMENTS[N]`, `$N`
 * (0-based, from `splitArguments`), and `$ARGUMENTS` (the raw text) are
 * replaced, a missing index staying literal; when nothing was replaced and the
 * arguments are not empty, `\n\nARGUMENTS: <args>` is appended. A filled-in
 * value is never read by a later pass.
 *
 * @throws InvocationTooLargeError past 4,000,000 characters.
 */
export function substituteArguments(input: ArgumentSubstitution): string {
  const { args, variables, append = true } = input;
  if (args === undefined) {
    return applyVariables(input.body, variables, (value) => value);
  }

  const cleaned = input.body.replaceAll(LITERAL_DOLLAR, REPLACEMENT).replaceAll(WRAP, REPLACEMENT);
  let body = applyVariables(cleaned, variables, wrapValue);
  const state: SubstitutionState = {
    args,
    words: splitArguments(args),
    variables,
    size: body.length,
    substituted: false,
  };
  const names = namedArguments(input.argumentNames);
  body = protectEscapedDollars(body, names);
  body = replaceNamedArguments(body, state, names);
  body = replaceIndexedArguments(body, state);
  body = replacePositionalArguments(body, state);
  body = replaceRawArguments(body, state);
  body = appendArguments(body, state, append);
  return separateBangBeforeValue(body).replaceAll(LITERAL_DOLLAR, "$").replaceAll(WRAP, "");
}

/**
 * Read frontmatter `arguments` into declared names, as Claude Code's
 * `Rhe` does (D-CF1-01): a list keeps its string entries, a string is split on
 * whitespace, and empty or all-digit names are dropped. The declared order is
 * kept, because name `i` reads argument `i`; `substituteArguments` applies the
 * 64-name and 64-character limits.
 */
export function parseArgumentNames(frontmatterArguments: unknown): readonly string[] {
  const isName = (entry: unknown): entry is string =>
    typeof entry === "string" && entry.trim() !== "" && !/^\d+$/.test(entry);
  if (Array.isArray(frontmatterArguments)) {
    return frontmatterArguments.filter(isName);
  }

  return typeof frontmatterArguments === "string"
    ? frontmatterArguments.split(/\s+/).filter(isName)
    : [];
}

/**
 * The `${CLAUDE_EFFORT}` value for Pi's session thinking level (D-CF1-01):
 * `low`, `medium`, `high`, `xhigh`, and `max` map to themselves, `off` and
 * `minimal` to `low`, and an unset or unknown level to Claude Code's default
 * `high`.
 */
export function claudeEffort(thinkingLevel: string | undefined): ClaudeEffort {
  return EFFORT_BY_THINKING_LEVEL.get(thinkingLevel ?? "") ?? "high";
}

/**
 * The `effort` level a hook receives for Pi's session thinking level
 * (D-PG6-10): `low`, `medium`, `high`, `xhigh`, and `max` map to themselves,
 * and `off`, `minimal`, an unset level, and an unknown level give none, so
 * the hook gets no `effort`. Unlike `claudeEffort`, which reads `off` and
 * `minimal` as `low` and an unknown level as `high` (D-CF1-01), this rule
 * sends a level only when Pi's level is one of Claude's.
 */
export function hookEffortLevel(thinkingLevel: string | undefined): ClaudeEffort | undefined {
  return CLAUDE_EFFORTS.find((effort) => effort === thinkingLevel);
}
