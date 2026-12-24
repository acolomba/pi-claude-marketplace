---
phase: 06
review: 06-REVIEW.md
titles: json
findings:
  - id: R1-WR-01
    severity: warning
    disposition: fixed
    title: "An update in which one of the skills and commands commits fails keeps a stale fork count, which can hide the `{requires pi-subagents}` marker"
  - id: R1-WR-02
    severity: warning
    disposition: fixed
    title: "A background spawn that a stop or a shutdown ends before the reply leaves its reply listener on the bus"
  - id: R1-WR-03
    severity: warning
    disposition: fixed
    title: "The skills doc says the model can start a forked skill with `run_plugin_command`"
  - id: R1-IN-01
    severity: info
    disposition: fixed
    title: "`registrationOf` reads the registration answer with no guard against a throwing getter"
  - id: R1-IN-02
    severity: info
    disposition: fixed
    title: "A shutdown that arrives while the start hooks run can lose to an answer that settled in the meantime"
  - id: R1-IN-03
    severity: info
    disposition: fixed
    title: "A failed name table read fails a skill read that could still fork"
  - id: R1-IN-04
    severity: info
    disposition: skipped
    title: "The spawn fake answers during the emit, so no unit test covers a reply that never comes"
  - id: R2-WR-04
    severity: warning
    disposition: fixed
    title: "The WR-01 fix changes the `list` and `info` output after a partly failed update, with no cucumber scenario"
  - id: R2-IN-05
    severity: info
    disposition: fixed
    title: "Two new WR-01 tests do not check that the commit they name failed"
  - id: R3-WR-05
    severity: warning
    disposition: fixed
    title: "No unit test fails if the fork count rule ignores the failure of one of its two commits"
  - id: R3-IN-06
    severity: info
    disposition: fixed
    title: "The waiting-lane sentence holds only for a fork with limits"
  - id: R3-IN-07
    severity: info
    disposition: fixed
    title: "The guide says that code in the main process can reach a mark in another process"
  - id: R3-IN-08
    severity: info
    disposition: fixed
    title: "The \"A fork inside a fork\" Status row now contradicts the prose"
  - id: R3-IN-09
    severity: info
    disposition: fixed
    title: "The staged table of the new scenarios names the user's blocking file as a staged skill"
---

# Phase 06 — Code Review Disposition

Three review passes ran. `06-REVIEW.iter1.md` and `06-REVIEW.iter2.md` hold the first two, and `06-REVIEW.md` holds the third. No pass found a critical issue.

| Finding | Commit |
| --- | --- |
| R1-WR-01 | `7ec262cf` |
| R1-WR-02 | `65ceaacd` |
| R1-WR-03 | `185f3c4a` |
| R1-IN-01 | `c6833972` |
| R1-IN-02 | `592a21e7` |
| R1-IN-03 | `c9eb3f9c` |
| R2-WR-04 | `7c22637d` |
| R2-IN-05 | `a5d3a80c` |
| R3-WR-05 | `986e8ba1` |
| R3-IN-06, R3-IN-07, R3-IN-08 | `dcab8309` |
| R3-IN-09 | `c78b2564` |

R1-IN-04 is not fixed, because its claim was wrong: the fake already had a spawn reply that comes later and one that never comes. The second pass confirmed this.

Two further changes came from the security audit and from the last fixer, not from a finding: `5b5de72c` states what each fork lane does when the child entry does not load and repairs the scenario citations of one Status row, and `6e87dc8d` corrects one more sentence of the same kind.

No fourth pass ran. The third round changed two unit cases, three sentences and one table row of the skills guide, and two comments in a feature file. The orchestrator read those changes against the code.
