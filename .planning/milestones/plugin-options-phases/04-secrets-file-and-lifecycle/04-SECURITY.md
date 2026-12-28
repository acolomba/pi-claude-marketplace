---
phase: "04"
slug: "secrets-file-and-lifecycle"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

Paths stand under `extensions/pi-claude-marketplace/`, except those that start with `test/`, `features/`, `docs/`, a dot, or `AGENTS.md`. Line numbers are those of commit `d5b60f0`.

---

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| the user's saved values -> Pi's process environment | every child of Pi and the model's bash tool can read a process variable (04-01) |
| the user's saved values -> `mcp-adapter.json` | a file that a project can share holds the entry of a project server (04-01) |
| the project's files -> the decision to delete the user's data | a project that the user does not trust can declare a plugin, which only ever keeps values (04-02) |
| two Pi processes -> the user's `claude-plugins.json` | both can write it at the same time (04-02) |
| the user's secrets file -> the texts and logs of the extension | a user and a model read those texts, and Pi records them in the session (04-03) |
| a project's folder -> the values that a plugin gets | the author of a project must not choose or hide the user's secrets (04-03) |
| the user's secrets -> skills, commands, agents, and servers | their text goes to a model provider or into files that others can read (04-03) |
| one command on a marketplace -> the saved data of many plugins | the user names no plugin, so a wrong list deletes values that nobody asked about (04-04) |
| the text of a broken secrets file -> rows, lists, and JSON payloads | the text can hold secrets of every plugin, and Pi records the payloads in the session (04-05) |
| the user's secrets on disk -> other users of the machine | the mode of the file and of its temporary file is the only protection (04-06) |
| one plugin's lifecycle -> the secrets of every other plugin | all of them stand in one file, and each write replaces it whole (04-06) |
| the typed command line -> files, rows, notices, the session, and the debug log | the line holds the secret in plain text, and Pi records the results of the command (04-07) |
| two versions of a plugin -> the file that a value goes to | one of them can say that the option is not sensitive (04-07) |
| another process -> the same two files | each write replaces a whole file with the values of every plugin (04-07) |
| the install record -> the menu of Tab | the menu is on the screen while the user types, and it must hold keys only (04-08) |
| the texts of the extension -> what a user writes into which file | a wrong remedy makes a user write a secret into a file that people share (04-08) |
| the documents -> the user | a user decides from them where to type a secret, which file to share, and what an uninstall deletes (04-09) |
| the containment rule -> later changes of the code | the rule says which files the extension may write, and reviewers hold the code to it (04-09) |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-04-01 | Information Disclosure | the option variables of `orchestrators/plugin-options.ts` | high | mitigate | `orchestrators/plugin-options.ts:162-184`; `domain/claude-mcp-variables.ts:509-514`; `test/orchestrators/plugin-options.test.ts:873-964`; `features/plugin/options.feature:1291` | closed |
| T-04-02 | Information Disclosure | the notice of a held-back server, as text and as JSON | medium | mitigate | `bridges/mcp/option-blocked-notice.ts:27-37`; `test/bridges/mcp/option-blocked-notice.test.ts:97`; `features/mcp-server/saved-options.feature:1016` | closed |
| T-04-03 | Denial of Service | a deletion while another installation still needs the values | high | mitigate | `orchestrators/plugin/option-delete.ts:187-285`; `test/orchestrators/plugin/option-delete.test.ts:119-287`, `:568-601`; `features/plugin/uninstall.feature:507`, `:783` | closed |
| T-04-04 | Tampering | the write to the user's `claude-plugins.json` beside another process | high | mitigate | `orchestrators/plugin/option-delete.ts:311`, `:339-364`, which judges again under the lock; `test/orchestrators/plugin/option-delete.test.ts:424`, `:525`, `:962` | closed |
| T-04-05 | Denial of Service | a second lock taken inside a held one | medium | mitigate | `orchestrators/plugin/uninstall.ts:1869-1877`; `orchestrators/plugin/option-delete.ts:350`; `test/orchestrators/plugin/uninstall.test.ts:8895`; `test/orchestrators/plugin/prune.test.ts:1995` | closed |
| T-04-06 | Tampering | a link at the path of the user's `claude-plugins.json` | medium | mitigate | `persistence/config-io.ts:219`; `test/orchestrators/plugin/option-delete.test.ts:478`, `:846` | closed |
| T-04-07 | Information Disclosure | the parser's message for a broken secrets file | high | mitigate | `persistence/secrets-io.ts:58-68`; `test/persistence/secrets-io.test.ts:75`; `test/orchestrators/reconcile/delisted-plugins.test.ts:1072` | closed |
| T-04-08 | Information Disclosure | a secret in a skill, a command, an agent file, or an MCP server | high | mitigate | `domain/user-config.ts:487-510`, `:536-539`; `domain/option-fill.ts:150`; `features/skill/options.feature:843`; `features/agent/options.feature:566`; `features/mcp-server/saved-options.feature:1590`, `:1677` | closed |
| T-04-09 | Spoofing | a secrets file in a project | medium | mitigate | `persistence/saved-options.ts:102-113`; `features/hook/options.feature:899` | closed |
| T-04-10 | Information Disclosure | a file that the user wrote with a wide mode | low | accept | See AR-04-01. `docs/env-vars.md:360` | closed |
| T-04-11 | Denial of Service | options of a plugin that the removal neither uninstalled nor took out of the config | high | mitigate | `orchestrators/marketplace/remove.ts:1397-1410`; `test/orchestrators/marketplace/remove.test.ts:3388`, `:3420`, `:3567`; `features/marketplace/remove.feature:1075` | closed |
| T-04-12 | Denial of Service | a deletion although the removal was not saved, or inside its lock | medium | mitigate | `orchestrators/marketplace/remove.ts:1562`; `test/orchestrators/marketplace/remove.test.ts:3253`, `:3353` | closed |
| T-04-13 | Information Disclosure | the reason of a fault in rows, lists, notes, and JSON | high | mitigate | `persistence/secrets-io.ts:42-51`, fixed reasons; `features/plugin/options.feature:1338`; `features/plugin/configure.feature:928` | closed |
| T-04-14 | Tampering | a way out that names the wrong file | medium | mitigate | `domain/option-values.ts:55-57`, `:215-221`; `domain/user-config.ts:444-454`; `orchestrators/plugin/option-save.ts:374-387`; `test/orchestrators/plugin/option-save.test.ts:1481`; `features/plugin/secrets.feature:543` | closed |
| T-04-15 | Information Disclosure | the mode of the secrets file and of the temporary file | high | mitigate | `shared/atomic-json.ts:46`; `test/shared/atomic-json.test.ts:183`, `:208`. Probe with umask 0, for a new file and over a file with mode 0666: the temporary copy and the file have mode 0600, and no copy is left | closed |
| T-04-16 | Tampering | a link at the path of the secrets file | medium | mitigate | `persistence/secrets-io.ts:130`; `test/persistence/secrets-io.test.ts:363`, `:579`. Probe: refused, and the target of the link did not change | closed |
| T-04-17 | Tampering | a broken file that is replaced, or another plugin's secrets that are lost | high | mitigate | `orchestrators/plugin/option-save.ts:494-498`; `test/persistence/secrets-io.test.ts:348`, `:562`; `features/plugin/secrets.feature:256` | closed |
| T-04-18 | Tampering | two processes that write at the same time | high | mitigate | `orchestrators/plugin/option-save.ts:413`, `:439`; `test/orchestrators/plugin/option-save.test.ts:1788`; `test/orchestrators/plugin/option-delete.test.ts:633`, `:988`; `test/orchestrators/reconcile/config-setting.test.ts:207`, `:227` | closed |
| T-04-19 | Denial of Service | secrets deleted by a command that must keep them, or a failed deletion that fails the uninstall | high | mitigate | Three callers only: `orchestrators/plugin/uninstall.ts:1877`, `orchestrators/plugin/prune.ts:189`, `orchestrators/marketplace/remove.ts:1410`; `test/orchestrators/plugin/uninstall.test.ts:8962-8977`; `features/plugin/secrets.feature:35-172` | closed |
| T-04-20 | Information Disclosure | a typed secret in `claude-plugins.json`, which users copy between machines | high | mitigate | `orchestrators/plugin/option-save.ts:292-305`, `:237-245`; `test/orchestrators/plugin/option-save.test.ts:1232`; `features/plugin/secrets.feature:404` | closed |
| T-04-21 | Information Disclosure | refusals, causes, and debug lines of a command that carries a secret | high | mitigate | Open in the first audit (WR-01), closed by `9d054bd`. `orchestrators/plugin/configure.messaging.ts:95-126`; `test/orchestrators/plugin/configure.messaging.test.ts:174`; `features/plugin/configure.feature:984`, `:1006`; `features/plugin/install-options.feature:546`; `features/plugin/secrets.feature:636`. Supersedes AR-03-02 | closed |
| T-04-22 | Information Disclosure | the saved session, and Pi's own record of a typed line | medium | mitigate | `features/plugin/secrets.feature:636` searches the saved session | closed |
| T-04-23 | Information Disclosure | `state.json`, `mcp-adapter.json`, staged files, the status cache, and Pi's environment | high | mitigate | `features/plugin/secrets.feature:636` searches all files, the environment of bash, and the debug log | closed |
| T-04-24 | Tampering | a failure, a crash, or another process between the two writes | medium | mitigate | `orchestrators/plugin/option-save.ts:399-473`; `test/orchestrators/plugin/option-save.test.ts:1044`, `:1735`; `features/plugin/secrets.feature:576`. See AR-04-05 | closed |
| T-04-25 | Information Disclosure | a secret in the arguments of `pi -p`, which other programs of the same user can read | medium | accept | See AR-04-02. `docs/env-vars.md:390-409` | closed |
| T-04-26 | Information Disclosure | Tab after `configure` | medium | mitigate | `orchestrators/edge-deps.ts:146-149`, `:251`; `features/plugin/command-completion.feature:232` | closed |
| T-04-27 | Information Disclosure | a remedy that sends a secret into `claude-plugins.json` | medium | mitigate | `shared/option-remedies.ts:73-116`; `test/shared/option-remedies.test.ts:109` | closed |
| T-04-28 | Information Disclosure | a document that leads a user to type a secret where it stays, or to share the file | medium | mitigate | `docs/env-vars.md:342-409` | closed |
| T-04-29 | Elevation of Privilege | an NFR-10 text that is wider than the code needs | medium | mitigate | `AGENTS.md:69` and `.planning/PROJECT.md:2417` are equal; `test/architecture/config-state-write-seams.test.ts:203`, `:267` | closed |
| T-04-30 | Information Disclosure | a link or a file that stands at the temporary name before the write (ATOMICTMP-01) | low | accept | See AR-04-03. `.planning/codebase/CONCERNS.md:43-44` | closed |
| T-04-SC | Tampering | npm installs | high | accept | See AR-04-04. Nine rows, one for each plan. `git diff 17179d0..HEAD` changes no package, lock, script, workflow, or lint file | closed |

