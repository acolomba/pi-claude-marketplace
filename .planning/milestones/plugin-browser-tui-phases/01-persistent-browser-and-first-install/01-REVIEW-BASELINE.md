---
phase: 01-persistent-browser-and-first-install
reviewed: 2026-12-21T19:19:08Z
depth: standard
files_reviewed: 49
files_reviewed_list:
  - .agents/skills/cucumber/rules/layout.md
  - .fallowrc.json
  - README.es.md
  - README.md
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - features/lib/browser-install.ts
  - features/lib/pi-registry-probe/extension.ts
  - features/lib/pi-rpc.ts
  - features/lib/pi-tui.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/browse.feature
  - features/plugin/tui/catalog-text.feature
  - features/plugin/tui/entry.feature
  - features/plugin/tui/install-configuration.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/install-scope.feature
  - features/plugin/tui/install.feature
  - features/plugin/tui/installed.feature
  - features/plugin/tui/navigation.feature
  - features/plugin/tui/terminal.feature
  - features/plugin/tui/uninstall.feature
  - features/step_definitions/command.steps.ts
  - features/step_definitions/plugin/picker.steps.ts
  - features/support/world.ts
  - scripts/check-features.mjs
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-audit.mjs
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-gherkin.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - scripts/tui-verify.mjs
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/register.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/platform/pi-api.test.ts
  - test/shared/notification-dispatch.test.ts
findings:
  critical: 13
  warning: 1
  info: 0
  total: 14
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-21T19:19:08Z

**Depth:** standard

**Files Reviewed:** 49

**Status:** issues_found

## Summary

Block release. A direction key can select Uninstall when the user intends to cancel, and a stale confirmation can delete data the preview promised to keep. Marketplace credentials can also reach the terminal.

I reviewed the supplied 49-file scope at `2abf38c50` against `70c6374a6` and the pinned prototype at `a0b0e3cbf`. I used isolated component probes with synthetic data and traced the real handler and transaction paths. The supplied combined check and 1,067-run matrix cover the recorded cases. I did not rerun them. I excluded approved hidden controls and the temporary Prune-off path. CR-12 and CR-13 concern test reliability. The other findings concern production behavior.

## Structural Findings (fallow)

The supplied Fallow 3.54.0 audit uses the origin/main merge base `0a4bcc714` and covers 118 changed files. All 80 complexity observations are in this review’s file set. Of these, 56 were introduced, 22 inherited unchanged and two worsened (`emitPresentation` and `isAllowedFile`). The highest cyclomatic complexity is 19 in `scripts/tui-compare.mjs:445`. The audit reports zero dead-code issues and zero duplicate groups. Seven diff-risk notices at `.fallowrc.json:4-10` identify the added harness support entries. These metrics do not count as separate behavioral findings.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Left on Cancel selects the destructive action

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:724-725`

**Issue:** At the removal prompt, Left, Right and Tab all invert the choice. I reproduced an uninstall dispatch with Left then Enter from the initial Cancel selection. The pinned `terminal.mjs:4249–4256` sets Left to Cancel and Right to Uninstall. Pressing Left to ensure cancellation can therefore delete the plugin and its data.

**Fix:** Set the cursor to 0 for Left and 1 for Right. Toggle only on Tab or Shift+Tab. Exercise repeated arrows, and check that Left then Enter preserves both the installation and saved data.

### CR-02: A stale retention promise can authorize deletion

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:580-604,944-957`

**Issue:** Open Uninstall for Base while both Base and Local declare the plugin. The preview promises the installation and data will remain. If another session removes Local before confirmation, the browser passes only the requested layer and no retention precondition. `edge/handlers/plugin/browse.ts:389-419` only rechecks offers. The locked `orchestrators/plugin/uninstall.ts:551-562,1599-1624` now sees the last declaration and proceeds with removal. Data deletion defaults on at lines 1556 and 1297–1307.

