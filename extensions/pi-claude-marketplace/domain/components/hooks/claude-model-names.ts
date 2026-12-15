// domain/components/hooks/claude-model-names.ts
//
// Claude Code's canonical name of a model, which a PostModelSwitch matcher is
// tested against instead of the model id (D-RG3-01). The table holds the
// names of Claude Code 2.1.346. A Claude model newer than the table has no
// name, so a switch to it runs every PostModelSwitch hook.
//
// The fold lowercases the id, reads `.` as `-` only between two digits, and
// looks for a known name inside the id. A name with another digit right after
// it is refused, so `claude-opus-4-60` has no name. When an id holds two
// names, the first in the table's order wins, which is a family order and
// not the order in the id.

import { Script } from "node:vm";

import { matcherFiresOnCommandName, parseNameMatcher } from "./matcher.ts";

/**
 * How a table name is refused when it occurs inside an id: a versioned name
 * by a digit after it, a bare name also by `-` and one or two digits that end
 * the number, and a legacy name by a letter or a digit.
 */
type NameKind = "versioned" | "bare" | "legacy";

interface ClaudeModelName {
  readonly name: string;
  // The text the fold looks for. It differs from the name only for the two
  // Claude 4.0 models, whose ids leave out the `-0`.
  readonly spelling: string;
  readonly kind: NameKind;
}

function versioned(name: string): ClaudeModelName {
  return { name, spelling: name, kind: "versioned" };
}

function bare(name: string, spelling = name): ClaudeModelName {
  return { name, spelling, kind: "bare" };
}

function legacy(name: string): ClaudeModelName {
  return { name, spelling: name, kind: "legacy" };
}

// The 28 names, in the order that decides between two names in one id.
const CLAUDE_MODEL_NAMES: readonly ClaudeModelName[] = [
  versioned("claude-fable-5-2"),
  versioned("claude-fable-5-1"),
  versioned("claude-mythos-5-2"),
  versioned("claude-mythos-5-1"),
  versioned("claude-opus-5-5"),
  versioned("claude-opus-4-8"),
  versioned("claude-opus-4-7"),
  versioned("claude-opus-4-6"),
  versioned("claude-opus-4-5"),
  versioned("claude-opus-4-1"),
  versioned("claude-sonnet-5-5"),
  versioned("claude-sonnet-4-6"),
  versioned("claude-sonnet-4-5"),
  versioned("claude-haiku-5-5"),
  versioned("claude-haiku-4-5"),
  bare("claude-fable-5"),
  bare("claude-mythos-preview"),
  bare("claude-mythos-5"),
  bare("claude-opus-5"),
  bare("claude-opus-4-0", "claude-opus-4"),
  bare("claude-sonnet-5"),
  bare("claude-sonnet-4-0", "claude-sonnet-4"),
  legacy("claude-3-7-sonnet"),
  legacy("claude-3-5-sonnet"),
  legacy("claude-3-5-haiku"),
  legacy("claude-3-opus"),
  legacy("claude-3-sonnet"),
  legacy("claude-3-haiku"),
];

const REFUSED_BY: Readonly<Record<NameKind, RegExp>> = {
  versioned: /^\d/,
  bare: /^(?:\d|-\d{1,2}(?!\d))/,
  legacy: /^[a-z\d]/,
};

// A Claude 4.0 name written out whole names that model when it ends the id,
// after nothing, `.`, or `/`, with at most a date, a `-v<n>[:<n>]` version, or
// a `[1m]` or `[2m]` window after it.
const SPELLED_OUT_SUFFIX = String.raw`(?:[-@]\d{8}|-v\d+(?::\d+)?|\[[12]m\])?$`;

const SPELLED_OUT: readonly { readonly name: string; readonly pattern: RegExp }[] =
  CLAUDE_MODEL_NAMES.filter((entry) => entry.spelling !== entry.name).map((entry) => ({
    name: entry.name,
    pattern: new RegExp(`(?:^|[./])${entry.name}${SPELLED_OUT_SUFFIX}`),
  }));

/** The text after each occurrence of `spelling` in `id`. */
function textsAfter(id: string, spelling: string): string[] {
  const texts: string[] = [];
  for (let at = id.indexOf(spelling); at !== -1; at = id.indexOf(spelling, at + 1)) {
    texts.push(id.slice(at + spelling.length));
  }

  return texts;
}

