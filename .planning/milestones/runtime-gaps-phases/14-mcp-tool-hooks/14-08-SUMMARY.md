---
phase: 14-mcp-tool-hooks
plan: "08"
subsystem: plugin-orchestrators
tags: [mcp, hooks, install, state]
requires:
  - phase: 14-mcp-tool-hooks
    provides: The optional facts mcpToolHook and skillMcpToolHook of a record and of a resolution (14-06)
provides:
  - The two facts in the install ledger, in its summary and in the record of an install
  - McpToolHookFlags and hasMcpToolHook in domain/mcp-implementation.ts
  - An MCP dependency that counts an MCP tool hook, with the facts as a required parameter
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A required parameter for optional facts, so that the compiler names each caller]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
key-decisions:
  - "D-RG14-04 is built as written. It is settled autonomously and awaits maintainer review."
requirements-completed: []
actuals:
  tokens: 12696
  tasks: 3
  commits: 3
plan_head_before: c66ead6376b016ffd81d908e268e50c0bd9cc123
plan_head_after: ed6d4b440809fdc693d68d1bb56f7d214132fdb8
duration: 50min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 08: MCP tool hooks in the install record and in the rows Summary

An install now records whether the plugin's own hooks or its skills' hooks call an MCP tool, and every row of such a plugin can name pi-mcp-adapter. The resolver does not set the two facts yet, so no user sees a change. HTYP-07 stays open.

## Task commits

1. `53c9c893` keeps the two facts in the ledger, its summary and the record.
2. `232d4456` counts the hook in the MCP dependency and gives each caller the facts.
3. `ed6d4b44` covers the rows. It changes tests only.

## What was built

- The ledger context has `mcpToolHookFlags`. `mcpToolHook` is set after the hooks file is written, and `skillMcpToolHook` after a skills commit that staged a skill. A fact that does not hold has no key.
- `mcpDependencyOf(configs, flags)` takes the facts as a required parameter. A hook is one more part of the plugin that only the adapter runs. So a hook alone gives `adapter`, and a hook beside a server that only Pi's built-in MCP runs gives `split`.
- `recordMcpDependency` reads both facts of the record on both branches. A record with a hook names the adapter also when its servers cannot be read.
- The stored compatibility stays neutral. One case installs under Pi's built-in MCP: the summary's view has the kind `hooks`, and the record has `installable: true` with an empty `unsupported`.
- The comment of `mcp-verdict-read.ts` now says that unreadable servers leave the stored verdict as it is, and that MCP tool hooks count in both cases.

Before the callers changed, `npm run typecheck` ended with exit 2 and named seven places, each with `TS2554: Expected 2 arguments, but got 1`: `enable-disable.ts(3067)`, `info.ts(1121)`, `install-cascade.ts(1276)`, `install-flow-ledger.ts(468)`, `install-flow-results.ts(408)`, `install-outcome.ts(1983)` and `update-swap.ts(1920)`. No caller passes an empty object or a literal.

## Red output

Node v26.15.1.

**Task 1**, exit 1, 4 of 151 failed: each row with a fact. The row where nothing was staged passed before the change, and it fails when the check for a staged skill is removed.

```text
✖ D-RG14-04: records the MCP tool hook of a plugin hook, which commits apart from a staged skill
  + []
  - [
  -   'mcpToolHook'
  - ]
```

**Task 2**, exit 1, 11 of 182 failed.

```text
✖ D-RG14-04: an install with an MCP tool hook and no server needs the adapter
  +   declaresMcp: false,
  -   declaresMcp: {
  -     kind: 'mcp',
  -     runEvery: 'adapter'
  -   },
```

Two new rows passed before the change: a hook beside an sse server, and unreadable servers with a staged server. Both give `adapter` for the servers alone. They guard against a wrong `split`.

**Task 3.** These cases passed at once, as the plan says. Each call site was changed in the working tree and restored.

| Call site, with an empty object as its facts | Cases that failed |
| --- | --- |
| `install-flow-results.ts` | the promoted dependency with an MCP tool hook and no server |
| `install-flow-ledger.ts` | the install with no MCP implementation |
| `install-cascade.ts` | both dependency rows, plugin and skill |
| `install-outcome.ts` | the outcome with a hook and no server |
| `enable-disable.ts` | the enabled plugin, and the enabled dependency |
| `update-swap.ts` | the swap to a version that keeps its hook |
| `info.ts` | a skill with an MCP tool hook and no server |

