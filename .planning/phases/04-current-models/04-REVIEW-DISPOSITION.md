---
phase: 04
review: 04-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "A limit `Read(secrets/**)` lets a search of the folder `secrets` return the guarded files"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "A refused start in a child leaves the child's model in the variable for the main session's background agents"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A workflow step fails instead of using the session's model when the session is on a `claude-plugins` model"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "With two sessions open in one Pi, an agent can follow the other session, and the end of one takes the variable from the other"
  - id: WR-04
    severity: warning
    disposition: deferred
    title: "A search from a parent folder returns guarded files, and no ledger limit says so"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "A rule that starts with `//` never matches on Windows"
  - id: WR-06
    severity: warning
    disposition: deferred
    title: "The ledger does not say that a path rule ignores symbolic links"
  - id: WR-07
    severity: warning
    disposition: deferred
    title: "A `Read` or `Edit` limit does not cover file commands in Bash, and nothing says so"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "The page about agents says that `[1m]` is ignored, but it switches the family rule off"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "In a waiting fork, the handlers of the start calls are registered twice"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "The document says that a `!` rule reads as in Claude Code, but Claude Code uses it as an exception"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "The backlog still says 28 names and Claude Code 2.1.346"
---

# Phase 4 -- what became of the review findings

Each finding was checked first, and all twelve hold. Each fixed error of the code has a case that failed on the old code. The gaps of CR-01 and of WR-04 to WR-07 are older than this phase.

| Finding | Commit | What changed |
| --- | --- | --- |
| CR-01 | `a420b47` | A `/**` at the end of a pattern comes off, so the limit also holds for the folder itself. The same is true for `if`, because the hooks page of Claude Code says so |
| WR-01 | `e1dd949` | A child gives the variable back at `tool_execution_end`, which Pi sends for a refused call too, and at its own end. With several open calls, the last one gives it back |
| WR-02 | `56986e8` | A workflow step follows the real model behind the session |
| WR-03 | `09d3719` | Each main session keeps its own model, and the end of one leaves the variable to the other. While both are open, a start without a tool call can still follow the other one. Limit (g) of D-CPL4-09 and `docs/agents-compatibility.md` say so |
| WR-04, WR-06, WR-07 | `c510dad` | The document and the ledger rows `frontmatter.skill.disallowed-tools` and `frontmatter.command.disallowed-tools` name the gap. PHRN-09 covers it, and the success criteria of Phase 15 name it |
| WR-05 | `e164d32` | `//c/**/.env` and `//**/.env` match on Windows, as the permissions page says. The proof is `path.win32` on Linux |
| IN-01 | `0ae6fde` | The page names the words for which the family rule holds |
| IN-02 | `3b00504` | The second set of handlers still registers, because an entry cannot see the other one while it loads. It no longer reads the files for a call that the first set handled |
| IN-03, IN-04 | `c510dad` | One sentence in the document, and the numbers in the backlog |

One more error came up at the merge of the waves: the bridge asked Pi for its models at each switch of the model, also when no agent model was involved. Commit `f5c2ed8` reads them only for a model of a plugin agent.
