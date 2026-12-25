---
phase: "17"
slug: "close"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-24"
---

# Close security verification

The level 1 audit covered 25 numbered threats and T-17-SC across ten plans. All 26 are closed: 22 have mitigations in the code, the documents or the tests they name, and four are accepted risks with a recorded reason. The threshold is high. The audit read the commit `29200669`. It ran no test suite, so a cited test shows what is asserted and not that it passes. It ran a few pure functions on crafted input, with no network, an empty environment and no home folder, and the text says where. D-RG17-01 to D-RG17-09 were settled autonomously and await the maintainer's review. This audit does not approve them.

## Threat verification

Short forms:
- `EXT` = `extensions/pi-claude-marketplace`
- `RS` = `EXT/orchestrators/run-settings`
- `TRS` = `test/orchestrators/run-settings`
- `LIMITS` = `features/skill/run-tool-limits.feature`
- `SKILLS` = `docs/skills-commands-compatibility.md`
- `HOOKS` = `docs/hooks-compatibility.md`
- `AGENTS` = `docs/agents-compatibility.md`
- `RUNS` = `docs/research/claude-skill-run-settings.md`
- `LISTS` = `docs/research/claude-agent-tool-lists.md`
- `DRAFTS` = `.planning/upstream`
- `PS` = `src/runs/shared` of the cached pi-subagents 0.89.2

