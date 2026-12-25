---
phase: 05-skill-effort-and-tool-limits
plan: 01
subsystem: skills
status: complete
tags: [skills, commands, effort, thinking-level, run-record, cucumber]
requires: []
provides:
  - domain/run-settings.ts (effortWord, parseSkillEffort, RunSettings, runSettingsOf)
  - orchestrators/run-settings/run-record.ts (createRunRecord, RunRecord)
  - edge/run-settings.ts (registerRunSettings, the message_start and agent_settled handlers)
  - platform/pi-api.ts (PiModel, supportedThinkingLevels, thinkingLevelAtOrBelow)
  - the settings field on the ok outcome of a skill invocation and the send outcome of a command invocation
  - the scripted model logs the thinking level of each call, and can register an extra model with a thinking level map
affects: [05-02, 05-03, 05-04, 05-05, 05-06, 05-07, 05-08]
tech-stack:
  added: []
  patterns:
    - "One run record per extension load: a typed start waits as a pending start keyed on the text that finishedTransform returns, opens the record at the user message_start, and agent_settled closes it"
    - "The level to set is thinkingLevelAtOrBelow(model, effort) ?? effort, and the record keeps the level Pi kept"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/run-settings.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - test/domain/run-settings.test.ts
    - test/orchestrators/run-settings/run-record.test.ts
    - test/edge/run-settings.test.ts
    - test/integration/pi-ai-thinking-level-conformance.test.ts
    - test/platform/pi-model-seed.ts
    - features/skill/run-effort.feature
    - features/slash-command/run-effort.feature
  modified:
    - extensions/pi-claude-marketplace/domain/argument-substitution.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/edge/command-invocation.ts
    - extensions/pi-claude-marketplace/edge/input-transform.ts
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/index.test.ts
    - test/edge/skill-aliases.test.ts
    - test/edge/command-invocation.test.ts
    - test/edge/command-tool.test.ts
    - test/orchestrators/skill-invocation.test.ts
    - test/orchestrators/command-invocation.test.ts
    - test/platform/pi-api.test.ts
    - features/lib/scripted-model/extension.ts
    - features/lib/scripted-model/script.ts
    - features/support/world.ts
    - features/step_definitions/model.steps.ts
    - docs/env-vars.md
    - docs/skills-commands-compatibility.md
key-decisions:
  - "A skill or command effort that the model lacks goes down to the nearest supported level above off; with none, the record sets the effort and Pi's own clamp chooses (D-RG5-02)"
  - "The record stores the level Pi kept after setThinkingLevel, so the end of the run restores the session level only while that kept level is current (D-RG5-02)"
  - "${CLAUDE_EFFORT} in a skill or command body is the parsed frontmatter effort, else the session level, in the typed fill, the read fill, and the command tool's expansion (FMRUN-01)"
requirements-completed: [FMRUN-01, FMRUN-03]
duration: 47min
completed: 2026-12-16
actuals:
  tokens: 17000
  tasks: 3
  commits: 3
plan_head_before: 13982c905a7efe4d2c71537493ed5d8951757149
plan_head_after: fb2e2d4d43293c716b772eec366d9f44437ef737
coverage:
  - id: D1
    description: "A typed skill with an effort runs each model call of its run at that thinking level"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/skill/run-effort.feature#A typed skill with an effort runs each model call of its run at that thinking level"
        status: pass
      - kind: unit
        ref: "test/edge/skill-aliases.test.ts#FMRUN-01: keeps the run settings of a skill as a pending start keyed on the text it sends"
        status: pass
    human_judgment: false
  - id: D2
    description: "The prompt after a skill with an effort runs at the session thinking level"
    requirement: FMRUN-03
    verification:
      - kind: other
        ref: "features/skill/run-effort.feature#The prompt after a skill with an effort runs at the session thinking level"
        status: pass
      - kind: unit
        ref: "test/orchestrators/run-settings/run-record.test.ts#FMRUN-03: gives the session its level back at the end of the run"
        status: pass
    human_judgment: false
  - id: D3
    description: "A typed command with an effort runs each model call of its run at that thinking level"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/slash-command/run-effort.feature#A typed command with an effort runs each model call of its run at that thinking level"
        status: pass
      - kind: unit
        ref: "test/edge/command-invocation.test.ts#FMRUN-01: keeps the run settings of a command as a pending start keyed on the text it sends"
        status: pass
    human_judgment: false
  - id: D4
    description: "${CLAUDE_EFFORT} shows the frontmatter effort, and the session value for one that does not parse"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/skill/run-effort.feature#A skill body shows the effort of its own frontmatter"
        status: pass
      - kind: unit
        ref: "test/orchestrators/command-invocation.test.ts#FMRUN-01: a command whose frontmatter effort is banana runs with settings undefined and fills the effort medium"
        status: pass
    human_judgment: false
  - id: D5
    description: "An effort the model lacks goes down to the nearest supported level above off, and the copied rule matches pi-ai"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "features/skill/run-effort.feature#A skill effort that the model lacks goes down to the nearest level it supports"
        status: pass
      - kind: integration
        ref: "test/integration/pi-ai-thinking-level-conformance.test.ts"
        status: pass
      - kind: unit
        ref: "test/platform/pi-api.test.ts#D-RG5-02: chooses a level with only off below it, as none"
        status: pass
    human_judgment: false
  - id: D6
    description: "A user level chosen during the run stays, and a handler that throws leaves one debug line"
    requirement: FMRUN-03
    verification:
      - kind: unit
        ref: "test/orchestrators/run-settings/run-record.test.ts#D-RG5-02: keeps a level that the user chose during the run"
        status: pass
      - kind: unit
        ref: "test/edge/run-settings.test.ts#NFR-2: a message start whose record throws returns with one debug line"
        status: pass
    human_judgment: false
