---
phase: 14-mcp-tool-hooks
plan: "14"
subsystem: plugin-orchestrators
tags: [mcp, hooks, verdict, update, apply, info]
requires:
  - phase: 14-mcp-tool-hooks
    provides: The verdict rule and the two facts of a record (14-06), the MCP dependency that counts an MCP tool hook (14-08), the facts of a fresh resolution (14-10)
provides:
  - One rule that tells a hook that no implementation runs from one that only Pi's built-in MCP cannot run
  - RecordDegradeBaseline.stored, the kinds that the record itself holds
  - A note in info that says why MCP tool hooks do not run
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [Verdict derived at each read from a neutral record]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/hook/mcp-tool-install.feature
key-decisions:
  - "D-RG14-04 is built as written. It is settled autonomously and awaits maintainer review."
requirements-completed: []
actuals:
  tokens: 15203
  tasks: 3
  commits: 3
plan_head_before: b876e0b2e99f6943d7bd45d1e59d63caec4469b7
plan_head_after: d6d52edf301e633474616c1ffe3015a17805294f
duration: 46min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 14: Consent, info and the switch for MCP tool hooks Summary

`apply` and a dependency move now ask for `--partial` when a new version loses a hook that Pi cannot run, and not for an MCP tool hook that only Pi's built-in MCP cannot run and the plugin already has. `info` says why such a hook does not run. HTYP-07 stays open.

## Task commits

1. `a9b02f48` moves a dependency with an MCP tool hook without asking.
2. `8c12c9dd` asks before a new version loses a hook that Pi cannot run.
3. `d6d52edf` adds the note of `info` and the scenarios for the switch.

## What was built

`newlyDroppedKinds` holds the rule for every caller:

| Where the lost kind comes from | It is a new loss when |
| --- | --- |
| The active MCP implementation alone (`mcpServers`, or `hooks` for an MCP tool hook) | the record could be read and its effective kinds lack it |
| `hooks`, when no implementation runs the hook | the record's stored kinds lack it |
| Any other kind that no implementation runs | the record's effective kinds lack it, as before |

- The baseline has the required member `stored`, and `degradeBaselineOf` takes the record first. The compiler named its three callers.
- `dropsNothingNew` still answers no at once for a kind that no implementation runs, except `mcpServers`. So a dependency that gains a `PermissionRequest` hook keeps its old version.
- A record that cannot be read excuses only what the active implementation alone drops, and such a move goes on as partial. It never excuses a hook that no implementation runs, also when the record has an MCP tool hook.
- The note is `mcp_tool hooks do not run: Pi's built-in MCP has no call for an extension`. It shows once, only under the built-in MCP, and not for a disabled plugin. Nothing about the verdict is stored.

## Red output

Node v26.15.1.

**Task 1**, "Installing a plugin under Pi's built-in MCP moves a dependency with an MCP tool hook, installed without --partial, without asking", exit 1. The dependency did not move:

```text
      'severity',
+     'error'
-     'warning'
      'needs reload',
+     'false'
-     'true'
      'summary',
+     'Some plugin operations have failed.'
-     'A plugin operation needs attention.'
```

Unit cases, exit 1, 2 of 135 failed: the drop row for an unreadable record, and the candidate whose drop the record already makes. The row for a record without the hook, and both refusals, passed before the change. They guard against a rule that is too wide.

**Task 2**, "Apply asks before it moves a plugin with an MCP tool hook to a version with a hook that Pi cannot run", exit 1. The plugin moved without a question:

```text
      'severity',
+     'info'
-     'warning'
      'needs reload',
+     'true'
-     'false'
      'tally warnings',
+     '0'
+   ],
+   [
+     'tally success count',
      '1'
```

Unit cases, exit 1, 10 of 695 failed: seven that read the new member, the drop row for a record whose `hooks` is effective only, and two of the six convergence cases:

```text
✖ D-RG14-04: under Pi's built-in MCP, a hook Pi cannot run, added to an MCP tool hook, needs consent
✖ D-RG14-04: under Pi's built-in MCP, a hook Pi cannot run, added to an uncontained record with an MCP tool hook, needs consent
```

**Task 3**, the two `info` scenarios under the built-in MCP, exit 1, with the same difference:

```text
-     'plugin notes',
-     "mcp_tool hooks do not run: Pi's built-in MCP has no call for an extension"
```

Unit cases, exit 1, 5 of 430 failed: each case that expects the note.

The other cases passed at once. Each was proved with a change in the working tree, which was then restored:

| Change | What failed |
| --- | --- |
| The note for every implementation | "Info of a plugin with an MCP tool hook has no note under pi-mcp-adapter" |
| The `mcp_tool` row of the router pointed at an executor that does nothing | "A plugin installed under Pi's built-in MCP runs its MCP tool hook after a restart with pi-mcp-adapter": `+ 'bash returned: (no output)'`, `- 'bash failed: PreToolUse:Bash hook error: policy denied'` |
| The rule for `hooks` taken out of `effectiveMcpCompatibility` | the switch to the built-in MCP: `+ 'installed'`, `+ 'requires pi-mcp-adapter'`, `- 'partially-installed'`, `- 'unsupported hooks, requires pi-mcp-adapter'` |
| No hook facts for the fresh resolution in `info` | six `info` cases, see below |
| No hook facts in `recordMcpDependency` | five `info` cases and both list rows |
| The note for a disabled record too | the disabled case |

The case for a plugin that is not installed and whose only MCP part is the hook, with no hook facts in its `mcpDependencyOf` call:

```text
✖ D-RG14-04: info on a plugin that is not installed requires pi-mcp-adapter for its MCP tool hook, its only MCP part, with no implementation
  +       '    skills: scan'
  -       '    skills: scan\n' +
  -       '    requires: pi-mcp-adapter (missing)'
```

## Verification

| Command | Exit |
| --- | --- |
| Task 1: `node --test` on the three test files (172 pass) | 0 |
| Task 1: `test:coverage:direct` on two pairs, `typecheck`, `fallow`, `check:features` | 0 |
| Task 1: `mcp-tool-install.feature` and `verdict-install.feature` under `adapter` (7 scenarios) | 0 |
| Task 2: the whole command as one chain (695 unit cases; 4 scenarios under `builtin`, 5 under `adapter`) | 0 |
| Task 3: the whole command as one chain (430 unit cases; 6 scenarios under `builtin`, 5 under `adapter`) | 0 |
| After all commits: `verdict-install`, `verdict-apply` and `verdict-info` under `builtin` (10 scenarios) | 0 |
| After all commits: `verdict-install` and `http-info` under `adapter` (9 scenarios) | 0 |

The hook ran `npm run check:commit` for the three commits and passed. The full `npm run check` and the rest of the cucumber suite were not run here. The coordinator runs them after the merge.

## Deviations from Plan

1. **The switch away from the adapter needs two restarts.** The plan expects the row `partially-installed` after a restart without pi-mcp-adapter. In fact the adapter turns Pi's built-in MCP off in the user's settings, so no implementation runs after that restart, and the row is `installed` with `requires pi-mcp-adapter`. The user must also turn the built-in MCP on. The scenario now checks both states, and its title is "After a switch from pi-mcp-adapter to Pi's built-in MCP a plugin's MCP tool hook is skipped and the list shows the plugin as partial". No plugin command runs in between. The code follows D-RG14-04 in both states. The hook's skip is checked under the built-in MCP only.
2. **A sixth convergence case.** It covers a record that cannot be read, has an MCP tool hook, and meets a new version with a hook that Pi cannot run. It must ask.
3. **The optional peers were copied** from the coordinator's checkout into `node_modules/.cache/optional-peers`, because the worktree had none. Git ignores the folder.

## Notes for later plans

The documentation should say that a user who removes pi-mcp-adapter also has to turn Pi's built-in MCP on, because the adapter turned it off. Until then the list shows a plugin with an MCP tool hook as `installed` and names pi-mcp-adapter.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-37 has the scenario with the `PermissionRequest` hook and three unit cases. T-14-38 has the switch scenarios and the note. T-14-39 has the cases for a record that cannot be read. No dependency changed (T-14-SC).

## Self-Check: PASSED

Every modified file exists, and the three task commits are ancestors of HEAD. A search for stubs in the added lines found none.
