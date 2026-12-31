---
phase: "08"
slug: import-reset-and-command-help
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-31"
---

# Import, Reset and Help security audit

## Trust boundaries

The browser hands scope choices to the gated commands. Reset compares reviewed targets before removal and checks declarations again during rebuild. Import keeps failed enable corrections in the current handler and checks remaining work under lock. Messages and terminal frames must keep private values out of history. Help has no command dispatch.

## Threat register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Evidence | Status |
|---|---|---|---|---|---|---|---|
| T-08-01 | T | Selected scopes | high | mitigate | Reject a collapsed scope with distinct same-name fixtures and compare all opposite-scope files. | handlers/plugin/import.ts and plugin/import.feature, same-name fixtures | Closed |
| T-08-02 | I | Import observer | high | mitigate | Return only safe scoped facts and test credential-bearing source failures without changing public output. | import/execute.ts and its observer tests, plus CR-02 and CR-11 | Closed |
| T-08-03 | E | Import dispatch | high | mitigate | Use the registered gated handler and assert opposite-scope bytes on both direct actions. | register.ts and browse-market.ts, direct Import actions | Closed |
| T-08-04 | T | Import buttons | medium | mitigate | Bind pointer release to the same visible action and reject duplicate submission while work is owned. | pointer.ts and tui/import.feature, canceled release | Closed |
| T-08-05 | I | Import diagnostics | high | mitigate | Assert fake credentials and control sequences stay out of all frames, errors and retained commands. | handlers/plugin/browse.ts and tui/import.feature, Messages after reopening | Closed |
| T-08-06 | T | Import Retry | high | mitigate | Release a held lock after a partial run and compare completed scope bytes and installation history during Retry. | import/execute.ts and tui/import.feature, IM13–16 plus five independent CR-11 probes | Closed |
| T-08-07 | D | Late completion | medium | mitigate | Close and reopen around held I/O and verify one busy owner and one terminal result. | plugin-browser.ts and tui/import.feature, held work | Closed |
| T-08-08 | T | Reload and focus | high | mitigate | Verify actual reload and unchanged scoped state after the shifted selection in both layouts. | tui/reload-now.feature, pointer.feature and search.feature | Closed |
| T-08-09 | T | Reset consent | high | mitigate | Compare full selection before starting and protected identities after root recheck under each lock. Test changed and swapped targets. | reset/reset.ts, reset/sweep.ts, reconcile/read-pass.ts and apply.ts, CR-01 and CR-07 | Closed |
| T-08-10 | E | Rootless sweep and removals | high | mitigate | Enforce containment, exact marker ownership, scope separation and reviewed child sets even when no root exists. | reset/sweep-removals.ts and sweep.test.ts, CR-06 and CR-09–10 | Closed |
| T-08-11 | R | Sweep and rebuild | high | mitigate | Report actual completed steps and remaining work after injected removal and rebuild failures. | reset/reset.ts and browse.ts, WR-01 recovery tests | Closed |
| T-08-12 | E | Recovery exemption | high | mitigate | Require refusal on both Browse spellings and through shared-root Reset. Check unchanged files before applying the prescribed remedy. | state-generation-gate.ts, scope-roots-gate.ts and state-generation-refusal.feature | Closed |
| T-08-13 | T | Reset confirmation | high | mitigate | Use the reviewed token once after an explicit action. Cover duplicate events, Back and stale pointer release. | plugin-browser.test.ts and tui/reset.feature, CR-03 resize | Closed |
| T-08-14 | I | Preview and results | high | mitigate | Keep comparison payloads ephemeral and assert synthetic secrets never reach history or terminal output. | reset/reset.ts and browse.test.ts, private comparison fields | Closed |
| T-08-15 | E | Reset admission | high | mitigate | Route preview and confirmation through the existing scope checks without weakening ordinary Browse refusal. | handlers/plugin/browse.test.ts and tui/reset.feature, gated preview | Closed |
| T-08-16 | T | Retry and stale review | high | mitigate | Require a new reviewed selection after drift or failure. Confirm unchanged completed scopes and canceled retries. | browser/retry.ts and tui/reset.feature, fresh confirmation | Closed |
| T-08-17 | R | Partial outcome | high | mitigate | Compare messages, affected data and live registry results after partial failure, close and reload. | handlers/plugin/browse.ts and tui/reset.feature, failed rebuild | Closed |
| T-08-18 | I | Configuration failures | high | mitigate | Seed fake secrets and invalid documents and require safe diagnostics before and after reentry. | handlers/plugin/browse.test.ts and tui/reset.feature, safe filenames | Closed |
| T-08-19 | T | Settings keyboard order | high | mitigate | Check complete positions, unchanged bytes and real reload effects in the busy and idle journeys. | tui/reload-now.feature, operations.feature and import.feature | Closed |
| T-08-20 | I | Protected input | high | mitigate | Exercise typed and pasted question marks, masked choices and editor preservation. Check terminal history and output. | browser/option-form.ts and tui/configure.feature, literal question marks | Closed |
| T-08-21 | T | Command actions | high | mitigate | Only push read-only documents. Assert zero handler calls and unchanged files while inspecting destructive commands. | plugin-browser.test.ts and tui/help.feature, read-only reference | Closed |
| T-08-22 | T | Archived comparison | medium | mitigate | Reject missing Help hints and shifted rows in raw comparisons and remove the omission machinery. | tui-compare.mjs self-tests and removal of tui-unshipped.mjs | Closed |
| T-08-23 | I | Form and pointer state | high | mitigate | Check sentinel fragments across terminal output and ensure exact saved values after editing. | option-fields.steps.ts and tui/configure.feature, captured terminal output | Closed |
| T-08-24 | T | Command reference | medium | mitigate | Cross-check every entry against independent operands, available flags and real successful public routes. | command-help.test.ts and flag-catalog-drift.test.ts, 229 route checks | Closed |
| T-08-25 | T | Moved controls | high | mitigate | Check actual effects and marker identity, including hidden and busy controls, after entering and leaving Help. | plugin-browser.test.ts and tui/help.feature, focus and Back | Closed |
| T-08-26 | I | Configure and tools | high | mitigate | Check masked options and absence of values in the real terminal and command output. | tui/configure.feature, configure.feature and install-options.feature | Closed |
| T-08-27 | T | Promotion and removal | high | mitigate | Verify real target and opposite-scope disk effects as well as the updated visible action. | tui/install-many.feature, uninstall.feature and remove-marketplace.feature | Closed |
| T-08-28 | T | Comparison and audit | high | mitigate | Reject shifted raw cells and missing steps. Require a precise assertion failure and a clean rerun per changed profile tuple. | tui-case-audit.mjs and tui-browser-evidence.json, per-assertion failures | Closed |
| T-08-29 | I | Fixture and retained evidence | high | mitigate | Use fake credentials and isolated roots. Keep raw traces outside git and inspect the ledger for private values. | isolated-pi-home.ts and tui/import.feature, redacted fixtures | Closed |
| T-08-30 | R | Evidence provenance | medium | mitigate | Reproduce the selected candidate from fresh reports, compare it byte-for-byte and distinguish selected from unfiltered outcomes. | tui-case-audit.mjs and byte comparison of regenerated evidence | Closed |
| T-08-31 | T | Recovery instructions | high | mitigate | Walk Keep data, Cancel, typed Reset and retry against separate disposable homes in both languages. | Both README guides, tui/reset.feature and state-generation-refusal.feature | Closed |
| T-08-32 | I | Guides and evidence | medium | mitigate | Use synthetic values and protected editing. Check commands and walkthrough artifacts for secret disclosure. | Both README guides, option-fields.steps.ts and tui/configure.feature | Closed |
| T-08-SC | Tampering | Dependencies | high | mitigate | Use the existing locked dependencies. No package installation is planned. | Unchanged package.json and lockfile since 1ce7704b1 | Closed |

## Audit result

The Level 1 audit covered 27 high and six medium threats across 15 plans. The shared dependency check appears once. The auditor verified the implementation at 25e5897d4 with the evidence committed at b4e38f0e6 and rechecked T-08-02, T-08-05 and T-08-06 after bddb6812f. The reviewer's five independent probes confirmed that manual corrections retire Retry and mixed cases report only actual repairs. The IM15 and IM16 controls in fadbec959 failed at the stale Retry assertion before their clean reruns.

All 33 mitigations verified. No new threat flags, exceptions or transfers. The blocking threshold was high.
