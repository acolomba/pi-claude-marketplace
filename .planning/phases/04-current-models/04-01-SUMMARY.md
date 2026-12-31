---
phase: 04-current-models
plan: "01"
subsystem: domain
tags: [claude-models, model-alias, post-model-switch, prompt-hooks, parity-ledger]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The parity ledger with the two open rows, and the list for the maintainer"
provides:
  - "resolveClaudeModel selects the words of Claude Code 2.1.358 and steps to an older version of the family"
  - "ModelChoice.wanted: the name that a value selects, when an older version runs instead"
  - "The table of the 30 model names of Claude Code 2.1.358"
  - "The decision rows D-CPL4-02 and D-CPL4-06"
affects: [04-04, 04-06, 04-07, 04-09]

actuals:
  tokens: 47163
  tasks: 3
  commits: 3
  plan_head_before: f06205cfdd7b17aef49d069a8fd272ed63bfec95
  plan_head_after: b696d97a1e75cf62f2204c5fe3cf47c8997df9de

tech-stack:
  added: []
  patterns:
    - "The versions of a family come from the table of the matcher names, ordered by number"
    - "A step inside a family gives `wanted`, and each caller writes its own debug line for it"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/claude-model.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
    - extensions/pi-claude-marketplace/edge/run-model.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
    - features/skill/run-model.feature
    - features/hook/model-switch.feature
    - features/hook/prompt-hooks.feature
    - parity/skill-and-command-fields.json
    - parity/hook-matchers.json

key-decisions:
  - "A regular expression matcher of PostModelSwitch got a scenario of its own, because the row names `.*opus.*` and no scenario ran a hook with one"
  - "The row of the aliases keeps a note: an id of Opus 4.0 or 4.1 keeps its own version when a provider with a key still offers it"

patterns-established:
  - "A new Claude model gets one entry in CLAUDE_MODEL_NAMES, and the step down follows from it"

# PMDL-01 also needs the plans about agents.
requirements-completed: [PMDL-02]

coverage:
  - id: D1
    description: "A typed skill or command whose model is an alias runs on the current model of the family"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/skill/run-model.feature#A typed skill whose model is an alias runs on the newest model of the family"
        status: pass
      - kind: e2e
        ref: "features/slash-command/manifest-forms.feature#A command map entry's model runs the command on that model"
        status: pass
      - kind: unit
        ref: "test/domain/claude-model.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The next older version of the family runs when no provider with a key offers the newest one, and a retired Opus id runs on the newest Opus"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/skill/run-model.feature#A typed skill runs on the next older model of the family when pi lacks the one that its model names"
        status: pass
      - kind: e2e
        ref: "features/skill/run-model.feature#A typed skill that names a retired Opus runs on the newest Opus"
        status: pass
    human_judgment: false
  - id: D3
    description: "A PostModelSwitch hook can name a 5.6 model, and its install shows no mismatch"
    requirement: PMDL-02
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#A PostModelSwitch hook that names a 5.6 model runs on a switch to that model and one that names the 5.5 model does not"
        status: pass
      - kind: e2e
        ref: "features/hook/model-switch.feature#A plugin whose PostModelSwitch matchers name the 5.6 models installs with no hook matcher mismatch"
        status: pass
    human_judgment: false
  - id: D4
    description: "A prompt hook uses an older Haiku of the session's provider when that provider lacks the newest one"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/hook/prompt-hooks.feature#A prompt hook runs on an older Haiku when the session's provider lacks the newest one"
        status: pass
    human_judgment: false
  - id: D5
    description: "The ledger, the pages, and the decisions say which model each word selects"
    requirement: PMDL-01
    verification:
      - kind: other
        ref: "npm run check:parity, and list-fits.mjs"
        status: pass
    human_judgment: false

duration: 32 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 01: Current Claude Models Summary

**The model words select the 5.6 models of Claude Code 2.1.358, a missing version steps to the next older one of its family, and a `PostModelSwitch` matcher knows the two 5.6 names**

## Performance

- **Duration:** 32 min, a large part of it for the commit hook
- **Tasks:** 3 of 3
- **Files:** 30 changed, none created

## Accomplishments

- `opus` and `best` select Opus 5.6, and `sonnet` and `opusplan` select Sonnet 5.6, for a typed skill, a typed command, a fork, and a prompt or agent hook.
- When no provider with a key offers that version, the next older version of the family runs. One debug line records it, and no notice shows.
- An id of Opus 4.0 or 4.1 runs on the newest Opus that a provider with a key offers.
- The table of model names holds the 30 names of Claude Code 2.1.358.
- Both ledger rows say `shipped`.

## Task Commits

1. **Task 1: the words, the step down, and the table of names** - `d1c3bf5` (feat)
2. **Task 2: the hooks and the debug lines** - `f8eb90b` (feat)
3. **Task 3: the ledger, the pages, and the decisions** - `b696d97` (docs)

## The callers

| Function | Caller | Does the result change? |
| --- | --- | --- |
| `resolveClaudeModel` | `edge/run-model.ts` | Yes, for a typed skill, a typed command, and a fork |
| `resolveClaudeModel` | `bridges/hooks/hook-model.ts`, for the model that a hook names | Yes |
| `resolveClaudeModel` | `bridges/hooks/hook-model.ts`, for the default Haiku | Yes, an older Haiku of the session's provider can run |
| `aliasModel` | `bridges/agents/convert.ts` | Yes, `--map-model` writes the 5.6 ids. Plan 04-06 replaces this |
| `fullModelId` | `bridges/agents/convert.ts` | No |
| `canonicalModelName` | `bridges/hooks/model-switch.ts` | Yes, the 5.6 models have a name |
| `CLAUDE_MODEL_NAME_LIST` | `domain/components/hooks/partition.ts` | Yes, the two names are no mismatch |

