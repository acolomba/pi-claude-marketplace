---
phase: "4"
slug: "current-models"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-26"
---

# Phase 4 -- Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | `node:test` on Node 24 for unit and integration tests, cucumber-js for the behavior that a user sees, and the parity gate for the ledger |
| **Config file** | `cucumber.json` with the profiles `adapter` and `builtin`. None for `node:test` |
| **Quick run command** | `npm run test:coverage:direct -- <source file>` for a source file with its test, and `npm run test:cucumber:profile -- --profile adapter --name '<scenario title>'` for a scenario |
| **Full suite command** | `npm run check`, at the end of the phase only |
| **Estimated runtime** | Measured in this container on 2026-12-26: 1 to 14 seconds for a source file with its test, 32 seconds for one scenario, and 11 to 82 seconds for a feature file. The checks of a commit take about 3 minutes |

---

## Sampling Rate

- **After every task commit:** the command of the task in the map below, which holds the changed source files and the changed features. The commit hook runs `npm run check:commit`
- **After every plan wave:** `npm run check:merge` on the merged tree, after `npm run parity:render`
- **Before `/gsd-verify-work`:** `npm run check`
- **Max feedback latency:** 90 seconds for one source file or one feature. The whole command of a task takes up to 6 minutes, because it names up to 18 source files or 6 features

While a task is in work, its executor runs one scenario by its title and one source file at a time. A cucumber run with a title that no scenario has ends with exit code 0, so the output must name 1 scenario.

Each new scenario is seen failing on the code before its change, and the SUMMARY says how it failed. The scripted model `faux/faux-1` is also the model of the session. So a model scenario passes for the wrong reason when it expects that model where the feature has no effect.

A container with no IPv6 fails two cases of `test/platform/http-hook-request.test.ts` (`[::1]` and `[::ffff:127.0.0.1]`), on the unchanged code too. There, `npm run check:merge` and a commit whose hook runs every source file with its test need the wrapper that `.planning/phases/01-the-ledger-and-its-gate/01-01-PLAN.md` describes. Cucumber runs outside of the wrapper. CI has IPv6.

