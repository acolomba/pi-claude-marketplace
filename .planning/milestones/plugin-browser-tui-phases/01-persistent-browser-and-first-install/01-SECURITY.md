---
phase: "01"
slug: persistent-browser-and-first-install
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-21"
---

# Phase 1 — Security

## Trust Boundaries

| Boundary | Data crossing the boundary |
| --- | --- |
| Marketplace to terminal | Untrusted names, descriptions, failures and component labels |
| Terminal to command handler | Action, scope, layer, selected reference and confirmation |
| Command to browser | Operation result, diagnostics, refresh and completion after dismissal |
| Reference to production tests | Pinned files, local fixture data, terminal inputs and private recordings |

## Threat Register

The 17 plans share the dependency check. The table counts it once. The [case ledger](01-CASES.md) and [validation results](01-VALIDATION.md) identify the corresponding automated checks on the merged tree at `3e580eccc`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-01 | Tampering | makeBrowseHandler | high | mitigate | PluginBrowser.submit sets writing before dispatch. runSelection uses the same parser and state generation gate as the typed command. The duplicate input case verifies a single write. | closed |
| T-01-02 | Information disclosure | emitPresentation | high | mitigate | captureTuiPresentations in shared/notification-dispatch.ts confines capture to the derived command run, converts TUI errors to a summary and closes the capture in finally. Notification tests cover concurrent commands. | closed |
| T-01-03 | Denial of service | custom component lifetime | medium | mitigate | PluginBrowser.dispose advances the epoch and closes input. The handler calls settle in finally and waits for pending work. Terminal scenarios cover close and reuse. | closed |
| T-01-04 | Tampering | tui-reference.mjs | high | mitigate | withReference verifies the pinned commit. verifyTree compares real paths and bytes with each Git blob in a private extraction. The changed reference control fails. | closed |
| T-01-05 | Elevation of privilege | piArguments | high | mitigate | piArguments in features/lib/pi-rpc.ts limits reference mode to the test wrapper alone in a TUI. Production replay passed from a clean copy without planning files. | closed |
| T-01-06 | Information disclosure | tui-compare.mjs | medium | mitigate | The paired runner uses disposable homes. scripts/tui-compare.mjs saves frames as JSON with mode 0600. The frame audit checked separate homes. | closed |
| T-01-07 | Spoofing | PluginBrowser.render | high | mitigate | safeProse now quotes leading and wrapped marker prefixes containing combining and default-ignorable characters. C9 checks their terminal columns and C10 retains the component summary. | closed |
| T-01-08 | Tampering | makeBrowseHandler catalog join | high | mitigate | The scoped lookup in plugin-browser.ts selects marketplace and scope before matching raw names. Refresh uses the original scope. The catalog and second-install cases distinguish duplicate names. | closed |
| T-01-09 | Denial of service | PluginBrowser.handleInput | medium | mitigate | handleInput ignores releases and closed sessions. terminal.feature and navigation.feature exercise small sizes, resize recovery, unavailable controls and editor return. | closed |
| T-01-10 | Elevation of privilege | makeBrowseHandler | high | mitigate | The browser handler reads the offer again, checks the target and requires the confirmed info to match. It delegates with the original Pi context. The install cases exercise blocked and changed targets. | closed |
| T-01-11 | Tampering | install callback | high | mitigate | runSelection round-trips the raw reference, scope and optional Local argument through the parser and checks the generation. browser-install.ts compares the opposite scope and unchanged layer byte for byte. | closed |
| T-01-12 | Repudiation | PluginBrowser result | medium | mitigate | Ordered scoped outcomes retain the target diagnostic. R9, R11–R14 and M6 check current facts, including Down during refresh and input before the first repaint. | closed |
| T-01-13 | Denial of service | dispose and settlement | high | mitigate | The custom overlay owns disposal. The closed flag and epoch guard late callbacks. settle awaits the pending operation. Browser tests and terminal cases exercise interruption and repeated entry. | closed |
| T-01-14 | Information disclosure | browser-install.ts | high | mitigate | counterpart in features/lib/browser-install.ts creates a separate temporary root and checks source paths before copying. features/lib/pi-rpc.ts checks real paths for the harness. Activation uses local fixtures. | closed |
| T-01-15 | Tampering | tui-compare.mjs | high | mitigate | checkMatrix and checkTransition require complete paired runs. Negative controls reject a missing transition, changed focus, altered control and altered reference. Temporary removal keys require an exact scoped form and expire in phase 5. | closed |
| T-01-16 | Repudiation | tui-browser-cases.mjs | medium | mitigate | K9 observes start 1, start 2, settle 2, settle 1 before opening Info. Accepting a stale callback fails. Both R5 cases reject changed files even with the key present. checkSteps confirms all 123 fault locations and clean reruns. | closed |
| T-01-SC | Tampering | Dependency resolution | high | mitigate | No package or lockfile changes since the approved plans at 0d658d5f4. The runners use the existing locked dependencies. | closed |

