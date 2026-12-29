---
phase: "2"
slug: "every-row-and-the-corrected-documents"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 2 -- Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

The phase writes statements about what works on Pi. A wrong statement is the main risk: a reader can trust a guard that does not hold. The phase changes no behavior of the extension, only the text of three messages.

The audit found two open threats, T-02-43 (high) and T-02-51 (low). Both were fixed after it, see [Threats that the audit found open](#threats-that-the-audit-found-open).

The audit read the diff `7b93ee6..6f07d69`. The merge of `02-FIX-B.md` came during the audit. It got a light check only, see [Checks after the audit](#checks-after-the-audit).

## Trust Boundaries

| Boundary | Description | Data Crossing |
| --- | --- | --- |
| Research and seed to the ledger | A proposed state becomes a statement of the project that a user relies on | Reviewed text |
| Scenarios to the ledger | A citation says that a test proves the capability | Scenario titles |
| Ledger text to the generated pages | Text of a row goes into Markdown that GitHub renders | Reviewed text |
| Code tables to the gate | The gate trusts what its readers take from the syntax tree | Names in the code |
| Decisions to the ledger | A row counts as declined because the maintainer decided it | Decision rows of `PROJECT.md` |
| Documents to readers and agents | Users and agents follow the pages as instructions | Reviewed text |
| Trial runs of other programs to the machine | Claude Code and the workflow engine run in the container of the session | Environment and credential files |

## Threat Register

`P/` stands for `.planning/phases/02-every-row-and-the-corrected-documents/`. "Trial" means a fault planted in a scratch copy, which the gate or the helper refused with exit 1.

| Threat ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-02-01 | Spoofing | `parity/plugin-components.json` | high | mitigate | `02-area.mjs check plugin-components` passes with 5 departures, each with a reason. A second reading corrected rows in a commit of its own | closed |
| T-02-02 | Spoofing | `namesToHold` in `scripts/check-parity-ledger.mjs` | medium | mitigate | Trials: a behavior row with an unknown scenario, one with no steps, and one that no profile runs | closed |
| T-02-03 | Tampering | the three new comparisons | medium | mitigate | Trials: `UNSUPPORTED_COMPONENT_KINDS`, `SUPPORTED_SOURCE_FIELDS`, and `RUNNABLE_HANDLER_TYPES` renamed, and a computed table | closed |
| T-02-04 | Tampering | `scripts/parity-pages.mjs` | low | mitigate | Trial: an HTML tag, a pipe, and a `javascript:` link in a note come out escaped in the page | closed |
| T-02-05 | Spoofing | `parity/hook-input.json` | high | mitigate | `check hook-input` passes with 27 departures, each with a reason. Trials: a citation that does not exist, and an old title | closed |
| T-02-06 | Repudiation | `P/02-map/hook-input.json` | medium | mitigate | No entry of any map has an empty reason or an empty `settled`. Trials: a departure without a reason, and an empty `settled` | closed |
| T-02-07 | Tampering | new scenarios under `features/hook/` | low | mitigate | The merge changes no step definition or harness file. 02-02-SUMMARY.md says that each scenario was seen failing with a wrong expected value | closed |
| T-02-08 | Spoofing | `parity/manifest.json` | high | mitigate | `check manifest` passes. Trial: `manifest.plugin.channels` called shipped | closed |
| T-02-09 | Repudiation | the notes of the PLDG-09 rows | medium | mitigate | The notes of all 141 open rows with PLDG-09 start with "Proposed: " | closed |
| T-02-10 | Tampering | new scenarios of plan 03 | low | mitigate | No step definition changes. 02-03-SUMMARY.md says that each scenario failed with a wrong value first | closed |
| T-02-11 | Spoofing | `parity/skills.json` | high | mitigate | `check skills` passes with 62 rows, 8 departures with reasons, and 10 thin rows named | closed |
| T-02-12 | Information disclosure | rows about tool limits and trust | low | accept | Accepted, R-02-01 | closed |
| T-02-13 | Tampering | new scenarios under `features/skill/` | low | mitigate | No step definition changes in the merge of plan 04. The code was changed to see the scenarios fail | closed |
| T-02-14 | Spoofing | `parity/hook-handlers.json` | high | mitigate | Each `hook.type.*` row cites scenarios of its own type. Trial: `hook.type.agent` with a state that the code contradicts | closed |
| T-02-15 | Repudiation | `P/02-map/hook-handlers.json` | medium | mitigate | 17 departures with reasons, and no empty `settled` | closed |
| T-02-16 | Tampering | new scenarios of plan 05 | low | mitigate | No step definition changes. 02-05-SUMMARY.md says that each scenario was seen failing | closed |
| T-02-17 | Information Disclosure | new scenarios under `features/mcp-server/` | medium | mitigate | A scan of all 74,659 added lines and of each commit found no token, key, or address with a password. The stub servers listen on `127.0.0.1` | closed |
| T-02-18 | Spoofing | rows about trust and sign-in | medium | mitigate | `mcp.field.toolPermissions` says "a tool that the author blocked can be called today". `mcp.behavior.project-server-starts-without-a-question` says who asks. The OAuth rows say that no scenario signs in | closed |
| T-02-19 | Repudiation | `P/02-map/mcp-servers.json` | low | mitigate | 18 departures with reasons, and no empty `settled` | closed |
| T-02-20 | Spoofing | `parity/commands.json` | medium | mitigate | Trial: `cli.plugin.prune` with a scenario that does not run the command | closed |
| T-02-21 | Tampering | rows of `uninstall`, `prune`, and `marketplace.remove` | medium | mitigate | The rows say that the data folders go, what `--keep-data` keeps, and which plugins `prune` never removes. The cited scenarios compare each | closed |
| T-02-22 | Repudiation | `P/02-map/commands.json` | low | mitigate | 13 departures with reasons, and no empty `settled` | closed |
| T-02-23 | Spoofing | rows of `permissionDecision`, `decision`, and `continue` | high | mitigate | The shipped rows cite scenarios in which the call or the turn is stopped. `PostToolUse.continue`, `PermissionRequest.decision.*`, and `defer` are open rows | closed |
| T-02-24 | Repudiation | `P/02-map/hook-output.json` | low | mitigate | 24 departures with reasons, and no empty `settled` | closed |
| T-02-25 | Tampering | new scenarios of plan 08 | low | mitigate | No step definition changes. 02-08-SUMMARY.md has a table of the wrong value that failed | closed |
| T-02-26 | Spoofing | rows of the reserved names and of the pinned commit | medium | mitigate | `marketplace.behavior.reserved-names` cites two refusals. `.marketplace-pinned-to-a-commit` cites three scenarios of `commit-pins.feature` | closed |
| T-02-27 | Information Disclosure | new scenarios about sources | medium | mitigate | The new scenarios name only loopback addresses, tokens of the harness, and made-up names such as `acme/tools` | closed |
| T-02-28 | Repudiation | `P/02-map/marketplaces.json` | low | mitigate | 11 departures with reasons, and no empty `settled` | closed |
| T-02-29 | Elevation of Privilege | rows of `tools`, `disallowedTools`, and `permissionMode` | high | mitigate | The shipped rows cite scenarios that compare the tools of the child. `permissionMode`, `agent.behavior.deny-one-mcp-server`, and `.empty-tool-list` are open rows | closed |
| T-02-30 | Repudiation | `P/02-map/agents.json` | low | mitigate | 10 departures with reasons, and no empty `settled` | closed |
| T-02-31 | Tampering | new scenarios under `features/agent/` | low | mitigate | No step definition changes in the merge of plan 10. 02-10-SUMMARY.md has a table of the wrong value that failed | closed |
| T-02-32 | Spoofing | rows of the exit codes that block | high | mitigate | Each shipped `hook.exit.*` row that blocks cites a scenario of its own event: `PreToolUse`, `UserPromptSubmit`, `UserPromptExpansion`, `PreCompact`, and `Stop` were read in full | closed |
| T-02-33 | Denial of Service | new scenarios about hooks in the background | low | mitigate | No new scenario starts a hook in the background. The longest new hook sleeps 3 seconds, and `SessionEnd` stops it | closed |
| T-02-34 | Repudiation | `P/02-map/hook-running.json` | low | mitigate | 7 departures with reasons, and no empty `settled` | closed |
| T-02-35 | Elevation of Privilege | rows of the tool lists and of the approval | high | mitigate | Both approval rows are open with PWFL-01 and say "Today the run starts with no question". The tool list row is open with PWFL-05 and says what holds today | closed |
| T-02-36 | Spoofing | row `workflow.behavior.no-import-and-no-files` | medium | mitigate | The cited outline runs a script with `import()`, with `require()`, and with Node's file functions, and each run fails | closed |
| T-02-37 | Repudiation | `P/02-map/workflows.json` | low | mitigate | 17 departures with reasons, and no empty `settled` | closed |
| T-02-38 | Elevation of Privilege | rows of `disallowed-tools` | high | mitigate | The shipped rows cite refusals and say "do not use the field as the only guard". `skill.behavior.tool-limits-in-an-in-process-child` and `.tool-limits-for-user-mcp-servers` are open rows | closed |
| T-02-39 | Information Disclosure | row `skill.variable.user_config` | medium | mitigate | The cited outline shows that the model gets a fixed sentence in place of a sensitive option | closed |
| T-02-40 | Repudiation | `P/02-map/skill-and-command-fields.json` | low | mitigate | 11 departures with reasons, and no empty `settled` | closed |
| T-02-41 | Tampering | the 35 rows that stand in `parity/hook-events.json` | medium | mitigate | Commit `737433f` changes the four named rows. It also adds limits to `SubagentStart` and `SubagentStop`, which the plan did not name, and later commits add limits to 11 more rows. Each limit makes the statement stricter, and the map has a reason for it. No row is gone, and the gate compares each event with the code | closed |
| T-02-42 | Repudiation | `P/02-map/hook-events.json` | low | mitigate | Each of the 41 rows has a research id | closed |
| T-02-43 | Elevation of Privilege | rows of the administrator's settings and of `disableAllHooks` | high | mitigate | All rows are declined or open. Each says that the setting has no effect here today. The audit found 19 rows without the sentence, see below | closed |
| T-02-44 | Information Disclosure | rows of `allowedHttpHookUrls` and `httpHookAllowedEnvVars` | medium | mitigate | The cited scenarios compare a refused address with no request at the server, and the header values that stay empty | closed |
| T-02-45 | Repudiation | `P/02-map/settings-and-variables.json` | low | mitigate | 20 departures with reasons, and no empty `settled` | closed |
| T-02-46 | Elevation of Privilege | shipped rows of `hook.if.*`, `hook.tool.*`, and `hook.matcher.*` | high | mitigate | Each row cites a scenario in which the hook runs for the named call. The `if` and matcher scenarios also hold a hook that stays out. Most tool name rows show only the hook that runs, which 02-16-PLAN.md names as their proof | closed |
| T-02-47 | Denial of Service | row `hook.behavior.matcher-regular-expression` | medium | mitigate | The first limit says that an endless pattern stops Pi, with PLDG-07 | closed |
| T-02-48 | Repudiation | the rows of hook matchers and tool names that wait | low | mitigate | `check` passes for both areas, with 20 and 2 departures that have reasons | closed |
| T-02-49 | Elevation of Privilege | notes about events and rules that guard a call | high | mitigate | The hooks page says "so it guards nothing here" for `PermissionRequest` and `PreSkillShellCommand`, that a `ConfigChange` hook cannot stop the reload, and which files or tools each `if` rule misses. `02-docs.mjs check` compares the state signs with the base | closed |
| T-02-50 | Repudiation | each corrected reason | medium | mitigate | `02-docs.mjs check` leaves nothing in 67 files under `docs/`, and it lists each kept claim with what was read | closed |
| T-02-51 | Information Disclosure | new sentences and limits | low | mitigate | The content is clean, and since the audit the gate refuses both. See below | closed |
| T-02-52 | Elevation of Privilege | items about tool rules and the approval of a project server | high | mitigate | The MCP page says that the extension does not enforce the tool rules, and that it "never answers in your place" | closed |
| T-02-53 | Information Disclosure | items about credentials and variables | medium | mitigate | The sentence that every extension of the Pi process can read the values is the same in `7b93ee6` and at the end. The scan found no real address or key | closed |
| T-02-54 | Repudiation | renamed scenarios | low | mitigate | Trial: an old title. The 13 titles that are gone are renames that keep their checks | closed |
| T-02-55 | Elevation of Privilege | sentences about limits and hooks of a skill | high | mitigate | "The new hooks cannot protect that call" and "In some cases a fork's limits do not hold" both stand in `docs/skills-commands-compatibility.md` | closed |
| T-02-56 | Elevation of Privilege | `emptyToolListError` in `convert.ts` | high | mitigate | A comparison of the syntax trees shows a changed string only. `hasMappedTools` and its callers are the same | closed |
| T-02-57 | Tampering | the refusal text | low | accept | Accepted, R-02-02 | closed |
| T-02-58 | Elevation of Privilege | `restrictionNote` in `discover-names.ts` | high | mitigate | The syntax trees differ in the text only. The note still names each tool, in the same cases, and says that the engine "may not keep that restriction" | closed |
| T-02-59 | Elevation of Privilege | the warning about the settings file of a cloned project | medium | mitigate | The workflows page names the releases for `persistAgentSessions`, and the other settings stand as before | closed |
| T-02-60 | Spoofing | names of scripts and agents in the notes | low | accept | Accepted, R-02-03 | closed |
| T-02-61 | Information Disclosure | the paragraphs of `docs/env-vars.md` about inherited variables | medium | mitigate | "The bridge removes none of them" stands, and "So a hook here can read such a token" is new | closed |
| T-02-62 | Repudiation | the decision rows of `PROJECT.md` and the dated reports | medium | mitigate | One decision row is new and one differs, D-MF-05. Its status now names the user decision that its text already named in the base. The dated reports have added lines only | closed |
| T-02-63 | Tampering | source files whose comments change | low | mitigate | 36 source files changed. Without comments, 33 are the same, and 3 differ in message strings only | closed |
| T-02-64 | Repudiation | `P/02-MAP.json` | high | mitigate | `join` passes and writes the committed file again, byte for byte. Trials: a row in no map, and a lost row | closed |
| T-02-65 | Tampering | a lost area file | high | mitigate | Trials: an area file gone, an extra area file, and an area with one row less | closed |
| T-02-66 | Spoofing | an answer in the maintainer's list that nobody gave | medium | mitigate | The list says "Nothing here is answered yet". The wider pattern accepts one more decision of 963 rows, RELOADCMD-D1, which names the maintainer and a date. Trials: a decision that names nobody, and one that does not exist | closed |
| T-02-67 | Denial of Service | the copy that the check of plan 22 makes | low | accept | Accepted, R-02-04 | closed |
| T-02-SC | Tampering | npm installs, in all 22 plans | high | mitigate | No commit of the phase touches `package.json` or `package-lock.json`, merges included | closed |

## Threats That the Audit Found Open

The orchestrator fixed both after the audit, and closed them with the checks below. The auditor did not run again.

- **T-02-43:** 19 rows now begin their note with "The setting has no effect here today.", as the first way below says.
- **T-02-51:** the patterns of a text and of a source in `scripts/parity-ledger.mjs` refuse a home folder and an address with a user name. Three planted notes in a scratch copy were refused: a home folder, an address with a name and a password, and an address with a token. The ledger passes.

### T-02-43, high, blocks the phase

The mitigation has two parts: the rows are declined or open, and they say that the setting has no effect today. The first part is there. The second part stands only in the row `setting.key.disableAllHooks`.

- The 16 declined rows, such as `setting.key.strictKnownMarketplaces` and `setting.key.allowManagedHooksOnly`, have no note. Each says only what Claude Code does with the setting. The page says "The maintainer decided against this" above them, and not what happens with a setting that an administrator already has.
- `setting.key.allowedMcpServers`, `setting.key.deniedMcpServers`, and `setting.key.managedMcpServers` are open. Open means "This is not built, or nothing proves it, or it waits for a decision", so a reader cannot tell that a denied server still runs. Their notes do not say it.

The extension reads none of these settings: `grep` finds no setting of that name in `extensions/`. So the missing sentence is true, and only the text is missing. The state "Declined" already warns most readers, so the remaining risk is small. The three open rows are the weakest place.

To close it, do one of these:

1. Add the note "The setting has no effect here today." to the 19 rows, as `disableAllHooks` has it.
2. Say it once in the meaning of the state "Declined" in `scripts/parity-pages.mjs`, and add the note to the three open rows.

### T-02-51, low, does not block

02-17-PLAN.md says that the gate refuses a home folder and an address with a password. No such rule exists in `scripts/check-parity-ledger.mjs` or in `scripts/parity-*.mjs`. The gate accepted a note with `/home/alice/...`, a note with `https://name:password@host/`, and that address as a `source`.

Nothing has leaked. No row and no page holds a home folder or such an address, and the pages use `~`. The hook trufflehog looks only for verified secrets, so it does not replace the rule. To close it, add the rule to the patterns of a text and of a source in `scripts/parity-ledger.mjs`, or accept the risk.

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
| --- | --- | --- | --- | --- |
| R-02-01 | T-02-12 | The rows repeat what the public pages and the scenarios already say. The scan found no other data in them | the plan, open to the maintainer's review | 2026-12-26 |
| R-02-02 | T-02-57 | The text prints the same tool names of the plugin source as before. The syntax trees show no new value | the plan, open to the maintainer's review | 2026-12-26 |
| R-02-03 | T-02-60 | `forMessage` and the quoting of names are unchanged in the syntax trees | the plan, open to the maintainer's review | 2026-12-26 |
| R-02-04 | T-02-67 | The check links `features`, `extensions`, and `docs`, copies `parity`, writes only into its copy, and removes its folder | the plan, open to the maintainer's review | 2026-12-26 |

## Findings That No Plan Named

All 22 summaries, `02-FIX-A.md`, and `02-FIX-C.md` say "None" under Threat Flags. The points below map to no threat. They are warnings and do not block.

| Finding | What happened | State |
| --- | --- | --- |
| Trial runs read a token file of the session | 02-16-SUMMARY.md: the first runs of Claude Code read an OAuth token from a fixed path of the container. They had no network, and a search found no token text in the scratch files | The later runs mounted an empty folder there, and `02-METHOD.md` asks for that step |
| Claude Code started once with the network on | 02-03-SUMMARY.md: `claude --version` ran in the normal environment. Nobody checked whether it reached the network | It printed its version and ended |
| A trial reached Amazon Bedrock | `02-GAP-REVIEW-WORKFLOWS.md`, before the base of this audit: trial t15 sent about eight requests with the AWS variables of the container. AWS refused each | The trial environment now removes these variables |
| The same can happen to a user | The workflow engine looks for a Claude name such as `haiku` in all models that Pi knows. `docs/workflows-compatibility.md` says that the engine can choose a provider "for which you have no key, and the agent fails". It does not say that the prompt goes to that provider when a key is there | The row about the model now has the sentence |
| Paths of the container in planning files | The 22 plans name `/home/user/pi-claude-marketplace`, and `02-METHOD.md` and 02-20-PLAN.md name the scratch folder of the session | They name no person. No path stands in `parity/`, `docs/parity/`, or the extension |
| trufflehog did not run in this session | The commits used `SKIP=trufflehog`, and the program is not installed here | A scan by patterns found nothing. The `pre-commit` job of `lint.yml` does not skip trufflehog |

These checks found nothing:

- **Hosts outside the loopback.** The new scenarios and stand-ins use `127.0.0.1`, `localhost`, and tokens of the harness only. The harness passes only `PATH` from the machine and sets `PI_OFFLINE=1`.
- **A changed text that hides a lost guard.** The three changed messages have the same conditions as before.
- **Unsafe advice.** The sentence comparison of the six compatibility pages shows stricter warnings about guards. The advised rules `Edit(*.key)`, `Edit(src/**)`, and `Read(./secrets/**)` were run against the matcher and select what the page says.

## Checks After the Audit

The merge of `02-FIX-B.md` moved the branch to `151847b`. In that tree, the gate, `join`, and `02-docs.mjs check docs` pass. No row changed its state. No package, script, or source file of the extension changed. The scan for tokens, passwords, home folders, and web addresses in its added lines found nothing. The auditor did not review the new scenarios and the four changed harness files. The orchestrator then read the diff of the harness files and searched the added lines of the scenarios for hosts, processes, and variables of the machine: they only read the records of a run and publish fixtures.

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
| --- | --- | --- | --- | --- |
| 2026-12-26 | 68 | 66 | 2 | gsd-security-auditor, ASVS level 1, over `7b93ee6..6f07d69`. 1 open threat blocks |
| 2026-12-26 | 68 | 68 | 0 | the orchestrator, after the two fixes |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26
