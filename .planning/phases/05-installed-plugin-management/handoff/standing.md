<standing_rules>
Rules for every agent in this run. They override a workflow default that says otherwise.

- Work only in `/home/acolomba/src/pi-claude-marketplace-tui` (branch `features/tui`). Never `cd` to or edit the main checkout `/home/acolomba/pi-claude-marketplace`. Do not `cd` into subfolders; use paths from the repo root.
- Set `export TMPDIR=/var/tmp/pbt` before any test, Cucumber, browser comparison or other heavy command. Put throwaway scripts and captures there, not in the repo.
- Never read or write the real `~/.pi/agent`. A test or script that reaches the user scope runs under `withHermeticHome`, or with a temporary `PI_CODING_AGENT_DIR` and `HOME`.
- Never use `git stash`, `git commit --amend`, `--no-verify`, `git add -A`, rebase, reset --hard or push. Stage named paths only.
- `.planning/sketches/DECISION-SCRATCHPAD.md` and `.planning/debug/pi-browser-readiness.md` stay untracked. Do not edit, stage or delete them.
- Do not run `gsd-tools query config-set`.
- Commits follow `.agents/skills/committing/SKILL.md`: Conventional Commits, scope `browser`, title 5 to 72 characters, body lines at most 80. The message names no phase, plan, wave, task or milestone. GSD's suggested `docs(02): …` or `feat(02-01): …` titles break that rule, so do not use them.
- Comments and test titles cite durable IDs only (`TUI-S34`, `D-PBT-07`, `PBC-07`), never a phase, plan or wave number.
- Stop only processes that you started.
- When you make a choice that a maintainer could reasonably want to revisit, list it under a heading "Decisions to revisit" in your return and in the document you write: the choice, the alternative, and what it would cost to change later.
</standing_rules>
