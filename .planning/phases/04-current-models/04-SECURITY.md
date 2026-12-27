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

The phase lets a plugin's text choose the model of an agent, closes a way for a stranger's repository to come in, keeps two groups of variables from hooks, and reads path rules anew. Two audits stand behind this page.

The first audit read `f06205c..fadcee9`, ran the real modules with hostile input, and took 17 mitigations out of a scratch copy, of which 15 made a unit test fail. In the checkout, 18 unit test files, the 14 tests with real children, and 38 scenarios ran, and all passed. One medium threat was open, below the blocking level (T-04-17). It and the findings were closed afterwards in `78c04f4` to `124dcab`.

The second audit read `fadcee9..279197a`. In that range, plan 04-10 removed the models that the extension registered in Pi (`80cd2c9`), and now the extension writes the real model into each `subagent` call that starts an agent of a plugin (D-CPL-08). The audit read the code, the tests, and the rules of pi-subagents 0.91.0 and of Pi, and ran small probes on the real modules. It ran no test suite. Ten threats are gone with the removed code, and six are new. Two of the new ones are open. Both are low and do not block.

## Trust Boundaries

| Boundary | Description | Data Crossing |
| --- | --- | --- |
| A plugin's files to the choice of a model | The author of a plugin names the model of an agent, a skill, a command, or a hook | Third-party text |
| The handler of a call to a provider | The provider of the model that the handler writes gets the prompt of a subagent and bills the user | The conversation, the user's keys |
| A project's files to the handler of a call | The settings and the agent files of a trusted project decide about the model, the provider, and the agent that runs | Settings, names of agents |
| The main session to a child in Pi's own process | The child gets its handlers and the answer about the project's trust through a slot on `globalThis` | Functions, one yes or no |
| A catalog to the installer | The author of a marketplace writes the source of each entry | Third-party text, then code that runs as the user |
| Pi's environment to a plugin's script | A hook or a `!` command reads what Pi inherited | Tokens and keys |
| The model to a tool | The model names a path, and a rule of a plugin decides about it | Paths of the user's files |
| A plugin's text and a variable to the terminal | A warning and a debug line show a value | Third-party text |

## Threat Register

