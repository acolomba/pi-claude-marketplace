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

// The time that the test of one plugin pattern against the names may take.
const PATTERN_TEST_LIMIT_MS = 100;

// Answers whether the pattern `source` selects none of `names`.
const SELECTS_NO_NAME = new Script("!names.some((name) => new RegExp(source).test(name))");

// Whether the regular expression `source` selects no name of the table. A
// pattern of a plugin can backtrack without end, so it runs in a context of
// its own under a time limit. When the limit passes, the answer is unknown,
// and unknown is not a proved mismatch.
function patternSelectsNoName(source: string): boolean {
  try {
    return (
      SELECTS_NO_NAME.runInNewContext(
        { source, names: CLAUDE_MODEL_NAMES.map((entry) => entry.name) },
        { timeout: PATTERN_TEST_LIMIT_MS },
      ) === true
    );
  } catch {
    // The script can only fail by passing the time limit.
    return false;
  }
}

/**
 * D-RG3-02: a PostModelSwitch matcher that selects no name of the table, so
 * its hook runs only for a model that Claude Code has no name for. A pattern
 * that does not compile selects no name. A regular expression whose test of
 * the names passes a time limit is not reported.
 */
export function matcherMatchesNoModelName(rawMatcher: string): boolean {
  const matcher = parseNameMatcher(rawMatcher);
  if (matcher.kind === "regex") {
    return patternSelectsNoName(matcher.pattern.source);
  }

  return !CLAUDE_MODEL_NAMES.some((entry) => matcherFiresOnCommandName(matcher, entry.name));
}
