---
phase: "02"
slug: search-and-navigation
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-24"
---

# Phase 2 — Security

## Trust Boundaries

| Boundary | Data crossing the boundary |
| --- | --- |
| Marketplace to terminal | Untrusted names, descriptions, sources, event names, options and dependencies |
| Terminal to browser | Typed text, pastes, pointer reports and resizes |
| Browser to command handler | Action, scope and selected plugin after a search, a filter or a click |
| Reference to production tests | Pinned prototype, local fixtures and the evidence ledger |

## Threat Register

The nine plans share the dependency check. The table counts it once. [02-CASES.md](02-CASES.md) lists the cases and the final evidence.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-02-01 | Repudiation | Allowances in scripts/tui-compare.mjs | medium | mitigate | Each allowance names one control and ends at Phase 3. The plan that ships the control deletes it, and the acceptance check found none left. The self-test still rejects an unknown cell beside a known change. | closed |
| T-02-02 | Spoofing | Focus after a refresh | high | mitigate | Restore by scope, marketplace and name, encoded so that no name can collide. Unit tests use the same plugin name in both scopes and in two marketplaces. N13 checks the marker, then the declarations and records. | closed |
| T-02-03 | Tampering | Query echo and rows | high | mitigate | `typedText` refuses control characters. The field, the empty sentence and all rows go through `clean`. Unit tests use escape sequences, bidi marks and wide text. | closed |
| T-02-04 | Information disclosure | Marketplace search | high | mitigate | Match only the redacted source of the entry. S3 proves that a part of the hidden credential finds nothing. | closed |
| T-02-05 | Denial of service | Long query or large catalog | low | accept | The query lives in memory for one open browser. Each edit filters the full set once, and a frame formats only visible rows. | closed |
| T-02-06 | Elevation of privilege | Paste into a field or on a list | high | mitigate | Trailing line endings are removed and never sent on as Enter. A paste with any other control character is ignored whole. T14 and T15 check that no page opens and no file changes. | closed |
| T-02-07 | Information disclosure | Ring of cuts | medium | mitigate | The ring is a field of the open browser and holds ten texts. No terminal clipboard sequence, no file and no log. T12 checks that a reopened browser has none. | closed |
| T-02-08 | Spoofing | Checklist labels | high | mitigate | Names pass `clean`, are cut to one line, and keep their scopes beside them. A unit test uses names that copy a heading, a checkbox and a bulk row. The callback acts on the group, not on the text. | closed |
| T-02-09 | Elevation of privilege | Enter or Space after a scope or filter change | high | mitigate | Entries come from the current view on demand, and the callback holds the scoped record. Unit tests press the key in the same burst as Ctrl+S, before a frame, with one plugin name in both scopes. | closed |
| T-02-10 | Elevation of privilege | Click on a row that was replaced | high | mitigate | Targets belong to one frame and are dropped on every state change. A refresh cancels an open press. A unit test swaps the plugin under the pointer between press and release. | closed |
| T-02-11 | Elevation of privilege | Canceled press or a repeated event | high | mitigate | Only a left release on the same row, column and part runs a target, once. The added `click` event is ignored. P2 checks bytes on disk after each kind of cancel, then proves that a plain click does act. | closed |
| T-02-12 | Tampering | Raw report as text | low | mitigate | Pi parses reports before the overlay. `typedText` refuses control characters, so a stray report can never become a search. | closed |
| T-02-13 | Spoofing | Support and compatibility lines | high | mitigate | Each left-out entry has its own unsupported line, and a hook that nobody checked has none. A remote plugin gets the sentence about unknown compatibility and no `supported` line. Unit tests cover a kind with mixed entries, a lenient hook with either flag and with and without the reason, and an unresolved row. | closed |
| T-02-14 | Tampering | Event names, features, options and dependencies | high | mitigate | Each text passes `clean` before it becomes a line. Unit tests put escape sequences, line endings and bidi marks into each field. | closed |
| T-02-15 | Repudiation | Ledger and full comparison | medium | mitigate | One frozen revision, a new reports folder, no name filter, and an audit of the ledger against the fresh streams. | closed |
| T-02-16 | Elevation of privilege | Terminal below the minimum | high | mitigate | L6 sends text, Enter and a click while only the resize page shows, then compares bytes on disk. A unit test releases a press after a resize. | closed |
| T-02-17 | Repudiation | Repaired comparator rules | medium | mitigate | A repaired rule still changes known cells of the pin's frame only. The self-test plants one wrong cell beside each of them and requires a failure. | closed |
| T-02-18 | Repudiation | scripts/tui-browser-evidence.json | medium | mitigate | Each row needs a run that fails with an AssertionError at its result step and a clean run that passes. The audits refuse a missing, an extra and a stale row. The executor reads each failure message before the candidate replaces the ledger. | closed |
| T-02-19 | Information disclosure | Checklist search | high | mitigate | It uses the predicate of 02-02, which reads only the redacted source of an entry. A unit test searches for a part of the hidden credential and finds nothing. | closed |
| T-02-20 | Information disclosure | Variable lines of Info | high | mitigate | The typed row holds names only, and info-rows.ts reads no environment. D9-variables and D9-state show names without values. | closed |
| T-02-21 | Tampering | Server and variable names | high | mitigate | Each line passes `clean`. A unit test puts an escape sequence, a line end and a bidi mark into both names. | closed |
| T-02-22 | Repudiation | Comparator rule `nameCompanion` | medium | mitigate | It changes one exact row to a constant, and a self-test covers it. | closed |
| T-02-23 | Denial of service | A pasted search of any length | medium | mitigate | The sentence takes only the free rows of the list. S20-long and unit tests cover it. | closed |
| T-02-SC | Tampering | Package installs | high | mitigate | Keep the locked dependencies. No install is planned. Require a package legitimacy audit and a blocking human review for [ASSUMED] or [SUS] before any proposed installation. Exclude [SLOP]. | closed |

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
| --- | --- | --- | --- | --- |
| R-02-01 | T-02-05 | A long query or a large catalog can slow only the open browser. With 10,000 plugins, one search took 49 ms at the median and 94 ms at the 95th percentile. Closing the browser ends the work, and nothing is written. | The plan's disposition, in an autonomous run. The user has not reviewed it. | 2026-12-24 |

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-24 | 20 | 18 | 2, both below the blocking level | Security auditor, on `896d0d25` |
| 2026-12-24 | 20 | 20 | 0 | Orchestrator, on `cf9772ee` |
| 2026-12-24 | 24 | 24 | 0 | Orchestrator, on `84fd8a10`. The four new entries were read against the code, without a new security audit |
| 2026-12-24 | 24 | 24 | 0 | Orchestrator, on `1e685d35`. The change to the server facts was read against T-02-21: each name still passes `clean`. No new security audit |

The audit left two entries open. T-02-05 needed the entry in the log above. T-02-15 needed a full comparison and Cucumber streams from the revision after the review fixes, and the run on `cf9772ee` gave them. The audit also asked for self-tests of two comparator rules (T-02-17), and `cf9772ee` added them.

One observation is not a threat entry. If a terminal sends a mouse report in two parts with a pause between them, its last part could arrive as typed text. The audit did not reproduce it. The input buffer belongs to Pi.

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks are in the log
- [x] `threats_open: 0` confirmed

**Approval:** verified 2026-12-24