| ID | Category | Severity | Disposition | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T-17-01 | Denial of service | medium | mitigate | CLOSED | An answer `ok: true` carries the success mark: `EXT/bridges/hooks/dispatch-prompt.ts:69-71`. The dispatcher then spends the hook: `EXT/bridges/hooks/dispatch.ts:499-501`. `features/skill/hooks.feature:838-876` lists one check over two Bash calls. |
| T-17-02 | Elevation of privilege | medium | mitigate | CLOSED | Only `ok: true`, and `impossible: true` on `Stop` or `SubagentStop`, set the mark: `EXT/bridges/hooks/dispatch-prompt.ts:69-83`. A denial and a failure do not: `:56-59, 85-125`. The agent hook follows the same rule: `EXT/bridges/hooks/dispatch-agent.ts:34-43`. `test/bridges/hooks/dispatch-prompt.test.ts:110, 223, 250` compares whole results without the mark, and `:1092-1112` covers the impossible condition, as does `features/skill/hooks.feature:878`. Limit: residual risk 1. |
| T-17-03 | Elevation of privilege | high | mitigate | CLOSED | `every` is a member of the union (`RS/limit-rules.ts:98-111`), the compiler adds it (`:323-326`), and the exhaustive switch names it (`:338-353`). Readers: `RS/tool-limits.ts:152-159, 273-322`, `RS/mcp-limits.ts:85-99, 230-233, 266-328`. Main session: `LIMITS:1107`. Background child: `LIMITS:1151`, `TRS/tool-limits.test.ts:783, 806`. MCP, with a proxy call and a tool with no `mcp__`: `LIMITS:1180, 1215, 1256`. Agent hook check: `features/hook/agent-isolation.feature:274`. Waiting fork: `test/fork-child.test.ts:578`. Command: `features/slash-command/run-tool-limits.feature:54, 90`. An inherited value that cannot be read refuses every call: `RS/child-limits.ts:77-97`, `RS/tool-limits.ts:286-288`. Limits: U-1, residual risks 2 to 5. |
| T-17-04 | Denial of service | medium | mitigate | CLOSED | The launch holds the named rules and not `*`: `EXT/orchestrators/fork/hook-guard.ts:84-87`, `RS/limit-rules.ts:134-145`. The scenario offers only `structured_output` and the check still gives its verdict: `features/hook/agent-isolation.feature:274-294`. Unit cases: `test/orchestrators/fork/hook-guard.test.ts:79`, `test/fork-child.test.ts:522`. pi-subagents reads an empty tool list as an explicit list: `PS/child-tool-plan.js:247-257`, `PS/child-launch.js:225`. |
| T-17-05 | Spoofing | low | mitigate | CLOSED | `showHiddenCharacters` in the refusal: `RS/tool-limits.ts:119-125, 157`. Unit case: `TRS/tool-limits.test.ts:665`. |
| T-17-06 | Elevation of privilege | medium | accept | CLOSED | Reason at `17-03-PLAN.md:288` and `.planning/PROJECT.md:3114`. The rule is at `EXT/domain/tool-list.ts:71-74` and the warning at `EXT/bridges/agents/convert.ts:442-448`. The guide shows the warning: `AGENTS:67-76`. Cases: `test/bridges/agents/convert.test.ts:3089`. See "Accepted risks". |
| T-17-07 | Elevation of privilege | medium | accept | CLOSED | Reason at `17-03-PLAN.md:289`. The gap is named at `AGENTS:68, 78`, `LISTS:86` and `.planning/PROJECT.md:3114`. See "Accepted risks". |
| T-17-08 | Elevation of privilege | high | mitigate | CLOSED | Both names are written: `EXT/bridges/agents/convert.ts:94-103, 549-552`. With a `tools` list, each written server leaves the list: `:456-484`. Real children of the installed release: `features/plugin/subagent-child.feature:957-975, 978-996`. The step reads the tools of the first request and counts `mcp` and every `mcp__` name: `features/step_definitions/plugin/subagent-hooks.steps.ts:1031`. Both MCP implementations: `test/bridges/agents/convert.test.ts:3170`. |
| T-17-09 | Elevation of privilege | medium | accept | CLOSED | Reason at `17-04-PLAN.md:244`. `features/plugin/reinstall-earlier-installation.feature` shows that no hook runs before the reinstall, in both scopes. The guides name the effect: `README.md:532`, `README.es.md:532`, `HOOKS:1647-1680`. See "Accepted risks" and U-2. |
| T-17-10 | Information disclosure | low | mitigate | CLOSED | The gate is at `17-04-PLAN.md:210`. A search of every line that the phase added outside `.planning/phases` found no home folder, temporary folder, research folder or account name. |
| T-17-11 | Information disclosure | medium | mitigate | CLOSED | The gate is at `17-05-PLAN.md:144`. The six drafts that this phase added or changed hold no home folder, temporary folder, account name or mail address. Limit: residual risk 11. |
| T-17-12 | Information disclosure | medium | mitigate | CLOSED | No reproduction ran for these drafts: `17-05-SUMMARY.md:101`. Each draft names the isolation, which is a network namespace, a clean environment, a temporary home and a scripted model: `DRAFTS/pi-subagents-background-wake.md:29`, `DRAFTS/pi-subagents-child-lifecycle-events.md:29`, `DRAFTS/pi-subagents-launch-approval.md:28`, `DRAFTS/pi-subagents-runtime-agent-collision.md:23`, `DRAFTS/pi-subagents-hook-lifecycle.md:28`. |
| T-17-13 | Repudiation | medium | mitigate | CLOSED | Dated runs: `DRAFTS/pi-subagents-background-wake.md:29`, `DRAFTS/pi-subagents-runtime-agent-collision.md:23`, `DRAFTS/pi-subagents-child-lifecycle-events.md:31`. Steps marked as read or not run: `DRAFTS/pi-subagents-child-lifecycle-events.md:25, 32-34`, `DRAFTS/pi-subagents-launch-approval.md:31-33`. Line 3 of each says "Nothing sent." |
| T-17-14 | Spoofing | high | mitigate | CLOSED | `PreSkillShellCommand` and `Interrupt` are "not built", and "nothing checks those commands here, even when a plugin uses the event as a guard": `HOOKS:129-130, 593-594`. Each handler type says that a failure lets the action go on: command `HOOKS:1325`, HTTP `:842`, prompt `:872`, agent `:968, 1052-1054`, MCP tool `:1068, 1164`. Children that no guard sees: `:442-449`. |
| T-17-15 | Information disclosure | medium | mitigate | CLOSED | "Read the hooks of your plugins before you run the command", with the reason that a hook can send data or cost money: `HOOKS:1676`. Limit: residual risk 7. |
| T-17-16 | Elevation of privilege | high | mitigate | CLOSED | The rows for `*` and `mcp__*` are at `SKILLS:130, 136`, above the list of children that get no limits at `SKILLS:212-217`. The tool that stays under an agent's deny list is at `AGENTS:78`. What still passes under `mcp__*` is at `SKILLS:144`. The code agrees with each. |
| T-17-17 | Information disclosure | medium | mitigate | CLOSED | "A plugin's hook can send data to a URL or call a model, which can cost money": `README.md:32`, and in Spanish at `README.es.md:32`. The upgrade step links to the section: `README.md:532`, `README.es.md:532`. |
| T-17-18 | Repudiation | high | mitigate | CLOSED | Each of the nine rows says twice that it waits for the maintainer's review: `.planning/PROJECT.md:3107-3115`. The diff of `AGENTS.md` for the phase is empty. |
| T-17-19 | Tampering | medium | mitigate | CLOSED | The audit compared the records with the tree. The rule ids in `STACK.md` and `CONVENTIONS.md` equal those of `rule-packs/architecture.json`, and each id in `ARCHITECTURE.md` exists there. Each module named in an added line exists. The fixed texts at `docs/output-catalog.md:6249-6374` are in the source files, and the 45 paths named in that section exist. Limit: residual risk 8. |
| T-17-20 | Denial of service | high | mitigate | CLOSED | `resolveRpcSandbox` refuses a folder outside the temporary folder or inside the repository: `features/lib/pi-rpc.ts:330-373`. `rpcChildEnvironment` builds an allowlisted environment with the sandbox's home and `PI_OFFLINE=1`: `:400-436`. The driver is not in the repository. The audit read it where it ran. It uses both functions, sends its one direct signal to `piPid` after a check of the process's working folder, and stops its sessions, closes the server and deletes the sandbox in `finally`. |
| T-17-21 | Repudiation | high | mitigate | CLOSED | The record in `17-TERMINAL-CHECK.md` equals the JSON output of the driver's runs 2 and 3. The file also tells of the first run, which did not finish. |
| T-17-22 | Information disclosure | low | mitigate | CLOSED | `17-TERMINAL-CHECK.md` holds footer texts and no home folder, temporary folder, account name or mail address. |
| T-17-23 | Repudiation | high | mitigate | CLOSED | "Closing states" in `.planning/REQUIREMENTS.md` has 45 rows, one for each requirement. All 103 scenario titles exist in the files they name, and so do the decisions, drafts and backlog entries. The audit did not repeat the executor's reading of each requirement sentence. |
| T-17-24 | Tampering | medium | mitigate | CLOSED | The section has no bold ID and no status column. The traceability table keeps 45 rows of three cells. The phase changed no check box in the file. |
| T-17-SC | Tampering | high | mitigate | CLOSED | The diff `f2563885..29200669` is empty for `package.json`, `package-lock.json`, `scripts`, `.github`, `sonar-project.properties` and the peer version file. The installed versions are the declared floors: Pi 1.9.1, pi-subagents 0.89.2, pi-mcp-adapter 7.0.1 and pi-dynamic-workflows 3.15.0. |

