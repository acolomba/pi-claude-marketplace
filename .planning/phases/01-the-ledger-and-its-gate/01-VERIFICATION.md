---
phase: 01-the-ledger-and-its-gate
verified: 2026-12-26T08:30:00Z
status: human_needed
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
covered_digest: "v4:sha256:851c092500fcad0e11a40f91409d7f809f19ddf5dd10e230cc6f0d4f752181c9"
behavior_unverified: 0
overrides_applied: 0
deferred:
  - truth: "PLDG-01 in full: the ledger has a row for each Claude Code plugin capability, not only for the hook events"
    addressed_in: "Phase 2"
    evidence: "Phase 2 success criterion 1: 'Every row of the three FEATURES files and every verdict of STACK.md stands in the ledger with exactly one state'"
human_verification:
  - test: "Say whether a row of Key Decisions whose status is only `✓ Good` or `-- Locked`, with no author, counts as your approval (D-CPL1-03; Q3 in tmp/parity-ledger-questionable-decisions.md)."
    expected: "Either yes, and nothing changes; or no, and the gate asks for an author before Phase 2 adds `declined` rows."
    why_human: "No command can prove who stood behind such a row. Example: the gate accepts D-PL3-06 (status `✓ Good`), which 03-CONTEXT.md of plugin-lifecycle lists under 'Uncertain choices (for user review)'. No row of today's ledger rests on such a decision, so nothing in this phase is wrong today."
---

# Phase 1: The Ledger and Its Gate -- Verification Report

**Phase Goal:** A maintainer reads the state of a Claude Code capability in one ledger, and `npm run check` refuses a row that is not true. The hook events are the first area.
**Verified:** 2026-12-26
**Status:** human_needed (no gap; one policy question for the maintainer)
**Re-verification:** No -- initial verification

The phase goal is achieved for the hook events. All 19 must-haves hold, and I found no gap. The status is not `passed` only because one judgment prohibition has a part that no command can prove (see Human Verification Required). No code change is needed for it.

**Outside this run:** `npm run check`, `check:merge`, and cucumber. The orchestrator runs the full check and reports it apart from this report. I ran no scenario, so "a cited scenario passes" is not part of my evidence.

## How I checked

- I ran `npm run check:parity` (exit 0; with `CI=1` it prints `Parity gate passed.`) and `npm run check:parity:closed` (exit 1, exactly 19 findings, as expected).
- I planted my own faults in copies under `/tmp/claude-0/s/516178347256/scratchpad/verify1/` and ran the gate with `--root <copy>`: 69 trials of the success criteria and plan truths (0 unexpected), and 93 trials of the six review fixes (2 unexpected, both explained below), plus separate probes for holes.
- I read the real table of decisions through the reader of the gate.
- I planted nothing in the repository, committed nothing, and used no network. `git status` was clean before I wrote this report.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1: the page of the hook events gives for each of the 35 events its id, one state, the evidence, and the checked version | VERIFIED | `docs/parity/hook-events.md` holds 35 rows, each in the section of its state (checked row by row against the ledger). Each row has an evidence cell and `2.1.358` with a link to the source. |
| 2 | SC2: the check fails and names the row and the reason for each of the five faults | VERIFIED | Planted and refused: no state and unknown state; a renamed, deleted, mistyped, or doubled scenario; an unknown, waiting, agent-made, superseded, or doubled decision ID; a gap without `missing`, `package`, `version`, or `read`, and a version below the floor; a row against either code table, in both directions. |
| 3 | SC3: the check fails on an out-of-date page and on an `open` row whose requirement REQUIREMENTS.md does not hold | VERIFIED | Ledger changed without a render, page edited, page deleted, folder deleted, extra page, CRLF page, truncated page, `PHEV-99`, a removed requirement line, and a missing REQUIREMENTS.md: all refused. |
| 4 | SC4: a pull request that changes only the ledger runs the gate | VERIFIED | `ci.yml`: `pull_request.paths` holds `parity/**` and `docs/parity/**` (parsed as YAML); the `static` job has no `if` and runs `npm run check:static`, which holds `check:parity`. |
| 5 | The index page says what each state means and counts the rows; both pages say that they are generated | VERIFIED | `docs/parity/README.md`: seven states; 18, 1, 0, 2, 0, 0, 14. |
| 6 | Each state has one closed shape; `not-applicable` exists and no row uses it | VERIFIED | A field of another state is refused. 0 `not-applicable` rows. |
| 7 | 14 shipped, 1 shipped with a limit, 2 deferred, 18 open with the requirements of D-CPL1-09, and no gap | VERIFIED | Counted in `parity/hook-events.json`; each `open` requirement matches D-CPL1-09. |
| 8 | Each shipped sentence claims only what the extension also does | VERIFIED | Code and suite support the claimed parts I traced (six rows below). The citations show only part of some claims (warning W1). I could not read the web reference; a few sentences match the type texts in the local 2.1.358 binary. |
| 9 | `npm run check` and the commit hook run the gate | VERIFIED | `check` -> `check:merge` -> `check:static` -> `check:parity`. In a copy, `run-parallel.mjs check:parity` exited 1 on a planted fault. The `npm-check` pattern matches `parity/` and `docs/parity/`. |
| 10 | The gate compares both code tables; a table that is gone, computed, or empty exits 1 | VERIFIED | All three planted, plus a name hidden in a comment. |
| 11 | Duplicate ids, an empty ledger, wrong order, and a second render behave as planned; the gate only reads | VERIFIED | Duplicate across two files refused; no file, no rows, empty file refused; second render changes nothing; the scripts import no network module. |
| 12 | An event name counts only as a whole word | VERIFIED | `Stop` that cites a `StopFailure` scenario is refused. |
| 13 | A decision is evidence only when the maintainer or the user made or confirmed it; SC-1 is accepted | VERIFIED | Holds for `declined`, `deferred`, `not-applicable`, and limits. On the real table no accepted row is marked as waiting. See W2 and the human item. |
| 14 | An `open` row names an unchecked requirement; `--closed` gives 19 findings | VERIFIED | See trials and the run above. |
| 15 | A gap needs its four fields, and its version is not below the floor | VERIFIED | Also inside a limit. A correct gap row passes. |
| 16 | Each reader has a floor | VERIFIED | 869 scenarios, 0 decisions, and 0 requirements each exit 1. |
| 17 | A commit of only PROJECT.md or REQUIREMENTS.md runs `check:parity`, and Lint skips that hook | VERIFIED | The `parity` hook pattern matches exactly the two files; `lint.yml` has `SKIP: prettier,npm-check,parity`. Read from the config; I did not run `pre-commit` (it can need the network). |
| 18 | The header and the project documents say how the gate works and what a pass does not prove | VERIFIED | Header of `check-parity-ledger.mjs`; STACK, STRUCTURE, CONCERNS, `commands.md`, `committing/SKILL.md`. |
| 19 | Each rule refuses a planted fault, and no planted row is committed | VERIFIED | My own trials, not the SUMMARY; the ledger holds the 35 events only. |

