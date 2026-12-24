---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: R1-CR-01
    severity: critical
    disposition: fixed
    title: "A proxy call that names a limited MCP tool whose own name contains `__` passes the limit"
  - id: R1-CR-02
    severity: critical
    disposition: fixed
    title: "A namespace proxy call with any `action` key passes every MCP limit and still runs the tool"
  - id: R1-CR-03
    severity: critical
    disposition: fixed
    title: "`Skill(<name>)` compares a command's Pi name with Claude Code's name, so it misses shortened names and every command on Windows"
  - id: R1-CR-04
    severity: critical
    disposition: fixed
    title: "`Agent(<type>)` compares the raw `agent` input, which pi-subagents trims before it resolves the agent"
  - id: R1-WR-01
    severity: warning
    disposition: fixed
    title: "`disallowed-tools: Agent` does not stop children that a `tasks` or `chain` call starts, and nothing documents this"
  - id: R1-WR-02
    severity: warning
    disposition: fixed
    title: "A failed source proof lets the `Agent` call through, though the header says it refuses"
  - id: R1-WR-03
    severity: warning
    disposition: fixed
    title: "The install line for a bad `effort` escapes only C0 controls, so C1 and bidi controls reach the terminal"
  - id: R1-IN-01
    severity: info
    disposition: fixed
    title: "Split `tool-limits.ts` (836 lines) before a later phase imports the judge"
  - id: R1-IN-02
    severity: info
    disposition: fixed
    title: "Each tool call compiles every rule again and can write the rule text to the debug log"
  - id: R1-IN-03
    severity: info
    disposition: fixed
    title: "A model with no thinking gets two useless \"open\" session entries for each skill start"
  - id: R1-IN-04
    severity: info
    disposition: fixed
    title: "Two new scenarios keep the tool running with `sleep 3`, a margin that depends on the machine"
  - id: R1-IN-05
    severity: info
    disposition: fixed
    title: "A `SKILL.md` read through a symbolic link, or with another letter case, starts nothing and passes a `Skill` limit"
  - id: R1-IN-06
    severity: info
    disposition: fixed
    title: "A non-string item of a `disallowed-tools` YAML list is silently dropped"
  - id: R1-IN-07
    severity: info
    disposition: fixed
    title: "`docs/env-vars.md` omits that an oversized limit list refuses the run's `Agent` calls"
  - id: R1-IN-08
    severity: info
    disposition: fixed
    title: "05-RESEARCH.md says a proxy call makes no nested Pi call, which is wrong for pi-mcp-adapter 7.0.1"
  - id: R1-IN-09
    severity: info
    disposition: fixed
    title: "Impossible-state guard: a try/catch around `record.inputArrived`"
  - id: R2-CR-01
    severity: critical
    disposition: fixed
    title: "`disallowed-tools: Agent` does not stop the `refine` action, which starts a `reviewer` child, nor a `steer` that relaunches a paused run"
  - id: R2-WR-01
    severity: warning
    disposition: fixed
    title: "A skill or command that an earlier release installed keeps its rewritten `disallowed-tools`, so its `Skill(<plugin>:<name>)` limits never match"
  - id: R2-IN-01
    severity: info
    disposition: fixed
    title: "`Agent(<type>)` lets through a `resume`, a schedule, and a workflow's resumed child, with no recorded reason"
  - id: R2-IN-02
    severity: info
    disposition: fixed
    title: "`asksBeforeWorkflowChildren` reads `getAllTools()`, but pi-subagents asks only when `subagent_launch` is among the callable tools"
  - id: R2-IN-03
    severity: info
    disposition: fixed
    title: "`mayBeAgentTool` reads Pi's tool list a second time for nothing"
  - id: R2-IN-04
    severity: info
    disposition: fixed
    title: "An unproved source is now read again at every hook event, and its debug line still calls it foreign"
  - id: R2-IN-05
    severity: info
    disposition: fixed
    title: "Comments that the fixes moved or left behind"
  - id: R3-CR-01
    severity: critical
    disposition: fixed
    title: "The text of a heredoc body, a single-quoted backtick, or an array assignment is read as a command, so every `Bash(...)` `if` hook runs on such a call"
  - id: R3-CR-02
    severity: critical
    disposition: fixed
    title: "An apostrophe in a comment or a heredoc body hides every later command from the limit and from the hooks"
  - id: R3-WR-01
    severity: warning
    disposition: fixed
    title: "A command limit uses the hooks' \"run on interpolation\" rule, so `Bash(git push *)` refuses `echo $HOME`, and `Bash(rm a)` refuses `$R a`, which the docs say passes"
  - id: R3-WR-02
    severity: warning
    disposition: fixed
    title: "A redirection before the command name hides the command"
  - id: R3-WR-03
    severity: warning
    disposition: fixed
    title: "A backslash-newline before a command name gives the name `\\n`"
  - id: R3-WR-04
    severity: warning
    disposition: fixed
    title: "`env -`, a short-option cluster of `sudo`, and `function NAME {` hide the command; a unit test pins the `env -` miss"
  - id: R3-WR-05
    severity: warning
    disposition: fixed
    title: "A variable's value is trusted across subshells and branches, so `R=rm; (R=ls); $R a` passes `Bash(rm *)`"
  - id: R3-WR-06
    severity: warning
    disposition: fixed
    title: "Each head copies the rest of the command into a new form, so many heads in one piece cost quadratic time and memory, once for each rule and each hook"
  - id: R3-WR-07
    severity: warning
    disposition: fixed
    title: "On Windows a path rule never matches, and `toolPath` misses the Windows spellings that Pi's tools open, so every path limit fails open there"
  - id: R3-IN-01
    severity: info
    disposition: fixed
    title: "Each unclosed `$(`, `<(`, or `>(` scans to the end of the command"
  - id: R3-IN-02
    severity: info
    disposition: fixed
    title: "`command -pv rm` is read as running `rm`"
  - id: R3-IN-03
    severity: info
    disposition: fixed
    title: "The `if` path arm reads `homedir()` while the judge takes an injected `home`"
  - id: R3-IN-04
    severity: info
    disposition: fixed
    title: "Two test titles cite D-RG4-01 for the `Workflow` proof"
  - id: R4-WR-01
    severity: warning
    disposition: fixed
    title: "A variable in a redirection target or an assignment value no longer makes a hook run"
  - id: R4-WR-02
    severity: warning
    disposition: fixed
    title: "`bash -eo pipefail -c 'rm -rf build'` passes `Bash(rm *)`"
---

# Phase 5: Review disposition

The review ran four passes, and `R1-` to `R4-` name the pass of a finding. All 38 findings are fixed. `05-REVIEW-FIX.md` holds the commits of the first two passes. Two findings are fixed by a document, as the orchestrator ruled: R1-IN-05 (a read of `SKILL.md` that starts nothing) and R2-WR-01 (a plugin that an earlier release installed needs a reinstall or an update before its `Skill(<name>)` limits work).

The third pass read the changes that the security and test audits led to, and the fourth read the new shell reader.

| Finding | Commit |
| --- | --- |
| R3-WR-01 | `1dd0d093` |
| R3-CR-01, R3-CR-02, R3-WR-02 to R3-WR-06, R3-IN-01, R3-IN-02 | `61c061a9` |
| R3-WR-07 | `a3b3000d` |
| R3-IN-03 | `83261f72` |
| R3-IN-04 | `99ccdb5d` |
| R4-WR-01 | `5e7b7f84` |
| R4-WR-02 | `9e4004dc` |

No fifth pass ran. The fixes of the fourth pass follow 114 verdicts of Claude Code 2.1.348, which the unit tests hold, and the orchestrator read the changes.
