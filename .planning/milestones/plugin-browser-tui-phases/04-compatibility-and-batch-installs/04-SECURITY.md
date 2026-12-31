---
phase: "04"
slug: compatibility-and-batch-installs
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 4 — Security

`threats_open` counts what blocks: open threats of high severity. No threat is open.

## Trust Boundaries

| Boundary | What can go wrong |
| --- | --- |
| Test tool to reviewer | A rule that hides too much makes a real difference invisible |
| Plugin repository to browser | A manifest that changed after the offer decides what the browser says |
| Plugin files to form | Names of hooks, servers and options are text of a stranger |
| Form to command | The choices of the user become flags of a command that changes files |
| Git host to browser | The content that decides the consent comes from a server that can change it at any time |
| User to network | Opening a page must not contact a host. Only `Install` and `Fetch` may |
| Catalog text to list | A name can look like a box, a scope or a count |
| One key to many installs | A single press changes several plugins of a scope |
| Changed lists to an open form | Another process can remove or replace what the user checked |
| Catalog text to the list of a batch | Names and descriptions of strangers stand beside each other |
| One consent to several plugins | One box on the form can cover content that nobody has seen |
| Command output to message | Reasons and causes come from plugin files, git and the disk |
| Stop key to a running install | A stop at the wrong place leaves a lock, a half file or a missing rollback |
| Stored message to a new command | Retry runs later, without a form, on data that can be old |
| Evidence to repository | Reports and ledger rows come from terminals that showed sources, paths and failures |
| Document to user | Users follow a sentence about consent or Cancel when it matters |

## Threat Register

