---
phase: 03-release-check
verified: 2026-12-27T15:42:43Z
status: passed
score: 12/12 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files:
  - ".agents/skills/claude-code-compat-research/SKILL.md"
  - ".github/workflows/canary-claude-code.yml"
  - ".github/workflows/ci.yml"
  - ".planning/phases/03-release-check/03-01-PLAN.md"
  - ".planning/phases/03-release-check/03-01-SUMMARY.md"
  - ".planning/phases/03-release-check/03-02-PLAN.md"
  - ".planning/phases/03-release-check/03-02-SUMMARY.md"
  - ".planning/phases/03-release-check/03-03-PLAN.md"
  - ".planning/phases/03-release-check/03-03-SUMMARY.md"
  - ".pre-commit-config.yaml"
  - "package.json"
  - "scripts/check-claude-code-release.mjs"
  - "scripts/check-parity-ledger.mjs"
  - "scripts/claude-code-download.mjs"
  - "scripts/claude-code-families.mjs"
  - "scripts/claude-code-pages.mjs"
  - "scripts/claude-code-release.json"
  - "scripts/claude-code-report.mjs"
  - "scripts/claude-code-types.mjs"
  - "scripts/parity-ledger.mjs"
covered_digest: "v4:sha256:d05118f9b5db26e0634cec596010c72b3b97bbed2e81231ee51e21847f0ffde2"
re_verification:
  previous_status: human_needed
  previous_score: 12/12
  gaps_closed:
    - "The human item: the maintainer accepted on 2026-12-27 that the 147 settings with one common reason have no row (Q24, D-CPL-09)"
  gaps_remaining: []
  regressions: []
---

# Phase 3: Release Check Verification Report

**Phase Goal:** A maintainer learns from a red run that a new Claude Code release has a plugin capability that the ledger does not hold.
**Verified:** 2026-12-27T15:42:43Z at commit `279197a`
**Status:** passed
**Re-verification:** Yes, after the answer of the maintainer and after Phase 4

All 12 truths hold at this commit. The one open item was a judgment of the maintainer, and the answer is recorded. I found no gap and no regression.

## What Changed Since the Last Report

The last report was made at `0d3fb4e`.

| Change                                              | Effect on this phase                                                                                                                                                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The answer to the open item                         | Closes it. See "The Closed Item"                                                                                                                                                                                 |
| `parity/*.json` and the pages under `docs/parity/`  | 1,384 rows, 5 more than before: `CLAUDE_CODE_DISABLE_LEGACY_MODEL_REMAP` and the four `ANTHROPIC_DEFAULT_*_MODEL` variables. No row is gone. Rows changed their state after decisions of the maintainer (truth 10) |
| `scripts/check-parity-ledger.mjs`                   | One number: the floor of `settings-and-variables` went from 113 to 118, for the 5 rows                                                                                                                           |
| `.github/workflows/ci.yml`                          | One time limit of the integration tests. The list of build inputs did not change                                                                                                                                 |
| `STACK.md`                                          | One new line, about `CLAUDE_CODE_SUBAGENT_MODEL`. The lines about the release check stand                                                                                                                                         |
| The scripts, the data, and the workflow of the check | None. `git diff 0d3fb4e HEAD` is empty for each `scripts/claude-code-*` file, `check-claude-code-release.mjs`, `parity-ledger.mjs`, `canary-claude-code.yml`, `package.json`, and the skill                        |

## The Release Check at This Commit

`npm run check:claude-code-release` ran against the network at 15:40 UTC and ended with exit code 0. It printed 439 rows that nothing compares, 28 families, and this first line:

```text
Claude Code 2.1.358 with the Agent SDK 0.3.358: 0 finding(s). The baseline is Claude Code 2.1.358, read on 2026-12-26.
```

The newest release is still the release of the baseline, so the run has no part about a newer changelog and no note to raise the baseline. A second run kept the sources for the trials below and printed the same.

## The Closed Item

The last report asked for a yes or a no to the group of `scripts/claude-code-release.json` with the reason "the setting neither names nor limits a part of a plugin". The question to the maintainer (Q24) gave the number, the reason, the file with the names, and the fact that the agents read only about 40 entries closely. The maintainer answered "sounds good" on 2026-12-27, and D-CPL-09 in `.planning/PROJECT.md` records it.

