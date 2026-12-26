---
phase: 02-every-row-and-the-corrected-documents
plan: "14"
subsystem: docs
tags: [parity-ledger, hooks, hook-events, hook-input]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the 35 rows of the hook events"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 97 rows of the input fields of the 20 events that the extension does not run, with their page and their map"
  - "Six rows for the cases of an event that have a state of their own, and the map of all 41 event rows"
  - "A scenario for each half of the sentence of the 15 event rows that work"
  - "The limit of a SessionEnd hook with exit code 2 when the user quits Pi, settled by two runs in Pi's terminal"
affects: [the tool names and notification types in hooks, the correction of the hook documents, the milestone audit]

actuals:
  tokens: 32000
  tasks: 2
  commits: 2
  plan_head_before: 0fb68281c390edb9aa9f67bcabffbad9dd0c7751
  plan_head_after: 737433fca43a4bea7f33c05750642437dbea8e42

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/hook-input-other-events.json
    - docs/parity/hook-input-other-events.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-input-other-events.json
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-events.json
  modified:
    - parity/hook-events.json
    - docs/parity/hook-events.md
    - docs/parity/README.md
    - parity/hook-running.json
    - docs/parity/hook-running.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-running.json

key-decisions:
  - "The Notification row has five limits and not two, because its types wait for five different reasons"
  - "SubagentStart and SubagentStop work with a limit, with the limits of their additionalContext rows"
  - "hook.exit.SessionEnd works with a limit under PLDG-07, because the stderr is not shown when the user quits Pi in the terminal"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 15 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 97 input fields of the events that do not run stand on their page, each with the requirement or decision of its event"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-input-other-events, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the ids, and the states. A reader must judge if a sentence says what Claude Code gives."
  - id: D2
    description: "The 41 event rows stand in the ledger and in the map, and each working row cites a scenario for each half of its sentence"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-events, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A reader must judge if a scenario proves its sentence. Start with the four rows of thin evidence."

status: complete
---

# Phase 2 Plan 14: Input of the Other Events, and the Hook Events Summary

The ledger now has the 97 input fields of the 20 hook events that the extension does not run, and rows for six cases of an event that have a state of their own. Three event rows and one exit code row got limits that they did not show before.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `57cb619` | docs: add the parity rows of the input fields that wait |
| 2 | `737433f` | docs: add the parity rows of six cases of the hook events |

## The rows

The output of `node $A check hook-input-other-events`:

```text
hook-input-other-events: 97 rows: deferred 12, open 85
the seed: 97 rows: deferred 12, open 85
Departures from the seed: 0
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 0
```

The output of `node $A check hook-events`:

```text
hook-events: 41 rows: deferred 2, open 24, shipped 12, shipped-with-limit 3
the seed: 41 rows: deferred 2, open 24, shipped 14, shipped-with-limit 1
Departures from the seed: 3
- hook.event.Notification: shipped-with-limit PHEV-12 PHEV-14 -> shipped-with-limit D-CPL-02 PHEV-12 PHEV-14 PHEV-16 PLDG-09. The seed names two reasons, but its own rows of the notification types have five: agent view and usage limits wait under PHEV-16, the sign-in types under PLDG-09, and the type of a mod is declined. With two limits the page would say that these types run a hook.
- hook.event.SubagentStart: shipped -> shipped-with-limit PLDG-09. The same limit as in hook.output.SubagentStart.additionalContext: the scenario about a ceiling that denies extensions shows that the main session runs the hook.
- hook.event.SubagentStop: shipped -> shipped-with-limit PLDG-09. The same two limits as in hook.output.SubagentStop.additionalContext and hook.exit.SubagentStop.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 4
- hook.event.PreCompact: The block is shown for a manual compaction only.
- hook.event.SessionStart: The added output is shown for a new session and for a compaction. The cited scenarios do not show it for a resumed, a cleared, or a forked session.
- hook.event.UserPromptExpansion: The block is shown for a command, and not for a skill.
- hook.event.UserPromptSubmit: The added context is shown for a prompt that the user types while Pi is idle. The row of hook.output.UserPromptSubmit.additionalContext has limits for a queued prompt.
```

`hook-running` went from 30 shipped rows and 4 with a limit to 29 and 5, through the one row `hook.exit.SessionEnd`.

## The scenario for each half of the 15 working rows

I read the 26 scenarios that the rows cited, and 15 more. I ran none of them again, because none is new. "New" marks a scenario that the row did not cite before.

