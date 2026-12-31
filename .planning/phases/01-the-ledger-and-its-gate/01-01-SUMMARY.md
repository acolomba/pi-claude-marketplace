---
phase: 01-the-ledger-and-its-gate
plan: "01"
subsystem: infra
tags: [parity-ledger, hooks, ci, static-check, typebox]

requires: []
provides:
  - "parity/hook-events.json: one row for each of the 35 hook events of Claude Code"
  - "npm run parity:render, which writes docs/parity/README.md and docs/parity/hook-events.md"
  - "npm run check:parity, a member of check:static, with a closed shape for each of the seven states"
  - "The build inputs of ci.yml and the npm-check hook name parity/ and docs/parity/"
affects: [the later rules of the gate, the ledger areas of the other phases, the milestone audit]

actuals:
  tokens: 14900
  tasks: 2
  commits: 2
  plan_head_before: db04a9234cd4537a9248d0b1b155bd9c1d39ddfe
  plan_head_after: c40ecb87eabc121a0fd15ded7a6c24028b81ee6a

tech-stack:
  added: []
  patterns:
    - "A JSON ledger is the source, a script renders the pages, and the gate compares the two"
    - "The gate reads tables of the code from the TypeScript syntax tree and never imports them"

key-files:
  created:
    - parity/hook-events.json
    - docs/parity/README.md
    - docs/parity/hook-events.md
    - scripts/parity-ledger.mjs
    - scripts/parity-evidence.mjs
    - scripts/parity-pages.mjs
    - scripts/check-parity-ledger.mjs
    - scripts/render-parity-ledger.mjs
  modified:
    - package.json
    - .pre-commit-config.yaml
    - .github/workflows/ci.yml

key-decisions:
  - "The rows Elicitation and ElicitationResult say that no requirement covers the servers that the user configured"
  - "The gate refuses a ledger file in a subfolder of parity/ and a file whose name is not lower case with dashes"
  - "The gate asks for a row for each event of either code table, not only of CLAUDE_HOOK_EVENTS"

patterns-established:
  - "A row whose requirement covers only a part of the event says in its note which part, and where the rest waits"

requirements-completed: [PLDG-01, PLDG-02]

coverage:
  - id: D1
    description: "35 rows with one state, the evidence, and the Claude Code version, and the two pages made from them"
    requirement: PLDG-01
    verification:
      - kind: other
        ref: "the verify command of Task 2: split [35,14,1,2,18], requirements, sources, version, sentence form"
        status: pass
    human_judgment: true
    rationale: "A script cannot tell if a sentence says what Claude Code does. The reading table below is the record for a reviewer."
  - id: D2
    description: "A gate that refuses a wrong shape, a state that the code contradicts, and a page that is out of date"
    requirement: PLDG-02
    verification:
      - kind: other
        ref: "CI=1 npm run --silent check:static"
        status: pass
      - kind: manual_procedural
        ref: "48 trials with planted faults in a scratch copy outside the worktree"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 01: The ledger of the hook events and its gate Summary

**A JSON ledger with one sourced row for each of the 35 Claude Code hook events, two pages rendered from it, and a gate in `check:static` that refuses a wrong shape, a state that the code contradicts, and a stale page.**

## Accomplishments

- `parity/hook-events.json` holds 35 rows: 14 shipped, 1 shipped with a limit, 2 deferred, 18 open.
- `npm run check:parity` runs in `check:static`, so the commit hook, `check:merge`, `npm run check`, and CI run it.
- A change to only the ledger or a page is now a build input of CI and of the `npm-check` hook.
- A second reading of all 35 rows corrected three of them.

## Task Commits

1. **Task 1: the ledger, its pages, and the gate** - `c3fa478` (ci)
2. **Task 2: the second reading** - `c40ecb8` (docs)

## Changes against the prepared copy

The files came from a prepared copy. I read the five scripts line by line and ran them on planted faults. Five things were wrong, and I corrected them before the first commit.