**Score:** 19/19 truths verified (0 present, behavior-unverified)

### The six fixes marked "requires human verification"

My verdict: all six are right for the fault that the review reported. **None of them needs a human.** Two have a small hole that no real row or file uses today.

| Fix | Verdict | My trials | What is left |
| --- | --- | --- | --- |
| CR-01 (words that say a decision does not stand) | Right | 25 refusals and 10 controls, all as expected | W2: a few forms still pass |
| CR-02 (a row that the reader cannot read) | Right for the reported forms | 12 of 13 planted second rows refused, and 2 controls pass | W3: `_D-CPL-03_: build` is skipped in silence. An ID that stands after the first colon or parenthesis is not a second row; that is the limit in the header |
| WR-02 (name check for fields) | Right | 11 trials: other event, event without field, `StopFailure` for `Stop`, split over two scenarios, event not admitted, unknown event, controls for `*`, `async`, and a step table | The `cli.*` rule waits for Phase 2, as the review fix says |
| WR-03 (planned ids) | Right | Every id family of the research design passes; bad forms are refused. The one unexpected result came from two families that I made up (`env.`, `tool.`) | `variable.<UPPER_CASE>` with two parts would be refused; the research also writes `manifest.variable.*`, which passes |
| WR-06 (checked-off requirement) | Right | 11 trials: `[x]`, `[X]`, `*`, `+`, two lines, comments, ordered list, strikethrough, a comment that never closes | Nothing. Each odd form fails closed |
| WR-07 (scenario that never runs) | Right | 10 trials: no steps, no example row, tags of no profile, tags on `Examples`, one live and one dead cite, controls for `@builtin-only` and `@adapter-only` | Nothing |

### The judgment prohibitions

The four prohibitions in the plans are judgment items. These verdicts are mine and are not the maintainer's.

| Prohibition | Verdict | Evidence |
| --- | --- | --- |
| No open, deferred, declined, or not-applicable row shows as working or closed | Holds (command proof) | Each of the 35 rows stands in the section of its state; 0 in a wrong section. |
| Nothing is called a gap that the extension can build | Holds (command proof) | 0 gap rows. |
| The gate is not weakened to let a row pass | Holds (command proof) | Floors are 1000, 100, and 1 as first committed; no exempt list and no skipped rule in the scripts. |
| The gate takes no agent decision and no waiting decision as approval | Holds for every decision that names its author or says that it waits. **Not provable** for a plain status with no author | 302 IDs refused and 623 accepted on the real table. 382 of the 511 accepted rows have only `✓ Good` or `-- Locked` (with or without an amendment note). unverified-prohibition -- human review recommended. |

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `parity/hook-events.json` | VERIFIED | 35 rows; read by the gate and the renderer |
| `docs/parity/hook-events.md`, `docs/parity/README.md` | VERIFIED | Equal to the render of the ledger |
| `scripts/parity-ledger.mjs`, `parity-evidence.mjs`, `parity-pages.mjs` | VERIFIED | Imported and used |
| `scripts/check-parity-ledger.mjs`, `render-parity-ledger.mjs` | VERIFIED | Wired to `check:parity`, `check:parity:closed`, `parity:render` |
| Changed `package.json`, `ci.yml`, `lint.yml`, `.pre-commit-config.yaml`, PROJECT.md (SC-1), documents and skills | VERIFIED | Read and checked |

