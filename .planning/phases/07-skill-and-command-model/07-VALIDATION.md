---
phase: "7"
slug: "skill-and-command-model"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-18"
---

# Phase 7 — Validation Strategy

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
| **Estimated runtime** | one unit test file: under 30 seconds; one scenario: seconds once Pi's compile cache is warm, ten seconds or more cold; a profile run over three to six features: a few minutes; `npm run check`: about 20 minutes on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the task's `<verify>`: the owner test of each changed source file with the quick run command, then its direct coverage; for a task with scenarios, each new scenario by its anchored title
- **After every plan wave:** `npm run check` on the combined tree (the orchestrator runs it; a task never does)
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** about 30 seconds for a task whose `<verify>` runs unit tests only; a task with scenarios takes minutes

---

## Per-Task Verification Map

Each row below is one behavior that a task must prove. A Task ID is `<plan>-T<task number>`; each task's `<verify>` holds its exact commands, and each plan runs in its own wave, in sequence. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios, and the unit tests of the same row follow "Unit:". Every scenario of a feature file named here is new unless the row says it changes one.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 07-01-T1 | 07-01 | 1 | FMRUN-05 | T-07-05, T-07-06 | The name rule reads only Pi's in-memory registry, with no network and no key read, and gives a target only for a model that Pi holds with a key; a `model` value that is not a non-empty string is no model | unit + cucumber | no new scenario: the existing scenarios of `features/skill/run-effort.feature`, `features/skill/invocation.feature`, and `features/agent/frontmatter.feature` still pass under the adapter profile. Unit: `test/domain/claude-model.test.ts` (one table per step of the name rule), `test/bridges/agents/convert.test.ts`, `test/domain/run-settings.test.ts`, `test/edge/run-model.test.ts`, `test/edge/skill-aliases.test.ts`, `test/orchestrators/run-settings/run-record.test.ts` (`expect` keeps the target) | ✅ (`test/domain/claude-model.test.ts`, `test/edge/run-model.test.ts`) / ✅ (the others) | ✅ green |
| 07-01-T2 | 07-01 | 1 | FMRUN-05 | T-07-01, T-07-02, T-07-03 | A typed start switches only to its resolved target, only through the one guarded switch; no rejection of `pi.setModel` leaves a Pi handler; the session's model and level come back after the run | unit + cucumber | `features/skill/run-model.feature`: a typed skill with a model runs each model call of its run on that model; the prompt after it runs on the session's model; an effort that the model lacks runs at the nearest lower level of that model and the level comes back. Unit: `test/shared/own-model-switch.test.ts`, `test/orchestrators/run-settings/run-record.test.ts`, `test/edge/run-settings.test.ts`, `test/index.test.ts` | ✅ (`test/shared/own-model-switch.test.ts`) / ✅ (the others) | ✅ green |
| 07-01-T3 | 07-01 | 1 | FMRUN-05 | T-07-04 | A start by the model never switches the session's model | unit + cucumber | `features/skill/run-model.feature` and `features/slash-command/run-model.feature`: a skill that the model reads and a command that the model runs with `run_plugin_command` run on the session's model whatever model their frontmatter names (guards). Unit: `test/orchestrators/run-settings/run-record.test.ts` (`start` opens nothing for settings with no effort and no limit) | ✅ | ✅ green |
| 07-02-T1 | 07-02 | 2 | FMRUN-05 | T-07-11 | The return never overrides a model that the user picked during the run | unit + cucumber | `features/skill/run-model.feature`: a second typed skill with a model during the run of the first gives the session the model from before the first; a model that the user picks during the run stays (guard); a user who picks another model and then the skill's model keeps the skill's model (guard); a level that the user chooses during the run stays on the session's model (guard). Unit: `test/orchestrators/run-settings/run-record.test.ts` | ✅ | ✅ green |
| 07-02-T2 | 07-02 | 2 | FMRUN-05 | T-07-07, T-07-08, T-07-09, T-07-10 | A forged or stale entry switches at most to a keyed model of the user's own registry; a crash, an Escape, a `/new`, and a failed run all end on the session's model; no rejection leaves `session_start` | unit + cucumber | `features/skill/run-model.feature`: a skill's model does not outlive a pi process killed during the run of the skill; the model comes back after the user stops the run with Escape (guard); a skill's model does not outlive a run that fails (guard). Unit: `test/orchestrators/run-settings/run-entry.test.ts`, `test/orchestrators/run-settings/run-record.test.ts` (forged, keyless, gone, and earlier-form entries), `test/edge/run-settings.test.ts` | ✅ | ✅ green |
| 07-02-T3 | 07-02 | 2 | FMRUN-05 | — | N/A | unit + cucumber | `features/slash-command/run-model.feature`: a typed command with a model runs each model call of its run on that model; `features/skill/run-model.feature`: a typed skill whose line another extension rewrites still runs its model calls on the skill's model. Unit: `test/edge/command-invocation.test.ts`, `test/orchestrators/run-settings/run-record.test.ts` (`runStarting`) | ✅ | ✅ green |
| 07-03-T1 | 07-03 | 3 | FMRUN-05 | T-07-13, T-07-14 | An own switch neither runs hooks nor erases the pending hook output of a user's switch | unit + cucumber | `features/hook/model-switch.feature`: a typed skill with a model runs no PostModelSwitch hook for its switch or for the return. Unit: `test/bridges/hooks/model-switch.test.ts`, `test/bridges/hooks/event-router.test.ts`, `test/index.test.ts` | ✅ | ✅ green |
| 07-03-T2 | 07-03 | 3 | FMRUN-05 | T-07-12 | A switch that the user makes during the run still runs its hooks | unit + cucumber | `features/hook/model-switch.feature`: a model switch by the user during the run of a skill with a model still runs the PostModelSwitch hooks (guard). Unit: `test/bridges/hooks/model-switch.test.ts` | ✅ | ✅ green |
| 07-04-T1 | 07-04 | 4 | FMRUN-05 | T-07-15, T-07-16, T-07-17 | The warning shows the author's value JSON-quoted, with control characters as code points, cut to 64 characters; a value that cannot run never moves the run to another model | unit + cucumber | `features/skill/run-model.feature` and `features/slash-command/run-model.feature`: a typed skill and a typed command with a model pi does not have run on the session's model and warn once, the skill at its own effort. Unit: `test/edge/run-model.test.ts`, `test/domain/invocation-frontmatter.test.ts`, `test/edge/fork-output.test.ts`, `test/edge/skill-aliases.test.ts`, `test/edge/command-invocation.test.ts` | ✅ | ✅ green |
| 07-04-T2 | 07-04 | 4 | FMRUN-05 | T-07-16 | A model that only a provider without a key offers is never used | cucumber | `features/skill/run-model.feature`: a typed skill whose model only a provider without a key offers runs on the session's model and warns that the key is missing | ✅ | ✅ green |
| 07-05-T1 | 07-05 | 5 | FMRUN-05 | T-07-18 | A fork's definition names only a resolved model that Pi holds with a key | unit + cucumber | `features/skill/run-model.feature`: a typed skill that forks with a model runs its child on that model and keeps the session's model; a typed skill with a model that forks without pi-subagents runs in the session on that model and gives the model back; `features/slash-command/run-model.feature`: a typed command that forks with a model runs its child on that model. Unit: `test/orchestrators/fork/run-fork.test.ts`, `test/edge/skill-aliases.test.ts`, `test/edge/command-invocation.test.ts` | ✅ | ✅ green |
| 07-05-T2 | 07-05 | 5 | FMRUN-05 | T-07-19, T-07-20 | A start by the model never moves the session's model, also when its fork ends in the session | unit + cucumber | `features/skill/run-model.feature`: a typed skill that forks in the background with a model launches its child on that model (the launch stand-in); the model's read of a skill that forks with a model runs its child on that model; `features/slash-command/run-model.feature`: the model's `run_plugin_command` call for a command that forks with a model pi does not have runs its child on the session's model and warns once. Unit: `test/edge/skill-read.test.ts`, `test/edge/command-tool.test.ts` | ✅ | ✅ green |
| 07-06-T1 | 07-06 | 6 | FMRUN-05 | T-07-27 | The proof path of the real background child is chosen from pi-subagents' code and the fixture and recorded before any change | content gate | the `<verify>` of the task: `07-VALIDATION.md` holds exactly one `**Real child proof:**` line, and it names `scenario`, `fallback-fixture`, or `fallback-model`; the pi-subagents files and lines that carry the model are recorded in the SUMMARY | ✅ | ✅ green |
| 07-06-T2 | 07-06 | 6 | FMRUN-05 | T-07-21, T-07-22, T-07-27 | The real child fixture accepts only the models it declares; a fallback never drops the proof without its carriers | cucumber (`@mcp`, under both profiles) on the scenario path; content gates on a fallback path | the `<automated>` block of the path that the proof-path line names. Scenario path: `features/skill/run-model.feature`: a typed skill that forks in the background with a model runs its real child on that model (guard over 07-05-T1), by its anchored title under the adapter and the builtin profile, then every scenario of `features/skill/run-model.feature`, `features/skill/fork.feature`, `features/plugin/subagent-child.feature`, and `features/agent/frontmatter.feature` under both profiles. Fallback paths: the Manual-Only row below and a Phase 17 criterion of `.planning/ROADMAP.md`; on `fallback-model` also the `FORKMODEL-01` entry of `.planning/BACKLOG.md` and its sentence in `docs/skills-commands-compatibility.md` | ✅ | ✅ green |
| 07-07-T1 | 07-07 | 7 | FMRUN-05 (FMRUN-08 for its install part; FMRUN-08 stays open) | — | N/A | unit + cucumber | `features/skill/frontmatter.feature` and `features/slash-command/frontmatter.feature` (changed scenarios): install names `paths, hooks` and not `model`; `features/slash-command/manifest-forms.feature` (changed scenario): a command map entry's model runs the command on that model. Unit: `test/domain/invocation-frontmatter.test.ts`, `test/bridges/commands/staged-command.test.ts`, `test/bridges/commands/stage.test.ts`, `test/bridges/skills/stage.test.ts` | ✅ | ✅ green |
| 07-07-T2, 07-07-T3 | 07-07 | 7 | FMRUN-05 | T-07-23, T-07-24, T-07-25, T-07-26 | No machine path is published; each cited scenario line is a scenario title, and the SUMMARY lists each re-pointed citation with the scenario chosen and why, and each removed one as a claim without a scenario | content gates | the `<verify>` of each task: the research file, the Model section, every citation of the two compatibility pages, the proof path of the background lane (and `FORKMODEL-01` on the model fallback), the decision rows and amendment notes, the codebase map, and the backlog note | ✅ (`docs/research/claude-skill-model.md`) / ✅ (the others) | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only. The reason is either a limit of Pi or of the harness, a scenario of this phase that already runs the same user-visible path, or an item of the probe's "Not verified" list.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| A skill whose model is the session's model makes no switch (D-RG7-04) | 07-01-T2 | the model and the calls are the same with or without the switch; only the level reset that Pi would do differs, and a scenario of the effort cannot tell it from the run's own level | `test/orchestrators/run-settings/run-record.test.ts` |
| A skill with only `model` that the model reads or runs opens no record | 07-01-T3 | the guard scenarios of 07-01-T3 run the same paths, and a record that never opens leaves no trace a scenario can read | `test/orchestrators/run-settings/run-record.test.ts` |
| A `pi.setModel` that returns false or throws | 07-01-T1, 07-01-T2 | the harness cannot make Pi's switch fail for a model that has a key; a model without a key is caught before the switch, which the scenario of 07-04-T2 shows | `test/orchestrators/run-settings/run-record.test.ts`, `test/edge/run-model.test.ts` |
| The order of candidates across providers, Bedrock regions, dated ids, and batch or fast ids (D-RG7-02) | 07-01-T1 | the harness offers one provider with a key, and the order needs the provider shapes that Pi ships | `test/domain/claude-model.test.ts` |
| A switch by the user to the skill's own model while the extension's switch runs (D-RG7-05) | 07-03-T2 | RPC cannot place a user's switch inside the extension's own `pi.setModel` call | `test/bridges/hooks/model-switch.test.ts`, `test/shared/own-model-switch.test.ts` |
| The heal when the model to restore is gone or has no key, a forged entry, and an entry of the earlier form | 07-02-T2 | the harness cannot remove a model or a key between two starts of one sandbox, and a scenario cannot write a session entry past the extension | `test/orchestrators/run-settings/run-record.test.ts`, `test/orchestrators/run-settings/run-entry.test.ts` |
| A `/new` during the run | 07-02-T2 | a new session starts on Pi's startup model, so a scenario cannot tell the return apart (a run that fails has its own guard scenario in 07-02-T2) | `test/orchestrators/run-settings/run-record.test.ts`, `test/edge/run-settings.test.ts` |
| The heal's switch runs no `PostModelSwitch` hook | 07-02-T2, 07-03-T1 | what Claude Code does on a resume after a crash is on the probe's "Not verified" list, so no scenario pins it | `test/orchestrators/run-settings/run-record.test.ts` (the heal switches through the marked switch), `test/bridges/hooks/model-switch.test.ts` (a marked switch runs no hook) |
| The 64-character cut and the code points of control characters in the warning | 07-04-T1 | the scenarios show the line's form; the cut and the code points are text rules of `shownValue`, whose install-line scenarios already show a code point | `test/edge/run-model.test.ts`, `test/domain/invocation-frontmatter.test.ts` |
| The value `default` gets the warning (D-RG7-02) | 07-04-T1 | it takes the path of an unknown value, which a scenario shows | `test/edge/run-model.test.ts`, `test/domain/claude-model.test.ts` |
| A fork that the model started and that ends in the session switches nothing | 07-05-T2 | its user-visible result is the session's model, which the guard scenarios of 07-01-T3 show on the same start paths | `test/edge/skill-read.test.ts`, `test/edge/command-tool.test.ts` |
| A `run_plugin_command` fork whose model runs | 07-05-T2 | the fork code is the one that the model's read runs, whose scenario puts the child on the model | `test/edge/command-tool.test.ts`, `test/orchestrators/fork/run-fork.test.ts` |
| A model scope of pi-subagents that refuses the model | 07-05-T1 | a scope needs the user's own pi-subagents settings, which the harness does not write; the refusal takes the refused-launch path of D-RG6-05 with no new code, and the docs name it (07-07-T2) | `test/orchestrators/fork/run-fork.test.ts` (a refused launch fails with its reason) |
| A pick by the user while the switch to the start's model is under way | 07-02-T1 | RPC cannot place a pick inside the extension's own `pi.setModel` call | `test/orchestrators/run-settings/run-record.test.ts` (a switch to the start's model that ends after a pick of the user; a pick that Pi runs after it took the start's model) |
| A pick by the user while the switch back at the end runs | 07-02-T1 | the same limit: the pick lands inside the switch back | `test/orchestrators/run-settings/run-record.test.ts` (a pick of the user while the end of the run switches back wins, and the level comes back) |
| A newer pick while the record switches to an earlier pick at the end | 07-02-T1 | the same limit | `test/orchestrators/run-settings/run-record.test.ts` (a newer pick of the user while the record switches to an earlier pick wins; a switch to the pick that Pi refuses leaves the model and level) |
| A close under way that fails, and a run start whose own close fails | 07-02-T2 | the harness cannot make a close fail for a session that works | `test/orchestrators/run-settings/run-record.test.ts` (a run start after a close under way that fails still opens a start; a close that throws at the run start still opens a start, with one debug line, for an error and for a thrown text) |
| The crash windows that the compatibility page lists: between a second typed start's session entry and its switch, and after Pi took the model of a start whose switch a pick overlapped | 07-02-T2 | a scenario cannot stop Pi at a chosen line inside a switch; the crash scenario ends the process during a run only | `test/orchestrators/run-settings/run-record.test.ts` (the entry is written before the switch, which the call order of the pick cases shows; the heal cases switch back, or keep the model of a pick, and heal the level) |

