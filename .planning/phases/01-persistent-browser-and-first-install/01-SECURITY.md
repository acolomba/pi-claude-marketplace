---
phase: "01"
slug: persistent-browser-and-first-install
status: blocked
threats_open: 4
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

The five plans share the dependency check. The table counts it once. The [case ledger](01-CASES.md) and [validation results](01-VALIDATION.md) identify the corresponding automated checks on the merged tree at `0cb99ab10`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-01 | Tampering | makeBrowseHandler | high | mitigate | PluginBrowser.submit sets writing before dispatch. runSelection uses the same parser and state generation gate as the typed command. The duplicate input case verifies a single write. | closed |
| T-01-02 | Information disclosure | emitPresentation | high | mitigate | captureTuiPresentations in shared/notification-dispatch.ts confines capture to the derived command run, converts TUI errors to a summary and closes the capture in finally. Notification tests cover concurrent commands. | closed |
| T-01-03 | Denial of service | custom component lifetime | medium | mitigate | PluginBrowser.dispose advances the epoch and closes input. The handler calls settle in finally and waits for pending work. Terminal scenarios cover close and reuse. | closed |
| T-01-04 | Tampering | tui-reference.mjs | high | mitigate | withReference verifies the pinned commit. verifyTree compares real paths and bytes with each Git blob in a private extraction. The changed reference control fails. | closed |
| T-01-05 | Elevation of privilege | piArguments | high | mitigate | piArguments in features/lib/pi-rpc.ts limits reference mode to the test wrapper alone in a TUI. Production replay passed from a clean copy without planning files. | closed |
| T-01-06 | Information disclosure | tui-compare.mjs | medium | mitigate | The paired runner uses disposable homes. scripts/tui-compare.mjs saves frames as JSON with mode 0600. The frame audit checked separate homes. | closed |
| T-01-07 | Spoofing | PluginBrowser.render | high | mitigate | PluginBrowser.clean strips control, directional and line separators before truncation. catalog-text.feature checks terminal events, action rows and clipped names. CR-04 shows that a printable focus marker in a description can still mimic an action. | open |
| T-01-08 | Tampering | makeBrowseHandler catalog join | high | mitigate | The scoped lookup in plugin-browser.ts selects marketplace and scope before matching raw names. Refresh uses the original scope. The catalog and second-install cases distinguish duplicate names. | closed |
| T-01-09 | Denial of service | PluginBrowser.handleInput | medium | mitigate | handleInput ignores releases and closed sessions. terminal.feature and navigation.feature exercise small sizes, resize recovery, unavailable controls and editor return. | closed |
| T-01-10 | Elevation of privilege | makeBrowseHandler | high | mitigate | The browser handler reads the offer again, checks the target and requires the confirmed info to match. It delegates with the original Pi context. The install cases exercise blocked and changed targets. | closed |
| T-01-11 | Tampering | install callback | high | mitigate | runSelection round-trips the raw reference, scope and optional Local argument through the parser and checks the generation. browser-install.ts compares the opposite scope and unchanged layer byte for byte. | closed |
| T-01-12 | Repudiation | PluginBrowser result | medium | mitigate | resultFor reads the captured command outcome separately from diagnostics. install-results.feature checks partial results, refusal, failures and refreshed state. CR-06 through CR-10 identify missing diagnostics or incorrect outcomes. | open |
| T-01-13 | Denial of service | dispose and settlement | high | mitigate | The custom overlay owns disposal. The closed flag and epoch guard late callbacks. settle awaits the pending operation. Browser tests and terminal cases exercise interruption and repeated entry. | closed |
| T-01-14 | Information disclosure | browser-install.ts | high | mitigate | counterpart in features/lib/browser-install.ts creates a separate temporary root and checks source paths before copying. features/lib/pi-rpc.ts checks real paths for the harness. Activation uses local fixtures. | closed |
| T-01-15 | Tampering | tui-compare.mjs | high | mitigate | checkMatrix and checkTransition require complete paired runs. Negative controls reject a missing transition, changed focus, altered control and altered reference. Temporary removal keys require an exact scoped form and expire in phase 5. | closed |
| T-01-16 | Repudiation | tui-browser-cases.mjs | medium | mitigate | checkInventory, checkFault and checkSteps in scripts/tui-case-audit.mjs check the example, profile, failure location and clean result. Removing the orphan case failed the inventory audit. CR-12 and CR-13 show that the old read and the complete configuration effect lack reliable proof. | open |
| T-01-SC | Tampering | Dependency resolution | high | mitigate | No package or lockfile changes since the approved plans at 0d658d5f4. The runners use the existing locked dependencies. | closed |

## Additional risks from the [independent review](01-REVIEW.md)

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-01-17 | Tampering | Uninstall confirmation | high | mitigate | CR-01 requires Left to keep Cancel selected. Prove no file changes. | open |
| T-01-18 | Tampering | Uninstall transaction | high | mitigate | CR-02 requires rechecking the retention promise under the write lock. Reject stale confirmation before changing either layer. | open |
| T-01-19 | Information disclosure | Marketplace source | high | mitigate | CR-03 requires displaying a redacted URL on each surface while preserving the stored source. | open |

## Accepted Risks Log

No accepted risks.

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-21 | 17 | 17 | 0 | GSD phase review |
| 2026-12-21 | 20 | 14 | 6 | Independent code review |

## Sign-Off

Four high-severity findings block sign-off. Two additional medium-severity findings remain open. Verify the mitigations and their regression cases before closing this phase.
