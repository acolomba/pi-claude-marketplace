---
status: resolved
trigger: "go ahead, fix the failing test and resume the dependabot merges once main is green"
created: 2027-01-01
updated: 2027-01-01T10:32:49Z
---

## Current Focus

known_pattern_candidate: pi-browser-readiness — editor echo can arrive before the requested screen
bug_class: concurrency
verification_scope: The orchestrator accepted the automated reproduction and focused checks. There was no separate manual verification.
hypothesis: Confirmed under forced delay. The form closes before the write and the disk assertion can run first under load.
candidate_causes: [code - waits for form closure alone, environment - scheduling delay, data - stale install heading]
and_gate: A delayed save and a wait that can end before it finishes.
test: Focused feature on both profiles and delayed-save reproduction passed.
expecting: The parent owns the Linux and CI checks outside this focused verification.
next_action: The orchestrator will run the wider checks and verify CI before resuming merges.
reasoning_checkpoint:
  hypothesis: Form closure allows the test to read before save completion.
  confirming_evidence:
    - Delaying only the save reproduced the original assertion at config.steps.ts:375.
    - The existing terminal step matched the earlier install heading and failed before the configured message arrived.
  falsification_test: Seeing the configured result but an old file in the delayed run would contradict this explanation.
  fix_rationale: Configure emits the configured result only after saving. Require it before reading the file.
  blind_spots: CI lacks a timing trace. The forced delay reproduces the interleaving locally.
  candidate_causes:
    - Code waits for form closure without awaiting confirmation.
    - Environment can delay a save past the quiet period.
    - Data includes an earlier notice with the same heading.
  and_gate: Yes. Early completion and an outstanding save together allow the stale read. The earlier header affects the first-line workaround.

## Symptoms

expected: Configure saves the name Wren in pluginConfigs.
actual: The user configuration lists the demo plugin but has no pluginConfigs.
errors: Assertion at config.steps.ts:375 in GitHub Actions job 164380685223.
reproduction: Run features/plugin/install-options.feature:53 with the adapter profile.
started: Intermittent failure on main at 9b8182b7b after passing PR checks.

## Eliminated

- hypothesis: A previous scenario must have poisoned project trust or left a malformed fixture.
  evidence: The fresh single-scenario run failed identically when only the time before save changed.
  timestamp: 2027-01-01T10:27:59Z

## Evidence

- timestamp: 2027-01-01T10:25:37Z
  checked: Debug knowledge base (MemPalace unavailable).
  found: The pi-browser-readiness entry reports a premature terminal wait after editor echo. The adapter-profile-parallel-flakes entry describes a shared project trust cache.
  implication: Check screen identity first and isolate the user-scope scenario from worker reuse.
- timestamp: 2027-01-01T10:27:00Z
  checked: install-options.feature:53, option-fields.steps.ts, config.steps.ts and the configure call chain on 9b8182b7b.
  found: The step verifies the exact form, sends Enter, waits for 150 ms of quiet and the absence of Configure, then reads the config once. option-session.ts closes the form before save(). configurePlugin awaits savePluginOptions before sending a configured row.
  implication: A complete earlier file is consistent with an order violation. There is no evidence of a partial write or a deadlock. SBFL skipped as this intermittent Cucumber failure has no per-test coverage.
- timestamp: 2027-01-01T10:27:00Z
  checked: Existing terminal step in command.steps.ts and configure.feature.
  found: The step waits for the first line and compares the latest whole notice after a quiet period. The earlier install shares the first line with configure.
  implication: Test the repeated heading with a delay longer than that quiet period.
- timestamp: 2027-01-01T10:27:36Z
  checked: TMPDIR=/private/tmp/opts.QgfciT NODE_OPTIONS=--max-old-space-size=8192 npm run test:cucumber:profile -- --profile adapter features/plugin/install-options.feature:53 on Node v26.15.1.
  found: The npm registry was unavailable in the sandbox. The escalated retry installed the declared optional peers and passed the unmodified scenario (17 steps, seed 190721).
  implication: The fixture and expected key can succeed.
- timestamp: 2027-01-01T10:27:59Z
  checked: Same adapter scenario with --parallel 1 and a temporary 2000 ms wait before savePluginOptions, seed 690791.
  found: The first 16 steps passed. The last step failed at config.steps.ts:375 with claude-plugins.json has no pluginConfigs and demo@fixtures still present under plugins.
  implication: Waiting for the overlay to close permits the exact reported stale read.
