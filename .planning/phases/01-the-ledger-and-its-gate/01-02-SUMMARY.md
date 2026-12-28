---
phase: 01-the-ledger-and-its-gate
plan: "02"
subsystem: infra
tags: [parity-ledger, ci, static-check, gherkin, pre-commit]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate with its shape, order, code table, and page rules"
provides:
  - "The gate checks the scenarios, the decision, the requirement, and the gap version of each row and each limit"
  - "The flag --closed, for the audit of a milestone"
  - "The pre-commit hook parity, for a commit of only PROJECT.md or REQUIREMENTS.md"
  - "The decision ID SC-1"
affects: [the documents that describe the gates, the ledger areas of the other phases, the milestone audit]

actuals:
  tokens: 8450
  tasks: 3
  commits: 2
  plan_head_before: 3f5ea5bbc93fa2aecdd946d7ab6f9deeadea1ede
  plan_head_after: 92ba57bee78db5639ca59b454733343080b8f131

tech-stack:
  added: []
  patterns:
    - "Each reader of evidence throws below a floor, so a broken reader cannot let a row pass"
    - "A decision counts only with a known wording of approval. The gate quotes a status that it does not know"

key-files:
  created: []
  modified:
    - scripts/parity-evidence.mjs
    - scripts/check-parity-ledger.mjs
    - .planning/PROJECT.md
    - .pre-commit-config.yaml
    - .github/workflows/lint.yml

key-decisions:
  - "A name of one word counts only as Claude Code writes it, so the word stop is no evidence for Stop"
  - "A status that says superseded, reversed, or deferred is refused also when it names an approval of the maintainer"

patterns-established:
  - "The trials of a gate run in a copy outside the worktree, and only their output is committed"

requirements-completed: [PLDG-01, PLDG-02]

coverage:
  - id: D1
    description: "The gate refuses a row or a limit whose scenario, decision, requirement, or gap version does not hold today"
    requirement: PLDG-02
    verification:
      - kind: manual_procedural
        ref: "81 trials with planted faults in a copy outside the worktree, 0 unexpected"
        status: pass
      - kind: other
        ref: "CI=1 npm run --silent check:static"
        status: pass
    human_judgment: false
  - id: D2
    description: "The gate takes no decision of an agent and no waiting decision as the approval of the maintainer"
    requirement: PLDG-02
    verification:
      - kind: other
        ref: "the count of the judged IDs: 628 accepted, 297 refused, 5 in two rows"
        status: pass
    human_judgment: true
    rationale: "The statuses are prose. A reviewer must agree that a plain status with no author counts as approved."
  - id: D3
    description: "A commit of only PROJECT.md or REQUIREMENTS.md runs the gate, and the Lint workflow skips the hook"
    requirement: PLDG-02
    verification:
      - kind: other
        ref: "pre-commit run parity --files .planning/PROJECT.md"
        status: pass
    human_judgment: false

duration: 15min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 02: The evidence of a row Summary

**The parity gate now looks up each scenario, decision, requirement, and gap version that a row cites, and a small commit hook runs it when only a planning file changes.**

## Accomplishments

- A row that cites evidence that does not hold today makes `npm run check` fail. The finding names the row and the reason. The same rules hold for each limit.
- `node scripts/check-parity-ledger.mjs --closed` refuses the 18 open rows and the limit of `Notification`: 19 findings.
- The row about the two scopes has the ID SC-1, and the gate accepts it.
- The hook `parity` runs the gate for a commit of only `PROJECT.md` or `REQUIREMENTS.md`.
- All 35 rows of the ledger pass unchanged.

## Task Commits

1. **Task 1: the evidence of a row** - `9c8afc8` (ci)
2. **Task 2: the hook for the two planning files** - `92ba57b` (ci)
3. **Task 3: the trials** - no code change was needed. The commit of this file holds their output.

## How the gate judges the decision IDs

| Class | IDs |
| --- | --- |
| Accepted | 628 |
| Refused | 297 |
| Stand in two rows, so refused too | 5 |

The refused IDs: 108 were made by an agent and nobody confirmed them, 72 wait for the review, 46 were superseded, reversed, or deferred, 2 were superseded in part, 51 have a status that the gate does not know, and 18 have no status. These are the numbers that the plan expects.

