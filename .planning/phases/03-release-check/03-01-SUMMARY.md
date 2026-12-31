---
phase: 03-release-check
plan: "01"
subsystem: infra
tags: [parity-ledger, release-check, canary, agent-sdk, github-actions]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The parity ledger, its loader readLedger and rowProblems, and the rows of the hook events"
provides:
  - "npm run check:claude-code-release: the newest Claude Code release against the hook events of the ledger, in both directions"
  - "A reader of the npm registry, the documentation, and the changelog with limits, a checksum, and an error of its own for each lost source"
  - "The table FAMILIES, to which the other families of the ledger can be added"
  - "canary-claude-code.yml: the weekly run, the run by hand, and the run for a change of the check"
affects: [03-03, the milestone audit]

actuals:
  tokens: 12926
  tasks: 3
  commits: 3
  plan_head_before: 0e2b90226d76b8cc7e11cede67f3e47bbcf35826
  plan_head_after: f0ea7bebfac8e43d4c045c20bacf3a7952971e91

tech-stack:
  added: []
  patterns:
    - "Each source of names has a floor of its own, so that no source hides behind another one of its family"
    - "Each text of a download goes through forLog or forSummary before it is printed"

key-files:
  created:
    - scripts/check-claude-code-release.mjs
    - scripts/claude-code-download.mjs
    - scripts/claude-code-types.mjs
    - scripts/claude-code-pages.mjs
    - scripts/claude-code-families.mjs
    - scripts/claude-code-report.mjs
    - scripts/claude-code-release.json
    - .github/workflows/canary-claude-code.yml
  modified:
    - package.json
    - .pre-commit-config.yaml
    - .github/workflows/ci.yml
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/CONCERNS.md

key-decisions:
  - "Types that are nested too deep for the parser count as a source that the check could not read"
  - "A data file that is no JSON gives an error that names the file"

patterns-established:
  - "FAMILIES: a family names the sources that it asks and the ones that it knows, and each table has its floor"

# PLDG-04 also needs the other families (03-03).
requirements-completed: []

coverage:
  - id: D1
    description: "The check reads the newest release over the network and compares the hook events with the ledger in both directions"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "npm run check:claude-code-release, and the first list of trials"
        status: pass
    human_judgment: false
  - id: D2
    description: "A lost source, a lost place, and a source below its floor are red in other words than a missing row"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "trials-first.mjs: 16 of 16, trials-own.mjs: 8 of 8"
        status: pass
    human_judgment: false
  - id: D3
    description: "Requests go only to the three hosts and carry only an address, and nothing of a package runs"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "trials-download.mjs: 13 of 13"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of the three prohibitions."
  - id: D4
    description: "The workflow runs each week, by hand, and for a change of the check"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "npm run lint:workflows, zizmor, and the npm script of the step with GITHUB_STEP_SUMMARY"
        status: pass
    human_judgment: true
    rationale: "GitHub starts the schedule and the run by hand only from the default branch."

duration: 36 min
completed: 2026-12-26
status: complete
---

# Phase 3 Plan 01: Release Check for the Hook Events Summary

**A weekly check that downloads the newest Agent SDK and the hooks page, compares the 35 hook events with the ledger in both directions, and tells a missing row from a source that it could not read**

## Performance

- **Duration:** 36 min, most of it for the commit hook of task 1
- **Tasks:** 3 of 3
- **Files:** 8 created, 6 changed, the ones that the plan names

## Accomplishments

- `npm run check:claude-code-release` is green against the newest release, which is still that of the baseline (2.1.358, Agent SDK 0.3.358).
- An event taken out of a copy of the ledger turns the run red and is named, and so does an invented row.
- An emptied page, a renamed heading, a table cut to one row, and a renamed `HOOK_EVENTS` are red under "The check could not read", with no word about a missing row.
- `canary-claude-code.yml` runs the check each week with `contents: read`.

## Task Commits

1. **Task 1: one path from the download to a green and a red run** - `e16054d` (ci)
2. **Task 2: lost sources, the page, the exceptions, and the report** - `5fb30ed` (ci)
3. **Task 3: the workflow and the documents** - `f0ea7be` (ci)

## Output of the runs

The run against the newest release, after task 1:

```text
Claude Code 2.1.358 with the Agent SDK 0.3.358: 0 finding(s). The baseline is Claude Code 2.1.358, read on 2026-12-26.
exit 0
```

The runs with the saved sources of the baseline, with the real ledger and with a copy that lacks `hook.event.Setup`:

```text
== green
Claude Code 2.1.358 with the Agent SDK 0.3.358: 0 finding(s). The baseline is Claude Code 2.1.358, read on 2026-12-26.
exit 0
== red
Claude Code 2.1.358 with the Agent SDK 0.3.358: 1 finding(s). The baseline is Claude Code 2.1.358, read on 2026-12-26.
The ledger lacks a row for:
  - hook.event.Setup
Claude Code release check failed with 1 finding(s).
exit 1
```

The commit hook of task 1, without the hooks that had no file to check:

```text
trim trailing whitespace.................................................Passed
fix end of files.........................................................Passed
fix utf-8 byte order marker..............................................Passed
check for case conflicts.................................................Passed
check for merge conflicts................................................Passed
detect destroyed symlinks................................................Passed
check that scripts with shebangs are executable..........................Passed
detect private key.......................................................Passed
check for added large files..............................................Passed
check json...............................................................Passed
check yaml...............................................................Passed
check vcs permalinks.....................................................Passed
Fix smartquote characters................................................Passed
Normalize irregular space characters to "space"..........................Passed
Fix Unicode dash characters..............................................Passed
Fix ligature characters with NFKD normalization..........................Passed
Forbid the use of unicode BiDi control characters........................Passed
TruffleHog..............................................................Skipped
yamllint.................................................................Passed
yamlfmt..................................................................Passed
zizmor...................................................................Passed
prettier.................................................................Passed
npm run check:commit.....................................................Passed
fix utf-8 byte order marker..............................................Passed
check for case conflicts.................................................Passed
check for merge conflicts................................................Passed
detect private key.......................................................Passed
check vcs permalinks.....................................................Passed
Fix smartquote characters................................................Passed
Normalize irregular space characters to "space"..........................Passed
Fix Unicode dash characters..............................................Passed
Fix ligature characters with NFKD normalization..........................Passed
Forbid the use of unicode BiDi control characters........................Passed
gitlint..................................................................Passed
[worktree-agent-a66c268f447c7a563 e16054d] ci: compare the hook events of the newest Claude Code with the ledger
 7 files changed, 630 insertions(+), 4 deletions(-)
exit 0
```

The second group of hooks is the one of the commit message. `npm` ran in gVisor, as the plan describes. The commit used neither `--no-verify` nor `SKIP=npm-check`. `SKIP=trufflehog` is the setting of the session.

The run against the newest release, after task 3. It is also the whole summary that GitHub would show (8 lines with the empty ones at its end, so there are no 20 to show):

```markdown
## Claude Code release check

Claude Code 2.1.358 with the Agent SDK 0.3.358: 0 finding(s). The baseline is Claude Code 2.1.358, read on 2026-12-26.

### Names that need a row, and rows, by family

- `hook.event`: 35 and 41, 6 of them only as a part of a name
```

## The trials

Both lists of the plan. No line said that a page is newer than the baseline.

```text
pass exit 0: nothing changed
pass exit 1: one event taken out of the ledger
pass exit 1: one invented row
pass exit 1: a new event in the release
pass exit 0: another order of the events
pass exit 1: an emptied page
pass exit 1: a renamed heading
pass exit 1: a table cut to one row, with the names still in the types
pass exit 1: a renamed HOOK_EVENTS
pass exit 1: an event with no input type
pass exit 1: an archive with another checksum
pass exit 1: an archive with a negative size
pass exit 1: an archive that unpacks to more than 64 MiB
pass exit 1: an SDK that is late
pass exit 0: a lost changelog
pass exit 1: hostile text in two sources
16 of 16 trials passed
pass 1 request(s): a page
pass 2 request(s): a page that moved
pass 1 request(s): a page that moved to another host
pass 1 request(s): a page that moved to an address with no TLS
pass 1 request(s): an address with a user name
pass 1 request(s): a page that moved to a text that is no address
pass 6 request(s): a circle of addresses
pass 1 request(s): a page that does not exist
pass 2 request(s): a server that is busy once
pass 3 request(s): a server that stays busy
pass 1 request(s): a page of another type
pass 1 request(s): an empty page
pass 1 request(s): a page with no end
13 of 13 trials passed
```

Eight more faults that the plan names in its truths or that the reading of the scripts suggested, with the same driver:

```text
pass exit 1: StopFailure taken out of the ledger, with Stop still there
pass exit 1: an empty HOOK_EVENTS
pass exit 1: a table with no row
pass exit 1: both sources lost
pass exit 1: a row outside a table
pass exit 1: an exception that nothing needs
pass exit 1: 150 invented rows
pass exit 1: types nested too deep
8 of 8 trials passed
```

Answers with a broken body, no network, and registry records of another shape (`null`, a number, a text, a list, half an object, a version with a line break) all ended in a `CouldNotRead` error that begins with the address. An empty data file ends in `scripts/claude-code-release.json: is not JSON` and exit code 1.