## Risks from the [independent review](01-REVIEW-BASELINE.md) and follow-up plans

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-17 | Tampering | Uninstall confirmation | high | mitigate | navigate assigns Cancel on Left and Uninstall on Right. M3-left, M3-arrows, M3-tab and M3-reverse check focus and saved files after Cancel. | closed |
| T-01-18 | Tampering | Uninstall transaction | high | mitigate | decideRemoval compares all fields of the locked removal decision before either branch writes. M4 rejects both directions of drift. Removing the check reproduced both failures. | closed |
| T-01-19 | Information disclosure | Marketplace source | high | mitigate | marketplaceSource masks public fields separately from offer identity. C8 exercises both query punctuation cases through wrapped Info. A private token change invalidates the action. | closed |
| T-01-20 | Tampering | PluginBrowser.navigate | high | mitigate | M3-left and M3-arrows verify fixed arrow destinations in navigate. Left followed by Enter preserves saved data. Both Tab directions have independent controls. | closed |
| T-01-21 | Repudiation | runAudit | medium | mitigate | runAudit requires matching steps and fault markers. The focused and full runs reject a partial ledger, a wrong profile and an earlier failure. | closed |
| T-01-22 | Tampering | RemovalExpectation | high | mitigate | RemovalExpectation travels from the confirmation through browse into decideRemoval. Its comparison includes scope, target declaration, retention, data and pruning. Both M4 races leave saved files intact. | closed |
| T-01-23 | Elevation of privilege | makeUninstallHandler | high | mitigate | makeUninstallHandler receives the optional expectation as an internal argument. The parser gains no flag. Typed and reconciliation paths passed the merged suite. | closed |
| T-01-24 | Information disclosure | readScope | high | mitigate | readScope exposes the public label only. Formatter and terminal cases cover the apostrophe, second question mark, repeated fields, credentials and invalid addresses. | closed |
| T-01-25 | Spoofing | details and document | high | mitigate | C9 tests U+034F at initial and wrapped positions in the action and feedback columns. The observer checks final cells instead of relying on a raw prefix. | closed |
| T-01-26 | Tampering | toggleLocal | high | mitigate | pluginLayer checks the own Local enabled property. Six M5 cases cover Space and the form with true, false and omission. Only the controlling file changes. | closed |
| T-01-27 | Repudiation | declarationNotice | medium | mitigate | declarationNotice checks the operation and matching retention reason. Both M6 cases retain installation bytes and identify the remaining layer. A genuine skip stays distinct. | closed |
| T-01-28 | Repudiation | resultFor | medium | mitigate | actionNotes keeps ordered member and target reasons. R11 checks the staged agent and surviving dependent. R12 checks disabled installation. R13 checks all warnings. | closed |
| T-01-29 | Information disclosure | targetNotes | high | mitigate | targetNotes includes only the redacted public remedy for unsatisfied dependents. The nested error test in browse.test.ts verifies that the private cause stays out of the document. | closed |
| T-01-30 | Tampering | Result navigation | high | mitigate | The result document accepts paging and Escape. R13 checks the final warning and restored selection. R12 verifies one write and unchanged disabled files after another Enter. | closed |
| T-01-31 | Repudiation | Blocked inspection | medium | mitigate | The blocked document uses the new inspection. R9 checks current status, reason, ignored Enter, both Back destinations and unchanged scopes. | closed |
| T-01-32 | Repudiation | K9 barrier | medium | mitigate | K9 waits for the older promise to settle last. Disabling the epoch guard made Info display app instead of lib and failed the new assertion. Restoring it passed. | closed |
| T-01-33 | Information disclosure | Test-only observer | high | mitigate | picker-inspection.ts runs in the disposable child and writes only start or settle with an ordinal. The trace uses an atomic rename inside the picker directory. | closed |
| T-01-34 | Tampering | PluginBrowser.reconcile | high | mitigate | restoreList locates the refreshed market and plugin by identity and scope. K10 and owner tests check surviving ancestors, refusal, moved rows and the untouched User record. | closed |
| T-01-35 | Repudiation | Scoped comparison | medium | mitigate | K10 checks each parent separately. All three lost-focus controls failed at the catalog. The paired restored path uses a seeded competitor. Real Pi performs the race. | closed |
| T-01-36 | Tampering | R5 target assertion | high | mitigate | R5 builds expected JSON before releasing the read and compares both file maps. Lost source, changed enabled, extra file, missing sibling and changed skill bytes each fail. | closed |
| T-01-37 | Repudiation | Full evidence replay | medium | mitigate | The independent inventory confirmed all 1,531 runs and 14,174 transitions at e70f04e65. The four production streams passed their digest checks and all 109 proofs matched the committed ledger. | closed |
| T-01-38 | Tampering | Uninstall focus | high | mitigate | With FORCE_COLOR=0, the marker identifies the selected button in the live terminal. Enter on Cancel preserves both scopes. Uninstall removes only the Project record. | closed |
| T-01-39 | Information disclosure | readScope source formatting | high | mitigate | marketplaceSource masks authority credentials and complete query values before display. Both C8 punctuation cases check short and wrapped sources and the private label stays out of the PTY. | closed |
| T-01-40 | Tampering | checkTarget | high | mitigate | C8-stale changes only the private token after preview. The browser refuses the stale target without a write. A control comparing only the display text failed. | closed |
| T-01-41 | Spoofing | safeProse and proseRows | high | mitigate | safeProse checks combining marks and default-ignorable prefixes on wrapped lines. C9-join cases check four apparent control variants in terminal cells. | closed |
| T-01-42 | Repudiation | handleInput and feedback | medium | mitigate | handleInput protects a pending read and any unseen notice. R14 covers the final companion warning in both layouts. Owner tests cover the interval before repaint. | closed |
| T-01-43 | Tampering | Scoped refresh and dispatch | high | mitigate | R14 checks one Project lock, no Local override, scoped parent selection and saved files. The extra lock and wrong scope controls fail. K9 checks stale reads. | closed |
| T-01-44 | Denial of service | Offline inspection barrier | medium | mitigate | confirmAndRefresh uses a disposable manifest and bounded waits. The release path closes the writer and restores the original file. Driver tests cover early exits. | closed |
| T-01-45 | Spoofing | Removal choice indication | high | mitigate | Only a label unchanged by inverse styling gets the selected marker. Live M3-plain cases verify both arrows and adjacent terminal cells. | closed |
| T-01-46 | Tampering | Confirmed Project action | high | mitigate | M3-plain compares both saved maps on Cancel and verifies the Project deletion and User sibling on confirmation. Both deliberate file faults failed. | closed |
| T-01-47 | Repudiation | Unstyled confirmation evidence | medium | mitigate | The plain pair saves the pin with no marker and checks the destination after Enter. Pi also shows the correct label before Enter. The marker allowance applies to 80 frames. | closed |
| T-01-48 | Tampering | Replay selector | high | mitigate | replaySelector resolves registered folder names in memory. Exact restored names select a single run. Unknown inputs fail and the Set removes overlap with parents. | closed |
| T-01-49 | Repudiation | Frozen PTY and profile proof | medium | mitigate | The full matrix and four digest-checked streams share the frozen inputs. The audit rejects stale fingerprints, missing examples and incorrect fault targets. All 127 proofs matched. | closed |
| T-01-50 | Spoofing | Paired terminal judgments | high | mitigate | The comparator checks raw controls and input order before adjustments. The unstyled case changes exactly one space. Deliberate focus, control and missing-frame faults failed. | closed |
| T-01-51 | Information disclosure | Rejected sources during state loading | high | mitigate | State validation omits rejected URLs. Browse names the scope without forwarding the error chain. Both startup examples check terminal output and unchanged files. The list tool tests cover the shared reader. | closed |