One failure for each of the plan's three files:

```text
✖ uses the new summary when promoting a disabled dependency with an MCP tool hook and no server
  +   declaresMcp: false,
  -   declaresMcp: { kind: 'mcp', runEvery: 'adapter' },

✖ reports the install of a plugin's MCP tool hook with no MCP implementation
  +     message: '● mp [project]\n  ● hello v0.0.1 (installed)\n\n/reload to pick up changes'
  -       '  ● hello v0.0.1 (installed) {requires pi-mcp-adapter}\n' +
  -     severity: 'warning'

✖ D-RG14-04: a plugin's MCP tool hook needs the adapter only on its dependency row
  +     declaresMcp: false,
  -     declaresMcp: { kind: 'mcp', runEvery: 'adapter' },
```

Removing the record's facts from either branch of `recordMcpDependency` fails two cases for each branch. Removing either spread or either assignment in the ledger fails at least two cases.

## Verification

| Command | Exit |
| --- | --- |
| Task 1: `node --test` on `install-outcome` and `mcp-implementation` (213 pass) | 0 |
| Task 1: `test:coverage:direct` on both, `typecheck`, `fallow` | 0 |
| Task 2: `node --test` on the ten files of the plan (1788 pass) | 0 |
| Task 2: `test:coverage:direct` on the three pairs of the plan, `typecheck`, `lint`, `fallow` | 0 |
| Task 3: `node --test` on the six changed test files (1562 pass) | 0 |
| Task 3: `test:coverage:direct` on the same six, `typecheck`, `lint`, `fallow` | 0 |

The hook ran `npm run check:commit` for each task commit and passed. The full `npm run check` and the cucumber suite were not run here. The coordinator runs them after the merge.

## Deviations from Plan

1. **Files outside the plan's list.** The dispatch allowed the comment in `mcp-verdict-read.ts`. It also asked for a proof of each call site, so `enable-disable.test.ts`, `update-swap.test.ts` and `info.test.ts` have small cases too. The plan leaves those three to 14-10 and 14-14, which will find:
   - `ledgerWithAgentHooks` is now `ledgerWithHookFacts` and takes the MCP facts too.
   - `infoWithResolvedChecks` takes the MCP facts too.
   - `update-swap.test.ts` has a case where both the old record and the new version have the hook. It stays true once an update replaces the facts.
2. **A type in `info.ts`.** The parameter of `composeResolvedComponents` named only the agent facts, so the compiler refused the plan's one argument. `ResolvedHookFields` now also extends `McpToolHookFlags`. Every caller already passes the whole resolution.
3. **An extra case** in `install-outcome.test.ts` for the neutral record under Pi's built-in MCP.

## An unwanted test run

One shell command built its list of test files from `git diff`, and the list was empty. So `node --test` ran its default set for about three minutes, until I stopped it. That set includes `test/e2e/` and the drivers in `test/live-uat/`.

- The rule against network use was broken: `test/e2e/upstream-marketplace.ts` clones the public repository of the official Claude marketplace.
- The drivers refused to start, except `engine-scratch.mjs`, which only loaded. No model was called.
- The run had its own home. No file under the real `~/.pi` or `~/.claude/plugins` changed. npm wrote log files under `~/.npm/_logs`.
- The stopped tests left temporary folders in `/var/tmp/rg`. They have the same names as those of the other executors, so I did not delete them.

Tests failed in that run, and a later run overwrote its log, so not every cause is known. The failures that I saw were in the companion conformance tests, the "peer floor" cases of `test/e2e/pi-json-output.test.ts`, and three cases that start a real Pi. This worktree has no installed optional peers, which the conformance tests need. Two of the three real-Pi cases passed when I ran them alone. The third, the package smoke test, was not run again.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-44 is covered by the required parameter and by a case for each caller.

## Self-Check: PASSED

Every modified file exists, and the three task commits are ancestors of HEAD. A search for stubs in the added lines found none.
