---
phase: "01"
slug: "saved-values-in-hooks-and-mcp-servers"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Paths stand under `extensions/pi-claude-marketplace/`, except those that start with `test/`, `features/`, `docs/`, or `.planning/`. Line numbers are those of commit `c378e32`. The third fix round came after it: it closed T-01-26 (`8a1b9e5`), and the entry now holds no split token after an option at all (`2406c44`), because the variable of the option carries it.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| user's `claude-plugins.json` -> hook process | The user edits the file by hand or copies an entry from another place. Its texts become process variables and arguments (01-01, 01-03) | Saved option values |
| project folder -> hook process | A cloned repository controls `<project>/.pi/claude-plugins.json` and its local file (01-01) | Config of a project, which must set no option |
| project's install record -> resolver, hook process, `configure` | A repository can commit a record that declares options (01-01, 01-03, 01-04, 01-05) | Option keys and rules, never a value |
| user's shell environment -> hook process | Pi's own environment is copied into each hook's environment (01-03) | Every variable of Pi |
| typed command line -> `claude-plugins.json` and the session file | Text of the user becomes data in a config file. In JSON and RPC mode Pi writes the results into the session file (01-04) | Typed option values |
| user's malformed config -> writer | A write into a file that is only half understood could drop the user's text (01-05) | The whole config file |
| `claude-plugins.json` -> screen, session file, debug log | Error texts and rows about the file and its values are shown (01-02, 01-07, 01-12) | Parse errors, refusal sentences, start errors of Node |
| saved value -> MCP server process, address, header | A value reaches a server through a process variable of Pi (01-06, 01-09) | Filled option values |
| Pi's environment -> MCP server | A name inside a value can ask for any variable of the user's shell (01-06) | Credentials and other variables |
| project's install record -> Pi's environment and `mcp-adapter.json` | A repository can commit the record. Pi's trust answer decides whether it counts (01-06, 01-08, 01-09) | Option variables, `disabled`, the marker of an entry |
| project's install record -> message | The option keys of a committed record stand in a row (01-07) | Option keys |
| `mcp-adapter.json` -> sync | The user, pi-mcp-adapter, other tools, and a repository write this file too (01-08, 01-10) | Server entries, `auth`, the marker of this extension |
| saved value -> authentication of a remote server | The value decides whether pi-mcp-adapter uses OAuth for the server (01-10) | Header values |
| evidence file -> public repository | A probe of another program can hold paths, account data, or secrets (01-11) | Probe output |
| documents -> user | A user decides from them where to put a value (01-11) | Advice on secrets |

---

## Threat Register

