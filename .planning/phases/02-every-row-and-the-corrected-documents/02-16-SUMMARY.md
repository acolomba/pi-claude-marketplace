---
phase: 02-every-row-and-the-corrected-documents
plan: "16"
subsystem: docs
tags: [parity-ledger, hooks, matchers, tool-names, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, the helper 02-area.mjs, and the finished rows of the hook events and the hook input"
provides:
  - "The 61 rows of the matchers and the if conditions of hooks, with their page and their map"
  - "The 87 rows of the tool names and the notification types that a hook can match, with their page and their map"
  - "Seven scenarios about if conditions, MCP matchers, PowerShell, and LS"
affects: [the correction of the documents, the hook requirements PHRN-01 to PHRN-03, the milestone audit]

actuals:
  tokens: 43145
  tasks: 2
  commits: 2
  plan_head_before: 0fb68281c390edb9aa9f67bcabffbad9dd0c7751
  plan_head_after: a04d33e8dcaf39e7faa595931eed56470ad5b368

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/hook-matchers.json
    - docs/parity/hook-matchers.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-matchers.json
    - parity/hook-tool-names.json
    - docs/parity/hook-tool-names.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-tool-names.json
  modified:
    - docs/parity/README.md
    - features/hook/agent-tool.feature
    - features/hook/configuration.feature
    - features/hook/mcp-tool-names.feature
    - features/hook/tool-use.feature

key-decisions:
  - "An if rule of an MCP server alone and an if rule that does not parse are open under PHRN-01: Claude Code 2.1.358 holds such a hook back, and our code runs it"
  - "The path patterns of an if rule work with a limit under PLDG-07: `**` needs one folder at least, and a folder name alone selects no file"
  - "No scenario pins a behavior in which we differ from Claude Code by fault"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 40 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 148 rules and names stand on their two pages, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-matchers and hook-tool-names, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run hook-matchers: 7 new scenarios, 9 runs passed; run hook-tool-names: 3 of the same scenarios, 3 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 16: Hook Matchers and Tool Names Summary

The ledger now has the 148 rows about what selects a hook. Of the 61 rules, 13 work, 18 work with a limit, 26 are open, and 4 are deferred, where the seed said 30, 3, 24, and 4. Of the 87 names, 11 work, 46 are open, 28 are deferred, and 2 are declined, as in the seed.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `b8f8ba0` | docs: add the parity rows of the hook matchers |
| 2 | `a04d33e` | docs: add the parity rows of the tool names in hooks |

## The rows

The output of `node $A check hook-matchers`:

```text
hook-matchers: 61 rows: deferred 4, open 26, shipped 13, shipped-with-limit 18
the seed: 61 rows: deferred 4, open 24, shipped 30, shipped-with-limit 3
Departures from the seed: 18
- hook.behavior.if-folder-globs: shipped -> shipped-with-limit PLDG-07. The new scenario showed that `**/src/**` does not select a `src` directly in the project folder, and a probe of Claude Code 2.1.358 with no network showed that it selects it there.
- hook.behavior.if-mcp-server: shipped -> open PHRN-01. A probe of Claude Code 2.1.358 with no network showed that a rule of only the server selects no call. Our code selects each tool of the server, so the row is a difference and not a shipped capability.
- hook.behavior.if-mcp-tool: shipped -> shipped-with-limit PLDG-07. A server that the user adds to pi-mcp-adapter has the adapter's own tool names, as the finished row hook.input.PreToolUse.tool_name says.
- hook.behavior.if-on-an-event-with-no-tool: shipped -> shipped-with-limit PLDG-07. HOOKIFBLANK-01 in BACKLOG.md: a rule of spaces only still runs the hook here, and the probe of 2.1.358 showed that Claude Code holds it back.
- hook.behavior.if-rule-that-does-not-parse: shipped -> open PHRN-01. A probe of 2.1.358 showed that Claude Code never runs a hook with the rule `Bash(echo` or `Bash(`. Our code runs it on every call, so the seed had the capability the wrong way round.
- hook.behavior.matcher-invalid-expression: shipped -> shipped-with-limit PLDG-07. The plugin of the scenario installs only with `--partial`, and Claude Code asks for nothing.
- hook.behavior.matcher-mcp-server-alone: shipped -> shipped-with-limit PLDG-07. The new scenario needs `--partial` to install the plugin, and Claude Code asks for nothing.
- hook.behavior.matcher-mcp-tool: shipped -> shipped-with-limit PLDG-07. A server that the user adds to pi-mcp-adapter has the adapter's own tool names, as the finished row hook.input.PreToolUse.tool_name says.
- hook.behavior.matcher-plugin-mcp-tool: shipped -> shipped-with-limit D-PG1-08. D-PG1-08: a pattern for all tools of a server does not reach a name that pi-mcp-adapter shortened inside the server part.
- hook.behavior.matcher-regular-expression: shipped-with-limit PLDG-07 -> shipped-with-limit D-PG1-08 PLDG-07. D-PG1-08 adds a limit to the missing time limit of the seed.
- hook.behavior.tool-name-of-an-mcp-tool: shipped -> shipped-with-limit D-MB-08 D-PG1-08 PLDG-07. The finished row hook.input.PreToolUse.tool_name has these three limits for the same name.
- hook.if.Agent: shipped -> shipped-with-limit PLDG-07. A probe of 2.1.358 showed that the empty rule `Agent()` selects each `Agent` call. Our code selects none.
- hook.if.Bash: shipped -> shipped-with-limit PLDG-07. A probe of 2.1.358 showed that the empty rule `Bash()` selects each `Bash` call. Our code selects none.
- hook.if.Write: shipped -> shipped-with-limit PLDG-07. The new scenario and the probe of 2.1.358 showed the two differences of the path patterns that hook.if.Edit has too.
- hook.matcher.Notification: shipped -> shipped-with-limit PHEV-12. The finished row hook.event.Notification has this limit: only `idle_prompt` comes.
- hook.matcher.SessionEnd: shipped -> shipped-with-limit PLDG-09. The finished row hook.input.SessionEnd.reason has these two limits for the value that the matcher reads.
- hook.matcher.StopFailure: shipped -> shipped-with-limit PHIO-02. The finished row hook.input.StopFailure.error has these two limits for the value that the matcher reads.
- hook.matcher.UserPromptExpansion: shipped -> shipped-with-limit D-PG6-19. docs/hooks-compatibility.md names the shorter command name as a difference by project decision, and D-PG6-19 says that the matcher reads the Pi name of a command.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 5
- hook.if.PowerShell: PowerShell is not on the machine, so Claude Code was not probed. The scenario denies the call, so no PowerShell runs.
- hook.if.Read: No scenario shows the limit about `Grep`, `Glob`, and `LS`. It comes from the code and from a run of the compiled rule.
- hook.if.Task: The empty rule `Task()` was not probed.
- hook.matcher.SubagentStart: The scenarios use names with a colon, which are tested as a pattern. No scenario shows a name of plain letters.
- hook.matcher.SubagentStop: The scenario uses names with a colon, which are tested as a pattern, and a background child only.
```

The output of `node $A check hook-tool-names`:

```text
hook-tool-names: 87 rows: declined 2, deferred 28, open 46, shipped 11
the seed: 87 rows: declined 2, deferred 28, open 46, shipped 11
Departures from the seed: 0
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 8
- hook.tool.Agent: The part of the note about a call that starts several agents comes from docs/hooks-compatibility.md and D-RG4-02.
- hook.tool.ClaudeDesign: No page describes the tool. The sentence comes from its name in the program.
- hook.tool.OfferChromeSetup: No page describes the tool. The sentence comes from its name in the program.
- hook.tool.PowerShell: The hook stops the call, so no PowerShell runs in the scenario.
- hook.tool.Projects: No page describes the tool. The sentence comes from its name and from texts in the program.
- hook.tool.ReadMcpResourceDirTool: No page describes the tool. The sentence comes from its name in the program.
- hook.tool.SetGoal: No page describes the tool. The sentence comes from a text in the program.
- hook.tool.ShowOnboardingRolePicker: No page describes the tool. The sentence comes from its name in the program.
```

No row of either area has PLDG-10.

## Two rows that do not work although the seed says so

- `hook.behavior.if-mcp-server`: an `if` rule `mcp__<server>` or `mcp__<server>__*` runs our hook on each tool of the server. Claude Code never runs it.
- `hook.behavior.if-rule-that-does-not-parse`: a rule such as `Bash(echo` runs our hook on every call. Claude Code never runs it.

The path patterns work in part. `**/*.ts` does not select a file directly in the project folder here, and `src` selects none of the files in it.

## Rows that no requirement names yet

No row of the two areas needs the note "No requirement names this yet." Several limits have no requirement of their own and carry PLDG-07:

| Limit | Rows |
| --- | --- |
| `**` needs one folder at least, and a folder name alone selects no file | `hook.behavior.if-folder-globs`, `hook.if.Edit`, `hook.if.Read`, `hook.if.Write` |
| The rule also selects the calls of a related tool | `hook.if.Edit`, `hook.if.Read` |
| An empty rule, `Bash()` or `Agent()`, selects no call | `hook.if.Bash`, `hook.if.Agent` |
| A rule of spaces only does not hold the hook back | `hook.behavior.if-on-an-event-with-no-tool` |
| The plugin installs only with `--partial` | `hook.behavior.matcher-invalid-expression`, `hook.behavior.matcher-mcp-server-alone` |
| A pattern has no time limit, and a pattern that is too large makes tool calls fail | `hook.behavior.matcher-regular-expression` |
| A user's own server keeps the tool names of pi-mcp-adapter | `hook.behavior.if-mcp-tool`, `hook.behavior.matcher-mcp-tool`, `hook.behavior.tool-name-of-an-mcp-tool` |

## New scenarios

Seven of the budget of eight. Each one was seen failing once, with a changed rule or matcher in the feature file, and then put back.

| Scenario | File | Rows |
| --- | --- | --- |
| An if path condition selects the writes and the edits in the folder that its pattern names | `features/hook/configuration.feature` | `hook.if.Write`, `hook.if.Edit`, `hook.behavior.if-folder-globs` |
| An if condition selects the runs of the hooks after a call, and one command of a compound call is enough | `features/hook/configuration.feature` | `hook.behavior.if-on-tool-events`, `hook.if.Bash` |
| A PreToolUse hook on PowerShell runs for the commands that its if condition names and can stop the call | `features/hook/tool-use.feature` | `hook.if.PowerShell`, `hook.behavior.matcher-exact-name`, `hook.tool.PowerShell` |
| A hook on LS receives the folder that pi's ls tool lists | `features/hook/tool-use.feature` | `hook.behavior.matcher-list`, `hook.tool.LS` |
| An if of Agent or Task runs on an Agent call and not on a call of another tool | `features/hook/agent-tool.feature` | `hook.if.Agent`, `hook.if.Task`, `hook.tool.Agent` |
| An if condition with the full name of a plugin MCP tool selects the calls of that tool only | `features/hook/mcp-tool-names.feature` | `hook.behavior.if-mcp-tool` |
| A matcher that names only an MCP server selects none of the server's tools | `features/hook/mcp-tool-names.feature` | `hook.behavior.matcher-mcp-server-alone` |

The two MCP scenarios failed and passed under both MCP profiles.

## What a run of Claude Code showed

I ran Claude Code 2.1.358 by hand with no network (`unshare -n env -i`), a scratch home, a false API key, and a stub model server on the loopback address.

**The first runs read this session's own token files.** The debug log said that the program read an OAuth token from a file under `/home/claude/.claude/remote/`. The empty environment and the scratch home do not prevent that, because the path is fixed. There was no network, so nothing left the machine. The stub logs no headers, and a search found no token text in the scratch files. The later runs had an empty folder over `/home/claude/.claude` in a mount namespace of their own, and that line was gone from the log. The rule "no credential" in `02-METHOD.md` needs this step.

| Rule or matcher | Claude Code 2.1.358 | Our extension |
| --- | --- | --- |
| `if` of `Bash(echo`, `Bash(`, spaces only, `*`, `B*` | never runs | runs on every call |
| `if` of `Bash()`, `Agent()` | every call of the tool | no call |
| `if` of a bare tool name | the calls of that tool | the same for `Agent` and `Task`; another bare name runs the hook on every call |
| `if` of `mcp__srv`, `mcp__srv__*`, `mcp__srv__ec*`, `mcp__*` | never runs | the tools of the server, or every call for the last two |
| `if` of `mcp__srv__echo` | that tool | that tool |
| `if` of `Bash(run_in_background:true)`, `Skill(deploy)`, `WebFetch(domain:example.com)`, `Agent(general-purpose)` | never runs | see the rows |
| `if` of `Read(p)`, `Edit(p)`, `Write(p)` | only the tool itself | `Read` and `Edit` also cover related tools |
| `**` in a path | zero folders or more | one folder or more |
| `notes` and `notes/` as a path | the files in the folder | nothing |
| Matcher `mcp__srv` | no tool | no tool |
| A matcher that is no valid expression | this hook is left out | this hook is left out, and the install needs `--partial` |
| An expression that takes endless steps | ends in under a second | no time limit |

## Acceptance criteria

Task 1:

- `check hook-matchers` prints `hook-matchers: 61 rows`: met.
- `CI=1 npm run --silent check:parity` prints `Parity gate passed.`: met.
- Each shipped row `hook.if.<Tool>` cites a scenario in which a hook has an `if` rule with that tool: met, checked for all seven rows.
- The four named entries of the map have a text under `settled`: met.
- The commit holds the ledger file, both pages, the map, and the changed feature files, and nothing else: met.

Task 2:

- `check hook-tool-names` prints `hook-tool-names: 87 rows`: met.
- Each shipped row `hook.tool.<Name>` cites a scenario whose hook runs for that tool and whose table shows `<Name>`: met. For `Task` the table of the hooks shows the matcher `Task`, and the run shows `Agent`, as in Claude Code.
- `hook.tool.EnterWorktree` and `hook.tool.ExitWorktree` are open with PHEV-16: met.
- This file has the output of `check` for both areas, the rows of PLDG-10 (none), the rows with thin evidence, and the rows that no requirement names (none, and the limits above): met.
- `git status --porcelain -- parity docs/parity features` prints nothing after the last commit: met.

The plan as a whole:

- `run` of both areas and `check:features` pass: met.
- `CI=1 npm run --silent check:static` exits 0: met.
- A second `parity:render` changes nothing: met.

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

A maintainer could see these differently:

- `hook.behavior.if-mcp-server` is open under PHRN-01 and not a row that works. We run a hook that Claude Code holds back, so a plugin author sees another behavior.
- `hook.behavior.if-rule-that-does-not-parse` is open under PHRN-01 for the same reason. The seed had the statement the wrong way round, and the plan asked for a scenario of it. I dropped that scenario, because it would hold our fault in place.
- An invalid matcher and a matcher of a server alone work with a limit, because the install asks for `--partial`.
- The scenarios for PowerShell and LS went in with Task 1, because rows of Task 1 cite them. Rows of Task 2 cite them too.
- `hook.tool.LS` and `hook.tool.Task` are older names that still select a tool here. Both work.
- `hook.notification.auth_storage_failure` has the proposal "declined", and `hook.notification.auth_success` the proposal "deferred".
- `hook.tool.SendFeedback` has the proposal "not applicable". The tool was removed on December 7, 2026.
- Eleven tools stand in no page of the documentation. Their source is the name in the program (`binary:<name>`), and the map marks the ones whose sentence comes from the name alone.

## Deviations from Plan

**1. [Rule 1 - Bug] Two rows that the seed calls shipped are open**

- **Found during:** Task 1, in the runs of Claude Code
- **Issue:** the seed says that the rules work as in Claude Code, and they do the opposite.
- **Fix:** the rows are open, and the map gives the reason.
- **Commit:** `b8f8ba0`

**2. The unused part of the budget**

- The plan allows eight scenarios. Seven were enough.

Apart from `trufflehog`, which the session skips, no hook was skipped. `GH_TOKEN` and `GITHUB_TOKEN` were unset for the hook runs, because `zizmor` gets a refusal with them.

## For the maintainer

- PHRN-01 speaks of forms that the extension must take. For the rules of a server alone, wildcards, incomplete rules, and rules on a parameter, Claude Code holds the hook back. The requirement should say so, and you choose if we follow Claude Code or keep the server form, which some users may use.
- The path patterns of an `if` rule have a real fault in `bridges/hooks/if-field/glob.ts`. It has no requirement of its own. A guard with `Write(**/*.key)` does not see `server.key` in the project folder.
- PHRN-03 or a requirement of its own could cover the plugins that need `--partial` only for an invalid matcher or a matcher of a server alone.
- `hook.input.UserPromptExpansion.command_name` works with no limit in its finished area. The shorter command name of D-PG6-19 applies to it as it does to the matcher.
- `02-METHOD.md` should ask for an empty folder over the fixed token folder when someone runs Claude Code by hand. Earlier runs of other areas may have read the same files.

## Wrong sentences

`02-DOC-CLAIMS.md` has line 39 about `Grep(...)` and `Edit(...)`, and `02-DOC-CLAIMS-MORE.md` has line 86 about `MultiEdit`. These are not in the two lists:

| Place | Says | True |
| --- | --- | --- |
| `docs/hooks-compatibility.md:737` | `Read(<path-glob>)` covers `grep`, `find`, and `ls` in both programs | In Claude Code it selects `Read` only |
| `docs/hooks-compatibility.md:741` | `mcp__<server>` and `mcp__<server>__*` work in both | Claude Code never runs such a hook |
| `docs/hooks-compatibility.md:742` | A bare tool name matches everything in Claude Code | It selects the calls of that tool |
| `docs/hooks-compatibility.md:746` | `WebFetch(domain:host)` works in Claude Code | The hook never ran in 2.1.358 |
| `docs/hooks-compatibility.md:749` | `Bash(run_in_background:true)` works in Claude Code and runs on every call here | It never ran there. Here it is read as a pattern of a command, and it selects no usual call |
| `docs/hooks-compatibility.md:750` | Wildcards of tool names work in Claude Code | Such a rule never ran in 2.1.358 |
| `docs/hooks-compatibility.md:768` | A malformed rule such as `Bash(` works in Claude Code | The hook never runs there |
| `docs/hooks-compatibility.md:1699` | That a hook runs when its rule cannot be read matches Claude Code | Claude Code holds the hook back |
| `domain/components/hook-if-targets.ts:10` (comment) | `Grep` and `Glob` are no prefixes of Claude Code, and `Read` and `Edit` cover them there | Both are rules of their own there |

The table of `docs/hooks-compatibility.md` also says that `**` crosses folders in both programs. It leaves out that ours needs one folder at least. `.planning/PROJECT.md:1255` holds the decision that a rule that cannot be read lets the hook run. I changed none of these places.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Self-Check: PASSED

The six created files exist, the two commits are in the branch, and `package.json` and `package-lock.json` are unchanged.
