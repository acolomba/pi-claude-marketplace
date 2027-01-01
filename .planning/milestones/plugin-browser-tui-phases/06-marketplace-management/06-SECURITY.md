---
phase: "06"
slug: marketplace-management
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-28"
---

# Marketplace management security audit

The high threshold counts 28 high threats. All have verified mitigations. The maintainer accepted the AU5 evidence limit for T-06-23.

## Trust boundaries

The browser passes typed or pasted sources to command handlers. Catalogs, network errors and configuration files supply untrusted text. The scope lock separates preview and consent from writes to configuration, recorded state and plugin data. Terminal recordings and the evidence ledger cross the test boundary.

## Threat register

The twenty plans repeat T-06-SC. The table counts it once. Test identifiers refer to the cases in 06-CASES.md.

| ID | Category | Component | Severity | Disposition | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-06-01 | Elevation of privilege | `runMarketCommand` | high | mitigate | Both gates apply in browse-market.ts. Its handler tests exercise both refusals. | closed |
| T-06-02 | Tampering | Bootstrap run twice | medium | mitigate | The session admits one operation. Add checks again under lock. BS3 and BS4-action. | closed |
| T-06-03 | Information disclosure | `bootstrapEnd` | high | mitigate | shownText filters causes in market-outcome.ts. Its Bootstrap tests inject credentials and controls. | closed |
| T-06-04 | Information disclosure | Opening a page | medium | mitigate | bootstrap.feature checks zero requests until the button runs. | closed |
| T-06-05 | Spoofing | Rows of the new catalog | medium | mitigate | browser-text.ts cleans new rows. plugin-browser.test.ts covers a new catalog. | closed |
| T-06-06 | Elevation of privilege | Paste into Source | high | mitigate | text-editor.ts rejects pasted controls. AD4-paste checks the files. | closed |
| T-06-07 | Tampering | A source read as an option or as two words | high | mitigate | The Add handler passes the source separately. Its tests cover blanks, quotes and dashes. | closed |
| T-06-08 | Information disclosure | Work row, shown command, message | high | mitigate | shown-command.ts masks the address. AD11 and AD11-slash. See CR-08 and CR-15. | closed |
| T-06-09 | Spoofing | Control characters in a source or a name | medium | mitigate | browser-text.ts strips controls and text-editor.ts rejects them. Both have unit checks. | closed |
| T-06-10 | Repudiation | A second Enter | low | mitigate | plugin-browser.test.ts checks two Enter keys during the same operation. | closed |
| T-06-11 | Information disclosure | Result, message, Info, log | high | mitigate | marketplace-source.ts masks the record. no-credential-leak.test.ts and AD11 cover output. Hosted HTTP failures have a loopback test under CR-14. | closed |
| T-06-12 | Information disclosure | The recorded source in a refusal | high | mitigate | market-outcome.ts masks the scoped source. AD9. | closed |
| T-06-13 | Tampering | `--local` typed as a source | high | mitigate | AD12-dash checks Base and Local after the Add handler separates the source. | closed |
| T-06-14 | Repudiation | Plugins installed by an add | medium | mitigate | market-outcome.ts keeps dependency results and browse.ts keeps reload. AD12-needed and AD12-closed. | closed |
| T-06-15 | Tampering | Bootstrap or Add after the records changed | medium | mitigate | retry.ts checks the record, source, layer and download. BS4-action and BS4-retry check requests. | closed |
| T-06-16 | Spoofing | A marketplace name from a catalog that was just read | medium | mitigate | add.ts validates names, browse-market.ts quotes arguments and market-outcome.ts cleans rows. See CR-20. | closed |
| T-06-17 | Repudiation | An update that takes parts of a plugin away | high | mitigate | install-outcome.ts and bulk-outcome.ts classify omissions. MU5-moved and the in-memory omission probe. | closed |
| T-06-18 | Spoofing | A marketplace that was not reached | high | mitigate | market-outcome.ts distinguishes retained, missing and unstarted records. MU4-kept, MU7 and MU5-refused. | closed |
| T-06-19 | Tampering | Retry on changed records | medium | mitigate | retry.ts checks identity and update.ts repeats the check under lock. MU5-replaced and update.test.ts. | closed |
| T-06-20 | Denial of service | A host that does not answer | medium | mitigate | git-process.ts enforces a deadline and browse-market.ts continues serially. MU4 and MU4-closed. | closed |
| T-06-21 | Information disclosure | Causes of several hosts in one message | medium | mitigate | market-outcome.ts filters causes before grouping. A two-host probe checked the result. See CR-14. | closed |
| T-06-22 | Spoofing | A page that says off while on applies | high | mitigate | market-autoupdate.ts shares the effective value and origin with the page. AU3-now and AU3-already. | closed |
| T-06-23 | Tampering | A bulk flip that changes more than it counts | medium | mitigate | AU4-base discloses additional Base writes. AU5 compares User Base bytes and checks parsed declarations in three changed files. The maintainer accepted the existing evidence on 2026-12-29. | accepted |
| T-06-24 | Repudiation | A flip that stopped halfway | medium | mitigate | autoupdate.ts reports completed writes per layer. AU6 and AU6-partial. | closed |
| T-06-25 | Information disclosure | The reason of a broken catalog | medium | mitigate | marketplace-counts.ts uses the closed set in probe-classifiers.ts. MV3. | closed |
| T-06-26 | Tampering | More goes than the question named | high | mitigate | removal-plan.ts checks source, layers and keys under lock. remove.ts rechecks the files and deletes data before unlocking. RM6, RM6-config and CR-18 to CR-19. | closed |
| T-06-27 | Tampering | One configuration becomes everything | high | mitigate | removal-plan.test.ts checks refusal if one layer becomes full removal. | closed |
| T-06-28 | Repudiation | Saved data that is deleted | high | mitigate | market-removal-text.ts warns about prior retained data. RM1, RM1-data and RM2. | closed |
| T-06-29 | Spoofing | A failed read as "nothing needs it" | high | mitigate | Required read failures block the action. RM7-refused leaves Cancel. | closed |
| T-06-30 | Denial of service | Plugins of other marketplaces | medium | mitigate | browse-market.ts rereads dependents and market-outcome.ts names them. RM5-warns and RM5-refused. | closed |
| T-06-31 | Spoofing | A name that draws over the question | medium | mitigate | market-removal-text.test.ts checks names with newlines and escape codes. | closed |
| T-06-32 | Tampering | Retry of a removal | high | mitigate | retry.ts drops consent. RM10 checks Cancel and plugin-browser.test.ts checks rapid input. | closed |
| T-06-33 | Repudiation | A removal that stopped halfway | high | mitigate | remove.ts records reload and market-outcome.ts names failures. RM10-part. | closed |
| T-06-34 | Spoofing | A catalog that cannot be read | high | mitigate | remove.test.ts compares preview with execution. RM7-refused and RM7-goes cover both kinds of read. | closed |
| T-06-35 | Tampering | A check, a page or a message of a name that was added again from another source | medium | mitigate | open-pages.ts and retry.ts recheck sources. RM8 and RM8-twin. | closed |
| T-06-36 | Denial of service | A record that stays and that nothing explains | medium | mitigate | RT1 and RT2 verify the page names current holders after the notice clears, refreshes them and distinguishes an unreadable owner. | closed |
| T-06-37 | Spoofing | A document that promises more than the program does | medium | mitigate | Both READMEs describe saved data and lack of undo. RM1-data, RM2, RM4, RM5-warns and MJ1. | closed |
| T-06-38 | Information disclosure | Sources with a credential, or home paths, in the evidence | medium | mitigate | isolated-pi-home.mjs and pi-process.ts isolate homes. AD11 uses invented credentials. The ledger stores assertions and locations. | closed |
| T-06-39 | Repudiation | A longer route whose fault no longer hits | medium | mitigate | tui-case-proof.mjs injects faults and tui-case-audit.mjs checks the failure point and clean run. The extended routes include both MJ1 profiles. | closed |
| T-06-40 | Tampering | Bootstrap confirmation and Retry | high | mitigate | browse-market.ts sets onlyIfAbsent. add.ts checks both stores under the User lock before writes. BS4-local, BS4-project and BS4-retry-project check bytes and requests. browse-market.test.ts inserts a Project write after lock acquisition. | closed |
| T-06-41 | Spoofing | Add in Messages | medium | mitigate | shown-command.ts directs option-like sources to the form. AD12-message exercises both Messages views and the typed negative control. | closed |
| T-06-42 | Information disclosure | Add source | high | mitigate | Form guidance contains no raw input. shown-command.test.ts, AD11 and AD11-slash cover masking. Retry retains its own selection. | closed |
| T-06-43 | Tampering | Destructive Retry and prune | high | mitigate | Y36-confirm and B10-confirm reopen the destructive choice. P34-changed compares orphan identities again under lock. | closed |
| T-06-44 | Tampering | Agent mapping and source pin | high | mitigate | D-CPL-08 supersedes the planned mapping flag. H3-model checks the generated agent. Promotion tests verify the materialized version and source pin. | closed |
| T-06-45 | Information disclosure | Cleanup warnings | high | mitigate | D09-P, D09-U, D09-R, D09-B and D09-M verify qualified cleanup warnings. | closed |
| T-06-46 | Tampering | Selection and shortcut routing | medium | mitigate | U5-empty and U5-uncheck verify what remains selected. E-ctrl-a checks the cursor instead of invoking an action. | closed |
| T-06-47 | Tampering | Consent for omitted components | high | mitigate | R34-offer rechecks component loss before the swap. MU6-auto-omissions checks the automatic outcome. | closed |
| T-06-48 | Tampering | Retried marketplace writes | high | mitigate | AU7 changes the completed scope again before Retry. AU8 checks the scope that has not started. | closed |
| T-06-49 | Tampering | Manual install and Apply | medium | mitigate | AW1, AW2 and AW3 compare the deciding layer and affected names before dispatch. Normal installer locking still applies afterward. | closed |
| T-06-50 | Tampering | Removal consent | high | mitigate | DC1 and RM5-warns require renewed consent under the existing scope lock. DC3 permits only reordered holders. | closed |
| T-06-51 | Spoofing | Retained marketplace page | medium | mitigate | RT1 and RT2 verify scope, named holders and unreadable facts on reentry and refresh. | closed |
| T-06-52 | Repudiation | Acceptance evidence | high | mitigate | The case audit accepts only the nominated step assertion followed by a clean rerun for every example and applicable implementation. | closed |
| T-06-SC | Tampering | Package installs | high | mitigate | The browser work adds no dependencies beyond the integration of main at 5b300912b. | closed |

