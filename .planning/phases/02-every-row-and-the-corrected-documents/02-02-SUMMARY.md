---
phase: 02-every-row-and-the-corrected-documents
plan: "02"
subsystem: docs
tags: [parity-ledger, hooks, hook-input, cucumber]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The gate, the renderer, and the section Open of the pages"
provides:
  - "The 100 rows of the fields that a hook gets on stdin, on two pages, with their map"
  - "Three scenarios about the event name of the compaction hooks, an automatic PreCompact, and the input of StopFailure"
affects: [the other areas of the ledger, the correction of the documents, the milestone audit]

actuals:
  tokens: 38973
  tasks: 3
  commits: 4
  plan_head_before: bcf5dc387e97380adede111297a4d2a5874a2f4e
  plan_head_after: ba7c19f05faac84ba2e9bd052d6da9945f5c2d2d

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/hook-input.json
    - parity/hook-input-prompts.json
    - docs/parity/hook-input.md
    - docs/parity/hook-input-prompts.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-input.json
  modified:
    - docs/parity/README.md
    - features/hook/compaction.feature
    - features/hook/stop-failure.feature

key-decisions:
  - "StopFailure.error_details is open, because no code of the extension fills the field"
  - "The area has two files, because one file was larger than 64 KB"
  - "A field that Pi cannot always give has a limit, also when the documents of the extension call it fully supported"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The 100 fields of hook input stand on two pages, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-input, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run hook-input: 3 new scenarios, 3 runs passed"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 02: Hook input Summary

**100 ledger rows for the fields that a hook gets on stdin, 25 of them in another state than the seed or with another limit, and three new scenarios**

## Commits

| Commit | Task | What |
| --- | --- | --- |
| `25a52f4` | 1 | The 38 rows of every event and of the three tool events |
| `8f4da39` | 2 | The 27 rows of the session, compaction, and model events, and one scenario |
| `2e4ebe6` | 3 | The 35 rows of the prompt, stop, subagent, and notification events, two scenarios, and the split into two files |
| `ba7c19f` | 3 | The split the other way round, so that the tool events stay in `parity/hook-input.json` |

PLDG-03 is shared with the other areas, so it is not marked complete.

## The rows

Output of `node 02-area.mjs check hook-input`:

```text
hook-input: 100 rows: declined 1, open 23, shipped 47, shipped-with-limit 29
the seed: 100 rows: declined 1, open 21, shipped 70, shipped-with-limit 8
Departures from the seed: 25
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 1
Thin evidence: 31
```

Departures. The ids leave out `hook.input.`. The full reasons stand in the map.

| Rows | From | To | Why |
| --- | --- | --- | --- |
| `StopFailure.error_details` | shipped | open, PLDG-09 | It does not work. The type in `stop-failure.ts` has the field, and no code gives it a value |
| `Notification.title` | shipped | open, PLDG-10 | The one type that the extension reports has no title in Claude Code, so no scenario can show one |
| `*.session_id`, `*.transcript_path` | shipped, and a limit PHIO-11 | limit D-PG6-02 | A subagent of a background subagent names that subagent's session |
| `*.agent_type` | shipped | limit PLDG-09 | Pi has no `--agent` for a session |
| `PreToolUse.tool_name`, `PostToolUse.tool_name`, `PostToolUseFailure.tool_name` | shipped | limits D-PG1-08 (not for `PostToolUse`), D-MB-08, PLDG-07 | Some names of MCP tools differ |
| `PreToolUse.tool_input`, `PostToolUse.tool_input`, `PostToolUseFailure.tool_input` | shipped | limit PLDG-09 | Pi's tools do not take some arguments, such as `description` |
| `PreToolUse.mcp_server`, `PostToolUse.mcp_server`, `PostToolUseFailure.mcp_server` | shipped | limit D-PG6-07, and PHIO-02 for the last two | The field is missing when the server is not known, and for a server of the user |
| `PostToolUse.tool_response.Agent` | shipped | limit PHIO-02 | A background launch has no `resolvedModel` |
| `PostToolUseFailure.error` | shipped | limit PLDG-07 | Claude Code starts the text of a failed command with `Exit code N`. Pi ends it with `Command exited with code N` |
| `PostToolUseFailure.is_interrupt` | shipped | limit D-BG-401 | The value is always `false` |
| `SessionEnd.reason` | shipped | two limits PLDG-09 | A signal gives another reason, and `logout` never comes |
| `PostModelSwitch.requested_model` | shipped | limit PLDG-09 | Never the short name that the user typed |
| `PostModelSwitch.source` | limit PHEV-16 | also a limit PLDG-09 | A choice in the model list gives `command`, not `picker` |
| `PostModelSwitch.context_tokens`, `.prompt_cache_warm`, `.cache_ttl`, `.estimated_cache_write_usd` | shipped | limit PLDG-09 | The field is missing when Pi does not know the value |
| `SubagentStop.agent_transcript_path` | shipped | limit PHIO-11 | The file has Pi's own form, as `transcript_path` |