All code paths are below `extensions/pi-claude-marketplace/`. `M` = `domain/claude-model.ts`, `A` = `domain/agent-model.ts`, `L` = `domain/model-scope.ts`, `S` = `orchestrators/agent-models/agent-start.ts`, `F` = `orchestrators/agent-models/agent-file.ts`, `I` = `orchestrators/agent-models/installed-agent.ts`, `R` = `orchestrators/agent-models/scope-settings.ts`, `C` = `orchestrators/agent-models/changed-calls.ts`, `O` = `shared/agent-model-slot.ts`, `N` = `edge/agent-model.ts`, `G` = `bridges/hooks/if-field/glob.ts`, `E` = `shared/subprocess-env.ts`. The line numbers are those of `279197a`. "Red without it" means that the first audit took the mitigation out of a scratch copy and a unit test failed. "Trial" is a run of the first audit, and "probe" is one of the second. "Gone" means that plan 04-10 removed the code that the threat was about.

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-04-01 | Elevation of privilege | a skill that names a dearer model with `opus` | low | accept | See R-04-01. `CHANGELOG.md:7` and `:13` name the change | closed |
| T-04-02 | Information disclosure | a step to a model of another provider | medium | mitigate | A candidate comes only from the models with a key (`M:172`, `M:356-360`, `M:371-375`). Probe: 6,000 random calls, and each model that was written had a key or was that of the session. What counts as a key is a finding below | closed |
| T-04-03 | Tampering | control characters of a `model` value in the debug log | low | mitigate | `shownValue` (`domain/invocation-frontmatter.ts:32-50`, used at `edge/run-model.ts:33-34` and `:94`) and the redaction in `shared/debug-log.ts:34`. Trial: escape, line break, and direction signs came out as code points | closed |
| T-04-04 | Denial of service | a hook that guards a model switch, and a model without a name | medium | mitigate | A model with no Claude Code name runs every hook of the event (`features/hook/model-switch.feature:28`, `domain/components/hooks/claude-model-names.ts`) | closed |
| T-04-05 | Elevation of privilege | a source without `./` that clones a stranger's repository | high | mitigate | `parseEntrySource` (`domain/source.ts:616-624`) in the resolver (`domain/plugin-resolver.ts:689`). Trial: 14 texts (among them `owner/repo`, https, `git@`, `ssh://`, `file://`, `~`, an absolute path, an option) are refused. Red without it. The scenario at `features/plugin/git-source.feature:145` asserts that the git host gets no request | closed |
| T-04-06 | Elevation of privilege | the other readers of an entry's source | high | mitigate | The first audit followed each reader of `entry.source`, and none of these files changed since. All that can reach git use the function: `fetch.ts:366`, `install-cascade.ts:836`, `clone-cache.ts:1294`, `update-constraint-gate.ts:123` (each red without it), `update-preflight.ts:456` and `:1114`, `install-flow-ledger.ts:317`, `reconcile/convergence.ts:315`. The submodule step asks for `./` itself (`domain/submodule-selection.ts:193-199`) | closed |
| T-04-07 | Information disclosure | the login token and the telemetry headers in a hook | high | mitigate | One filter (`E:11-42`) in the one builder of the command, async, and rewake lanes (`bridges/hooks/hook-env.ts:122`, `bridges/hooks/async-rewake/registry.ts:1003`) and for `!` commands (`platform/prompt-shell.ts:390`). Red without it in both. Scenarios `features/hook/process.feature:354` and `features/skill/invocation.feature:75`. An HTTP hook gets none of the names in a header (trial). Pi's Bash tool still gets them, as `docs/env-vars.md:220` says | closed |
| T-04-08 | Denial of service | a hook that loses a variable it needs | medium | mitigate | A closed list and one prefix (`E:11-22`). The options and the session variables come after the filter (`hook-env.ts:122-135`). Trial: 7 other names stay, `MY_OTEL_X` too, and Pi's own environment does not change | closed |
| T-04-09 | Information disclosure | token names that a later release adds | low | accept | See R-04-02 | closed |
| T-04-10 | Elevation of privilege | a path rule that misses a file | high | mitigate | One compiler for both fields (`G:763-789`), the paths that Pi's tools open (`bridges/hooks/tool-input.ts:97`, `if-field/index.ts:506`), and more tools for a limit (`domain/components/hook-if-targets.ts:109-119`, `orchestrators/run-settings/limit-rules.ts:279`). Trial: 11,488 calls of six tools in 19 spellings under 8 rules, each on a file that Pi would open. None got through, and none was refused without cause. The 11 scenarios about path rules in `features/skill/run-tool-limits.feature` and `features/hook/configuration.feature` passed. The second audit read `124dcab`, which only lets more files match (`G:604-609`). The open ways of PHRN-09 are below | closed |
| T-04-11 | Elevation of privilege | a guard hook with `Edit(...)` that no longer runs on a write | medium | mitigate | `CHANGELOG.md:26` says what to write in its place. The table in `docs/hooks-compatibility.md` names the tool of each rule. Scenario `features/hook/configuration.feature:582` | closed |
| T-04-12 | Denial of service | a pattern that takes very long | medium | mitigate | A set of positions and no regular expression (`G:620-705`). Trials: patterns of 9,000 to 12,000 characters against a path of 7,000 took 0.1 to 0.6 seconds | closed |
| T-04-13 | Elevation of privilege | command rules that change with the path rules | medium | mitigate | The path rules have a tokenizer of their own (`G:474-528`). The Bash rules keep theirs (`G:186`, `G:363`). The two unit files, 872 tests, passed in the first audit | closed |
| T-04-14 | Tampering | another letter case or `./` | medium | mitigate | Both sides are folded (`G:770-786`). The trial of T-04-10 holds capitals, `./`, `//`, `..`, `~`, and `file://` | closed |
| T-04-15 | Spoofing | a forged variable of a background child | medium | mitigate | Gone. No code reads or writes `PI_CLAUDE_MARKETPLACE_AGENT_MODELS` any more. The handler of the parent writes a real model into the call | closed |
| T-04-16 | Denial of service | a throw in the entry of the children | high | mitigate | `child-hooks.ts:36-48`, `O:36-58`. Unit cases `test/child-hooks.test.ts:120` and `test/shared/agent-model-slot.test.ts:44` and `:70`. Probe: 8 broken or empty slots left the start of the child alone | closed |
| T-04-17 | Information disclosure | a subagent that sends its prompt to a provider that the user did not expect | medium | mitigate | The first audit found it open, and `78c04f4` closed it. `resolveClaudeModel` tries every version of the family on the user's own provider before any other one (`M:353-364`). Two scenarios and four unit rows fail with the old order. T-04-10-01 holds the state after the rework | closed |
| T-04-18 | Denial of service | a router that answers with one of our models | medium | mitigate | Gone with `orchestrators/agent-models/virtual-models.ts`. The extension registers no model in Pi | closed |
| T-04-19 | Tampering | control characters or a huge value as an id | medium | mitigate | Gone. No value of a plugin becomes an id. See T-04-29 for what is written | closed |
| T-04-20 | Elevation of privilege | Pi starts on one of our models by itself | medium | mitigate | Gone. Scenario `features/agent/invocation.feature:880` asserts that Pi offers only the user's own models | closed |
| T-04-21 | Repudiation | a record that names a virtual id | low | accept | Gone, and R-04-03 with it. Each record names a real model. No tag holds a version that had the virtual ids | closed |
| T-04-22 | Elevation of privilege | an installed plugin that moves its agents to a dearer model | medium | mitigate | A load changes no file (`features/agent/frontmatter.feature:1547`). The model now comes from the recorded value (`I:117-128`), so an agent that was installed with `--map-model` and names a Claude model changes with its next call and no command. `CHANGELOG.md:7-9` and `docs/agents-compatibility.md:101-107` say so and name the cost. The user's `subagents.agentOverrides` comes before the file (`S:226-229`) | closed |
| T-04-23 | Denial of service | a child that knows none of our models | high | mitigate | Gone. No child needs to know a model of ours. `test/integration/agent-model-conformance.test.ts:613` starts a background child that does not load this extension | closed |
| T-04-24 | Tampering | a value that forges a line of the agent file | medium | mitigate | `bridges/agents/convert.ts:265-275` writes no `model` line, or a fixed empty one for `inherit`, so no text of the value reaches that line. The provenance did not change. Trials: 7 hostile values gave no extra key, and the provenance held the text on one line | closed |
| T-04-25 | Denial of service | a throw in the handler of a call | high | mitigate | `guarded` around each handler of a tool event (`N:91-97`, `N:108-117`, `N:129-151`). Unit cases `test/edge/agent-model.test.ts:378`, `:531`, and `:556`. Probe: 2,430 runs of the handlers with broken inputs, contexts, and readers. None threw or answered | closed |
| T-04-26 | Spoofing | a foreign tool with the name `subagent` | low | mitigate | The proof of D-RG4-01 comes first (`S:466`). Unit case `test/orchestrators/agent-models/agent-start.test.ts:446` | closed |
| T-04-27 | Denial of service | a script that passes `--map-model` | low | mitigate | `edge/flag-catalog.ts:185`. Scenario `features/agent/frontmatter.feature:1448` | closed |
| T-04-28 | Repudiation | a README that names an old default | low | mitigate | `README.md:520` and `README.es.md:520` | closed |
| T-04-29 | Tampering | the text of `CLAUDE_CODE_SUBAGENT_MODEL` or of a plugin in a call | medium | mitigate | Only the name of a model of Pi's registry, with a thinking level, or `inherit` is written (`S:360-372`). Probe: 6,000 random calls with hostile values in the file, the call, the settings, and the variable gave 3,125 written models. None was outside the registry, and the reader changed no input | closed |
| T-04-30 | Spoofing | the value of the variable in a warning | low | mitigate | `N:54-60`. Unit case `test/edge/agent-model.test.ts:100`. Probe: no control character came through, and 5,000 characters were cut | closed |
| T-04-31 | Information disclosure | the variable sends a subagent to another provider | medium | mitigate | Only Pi's own environment is read (`S:213-216`, `S:235-238`, `S:459`), so the user names the model, and a key is needed. It reaches only plugin agents and forks (D-CPL-09). The order of the providers is that of T-04-10-01 | closed |
| T-04-32 | Denial of service | a throw in the new handlers before the hooks | high | mitigate | The same `guarded` (`N:108-117`), and a catch for a fork (`S:516-533`). Unit cases `test/edge/agent-model.test.ts:531` and `:556`, `test/orchestrators/agent-models/agent-start.test.ts:1174`. Probe as for T-04-25 | closed |
| T-04-33 | Repudiation | a hook that judges a call that nobody wrote | low | mitigate | `N:104-118` and `C:77-110`. Scenarios `features/hook/agent-tool.feature:449` and `:484`. The case that stays is in T-04-10-03 | closed |
| T-04-34 | Elevation of privilege | one of our models hides a model that the user's list leaves out | high | mitigate | Gone with the router. The rule of the list holds in T-04-41 | closed |
| T-04-35 | Denial of service | a pattern of the list that takes very long | low | mitigate | A loop over the stars (`L:101-124`). Trial: 200,000 characters took 20 ms | closed |
| T-04-36 | Spoofing | two values with one id | medium | mitigate | Gone. No value becomes an id | closed |
| T-04-37 | Spoofing | a guard hook that sees `claude-plugins/opus` | medium | mitigate | No such name exists any more. A `PostToolUse` hook gets the real model as `resolvedModel` (`bridges/hooks/tool-result-agent.ts:42-50`, scenario `features/hook/agent-tool.feature:625`), and the hooks of a child see the real model of its session (`bridges/hooks/translation-context.ts:137`) | closed |
| T-04-38 | Denial of service | a skill or a prompt hook that finds one of our models | low | mitigate | Gone. The registry holds none, so `edge/run-model.ts:60-64` and `bridges/hooks/hook-model.ts:43-44` need no filter | closed |
| T-04-39 | Tampering | a value or a name that forges a line of the warning | medium | mitigate | `N:50-60`. Unit cases `test/edge/agent-model.test.ts:151` and `:165`. Probe: a hostile name and a hostile value stayed on one line each, the name cut at 200 characters | closed |
| T-04-40 | Denial of service | agent files that stay after a removal | medium | mitigate | Gone. The file names no model of ours, so nothing in it needs this extension | closed |
| T-04-41 | Elevation of privilege | a call with a model outside the user's list | high | mitigate | The list filters the candidates (`A:78`, `A:97`), and a model outside it is never written (`S:360-372`, `S:425-432`). Probe: the calls of T-04-29 under random lists of the user and the project, checked with pi-subagents' own function. None was outside. Real children: `test/integration/agent-model-conformance.test.ts:662`. Scenario `features/agent/invocation.feature:1229` | closed |
| T-04-10-01 | Information disclosure | a prompt goes to a provider that the user did not choose for the session | medium | mitigate | The provider that the user's subagent settings prefer comes first, then that of the session, and only then another one with a key (`M:353-364`, `M:366-375`, `S:250-263`). Without a model that can run, the session's model runs, with one warning (`A:54-66`). `subagents.modelScope` limits the choice (T-04-41). When the handler fails, the call stays as it was written. Probe: of the 6,000 calls, none went to another provider while one of the first two had a model of the family that the list allows. Scenarios `features/agent/invocation.feature:695`, `:772`, and `:914`. What stays: when neither provider has the family, another one with a key gets the prompt with no notice, and so does the provider of a plugin's `provider/id`. `docs/agents-compatibility.md:34-47` and `CHANGELOG.md:16` say it and name the way to stop it | closed |
| T-04-10-03 | Tampering | the written model hides from a guard hook | medium | mitigate | The writer is the last `tool_call` handler: in the main session after the hooks and the limits (`index.ts:415-422`, `:489`, `:764`, `:771`), and in the same order in a child (`child-hooks.ts:45-47`) and in a fork (`fork-child.ts:120-138`). It changes only `model` (`N:144-145`), and the limits judge the name of the agent. A `model` that a hook writes counts (`features/hook/agent-tool.feature:659`). The hooks see the call, the result, and the launch of a child as the model wrote them (`test/edge/agent-model.test.ts:427`, `:447`, `:472`). What stays: when two entries name the same agent with the same task, or pi-subagents changed a task, a hook on the launch sees the real model. `docs/hooks-compatibility.md:439` and the ledger row `hook.input.PreToolUse.tool_input` say so (PLDG-09) | closed |
| T-04-10-04 | Information disclosure | the settings and the agent files of a project that Pi does not trust decide about a model | medium | mitigate | Without Pi's trust, the project's settings (`R:88-92`), its index (`I:94`), and its agent folders (`S:350-353`, `F:238-244`) are not read. Probe: 5 starts and one fork in an untrusted project, with a folder in the call, with `agentScope: "project"`, with an index that names the user's own file, and with broken settings. No start touched a file of that project. Unit cases `test/orchestrators/agent-models/agent-start.test.ts:350`, `:612`, and `:782`, `test/orchestrators/agent-models/scope-settings.test.ts:115` | closed |
| T-04-10-05 | Tampering | the user's own agent with the name of a plugin's agent gets the model and the provider that the plugin chose | medium | mitigate | The review found it (CR-02), and `7bbb8b2` closed it. The handler looks up the file that pi-subagents would run and leaves the call alone when it is not that of the plugin (`S:376-394`, `F:253-271`). Scenario `features/agent/invocation.feature:729`, and `test/integration/agent-file-conformance.test.ts` compares it with pi-subagents. Probe: 1,400 lookups over 700 random layouts. 1,368 gave the answer of pi-subagents. In the other 32, pi-subagents found no single agent, so it starts nothing | closed |
| T-04-10-06 | Information disclosure | the trust answer for one folder counts for the settings of another one | low | mitigate | Pi asks about the folder that it starts in. For a folder below a stranger's repository, it answers "trusted" with no question, and then the settings of the repository above count (`R:63-82`). The folder that a call names in `cwd` also gets the answer of the session (`S:319-337`). Probe: Pi's own function said no for the repository and yes for a folder in it, and there `defaultProvider` of the repository moved an agent to another provider of the user, although the user had a strict list. The settings can choose only among the user's models with a key. pi-subagents reads and applies the same settings itself (probe), so this extension adds little. D-PG10-01 and PITRUSTPATHS-01 hold the general gap, but do not name this case | open, not blocking |
| T-04-10-07 | Information disclosure | with several open sessions in one process, a child gets the project trust of another session | low | mitigate | Each `session_start` replaces the one function in the slot (`N:181-188`, `O:31-33`). Probe: a child of an untrusted session got "trusted" after a second session had started. Only the model of an agent that this child starts is affected. BACKLOG SLOTTRUST-01 holds the fix | open, not blocking |
| T-04-SC | Tampering | npm installs, in all ten plans | high | mitigate | `package.json` and `package-lock.json` have no change in `f06205c..279197a` | closed |

