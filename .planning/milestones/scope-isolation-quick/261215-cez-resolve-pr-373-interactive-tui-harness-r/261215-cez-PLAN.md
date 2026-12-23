---
mode: quick
phase: 261215-cez
plan: "01"
type: execute
wave: 1
depends_on: []
files_modified:
  - features/lib/pi-tui.ts
  - test/architecture/pi-tui-resize.test.ts
  - scripts/tui-verify.mjs
  - docs/interactive-tui-harness.md
  - features/step_definitions/plugin/picker.steps.ts
  - features/plugin/browse.feature
  - test/architecture/pi-tui-pty.test.ts
  - features/lib/pi-tui-pty.py
autonomous: true
requirements: []
estimate:
  tokens: 27000
  raw_tokens: 27000
  tasks: 3
  confidence: low
must_haves:
  truths:
    - Resize acknowledges the PTY dimensions without claiming that unrelated terminal bytes prove a redraw; callers wait for the screen state they need.
    - Opening the picker with an explicit width honors it in both a new and an existing terminal while preserving the current height and session.
    - The EOF test independently proves that the PTY child was alive before EOF and no longer exists after bridge shutdown.
    - The combined fixes pass the focused regressions and the full repository check.
  artifacts:
    - path: test/architecture/pi-tui-resize.test.ts
      provides: Controlled bridge ordering and acknowledgment regression cases.
    - path: features/plugin/browse.feature
      provides: A real-Pi scenario for an explicit picker width on a reused session.
    - path: test/architecture/pi-tui-pty.test.ts
      provides: An independently observed child-process termination assertion.
  key_links:
    - from: features/lib/pi-tui.ts
      to: features/lib/pi-tui-pty.py
      via: resize request and PTY acknowledgment; redraw is a separate observable screen state.
    - from: features/step_definitions/plugin/picker.steps.ts
      to: features/lib/pi-tui.ts
      via: resize the existing session using requested columns and its current rows before opening the picker.
    - from: test/architecture/pi-tui-pty.test.ts
      to: features/lib/pi-tui-pty.py
      via: extract the bridge-reported child PID and independently probe its lifecycle across stdin EOF.
---

<objective>
Resolve the three review findings on PR #373 without changing product behavior. Keep the interactive harness usable with a real Pi and make its tests distinguish PTY acknowledgment, application redraw, and child termination.

Output: the focused fixes, discriminating regressions, and updated harness instructions on the existing `features/interactive-tui-harness` branch.
</objective>

<execution_context>
Read `.agents/skills/local-verification/SKILL.md` and its command and gate rules, `.agents/skills/typescript-style/SKILL.md`, `.agents/skills/typescript-unit-tests/SKILL.md`, and `.agents/skills/cucumber/SKILL.md`, including the rules each invokes for the files changed. Follow the original quick plan `.planning/quick/261214-wz2-build-and-verify-an-agent-operated-inter/261214-wz2-PLAN.md`. Trace callers before changing a function.