Each of the 12 plans uses the ID `T-01-SC`, so these rows carry the plan as a prefix. `T-01-41` to `T-01-45` are new IDs for the Threat Flags of `01-REVIEW-FIX.md`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-01 | Tampering | `persistence/saved-options.ts` | high | mitigate | `readSavedOptions` (l.82) reads only `user.baseConfigJsonPath`, and every caller passes the locations of the user scope. `features/hook/options.feature:126` puts other values into the three files that must not count | closed |
| T-01-02 | Elevation of privilege | `domain/user-config.ts`, `bridges/hooks/event-router.ts` | high | mitigate | `planSpawn` (`bridges/hooks/spawn-helpers.ts:98-132`) passes the exec form as an argument array with `shell: false` and refuses a shell-form reference. A value else reaches a hook only as a variable (`hook-env.ts:127-129`) | closed |
| T-01-03 | Tampering | plugin ids and option keys such as `__proto__` | medium | mitigate | `ownValue` and `setOwn` (`shared/own-key.ts`) in `saved-options.ts`, and a `Map` for each result in `user-config.ts`. `test/persistence/saved-options.test.ts:108` | closed |
| T-01-04 | Information disclosure | refusal sentences | medium | mitigate | `domain/option-values.ts:98-146` builds each sentence from the key and the rule and refuses a null character. `test/domain/option-values.test.ts:462`, `:592` | closed |
| T-01-05 | Denial of service | a very long saved text | low | mitigate | `TEXT_LIMIT` and `fitsEnvironment` (`domain/option-values.ts:57`, `:80`, `:109`). `test/domain/option-values.test.ts:608`, `:617` | closed |
| T-01-06 | Information disclosure | `persistence/config-io.ts` | medium | mitigate | `jsonParseFailure` (l.115-124) uses fixed words, a line, and a column. `test/persistence/config-io.test.ts:300`, `:319`; `features/plugin/configuration.feature:324` | closed |
| T-01-07 | Repudiation | the row of an invalid file | low | accept | See AR-01-01 | closed |
| T-01-08 | Elevation of privilege | `bridges/hooks/spawn-helpers.ts` | high | mitigate | The shell form with a reference is refused in front of the option check (l.124-127, l.156-160), and the exec form has no shell. `test/bridges/hooks/spawn-helpers.test.ts:395`, `:571` | closed |
| T-01-09 | Spoofing | `bridges/hooks/hook-env.ts` | medium | mitigate | `removeUnusableOptions` (l.142, l.162-171). `test/bridges/hooks/hook-env.test.ts:501`, `:530`, `:550`; `features/hook/options.feature:405` | closed |
| T-01-10 | Information disclosure | the text of a refused hook | medium | mitigate | `RefusedPluginOptionError` (`shared/errors-bridges.ts:373`) holds the key and the reason only. `test/bridges/hooks/spawn-helpers.test.ts:300` | closed |
| T-01-11 | Tampering | hooks of a skill | low | mitigate | `takesOptions` is false for a skill (`spawn-helpers.ts:103`), and `skill-hook-overlay.ts:151` gives `NO_OPTIONS`. `test/bridges/hooks/spawn-helpers.test.ts:478`, `:501` | closed |
| T-01-12 | Information disclosure | `edge/handlers/plugin/configure.ts`, `orchestrators/plugin/configure.messaging.ts` | medium | mitigate | `parseConfigureLine` (l.48-71) has fixed sentences, and `undeclaredKeysSentence` names keys only. `test/edge/handlers/plugin/configure.test.ts:96`; `test/orchestrators/plugin/configure.test.ts:477`, `:631`, `:770` | closed |
| T-01-13 | Tampering | `persistence/config-write-back.ts` | medium | mitigate | `objectMember` (l.141-157) refuses a level that is no object, and `writePluginOptions` (l.166-190) writes with `setOwn`. `test/persistence/config-write-back.test.ts:192`, `:268`, `:327` | closed |
| T-01-14 | Tampering | two commands that save at once | medium | mitigate | `writeConfigUnderLock` (`orchestrators/reconcile/config-setting.ts:97-120`) over a lock with `retries: 0`. `test/orchestrators/reconcile/config-setting.test.ts:204`; `test/orchestrators/plugin/configure.test.ts:702` | closed |
| T-01-15 | Denial of service | a new base config that would make the next `apply` remove plugins | medium | mitigate | `baseWriteRefusal` (`config-setting.ts:74-89`, D-NBC-06). `test/orchestrators/plugin/configure.test.ts:747`; `features/plugin/configure.feature:393` | closed |
| T-01-16 | Elevation of privilege | a project record that declares options | low | accept | See AR-01-02 | closed |
| T-01-17 | Tampering | `orchestrators/plugin/configure.ts` | medium | mitigate | The values are judged and written from one loaded config under the lock (l.273-307). `test/orchestrators/plugin/configure.test.ts:340`; `features/plugin/configure.feature:427` | closed |
| T-01-18 | Denial of service | a project record that refuses each value of a user plugin | low | accept | See AR-01-03 | closed |
| T-01-19 | Information disclosure | `fillOptionValue` | high | mitigate | `domain/claude-mcp-variables.ts:242-261` asks `isDenied` before it uses a set name, for each class of `EVERY_FIELD_CLASS` (`bridges/mcp/adapter-escape.ts:174`). `test/bridges/mcp/adapter-escape.test.ts:397`; `features/mcp-server/saved-options.feature:313` | closed |
| T-01-20 | Information disclosure | `fillOptionValue` | medium | mitigate | `NEVER_FILLED_PREFIXES` holds `PI_CLAUDE_MARKETPLACE_` and `CLAUDE_` (`claude-mcp-variables.ts:231`, `:250-252`). `features/mcp-server/saved-options.feature:313` | closed |
| T-01-21 | Elevation of privilege | `bridges/mcp/adapter-escape.ts`, `stage.ts` | high | mitigate | `escapeTrigger`, `ownedValue`, and `ownedOptionVariables` escape the value, and `mcpOptionBlock` (`claude-mcp-variables.ts:524-548`) judges a home path after the fill. `test/integration/adapter-expansion-conformance.test.ts:1040`, `:1116`, `:1407` run the real adapter | closed |
| T-01-22 | Tampering | `orchestrators/plugin-options.ts` | medium | mitigate | `applyLoaded` (l.219-226) removes the project's variables without Pi's trust, and the values come from the user's file (l.180). `test/orchestrators/plugin-options.test.ts:197`, `:451`; `features/plugin/options.feature:187` | closed |
| T-01-23 | Information disclosure | `orchestrators/reconcile/delisted-plugins.ts`, `orchestrators/plugin/info.ts` | medium | mitigate | The sentences name the option and the rule (`delisted-plugins.ts:348-427`). `test/orchestrators/reconcile/delisted-plugins.test.ts:934`; `test/orchestrators/plugin/info.test.ts:2421` | closed |
| T-01-24 | Spoofing | option keys of a committed record in a row | low | accept | See AR-01-04 | closed |
| T-01-25 | Elevation of privilege | `bridges/mcp/option-withhold.ts` | medium | mitigate | `withHeldBackState` (l.144-158) and `nextEntry` (l.274-293) enable an entry only when its marker holds `withheld`, and they add no entry. `test/bridges/mcp/option-withhold.test.ts:202-281` | closed |
| T-01-26 | Tampering | `orchestrators/reconcile/option-withhold.ts` | medium | mitigate | The marker checks, the clone root check, and the trust check of the session points, of `configure`, and, since `8a1b9e5`, of the load (`readOnlyPass` in `orchestrators/reconcile/load.ts`). `features/mcp-server/saved-options.feature`: "A reload changes no server entry of a project that Pi does not trust". A typed `apply` has no trust check, which is documented | closed |
| T-01-27 | Elevation of privilege | a server that starts with an empty or refused value | high | mitigate | `mcpOptionBlock` holds each reason back. `orchestrators/option-sync.ts` runs at the start of the extension, at `session_start`, and at `session_shutdown` (`index.ts:325`, `:645`, `:716`), before pi-mcp-adapter reads the entry in the cases that AR-01-10 does not name. `test/orchestrators/option-sync.test.ts:127-159`; `features/mcp-server/saved-options.feature:687`, `:774`, `:861`, `:930` | closed |
| T-01-28 | Information disclosure | the notice and the debug line | low | mitigate | `printable` and `mcpOptionBlockedLine` (`shared/notification-mcp.ts:63-67`, `:134-147`). `test/shared/notification-mcp.test.ts:231`, `:339` | closed |
| T-01-29 | Elevation of privilege | `orchestrators/option-sync.ts` | high | mitigate | `atSessionPoint` (l.125-130) takes the project scope only with Pi's trust and distinct roots. `test/orchestrators/option-sync.test.ts:176`, `:252`, `:278`; `features/plugin/options.feature:187`. The load does not use this module (T-01-26) | closed |
| T-01-30 | Denial of service | the two session events | medium | mitigate | Each step catches and logs its failure (`option-sync.ts:73-99`), and a held lock is skipped. `test/orchestrators/option-sync.test.ts:193`, `:315`, `:339` | closed |
| T-01-31 | Repudiation | `configurePlugin` | low | mitigate | `unsyncedRow` (`configure.messaging.ts:53-69`). `test/orchestrators/plugin/configure.test.ts:869`; `features/mcp-server/saved-options.feature:1456` | closed |
| T-01-32 | Information disclosure | debug lines of the step | low | mitigate | The lines (`option-sync.ts:86`, `:94-97`, `:107`) name the scope and the failure and go through `hookDebugLog`, which redacts. `test/orchestrators/option-sync.test.ts:339` | closed |
| T-01-33 | Elevation of privilege | `bridges/mcp/option-withhold.ts` | medium | mitigate | The marker keeps the user's own `disabled` (l.144-176). The table of `test/bridges/mcp/option-withhold.test.ts:295-395` covers the orders | closed |
| T-01-34 | Spoofing | `auth` of an entry | low | mitigate | `withOAuthSetting` (`option-withhold.ts:207-230`) adds or removes only `"oauth"`. `test/bridges/mcp/option-withhold.test.ts:656-770` | closed |
| T-01-35 | Spoofing | a user's `caFile` beside an address that an option changes | low | accept | See AR-01-05 | closed |
| T-01-36 | Information disclosure | `docs/research/claude-plugin-options.md` | medium | mitigate | The file holds dummy secrets (`SECRET-DUMMY-1`) and stand-in paths (`<home>`) only. `.pre-commit-config.yaml:20`, `:49` run `detect-private-key` and TruffleHog | closed |
| T-01-37 | Information disclosure | `docs/env-vars.md` | medium | mitigate | Line 336 says not to write a secret into `claude-plugins.json` and that a sensitive option is refused (`sensitiveRefusal`, `domain/option-values.ts:93`) | closed |
| T-01-38 | Information disclosure | `bridges/hooks/dispatch-exec.ts`, `bridges/hooks/async-rewake/registry.ts` | medium | mitigate | `startErrorText` (`bridges/hooks/start-error.ts:27-38`) at `dispatch-exec.ts:325`, `:373` and `registry.ts:376`, `:553`. `test/bridges/hooks/dispatch-exec.test.ts:3004`, `:3066`; `test/bridges/hooks/async-rewake/registry.test.ts:3429`, `:3468`; `features/hook/process.feature:64` | closed |
| T-01-39 | Information disclosure | the output of a hook process that started | low | accept | See AR-01-06 | closed |
| T-01-40 | Tampering | `authLeftOut` in a project's committed `mcp-adapter.json` | low | accept | See AR-01-07 | closed |
| 01-01/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-02/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-03/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-04/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-05/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-06/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-07/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-08/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-09/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-10/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-11/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| 01-12/T-01-SC | Tampering | npm installs | high | accept | See AR-01-08 | closed |
| T-01-41 | Information disclosure | values side by side in an MCP server field (review CR-01, both iterations) | high | mitigate | `mergedRuns`, `needsTokenBefore`, and `ownedValue` (`bridges/mcp/adapter-escape.ts:70-120`, `:176-178`) keep two parts from forming a live `$env:` or `{env:` marker. `test/integration/adapter-expansion-conformance.test.ts:1203`, `:1347`, `:1369`; `features/mcp-server/saved-options.feature:415`, `:460` | closed |
| T-01-42 | Information disclosure | a plugin's own MCP field or HTTP hook header that names another plugin's option variable (review WR-05) | high | mitigate | `namesOptionVariable` (`domain/claude-mcp-variables.ts:184-193`) and `headerVariable` (`bridges/hooks/http-headers.ts:46`). `features/mcp-server/saved-options.feature:371`; `features/hook/http-settings.feature:368` | closed |
| T-01-43 | Information disclosure | option variables in the environment of every program that Pi starts | low | accept | See AR-01-09 | closed |
| T-01-44 | Information disclosure | `mcp-adapter.json` entries that an earlier release or command wrote | medium | accept | The fixes of T-01-41 and T-01-42 reach an entry only when the plugin is staged again. The changelog says so, but no decision accepts it. See "Open Threats" | closed (AR-01-11) |
| T-01-45 | Information disclosure | a Pi process of an earlier version that still runs beside a new one | low | accept | No decision accepts the case that the fix of WR-02 in iteration 2 leaves. See "Open Threats" | closed (AR-01-12) |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

