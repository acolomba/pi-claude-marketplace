---
phase: 01-the-ledger-and-its-gate
verified: 2026-12-26T08:40:06Z
status: passed
score: 19/19 must-haves verified
covered_files:
  - ".agents/skills/committing/SKILL.md"
  - ".agents/skills/local-verification/SKILL.md"
  - ".agents/skills/local-verification/rules/commands.md"
  - ".github/workflows/ci.yml"
  - ".github/workflows/lint.yml"
  - ".planning/PROJECT.md"
  - ".planning/codebase/CONCERNS.md"
  - ".planning/codebase/CONVENTIONS.md"
  - ".planning/codebase/STACK.md"
  - ".planning/codebase/STRUCTURE.md"
  - ".planning/codebase/TESTING.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-01-PLAN.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-01-SUMMARY.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-02-PLAN.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-02-SUMMARY.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-03-PLAN.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-03-SUMMARY.md"
  - ".planning/phases/01-the-ledger-and-its-gate/01-CONTEXT.md"
  - ".pre-commit-config.yaml"
  - "docs/parity/README.md"
  - "docs/parity/hook-events.md"
  - "package.json"
  - "parity/hook-events.json"
  - "scripts/check-parity-ledger.mjs"
  - "scripts/parity-evidence.mjs"
  - "scripts/parity-ledger.mjs"
  - "scripts/parity-pages.mjs"
  - "scripts/render-parity-ledger.mjs"
covered_digest: "v4:sha256:779594a0d9ea69843423e2aa2d06aee1c937a1deafe88ce4bcdb8a3c30aa641e"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 18/19
  gaps_closed:
    - "Truth 13: plan 01-02 now says that the gate finds SC-1 and accepts it only with the maintainer's approval. The gate does that."
    - "W3: a decision ID inside emphasis signs, such as `_D-CPL-03_`, is now read."
    - "W4: 01-CONTEXT.md no longer says that a plain status counts as approved."
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "PLDG-01 in full: the ledger has a row for each Claude Code plugin capability, not only for the hook events"
    addressed_in: "Phase 2"
    evidence: "Phase 2 success criterion 1: 'Every row of the three FEATURES files and every verdict of STACK.md stands in the ledger with exactly one state'"
---

# Phase 1: The Ledger and Its Gate -- Verification Report

**Phase Goal:** A maintainer reads the state of a Claude Code capability in one ledger, and `npm run check` refuses a row that is not true. The hook events are the first area.
**Verified:** 2026-12-26, at commit 75147b5
**Status:** passed
**Re-verification:** Yes -- after commits 90b2b7e (the decision rule) and 75147b5 (the two leftovers and the SC-1 must-have)

The phase goal is achieved for the hook events. All 19 must-haves hold, and I found no gap. One must-have was changed after the previous report; my judgment of that change is below.

**Outside this run:** `npm run check`, `check:merge`, and cucumber. The orchestrator runs the full check and reports it apart from this report. I ran no scenario, so "a cited scenario passes" is not part of my evidence.

## How I checked

At commit 75147b5, with faults planted only in copies under `/tmp/claude-0/s/516178347256/scratchpad/verify1/`:

