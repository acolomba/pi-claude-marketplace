---
phase: 01-the-ledger-and-its-gate
fixed_at: 2026-12-26T08:07:36Z
review_path: .planning/phases/01-the-ledger-and-its-gate/01-REVIEW.md
iteration: 1
findings_in_scope: 13
fixed: 13
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Source review:** `.planning/phases/01-the-ledger-and-its-gate/01-REVIEW.md`
**Iteration:** 1

**Summary:**

- Findings in the review: 15
- Fixed: 13. For WR-02, WR-04, and WR-05, one part stays open for Phase 2
- Out of scope, as the orchestrator decided: IN-01 and IN-03 stay for Phase 2

The gate passes on the real tree. All 35 rows and both pages are unchanged.

## Verification

Each trial planted one fault in a scratch copy and ran the gate. The project commits no trial for a gate script.

| Driver | Result |
| --- | --- |
| The trials of the build of the gate, with three changed lines | 71 trials, 0 unexpected |
| New trials for the findings, with controls | 64 trials, 0 unexpected |
| The five drivers of the reviewer | Each fault is refused, or is a limit that this report names |
| Random texts through the renderer, read back with `marked` and `markdown-it` | 20,000 rows each, 0 texts lost |
| Each of the 2,896 scenario titles as a link, read back with `marked` | 0 titles lost |

The three changed lines of the first driver: the copy also needs `cucumber.json`, and two findings have new words. `npm run check:static` and the checks of the commit hook ran in the isolated worktree.

The decisions of `.planning/PROJECT.md` by ID:

| | Accepted | Refused | In two rows |
| --- | --- | --- | --- |
| Before | 628 | 297 | 5 |
| After | 623 | 302 | 5 |

Two rows are newly refused, those of D-07-11 and D-08-07. They hold five IDs: D-07-02, D-07-07, D-07-11, D-08-05, and D-08-07. D-PL8-07 and D-PL9-08 stand in two rows each, so the gate refused them before too. Now the gate also refuses the row that says "reversed" on its own. No other ID changed.

## Fixed Issues

### CR-01: The gate accepts a decision whose own words say that it does not stand

**Status:** fixed: requires human verification
**Files modified:** `scripts/parity-evidence.mjs`, `scripts/check-parity-ledger.mjs`
**Commit:** 507c76c
**Applied fix:** After a status, only nothing, a full stop, or an amendment is known. The words between the ID and the first colon or parenthesis are tested. A row with no readable note is judged by its title. "Rejected", "revoked", "replaced by", and "withdrawn" end a decision, and "not been confirmed" and "to be confirmed" wait.
**Trials:** 23 planted decisions, among them the ten of the review and four controls.

### CR-02: A decision row that the reader cannot read is skipped

**Status:** fixed: requires human verification
**Files modified:** `scripts/parity-evidence.mjs`
**Commit:** 507c76c
**Applied fix:** An ID ends before any character that cannot belong to it. The reader fails when a row names a known decision before its first colon or parenthesis and did not read it. This differs from the suggestion in one point: it covers every known ID, such as SC-1, and also a row that begins with another ID.
**Trials:** 9, among them the four forms of the review and one control.

### WR-01: `npm run check:parity --closed` passes without the closed check

**Status:** fixed
**Files modified:** `package.json`, `scripts/check-parity-ledger.mjs`, `.planning/codebase/STACK.md`, `.planning/research/ARCHITECTURE.md`, `.agents/skills/local-verification/rules/commands.md`
**Commit:** e7a99a2
**Applied fix:** The script `check:parity:closed`, and a success line that names the closed form with or without `CI`.
**Trials:** a ledger with nothing open prints the line, and the real tree gives 19 findings.

### WR-02: The name check proves almost nothing for the next id families

**Status:** fixed: requires human verification
**Files modified:** `scripts/check-parity-ledger.mjs`
**Commit:** 3dcb0e5
**Applied fix:** One cited scenario of a `hook.input.<Event>.*` or `hook.output.<Event>.*` row names both the event and the field. A shipped row there needs an admitted event. `*` and `async` are free. The header says that the check judges nothing for a short ordinary name.
**Trials:** 5, with two controls.
**Left:** the rule for `cli.*`, for Phase 2.