## Accepted risks

The plans accept these four risks. The maintainer has not approved them yet.

| ID | Severity | Risk | Recorded reason |
| --- | --- | --- | --- |
| T-17-06 | medium | `*` beside a name in an agent's `disallowedTools` gives the denied tool back. | It is Claude Code's measured rule, and the generated file holds a warning (`17-03-PLAN.md:288`). |
| T-17-07 | medium | An agent with `disallowedTools: mcp__*` and no `tools` list keeps a direct tool of the user's own MCP server. | The tool's name has no `mcp__`, and the evidence page and the agent guide name the gap (`17-03-PLAN.md:289`). |
| T-17-09 | medium | A `reinstall` with no name starts hooks that were left out before. | The user types the command, and the source has the same trust as at install (`17-04-PLAN.md:244`). |
| T-17-25 | medium | Under pi-mcp-adapter, a limit on one of the user's own MCP servers, or on one of its tools, misses four forms of a call. | The phase did not change it. `SKILLS:146`, `RUNS:365` and OWNSERVERLIMIT-01 (`.planning/BACKLOG.md:6132`) name the forms, and `mcp__*` refuses each (`17-02-PLAN.md:328`). |

Two facts limit these reasons:

- T-17-06: a direct `install`, `update` or `reinstall` does not print the warning. It stands only in the generated file until `apply`, `reset` or `import` shows it (`AGENTS:76`).
- T-17-09: the reinstall can also move a plugin to a newer version (`HOOKS:1662`). So the hooks that start can be newer than the ones the user read at install.

