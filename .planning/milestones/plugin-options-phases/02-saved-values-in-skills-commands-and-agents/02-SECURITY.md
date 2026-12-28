---
phase: "02"
slug: "saved-values-in-skills-commands-and-agents"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Paths stand under `extensions/pi-claude-marketplace/`, except those that start with `test/`, `features/`, `docs/`, or `.planning/`. Line numbers are those of commit `80a48d8`. Two commits came after it: `5a3fe64` (documents) and `5fe24ef` (the agent rewrite), so the line numbers in `bridges/agents/grant-rewrite.ts` and `bridges/agents/option-body.ts` moved.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| user's `claude-plugins.json` -> text for the model | A saved value becomes part of a skill or command that starts (02-01) | Option values |
| user's `claude-plugins.json` -> shell command of the author | The author's `!` command names an option, and the shell reads the raw value (02-01) | Option values |
| plugin's skill or command -> extension | The author chooses where a value goes (02-01) | References and command texts |
| failed command -> notice and session file | The output or the message can repeat a value (02-01) | Command text, reason |
| `claude-plugins.json` -> tool result and task of a child | A read, `run_plugin_command`, and a fork carry the value (02-02) | Option values |
| main session -> child in Pi's own process | The fill reaches the child through a slot on `globalThis` (02-02) | Functions, trust answer, option values |
| project folder -> main session's trust | A project skill counts only when Pi trusts the project (02-02) | Skill files, install record |
| `claude-plugins.json` -> agent file | The value stands as text in a file that pi-subagents reads (02-03) | Option values |
| `agents-index.json` -> agents folder | A row names the file that the step writes (02-03) | Target path, template, hash |
| project folder -> user's Pi | A repository can hold an index, a record, and agent files (02-03) | Rows, option declarations |
| plugin files -> staged files | Path values go into the frontmatter and the body (02-04) | Folder names |
| staged files -> Pi and the model | Pi reads limits, agent, and hooks from the staged file (02-04) | Frontmatter fields, references |
| documents -> user | A user decides from them which value to save, and where (02-05) | Advice on values and secrets |
| documents -> plugin author | An author decides from them where to name an option (02-05) | Rules for fields and commands |

---

## Threat Register