## Accepted Risks Log

No accepted risks.

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-21 | 17 | 17 | 0 | GSD phase review |
| 2026-12-21 | 20 | 14 | 6 | Independent code review |

## Sign-Off

The [second review](01-REVIEW-FOLLOWUP.md) reopened six entries covering four defects. The [new cases](01-17-SUMMARY.md#reproduction-and-finding-map) exercise each mitigation. The [follow-up checks](01-REVIEW-FIX.md#combined-verification-on-2026-12-22) cover the rejected source path in T-01-51. K10-reopen verifies scoped order across refresh for T-01-43. The source kind audit and removal button checks strengthen T-01-49 and T-01-50. The fixes add no dependencies or network access. All 52 registered threats have a verified control. No risk was accepted or transferred.

## Security Audit 2026-12-22

| Metric | Count |
|---|---|
| Threats found | 38 |
| Closed | 38 |
| Open | 0 |

## Security Audit 2026-12-22

| Metric | Count |
|---|---|
| Threats found | 39 |
| Closed | 33 |
| Open | 6 |

## Security Audit 2026-12-22

| Metric | Count |
|---|---|
| Threats found | 51 |
| Closed | 51 |
| Open | 0 |

## Security Audit 2026-12-22

| Metric | Count |
|---|---|
| Threats found | 52 |
| Closed | 52 |
| Open | 0 |

## Alphabetical order and scope isolation

The browser sorts copies of plugin lists. Scoped identity still determines the action target. K10-fresh checks that viewing the list leaves both scopes unchanged. K10-reopen checks the actual installation against the typed command. The merge preserves the router's restricted read view for Info and separates it from the browser's offer and removal preview arguments. The focused handler, registration, scope gate and dispatch tests passed. No new write path or network call was introduced.