Plan 04-10 has no T-04-10-02. That number was for an OpenAI model that the extension would choose, and D-CPL-08 took that step back.

## Accepted Risks Log

No decision row shows that the maintainer accepted one of these. D-CPL-08 and D-CPL-09 are decisions of the maintainer. The rows D-CPL4-01 to D-CPL4-09 are settled autonomously and wait for the maintainer's review.

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
| --- | --- | --- | --- | --- |
| R-04-01 | T-04-01 | The user typed the skill, and Claude Code does the same. The changelog names the change (D-CPL4-02) | plan 04-01, open to the maintainer's review | 2026-12-27 |
| R-04-02 | T-04-09 | The list is a lower bound. The weekly check compares the names in the table of the page `env-vars`, so a new variable there shows. It does not compare the text on the hooks page that says which names a hook loses, so a change of only that text stays unseen | plan 04-02, open to the maintainer's review. No decision row names this risk | 2026-12-27 |

R-04-03 (a record that names a virtual id, T-04-21) no longer applies, because plan 04-10 removed the virtual models.

## Findings That No Plan Named

Nine summaries say "None" under Threat Flags. 04-05-SUMMARY.md has one flag, the first row. The summary of 04-10 was written before the review fix `7bbb8b2`, which reads agent files at each call that names an installed agent. T-04-10-04 and T-04-10-05 cover that.

