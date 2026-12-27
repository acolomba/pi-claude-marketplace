---
phase: "4"
slug: "current-models"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 4 -- Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The phase lets a plugin's text choose the model of an agent, closes a way for a stranger's repository to come in, keeps two groups of variables from hooks, and reads path rules anew. The audit read `f06205c..fadcee9`, ran the real modules with hostile input, and took 17 mitigations out of a scratch copy, of which 15 made a unit test fail. The other two are a text for a version and the last finding below. In the checkout, 18 unit test files, the 14 tests with real children, and 38 scenarios ran, and all passed. One medium threat was open, below the blocking level: an agent could send its prompt to another provider than that of the conversation (T-04-17). It and the findings were closed afterwards in `78c04f4` to `124dcab`, as the rows say.

## Trust Boundaries

| Boundary | Description | Data Crossing |
| --- | --- | --- |
| A plugin's files to the choice of a model | The author of a plugin names the model of an agent, a skill, a command, or a hook | Third-party text |
| The router to a provider | The chosen provider gets the prompt of a subagent and bills the user | The conversation, the user's keys |
| A catalog to the installer | The author of a marketplace writes the source of each entry | Third-party text, then code that runs as the user |
| Pi's environment to a plugin's script | A hook or a `!` command reads what Pi inherited | Tokens and keys |
| The model to a tool | The model names a path, and a rule of a plugin decides about it | Paths of the user's files |
| The environment to a background child | The child reads a variable that any program could have set | Names of models |
| Settings files to the router and to a call | The lists of the user and of a trusted project limit the models | Settings |
| A plugin's text and a variable to the terminal | A warning and a debug line show a value | Third-party text |

## Threat Register