Each of the five plans uses the ID `T-02-SC`, so these rows carry the plan as a prefix.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-02-01 | Elevation of privilege | a value with `` !`cmd` `` in a typed start | high | mitigate | `createOptionMarks` (`domain/option-fill.ts:194-228`) puts a mark in place of the value. The mark holds `randomBytes(16)`, new for each start (`orchestrators/content-fill.ts:79`, `:92`). `renderTypedContent` (l.124-143) runs the commands first and fills last. Marker file absent: `features/skill/options.feature:246`, `features/slash-command/options.feature:83`, `features/skill/fork.feature:1254`, `features/slash-command/fork.feature:127`. Probe: a value with an inline command and a fenced one ran nothing, and a reference in a command's output was not filled | closed |
| T-02-02 | Elevation of privilege | a value that adds a second command (`x; echo y`) | medium | accept | See AR-02-01. `UNSAFE_IN_COMMAND` (`domain/option-fill.ts:87`, `:89-95`) stops `$(`, a backtick, and a line end. `features/skill/options.feature:248`, `:290` | closed |
| T-02-03 | Information disclosure | message about a refused value or a failed command | high | mitigate | `VALUE_FAILURE` (`domain/context-injection.ts:155-190`) shows the author's text and no output. The four error classes in `shared/errors-bridges.ts:353-424` hold the key and the reason only. `test/domain/context-injection.test.ts:285`, `:304`; `features/skill/options.feature:381`. Probe: the message of a failed command showed the reference and no value | closed |
| T-02-04 | Information disclosure | a sensitive option in content | high | mitigate | `chooseOption` tests `sensitive` (`domain/option-fill.ts:142`) before `unreadable` (l.146) and before a refusal (l.150). `test/domain/option-fill.test.ts:371`; `features/skill/options.feature:7`. Probe: the fixed text stands there also with a value saved by hand and with an unreadable store | closed |
| T-02-05 | Tampering | a value that names a file with `@` | medium | accept | See AR-02-02. The debug line holds only the cause (`orchestrators/mention-attachments.ts:112-118`, `:137`). `test/orchestrators/mention-attachments.test.ts:197`, `:221`, `:246` | closed |
| T-02-06 | Spoofing | a project's config that sets a value | high | mitigate | `readSaved` reads the user scope only (`orchestrators/content-options.ts:138-140`). A skill or command of an untrusted project is refused before its file and options are read (`orchestrators/skill-invocation.ts:327-329`, `orchestrators/command-invocation.ts:328-330`) | closed |
| T-02-07 | Denial of service | many references with a large value | low | mitigate | `swap` adds up the size and calls `assertInvocationSize` before the join (`domain/option-fill.ts:213-220`, `domain/argument-substitution.ts:164`). `test/domain/option-fill.test.ts:300`. Probe: 100 references with 60,000 characters gave `InvocationTooLargeError` | closed |
| T-02-08 | Repudiation | an unknown error class that lets Pi send the raw line | medium | mitigate | `isStartRefusal` over the six classes of `START_REFUSALS` (`orchestrators/content-fill.ts:162-174`). `test/orchestrators/content-fill.test.ts:216-233` gives it each class. Also, `edge/skill-aliases.ts:282-283` and `edge/command-invocation.ts:127-135` turn every other thrown error into a refusal | closed |
| T-02-09 | Information disclosure | a value in an author's command that names a variable, such as `$HOME` | medium | accept | The risk is accepted in D-PO2-03, and the start adds nothing to the command's environment (`test/orchestrators/skill-invocation.test.ts:873`). The document names a variable such as `$HOME` and Pi's environment since `5a3fe64` (`docs/skills-commands-compatibility.md`, "An option value inside a command"). See AR-02-03 | closed |
| T-02-10 | Elevation of privilege | a value with `` !`cmd` `` in a read, a tool result, or a fork's task | high | mitigate | `modelContentFill` (`orchestrators/content-fill.ts:152-160`) fills after arguments and variables, and this lane runs no command. Marker file absent: `features/skill/model-reads.feature:262`, `features/slash-command/model-runs.feature:253`, `features/skill/fork.feature:1307`, `features/slash-command/fork.feature:171`, `features/slash-command/fork-background.feature:91` | closed |
| T-02-11 | Elevation of privilege | a refused read that still starts settings, hooks, or a fork | medium | mitigate | `filledRead` judges the whole body (`orchestrators/skill-invocation.ts:580`) before it takes the returned lines (l.585). `inlineRead` returns no start for an error (`edge/skill-read.ts:260`), and `stagedSkillFork` gives no fork (`skill-invocation.ts:676`). `features/skill/model-reads.feature:264` reads the whole file and a part | closed |
| T-02-12 | Information disclosure | an untrusted project's skill or values in a child | high | mitigate | `requestOf` uses `projectScopeLoads` with the main session's trust (`edge/skill-read.ts:147-169`), and `trustedReadSkill` leaves the skill out (`orchestrators/skill-invocation.ts:458-464`). `test/edge/skill-read.test.ts:1724`: the child asks for no options | closed |
| T-02-13 | Spoofing | a false offer in the slot | low | accept | See AR-02-04 | closed |
| T-02-14 | Tampering | the escape of `{previous}` in the waiting lane | low | mitigate | Only the background lane escapes (`orchestrators/fork/run-fork.ts:602`). The waiting lane passes the task as it is (l.540). `test/orchestrators/fork/run-fork.test.ts:321`, `:339`; `features/skill/fork.feature:1310` uses a real child. Probe: one pass gives `{previous}` back | closed |
| T-02-15 | Information disclosure | a sensitive option in a child's text | high | mitigate | The child gets the same `fillSkillRead` through `attachWithReadFill` (`index.ts:188`, `edge/skill-read.ts:377-413`), so the order of T-02-04 holds. `test/orchestrators/skill-invocation.test.ts:1534` | closed |
| T-02-31 | Elevation of privilege | a child without the offer reads a skill with a refused value | low | accept | See AR-02-05 | closed |
| T-02-16 | Tampering | `bridges/agents/grant-rewrite.ts` writes outside or over a foreign file | high | mitigate | `assertRowContained` (l.259-264) runs before each read (l.303, l.374). Both blocks need the generated marker (`isGeneratedBlock` l.160-164, `heldBlock` l.197-209). The write goes through a random staging folder (l.451) and a rename (l.338-349). `assertLockHeld` stands before the rename (l.347) and the save (l.426). `test/bridges/agents/grant-rewrite.test.ts:778`, `:811`, `:860`. Probe: a linked target and a foreign file both stayed as they were | closed |
| T-02-17 | Tampering | the step overwrites a body that the user edited | medium | mitigate | `nextOptionBody` (`bridges/agents/option-body.ts:54-72`) writes only over the stored hash. `test/bridges/agents/grant-rewrite.test.ts:686`; `features/agent/options.feature:380`. WR-01 fails to the safe side here: it keeps too much and overwrites nothing | closed |
| T-02-18 | Information disclosure | a sensitive option in an agent file or in the index | high | mitigate | `fillAgentOptions` (`domain/option-fill.ts:183-188`) uses the order of T-02-04. The index holds `{template, writtenHash}` only (`persistence/agents-index-schema.ts:38-41`). Probe: a sensitive option gave the fixed text, and the index held neither that value nor an ordinary one | closed |
| T-02-19 | Information disclosure | an ordinary value as text in a project's agent file | medium | accept | See AR-02-06 | closed |
| T-02-20 | Elevation of privilege | a value with `` !`cmd` `` in an agent body | high | mitigate | No code runs a command from an agent body. Marker file absent for the agent's own text and for a preloaded skill: `features/agent/options.feature:105`, `:564` | closed |
| T-02-21 | Spoofing | an untrusted project rewrites agents or sets a value | high | mitigate | `orchestrators/mcp/agent-grants-step.ts`: values from the user scope (l.84), distinct roots (l.181), Pi's trust (l.190), no write in a background child (l.173). `test/orchestrators/mcp/agent-grants-step.test.ts:584`, `:608` | closed |
| T-02-22 | Denial of service | a held lock or a broken file at the load | medium | mitigate | Lock only when there is work (`agent-grants-step.ts:136`, `:152`), at most two waits of 100 ms at the end of a load (since phase 5), and each failure becomes a debug line (l.155-159). `test/orchestrators/mcp/agent-grants-step.test.ts:521`, `:543`, `:654`. For the size of a filled agent file, see AR-02-07 | closed |
| T-02-23 | Elevation of privilege | a default with `` !`cmd` `` in a staged body | high | mitigate | The stages fill path variables only (`substituteClaudeVars`, `bridges/skills/stage.ts:350`, `bridges/commands/staged-command.ts:303`). `substituteClaudeContent`, which wrote defaults, is in no file any more | closed |
| T-02-24 | Elevation of privilege | a tool limit that names an option | medium | accept | See AR-02-08 | closed |
| T-02-25 | Tampering | a path value that changes keys, limits, or the agent | high | mitigate | `fillSkillSource` and `assertLimitsAndAgent` (`domain/skill-source-frontmatter.ts:255`, `:180`) run in both bridges (`bridges/skills/stage.ts:400`, `:415`; `bridges/commands/staged-command.ts:305`, `:319`). `features/slash-command/run-tool-limits.feature:255`; `features/skill/options.feature:124`, `:163` | closed |
| T-02-26 | Information disclosure | a saved value in a staged file | medium | mitigate | The staged file keeps the reference. Whole files compared: `test/bridges/skills/stage.test.ts:2144-2164`, `test/bridges/commands/stage.test.ts:179-199`, `test/bridges/commands/staged-command.test.ts:298-327` | closed |
| T-02-27 | Elevation of privilege | "Context commands" in `docs/skills-commands-compatibility.md` | medium | mitigate | The section says that `x; echo y` runs a second command, and since `5a3fe64` it tells the user to look at the commands of the plugin before saving a value that somebody else wrote | closed |
| T-02-28 | Elevation of privilege | "`disallowed-tools`" in the same document | medium | mitigate | l.237 says that an entry which names an option "limits nothing", and to write the folder itself | closed |
| T-02-29 | Information disclosure | option values in `docs/agents-compatibility.md` | medium | mitigate | l.76-78: the file holds the value as text, and `.pi/agents/` stays out of a shared repository when a value is private | closed |
| T-02-30 | Information disclosure | the examples and the drafted request | low | mitigate | A search for home paths, mail addresses, and token shapes in the two documents and in `.planning/upstream/pi-subagents-previous-in-single-tasks.md` found only stand-ins. `.pre-commit-config.yaml` runs `detect-private-key` and `trufflehog` | closed |
| 02-01/T-02-SC | Tampering | npm installs | high | accept | See AR-02-09 | closed |
| 02-02/T-02-SC | Tampering | npm installs | high | accept | See AR-02-09 | closed |
| 02-03/T-02-SC | Tampering | npm installs | high | accept | See AR-02-09 | closed |
| 02-04/T-02-SC | Tampering | npm installs | high | accept | See AR-02-09 | closed |
| 02-05/T-02-SC | Tampering | npm installs | high | accept | See AR-02-09 | closed |

