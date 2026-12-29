---
phase: 02-every-row-and-the-corrected-documents
plan: "17"
subsystem: docs
tags: [parity-ledger, hooks, documentation]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The finished rows of the hook areas, the method of the documents, and the helper 02-docs.mjs"
provides:
  - "docs/hooks-compatibility.md with a true reason and a ledger row for each missing part"
  - "24 new limits on 15 rows of the ledger, for differences that only the page named"
affects: [the hook requirements PHEV and PHRN, PLDG-07, PLDG-09, the milestone audit]

actuals:
  tokens: 129719
  tasks: 2
  commits: 2
  plan_head_before: b41c00193f8415218dc5167fd99ec70655650c7c
  plan_head_after: f4d20676ec5a2c63ca378b53444f09981954ed85

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/02-every-row-and-the-corrected-documents/02-17-SUMMARY.md
  modified:
    - docs/hooks-compatibility.md
    - docs/parity/README.md
    - docs/parity/hook-events.md
    - docs/parity/hook-input.md
    - docs/parity/hook-matchers.md
    - docs/parity/hook-output.md
    - docs/parity/hook-tool-names.md
    - parity/hook-events.json
    - parity/hook-input.json
    - parity/hook-matchers.json
    - parity/hook-output.json
    - parity/hook-tool-names.json

key-decisions:
  - "The page uses three phrases for a missing part: Reason: a project decision, Not built yet, and Not decided yet. Its top defines them"
  - "Two kinds of subagents whose tool calls no hook sees got limits on the three tool events, because a guard misses them"
  - "The note of hook.event.PostModelSwitch about a resume became a limit, because the page calls it a difference"

patterns-established: []

requirements-completed: [PLDG-06]

metrics:
  duration: "about 26 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "No listed wrong claim and no use of the word gap is left on the hooks page, and each link and ledger id on it exists"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check docs/hooks-compatibility.md"
        status: pass
    human_judgment: true
    rationale: "The script finds old words, dead links, and unknown ids. A reader must judge if each new sentence says what its row says."
  - id: D2
    description: "The 24 new limits pass the parity gate, and the rendered pages match"
    verification:
      - kind: other
        ref: "CI=1 npm run check:parity, and 02-area.mjs check for the five changed areas"
        status: pass
    human_judgment: true
    rationale: "The new limits were read in code and documents. No scenario shows them."

status: complete
---

# Phase 2 Plan 17: The Hooks Page Summary

`docs/hooks-compatibility.md` now gives a true reason for each missing part and names its row in the parity ledger, and the ledger holds 24 more limits, on 15 rows, that only the page knew.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `cb6262f` | docs: correct what the hooks page says about events and fields |
| 2 | `f4d2067` | docs: name the ledger rows on the hooks page |

## The output of `check`

```text
1 file(s): nothing is left
```

No claim was kept, so `02-kept/02-17.json` does not exist.

## Limits that the ledger gained

Nobody ran these cases for this plan. Each reason names what was read.

| Row | Limit in short | Requirement | Reason |
| --- | --- | --- | --- |
| `hook.event.PreToolUse`, `hook.event.PostToolUse`, `hook.event.PostToolUseFailure` | No hook runs for a call that pi-mcp-adapter makes inside its proxy tool | PLDG-07 | `createProxyHandOff` in `index.ts` and `proxy-modes.ts` of pi-mcp-adapter 7.0.1 |
| The same three rows | No hook runs in a subagent that a background subagent starts in its own process | PLDG-07 | `createChildHooksOffering` in `index.ts` offers nothing there |
| The same three rows | No hook runs in a subagent that `machine` starts in another Pi | PLDG-09 | The documents of pi-subagents 0.91.0. Such a child skips the required extensions |
| `hook.event.PostToolUseFailure` | No hook runs after a refused `Agent(<type>)` call | PLDG-07 | Pi sends `tool_execution_end` for the call |
| `hook.event.PostModelSwitch` | A resume with no default model runs no hook | PLDG-09 | It was a note of the row |
| `hook.event.PostModelSwitch` | A resume with `--model` and the saved model runs the hook | PLDG-09 | Pi does not show the flag |
| `hook.event.Stop` | No hook runs after a typed `!` line | PLDG-07 | Pi has the event `user_bash` |
| `hook.input.PreToolUse.tool_name`, `hook.input.PostToolUse.tool_name`, `hook.input.PostToolUseFailure.tool_name`, `hook.behavior.tool-name-of-an-mcp-tool` | Pi's built-in MCP cuts a name of more than 64 characters | PLDG-07 | `builtin-mcp-tool-names.ts` |
| `hook.behavior.matcher-regular-expression` | A pattern is tested against the cut name | PLDG-07 | The same file |
| `hook.input.*.agent_id` | A subagent that goes on after its end gets a new id | PLDG-07 | `subagent_resume` names the earlier run |
| `hook.input.PostToolUse.tool_response.Agent` | The result has no `toolStats` | PLDG-07 | The page named the field |
| `hook.output.SessionStart.additionalContext` | A late text is lost when Pi ends before the next prompt | PLDG-07 | The session file can hold it |
| `hook.tool.Agent` | A hook sees no start of an agent without `subagent_launch` | PLDG-09 | `docs/workflows.md` of pi-subagents 0.91.0 |
| `hook.notification.idle_prompt` | A background run from before a reload does not hold the hook back | PLDG-07 | pi-subagents documents the status files |
| `hook.notification.idle_prompt` | A key that another extension takes does not count | PLDG-09 | Pi stops a key at the first listener that takes it |