`gsd-tools query verify.artifacts` passes 18 of 18 across the three plans.

### Key Link Verification

`gsd-tools query verify.key-links`: all links of the three plans verified. The trials exercise them too (a changed code table, ledger, page, scenario, decision, or requirement changes the result of the gate).

### Data-Flow Trace (Level 4)

The pages take every value from the ledger: a changed ledger makes the pages stale, and a render in a copy of the real ledger gives the committed bytes. The gate reads scenarios, decisions, requirements, floors of `package.json`, and code tables from the real files. No static stand-in found.

### Behavioral Spot-Checks and Probes

The trials above are the behavioral checks. The phase declares no `probe-*.sh`. Also run: `eslint scripts --max-warnings 0` (pass) and Prettier over the ledger and the parity scripts (pass).

### Six `shipped` rows against their cited scenarios

I read the scenario steps. I did not run them.

| Row | Do the cited scenarios test the claim? |
| --- | --- |
| `Stop` | Yes. Two blocking hooks; their reasons reach the model and the run goes on. |
| `SubagentStop` | Yes. A real background and a real foreground child; a block runs the child once more. |
| `PreToolUse` | In part. Block and input are shown. "Change the input" is not cited; `tool-use.feature` tests it elsewhere. |
| `UserPromptSubmit` | In part. Only "block". "Add context" is tested in `additional-context.feature`, not cited. |
| `SessionStart` | In part. Only `clear` and `fork`. Start, resume, compact, and "adds output to the context" are tested in other scenarios, not cited. |
| `PreCompact` | In part. Only the manual trigger. I found no scenario in the suite that records a `PreCompact` run with trigger `auto`. The code maps `threshold` and `overflow` to `auto`, and a unit test covers that. |

No claim of these rows is false. `SessionEnd`, which I also read, is supported.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| --- | --- | --- | --- |
| PLDG-01 | 01-01, 01-02, 01-03 | SATISFIED for the hook events | Truths 1, 5 to 8. "Each capability" is complete only after Phase 2 (PLDG-03), so consider leaving the box unchecked until then. |
| PLDG-02 | 01-01, 01-02, 01-03 | SATISFIED | Truths 2, 3, 9 to 17. The code comparison covers the two event tables; no other area has rows yet. |

No orphaned requirement: REQUIREMENTS.md maps only these two to Phase 1.

### Anti-Patterns and Warnings

No `TBD`, `FIXME`, `XXX`, `TODO`, or placeholder in the scripts or the ledger.

| Id | Where | Finding | Severity |
| --- | --- | --- | --- |
| W1 | `parity/hook-events.json` | `SessionStart`, `PreToolUse`, `UserPromptSubmit`, and `PreCompact` cite scenarios that show only part of the sentence, while the page says "the behavioral scenarios of the row run it". Cite more scenarios, and add an automatic `PreCompact` run | Warning |
| W2 | `scripts/parity-evidence.mjs` | These still pass as approved: `✓ User decided (not any more)`, `-- Locked (user review 2026-11-06 did not confirm it)`, `-- Locked. Amended 2026-12-25: it no longer holds`, and a row titled "retired" or "dropped". None is in the real table. A narrow fix: refuse an unknown detail after `✓ User`, and need `,`, `;`, `:`, or the end after the date of an approval | Warning |
| W3 | `scripts/parity-evidence.mjs` | A second decision row that writes the ID as `_D-CPL-03_` is not read and not refused | Info |
| I1 | `package.json` | `npm run check:parity --closed`, without `--`, still exits 0 and prints an npm warning. `check:parity:closed` is the right form and is documented | Info |
| I2 | ROADMAP Phase 2 | The review left work for Phase 2 (the `cli.*` name rule, more code tables, a floor for lost areas, the 64 KB limit, one-implementation proofs). The Phase 2 text does not name it; put it into the Phase 2 context | Info |
| I3 | `Elicitation`, `WorktreeCreate` rows | Their notes name a part that no requirement covers. Phase 2 success criterion 3 should collect these | Info |

## Human Verification Required

### 1. Plain status with no author

**Test:** Say whether a row of Key Decisions whose status is only `✓ Good` or `-- Locked` counts as your approval.
**Expected:** Yes (no change), or no (the gate asks for an author before Phase 2 adds `declined` rows).
**Why human:** No command can prove who stood behind such a row. D-CPL1-03 chose "yes" during an autonomous run, and Q3 of `tmp/parity-ledger-questionable-decisions.md` already puts it to you. One example: the gate accepts D-PL3-06, which the plugin-lifecycle phase listed for user review, and its row says only `✓ Good`. No row of today's ledger depends on such a decision.

## Gaps Summary

No gap. The ledger of the 35 hook events, its two pages, and the gate do what the roadmap says. The gate runs in `npm run check`, in the commit hook, and in CI.

---

_Verified: 2026-12-26_
_Verifier: Claude (gsd-verifier)_