- `npm run check:parity` passes. `npm run check:parity:closed` exits 1 with exactly 19 findings.
- 14 trials of this commit (second rows inside emphasis signs, and SC-1): all as expected.
- The 69 trials of the success criteria and plan truths: 0 unexpected.
- The 54 trials of the decision rule and the 47 trials of CR-01 and CR-02: one unexpected result each, and neither is a fault. One was my own wrong expectation (a confirmation in the text of a decision is correctly not read). The other now refuses `_D-CPL-03_` with "2 rows" instead of "cannot read".
- On the real table, the verdicts of all 930 IDs are the same as at 90b2b7e: 0 differences, 291 accepted.
- `eslint scripts --max-warnings 0` and Prettier pass.
- The trials for WR-02, WR-03, WR-06, and WR-07 are from the first run; no later commit touches that code.
- I planted nothing in the repository, committed nothing, and used no network.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: the page of the hook events gives for each of the 35 events its id, one state, the evidence, and the checked version | VERIFIED | `docs/parity/hook-events.md` holds 35 rows, each in the section of its state, with an evidence cell and `2.1.358` linked to the source. |
| 2 | SC2: the check fails and names the row and the reason for each of the five faults | VERIFIED | Planted and refused: no state and unknown state; a renamed, deleted, mistyped, or doubled scenario; an unknown, waiting, agent-made, superseded, doubled, or unconfirmed decision; a gap without its four fields or with a version below the floor; a row against either code table. |
| 3 | SC3: the check fails on an out-of-date page and on an `open` row whose requirement REQUIREMENTS.md does not hold | VERIFIED | Stale, edited, deleted, extra, CRLF, and truncated pages, an unknown requirement, a removed line, and a missing file: all refused. |
| 4 | SC4: a pull request that changes only the ledger runs the gate | VERIFIED | `ci.yml`: `pull_request.paths` holds `parity/**` and `docs/parity/**`; the `static` job has no `if` and runs `check:static`, which holds `check:parity`. |
| 5 | The index page says what each state means and counts the rows; both pages say that they are generated | VERIFIED | Seven states; 18, 1, 0, 2, 0, 0, 14. |
| 6 | Each state has one closed shape; `not-applicable` exists and no row uses it | VERIFIED | A field of another state is refused. |
| 7 | 14 shipped, 1 shipped with a limit, 2 deferred, 18 open with the requirements of D-CPL1-09, and no gap | VERIFIED | Counted in `parity/hook-events.json`. |
| 8 | Each shipped sentence claims only what the extension also does | VERIFIED | Code and suite support the claimed parts I traced. The citations show only part of some claims (W1). |
| 9 | `npm run check` and the commit hook run the gate | VERIFIED | `check` -> `check:merge` -> `check:static` -> `check:parity`; the `npm-check` pattern matches `parity/` and `docs/parity/`. |
| 10 | The gate compares both code tables; a table that is gone, computed, or empty exits 1 | VERIFIED | Planted and refused. |
| 11 | Duplicate ids, an empty ledger, wrong order, and a second render behave as planned; the gate only reads | VERIFIED | Planted and refused; the scripts import no network module. |
| 12 | An event name counts only as a whole word | VERIFIED | `Stop` that cites a `StopFailure` scenario is refused. |
| 13 | A decision is evidence only when the maintainer or the user made or confirmed it; the gate finds SC-1 and accepts it only with that approval (D-CPL1-03, amended) | VERIFIED | SC-1 as committed is found and refused ("does not say that the maintainer made or confirmed it"). With `(maintainer decision <date>)` in its status it is accepted. See the judgment of the amendment below. |
| 14 | An `open` row names an unchecked requirement; `--closed` gives 19 findings | VERIFIED | Run above. |
| 15 | A gap needs its four fields, and its version is not below the floor | VERIFIED | Also inside a limit. |
| 16 | Each reader has a floor | VERIFIED | 869 scenarios, 0 decisions, and 0 requirements each exit 1. |
| 17 | A commit of only PROJECT.md or REQUIREMENTS.md runs `check:parity`, and Lint skips that hook | VERIFIED | Read from the config; I did not run `pre-commit`. |
| 18 | The header and the project documents say how the gate works and what a pass does not prove | VERIFIED | The header of `check-parity-ledger.mjs` states the new rule. No file under `.planning/codebase` or the skills states the old one, and 01-CONTEXT.md agrees with itself. |
| 19 | Each rule refuses a planted fault, and no planted row is committed | VERIFIED | My own trials; the ledger holds the 35 events only. |

**Score:** 19/19 truths verified (0 present, behavior-unverified)

### The amended must-have (SC-1)

Plan 01-02 said that the gate accepts SC-1. It now says that the gate finds SC-1 and accepts it only when its status names the maintainer. The change was made after my report, to fit the code, and it is not an answer of the maintainer. A must-have that is edited after a failed check needs a reason that stands without the check. My judgment is that **the amendment is fair and hides no gap**:

- No success criterion of the roadmap and neither requirement asks that SC-1 is accepted.
- The old sentence followed from the old form of D-CPL1-03, which accepted plain statuses. The new one follows from the amended form.
- The change only makes the gate stricter, so it cannot let a false row pass.
- The ledger does not cite SC-1.
- The purpose of the ID still holds: the gate finds the row, and accepts it as soon as the row names the maintainer. I tried both.

**What it costs:** a row that needs SC-1 as its decision stays open until the maintainer confirms SC-1.

**Still open for the maintainer, as a decision and not as a verification item:** whether plain statuses such as that of SC-1 should count. Q3 in `tmp/parity-ledger-questionable-decisions.md` asks it and names SC-1. Nothing here says that they agreed.

One detail of the new sentence is narrower than the code: the gate also accepts an approval in the first cell of the row, as D-CPL1-03 allows. "Only when its row names the maintainer" would be exact.

### The new decision rule (90b2b7e)