function occursUnrefused(id: string, entry: ClaudeModelName): boolean {
  return textsAfter(id, entry.spelling).some((after) => !REFUSED_BY[entry.kind].test(after));
}

// Once some name occurs unrefused, a versioned name wins wherever it occurs,
// refused or not; a bare or legacy name still needs an unrefused occurrence.
function decides(id: string, entry: ClaudeModelName): boolean {
  return entry.kind === "versioned" ? id.includes(entry.spelling) : occursUnrefused(id, entry);
}

/**
 * Claude Code's canonical name of the model `modelId`, or `undefined` when
 * the id holds no name of the table (D-RG3-01).
 */
export function canonicalModelName(modelId: string): string | undefined {
  const id = modelId.toLowerCase().replaceAll(/(\d)\.(?=\d)/g, "$1-");
  const spelledOut = SPELLED_OUT.find((entry) => entry.pattern.test(id));
  if (spelledOut !== undefined) {
    return spelledOut.name;
  }

  const winner = CLAUDE_MODEL_NAMES.find((entry) => decides(id, entry));
  if (winner === undefined || !CLAUDE_MODEL_NAMES.some((entry) => occursUnrefused(id, entry))) {
    return undefined;
  }

  return winner.name;
}

// The time that the tests of all regular expressions of one plugin may take
// together. A short limit would make a verdict depend on how busy the machine
// is.
const PATTERN_TESTS_LIMIT_MS = 500;

// Tests each pattern of `sources` in order against `names` and pushes onto
// `verdicts`, as it goes, whether the pattern selects none of them.
const SELECTS_NO_NAME = new Script(
  "for (const source of sources) { const pattern = new RegExp(source); verdicts.push(!names.some((name) => pattern.test(name))); }",
);

function isTimeLimitError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ERR_SCRIPT_EXECUTION_TIMEOUT"
  );
}

// The verdict of each regular expression of `sources` that its test reached
// within `limitMs`, in order: whether it selects no name of the table. A
// pattern of a plugin can backtrack without end, so all of them run in one
// context of their own under one time limit. A pattern the run did not reach
// has no verdict, and no verdict is not a proved mismatch. Any other failure
// is a bug, so it is thrown.
function patternVerdicts(sources: readonly string[], limitMs: number): readonly unknown[] {
  const verdicts: unknown[] = [];
  if (sources.length === 0) {
    return verdicts;
  }

  try {
    SELECTS_NO_NAME.runInNewContext(
      { sources, names: CLAUDE_MODEL_NAMES.map((entry) => entry.name), verdicts },
      { timeout: limitMs },
    );
  } catch (error) {
    if (!isTimeLimitError(error)) {
      throw error;
    }
  }

  return verdicts;
}

/**
 * D-RG3-02: the matchers of `rawMatchers`, the PostModelSwitch matchers of
 * one plugin, that select no name of the table, so that their hooks run only
 * for a model that Claude Code has no name for. A pattern that does not
 * compile selects no name. The regular expressions are tested in order in one
 * run, and a pattern that the run has not reached when `limitMs`, by default
 * 500 ms, passes is not listed.
 */
export function matchersMatchingNoModelName(
  rawMatchers: readonly string[],
  limitMs = PATTERN_TESTS_LIMIT_MS,
): ReadonlySet<string> {
  const matchers = [...new Set(rawMatchers)].map((raw) => ({ raw, parsed: parseNameMatcher(raw) }));
  const patterns = matchers.flatMap(({ raw, parsed }) =>
    parsed.kind === "regex" ? [{ raw, source: parsed.pattern.source }] : [],
  );
  const verdicts = patternVerdicts(
    patterns.map(({ source }) => source),
    limitMs,
  );
  return new Set([
    ...patterns.filter((_, index) => verdicts[index] === true).map(({ raw }) => raw),
    ...matchers
      .filter(
        ({ parsed }) =>
          parsed.kind !== "regex" &&
          !CLAUDE_MODEL_NAMES.some((entry) => matcherFiresOnCommandName(parsed, entry.name)),
      )
      .map(({ raw }) => raw),
  ]);
}
