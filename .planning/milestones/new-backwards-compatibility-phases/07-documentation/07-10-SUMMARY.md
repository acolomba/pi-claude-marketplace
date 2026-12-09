---
phase: 07-documentation
plan: 10
subsystem: docs
tags: [hooks, env-vars, skills, reset, upgrade]
requires: []
provides:
  - "docs/hooks-compatibility.md, docs/env-vars.md, docs/skills-commands-compatibility.md: every note for a plugin that an earlier release installed points at /claude:plugin reset and links ../README.md#upgrading"
affects: [docs/hooks-compatibility.md, docs/env-vars.md, docs/skills-commands-compatibility.md]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified: [docs/hooks-compatibility.md, docs/env-vars.md, docs/skills-commands-compatibility.md]
decisions:
  - "The hooks page's --keep-data warning reads 'Reset deletes the data of each plugin unless you add --keep-data' (not the possessive 'plugins' data'), from the simple-english pass"
  - "The env-vars --partial bullet splits the plan's long reset sentence into three: reset never uses --partial; such a plugin shows as failed and is not installed; a required option with no default still needs it (D-PG10-06)"
  - "The last sentence of the UserPromptExpansion paragraph now says 'A load does not restore the groups', since 'them' would follow the reset sentences"
status: complete
metrics:
  duration: ~15 min
  completed: 2026-12-07
actuals:
  tokens: 3000
  tasks: 3
  commits: 1
plan_head_before: d2f00b501f9da34758756b49540fa581ca149052
plan_head_after: f7e8d450
requirements: [DOC-03]
---

# Phase 7 Plan 10: Earlier-release notes in the hooks, env-vars, and skills pages point at reset Summary

Six notes on three compatibility pages no longer send a user to `update` or `reinstall` for a plugin that an earlier release installed, a command GEN-03 now refuses. Each names `/claude:plugin reset` and links the README's `#upgrading` step. The hooks page says that reset deletes plugin data unless you add `--keep-data`. The two `--partial` notes say that reset never uses `--partial` and give the `/claude:plugin install --partial <plugin>@<marketplace>` step.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Three hook-group notes in docs/hooks-compatibility.md | f7e8d450 |
| 2 | Typed-argument and `--partial` notes in docs/env-vars.md, alias note in docs/skills-commands-compatibility.md | f7e8d450 |
| 3 | Writing pass, sweep, commit | f7e8d450 |

The plan commits the three pages once, at the end of Task 3, so all three tasks share one commit.

## Notes changed

- docs/hooks-compatibility.md, "`UserPromptExpansion` groups install with no `--partial`": run reset once, then `/reload` (Upgrading link). Reset installs the plugin again (RST-03) and deletes plugin data unless you add `--keep-data` (RST-04). Until then, every command except `reset`, `help`, and `reload` refuses (GEN-03). The D-PG6-21 load sentence is kept.
- docs/hooks-compatibility.md, "`SessionStart` `clear`, `compact`, and `fork` groups install with no `--partial`": reset, run once after the upgrade, installs the plugin again with those groups (D-CF5-08, RST-03).
- docs/hooks-compatibility.md, matcher table row "`\|` and `,` lists in `SessionStart`, ...": reset installs the plugin again with those groups. Reset never uses `--partial`, so a plugin that still needs it shows as failed with its unsupported part as the reason. Then run `/claude:plugin install --partial <plugin>@<marketplace>` (RST-03). The new text has no `|`.
- docs/env-vars.md, "When the user invokes a command, a typed argument ...": the argument stays literal until reset, run once after the upgrade, installs the plugin again (Upgrading link, GEN-03).
- docs/env-vars.md, `### Plugin options` bullet "A plugin that you installed with `--partial` in an earlier release, because of its `userConfig`, ...": gets its options when reset installs it again (RST-03). Reset never uses `--partial`, so a plugin that still needs it (a `required` option with no default, D-PG10-06) fails and is not installed. Then run `install --partial` once (D-PG10-15, D-PG10-24). The `apply` sentence is gone.
- docs/skills-commands-compatibility.md, "An alias that is the name of another loaded Pi command ...": the D-PG11-01 alias arrives when reset stages the plugin again (Upgrading link, GEN-03, RST-03). The load sentence is kept.

Task 3 sweep: no other note in the three pages sends a user to a command other than reset for a plugin, record, or staged file that an earlier release wrote. The kept remedies are unchanged: the D-PG10-25 options message, the UF-1 `mcp_server` sentence, the D-PG5-11 missing-script notice, and the two session-file notes.

## Gate results (start at @489ba827 per plan, end at f7e8d450)

| Gate | Start | End |
| ---- | ----- | --- |
| hooks: earlier-release lines naming update/reinstall | 3 | 0 |
| hooks: earlier-release lines naming reset | 0 | 3 |
| hooks: `claude:plugin install --partial` | 0 | 1 |
| hooks: `README.md#upgrading` | 0 | 1 |
| hooks: `--keep-data` | 0 | 1 |
| hooks guards: D-PG6-21 / options / UF-1 / missing script / session note | 2/1/1/1/1 | 2/1/1/1/1 |
| env-vars: earlier-release lines naming update/reinstall | 2 | 0 |
| env-vars: earlier-release lines naming reset | 0 | 2 |
| env-vars: `claude:plugin install --partial` | 0 | 1 |
| env-vars: `does not stage it again` | 1 | 0 |
| env-vars: `README.md#upgrading` | 0 | 1 |
| env-vars guard: D-PG10-24 | 1 | 1 |
| skills: earlier-release lines naming reinstall/new version | 1 | 0 |
| skills: earlier-release lines naming reset | 0 | 1 |
| skills: `README.md#upgrading` | 0 | 1 |
| skills guard: load sentence | 1 | 1 |
| combined: earlier-release lines naming reset | 0 | 6 |
| `SKIP=npm-check pre-commit run --files` on the three pages | -- | exit 0 |

## Deviations from Plan

None - plan executed exactly as written. The small wording choices listed under `decisions` came from the simple-english pass. None of them changes a fact or a gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: docs/hooks-compatibility.md, docs/env-vars.md, docs/skills-commands-compatibility.md
- FOUND: f7e8d450 (ancestor of HEAD)
