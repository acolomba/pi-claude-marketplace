---
phase: "03"
slug: "install-values-and-unset-options"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Paths stand under `extensions/pi-claude-marketplace/`, except those that start with `test/`, `features/`, `docs/`, or a dot. Line numbers are those of commit `b856476`. One commit came after it: `9771200` (`configure`, T-03-27).

---

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| `state.json` -> the extension | a file that an earlier release, or a repository for the project scope, wrote (03-01) |
| the saved values -> a result on the screen and in JSON | the user's own values, which no text may show (03-01) |
| the typed line -> the result, the session file, and the debug log | the user can type a secret as a value (03-02) |
| the plugin's record -> the judge of a pair | the plugin author declares the options, and the record of the project scope can come from a repository (03-02) |
| the project -> the user's config file | only the user's own command may write a value there (03-02) |
| the plugin's files -> the text of a refusal | the plugin author chooses the key that the text names (03-03) |
| the saved values -> a refusal on the screen, in the session, and for the model | the user's own values, which no text may show (03-03) |
| the saved values -> the text and the JSON of the list | the user's own values, which no output may show (03-04) |
| the plugin's manifest -> the list | the plugin author chooses each key and each title (03-04) |
| the scope roots check -> the handler of `configure` | one command both reads and writes, and only the read may pass (03-04) |
| the saved values -> the text and the JSON of `info` | the user's own values, which no output may show (03-05) |
| the plugin's record or its files -> the line of `info` | the plugin author chooses each key and each title (03-05) |
| the typed line -> the completed line | the menu replaces the whole text after the command, a typed value too (03-06) |
| the plugin's record -> the completion menu | the plugin author chooses each key (03-06) |
| the documents -> the user | a user decides from them which value to type, and which guard of a plugin works (03-07) |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Information Disclosure | the line and the numbers in `advisories` and `unsetOptions` | medium | mitigate | `domain/option-state.ts:71-79`; `orchestrators/plugin/install-flow-results.ts:331-341`; `features/plugin/options.feature:846`; `test/domain/option-state.test.ts:167` | closed |
| T-03-02 | Tampering | `loadState` on a record with a wrong shape | medium | mitigate | `persistence/state-io.ts:593-620`, `:710`; `test/persistence/state-io.test.ts:873` | closed |
| T-03-03 | Elevation of Privilege | a record that is partial for another reason reads as fully installed | medium | mitigate | `persistence/state-io.ts:604-613`; `test/persistence/state-io.test.ts:808`; `features/plugin/options.feature:108`, `:761`, `:820` | closed |
| T-03-04 | Elevation of Privilege | a plugin with an unset required option installs without the consent of `--partial` | low | accept | See AR-03-01. `domain/option-fill.ts:199-204`; `docs/agents-compatibility.md:80-87` | closed |
| T-03-05 | Tampering | a status cache file of format 9 holds the old reason | low | mitigate | `shared/completion-cache.ts:106`, `:230`; `test/shared/completion-cache.test.ts:718` | closed |
| T-03-06 | Information Disclosure | usage errors of `install` that repeat an argument | high | mitigate | `edge/handlers/plugin/option-pairs.ts:133-150`, `:163-195`; `edge/handlers/plugin/install.ts:74-78`; `features/plugin/install-options.feature:503`. Probe: 22 faulty lines, and only a wrong `--scope` value without a pair was repeated | closed |
| T-03-07 | Information Disclosure | the reasons of a refused pair, the JSON form, and the debug log | high | mitigate | `orchestrators/plugin/option-save.ts:240-280`; `features/plugin/install-options.feature:530`, `:546`, `:559`, `:570`; `test/orchestrators/plugin/option-save.test.ts:715`; `test/orchestrators/plugin/install-flow-ledger.test.ts:3571`, `:3598`; probe | closed |
| T-03-08 | Information Disclosure | an undeclared key that is really a secret with an equals sign | low | accept | See AR-03-02. `orchestrators/plugin/configure.messaging.ts:98-105` | closed |
| T-03-09 | Information Disclosure | Pi's own prompt history keeps the typed line | low | accept | See AR-03-03. `docs/env-vars.md:367` | closed |
| T-03-10 | Denial of Service | two commands that each hold one lock and wait for the other | medium | mitigate | `orchestrators/plugin/install-flow-ledger.ts:1202`, `:1319`, `:1344`, `:1429`; `orchestrators/plugin/option-save.ts:345-371`; `test/orchestrators/plugin/option-save.test.ts:750`; `test/orchestrators/plugin/install-flow-ledger.test.ts:3389` | closed |
| T-03-11 | Tampering | a refused set leaves a part of the values behind | medium | mitigate | `orchestrators/plugin/option-save.ts:314-329`; `features/plugin/install-options.feature:186`, `:209`, `:232`; `test/orchestrators/plugin/option-save.test.ts:510`; probe | closed |
| T-03-12 | Elevation of Privilege | a repository sets an option for the user | medium | mitigate | `orchestrators/plugin/install-flow-results.ts:406-409`; `orchestrators/plugin/option-save.ts:319-326`; `test/orchestrators/plugin/install-flow-results.test.ts:836`; `features/plugin/configure.feature:201` | closed |
| T-03-13 | Information Disclosure | `UnsetPluginOptionError` in a notice, a usage error, and an answer to the model | medium | mitigate | `shared/errors-bridges.ts:332-339`; `domain/user-config.ts:530-544`; `test/shared/errors-bridges.test.ts:801-805`; `test/bridges/hooks/spawn-helpers.test.ts:304` | closed |
| T-03-14 | Elevation of Privilege | a hook that guards tool calls does not start, so it blocks nothing | medium | accept | See AR-03-04. `bridges/hooks/dispatch-exec.ts:222-232`; `test/bridges/hooks/dispatch-exec.test.ts:2056` | closed |
| T-03-15 | Spoofing | a key made to look like another text in the refusal | low | accept | See AR-03-05. `domain/user-config.ts:148`; `test/bridges/hooks/spawn-helpers.test.ts:266` | closed |
| T-03-16 | Denial of Service | a skill that can never start, because no command saves its option | low | mitigate | `domain/option-fill.ts:150-153`; `test/domain/option-fill.test.ts:137`, `:143`; `features/skill/options.feature:807` | closed |
| T-03-17 | Information Disclosure | `optionStatesOf`, the list, and its JSON | high | mitigate | `domain/option-state.ts:52-64`; `shared/notification-wire.ts:477`; `shared/notification-json.ts:299-308`; `features/plugin/configure.feature:593`, `:626`; `test/shared/notification-wire.test.ts:1505`; probe | closed |
| T-03-18 | Tampering | `isReadOnly` in the scope roots check | medium | mitigate | `edge/scope-roots-gate.ts:66-69`; `test/edge/scope-roots-gate.test.ts:100-101`, `:113-114`; `features/plugin/shared-scope-roots.feature:53`, `:255` | closed |
| T-03-19 | Spoofing | a title with line breaks that looks like another option or another line of the output | medium | mitigate | `shared/notification-grammar.ts:1515`, `:1522`, `:1539`; `test/shared/notification-grammar.test.ts:2972`; `features/plugin/configure.feature:659` | closed |
| T-03-20 | Tampering | a completion that changes a quoted value which the user typed before | medium | mitigate | `edge/completions/provider.ts:358-386`, `:408-414`; `features/plugin/command-completion.feature:215`, `:258`; probe | closed |
| T-03-21 | Information Disclosure | completion of a sensitive key leads the user to type a secret into the line | medium | mitigate | `orchestrators/edge-deps.ts:153-168`; `edge/completions/data.ts:690-700`; `features/plugin/command-completion.feature:232`; `features/plugin/configure.feature:572`; probe | closed |
| T-03-22 | Information Disclosure | a value that the user types behind `--config` or `configure` stays in Pi's input history | medium | mitigate | `docs/env-vars.md:367`; `features/plugin/configure.feature:572`; `features/plugin/install-options.feature:530` | closed |
| T-03-23 | Elevation of Privilege | a hook that guards tool calls does not start while its option is not set | medium | mitigate | `docs/hooks-compatibility.md:1376-1378` | closed |
| T-03-24 | Information Disclosure | the examples in the documents | low | mitigate | No home path, mail address, token, or key in the added lines since `bd14c6f`; `.pre-commit-config.yaml:20`, `:46-50` | closed |
| T-03-25 | Information Disclosure | the usage errors of the other commands, such as `update` with `--config=KEY=VALUE` | high | mitigate | `edge/router.ts:363-400`; `test/edge/register.test.ts:4016-4085`; `test/edge/router.test.ts:850`, `:894`; `features/plugin/usage-errors.feature:245`; probe | closed |
| T-03-26 | Information Disclosure | the `options` of an info row, as text and as JSON | high | mitigate | `orchestrators/plugin/info.ts:1272`, `:2342`; `shared/notification-wire.ts:477`, `:511`; `features/plugin/options.feature:140`, `:523`, `:1214`, `:1255`; probe | closed |
| T-03-SC | Tampering | npm installs | high | accept | See AR-03-06. Seven rows, one for each plan. `git diff bd14c6f..b856476` is empty over the package files, scripts, workflows, and tool settings | closed |

