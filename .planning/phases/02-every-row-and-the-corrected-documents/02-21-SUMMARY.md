---
phase: 02-every-row-and-the-corrected-documents
plan: "21"
subsystem: docs
tags: [parity-ledger, env-vars, backlog, hooks, reports]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the documents, the claim lists, the helper 02-docs.mjs, and the finished rows of the ledger"
provides:
  - "The variables page, whose reasons are project decisions or rows of the ledger, with a section for CLAUDE_CONFIG_DIR"
  - "Comments of the hooks bridge and its neighbors that blame neither Pi nor a companion"
  - "A backlog and a list Out of Scope that say what can be built, with the row and the requirement"
  - "One line at the top of 39 dated reports that points to the ledger"
affects: [the hook variables, the input fields of hooks, the tool lists of workflow agents, output styles, the milestone audit]

actuals:
  tokens: 69172
  tasks: 3
  commits: 5
  plan_head_before: 15b925f38828b07fb237d435c6b3bae9a1e7f36f
  plan_head_after: 9ee157601d8d11c804c4d00971b109686ec6ebc0

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/02-every-row-and-the-corrected-documents/02-kept/02-21.json
  modified:
    - docs/env-vars.md
    - docs/hooks-compatibility.md
    - README.md
    - README.es.md
    - parity/hook-input.json
    - parity/hook-input-prompts.json
    - parity/hook-matchers.json
    - .planning/BACKLOG.md
    - .planning/PROJECT.md
    - .planning/codebase/STACK.md
    - .agents/skills/claude-code-compat-research/SKILL.md

key-decisions:
  - "WFRESTRICTGATE-01 says that no release of the engine reads excludeTools, the key that this extension writes. The plan said disallowedTools, which release 3.19.1 does read"
  - "The limit about four StopFailure types names this extension and no longer the error text of Pi"
  - "The list Out of Scope names sparse checkout as open in the ledger, and not as an exclusion"

patterns-established: []

requirements-completed: [PLDG-06]

metrics:
  duration: "about 25 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The variables page, the comments, and four scenario titles name no gap of Pi or of a companion"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check on the files of the plan, CI=1 npm run check:parity, npm run check:features, and direct coverage of the changed source files"
        status: pass
    human_judgment: true
    rationale: "A script finds old words and unknown ids. A reader must judge if each new sentence is true and if no warning became weaker."
  - id: D2
    description: "The backlog, Out of Scope, two project documents, and the research skill say what can be built"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check .planning/BACKLOG.md .planning/PROJECT.md .planning/codebase .agents/skills/claude-code-compat-research"
        status: pass
    human_judgment: true
    rationale: "The notes sum up research. A reader must judge if each sums it up correctly."
  - id: D3
    description: "Each of the 39 dated reports names its date and the ledger"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check docs/research docs/competitive-analysis docs/prd/parity-gaps-prd.md, and the numstat command of the plan, which prints '39 reports changed'"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 21: The Variables Page, the Backlog, and the Dated Reports Summary

**The variables page, 21 source files, the backlog, and 39 dated reports no longer call something impossible that can be built, and each names a decision or a row of the ledger.**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-12-26T16:37:47Z
- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 79

## Accomplishments

- `docs/env-vars.md` names a reason for each difference. It has a new section for `CLAUDE_CONFIG_DIR`, which only `/claude:plugin import` reads.
- The comments of the hooks bridge and its neighbors say what the code does. No code line changed.
- 13 open or closed items of the backlog got a dated note, and `WFLNOTE-01` is closed.
- `### Out of Scope` no longer lists four parts that work.
- 39 reports say from which day they are, and that the ledger holds the current state.

## Task Commits

1. **Task 1: The variables page, the comments, and four titles** - `a0233e4` (docs)
2. **Task 2: The backlog, Out of Scope, two project documents, and a skill** - `028f711` (docs)
3. **Task 3: One line at the top of each dated report** - `639817d` (docs)
4. **A sentence of the hooks page that the ledger now contradicts** - `1210125` (docs)
5. **What the note about proxied calls waits for** - `9ee1576` (docs)

## What the check prints

Each command of the plan ends with "nothing is left" and exit 0. These claims stay, with their reasons in `02-kept/02-21.json`:

| Claim | File | Why it stays |
| --- | --- | --- |
| 19 | `bridges/hooks/payloads/post-model-switch.ts` | It says that `pricing` is never sent. That is true, and it blames nothing. |
| 84 | `platform/required-child-extensions.ts` | It says that the symbol is not documented, and that the function is. |
| 84 | `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STACK.md` | Both speak of the key on `globalThis`. No page of pi-subagents 0.91.0 names it. |

## Changes in the ledger

| Row | Change | Reason |
| --- | --- | --- |
| `hook.input.StopFailure.error`, `hook.matcher.StopFailure` | The limit about four error types says that the extension does not look for them in the error text of Pi. | It blamed the text of Pi. Pi passes on texts about missing cloud credentials and about a refused organization. |
| `hook.input.PreToolUse.tool_name`, `hook.input.PreToolUse.mcp_server`, `hook.input.PostToolUseFailure.tool_name`, `hook.input.PostToolUseFailure.mcp_server`, `hook.behavior.tool-name-of-an-mcp-tool`, `hook.input.PostToolUse.tool_input`, `hook.input.PostToolUse.tool_response` | They cite the new titles of three scenarios. | The titles changed. The steps did not. |

No state changed.

## Backlog items that got a note