### WR-03: The id rules refuse rows that the design plans

**Status:** fixed: requires human verification
**Files modified:** `scripts/parity-ledger.mjs`, `scripts/check-parity-ledger.mjs`
**Commit:** 3dcb0e5
**Applied fix:** An id can have two parts, and its second part takes capitals, digits, and dashes. Only `hook.event.<Event>` is the row of an event. A longer id must name a known event, and a shipped one an admitted event. The check for a known event also holds for the rows of input and output fields.
**Trials:** 5. One control holds four planned ids.

### WR-04: Only the hook events are compared with the code

**Status:** fixed in the header
**Files modified:** `scripts/check-parity-ledger.mjs`
**Commit:** 3dcb0e5
**Applied fix:** The header says that the gate reads only the two tables of hook events.
**Left:** more tables, for Phase 2.

### WR-05: The ledger itself has no floor

**Status:** fixed
**Files modified:** `scripts/parity-ledger.mjs`, `.planning/codebase/STRUCTURE.md`
**Commit:** 3dcb0e5
**Applied fix:** Each entry of `parity/` that is no area file is refused, a folder too.
**Trials:** 3.
**Left:** the floor for lost areas, for Phase 2.

### WR-06: A requirement that is checked off can still carry an open row

**Status:** fixed: requires human verification
**Files modified:** `scripts/parity-evidence.mjs`, `scripts/check-parity-ledger.mjs`
**Commit:** 507c76c
**Applied fix:** The reader keeps each line of an ID, and the gate refuses an ID on more than one line. HTML comments do not count. Each list mark (`-`, `*`, `+`) counts.
**Trials:** 3.

### WR-07: A cited scenario can be one that never runs

**Status:** fixed: requires human verification
**Files modified:** `scripts/parity-evidence.mjs`, `scripts/check-parity-ledger.mjs`, `.planning/codebase/STACK.md`
**Commit:** 507c76c
**Applied fix:** The gate builds the cases of each scenario with the `compile` function of cucumber and tests their tags against the profiles of `cucumber.json`. A scenario with no case that has steps and that a profile takes is refused. On the real tree, every scenario runs.
**Trials:** 6, with one control. A Scenario Outline with no `Examples` block at all still counts, because cucumber runs it once.

### WR-08: The pages lose or break text that a row holds

**Status:** fixed
**Files modified:** `scripts/parity-pages.mjs`, `scripts/parity-ledger.mjs`, `.planning/codebase/STRUCTURE.md`
**Commit:** 3dcb0e5
**Applied fix:** The renderer escapes everything but code spans of one backtick and URLs, and the table escapes each pipe. The schema refuses what no escape can show: `\|`, a backtick in a `binary:` or `sdk.d.ts#` source, and a parenthesis in a URL.
**Trials:** 4, and the two checks with Markdown parsers above.

### WR-09: A key that stands twice in an object is dropped in silence

**Status:** fixed
**Files modified:** `scripts/parity-ledger.mjs`
**Commit:** 3dcb0e5
**Applied fix:** The file without the spaces between its texts must equal its own data. This also refuses an escape that JSON does not need, such as `\u0041`, and the finding says so.
**Trials:** 3, with one control.

### IN-02: A gap version that does not exist never gets stale

**Status:** fixed in the header
**Files modified:** `scripts/check-parity-ledger.mjs`
**Commit:** 3dcb0e5
**Applied fix:** The header names this limit.

### IN-04: An area named `readme` collides with the index on some disks

**Status:** fixed
**Files modified:** `scripts/parity-ledger.mjs`
**Commit:** 3dcb0e5
**Applied fix:** The name `readme.json` is refused.
**Trials:** 2, with one control.

## Out of Scope

### IN-01: A large area cannot be committed

**File:** `.pre-commit-config.yaml:21-23`
**Reason:** left for Phase 2, which knows the size of each area.
**Original issue:** A ledger file or a page reaches the limit of 64 KB at about 130 rows.

### IN-03: A shipped row can rest on one MCP implementation only

**File:** `scripts/parity-evidence.mjs`
**Reason:** left for Phase 2.
**Original issue:** A row that cites only `@builtin-only` or only `@adapter-only` scenarios is "Works", with no word about the other implementation.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
