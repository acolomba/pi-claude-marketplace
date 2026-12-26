---
phase: 01-the-ledger-and-its-gate
verified: 2026-12-26T08:33:20Z
status: human_needed
score: 18/19 must-haves verified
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
covered_digest: "v4:sha256:e81854d2e495d6ce055998a01f710ef298957fca2fb0f51d6fd33eccbf1dc892"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 19/19
  gaps_closed: []
  gaps_remaining: []
  regressions:
    - "The clause 'the gate accepts SC-1' of plan 01-02 no longer holds. Commit 90b2b7e made the gate refuse a plain status on purpose."
deferred:
  - truth: "PLDG-01 in full: the ledger has a row for each Claude Code plugin capability, not only for the hook events"
    addressed_in: "Phase 2"
    evidence: "Phase 2 success criterion 1: 'Every row of the three FEATURES files and every verdict of STACK.md stands in the ledger with exactly one state'"
human_verification:
  - test: "Decide about SC-1. Plan 01-02 says that the gate accepts it. Its row says only `✓ Good`, so the gate now refuses it (D-CPL1-03 as amended on 2026-12-26)."
    expected: "Either confirm SC-1 (add `(maintainer decision <date>)` after `✓ Good` in its row), and the gate accepts it again; or accept that the gate refuses it until you confirm it, and record the override that this report suggests."
    why_human: "A command shows that SC-1 is refused. Only the maintainer can confirm a decision, or accept that a planned must-have was replaced."
---

# Phase 1: The Ledger and Its Gate -- Verification Report

**Phase Goal:** A maintainer reads the state of a Claude Code capability in one ledger, and `npm run check` refuses a row that is not true. The hook events are the first area.
**Verified:** 2026-12-26, at commit 90b2b7e
**Status:** human_needed (no code gap; one decision for the maintainer)
**Re-verification:** Yes -- after commit 90b2b7e changed the decision rule

The phase goal is achieved for the hook events. 18 of 19 must-haves hold as written. One does not: the gate now refuses SC-1, which plan 01-02 says it accepts. This follows from the stricter rule of 90b2b7e, so no code change is owed. The maintainer has not answered the question behind that rule.

Two things that the commit meant to handle are not fully handled (W2 and W3 below). Neither touches a row of the real table.

**Outside this run:** `npm run check`, `check:merge`, and cucumber. The orchestrator runs the full check and reports it apart from this report. I ran no scenario, so "a cited scenario passes" is not part of my evidence.

## How I checked

- `npm run check:parity` passes. `npm run check:parity:closed` exits 1 with exactly 19 findings.
- New rule: 54 trials in a copy under `/tmp/claude-0/s/516178347256/scratchpad/verify1/`, plus 11 probes. 47 trials were as expected. 6 show the hole W3. 1 expectation was my own mistake (a confirmation in the text of a decision is correctly not read).
- Success criteria and plan truths: the 69 trials again, with SC-1 now expected to be refused. 0 unexpected.
- Review fixes CR-01 and CR-02: 47 trials again, 1 unexpected (W3). The trials for WR-02, WR-03, WR-06, and WR-07 are from the first run; 90b2b7e does not touch that code.
- I read the real table of decisions through `readDecisions` and `decisionProblem`.
- `eslint scripts --max-warnings 0` and Prettier over the two changed scripts pass.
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
| 13 | A decision is evidence only when the maintainer or the user made or confirmed it (D-CPL1-03), **and the gate accepts SC-1** (plan 01-02) | UNCERTAIN (second part not met as written) | First part: holds, and better than before (see below). Second part: SC-1 has the status `✓ Good`, and the gate says "does not say that the maintainer made or confirmed it". The two parts now contradict each other, and the code follows the later one. |
| 14 | An `open` row names an unchecked requirement; `--closed` gives 19 findings | VERIFIED | Run above. |
| 15 | A gap needs its four fields, and its version is not below the floor | VERIFIED | Also inside a limit. |
| 16 | Each reader has a floor | VERIFIED | 869 scenarios, 0 decisions, and 0 requirements each exit 1. |
| 17 | A commit of only PROJECT.md or REQUIREMENTS.md runs `check:parity`, and Lint skips that hook | VERIFIED | Read from the config; I did not run `pre-commit`. |
| 18 | The header and the project documents say how the gate works and what a pass does not prove | VERIFIED | The header of `check-parity-ledger.mjs` states the new rule. No file under `.planning/codebase` or the skills states the old one. See W4 for 01-CONTEXT.md. |
| 19 | Each rule refuses a planted fault, and no planted row is committed | VERIFIED | My own trials; the ledger holds the 35 events only. |