---

## Accepted Risks Log

The autonomous run of 2026-12-26 accepted every row, on the plan's threat model and the named decision. The maintainer has not reviewed them yet.

| Risk ID | Threat Ref | Rationale | Documented for the user |
|---------|------------|-----------|-------------------------|
| AR-02-01 | T-02-02 | D-PO2-03, as in Claude Code. The user wrote the value and installed the plugin. Quoting would break `~` and a value with several flags. `$(`, a backtick, and a line end stop the start | `docs/skills-commands-compatibility.md:106-112` |
| AR-02-02 | T-02-05 | D-PO2-04, as in Claude Code. The value comes from the user's own configuration. A reference that is typed as an argument attaches nothing | `docs/skills-commands-compatibility.md:146` |
| AR-02-03 | T-02-09 | D-PO2-03. Only the user's own file holds the value. The command can read no more than the author's own text can read today | `docs/skills-commands-compatibility.md`, "An option value inside a command" (`5a3fe64`) |
| AR-02-04 | T-02-13 | D-FCH-02. Code in Pi's process can already do everything that the child can do | `docs/skills-commands-compatibility.md:433`, in general words. It names the launch registry and the load marks, not this slot |
| AR-02-05 | T-02-31 | The child reads the reference as text, so no value reaches it, and no setting, hook, or command of the skill starts there. pi-subagents gives no other way into such a child (D-FCH-01) | `docs/skills-commands-compatibility.md:98` |
| AR-02-06 | T-02-19 | D-PO2-05. pi-subagents reads the agent file itself, so the value must stand in it. A sensitive option never does | `docs/agents-compatibility.md:67`, `:76-78`; `docs/env-vars.md:336` |
| AR-02-07 | T-02-22, size part | `fillAgentOptions` has no size limit. The user and the author wrote both parts | Not documented. The plan promised no document |
| AR-02-08 | T-02-24 | D-PO2-06, as in Claude Code, which fills no field. No release had such a limit. The other entries of the list hold | `docs/skills-commands-compatibility.md:237`; `features/slash-command/run-tool-limits.feature:170` |
| AR-02-09 | T-02-SC of all five plans | The phase installs no package. The diff changes no line of `package.json`, `package-lock.json`, `scripts/`, `.github/`, `.pre-commit-config.yaml`, the rule packs, or the peer versions | Not needed |
| AR-02-10 | T-02-33 | A trusted project can already run code that reads the user's file. Same reasoning as AR-01-02 | Not documented |
| AR-02-11 | T-02-34 | Only a short value can be guessed, and the reader needs the index file | `docs/agents-compatibility.md`, "Values in a shared project" (`5a3fe64`) |
| AR-02-12 | T-02-35 | The model and the child must get the text. A sensitive option never stands in it | Not documented |
| AR-02-13 | T-02-36 | D-PO2-06, as in Claude Code, which fills no field | `docs/skills-commands-compatibility.md`, the item on `disable-model-invocation` (`5a3fe64`) |
| AR-02-14 | T-02-38 | D-PO2-02, as in Claude Code. A sensitive option gives the fixed text | Not documented |
| AR-02-15 | T-02-32, rest | Two narrow cases stay after `5fe24ef`: Pi is killed in an update or reinstall between the renames and the index save, or the user switches the MCP implementation back after an interrupted swap. The agent then keeps an old value that is not secret. A reinstall corrects it | Not documented |

