---
phase: 04
review: 04-10-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "`subagents.defaultProvider` no longer decides which provider gets the prompt"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "The user's own project agent gets the model of the plugin agent with the same name"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The CHANGELOG and the PRD name the wrong model for a workflow step"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Agents installed earlier with `--map-model` change at once, and the texts say that they do not"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "A hook can see the written model when two entries of a call name the same agent"
  - id: IN-01
    severity: info
    disposition: deferred
    title: "With several open sessions in one process, a child can get the project trust of another session"
---

# Phase 4 -- what became of the review findings of the model choice

Each finding was checked first, and all six hold. Each fixed error of the code has a unit test and a scenario that failed on the old code.

| Finding | Commit | What changed |
| --- | --- | --- |
| CR-01 | `68ed04f` | The provider of the user's settings takes the place of the session's provider, with the precedence of pi-subagents. The page about agents names the setting |
| CR-02 | `7bbb8b2` | The extension finds the agent file that pi-subagents runs, and leaves the call as it is when that is not the file of the plugin. An integration test compares the choice with the installed pi-subagents 0.91.0 |
| WR-01 | `686b8e4` | The changelog and the PRD name the model that the workflow engine gives a step without a model |
| WR-02 | `bb70f60` | An earlier agent that names a Claude model follows the new rule at its next call, and the changelog, two pages, and the decisions D-CPL4-05 and D-CPL4-07 say so. One whose value names no Claude model, such as `gpt-5`, runs as before until a reinstall. Without the fix it got the session's model and a warning |
| WR-03 | `32df71a` | The task of an entry also counts. When the tasks are the same, or pi-subagents changed one, a hook can still see the real model. The page about hooks and the ledger row `hook.input.PreToolUse.tool_input` name that limit under PLDG-09, because no decision of the maintainer covers it yet |
| IN-01 | `a19e578` | A full fix is not small, because the child must find the session that launched it. The backlog entry SLOTTRUST-01 holds it |