All code paths are below `extensions/pi-claude-marketplace/`. `M` = `domain/claude-model.ts`, `A` = `domain/agent-model.ts`, `L` = `domain/model-scope.ts`, `V` = `orchestrators/agent-models/virtual-models.ts`, `S` = `orchestrators/agent-models/agent-start.ts`, `K` = `orchestrators/agent-models/child-models.ts`, `O` = `shared/agent-model-slot.ts`, `N` = `edge/agent-model.ts`, `G` = `bridges/hooks/if-field/glob.ts`, `E` = `shared/subprocess-env.ts`. The line numbers are those of `fadcee9`. "Red without it" means that the audit took the mitigation out of a scratch copy and a unit test failed.

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-04-01 | Elevation of privilege | a skill that names a dearer model with `opus` | low | accept | See R-04-01. `CHANGELOG.md:7` names the cost | closed |
| T-04-02 | Information disclosure | a step to a model of another provider | medium | mitigate | A candidate comes only from the models with a key (`M:158`, `M:296`). Trial: with a key for one provider, `sonnet` stepped down there, and `provider/id` of another one gave `no-key`. What counts as a key is a finding below | closed |
| T-04-03 | Tampering | control characters of a `model` value in the debug log | low | mitigate | `shownValue` (`edge/run-model.ts:36-37`, `:97`) and the redaction in `shared/debug-log.ts:34`. Trial: escape, line break, and direction signs came out as code points. A cut key is a finding below | closed |
| T-04-04 | Denial of service | a hook that guards a model switch, and a model without a name | medium | mitigate | A model with no Claude Code name runs every hook of the event (`features/hook/model-switch.feature:28`, `domain/components/hooks/claude-model-names.ts`) | closed |
| T-04-05 | Elevation of privilege | a source without `./` that clones a stranger's repository | high | mitigate | `parseEntrySource` (`domain/source.ts:616-624`) in the resolver (`domain/plugin-resolver.ts:689`). Trial: 14 texts (among them `owner/repo`, https, `git@`, `ssh://`, `file://`, `~`, an absolute path, an option) are refused. Red without it. The scenario at `features/plugin/git-source.feature:145` asserts that the git host gets no request | closed |
| T-04-06 | Elevation of privilege | the other readers of an entry's source | high | mitigate | I followed each reader of `entry.source`. All that can reach git use the function: `fetch.ts:366`, `install-cascade.ts:836`, `clone-cache.ts:1294`, `update-constraint-gate.ts:123` (each red without it), `update-preflight.ts:456` and `:1114`, `install-flow-ledger.ts:317`, `reconcile/convergence.ts:315`. The submodule step asks for `./` itself (`domain/submodule-selection.ts:193-199`) | closed |
| T-04-07 | Information disclosure | the login token and the telemetry headers in a hook | high | mitigate | One filter (`E:11-42`) in the one builder of the command, async, and rewake lanes (`bridges/hooks/hook-env.ts:122`, `bridges/hooks/async-rewake/registry.ts:1003`) and for `!` commands (`platform/prompt-shell.ts:390`). Red without it in both. Scenarios `features/hook/process.feature:354` and `features/skill/invocation.feature:75`. An HTTP hook gets none of the names in a header (trial). Pi's Bash tool still gets them, as `docs/env-vars.md:221` says | closed |
| T-04-08 | Denial of service | a hook that loses a variable it needs | medium | mitigate | A closed list and one prefix (`E:11-22`). The options and the session variables come after the filter (`hook-env.ts:122-135`). Trial: 7 other names stay, `MY_OTEL_X` too, and Pi's own environment does not change | closed |
| T-04-09 | Information disclosure | token names that a later release adds | low | accept | See R-04-02 | closed |
| T-04-10 | Elevation of privilege | a path rule that misses a file | high | mitigate | One compiler for both fields (`G:759-785`), the paths that Pi's tools open (`bridges/hooks/tool-input.ts:97`, `if-field/index.ts:506`), and more tools for a limit (`domain/components/hook-if-targets.ts:109-119`, `orchestrators/run-settings/limit-rules.ts:279`). Trial: 11,488 calls of six tools in 19 spellings under 8 rules, each on a file that Pi would open. None got through, and none was refused without cause. The unit table holds 46 patterns and 12 rows for folders in both modes. The plan spoke of 57 patterns. The 11 scenarios about path rules in `features/skill/run-tool-limits.feature` and `features/hook/configuration.feature` that I ran passed. The open ways of PHRN-09 are below | closed |
| T-04-11 | Elevation of privilege | a guard hook with `Edit(...)` that no longer runs on a write | medium | mitigate | `CHANGELOG.md:25` says what to write in its place. The table in `docs/hooks-compatibility.md` names the tool of each rule. Scenario `features/hook/configuration.feature:582` | closed |
| T-04-12 | Denial of service | a pattern that takes very long | medium | mitigate | A set of positions and no regular expression (`G:616-701`). Trials: patterns of 9,000 to 12,000 characters against a path of 7,000 took 0.1 to 0.6 seconds | closed |
| T-04-13 | Elevation of privilege | command rules that change with the path rules | medium | mitigate | The path rules have a tokenizer of their own (`G:474-528`). The Bash rules keep theirs (`G:186`, `G:363`). The two unit files, 872 tests, pass | closed |
| T-04-14 | Tampering | another letter case or `./` | medium | mitigate | Both sides are folded (`G:766-779`). The trial of T-04-10 holds capitals, `./`, `//`, `..`, `~`, and `file://` | closed |
| T-04-15 | Spoofing | a forged variable of a background child | medium | mitigate | Size, shape, and form of each id (`K:24-34`, `K:101-121`), and the parent is only looked up among the models with a key (`V:220-222`). Trials: 7 of 8 forged values gave the six words only. The eighth added `../../x`, a name of the allowed form that no registry holds. An unknown parent or one of our models counted as none | closed |
| T-04-16 | Denial of service | a throw in the entry of the children | high | mitigate | `child-hooks.ts:50-56`, `O:150-156`, `O:164-187`. Red without it. Trials: a throw of Pi's own call and 5 broken slots left the start of the child alone | closed |
| T-04-17 | Information disclosure | a subagent that sends its prompt to a provider that the user did not expect | medium | mitigate | The audit found it open: a newer version on another provider won over an older one on the provider of the session. Since `78c04f4`, `firstVersion` tries every version of the family on the session's provider first (`M:267`, `M:316-320` of that commit, D-CPL4-02). Two scenarios and four unit rows fail with the old order. When that provider has no model of the family, another one with a key still gets the prompt. `docs/agents-compatibility.md` says so, names keys of the shell, and names `subagents.modelScope` as the way to stop it. Since `b94ddd9`, a full id also takes a newer version of the session's provider before another provider | closed |
| T-04-18 | Denial of service | a router that answers with one of our models | medium | mitigate | `physicalModels` for both lists (`V:220`, `V:224`) and the session's model as the last choice (`A:176-194`). Trial: an agent file with `claude-plugins/opus` ran on the session's model. No unit test holds the filter at `V:220`, see below | closed |
| T-04-19 | Tampering | control characters or a huge value as an id | medium | mitigate | `A:34-40`, `A:66-80`. Trial: of 400,000 random texts, each id held allowed characters only and at most 200 of them | closed |
| T-04-20 | Elevation of privilege | Pi starts on one of our models by itself | medium | mitigate | A main Pi registers nothing in its factory, and later only beside another model with a key (`V:374-380`, `V:392-406`). Red without it. Trial: with no other key, no model and no variable | closed |
| T-04-21 | Repudiation | a record that names a virtual id | low | accept | See R-04-03 | closed |
| T-04-22 | Elevation of privilege | an installed plugin that moves its agents to a dearer model | medium | mitigate | A load changes no file (`features/agent/frontmatter.feature:1547`). `CHANGELOG.md:7-8` and `docs/agents-compatibility.md:11` and `:84` name the cost and the automatic update. The user's `subagents.agentOverrides` comes before the file (`S:183-199`) | closed |
| T-04-23 | Denial of service | a child that knows none of our models | high | mitigate | The handler writes a real model there (`S:463-469`). Red without it. Scenario `features/agent/invocation.feature:950` | closed |
| T-04-24 | Tampering | a value that forges a line of the agent file | medium | mitigate | `bridges/agents/convert.ts:268-280` writes an id or an empty value. Trials: 7 hostile values (line breaks, a comment sign, U+2028, `---`, 5,000 characters) gave no extra key, and the provenance held the text on one line | closed |
| T-04-25 | Denial of service | a throw in the handler of a call | high | mitigate | `guarded` around each handler (`N:89-95`, `N:102-148`). Red without it. Trials: 6 broken parts with 6 broken inputs each. No handler threw or answered | closed |
| T-04-26 | Spoofing | a foreign tool with the name `subagent` | low | mitigate | The proof of D-RG4-01 comes first (`S:506`). Red without it | closed |
| T-04-27 | Denial of service | a script that passes `--map-model` | low | mitigate | `edge/flag-catalog.ts:185`. Scenario `features/agent/frontmatter.feature:1448` | closed |
| T-04-28 | Repudiation | a README that names an old default | low | mitigate | `README.md:520` and `README.es.md:520` | closed |
| T-04-29 | Tampering | the text of `CLAUDE_CODE_SUBAGENT_MODEL` in a call | medium | mitigate | Only the name of a model of Pi's registry or `inherit` is written (`S:350-399`). Trial: 60,000 random calls, 8,711 written models, none outside the registry, with a hostile value of the variable was among the inputs | closed |
| T-04-30 | Spoofing | the value of the variable in a warning | low | mitigate | `N:52-58`. Trial: no control character came through, and 5,000 characters were cut | closed |
| T-04-31 | Information disclosure | the variable sends a subagent to another provider | medium | mitigate | Only Pi's own environment is read (`orchestrators/agent-models/subagent-default.ts:46-50`), so the user names the model, and a key is needed. The order of the providers is that of T-04-17 | closed |
| T-04-32 | Denial of service | a throw in the new handlers before the hooks | high | mitigate | The same `guarded` (`N:102-116`), and `guardedForkModel` for a fork (`S:547-554`). Trials as for T-04-25 | closed |
| T-04-33 | Repudiation | a hook that judges a call that nobody wrote | low | mitigate | `N:102-116` and `orchestrators/agent-models/changed-calls.ts`. Scenarios `features/hook/agent-tool.feature:449` and `:484` | closed |
| T-04-34 | Elevation of privilege | one of our models hides a model that the user's list leaves out | high | mitigate | The router of a child chooses inside the list (`V:140-154`, `V:226`, `L:203-234`). Red without it. Trials: strict and not strict, and the list of an untrusted project does not count. 939,940 comparisons with pi-subagents' own check, no difference. Real children: tests 12 and 13 of `test/integration/agent-model-conformance.test.ts`. Settings that cannot be read are a finding below | closed |
| T-04-35 | Denial of service | a pattern of the list that takes very long | low | mitigate | A loop over the stars (`L:100-123`). Trial: 200,000 characters took 20 ms | closed |
| T-04-36 | Spoofing | two values with one id | medium | mitigate | `A:66-100`. Trial: 12,629 random ids came back to themselves. A value with `%` gives no id. A full id with `[1m]` shares the id of the one without it, as wanted | closed |
| T-04-37 | Spoofing | a guard hook that sees `claude-plugins/opus` | medium | mitigate | `realModel` for hook inputs and matchers (`bridges/hooks/translation-context.ts:117`, `bridges/hooks/model-switch.ts:163-198`). Red without it. Scenario `features/hook/model-switch.feature:131`. The audit did not look at the `Agent` call, where a `PostToolUse` hook got `tool_response.resolvedModel: "claude-plugins/opus"`. Since `8fb300b`, `bridges/hooks/tool-result-agent.ts` gives the model of the child's last answer or leaves the field out, and `bridges/hooks/tool-input-agent.ts` gives the value behind a model of ours. Two scenarios of `features/hook/agent-tool.feature` fail without it | closed |
| T-04-38 | Denial of service | a skill or a prompt hook that finds one of our models | low | mitigate | `physicalModels` in `edge/run-model.ts:64-66` and `bridges/hooks/hook-model.ts:41-47` | closed |
| T-04-39 | Tampering | a value or a name that forges a line of the warning | medium | mitigate | `N:48-58`. Trial: a hostile name and a hostile value stayed on one line each, the name cut at 200 characters | closed |
| T-04-40 | Denial of service | agent files that stay after a removal | medium | mitigate | `docs/agents-compatibility.md:75-82`, `CHANGELOG.md:12`, and D-CPL4-07 name the ways out | closed |
| T-04-41 | Elevation of privilege | a call with a model outside the user's list | high | mitigate | Both lists hold for each written model (`S:253-263`, `S:364-377`, `S:463-469`). Red without it. Trial: the calls of T-04-29 under random lists, checked with pi-subagents' own function. None was outside. Real children: test 14 of the conformance file. Scenario `features/agent/invocation.feature:979` | closed |
| T-04-SC | Tampering | npm installs, in all nine plans | high | mitigate | `package.json` and `package-lock.json` have no change in the range | closed |

