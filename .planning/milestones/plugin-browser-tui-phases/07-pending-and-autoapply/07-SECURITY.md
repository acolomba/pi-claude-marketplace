---
phase: "07"
slug: pending-and-autoapply
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Pending and Autoapply security audit

## Trust boundaries

The browser passes scoped intent to the typed handlers. The handlers recheck generation, trust and file ownership. Apply reviews destructive targets again under each scope lock. Child operations retain separate locks. An external edit can still race after release. Only display-safe details reach Messages. Fault fixtures stay inside disposable homes.

## Threat register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Evidence | Status |
|---|---|---|---|---|---|---|---|
| T-07-01 | Elevation of privilege | scope-roots-gate | high | mitigate | Treat clear as a write, including flag permutations and uncertain probes. Exercise the generation gate. | scope-roots-gate.ts and state-generation-refusal.feature | closed |
| T-07-02 | Tampering | config-setting and config-write-back | high | mitigate | Re-read and validate under lock, preserve unrelated fields, skip absent saves and keep the existing creation guard for other callers. | config-setting.ts and config-write-back.ts with the CR-05 concurrent Base edit | closed |
| T-07-03 | Information disclosure | autoapply-setting | medium | mitigate | Return status fields and redacted file failures only. Keep config contents and credentials out of results. | autoapply-setting.ts and config-setting.ts redacted status | closed |
| T-07-04 | Spoofing | completion provider | medium | mitigate | Check the actual line and selected config after Enter with flags and partial input. | provider.ts and command-completion.feature | closed |
| T-07-05 | Information disclosure | usage errors | high | mitigate | Run both protected flag forms and assert exact redacted errors in production. | router.ts and usage-errors.feature | closed |
| T-07-06 | Tampering | browser Autoapply dispatch | high | mitigate | Pass explicit targets through both gates and read back the complete settings after each change. | plugin-browser.ts and browse-market.ts gated writes | closed |
| T-07-07 | Spoofing | effective summary | medium | mitigate | Derive the winner from production status and distinguish false, missing, invalid and untrusted states. | autoapply-setting.ts trust and effective source tests | closed |
| T-07-08 | Denial of service | Settings reads | medium | mitigate | Use a bounded refresh on entry and mutation, suppress stale results and never perform I/O in render. | plugin-browser.test.ts delayed read and stale Retry assertions | closed |
| T-07-09 | Tampering | cell selection | high | mitigate | Bind down and up to the same current cell and compare all four files including after cancellation. | pointer.ts and autoapply.feature canceled clicks | closed |
| T-07-10 | Elevation of privilege | trust and scope views | high | mitigate | Repeat both gates and use the effective source in the current trusted view. Exercise changed roots and generation. | browse-market.ts and autoapply.feature shared roots and generation refusal | closed |
| T-07-11 | Information disclosure | Messages | high | mitigate | Keep only Autoapply intent, scope, layer and redacted result. Assert sentinel values absent in terminal and history. | browse.test.ts sentinel absent from the matrix and Messages | closed |
| T-07-12 | Information disclosure | typed transports | high | mitigate | Compare complete redacted mode results and retained unrelated config bytes using sentinels. | typed autoapply.feature secret bytes and all transports | closed |
| T-07-13 | Tampering | configuration recovery | high | mitigate | Fail a lock, unrelated file validation and save, then verify preserved files and a controlled retry. | autoapply-setting.test.ts rename and lock loss | closed |
| T-07-14 | Tampering | Pending identity projection | high | mitigate | Match raw operation kind and affected identity sets, including same-count swaps and dependent growth. | read-pass.ts identities and pending.feature controlling layer changes | closed |
| T-07-15 | Elevation of privilege | locked read pass | high | mitigate | Recheck the exact scope before any effect, keep production child guards and exercise an interleaved second-scope change. | apply.test.ts changed second scope and child checks | closed |
| T-07-16 | Repudiation | partial Apply outcomes | medium | mitigate | Carry committed changes and activation through a later review refusal. Preserve typed transport shapes. | apply.ts prior effects and pending.test.ts private review data | closed |
| T-07-17 | Tampering | scenario routes | high | mitigate | Navigate by a reviewed sequence to Messages, retain actual unchanged-file assertions and inject a wrong destination. | install.feature and 07-07 wrong destination control | closed |
| T-07-18 | Spoofing | untrusted result fixtures | medium | mitigate | Preserve complete inert rendering and ordered scope and command checks. | catalog-text.feature and preserved assertions in 07-07 | closed |
| T-07-19 | Information disclosure | Configure and marketplace results | high | mitigate | Preserve exact safe command and value-absence assertions for every affected history path. | configure.feature masked history and add-marketplace.feature | closed |
| T-07-20 | Tampering | Retry and Reload | high | mitigate | Assert the same acted-on item, choices, remaining work and active resources after changing inputs. | retry.feature refreshed consent and reload-now.feature activation | closed |
| T-07-21 | Tampering | Pending action dispatch | high | mitigate | Restrict to actionable selected scopes, compare new destructive targets on preflight and forward the reviewed set for the locked check. | browse.ts preflight and pending.feature rapid scope change | closed |
| T-07-22 | Spoofing | Pending rows | high | mitigate | Keep diagnostic and empty states distinct, include marketplace-only changes, sanitize untrusted strings and disable row actions. | plugin-browser.ts failed reads and pending.feature dependent rows | closed |
| T-07-23 | Information disclosure | captured notifications | high | mitigate | Show safe operation text only. Keep raw targets and options out of history and terminal output. | browse.test.ts retained messages | closed |
| T-07-24 | Spoofing | tab hit targets | medium | mitigate | Assert measured rendered labels, indices and actions across widths and stale presses. | tab-strip.test.ts and pointer.feature stale releases | closed |
| T-07-25 | Tampering | reference comparison | high | mitigate | Remove obsolete skip rules and stale reference exceptions. Compare original pin and fresh Pi independently after each transition. | tui-reference.mjs archive check and tui-compare.mjs transition checks | closed |
| T-07-26 | Tampering | Apply and Retry | high | mitigate | Reject swaps or growth before dispatch and under the production guard. Compare both scopes and recheck remaining targets on Retry. | read-pass.ts locked review and pending.feature unfinished scopes | closed |
| T-07-27 | Information disclosure | Pending and Messages | high | mitigate | Use safe row text and assert credential and option sentinels absent in the full page, history and errors. | browse.test.ts private option and rollback sentinels | closed |
| T-07-28 | Denial of service | delayed actions and large plans | medium | mitigate | Exercise bounded row formatting, single-flight dispatch, stale completion discard and cleanup. | plugin-browser.test.ts scroll and close while busy | closed |
| T-07-29 | Repudiation | partial changes | medium | mitigate | Retain early commits, warnings and true reload state through a later failure. Check the active Pi registry. | pending.feature earlier effects and running skill and MCP checks | closed |
| T-07-30 | Tampering | case proof injection | high | mitigate | Inject only in disposable scenario homes after real actions and require the precise failing assertion plus a clean rerun. | tui-case-proof.mjs isolated faults and tui-case-audit.mjs outcome checks | closed |
| T-07-31 | Repudiation | comparison evidence | high | mitigate | Track immutable pin, revision, inputs, both raw frames and the first mismatch. Require all restored folders and current proof fingerprints. | tui-compare.mjs paired evidence and ledger fingerprints at 627ad3aac | closed |
| T-07-32 | Information disclosure | reports and docs | medium | mitigate | Use dummy fixtures. Keep raw logs isolated, link sanitized evidence and exclude private paths, credentials and option values. | tui-reference.mjs isolated fixtures and tui-case-audit.mjs fingerprints | closed |

## Accepted risks log

T-07-SC is the same low dependency risk in all twelve plans. Accept it once as planned. Phase 7 changes neither dependency manifest, lockfile nor test peer installer.

## Security Audit

On 2026-12-30 the audit verified all 32 mitigations. It found no unregistered flags and no open threats at the high threshold. The selected evidence audit included the revised proof records. Commit 627ad3aac includes the additional surviving-copy regression. See 07-REVIEW-FIX.md for the three review iterations.
