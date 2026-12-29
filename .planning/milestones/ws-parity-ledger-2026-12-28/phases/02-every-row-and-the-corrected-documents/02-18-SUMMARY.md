---
phase: 02-every-row-and-the-corrected-documents
plan: "18"
subsystem: docs
tags: [parity-ledger, mcp, documentation, cucumber]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The rows of the MCP servers, the agents, the hook handlers, and the variables, the list of wrong claims, and the helper 02-docs.mjs"
provides:
  - "The page about MCP servers with a decision or a ledger row for each difference"
  - "Eight limits and one longer note in the rows of the MCP servers"
  - "Five scenario titles, two description lines, and three comments that no longer blame Pi or a companion"
affects: [the requirements about MCP servers, the milestone audit]

actuals:
  tokens: 41121
  tasks: 2
  commits: 4
  plan_head_before: 2b9aaec68b8f6dcc776eb5c76cac4c5e35a6aeb6
  plan_head_after: d8f8b010454591533a582cf813bb7aee6dbbe35e

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - docs/mcp-compatibility.md
    - parity/mcp-servers.json
    - docs/parity/README.md
    - docs/parity/mcp-servers.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/mcp-servers.json
    - features/mcp-server/builtin-status.feature
    - features/mcp-server/configuration.feature
    - features/mcp-server/listing.feature
    - features/workflow/agent-steps.feature
    - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/platform/mcp-builtin-status.ts

key-decisions:
  - "Two servers with one name are one limit under PLDG-07, although D-MB-30 orders them under Pi's built-in MCP: that decision rests on a gap that nobody confirmed"
  - "The folder in which a local server starts is a limit under D-MB-16, and it holds with both MCP programs"
  - "The agent with a shortened tool is a limit under PLDG-07, with a way that nobody tried"

patterns-established: []

requirements-completed: [PLDG-06]

metrics:
  duration: "about 40 min"
  completed: 2026-12-26
status: complete

coverage:
  - id: D1
    description: "Each difference on the MCP page names a decision or a row of the ledger, and no wrong claim of the list is left in the files of the plan"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check over the page, features/mcp-server, agent-steps.feature, and the three source files"
        status: pass
    human_judgment: true
    rationale: "The helper compares words. A reader must judge if the new sentences are right."
  - id: D2
    description: "The ledger holds the differences that only the page held, each with one reason"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-area.mjs check mcp-servers and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "The gate checks the form of a limit and not its truth."
---

# Phase 2 Plan 18: The Page About MCP Servers Summary

The MCP page, five scenario titles, and three comments now say what Claude Code does and name a decision or a ledger row for each difference, in place of a gap that nobody confirmed.

## Commits

| Commit | Subject |
| --- | --- |
| d946012 | docs: name the reason of each MCP difference |
| 77ca647 | docs: correct what the MCP page says about Pi |
| 806ba2b | refactor: correct three comments about MCP names and states |
| d8f8b01 | docs: say when a plugin with a taken server name installs |

## What the helper prints

- `02-docs.mjs check docs/mcp-compatibility.md`: `1 file(s): nothing is left`, exit 0. The start had 51 places, 36 of them below the heading about the differences.
- The same command over the page, `features/mcp-server`, `agent-steps.feature`, and the three source files: `33 file(s): nothing is left`, exit 0.
- No claim is kept, so there is no file `02-kept/02-18.json`.

## Limits and notes that the ledger got

| Row | What the limit says | Reason |
| --- | --- | --- |
| `mcp.behavior.tool-names` | Two servers whose names differ only in a hyphen and an underscore do not both run | PLDG-07 |
| `mcp.behavior.tool-names` | pi-mcp-adapter keeps a character that Claude Code writes as an underscore | PLDG-07 |
| `mcp.behavior.long-tool-name` | An agent with a tool over 64 characters does not start with pi-mcp-adapter | PLDG-07 |
| `mcp.behavior.variables-in-fields` | `$env:NAME` and `{env:NAME}` in a value are filled a second time, and some defaults are chosen at the install | PLDG-07 |
| `mcp.field.headers` | A header that is empty or has no value turns the sign-in with OAuth off | PLDG-07 |
| `mcp.field.type.stdio` | The server starts in the folder of the session and not in the root of the project | D-MB-16 |
| `mcp.behavior.failed-server-is-named` | pi-mcp-adapter does not start a failed server in the next session | PMCP-11 |
| `mcp.behavior.failed-server-is-named` | `info` has one text for three states with Pi's built-in MCP | PLDG-07 |

The note of the open row `mcp.behavior.leading-tilde` now also names a `~` that comes from the value of a variable.