*Accepted risks do not resurface in future audit runs.*

---

## Unregistered Threats

All five summaries say "None" under `## Threat Flags`. The auditor met these.

| Threat ID | Category | Finding | Severity | Status |
|-------------|----------|---------|----------|--------|
| T-02-32 | Tampering, information disclosure | **WR-01.** The file is renamed before the index is saved. If the step stops between the two and the value then changes again, the extension takes its own text for a user edit. The replaced value then stays in the agent file, with a debug line and no message. Probe: with values one, two, three and a stop after the rename for two, the file kept two, and the next pass found no work. A `reinstall` corrects it | low | closed by `5fe24ef`, rest AR-02-15 |
| T-02-33 | Information disclosure | A trusted repository can commit a `state.json` that names the user's plugin and declares its option as not sensitive. The user's saved value then goes into content, or at `session_start` into `.pi/agents/*.md`. Read from the code, not probed. It needs Pi's trust, and such a project can already run code that reads the file. Same reasoning as AR-01-02 | low | closed, AR-02-10 |
| T-02-34 | Information disclosure | `writtenHash` is a plain sha256 of the filled text, and the template stands beside it. Someone who gets `agents-index.json` but not the agent file can guess a short value. The documents tell the user to keep only `.pi/agents/` out of a repository | low | closed, AR-02-11 |
| T-02-35 | Information disclosure | A filled value stands as text in the session file and in pi-subagents' launch file for a background fork. pi-subagents writes that launch file with mode 0600. The documents do not name either place. Not probed | low | closed, AR-02-12 |
| T-02-36 | Elevation of privilege | `disable-model-invocation: ${user_config.x}` stays a string, and Pi reads only the boolean `true`, so the model can start the skill. Release 0.24.0 filled the declared default into the whole file. D-PO2-06 covers the rule, but T-02-24 and the documents name only tool limits. `user-invocable` fails to the safe side | low | closed, AR-02-13 |
| T-02-37 | Elevation of privilege | Commit `2b47ec4` changes which MCP proxy calls the tool limits and hooks judge (`HASHED_NAMESPACE_PROXY`, `domain/components/hooks/builtin-mcp-tool-names.ts:75`, `:122`). It lies in the diff range and in no plan. It closes a gap in the limits | info | closed |
| T-02-38 | Information disclosure | The model can write `${user_config.KEY}` into the arguments of `run_plugin_command` and gets the value of an option that is not sensitive (D-PO2-02) | info | closed, AR-02-14 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 36 declared, 7 unregistered | 34 declared, 1 unregistered | 0 blocking; below threshold: T-02-09, T-02-27, T-02-32; 5 unregistered waited for a decision | gsd-security-auditor at `80a48d8` (ASVS L1, block_on high) |
| 2026-12-26 | 36 declared, 7 unregistered | 43 | 0 | orchestrator, after `5a3fe64` and `5fe24ef` and with AR-02-10 to AR-02-15 |

The audit read the code and the titles of the named tests. It ran no test of the repository. It ran two probes of its own with dummy values, outside the repository.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter
- [ ] The maintainer reviewed the accepted risks

**Approval:** verified 2026-12-26 by the autonomous run