| Finding | What happened | State |
| --- | --- | --- |
| The settings of a trusted project replace the user's list (the flag of 04-05) | The handler reads `settings.json` at each call, and the project's file only when Pi trusts the project (`R:88-92`). With `enforce: false` there, a strict list of the user no longer holds, as in pi-subagents | Closed in `c8f8128`: `docs/agents-compatibility.md:97` says it. For a folder that Pi trusts without a question, see T-04-10-06 |
| Settings that cannot be read lift the user's list in a running child | The router of a child took no list when the file was broken | Gone with the router. Now the handler reads nothing further, leaves one debug line, and the call stays as it was written (`test/orchestrators/agent-models/agent-start.test.ts:641`, probe). pi-subagents starts nothing with such a file |
| A variable of the shell counts as a key | Pi counts `OPENROUTER_API_KEY` or `HF_TOKEN` in its environment as a key (trial with dummy values), and by its code `AWS_PROFILE` and a Google login file too. An agent file with `provider/id` then selects that provider, and no flag or question comes first | Part of T-04-10-01. `docs/agents-compatibility.md:38` names it |
| A key in a `model` value or in the variable shows in part | `shownValue` cut at 64 characters before the redaction ran | Closed in `8aaaba3`: the redaction runs before the cut, for a value and for the name of an agent. Probe: keys in the forms of Anthropic and OpenAI came out as `***`. A key of OpenRouter does not, because the list of D-SG-35 has no form for it. It would show only to a user who writes it in the place of a model |
| A plugin's HTTP hook can send Pi's own login token | `ANTHROPIC_OAUTH_TOKEN` was not among the names that a header may never hold. The keys of other providers, such as `OPENAI_API_KEY`, pass in the same way when the hook lists the name and the user's `httpHookAllowedEnvVars` allows it. A command hook gets all of them too, as `docs/env-vars.md:222` says | Closed for this name in `c6045b5` (`domain/claude-credential-denylist.ts:288` and `:298`). The keys of other providers wait for PENF-03 (Phase 7) |
| A rule in composed letters misses the decomposed name | `Read(s/café.txt)` let a call through that wrote the `é` as two signs. On macOS both names can open one file. Not tried there | Low, open. Named in the document and in the ledger, and planned as PHRN-09 |
| Three ways around a path limit | A search that starts above the file, a symbolic link, and a file command or redirection in Bash (WR-04, WR-06, and WR-07 of the review). The trial shows the first one | Known. Named in D-CPL4-09, in `docs/skills-commands-compatibility.md`, and in the ledger, and planned as PHRN-09. D-CPL-09 says that they follow Claude Code |
| A document names a gap that is closed | `docs/skills-commands-compatibility.md` and two rows of `parity/skill-and-command-fields.json` said that a rule misses three other spellings of a name. The trial shows that the rule refuses them | Closed in `124dcab` |
| No test holds one of the two filters of the router | With the filter taken out, the unit tests of the router stayed green | Gone with the router |
| A hook on an `Agent` call got a model of ours | `tool_response.resolvedModel` was `claude-plugins/opus` for each agent with such a model | Closed in `8fb300b`. Since plan 04-10, no such name exists (T-04-37) |