## Accepted risks log

T-06-23. AU5 checks the bytes of untouched User Base and the declarations in the three changed files. The maintainer accepted this coverage on 2026-12-29. The choice does not authorize changes to unrelated settings.

## Security audit trail

On 2026-12-28 the GSD security auditor checked the plan register, code, tests and existing evidence at `196f618df` on Node 26.15.1. Of 40 distinct threats, 38 are closed and two are open. The eight summaries report no additional surface.

## Sign-off

The original ASVS level 1 check left T-06-23 and T-06-36 for review. RT1 and RT2 close T-06-36. The check of all four Autoupdate files remains open.

The follow-up audit at `5de9ca9d3` also checked CR-21. Skipped Bootstrap results explain the difference from typed Bootstrap. T-06-02 and T-06-15 now include the locked check. The Project read is a snapshot. A Project writer can still act after it. The two medium items above remain open.

## Security Audit 2026-12-28

| Metric | Count |
|---|---|
| Threats found | 43 |
| Closed | 41 |
| Open | 2 |

## Security Audit 2026-12-29

| Metric | Count |
|---|---|
| Threats found | 53 |
| Closed | 52 |
| Open | 1 |

## Final disposition

The maintainer accepted T-06-23 after the last audit. Of 53 findings, 52 have verified mitigations and one has an accepted evidence limit. None remain open.