**Score:** 18/19 truths verified (0 present, behavior-unverified)

**Suggested override** for truth 13, if you accept the change. I have not added it.

```yaml
overrides:
  - must_have: "A decision is evidence only when the maintainer or the user made or confirmed it, and the gate accepts SC-1"
    reason: "D-CPL1-03 was amended on 2026-12-26: a plain status names nobody, so SC-1 is refused until the maintainer confirms it"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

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
| `_**D-CPL-03**_`, `_D-CPL-03: build_`, `_D-CPL-03 superseded_` as a second row | Refused (2 rows) |
| `_D-CPL-03_: build` as a second row | **Accepted. Not handled (W3).** |

**On the real table:** 930 IDs, 291 accepted. Each accepted ID has `✓ User ...` (3) or a dated maintainer or user approval, in the status (166) or in the first cell (122). 0 are accepted without one. 332 are refused because they name nobody, among them SC-1, APL-D1, and D-PL3-06. The one decision that the ledger cites, D-CPL-03, is accepted.

### The six fixes marked "requires human verification"

All six are still right for the fault that the review reported, and **none needs a human**. CR-01 and CR-02 keep small holes (W2, W3) that no real row uses. WR-02, WR-03, WR-06, and WR-07 are unchanged.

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

Unchanged from the first run: 18 of 18 artifacts pass `verify.artifacts`, all key links verify, and the pages take every value from the ledger. 90b2b7e changes only `parity-evidence.mjs` and the header of `check-parity-ledger.mjs`.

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
| W3 | `scripts/parity-evidence.mjs` | **Not fixed.** `_D-CPL-03_: build` as a second row is still skipped in silence, and the gate passes. The commit strips only the leading `_`. The closing `_` is a word character, so both ID patterns reject the ID. Fix that I tried in a copy: end `LEADING_IDS` with `(?![A-Za-z0-9./-])`, and make `ANY_ID` `(?<![A-Za-z0-9-])` + ID + `(?![A-Za-z0-9-])`. The real ledger still passes, and the second row is refused. No real row is written in this form | Warning |
| W4 | `01-CONTEXT.md` line 63 | It still says that a plain `✓ Good` or `-- Locked` "counts as approved". Line 60 says the opposite. A later phase can read the wrong one | Warning |
| I1 | `package.json` | `npm run check:parity --closed`, without `--`, still exits 0 with an npm warning | Info |
| I2 | ROADMAP Phase 2 | The review left work for Phase 2 (the `cli.*` name rule, more code tables, a floor for lost areas, the 64 KB limit, one-implementation proofs). Put it into the Phase 2 context | Info |
| I3 | `Elicitation`, `WorktreeCreate` rows | Their notes name a part that no requirement covers | Info |

## Human Verification Required

### 1. SC-1 and the stricter rule

**Test:** Decide whether to confirm SC-1, or to accept that the gate refuses it.
**Expected:** Either add `(maintainer decision <date>)` to the status of SC-1 in PROJECT.md, or record the override above.
**Why human:** Only the maintainer can confirm a decision or accept a replaced must-have. The same answer can cover the other plain rows (Q3 in `tmp/parity-ledger-questionable-decisions.md`).

## Gaps Summary

No code gap. The ledger of the 35 hook events, its two pages, and the gate do what the roadmap says. The stricter rule fails closed: a wrong refusal is loud and keeps a row open. One planned must-have is replaced and waits for the maintainer. W3 and W4 are small and worth fixing before Phase 2.

---

_Verified: 2026-12-26_
_Verifier: Claude (gsd-verifier)_
