---
status: testing
phase: 01-persistent-browser-and-first-install
source: [01-VERIFICATION.md]
started: 2026-12-23T05:24:38.439Z
updated: 2026-12-23T12:10:58.017Z
---

## Independent review

Codex reviewed all 15 items at the maintainer's request on 2026-12-23.
**All 15 checks passed the technical review.** No implementation change is needed.
Each evidence entry below records my finding. The result fields track the
maintainer's separate acceptance under the GSD judgment rule.

At `5e09678bd` on Node v26.15.1, both browser Cucumber profiles passed
(125 adapter and 2 builtin scenarios), as did 439 focused tests for the browser,
handlers and uninstall, 15 comparison tests and 6 report audit tests.
The negative focus run exited 1 as expected.

The only differences from `3e580eccc` were planning documents. I verified
the report checksums, regenerated [the case ledger](../../../scripts/tui-browser-evidence.json)
and checked the archived frames against prototype `a0b0e3cbf`. The 1,787 pairs
used 3,574 separate homes. Of 17,038 transitions, 3,096 matched directly and
13,942 used the [documented adjustments](01-VERIFICATION.md).
This was a fresh production run and an audit of the existing paired recordings.

## Current Test

number: 1
name: Acceptance of the 15 reviewed constraints
expected: |
  Accept each finding below or identify any exceptions by number.
awaiting: maintainer confirmation

## Tests

### 1. 01-01 · result accuracy. Review R1 and R11–R14 and compare the committed outcome with the activation reminder.
expected: Warnings, skipped declarations, and dismissal never assert a completed and active install.
result: [pending]
evidence: R1 acquired one project lock on repeated confirmation. The result reported the install and asked for /reload after closing. R11–R14 kept the warnings visible, including after input during refresh. The handler matches the returned plugin, marketplace and scope. A silent handler, a skipped declaration and a dismissal did not produce an activation claim.

### 2. 01-02 · independent frames. Review the expected and actual Pi hosts, pin checkout, and replay comparison.
expected: The expected stream always comes from the pinned host, including after a failed comparison.
result: [pending]
evidence: The comparator verified the archived prototype tree and opened /browser-prototype in a different Pi home from the production command. Its error path saved both snapshots separately. The negative run caught a missing focus marker at row 7, column 3, a changed control at row 39, column 33 and a missing twelfth frame. Each diagnostic retained the original expected side.

### 3. 01-03 · empty browser. Review E1 and E2 through entry and exit.
expected: Opening the empty browser leaves configuration unchanged and starts no external work.
result: [pending]
evidence: Both entry commands showed empty-state guidance in E1 and the existing local offer in E2. In a fresh run, I compared file presence and content hashes after each open, tab change and exit. All ten comparisons preserved the project .pi tree and the managed user files. Neither scenario contacted the Git fixture. The empty page offers guidance only.

### 4. 01-03 · raw identity. Review C2–C7 and the scoped arguments accepted by the handler.
expected: Visually similar labels preserve the selected marketplace, scope, and raw plugin reference.
result: [pending]
evidence: C2–C7 kept names and scopes distinct through clipping, duplicate names and control characters. The clipped-name install produced the expected user declaration and staged skill and preserved the project records. runSelection parses the generated arguments back and rejects any change to the raw reference, scope or Local flag before dispatch.

### 5. 01-04 · configuration layer. Review I6, I8, and R5 against both complete declaration documents.
expected: A Local-only declaration stays Local and retained overrides survive.
result: [pending]
evidence: I6 fixed the Local-only marketplace to Local. The four I8 combinations preserved the existing declaration, including an explicit false, across both scopes and both target files. The typed and browser installations matched before and after reload. R5 checked the complete documents in both directions.

### 6. 01-04 · dismissal semantics. Review K6–K8 and the pending-write dismissal test.
expected: The editor returns without implying rollback or activation after dismissal.
result: [pending]
evidence: K6 returned control to Pi on interrupt. In K7 the command finished once after Ctrl+C, list worked in the same terminal and the project record showed the installation. K8 reopened a single usable browser after reload. Escape during a pending write also drained a late rejection without a second notification. Closing made no promise of rollback or activation.