| Event | Half of the sentence | Scenario |
| --- | --- | --- |
| `Notification` | It runs | `idle-notification.feature`: runs once after a run ends and the terminal stays idle; runs once after a run that ends in an error |
| `Notification` | The matcher selects by type | New: A Notification hook whose matcher names another notification type does not run beside one for idle_prompt |
| `PostCompact` | Automatic, with the summary | `compaction.feature`: A turn that fills the context window runs PostCompact with trigger auto |
| `PostCompact` | Manual, with the summary | New: `session.feature`: A compaction runs SessionStart with source compact between PreCompact and PostCompact |
| `PostModelSwitch` | It runs after the change | The two scenarios of `model-switch.feature` that the row had |
| `PostModelSwitch` | The output reaches the next request | New: The PostModelSwitch hook context reaches the next request once; Plain output of a PostModelSwitch hook reaches the next request |
| `PostToolUse` | Feedback, and another output | `tool-use.feature`: the block scenario, and the updated tool output scenario |
| `PostToolUseFailure` | It runs, and it adds context | `tool-failure.feature`: the two scenarios that the row had |
| `PreCompact` | Manual, and the stop | `session.feature`: the two scenarios that the row had |
| `PreCompact` | Automatic | New: `compaction.feature`: An automatic compaction gives the PreCompact hook the trigger auto and no custom instructions |
| `PreToolUse` | It runs before the tool, and it blocks | `tool-use.feature`: the two scenarios that the row had |
| `PreToolUse` | It changes the input | New: A PreToolUse hook's updatedInput replaces the tool's whole input |
| `SessionEnd` | It runs with its reason | `session-end.feature`: resume and clear. New: `session.feature`: Quitting pi in the terminal runs SessionEnd with reason prompt_input_exit |
| `SessionStart` | Cleared, forked | `session.feature`: the two scenarios that the row had |
| `SessionStart` | Starts, resumes, is compacted | New: A new saved session starts with source startup; A continued session starts with source resume; the compaction scenario above |
| `SessionStart` | The output reaches the model | New: `additional-context.feature`: on the first turn, and after a manual compaction |
| `Stop` | It runs, and it makes the model continue with a reason | `prompt-and-stop.feature`: Every blocking stop hook's reason reaches the model in one feedback message |
| `StopFailure` | It runs on an API error | `stop-failure.feature`: the two scenarios that the row had |
| `StopFailure` | In place of `Stop` | New: An error turn runs the StopFailure hook and not the Stop hook |
| `SubagentStart` | It runs, and its context reaches the subagent | `subagent-child.feature`: the background and the foreground scenario |
| `SubagentStop` | It runs, and it makes the subagent continue | The same two scenarios |
| `UserPromptExpansion` | It runs, and it blocks | `prompt-expansion.feature`: the two scenarios that the row had |
| `UserPromptExpansion` | It adds context | New: An expansion hook's context reaches the model after the expanded command |
| `UserPromptSubmit` | It blocks, and the model reads nothing | `messages.feature`: the scenario that the row had shows the notice, and its steps do not look at the model. New: A prompt hook that blocks with suppressOriginalPrompt leaves the prompt out of the notice has the step for the model |
| `UserPromptSubmit` | It adds context | New: `additional-context.feature`: A prompt hook's additional context reaches the model beside the prompt |

No new scenario was written, as the plan says.

## The run for `hook.exit.SessionEnd`

I ran the scenario "Quitting pi in the terminal runs SessionEnd with reason prompt_input_exit" as a temporary copy, with a `SessionEnd` hook that writes `cleanup failed` to stderr and exits with code 2, and a `SessionStart` hook that does the same with `start failed`. A temporary change in the terminal harness wrote down every byte that the terminal got. The harness isolates its runs.

- I ended Pi once with ctrl+c twice and once with `/quit`.
- In both runs the `SessionEnd` hook ran with the reason `prompt_input_exit`.
- In both runs `cleanup failed` is nowhere in the bytes. `start failed` is there, so the capture works.
- The code agrees: `shutdown` in Pi's `interactive-mode.js` stops the screen before it ends the session.

So the row has the limit "When the user quits Pi in the terminal, the stderr is not shown." with PLDG-07, and its note is gone. The copy and the change of the harness are removed and were never committed.

## Acceptance criteria

