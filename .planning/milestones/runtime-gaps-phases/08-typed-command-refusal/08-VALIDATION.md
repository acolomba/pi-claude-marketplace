---
phase: "8"
slug: "typed-command-refusal"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-19"
---

# Phase 8 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, integration), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --format-options '{"colorsEnabled":false}' --name '^<title>$'`, read as passed only when it prints the line `1 scenario (1 passed)` |
| **Scenarios of a few features** | `npm run test:cucumber:profile -- --profile <adapter or builtin> <feature paths>` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | one unit test file: under 30 seconds; one scenario: seconds once Pi's compile cache is warm, ten seconds or more cold; a profile run over three to six features: a few minutes; `npm run check`: about 25 minutes on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the task's `<verify>`: the owner test of each changed source file with the quick run command, then its direct coverage; for a task with scenarios, each new scenario by its anchored title
- **After every plan wave:** `npm run check` on the combined tree (the orchestrator runs it; a task never does)
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** about 30 seconds for a task whose `<verify>` runs unit tests only; a task with scenarios takes minutes

---

## Per-Task Verification Map

Each row below is one behavior that a task must prove. A Task ID is `<plan>-T<task number>`; each task's `<verify>` holds its exact commands, and each plan runs in its own wave, in sequence. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios, and the unit tests of the same row follow "Unit:".

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 08-01-T1 | 08-01 | 1 | FMRUN-07 | T-08-01, T-08-02, T-08-03 | A value that does not spell true marks the item as one the user may not type; a staged file that cannot be read keeps its item invocable; the alias menu leaves out a refused skill (D-RG8-03, D-RG8-04) | unit + cucumber | Unit: `test/domain/user-invocable.test.ts`, `test/orchestrators/skill-alias-state.test.ts`, `test/edge/skill-aliases.test.ts`, and the tests whose table doubles gain the new field, each changed source with its direct coverage; the scenario "Pi's terminal menu leaves out the alias of a skill the user may not type" by its anchored title; the adapter profile over `features/skill/aliases.feature` | ✅ W0 (`test/domain/user-invocable.test.ts` is new) | ✅ green |
| 08-01-T2 | 08-01 | 1 | FMRUN-07 | T-08-03 | The menu leaves out the alias of a refused command and keeps Pi's template row; the two listing scenarios name Pi's own rows (D-RG8-04) | unit + cucumber | Unit: `test/edge/skill-aliases.test.ts`, `test/orchestrators/skill-alias-state.test.ts`; the scenario "Pi's terminal menu keeps the template row and leaves out the alias of a command the user may not type"; the adapter profile over `features/slash-command/aliases.feature` and both frontmatter features; the citation loop | ✅ | ✅ green |
| 08-02-T1 | 08-02 | 2 | FMRUN-07 | T-08-04 to T-08-10 | A typed `/skill:demo-quiet` is refused before every other `input` handler of the extension; the turn calls no model; the next model call holds the refusal; a line from another extension and a resolver that throws both pass (D-RG8-01, D-RG8-02) | unit + cucumber | Unit: `test/domain/user-invocable.test.ts`, `test/orchestrators/typed-expansion.test.ts`, `test/edge/fork-output.test.ts`, `test/edge/typed-refusal.test.ts`, `test/index.test.ts`, with direct coverage; the scenario "A skill that is not user-invocable is refused when the user types it, and the next model call holds the refusal"; the adapter profile over the skill frontmatter, aliases, invocation, and fork features; the citation loop | ✅ W0 (`test/edge/typed-refusal.test.ts` and `features/step_definitions/skill/typed-refusal.steps.ts` are new) | ✅ green |
| 08-02-T2 | 08-02 | 2 | FMRUN-07 | T-08-04, T-08-06 | Each typed form of a refused skill (`/skill:demo-quiet a b`, `/demo:quiet`, `/quiet`) is refused under the name as typed; Pi's terminal shows the refusal (D-RG8-02) | cucumber | The Outline "Typing ... for a skill that the user may not type is refused under the name ..." and the scenario "In pi's terminal, a skill that the user may not type shows the refusal when typed", by anchored titles; the adapter profile over `features/skill/typed-refusal.feature` and `features/skill/aliases.feature` | ✅ W0 (`features/skill/typed-refusal.feature` is new) | ✅ green |
| 08-02-T3 | 08-02 | 2 | FMRUN-07 | T-08-04 | Each typed form of a refused command (`/demo:hidden x`, `/demo:hush`, `/hush`) is refused under the name as typed; the comment of `invocation-frontmatter.ts` names D-RG8-01 (D-RG8-02) | unit + cucumber | Unit: `test/domain/invocation-frontmatter.test.ts`; the scenario "A command that is not user-invocable is refused when the user types it, and the next model call holds the refusal" and the Outline "Typing ... for a command that the user may not type is refused under the name ..."; the adapter profile over the slash-command frontmatter, aliases, invocation, and typed-refusal features | ✅ W0 (`features/slash-command/typed-refusal.feature` is new) | ✅ green |
| 08-03-T1 | 08-03 | 3 | FMRUN-07 | T-08-11 | A refused line typed while a run is open is handled at once and joins nothing; the run's next model call holds the refusal (D-RG8-01) | cucumber | The scenario "A skill that the user may not type, typed while a run is open, adds nothing to the run, and the run's next model call holds the refusal"; the adapter profile over `features/skill/typed-refusal.feature` and `features/skill/run-effort.feature` | ✅ (after 08-02) | ✅ green |
| 08-03-T2 | 08-03 | 3 | FMRUN-07 | T-08-05 | A refused line runs no `UserPromptSubmit` or `UserPromptExpansion` hook, changes neither the model nor the thinking level, runs no `!` command, and starts no fork; each value that refuses refuses (D-RG8-01, D-RG8-03) | cucumber | The five scenarios of the task by anchored titles (hooks, model and thinking level, shell command, the value Outline, fork); the adapter profile over `features/skill/typed-refusal.feature` | ✅ (after 08-02) | ✅ green |
| 08-03-T3 | 08-03 | 3 | FMRUN-07 | T-08-12, T-08-13, T-08-14 | The model still reads a refused skill and runs a refused command through `run_plugin_command`; a command with both fields is refused on both paths (D-RG8-02, D-RG8-04) | cucumber | The three scenarios of the task by anchored titles; the adapter profile over `features/skill/model-reads.feature` and `features/slash-command/model-runs.feature`; the red run with the registration removed, guarded so `index.ts` is restored | ✅ | ✅ green |
| 08-04-T1 | 08-04 | 4 | FMRUN-07 | T-08-15, T-08-17 | The evidence page holds no machine path; the compatibility page states the refusal, its limits, and its citations (D-RG8-01 to D-RG8-04) | doc gates | grep gates on the two pages, the citation loop, and `pre-commit run markdownlint-cli2` on both files | ✅ W0 (`docs/research/claude-user-invocable.md` is new) | ✅ green |
| 08-04-T2 | 08-04 | 4 | FMRUN-07 | T-08-15, T-08-17 | The hooks page, the parity research, the PRD, and the competitive analysis state the refusal and its residual; no docs line added since 47987b15 holds a machine path (D-RG8-01, D-RG8-04) | doc gates | grep gates on the five pages, the added-line path gate, the citation loop, and markdownlint on the five files | ✅ | ✅ green |
| 08-04-T3 | 08-04 | 4 | FMRUN-07 | T-08-16 | The five D-RG8 rows carry the pending-review words; D-CF1-09, D-CF2-09, and D-CF3-02 name D-RG8-01; the codebase maps name the new files (D-RG8-05) | record gates | grep gates on `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, and `.planning/codebase/STRUCTURE.md` | ✅ | ✅ green |
| 08-FIX1-T1 | review fix 1 | after 08-04 | FMRUN-07 | T-08-08 | The refusal reads the staged file when the line is typed: a file that no record lists, a file that `update` rewrote, and a table that cannot be loaded are judged from the file; the user's own skill outside the staged directory is never refused and its file is not read; a file that cannot be read refuses nothing (D-RG8-02) | unit + cucumber | Unit: `test/orchestrators/typed-expansion.test.ts` ("a staged file rewritten after the table was built is judged by what it says now", "a listed staged skill that the table does not hold is refused from its file", "when the table cannot be loaded, a /skill: and a template token are refused from their files", "is not refused, whatever its frontmatter says, and its file is not read", "a staged file that cannot be read refuses nothing and writes one debug line", "the refusal reads the staged file under Pi's agent directory from disk"); scenario "A skill that the user may not type is refused when typed after its scope's installation record became one of another generation (GEN-02)" | ✅ | ✅ green |
| 08-FIX1-T2 | review fix 1 | after 08-04 | FMRUN-07 | T-08-13 | A model's read of a skill with `disable-model-invocation: true` gives the plain file and opens no run settings and no fork (D-RG8-06) | unit + cucumber | Scenario "A skill that neither the user nor the model may start is refused when typed, and a model that reads its file gets the file as written and starts nothing" (`features/skill/model-reads.feature`); Unit: `test/orchestrators/skill-invocation.test.ts` ("a read of a skill whose disable-model-invocation is ... is filled or kept as the plain file", "a whole read of a skill that forks with disable-model-invocation: true starts no fork", "gives no settings for a skill with disable-model-invocation: true", "a typed skill with disable-model-invocation: true still runs with its settings and its fork") | ✅ | ✅ green |
| 08-FIX1-T3 | review fix 1 | after 08-04 | FMRUN-07 | T-08-05 | The refusal is the first `input` listener; a refused turn appends no notice | unit | `test/index.test.ts` ("the first input listener is the typed refusal's, which reads Pi's commands for a slash line"); the refused-turn step of `features/step_definitions/skill/typed-refusal.steps.ts` asserts one message and no notice | ✅ | ✅ green |
| 08-FIX2-T1 | review fix 2 | after 08-04 | FMRUN-07 | T-08-08 | A skill or template whose path from the staged directory is absolute (another Windows drive) is outside, so the user's own item is never refused (WR-04) | unit | `test/orchestrators/typed-expansion.test.ts` ("a skill whose path from the staged directory is absolute, as on another Windows drive, is not refused and its file is not read"), `test/shared/path-containment.test.ts` (`isPathInside`); stubs `path.relative`, so it proves the rule and not Windows path parsing | ✅ | ✅ green |
| 08-NYQ-T1 | audit | after 08-04 | FMRUN-07 | T-08-01 | A skill whose value spells true (`true`, `yes`, `on`, `1`, `TRUE`) still runs when typed and the model gets its body (D-RG8-03) | cucumber | Scenario Outline "A skill whose user-invocable value is <what> still runs when the user types it" (`features/skill/typed-refusal.feature`); `npx cucumber-js --profile adapter --name 'still runs when the user types it'`; red: `TRUE_WORDS` cut to `true` fails the `yes` and `on` rows | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only. The reason is either a limit of Pi or of the harness, a scenario of this phase that already runs the same user-visible path, or an item of the probe's "Not verified" list. All unit cases were checked at `1a285373`.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| A line whose source is another extension passes, and the resolver is not called (D-RG8-02) | 08-02-T1 | No harness extension sends a line through Pi's `input` event | `test/edge/typed-refusal.test.ts` ("a line from another extension passes and asks no resolver") |
| A resolver that rejects passes the line on, with one debug line (NFR-2) | 08-02-T1 | No scenario can make the resolver throw from outside the process | `test/edge/typed-refusal.test.ts` ("a resolver that rejects gives one debug line and passes the line on") |
| A post that throws still answers `handled`, with one debug line | 08-02-T1 | The harness cannot make Pi's `sendMessage` throw | `test/edge/typed-refusal.test.ts`, `test/edge/fork-output.test.ts` |
| A table that cannot be loaded: a `/skill:` or template token is judged from its staged file, an alias names nothing | 08-02-T1 | A scenario would need a state file that breaks between the load and the typed line | `test/orchestrators/typed-expansion.test.ts` ("when the table cannot be loaded, a /skill: and a template token are refused from their files and an alias names nothing") |
| A staged file that no record lists, or that `update` rewrote after the table was built, is judged from the file | 08-02-T1 | The table is loaded once for each session; a scenario cannot change the file between the load and the line | `test/orchestrators/typed-expansion.test.ts` ("a listed staged skill that the table does not hold is refused from its file", "a staged file rewritten after the table was built is judged by what it says now") |
| The user's own skill or template outside the staged directory is never refused and its file is not read | 08-02-T1 | The harness has no step that adds a user's own `user-invocable: false` item | `test/orchestrators/typed-expansion.test.ts` ("is not refused, whatever its frontmatter says, and its file is not read") |
| A path on another Windows drive counts as outside | review fix 2 | Cucumber does not run on Windows here | `test/orchestrators/typed-expansion.test.ts`, `test/shared/path-containment.test.ts` |
| A staged file that cannot be read refuses nothing: the table lists no alias or refusal for it, and the resolver writes one debug line | 08-01-T1 | The typed run of such an item already aborts in the existing invocation tests | `test/orchestrators/skill-alias-state.test.ts` ("a staged skill or command that cannot be read is not listed as not user-invocable"), `test/orchestrators/typed-expansion.test.ts` ("a staged file that cannot be read refuses nothing and writes one debug line") |
| The refusal's `input` handler is the first listener, before the run settings and the hooks bridge | 08-02-T1 | The order is a fact of the factory; the hooks scenario of 08-03-T2 proves its effect | `test/index.test.ts` ("the first input listener is the typed refusal's, which reads Pi's commands for a slash line") |
| A `user-invocable` value that no scenario runs: an inherited key, a frontmatter that is not a mapping, a list, and the other rows of the value table | 08-01-T1 | The scenarios run the values `false`, `no`, `"false"`, `0`, empty (refused) and `true`, `yes`, `on`, `1`, `TRUE` (run); the other rows add no path | `test/domain/user-invocable.test.ts` |
| A model's read of a skill with `disable-model-invocation: true` starts no fork | D-RG8-06 | The plain-read scenario proves the unfilled text and no run setting; a fork scenario would add the fork stand-in for the same guard | `test/orchestrators/skill-invocation.test.ts` ("a whole read of a skill that forks with disable-model-invocation: true starts no fork") |
| Print mode shows nothing | 08-02-T1 | A Pi gap (rule 13c): Pi's print mode draws no custom message | none |
| A pi-subagents child refuses a typed line too (rule 13f) | 08-02-T1 | The handler reads no child flag, so the main-session cases run the same code; the harness types no line in a child | `test/edge/typed-refusal.test.ts` |

---

## Wave 0 Requirements

No task installs a framework. Each item lands with the task that first needs it, in the same commit as its consumer. The research (`08-RESEARCH.md`, "Wave 0 Gaps") names these:

- [x] `test/domain/user-invocable.test.ts`: the value table of D-RG8-03, each row parsed from YAML text by Pi's `parseFrontmatter` (08-01-T1)
- [x] `test/edge/typed-refusal.test.ts`: input from an extension, a line that is not refused, a refused line (the message and `handled`), a resolver that throws, a post that fails, the renderer's registration (08-02-T1)
- [x] `features/step_definitions/skill/typed-refusal.steps.ts`: the Then `the turn calls no model and posts one refusal message with this content:` (08-02-T1), and the Then `the project has no file {string} after the refusal` (08-03-T2)
- [x] `features/step_definitions/model.steps.ts`: the When `the user prompts {string} and types {string} once the running tool has created {string}, which pi handles at once`, for a line that is typed while a run is open and that Pi answers as handled (08-03-T1)
- [x] `features/skill/typed-refusal.feature` (08-02-T2) and `features/slash-command/typed-refusal.feature` (08-02-T3)
- [x] `docs/research/claude-user-invocable.md`, the evidence page (08-04-T1)

---

## Manual-Only Verifications

None. Every behavior has an automated test; print mode shows nothing is a recorded Pi gap, not a manual check.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s for unit-only tasks
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-19 by the Nyquist audit at `1a285373`

---

## Validation Audit 2026-12-19

| Metric | Count |
|--------|-------|
| Rows (map) | 16 |
| Covered | 15 (the 16th is the row the audit filled) |
| Partial or missing at the start | 1 (a scenario for the values that run) |
| Filled by the audit | 1 |
| Escalated | 0 |

Commit audited: `1a285373`. Test added: `c0b03bdc`. Rows 08-02-T1 to 08-03-T3 and the review-fix rows were checked against the scenario titles and unit case titles at HEAD. The gap: the values that spell true were proved only by unit cases; the new Outline runs five of them through the terminal path, and fails when `TRUE_WORDS` loses `yes` and `on`. Not scenario-covered, by reason: the command side has no during-run, hook, fork, or value scenario, because one handler and one value reader serve skills and commands, and the command Outline and the model-runs scenarios prove the command forms.