---

## Accepted Risks Log

The autonomous run accepted every row, on the plan's threat model and the named decision. The maintainer has not reviewed them yet.

| Risk ID | Threat Ref | Rationale | Documented for the user |
|---------|------------|-----------|-------------------------|
| AR-04-01 | T-04-10 | A file that the user wrote with a wide mode is read and not changed, as in Claude Code (D-PO4-01). The next save sets the mode 0600 | `docs/env-vars.md:360` |
| AR-04-02 | T-04-25 | The maintainer allowed typed secrets (OPTCMD-06), and Pi keeps a typed line in memory only (spike 029). The shell and the operating system keep the arguments of `pi -p`, and no extension can prevent it | `docs/env-vars.md:390-409` |
| AR-04-03 | T-04-30 | `write-file-atomic` opens a temporary name that can be computed, and the open follows a link (backlog entry ATOMICTMP-01). The file is only in the user scope, so whoever plants such a link can already load code into Pi there | Not documented. `docs/env-vars.md:393` says that a stopped write can leave a copy with mode 0600 |
| AR-04-04 | T-04-SC of all nine plans | The phase installs no package | Not needed |
| AR-04-05 | T-04-24, rest (IN-03) | An option that is no longer secret loses its value when Pi is killed between the two writes of a save. The same command, run again, saves it | Not documented |
| AR-04-06 | T-04-31, rest | A broken `state.json` or a malformed record of an untrusted project makes `configure` refuse in that folder. No value is lost or shown | Not documented |
| AR-04-07 | T-04-32 | Closed by D-PO-06 in phase 5: the source of the marketplace is part of the key now. Before: values and secrets belonged to `<plugin>@<marketplace>`. A trusted project whose marketplace has the same name but another source gets them. The shape of Claude Code's store holds no source | `docs/env-vars.md:364` |
| AR-04-08 | T-04-33 | A program that runs as the user can read the file | `docs/env-vars.md:362` |
| AR-04-09 | T-04-31 | User decision D-PO-07 (2026-12-27): the plugin's label decides the file, also in an untrusted project. A token typed for an option that such a project calls not sensitive stands in `claude-plugins.json` | `docs/env-vars.md` |
| AR-04-10 | none | User decision D-PO-05 (2026-12-27): no uninstall deletes a secret, so it stays on disk until the user removes it by hand (backlog SECRETSCMD-01) | `docs/env-vars.md` |