The eight plans share the dependency check. The table counts it once. [04-CASES.md](04-CASES.md) lists the cases and the final evidence. Case names such as U26-held stand in the features of `features/plugin/tui/`. Browser files such as `batch.ts` are in `extensions/pi-claude-marketplace/edge/browser/`, `browse.ts` is in `edge/handlers/plugin/`, and `info.ts` is in `orchestrators/plugin/`. Line numbers are those of `f00237abb`, which the last audit read. The one code commit after it, `ce95269a8`, moves later lines of `plugin-browser.ts` down by three.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-04-01 | Repudiation | `scripts/tui-unshipped.mjs` | medium | mitigate | Two-way self-test of entries and rules, mutation runs without the list, an empty list outside the milestone. Evidence: `scripts/tui-compare.mjs:2754`, `:2765`; `scripts/tui-unshipped.mjs:55-58`. | closed |
| T-04-02 | Spoofing | `installOutcome` | medium | mitigate | Classification by status and reasons of the row only. Causes are text of a repository and never decide. They pass `shownText` before they are drawn. Evidence: `install-outcome.ts:24-49`; `plugin-browser.ts:2366-2373`. | closed |
| T-04-03 | Elevation of Privilege | Consent for Partial | high | mitigate | The box is off for each new form. `confirmed` compares the whole offer before the command. New omissions without Partial are refused by the command, and with Partial the result names them. Evidence: New forms start with Partial off: `plugin-browser.ts:1267`, `:1529`. No command without consent: `:2016-2031`. Comparison before the command: `browse.ts:812`, now with the dependencies of a plugin that installs in part. | closed |
| T-04-04 | Spoofing | Compatibility rows | medium | mitigate | `clean` removes control characters and direction marks from each name. A unit test puts an escape sequence into a hook, a server and an option. Evidence: `info-rows.ts:200-231`, all text through `clean`, also the dependencies (`:215`). | closed |
| T-04-05 | Tampering | Flags in `runSelection` | medium | mitigate | One function writes the flags and the handler accepts only its result, so no name can add a flag. Evidence: `browse.ts:264-273`. | closed |
| T-04-06 | Tampering | Copied choices | medium | mitigate | Tests for each place that copies a form or a selection. A lost `partial` would refuse, a lost `mapModel` would install another model. Evidence: `plugin-browser.ts:520-529`, `:1877-1895`; `open-pages.ts:80-84`. | closed |
| T-04-07 | Elevation of Privilege | Partial checked before a download | high | mitigate | `afterDownload` never installs omissions that were not on screen, and drops `--partial` when nothing needed it. J6 proves it on disk. Evidence: `plugin-browser.ts:2070`, `:2111-2119`; `install-form.ts:85-91`. | closed |
| T-04-08 | Tampering | Content between download and install | medium | mitigate | `confirmed` is the offer that was just read. The typed command refuses new omissions without `--partial` (J7) and names them with it (J8). Evidence: `plugin-browser.ts:2121`. | closed |
| T-04-09 | Information Disclosure | Network on opening | medium | mitigate | The page and the form call only `info` without `--fetch`. J1 checks the request log of the host (NFR-5). Evidence: `browse.ts:791-796`, Info without `--fetch`. | closed |
| T-04-10 | Tampering | A canceled download that still installs | high | mitigate | The signal and `closed` are read after each step, with a unit test for each moment. Evidence: `plugin-browser.ts:2081`, `:2088-2090`, `:2102-2104`. | closed |
| T-04-11 | Denial of Service | Cancel inside an install | high | mitigate | The install never gets a control, so a stop cannot interrupt a lock, a ledger or a rollback. Evidence: `plugin-browser.ts:2087`; `browse.ts:205-213`. | closed |
| T-04-12 | Information Disclosure | Causes of a failed download | medium | mitigate | The causes pass the redaction of Phase 3 (`shownText`). The scenario "A failed fetch shows no credential of its source" gets a second part that uses `Install`. Evidence: `plugin-browser.ts:2366-2373`; `retry.feature:457`. | closed |
| T-04-13 | Spoofing | Names that imitate a box | low | mitigate | The box is drawn before the status mark and is the only click target there. `clean` removes control characters. Evidence: `plugin-browser.ts:3474-3480`; `plugin-browser.test.ts:11137`. | closed |
| T-04-14 | Elevation of Privilege | Hidden checked plugins | high | mitigate | The footer and the form count them, and nothing installs before the press of the last row. Evidence: `footer-hints.ts:17-22`; `plugin-browser.ts:1560`, `:3012`, `:3660`. | closed |
| T-04-15 | Tampering | Several installs at once | high | mitigate | One await for each member, so two typed commands never compete for one state lock. Evidence: `batch.ts:380-418`; `plugin-browser.ts:2142`. | closed |
| T-04-16 | Tampering | A marketplace whose source changed | high | mitigate | Each member compares the source of its marketplace directly before its command, against the entry of the press. Evidence: `browse.ts:683-698`, called at `:801`. | closed |
| T-04-17 | Tampering | A key that names another plugin after a marketplace was replaced | medium | mitigate | A key without a row installs nothing. Every refresh renews the set, and T-04-16 covers the time between. Evidence: `selection.ts:36-51`, `:89-106`. | closed |
| T-04-18 | Tampering | A form that installs plugins which the lists no longer have | medium | mitigate | Members are computed from the present lists at each frame and at the press. Q6, Q7 and U6 prove it. Evidence: `plugin-browser.ts:1470-1472`, `:1569`. | closed |
| T-04-19 | Spoofing | Text in `Selected plugins` | medium | mitigate | The name comes with its marketplace, both through `clean`, and the description through `safeProse` at a deeper indent. A unit test uses a description that looks like a row. Evidence: `install-form.ts:35-51`; `plugin-browser.test.ts:12386`. | closed |
| T-04-20 | Elevation of Privilege | Partial for a plugin whose content was unknown | high | mitigate | The flag is decided for each member from its status at the press. U11 proves it on disk and in the shown commands. Evidence: `batch.ts:144-145`. A remote plugin itself never gets the flag. | closed |
| T-04-21 | Repudiation | Parts that a dependency loses | medium | mitigate | The result names the dependency with its omissions. The form cannot know them, which the SUMMARY and `04-CASES.md` say. Evidence: `browse.ts:331-343`; U14 (`install-results.feature:1217`); U25-late (`install-many.feature:1112`); text in `04-CASES.md:186`. | closed |
| T-04-22 | Information Disclosure | Causes of several failures in one message | medium | mitigate | Each line passes the redaction of a single result before it is stored, with a unit test. Evidence: `batch.ts:279-301`; `plugin-browser.ts:2366-2373`; `plugin-browser.test.ts:11740`. | closed |
| T-04-23 | Tampering | A record of another kind passes the check | medium | mitigate | Only `provenance: "dependency"` in the target scope passes, and the typed command decides again under its lock. Evidence: `browse.ts:674-681`; `browse.test.ts:2928`, `:3174`. | closed |
| T-04-24 | Denial of Service | A stop inside an install | high | mitigate | The signal of a batch is read between two members and given to nobody. A unit test checks the arguments of `perform`, and U16 checks the files of the running member. Evidence: `batch.ts:398`; `plugin-browser.ts:1604-1618`; `plugin-browser.test.ts:9817`, `:9844`, `:11981`. | closed |
| T-04-25 | Tampering | Retry on a marketplace with another source | high | mitigate | Each member keeps scope and source of its marketplace. A different one fails before the command. Evidence: `batch.ts:214`, `:393-396`; `batch.test.ts:397`, `:704`. An enabled dependency becomes explicit also when its marketplace has another source (`batch.ts:216`), because only its record and declaration change. `04-CASES.md:239` says so. | closed |
| T-04-26 | Elevation of Privilege | Retry that widens a consent | high | mitigate | The flag for Partial belongs to a member with its version and status. Any change drops it. Evidence: `batch.ts:195-218`, `:238-253`, `:333-339`, `:384-389`; `plugin-browser.ts:1644-1654`, `:1822-1836`, `:1866-1899`; `retry.ts:108-121`; `info.ts:3161-3166`. Tests: `batch.test.ts:512-632`, `:985`; `plugin-browser.test.ts:10174`, `:10201`, `:10309`, `:10336`, `:10391`, `:10415`, `:10437`; `browse.test.ts:3070`; V13-version, V14-open, V15-others, V17-needs, V18-newer (`retry.feature:1159`, `:1279`, `:1337`, `:1193`, `:1233`); U26-held, U26-part (`install-many.feature:1151`, `:1190`). | closed |
| T-04-27 | Repudiation | A result that nobody sees | medium | mitigate | The batch reports to the session, not to the page. A closed browser and a second one find the same message (U17). Evidence: `plugin-browser.ts:2252-2260`; `plugin-browser.test.ts:11981`. | closed |
| T-04-28 | Information Disclosure | Credentials or home paths in the evidence | medium | mitigate | Every run uses a temporary home and invented credentials. The search of task 3 runs before the folders are named. Only the ledger is committed. Evidence: The search of the reports of `ce78b1570` found masked or invented tokens, one invented URL with a password, and only paths of this checkout, which the user accepts in local reports. | closed |
| T-04-29 | Repudiation | Evidence from different trees | medium | mitigate | One frozen revision, its ID in the record, and a second start after every fix. Evidence: One frozen revision, `ce78b1570`, after all fixes. [04-CASES.md](04-CASES.md) has the counts. | closed |
| T-04-30 | Spoofing | A document that promises more than the program does | medium | mitigate | Each sentence of the README is tried in a session. The texts name what Ctrl+X and closing do not stop. Evidence: `README.md:468`, `README.es.md:468`, `docs/output-catalog.md:3574`. Low, as before: for a disabled dependency, Retry can copy current files while the record keeps the old version. A first `info --fetch` reads the dependencies before the download (`info.ts:1654-1666`; IN-08 of `04-REVIEW-5.md`), and since `ce95269a8` the catalog says so. The browser is not affected, because it reads Info again after a download. | closed |
| T-04-31 | Tampering | Retry that changes the scope by itself (found by the second code review, CR-04) | medium | mitigate | Retry looks for a dependency only in the scope of the first attempt. Evidence: `batch.ts:174-185`; `plugin-browser.ts:1393-1404`; V9-user, V9-project (`retry.feature:960`), V12-off (`:1015`). | closed |
| T-04-SC | Tampering | Package installs | high | mitigate | No install is planned. Any other needs a legitimacy audit, and a blocking human review for [ASSUMED] or [SUS]. Exclude [SLOP]. Evidence: `package.json`, `package-lock.json`, `.npmrc` and `.github` did not change since `306ba4b0a`. | closed |