Checked and found clean in the second audit:

- `extensions/`, `features/`, `test/`, and the pages for users hold no `claude-plugins/` model and no reader of the removed variable.
- A trusted project can name a large folder in `agentScanDirs`, and the handler then walks it while Pi waits. pi-subagents walks the same folders in the same way, a loop of links ends (`F:206-227`), and the walk needs an installed agent.
- `npm` and `bun` installs of a plugin run no scripts (`orchestrators/plugin/package-install.ts:89-94`, not changed since the first audit).

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
| --- | --- | --- | --- | --- |
| 2026-12-27 | 42 | 41 | 1 | gsd-security-auditor, ASVS level 1, over `f06205c..fadcee9`. The open threat was medium and did not block |
| 2026-12-27 | 42 | 42 | 0 | The orchestrator, after the fixes `78c04f4` to `124dcab`, from their diffs and the tests that fail without them. The auditor did not read these fixes |
| 2026-12-27 | 42 | 42 | 0 | The code fixer, after the verification of the phase found the `resolvedModel` of T-04-37, from the diffs of `8fb300b` and `b94ddd9` and the tests that fail without them. The auditor did not read these fixes |
| 2026-12-27 | 48 | 46 | 2 | gsd-security-auditor, ASVS level 1, over `fadcee9..279197a`, after plan 04-10 and its review fixes. It read the code and the tests, also what the fixes of the two rows above left at `279197a`, and ran small probes and no suite. Ten threats are gone with the removed code, and six are new. The two open ones are low and do not block |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-27
