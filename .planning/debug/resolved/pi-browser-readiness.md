---
status: resolved
trigger: Wait for the requested Pi browser frame after an editor redraw.
created: 2026-12-21
updated: 2026-12-31T15:02:35Z
---

## Current Focus

The browser redraw race was fixed in `453b4c2e5`. The maintainer agreed to close this issue separately from [project startup latency](../pi-startup-latency.md). The final picker architecture run passed all 224 tests, including editor echo and missing browser. Startup before command dispatch remains under investigation.

### Browser redraw checkpoint (2026-12-21)

reasoning_checkpoint:
  hypothesis: A non-busy editor redraw can precede the requested overlay. The harness accepts it after a pause because it never requires that overlay in the wait.
  confirming_evidence:
    - Two real premature assertions after normal Pi readiness at three workers.
    - Deterministic editor redraw reproduces the assertion. Blank and repeated frames also end other waits early.
  falsification_test: The old driver would continue past the editor echo or an unchanged redraw until the target appeared.
  fix_rationale: Require a parsed synchronized frame after the input with the browser header and footer and no pending notice. Require visible navigation or a return to the editor for keys.
  blind_spots: A key that leaves the screen identical may need separate treatment. The installed Pi wraps frames in synchronized output sequences. Host load during the original run cannot be reconstructed.
  candidate_causes:
    - code - any output satisfies the response predicate
    - environment - scheduling gaps can exceed the quiet window and the separate startup budget
  and_gate: Yes for premature assertions. An intermediate redraw plus a gap in output can trigger the weak predicate. The separate startup timeouts precede any command.

## Symptoms

expected: Pi tests reliably wait for the interactive terminal and then the browser before checking it or sending another action.
actual: The adapter profile failed 15 of 77 scenarios at three workers, then passed all 77 at two. The builtin profile passed both scenarios.
errors: Ten Pi TUI readiness timeouts after 15000 ms, eight reporting only the PTY marker and two already showing Pi output. Five failures in currentPickerScreen via openPicker. See tmp/tui-split/adapter.log and adapter.ndjson plus adapter-retry.ndjson.
timeline: Observed on 2026-12-21 while moving the original scenarios without changing their steps. The successful two-worker baseline is archived in tmp/tui-evidence/01-05/first-test-evidence.tar.gz.
reproduction: npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 3 --order random:31812. Use isolated homes, canonical TMPDIR, real local test servers. Varies with load.

## Eliminated

- hypothesis: One worker with stale trust
  evidence: All three failed in overlapping intervals and recovered. The terminal is a new child per scenario.
  timestamp: 2026-12-21T14:20:02Z

- hypothesis: All navigation changes plain text
  evidence: The uninstall confirmation uses the inverse style on the selected label.
  timestamp: 2026-12-21T14:27:46Z

## Evidence

- timestamp: 2026-12-21T14:19:07Z
  checked: Local debug knowledge base (MemPalace absent)
  found: adapter-profile-parallel-flakes traced order-dependent failures to trust cached in a shared RPC Pi. Replacement on trust decisions was the guard.
  implication: Test whether failures depend on a worker or an earlier scenario first. SBFL skipped due to flaky timing and no per-scenario coverage.

- timestamp: 2026-12-21T14:20:02Z
  checked: Worker timings from tmp/tui-split/adapter.ndjson
  found: Failures affected all workers, starting at positions 14,14,10. First 27 observed opens took 0.92-2.05 s. All 15 failures began 68-281 s into the run. The last nine opens took 0.97-1.39 s. Two-worker retry also had outliers at 9.81 and 13.14 s.
  implication: Open durations include both startup and browser command. Load correlates with failures. The logs do not identify its source.

- timestamp: 2026-12-21T14:20:02Z
  checked: features/lib/pi-tui.ts and features/support/world.ts
  found: Each new terminal starts a fresh child. Normal startup requires a bridge marker and the no-model warning. Eight timeouts show only a marker, two show Pi without that warning.
  implication: All ten are before the browser command. The shared RPC child is separate.

- timestamp: 2026-12-21T14:20:02Z
  checked: features/lib/plugin-picker.ts and waitForScreen
  found: The driver accepts any output without Working… followed by 250 ms of silence. Screen parsing is asynchronous.
  implication: This permits an earlier Pi redraw to win before the browser. Ordering hazard, no circular wait or shared lock.

