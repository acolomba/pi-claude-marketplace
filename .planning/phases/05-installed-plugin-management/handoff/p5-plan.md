<planning_context>
**Phase:** 5 (Installed Plugin Management), directory .planning/phases/05-installed-plugin-management
**Mode:** standard. TRACER_MODE true. REVERSIBILITY_GATES false (rate decisions, but add no human checkpoint: this run is unattended). MVP_MODE false. WALKING_SKELETON false. Granularity standard.

<required_reading>
- .planning/STATE.md
- .planning/ROADMAP.md, section "Phase 5" (and the criteria of Phases 6 to 8, which receive work)
- .planning/REQUIREMENTS.md
- .planning/phases/05-installed-plugin-management/05-CONTEXT.md (binding decisions, including "Decided after research")
- 05-RESEARCH.md in that folder, whole. It was written before CONTEXT was sharpened, and it quotes the older text. CONTEXT wins, and the Open Questions are settled there.
- 05-PATTERNS.md (CONTEXT wins here too) and 05-VALIDATION.md
- .planning/phases/04-compatibility-and-batch-installs/04-01-PLAN.md, section "Execution contract", and 04-06-PLAN.md as an example of a plan
- 04-CASES.md there (record form, cases, faults, reviewed differences, "Weak proofs"), 04-REVIEW-DISPOSITION.md and 04-08-SUMMARY.md
- .planning/phases/01-persistent-browser-and-first-install/01-CASES.md, first 170 lines ("Controls that span phases")
- docs/interactive-tui-harness.md
- .agents/skills: local-verification, cucumber, typescript-style, typescript-unit-tests, tui-design
- .claude/gsd-core/references: planner-failing-direction.md, planner-verify-command-validation.md, specless-probe-fallback.md, prohibition-probe.md
</required_reading>

**Requirement IDs, each in at least one plan's `requirements` field:** PBL-06, PBL-07, PBL-08, PBL-09

**Shape.** Use RESEARCH "Order of work" as the start: eight plans, never more than nine. Plans run one after the other on one tree, so each plan is its own wave. Research names plans 2, 4 and 6 as being at the size limit and says how to split 4 and 6. A plan must fit one executor context (200,000 tokens). Each plan ends with its area finished and the tree green: scenarios pass on the pin and in Pi, its comparison cases match or have a recorded reviewed difference, its ledger rows are recorded, and `05-CASES.md` names them. No plan may leave a control visible that does nothing (staging rule). The last plan runs the whole evidence set on one tree and closes the audit.

**The routes that stop early.** H1, H5, H6, J1, J2, J3, Q1, Q3 and Z5-journey get their full length in the plan that ships the control they stop at. After this phase no entry of it is left in `scripts/tui-unshipped.mjs`.

**Every row of the RESEARCH inventory (E, U, R, N, B, P, X, Y) must have one owning plan.** Put the inventory IDs that a plan owns in its objective. A row that belongs to a later phase is listed with that phase.

**Decision coverage.** 05-CONTEXT.md has D-01 to D-24. Cite each ID in `must_haves.truths` of the plan that delivers it, such as "… (D-04)". A gate reads that. The entries under "Decided after research" need an owner too. These IDs stay out of source, tests, scripts and commit messages, and the plans must tell the executor so. Sources and tests cite `TUI-S…`, `PBL-…`, `PBO-…`, `D-PBT-…` and `NFR-…`.

**Edge coverage.** The phase has no SPEC, so the fallback applies. A deterministic probe proposed the edges in /tmp/claude-1000/s/748762790455/scratchpad/p5-coverage.json. For each, write a plain-string truth in `must_haves.truths` when it has a testable criterion, else an object `{ statement, verification: backstop }`. An unclassified row stays a flagged assumption. Never drop one silently. One truth may cover several edges when it names them. Recall prohibitions too, and write the kept ones in `must_haves.prohibitions` without any `check_*` field, as specless-probe-fallback.md section C says.

**Security.** Each plan has a `<threat_model>` block, ASVS level 1, blocking on high. Threat IDs `T-05-NN` are unique across the phase. Each SUMMARY needs a `## Threat Flags` section. Look at: data that is deleted without the user seeing it; a removal that takes more than its question named; consent for an update that the sync overtakes; control characters in plugin text; a failed read that looks like "nothing needs it"; Retry that acts on changed data; new dependencies that an update brings in; NFR-5 (when the browser may use the network).

**No external API and no assumption change** were detected, so no COVERAGE.md and no assumption-delta block.
</planning_context>