**Fix:** Pass the confirmed removal disposition into the operation. Compare it with the locked layer verdict before the first write. On mismatch, refuse, refresh the preview and require fresh confirmation. Test with two sessions and a saved data file.

### CR-03: Marketplace URLs reveal credentials

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:94-109`

**Issue:** `loadVisibleMarketplaces` returns raw records. `sourceLogical` preserves URL query values, and the list, detail and source document display them after only control-character cleanup (`edge/browser/plugin-browser.ts:359,385,1003`). With the synthetic hosted source `https://example.test/m.json?token=demo`, I saw the full token in Source. The existing `redactCredentials` returned `?token=***` for the same input.

**Fix:** Keep the raw source private for the equality check at line 319 and use a separately redacted label on all three display paths. Check query values, URL userinfo and a long source that opens Info.

### CR-04: A catalog description can render a second focused action

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:853-864`

**Issue:** The detail renderer prefixes every wrapped description line with the same two spaces as a focused button. `clean` leaves the visible focus and success glyphs intact. A description of `❯ Install` produced two `  ❯ Install` rows at 60×20. A description starting with `✓ Installed` can likewise forge feedback. C5 puts the marker in mid-line at 120 columns, so it misses this PBC-06 violation.

**Fix:** Keep untrusted prose visually distinct from the action and result gutters on every wrapped line, including monochrome. Add C5 cases with a leading marker and a marker just after wrapping. Preserve raw command identifiers.

### CR-05: Space and the toggle form target Base despite a Local override

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:442-454,741-751`

**Issue:** Both paths set `local` only for the exact label ` (Local)`. I observed `local: false` from Space with ` (Base, Local)`. When Local sets `enabled: true`, Disable through Base is refused by `orchestrators/plugin/enable-disable.ts:1743-1766`. The shortcut cannot change the effective state. The form also starts on the wrong layer. TUI-S31 and the pin at `terminal.mjs:920-929` select Local when it sets the value.

**Fix:** Read the Local enabled field when building the scoped record and carry the effective toggle target separately from the display label. Use it for Space and the form default. Test explicit true, false and absent Local values with both declarations.

### CR-06: Successful actions discard the target’s warnings

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:212-216,286-292`

**Issue:** The summary removes the target row, and `actionNotes` retains only cascade advisories. Target reasons and remedy details disappear. An install with an unloaded companion can lose its `requires pi-subagents` marker (`orchestrators/plugin/install-flow-ledger.ts:454-524`). Removing a required plugin can lose both `dependents unsatisfied` and the actual dependent names (`orchestrators/plugin/uninstall.messaging.ts:179-190`). Neither is a separate diagnostic.

**Fix:** Keep the resolved target reasons and safe remedy details alongside the single success summary. Test a missing companion and an uninstall with dependents through the public browser.

### CR-07: Long outcomes lose diagnostics permanently

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1162-1173,1224-1232`

**Issue:** At 60×20 the footer takes the first three wrapped lines. At any height it takes at most six. A reproduced result with skipped dependencies and a trailing warning ended mid-dependency with no way to see the warning. The next recognized key clears the result at line 705. This loses PBO-01 feedback even if capture preserved it.

**Fix:** For overflow, provide a scrollable result using the existing document view, or a visible way to open the complete result. Test the last warning and the return destination at minimum size.

### CR-08: A completed disabled installation looks like an error

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:226-231,279-292`

**Issue:** The install handler sets `applyDefaultEnabled: true` (`edge/handlers/plugin/install.ts:94-98`). With `defaultEnabled: false` and no override, a successful install emits a `disabled` row with reason `installs disabled` (`orchestrators/plugin/install-disable-cascade.ts:129-137`). `resultFor` accepts only `installed`, falls back to failure, and the browser shows ⊘ and focuses Enable. A further Enter can immediately undo the intended disabled state.

**Fix:** Classify an install that landed disabled as a committed result. Show its disabled disposition, retain the actual reload flag and focus Info. Check the persisted disabled record and repeat Enter.

### CR-09: Removing a declaration is reported as no change

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:195-204,269-277`

