---
phase: 02-every-row-and-the-corrected-documents
plan: "11"
subsystem: docs
tags: [parity-ledger, hooks, exit-codes, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, the helper 02-area.mjs, and the event rows in parity/hook-events.json"
provides:
  - "The 76 rules about sources, timing, and exit codes of hooks, with their page and their map"
  - "Five scenarios about exit code 2, a missing script, a description, and an unknown event"
affects: [the correction of the documents, the hook requirements PHRN-04 to PHRN-07 and PHIO-09, the milestone audit]

actuals:
  tokens: 22212
  tasks: 2
  commits: 2
  plan_head_before: d194b634185bf8ce967ff5debecd6c8efdd7ec0d
  plan_head_after: d37c55a62f3b14d8f7418bb4c012b4c9f9190055

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/hook-running.json
    - docs/parity/hook-running.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-running.json
  modified:
    - docs/parity/README.md
    - features/hook/failures.feature
    - features/hook/messages.feature
    - features/hook/sources.feature
    - features/hook/tool-use.feature

key-decisions:
  - "The four default time limits are open under PLDG-10, because no scenario waits for one"
  - "An unknown event in hooks/hooks.json is a limit under PHRN-04, because the plugin then installs only with --partial"
  - "Exit code 2 of SubagentStop has the limit that the additionalContext row of SubagentStop already has (PLDG-09)"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 35 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 76 rules about sources, timing, and exit codes of hooks stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-running, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run hook-running: 5 new scenarios, 5 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 11: Hook Running Summary

The ledger now has the 76 rules about how hooks are found, run, and timed, and what their exit codes do: 30 work, 4 work with a limit, 39 are open, 2 are deferred, and 1 is declined. The seed said 36, 2, 35, 2, and 1.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `b7da652` | docs: add the parity rows of hook sources and exit codes |
| 2 | `d37c55a` | docs: add the parity rows of the hook rules that wait |

## The rows

The output of `node $A check hook-running`:

```text
hook-running: 76 rows: declined 1, deferred 2, open 39, shipped 30, shipped-with-limit 4
the seed: 76 rows: declined 1, deferred 2, open 35, shipped 36, shipped-with-limit 2
Departures from the seed: 6
- hook.behavior.default-timeout: shipped -> open PLDG-10. The value stands in bridges/hooks/timeout.ts, and no scenario waits for it: each scenario about a time limit sets `timeout`.
- hook.behavior.default-timeout-of-a-prompt-hook: shipped -> open PLDG-10. The value stands in bridges/hooks/timeout.ts, and no scenario waits for it: each scenario about a time limit sets `timeout`.
- hook.behavior.default-timeout-of-an-agent-hook: shipped -> open PLDG-10. The value stands in bridges/hooks/timeout.ts, and no scenario waits for it: each scenario about a time limit sets `timeout`.
- hook.behavior.default-timeout-of-prompt-submit-and-model-switch: shipped -> open PLDG-10. The value stands in bridges/hooks/timeout.ts, and no scenario waits for it: each scenario about a time limit sets `timeout`.
- hook.behavior.unknown-event: shipped -> shipped-with-limit PHRN-04. A new scenario shows that a hooks/hooks.json with such an event makes the plugin partially available, so it installs only with --partial. Claude Code installs it with a warning (docs/research/claude-hook-sources.md, sections 7 and 12). The cited scenario of the research shows a hook of a skill only.
- hook.exit.SubagentStop: shipped -> shipped-with-limit PLDG-09. When a ceiling of another extension denies extensions to a child in the process of Pi, the main session runs the hook after the child has ended, and a block reaches nobody (SAGAP-01 of the backlog, bridges/hooks/observed-subagent.ts). The rows of `additionalContext` in parity/hook-output.json have the same limit.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 4
- hook.behavior.default-timeout
- hook.behavior.default-timeout-of-a-prompt-hook
- hook.behavior.default-timeout-of-an-agent-hook
- hook.behavior.default-timeout-of-prompt-submit-and-model-switch
Thin evidence: 13
- hook.behavior.async-for-command-hooks-only: `prompt` and `agent` hooks are not shown. The scenario about an MCP tool hook runs with pi-mcp-adapter only.
- hook.behavior.async-goes-on-over-a-reload: The scenarios of the stop run on Linux only. What a reload does on macOS and Windows was read in the document and not run.
- hook.behavior.hooks-file-named-twice: The scenario shows the exact path `./hooks/hooks.json` only. The second load on a disk that ignores case was read in the code and not run.
- hook.behavior.json-deny-at-any-exit-code: Shown at exit code 1 only.
- hook.behavior.matching-hooks-run-in-parallel: Shown with two hooks on PreToolUse.
- hook.behavior.missing-script-does-not-block-a-subagent: The scripted hook prints the message of an interpreter that cannot open its file. Shown for a subagent that the main session waits for.
- hook.behavior.other-exit-code-shows-an-error: Shown at exit code 1 on UserPromptSubmit only.
- hook.behavior.prompt-and-agent-hooks-in-parallel: Sixteen `prompt` hooks show the limit. No scenario has `agent` hooks in the same twelve places.
- hook.behavior.session-end-time-limit: A hook that sleeps 30 or 60 seconds, also with `timeout` 60, does not hold the next session. No step measures 1.5 seconds, and no scenario has several slow hooks at once.
- hook.exit.Notification: Shown for `idle_prompt`, the one notification that the extension sends.
- hook.exit.PostCompact: The hook's line stands in one notice after /compact, with the other hooks of the event.
- hook.exit.SubagentStart: The notice is shown for a subagent that the main session waits for. The background scenario shows only that the text does not reach the model of the subagent, and not where a user sees it.
- hook.exit.SubagentStop: Shown for a background subagent only. The limit was read in the code.
```

## New scenarios

Five, the whole budget. I saw each one fail with a wrong value first, then put the right value back.

| Scenario | File | Row | Wrong value that failed |
| --- | --- | --- | --- |
| A PostToolUse hook that exits 2 sends its stderr to the model after the result of the tool | `features/hook/tool-use.feature` | `hook.exit.PostToolUse` | Another text of the tool result |
| A SubagentStart hook that exits 2 shows its error to the user only, and the subagent starts | `features/hook/messages.feature` | `hook.exit.SubagentStart` | Another text of the notice |
| A SubagentStop hook whose script is missing lets the subagent end and shows its error | `features/hook/failures.feature` | `hook.behavior.missing-script-does-not-block-a-subagent` | Another text of the notice. With an ordinary stderr in place of the missing-script message, the subagent's model was called again, so the scenario also fails when the rule breaks. |
| A hooks/hooks.json with a description beside its hooks installs without --partial and its hooks run | `features/hook/sources.feature` | `hook.behavior.description-beside-hooks`, `hook.behavior.source-hooks-file` | Another text in the file that the hook writes |
| A hooks/hooks.json with an event that Claude Code does not know installs with --partial and its other hooks run | `features/hook/sources.feature` | `hook.behavior.unknown-event` | `installed` in place of `partially-installed`, and another text in the file |

The seed called `hook.behavior.missing-script-does-not-block-a-subagent` a candidate with no scenario, and the plan expected it to stay open. The scenario above proves it.

## Acceptance criteria

Task 1:

| Criterion | Result |
| --- | --- |
| The first command prints the count of the 38 rows | Pass: `hook-running: 38 rows`, before the first commit |
| `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Pass |
| Each shipped `hook.exit.<Event>` row cites a scenario in which a hook of this event ends with an exit code that is not 0 | Pass: I read each cited scenario in full, and each has a hook of its own event with exit code 2 |
| The map has a `settled` text for each of the two guessed limits | Pass |
| The commit holds the ledger file, both pages, the map, and the changed feature files, and nothing else | Pass: 8 files |

Task 2:

| Criterion | Result |
| --- | --- |
| `check hook-running` prints `hook-running: 76 rows` | Pass |
| The counts hold no `gap` and no `not-applicable` | Pass |
| The SUMMARY has the output of `check` | Pass: above |
| `git status --porcelain -- parity docs/parity features` prints nothing after the last commit | Pass |

The plan as a whole:

- `CI=1 npm run --silent check:static` exits 0 on the tree of the last commit.
- `npm run --silent parity:render` changes nothing after the last commit.
- The page has `## Declined (1)`, and `parity/hook-running.json` has more than 600 lines.
- A script compared each `hook.exit` row that waits with its event row in `parity/hook-events.json`: each names the same requirement or decision.
- I did not run the whole behavioral suite, `npm run check`, or `npm run check:merge`, as the brief says.

## Decisions Made

- **Default time limits are open.** The four values stand in the code, and a row that no scenario proves cannot be shipped. A scenario that waits 600 seconds is not practical, so these rows may need another kind of evidence.
- **An unknown event has a limit.** The seed cited a scenario about a skill. For the plugin's own `hooks/hooks.json`, the plugin is partially available and needs `--partial`. I put the limit under PHRN-04, whose text is about a malformed entry. A maintainer can read an unknown event as something else than a malformed entry.
- **Exit code 2 of SubagentStop has a limit under PLDG-09.** It is the case that the `additionalContext` rows of `parity/hook-output.json` already name.
- **`hook.exit.Setup` follows the documentation.** The research says that stderr goes to the user. The table of the documentation says that the exit code and stderr are ignored.
- **`hook.behavior.missing-script-after-a-timeout` follows the documentation.** The seed names only the topic. The documentation says that a hook that times out has its output discarded, so the row says that, and its note says what the extension does.
- **The reason of `hook.behavior.hooks-screen` is not the one of the seed.** The seed says that the screen edits the user's hooks. The documentation calls it read-only, and it lists the hooks of plugins too. The proposal stays "not applicable", with the reason that `/claude:plugin info` lists the hooks of a plugin.

## Deviations from Plan

None in the content: no file outside the plan changed, and no step definition, library file, or existing scenario changed.

The first commit needed three tries. `eslint` in the commit hook was killed for lack of memory twice, while other worktrees ran the same checks. I then ran lint alone. That was killed once, and the session itself stopped during the next run. The staged files were intact after the restart, and the third commit passed the whole hook. I never used `--no-verify` and never left `npm-check` out of a commit.

## For the maintainer

- **D-62-05 has no row in `.planning/PROJECT.md`.** The limit of `hook.behavior.async-goes-on-over-a-reload` is a choice of the project, so it stands under PLDG-07 until the row exists. `02-MAINTAINER-LIST.md` already lists it.
- **`hook.behavior.hooks-file-named-twice`** has a limit that no requirement names (HOOKSRCCASE-01 of the backlog). It can be closed.
- **`hook.behavior.unknown-event`** does not work as the seed says: see Decisions Made.
- **`hook.behavior.hooks-screen`** needs a decision. The "not applicable" proposal is weaker than the seed made it look, because the screen shows plugin hooks.
- **The name of the notice may have changed.** The documentation now calls the notice of a failed hook `<hook name> hook failed`. The extension prints `<label> hook error`, which it took from an earlier version of the program. I did not check the text in the program. PHIO-09 could cover it.
- **`hook.behavior.linked-hooks-file`**: the extension already follows a link at `hooks/hooks.json` inside the plugin. Only the other hooks paths wait for PHRN-05.

## Wrong sentences

- `docs/hooks-compatibility.md:453`: "So start context, a block, exit 2, and `continue: false` have no effect there, and the bridge writes a debug line that holds no hook text". For `SubagentStart`, the code also shows the user the stderr of an exit 2 there (`startNotices` in `bridges/hooks/subagent-start.ts`). Read in the code and not run.
- `.planning/research/FEATURES-HOOKS.md:374` (EX-29): "stderr to the user" for `Setup`. The documentation says that the exit code and stderr are ignored.
- `.planning/research/FEATURES-HOOKS.md:723` (SRC-20): "It edits the user's own hooks." The documentation calls the `/hooks` screen a read-only browser.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The created files exist, and both commits are ancestors of HEAD.