Two rows changed from shipped to shipped-with-limit: `mcp.behavior.long-tool-name` and `mcp.field.type.stdio`. The area now has 15 shipped rows and 12 with a limit, where the seed had 22 and 12.

## Acceptance

| Criterion | Result |
| --- | --- |
| `check` below the heading about the differences exits 0 | pass |
| Each item with "Reason:" names a decision or an id, and the other items name a row | pass, two items are details with neither |
| `02-area.mjs check mcp-servers` exits 0, and each new limit has a sentence in the map | pass |
| `02-area.mjs check workflows` exits 0 | pass |
| `CI=1 npm run check:parity` | pass |
| `npm run check:features` | pass |
| `grep -c '(parity/README.md)' docs/mcp-compatibility.md` is at least 1 | 1 |
| `grep -c 'where Claude Code keeps' features/mcp-server/listing.feature` is at least 3 | 3 |
| The steps of the scenarios are unchanged | pass, the diff holds five titles and two lines of a description |
| `CI=1 npm run check:static` exits 0 | pass, at 806ba2b. The hook ran it again for d8f8b01 |
| A new rendering leaves `docs/parity` clean, and the tree is clean | pass |
| No package file changed | pass |

The renamed scenarios were not run, because no step changed. The behavioral suite was not run, as the brief says.

## Decisions Made

- An item keeps an id such as ADOC-01, ANAME-07, or RMV-03 as a reference. These ids have no decision row, so no limit of the ledger names one.
- D-NBC-01 stays the reason of the item about the old entries of `mcp.json`. The page may name it. The gate does not accept it as the reason of a limit, because nobody confirmed that decision.
- Three items cite a decision and follow the ledger all the same, because their rows name a requirement: the approval of a project server (D-CF6-03), the choices of a user (D-08-02), and the depth of agents (D-PG7-10).
- The item about the order in which Pi loads extensions says what happens and names no reason. It is a detail that the author of a plugin does not meet.
- The page says of the header helper that pi-mcp-adapter runs its command for every request. So the two are close, and not the same.
- Two sentences about the state of a server under Pi's built-in MCP changed too, although the helper did not name them. They said that Pi gives no state.

## Deviations from Plan

**1. [Rule 1 - Bug] A limit named one program where the rule holds for both**

- **Found during:** the last check of Task 2
- **Issue:** The new limit about two servers with one name said that the install refuses the second one with pi-mcp-adapter. The install compares the entries that it writes for pi-mcp-adapter, whichever program is active.
- **Fix:** The limit now names the one case in which such a plugin installs. This made a fourth commit.
- **Commit:** d8f8b01

**2. [Rule 3 - Blocking] The lint step died for lack of memory**

- **Issue:** The hook of the first commit failed, and so did two runs of ESLint after it, because the kernel killed ESLint. Another agent ran its checks at the same time.
- **Fix:** ESLint filled its cache in parts, with one worker. Then the hook ran the whole check and passed. No hook was skipped at a commit.

## For the maintainer

No text of the program changed. The brief asks for the differences that nobody saw a way to build:

- **The approval of a project server under pi-mcp-adapter.** The adapter asks the user itself. Read: `project-server-trust.ts` and `init.ts` of pi-mcp-adapter 7.0.1. An answer in the user's place would weaken a protection. The row proposes to decline it.
- **A third level of agents.** A depth in the file of an agent can only lower the depth. Read: `resolveChildMaxSubagentDepth` in `src/shared/types.js` of pi-subagents. The user can raise it.
- **The order in which Pi loads extensions.** I found no interface for it, and I did not search the loader of Pi for one.

Not tried, although a limit calls it buildable: a grant for an agent that names no shortened tool (`mcp.behavior.long-tool-name`).

Decisions that rest on a premise that the research found wrong:

- **D-MB-17** says that nothing closes the difference that a timeout starts again on progress. The review of the gaps closed it with a hidden tool.
- **D-MB-20** says that Pi gives no state of a connection. `pi.getPendingNamespaces()` gives the reason of a failure, but not for a server with the exposure `direct`.
- **D-MB-30** calls two servers with one name a gap of Pi. Another key for the second one is a way, at the price of the names of its tools.

## Wrong sentences

These stand outside the files of this plan:

- `docs/output-catalog.md:3541`: "because Pi gives an extension no connection state".
- `test/integration/agents-adapter-grant-conformance.test.ts:77`: the title ends with "a pi-subagents capability gap".
- `docs/env-vars.md:223` and `:391`, and `docs/hooks-compatibility.md:296`: each names a "Pi gap".

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The items about tool rules and about the approval of project servers still say what is not enforced and who asks. The sentence that other extensions can read the values under Pi's built-in MCP is unchanged. No example holds a real address or key.

## Self-Check: PASSED

The four commits are ancestors of HEAD, and every file of the list exists.
