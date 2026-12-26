---
phase: 02-every-row-and-the-corrected-documents
plan: "20"
subsystem: docs
tags: [parity-ledger, workflows, output-catalog, cucumber]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the documents, the claim lists, the helper 02-docs.mjs, and the finished rows of workflows"
provides:
  - "Two install notes about workflows that hold for every supported release of the workflow engine"
  - "The page about workflows, whose differences name a project decision or a row of the ledger"
  - "Three corrected entries of the output catalog"
affects: [the workflow requirements, the milestone audit]

actuals:
  tokens: 52927
  tasks: 3
  commits: 3
  plan_head_before: 15b925f38828b07fb237d435c6b3bae9a1e7f36f
  plan_head_after: 4907e3481b797b6533a08a686e6b115afa1c9a7c

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - docs/workflows-compatibility.md
    - docs/output-catalog.md
    - extensions/pi-claude-marketplace/bridges/workflows/discover.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
    - features/workflow/agent-restrictions.feature
    - features/workflow/refusals.feature
    - parity/workflows.json

key-decisions:
  - "The restriction note says that the engine may not keep the restriction, because the releases differ and the install does not know which one runs the script"
  - "The catalog example of an unsupported source is now ssh://github.com/foo/bar.git, because marketplace add accepts the old one"
  - "The page gives a ledger row, and not the decision, where the decision was settled autonomously"

patterns-established: []

requirements-completed: [PLDG-06]

metrics:
  duration: "about 55 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "Both notes say what the engine does"
    requirement: PLDG-06
    verification:
      - kind: unit
        ref: "Seven test files, 1586 tests, 31 of them seen failing on the old words"
        status: pass
      - kind: e2e
        ref: "features/workflow/refusals.feature and features/workflow/agent-restrictions.feature, 17 scenarios"
        status: pass
    human_judgment: false
  - id: D2
    description: "The catalog shows the notes that the program prints"
    requirement: PLDG-06
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts and catalog-wire.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The page about workflows names a decision or a ledger row for each difference in the claim list"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check on the files of the plan, CI=1 npm run check:parity, and 02-area.mjs check workflows"
        status: pass
    human_judgment: true
    rationale: "A script finds old words and unknown ids. A reader must judge if each new sentence is true."

status: complete
---

# Phase 2 Plan 20: What the project says about workflows Summary

**Two install notes, the output catalog, and the page about workflows now say what the workflow engine really does, and each difference on the claim list names a project decision or a ledger row.**

## Commits

| Commit | What it holds |
| ------ | ------------- |
| 737a970 | Both notes, their unit tests, the scenarios that read them, and the comments and descriptions beside them |
| 75ddc19 | Three places of the output catalog, two fixtures, and the byte count of the catalog test |
| 4907e34 | The page about workflows, the note of one ledger row, and its rendered page |

## What `check` prints

`02-docs.mjs check` on the files of the plan prints `91 file(s): nothing is left`. No claim was kept, so `02-kept/02-20.json` does not exist.

## The ledger

No row changed its state and no limit was added. The note of `workflow.behavior.tool-list-of-the-agent-type` is corrected. It said that neither list holds and that one setting repairs both. Now it says that the `tools` list holds from release 3.19.1 of the engine on, that the setting repairs only `tools` on an older one, and that `disallowedTools` does not hold.

States now, against the seed: 58 rows, 31 open, 14 shipped, 13 shipped with a limit; the seed had 21, 24, 13. The 17 departures are from earlier plans.

## New scenarios

None. The scenarios of `refusals.feature` and `agent-restrictions.feature` read the new words. One title changed to "Installing a plugin whose workflow runs a tool-restricted agent notes that the engine may not keep the restriction". No ledger row cites it.

## Acceptance criteria