The group is the one that the maintainer accepted: `scripts/claude-code-release.json` did not change, and the group holds 147 names. The answer covers the doubtful names of the last report too. I read some more of the entries in the settings reference, and none names or limits a part of a plugin.

## Goal Achievement

### Observable Truths

| #   | Truth                                                                                                                                                 | Status   | Evidence at `279197a`                                                                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A maintainer starts the check by hand, it also runs on a schedule, and it is green with the release that the ledger was checked against (criterion 1) | VERIFIED | Exit 0 with 2.1.358. The workflow has `schedule` and `workflow_dispatch`. It has not run on GitHub yet, because it is not on the default branch                                                                                                                                                                                                                      |
| 2   | A missing or an additional capability is red and named (criterion 2)                                                                                  | VERIFIED | Trials: without the row `hook.event.Setup` the run is red and names it. An invented event, an invented variable, a new event in the types, and a new setting in the types are red and named                                                                                                                                                                          |
| 3   | An extraction that returns nothing or loses its place is red, in other words than a missing row (criterion 3)                                         | VERIFIED | Trials: an empty page, a missing page, a renamed heading, an empty `HOOK_EVENTS`, a table cut in half, and a wrong checksum each say "The check could not read" with the place and the families. The five of them that I tested for it hold no "The ledger lacks a row for"                                                                                             |
| 4   | Each capability that the first run finds and the ledger lacked has a row with a state before Phase 4 starts (criterion 4)                             | VERIFIED | All 42 rows of this phase still stand, each with one state. Without `autoMemoryEnabled`, `env`, `sandbox`, or `ultracode` the run is red and names the setting                                                                                                                                                                                                       |
| 5   | A changed type or comment of a covered name is red with both texts, and a newer release with no difference is green                                   | VERIFIED | Trials with a made-up release 2.1.359: a changed type of `autoMemoryEnabled` is red with "was" and "is". The release with no change is green and says that the baseline can be raised                                                                                                                                                                                 |
| 6   | An SDK older than the newest Claude Code is red with its own message                                                                                  | VERIFIED | Trial: "Run the check again later". A newest release before the baseline has a message of its own too                                                                                                                                                                                                                                                                |
| 7   | Requests go only to three hosts, carry only an address, and nothing of a package runs                                                                 | VERIFIED | Read again: one `fetch`, with no header, behind a list of three hosts that also holds for a redirect. The saved sources of my run come from these three hosts. No code starts a process or imports a download                                                                                                                                                        |
| 8   | No text of a download reaches the log as a command or the summary as HTML or Markdown                                                                 | VERIFIED | Trial: a changelog line with `::error::`, `##[error]`, an `<img>`, and a link stands in the summary with each sign written as a number                                                                                                                                                                                                                               |
| 9   | The workflow runs weekly, by hand, and for a change of the check, with `contents: read`, and is no part of `check`, `ci.yml`, or `publish.yml`        | VERIFIED | The file did not change. Of all workflows, only `canary-claude-code.yml` names the check, and no other npm script starts it                                                                                                                                                                                                                                          |
| 10  | The new rows have states, no state that only the maintainer sets, and the gate counts them                                                            | VERIFIED | At the end of the phase, no row of the 42 had such a state. Now 11 of them are `not-applicable` by D-CPL-07, after the answer of the maintainer, 25 are open, 3 shipped, and 3 shipped-with-limit. All 119 rows with `not-applicable` stood in the list that the maintainer accepted. The floor is 118 and equals the rows                                              |
| 11  | Each accepted difference has a true reason, and a stale entry is a finding                                                                            | VERIFIED | The maintainer accepted the one reason that rested on a sample. Trials: a name taken out of the group is red, the whole group taken out gives 147 findings, an invented entry is stale, and so is an entry whose stand-in row is gone                                                                                                                                |
| 12  | Each report counts the rows that nothing compares, the header states the limits, and the skill says what to do with each finding                      | VERIFIED | The report counts 439 of 1,384. The header and the skill did not change                                                                                                                                                                                                                                                                                              |

**Score:** 12/12 truths verified (0 present, behavior-unverified)

### Behavioral Spot-Checks

The release check has no unit tests in the repository, by the rule that a gate's run over the real tree is its only committed proof. So the trials stand in for them. Each ran the script of this checkout with `--root` and `--sources` on a copy in a scratch folder.