| Trial | Result |
| --- | --- |
| `✓ Good`, `✓ Good.`, `-- Locked`, `-- Locked.` | Refused: names nobody |
| A plain status with an amendment only, also one that names the maintainer in the amendment | Refused |
| `(maintainer decision <date>)`, `(user decision <date>)`, `(confirmed by the maintainer <date>)`, `(maintainer review on <date>)`, and an agent decision that the maintainer confirmed | Accepted |
| `✓ User decided`, `✓ User accepted` | Accepted |
| A confirmation in the first cell, in a parenthesis or in the title, with a plain status | Accepted |
| First cell: agent only, no date, "not confirmed", "pending", "rejected" | Refused |
| `✓ User decided (not any more)` and `(no longer holds)`; `-- Locked (user review <date> did not confirm it)`; `... Amended <date>: it no longer holds` | Refused |
| A plain row titled "retired" or "dropped" | Refused (names nobody) |
| A second row with the ID inside emphasis signs, such as `_D-CPL-03_: build` (at 75147b5) | Refused (2 rows) |

**On the real table:** 930 IDs, 291 accepted. Each accepted ID has `✓ User ...` (3) or a dated maintainer or user approval, in the status (166) or in the first cell (122). 0 are accepted without one. 332 are refused because they name nobody, among them SC-1, APL-D1, and D-PL3-06. The one decision that the ledger cites, D-CPL-03, is accepted.

### The six fixes marked "requires human verification"

All six are still right for the fault that the review reported, and **none needs a human**. CR-01 keeps a small hole (W2) that no real row uses. WR-02, WR-03, WR-06, and WR-07 are unchanged.

### The judgment prohibitions

The four prohibitions in the plans are judgment items. These verdicts are mine and are not the maintainer's.

| Prohibition | Verdict | Evidence |
| --- | --- | --- |
| No open, deferred, declined, or not-applicable row shows as working or closed | Holds (command proof) | 0 of 35 rows in a wrong section. |
| Nothing is called a gap that the extension can build | Holds (command proof) | 0 gap rows. |
| The gate is not weakened to let a row pass | Holds (command proof) | Floors unchanged; 90b2b7e makes the gate stricter. |
| The gate takes no agent decision and no waiting decision as approval | **Holds now** | The class that no command could prove, a plain status, is refused. Each of the 291 accepted IDs names a maintainer or user approval. The gate takes that record at its word. |

The earlier flag on the fourth prohibition is withdrawn.

### Required Artifacts, Key Links, and Data Flow

Unchanged from the first run: 18 of 18 artifacts pass `verify.artifacts`, all key links verify, and the pages take every value from the ledger. 90b2b7e and 75147b5 change no script but `parity-evidence.mjs` and the header of `check-parity-ledger.mjs`.

### Six `shipped` rows against their cited scenarios

The ledger did not change. I read the steps and did not run them.

| Row | Do the cited scenarios test the claim? |
| --- | --- |
| `Stop`, `SubagentStop` | Yes. |
| `PreToolUse` | In part. "Change the input" is not cited. |
| `UserPromptSubmit` | In part. Only "block" is cited. |
| `SessionStart` | In part. Only `clear` and `fork` are cited. |
| `PreCompact` | In part. Only the manual trigger. I found no scenario that records trigger `auto`; the code and a unit test cover it. |

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| PLDG-01 | SATISFIED for the hook events | Complete only after Phase 2 (PLDG-03). |
| PLDG-02 | SATISFIED | Truths 2, 3, 9 to 17. |

No orphaned requirement.

### Advisory (New Scope, Unevidenced)

None.

### Anti-Patterns and Warnings

No `TBD`, `FIXME`, `XXX`, or `TODO` in the scripts or the ledger.

| Id | Where | Finding | Severity |
| --- | --- | --- | --- |
| W1 | `parity/hook-events.json` | Four rows cite scenarios that show only part of the sentence. Cite more, and add an automatic `PreCompact` run | Warning |
| W2 | `scripts/parity-evidence.mjs` | The reported wordings are now refused. Other words after an approval or after `✓ User` still pass: `-- Locked (maintainer review <date>, refused)`, `(maintainer decision <date> did not stand)`, `(... <date> no longer in force)`, `✓ User decided (user did not agree)`, `✓ User decided (settled autonomously)`, and an approved row titled "retired" or "dropped". None is in the real table. I no longer count `(maintainer decision <date>: drop it)`: it reads as a maintainer decision | Info |
| I1 | `package.json` | `npm run check:parity --closed`, without `--`, still exits 0 with an npm warning | Info |
| I2 | ROADMAP Phase 2 | The review left work for Phase 2 (the `cli.*` name rule, more code tables, a floor for lost areas, the 64 KB limit, one-implementation proofs). Put it into the Phase 2 context | Info |
| I3 | `Elicitation`, `WorktreeCreate` rows | Their notes name a part that no requirement covers | Info |

## Human Verification Required

None.

## Gaps Summary

No gap. The ledger of the 35 hook events, its two pages, and the gate do what the roadmap says. W1, W2, and the three notes do not block the phase.

---

_Verified: 2026-12-26_
_Verifier: Claude (gsd-verifier)_
