---
phase: "8"
slug: "typed-command-refusal"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| 08-01-T1 | 08-01 | 1 | FMRUN-07 | T-08-01, T-08-02, T-08-03 | A value that does not spell true marks the item as one the user may not type; a staged file that cannot be read keeps its item invocable; the alias menu leaves out a refused skill (D-RG8-03, D-RG8-04) | unit + cucumber | Unit: `test/domain/user-invocable.test.ts`, `test/orchestrators/skill-alias-state.test.ts`, `test/edge/skill-aliases.test.ts`, and the tests whose table doubles gain the new field, each changed source with its direct coverage; the scenario "Pi's terminal menu leaves out the alias of a skill the user may not type" by its anchored title; the adapter profile over `features/skill/aliases.feature` | ❌ W0 (`test/domain/user-invocable.test.ts` is new) | ⬜ pending |
| 08-01-T2 | 08-01 | 1 | FMRUN-07 | T-08-03 | The menu leaves out the alias of a refused command and keeps Pi's template row; the two listing scenarios name Pi's own rows (D-RG8-04) | unit + cucumber | Unit: `test/edge/skill-aliases.test.ts`, `test/orchestrators/skill-alias-state.test.ts`; the scenario "Pi's terminal menu keeps the template row and leaves out the alias of a command the user may not type"; the adapter profile over `features/slash-command/aliases.feature` and both frontmatter features; the citation loop | ✅ | ⬜ pending |
| 08-02-T1 | 08-02 | 2 | FMRUN-07 | T-08-04 to T-08-10 | A typed `/skill:demo-quiet` is refused before every other `input` handler of the extension; the turn calls no model; the next model call holds the refusal; a line from another extension and a resolver that throws both pass (D-RG8-01, D-RG8-02) | unit + cucumber | Unit: `test/domain/user-invocable.test.ts`, `test/orchestrators/typed-expansion.test.ts`, `test/edge/fork-output.test.ts`, `test/edge/typed-refusal.test.ts`, `test/index.test.ts`, with direct coverage; the scenario "A skill that is not user-invocable is refused when the user types it, and the next model call holds the refusal"; the adapter profile over the skill frontmatter, aliases, invocation, and fork features; the citation loop | ❌ W0 (`test/edge/typed-refusal.test.ts` and `features/step_definitions/skill/typed-refusal.steps.ts` are new) | ⬜ pending |
| 08-02-T2 | 08-02 | 2 | FMRUN-07 | T-08-04, T-08-06 | Each typed form of a refused skill (`/skill:demo-quiet a b`, `/demo:quiet`, `/quiet`) is refused under the name as typed; Pi's terminal shows the refusal (D-RG8-02) | cucumber | The Outline "Typing ... for a skill that the user may not type is refused under the name ..." and the scenario "In pi's terminal, a skill that the user may not type shows the refusal when typed", by anchored titles; the adapter profile over `features/skill/typed-refusal.feature` and `features/skill/aliases.feature` | ❌ W0 (`features/skill/typed-refusal.feature` is new) | ⬜ pending |
| 08-02-T3 | 08-02 | 2 | FMRUN-07 | T-08-04 | Each typed form of a refused command (`/demo:hidden x`, `/demo:hush`, `/hush`) is refused under the name as typed; the comment of `invocation-frontmatter.ts` names D-RG8-01 (D-RG8-02) | unit + cucumber | Unit: `test/domain/invocation-frontmatter.test.ts`; the scenario "A command that is not user-invocable is refused when the user types it, and the next model call holds the refusal" and the Outline "Typing ... for a command that the user may not type is refused under the name ..."; the adapter profile over the slash-command frontmatter, aliases, invocation, and typed-refusal features | ❌ W0 (`features/slash-command/typed-refusal.feature` is new) | ⬜ pending |
| 08-03-T1 | 08-03 | 3 | FMRUN-07 | T-08-11 | A refused line typed while a run is open is handled at once and joins nothing; the run's next model call holds the refusal (D-RG8-01) | cucumber | The scenario "A skill that the user may not type, typed while a run is open, adds nothing to the run, and the run's next model call holds the refusal"; the adapter profile over `features/skill/typed-refusal.feature` and `features/skill/run-effort.feature` | ✅ (after 08-02) | ⬜ pending |
| 08-03-T2 | 08-03 | 3 | FMRUN-07 | T-08-05 | A refused line runs no `UserPromptSubmit` or `UserPromptExpansion` hook, changes neither the model nor the thinking level, runs no `!` command, and starts no fork; each value that refuses refuses (D-RG8-01, D-RG8-03) | cucumber | The five scenarios of the task by anchored titles (hooks, model and thinking level, shell command, the value Outline, fork); the adapter profile over `features/skill/typed-refusal.feature` | ✅ (after 08-02) | ⬜ pending |
| 08-03-T3 | 08-03 | 3 | FMRUN-07 | T-08-12, T-08-13, T-08-14 | The model still reads a refused skill and runs a refused command through `run_plugin_command`; a command with both fields is refused on both paths (D-RG8-02, D-RG8-04) | cucumber | The three scenarios of the task by anchored titles; the adapter profile over `features/skill/model-reads.feature` and `features/slash-command/model-runs.feature`; the red run with the registration removed, guarded so `index.ts` is restored | ✅ | ⬜ pending |
| 08-04-T1 | 08-04 | 4 | FMRUN-07 | T-08-15, T-08-17 | The evidence page holds no machine path; the compatibility page states the refusal, its limits, and its citations (D-RG8-01 to D-RG8-04) | doc gates | grep gates on the two pages, the citation loop, and `pre-commit run markdownlint-cli2` on both files | ❌ W0 (`docs/research/claude-user-invocable.md` is new) | ⬜ pending |
| 08-04-T2 | 08-04 | 4 | FMRUN-07 | T-08-15, T-08-17 | The hooks page, the parity research, the PRD, and the competitive analysis state the refusal and its residual; no docs line added since 47987b15 holds a machine path (D-RG8-01, D-RG8-04) | doc gates | grep gates on the five pages, the added-line path gate, the citation loop, and markdownlint on the five files | ✅ | ⬜ pending |
| 08-04-T3 | 08-04 | 4 | FMRUN-07 | T-08-16 | The five D-RG8 rows carry the pending-review words; D-CF1-09, D-CF2-09, and D-CF3-02 name D-RG8-01; the codebase maps name the new files (D-RG8-05) | record gates | grep gates on `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, and `.planning/codebase/STRUCTURE.md` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only. The reason is either a limit of Pi or of the harness, a scenario of this phase that already runs the same user-visible path, or an item of the probe's "Not verified" list.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| A line whose source is another extension passes, and the resolver is not called (D-RG8-02) | 08-02-T1 | No harness extension sends a line through Pi's `input` event; a harness extension for this one case would test the harness | `test/edge/typed-refusal.test.ts` |
| A resolver that throws lets the line pass, with one debug line | 08-02-T1 | No scenario can make the resolver throw from outside the process | `test/edge/typed-refusal.test.ts` |
| A post that fails writes one debug line, and the line stays handled | 08-02-T1 | The harness cannot make Pi's `sendMessage` throw | `test/edge/typed-refusal.test.ts`, `test/edge/fork-output.test.ts` |
| A plugin name table that cannot load refuses nothing (one of the three states where a refused line still runs, T-08-08) | 08-02-T1 | A scenario would need a state file that breaks between the load and the typed line; the unit double runs the same path | `test/orchestrators/typed-expansion.test.ts` |
| A staged file that `update` rewrote, or that no state record lists, before `/reload` (the other two states, T-08-08) | 08-02-T1 | The table is loaded once for each session; a table that lacks the item runs the "not refused" path of the resolver | `test/orchestrators/typed-expansion.test.ts` |
| A staged file that cannot be read keeps its item invocable in the table | 08-01-T1 | The typed run of such an item already aborts in the existing invocation tests; only the table's verdict is new | `test/orchestrators/skill-alias-state.test.ts` |
| The refusal's `input` handler registers before the run settings and the hooks bridge | 08-02-T1 | The order is a fact of the factory; the hooks scenario of 08-03-T2 proves its effect | `test/index.test.ts` |
| Print mode shows nothing | 08-02-T1 | A Pi gap (rule 13c): Pi's print mode draws no custom message, and the handler has no print branch | none |
| Each value that spells true keeps the item typed and running (D-RG8-03) | 08-01-T1 | The behavior is the same as at HEAD; the existing invocation scenarios run items with no key | `test/domain/user-invocable.test.ts` |
| A pi-subagents child refuses a typed line too (rule 13f) | 08-02-T1 | The handler reads no child flag, so the main-session cases run the same code; the harness types no line in a child | `test/edge/typed-refusal.test.ts` |

---

## Wave 0 Requirements

No task installs a framework. Each item lands with the task that first needs it, in the same commit as its consumer. The research (`08-RESEARCH.md`, "Wave 0 Gaps") names these:

- [ ] `test/domain/user-invocable.test.ts`: the value table of D-RG8-03, each row parsed from YAML text by Pi's `parseFrontmatter` (08-01-T1)
- [ ] `test/edge/typed-refusal.test.ts`: input from an extension, a line that is not refused, a refused line (the message and `handled`), a resolver that throws, a post that fails, the renderer's registration (08-02-T1)
- [ ] `features/step_definitions/skill/typed-refusal.steps.ts`: the Then `the turn calls no model and posts one refusal message with this content:` (08-02-T1), and the Then `the project has no file {string} after the refusal` (08-03-T2)
- [ ] `features/step_definitions/model.steps.ts`: the When `the user prompts {string} and types {string} once the running tool has created {string}, which pi handles at once`, for a line that is typed while a run is open and that Pi answers as handled (08-03-T1)
- [ ] `features/skill/typed-refusal.feature` (08-02-T2) and `features/slash-command/typed-refusal.feature` (08-02-T3)
- [ ] `docs/research/claude-user-invocable.md`, the evidence page (08-04-T1)

---

## Manual-Only Verifications

None planned.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s for unit-only tasks
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