## Residual risks

These do not reopen a threat. The maintainer has not accepted them yet.

1. **A `once` guard can end sooner than in Claude Code.** There, `once` on a tool event removes a hook only when its matcher is exactly the tool's name. With another matcher or none, the hook runs on every call. Here the first approval removes it, whatever the matcher is. So a skill's prompt guard with the matcher `Bash|Write` checks one call and then no other. D-RG17-07 records this (`.planning/PROJECT.md:3113`), and `HOOKS:1583` says it.
2. **Frontmatter that stays unreadable has no limit.** The second reading does not repair every form. The audit ran the reader on `disallowed-tools : *`, on the list item `- *`, and on an `argument-hint` that starts with `|`, `>`, `]` or a quoted word in single quotes. Each block stayed unreadable, so a limit beside it does not apply. Claude Code reads some of these forms (AGTREPAIRSET-01, `.planning/BACKLOG.md:5633`). The install row says `malformed skill` or `malformed command`, and not that a limit was lost. `disallowed-tools: {Read, Bash}` reads as no limit, with no message.
3. **A limit that holds a variable depends on its value.** The check of filled values leaves such an entry out (`EXT/domain/skill-source-frontmatter.ts:93-102`). The audit filled `Read(${x}/s/**)` with `/a) b`, and the limit became `Read(/a)`. With `/a #b` it became `Read(/a`, which limits every read, so that case fails closed. The sentence at `SKILLS:167` that a value "cannot remove a tool limit" is stronger than `RUNS:370`, which names the exception.
4. **Some children get no limits:** a child in pi's own process, one whose agent has an `extensions` list, one on another machine, and the agents of a workflow (`SKILLS:212-217`). `*` still refuses the call that starts them.
5. **`mcp__*` does not refuse everything about MCP.** A call of the adapter's `mcp` tool that calls no server tool passes, and so do Pi's three resource tools (`SKILLS:144`). `*` refuses all of them.
6. **An agent that denies one MCP server by name keeps it** when it has no `tools` list. This is recorded as AGTSERVERDENY-01 (`.planning/BACKLOG.md:6122`) and at `AGENTS:80`.
7. **The cost warning comes after the command.** `HOOKS:1653-1656` shows the reinstall, and the advice to read the hooks first stands 20 lines later (`HOOKS:1676`). A user who copies the command may not reach it.
8. **One decision row is out of date.** `.planning/PROJECT.md:2935` still says that `disallowedTools: mcp__*` without `tools` "stays the documented gap", although D-RG17-08 closed it and the row is marked as amended.
9. **The last review fixes had no further review.** `17-REVIEW.md` still has the status `issues_found`. `17-REVIEW-FIX.md` says that all findings are fixed, the last ones in `610c55c7`. The audit read those changes and ran `fillSkillSource` on 35 crafted cases. None added, repeated or ended a field, and none removed a limit that holds no variable.
10. **A test run saw the real home folder.** The fix report says that its first unit runs did not load `scripts/isolated-pi-home.mjs`, that no file under `~/.pi` changed, and that a real `ssh -T git@github.com` could have started, which nobody checked (`17-REVIEW-FIX.md:170`).
11. **Some planning files hold local names.** All ten plans of this phase hold a local path with the account name, and 33 tracked phase files do in all. The moved request to Pi and its patch hold the maintainer's mail address (`.planning/milestones/withdrawn-pi-requests/pi-input-transform-expand.md:123`), and so does an older patch in `DRAFTS`. None of these is a page or a draft that this phase wrote, so T-17-10 and T-17-11 do not cover them. `docs/mcp-compatibility.md:520` shows an older temporary folder of a test run, with no account name.