| Item | Row | Requirement |
| --- | --- | --- |
| `SKEFFCHILD-01` | `skill.behavior.effort-reaches-a-child` | PSKL-02 |
| `SAGAP-05` | `hook.input.PostToolUse.tool_response.Agent.agentId` and `.usage` | PHIO-02 |
| `CCTOOLS-01` | `agent.tool.AskUserQuestion` | PLDG-09 |
| `OUTSTYLE-01` | `manifest.plugin.outputStyles`, `frontmatter.style.keep-coding-instructions`, `frontmatter.style.force-for-plugin` | PKND-01, PKND-02 |
| `EXPANSIONMCPPROMPT-01` | `hook.input.UserPromptExpansion.expansion_type`, `mcp.behavior.prompts-as-commands` | PLDG-09, PMCP-12 |
| `WFRESTRICTGATE-01` | `workflow.behavior.tool-list-of-the-agent-type` | PWFL-05 |
| `HOOKRESULT-01` | `hook.input.PostToolUse.tool_response` | PHIO-02 |
| `MCPPROXYDENY-01` | `hook.event.PreToolUse` | PLDG-07 |
| `HOOKENV-01` | `hook.behavior.bash-tool-gets-the-session-variables` | PENF-02 |
| `WFLENGINE-01` | `workflow.behavior.approval-of-a-start-by-the-model`, `workflow.behavior.approval-of-a-typed-start` | PWFL-01 |
| `SKILLMODEL-01` | `skill.behavior.start-by-the-model` | deferred, D-CPL-03 |
| `HKTO-01` (closed before) | `hook.event.MessageDisplay` | PHEV-08 |
| `USRCFG-01` | `plugin.behavior.options-in-skill-command-and-agent-text` | POPT-01 |
| `WFLNOTE-01` (closed now) | `workflow.behavior.meta-that-breaks-a-rule` | PLDG-09 |

## Decisions Made

- `WFRESTRICTGATE-01` and the draft request name `excludeTools`, not `disallowedTools`. Trials t3, t3b, and t4 in `02-GAP-REVIEW-WORKFLOWS.md` show that release 3.19.1 keeps a `disallowedTools` list. What no release reads is `excludeTools`, which this extension writes in its place.
- `WFLNOTE-01` closes on the strength of the new words in `bridges/workflows/discover.ts`, which the plan beside this one changes. I read them in that worktree. The item is true only after both branches are merged.
- The scenario about a Bash result now says that Claude Code gives the output in `stdout`. The old title called the missing streams an invention.
- A report gets "with an update of" when its text holds a later correction, run, or section, also when its head does not say so. The date is the last such day.
- The research skill also links the pages about plugin components and the plugin commands, because the manifest page no longer holds them.
- The bullet about interactive selectors is gone from Out of Scope. The plugin browser is that part.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing] More files than the plan names**

- **Found during:** Task 1
- **Issue:** The brief adds claims 17, 79, 90, 94, 95, 106, and 107. So 21 files under `extensions/` changed and not 16. Two of them, `async-answer.ts` and `if-field/index.ts`, repeated a sentence that I corrected in a neighbor.
- **Fix:** Corrected the comments, `README.md`, and its Spanish copy.
- **Commit:** `a0233e4`

**2. [Rule 1 - Bug] The hooks page contradicted the changed limit**

- **Found during:** the last checks
- **Issue:** The row about the `StopFailure` matcher in `docs/hooks-compatibility.md` said that Pi's error text never gives four types.
- **Fix:** It now says that the extension does not look for them.
- **Commit:** `1210125`

**3. [Rule 1 - Bug] A wrong sentence in the plan about the workflow engine**

- **Found during:** Task 2. See the first point of "Decisions Made".
- **Commit:** `028f711`

The first try of the commit of Task 1 failed for two reasons: ESLint ran out of memory, and Prettier had changed three rendered pages. I filled the cache of ESLint folder by folder with the same rules, rendered the pages again, and committed with the hooks.

## Acceptance results

- Task 1: the check, `check:parity`, and `check:features` pass. `grep -c '(parity/README.md)' docs/env-vars.md` prints 1. Only comment lines changed under `extensions/`. Direct coverage of the changed source files exits 0. `02-area.mjs check` passes for `hook-input`, `hook-input-other-events`, and `hook-matchers`.
- Task 2: the check passes. No table row of `.planning/PROJECT.md` changed. The skill names the new address once.
- Task 3: "39 reports changed", each with two new lines. The backlog cites line 310.
- `CI=1 npm run check:static` exits 0 on the tree of Task 3, and rendering the ledger leaves `docs/parity/` clean.

The four scenarios with new titles were not run, because only their titles changed.

## For the maintainer

- `.planning/PROJECT.md` keeps D-CF5-13, D-SG-24, D-RG1-03, and D-PG6-22 letter by letter. Each calls something a gap of Pi, and the pages no longer do.
- `USRCFG-01`: only the default of an option for hooks is more than Claude Code does (D-PG10-19).

## Wrong sentences

- `.planning/BACKLOG.md:2678` cites line 310 of `docs/research/claude-hooks-vs-pi-events.md`, as the plan asks. The words that it quotes stand on line 458. The number was wrong before too.
- `docs/research/parity-gaps/hooks.md:473-474` cites lines of two other reports, and these lines moved by two.
- `02-20-PLAN.md`, step 3 of its page, asks what "no release does with `disallowedTools`". Release 3.19.1 keeps that list in an agent file. No release reads `excludeTools`. Read the page of that plan for this point.
- The debug line of `bridges/hooks/wire-protocol.ts` for `defer` still ends in "(no deferred permission in Pi)". It is text of the program, and this plan changes comments only.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The warning that the extension does not remove inherited variables stays on the variables page.

## Self-Check: PASSED

- `02-kept/02-21.json` and each file under "modified" exist.
- The five commits are in the history of the branch.