Isolation was resolved as orchestrator-worktree, then fell back to sequential execution in the current worktree. Run the tasks in the listed order. Each batch owner changes only its assigned files and does not commit; the root orchestrator owns the combined checks and commit under the babysit workflow. Do not revert another owner's edits. Record each focused check and the final combined-tree check, including failures and retries.
</execution_context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Give resize an honest acknowledgment contract and wait for a visible frame</name>
  <files>features/lib/pi-tui.ts, test/architecture/pi-tui-resize.test.ts, scripts/tui-verify.mjs, docs/interactive-tui-harness.md</files>
  <behavior>
    - A resize with a matching bridge acknowledgment completes even if the application emits no later terminal bytes; it preserves validation and same-size no-op behavior.
    - Queued old output and an acknowledgment do not stand in for a redraw: a separate wait for a distinctive new screen stays pending until the controlled child produces that screen.
    - The real-Pi verification journey observes a screen state caused by an action after resize before capturing the resized browser; old rows clipped by the emulator cannot satisfy that wait.
  </behavior>
  <action>First add an architecture regression that drives the public `PiTuiSession.start` API with a temporary, controlled stand-in for the `python3` bridge selected through the session's PATH. Give it an isolated sandbox and deterministic stdin/stdout/stderr coordination: it reports readiness, acknowledges a resize without output, can deliver previously queued bytes separately, and withholds a distinctive new frame until explicitly released. Assert the acknowledgment-only case resolves within a bounded deadline and the screen wait cannot resolve before the new frame. Demonstrate the acknowledgment-only case fails against the current code. Do not expose private internals or a test-only production API; clean up the process group and temporary files on every path.

  Change `PiTuiSession.resize(columns, rows)` to validate and resize the emulator, send the bridge request, and wait for the matching acknowledgment only. Remove any output-count condition and update its documentation: a PTY acknowledgment does not imply the application has redrawn. Keep the same-size no-op, error handling, and event recording. Inspect every resize caller: `scripts/tui-harness.mjs` already exposes a separate screen wait; keep that contract and document that the wait must name a distinctive state that was not already visible. `scripts/tui-verify.mjs` must stop treating a width-only border after shrinking as proof: the old wider border can be clipped to the target width. After resizing its browser, move the focus to a different known row and wait for the new selection, then restore focus and wait for that distinct selection before the existing capture; retain the subsequent focus and install checks. Update the harness guide to say resize returns on PTY acknowledgment and a caller must wait for a screen state that proves its own requested transition before inspecting or capturing it.</action>
  <verify>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-tui-resize.test.ts</automated>
  </verify>
  <done>Acknowledgment alone resolves resize, the controlled stale-output case cannot satisfy a distinct screen wait, and the real-Pi screenshot journey has a discriminating post-resize observation. The guide describes the same contract.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Honor the requested picker width in a reused terminal</name>
  <files>features/step_definitions/plugin/picker.steps.ts, features/plugin/browse.feature</files>
  <behavior>
    - A picker opened with an explicit width on an existing session uses that width and keeps the existing row count and session.
    - A newly started picker still gets the requested width, and omitting width on a reused session leaves its dimensions unchanged.
  </behavior>
  <action>First add the real-Pi Cucumber scenario `The plugin picker uses its requested width in a running terminal` in `features/plugin/browse.feature`. Start a terminal by running a local marketplace command, check its visible result, resize it to 80 columns and 24 rows, then open the picker with an explicit 240-column width and verify the picker rows and the resulting 240-by-24 dimensions. Cancel the picker, reopen it without a width, and assert that the 240-by-24 dimensions remain. Register a short picker-specific Then step in the owned step module which reads the session snapshot and asserts both dimensions. The scenario must fail with the current helper, whose existing-session branch ignores `columns`; use no public network and keep the world's existing teardown. Add the same dimension assertion to the existing fresh-session 240-column scenario with its default height.

  Update `openPickerInTerminal` so a newly started session receives the requested width as before; if a session already exists and `columns` is supplied, read its current snapshot, call `resize(columns, snapshot.rows)`, and only then open the picker on that same session. When `columns` is absent, do not resize. `openPicker` waits for its newly opened screen, so its wait supplies the screen-state evidence after the acknowledgment. In the existing resized-browser scenario, do not assert a potentially stale screen immediately after shrinking: perform the picker transition and wait for its distinct next screen before checking rows and completing the install. Keep all table comparisons complete and scenario steps user-visible.</action>
  <verify>
    <automated>npx cucumber-js --profile adapter --name 'The plugin picker uses its requested width in a running terminal' && npx cucumber-js --profile builtin --name 'The plugin picker uses its requested width in a running terminal'</automated>
  </verify>
  <done>The new scenario fails without the reuse fix and passes in both profiles. Existing and new sessions honor explicit widths, omitted widths do not trigger a resize, and picker operations preserve the session and current terminal height.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: Prove the PTY child terminates on bridge EOF</name>
  <files>test/architecture/pi-tui-pty.test.ts</files>
  <behavior>
    - The real PTY child PID reported by the bridge exists before stdin EOF and is absent after bridge shutdown, independently of the bridge's close event.
    - Removing the bridge's EOF child termination makes this test fail or hit its bounded timeout; cleanup cannot leave the child or bridge running.
  </behavior>
  <action>Strengthen the existing real-PTY architecture test. Capture and parse the child's PID from the bridge readiness message on stderr, assert that PID is alive after the child has started, close the bridge's stdin, and after the bridge closes independently probe that PID and require the process-not-found result. Keep the existing Unicode input and real PTY size assertions. Bound all waits and retain process-group cleanup even on timeout or assertion failure; close any added readers. Check the regression by temporarily disabling the EOF child-termination action and observing this test fail or time out, then restore the implementation. Do not change the bridge merely to make the assertion convenient.</action>
  <verify>
    <automated>node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-tui-pty.test.ts</automated>
  </verify>
  <done>The test proves the independently identified child existed before EOF and is gone afterward, retains the prior PTY input and resize assertions, and fails when EOF termination is broken.</done>
