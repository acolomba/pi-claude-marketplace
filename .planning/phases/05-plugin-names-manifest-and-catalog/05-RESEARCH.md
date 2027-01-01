# Phase 5: Plugin Names, Manifest, and Catalog - Research

**Researched:** 2026-12-27, against the code at `3211f53` and Claude Code 2.1.358
**Confidence:** high for what is marked as run or observed, medium for what was only read

The research has three parts. Each one has findings with `file:line`, a design, the tests that pin today's behavior, scenarios, pitfalls, threats, and answered questions.

| Part | Decisions | Requirements |
| --- | --- | --- |
| `05-RESEARCH-A.md`: names, moves, the hook rule, the update rule | D-CPL5-01 to D-CPL5-04, D-CPL5-12 | PMNF-02, PMNF-07, PHRN-06 |
| `05-RESEARCH-B.md`: catalog, display values, settings, unread fields | D-CPL5-05, D-CPL5-08, D-CPL5-10, D-CPL5-11 | PMNF-01, PMNF-04, PMNF-05, PMNF-06 |
| `05-RESEARCH-C.md`: `engines`, optional dependencies, renames, removals | D-CPL5-06, D-CPL5-07, D-CPL5-09 | PMNF-03, PMNF-04 |

Paths under `/tmp` in the parts name probe scripts of the session. They are not in git.

## Corrections to the context

`05-CONTEXT.md` was corrected after the three parts were written. Where a part says that the context is silent or wrong, the context holds the answer now, and it wins.

## Answers to the open questions of the parts

- **A1:** refuse no further names. A name that is too long fails at the install and is undone.
- **A2:** yes, the row of an install, an update, or an enable names a hook name that changes hands.
- **A3:** the field `heldSha`. **A5:** the fix that reads `plugin.json` of the installed copy.
- **B1:** the text rules of a path hold, in the entry and in `plugin.json`.
- **B2:** a syntax error is `{unparseable}` in every command. **B3:** read the installed copy.
- **B4:** D-CPL5-11 gets its own row in `.planning/PROJECT.md`. **B5:** no change. **B6:** the owner line stays.
- **C1 to C6:** answered in part C.

## Between the parts

- An entry that was refused or left out never counts as dropped (parts B and C).
- The status cache gets format 10 once. Put every new fact into that one change where the order of the plans allows it, else raise the number again.
- New reasons extend a closed set of 87, which three tests count. Use an existing reason when it says the same.
- `update-preflight.ts` and `convergence.ts` are touched by the move, the update rule, and `engines`. `info.ts` and `notification-grammar.ts` are touched by almost every part.
- The range of an earlier release (part C) and the check of refused names (part A) both read a candidate's `plugin.json` through the resolver.

## Validation Architecture

| Property | Value |
| --- | --- |
| Framework | `node:test` for unit tests with direct coverage, cucumber-js for what a user sees, `check:parity` for the ledger |
| Quick run | `npm run test:coverage:direct -- <source>`, and `npm run test:cucumber:profile -- --profile adapter --name '<title>' <feature>` |
| Full suite | `npm run check`, at the end of the phase |

Each requirement is proven by the scenarios that its part lists under "Scenarios". Each scenario fails first on the code before its change. No new test framework is needed. The test catalogs and plugins get an `owner` and a `name` first, in a commit of their own.