| Criterion | Result |
| --- | --- |
| `check hook-input-other-events` prints 97 rows | Yes |
| `check:parity` prints `Parity gate passed.` | Yes, after both tasks |
| `## Open (85)` and `## Deferred (12)` on the page | Yes |
| The first commit holds the ledger file, both pages, and the map only | Yes |
| `check hook-events` prints 41 rows | Yes |
| `Notification` has two limits, PHEV-12 and PHEV-14, and no note | No: five limits, these two among them, and no note. See the deviations |
| `## Works (14)` and `## Works, with a limit (1)` | No: 12 and 3. See the deviations |
| Each half of the 15 working rows has a scenario or stands under `thin` | Yes, the table above |
| `git status --porcelain -- parity docs/parity` is empty after the last commit | Yes, also after another render |
| `CI=1 npm run --silent check:static` exits 0 | Yes |

## Decisions Made

- **Five limits for `Notification`.** The plan and the seed name two reasons. The seed's own rows of the 14 types have five. A page with only two limits would say that a hook runs for `agent_completed` or `auth_success`.
- **`auth_success` stands under PLDG-09**, as in the seed. PHEV-12 also speaks of a finished sign-in "when the maintainer wants it", so a maintainer could put it there.
- **The words of the first `SubagentStop` limit** follow `hook.exit.SubagentStop` and not `hook.output.SubagentStop.additionalContext`. The event row says that the hook can make the subagent continue, so the limit says that it cannot, and does not speak of a text.
- **`hook_event_name`** has the sentence that the other areas use, "Names the event, `X`, so that one script can serve several events.", and not the shorter form of the plan.
- **Notes for a part that waits elsewhere** stand on the six fields of `PermissionDenied`, on `mcp_server_name` of the two elicitation events, and on `load_reason`. The other fields of the elicitation events have none, because the event rows say it.

## Deviations from Plan

**1. [Instruction of the main session] Two of the 35 event rows changed their state.** The plan forbids this. The brief of the main session asked for the limits of `hook.event.SubagentStart` and `hook.event.SubagentStop`. So `hook-events` has 12 rows that work and 3 with a limit. Commit `737433f`.

**2. [Instruction of the main session] One row of `parity/hook-running.json` changed**, with its page and its map. The plan does not list these files. Commit `737433f`.

**3. [Rule 1 - Wrong statement] `hook.event.Notification` has five limits and not two.** The reason stands under Decisions Made and in the map. Commit `737433f`.

## For the maintainer

- **Four more event rows could get a limit by the same reasoning as `SubagentStart`.** They stay `shipped`, because the plan forbids the change and the field rows hold the limits:
  - `hook.event.PreToolUse` says that the hook can change the input. With an argument that Pi's tool does not take, the original call runs (`hook.output.PreToolUse.updatedInput`, PLDG-09).
  - `hook.event.UserPromptSubmit` says that the hook can add context. A queued prompt can lose it (`hook.output.UserPromptSubmit.additionalContext`, PLDG-07).
  - `hook.event.UserPromptExpansion` says the same. A queued skill or command loses the context (`hook.output.UserPromptExpansion.additionalContext`, PLDG-07).
  - `hook.event.PostToolUse` says that the hook can replace the output. An output with an unknown field is not used (`hook.output.PostToolUse.updatedToolOutput`, PLDG-07).
- PHEV-14 covers the elicitation of a plugin's server only. No requirement covers a server that the user configured. The notes of the event rows and of `mcp_server_name` say so.
- `hook.exit.SessionEnd` did not fully work although the seed called it shipped.
- No decision was refused by the gate.

## Wrong sentences

- `docs/hooks-compatibility.md:596`: "Their hooks never run here. Reason: Pi gap. Pi has no source for them: no permission prompt, no elicitation, no event when a sign-in completes, no agent view, no wait for a usage limit, and no mods." `02-DOC-CLAIMS.md` lists the same claim for line 662 only. Several types have a source, and the ledger holds no gap: each type waits for its reason.
- `docs/hooks-compatibility.md:1511`: "A block on `SessionStart` or `SessionEnd`, which cannot block, shows as `<label> hook error: <message>`." For `SessionEnd`, nothing shows when the user quits Pi in the terminal.
- `docs/hooks-compatibility.md:1391`: "On `SessionStart` and `SessionEnd`, which cannot block, the block shows as the event's hook error (D-CF5-24)." It has the same exception. I ran exit code 2 only, and `onFailure` follows from the closed screen.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All files of both commits exist, and `57cb619` and `737433f` are in the history of the branch.