---

## Accepted Risks Log

The autonomous run accepted every row, on the plan's threat model and the named decision. The maintainer has not reviewed them yet.

| Risk ID | Threat Ref | Rationale | Documented for the user |
|---------|------------|-----------|-------------------------|
| AR-03-01 | T-03-04 | D-PO-03, a decision of the maintainer. A hook, a server, a skill, or a command that needs the option is refused with a reason. An agent keeps the reference and still runs (D-PO2-05) | `docs/env-vars.md`; `docs/agents-compatibility.md:80-87` |
| AR-03-02 | T-03-08 | An undeclared key is named, as in `configure`. The text stays on the user's own screen and in the session. Superseded on 2026-12-27: since `9d054bd` such a key is not repeated (T-04-21) | Not documented |
| AR-03-03 | T-03-09 | Pi keeps at most 100 typed lines in memory and writes them to no file (spike 029) | `docs/env-vars.md:367` |
| AR-03-04 | T-03-14 | D-PO-03. A guard hook without its option does not start and blocks nothing, unless its author set `onFailure` to `block` | `docs/hooks-compatibility.md:1376-1378` |
| AR-03-05 | T-03-15 | A hook can choose a key that looks like the end of the sentence. It can already print any text in that place | Not documented |
| AR-03-06 | T-03-SC of all seven plans | The phase installs no package | Not needed |
| AR-03-07 | T-03-27, rest | A word that stands in the place of the plugin name is shown in the error, because the error must name what was not found. No flag marks it as a value | Not documented |
| AR-03-08 | T-03-28 | A misspelled flag is shown by the commands that take no value. The user must see the misspelled flag | Not documented |
| AR-03-09 | T-03-29 | The plugin's author chooses the title. The real state stands beside it, and JSON gives the state in its own field | Not documented |
| AR-03-10 | T-03-30 | Pi sends every line that is no command to the model. The extension does not see a misspelled command name | Not documented |