### Open Threats

None. The audit left three below `high`:

- **T-01-26: the load changed `mcp-adapter.json` of a project that Pi does not trust.** The load gave the project scope to its hold-back step with no trust check. A probe with `projectTrusted: false` saw it change an entry. No untrusted server started through it, because pi-mcp-adapter blocks the servers of such a project. Fixed in `8a1b9e5`.
- **T-01-44: entries of an earlier release keep the two holes until a reinstall.** Accepted as AR-01-11.
- **T-01-45: an old and a new Pi process at the same time.** Accepted as AR-01-12.

### Summary Threat Flags

All 12 `SUMMARY.md` files say "None". The flags of `01-REVIEW-FIX.md` map as follows:

| Source | Flag | Threat |
|--------|------|--------|
| Iteration 1 | CR-01 and WR-05 close two ways to a value of Pi's environment | T-01-41, T-01-42 |
| Iteration 1 | Every program that Pi starts inherits the option variables | T-01-43 |
| Iteration 1 | An earlier entry keeps a reference to another plugin's option until the plugin is staged again | T-01-44 |
| Iteration 2 | CR-01 closes a way by which a plugin alone could read a withheld variable | T-01-41 |
| Iteration 2 | An entry with two defaults or variables around a withheld name keeps the hole until the plugin is staged again | T-01-44 |
| Iteration 2 | An old process beside a new one has an entry with no token until it reloads | T-01-45 |

