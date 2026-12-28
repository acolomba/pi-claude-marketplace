---
phase: 05-secrets-in-mcp-servers
plan: 13
subsystem: plugin-options
tags: [secrets, MCP, documentation, changelog, decisions, codebase-maps]
requires:
  - "The code and the scenarios of plans 05-01 to 05-12"
provides:
  - "docs/mcp-compatibility.md, part Servers that use a secret: the two ways of a secret, what differs without an entry, and where a secret can still be read"
  - "One built row in PROJECT.md for each of D-PO5-01 to D-PO5-07"
  - "The six maps of the code name the modules and the rule of this phase"
affects: [closing checks of the phase, README, review fixes]
actuals:
  tokens: 128367
  tasks: 3
  commits: 4
plan_head_before: 150e32f7640a56a6ca22c56c8c58a8ef8c02cf6d
plan_head_after: 0f03c6b006eac0f32ffc732294813139cda2d58e
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/mcp-compatibility.md
    - docs/env-vars.md
    - docs/hooks-compatibility.md
    - docs/skills-commands-compatibility.md
    - docs/agents-compatibility.md
    - CHANGELOG.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/TESTING.md
key-decisions: []
requirements-completed: []
duration: 20min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 13: Documents and Records for Secrets in MCP Servers Summary

**The documents say which field decides how an MCP server gets a secret, what is different for a server without an entry, and each place where the secret can still be read. The changelog, the decision rows, and the maps of the code say the same.**

## What was written

| Commit | What changed |
| --- | --- |
| `4afec82d` | The part `Servers that use a secret` in `docs/mcp-compatibility.md`, the sentences around it that were no longer true, and `docs/env-vars.md` |
| `d1cb98ee` | The names of the tools of such a server in the pages on hooks, on skills and commands, and on agents. The changelog. Six facts from the security audit |
| `8f7fce63` | The rows D-PO5-01, D-PO5-05, and D-PO5-06, the changed rows, and the six maps |
| `0f03c6b0` | Corrections to the third commit: which agent gets no grant, what measures D-PO5-03, two modules in the list, and two limits that now stand in one page only |

## Two texts that the review fixes can change

The coordinator asked for today's behavior in one place each:

1. **A hook does not see an agent's call through the server's own proxy tool.** `docs/hooks-compatibility.md`, part "Tool name mapping", the paragraph that starts "An agent that grants a whole server without an entry calls it only through the server's own proxy tool". `docs/mcp-compatibility.md` only links there.
2. **The replacement by `[secret]` fails.** `docs/mcp-compatibility.md`, part "Where a secret can still be read", the sentence "If the replacement itself fails, the result stays as the server gave it, and only the debug log has a line about it."

No decision row and no map repeats either one.

## Where the code differs from the plan's words

- Under Pi's built-in MCP, the plan said that a server has no entry. The stage writes `mcp-adapter.json` for pi-mcp-adapter whatever implementation runs, and Pi's built-in MCP does not read the file. The documents say this.
- The plan let a hook see the full name when its matcher names a tool with a cut name. A matcher with Claude Code's full name does fire, but the hook's input still shows the name with the hash.
- `docs/mcp-compatibility.md` said that the tools of a server in memory have the same names as those of any other plugin server. That was wrong, and it is gone.
- A server that lost its entry stays in memory also when its value is no secret any more. An install, update, reinstall, or enable writes the entry again. D-PO5-01 and D-PO5-03 say this.
- D-PO5-04 said that the agent's row warns. The code sends a notice of its own, `MCP tools of an agent left out.`, and `info` keeps a note.
- The part on servers that wait said that no scenario covers a secret at a fresh start. Scenarios do, so the sentence is gone.

## Cited lines

No cited line had to change. All 485 citations of a line in a feature file under `docs/` still point at the title of their scenario.

## Changed bullets of the changelog

- The bullet that only hooks get a sensitive option is replaced by five: hooks and MCP servers get it, a server can run without an entry, an agent with single tools of it, `[secret]` in results, and values that belong to the plugin and its source.
- The bullet on plugins that 0.24.0 installed now also names the tools an agent denies.
- No bullet has a pull request number yet.

## Checks

| Check | Result |
| --- | --- |
| Document hooks on the 13 files, second run | passed, no file changed |
| Commit hooks on each commit | passed. `npm-check` skips itself, because no build input is staged |
| `test/architecture/**` | 1159 passed |
| Link anchors in the changed documents | all found |
| Cited lines of feature files | all found |
| Each new file under `extensions/` stands in `STRUCTURE.md` | yes |
| Seven rows D-PO5-01 to D-PO5-07, once each | yes |

The document hooks, the architecture tests, and the check of the cited lines ran again after the last of the four commits.

Not run here, as the dispatch says: the cucumber suite, `npm run check`, and `npm run check:merge`.

## Deviations from Plan

**1. [Added] Six facts from the security audit.** The coordinator sent them during the work. I checked each one in the code before I wrote it. They are: a server in memory reads no approval of pi-mcp-adapter, the places that the replacement does not reach, the readable argument in the entry, a deny of a single tool that leaves the tool `mcp`, an untrusted project's own entry that can stop the user's server, and the wrong sentence in `docs/env-vars.md` that no other file holds a secret. The two files of Task 1 changed again in the second commit for this.

**2. [Rule 1 - Bug] A fourth commit corrects the third.** The row D-PG7-12/13/14 said that each agent that grants the whole server loses its grant. Only an agent that also denies one of its tools does.

## Questionable decisions

**1. The gap of the hooks is stated as read in the source.** Nobody measured that a `PreToolUse` hook misses an agent's call through the server's own proxy tool. The text says that it comes from the source of pi-mcp-adapter. Alternative: a scenario with a real child, which belongs to the review fixes. Cost to change: one paragraph.

**2. The documents say "common forms" for the forms that become `[secret]`.** They give no full list, as the coordinator asked. Alternative: list each form, which makes a promise that a later change can break. Cost to change: one sentence.

**3. Older rows keep their text, and their last column names the amendment.** D-PO4-04 still has the title "hooks get a secret, and nothing else does yet". Alternative: rewrite the row, which hides what was decided then. Cost to change: small.

**4. The rows say "Built 2026-12-28".** That is the UTC date of the work, and the titles keep the date of the decision, 2026-12-27. Cost to change: a text replacement in the rows.

**5. `AGENTS.md` does not name the two amended constraints.** The plan forbids an edit of it. Its text on NFR-5 does not list D-PO5-03, and its text on IL-2 does not list the exception of D-PO5-02. `PROJECT.md` has both. Alternative: change it here against the plan. Cost to change: two short additions.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Notes for later plans

- **OPTDOC-01, `README.md` and `README.es.md`:** neither file changed here, and `README.md` says nothing about secrets today. It has to say that a plugin's MCP servers get a sensitive option under both implementations. It has to say that the user's `claude-plugins.secrets.json` is plain text that only the user can read. With pi-mcp-adapter, a server that names the option in its command, arguments, or address starts at each start of Pi, asks for no approval, and has other tool names. For the rest, link to `docs/mcp-compatibility.md#servers-that-use-a-secret`.
- **`AGENTS.md`:** add D-PO5-03 to NFR-5 and D-PO5-02 to the output rule.
- **The review fixes:** change the two texts named above when the behavior changes.
- **The pull request step:** add the number to the changelog.

## Self-Check: PASSED

- The commits `4afec82d`, `d1cb98ee`, `8f7fce63`, and `0f03c6b0` are in the history of the branch.
- The 13 files of the plan are the only files that they change.
- The text holds stand-ins only, and no real value.
