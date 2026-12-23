---
phase: 14-mcp-tool-hooks
plan: "10"
subsystem: resolver
tags: [mcp, hooks, verdict, install, update]
requires:
  - phase: 14-mcp-tool-hooks
    provides: The verdict rule and the two optional facts (14-06), the runnable type mcp_tool (14-07), the ledger, the callers and the rows (14-08)
provides:
  - recordMcpToolHook, which reads the two facts from a hooks config
  - Both facts on a fresh resolution, from the plugin's hooks and from its skills' frontmatter
  - An update that replaces the facts of each bridge that committed
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [Verdict derived at each read from a neutral record]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-need.ts
    - test/domain/components/hooks/mcp-tool-need.test.ts
    - features/hook/mcp-tool-install.feature
  modified:
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
key-decisions:
  - "D-RG14-04 is built as written. It is settled autonomously and awaits maintainer review."
requirements-completed: []
actuals:
  tokens: 9332
  tasks: 2
  commits: 2
plan_head_before: 2fb450ab4e30ca3605dfe68188af2942155831b3
plan_head_after: d5ff6e93c218723e657e5e09835f01400363f27a
duration: 50min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 10: What each MCP implementation makes of an MCP tool hook Summary

The resolver now reads whether a plugin's own hooks or its skills' hooks call an MCP tool. So install, list, enable and update say what the MCP implementation of the session can do with such a hook. HTYP-07 stays open.

| MCP implementation | Plain install | Row of the installed plugin |
| --- | --- | --- |
| pi-mcp-adapter | installs | `(installed)` |
| Pi's built-in MCP | refused with `{unsupported hooks}` and the `--partial` hint | `(partially-installed) {unsupported hooks, requires pi-mcp-adapter}` |
| none | installs | `(installed) {requires pi-mcp-adapter}` |

The hook is staged in every case, and the record stays neutral: `installable: true` with an empty `unsupported`. One case reads that record after an enable under each of the three.

## Task commits

1. `e7c40b12` reads the facts and adds the four scenarios.
2. `d5ff6e93` replaces the facts at an update and adds the enable cases.

## What was built

- `recordMcpToolHook` keeps a fact in the bag `mcpToolHookFlags`. It reads the hooks that remain after the drops, so a dropped or skipped hook gives no fact. `resolveHooks` and `resolveSkillHooks` call it beside `recordAgentHook`.
- `materializableFields` spreads the bag into the resolution. The copy in `materializableViewFor` and its comment were already there (14-06).
- `replaceHookFacts` clears both facts of one bridge and sets the ones that the new version declares. When the skills commit fails after it placed files, the new facts are added and the old ones stay.
- `fallow dupes` did not report the two recorders as a clone, so they share no helper.

## Red output

Node v26.15.1.

**Scenarios.** All four failed before the change, because the plugin installed whole and no row named the adapter. The two profiles each exited with 1.

"Installing a plugin with an MCP tool hook asks for --partial, under Pi's built-in MCP":

```text
      'severity',
+     'info'
-     'error'
      'needs reload',
+     'true'
-     'false'
-     'summary',
-     'A plugin operation has failed.'
```

"Installing with --partial a plugin with an MCP tool hook names pi-mcp-adapter, under Pi's built-in MCP", and in the same words "A plugin with an MCP tool hook installs with no MCP implementation and names pi-mcp-adapter":

```text
      'severity',
+     'info'
-     'warning'
-     'summary',
-     'A plugin operation needs attention.'
```

"The plugin list shows a plugin with an MCP tool hook as partially installed, under Pi's built-in MCP":

```text
+     'installed',
+     '',
-     'partially-installed',
-     'unsupported hooks, requires pi-mcp-adapter',
```

**Unit cases of task 1**, exit 1: the new test file could not load its module, and four cases failed: the plugin's fact, the skill's fact, and the two with a real plugin folder. The two cases that expect no fact passed before the change. They guard against reading the declared hooks instead of the kept ones.

**Unit cases of task 2**, exit 1, 9 of 670 failed: the eight new swap rows, and the swap to a version that declares nothing.

```text
✖ a swap D-RG14-04: adds an MCP tool hook of the plugin
  + []
  - [
  -   'mcpToolHook'
  - ]
✖ GEN-05: an all-success swap to a version that declares nothing saves a record that loads back complete
  +   mcpToolHook: true,
  +   skillMcpToolHook: true,
```

**Enable cases.** They passed at once, because 14-08 changed the caller. With an empty object as the facts in `stagedMcpSignal`, the cases for the built-in MCP, for no implementation, and for the dependency failed. The file was then restored.

```text
+     '  ◉ foo v1.2.3 (partially-installed) {unsupported hooks}\n'
-     '  ◉ foo v1.2.3 (partially-installed) {unsupported hooks, requires pi-mcp-adapter}\n'
+       '  ● formatter@tools v2.1.0 (installed) {dependency enabled}\n'
-       '  ● formatter@tools v2.1.0 (installed) {dependency enabled, requires pi-mcp-adapter}\n'
```

The case for the adapter cannot fail that way, because its row has no marker. It proves that no `--partial` is asked for.

## Verification

| Command | Exit |
| --- | --- |
| Task 1: `node --test` on the four test files (354 pass) | 0 |
| Task 1: `test:coverage:direct` on the same four, `typecheck`, `fallow`, `check:features` | 0 |
| Task 1: `mcp-tool-install.feature` under `builtin` (3 scenarios) | 0 |
| Task 1: `mcp-tool-install.feature` and `mcp-tool-hooks.feature` under `adapter` (4 scenarios) | 0 |
| Task 2: `node --test` on `update-swap`, `enable-disable` and `install-outcome` (823 pass) | 0 |
| Task 2: `test:coverage:direct` on the first two, `typecheck`, `lint`, `fallow` | 0 |
| After both commits: `handler-types.feature` and the two features above under `adapter` | 0 |

All 361 test files of the orchestrators, the domain, the edge and the architecture also ran once with task 1 in place. The only failures were the nine cases of task 2, whose code was not written yet.

The hook ran `npm run check:commit` for both commits and passed. The full `npm run check` and the rest of the cucumber suite were not run here.

## Deviations from Plan

1. **Every admitted event runs `mcp_tool`.** So no such hook can be a type mismatch, and "an event that Claude Code does not run it on" has no case. The case for no fact uses `PreSkillShellCommand`, which this extension does not run, and `SessionStart` in a skill, which Claude Code skips.
2. **`materializableViewFor` is unchanged.** The plan asks for the copy and the comment there. Plan 14-06 had made both.
3. **The optional peers were copied, not installed.** The worktree had no `node_modules/.cache/optional-peers`, so it was copied from the coordinator's checkout. Git ignores the folder.

## Notes for later plans

- The row of a disabled dependency that an enable brings along reads `(installed) {dependency enabled, requires pi-mcp-adapter}` under Pi's built-in MCP. It names the adapter but not `unsupported hooks`. A dependency with an sse server has the same row (D-P3-13, D-MB-06), so this plan left it.
- As the plan says, two things stay for 14-14: the consent of a dependency move with an unreadable baseline, and the reason of `info` for the kind `hooks`.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-26 has the four scenarios and the enable cases. T-14-28 has a case for the hook that comes, the hook that goes, the hook that moves, and each failed commit. No dependency changed (T-14-SC).

## Self-Check: PASSED

Every created and modified file exists, and both task commits are ancestors of HEAD. A search for stubs in the added lines found none.