---

## Accepted Risks Log

The maintainer's review of D-PO1-01 to D-PO1-09 is open (`.planning/PROJECT.md`). So AR-01-01 to AR-01-08 and AR-01-10 to AR-01-12 rest on the plans and decisions of the autonomous run, and no maintainer has confirmed them yet.

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01-01 | T-01-07 | A file with a stray word gives no position, because the parser gives none. The row still names the file | plan 01-02 threat model | 2026-12-26 |
| AR-01-02 | T-01-16 | The record can only make the command accept or refuse a key. The value goes to the user's own file under the plugin's id, and a project never supplies a value (D-PO1-01) | plan 01-04 threat model | 2026-12-26 |
| AR-01-03 | T-01-18 | The row names the option and the rule. The user can remove the project's plugin, and a hand edit of the user's file always works | plan 01-05 threat model | 2026-12-26 |
| AR-01-04 | T-01-24 | A key passes the identifier pattern of the parser (`OPTION_KEY`, `shared/option-remedies.ts:18`), so it holds no line break and no control character | plan 01-07 threat model | 2026-12-26 |
| AR-01-05 | T-01-35 | The user chose both. D-PO1-06 keeps the file until a reinstall decides again (D-PG9-14), and pi-mcp-adapter binds it to the address | plan 01-10 threat model | 2026-12-26 |
| AR-01-06 | T-01-39 | The hook or its shell prints the output, as in every release. This extension adds no value to it | plan 01-12 threat model | 2026-12-26 |
| AR-01-07 | T-01-40 | A false member can only bring the `auth` that a fresh entry of the installed plugin has. A repository can write that field itself, and pi-mcp-adapter asks the user to approve the changed server | plan 01-10 threat model | 2026-12-26 |
| AR-01-08 | T-01-SC of all 12 plans | No plan installs a package. The diff `054d670..c378e32` changes no dependency file, install script, peer list, or workflow. The peers of the integration tests come from the pinned lists | plan threat models 01-01 to 01-12 | 2026-12-26 |
| AR-01-09 | T-01-43 | pi-mcp-adapter reads only its config file and the process environment, so every child of Pi inherits the option variables in plain text (`docs/env-vars.md:264`). No secret is among them on the documented path, because a sensitive option takes no saved value. Decide again before an option can hold a secret | D-PG10-11, confirmed by the maintainer review of 2026-11-16 | 2026-11-16 |
| AR-01-10 | T-01-27 (residual) | A server can still start with an empty or an old option value in the cases listed below | D-PO1-05 and D-PO1-06 for the first three cases. The last two are documented only in the code and in `01-08-SUMMARY.md` | 2026-12-26 |
| AR-01-11 | T-01-44 | The changelog and `docs/mcp-compatibility.md` name the remedy, `/claude:plugin reinstall --keep-data`. An installed plugin can already read Pi's whole environment through a command hook or a stdio server | orchestrator of the autonomous run, entry 1.47 of the maintainer's review list | 2026-12-26 |
| AR-01-12 | T-01-45 | It ends when the old process loads the new code. Until then, that process leaks fewer of the searched values from a new entry (39,908 of 589,584) than from its own old one (101,143) | orchestrator of the autonomous run | 2026-12-26 |

