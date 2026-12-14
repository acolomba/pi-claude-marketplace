---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "`apply`'s dependency install drops each non-root member's `{hook type mismatch}` (and `{orphan rewake}`)"
  - id: IN-01
    severity: info
    disposition: deferred
    title: "The reinstall row and import's install row never show `{hook type mismatch}`"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "A code comment states an upstream refusal that the evidence does not show"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "A mismatched-only group under an unusable matcher still makes the plugin `partially-available`"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "`ledgerHookReasons` says the update row uses it, but the update row does not; the reason order is spelled in six places"
  - id: IN-05
    severity: info
    disposition: deferred
    title: "`routeHookHandler`'s test seam has the command executor's type, and its runnable check repeats the one in `handler-types.ts`"
  - id: IN-06
    severity: info
    disposition: open
    title: "The `{pi pid}` token accepts the pid of any Pi the scenario started, so no scenario pins which Pi's pid a hook gets"
  - id: IN-07
    severity: info
    disposition: fixed
    title: "The root-level signals on `InstallMissingDependencyOutcome` have no production reader after WR-01"
  - id: IN-08
    severity: info
    disposition: fixed
    title: "The doc comment of `applyDependencyInstalls` still says the degradation signals ride only the root's row"
  - id: IN-09
    severity: info
    disposition: fixed
    title: "Two of the three signals whose rows changed, and the `marketplace add` / `update` rows, have no test"
  - id: IN-10
    severity: info
    disposition: fixed
    title: "An empty group under an unusable matcher still asks for `--partial`, against the new rule's own rationale"
---

# Phase 01: code review dispositions

Two review passes and two fix passes ran. `01-REVIEW.md` holds the second
pass, and `01-REVIEW-FIX.md` holds both fix passes.

| Finding | Disposition | Where                                                             |
| ------- | ----------- | ----------------------------------------------------------------- |
| WR-01   | fixed       | `4f6aa1d9`                                                        |
| IN-01   | deferred    | A recorded gap: `docs/hooks-compatibility.md` names both rows     |
| IN-02   | fixed       | `1896ecee`                                                        |
| IN-03   | fixed       | `0a60b36e`                                                        |
| IN-04   | fixed       | `84d9dcce` (the comment only; the six spellings stay)             |
| IN-05   | deferred    | The first phase that adds a second executor reshapes the seam     |
| IN-06   | open        | No scenario pins the pid for a pi-subagents child                 |
| IN-07   | fixed       | `2e2cd36d`                                                        |
| IN-08   | fixed       | `4ac1f1fd`                                                        |
| IN-09   | fixed       | `edc41757` (`marketplace add` and `update` use fakes at the seam) |
| IN-10   | fixed       | `02fd76fd` (the comment and the test title; no behavior change)   |

No third review pass ran. The second fix pass changed no user-visible
output, and the full `npm run check` ran on the tree after it.