*Accepted risks do not resurface in future audit runs.*

---

## Unregistered Threats

All nine summaries say "None" under `## Threat Flags`. The auditor met these.

| Threat ID | Category | Finding | Severity | Status |
|-------------|----------|---------|----------|--------|
| T-04-31 | Information disclosure | An untrusted project that alone records a plugin and calls its option not sensitive made `configure` and `install --config` write a typed secret into `claude-plugins.json`. Now such a record never decides that an option is not secret: `orchestrators/plugin/option-save.ts:237-245`, `:509`; `test/orchestrators/plugin/option-save.test.ts:1253-1295`; `features/plugin/secrets.feature:456`, `:500` | low | fixed in `05ccd31`, then accepted by D-PO-07 (AR-04-09); rest AR-04-06 |
| T-04-32 | Information disclosure | Secrets are found by the name of the plugin and the marketplace only | info | closed, AR-04-07 |
| T-04-33 | Information disclosure | The file mode does not stop a program of the same user | info | closed, AR-04-08 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-27 | 39 rows declared, 3 unregistered | 37 rows | 1 blocking (T-04-21); below threshold: T-04-14, T-04-31 | gsd-security-auditor at `6b6c1b6` (ASVS L1, block_on high) |
| 2026-12-27 | 39 rows declared, 3 unregistered | 42 | 0 | gsd-security-auditor at `d5b60f0`, with AR-04-05 to AR-04-08 |

The audit read the code, the tests, and the scenarios. It ran 11 unit test files, 20 scenarios of the adapter profile, and probes with throwaway homes and dummy values. It ran nothing on Windows.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter
- [ ] The maintainer reviewed the accepted risks

**Approval:** verified 2026-12-27 by the autonomous run