The log of "a table cut to one row, with the names still in the types":

```text
The check could not read:
  - the page hooks, the column "Event" below "Hook lifecycle": gives 1 names, and a working reader finds 32 at least. Not compared: hook.event
Claude Code release check failed with 1 finding(s).
```

The log of "hostile text in two sources", and the same two lines in the summary:

```text
  - hook.event.<b>::error::Bad</b>
  - 2.1.358: Added a plugin <img src=x onerror=alert(1)> [a](https://example.invalid) @someone `x` ::error::one ::set-output name=a::b ## [error]two
```

```markdown
- hook.event.&#60;b&#62;&#58;&#58;error&#58;&#58;Bad&#60;/b&#62;
- 2.1.358&#58; Added a plugin &#60;img src=x onerror=alert&#40;1&#41;&#62; &#91;a&#93;&#40;https&#58;//example.invalid&#41; &#64;someone &#96;x&#96; &#58;&#58;error&#58;&#58;one &#58;&#58;set-output name=a&#58;&#58;b &#35;&#35;&#91;error&#93;two
```

No trial and no saved source stands in the checkout.

## Acceptance criteria

| Check | Result |
| --- | --- |
| Task 1: the four `grep` counts (1, 2, 2, 1) | PASS |
| `check:claude-code-release` stands in no other npm script, and not in `ci.yml` or `publish.yml` | PASS |
| The script, started from `/tmp` with its full path, gives the same first line | PASS |
| The commit of task 1 holds the seven files, without `package-lock.json` | PASS |
| The three verify commands of task 1, the first and the third again after the commit | PASS |
| `16 of 16` and `13 of 13`, with the verify commands as the plan writes them | PASS |
| "An emptied page" and "a table cut to one row": the two texts, and no other title | PASS |
| "Hostile text": no log line begins with `::`, and the summary holds no tag and no link | PASS |
| The commit of task 2 names the four files, and `git status --porcelain` is empty after it | PASS |
| Task 3: the `grep` counts of the workflow (1, 1, 1, and 0 for `: write`) and of the documents (1, 2, 1) | PASS |
| The `paths` of the workflow are the four of the plan | PASS |
| `npm run check:static` after the last commit | PASS, exit 0 |

What cannot be shown here: GitHub starts the schedule and the run by hand only when the workflow stands on the default branch. The pull request that adds the workflow starts it before that.

`npm run check:merge` did not run here, because the container has no IPv6. The commit hook of task 1 ran the static checks, the tests with no source pair, and direct coverage of every pair in gVisor. The integration tests did not run. This plan changes no file of the extension.

## Decisions Made

- The tested texts of the plan went in as they are, with the two changes below. The patch `every-family.patch` of plan 03-03 still applies (`git apply --check` on the last commit).
- `requirements-completed` is empty, because PLDG-04 also needs the families of plan 03-03.

## Deviations from Plan

**1. [Rule 1 - Bug] Types that are nested too deep ended the run with no report**

- **Found during:** Task 1, while reading `claude-code-types.mjs` against point 3 of the task
- **Issue:** the TypeScript parser throws a `RangeError` on such a text. The run was red, but it said only "Maximum call stack size exceeded" and lost the rest of the report
- **Fix:** `readTypes` turns that error into `CouldNotRead` with "does not parse". Every other error still goes through
- **Files:** `scripts/claude-code-types.mjs`
- **Commit:** `e16054d`

**2. [Rule 2 - Missing] The error for a broken data file did not name the file**

- **Found during:** Task 2. An empty file gave "Unexpected end of JSON input", and a person edits this file by hand
- **Fix:** `parseBaseline` names `scripts/claude-code-release.json`
- **Files:** `scripts/check-claude-code-release.mjs`
- **Commit:** `5fb30ed`

**Total deviations:** 2 fixed. No file outside the plan changed.

## Issues Encountered

- The first commit of task 1 failed, because ESLint ended with a segmentation fault in gVisor after 417 seconds. No finding stood in the output. `npm run lint` then ran on the host with exit code 0 and filled the cache of ESLint, and the second commit passed all hooks. ESLint ran in the hook both times.
- The header of `scripts/check-claude-code-release.mjs` says that the skill `claude-code-compat-research` holds the steps after a red run. Plan 03-03 writes that section, so the sentence is ahead of the skill until then.

## Known Stubs

None. `namesWithNoRow` and `rowsWithNoName` are empty because the hook events need no exception.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Plan 03-03 can apply its patch. The trials of this plan must run again after it.

## Self-Check: PASSED

- The files under `key-files` exist, and the three commits are ancestors of HEAD.
- `package-lock.json`, `STATE.md`, and `ROADMAP.md` have no change.