## Unregistered attack surface

All ten summaries and both fix passes say "None" under `## Threat Flags`. The audit found two items that no threat covers. Neither blocks. The severities are estimates.

**U-1 (WARNING, medium): a limit on a named skill or command can be lost when the plugin is staged.**
- **Cause:** the staging rewrites `<plugin>:<name>` references to Pi's names and leaves out the lines of `disallowed-tools`. It finds those lines by text (`EXT/domain/skill-tokens.ts:107-135`). A quoted key does not match. A blank line or a comment at the start of a line ends the value too early.
- **Effect:** `Skill(demo:ask)` becomes `Skill(/skill:demo-ask)`, which matches no skill. The audit ran the staging functions for skills and the limit compiler. The plain form refused `demo:ask`. A quoted key, a blank line in the list and an unindented comment in the list each let it through, with no message. A limit on a plugin command by name, and `Agent(<plugin>:<name>)` when a skill has the same name, are rewritten in the same way. Limits on whole tools, commands and paths are not touched.
- **Reach:** commands use the same function (`EXT/bridges/commands/staged-command.ts:299-305`), which the audit read and did not run. The check of D-RG17-09 does not see the loss, because it compares with the text after the rewrite (`EXT/bridges/skills/stage.ts:331-333, 373-374`).
- **Age:** the code is older than this phase (`b9ae26b5`, 2026-12-17) and is not on `main`.
- **Option:** compare the limits of the staged file with those of the author's file, or take the lines of the value from the YAML reader. The tests at `test/domain/skill-tokens.test.ts:457-527` have none of the three forms.

**U-2 (WARNING, medium): `reinstall` deletes a plugin's data, and not every place that recommends it says so.**
- **Cause:** after a success, the command removes the plugin's data folder (`EXT/orchestrators/plugin/reinstall-flow.ts:465-492`). It asks no question, has no option to keep the data, and its row does not name the deletion. The behavior is older than this phase, but this phase tells every user to run the command once. T-17-09 covers only the hooks that start.
- **Pages that say it:** `README.md:534`, `README.es.md:534`, `CHANGELOG.md:7` and `HOOKS:1651, 1682-1691`. The last one gives steps that keep the data, and `features/plugin/reinstall-earlier-installation.feature` proves them.
- **Guide passages that do not:** `HOOKS:1301, 1335, 1349`, `docs/mcp-compatibility.md:172, 426, 438, 637, 642`, `docs/workflows-compatibility.md:295, 384` and `docs/dependency-resolution.md:150`. `CHANGELOG.md:56` repeats the advice without the warning, in the same release notes as line 7.
- **Program messages that do not:** `EXT/shared/errors-bridges.ts:339`, `EXT/orchestrators/reconcile/delisted-plugins.ts:306` and `EXT/bridges/hooks/hook-labels.ts:314`.
- **Wrong sentence:** `docs/output-catalog.md:2097` says that a reinstall "changes the installation and its record only".
- **Option:** correct that sentence, link the other passages to "Keep a plugin's data", and name the deletion in the three messages. An option such as `--keep-data`, which `uninstall` and `reset` have, would need a decision of the maintainer.

## After the audit

- U-1 is fixed in `1f96d986`. The names in a `disallowed-tools` value stay as the author wrote them, in every form that the audit names.
- U-2 is fixed in `ac1c510c` and `e2b20ec2`; `17-REINSTALL-DATA.md` has the record. One message still recommends a reinstall without the warning, the one for an update that failed while it replaced the plugin's files, because PUP-6 fixes its words. The maintainer decides.
- Residual risk 3 is fixed in `1f96d986`: a filled value that would change an entry of the limit refuses the install.
- Residual risk 7 is fixed in `e2b20ec2`, and residual risk 8 in `100fc4a5`.