*Accepted risks do not resurface in future audit runs.*

---

## Unregistered Threats

All seven summaries say "None" under `## Threat Flags`. The auditor met these.

| Threat ID | Category | Finding | Severity | Status |
|-------------|----------|---------|----------|--------|
| T-03-27 | Information disclosure | `configure "demo@fx --config VALUE"` showed the value (IN-06). A line such as `configure p@VALUE` shows it as the plugin name | low | closed by `9771200`, rest AR-03-07 |
| T-03-28 | Information disclosure | `update demo@fx --Config=url=VALUE`, `--conf=url=VALUE`, and `enable url=VALUE` show the value. `install` and `configure` do not | low | closed, AR-03-08 |
| T-03-29 | Spoofing | A title can hold "(required, set)". JSON keeps the control characters of a title | info | closed, AR-03-09 |
| T-03-30 | Information disclosure | A misspelled command name is no command of the extension, so Pi sends the whole line to the model. Read from the code, not probed | info | closed, AR-03-10 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-27 | 33 declared, 4 unregistered | 32 declared | 0 blocking; below threshold: T-03-15; 4 unregistered waited for a decision | gsd-security-auditor at `b856476` (ASVS L1, block_on high) |
| 2026-12-27 | 33 declared, 4 unregistered | 37 | 0 | orchestrator, after `9771200` and with AR-03-05 and AR-03-07 to AR-03-10 |

The audit read the code, the tests, and the scenarios. It ran 10 unit test files, and probes with a stub Pi host, a throwaway home, and dummy values. It ran no scenario.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter
- [ ] The maintainer reviewed the accepted risks

**Approval:** verified 2026-12-27 by the autonomous run
