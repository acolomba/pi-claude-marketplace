<verification_context>
Phase 05, Installed Plugin Management (milestone plugin-browser-tui). Mode: standard.
Phase goal: see the "Phase 5" section of .planning/ROADMAP.md. Phase folder: .planning/phases/05-installed-plugin-management/

Read first: every 05-0N-PLAN.md, 05-CONTEXT.md (binding decisions D-01 to D-24, with "Decided after research", which wins over the research), 05-RESEARCH.md, 05-PATTERNS.md, 05-VALIDATION.md, .planning/ROADMAP.md (also the criteria of Phases 6 to 8, which receive work), .planning/REQUIREMENTS.md, .planning/phases/01-persistent-browser-and-first-install/01-CASES.md ("Controls that span phases"), AGENTS.md, and the project skills cucumber, local-verification, typescript-unit-tests and typescript-style under .agents/skills/.

Requirement IDs that must all be covered: PBL-06, PBL-07, PBL-08, PBL-09.

Two deterministic probes have already run. Do not derive their verdicts again. Act on `severity` (blocker, warning, none):
- Verify-command paths: /tmp/claude-1000/s/748762790455/scratchpad/p5-verify-command-paths.json
- Failure directions: /tmp/claude-1000/s/748762790455/scratchpad/p5-verify-failure-directions.json
A non-empty readError is a warning, not a pass.

Known, and not findings by themselves: plans run one after the other on purpose. Unclassified edges are flagged assumptions. The ROADMAP plan list still says TBD: the orchestrator writes it later. Thresholds of the self-test, scenario, folder and ledger counts are calculated, not observed.

Look hard at:
1. Each plan leaves the tree green and usable, and its scenarios fail without the behavior.  The comparison is green now. Check that every entry of `scripts/tui-unshipped.mjs` that belongs to this phase is removed by a named plan.
2. Contradictions with CONTEXT.md, or with the staging, pointer and Escape rules of the earlier phases. The planner made choices it could have made otherwise; judge each against CONTEXT.md and .planning/sketches/MANIFEST.md: Keep data and where each form opens, the removal question and its confirmed names, consent for an update that the sync overtakes, which configuration a change writes, marks of mixed results, Retry.
3. Correctness of the design against the real code: the result rows of the typed commands, failure rows named after the marketplace, the check before the swap in `update`, the confirmed prune keys in `uninstall`, `--local` and `prune`, locks (retries: 0), the generation and scope-roots gates, NFR-5, control characters in plugin text.
4. Anything promised to "a later plan" that no later plan does. Every row of the RESEARCH inventory (E, U, R, N, B, P, X, Y) must have an owner that really tests it.
5. File names, functions, commands and line references that do not exist in the tree.
6. Whether an executor could finish each plan in one context (200,000 tokens). Name a split only if one is needed.

You are read-only: change no file. Run no Cucumber, comparison, lint, coverage or full check.
Return `## VERIFICATION PASSED` or `## ISSUES FOUND` with a structured list: plan, task, severity (blocker or warning), evidence, and what must be true once fixed.
</verification_context>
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