| Behavior                    | Command                             | Result                                          | Status              |
| --------------------------- | ----------------------------------- | ----------------------------------------------- | ------------------- |
| Green on the newest release | `npm run check:claude-code-release` | exit 0, 0 findings                              | PASS                |
| Parity gate                 | `npm run check:parity`              | exit 0                                          | PASS                |
| Closed form                 | `npm run check:parity:closed`       | exit 1, 878 rows and limits that still wait     | PASS (expected red) |
| 28 trials                   | scratch copies                      | 4 expected greens, 24 planted faults red        | PASS                |

One trial first failed my own expectation. I had added an event to the list of the SDK without its input type. The run was red with "holds no BrandNewHookInput", which is right for a broken types file. With the type, the run named the new event and its new field.

I ran no suite, no ESLint, no type check, and no `lint:workflows`, because a full check ran in this checkout at the same time. I planted no fault in the repository.

### Required Artifacts and Key Links

All 20 artifacts of the three plans exist and pass. Of the 13 key links, 12 pass. The last one wants the text `["settings-and-variables", 105]`. The floor is 118 now, because rows were added after that plan. The link itself, a floor that equals the rows of the area, holds.

### Requirements Coverage

| Requirement | Source Plan         | Description                                                                                                                          | Status    | Evidence                                                  |
| ----------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------- |
| PLDG-04     | 03-01, 03-02, 03-03 | A scheduled check turns red on a capability that the ledger does not hold or that the release lost, and fails on an empty extraction | SATISFIED | Truths 1 to 6. The schedule starts to run after the merge |

No requirement of Phase 3 is without a plan. `.planning/REQUIREMENTS.md` still calls PLDG-04 pending, and it can be set to complete now.

### Judgment Prohibitions

| Plan  | Prohibition                                                                                     | Verdict                    | Evidence                                                                                                                                   |
| ----- | ----------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 03-01 | No green run when a source could not be read, and no lost source worded as a missing row        | Held                       | Trials of truth 3. A lost changelog is a note by design                                                                                    |
| 03-01 | Nothing of a downloaded package runs                                                            | Held                       | Code read again                                                                                                                            |
| 03-01 | No request names this project or a person                                                       | Held                       | The one `fetch` call passes no header                                                                                                      |
| 03-02 | No row is shipped unless a cited scenario fails without the capability                          | Held, by reading           | The six `--scope` rows have the state that they had. The last report read their scenarios, and the gate still finds them. I ran none       |
| 03-02 | No state that only the maintainer sets                                                          | Held                       | The 11 changed rows follow a decision of the maintainer                                                                                    |
| 03-03 | No green run through a lower floor, a left-out family, or an exception whose reason is not true | Resolved by the maintainer | D-CPL-09 (Q24). No floor went down and no family is gone: the scripts did not change, and the report lists 28 families                      |
| 03-03 | No green run presented as a comparison of rows that it did not compare                          | Held                       | The report counts the 439 rows and the parts                                                                                               |

### Limits That the Run Keeps

These are decided in `03-CONTEXT.md` or written in the header of the script, so none is a gap.

- A new variable never turns the run red (`env.var` and `hook.env` are compared in one direction).
- A removed tool is not seen.
- 439 rows are compared with nothing, and 45 more only as a part of a name.
- A name with no row and no `standsIn` gets no comparison of its text. This holds for the 147 settings: a trial that changed the type of `cleanupPeriodDays` stayed green.
- A new field of a tool that the hooks page holds in prose only is not seen.

### Advisory (New Scope, Unevidenced)

None.

### Anti-Patterns Found

| File                                                                              | Pattern                               | Severity | Impact                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md` | "refuses 1045 rows and limits today" | Info     | The gate refuses 878 now. The head of the list says that its sections stand as they were written before the answers, so no reader is misled. No gate reads it |

### What This Report Covers

`covered_files` leaves out the ledger files, their pages, the documents of the project, and the maintainer's list. Later phases change the states of rows by routine. What this phase says about the ledger is that the rows were there before Phase 4. Two covered scripts keep that true: the gate refuses an area with fewer rows than its floor, and the release check names a missing row. `package.json` and `ci.yml` are covered, because truths 1 and 9 rest on them. So a new version number makes this report stale.

### To Look At on the Pull Request

No criterion rests only on these, so none is a human check that stops the phase.

- The run of "Canary (Claude Code release)" for the pull request.
- After the merge, one start by hand from the default branch. GitHub reads `schedule` and `workflow_dispatch` from there only.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-27T15:42:43Z_
_Verifier: Claude (gsd-verifier)_
