---
phase: 02-every-row-and-the-corrected-documents
plan: "08"
subsystem: docs
tags: [parity-ledger, hooks, hook-output, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 95 rows of what a hook can answer, with their page and their map"
  - "Four scenarios about plain output, ignored answers, the ask decision, and the context of SubagentStop"
affects: [the correction of the documents, the hook outputs that wait, the milestone audit]

actuals:
  tokens: 29012
  tasks: 2
  commits: 3
  plan_head_before: 1ebc1480ea4f55a11ba27c6121f0cf5406b1293c
  plan_head_after: 857ade1e0aea584043916f59f77fd6e0dfbe7321

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/hook-output.json
    - docs/parity/hook-output.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-output.json
  modified:
    - docs/parity/README.md
    - features/hook/additional-context.feature
    - features/hook/tool-use.feature
    - features/plugin/subagent-child.feature

key-decisions:
  - "Eight fields that the seed calls shipped work with a limit, because Claude Code does more with them"
  - "The limit of continue on PreToolUse stands under PLDG-09, because the gate does not accept D-CF5-11"
  - "The rows of a hookEventName say what the field does in the answer, and never that a wrong name is refused"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 35 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 95 fields and behaviors of a hook's answer stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-output, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the 24 rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run hook-output: 4 new scenarios, 7 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 08: Hook output Summary

The ledger now has the 95 rows of what a hook can answer: 32 work, 9 work with a limit, and 54 are open. The seed said 40, 1, and 54.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `9682c01` | docs: add the parity rows of the hook output fields that work |
| 2 | `ba012a5` | docs: add the parity rows of the hook output fields that wait |
| 2 | `857ade1` | docs: correct the parity row of several JSON lines |

## The rows

The output of `node $A check hook-output`:

```text
hook-output: 95 rows: open 54, shipped 32, shipped-with-limit 9
the seed: 95 rows: open 54, shipped 40, shipped-with-limit 1
Departures from the seed: 8
- hook.behavior.long-output-goes-to-a-file: shipped -> shipped-with-limit PLDG-07. Claude Code 2.1.358 also saves a long systemMessage to a file, by its documentation and by a run without a network. The extension limits the context and the plain output only (withCappedContext in dispatch-exec.ts).
- hook.output.*.continue: shipped -> shipped-with-limit PLDG-09. Two differences that the seed leaves out: on PreToolUse, Pi can end a turn only with a blocked call, and Pi ends the turn after several calls only when each of them asks for it. The decision behind the first, D-CF5-11, was made by an agent and nobody confirmed it, so the gate refuses it, and PLDG-09 stands there.
- hook.output.*.stopReason: shipped -> shipped-with-limit PLDG-07. Claude Code keeps the reason in the conversation. The extension shows it to the user only (STOPREASONCONV-01 of the backlog).
- hook.output.PreToolUse.updatedInput: shipped -> shipped-with-limit PLDG-09. A new input with an argument or a value that the tool of Pi does not take is not used at all: the original call runs. The scenario "An unsupported rewrite runs the original whole call and shows a notice" pins it.
- hook.output.SubagentStart.additionalContext: shipped -> shipped-with-limit PLDG-09. When a ceiling of another extension denies extensions to a child in the process of Pi, the main session runs the hook and its answer changes nothing (SAGAP-01 of the backlog, docs/hooks-compatibility.md).
- hook.output.SubagentStop.additionalContext: shipped -> shipped-with-limit PLDG-09. When a ceiling of another extension denies extensions to a child in the process of Pi, the main session runs the hook and its answer changes nothing (SAGAP-01 of the backlog, docs/hooks-compatibility.md).
- hook.output.UserPromptExpansion.suppressOriginalPrompt: shipped -> shipped-with-limit PLDG-07. Claude Code 2.1.358 also reads the field when the hook exits with code 2, by its documentation and by a run without a network. The extension reads it only beside a JSON block (wire-protocol.ts).
- hook.output.UserPromptSubmit.suppressOriginalPrompt: shipped -> shipped-with-limit PLDG-07. Claude Code 2.1.358 also reads the field when the hook exits with code 2, by its documentation and by a run without a network. The extension reads it only beside a JSON block (wire-protocol.ts).
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 24
- hook.behavior.long-output-goes-to-a-file: The size of the preview is compared for a prompt hook only. A long plain output is not shown.
- hook.behavior.top-level-additional-context-is-ignored: Shown for PostModelSwitch only.
- hook.output.*.continue: The case of several tools in one message is read in the code of Pi and in the documentation of this project. No scenario shows it.
- hook.output.*.decision: Shown for UserPromptSubmit, UserPromptExpansion, Stop, SubagentStop, PostToolUse, and PostToolUseFailure. A JSON block on PreCompact and on PreToolUse is not shown.
- hook.output.*.decision.approve: The scenario proves that the call runs and that nobody reads the answer. Pi has no question of its own that the word could skip.
- hook.output.*.hookSpecificOutput: Shown for PreToolUse and PostToolUse. The rows of the other events show it for theirs.
- hook.output.*.reason: Shown for Stop, UserPromptSubmit, and PostToolUse.
- hook.output.*.stopReason: Shown for PreToolUse, UserPromptSubmit, and Stop. UserPromptExpansion stands in the scenario of the row about continue.
- hook.output.*.suppressOutput: Shown for UserPromptSubmit and PreToolUse.
- hook.output.*.systemMessage: Shown for UserPromptSubmit, PreToolUse, and SessionStart. What Claude Code does with the field on SubagentStart is not known, and the extension drops it there.
- hook.output.Notification.hookEventName: The scenario shows that the answer is accepted and changes nothing. The field has no effect that a step could compare.
- hook.output.PostModelSwitch.hookEventName: A step compares the additionalContext beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.PostToolUse.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.PostToolUse.updatedMCPToolOutput: The rule that the newer field wins is what the extension does. The program of Claude Code was not clear about it.
- hook.output.PostToolUseFailure.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.PreToolUse.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.PreToolUse.permissionDecision: Shown together with updatedInput. Pi has no permission question that allow could skip.
- hook.output.SessionStart.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.Stop.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.SubagentStart.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.SubagentStop.additionalContext: Shown for a background subagent only.
- hook.output.SubagentStop.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
- hook.output.UserPromptExpansion.hookEventName: Only suppressOriginalPrompt needs the right name. For the other fields, a wrong name is a row of its own.
- hook.output.UserPromptSubmit.hookEventName: A step compares the effect of the field beside the name. It would not see a wrong name, which is a row of its own.
```

No row stands under PLDG-10. The open rows wait for the requirement that the seed names: PHEV-14 (6), PHEV-02 (6), PHIO-07 (5), PHEV-16 (4), PHEV-07 (4), PHIO-04 (4), PHEV-04 (3), PHEV-06 (3), PLDG-09 (3), PHIO-06 (2), PHIO-05 (2), PHEV-08 (2), PHEV-15 (2), PHEV-01 (2), PHEV-11 (2), and one each for PHIO-10, PHIO-08, PHRN-11, and PHEV-10.

## New scenarios

Four of the five allowed. `node $A run hook-output` printed `4 new scenarios, 7 runs passed`. I saw each one fail first, with the wrong value that the table names.

| Scenario | File | Rows | Wrong value that failed |
| --- | --- | --- | --- |
| Plain output of SessionStart and UserPromptExpansion hooks reaches the model as additional context | `features/hook/additional-context.feature` | `hook.behavior.plain-stdout-is-context` | The plain text of the expansion hook with its last letter changed |
| Prompt and tool hooks that print only `<output>` change nothing and add nothing for the model (3 examples) | `features/hook/additional-context.feature` | `hook.output.*.suppressOutput`, `hook.output.*.decision.approve` | The prompt `run the echO` |
| A PreToolUse ask decision asks the user in the terminal, and the call runs once the user allows it | `features/hook/tool-use.feature` | `hook.output.PreToolUse.permissionDecision.ask`, `hook.output.PreToolUse.permissionDecisionReason` | The hook answered `allow` in place of `ask` |
| A real background child whose SubagentStop hook adds additionalContext runs once more with that context | `features/plugin/subagent-child.feature` | `hook.output.SubagentStop.additionalContext`, `hook.output.SubagentStop.hookEventName` | The label `Stop hook feedback:` in place of the one of SubagentStop |

## Probes of Claude Code

I ran Claude Code 2.1.358 under `unshare -n env -i` with a scratch home, a false key, and no real credential, so it had no network. Each probe used a `UserPromptSubmit` hook, and the first one also a `UserPromptExpansion` hook. What they showed:

- `suppressOriginalPrompt` also counts when the hook exits with code 2.
- A `systemMessage` over 10,000 characters is saved to a file, and a preview stands in its place.
- Several JSON objects on stdout are plain text when none of them sets a known field. When one of them does, the hook is reported as failed, and `onFailure: "block"` then blocks the prompt.
- An answer with the name of another event is reported as a failure of the hook, and its context and `systemMessage` are not used. A top-level `decision` of `block` in the same answer still blocks.
- A field of the wrong type makes the whole answer fail, and `onFailure: "block"` then blocks.

The other events were not probed. For them the rows follow the documentation.

## Acceptance criteria

Task 1:

- The first command prints 41 rows: met.
- `CI=1 npm run --silent check:parity` prints `Parity gate passed.`: met.
- `settled` text for `hook.output.UserPromptSubmit.additionalContext`: met.
- No sentence of a `hookEventName` row says that the extension refuses a wrong name: met. `hook.output.*.hookSpecificOutput.hookEventName` says that Claude Code counts such a hook as failed, and that the extension does not compare the name.
- The commit holds only the ledger file, both pages, the map, and the changed feature files: met.

Task 2:

- `check hook-output` prints `hook-output: 95 rows`: met.
- The counts hold no `gap` and no `not-applicable`: met.
- The output of `check` stands above, with the rows of thin evidence. There is no PLDG-10 row: met.
- `git status --porcelain -- parity docs/parity features` prints nothing after the last commit: met.

The plan as a whole:

- `CI=1 npm run --silent check:static` exits 0: met.
- A second `parity:render` changes nothing: met.

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

A maintainer could see these differently:

- `continue` has a limit under PLDG-09. On `PreToolUse`, the call is blocked too, and several calls of one message end the turn only when each of them asks for it.
- `updatedInput` on `PreToolUse` has a limit under PLDG-09, because a rewrite with an argument that Pi's tool does not take is not used at all.
- The two rows of `additionalContext` on `SubagentStart` and `SubagentStop` have a limit for the case of SAGAP-01, which is rare.
- `long-output-goes-to-a-file`, `stopReason`, and both rows of `suppressOriginalPrompt` have a limit under PLDG-07, because no requirement names what is missing.
- `PermissionRequest.decision.updatedPermissions` advises to defer, and `PostToolUse.classifierContext` advises to decline. Both wait for the decisions of PHEV-16.
- `Notification.additionalContext`, `Setup.additionalContext`, and `PreToolUse.permissionDisplay` are proposed as not applicable under PLDG-09.

## Deviations from Plan

**1. [Rule 1 - Bug] A false row, committed and then corrected**

- **Found during:** Task 2, after its commit
- **Issue:** I had renamed the seed's row `hook.behavior.several-json-lines-are-text` and wrote that each output of several JSON objects is a failure. My first probe used only lines that set a known field. HOOKJSONLINES-01 of the backlog names the other case, and a second probe confirmed it.
- **Fix:** The row has the seed's id again and says both halves.
- **Commit:** `857ade1`. The history keeps the wrong version in `ba012a5`.

The commit of Task 1 failed twice because the kernel killed the linter for lack of memory while other agents ran the same checks. I filled the cache of the linter in parts, and the hook then passed. No hook was skipped.

One probe command also held an `rm -f` of old scratch files. The safety check refused the command, and I ran the probe with new file names and no removal.

## For the maintainer

- D-CF5-11 (what `continue: false` does on `PreToolUse`) was made by an agent, and nobody confirmed it. With a confirmation, one limit of `hook.output.*.continue` could name it.
- No requirement names these limits (PLDG-07): a long `systemMessage` goes to no file, the `stopReason` does not stay in the conversation (STOPREASONCONV-01), and an exit 2 ignores `suppressOriginalPrompt`.
- `hook.event.SubagentStart` and `hook.event.SubagentStop` in `parity/hook-events.json` are plain `shipped`. The two rows here carry the limit of SAGAP-01, so the two areas do not agree.
- HOOKJSONLINES-01 asks for a probe. The probe above confirms what the entry says, for `UserPromptSubmit`.
- PHIO-05 may be cheaper than it looks: Pi's agent loop reads a `terminate` value from the result of the `afterToolCall` step. I read this in the code and did not try it.
- Not known: what Claude Code does with a `systemMessage` on `SubagentStart`. The extension drops it.
- `02-METHOD.md` does not say that `02-area.mjs row` takes a research id such as OU-12 and not the id of a row. It also does not say whether a row should cite the scenario that proves its limit. I cited one for `PreToolUse.updatedInput`.

## Wrong sentences

- `docs/hooks-compatibility.md:1427`: an exit 2 ignores `suppressOriginalPrompt`, "as upstream". Claude Code reads the field on an exit 2 as well. The same claim stands in `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:221` and in the rows D-CF5-24 and D-PG6-18 to D-PG6-22 of `.planning/PROJECT.md`, which cite version 2.1.323. I did not check that older version.
- `docs/hooks-compatibility.md:1427`: "Upstream rejects the whole output for a wrong `hookEventName`". A top-level `decision` of `block` still applies.
- `docs/hooks-compatibility.md:1461` and the list after it: the limit of 10,000 characters is "as upstream". Claude Code also applies it to the `systemMessage` of a hook that it waits for.
- `docs/hooks-compatibility.md:1428`: `updatedInput` has a full check mark "as upstream". A rewrite that Pi's tool does not take is ignored, and the original call runs.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and the three commits are on the branch. `package.json` and `package-lock.json` are unchanged in each commit.