</task>

</tasks>

<review_followup>
Large framed input can deadlock when the PTY child echoes while reading: a blocking PTY write prevents the bridge from draining output. Queue PTY input and use write readiness and partial writes while continuing to relay output. Add a bounded large bidirectional regression that fails against the original bridge, and retain EOF termination and request order.
</review_followup>

<threat_model>
## Trust boundaries

The harness drives disposable child processes and accepts local control messages. The tests create a fake bridge executable and temporary homes; the real bridge controls a PTY child.

## STRIDE threat register

| Threat ID | Category | Component | Severity | Disposition | Mitigation plan |
| --- | --- | --- | --- | --- | --- |
| T-CEZ-01 | Denial of service | Bridge and PTY child lifecycle | medium | mitigate | Bound waits, keep process-group cleanup on every test path, and independently verify EOF terminates the real child. |
| T-CEZ-02 | Tampering | Controlled fake bridge and PATH | low | mitigate | Restrict the stand-in and PATH to the test-owned temporary sandbox; delete them at teardown and never modify the developer's home. |
| T-CEZ-03 | Tampering | Resize/output ordering | low | mitigate | Treat the bridge acknowledgment only as evidence of PTY dimensions; require a distinctive screen state before dependent assertions and captures. |
| T-CEZ-SC | Tampering | Package installation | low | accept | This repair adds no dependencies or install task; existing repository dependencies and peer setup remain unchanged. |
</threat_model>

<verification>
Run the three focused commands after their owners finish. Run `npm run test:tui` for the changed screenshot journey; report any missing Chromium dependency as a failure to verify, not as a pass. Then run `npm run check` once on the combined tree before the root orchestrator commits; this includes both Cucumber profiles and the repository's static, architecture, integration, and coverage gates. A hook pass does not replace that gate. Apply normal pre-commit hooks and record the final commit and hook outcome. Reuse a passing full result only for unchanged inputs under the local-verification gate rules.
</verification>

<source_audit>
This quick repair has no phase ROADMAP requirement IDs, CONTEXT decisions, external API, database schema, or new package. The authorized review findings map directly to Tasks 1 (cross-stream redraw race), 2 (reused-session width), and 3 (independent child termination). The original quick plan's real-Pi journey and artifact behavior remain covered. The assumption-delta scan skipped because this quick ID is not a roadmap phase; no assumption change is inferred from that skip.
</source_audit>

<success_criteria>
All three review findings have discriminating regression evidence, every affected resize consumer observes the clarified contract, and the full combined-tree check passes. The root orchestrator retains ownership of the commit and PR follow-up.
</success_criteria>

<output>
The root orchestrator records the outcome in the quick-task summary, including `## Threat Flags`, and continues the authorized PR review workflow.
</output>