I also read the status and the note of each accepted row in a list, grouped by wording. Three points for a reviewer:

- D-CF1-09 and D-PG1-15 are accepted, although a later decision replaced a part of each. For D-CF1-09, only the text of the decision says so. For D-PG1-15, the note after its ID says so, but the approval in its last cell wins, as D-CPL1-03 asks.
- The status of D-PG10-01 says that a request to Pi was withdrawn. The decision itself stands, so the gate accepts it.
- "Operator decision" (D-PS-02) and "merged by the maintainer" (D-BND-01 and three more) are no wordings that D-CPL1-03 names, so these five IDs are refused.

## Changes against the prepared copy

I kept what the plan before this one landed, and took over only the additions. I read each function and ran the readers on made-up statuses, tables, and feature files. This is what I changed:

| Place | Fault in the copy | Correction |
| --- | --- | --- |
| `decisionProblem` | `-- Locked (maintainer decision <date>; superseded by D-X)` was accepted | The words superseded, reversed, and deferred refuse a decision wherever they stand in the last cell |
| `decisionProblem` | A plain status followed by "settled autonomously", or by "made by an agent", was accepted | The gate reads the text after a plain status for an agent too |
| `decisionProblem` | A note with an approval and a part that still waits was accepted, because the approval was tested first | A decision that waits is refused first |
| `decisionProblem` | "by the planner", "agent decision", and "awaiting review" were no known words | They are now |
| `decisionProblem` | `-- Locked (user decision <date>) and (settled autonomously)` was read as one approval | The parenthesis must be balanced, so this status is not known |
| `originNote`, which was `leadingParenthesis` | In the form `**D-90-05: a title** (...)`, the note was not read. An agent named there went unseen. | The note after a title in bold is read too. No row of today changes its result |
| `numberedIds` | A range such as `D-06-06a..08` ended the gate with a message about an iterator. The last ID of a range over two families was lost. | The gate reads the first and the last ID, and an ID between them is refused |
| `readScenarios` | A feature file that does not parse gave an error with no file name | The message names the file |
| `holdsName` | The lower-case form of a one-word name counted, so the word "stop" was evidence for `Stop`. Of the 21 scenarios that name `StopFailure`, 5 passed for `Stop` only in this way. | Only a name of several words has a split form. An underscore is now part of a word, so `session` does not match `session_id` |
| `gapProblems` | With no `peerDependencies` at all, the gate ended with an error of Node | It gives the finding about the floor |
| Header of the gate | It said that a replaced decision passes "when its own row does not say so", but D-PG1-15 says so in its text | It names the two places that the gate reads |

The copy also still had the old event rule, which asks for no row for an event that only the table of admitted events holds. I did not take that over.

None of these changes moved the count of 628, 297, and 5.

## The trials

The driver came from the preparation of this plan, with 71 trials. All 71 were as expected with no change to an expectation, so no message that plan 01-01 changed made a trial differ. I added ten trials for the corrections above and for rules that had no trial of their own: a declined row, a not-applicable row, and a limit with a decision that does not count. Each planted fault gives one finding, except where one fault makes several rows wrong. The driver shortens an output of more than four lines and says how many lines it left out.

The whole output of the last run, on the tree of `92ba57b`:

```text
## nothing planted (exit 0): as expected
Parity gate passed.
## nothing planted, started from another folder (exit 0): as expected
Parity gate passed.
## a row with no state (exit 1): as expected
parity/hook-events.json: hook.event.Stop: has no state. The states are "open", "shipped-with-limit", "gap", "deferred", "declined", "not-applicable", "shipped"
Parity gate failed with 1 finding(s).
## a state that does not exist (exit 1): as expected
parity/hook-events.json: hook.event.Setup: has the state "gap-pi", which does not exist. The states are "open", "shipped-with-limit", "gap", "deferred", "declined", "not-applicable", "shipped"
Parity gate failed with 1 finding(s).
## a field that the state does not have (exit 1): as expected
parity/hook-events.json: hook.event.Stop: has "requirement", which does not belong there
Parity gate failed with 1 finding(s).
## a shipped row with no scenarios (exit 1): as expected
parity/hook-events.json: hook.event.Stop: lacks "scenarios"
Parity gate failed with 1 finding(s).
## a shipped row with an empty list (exit 1): as expected
parity/hook-events.json: hook.event.Stop: scenarios is empty
Parity gate failed with 1 finding(s).
## an open row with no requirement (exit 1): as expected
parity/hook-events.json: hook.event.Setup: lacks "requirement"
Parity gate failed with 1 finding(s).
## a deferred row with no decision (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: lacks "decision"
Parity gate failed with 1 finding(s).
## a not-applicable row with no reason (exit 1): as expected
parity/hook-events.json: hook.event.Setup: lacks "why"
Parity gate failed with 1 finding(s).
## a row with no version (exit 1): as expected
parity/hook-events.json: hook.event.Stop: lacks "claudeCode"
Parity gate failed with 1 finding(s).
## a version of two numbers (exit 1): as expected
parity/hook-events.json: hook.event.Stop: claudeCode is not a version of three numbers, such as 2.1.358
Parity gate failed with 1 finding(s).
## a source that is a word (exit 1): as expected
parity/hook-events.json: hook.event.Stop: source is not a docs URL, "sdk.d.ts#<type>", or "binary:<text>"
Parity gate failed with 1 finding(s).
## a capability of two lines (exit 1): as expected
parity/hook-events.json: hook.event.Stop: capability is not one line of text
Parity gate failed with 1 finding(s).
## a row that is a text (exit 1): as expected
parity/hook-events.json: row 4: is not an object
hook.event.Elicitation: has no row
Parity gate failed with 2 finding(s).
## an id that is a number (exit 1): as expected
parity/hook-events.json: row 4: id is not of the type string
hook.event.Elicitation: has no row
Parity gate failed with 2 finding(s).
## a limit with two reasons (exit 1): as expected
parity/hook-events.json: hook.event.Notification: limits.0 needs its text and one reason: a gap, a decision, or a requirement
Parity gate failed with 1 finding(s).
## a limit with no reason (exit 1): as expected
parity/hook-events.json: hook.event.Notification: limits.0 needs its text and one reason: a gap, a decision, or a requirement
Parity gate failed with 1 finding(s).
## an id twice in one file (exit 1): as expected
hook.event.Elicitation: stands 2 times (parity/hook-events.json, parity/hook-events.json)
Parity gate failed with 1 finding(s).
## an id in two files (exit 1): as expected
hook.event.ConfigChange: stands 2 times (parity/hook-events.json, parity/more.json)
hook.event.CwdChanged: stands 2 times (parity/hook-events.json, parity/more.json)
... 33 more lines
Parity gate failed with 35 finding(s).
## two rows in the wrong order (exit 1): as expected
parity/hook-events.json: hook.event.Elicitation: stands after hook.event.ElicitationResult. Sort the rows by id
Parity gate failed with 1 finding(s).
## a scenario that does not exist (exit 1): as expected
parity/hook-events.json: hook.event.Stop: cites a scenario that does not exist: features/hook/prompt-and-stop.feature :: No such title
Parity gate failed with 1 finding(s).
## a scenario of another event (exit 1): as expected
parity/hook-events.json: hook.event.PreCompact: cites no scenario that names PreCompact
Parity gate failed with 1 finding(s).
## Stop with a scenario of StopFailure (exit 1): as expected
parity/hook-events.json: hook.event.Stop: cites no scenario that names Stop
Parity gate failed with 1 finding(s).
## a title twice in one feature file (exit 1): as expected
parity/hook-events.json: hook.event.Stop: cites a title that 2 scenarios of the file have: features/hook/prompt-and-stop.feature :: Every blocking stop hook's reason reaches the model in one feedback message
Parity gate failed with 1 finding(s).
## a decision that does not exist (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-CPL-99, which .planning/PROJECT.md does not hold
Parity gate failed with 1 finding(s).
## a decision that waits for review (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-RG1-01, which waits for the maintainer's review (.planning/PROJECT.md:3110)
Parity gate failed with 1 finding(s).
## a decision of an agent, in the last cell (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-NBC-01, which was made by an agent, and nobody confirmed it (.planning/PROJECT.md:3094)
Parity gate failed with 1 finding(s).
## a decision of an agent, in the first cell only (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-CF1-01, which was made by an agent, and nobody confirmed it (.planning/PROJECT.md:2712)
Parity gate failed with 1 finding(s).
## a decision that was reversed (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-21, which was superseded, reversed, or deferred (.planning/PROJECT.md:2432)
Parity gate failed with 1 finding(s).
## a decision in two rows (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-05-01, which 2 rows of .planning/PROJECT.md hold (lines 2514, 2531)
Parity gate failed with 1 finding(s).
## a decision with evidence for a status (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-SG-01, which has a status that the gate does not know: "Phase 2: the `{git missing}` message, and the git check befo" (.planning/PROJECT.md:3046)
Parity gate failed with 1 finding(s).
## a decision with no status (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-09-02, which has no status (.planning/PROJECT.md:2518)
Parity gate failed with 1 finding(s).
## control: an approval in the last cell wins (exit 1): as expected
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## control: a plain old status (exit 1): as expected
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## control: SC-1 (exit 1): as expected
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## a requirement that does not exist (exit 1): as expected
parity/hook-events.json: hook.event.Setup: names the requirement PHEV-99, which .planning/REQUIREMENTS.md does not hold
Parity gate failed with 1 finding(s).
## a requirement that is checked off (exit 1): as expected
parity/hook-events.json: hook.event.Setup: waits for PHEV-10, which is checked off in .planning/REQUIREMENTS.md
Parity gate failed with 1 finding(s).
## the requirement of a limit is checked off (exit 1): as expected
parity/hook-events.json: hook.event.Notification: waits for PHEV-12, which is checked off in .planning/REQUIREMENTS.md
Parity gate failed with 1 finding(s).
## no REQUIREMENTS.md (exit 1): as expected
parity/hook-events.json: hook.event.ConfigChange: names the requirement PHEV-05, which .planning/REQUIREMENTS.md does not hold
parity/hook-events.json: hook.event.CwdChanged: names the requirement PHEV-16, which .planning/REQUIREMENTS.md does not hold
... 17 more lines
Parity gate failed with 19 finding(s).
## requirements in another form (exit 1): as expected
the reader found 0 requirements in .planning/REQUIREMENTS.md, fewer than 1
## --closed (exit 1): as expected
parity/hook-events.json: hook.event.ConfigChange: is not closed: it waits for PHEV-05
parity/hook-events.json: hook.event.CwdChanged: is not closed: it waits for PHEV-16
... 17 more lines
Parity gate failed with 19 finding(s).
## control: a complete gap row (exit 1): as expected
docs/parity/README.md: is not current. Run npm run parity:render
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 2 finding(s).
## a gap with no missing API (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: gaps.0 lacks "missing"
Parity gate failed with 1 finding(s).
## a gap with no version (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: gaps.0 lacks "version"
Parity gate failed with 1 finding(s).
## a gap with no package (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: gaps.0 lacks "package"
Parity gate failed with 1 finding(s).
## a gap of another package (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: gaps.0.package is not one of "@earendil-works/pi-coding-agent", "pi-subagents", "pi-mcp-adapter", "@quintinshaw/pi-dynamic-workflows"
Parity gate failed with 1 finding(s).
## a gap below the floor (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: has a gap that was read at @earendil-works/pi-coding-agent 1.9.9, below the floor 1.11.0. Read it again
Parity gate failed with 1 finding(s).
## a gap below the floor in a limit (exit 1): as expected
parity/hook-events.json: hook.event.Notification: has a gap that was read at @earendil-works/pi-coding-agent 1.9.9, below the floor 1.11.0. Read it again
Parity gate failed with 1 finding(s).
## a raised floor (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: has a gap that was read at @earendil-works/pi-coding-agent 1.12.0, below the floor 1.13.0. Read it again
Parity gate failed with 1 finding(s).
## a floor that the gate cannot read (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: names a gap of @earendil-works/pi-coding-agent, for which package.json has no floor of the form ">=1.2.3"
Parity gate failed with 1 finding(s).
## the code admits an event that is open here (exit 1): as expected
hook.event.CwdChanged: is "open", but ADMITTED_EVENT_NAMES in the code admits it
Parity gate failed with 1 finding(s).
## the code no longer admits a shipped event (exit 1): as expected
hook.event.StopFailure: is "shipped", but ADMITTED_EVENT_NAMES in the code does not admit it
Parity gate failed with 1 finding(s).
## an event with no row (exit 1): as expected
hook.event.ConfigChange: has no row
Parity gate failed with 1 finding(s).
## a row for an event that the code does not know (exit 1): as expected
hook.event.CwdChanged: is no event of CLAUDE_HOOK_EVENTS in the code
Parity gate failed with 1 finding(s).
## a code table with a new name (exit 1): as expected
extensions/pi-claude-marketplace/domain/components/hook-events.ts has no constant ADMITTED_EVENT_NAMES, which the gate compares with the ledger
## a code table that is computed (exit 1): as expected
extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts: CLAUDE_HOOK_EVENTS is not a plain list of texts, so the gate cannot read it
## an empty code table (exit 1): as expected
the reader found 0 names in ADMITTED_EVENT_NAMES, fewer than 1
## a page that was edited by hand (exit 1): as expected
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## a changed ledger and an old page (exit 1): as expected
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 1 finding(s).
## a page of no ledger file (exit 1): as expected
docs/parity/old.md: belongs to no ledger file. Delete it
Parity gate failed with 1 finding(s).
## no pages (exit 1): as expected
docs/parity/README.md: is not current. Run npm run parity:render
docs/parity/hook-events.md: is not current. Run npm run parity:render
Parity gate failed with 2 finding(s).
## a scenario of StopFailure that says stop in lower case (exit 1): as expected
parity/hook-events.json: hook.event.Stop: cites no scenario that names Stop
Parity gate failed with 1 finding(s).
## one of two cited scenarios does not exist (exit 1): as expected
parity/hook-events.json: hook.event.PreCompact: cites a scenario that does not exist: features/hook/prompt-and-stop.feature :: No such title
Parity gate failed with 1 finding(s).
## a feature file that is not Gherkin (exit 1): as expected
features/hook/prompt-and-stop.feature: is not Gherkin (Parser errors:
(321:7): inconsistent cell count within the table)
## a declined row whose decision waits (exit 1): as expected
parity/hook-events.json: hook.event.Setup: names the decision D-RG1-01, which waits for the maintainer's review (.planning/PROJECT.md:3110)
Parity gate failed with 1 finding(s).
## a not-applicable row whose decision waits (exit 1): as expected
parity/hook-events.json: hook.event.Setup: names the decision D-RG1-01, which waits for the maintainer's review (.planning/PROJECT.md:3110)
Parity gate failed with 1 finding(s).
## a limit whose decision an agent made (exit 1): as expected
parity/hook-events.json: hook.event.Notification: names the decision D-NBC-01, which was made by an agent, and nobody confirmed it (.planning/PROJECT.md:3094)
Parity gate failed with 1 finding(s).
## an approved decision that was superseded later (exit 1): as expected
parity/hook-events.json: hook.event.TaskCompleted: names the decision D-CPL-03, which was superseded, reversed, or deferred in part (.planning/PROJECT.md:3238)
parity/hook-events.json: hook.event.TaskCreated: names the decision D-CPL-03, which was superseded, reversed, or deferred in part (.planning/PROJECT.md:3238)
Parity gate failed with 2 finding(s).
## a plain status whose agent stands after a title in bold (exit 1): as expected
parity/hook-events.json: hook.event.TaskCreated: names the decision D-90-05, which was made by an agent, and nobody confirmed it (.planning/PROJECT.md:2472)
Parity gate failed with 1 finding(s).
## a gap with no peerDependencies (exit 1): as expected
parity/hook-events.json: hook.event.CwdChanged: names a gap of @earendil-works/pi-coding-agent, for which package.json has no floor of the form ">=1.2.3"
Parity gate failed with 1 finding(s).
## --closed does not hide another finding (exit 1): as expected
parity/hook-events.json: hook.event.ConfigChange: is not closed: it waits for PHEV-05
parity/hook-events.json: hook.event.CwdChanged: is not closed: it waits for PHEV-16
... 18 more lines
Parity gate failed with 20 finding(s).
## no ledger file (exit 1): as expected
parity/ holds no ledger file
## a ledger with no rows (exit 1): as expected
parity/hook-events.json: rows is empty
## a ledger that is not JSON (exit 1): as expected
parity/hook-events.json: is not JSON (Expected ',' or ']' after array element in JSON at position 17350 (line 340 column 2))
## a count beside the rows (exit 1): as expected
parity/hook-events.json: has "count", which does not belong there
## no feature files (exit 1): as expected
the reader found 0 scenarios under features/, fewer than 1000
## the decisions under another heading (exit 1): as expected
the reader found 0 decisions in .planning/PROJECT.md, fewer than 100
## the renderer and a row with a wrong shape (exit 1): as expected
The ledger has a row with a wrong shape. Run npm run check:parity.
## the renderer and a ledger that is not JSON (exit 1): as expected
parity/hook-events.json: is not JSON (Expected ',' or ']' after array element in JSON at position 17350 (line 340 column 2))
## control: each state and each reason of a limit, rendered (exit 0): as expected
Parity gate passed.

81 trials, 0 unexpected
```