---

## Wave 0 Requirements

No task installs a framework. Each item lands with the task that first needs it, in the same commit as its consumer.

- [x] `features/lib/scripted-model/script.ts` and `features/lib/scripted-model/extension.ts`: the model of each call (07-01-T2); the provider without a key (07-04-T2)
- [x] `features/step_definitions/model.steps.ts`: `the model calls run on these models:` (07-01-T2); `pi's model is {string}` (07-02-T1); the prompt rewriter's Given (07-02-T3); the switch-and-wait step during a run (07-03-T2); the keyless provider's Given (07-04-T2)
- [x] `features/support/world.ts` and `features/step_definitions/session.steps.ts`: the restart kind `continue-after-crash-keeping-model` and its step (07-02-T2); the profile field `keylessProvider` (07-04-T2)
- [x] `features/lib/input-rewriter.ts` (07-02-T3)
- [x] `features/step_definitions/companion.steps.ts`: the companions Given with an extra model (07-05-T1)
- [x] `features/lib/subagent-launch-stand-in.ts` and `features/step_definitions/skill/fork.steps.ts`: the model of the registered definition in each launch, with its two steps (07-05-T2)
- [x] `features/lib/real-subagent-child.ts`: the second model and the step that reads the models of the real fork (07-06-T2, on the scenario path only)
- [x] New test pairs: `test/domain/claude-model.test.ts` and `test/edge/run-model.test.ts` (07-01-T1); `test/shared/own-model-switch.test.ts` (07-01-T2)
- [x] `features/skill/run-model.feature` and `features/slash-command/run-model.feature` (07-01)