## Accepted Risks Log

No threat has the disposition `accept`. The user accepted these limits on 2026-12-26. [04-UAT.md](04-UAT.md) records it. The short form shown to the user did not name two of them: N6 and the plugin folder that cannot be read. The orchestrator asked for both in a second question, and the user accepted them on 2026-12-26 too.

| Limit | Rationale |
| --- | --- |
| Partial also covers the plugins that a plugin needs (T-04-21). An install can bring in or update such a plugin without parts that no form named. This holds for a plugin that is not checked or is already installed, for a checked remote one that comes in before its own turn, and for one whose own install failed before anybody could read it. Retry has the same limit | An offer names only the parts of its own plugin. The result names each loss |
| An enabled dependency becomes explicit also when its marketplace has another source (T-04-25) | Only its record and its declaration change. No file is copied |
| Nothing compares the offer of a plugin of a batch again after the press, and Retry compares once, before its first command (N3) | The result names what was left out |
| Another Pi can remove a dependency between the last check and the lock (N6) | Other commands have the same short gap |
| Retry can count a plugin as unchanged when Info twice could not read one of its folders | Found by reading and not run. The install should fail on the same folder |
| For a disabled dependency, Retry can copy current files while the record keeps the old version (T-04-30) | The typed command does the same |
| A marketplace folder that never answers blocks every operation after Cancel (IN-07) | It needs a hung file system |
| The first `info --fetch` of a git plugin shows only the dependencies of the marketplace entry (IN-08) | Older than this phase and documented. The browser reads Info again after a download |
| Local, uncommitted reports hold paths of this checkout | The user accepted this for Phase 3 on 2026-12-25, and the rule stays |

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-26 | 31 | 29 | 2, one of them blocking (T-04-26) | Security auditor, on `3cd89cc57` |
| 2026-12-26 | 32 | 30 | 2, one of them blocking (T-04-26). T-04-31 is new | Security auditor, on `9984082c5` |
| 2026-12-26 | 32 | 30 | 2, one of them blocking (T-04-26, gaps A, B and C) | Security auditor, on `5d89d1292` |
| 2026-12-26 | 32 | 30 | 2, below the blocking level (T-04-28 and T-04-29, both waiting for the evidence) | Security auditor, on `f00237abb`. It ran scratch scripts and single test files, no suite |
| 2026-12-26 | 32 | 32 | 0 | Orchestrator, on `ce78b1570`. The one code change after the last audit, `ce95269a8`, closes the low point that it named. The full evidence ran, and its reports were searched. The user accepted the limits above. No new security audit |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks are in the log
- [x] `threats_open: 0` confirmed for the blocking level

**Approval:** verified 2026-12-26