- timestamp: 2027-01-01T10:28:55Z
  checked: Added a diagnostic full-result step before reading the file, same two-second delay, adapter seed 75894.
  found: The existing terminal step saw the previous installed row under the same marketplace heading and failed at command.steps.ts:488 before the save completed.
  implication: The heading alone cannot identify command completion.
- timestamp: 2027-01-01T10:29:24Z
  checked: Delayed Wren run with the full terminal check and the new wait, adapter seed 745789.
  found: All 18 steps passed with the same two-second delay.
  implication: The configured notice and file both arrive after the editor closes.
- timestamp: 2027-01-01T10:29:40Z
  checked: Removed the two new test checks and kept the same temporary delay, adapter seed 511298.
  found: The same missing pluginConfigs assertion recurred at config.steps.ts:375.
  implication: The checks distinguish a successful but incomplete save from command completion.
- timestamp: 2027-01-01T10:30:08Z
  checked: Reapplied the Wren fix and ran the four form saves under the same delay, adapter seed 390118.
  found: Wren passed. The three project installations (Robin, required choice and boolean, empty default) all reached the same file read before the user file was created.
  implication: These three neighboring scenarios in the same feature need the same wait before the existing file assertion.
- timestamp: 2027-01-01T10:30:28Z
  checked: Four isolated form saves with the two-second delay in place and all four result checks, adapter seed 737211.
  found: All 4 scenarios and 63 steps passed.
  implication: The same completion condition protects the user installation and all three project installations.
- timestamp: 2027-01-01T10:30:54Z
  checked: Removed the delay. git diff --exit-code -- extensions and git diff --check both returned 0. On Node v26.15.1 and 9b8182b7b with feature blob d61b49ebd and step blob 9420d43a4, ran TMPDIR=/private/tmp/opts.QgfciT NODE_OPTIONS=--max-old-space-size=8192 npm run test:cucumber:profile -- --profile builtin features/plugin/install-options.feature --parallel 2.
  found: Exit 0, seed 23104. All 3 selected scenarios and 49 steps passed.
  implication: The builtin profile selects the MCP scenarios in this feature. The typed form scenarios run under adapter.
- timestamp: 2027-01-01T10:31:20Z
  checked: TMPDIR=/private/tmp/opts.QgfciT NODE_OPTIONS=--max-old-space-size=8192 npm run test:cucumber:profile -- --profile adapter features/plugin/install-options.feature --parallel 4 on the same inputs.
  found: Exit 0, seed 774934. All 51 selected scenarios and 683 steps passed.
  implication: Both profiles passed with the original product code. The parent owns the additional affected terminal scenarios and gates.
- timestamp: 2027-01-01T10:32:20Z
  checked: Automated verification checkpoint.
  found: The parent accepted all four delayed saves and the two focused profile runs. Linux and CI checks remain with the parent.
  implication: The test failure is resolved in the focused runs. The wider checks are tracked separately.

## Resolution

root_cause: The scenarios treated overlay dismissal as completion when asynchronous saves could still be pending. A heading alone can match the earlier install notice.
oracle_type: specified
reproduction: Add a temporary 2-second await before savePluginOptions in configurePlugin and run the isolated adapter scenario at original line 53 (line 60 after the changes) with --parallel 1.
fix: The four affected scenarios require the full configured notice. The terminal step waits for its current text before repeating the equality check once the screen settles. Exact file checks remain.
files_changed: [features/plugin/install-options.feature, features/step_definitions/command.steps.ts]
verification:
  target_test: { result: pass }
  mutation_check: { result: skipped, reason_if_skipped: Stryker unavailable. The old first-line wait failed the delayed test. }
  no_op_deletion: { result: pass, deletion_justified_by_rca: false }
  adjacent_tests: { result: pass, suites_run: [install-options adapter, install-options builtin] }
  revert_and_reconfirm: { result: pass, bug_returned_on_revert: true, fixed_on_reapply: true }
  guardrail_verdict: accepted

## Prevention

Terminal quiet and a closed form can precede a completed save. A fast write usually hid the gap. The four save scenarios now check the complete configured notice before they read the file. The terminal step compares the full notice again after the screen settles.
