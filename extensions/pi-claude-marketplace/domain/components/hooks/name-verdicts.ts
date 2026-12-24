// domain/components/hooks/name-verdicts.ts
//
// The name matchers of a plugin that can select none of the names they are
// tested against: the model names of a PostModelSwitch matcher (D-RG3-02) and
// the notification type of a Notification matcher (D-RG9-03). One call is one
// run, so all regular expressions of the call, of every list, share one time
// limit. A plugin's own hooks have one run, and the hooks of all its skills
// have another. A pattern with no verdict when the limit passes is not a proved
// mismatch.

import { Script } from "node:vm";

import { matcherFiresOnCommandName, parseNameMatcher } from "./matcher.ts";

/** The matchers of one event of a plugin and the names they are tested against. */
export interface NameMatchers {
  readonly names: readonly string[];
  readonly matchers: readonly string[];
}

interface PatternTest {
  readonly source: string;
  readonly names: readonly string[];
}

// The time that the tests of all regular expressions of one call may take
// together. A short limit would make a verdict depend on how busy the machine
// is.
const PATTERN_TESTS_LIMIT_MS = 500;

// Tests each pattern of `tests` in order against its own names and pushes onto
// `verdicts`, as it goes, whether the pattern selects none of them. A pattern
// whose test throws, such as one too large for the engine, gets no verdict,
// and the patterns after it are still tested.
const SELECTS_NO_NAME = new Script(
  "for (const test of tests) { let verdict; try { const pattern = new RegExp(test.source); verdict = !test.names.some((name) => pattern.test(name)); } catch {} verdicts.push(verdict); }",
);

// The verdict of each test of `tests` that the run reached within the time
// limit, in order: whether its pattern selects none of its names. A pattern of
// a plugin can backtrack without end, so all of them run in one context of
// their own under one time limit, which no `catch` in the script can stop. The
// context holds only the pattern sources, copies of the names, and the verdict
// list. No failure of the run fails the caller's resolve.
function patternVerdicts(tests: readonly PatternTest[]): readonly unknown[] {
  const verdicts: unknown[] = [];
  if (tests.length === 0) {
    return verdicts;
  }

  try {
    SELECTS_NO_NAME.runInNewContext({ tests, verdicts }, { timeout: PATTERN_TESTS_LIMIT_MS });
  } catch {
    // The time limit ended the run: the patterns not yet tested keep no verdict.
  }

  return verdicts;
}

/**
 * D-RG3-02 / D-RG9-03: each list of `lists`, the name matchers of one plugin
 * grouped by the names they are tested against, in input order and with its
 * own fields, plus the matchers of the list that select none of its names. A
 * match-all matcher is never listed, and a pattern that does not compile
 * always is. The regular expressions of all lists are tested in order in one
 * run of at most 500 ms. A pattern that the run has not reached when the time
 * is up, or whose test throws, is not listed.
 */
export function matchersMatchingNoName<T extends NameMatchers>(
  lists: readonly T[],
): readonly (T & { readonly selectingNoName: ReadonlySet<string> })[] {
  const parsedLists = lists.map((list) => ({
    list,
    matchers: [...new Set(list.matchers)].map((raw) => ({ raw, parsed: parseNameMatcher(raw) })),
  }));
  const patterns = parsedLists.flatMap(({ list, matchers }) => {
    const names = [...list.names];
    return matchers.flatMap((matcher) =>
      matcher.parsed.kind === "regex"
        ? [{ matcher, test: { source: matcher.parsed.pattern.source, names } }]
        : [],
    );
  });
  const verdicts = patternVerdicts(patterns.map(({ test }) => test));
  const proved = new Set(
    patterns.filter((_, index) => verdicts[index] === true).map(({ matcher }) => matcher),
  );
  return parsedLists.map(({ list, matchers }) => ({
    ...list,
    selectingNoName: new Set(
      matchers
        .filter((matcher) =>
          matcher.parsed.kind === "regex"
            ? proved.has(matcher)
            : !list.names.some((name) => matcherFiresOnCommandName(matcher.parsed, name)),
        )
        .map(({ raw }) => raw),
    ),
  }));
}