The driver and the copies are not in the repository, and I deleted the copies.

## Acceptance criteria

| Criterion | Result |
| --- | --- |
| `grep -c "^\| SC-1: Two scopes only" .planning/PROJECT.md`, at least 1 | 1 |
| The commit changes one line of `PROJECT.md` | Pass: `1`, `1`, and the path |
| The count of the IDs is `628 297 5` | Pass |
| The header holds "What a pass does not prove" and names D-CPL1-03, D-CPL1-04, and D-CPL1-05 | Pass |
| `scripts/parity-evidence.mjs` exports only the six names of the plan | Pass |
| `git diff --stat 9d87665 -- package-lock.json` prints nothing | Pass |
| `id: parity` in `.pre-commit-config.yaml` and `npm-check,parity` in `lint.yml`, at least 1 each | 1 and 1 |
| The hook `parity` for `REQUIREMENTS.md` ends with Passed | Pass |
| The hook `npm-check` for `PROJECT.md` ends with Skipped | Pass |
| The hook `zizmor` for `lint.yml` ends with Passed | Pass, with the two token variables unset |
| At least one trial for each row of the trial list, and the last line with 0 unexpected | Pass: 81 trials, 0 unexpected |
| Each planted fault that names a row shows its id and the reason | Pass |
| `git status --porcelain` shows only this file before its commit, and no file under `test/` and no driver is in the diff | Pass |
| `CI=1 npm run --silent check:static` exits 0 and prints `Parity gate passed.` | Pass, on the tree of `92ba57b` |