Each run of Pi or of the workflow engine starts without `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. The commands in the plans remove them.

---

## Per-Task Verification Map

The exact command of a task stands in the `<automated>` element of its plan. Here it is shortened:

- `C <files>`: `npm run test:coverage:direct -- <files>`, with each path below `extensions/pi-claude-marketplace/`. It fails when a line, a branch, or a function of a file is not covered by its own test
- `F <features>`: `npm run test:cucumber:profile -- --profile adapter <features>`, with each path below `features/`
- `I <tests>`: the named integration tests with the reporter of `scripts/test-reporter.mjs`. They start real subagents of pi-subagents against a provider on the loopback address
- `P`: `CI=1 npm run check:parity`
- `L`: `list-fits.mjs` of `.planning/phases/03-release-check/03-02-PLAN.md`, which compares `02-MAINTAINER-LIST.md` with the ledger

T-04-SC stands in each plan: no plan installs a package.

| Task | Requirement | Behavior | Test Type | Automated Command | Threats | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 04-01, 1 | PMDL-01, PMDL-02 | A typed skill or command with `opus`, `best`, `sonnet`, or `opusplan` runs on version 5.6, and on the next older version of the family when Pi lacks it. An id of Opus 4.0 or 4.1 runs on the newest Opus. The name table holds both new names | unit, scenario | C `domain/claude-model.ts`, `domain/components/hooks/claude-model-names.ts`; F `skill/run-model.feature`, `slash-command/manifest-forms.feature` | T-04-01, T-04-02 | pending |
| 04-01, 2 | PMDL-01, PMDL-02 | A `PostModelSwitch` hook that names a 5.6 model runs on that switch and no other hook does, the install shows no mismatch, a prompt hook falls back to an older Haiku, and each step down writes one debug line | unit, scenario | C 7 files; F `hook/model-switch.feature`, `hook/prompt-hooks.feature`, `hook/agent-usage.feature`, `agent/frontmatter.feature`, `slash-command/run-model.feature` | T-04-03, T-04-04 | pending |
| 04-01, 3 | PMDL-01, PMDL-02 | The two rows say shipped, and the list for the maintainer fits the ledger | gate, script of the plan | P; L; the script of the plan | T-04-SC | pending |
| 04-02, 1 | BAREPLUGINSRC-01 | A text source without `./` is refused, and no reader asks a git host for it. Its neighbors and an object source work | unit, scenario | C 18 files; F `plugin/git-source.feature`, `plugin/github-transport.feature`, `skill/root-source-entries.feature`, `marketplace/hosted-relative-entry.feature`, `marketplace/submodules.feature` | T-04-05, T-04-06 | pending |
| 04-02, 2 | BAREPLUGINSRC-01, with the token part of PENF-03 | A hook, an async hook, and a `!` command get no token and no telemetry variable, and still get every other one | unit, scenario | C `shared/subprocess-env.ts`, `bridges/hooks/hook-env.ts`, `platform/prompt-shell.ts`, `bridges/hooks/dispatch-exec.ts`, `bridges/hooks/async-rewake/registry.ts`; F `hook/process.feature`, `hook/async.feature`, `skill/invocation.feature`, `slash-command/invocation.feature` | T-04-07, T-04-08, T-04-09 | pending |
| 04-02, 3 | BAREPLUGINSRC-01 | The row of the source has one limit, and the row of the variables keeps the one of PENF-03 | gate, script of the plan | P; L; the script of the plan | T-04-SC | pending |
| 04-03, 1 | PATHRULE-01 | An `if` rule with a path selects the files and the one tool that it selects in Claude Code. The 57 patterns that were tried there are unit rows in both modes | unit, scenario | C `bridges/hooks/if-field/glob.ts`, `bridges/hooks/if-field/index.ts`, `domain/components/hook-if-targets.ts`, `bridges/hooks/event-router.ts`, `bridges/hooks/skill-hook-overlay.ts`; F `hook/configuration.feature`, `hook/process.feature`, `skill/hooks.feature` | T-04-10 to T-04-14 | pending |
| 04-03, 2 | PATHRULE-01 | A path rule in `disallowed-tools` refuses what Claude Code refuses, with its texts, and `Write(<path>)` keeps its effect | unit, scenario | C `orchestrators/run-settings/limit-rules.ts`, `orchestrators/run-settings/tool-limits.ts`, `orchestrators/fork/hook-guard.ts`; F `skill/run-tool-limits.feature`, `slash-command/run-tool-limits.feature`, `hook/agent-hooks.feature` | T-04-10, T-04-14 | pending |
| 04-03, 3 | PATHRULE-01 | The six rows have the number of limits that the plan names | gate, script of the plan | P; L; the script of the plan | T-04-11 | pending |
| 04-04, 1 | PMDL-01 | A real subagent whose file names `claude-plugins/opus` runs on the Opus that the session's provider offers, or on the session's own Opus | unit, conformance with real children | C `domain/agent-model.ts`, `shared/agent-model-slot.ts`, `orchestrators/agent-models/virtual-models.ts`, `child-hooks.ts`, `index.ts`; I `test/integration/agent-model-conformance.test.ts` | T-04-16 to T-04-20 | pending |
| 04-04, 2 | PMDL-01 | The same for a background call, `tasks`, a chain, a workflow, `/run`, both kinds of fork, a nested agent, and a model in the call | unit, conformance with real children | C `orchestrators/agent-models/child-models.ts`, `orchestrators/agent-models/virtual-models.ts`, `child-hooks.ts`, `index.ts`; I `test/integration/agent-model-conformance.test.ts`, `test/integration/required-child-extension-conformance.test.ts` | T-04-15, T-04-16, T-04-17, T-04-20 | pending |
| 04-04, 3 | PMDL-01 | Hook inputs name the real model, a skill never runs on one of our models, and a workflow step with a family word runs on a model with a key | unit, scenario, gate | C `domain/agent-model.ts`, `edge/run-model.ts`, `bridges/hooks/hook-model.ts`, `bridges/hooks/model-switch.ts`, `bridges/hooks/translation-context.ts`; F `hook/model-switch.feature`, `workflow/agent-steps.feature`, `skill/run-model.feature`; P | T-04-21 | pending |
| 04-05, 1 | PMDL-01, PMDL-04 | After an install without the flag, an agent runs on the newest model of the family that its file names, also when Pi gets it after the install. The flag changes nothing, and `reinstall` moves an older agent | unit, conformance with real children, scenario | C `bridges/agents/convert.ts`, `bridges/agents/frontmatter.ts`, `bridges/agents/stage.ts`, `domain/claude-model.ts`, `domain/fork-agent.ts`; I `test/integration/agent-model-conformance.test.ts`, `test/integration/workflow-engine-agent-registry.test.ts`; F `agent/frontmatter.feature`, `agent/invocation.feature`, `agent/options.feature` | T-04-22, T-04-24 | pending |
| 04-05, 2 | PMDL-01, PMDL-04 | A model that cannot run gives the session's model and one warning, an agent of the session's family runs on the session's model, forks and workflow steps follow the agent, and an agent starts where its child loads no extension | unit, scenario | C 8 files; F `agent/invocation.feature`, `skill/fork.feature`, `workflow/agent-steps.feature`, `hook/foreground-children.feature` | T-04-23 to T-04-26 | pending |
| 04-05, 3 | PMDL-01, PMDL-04 | The rows cite the new scenarios, and none tells the user to install with the flag | gate | P; `npm run check:features`; a search in `parity/agents.json` | T-04-22 | pending |
| 04-06, 1 | PMDL-04 | The command line takes `--map-model` and drops it, and Pi's menu says that it has no effect | types, unit, scenario | `npm run typecheck`; C 6 files; F `plugin/install.feature`, `plugin/update.feature`, `plugin/usage-errors.feature`, `agent/frontmatter.feature` | T-04-27 | pending |
| 04-06, 2 | PMDL-04 | Both README files, the requirements document, and one more page no longer ask for the flag | static, unit | the searches of the plan; `npm run test:unpaired` | T-04-28 | pending |
| 04-07, 1 | PMDL-03 | `CLAUDE_CODE_SUBAGENT_MODEL` sets the model of an agent only when neither the call nor the file names one, also in `tasks` and a chain, and the hooks see each call as the model wrote it | unit, scenario | C `orchestrators/agent-models/subagent-default.ts`, `orchestrators/agent-models/agent-start.ts`, `edge/agent-model.ts`, `index.ts`; F `agent/invocation.feature`, `hook/agent-tool.feature` | T-04-29 to T-04-33 | pending |
| 04-07, 2 | PMDL-03 | The variable sets the model of a fork only when neither the skill nor its agent names one, and never for `Explore` and `Plan` | unit, scenario | C `orchestrators/fork/plugin-agent.ts`, `orchestrators/fork/run-fork.ts`, `index.ts`; F `skill/fork.feature`, `skill/run-model.feature` | T-04-29, T-04-30, T-04-31 | pending |
| 04-07, 3 | PMDL-03 | The row of the variable names the starts that it does not reach, and its five neighbors have a row | gate, script of the plan | P; `npm run check:features`; the script and the search of the plan | T-04-SC | pending |

---

## Roadmap Criteria

| Criterion | Proof | What it shows |
| --- | --- | --- |
| 1 | `features/skill/run-model.feature` "A typed skill whose model is an alias runs on the newest model of the family", `features/slash-command/manifest-forms.feature` "A command map entry's model runs the command on that model", and `features/agent/invocation.feature` "An agent runs on the newest model of the family that its file names, also when pi gets it after the install" | Pi offers 5.5 and 5.6, and the skill, the command, and the agent run on 5.6 |
| 2 | The same agent scenario, and `test/integration/agent-model-conformance.test.ts` | Pi gets the 5.6 models after the install, and the agent runs on them after a reload and with no new install. Each kind of start gets the model of the session's provider |
| 3 | `features/hook/model-switch.feature` "A PostModelSwitch hook that names a 5.6 model runs on a switch to that model and one that names the 5.5 model does not", and "A plugin whose PostModelSwitch matchers name the 5.6 models installs with no hook matcher mismatch" | The matcher selects one model, and the install does not complain about the new names |
| 4 | The scenarios with `CLAUDE_CODE_SUBAGENT_MODEL` in `features/agent/invocation.feature` and `features/skill/fork.feature` | A single call, each entry of `tasks`, each step of a chain, and a fork follow the variable. A child of a workflow, `/run`, an RPC start, and a step of the workflow engine do not, which the row says as a limit (D-CPL4-09) |
| 5 | The agent scenario of criterion 1, and `features/agent/frontmatter.feature` "The flag --map-model changes nothing about an installed agent" | The install has no flag in the first one, and the flag changes nothing in the second one |

---

## Wave 0 Requirements

No framework is missing. Each gap of the research is closed by the task that needs it, before the code that depends on it:

- `test/integration/agent-model-conformance.test.ts`, with real children for each way to start a subagent: plan 04-04, tasks 1 and 2. It proves that a child knows our models before the first agent file names one (plan 04-05)
- `features/lib/real-subagent-child.ts` offers more than one version of a family: plan 04-04, task 1
- The tried path patterns as a table in `test/bridges/hooks/if-field/glob.test.ts`: plan 04-03, task 1
- No virtual model without a key: a unit test of the registration, plan 04-04, task 2

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
| --- | --- | --- | --- |
| `/model`, the model cycle, and the views of pi-subagents show the models of the provider `claude-plugins` with a name that a user understands | PMDL-01 | A scenario checks the model of a call and not how a list looks | Install a plugin with an agent, open `/model`, and read the entries of `claude-plugins`. `docs/agents-compatibility.md` describes them |
| A real Claude provider runs an agent with `model: opus` on Opus 5.6 | PMDL-01 | The tests use a scripted provider, because the check must work with no key and no network | Start Pi with an Anthropic key, run an agent with `model: opus`, and read the model in the usage that pi-subagents shows |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency under 90 seconds for one source file or one feature
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