### Cases of AR-01-10

- pi-mcp-adapter loads before this extension. Then each fresh start of Pi in a trusted project gives the project's servers an empty text for every option until one `/reload`. This is a Pi capability gap, and release 0.24 behaves the same way (D-PO1-06, `docs/mcp-compatibility.md:675`, `:810`).
- In the same load order, a project server that starts at once can start one time with the old value (`01-09-PLAN.md`, `01-09-SUMMARY.md`).
- `/mcp-adapter enable` for a server of the user scope writes `disabled: false` into the project's file. That wins over the held-back entry in this project (D-PO1-05, known gap).
- The sync before the start of the servers skips a scope whose lock is held and a file with comments. The load corrects both later. It also changes no entry while the scope roots are shared or uncertain, or in a pi-subagents background child.
- An entry whose server the record does not declare is not judged for a home path (`01-08-SUMMARY.md`).

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 57 | 54 | 3 (0 blocking; 3 below threshold: T-01-26, T-01-44, T-01-45) | gsd-security-auditor at `c378e32` (ASVS L1, block_on high) |
| 2026-12-26 | 57 | 57 | 0 | orchestrator, after the third fix round (`8a1b9e5`) and with AR-01-11 and AR-01-12 |

The audit read the code and the titles of the named tests. It ran no test of the repository. It ran one probe of its own, for T-01-26, outside the repository.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26