| File | Fault in the copy | Correction |
| --- | --- | --- |
| `scripts/parity-ledger.mjs` | A text could hold a carriage return, which ends a Markdown line and breaks a table row. The title of a scenario could hold several lines. | One pattern for one line of text, used for every text and for the whole title |
| `scripts/parity-ledger.mjs` | The state `["open"]` passed the lookup, and the finding then said "must be equal to constant" | A state that is not a text gets the finding "does not exist", with the value |
| `scripts/parity-ledger.mjs` | A ledger file in a subfolder of `parity/` was never read. `parity/README.json` overwrote the index page. The gate passed both times. | The reader looks into subfolders and refuses each `.json` file whose name does not fit |
| `scripts/parity-pages.mjs` | A pipe in the title of an area or in a `source` broke the table | Both are escaped |
| `scripts/check-parity-ledger.mjs` | An event that the code admits, but that `CLAUDE_HOOK_EVENTS` lacks, passed with no row | The gate asks for a row for each event of the two tables together |

`scripts/parity-evidence.mjs`, `scripts/render-parity-ledger.mjs`, the ledger, and the three wiring files went in unchanged. Task 2 then changed the ledger.

## Acceptance criteria of Task 1

| Criterion | Result |
| --- | --- |
| `CI=1 npm run --silent check:static` exits 0 and prints `Parity gate passed.` | Pass, on the tree of `c40ecb8` |
| The gate, started from `/` with its full path, prints `Parity gate passed.` | Pass |
| `check:parity` in `package.json`, at least 2 | 2 |
| `docs/parity` in `.pre-commit-config.yaml`, at least 3 | 3 |
| `docs/parity` in `ci.yml`, at least 1 | 1 |
| `## Not built yet (18)` in the page | 1 |
| The `prettier` hook on the ledger ends with Passed, the `mdformat` hook on the index with Skipped | Pass |
| The wiring holds only the lines of RESEARCH.md, without the hook `parity` | Pass, by a reading of the diff |
| The commit holds exactly the 11 files, without `package-lock.json` | Pass |
| No `--no-verify` and no `SKIP=npm-check` on the commit | True for each commit |

The end of the hook output of `c3fa478`:

```text
TruffleHog..............................................................Skipped
yamllint.................................................................Passed
yamlfmt..................................................................Passed
mdformat.............................................(no files to check)Skipped
markdownlint-cli2....................................(no files to check)Skipped
zizmor...................................................................Passed
prettier.................................................................Passed
npm run check:commit.....................................................Passed
gitlint..................................................................Passed
```

The session sets `SKIP=trufflehog` itself, and I left it. For this commit, `npm` ran in gVisor, because the container has no IPv6 loopback and one source-test pair needs it. `GH_TOKEN` and `GITHUB_TOKEN` were unset, because `zizmor` answers 401 with them.

## Fault trials

I ran 48 trials in a scratch copy outside the worktree, and again after the last commit with the same output. Two expect a pass and passed: nothing planted, and a ledger with valid rows of the unused states. The other 46 exited 1, each with a message that names the cause. They cover:

- the state: none, null, a list, and the name `constructor`
- the fields: missing, extra, empty, of several lines, and of a wrong type
- the ids: another case, wrong order, and twice in one file or in two
- the code: a missing event, an unknown event, and both directions of the admitted table. Also a table that is renamed, spread, empty, or gone
- the pages: edited, missing, a stray page, and a folder in place of a page
- the ledger: not JSON, no rows, an empty or missing folder, a file in a subfolder, and an area named README

No trial is committed, as the project rule asks. A page that is a folder and a missing file give Node's own error in one line, not a finding.

## The second reading (Task 2)

"Line" is the heading of the event in the copy of `https://code.claude.com/docs/en/hooks.md` of 2026-12-26. I also read the table under "When it fires" (lines 38 to 76) for each row. For the 14 shipped rows and `Notification`, I read `docs/hooks-compatibility.md` and the cited scenarios too.