| Criterion | Result |
| --------- | ------ |
| `refuse to run it` in `discover.ts` | 2 lines |
| `may not keep that restriction` in `discover-names.ts` | 1 line |
| Direct coverage of both source files | exit 0 |
| `refuse to run` in the output catalog | 3 lines |
| The catalog commit went through the hook with every source-test pair | yes, in 20 min 31 s, inside gVisor and beside other agents |
| `(parity/README.md)` in the workflows page | 1 |
| `Do not list this extension in` in the workflows page | 1, word for word |
| `02-area.mjs check workflows` | exit 0 |
| `CI=1 npm run --silent check:static` | exit 0 |
| `parity:render` and `git status --porcelain` after the last commit | no change |

The full cucumber suite did not run. The two changed feature files with scenarios that read the notes ran under the adapter profile only.

## Decisions Made

A maintainer could see these differently:

- The restriction note says "may not keep" for every agent with a restriction. It is too careful for a `tools` list on engine 3.19.1. It does not name the setting any more, because the setting helps only a `tools` list on an older engine.
- The page says "Not decided yet" for a script whose `meta` breaks a rule, for a linked script, and for a script that names the clock, although D-CF7-03, D-CF7-04, and D-14 stand beside them. The ledger holds these rows as undecided.
- For a script that does not parse, the page gives no ledger row. It never runs on either side, and only its command is missing here.
- The page names the cases in which `agent()` throws in Claude Code from a read of its program. No trial ran them.
- The runtime row of the page names only some differences and sends the reader to the ledger for the options of `agent()` and the missing globals.

## Deviations from Plan

**1. [Rule 1 - Bug] The catalog example of an unsupported source was an address that the program accepts.** `git@github.com:foo/bar.git` is a valid source of `marketplace add`. The example, its fixture, and the byte count in `catalog-contract.test.ts` changed. The first new example, `ssh://git@github.com/...`, failed in the hook, because the program hides the user part of such an address. That commit was not made, and the example now has no user part.

**2. [Rule 1 - Bug] The catalog blamed Pi for the states of the built-in MCP.** The paragraph now says that info does not tell the states apart, and names `mcp.behavior.failed-server-is-named`.

**3. [Rule 3 - Blocking] The first commit hook ran out of memory in its lint step.** ESLint ran in smaller parts with the same rules and the same content cache, each part passed, and the hook then passed in full. No hook was skipped.

`package-lock.json` had an unstaged change at the start, made by the setup of the worktree. It was restored, and no commit touches it.

## For the maintainer

Two notes of the program have new words. Which scripts the install refuses, and when it gives a note, is unchanged.

The note about a script that the engine refuses:

- Old: `... was installed but the engine will refuse to load it: ...`, and `would be installed but ...` in `info`
- New: `... was installed but the engine will refuse to run it: ...`, and `would be installed but ...` in `info`

The note about a restricted agent. You accepted the old words on 2026-11-16 (D-PG4-12):

- Old: `..., which restricts its tools; unless the workflow engine's providerMiddlewareExtensions setting lists builtin:codemode, the engine does not keep that restriction, so the agent may use bash, edit, and write`
- New: `..., which restricts its tools; the workflow engine may not keep that restriction, so the agent may use bash, edit, and write`

No release of the engine reads `excludeTools`, the field into which this extension writes `disallowedTools`. Engine 3.19.1 keeps a list under the name `disallowedTools`. So one more field in the agent file could close that part of `workflow.behavior.tool-list-of-the-agent-type`.

## Wrong sentences

Outside the files of this plan:

- `.planning/PROJECT.md` quotes the old words of a note.
- `CHANGELOG.md`, in a released section: "whose tool restriction the workflow engine keeps only under `builtin:codemode`". That is true only for a `tools` list on an engine before 3.19.1. It is unchanged, because it describes that release.
- `.planning/PROJECT.md`, D-MB-20: Pi gives an extension no connection state. `pi.getPendingNamespaces()` gives it, as `02-GAP-REVIEW-MCP.md` shows.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three commits are ancestors of HEAD, each changed file exists, and no commit deletes a file.
