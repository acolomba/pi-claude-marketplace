---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The gate compares no exit row and no matcher row with the events of the code"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "The row about credential variables claims the `url`, and no scenario tests the `url`"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "`hook.behavior.session-end-time-limit` is `shipped`, and its own note says that nothing measures it"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "`hook.behavior.prompt-and-agent-hooks-in-parallel` cites a scenario without an agent hook"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "`skill.behavior.hooks-size-limit` claims two limits, and the scenario tests one"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "The new scenario for `parallel` and `budget` passes with a sequential `parallel` and a constant `budget`"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "Four workflow rows speak of the progress view, and the scenario reads only the prompt of the agents"
  - id: WR-08
    severity: warning
    disposition: fixed
    title: "The new `inherit` scenario passes when the workflow engine ignores the plugin's agent"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "What a pass of the gate does not say"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "The `CLAUDE_CONFIG_DIR` scenario only shows a read that fails"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "`hook.behavior.types-for-each-event` cites no scenario for its own example"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "Two rows whose scenario cannot tell the whole claim"
  - id: IN-05
    severity: info
    disposition: deferred
    title: "The new note about tool restrictions gives no way out"
  - id: IN-06
    severity: info
    disposition: fixed
    title: "Small faults in changed comments"
  - id: IN-07
    severity: info
    disposition: fixed
    title: "A scenario in the wrong file, and givens that nothing uses"
  - id: IN-08
    severity: info
    disposition: fixed
    title: "The limits of the row sample"
---

# Phase 2 -- what became of the review findings

The files `02-FIX-A.md`, `02-FIX-B.md`, and `02-FIX-C.md` say for each finding what changed and in which commit. They also hold one line for each of the 85 rows that a full reading of all 563 rows that work found wanting (IN-08).

| Finding | Where |
| --- | --- |
| WR-01, WR-03, WR-04, IN-01, IN-03, IN-04 (first half), IN-06, IN-07 (second half) | `02-FIX-A.md` |
| WR-05, WR-06, WR-07, WR-08, IN-04 (second half), IN-07 (first half) | `02-FIX-B.md` |
| WR-02, IN-02 | `02-FIX-C.md` |
| IN-08 | All three files: four readers compared each of the 563 rows with its scenarios |

- **IN-05** waits for the maintainer. The text of the note about tool restrictions is a question of the file of questionable decisions (Q12), and phase 2 changes no more of it.
- **IN-06:** the debug line of `wire-protocol.ts` stays until PHRN-11, which changes what it says.
- **WR-07:** a step now reads the phases and the labels from the progress entries of the engine. No scenario shows the view on the screen, and the rows say so.