The table groups some limits: they are 24 limits on 15 rows. Six rows went from `shipped` to `shipped-with-limit`: `hook.event.PostModelSwitch`, `hook.event.Stop`, `hook.input.*.agent_id`, `hook.output.SessionStart.additionalContext`, `hook.notification.idle_prompt`, and `hook.tool.Agent`.

The counts of the changed areas against the seed:

| Area | Now | The seed |
| --- | --- | --- |
| `hook-events` | deferred 2, open 24, shipped 1, shipped-with-limit 14 | deferred 2, open 24, shipped 14, shipped-with-limit 1 |
| `hook-matchers` | deferred 4, open 26, shipped 11, shipped-with-limit 20 | deferred 4, open 24, shipped 30, shipped-with-limit 3 |
| `hook-input` | declined 1, open 23, shipped 45, shipped-with-limit 31 | declined 1, open 21, shipped 70, shipped-with-limit 8 |
| `hook-output` | open 54, shipped 16, shipped-with-limit 25 | open 54, shipped 40, shipped-with-limit 1 |
| `hook-tool-names` | declined 2, deferred 28, open 46, shipped 9, shipped-with-limit 2 | declined 2, deferred 28, open 46, shipped 11 |

## For the maintainer

No text of the program changed.

Someone must decide about these differences, for which I saw no way to build them. They carry PLDG-09:

- the hooks of a subagent in another Pi
- the two resume cases of `PostModelSwitch`
- the starts of agents with no `subagent_launch` call. The drafted request about launch approval covers them
- the keys that another extension takes

Two holes matter for a plugin that guards something. A guard on `PreToolUse` does not see the calls that pi-mcp-adapter makes inside its proxy tool, and it does not see the calls of a subagent that a background subagent starts in its own process. No requirement names either one, except PLDG-07.

## Wrong sentences

These places stand outside the files of this plan. I changed none of them.

- `docs/env-vars.md:50`, `:74`, and `:75` call the missing variables of Bash commands a named Pi gap. The row `hook.behavior.bash-tool-gets-the-session-variables` waits for a requirement.
- `docs/research/claude-subagent-hooks.md:264` says that pi-subagents has no source for `usage` and the other response fields. The file was written with pi-subagents 0.89.2, and 0.91.0 reports the usage of a finished child.
- `extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts:690`, `bridges/hooks/model-resume.ts:20`, `bridges/hooks/payloads/session-end.ts:14`, and `bridges/hooks/translation-context.ts:119` call a difference a Pi gap in a comment.
- `features/hook/mcp-tool-names.feature:186` and `:211` name a pi-mcp-adapter capability gap in the title of a scenario.

## Decisions Made

- The three phrases stand at the top of the page, with their meaning, beside the one link to the ledger.
- A difference that an author does not notice has no reason and no row. Examples are the hidden message of its own for a context, and false reports of another extension about background runs.
- The cut names of the built-in MCP carry PLDG-07 and not D-MB-08, because that decision covers only the change from `-` to `_`.
- The sentence about the registry of pi-subagents stays in SAGAP-01 in a new form. pi-subagents documents the registry and exports a function for it. It does not document the key that this extension writes.
- The events section names 26 ids and not 20, because six of the rows are for a part of an event.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The first two commit attempts died in ESLint**

- **Found during:** the commit of Task 1
- **Issue:** The kernel killed ESLint. All Bash commands of the session share one memory group of 14.3 GB, and other executors used it at the same time. This worktree had no ESLint cache.
- **Fix:** I ran ESLint folder by folder with the rules and the cache of `npm run lint` and one thread, and then committed again. The hook ran in full and passed. No hook was skipped.
- **Files modified:** none
- **Commit:** `cb6262f`

**2. [Rule 2 - Missing] Limits on rows that the plan does not name**

- **Found during:** Task 2
- **Issue:** The page named two kinds of subagents in which no hook runs, and the ledger did not.
- **Fix:** Limits on the three tool events.
- **Commit:** `f4d2067`

A guard of the session refused one read command whose search pattern looked like the path of a secret file. No such file was involved. I read the rows in another way.

## Acceptance criteria

| Criterion | Result |
| --- | --- |
| `check --after '### Event status classification'` exits 0 | Passed: `nothing is left` |
| Each waiting event stands in the section with its id | Passed: 26 events wait, none is missing |
| No sentence below the heading names a requirement or a phase | Passed: a search for the ids of the requirements finds none |
| Each new limit has a sentence in its map, and the area check exits 0 | Passed for the five areas |
| `check docs/hooks-compatibility.md` prints `nothing is left` | Passed. No claim was kept |
| The page links the ledger | Passed: once |
| `SAGAP-01` to `SAGAP-07` and `SAGAP-10` stand on the page | Passed: eight items |
| `git status --porcelain -- docs parity` prints nothing | Passed |
| `CI=1 npm run --silent check:static` exits 0 | Passed |
| The render leaves `docs/parity` clean | Passed |

I ran no behavioral suite and no `check:merge`. The commits change no code.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The created file exists. `git merge-base --is-ancestor` finds `cb6262f` and `f4d2067` in the branch.
