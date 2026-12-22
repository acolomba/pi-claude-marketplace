---
phase: "01"
slug: persistent-browser-and-first-install
status: blocked
threats_open: 5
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

The 13 plans share the dependency check. The table counts it once. The [case ledger](01-CASES.md) and [validation results](01-VALIDATION.md) identify the corresponding automated checks on the merged tree at `9cfc617d6`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-01 | Tampering | makeBrowseHandler | high | mitigate | PluginBrowser.submit sets writing before dispatch. runSelection uses the same parser and state generation gate as the typed command. The duplicate input case verifies a single write. | closed |
| T-01-02 | Information disclosure | emitPresentation | high | mitigate | captureTuiPresentations in shared/notification-dispatch.ts confines capture to the derived command run, converts TUI errors to a summary and closes the capture in finally. Notification tests cover concurrent commands. | closed |
| T-01-03 | Denial of service | custom component lifetime | medium | mitigate | PluginBrowser.dispose advances the epoch and closes input. The handler calls settle in finally and waits for pending work. Terminal scenarios cover close and reuse. | closed |
| T-01-04 | Tampering | tui-reference.mjs | high | mitigate | withReference verifies the pinned commit. verifyTree compares real paths and bytes with each Git blob in a private extraction. The changed reference control fails. | closed |
| T-01-05 | Elevation of privilege | piArguments | high | mitigate | piArguments in features/lib/pi-rpc.ts limits reference mode to the test wrapper alone in a TUI. Production replay passed from a clean copy without planning files. | closed |
| T-01-06 | Information disclosure | tui-compare.mjs | medium | mitigate | The paired runner uses disposable homes. scripts/tui-compare.mjs saves frames as JSON with mode 0600. The frame audit checked separate homes. | closed |
| T-01-07 | Spoofing | PluginBrowser.render | high | mitigate | safeProse quotes focus and feedback marks on each wrapped line. C9 covers leading, wrapped and feedback markers in monochrome. C10 preserves the component row. CR-15 reproduced a second apparent focus marker after U+034F. | open |
| T-01-08 | Tampering | makeBrowseHandler catalog join | high | mitigate | The scoped lookup in plugin-browser.ts selects marketplace and scope before matching raw names. Refresh uses the original scope. The catalog and second-install cases distinguish duplicate names. | closed |
| T-01-09 | Denial of service | PluginBrowser.handleInput | medium | mitigate | handleInput ignores releases and closed sessions. terminal.feature and navigation.feature exercise small sizes, resize recovery, unavailable controls and editor return. | closed |
| T-01-10 | Elevation of privilege | makeBrowseHandler | high | mitigate | The browser handler reads the offer again, checks the target and requires the confirmed info to match. It delegates with the original Pi context. The install cases exercise blocked and changed targets. | closed |
| T-01-11 | Tampering | install callback | high | mitigate | runSelection round-trips the raw reference, scope and optional Local argument through the parser and checks the generation. browser-install.ts compares the opposite scope and unchanged layer byte for byte. | closed |
| T-01-12 | Repudiation | PluginBrowser result | medium | mitigate | resultFor matches the target by scope, market and plugin. R9 and R11–R13 check current reasons, companion warnings, disabled installs and the last warning. M6 checks both retained removals. CR-16 reproduced a lost result after Down during the catalog refresh. | open |
| T-01-13 | Denial of service | dispose and settlement | high | mitigate | The custom overlay owns disposal. The closed flag and epoch guard late callbacks. settle awaits the pending operation. Browser tests and terminal cases exercise interruption and repeated entry. | closed |
| T-01-14 | Information disclosure | browser-install.ts | high | mitigate | counterpart in features/lib/browser-install.ts creates a separate temporary root and checks source paths before copying. features/lib/pi-rpc.ts checks real paths for the harness. Activation uses local fixtures. | closed |
| T-01-15 | Tampering | tui-compare.mjs | high | mitigate | checkMatrix and checkTransition require complete paired runs. Negative controls reject a missing transition, changed focus, altered control and altered reference. Temporary removal keys require an exact scoped form and expire in phase 5. | closed |
| T-01-16 | Repudiation | tui-browser-cases.mjs | medium | mitigate | K9 observes start 1, start 2, settle 2, settle 1 before opening Info. Accepting a stale callback fails. Both R5 cases reject changed files even with the key present. checkSteps confirms all 109 fault locations and clean reruns. | closed |
| T-01-SC | Tampering | Dependency resolution | high | mitigate | No package or lockfile changes since the approved plans at 0d658d5f4. The runners use the existing locked dependencies. | closed |

## Risks from the [independent review](01-REVIEW-BASELINE.md) and follow-up plans

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-17 | Tampering | Uninstall confirmation | high | mitigate | navigate assigns Cancel on Left and Uninstall on Right. M3-left, M3-arrows, M3-tab and M3-reverse check focus and saved files after Cancel. | closed |
| T-01-18 | Tampering | Uninstall transaction | high | mitigate | decideRemoval compares all fields of the locked removal decision before either branch writes. M4 rejects both directions of drift. Removing the check reproduced both failures. | closed |
| T-01-19 | Information disclosure | Marketplace source | high | mitigate | readScope gives each view a redacted source. C8 checks short and long values across list, detail and Source. A changed private token still invalidates installation. CR-14 reproduced a visible query token in a valid URL with an apostrophe. | open |
| T-01-20 | Tampering | PluginBrowser.navigate | high | mitigate | M3-left and M3-arrows verify fixed arrow destinations in navigate. Left followed by Enter preserves saved data. Both Tab directions have independent controls. | closed |
| T-01-21 | Repudiation | runAudit | medium | mitigate | runAudit requires matching steps and fault markers. The focused and full runs reject a partial ledger, a wrong profile and an earlier failure. | closed |
| T-01-22 | Tampering | RemovalExpectation | high | mitigate | RemovalExpectation travels from the confirmation through browse into decideRemoval. Its comparison includes scope, target declaration, retention, data and pruning. Both M4 races leave saved files intact. | closed |
| T-01-23 | Elevation of privilege | makeUninstallHandler | high | mitigate | makeUninstallHandler receives the optional expectation as an internal argument. The parser gains no flag. Typed and reconciliation paths passed the merged suite. | closed |
| T-01-24 | Information disclosure | readScope | high | mitigate | readScope calls redactCredentials before constructing visible rows. Both C8 raw terminal checks and the private token change test passed. CR-14 found that the prose redactor can leave all or part of the query intact. | open |
| T-01-25 | Spoofing | details and document | high | mitigate | proseRows wraps before quoting untrusted marker prefixes. C9 checks monochrome and wrapped output. C10 checks reserved space at 60×20. CR-15 found an invisible mark outside the prefix check. | open |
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
| T-01-38 | Tampering | Uninstall focus | high | mitigate | CR-17 requires a visible distinction between Cancel and Uninstall when inverse formatting has no effect. Confirm the displayed action in a terminal with styling disabled. | open |

## Accepted Risks Log

No accepted risks.

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-21 | 17 | 17 | 0 | GSD phase review |
| 2026-12-21 | 20 | 14 | 6 | Independent code review |

## Sign-Off

The [follow-up review](01-REVIEW.md) blocks sign-off. Five high-severity entries cover three defects. T-01-07 and T-01-25 concern the same invisible prefix. T-01-19 and T-01-24 concern the same query disclosure. T-01-38 concerns invisible Uninstall focus. One medium-severity entry covers lost feedback. No risk was accepted.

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