**Issue:** When both layers declare a plugin, `orchestrators/plugin/uninstall.ts:551-557` deletes the selected declaration and emits a skipped row with `still installed in base layer` or `still installed in local layer` (`uninstall.messaging.ts:205-222`). Only install’s `already installed` reasons are recognized here. The result says `No change.` after changing a configuration file.

**Fix:** Distinguish declaration removal from no work. Identify the changed and retained layers and avoid a reload claim. Confirm both directions and compare each file to its expected contents.

### CR-10: A blocked offer still says available

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:167-183,466-474`

**Issue:** The blocked path tests the new `detail.info.status` but renders the cached plugin’s status, icon and version. It omits `info.reasons`. Changing an available offer to `unavailable` with a reason reproduced `Status: available` on the read-only Info page. `test/edge/browser/plugin-browser.test.ts:333-346` only checks the title and absence of the button, and R9 checks only Info and the name.

**Fix:** Build blocked Info from the fresh offer, including its reasons. Assert the changed status and reason in R9 and in the component test, with no stale availability or dispatch.

### CR-11: A marketplace action loses its parent catalog

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:652-684`

**Issue:** Every mutation discards the whole stack, treats the root cursor as a Browse or Installed index, and pushes at most one detail page. I opened Marketplaces → marketplace → Browse plugins → plugin, installed, then pressed Escape. The browser jumped to the Marketplaces root. A removal can skip straight to that root. The pin returns via the originating list (`terminal.mjs:3076-3086`), and the README promises one screen per Escape.

**Fix:** Rebuild surviving marketplace and catalog positions by scoped identity using the refreshed records. Restore the nearest surviving row and drop only invalid descendants. Cover install, removal and refusal from the scoped catalog.

### CR-12: The stale-read scenario can finish before the old read

**Severity:** BLOCKER

**File:** `features/lib/plugin-picker.ts:249-256`

**Issue:** K9 opens `lib` before releasing the old `app` lookup (`features/plugin/tui/navigation.feature:49-52`). `waitForPickerSettlement` accepts any completed frame since offset zero, so the already visible `lib` frame passes immediately. Closing the FIFO writer says nothing about whether Pi processed the result. A late overwrite after that assertion can escape the scenario.

**Fix:** Use an observable completion barrier for the old lookup, then verify the newer selection through a fresh interaction. Add a deterministic owner test that resolves A after B opens and prove K9 rejects a stale repaint.

### CR-13: The declaration comparison hides unrelated edits

**Severity:** BLOCKER

**File:** `features/step_definitions/plugin/picker.steps.ts:444-458`

**Issue:** The R5 assertion only looks for `app@tools` anywhere in the target file. It then replaces that file with its previous contents in the comparison map, or drops it entirely. A write that includes the key but drops the marketplace, changes sibling settings or sets the wrong enabled value passes both R5 variants.

**Fix:** Compare the actual parsed target against an independent expected object containing the prior fields and the specific allowed plugin and marketplace changes. Keep other files byte-identical. Inject a dropped sibling while retaining the plugin key.

## Warnings

### WR-01: Long detail text silently displaces the component summary

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:853-876`

**Issue:** At 60×20 a long description fills the room before the component summary is appended. The final slice drops the summary and gives no indication that prose was cut. The pinned detail layout reserves the component row and marks a cut (`terminal.mjs:3647-3653`). This is a visible layout difference on an existing control path.

**Fix:** Reserve space for the summary before wrapping the description. Mark the final clipped line and compare the long detail frame at 60×20.

---

_Reviewed: 2026-12-21T19:19:08Z_

_Reviewer: the agent (gsd-code-reviewer)_

_Depth: standard_