---

# Phase 5 Plan 01: Skill Effort Summary

A typed skill or command whose frontmatter sets `effort` now runs each model call of its run at
that thinking level, lowered to the nearest level the model supports, and the session gets its
own level back at `agent_settled` unless the user chose another one during the run.

## Performance

- Duration: about 47 minutes (2026-12-16T22:44:55Z to 2026-12-16T23:31:33Z)
- Tasks: 3 of 3
- Commits: 3 task commits, then this SUMMARY and the docs commit

## What was built

- `domain/run-settings.ts`: `effortWord` (trim, lower case, `med` as `medium`), `parseSkillEffort`
  (a string that names one of `CLAUDE_EFFORTS`, else `undefined`), and `runSettingsOf`, which
  reads only an own `effort` key.
- `orchestrators/run-settings/run-record.ts`: one record per extension load. `expect` keeps a
  pending start keyed on the sent text; `messageStarted` opens the record at the first pending
  start whose text the user message starts with; `start` sets
  `thinkingLevelAtOrBelow(model, effort) ?? effort` when it differs from the current level and
  keeps the level Pi kept; `settle` drops every pending start and restores the session level
  only while the kept level is current.
- `edge/run-settings.ts`: `message_start` (user messages only, with `ctx.model`) and
  `agent_settled`, registered after the command tool, each catching a throw with one
  `run-settings` debug line that names the event and the error class (NFR-2).
- The skill alias handler and the command input handler store a pending start keyed on the
  text that `finishedTransform` returns, so a body that starts with `/` matches with its
  U+200B prefix. A refused, aborted, or not-bridged invocation stores none.
- `${CLAUDE_EFFORT}` reads `parseSkillEffort(frontmatter.effort) ?? claudeEffort(level)` in the
  skill fill, the skill read fill, the typed command fill, and the command tool's expansion.
- `platform/pi-api.ts`: `PiModel`, `supportedThinkingLevels` (a copy of pi-ai's
  `getSupportedThinkingLevels`), and `thinkingLevelAtOrBelow`, which never answers `off`.
- `bridges/agents/convert.ts` `mapEffort` reads its word through `effortWord`; every existing
  case of `test/bridges/agents/convert.test.ts` passes unchanged.
- Harness: the scripted model logs `thinkingLevel` per call (the reasoning option, `off` when Pi
  sends none), the step `the model calls run at these thinking levels:` compares them, an extra
  model may carry a `thinkingLevelMap`, and the step
  `pi runs with a scripted model that reasons and the extra model {string} that lacks the thinking level {string}`
  starts such a Pi.
- Docs: the two `${CLAUDE_EFFORT}` rows of `docs/env-vars.md` and the bullet and table row of
  `docs/skills-commands-compatibility.md` name the frontmatter effort.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 | 8bbad3b5 | feat(skills): run a typed skill at its frontmatter effort |
| 2 | a2621db9 | feat(commands): run a typed command at its frontmatter effort |
| 3 | fb2e2d4d | feat(skills): lower a skill effort the model lacks to a level it has |

## Red evidence

All red outputs are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

- "A typed skill with an effort runs each model call of its run at that thinking level":
  `05-01-red-task1-s1.txt`. The step `Then the model calls run at these thinking levels:` failed;
  calls 1 and 2 ran at `medium`, not `high`.
- "The prompt after a skill with an effort runs at the session thinking level" is a guard
  scenario: it passes before the change, because nothing set the level. Red under mutation:
  `05-01-red-task1-s2-mutation.txt`, with `settle`'s `pi.setThinkingLevel(record.restore)`
  replaced by `void record.restore;`. Call 3 ran at `high`, not `medium`. The mutation was
  reverted, and the file compared equal to its backup.
- "A typed command with an effort runs each model call of its run at that thinking level":
  `05-01-red-task2--typed-c.txt`. The thinking level step failed; calls 1 and 2 ran at `medium`,
  not `high`.
- "A skill body shows the effort of its own frontmatter": `05-01-red-task2--skill-b.txt`. The
  step `Then the model receives these calls:` failed with `Effort is medium.` in place of
  `Effort is low.`.
