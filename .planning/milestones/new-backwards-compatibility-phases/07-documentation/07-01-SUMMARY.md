---
phase: 07-documentation
plan: 01
subsystem: docs
tags: [readme, reset, upgrade]
requires: []
provides:
  - "README.md and README.es.md: the /claude:plugin reset command reference entry"
  - "README.md `### Upgrading` (anchor #upgrading) and README.es.md `### Actualizar la extensión`"
affects: [README.md, README.es.md]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified: [README.md, README.es.md]
decisions:
  - "The reset prose states the --partial gap in one sentence (orchestrator addition): reset never installs with --partial, a plugin that needs it shows as failed, install it afterwards with /claude:plugin install --partial <plugin>@<marketplace>"
  - "The Upgrading passage quotes no warning text; it paraphrases GEN-02/GEN-03"
status: complete
metrics:
  duration: ~15 min
  completed: 2026-12-07
actuals:
  tokens: 4500
  tasks: 3
  commits: 1
plan_head_before: 7cd2e8caf269cd97961329770aacca79cc54f50a
plan_head_after: 89094ef4
requirements: [DOC-01]
---

# Phase 7 Plan 01: README reset command and upgrade step Summary

README.md and README.es.md now document `/claude:plugin reset [--scope user|project] [--keep-data]` under Command reference > Plugin (what it removes and keeps, the rebuild from `claude-plugins.json` and `claude-plugins.local.json`, the config-file rule, scope order, the `--partial` gap, the data rule, `/reload`), and an Upgrading passage under Usage (run reset in the first session after an upgrade, then `/reload`).

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Reset command block in both READMEs (tracer) | 89094ef4 |
| 2 | Reset prose and the Upgrading passage | 89094ef4 |
| 3 | Writing pass, translation parity, commit | 89094ef4 |

All three tasks land in one commit, as Task 3 requires (both files in one `docs(readme):` commit). The tracer gate (Task 1 verify plus the pre-commit Markdown hooks) passed before the prose was added.

## Gate results (start -> end)

| Gate | Start (7cd2e8ca) | End |
| ---- | ---------------- | --- |
| `grep -c '^/claude:plugin reset' README.md` | 0 | 4 |
| `grep -c '^/claude:plugin reset' README.es.md` | 0 | 4 |
| `diff <(grep '^/claude:plugin' README.md) <(grep '^/claude:plugin' README.es.md)` | empty | empty |
| `diff <(grep -E '^```' README.md) <(grep -E '^```' README.es.md)` | empty | empty |
| reload < reset < `#### Remote plugins` / `#### Complementos remotos` (line numbers) | n/a | 551 < 557 < 582 in both |
| `grep -c '^### Upgrading$' README.md` | 0 | 1 |
| `grep -c '^### Actualizar la extensión$' README.es.md` | 0 | 1 |
| `grep -c -- '--keep-data' README.md` | 2 | 5 |
| `grep -c -- '--keep-data' README.es.md` | 2 | 5 |
| Upgrading passage: `/claude:plugin reset` count | 0 | 1 |
| Upgrading passage: `/reload` count | 0 | 2 |
| Upgrading passage: `[0-9]+\.[0-9]+\.[0-9]+` count | 0 | 0 |
| `grep -c '^#'` README.md / README.es.md | 25 / 25 | 26 / 26 |
| Orchestrator addition: `grep -c 'never installs with \`--partial\`' README.md` | 0 | 1 |
| Orchestrator addition: `grep -c 'nunca instala con \`--partial\`' README.es.md` | 0 | 1 |
| Orchestrator addition: `grep -c '\`/claude:plugin install --partial <plugin>@<marketplace>\`'` per file | 0 / 0 | 1 / 1 |
| `SKIP=npm-check pre-commit run --files README.md README.es.md` | -- | exit 0 (no fixer rewrites) |
| Commit hooks (gitlint, mdformat, markdownlint-cli2, TruffleHog) | -- | passed |

The `/claude:plugin reset` count is 4 per file, not 3: the reset block has three lines and the Upgrading block has one more.

## Judgement calls

- The `--partial` sentence keeps the command inline (backticks), not in a `text` block, so the plan's `^/claude:plugin` diff gate keeps comparing only real code-block lines; it is one sentence as the orchestrator asked.
- "Unless its config entry names a version" (English) / "salvo que su entrada en la configuración indique una versión" (Spanish) states the pin rule without naming a field, because the README does not document a version key in plugin entries.
- The Upgrading passage says "each scope that an earlier release wrote". A state written by a newer or unknown release gets a different remedy (move `state.json` aside first); the README leaves that case to the warning text itself.
- The "skills and commands already staged still load" sentence was checked against `orchestrators/discover.ts` (GEN-02: a scope of another generation still offers its staged skills and prompt templates).
- Spanish uses "Reset" as the command name in prose (as the file does for `apply` and `prune`) and the file's terms: complemento, mercado, ámbito, archivo de configuración, carga, advertencia, carpeta de datos.

## Deviations from Plan

None in content. One process note: tasks 1 and 2 were not separated by an intermediate commit, which matches the plan (only Task 3 commits).

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- README.md and README.es.md modified and committed in 89094ef4 (`git log -1 --name-only` lists both).
- 89094ef4 is an ancestor of HEAD.