---

## Manual-Only Verifications

None planned. R13 of `07-CONTEXT.md` (D-RG7-06) asks for a scenario with a real background child when the real-child fixture can take a second model through a change to the fixture alone. 07-06-T1 reads pi-subagents 0.89.2 and the fixture and sets the line below to the path it takes: `scenario`; `fallback-fixture`, when the fixture cannot take the second model that way; or `fallback-model`, when the child runs on another model than its definition names (assumption A4 is wrong). On either fallback, 07-06-T2 replaces the placeholder row with the row `The real child of a background fork runs on the model of its skill`, with the manual steps, and adds a Phase 17 success criterion to `.planning/ROADMAP.md`; on `fallback-model` it also adds the `FORKMODEL-01` entry to `.planning/BACKLOG.md` and names the difference in `docs/skills-commands-compatibility.md`. The verify of 07-06 fails while the line names no path or while a carrier of its path is missing, and 07-06-SUMMARY.md records the path with its evidence.

**Real child proof:** scenario

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-19

---

## Validation Audit 2026-12-19

Audited commit: 4d6d7969 (branch features/runtime-gaps, clean tree).

| Metric | Count |
|--------|-------|
| Rows in the map | 16 |
| Covered | 16 |
| Partial | 0 |
| Missing | 0 |
| Gaps filled by the audit | 0 |
| Escalated | 0 |

Evidence at HEAD: every scenario and unit file that the map names exists, and the unit cases of the "Behaviors with no scenario" section exist under their current titles. The unit files run 259 of 259 under `scripts/isolated-pi-home.mjs` (`run-record`, `run-entry`, `own-model-switch`, `run-model`, `claude-model`, `model-switch`). The three feature files `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, and `features/hook/model-switch.feature` run 59 of 59 scenarios under the adapter profile. Every `features/...feature:<line>` citation of the two compatibility pages points at a `Scenario` line. The review fix passes added one scenario (a user who picks another model and then the skill's model) and five "no scenario" behaviors, now listed above. The 07-02 level and run-start cases and the install scenarios of 07-07 (the every-field skill scenario and the command one carry `model: opus` and report only `paths, hooks`) assert their behavior.
