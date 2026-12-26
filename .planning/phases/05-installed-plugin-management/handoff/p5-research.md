# Brief: research for Phase 5, Installed Plugin Management

Work only in the worktree /home/acolomba/src/pi-claude-marketplace-tui (branch features/tui). Start every shell command with `cd /home/acolomba/src/pi-claude-marketplace-tui;`. Follow .claude/agents/gsd-phase-researcher.md for your role and the output format.

**Goal.** Write `.planning/phases/05-installed-plugin-management/05-RESEARCH.md`. It answers "what does a planner need to know to plan this phase well?" The phase adds to the full-screen plugin browser: the effective state and overriding configuration of installed plugins, `Update now`, `Reinstall` with Keep data, the bulk forms `Update plugins`, `Reinstall plugins` and `Prune unused dependencies`, and the real removal question with Keep data and Prune. Requirements: PBL-06, PBL-07, PBL-08, PBL-09. Include a `## Validation Architecture` section, because Nyquist validation is on. Aim for at most 50 KB. Give file:line for every claim about code.

## Read first

- 05-CONTEXT.md in that folder. Its decisions D-01 to D-24 are fixed: research how to do them, not alternatives. Report a decision that the code or an approved TUI-S row makes impossible, unsafe or contradictory, with evidence.
- "Phase 5" in .planning/ROADMAP.md, the PBL rows of .planning/REQUIREMENTS.md, and in .planning/sketches/MANIFEST.md the TUI-S rows that 05-CONTEXT.md names (later rows win).
- `Controls that span phases` in .planning/phases/01-persistent-browser-and-first-install/01-CASES.md, and scripts/tui-unshipped.mjs.
- .planning/phases/04-compatibility-and-batch-installs/: 04-RESEARCH.md for form and depth, the lasting differences in 04-CASES.md, 04-REVIEW-DISPOSITION.md (what went wrong with Retry of a batch), 04-UAT.md.
- docs/interactive-tui-harness.md, and docs/output-catalog.md for uninstall, prune, reinstall, update, enable and disable.
- Code: extensions/pi-claude-marketplace/edge/browser/*.ts, edge/handlers/plugin/{browse,update,reinstall,uninstall,prune,enable-disable}.ts, edge/register.ts, edge/flag-catalog.ts, orchestrators/plugin/{update-*,reinstall-*,uninstall*,prune*,enable-disable*,materialize-latest,info,list-*}.ts, shared/notification-*.ts. Use codegraph_explore, or `npx --no codegraph explore "<names>"`, before grep.
- The prototype .planning/spikes/029-plugin-browser-terminal/terminal.mjs (reference only; production never imports it): `removalPlan`, `pruneCandidates`, `bulkLayers`, `commandFor`, `resultText`, the update and reinstall branches.
- Skills in .agents/skills: cucumber, typescript-unit-tests, typescript-style, local-verification, tui-design.

## Questions that need an answer with evidence

1. **Outcomes of the typed commands.** For Update, Reinstall, Uninstall (with and without `--prune` and `--keep-data`), Prune (with and without `--dry-run`), Enable and Disable, for one plugin, a marketplace and a scope: the exact notification rows, statuses, reasons, severities and reload flag, and what is on disk afterwards. Cover: no newer version, a newer version, the same version at another commit, a newer version that needs Partial, held by a dependent's range, disabled, partially installed, gone from the catalog, an unreadable record or folder, a held lock, a failed clone, a partial failure. Which of these can the browser tell apart from the notification alone?
2. **What a form may show without the network.** Installed version, offered version, whether an update exists or needs Partial, the parts it omits, dependents, prune candidates, whether the other configuration still declares the plugin. Where does each fact come from today, and what is missing? When is the offered version unknown?
3. **Update and the network.** What does `update` contact, and when? Does a targeted update refresh the marketplace (PUP-2)? So can what the form showed differ from what the update installs, and how can consent (D-07) be kept? Does a confirmed offer exist for update, or only for install?
4. **The removal question and its check.** What does `RemovalExpectation` compare under the lock today, and what must it gain for D-17 (the set of plugins to prune)? Where are the prune candidates computed, can the same function serve the question and the command, and what about dependents, a dependency that another scope or a disabled plugin needs, and a declaration in the other configuration?
5. **Keep data.** What data folder does each command delete, when, and what do the rows say? What happens on a failed reinstall?
6. **Bulk forms.** The exact prototype pages, order, texts, choices (`All`, `Project`, `User`, `All` or `Local only`), and which typed command each choice maps to. Can one command cover both scopes? What does `--local` mean for each command?
7. **Enable and Disable.** What is already done from Phase 1, and what is missing for D-04 and D-05: effective state, overriding configuration, dependents in Info, the refusal and its names?
8. **Results, Messages and Retry.** The exact result texts and marks for all outcomes, which need See Messages, what Retry may repeat for each operation, and what a bulk Retry covers. How does a prune report rows, and a half-failed update?
9. **Races.** The user can navigate while an operation runs, a second browser or a second Pi can change records, and an update can change the plugin whose page is open. List what can go wrong, with the rule for each.
10. **Evidence tools.** Which entries, allowances and shortened routes end now (D-23)? Which existing scenarios, cases and ledger rows change because the page of an installed plugin and the marketplace page gain rows? Which fixtures can the pin already give, and which are missing? What must be proved in Pi only?
11. **Size.** Propose an order of six to nine plans, each fitting one executor context and each leaving the tree green, with the inventory rows that each owns. Name what makes a plan too large.

Make an inventory table of prototype behavior, as 04-RESEARCH.md does, with an ID for each row (E enable/disable, U update, R reinstall, N uninstall, P prune, B bulk forms, X results, Y retry). Every row must be something that a plan can own and test. Avoid IDs that collide with existing case IDs in scripts/tui-browser-cases.mjs, or say how they are told apart.

## Facts from earlier phases

- The comparator reads `current_phase` from STATE.md nowhere any more: scripts/tui-unshipped.mjs is the one list of controls that are not built.
- STATE.md still says Phase 4. Its code is final; only the user's answer to three questions is open. Do not edit STATE.md.
- `plugin-browser.ts` has about 3,700 lines. New pages and rules go into modules of their own under edge/browser/, each with a paired test and 100% direct coverage. ESLint and fallow both limit complexity.
- Every action and every read of the browser goes through the typed handlers behind the scope-roots gate and the generation gate. `list` and `info` without `--fetch` never use the network (NFR-5).
- `Work`, `Message` and the history live in `BrowserSession`. The pin ends each operation at once and can fail only once in a run.
- `features/step_definitions/plugin/picker.steps.ts` must not gain an import.

## Limits

- Write only 05-RESEARCH.md. Commit nothing. Do not switch branches or stash.
- Short experiments are welcome where they settle a question: a throwaway script under /var/tmp/pbt/p5-research with a temporary HOME and PI_CODING_AGENT_DIR (never the real ~/.pi/agent), a single unit test file, one scenario, or a few comparison cases. One at a time, each under about three minutes. Set `export TMPDIR=/var/tmp/pbt`. Run no full suite, no `npm run check` and no full lint.
- Use no network except local `file://` or loopback git hosts. Do not send project details to outside services.
- Stop only processes that you started, by their id.
- Plain, short sentences. Mark each claim as verified in code, observed in a run, or assumed.
- Questions about what Claude Code does: see .agents/skills/claude-code-compat-research. The approved prototype already decides the visible interaction.

## Return

At most 45 lines: the main findings, every point that should change or sharpen a decision in 05-CONTEXT.md (with your recommendation), open questions, the proposed plans in one line each, what you could not verify, and "Decisions to revisit".