- timestamp: 2026-12-21T14:25:08Z
  checked: Instrumented three-worker terminal sessions, tmp/pi-browser-readiness/{mixed,compare,timing}.ndjson
  found: First run reproduced two premature openPicker assertions after ready startups at ~13 s and one Pi readiness timeout. Mixed sample of 12 passed. Concurrent search, browse, search startups measured 5422, 5607, 5647 ms and finished the same millisecond. Subsequent nine measured 746-977 ms.
  implication: Slow starts affect other terminal steps too. A load average above 14 on ten cores during the reproduction supports scheduling pressure. No host counters from the earlier run identify a specific cause.

- timestamp: 2026-12-21T14:25:08Z
  checked: Pi 1.9.1 fullscreen renderer and PluginBrowser.render
  found: Pi encloses redraws in synchronized output markers CSI ?2026h and CSI ?2026l. Browser.inspect and submit can show Working… before rendering content. Dismissal restores the Pi editor.
  implication: Wait on a complete parsed redraw and the required screen. Ignored inputs can produce no output.

- timestamp: 2026-12-21T14:25:44Z
  checked: Architecture regression with deterministic redraws on 4b51f9eac
  found: 0/5 passed. The editor echo produced exactly the currentPickerScreen assertion from the log. A repeated frame finished Enter, and a blank screen finished Escape and pending read settlement.
  implication: The quiet interval and absence of Working… do not establish a completed transition.

- timestamp: 2026-12-21T14:26:16Z
  checked: Initial fix and architecture regression
  found: All five test cases passed on Node v26.15.1.
  implication: Exercise real independent scenarios and verify side effects before accepting.

- timestamp: 2026-12-21T14:27:46Z
  checked: Original three-worker run, in progress
  found: Right on the uninstall confirmation timed out with both Cancel and Uninstall visible. In PluginBrowser.body the text stays fixed and the theme inverts one of two labels.
  implication: Text-only comparison cannot detect focus shown by styling. Check the synchronized frame for the changed choice.

- timestamp: 2026-12-21T14:28:54Z
  checked: Initial three-worker adapter run and focused uninstall replay
  found: 75/77 passed. Enter on a list without selectable items and Right on an uninstall choice both timed out. The latter reproduced at one worker. The raw synchronized frame contained only the cursor hide sequence.
  implication: For these cases Pi emits a complete post-input frame with no changed text. Continue to require a post-input frame.

- timestamp: 2026-12-21T14:29:14Z
  checked: New boundary cases
  found: Both text-preserving transitions failed before the refinement. A stale open browser without output was rejected correctly.
  implication: Keep the mark and the synchronized-frame guard on every key.

- timestamp: 2026-12-21T14:29:57Z
  checked: Terminal resize path
  found: The PTY acknowledges a resize immediately after SIGWINCH. Pi does a synchronized full redraw on a size change. The clipped-names scenario sends Down immediately after resizing.
  implication: A resize can be mistaken for the Down response unless the step waits for the full redraw. Preserve the acknowledgement-only API for callers that need it.

- timestamp: 2026-12-21T14:30:38Z
  checked: Cucumber resize and browser assertions
  found: The resize step and picker reopen now request a full synchronized screen clear after PTY acknowledgement. The other callers keep the old acknowledgement contract.
  implication: Assertions can compare the resulting screen directly, and a following key starts after resize. An intentional ignored-input negative check still has a bounded observation window.

- timestamp: 2026-12-21T14:31:49Z
  checked: Catalog description boundary
  found: A new deterministic test with a plugin description containing just Working… failed because the predicate searched all lines. PluginBrowser.render always places the progress message directly above three footer lines.
  implication: Require the progress message on its own row for both pending and non-busy waits.

- timestamp: 2026-12-21T14:32:08Z
  checked: First passing original seed and narrowed pending check
  found: Before narrowing the progress check, 77/77 adapter scenarios and 1528/1528 steps passed in 60.91 s at three workers. All nine deterministic cases pass with the narrowed indicator.
  implication: Repeat the real run at the final source state.

- timestamp: 2026-12-21T14:32:26Z
  checked: Guardrail counterfactual
  found: A temporary stash restricted to the four tracked harness files restored the original implementation. Seven of nine cases failed. Popping the stash restored exactly the previous diff, and all nine passed.
  implication: The two additional boundary cases guard the text-preserving navigation behavior. No Stryker binary or configuration is available.

- timestamp: 2026-12-21T14:33:32Z
  checked: Original adapter seed on final progress-row change
  found: With canonical TMPDIR on macOS and Node v26.15.1, npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 3 --order random:31812 passed 77/77, 1528/1528 in 56.981 s. Pre-commit fixers passed on the five paths.
  implication: New output criteria work against the original scenario order and worker count.

