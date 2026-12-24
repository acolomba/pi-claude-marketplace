---
phase: 03
review: 03-REVIEW.md
titles: json
findings:
  - id: R1-CR-01
    severity: critical
    disposition: fixed
    title: "A message typed during the 5-second wait drops the current prompt's UserPromptSubmit context"
  - id: R1-WR-01
    severity: warning
    disposition: fixed
    title: "A switch that starts no run keeps the previous switch's text in the slot"
  - id: R1-WR-02
    severity: warning
    disposition: fixed
    title: "A hook that does not end makes every later prompt wait 5 seconds, for as long as the hook's own timeout"
  - id: R1-WR-03
    severity: warning
    disposition: fixed
    title: "The rule that a slot run never rejects is not stated and not enforced, and a rejection would throw in `before_agent_start` and leave an unhandled rejection"
  - id: R1-WR-04
    severity: warning
    disposition: fixed
    title: "A plugin's PostModelSwitch regular expression is run at every hooks parse and inside `model_select`, so a catastrophic pattern hangs Pi"
  - id: R1-IN-01
    severity: info
    disposition: fixed
    title: "Comments that no longer match the code"
  - id: R1-IN-02
    severity: info
    disposition: fixed
    title: "Test titles cite the wrong requirement"
  - id: R1-IN-03
    severity: info
    disposition: fixed
    title: "`docs/hooks-compatibility.md` says the second run \"carries the text\" without a condition"
  - id: R1-IN-04
    severity: info
    disposition: fixed
    title: "`claude-hooks-vs-pi-events.md` contradicts itself about `model_select`"
  - id: R1-IN-05
    severity: info
    disposition: fixed
    title: "`promptCacheWarm` gives a definite answer from a timestamp it cannot read"
  - id: R1-IN-06
    severity: info
    disposition: fixed
    title: "On a resume, `prompt_cache_warm` reads the startup-default model, which the project's own probe contradicts"
  - id: R1-IN-07
    severity: info
    disposition: fixed
    title: "The `closed-set` rule and the key set of `NON_TOOL_EVENT_CLOSED_SETS` are still linked only by a cast"
  - id: R1-IN-08
    severity: info
    disposition: fixed
    title: "Generality without instantiation: `MatcherMismatchedHook[\"event\"]` is a mapped type over one event, and its only consumer ignores the event"
  - id: R1-IN-09
    severity: info
    disposition: fixed
    title: "The model-switch module reads `process.env` directly, so the tests change the global environment"
  - id: R2-WR-01
    severity: warning
    disposition: fixed
    title: "The load still tests every installed plugin's PostModelSwitch patterns, with no limit on the total time"
  - id: R2-IN-01
    severity: info
    disposition: fixed
    title: "Whether a regular-expression matcher gets its reason now depends on wall-clock time"
  - id: R2-IN-02
    severity: info
    disposition: fixed
    title: "The options type of the model-switch handlers is written out three times"
---

# Phase 3: Review disposition

The review ran two passes. `R1-` names a finding of the first pass and `R2-` one of the second (`WR2-01` is `R2-WR-01`). All 17 findings are fixed, and `03-REVIEW-FIX.md` holds the commits. R1-WR-04 was fixed in two steps: the second pass kept the rest of it open as R2-WR-01. R1-IN-06 changed no code: the evidence file now names the doubt.

No third review pass ran. The security audit read the code after the second fix round and found T-03-27, which a third fix round closed (`443f0096`). It reverses one choice of R2-IN-01: a failed pattern test is now "no verdict", not a thrown error.