<facts_from_earlier_phases>
- `words` needs each new verb. `isWorkRow` in `features/lib/plugin-picker.ts` must learn each new work row, of the form `Updating app@tools …`. `refuses()` stands before the first read. Wrap the items of a new form in `heldItems`. `renewPages` handles page kinds by name. A result without input calls `endNotice` first. A new kind of result needs its text in `seedResult` or `seedFailure` of `tui-reference.mjs`. `retrySelection` needs a rule for each new operation: without one it treats the action like Disable.
- To compare a failure, give the fixture a `failure` and mark the step with `fails` or `failing(...)`. The pin can fail only once in a run. A case that opens a removal form joins `needsRemovalControls` today; that rule ends when Keep data and Prune ship.
- The running operation lives in `BrowserSession` (`work`, `view`). A browser has `own` work: closing it cancels only that. While an operation runs, `i` and form rows are refused. Info is a live page whose text is built for each frame. State that outlives one browser belongs in `BrowserSession`.
- `choicesOf(form).scope` is the scope that counts, not `form.scope`. `pluginLayer` in browse.ts decides which configuration Space writes. The question of a removal uses `expectedRemoval` and `retainedBy`; `askAgain` is its Retry.
- New control: register its pointer target in the frame that draws it, give it a key, add it to the table of the `TUI-S83` test. Call `dropFrame` on every state change that can move a row. Call `this.pointer.press(…)`. Regular mode has no mouse, so every action needs a key.
- `scripts/tui-unshipped.mjs` is the one list of controls that Pi lacks: `plugin updates` (rows `Update now`, `Reinstall`, `Update plugins`, `Reinstall plugins`, `Prune unused dependencies`) and `removal options` (`[ ] Keep data`, `[ ] Prune unused dependencies`) end in this phase, with every rule that names them. The comparison is green now and must be green after each plan.
- Lasting reviewed differences: the dependencies line, P15-mixed (TUI-S18), P7-notice (TUI-S81), `nameCompanion`, U11, and those that 04-CASES.md lists. The missing ` Pending ` tab ends with Phase 7. The `info --fetch` rule on Messages is permanent.
- Comparison routes use `typed()`, `ignored()`, `pasted()`, `ignoredPaste()`, `click("text")`, `bar("thumb")`, `tabTo(…)`. A clicked text must stand once on each side, also at 60x20. No route starts with a press. A resize needs `droppedResizes`. A route cannot close from a form with Exit: use `Interrupt X Exit`. A new visual route needs entries in `lengths` and in the self-test's route list. Titles that exist only in Pi go into `onlyInPi`; a scenario that continues only in Pi goes into `firstOnlyInPi`. `inject` in `tui-case-proof.mjs` and `replayEntry` are at their complexity limit.
- Every new scenario needs a comparison route, also a Pi-only one (`productionOnly`). One fault for each case, and a fault must name a `Then` step. A new `@mcp` case goes into `builtinToo`. `check:features` refuses a `Given` after a `When` or `Then`.
- `features/step_definitions/plugin/picker.steps.ts` must not gain an import. Lines added to any step file shift line numbers in the ledger, which `--audit-cases` does not report. The plans record their own rows, and the last plan makes one full recording. Copy the recorder's output unformatted.
- Ledger now: 325 rows, 202 scenarios on the pin, 294 comparison cases in 4,714 cells, 41 self-tests, 306 adapter and 19 builtin scenarios. The full evidence takes about 45 minutes in parallel parts, the full project check about 30.
- After a row is added above a list, run all faults once: ledger audits do not notice a dead fault. Put new row faults into the `rowFaults` table.
- A changed result text can break `test/edge/handlers/plugin/browse.test.ts` without the commit hook noticing: run it by hand. A result that gets a `Retry` also gets `See Messages.`
- `plugin-browser.ts` has about 3,900 lines. New pages and rules go into modules of their own, each with its paired test and 100% direct coverage. Constructor parameter properties fail in Node. A local variable named `options` in plugin-browser.ts confuses fallow.
- Retry with consent got a serious defect in each of three reviews of the batch installs. Read 04-REVIEW-DISPOSITION.md: consent and offers belong to one plugin, a decision stays with the last facts that were shown, and every early return must keep or clear consent on purpose.
- An executor runs independent slow checks side by side (`shard.sh`, `--parallel`), and before its last commit `npm run test:modules`.
- Commit hooks replace curly quotes and long dashes outside `.planning/`: write them as escapes.
</facts_from_earlier_phases>

<contracts>
- Frontmatter: phase, plan, type, wave, depends_on, files_modified, files_deleted, autonomous: true, requirements, must_haves.
- Every task has `<read_first>`, `<action>` with concrete identifiers and target states but no code blocks, `<verify>`, `<acceptance_criteria>` that can be checked, and `<done>`. A task with behavior has `tdd="true"` and a `<behavior>` block. Every task has a `<reversibility rating>`.
- Every runnable `<automated>` command has a `<fails_when>` right after it naming an observable signal. A Cucumber or test-name filter that matches nothing passes silently, so its signal must include the zero-match summary or a count.
- Validate every verify command as planner-verify-command-validation.md says, within the limits below.
- Paths in the plan name git-tracked source or a new file. Check with `git ls-files`.
- Each plan has a section "Artifacts this phase produces" listing its new files, functions, types and fields.
- Final verification of each plan: the area's comparison cases, then one `npm run check` on the finished tree, which the orchestrator runs. The executor does not run the full check itself.
- Each plan tells the executor to write "Decisions to revisit" in its SUMMARY.
- Put the shared execution contract into the first plan and let the others refer to it.
- Keep each plan readable: at most about 25 KB.
- User-visible texts are exact in the plan. Take them from the pin when it has them. When it has none, write short sentences in plain English, and list each text under "Decisions to revisit".
</contracts>

<limits_now>
- Change nothing outside `.planning/phases/05-installed-plugin-management/`. No commit, no change to STATE.md or ROADMAP.md.
- Run no full suite, no `npm run check`, no full comparison and no full lint. Reading, short `node` probes, one unit test file or one scenario are fine.
- A command that needs a heavy run to validate gets its shape validated only. Say so in your return.
- STATE.md still says Phase 4, whose closing waits for an answer of the user. Its code is final.
</limits_now>

<output>
Write 05-01-PLAN.md to 05-0N-PLAN.md in the phase directory.
Return `## PLANNING COMPLETE` with a table of plans (wave, area, inventory IDs, requirements, decisions), the deviations from RESEARCH and why, anything in CONTEXT that you could not meet, and "Decisions to revisit" (choice, alternative, later cost). At most 60 lines.
</output>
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