## How each scenario failed before the change

| Scenario | Failure |
| --- | --- |
| Alias outline: `opus`, `best`, `" OPUS "` | The turn ran on `faux/claude-opus-5-5` and not on `faux/claude-opus-5-6` |
| Alias outline: `sonnet`, `opusplan` | The turn ran on `faux/claude-sonnet-5-5` and not on `faux/claude-sonnet-5-6` |
| Step-down outline: `opus`, `claude-opus-5-5`, `sonnet`, `claude-opus-4-7` | Each showed the warning `The skill /skill:demo-review runs on this session's model.` with `No provider with a key offers the model "<value>".` |
| Retired Opus | The same warning for `"claude-opus-4-1"` |
| Command map entry | The turn ran on `faux/claude-opus-5-5` |
| 5.6 matcher outline, three rows | The hook whose matcher names the 5.5 model ran too, because the 5.6 model had no name |
| 5.6 matchers at install | The row showed `hook matcher mismatch` |
| Prompt hook on an older Haiku | The check ran on the session's model: `the model was called past the end of its script` |

The first run had 11 scenarios and 11 failures, and the second had 5 and 5. For the second run, the two domain files of the base commit stood in the tree, because the first commit had already changed the table. They were put back afterwards.

The scenario `A PostModelSwitch regular expression runs its hook on a switch to a model whose name it matches` was not red. It proves behavior that worked before and that the ledger row names.

## Checks

- Direct coverage is 100% for each changed pair: `claude-model`, `claude-model-names`, `run-model`, `hook-model`, `model-switch`, `convert`, `stage`, and the handlers `install` and `update`.
- Behavioral scenarios: 59 passed for task 1, 126 and 62 for task 2, and the 41 of `model-switch.feature` for task 3.
- `npm run --silent check:static` exits 0 on `b696d97`.
- `npm run check:commit` passed in the hook of each commit.
- `npm run check:merge` was not run here. The orchestrator runs it after the wave.

## Numbers of the ledger

The ledger has 1379 rows, and 571 of them work with or without a limit (569 before). The closed form of the gate refuses 1051 rows and limits (1053 before). `list-fits.mjs` prints `the list fits the ledger`.

## Acceptance criteria

| Criterion | Result |
| --- | --- |
| `claude-opus-5-6` in `claude-model.ts` | 2, wanted 1 or more |
| `versioned("claude-sonnet-5-6")` in `claude-model-names.ts` | 1 |
| The three titles in `run-model.feature` | 1 each |
| `faux/claude-opus-5-6` in `manifest-forms.feature` | 1 |
| The two titles in `model-switch.feature` | 1 each |
| The title in `prompt-hooks.feature` | 1 |
| `wanted` in `run-model.ts` and in `hook-model.ts` | 3 and 4 |
| `D-CPL4-02 (parity-ledger` and `D-CPL4-06 (parity-ledger` in `PROJECT.md` | 1 each |
| The first bullet in `CHANGELOG.md` | 1 |
| `Not built yet` for the alias row in the page of skills | 0, wanted 0 |
| This summary says how each scenario failed | Yes, above |
| Each commit names only files of the plan and the shared files | Yes |

## Decisions Made

A maintainer could see these differently:

- On Amazon Bedrock, `haiku` tries 4.5, then 5.5, then the older ones. The documentation gives only the start. The second place of 5.5 is the choice of the plan.
- The debug line of the default Haiku says that the session's provider lacks the newest one. It does not say that no provider with a key offers it, because another provider can.
- The alias row in the ledger has a new note about Opus 4.0 and 4.1, where the plan only removes the old note. Without it, the row would claim that such an id always runs on the current Opus.
- Some scenarios still offer only a 5.5 model, for example in `features/hook/agent-usage.feature`. They pass through the step down.
- Rows of the names test for ids that nobody probed, such as `claude-opus-5-6-20261101`, follow the rules of the probed ids.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing evidence] A scenario for a regular expression matcher**

- **Found during:** Task 3
- **Issue:** The row `hook.matcher.PostModelSwitch` names `.*opus.*`, and no scenario ran a hook with such a matcher. The other scenarios test it at install only.
- **Fix:** One more scenario in `features/hook/model-switch.feature`, which the row cites.
- **Commit:** `b696d97`

The outline for the 5.6 matchers has a third row with a Bedrock id, `us.anthropic.claude-opus-5-6`, because an outline needs three variants.

**Total deviations:** 1. **Impact:** none on the code.

## Issues Encountered

- `.planning/BACKLOG.md` (HKMS-02) still says that the table has 28 names and is pinned to 2.1.346. The plan does not name that file, so it is unchanged. The entry stays useful as the procedure for the next model.
- PMDL-01 stays open: `requirements.ready-ids` answers that other plans still work on it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Plans 04-04, 04-07, and 04-09 can read `wanted`. The rule that an agent keeps the version of the session's model is not in `resolveClaudeModel`, and the header of the file says so.

## Self-Check: PASSED

The files of `key-files` exist, and the three commits are ancestors of `HEAD`.