### 7. 01-05 · production effects. Review the production report streams alongside the paired case list.
expected: Install and absence-of-change claims come from actual effects in production Pi.
result: [pending]
evidence: The four archived Cucumber reports reproduced the committed case ledger byte for byte. Each of the 127 profile cases failed at its assigned assertion under fault injection and passed without the fault. The new Pi runs executed the same cases and arguments. Production checks include records, declarations, staged files and reload effects. The paired recordings establish only the visible behavior.

### 8. 01-06 · Cancel authority. Review the M3 arrow and Tab examples, including unstyled prompts.
expected: A visible Cancel choice always preserves both scopes and saved data.
result: [pending]
evidence: M3 exercised Left, repeated arrows, Tab, Shift+Tab and the unstyled marker. Enter on Cancel preserved both scopes, staging and the saved data fixture. The write-on-cancel fault failed each cancellation check. Explicit Uninstall removed only the chosen installation and kept its sibling.

### 9. 01-07 · removal consent. Review M4 and the locked preview comparison in the uninstall path.
expected: A retained declaration preview cannot authorize full deletion.
result: [pending]
evidence: In both M4 races, adding or dropping the retaining layer made Pi refuse the old preview and return to Cancel. decideRemoval compares the scoped plugin, layer, declaration, retention, data and pruning choices under the write lock before either write path. The snapshots taken after the competing change and the saved data stayed intact.

### 10. 01-08 · private source identity. Review C8 and the separate public source formatting and private source check.
expected: Identical redacted labels cannot authorize an install after the actual source changes.
result: [pending]
evidence: C8 changed only the private query while the public label stayed the same. checkTarget compared the newly resolved source with the private sourceLogical value kept for the original record. Confirmation returned “The marketplace changed” with no reload or installation. The display cases also checked the terminal for exposed source credentials.

### 11. 01-09 · effective layer. Review M5 and M6, then trace selection through typed arguments to the real declaration.
expected: Write authority comes from the chosen record and layer. A Local choice stays Local.
result: [pending]
evidence: M5 exercised Space and the form with Local enabled set to true, false or absent. An explicit Local value selected Local. With both declarations and an omitted Local value, the toggle targeted Base. The scoped selection determined --scope and --local. Both M6 directions removed only the requested declaration and kept the installation and its data.

### 12. 01-10 · partial and disabled outcomes. Review R11–R13, including the reload reminder and full-result document.
expected: Companion omissions, disabled installs, and partial progress are described accurately without implying activation.
result: [pending]
evidence: R11 reported the missing pi-subagents companion and the affected dependent in their respective cases. R12 showed the disabled state and offered Enable. R13 listed all eleven skipped dependencies and kept the last warning and reload guidance reachable. Escape returned from the full result to the plugin. The handler tests also preserved a committed result after a later exception.

### 13. 01-11 · delayed inspection proof. Review K9 and the ordered release and settlement records.
expected: The superseded read settles after the new one before the proof checks the current page.
result: [pending]
evidence: The fresh K9 attachment recorded start 1 → start 2 → settle 2 → settle 1. The driver waited for the second inspection to finish before releasing the first and waited for both before sending End and Enter. The new Info frame identified lib@tools [project]. An earlier ready frame could not satisfy that sequence.

### 14. 01-12 · refresh identity. Review K10 install, remove, refusal, fresh admission and reentry.
expected: The browser restores the same scoped route or its documented surviving neighbor.
result: [pending]
evidence: K10 restored tools [project] after install, removal and refusal. The browser first matches the scoped marketplace, then the plugin in that catalog. If a match disappears, it clamps the cursor at that list level and stops rebuilding the missing path. First open and reentry both showed app, lib after installing lib first, as required by D-PBT-07.

### 15. 01-13 · complete file effects. Review both R5 cases and their named production faults.
expected: Complete declaration documents and unchanged files establish the outcome.
result: [pending]
evidence: Both R5 cases compared the entire parsed target document, then compared both file maps with only that document replaced. The Local fault removed the adopted marketplace. The Base fault added an unexpected enabled field. Both failed the intended assertion. Clean runs preserved the existing installation, the other layer and the other scope.

## Summary

total: 15
passed: 0
issues: 0
pending: 15
skipped: 0
blocked: 0

## Gaps