- timestamp: 2026-12-21T14:34:23Z
  checked: Builtin browser profile
  found: npm run test:cucumber:profile -- --profile builtin features/plugin/tui --parallel 3 --order random:31812 passed 2/2, 31/31 in 23.244 s.
  implication: Both real profiles pass for the changed harness.

- timestamp: 2026-12-21T14:34:57Z
  checked: First commit hook attempt
  found: Typecheck, workflows, formatting, pairing and check:features passed. ESLint required two blank lines in the fake. Fallow flagged the private PickerTerminal in three exported signatures. No commit created.
  implication: Expose the narrow driver contract and statically check the fake against it.

- timestamp: 2026-12-21T14:35:55Z
  checked: Final pre-commit fixers and git commit
  found: Second attempt passed all normal hooks including npm run check:commit and gitlint. Commit 453b4c2e5 contains only the five test files.
  implication: Final differences from the previous passing run are a type-only port export, an explicit satisfies check and formatting in test code.

- timestamp: 2026-12-21T14:37:03Z
  checked: Committed adapter and adjacent architecture cases
  found: At 453b4c2e5, npm run test:cucumber:profile -- --profile adapter features/plugin/tui --parallel 3 --order random:31812 passed 77 scenarios and 1528 steps in 57.017 s. node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/plugin-picker.test.ts test/architecture/pi-tui-*.test.ts passed 36/36 with no skips.
  implication: Current HEAD passes both the original browser run and the existing terminal emulator, bridge, resize, and notice tests.

- timestamp: 2026-12-21T14:37:30Z
  checked: Committed builtin profile
  found: At 453b4c2e5, npm run test:cucumber:profile -- --profile builtin features/plugin/tui --parallel 3 --order random:31812 passed 2 scenarios and 31 steps in 7.925 s. Exit status 0.
  implication: Both profiles passed with real local test servers, canonical TMPDIR and isolated Pi homes. The full repository check was outside this focused debug task.

## Resolution

root_cause: Pi can redraw the editor before opening the browser. The test driver treated any output without Working… followed by 250 ms of silence as the requested screen. A partial frame or unrelated repaint could therefore complete the wait. Startup timeouts occurred before any browser input. In controlled Linux trials, CPU contention delayed fresh Pi children with a warm cache, and an empty Jiti cache forced costly TypeScript compilation. Both delayed the warning itself. The original macOS run lacks the measurements to identify which cause, if either, applied.
fix: Wait for complete synchronized frames after input and resizing. Require the expected browser or editor state, and read Working… only at the browser feedback row.
verification:
  commit: 453b4c2e5
  scope: Automated verification only. No human acceptance test or full repository check was recorded.
  environment: macOS arm64, Node v26.15.1, Pi 1.9.1, canonical TMPDIR
  target_test: { result: pass, cases: 9 }
  mutation_check: { result: skipped, reason_if_skipped: Stryker unavailable and not configured }
  no_op_deletion: { result: pass, deletion_justified_by_rca: true }
  adjacent_tests:
    result: pass
    suites_run:
      - npm run check:commit via normal hooks
      - Browser and terminal architecture tests 36/36
      - Adapter browser 77/77 at three workers and seed 31812
      - Builtin browser 2/2 at three workers and seed 31812
  revert_and_reconfirm: { result: pass, bug_returned_on_revert: true, fixed_on_reapply: true }
  guardrail_verdict: accepted
  limitations: This change leaves Pi startup, its 15 s deadline and concurrency unchanged. Severe host delays can still cause startup failures. The driver depends on Pi synchronized output, the browser feedback row and Pi editor dividers. Intentionally ignored input retains a bounded negative observation window because Pi can omit its redraw.
files_changed: [features/lib/pi-tui.ts, features/lib/plugin-picker.ts, features/step_definitions/command.steps.ts, features/step_definitions/plugin/picker.steps.ts, test/architecture/plugin-picker.test.ts]
oracle_type: specified

## Prevention

The driver accepted an editor redraw because it treated 250 ms of silence after output without `Working…` as proof that the browser was ready. When the browser took longer to draw, the test inspected the editor. The old wait needed both an intermediate redraw and a long enough pause to fail this way.

The ten startup timeouts occurred before the driver sent a browser command. In a separate measurement, two search sessions and a browser session all took about 5.5 s to start. The logs did not identify what delayed Pi. The fix left the 15 s startup deadline and worker count unchanged.

why_not_caught: The real terminal scenarios depended on the timing of Pi redraws. No test forced an editor redraw before a busy browser and then a ready browser.

recurrence_guard: In `test/architecture/plugin-picker.test.ts`, the `openPicker` test `waits through an editor echo and a busy browser` reproduced that sequence. The companion test `times out if the command never opens the browser` covered a missing browser.