| Event | Line | Result |
| --- | --- | --- |
| `ConfigChange` | 3362 | kept |
| `CwdChanged` | 3439 | kept |
| `DirectoryAdded` | 3474 | kept |
| `Elicitation` | 4060 | Sentence kept. New note: "PHEV-14 covers the servers of a plugin. Claude Code also runs the hook for a server that the user configured, and no requirement covers that part." |
| `ElicitationResult` | 4262 | Sentence kept. The same new note |
| `FileChanged` | 3520 | kept |
| `InstructionsLoaded` | 1590 | kept, and the note names PHEV-16 |
| `Interrupt` | 3255 | kept |
| `MessageDisplay` | 1847 | kept |
| `Notification` | 2830 | kept, with its limit and note |
| `PermissionDenied` | 2774 | kept, and the note names PHEV-16 |
| `PermissionRequest` | 2413 | kept |
| `PostCompact` | 3754 | kept |
| `PostModelSwitch` | 3962 | kept |
| `PostToolBatch` | 2717 | kept |
| `PostToolUse` | 2533 | kept |
| `PostToolUseFailure` | 2655 | kept |
| `PreCompact` | 3718 | kept |
| `PreModelSwitch` | 3782 | kept |
| `PreSkillShellCommand` | 1768 | kept |
| `PreToolUse` | 1978 | kept |
| `SessionEnd` | 4015 | kept |
| `SessionStart` | 1395 | kept |
| `Setup` | 1551 | kept |
| `Stop` | 3119 | Old: "Runs a hook when the model has finished its answer, and the hook can make it continue with a reason." New: "Runs a hook when the model has finished its answer in the main conversation, and the hook can make it continue with a reason." |
| `StopFailure` | 3227 | kept |
| `SubagentStart` | 2923 | kept |
| `SubagentStop` | 2965 | kept |
| `TaskCompleted` | 3061 | kept |
| `TaskCreated` | 3006 | kept |
| `TeammateIdle` | 3313 | kept |
| `UserPromptExpansion` | 1718 | kept |
| `UserPromptSubmit` | 1630 | kept |
| `WorktreeCreate` | 3597 | kept, with its note |
| `WorktreeRemove` | 3667 | kept |

Each of the 35 names is a heading `### <Event>` of the reference. No shipped sentence names a part that point 2 of the task lists. The verify command of the task passed, and `git status --porcelain -- parity docs/parity` prints nothing after a new render.

### What the reading found and did not change

- **No requirement for the user's own MCP servers.** PHEV-14 covers the servers of a plugin only. In Claude Code, a plugin's hook also runs for a server that the user configured. The gap review names this limit for pi-mcp-adapter and a possible route under Pi's built-in MCP. The maintainer must decide whether a requirement covers it.
- **Four shipped rows have a warning sign on the extension's own page.** `docs/hooks-compatibility.md` marks `SessionEnd`, `SubagentStart`, `SubagentStop`, and `PostModelSwitch` with ⚠, and the ledger calls them shipped. D-CPL1-09 fixes the split, so I left the states. The sentences avoid the parts behind the signs, with one exception: when the main session only observes a subagent, the subagent does not get the context of a `SubagentStart` hook, and a `SubagentStop` hook cannot make it continue. That holds for the few children that run no hooks of their own.
- **PHEV-05 names less than its rows.** Its text speaks of config files with the role of a settings file. The rows that it lists also cover the source `skills`, which means skill, command, and agent files. I added no note, because the listed rows cover the source.
- **Some clauses rest on a scenario that the row does not cite.** Examples are the changed input of `PreToolUse` (`features/hook/tool-use.feature:1537`), the context of `SessionStart` (`features/hook/additional-context.feature:140`), of `UserPromptSubmit` (`features/hook/additional-context.feature:7`), and of `PostModelSwitch` (`features/hook/model-switch.feature:320`). The extension's page and these scenarios support the clauses. I kept the citations of the plan.

## Decisions Made

- The new note on the two elicitation rows says that no requirement covers a part. A maintainer could prefer a wider PHEV-14, and then the note goes away.
- The gate refuses files in subfolders of `parity/`. A maintainer could want one folder for each area later, and then this rule must change.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Five faults in the prepared scripts**
- **Found during:** Task 1, by the review and the planted faults
- **Issue and fix:** see "Changes against the prepared copy"
- **Files modified:** `scripts/parity-ledger.mjs`, `scripts/parity-pages.mjs`, `scripts/check-parity-ledger.mjs`
- **Commit:** `c3fa478`

No other deviation.

## Issues Encountered

- `package-lock.json` was already modified in the worktree when I started: 42 lines with `libc` keys are gone. I did not make the change, and I take it to come from the install that set the worktree up. It is in no commit, and I did not restore it.
- `STATE.md`, `ROADMAP.md`, and `REQUIREMENTS.md` are unchanged. The orchestrator owns the first two. PLDG-01 and PLDG-02 stay unchecked in the third, because plan 01-02 adds more rules for them.

## Not run

- `npm run check:merge` and the behavioral suite. The plan leaves the merge check to the orchestrator, because it cannot pass in a container with no IPv6 loopback.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The eight created files exist.
- `c3fa478` and `c40ecb8` are ancestors of HEAD.