PLDG-10:

- `Notification.title`. The gate and the helper count it as a row that works. The extension sends no title with `idle_prompt`, and Claude Code sends none either.

Thin evidence, for the reviewer to open first. The map has 31 rows with a text. These rest on code or documents that were read and not run:

- `*.session_id` and `*.transcript_path`: the limit of a subagent inside a background subagent. No scenario opens the file, so its form was read.
- `PreToolUse.tool_name`, `PostToolUse.tool_name`, `PostToolUseFailure.tool_name`: that a server of the user keeps the adapter's own names rests on `docs/hooks-compatibility.md`.
- `PostToolUse.mcp_server`: a name that two servers share.
- `SessionEnd.reason`: the signal.
- `PostModelSwitch.source`, `.requested_model`, `.context_tokens`, `.from_model`: the choice in the model list, the short name, and the missing fields.
- `PostModelSwitch.cache_ttl`, `.prompt_cache_warm`: which models have a lifetime was read in the model data of Pi 1.11.0.
- `UserPromptExpansion.expansion_type`: that a command of pi-mcp-adapter runs no such hook.
- `UserPromptExpansion.command_source`: `projectSettings` and the missing field.
- `StopFailure.error`: the four types that never come.

The other thin rows are shown for a part of the events or values only: `*.cwd`, `*.effort`, `*.hook_event_name`, `*.agent_id`, `*.agent_type`, both `duration_ms`, `PostToolUse.tool_response`, `PostToolUseFailure.tool_use_id`, `SubagentStart.hook_event_name`, `SubagentStop.hook_event_name`, `SubagentStop.agent_transcript_path`, `PostModelSwitch.estimated_cache_write_usd`, `Notification.message`, and `Notification.notification_type`.

## New scenarios

Three of the five that the plan allows. Each was seen failing with a wrong expected value, which was then restored.

| Scenario | Rows | Seen failing |
| --- | --- | --- |
| `compaction.feature`: Each hook of a compaction reads its own event name in hook_event_name | `PreCompact.hook_event_name`, `SessionStart.hook_event_name`, `PostCompact.hook_event_name` | With `PreCompact` in the request of the `PostCompact` hook, and with `SessionEnd` in the run of the `SessionStart` hook |
| `compaction.feature`: An automatic compaction gives the PreCompact hook the trigger auto and no custom instructions | `PreCompact.trigger`, `PreCompact.custom_instructions` | With `manual` as the trigger |
| `stop-failure.feature`: A StopFailure HTTP hook receives its event in hook_event_name, the error type, and the error text | `StopFailure.hook_event_name`, `.error`, `.last_assistant_message` | With `Stop` as the event name |

`PostModelSwitch.prompt_cache_warm` needed no scenario: the two scenarios about a warm and a cold prompt cache compare `true` and `false`, and they hold the name in words.

## Acceptance criteria

| Task | Criterion | Result |
| --- | --- | --- |
| 1 | `check` with the four prefixes finds nothing, and the area has the 38 rows | Yes, 38 rows after Task 1 |
| 1 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 1 | Each row with `LOOK` has a `settled` text | Yes. `list` prints `LOOK` for no row of this area, so there is no such text |
| 1 | The commit holds the ledger file, both pages, the map, and nothing else | Yes, 4 files |
| 2 | `check` with the five prefixes finds nothing, and the area has the 27 rows more | Yes, 65 rows after Task 2 |
| 2 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 2 | This file names each new scenario and its failure | Yes |
| 3 | `check` prints `hook-input: 100 rows` | Yes |
| 3 | No `gap` and no `not-applicable` | Yes |
| 3 | This file has the output of `check`, the PLDG-10 rows, and the thin rows | Yes, shortened: the reasons and the thin rows are grouped |
| 3 | `git status --porcelain -- parity docs/parity features` is empty | Yes |
| All | `CI=1 npm run --silent check:static` exits 0 with `Parity gate passed.` | Yes, at `2e4ebe6`. The commit hook ran the static checks again for `ba7c19f` |
| All | A second render changes nothing | Yes |
| All | `package.json` and `package-lock.json` are unchanged | Yes. No file under `extensions/` changed either |

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