- "A skill effort that the model lacks goes down to the nearest level it supports":
  `05-01-red-task3.txt`. The thinking level step failed; call 1 ran at `medium` (Pi's own clamp
  goes up), not `minimal`.

## Verification

- Task 1: the unit modules of the task (`test/domain/run-settings.test.ts`,
  `test/orchestrators/skill-invocation.test.ts`,
  `test/orchestrators/run-settings/run-record.test.ts`, `test/edge/run-settings.test.ts`,
  `test/edge/skill-aliases.test.ts`, `test/index.test.ts`,
  `test/integration/subagent-hook-ownership.test.ts`): 197 pass. Direct coverage of the five
  pairs: exit 0. The grep checks, `npm run check:features`, both anchored runs ("1 scenario (1
  passed)"), and the adapter profile over `features/skill/run-effort.feature`,
  `features/skill/model-reads.feature`, and `features/skill/invocation.feature` (28 scenarios
  passed). Tracer gate: the verify block passed end to end before Task 2.
- Task 2: the unit modules plus `test/edge/command-tool.test.ts`, `test/edge/skill-read.test.ts`,
  and `test/orchestrators/typed-expansion.test.ts`; direct coverage of the three pairs: exit 0.
  The grep checks (four catalog lines name the frontmatter), mdformat and markdownlint-cli2,
  `npm run check:features`, both anchored runs, and the adapter profile over the four features
  (34 scenarios passed).
- Task 3: the unit modules, `test/bridges/agents/*.test.ts`, `test/index.test.ts`, and the
  conformance test (408 and 620 pass); direct coverage of the five pairs: exit 0. The grep
  checks, `npm run check:features`, the anchored run, and the adapter profile over
  `features/skill/run-effort.feature` and `features/hook/model-switch.feature` (37 scenarios
  passed). `git grep -n "@earendil-works/pi-ai" extensions/` prints one line, an existing
  comment in `platform/pi-api.ts` that predates this plan; no extension file imports pi-ai.
- `npm run fallow` passed after each task. Every commit's hook (`npm run check:commit`) passed.
  The full `npm run check` is left to the orchestrator, as the prompt says.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `finishedTransform` returns the transform arm**
- Found during: Task 1
- Issue: the handlers need the `.text` of the result to key the pending start, and the function
  returned the whole `InputEventResult` union.
- Fix: its return type is now `Extract<InputEventResult, { action: "transform" }>`. The file
  `edge/input-transform.ts` is not in the plan's file list.
- Commit: 8bbad3b5

**2. [Rule 3 - Blocking] `test/edge/command-tool.test.ts` gains `settings: undefined`**
- Found during: Task 2
- Issue: the send arm gained a required `settings` field, so the command tool test's doubles no
  longer type-checked. The file is not in the plan's file list.
- Commit: a2621db9

**3. [Rule 3 - Blocking] A shared model seed and an ITSCOPE-01 header**
- Found during: Task 3
- Issue: three tests need a full `PiModel`, so `test/platform/pi-model-seed.ts` holds one seed.
  The integration suite charter test requires each integration header to cite ITSCOPE-01; the
  first commit attempt failed on it, and the header now cites it.
- Commit: fb2e2d4d

**4. [Rule 2 - Missing] `supportedThinkingLevels` carries a `fallow-ignore-next-line unused-export` marker**
- Only `pi-api.ts` and the conformance test use it, which the conventions accept for an export
  that only a test uses outside its own module.
- Commit: fb2e2d4d

**5. `parseSkillEffort` was private in Task 1**
- fallow reported it as an unused export until Task 2 gave it production importers, so Task 1
  kept it private and tested it through `runSettingsOf`; Task 2 exported it.

**6. The guard scenario was red under mutation, not before the change**
- "The prompt after a skill with an effort runs at the session thinking level" passes before the
  change, because nothing set the level then. Its red run used the mutation named above.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- The install step in the new scenarios is `..., which did not fail`. Until plan 05-07 the
  install of a skill or command with `effort` warns `dropped fields: effort`, so the info-only
  step would fail now. The step is documented for MCP-dependent severity; I used it so the
  scenarios also pass after 05-07, which does not list these features. The alternative, `which
  warned`, would break after 05-07.
- The edge `run-settings` tests use a hand-written recording record, not a strong-mock double,
  because the NFR-2 cases need a record whose call throws a value that is no `Error`, and the
  sonar `assertions-in-tests` rule does not count a bare `verify`.
- The record sets the level that `thinkingLevelAtOrBelow` chooses, but it does not follow a
  model switch during the run (no `model_select` handler). After such a switch, a clamped level
  can differ from the kept level, and the end of the run then leaves it. The plan does not ask
  for this handler; RESEARCH Pattern 3 names it as an open question.
- The new run-effort scenarios use the adapter profile only, as the plan's verify blocks do.

## Self-Check: PASSED

Every created file listed above exists, and the commits 8bbad3b5, a2621db9, fb2e2d4d, and 0ddfcead are ancestors of HEAD. No task commit deleted a file.