## Accepted Risks Log

No decision row shows that the maintainer accepted one of these. The rows D-CPL4-01 to D-CPL4-09 are settled autonomously and wait for the maintainer's review.

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
| --- | --- | --- | --- | --- |
| R-04-01 | T-04-01 | The user typed the skill, and Claude Code does the same. The changelog names the change (D-CPL4-02) | plan 04-01, open to the maintainer's review | 2026-12-27 |
| R-04-02 | T-04-09 | The list is a lower bound. The weekly check compares the names in the table of the page `env-vars`, so a new variable there shows. It does not compare the text on the hooks page that says which names a hook loses, so a change of only that text stays unseen | plan 04-02, open to the maintainer's review. No decision row names this risk | 2026-12-27 |
| R-04-03 | T-04-21 | Each answer in the session file names the real model. `docs/agents-compatibility.md:47-55` says where the virtual name shows, but not that the session file has the real one | plan 04-05, open to the maintainer's review (D-CPL4-09) | 2026-12-27 |

## Findings That No Plan Named

Eight summaries say "None" under Threat Flags. 04-05-SUMMARY.md has one flag, the first row.

| Finding | What happened | State |
| --- | --- | --- |
| The process of a child reads `settings.json` itself (the flag of 04-05) | `orchestrators/agent-models/scope-settings.ts:88-92` reads the project's file only when Pi trusts the project (trial). A trusted project replaces the user's list, as in pi-subagents. With `enforce: false` there, a strict list of the user no longer held in the trial. The documents for users do not say so | Closed in `c8f8128`: `docs/agents-compatibility.md` says it |
| Settings that cannot be read lift the user's list in a running child | `V:149-153` catches the error, takes no list, and writes no debug line. Trial: an empty user file and a broken file of a trusted project both gave the model that a strict list leaves out. pi-subagents starts nothing with such a file, so this needs a file that breaks after the start | Closed in `c8f8128`: the last content that could be read stays in force, with a debug line (`orchestrators/agent-models/scope-settings.ts`). Two unit cases fail without it |
| A variable of the shell counts as a key | Pi counts `OPENROUTER_API_KEY` or `HF_TOKEN` in its environment as a key (trial with dummy values), and by its code `AWS_PROFILE` and a Google login file too. An agent file with `provider/id` then selects that provider, and no flag or question comes first | Part of T-04-17. The document names it |
| A key in a `model` value or in the variable shows in part | `shownValue` cuts at 64 characters before the redaction runs. Trial: a text in the form of an Anthropic key, 108 characters, came out as `***` when whole, but its first 64 characters stood in the warning and in the debug line | Closed in `8aaaba3`: the redaction runs before the cut, in both places. Unit cases and a scenario fail without it |
| A plugin's HTTP hook can send Pi's own login token | `ANTHROPIC_OAUTH_TOKEN` is not among the names that a header may never hold, while `ANTHROPIC_API_KEY` is (trial). The hook must list the name, and the user's `httpHookAllowedEnvVars` stops it. The keys of other providers, such as `OPENAI_API_KEY`, pass in the same way. A command hook gets all of them too, as `docs/env-vars.md:223` says | Closed for this name in `c6045b5`. The keys of other providers wait for PENF-03 (Phase 7) |
| A rule in composed letters misses the decomposed name | `Read(s/café.txt)` let a call through that wrote the `é` as two signs. On macOS both names can open one file. Not tried there | Low, open. Named in the document and in the ledger, and planned as PHRN-09 |
| Three ways around a path limit | A search that starts above the file, a symbolic link, and a file command or redirection in Bash (WR-04, WR-06, and WR-07 of the review). The trial shows the first one | Known. Named in D-CPL4-09, in `docs/skills-commands-compatibility.md`, and in the ledger, and planned as PHRN-09 |
| A document names a gap that is closed | `docs/skills-commands-compatibility.md:192` and `:223` and two rows of `parity/skill-and-command-fields.json` say that a rule misses three other spellings of a name. The trial shows that the rule refuses them | Closed in `124dcab` |
| No test holds one of the two filters of the router | With `physicalModels` taken out at `V:220`, the unit tests of the router stay green, but an agent with `claude-plugins/opus` is then sent to one of our models again | Closed in `c8f8128`: a unit case fails without the filter |
| A hook on an `Agent` call got a model of ours | The verification of the phase found it after the audit, which did not look at this field. `tool_response.resolvedModel` was `claude-plugins/opus` for each agent with such a model, and `tool_input.model` too when the call named one. A hook that allows only some models read a name that no provider offers | Closed in `8fb300b`, with T-04-37. The input of a call that the hooks do not see as `Agent`, such as one with `tasks`, stays as the model wrote it (D-CPL4-09) |

Checked and found clean: two sessions in one process share the variable for children, and the end of one gives it back to the other. It holds names of models only. `npm` and `bun` installs of a plugin run no scripts (`orchestrators/plugin/package-install.ts:89-94`). A debug line of the router names an id, a model, and a reason, and no value of the variable.

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
| --- | --- | --- | --- | --- |
| 2026-12-27 | 42 | 41 | 1 | gsd-security-auditor, ASVS level 1, over `f06205c..fadcee9`. The open threat was medium and did not block |
| 2026-12-27 | 42 | 42 | 0 | The orchestrator, after the fixes `78c04f4` to `124dcab`, from their diffs and the tests that fail without them. The auditor did not read these fixes |
| 2026-12-27 | 42 | 42 | 0 | The code fixer, after the verification of the phase found the `resolvedModel` of T-04-37, from the diffs of `8fb300b` and `b94ddd9` and the tests that fail without them. The auditor did not read these fixes |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-27