- A field that Pi cannot always give is `shipped-with-limit`, and not `shipped` with a note. A reader who puts less weight on rare cases could call `PostModelSwitch.context_tokens` or `*.session_id` shipped.
- `tool_input` has a limit for an argument that Pi's tool lacks. One can also read this as a property of the tool and not of the field.
- `StopFailure.last_assistant_message`, `SessionStart.model`, and `PostModelSwitch.from_model` stay `shipped` with a note. The value has the same meaning, and only its wording or a rare absence differs.
- `Notification.title` stands under PLDG-10. PHEV-12 would also fit, if the notification types that it adds have a title. I did not find a type that has one.
- `SessionStart.agent_type` is proposed as not applicable and waits under PLDG-09.

## Deviations from Plan

**1. [Rule 3 - Blocking] The area has two ledger files**

- **Found during:** Task 3.
- **Issue:** `parity/hook-input.json` had 68 KB with all 100 rows, and the commit hook refuses a file above 64 KB. The plan names one file.
- **Fix:** The method tells to split. The rows of the prompt, stop, subagent, and notification events stand in `parity/hook-input-prompts.json` with a page of their own. The map names both files.
- **Commits:** `2e4ebe6` split off the tool events. The plan expects those in `parity/hook-input.json`, so `ba7c19f` split off the prompt and stop events instead.

**2. Task 3 changed rows and a file of the earlier tasks**

- `*.agent_id` and `*.agent_type` got one more scenario, which shows them for `StopFailure`. The two `PreCompact` rows got the new scenario about an automatic compaction, which stands in `compaction.feature`.

## For the maintainer

- `StopFailure.error_details` does not work, although the seed says so, and no requirement names it. In the program 2.1.141, which I read and did not run, Claude Code puts the message of the API there for some errors.
- The gate refuses D-CF5-02, because an agent made it and nobody confirmed it, and D-RG3-03 and D-RG3-04 wait for a review. The limits of `SessionEnd.reason` and of the `PostModelSwitch` rows therefore stand under PLDG-09.
- Under PLDG-07, with no requirement of their own: the first line `Exit code N` of a failed command, and the names of the tools of a server that the user added to pi-mcp-adapter.
- `mcp_server` of a server of the user has a row for `PreToolUse` only. The other two tool events have it as a limit.

## Wrong sentences

These places are not in `02-DOC-CLAIMS.md`, and nothing was changed there:

- `docs/hooks-compatibility.md:159` and `:693`, `extensions/pi-claude-marketplace/domain/components/hook-events.ts:327-328` and `:355-356`: Claude Code never sends the `SessionEnd` reason `logout`. Its documentation lists it as "User logged out", and in the program 2.1.141 the `/logout` command passes `logout` to a function that ends the session. I read this and did not run it.
- `docs/hooks-compatibility.md:1407`: the field `error` of `PostToolUseFailure` has a full mark in both columns. The text of a failed command has another form than in Claude Code.
- `docs/hooks-compatibility.md:489`: Pi and pi-subagents have no source for `background_tasks`, `session_crons`, `model`, `context_window`, and `prompt_id`. PHIO-01 and PHIO-02 say that Pi can supply them. Claim 17 names other lines only.
- `extensions/pi-claude-marketplace/bridges/hooks/payloads/stop.ts:9-10`: Pi has no task registry, as the reason to leave out `background_tasks` and `session_crons`. It is the same claim.
- `docs/hooks-compatibility.md:367` says "In Pi 1.9.1". The sentence about the cache lifetimes is still true for the model data of Pi 1.11.0.

## Known Stubs

None in the files of this plan. `StopFailure.error_details` is a field of the extension that nothing fills. Its row says so.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The five files that this plan created exist, and the four commits are on the branch.