The verify commands of the three tasks also passed. The gate takes about one second.

## Decisions Made

- **A name of one word needs its own spelling.** D-CPL1-05 allows "the same words split and in lower case". I read this as a rule for names of several words, such as `asyncRewake`. A maintainer could want `notification` to count for `Notification`. Then some scenarios of another capability would count too.
- **An approval does not outweigh "superseded" in the same status.** D-CPL1-03 says that an approval in the last cell wins over the first cell. I took the words superseded, reversed, and deferred in the last cell as stronger.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Faults in the prepared functions**
- **Found during:** Task 1, by the review and by runs on made-up input
- **Issue and fix:** see "Changes against the prepared copy"
- **Files modified:** `scripts/parity-evidence.mjs`, `scripts/check-parity-ledger.mjs`
- **Commit:** `9c8afc8`

No other deviation.

## Issues Encountered

- `package-lock.json` was modified in the new worktree by the install. I restored it before the first commit.
- `STATE.md`, `ROADMAP.md`, and `REQUIREMENTS.md` are unchanged. PLDG-01 and PLDG-02 stay unchecked, because the orchestrator marks them after the last plan that names them.
- `.agents/skills/committing/SKILL.md` says that `SKIP=npm-check` runs the hooks as the Lint workflow does. The workflow now also skips `parity`. The plan that updates the documents can correct this.

## Not run

- `npm run check:merge` and the behavioral suite. The orchestrator runs the merge check on the combined tree.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The five modified files and this file exist.
- `9c8afc8` and `92ba57b` are ancestors of HEAD.
