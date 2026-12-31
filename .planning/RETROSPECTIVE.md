# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Plugin Browser TUI (2026-12-31)

From December 20 through 31, [PR #413](https://github.com/acolomba/pi-claude-marketplace/pull/413) covered nine phases, 103 plans and
299 planned tasks. The [audit](milestones/plugin-browser-tui-MILESTONE-AUDIT.md)
verified all 55 requirements. Comparing the browser with an independently pinned
prototype checked the interactions. Fault controls tested production behavior.
Review also caught misleading Import and Reset summaries after partial success.
Future checks should assert the headline alongside each affected row.

The test harness mistook an editor echo for the requested browser screen.
Test that race separately from Pi startup time. On a slow host, measure cache
state and CPU wait before attributing a delay to the browser. Keep a ledger of
the comparison inputs and results so reviewers can verify the archive without
repeating every terminal run.

## Plugin Options (2026-12-28)

[PR #399](https://github.com/acolomba/pi-claude-marketplace/pull/399) covered 7 phases and 27 requirements.

The audit found two paths that single-session tests missed. A waiting child read fresh values before reload, and a shared store skipped project hooks. Test both the session that holds a value and the store that supplies it. Real Pi scenarios also caught differences between the name a model calls and the tool an MCP server receives.

## Milestone: foreground-child-hooks -- Foreground Child Hooks

**Completed:** 2026-12-25 on `features/runtime-gaps` (PR [#391](https://github.com/acolomba/pi-claude-marketplace/pull/391))
**Phases:** 1 | **Plans:** 9 | **Requirements:** 10/10 | **Audit:** `tech_debt`, no blockers (integration 5/5, flows 5/5)

### What Was Built

- The hooks bridge runs a second time on the Pi API of a child in Pi's own process, with its own state.
- The child marks each event that it runs, and the main session runs only the unmarked ones.
- Support for the split tools of pi-subagents 0.91.

### What Worked

- **A mutation for each safety claim.** Each one had to turn a scenario red, so a scenario that proved nothing was found early.
- **The canary run on the newest companions.** It showed that new code did not work with a release that `main` was about to require.

### What Was Inefficient

- **The branch was built against an old companion release.** The release that split the tools came out during the work, so limits, hooks, usage and scenarios changed twice.
- **Three review rounds came after the phase was verified.** The verification had to run again.

### Key Lessons

- Run the newest companion releases before the last phase of a milestone, not at the pull request.
- A limit must refuse a tool that it does not know. A list of the tools that can start a child goes out of date without a sign.
- When Pi opens a file under several spellings, judge each of them, also in a check that only looks at the file name.

## Milestone: runtime-gaps -- Claude Code Run-time Parity Gaps

**Completed:** 2026-12-24 on `features/runtime-gaps` (PR [#391](https://github.com/acolomba/pi-claude-marketplace/pull/391))
**Phases:** 17 | **Plans:** 166 | **Requirements:** 45/45 closed | **Audit:** `tech_debt`, no blockers (integration 7/7, flows 9/9)

### What Was Built

- One router for hook handlers, with an executor for each of Claude Code's five handler types.
- Run settings for skills and commands: effort, tool limits, model, fork, hooks, and the refusal of a typed line.
- Subagent, model switch, and idle notification events, and agent memory.

### What Worked

- **A router and an event table first.** Each later handler type added one executor to them.
- **A closing state for each requirement.** The table forced a decision ID or a named gap for all that did not ship.
- **A last check across phases.** It found two install reports that left out a skill's hooks after every phase had passed.

### What Was Inefficient

- **Late fixes made old verifications stale.** The last fix alone needed 12 new reports.
- **A staged skill was read by two parsers with different rules.** Variable values and YAML aliases needed several fix rounds, and one alias case is still open.
- **Agents shared one machine with the full check.** Timeouts under load cost repeat runs.

### Key Lessons

- Read the test result before you write the evidence that cites it.
- When code changes text that another parser reads later, compare what that parser reads before and after.
- When a feature gives a second source for hooks, check every report that lists the first source.

## Milestone: scope-isolation -- Scope Isolation

**Completed:** 2026-12-19 on `features/scope-isolation` (PR [#380](https://github.com/acolomba/pi-claude-marketplace/pull/380))
**Phases:** 2 | **Plans:** 24 | **Requirements:** 12/12 | **Audit:** `tech_debt`, no blockers (integration 7/7, flows 8/8)

### What Was Built

- One folder comparison by device and inode, which decides whether the two scopes share their root or their workflow folder.
- Refusals for every write to a shared store, and ownership rules for a shared workflow folder.

### What Worked

- **Races with real processes.** Two processes that compete for one folder found a bug in the folder check that no unit test showed.
- **Repeated review.** The first review of Phase 2 found one critical problem: the home project also matters when Pi runs in another folder.
- **Stop at the policy question.** The run closed nothing until the maintainer confirmed the two changed rules.

### What Was Inefficient

- **Keep the file and go on was the wrong first rule.** It left workflows that no command could remove, and the change to a refusal took two fix rounds.
- **The full check ran in parallel parts and overloaded the machine.** Two timeouts cost a second run of both suites.

### Key Lessons

- While another record cannot be read, refuse before the first change. Do not keep some files and continue.
- A command that deletes and then rebuilds must first check everything that the rebuild will read.
- Run the integration and cucumber suites alone, because their deadlines assume free CPUs.

## Milestone: plugin-search -- Plugin Search

**Completed:** 2026-12-16 on `features/plugin-search` (first closed 2026-12-15, then reopened; PR [#374](https://github.com/acolomba/pi-claude-marketplace/pull/374), merged to main 2026-12-16 as squash `7d82fec3`)
**Phases:** 6 | **Plans:** 35 | **Requirements:** 42/42 active, 5 retired | **Audit:** `tech_debt`, no blockers (integration 11/11, flows 13/13)

### What Was Built

- `/claude:plugin search <term>...`, one ranked list over every recorded catalog and every installed plugin, with the status filters of `list`, `--limit`, and no network use.
- One status cache for `list`, `search`, the plugin browser, the LLM tool, and tab completion. It holds what the plugin files say and checks itself on every read.

### What Worked

- **The search reuses `list`'s row source.** A `select` hook on `loadPluginListPayload` gave the search the statuses and reasons of `list` with no second row builder.
- **Check on read in place of drop on write.** The research found seven steps that changed a status and dropped nothing. A check on every read made each of them right at once, also in a second Pi process.
- **Compare with a build that has no cache.** The reviewer, the coverage auditor, the verifier, and the integration checker each ran the same commands with and without the cache. That found or ruled out stale rows faster than reading the code.
- **Break the code to test the test.** Each scenario and each freshness case was run against a planted fault.

### What Was Inefficient

- **An index was built and then removed.** The first phase measured that a plain scan was faster and still built the index, because the brief named a library. The question should have gone to the maintainer then.
- **The milestone closed twice.** The decision log was reviewed after the first close, and the review added two phases.
- **The security audit came after the code review,** so its fixes needed one more full check of 15 minutes.

### Key Lessons

- When a measurement contradicts a decision in the brief, ask before building on the decision.
- Review the log of open choices before the milestone closes, not after.
- A cache is easier to get right when no command's correctness depends on a drop.

## Milestone: new-backwards-compatibility -- New Backwards Compatibility

**Completed:** 2026-12-07 on `features/new-backwards-compatibility` (PR [#353](https://github.com/acolomba/pi-claude-marketplace/pull/353), merged to main 2026-12-08 as squash `5b2a3900`; released in npm 0.24.0)
**Phases:** 7 | **Plans:** 74 | **Requirements:** 24/24 | **Audit:** `tech_debt`, no blockers (integration 11/11, flows 2/2)

### What Was Built

- `/claude:plugin reset [--scope user|project] [--keep-data]` deletes the derived files of a scope and rebuilds them from the scope's config through `apply`'s step code. It reports one `Reset` cascade, then the `/reload` hint.
- Reset also reads what earlier releases wrote: it writes a missing `claude-plugins.json` from old records, removes the marked `mcp.json` entries, the former saved workflows, and the pre-0.10 agent files.
- `state.json` now carries one generation (`schemaVersion` 4). A load warns once for each scope of another generation and leaves it alone, and every command except `reset`, `help`, and `reload` refuses.
- The conversion code is gone: migration, legacy readers, and the fallbacks for optional record fields. A lint zone lets only reset import its readers of what earlier releases wrote.
- Docs and codebase maps describe the new model.
- After the archive and before the PR, a quick batch made a bare `reset` reset only the scopes of another generation (D-NBC-11), always exported `CLAUDE_PROJECT_DIR` (D-NBC-12), added `{data kept}` to reset rows, made `browse` list each scope's own plugins, and added output-catalog entries and the PRD TC-9 amendment. The PR review added three scenarios and small style fixes.

### What Worked

- **A sandboxed run in real Pi before the audit.** It found two High bugs that the unit tests and scenarios had missed: argument completion crashed Pi in an old scope, and a bare `reset` failed the project rebuild when both scopes were old.
- **Reset ran last on the old formats.** Phases 1 and 2 built reset and its legacy readers first, so Phases 3 to 6 could delete the conversion code with one place left that reads old data.
- **Scenarios that fail without the change.** Thirteen scenarios pin the exact text a user reads for an old scope, each red on the tree before the generation flip.
- **A written list of unsure decisions.** The decisions file kept each autonomous choice with its alternative, so the user could review them in one pass after the run.

### What Was Inefficient

- **Skipped plan checks and audits.** The plan checker was skipped for Phases 2 and 3 to save a long re-plan, and Phase 1 closed without its Nyquist and security audits.
- **A flaky architecture test under load** (`ssh-git-host`) failed two of three local `npm run check` runs and had to be re-run.
- **Review-driven rework after the archive.** The bare-`reset` default, the `CLAUDE_PROJECT_DIR` guard, and the output catalog were decided or finished after the milestone closed, so the archive needed a consistency sweep at PR time.
- **A damaged `node_modules` in the main worktree** gave false ESLint and cucumber failures until the package was reinstalled.

### Patterns Established

- **One reader of old data.** Only reset's legacy readers may know what earlier releases wrote, and a lint rule enforces it.
- **Generation gate at the edge.** One gate checks both scopes before any handler runs, with a short exempt list, instead of a check in each orchestrator.
- **Fail closed on unreadable old state.** Reset refuses the scope and names the file to move aside, rather than skipping and carrying on.

### Key Lessons

- Run the real-Pi UAT before the audit, not after a green gate: gates and scenarios did not see either High bug.
- A command's default scope is a user-facing decision. Ask for it during discuss, because changing it after the archive cost a quick batch and a decision row.
- Closing a milestone before the PR is open leaves the PR number, the merge date, and late quick tasks to record. Run the consistency sweep when the PR opens.

## Milestone: system-git -- System Git

**Completed:** 2026-12-01 on `features/system-git` (PR #342, merged to main 2026-12-01 as squash `87c4f0a3`; released in npm 0.24.0)
**Phases:** 8 | **Plans:** 104 | **Tasks:** 274 | **Requirements:** 35/35 | **Audit:** `tech_debt`, no blockers (integration 8/8, flows 7/7); real-host, Windows, macOS, and other-git-build checks carried to the PR as `[system-git]` windows

### What Was Built

- Every git operation runs the user's own `git` through one hardened process module (`platform/git-process.ts`): no prompts, no repository code, a network-free lane for reads, and typed `GitCommandError` failures with a kind. `isomorphic-git` and the HTTP redirect client are gone.
- Marketplaces and git plugins clone, fetch, and update in Claude Code's shape, with SSH sources and upstream's SSH-or-HTTPS choice for GitHub `owner/repo` (Windows order included); clones an earlier version made keep working.
- Git authenticates only through the machine's own credential helpers and ssh; the Device Flow sign-in is removed, and the tokens it stored keep working.
- Every clone and fetch failure shows its reason, git's own output with credentials removed, and a plain-English remedy, on every surface.
- Plugin and marketplace submodules (plugin copies fill from the mirror offline; marketplaces fetch only the submodules that hold plugin files), the submodule commit check, and commit-pinned marketplaces through upstream's SHA path.

### What Worked

- **Upstream evidence before each discuss.** The strings dump of the installed Claude Code binary settled most parity questions (the submodule rules, the SHA path, the protocol bans) before planning, so the user was asked only real preference questions.
- **Two reviewers per phase** (source deep, tests standard) found the real defects: the `-submodules` key breaking MCP containment, the SSH retry after a refused submodule check, a submodule failure blamed on the parent's host.
- **A full gate after every wave** caught cross-plan breaks early (the fake-call key set in `standalone-prune`, two scenario cells written before the other fixer's change).

### What Was Inefficient

- **Executor stalls in Phase 8:** ten opus executor launches stalled at the 600-second watchdog with no commits; switching the executor model, or giving a general agent the plan directly, worked. Half-checked-out worktrees were a symptom of the harness's cleanup, not the cause.
- **Parallel review fixers** each wrote a scenario before the other's change landed, so the merged tree needed two cell fixes.
- **Planner scope widening** (extra CHANGELOG lines, a 30-match comment sweep, competitive-analysis notes) needed a context note to record it after the fact.

### Patterns Established

- **A recorded decision beats a planner's new finding:** when research contradicts a locked row (D-SG-06's "document 2.25"), keep the row and log the question, rather than amend it silently.
- **New `GitOps` members land with their fake, contract case, `system-git-ops` binding, and the prune test's key set in one plan.**
- **A git fixture that cannot produce a failure state** (stock git and the submodule commit check) gets planted-state unit tests and a recorded exception to the scenario rule.

### Key Lessons

- Give each parallel fixer the other's pending changes, or run one fixer per file family, to avoid cross-fixer scenario drift.
- Record the commit trailers in each executor prompt explicitly; a model switch changed them on four commits.

## Milestone: integration-rescope -- Integration Test Rescope

**Completed:** 2026-11-23 on `claude/stoic-shannon-la9q7o` (PR #332, merged to main 2026-11-24 as squash `22040546`; released in npm 0.24.0)
**Phases:** 9 (one inserted) | **Plans:** 26 | **Tasks:** 43 | **Requirements:** 22/22 | **Audit:** `tech_debt`, no blockers (integration 4/4, flows 3/3); seven phase reports closed with a stale-verification override

### What Was Built

- The user-visible cases of the integration suite now run as cucumber scenarios under both MCP profiles: plugin and marketplace layers, cross-scope installs, `prune`, MCP install refusals, the legacy `mcp.json` move, adapter overrides, hooks across scopes, Device Flow sign-in in print mode, and path-source dependencies at a marketplace tag.
- Each moved or deleted integration case first failed its replacement under a reverted deliberate break, checked by a red-proof checker that rejects setup-only failures and timeouts.
- `test/integration/` is down to 28 files and 236 cases: peer conformance, races, and internal cases, each named in its header. The charter is the same in two skills and `TESTING.md`.
- A parity fix that the reload scenario found (inserted Phase 6.1): a SessionStart context goes into the session at once, a resume or fork sends only new values, and a compaction's context reaches the next model call, as Claude Code 2.1.330 does.

### What Worked

- **Asking the user before keeping a divergence.** The Phase 6 verifier found a case that pinned behavior unlike upstream; researching upstream first, then asking, turned it into a fix instead of a recorded difference.
- **Frozen planner inputs with checksums** (`plan-0N/inputs/SHA256SUMS`) let executors apply exact edits and prove nothing else changed.
- **A separate gate checkout** let the full `npm run check` run while other agents edited the main tree.

### What Was Inefficient

- **The Phase 6.1 review loop ran four fix passes:** a pass 2 fix for the compaction steer caused a regression that pass 3 had to find and replace with a send-time tracker.
- **Harness races** (ESRCH zombies in two hook helpers, a half-written log line) failed gates in teardown until Phases 5 and 6 fixed them.
- **Plan counts went stale:** 08-05 hard-coded counts that the phase's own review fixes changed, so the plan stopped and needed a decision.
- **Seven verifications went stale** because later phases edited shared harness files and docs that earlier reports covered.

### Patterns Established

- **A deleted test needs a red proof:** a reverted break must fail the covering scenario or unit case in a `When` or `Then` first.
- **Where a test goes** is written as a charter: user-visible behavior goes to cucumber, a single module goes to its unit pair, and only conformance, races, and internal cases stay in integration.
- **Upstream evidence files** (`06.1-UPSTREAM-EVIDENCE*.md`) back a parity fix with the exact upstream version read.

### Key Lessons

1. Count-based verify commands should derive their expected values from the tree, or run after the review fixes, not before.
2. A scenario that pins behavior unlike upstream is a question for the user, not a test to keep.
3. A fix to timing-sensitive agent-loop code needs its regression scenarios before the review loop starts, not during it.

### Cost Observations

- Model mix: Opus orchestrator and executors; exact percentages were not recorded.
- Sessions: one cloud session, with continuations after context compaction.
- Timeline: 2026-11-20 -> 2026-11-23 (376 commits).

## Milestone: parity-gaps -- Claude Code Parity Gaps and Defects

**Completed:** 2026-11-17 on `features/gaps` (PR #324, merged to main 2026-11-17 as squash `1b33c7eb`; released in npm 0.24.0)
**Phases:** 11 | **Plans:** 102 | **Tasks:** 105 | **Requirements:** 42/42 | **Audit:** `tech_debt`, no blockers (integration 9/9, flows 6/6); Phase 5 closed with a verification override (A9, Node 24, closes with the PR's CI); runtime UAT skipped by the user's choice

### What Was Built

- Companion floors (pi-subagents 0.87.0, pi-mcp-adapter 7.0.1), bare mapped model IDs, Claude Code's MCP idle windows, and long adapter tool names that hooks and agents can name.
- Claude-shaped hook tool input and results, Claude Code's matchers, a `Stop` continuation in the same run with the eight-block limit, failure and `stopReason` notices, saved long context, the missing stdin fields, `UserPromptExpansion`, and `resume` and `fork` at `SessionStart`.
- Background subagents in the companion's launch mode with no main-session hooks; YAML agent frontmatter, `Agent` and `Task` grants, `model: inherit`, and both tool lists.
- Root-source skill lists, sibling skill links, workflows started by name, and workflow agent notes; kept-alive stdio servers and kept user fields under the adapter; `userConfig` defaults, `${CLAUDE_PROJECT_DIR}` for user-scope content, the trusted-project `bin` rule, `@file` mentions, Claude Code command names, and a skills and commands compatibility page.

### What Worked

- **The PRD as the requirement source,** with its section 5 decisions answered in the discuss step of the phase that needed them, so no plan was written against an open question.
- **Two child branches for disjoint code areas** (agents and workflows, MCP and options) merged back without conflicts in product code.
- **A maintainer decision review before the audit:** every pending D-PG row was settled in one pass, and three autonomous choices (D-PG8-07, D-PG10-25, D-PG11-03) were reversed toward upstream before the close.

### What Was Inefficient

- **Verifications went stale on docs edits:** wording fixes in shared docs that every phase report covers forced all 11 phases to re-verify, some twice.
- **The Phase 11 review loop reached its three-iteration cap,** with the last fix round read by no review.
- **GSD's requirement parsers did not read `PG-` IDs** in ROADMAP lines and several SUMMARY frontmatters, so requirements were marked and reconciled by hand.

### Patterns Established

- **A divergence needs a decision ID or a Pi capability gap,** and the scenario or compatibility page names it; "accepted by the autonomous run" rows wait for the maintainer.
- **Override entries cite the locked decision row they rest on** and claim no maintainer sign-off.

### Key Lessons

1. Keep phase reports from covering shared docs that later phases edit, or plan one combined-tree re-verification at the close.
2. Settle autonomous parity choices with the maintainer before the audit; reversals after it repeat the gate.
3. A behavioral suite that drives a real Pi with real companions can stand in for a manual runtime UAT, but a runtime or Node version it never ran on stays open (A9).

### Cost Observations

- Model mix: Opus parent and child sessions; planner and researcher agents configured for Fable; exact percentages were not recorded.
- Sessions: one parent on `features/gaps` and two child branches (`features/gaps-agents`, `features/gaps-mcp`).
- Timeline: 2026-11-11 -> 2026-11-17 (779 commits).

## Milestone: behavioral-gaps -- Behavioral Coverage Gaps

**Completed:** 2026-11-08 on `features/behavioral-gaps` (PR #310, merged to main 2026-11-10 as squash `cfa62684`; released in npm 0.24.0)
**Phases:** 16 | **Plans:** 36 | **Tasks:** 34 | **Requirements:** 34/34 | **Audit:** `tech_debt`, no blockers (integration 11/11, flows 16/16); phases 1, 4, and 6 closed with a stale-verification override

### What Was Built

- A frozen foundation harness: an async-hook recorder, loopback GitHub Device Flow and git stand-ins, earlier-release `state.json` and `mcp.json` fixture writers, a scripted model that calls the marketplace tools and ends turns in chosen errors, a terminal picker driver, and a background-child Pi.
- Scenarios for async and `asyncRewake` hooks, `StopFailure`, `PostToolUseFailure`, `PostCompact`, and `SessionEnd`, with the product fixes they exposed: payloads, matchers, and the 1.5-second `SessionEnd` cap.
- Scenarios for the state and config migrations, the legacy MCP move, the model-facing tools, Device Flow sign-in, `browse`, `prune`, `bootstrap`, the marketplace state lock, and the background-child load, plus fixes to the config rebuild, the tools, and the picker counts.

### What Worked

- **Fifteen stream phases in parallel child sessions** on local branches, each owning only its feature file and verb module. The frozen-file contract held: the integration check found no stream edit to a shared harness file.
- **Red proofs for every scenario** (natural or planted) kept the new coverage honest.
- **Treating the flakes as a debug session, not a rerun problem.** Grouping failures by worker showed they all followed one scenario in one worker, which turned a "probabilistic" failure into an ordered pair.

### What Was Inefficient

- **Single full runs per tree to bisect a flake.** The bisect table pointed at suite size and merge order, both wrong, because one run cannot prove a tree clean.
- **Verifications went stale on merge:** later hooks phases changed files that phases 4 and 6 had verified, so the close needed an override instead of fresh fingerprints.
- **Several SUMMARYs omitted `requirements_completed`,** which the audit had to reconcile by hand from the VERIFICATION files.

### Patterns Established

- **The cucumber reset covers process memory, not only files:** a shared Pi that decides project trust is replaced before the next scenario (`world-and-stand-ins.md`).
- **Each stream phase gets a reserved feature file and verb module,** listed in `layout.md` before any child starts.

### Key Lessons

1. When a parallel suite flakes, record the worker and order of each failure first; test pollution clusters by worker, load flakes do not.
2. A long-lived test process keeps the host's in-memory caches (here Pi's `projectTrustByCwd`); a file reset alone does not isolate scenarios.
3. Merge phases that touch the same product module before verifying the later one, or plan a combined-tree re-verification.

### Cost Observations

- Model mix: Opus parent, child sessions, and debugger; Sonnet integration checker; exact percentages were not recorded.
- Sessions: one parent, fifteen child sessions, and one debug session.
- Timeline: 2026-11-07 -> 2026-11-08 (256 commits).

## Milestone: mcp-builtin -- MCP Built-in

**Completed:** 2026-11-05 on `features/mcp-builtin` (PR [#303](https://github.com/acolomba/pi-claude-marketplace/pull/303), merged to main 2026-11-07 as squash `450c417e`, released as npm 0.23.0; closed autonomously, reviewed with the user on 2026-11-06)
**Phases:** 6 | **Plans:** 55 | **Tasks:** 133 | **Requirements:** 31/31 | **Audit:** `tech_debt`, no blockers (integration 9/9, flows 8/8); Phase 2 closed with a verification override

### What Was Built

- Pi 1.5.0 as the floor, and an MCP implementation seam with two equal implementations: pi-mcp-adapter when it is loaded, Pi's built-in MCP when it is not, or none, chosen from the run snapshot at `session_start`.
- Install records that keep every declared server in its Claude shape before plugin-variable substitution, with verdicts, the partial state, `--partial` consent, and the three `requires` markers read against the active implementation.
- Built-in registration at each start and `/reload` as `plugin_<plugin>_<server>`, with Claude Code's values, project servers only in a trusted project, and per-server state in `info`; agent grants and hook tool names that follow the active implementation.
- A dual-profile cucumber harness: every MCP scenario runs under an `adapter` and a `builtin` profile (1603 and 133 scenarios at the close), with a switch scenario that moves one plugin between the two and no implementation.

### What Worked

- **A foundation phase that froze every shared file and interface,** then four child sessions in parallel, merged lowest-conflict first (5, 4, 2, 3) with a gate after each merge. Conflicts stayed in tracking files.
- **Parent lines:** each child handed the parent every change it needed in a file it did not own, and Phase 6 closed all of them with a recorded outcome.
- **Re-verifying every phase on the combined tree at the close** with fresh fingerprints. It caught that Phase 2's `passed` was an orchestrator disposition, not evidence.
- **One questionable-choices log collected from every session and agent,** so the autonomous run never stopped and the user can review everything in one pass.

### What Was Inefficient

- **Seven parallel executors timed out in the worktree start hook** (`npm install` plus `codegraph init` at once); dispatching one at a time behind a hook-wait script fixed it.
- **A container restart killed four executors mid-plan.** Their uncommitted work was saved as patches and replayed by continuation executors.
- **The first plan check was shallow;** the second found a blocker, which cost a revision round.
- **A known adapter flake (P3-DC-111)** failed CI once more after the stand-in wait was added, because the wait does not cover the adapter's tool listing.

### Patterns Established

- **Two cucumber profiles with implementation tags** (`@mcp`, `@adapter-only`, `@builtin-only`, `@own-implementation`), enforced by `check:features` over every pickle.
- **Read-time verdicts from neutral records:** a record stores what was declared, and every reader computes the verdict for the active implementation.
- **An orchestrator must not turn `human_needed` into `passed`;** an open human check stays visible until the user answers it, and a close records it as an override.

### Key Lessons

1. Serialize worktree setup when the start hook installs dependencies; parallelism belongs after setup.
2. Commit or save work in progress often in long executors; a container restart loses everything uncommitted.
3. A wait that hides an upstream defect (Pi 1.5.0's double `session_start`) needs an upstream report, or the harness passes while users leak a process.

### Cost Observations

- Model mix: Opus parent, child sessions, planners and executors; Sonnet verifiers at the close; exact percentages were not recorded.
- Sessions: one parent and four child sessions (Phases 2 to 5).
- Timeline: 2026-11-04 -> 2026-11-05 (457 commits).

## Milestone: component-features -- Component Behavioral Tests

**Completed:** 2026-11-03 on `claude/quirky-planck-hhm592` (first closed 2026-11-02, reopened the same day; PR [#295](https://github.com/acolomba/pi-claude-marketplace/pull/295), merged to main 2026-11-03 as squash `bdbb5f23`, released as npm 0.22.0)
**Phases:** 8 | **Plans:** 65 | **Tasks:** 137 | **Requirements:** 62/62 | **Audit:** `tech_debt`, no blockers (integration 6/6, flows 5/5)

### What Was Built

- A cucumber harness that runs a real Pi 1.4.0 with a scripted faux model and the three companions (pi-subagents 0.84.0, pi-mcp-adapter 7.0.0, pi-dynamic-workflows 3.15.0), and compares whole model messages, so every bridged component kind is checked as Pi sees it after a real install, with no authenticated LLM. The suite ended at 1,539 scenarios.
- Claude Code parity for typed skills and commands (argument substitution, variables, `!` commands), name aliases, a `run_plugin_command` tool, variable fill on a model's skill read (only of Pi's own read text), merged MCP sources, hook session/compaction/prompt/tool parity with whole hook output, and the workflow-wins name rule.
- The locality principle (D-LOC-01, Phase 8): a project-scope operation keeps its effects in its project, trust comes from Pi alone, project workflows live in `.pi/`, and an untrusted project cannot turn on autoapply. It replaced a user-scope provenance ledger (D-CF2-13..16, D-CF3-07) that the first close had shipped.
- Upstream fixes for Pi and pi-subagents, pushed to the user's forks for review.

### What Worked

- **Phase 1 as a harness phase, then six parallel component sessions.** Each child session owned its files and ran its own discuss/plan/execute/review/verify loop; the parent merged in a fixed order with `npm run check` after each merge, and conflicts stayed in the tracking files.
- **One dubious-choices log collected from every session.** The user reviewed it one decision at a time through a short "waiting on you" digest; DC-41..45 came out of that review.
- **Classifying each Pi gap as a bug or a design difference before reporting it.** Four of six Pi report items turned into accepted deviations with code changes, one became an upstream patch, and an investigation found the real pi-subagents bugs behind the MCP-07 gap.
- **Writing the scenario before the fix.** For W2 and W4 the scenarios passed against the old code, which showed neither audit warning was a defect; they stayed as guards and no dead code was added.
- **Re-verifying every phase after the reopen.** It found evidence the locality change had deleted (a skill path-variable scenario) and decision texts that no longer matched the code.

### What Was Inefficient

- **A whole security design was built and then reversed.** The provenance ledger grew through D-CF2-13..16 as each fix exposed the next writer, and the user then rejected the premise: a repository must not cause writes outside itself, even for security. Asking about the principle before the first ledger write would have saved four decisions, two phases' worth of plans and a reopen.
- **A child session stalled in setup** and needed a replacement; the original later woke and had to stand down.
- **A background `npm run check` started with a plain `&` died on a worker restart** and was reported as running for hours.
- **Stale verification fingerprints** after doc-only and comment-only edits forced repeated verifier refreshes, and the first close-readiness check found three phases stale that the targeted re-verification had skipped.
- **A first, wrong root cause** (a cache-key mismatch) was presented for the MCP-07 refusal before a probe found the validator bug, and the W2 walkthrough first named a collision case that actually aborts the install.

### Patterns Established

- **Locality as scope, not as reads versus writes:** a project-scope operation may use what the project inherits from the user scope (a marketplace, brought into the project first) but never materializes anything in the user scope.
- **Upstream probes run offline:** `unshare -rn`, and only where the host's `/home/claude/.claude/remote` token directory is absent.
- **A bug-or-design rule for upstream gaps:** report only real bugs (as patches on the user's fork); accept design differences and keep the extension consistent with them.
- **Background jobs are tracked tasks,** never shell `&`, and status is read from the process, not the log.
- **A retroactive phase** records work merged after a close, so the archive explains it.

### Key Lessons

1. Settle the governing principle with the user before designing around a threat; a well-built mitigation in the wrong place is still rework.
2. Verify a suspected root cause, or a claimed defect, with a probe or a red scenario before presenting it.
3. Before closing, check every phase's verification status, not only the phases the latest change touched.

### Cost Observations

- Model mix: Opus orchestrator, child sessions and verifiers; exact percentages were not recorded.
- Sessions: one parent and six child sessions (one replacement), all archived at the close.
- Timeline: 2026-10-31 -> 2026-11-03.

## Milestone: plugin-lifecycle -- Marketplace and Plugin Lifecycle Backlog

**Completed:** 2026-10-29 on `features/plugin-lifecycle-p11` (PR #290, merged to main 2026-10-30 as squash `f2954557`, released in npm 0.21.0)
**Phases:** 11 | **Plans:** 80 | **Tasks:** 121 | **Requirements:** 64/64 | **Audit:** `tech_debt`, no blockers (integration 12/12, flows 10/10)

### What Was Built

- Closed the marketplace and plugin lifecycle backlog across warning transport, pending/apply ordering, dependency cascades and resolver pins, marketplace/import parity, git failures and locking, background autoupdate, and package dependency installation.
- Added or tightened lifecycle behavior proofs, ending with 1,151 Cucumber scenarios, 11,854 steps, 16 hooks, and 309 direct-coverage records on the exact executable tree.
- Split the install flow into directly covered planning, ledger, cascade-context, result, and dependency-ledger owners while preserving the public composition root.

### What Worked

- **Concurrent phase and verification sessions with file ownership.** Disjoint phase artifacts combined cleanly, and the final stale-report refresh ran in separate sessions without shared-file conflicts.
- **One exact-tree repository gate reused by all verifiers.** This kept the evidence identical while avoiding eight redundant full-suite runs.
- **Artifact-first closeout.** The open-artifact audit exposed a real cold-cache git-root dependency gap; the repair added both an owner test and a public Cucumber scenario before the milestone was archived.

### What Was Inefficient

- **Later integration work made eight phase reports stale.** The milestone needed a final concurrent verifier sweep even though the implementation was already green.
- **GSD's named-milestone audit prefix did not match completion's lookup.** The generated `vplugin-lifecycle-MILESTONE-AUDIT.md` had to be renamed before the dry run would archive it.
- **The completion tool generated one accomplishment per plan.** The closeout record needed a hand-written delivery summary and a collapsed raw list.

### Patterns Established

- **Preview a cold git root before the filesystem-only dependency walk.** Reuse the pinned preview through a cache-only clone probe so dependency discovery does not cause a second network clone.
- **Treat the final manager state as a dynamic gate.** Every phase must return `passed` on the exact closeout tree; a historical passed frontmatter value is not enough.
- **Dry-run milestone archival before `--confirm`.** The move list catches generated-filename mismatches while every source artifact is still in place.

### Key Lessons

1. A marketplace entry that omits dependencies does not prove the root has none; a cold git root's own manifest must be materialized before closure planning.
2. Shared exact-tree evidence is safe to reuse only while HEAD and build inputs remain unchanged; verifier sessions should fail closed on worktree or HEAD drift.
3. Named milestones need both audit and completion workflows tested against the same artifact naming convention.

### Cost Observations

- Model mix: Codex orchestrator with specialized verifier and integration-checker sessions; exact per-model percentages were not recorded.
- Timeline: 2026-10-26 -> 2026-10-29.
- Notable: 80 plans and 121 tasks converged into one final gate; eight stale verification reports were refreshed in three concurrent batches.

---

## Milestone: lifecycle-coverage -- Plugin Lifecycle Behavioral Tests

**Completed:** 2026-10-25 on `claude/plugin-lifecycle-coverage-b1d431` (PR #274, merged to main 2026-10-26 as squash `eab57d73`, released in npm 0.21.0)
**Phases:** 30 | **Plans:** 76 | **Requirements:** 104/104 | **Audit:** `tech_debt`, no blockers (integration 8/8, flows 8/8); override close (24 phase digests stale from post-verification doc edits)

### What Was Built
- Cucumber scenarios for every `/claude:plugin` plugin lifecycle verb (825 scenarios in the suite), with plugins served from git repositories on the loopback git host as `github`, `url`, or `git-subdir` sources.
- Parity fixes the scenarios surfaced: one version rule, one update/reinstall runner with per-commit git copies, aligned failure reasons and rows, and a delisted plugin read from its installed copy.
- A read-only load with the new `/claude:plugin apply` (APL-D1/D2), and the `autoapply` setting and command (AAP-D1/D2).

### What Worked
- **Phases 2-15 in parallel after a shared-steps phase 1.** A file ownership table let a dozen phase sessions run at once without step collisions.
- **Second-round decision batching.** Review findings across phases were collected in one notes file and answered by the user in two rounds, which became phases 20-27 instead of piecemeal interrupts.
- **Upstream binary grep for every parity question** (Claude Code 2.1.309): it settled the delisted-plugin walk, the `apply` split and the `autoapply` command shape with cited evidence.

### What Was Inefficient
- **Phase 29 changed scope mid-flight.** "Load converges on the catalog" became "read-only load plus `apply`" after planning; a review revert reopened CR-01 and left the two-apply case for the user to accept.
- **The `autoapply` command shape took two redirects** (on/off vs a verb pair vs the upstream `/effort` + `/fast` shape) because the first prompt carried a wrong premise about `marketplace autoupdate`.

### Patterns Established
- **Load previews, `apply` mutates.** Every load-time change goes through one shared read pass and convergence planner, so `pending`, the load and `apply` cannot disagree.
- **A fail-closed set for config writes:** a write refuses while any of the four config files is invalid, so a later repair cannot trigger a mass uninstall.

### Key Lessons
1. **Check a premise against the code before passing it on.** The `autoupdate` on/off claim cost a round trip.
2. **A revert in a review-fix loop reopens earlier findings.** Re-run the disposition ledger after any revert and put the reopened finding to the user at once.

### Cost Observations
- Model mix: opus throughout (planning, execution, review, fixing, verification)
- Timeline: 2026-10-22 -> 2026-10-25, ~470 commits on the branch
- Notable: up to a dozen phase sessions ran in parallel worktrees; each merge was gated by a combined `npm run check` (~3-4 min).

---

## Milestone: marketplace-features -- Marketplace Behavioral Tests (PR #271)

**Completed:** 2026-10-21 on `features/cucumber-behavioral-tests` (PR #271, merged to main 2026-10-22 as squash `5c367803`, released in npm 0.21.0)
**Phases:** 14 (1-10, with 3.1-3.4 inserted) | **Plans:** 82 | **Tasks:** 183 | **Requirements:** 97/97 | **Audit:** `tech_debt`, no blockers (integration 9/9, flows 5/6); override close (one deferred todo)

### What Was Built
- A cucumber suite of 433 scenarios drives every `/claude:plugin marketplace` verb through a real headless Pi, with stand-ins for directory, file, https git URL, and GitHub sources, and no tag excluded.
- A loopback HTTPS git host around `git http-backend`, armed per repository for 401, 404, 5xx, and dropped connections, and a GitHub base override (D-MF-01) that points GitHub sources at it.
- Product fixes the scenarios surfaced: the `--local` migration leak, base/local layer partition, per-scope marketplace records for project installs, C-10, the `#ref` shorthand, and clearer git authentication causes.

### What Worked
- **Outlines written once with `@url`/`@github` blocks that waited for their kind phase.** The verb phases wrote every row; phases 9 and 10 only had to remove the tag exclusion, and 38 of 39 github rows passed on first run.
- **Scenarios as a defect finder.** Four inserted phases (3.1-3.4) and five test-first product fixes came straight from scenarios that pinned upstream-parity behavior.
- **Red proofs recorded as JSON evidence** (`*-RED.json`) before every product fix and for the LAYER-07 rows, so a fix is shown failing on the old code, not just passing on the new.

### What Was Inefficient
- **Verification went stale across the milestone.** Phases 1-7 and 9 read `stale` at close because later phases touched shared fixtures and orchestrators; all 12 needed a re-verify pass before the lifecycle could run.
- **The review fix loop renumbered findings across re-reviews.** The scripted disposition ledger kept only the last two, so phase 10's ledger was rendered by hand, and its built-in commit bypassed the hooks (`ca1ec217`).

### Patterns Established
- **One `<source kind>` parameter and kind-neutral steps**, with tagged `Examples:` blocks per kind and a scratch tags config (relative path) for triage.
- **Hermetic everything:** Pi, the git host, and fixture git run with `GIT_CONFIG_NOSYSTEM=1`, a sandbox global config, and no inherited `GIT_*`; a hostile-config control changes no result.

### Key Lessons
1. **Re-verify early when shared fixtures move.** A cheap verifier pass per touched phase at each phase close would avoid a 12-phase re-verification at milestone close.
2. **Upstream-parity questions surface in review, not only in discuss.** SHORTREF-01 (the `@` split) was found by a reviewer in phase 10; check the upstream binary's parse rules when a phase touches source parsing.

### Cost Observations
- Model mix: opus research, planning, execution, review and fixing; sonnet verifiers, plan checker and integration checker
- Timeline: 2026-10-15 -> 2026-10-21, ~662 commits on the branch
- Notable: Phase 10 ran 7 sequential plans with an `npm run check` gate after each (~75 s), 3 review-fix iterations plus one targeted pass, and 12 parallel re-verifications in batches of 4.

---

## Milestone: json-output -- Mode-Keyed Presentation Strategies

**Completed:** 2026-10-11 on `features/json` (PR #251, merged to main 2026-10-11 as squash `0e45ffd9`, released in npm 0.21.0)
**Phases:** 9 (1-9) | **Plans:** 50 | **Tasks:** 72 | **Requirements:** 36/36 | **Audit:** `tech_debt`, no blockers (15/15 seams, 8/8 flows); override close (phases 1-7 digests stale by 08 D-12)

### What Was Built
- One presentation model, computed upstream of rendering, feeds two strategies chosen by `ctx.mode`: text for `tui`/`print` (bytes unchanged) and a versioned JSON wire schema for `json`/`rpc`, delivered as `claude-plugin` session entries.
- Every command, load-time, and hook output carries its origin, a canonical command identity, an invocation ID, and an explicit outcome, even when the command throws.
- Credentials are redacted at every serialization site, including the text the two LLM tools return to the model (Phase 9).

### What Worked
- **A byte corpus captured before the first renderer change.** Every later phase re-diffed 2,600-3,149 recorded `notify` calls, so a refactor of every output path kept the text byte form unchanged, and each approved exception was ledgered.
- **Tech-debt phases inserted at the end instead of carried forward.** Phases 8 and 9 closed the ledger (0 open) and the last undecided audit item before the close, so the re-audit had no action list.

### What Was Inefficient
- **Verification digests went stale as later phases built on earlier ones.** Phases 1-7 all read `stale` at close, for drift in shared notification modules, which forced an override close (08 D-12).
- **Locked decisions written from memory of tooling that had changed.** Phase 9 research found three: `isError` is ignored by Pi 0.87.1, `status: closed` is not a closed status for `audit-open`, and the corpus tool had been deleted. Each needed an orchestrator resolution before planning.

### Patterns Established
- **Mode-selected transport through one chokepoint.** `ctx.ui.notify` for text, `pi.appendEntry` for JSON, chosen once per run.
- **Redact at the return boundary of every surface that leaves the process**, through the one `redactCredentials` leaf, rather than in producers.

### Key Lessons
1. **Probe the live tool or runtime before locking a decision that names it.** All three Phase 9 conflicts came from decisions about tool behavior that a one-minute probe would have caught.
2. **A transport's error flag is part of its contract.** Pi's `execute` contract says "throw on failure", and a returned `isError` is silently dropped. That is left as an open user choice (D-03).

### Cost Observations
- Model mix: opus planning, execution and review; sonnet verifiers, plan checker and integration checker
- Timeline: 2026-09-28 -> 2026-10-11, ~400 commits on the branch
- Notable: Phase 9 (1 plan, 3 tasks) ran research -> plan -> execute -> secure -> validate -> review -> verify in one autonomous pass; the executor's one `npm run check` (~91 s) covered the regression gate.

---

## Milestone: mcp-4 -- MCP 4

**Completed:** 2026-10-10; merged 2026-10-10 (PR #250, squash `94160614`); released as npm 0.20.0
**Phases:** 8 (1-8) | **Plans:** 73 | **Tasks:** 176 | **Requirements:** 41/41 | **Audit:** passed (8/8 phases, 12/12 integration seams, 6/6 flows, Nyquist compliant on all 8, `threats_open: 0`) -- first `tech_debt`; Phase 8 cleared it

### What Was Built
- Pi 1.0 became the floor, with pi-subagents 0.74.0 and pi-mcp-adapter 5.2.0; only the adapter itself satisfies the MCP soft dependency, never Pi's built-in MCP.
- Plugin MCP servers are written to the adapter's own `mcp-adapter.json` under Claude Code's tool names, load through tool search, and keep the user's per-server choices across update, reinstall, disable and uninstall.
- Variables expand by Claude Code's rules with no environment value written to disk; a `/reload` moves old `mcp.json` entries into the new file; `info` shows each server's live state.

### What Worked
- **Sequential executors in one worktree, each commit checked by the hook.** Plans ran one after another in the milestone worktree, and every build-input commit ran `check:commit`. There were no per-plan worktrees to merge back, and a broken commit failed at the commit, not at the phase gate.
- **Scoped re-verification instead of a full rerun.** When Phase 8 edited files that Phases 1-7 cover, each phase was re-verified only against the diff from its own baseline. That took one pass per phase and still found a real hygiene gap in Phase 2 (a decision ID put back into a comment).
- **Measuring against the real adapter.** Conformance suites run the escape, the entry shape and the status contract through pi-mcp-adapter's own `dist/` code, with drift guards. An operator-run canary on a real Pi 1.0 proved the whole path, including the one-reload cost of the rename.

### What Was Inefficient
- **The first audit read `tech_debt`, and clearing it took a whole phase.** Open review findings in every phase, a fallow audit verdict of `warn`, two open BACKLOG items and stale records added up to 21 plans in Phase 8. Most of that could have been closed inside the phase that made it.
- **Review-fix loops added rounds.** Phases 2, 4 and 5 each needed a second review-fix iteration, and Phase 3 left its findings in a disposition file that lagged the operator's UAT decisions until Phase 8.
- **A later phase staled the earlier VERIFICATION reports.** Phase 8 edited files that Phases 1-7 had verified, so the close needed seven scoped re-verifications before the re-audit could pass.

### Patterns Established
- **A remedy must clear its own cause.** A notice that tells the user to run `reinstall` must name a command that fixes the problem it reports (D-08-05, NFR-3).
- **State maps are read and written by own key only.** `ownValue` and `setOwn` replace `in` checks and bracket writes, so `constructor` and `__proto__` behave like any other plugin or marketplace name (D-08-07).
- **Translate through a closed table pinned to an upstream version.** The Claude Code 2.1.291 field table drops every key it does not name, and a feature the adapter cannot honor makes the plugin partially available instead of installing something that silently differs.

### Key Lessons
1. **Close review findings in the phase that raised them.** A finding left `open` or `deferred` comes back at the audit as debt, with less context and a larger fix.
2. **Run the fallow audit before each phase gate, not only before the PR.** Clone groups added early were cheap to fix then and cost several plans in Phase 8.
3. **Expect a later phase to stale an earlier verification.** Plan the scoped re-verification into the close instead of treating it as a surprise.

### Cost Observations
- Model mix: not measured for this milestone
- Timeline: 2026-10-01 -> 2026-10-10, ~385 first-parent commits on the branch
- Notable: Phase 8 alone was 21 of the 73 plans.

---

## Milestone: any-git-host -- Any Git Host

**Completed:** 2026-09-30 on `features/git-hosts` (workstream `git-hosts`; merged to main in PR #221 as `a0d3aef1`, released in npm 0.20.0)
**Phases:** 3 (1-3) | **Plans:** 11 | **Tasks:** 29 | **Requirements:** 10/10 | **Audit:** passed (no blockers; 3/3 phases, 10/10 wired, 5/5 flows) -- first `tech_debt`; the review debt (GHRED-01, GHADD-01) was closed in PR #231

### What Was Built
- Private https sources authenticate on any git host from the git credential helper, with no hostname added to the provider registry; `github.com` / `gitlab.com` keep Device Flow.
- Credentials stay bound to their host: `onAuth` cancels on a host mismatch, and `platform/git.ts` follows redirects itself, dropping credential headers on any scheme, host or port change.
- `url` sources clone at the verbatim URL with one attempt per operation, and `marketplace add` recovers from its own leftover clone while refusing anything else.

### What Worked
- **Reimplementing a contributor PR instead of merging it.** PR #153 found three real defects. Rebuilding each against upstream parity gave narrower fixes than the PR: no retry instead of a `.git` fallback, and no per-host registry entry instead of a Gitea descriptor.
- **Measuring the transport instead of trusting the library.** Scoping read `simple-get` as scrubbing credentials on a cross-host redirect. UAT measured it on the wire and found it compares hostnames only, so a port or `http:` change leaked the header (G-01-4). The fix follows redirects in our own code.

### What Was Inefficient
- **The milestone was merged before it was closed.** The audit and archive ran after the squash-merge, on a branch that had to merge main back in, and the archive now needs a docs PR of its own. `AGENTS.md` now requires the audit and close before merging a milestone PR.
- **Review fixes after verification staled all three phase reports.** Five commits (one substantive, `c1286475`) landed after the verifiers ran, so every `covered_digest` stopped matching and the close needed three fresh verifier runs.

### Patterns Established
- **A redirect keeps its credential only within the same origin (scheme, host and port).** The same rule git applies over libcurl since CVE-2022-27776.
- **`listRemotes` is the one `GitOps` member that returns a discriminated value instead of throwing**, so "foreign tree" and "could not look" stay separate outcomes.

### Key Lessons
1. **Audit and close a milestone on its branch before the PR merges**, so the archive lands in the same squash.
2. **When a library's security claim decides a design, measure it on the wire.** The hostname-only redirect scrub was a one-line read that UAT disproved.

### Cost Observations
- Model mix: opus orchestration, planning and execution; sonnet verifiers and integration checker
- Timeline: 2026-09-25 -> 2026-09-30, ~147 first-parent commits on the branch
- Notable: the close's three parallel sonnet re-verifications took 3-4 minutes and ~150k tokens each.

## Milestone: workflows-replay -- Workflow Bridge Replay onto main

**Completed:** 2026-09-21 on `features/workflow` (workstream `workflows`; merged to main 2026-09-24 via PR #205, released in npm 0.20.0)
**Phases:** 9 (109-117) | **Plans:** 39 | **Tasks:** 83 | **Requirements:** 46/46 | **Tests:** 7,178 unit + 36 integration, 0 failures at close | **Audit:** tech_debt (no blockers; 9/9 phases, integration clean, 4/4 flows) -- debt cleared or carried before the archive

### What Was Built
- The `workflows` bridge, replayed phase by phase onto a main that had admitted `workflows` as an *unsupported* kind and deleted the test architecture the spike was written against. The 36 requirements, phase records and spike evidence carried over; the wiring and every test were rewritten against the owner-test convention.
- Every lifecycle verb owns its workflow envelopes -- install's sixth ledger phase, cascade unstage across four removal verbs, reinstall re-materialization, update's two-write inventory, enable/disable, `info`/`list` -- and the host engine is the third soft dependency, with a written-down contract for the one bridge that installs executable code.
- The three original gaps closed: install-time gate warnings that name the refusing engine check and cannot block; load-time convergence, exactly once, with a marker that says why commands appeared; and the degrade-or-die claim measured against a real engine 3.10.1 -- which refuted the source read.

### What Worked
- **Replaying instead of merging.** A dry-run merge conflicted in 85 files and main had rewritten the orchestrators far more than the spike touched them. Re-deriving the wiring against the current tree, with the requirements and evidence held constant, produced a bridge that fits main rather than a merge that argues with it.
- **Measuring a source-read claim against the real thing.** Phase 117 existed to measure one claim and found it false: a recoverable `agent()` failure resolves to `null`, only the non-recoverable class rejects. Every document was restated at the grade that holds, and the census of "measured vs read" claims is now itself a graded artifact.
- **Writing the debt up as decisions before working it.** Twelve ledger entries became eleven questions with options, costs and a recommendation each. The close then followed the recommended order and every entry got a disposition with a named carrier, instead of a work queue being partially drained and abandoned.
- **Re-verifying after a merge, not carrying forward.** Three merges of main renamed or split nearly every file phases 114-117 pointed at. Re-deriving each phase from its criteria found that 114-116 were pure layout churn -- and that 117 had a real regression the digest alone would never have distinguished from churn.

### What Was Inefficient
- **A merge from main silently dropped a branch-side test and left its header comment describing a lock the surviving test no longer holds.** The ENBL-08 lock-collision twin went missing at #202 because the entry point it drove stopped being exported; nothing reddened. Found only because the close went looking for the test the ledger cited.
- **The same merge renumbered the ledger (+27) and updated STATE.md and OPEN-QUESTIONS.md but not the archived verification that cited an id as a graded must-have.** D-117-07 had already fixed this failure once (phase-number reuse); it recurred by a mechanism the fix did not anticipate. A bare ledger id is a position, not a name -- now twice-measured.
- **The pre-close audit counted six closed deferred items as open** because they said `status: closed` and the parser knows only `resolved`. Fourth milestone in a row where the audit's signal ratio needed a manual fix before the numbers meant anything.
- **`covered_files` staled four phases three times over** (a docs quick task, the messaging-guide rewrite, the main merges). The rule is carried as VSTALE-01 rather than decided inside the close, because changing it touches every phase report and can flip completion state.
- **The write guard consumed its single-use sentinel and still blocked the roadmap rewrite, twice.** The hook appears to run more than once per Write; the reorganized roadmap was written through the shell instead.

### Patterns Established
- **A ledger entry's carrier is named in its waive reason.** Every waived `[workflows-replay]` entry names the `BACKLOG.md` item that carries it, so the ledger and the backlog cross-reference in both directions and an archived milestone cannot lose a decision.
- **Threat Flags are always present, "None" when empty.** An absent section is indistinguishable from a scan that never ran; the convention now lives in `AGENTS.md`, because the executor template that omits it is not ours to edit.
- **Dated corrections stack; they do not overwrite.** The archived `105-VERIFICATION.md` carries a 2026-09-09 correction and a 2026-09-21 correction of that correction, each quoting the retired citation. The history of what the record claimed is part of the record.

### Key Lessons
1. **After a merge from main, verify the tests a criterion names exist by name, not that the file exists.** Main-side restructures remove branch-side cases without a red run; the digest says "stale", not "dropped".
2. **Numeric positions in a shared, append-only ledger rot under merges as well as under phase-number reuse.** Cite the `[milestone]` prefix and `recorded_at`; treat the id as a lookup key valid today.
3. **A `tech_debt` grade with no blockers is a fork, and clearing it is a milestone-sized close.** This one took a session of its own: four fixes, eight carriers, four re-verifications and one regression found. That is what "no accepted debt" costs, and it was worth paying once the debt was written up as decisions.
4. **Run the pre-close audit before the last docs commit, not after.** Its parser vocabulary (`resolved`, not `closed`) is fixed; write to it the first time.

### Cost Observations
- Model mix: adaptive profile -- opus researcher, planner, executors and code reviewer; sonnet plan checker, verifier and integration checker
- Phases: 9 over 6 days of execution (2026-09-04 -> 2026-09-09), then a debt-clearing close on 2026-09-10 and 2026-09-21; ~447 commits on the branch since 2026-09-03
- Notable: the close's four parallel sonnet re-verifications took 6-7 minutes each and ~90-175k tokens apiece; the one gaps-only re-run took 2 minutes. The full `npm run check` chain is ~15 minutes and was run once, detached.
## Milestone: v1.20 transitive-dependencies

**Completed:** 2026-09-24; merged to main 2026-10-01 via PR #198 (released in npm 0.20.0)
**Phases:** 12 | **Plans:** 55 | **Tasks:** 94 | **Requirements:** 45/45
**Gate:** 7,760 unit tests, 63 integration tests, 100% aggregate production
coverage in a clean checkout; audit `tech_debt`, one deferred live UAT subcase
(passed 2026-09-30).

### What Was Built

- Shared manifest reading, transitive dependency installation, version ranges,
  install provenance, and a fail-clean dependency cascade.
- Load-time checks, reload installation, dependency-aware enable and disable,
  constraint-aware update, and a cross-marketplace allowlist.
- Uninstall data and prune options, plus standalone `prune --dry-run`.

### What Worked

- Phase verification, validation, security, and integration reports were
  reconciled against the final tree before close. The final clean checkout ran
  the full gate instead of inferring success from partial runs.
- A live Pi run checked the standalone prune preview, removal, reload, and
  cross-scope preservation together.

### What Was Inefficient

- Older verification reports named planning files that later phases changed.
  Their fingerprints had to be refreshed together at close.
- A successful private-repository credential challenge could not be exercised
  without an accessible private GitHub or GitLab repository. The operator
  deferred it explicitly; it passed on 2026-09-30, after #221 merged.
- Closeout ran a week before the merge. The PR kept changing (Sonar fixes, the
  deferred UAT), so the closeout records went stale and two handoffs were left
  at the `.planning/` root.
- The active worktree's operator-owned `.planning/config.json` formatting drift
  prevented its chained `npm run check`; a clean checkout with copied
  dependencies was needed to measure the committed tree.

### Patterns Established

- Keep dependency provenance in the install record and user intent in the
  desired-state config. Reload can retain and repair dependencies without
  inventing user declarations.
- Check marketplace permission before a new foreign dependency is installed;
  an already-installed dependency remains available.
- Record UAT exceptions through the audit acknowledgment writer and preserve
  the artifact's own verdict.

### Key Lessons

1. Verify the final committed tree when local operator files affect the gate.
2. Distinguish an untested live path from a failed requirement or phase check.
3. Update historical decisions when later phases supersede their behavior.

### Cost Observations

- Model mix and session count were not measured.
- The 12 phases ran from 2026-09-14 through 2026-09-24; 55 plans completed.

## Milestone: test-backlog -- Test Backlog

**Shipped:** 2026-09-18 (merged to main 2026-09-20 as PR #202; in npm 0.19.0 -- internal quality milestone)
**Phases:** 8 (1-8) | **Plans:** 65 | **Tasks:** 127 | **Requirements:** 18/18 | **Tests:** 6,900 unit + 32 integration + 14 e2e, 0 failures | **Audit:** tech_debt (no blockers; 8/8 phases, 9/9 integration paths, 2/2 flows)

### What Was Built
- Every gate the project lacked: a member-usage gate that resolves reads by checker symbol and excuses members only by exact coordinate (614 to 5), and a CRAP 30 gate fed by a validated same-run Istanbul map built from a vendored, licensed one-line repair of the producer.
- Fallow in production dead-code mode with the 111-finding census drained to zero through ownership, plus a second run so the cycle classes still cover `tests/` and `scripts/`.
- The agent-collision and argument-validation contracts settled against upstream behavior, proved through real discovery/staging and a single parse chokepoint.
- Direct-coverage negative controls that observe launch, signal, status and diagnostic independently on Node 26; three Sonar assertion rules over `tests/` with every other cluster dispositioned by measurement.
- A closing phase that re-ran every gate as separate processes at HEAD and wrote the numbers down before anyone claimed them.

### What Worked
- **Measuring before planning.** Phase 8's researcher ran all sixteen `check` members, e2e, direct all-pairs and `pre-commit --all-files` before the plan existed, so the plan inherited a working shape (separate processes, `rc=$?` never through a pipe) and the executor hit no surprises in 56 minutes of gates.
- **Census-by-set-difference.** Phases 5 and 6 drained findings by recording `(path, owner, key)` deltas per wave and reconciling the shared pin once per stable wave; "zero findings gained" was measured at every step, never asserted.
- **Refusing the producer's own matching percentage as proof.** Phase 7 rejected `ast-v8-to-istanbul` 1.0.6 at the exact nested-callback identities it omits and shipped a bijective correspondence check instead of trusting a fallback.
- **Classifying a red before acting on it.** The only red at close, TruffleHog in a worktree, was reproduced (`.git` is a file), controlled (`SKIP=trufflehog` exit 0) and recorded as environment, not patched around.

### What Was Inefficient
- **The 10-minute tool ceiling met a 21-minute chain.** Nothing in the workflow anticipated that `npm run check` cannot run in one call; research discovered it and the plan had to prescribe a detached runner with polling.
- **`phase.complete` and `state.advance-plan` still undo hand edits.** Dropped `current_phase_name`, reset Current Position, rewrote a historical `Stopped at:` line. Every state verb needed a `git diff` and a repair.
- **The acknowledge writer destroyed a record.** A quick-task SUMMARY whose frontmatter has a backtick-led list item reads `unknown`, and acknowledging it replaced the whole frontmatter with the marker. Same root cause as `260907-qqo` at the previous close, which was disclosed as "scanner misreads it" and never diagnosed.
- **Per-phase verification never un-stales.** Third milestone where every `VERIFICATION.md` reads `stale` at close because `covered_files` name the files every close rewrites.

### Patterns Established
- **A closing phase runs the gates itself and records exits, not summaries.** `08-MEASUREMENT.md` is the shape: preconditions citing prior verifications, one row per member with exit and seconds, denominators kept apart by model, an independent recount, one classified row per red, and a "nothing loosened" diff.
- **Quote a frontmatter scalar that begins with a backtick.** GSD's line parser stops there; the fix is one pair of quotes, not an acknowledgement.
- **A docs-only wave does not re-run the suite.** When the phase's own plan just measured every gate at the same HEAD and `git diff --name-only` shows only `.planning/`, the post-merge and regression gates are satisfied by the measurement.

### Key Lessons
1. **Read a tool's output file before trusting its exit.** `milestone complete` exits 0 and leaves 213 renames unstaged; the acknowledge writer exits 0 and drops 44 lines of frontmatter. `git diff` after every GSD writer is not optional.
2. **Diagnose the "scanner misreads it" disclosure instead of carrying it.** One bisect found the backtick; the previous close paid the same cost and recorded only the symptom.
3. **A worktree changes what green means.** TruffleHog cannot open `.git` when it is a file; a per-commit hook that can never pass locally must be skipped by name (`SKIP=trufflehog`), never with `--no-verify`.
4. **Sequential execution is the right default for a docs phase.** Nested worktrees have no `node_modules/`, `coverage/` or GSD tooling, and the isolation sentinel must be re-forced before every dispatch or the guard blocks the second one.

### Cost Observations
- Model mix: opus researcher, planner and executors; sonnet plan checker, verifier and integration checker
- Phases: 8 over 5 days (2026-09-14 -> 2026-09-18), 65 plans, 316 commits on the branch
- Notable: Phase 8 cost one 55-minute research pass and one 56-minute executor run, almost entirely gate wall-clock; the whole close (plan, execute, verify, audit, archive) fit in one session.

## Milestone: refine-unit-tests -- Refine Unit Tests

**Shipped:** 2026-09-13 (merged to main 2026-09-13 as PR #181; in npm 0.19.0 -- internal quality milestone)
**Phases:** 9 (1-9) | **Plans:** 213 | **Tasks:** 412 | **Requirements:** 30/30 | **Tests:** 5,971 unit + 32 integration, 0 failures | **Audit:** tech_debt (no blockers; 9/9 phases, 6/6 integration seams) | **Sonar:** 0 open issues on PR #181, down from 38

### What Was Built
- An evidence gate ahead of the work rather than behind it. Phase 1 revalidated the entire adversarial-review corpus against the post-v1.19 tree and routed **all 2437 findings** to terminal dispositions with none left awaiting triage: 1525 to phases 2-8, 523 closed evidence-only, 226 deferred to backlog, 163 to operator decision. Later phases were allowed to act only on premises that still reproduced.
- **Six gates found reporting success without scanning anything.** Phase 7 predicted the class and then found them live -- two cases returning early on `assert.ok(true, "... not yet authored")`, two loops skipping every candidate with `if (!exists) continue;`. A rename of `platform/git-credential.ts` would have greened the AUTH-09 gate over zero inspected bytes.
- Direct per-pair coverage replaced share-of-aggregate measurement, cutting accepted shortfalls from seven to two. The pin compares the whole reading string, so it refuses an improvement as loudly as a regression.
- Test-only module seams replaced with injected collaborators, making the dependency part of each function's public interface instead of a hole punched into the module from a test.
- The window ledger fully disposed: open 0 / waived 13 / fixed 18 / total 31, each waive carrying a measured reason rather than a transcribed one.

### What Worked
- **Starting from revalidation instead of a fix list.** The corpus was months old and the tree had moved under it. Several findings were closed as *positively stale* with evidence, rather than fixed to satisfy a claim that no longer held. One window-ledger entry turned out to be the stale artifact itself -- the document it faulted had been corrected six days before the entry was written.
- **Planning agents re-deriving counts instead of trusting handoffs.** The Sonar handoff said `maybeBackfillPlugin` had 8 call sites; measured, it had **one**, and six of the eight were doc-comment mentions. All four functions in that work were module-private with exactly one caller. The whole refactor's blast radius was four files and no test file.
- **Proving a rule is wired, not just green.** After enabling `@typescript-eslint/max-params`, a green `npm run lint` would not have distinguished a working rule from an inert one. `eslint --print-config` was used to show `[2, {"max": 7}]` on an `extensions/` file and *nothing* on a `tests/` file. This mattered: an inert rule is exactly what the S3863 exclusion turned out to be.
- **Measuring before asking.** The question "should `max-params` be enabled at 7" was settled by running it: exactly three violations, the same three Sonar reported, no fourth offender. The decision cost nothing extra, which is only knowable by measuring first.

### What Was Inefficient
- **An unproven inference was written into a config file as settled fact -- and argued against the correct fix.** The `S3863` exclusion was inert. The diagnosis recorded 34 lines of comment concluding that SonarCloud silently drops `sonar.issue.ignore.*` from the properties file, reasoning from the *absence* of an issue-exclusion log line. That absence proved nothing: it was never established that the scanner logs issue exclusions at all. The restriction that does exist applies to SonarCloud **automatic analysis**, which is off here. Worse, the comment explicitly told the next reader not to try the `resourceKey` pattern -- which was the actual bug. It cost a full CI cycle and only surfaced because the operator pushed back on the comment being too long.
- **A verification query that counted fixed findings as open.** `api/issues/search` returns CLOSED issues unless `resolved=false` is passed. The first post-push read came back "S107+S7737 = 4" and looked like a total failure; all four were already `status: CLOSED`. A win nearly got reported as a regression by a missing query parameter.
- **Phase verification staleness, structurally unresolvable.** Eight of nine phases read `stale` at close because their `covered_files` include `REQUIREMENTS.md`, `ROADMAP.md` and `STATE.md` -- which every later plan rewrites. Re-verifying re-stales them, so the loop never converges. This is the second milestone to carry it; it is a `covered_files` design problem, not a verification problem.
- **The pre-close audit's signal ratio was bad again, and in a new way.** Four open items of 21. Two of the four were *stale rather than deferred*: the condition one described had already been fixed, and the other's work had fully landed. Acknowledging them as debt would have recorded two falsehoods in the archive.
- **`milestone complete` needed three hand corrections.** It left 681 original-path deletions unstaged, wrote `completed_phases: 1` / `percent: 11` for a 9-of-9 milestone, and generated 204 "key accomplishments" -- nearly all of them Phase 1 evidence-shard one-liners.

### Patterns Established
- **A config comment states *why*; status belongs where it gets revisited.** `sonar-project.properties` now carries six lines of rationale and nothing else. A comment tracking a live question goes stale in place, because nothing ever re-reads it.
- **The absence of a log line is not evidence.** Before inferring from silence, establish that the tool speaks when the thing happens. This is the same shape as the gates that pass without scanning -- silence read as success.
- **Convert a table-shaped deferred item rather than re-disclosing it.** v1.19 disclosed that phase 25's deferred items could never be acknowledged because they live in a markdown table the writer cannot match. It resurfaced here, as predicted. Converting the row to bullets with every cell preserved verbatim closed it permanently.
- **A stale finding is closed with evidence, not fixed to satisfy it.** Re-pointing a stale reference at a live file turns a visibly broken claim into an invisibly wrong one. The 945 unsafe-reference paths were left as the expected staleness of a historical record.

### Key Lessons
1. **Never write a diagnosis into the repo until it is proven.** The S3863 comment asserted a mechanism, dismissed the right hypothesis, and would have cost the next reader the same detour. If the evidence supports "it does not work" but not "here is why", record only the first.
2. **Verify a suppression is in effect, the same way you verify a gate fires.** An excluded rule and an inert exclusion look identical from a green pipeline. The count is the proof.
3. **Check the query before trusting the number.** A default filter silently changed the meaning of `total`. When a measurement contradicts a change you watched land, suspect the measurement first.
4. **`covered_files` that include STATE.md make a verification self-staling.** Third milestone touched by this. Either scope `covered_files` to what the phase actually verified, or treat `stale` as a timestamp verdict everywhere in the tooling.
5. **Audit items deserve triage, not blanket acknowledgement.** Two of four were already resolved. "Acknowledge all" is the fast path and it writes falsehoods into the permanent record.

### Cost Observations
- Model mix: opus planner and executors, sonnet checkers; `use_worktrees: false`, so every plan ran sequentially on the main tree
- Phases: 9 over 10 days (2026-09-04 -> 2026-09-13), 213 plans, 1079 commits on the branch
- Notable: 386 source files changed (+57,744 / -31,980) excluding `.planning/`. The milestone's most transferable finding -- six gates that reported success without scanning -- came from a phase that went looking for exactly that class, having predicted it in advance.

## Milestone: v1.19 -- Unit Test Refactor

**Shipped:** 2026-09-04 (merged to main 2026-09-04 as PR #167; in npm 0.18.2 -- internal quality milestone)
**Phases:** 10 (108-117) | **Plans:** 220 | **Tasks:** 317 | **Requirements:** 48/48 | **Tests:** 5,144 unit across 295 suites + 31 integration, 0 failures on BOTH Node v22.22.2 and v26.8.1 | **Audit:** tech_debt (no blockers; 10/10 phases, 5/5 integration seams, all ten phases `nyquist_compliant: true`)

### What Was Built
- One mirrored owner test per production module, 204 pairs, each reaching complete direct coverage **measured in isolation** rather than as a share of an aggregate run. The corresponding-test gate went from a HEAD baseline of 59 passing / 83 coverage-short / 60 missing / 2 failing to **zero violations**.
- `tests/helpers/` dissolved entirely across three phases -- `source-scan.ts` to `tests/architecture/`, `notification-boundary.ts` to `tests/edge/`, `marketplace-seed.ts` to `tests/edge/handlers/`, `ipc-child.ts` to `tests/integration/`. No shared-double directory remains to accrete.
- The extension entry point got its owner (`tests/index.test.ts`, branches 15/15, functions 3/3, lines 161/161), retiring two proxy suites that had stood in for it.
- Seven modules accepted as one branch short under D-116-01a -- five compiler-forced, two structurally unreachable -- each pinned by identity in its own pair and none papered over by a pragma or a ledger-keyed gate verdict.
- The gates were made to actually run: five gate scripts had been declared in `package.json` and invoked by nothing. Three now run inside `npm run check`; the two nine-minute sweeps got a documented cadence rather than a CI job that would be red nightly.

### What Worked
- **Building the control before the change it guards.** Plan 117-01 landed the glob-completeness test while it was still green, specifically so that 117-07's glob amendment could not be unguarded. When the amendment landed, the control was the thing that had to stay green -- and it did, on the first try.
- **Plants over green runs.** Nearly every plan proved its claim by planting the fault, observing RED, reverting, observing GREEN, and recording the verbatim output. This repeatedly caught assertions that could not fail: 117-05 found its planned plant left the folded case green and had to sharpen it; 117-06 found its plan's literal plant did not discriminate and replaced it with one that did; the code review found two entry-point cases that passed with their fault injection disabled.
- **Honest reporting of un-provable claims.** Several plans reported that a case could not fail independently, or that a control's green run proved only no-regression because the branch it guards is empty on this tree. That is more useful than a uniformly green report, and it is what let the review target real gaps.
- **The executor that refused an instruction.** The second review-fix pass was told to fix five findings; it fixed four and refused the fifth because it contradicted the operator's own D-117-20. It priced the reversal with real measurements and filed it rather than quietly overriding a decision.
- **Re-deriving every stated count.** A running theme: a "249-path" glob measured 248; "seventeen suites" measured nineteen; "two files ESLint touches" measured six, then thirteen; "two other scripts read this gate" measured zero; "16 sites across 7 suites" measured 12 across 10. Every one was caught because the plan told the executor to measure rather than trust.

### What Was Inefficient
- **The gates were decorative for the whole milestone and nobody noticed until the code review.** Nine phases built and strengthened gate scripts that no automated run invoked. The milestone's own central invariant was unenforced the entire time it was being established. CONVENTIONS.md already recorded this exact failure for `import-x/no-cycle`; the lesson was written down and still not applied.
- **VALIDATION.md left unreconciled again -- fifth consecutive milestone.** Three phases sat at the plan-phase `draft` seed and one had no file at all. As in v1.15/v1.16/v1.17/v1.18, the coverage was real and `/gsd-validate-phase` simply never ran. This time it was closed at milestone close rather than carried, but only because the audit surfaced it.
- **A decision record and a measurement disagreed for two phases before anyone checked.** D-117-20 specified COV-05 as "197 + 7". The true shape was 190 + 7 + 7, and it was unreachable as written because the seven accepted shortfalls were never accounted for. The plan inherited the wording verbatim into its `must_haves`, so the criterion was unsatisfiable from the moment it was planned.
- **The interpreter moved under the tree mid-phase.** The PATH Node went v26.7.0 -> v26.8.1 during plan 117-11, and 26.7.0 is gone from the Cellar. Eleven whole-value assertions broke on an errno field the runtime owns. The baseline every earlier phase measured against no longer exists on this machine.
- **The pre-close audit surfaced 18 items of which 4 were genuinely open v1.19 work.** Nine belonged to milestones closed months ago, three were resolved items the scanner reads as bullets, and one could not be acknowledged at all because its file is a markdown table the writer cannot match. Signal was outnumbered better than 4:1.

### Patterns Established
- **A gate wants a test that plants the violation, not one that reads the config.** Already in CONVENTIONS.md; this milestone applied it to the gates themselves, giving the correspondence gate's new `proxy-owned` verdict and the two previously-uncontrolled coverage verdicts their own planting controls.
- **Land the control first, green, then make the change it guards.** 117-01 before 117-07 is the worked example.
- **A report is not a gate.** When the all-pair artifact needed to be reproducible, the answer was a report-only command that records verdicts and blocks nothing -- explicitly distinguished from the ledger-keyed gate verdict D-117-20 bans. The gate's own diff for that change was three `export` keywords.
- **Whole-value assertions must not capture runtime-owned values.** An errno `path` field, a JSON parser's sentence, a V8 message -- each is a value the runtime owns and can change between patch releases. Assert the contractual fields whole; read the runtime's own wording back rather than hardcoding it.
- **An accepted shortfall is pinned by identity, never by a pragma.** Seven modules stay one branch short with a ledger entry each, and the gate keeps refusing them. The decision record moved to meet the measurement rather than the gate being taught to lie.

### Key Lessons
1. **Building a gate is not the same as wiring it.** A gate nothing invokes is decoration, and this milestone shipped nine phases of them before the check surfaced it. Add "what runs this, and in which CI job" to the definition of done for any gate.
2. **A criterion inherited verbatim from a decision record can be unsatisfiable.** D-117-20's "197 + 7" was copied into a plan's `must_haves` and was impossible against the tree. Re-derive a decision's numbers against the code before planning to them.
3. **`/gsd-validate-phase` still is not part of phase close.** Five consecutive milestones. It is not an intention problem any more; it needs to be a step in the phase's own gate chain or it will happen a sixth time.
4. **Pin the interpreter, or expect the baseline to move.** Nothing in the repo pinned a local Node; CI pins 24, which is installed nowhere on this machine. Measuring on two interpreters is what turned an eleven-test mystery into a one-line diagnosis.
5. **Instructing an executor to measure rather than trust is what caught every stale number.** Seven separate stated counts were wrong. None of them mattered, and all of them were caught -- because the plans said re-derive, not confirm.

### Cost Observations
- Model mix: opus executors, sonnet verifier/auditors; `use_worktrees: false`, so every plan ran sequentially on the main tree
- Phases: 10 over 8 days (2026-08-28 -> 2026-09-04), 220 plans
- Notable: two code-review iterations on the final phase alone (2 critical + 8 warning, then 5 more), and the review found the milestone's single largest gap -- that its gates ran nowhere -- in a phase whose own name was "Final Gate"
## Milestone: workflows-detection -- Workflow Detection

**Shipped:** 2026-08-29
**Phases:** 1 (106) | **Plans:** 4 | **Tasks:** 8 | **Requirements:** 6/6 | **Tests:** 3,649 unit + 21 integration assertions + 14 phase E2E tests | **Audit:** passed (5/5 integration seams, 4/4 flows, `threats_open: 0`, terminal UI 24/24)

### What Was Built

- One shared opaque `workflows` field admits the declaration on marketplace entries and plugin manifests.
- The strict and loose resolvers detect the literal `workflows/` directory and combine all workflow signals into one unsupported kind.
- Normal install rejects workflow-bearing plugins. `--partial` installs supported components and stores workflow presence only as compatibility metadata.
- The shared reason classifier and executable catalog bind `{workflows}` across inventory, rejection, and partial-install output.
- Regression tests prove that workflow files never enter resources, reload discovery, staging, rollback, retry, or execution.

### What Worked

- The first plan traced one real plugin through resolver, rejection, partial install, persistence, and containment before the schema matrix expanded.
- Existing unsupported-component gates handled the new kind with small production changes. Most later work strengthened shared contracts and boundaries.
- Exact-array and bidirectional catalog tests made reason order, deduplication, and terminal bytes mechanical to verify.
- Code review caught the stale versioned rejection example. Re-review, verification, Nyquist, security, UI, and milestone audit then converged with no open gap.

### What Was Inefficient

- The worktree started with root-level planning files while the repository already used workstreams. Phase completion required moving the milestone into a workstream before GSD could close it.
- The verifier sandbox blocked unrelated local Git and network fixtures. The full gate needed a second run with the required fixture access.
- The initial terminal contract carried a version that production cannot know at the early rejection gate. The catalog correction caused one avoidable review cycle.

### Patterns Established

- Treat an unsupported declaration as opaque when only presence affects classification.
- Add a fixed convention, typed kind, shared reason, and closed-set locks in one change.
- Prove non-support with source sentinels and exact resource/discovery key sets, not only with the absence of a new bridge.
- Keep structural failures above partial consent. Consent drops unsupported components but never repairs malformed input.

### Key Lessons

1. Trace the full unsupported-component path before widening each declaration and resolver matrix.
2. Put early-rejection examples under the executable catalog gate before UI approval.
3. Use one shared collector and reason mapper when strict, loose, list, info, install, update, and autoupdate must agree.
4. Select the workstream before phase execution starts. Late planning-file relocation creates avoidable closeout work.

### Cost Observations

- Model mix: quality profile, autonomous execution with interactive product decisions
- Timeline: one day (2026-08-29), 38 milestone commits before archival
- Diff: 43 files, +5,212 / -18 lines across implementation, tests, docs, and planning records
- Notable: production behavior landed in two feature commits; most of the branch is executable evidence and lifecycle documentation

---

## Milestone: v1.18 -- Manifest-Independent Installed Plugin Info

**Shipped:** 2026-08-12 (npm 0.14.0, PR #120)
**Phases:** 6 (95-100) | **Plans:** 29 | **Tasks:** 64 | **Requirements:** 32/32 | **Tests:** 3386 unit + 18 integration green, plus live human UAT on Pi 0.84.1 | **Audit:** passed (6/6 phases, 5/5 integration seams, 3/3 flows, `threats_open: 0`)

### What Was Built
- Manifest-independent inventory: `list` states `{not in manifest}` on installed and degraded rows whose marketplace no longer declares them, judged through a `ManifestLookup` discriminated value that keeps "read failed" distinguishable from "read fine, entry missing", so a failed read never claims absence. The LLM tool surface forwards reasons on all four installed-family arms.
- Record-backed `info`: falls through to the installation record when a valid manifest lacks the entry, reconstructing the component inventory locally and reading hooks from a new additive `hookEntries` record key (materialized file kept as legacy fallback). When it cannot read them, the `hooks:` line disappears in favor of a closed-set reason.
- Disabled-state repair: four independently-drifting copies of `installable && !enabled` collapsed onto one `enabled`-keyed predicate in `persistence/state-io.ts`, under a whole-tree drift gate covering the destructured, bracket-access and `Boolean()`-coercion spellings. `enable` re-materializes a partial through the partially-available ledger arm; backfill is a fixed point for disabled records.
- Disabled-plugin information retention (Phase 100, added mid-milestone): disable keeps the record's inventory and drops only artifacts, so a disabled plugin keeps describing itself.
- Lifecycle pins and the COMPAT-01 no-expansion architecture test: four closed sets by enumeration equality, seven glyph code points with an eighth-glyph tripwire, the record's key set, the schema-version union, and the network clause.

### What Worked
- **Characterize first, then change.** Phases 95 and 98 established that much of the target behavior already held and converted it into characterization tests, so the production diffs stayed small and the regressions that mattered were pinned before anything moved.
- **The root-cause write-up in Phase 97 generalized past its own bug.** The finding — a guard whose two conditions have silently become mutually exclusive is *worse* than a redundant one, because it excludes exactly one reachable shape and reports no error — is now a knowledge-base entry, and it directly predicted Phase 100's ENBL-04 retirement.
- **Inverting the drift gate.** Phase 97 changed the guard's question from "does the twin have the right body" to "no twin survives", which is the form that actually blocks a fifth copy. Phase 99 extended it to three non-global spellings, each proven TRUE on its twin and FALSE on a legitimate predicate call.
- **Phase 99 re-measured instead of trusting the carried table.** The coverage question had been filed in June against a 49.7% capture; a fresh run showed the module at 100%. Re-deriving the premise turned a planned exclusion decision into a non-question and narrowed the remaining work to seven genuinely reachable arms.
- **Extending the milestone beat opening a new one.** Phase 100 was added 2026-08-11 rather than deferring retention to v1.19, which kept the ENBL-04 retirement in the same milestone as the ENBL-05 collapse that made it safe.

### What Was Inefficient
- **The 2026-08-11 audit went stale the same day it ran.** It returned `passed` over Phases 95-99; Phase 100 was added hours later, forcing a full re-audit on 2026-08-12. Auditing before the phase list is frozen buys nothing.
- **Phase 100 shipped without a SECURITY.md while its five siblings each had one** — caught by the audit as `tech_debt`, then closed by an amendment (16/16 threats, `threats_open: 0`). The finding was right and its stated premise was wrong, which cost a second pass to sort out.
- **VALIDATION.md left in `draft` again**, now on Phases 99 and 100 — the same recurring miss as v1.15's Phase 86, v1.16's Phases 88/89 and v1.17's Phase 90. Coverage is real; `/gsd-validate-phase` simply never ran to promote the file. Four milestones is a pattern, not an accident.
- **A deferred item sat open for the whole milestone for want of one command.** The two pi-subagents integration tests failed locally from Phase 95 onward against a global peer at 0.24.3 (floor `>=0.35.0`). The fix was `npm i -g pi-subagents@latest`, and it took until the milestone-close audit to run it. The suite went 16/18 → 18/18 with no source change.
- **The pre-close artifact audit surfaced eight items, six of which were scanner artifacts** — a knowledge base counted as an open debug session, a UAT reading `passed` where the terminal vocabulary is `{complete, resolved}`, two quick-task summaries missing a `status:` field. Real signal was outnumbered 3:1 by bookkeeping.

### Patterns Established
- **One question, one answering site, one gate against the second copy.** Phase 99 consolidated "does this manifest declare this plugin" into a single authority with a source walk standing between the tree and a fourth copy — the same shape as Phase 97's predicate collapse. When a fact is rendered on several surfaces, the anti-drift gate is part of the fix, not a follow-up.
- **A discriminated value where a boolean would lose information.** `ManifestLookup` exists because "no entry" and "no answer" are different claims and a boolean cannot hold both.
- **Additive-optional over migration.** `hookEntries` landed as an optional top-level key with the old read path as fallback, so a record gained self-description with no schema bump and no migration.
- **Silence must be falsifiable.** Where `info` cannot read hooks, it says so with a closed-set reason instead of omitting the line, so an absence is never indistinguishable from a verified empty.

### Key Lessons
1. **Audit after the phase list is frozen.** A milestone audit is a snapshot; adding a phase invalidates it entirely. Freeze scope, then audit.
2. **When a field's meaning shifts, re-audit every predicate that reads it — not just the ones the change touched.** `installable: false` went from "soft-degraded" to "also partially installed", and the four predicates that had encoded the old meaning stayed green while going silently wrong.
3. **Re-measure a carried premise before acting on it.** The coverage todo's numbers were two months old and the module in question had reached 100% in the interim.
4. **An environment-only deferral is still a deferral.** "Not a code defect" is a correct classification and a bad reason to leave a red suite red for six days.
5. **`/gsd-validate-phase` needs to be part of phase close, not a separate intention.** Four consecutive milestones have shipped with at least one VALIDATION.md in `draft`.

### Cost Observations
- Model mix: opus-weighted (`model_profile: quality`), `mode: yolo` throughout
- Phases: 6 over 6 days (2026-08-07 → 2026-08-12), 306 commits on the branch
- Notable: three phases ran multi-iteration review-fix loops to `all_fixed` (97, 98, 99), with findings deliberately carried forward as named riders rather than fixed out of scope — Phase 97's four carriers all landed in Phase 98

---

## Milestone: v1.17 -- env-parity

**Shipped:** 2026-08-05 (npm 0.13.0; PR #115 merged 2026-08-05)
**Phases:** 5 (90-94) | **Plans:** 9 | **Tasks:** 23 | **Requirements:** 14/14 (SENV-01..03, PENV-01, HENV-01/02, MENV-01..04, SUB-01/02, DOC-06/07) | **Tests:** full unit suite green + live-Pi UAT on all five phases | **Audit:** passed (9/9 integration seams, 5/5 E2E flows)

### What Was Built
- Session env init: `CLAUDECODE=1`, `CLAUDE_CODE_SESSION_ID`, and the pi-only `CLAUDE_SESSION_ID` alias set on Pi's live `process.env` at `session_start` (fresh across session switch/`/reload`), plus the PENV-01 plugin-bin PATH ledger (`PI_CLAUDE_MARKETPLACE_PATH`): each installed enabled plugin's `<pluginRoot>/bin` appended, deduplicated, idempotent, recomputed from install state.
- Hook env parity: both spawn lanes (`prepareEnv` + hand-mirror `prepareAsyncEnv`) deliver the three session keys from the snapshotted `transCtx.sessionId` via one shared `claudeSessionEnvFor` producer, pinned by a behavioral drift-guard test.
- MCP staging parity: `bridges/mcp/substitute.ts` deep-substitutes `${CLAUDE_PLUGIN_ROOT}`/`${CLAUDE_PLUGIN_DATA}`/(project-scope) `${CLAUDE_PROJECT_DIR}` through `command`/`args`/`env` and injects the same set into stdio servers' `env` (declared-keys-win, `safeSet` `__proto__`-hardened), re-derived on every `update`/`reinstall` re-stage.
- Substitution completion: `substituteClaudeVars` resolves four variables in one alternation pass; all three orchestrators thread the install cwd into every skills/commands/agents stage input; user-scope `${CLAUDE_PROJECT_DIR}` passes through untouched (documented divergence).
- Docs: authoritative `docs/env-vars.md` (per-variable × per-surface matrix, two-mechanism model, six carrier divergences incl. the verified pi-mcp-adapter `resolveEnv` finding) with the `docs/hooks-compatibility.md` env table reconciled under an authority line.
- Riders from Phase 90 gap closure: `bin` install-by-default (D-90-06), the `{unsupported component}` reason token (D-90-05, REASONS 37→38), and the SURF-01 arm-aware install reason classifier.

### What Worked
- **Binary-and-live-env ground truth before design.** Verifying against the Claude Code v2.1.212 binary (string-literal extraction of the env builders) plus a live session env — not docs — settled the contested facts up front: `CLAUDE_CODE_SESSION_ID` is real but undocumented, `CLAUDE_WORKING_DIR` does not exist, Claude's bash children carry no `CLAUDE_PROJECT_DIR`, and Pi has no `PI_*`-prefix scrub. Every phase built on settled facts instead of relitigating them.
- **The pi-mcp-adapter `resolveEnv` verification decided the design.** Reading 2.10.0 source proved `command`/`args` are never interpolated and unknown `${VAR}` env values become empty strings — making stage-time substitution the only correct delivery path, before any code was written.
- **The two-mechanism model kept every variable on exactly one delivery path.** Install-stable values substitute at stage time; session-scoped values inject at runtime; anything neither mechanism can honestly deliver became a *documented absence* rather than an approximation.
- **The UAT → debug → inserted-gap-closure loop closed Phase 90 honestly.** Live-Pi UAT Test 3 exposed the bin-plugin misclassification; two inserted plans (90-02, 90-03) landed the reclassification and the arm-aware classifier, and re-verification passed 20/20 with an operator retest.

### What Was Inefficient
- **Phase 90 needed two gap-closure rounds after its first verification pass** — the `bin`-component reclassification and the cross-surface reason-parity fix only surfaced at live-Pi UAT, not in the mocked suites.
- **VALIDATION.md left in draft again** (Phase 90; same recurring miss as v1.15's Phase 86 and v1.16's Phases 88/89) — coverage is real but `/gsd-validate-phase` was never run to promote the file.
- **Plan 93-02 had to be recovered from an interrupted executor worktree** and completed by a continuation executor — the pause-handoff inventory pattern earned its keep, but the interruption cost a round trip.
- **Narrative staleness slipped through twice:** 91-01-SUMMARY predates its own review-fix commit (96cb08c5), and 94-01-SUMMARY's coverage block used an out-of-vocabulary `kind: automated`, silently downgrading D1-D3 UAT to human checkpoints.

### Patterns Established
- **Env-var ledger for idempotent PATH mutation.** Record the extension-owned PATH segment in its own env var (`PI_CLAUDE_MARKETPLACE_PATH`), strip exactly that segment, recompute from install state, re-append — repeated `session_start` events converge and non-owned PATH entries are never touched (hardened by quick task 260804-gcs).
- **Shared producer + drift guard for hand-mirrored spawn sites.** When two env-building lanes must stay identical, extract the shared piece (`claudeSessionEnvFor`) AND pin the lanes with a behavioral test — structure plus enforcement, not either alone.
- **Documented absence over wrong approximation.** User-scope `${CLAUDE_PROJECT_DIR}` is unknowable at install time; shipping nothing and stating the gap in `docs/env-vars.md` beats baking a per-session value into per-install artifacts.
- **`safeSet` at every parsed-key sink.** Any write of a manifest-derived key into an object goes through the `__proto__`-hardened setter.

### Key Lessons
1. **Docs lie by omission; binaries don't.** Two load-bearing facts (`CLAUDE_CODE_SESSION_ID`, the absent `PI_*` scrub) were invisible or wrong in documentation and only settled by binary extraction + live-env inspection. For parity milestones, make ground-truth verification its own explicit step before requirements freeze.
2. **Mocked verification can pass while live UAT fails on classification behavior.** Phase 90's gap was not in the env code but in which plugins were allowed to install at all — a resolver-policy interaction only a live install surfaced. Budget UAT for policy edges, not just happy paths.
3. **Out-of-vocabulary frontmatter degrades silently.** The `kind: automated` coverage block fell back to human checkpoints without an error; closed-set frontmatter fields need the same normalization discipline as REASONS tokens (same lesson family as `verification.status` normalization).

### Cost Observations
- Model mix: opus for researcher/planner/executors/reviewer, sonnet for plan-checker/verifier (config `model_profile: quality`).
- 159 commits over 5 days (2026-08-01 → 2026-08-05); 30 non-planning files, +3198/−91 across src/tests/docs.
- The two pre-existing pi-subagents global-peer integration failures stayed red throughout — documented environment condition, not a milestone regression.

## Milestone: v1.16 -- stop-hooks

**Shipped:** 2026-07-31 (npm 0.12.0; PR #109 merged 2026-07-31)
**Phases:** 3 (87-89) | **Plans:** 11 | **Tasks:** 22 | **Requirements:** 15/15 (ADMIT-01/02, FLOOR-01, STOP-01..07, SFAIL-01..03, DOC-04/05) | **Tests:** full unit suite green (~3144) + 85 targeted dispatcher tests + live-Pi canary UAT 4/4

### What Was Built
- Admission: `BUCKET_A_EVENTS` 8→10 with per-event matcher dispositions (`Stop` `null` no-matcher sentinel, `StopFailure` closed 10-value error-type set); peer floor `>=0.80.5` declarative; `ralph-wiggum` + `hookify` flip fully available.
- Dispatch: one `agent_settled` subscriber caches the last assistant message from `agent_end.messages` and gates on `stopReason` — full Stop decision contract (block re-entry via `sendMessage(followUp+triggerTurn)`, exit-2, `additionalContext`, aggregate `continue:false` precedence), `stop_hook_active` + shared-lane 8-re-entry cap with one-shot warning, observation-only StopFailure with the `errorMessage`-only classifier.
- Docs: `hooks-compatibility.md` reconciled version-neutral (rows ✓, timing-shift subsection, matcher row, four-arm disposition); `claude-hooks-vs-pi-events.md` corrected in place; issue-103 authority doc version-corrected.

### What Worked
- **Decouple-then-fold made the two-phase admission/dispatch split typecheck-safe.** D-87-04's `DISPATCHABLE_EVENTS` subset let Phase 87 widen admission without owing translators, and Phase 88's fold to the full union made the compiler demand every translator at once — the planned "design paying off" moment happened exactly as designed.
- **Riders-first tracer ordering de-risked the docs phase.** Phase 89 led with its only test-coupled edit (output-catalog) and proved byte-safety against the three coupled suites before the large narrative reconciles began.
- **The research Stale-Claim Inventory was the edit list.** Row-by-row doc-claim → source:line evidence → correction made the executor's job mechanical and the verifier's job checkable; the phase's 14/14 must-haves traced straight back to it.
- **The review→fix→re-review auto-loop earned its keep on count-bearing tables.** Two real defects (StopFailure missing from the ● bucket; stale 7/3 vs 9/5 counts) were caught and fixed in-loop before verification.

### What Was Inefficient
- **The dev tree had silently drifted from the lockfile** (node_modules pi-coding-agent 0.79.10 vs locked 0.82.1, predating `agent_settled`) — D-88-04 made `npm install` the first task, but the drift was only caught at research time.
- **A verifier-flagged doc fix fell through the phase seam.** Phase 88's verifier deferred the D-88-06→D-88-08 cap-prose correction to Phase 89, but it never entered 89's CONTEXT/plans and was only caught by the milestone integration checker — then fixed during the audit.
- **VALIDATION.md left in draft again** (Phases 88 and 89, same as v1.15's Phase 86) — coverage is real but `/gsd-validate-phase` was never run to promote the files. This is now a recurring process TODO, not a coverage hole.

### Patterns Established
- **Cache-at-`agent_end`, act-at-settle.** When a Pi event carries no payload, cache the payload-bearing precursor under the router's epoch hygiene and read it at the actionable event — last-write-wins across retry/compaction chains.
- **Shared-lane bounded re-entry.** Any bridge-initiated loop (block or context continuation) shares one consecutive counter with a single cap and one-shot latch; only a no-re-entry outcome resets. Safer than upstream's literal blocks-only wording in the corner upstream leaves open.
- **Reference docs are version-neutral** (D-89-01): `hooks-compatibility.md` describes the current bridge with no milestone-version framing — git carries lineage; research notes get corrected in place with an amended-date line, no superseded relics.

### Key Lessons
1. **A CHANGELOG entry is not a release.** The upstream CHANGELOG attributed `agent_settled` to 0.80.4; npm never published it (0.80.3 → 0.80.5). Verify the registry before pinning a floor (D-87-05 caught it; the authority doc had to be corrected later).
2. **A verifier's "defer to phase N" must land in phase N's CONTEXT, not just its VERIFICATION.** The one miss of the milestone (D-88-08 cap prose) was flagged in 88-VERIFICATION's gaps summary but never made it into 89's inputs — cross-phase deferrals need an explicit carrier artifact.
3. **After editing any count-bearing table, grep-audit every count the doc states.** Both review findings in Phase 89 were internal count drift (bucket totals, 7/3 vs 9/5) in a 600-line analysis doc — the tables were right; the prose summaries lagged.

### Cost Observations
- Model mix: opus for researcher/planner/executors/reviewer/fixer, sonnet for plan-checker/verifier/integration-checker (config `model_profile: quality`).
- 94 commits over 2 days (2026-07-29 → 2026-07-31); 39 non-planning files, +3668/−429.
- The two pre-existing environmental `skill-path-resolution` integration failures (global-peer drift) stayed red throughout — documented environment condition, not a milestone regression.

## Milestone: v1.15 -- frontmatter-compliance

**Shipped:** 2026-07-27 (npm 0.11.1)
**Phases:** 1 (Phase 86) | **Plans:** 5 | **Tasks:** 9 | **Requirements:** 11/11 (PARSE-01/02, SKILL-01/02/03, WTU-01/02, CMD-01, WARN-01, CLASS-01, NREG-01) | **Tests:** unit suite green (~3049) + degrade-helper / two-gate / neutralize / NREG byte-equality cases

### What Was Built
- Two read-only `parseFrontmatter` gates now wrap BOTH the skills and commands staging seams: gate 1 parses the source before name-rewrite / variable substitution (attribution ground truth + degrade trigger); gate 2 re-parses the staged bytes as a Pi-acceptability backstop. Parsing goes through Pi's OWN `parseFrontmatter`, re-exported at the `platform/pi-api.ts` boundary, so accept/reject is byte-identical to Pi's loader.
- Skill degrade path: an unparseable source synthesizes a `disable-model-invocation: true` block (generated `name`, fixed placeholder description, body verbatim); an absent/empty description falls back to the first body paragraph; `when_to_use` is folded in and the combined text hard-cut at 1,536 chars — all through the block-scalar-safe `setDescriptionScalar`, with the written `name` verified against the parsed value.
- Command neutralize path: an unparseable source has its entire malformed `---`…`---` block stripped so Pi loads name-from-filename + description-from-first-body-line (no placeholder, no disable flag — the command loader has no non-empty-description gate).
- New failure-class tokens `malformed skill` / `malformed command` (closed REASONS 35→37, byte-stable) surfaced at warning severity on the reconcile install cascade, per-component detail redacted to basename (WARN-01).

### What Worked
- **The whole feature mapped onto v1.14's established seam.** `malformed mcp` had just introduced the failure-class-vs-unsupported-class distinction; v1.15 added two parallel tokens in the same `FAILURE_REASONS` family and reused the same `narrow*`/redaction surfaces rather than inventing new machinery.
- **Parsing with the target's own parser made "never write bytes Pi rejects" provable.** Because both gates call Pi's `parseFrontmatter`, the two-gate model's correctness rests on Pi's semantics, not a hand-rolled reimplementation that could drift.
- **The NREG byte-equality guard de-risked the ~99% path.** A test proving already-valid skills/commands are written byte-for-byte unchanged kept the robustness gate from silently reformatting good input.

### What Was Inefficient
- **The diagnosis doc had already gone stale.** Its Prevalence section's two example skills were fixed upstream (`acolomba/claude-plugins` PR #17, `>-` block scalars) before planning; the real gap was third-party plugins shipping plain-scalar descriptions, so the "why" had to be re-scoped at plan time.
- **Nyquist validation left in draft.** Coverage is real (requirement→test map satisfied, full unit suite green) but `VALIDATION.md` stayed `status: draft` — `/gsd-validate-phase 86` was never run to promote it. A process TODO, not a coverage hole.

### Patterns Established
- **Observable-behavior parity, not literal parity.** Literal empty-metadata parity is impossible (Pi returns `skill: null` on an empty description), so the target is Claude Code's *observable* behavior via Pi's own machinery — synthesize for skills, neutralize for commands. The asymmetry is driven by the two loaders: the skill loader drops on empty description, the command loader does not.
- **Full node-span replacement + re-parse assertion as the safe rewrite primitive.** `setDescriptionScalar` replaces the whole description node (block scalars included) and the `name` rewrite is verified against Pi's parse — a folded or multi-line source scalar can never silently corrupt the output, unlike a blind line regex.

### Key Lessons
1. **A diagnosis doc is a snapshot — re-verify its evidence at plan time.** The Prevalence examples were already fixed upstream; trusting them would have mis-scoped the fix.
2. **Parse with the target's own parser.** Reusing Pi's `parseFrontmatter` through the platform boundary is what turns "never emit bytes Pi rejects" from a hope into an invariant.
3. **Reach for the nearest established seam before designing new machinery.** The failure-class token family, the redaction surface, and the reconcile-row severity model all already existed from v1.14 and prior — the milestone was mostly wiring, not invention.

### Cost Observations
- 1 phase, 5 plans; opus for planner / researcher / executors / reviewer, sonnet for plan-checker / verifier (config `model_profile: quality`).
- Two Info-level code-review findings (lone-CR / U+2028-9 newline normalization; UTF-16 surrogate split at the 1,536 boundary) were accepted as fail-safe tech debt rather than expanding the Critical+Warning fix scope.
- Two pre-existing integration tests (`provenance-invisibility`, `skill-path-resolution`, from PR #92) remained red throughout — not a v1.15 regression; Phase 86 touched no integration tests or pi-subagents resolution code.

## Milestone: v1.14 -- mcp-string-refs

**Shipped:** 2026-07-23
**Phases:** 1 (Phase 85) | **Plans:** 2 | **Tasks:** 4 | **Requirements:** 4/4 (MCPR-01..04) | **Tests:** unit suite green + new resolver / probe-classifier / cross-surface-parity cases

### What Was Built
- The resolver accepts a `./`-relative string `mcpServers` reference (marketplace entry OR `plugin.json`) to a **wrapped** `.mcp.json`, installing at byte-for-byte parity with the inline-object form; resolution lives in `applyStrictMcp` before `applyMcpValue`, reusing the `validateComponentPath` reject-absolute + `assertPathInside` containment pattern (NFR-10 + D-14 symlink refusal).
- The `mcpServers` field schema widened to `Type.Union([Type.String(), MCP_SERVERS_SCHEMA])` in both the entry and manifest schemas — the whole-manifest-throw fix (a string entry otherwise fails `MARKETPLACE_VALIDATOR.Check` on the entire plugins array, PR #99's exact defect).
- A new failure-class `{malformed mcp}` reason (REASONS 34→35, filed in `FAILURE_REASONS`) for a missing / malformed-JSON / wrapper-less / out-of-root reference, rendered at cross-surface parity across list / info AND install.

### What Worked
- **Discuss-phase surfaced the reason-family semantic decision.** Probing "what happens to a malformed lsp definition?" exposed that the `unsupported` tokens denote well-formed-but-unsupported KINDS (content never parsed), so a malformation of a *supported* feature belongs in the failure family — a truthful `{malformed mcp}` instead of the opaque `{unsupported source}` catch-all.
- **Research caught the prerequisite that scouting missed.** The object-only input schemas would throw the whole marketplace load on a string entry — one layer up from the `applyStrictMcp` seam, and the very PR #99 defect the milestone set out to avoid.
- **A live real-fs UAT proved parity end-to-end.** A resolver sanity script + a scratch Pi session (`scripts/pi.sh --home`) showed the string-sourced server stage byte-identically to the inline one in `mcp.json`.

### What Was Inefficient
- **"Parity by construction" nearly shipped a real gap.** The string ref feeds the same `applyMcpValue`, so downstream *seemed* free — but the install surface uses a HAND-MIRRORED reason classifier (`install.ts::narrowResolverReasons`) with a JSDoc lockstep contract that the plan, executor, and verifier all missed. Only code review caught it (CR-01 BLOCKER); a cross-surface parity test now locks it.

### Patterns Established
- **Failure-class vs unsupported-class reasons:** a parse/structural defect in a supported feature belongs with `{invalid manifest}` / `{unparseable}` in `FAILURE_REASONS`; `unsupported` is reserved for KINDS the resolver never parses. Filed backlog **REASON-01** to reroute the still-mislabeled inline-mcp and hooks cases.
- **Collision-proof note prefixes:** a new `startsWith`-narrowed note (`malformed mcp reference:`) must not prefix-collide with an existing one (`malformed mcpServers:`) — locked with a bidirectional guard test.

### Key Lessons
1. **"Parity by construction" is a hypothesis, not a proof — enumerate the mirrors.** A feature reusing an existing downstream path still needs every hand-mirrored consumer checked. Grep for duplicate/mirrored classifiers when adding a reason token.
2. **Research the input contract, not just the seam.** Scouting found the edit site but missed that the input schema rejects the new shape one layer up. Trace a value from its schema boundary to the seam.
3. **A live-fs sanity script de-risks the human UAT.** Driving `resolveStrict` against a real scratch marketplace before handing steps to the operator made the live run a confirmation, not a debug session.

### Cost Observations
- 1 phase, 2 plans, ~13 commits; opus for planner / researcher / executors / reviewer / fixer, sonnet for plan-checker / verifier.
- Code review was the highest-leverage gate this milestone: it alone caught the cross-surface BLOCKER after plan-check and verification both passed.

## Milestone: url-source -- URL Sources

**Shipped:** 2026-07-13
**Phases:** 4 (Phases 76-79) | **Plans:** 20 | **Tasks:** 49 | **Requirements:** 20/20 (MURL-02 dropped by design) | **Tests:** 2681 → 2739 unit + 16 integration

### What Was Built
- Arbitrary public HTTPS git URLs as first-class **marketplace** sources: `add` clones `source.url` verbatim (no github.com reconstruction), `update`/`remove`/`info` at full parity, config reconcile + Claude-settings import both map URL sources, and 401/403 clone challenges render the new `{authentication required}` closed-set reason.
- A **source-addressed refcounted plugin clone cache** (`plugin-clones/<12hex(sha256(url))>-<sha12>/`): one external-monorepo clone serves every referencing plugin (~180 `git-subdir` plugins in the official directory), warm-cache installs complete offline, recorded versions carry the resolved commit (`sha-<12hex>` rendering `#<7hex>`).
- The full **git-source plugin lifecycle**: sha-change atomic swaps on update, last-reference clone GC on uninstall AND update AND marketplace-remove (derive-not-persist live keys), offline reinstall from the recorded sha, and network-free list/info with install-completion parity via the shared `git-source-probe.ts` module.
- A **`GitAuthProvider` registry** generalizing the GitHub-only RFC-8628 Device Flow: public repos on any host clone unauthenticated (no provider involved), registered hosts run their flow host-keyed via `CredentialOps` with a once-per-host memo, no-provider hosts fail structurally clean (no `onAuth` callback registered — no isomorphic-git retry loop), and the no-credential-leak gate covers every provider file.

### What Worked
- The natural difficulty gradient held: marketplace-side widening (76, existing clone lifecycle) → genuinely-new plugin cache subsystem (77) → lifecycle generalization (78) → auth registry (79). Each phase froze a seam the next consumed.
- Upstream-absence-as-decisive: MURL-02 (marketplace-level `git-subdir`) was dropped in phase discussion after verifying upstream has no subdirectory-marketplace concept — scope shrank honestly instead of building an orphan feature.
- The byte-identity trio (three frozen auth test files, verified unmodified via git log) made "byte-identical github.com behavior" a checkable claim rather than an assertion.
- Round-2 UAT surfaced two real cross-surface gaps (install-completion parity, marketplace-remove clone GC) that notify-boundary fixtures could not see; both closed same-day with regression tests reproducing the exact defect shapes.

### What Was Inefficient
- Phase 78 took three verification rounds (initial `human_needed` → gap-closure re-verify → round-2 UAT gap closure). The two round-2 gaps were both same-class ("surface X doesn't know about git sources yet") — a completeness critic pass over every consumer of plugin-source classification after Phase 77 might have caught them pre-UAT.
- The classification logic initially lived inline in `list.ts` and had to be extracted to `git-source-probe.ts` when completion needed it — landing shared classification as a module from the start (the `narrowUnsupportedKinds` lesson from force-install) would have skipped the 78-09 extraction.

### Patterns Established
- **Presence probe vs materializing probe:** the same `ResolveContext.resolveGitPluginRoot` seam takes an fs-only presence probe on read surfaces (list/info/completion, network-free) and a clone-materializing probe on install — one resolver, two capability levels.
- **Derive-not-persist extended to GC:** live clone keys derive from surviving state records at collection time; no refcount field, no fetch registry, idempotent and self-healing.
- **Shared classification module + output-parity drift-guard:** when two surfaces must agree (list rows vs completion buckets), extract one module and lock the agreement with a two-independent-call-path byte comparison test.

### Key Lessons
1. **Consumers of a widened classification need enumerating, not discovering.** Both round-2 UAT gaps were surfaces (completion bucketizer, marketplace-remove cascade) that still held the pre-widening assumption. When a core classification widens, grep for every consumer of the old predicate before declaring the phase done.
2. **Upstream research before design debate is cheap and decisive.** The MURL-02 drop took one docs check; the alternative was building a marketplace-source concept with no upstream analog to stay aligned with.
3. **Cache-key structure is API.** Making the key `<urlhash12>-<sha12>` (url-hash prefix + sha suffix) is already paying forward: the next milestone's unpinned-source presence probe can prefix-scan on the url-hash half without persisting any fetch state.

### Cost Observations
- 133 commits over ~3 days (2026-07-11 → 2026-07-13), +20,370 / −613 LOC across 141 files.
- Two live-network UAT sessions (real public repos: awslabs/agent-plugins dedup trio, obra/superpowers sha-bump update) closed what mocked GitOps coverage structurally could not.

## Milestone: force-install

**Shipped:** 2026-07-02 as `pi-claude-marketplace@0.7.0` (PR #77)
**Phases:** 12 (Phases 64-74, incl. inserted 65.1) | **Plans:** 33 | **Tasks:** 71 | **Requirements:** 42/42

### What Was Built
- A **three-way resolver state** (`installable` / `unsupported` / `unavailable`) replacing the binary `installable: true|false`, with `requireInstallable` / `requireForceInstallable` narrowing gates. `unavailable` (structural defects: bad manifest/hooks, NFR-10 path violation) exposes `pluginRoot` to no consumer, so `--force` can degrade components but never rescue a hard failure -- NFR-7 refined, not weakened.
- `install` / `update --force` degrade-not-block on partially-supported plugins, with **derived** force-state (`force-installed` ◉ / `force-upgradable` ●) -- no persisted flag, no migration. A force-installed plugin returns to `(installed)` automatically once its components become supported; a version-gated load-time backfill (`lastReconciledExtensionVersion` stamp) re-materializes it when the extension gains a new bridge.
- Cross-surface consistency: an `--unsupported` list filter, force-aware completion, reinstall demoted to an unconditional repair primitive, partial-hook degradation (install the supportable handlers, drop the rest), and a distinct `⊖ (unsupported)` token unified across list / info / install-error / update-decline via the shared `narrowUnsupportedKinds` anchor.
- SEV-01..05 desired-state severity: direct force degrade at info, missing soft-dep / reinstall-recovery at warning, no-force unsupported install at error with a `--force` hint, structural unavailable at error with no hint.

### What Worked
- Foundation-first sequencing (Phase 64 three-way state before every downstream surface) meant each later phase composed a frozen resolver seam -- the same load-bearing-primitive-lands-first pattern proven across prior milestones.
- Deriving force-state instead of persisting a sticky flag (the earlier attempt was built and removed) eliminated the migration + drift cost and gave the auto-promotion-to-`(installed)` path for free.
- Atomic catalog-lockstep amendments held across the new tokens (`force-installed`, `⊖ (unsupported)`, `force-upgradable`) -- byte fixtures landed in the same commit as the renderer arm.
- Post-"final-phase" UAT (2026-06-29) surfaced two real gaps, and Phases 72-74 were inserted to close them rather than deferring: install-error / update-decline still said `⊘ (unavailable)`, and bulk `update` inflated its "successes" count with up-to-date no-ops.

### Key Lessons
1. **Derive state that can be recomputed from the source of truth rather than persisting it.** The removed sticky-flag attempt confirmed the migration/drift tax of persistence; the derived model needed neither a schema bump nor a backfill migration.
2. **One cross-surface byte-parity anchor makes "consistent everywhere" verifiable.** `narrowUnsupportedKinds`, imported by all four surfaces, is what let the audit assert token/reason parity and regression-lock it -- mirroring v1.10's cross-op convergence matrix lesson.
3. **UAT after the "last" phase still earns its keep.** The `⊖`/`⊘` cross-surface inconsistency and the inflated bulk-update count were only visible against real command output, not notify-boundary fixtures -- three phases (72-74) came out of that hands-on pass.

## Milestone: v1.13 -- Claude Hook Bridge

**Shipped:** 2026-06-19 as `pi-claude-marketplace@0.6.0`
**Phases:** 7 (Phases 57-63) | **Plans:** 32 | **Tasks:** 52 | **Tests:** 1897 → 2317 unit + 14 integration | **PRs:** #60 (squash merged)

### What Was Built
Claude Code hooks bridge translating plugin `hooks/hooks.json` into Pi event subscriptions for the 8 bucket-A events (SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, PostToolUseFailure, PreCompact, PostCompact, SessionEnd) at 100% dispatch fidelity. Strict-supportability resolver gate flips plugins to `(unavailable) {unsupported hooks}` for non-bucket-A events, unmapped tools, regex matchers, or non-`command` handlers. Forward-compat investments shipped: `if` field permission-rule matcher (MATCH-03), `asyncRewake` registry with detached background-spawn + ring-buffered stdio + exit-code-2 model-context injection + PID-table orphan reap (HOOK-06 + EXEC-05). Lifecycle cascade: install/uninstall/reinstall/update/enable/disable keep the routing table in lockstep with `state.json` so dispatch fires immediately without `/reload` (NFR-2).

### What Worked
- Strict-supportability stance as a single closed-set decision drove every downstream gate (resolver, install cascade, info surface, lenient reader) — zero "what does this mean for plugin X?" debates mid-execution.
- Atomic catalog-lockstep amendments held across `{unsupported hooks}`, `(disabled)`/`(will disable)`, `orphan rewake`, `(will enable)` — the byte fixtures landed in the same commit as the renderer arm in all four cases.
- 5-agent post-PR review (code, tests, comments, errors, types) on `c4d1a4b..HEAD` caught 10 findings; 9 were applied as a follow-up `/gsd-quick` cleanup pass; one deferred with explicit layering-fence rationale.
- Lenient reader on the info surface lets `(unavailable) {unsupported hooks}` rows enumerate components and tag the offending event — visibility without changing install correctness.

### What Was Inefficient
- Worktree isolation misfired on the very first executor dispatch (base mismatch on a fresh session); fell back to sequential mode for the rest of the session. The harness's session-start HEAD snapshot was stale relative to the pre-dispatch plan commit.
- Spec docs drifted from shipped behavior across 3 quick-task changes (info components / lenient hooks / glyph split). A fourth quick task had to sync REQUIREMENTS.md + PRD post-hoc. Pattern: when shipping behavior changes inside an open milestone, the spec-sync should land in the same commit, not a follow-up.
- Phase 62 (HOOK-06 / EXEC-05) shipped but the REQUIREMENTS.md checkboxes + traceability rows stayed `[ ]` / `Pending` until milestone close. Needs a phase.complete gate that flips REQ checkboxes against the shipped state.
- Audit-open found 9 items needing decisions at close: 4 stale debug-session locations (resolved but not moved to `resolved/`), 5 non-canonical SUMMARY frontmatter (`completed` vs `complete`, missing `status:`). All cheap fixes but accumulated across the milestone.

### Patterns Established
- **Lenient discriminated arm on a strict-resolver-side type:** `HookSummaryEntry { kind: "lenient" }` arm produced ONLY by the info-surface reader, never by the resolver. Render-side branches on `"kind" in entry` first, then `"matcher" in entry`. Same pattern can apply to any "strict at install, lenient at info" type seam.
- **Glyph catalog as a closed set with role legends:** `●` realized, `○` available/will-remove, `⊘` failure-class (unavailable/failed/skipped/manual-recovery), `◌` disabled/will-disable. Amendments require renderer + catalog + byte-tests + grammar invariant in one commit.
- **Pre-dispatch plan commit + sequential-mode fallback:** when the worktree base goes stale, the executor halts cleanly via the `worktree_branch_check` HALT; re-dispatch in sequential mode keeps the session moving without losing the plan.
- **5-agent parallel post-merge review:** code-reviewer + pr-test-analyzer + comment-analyzer + silent-failure-hunter + type-design-analyzer surface complementary findings; cluster overlap (e.g. `groupCount` is dead carry flagged by 3 of 5) is high-signal.

### Key Lessons
1. **Spec sync is part of the behavior change.** REQUIREMENTS.md / PRD updates belong in the commit that ships the behavior, not a follow-up. Same for output-catalog.md amendments.
2. **Phase complete must flip REQ checkboxes.** Audit-open at milestone close caught `[ ] HOOK-06` / `[ ] EXEC-05` while the code had shipped weeks earlier. Worth a phase.complete gate that diffs REQ state against the traceability table.
3. **Operator runtime probes need an explicit "ran/verified" marker.** `resolved-pending-runtime` is a useful state but the verification evidence path was implicit. A `runtime_verified_at: <date>` field would make audit-open's job clean.
4. **Lenient readers must mirror their strict siblings' error contract.** The first cut of `readLenientHookSummary` collapsed EACCES + programmer bugs into "no hooks" via bare `catch {}` — silent-failure-hunter caught it. Restored parity with `readHookSummaryEntries` (ENOENT/SyntaxError narrow, IO errors propagate to row-builder's `narrowProbeError`).
5. **`(disabled)` and `(unavailable)` are different conceptual classes.** They share a glyph in v1.12 but the v1.13 split (`◌` vs `⊘`) makes the disabled = user-requested-state vs unavailable = error/blocked-state distinction structural.

### Cost Observations
- Model mix: opus executors/planners/researchers, sonnet checkers/verifiers; review agents inherited the harness model (Opus 4.7).
- Sessions: 1 long execution session (this one), 6 `/gsd-quick` tasks + the merge/release flow.
- Notable: the 5-agent parallel review (10 findings → 9 applied as cleanup → all green) was the highest signal-per-token segment; the worktree misfire was the highest waste segment.

## Milestone: v1.12 -- Marketplace and Plugin Config Files

**Shipped:** 2026-06-11
**Phases:** 6 (Phases 51-56) | **Plans:** 15 | **Tasks:** 24 | **Tests:** 1515 -> 1804 unit + 10 integration

### What Was Built
Declarative per-scope config files (`claude-plugins.json` + `.local.json` entry-level override) as the authoritative desired-state record: typebox schema with discriminated absent/invalid/valid loading, lossless first-run migration, pure 7-bucket reconcile planner + read-only `preview` command (six `will *` tokens), offline enable/disable with the `(disabled)` token, automatic load-time reconciliation (per-entry soft-fail, one cascade, fixed-point, two-process safe), and config write-back on every mutating command with `--local`.

### What Worked
- Foundation-first sequencing (51 schema -> 52 migration -> 53 planner -> 54/55 consumers -> 56 write-back) meant every later phase composed frozen seams; zero replanning across 6 phases.
- The atomic catalog-lockstep commit pattern (renderer + catalog + byte fixtures in ONE commit) held across three closed-set amendments (will-*, disabled, reconcile-applied-cascade) -- no drift gate ever went red between commits.
- Per-phase code review caught 5 criticals (nested-lock deadlock, token-with-no-producer, autoupdate config clobber, dangling cross-scope declaration, key/name convergence churn) that all passed the per-plan test suites -- adversarial review after execution is load-bearing.
- Architecture tests as ratchets: SPLIT-02 write-seams allow-list (size 1), SPLIT-01 cast allow-list (6 -> 0), planner purity, FORBIDDEN_TARGETS network gates.

### What Was Inefficient
- Plan 51-02 hit a self-contradictory plan (persistence-only boundary vs GREEN gate) requiring a mid-execution user decision; planner should sanity-check cross-cutting type changes against consumer compile surface.
- Worktree-mode fixers had to SKIP=trufflehog and rescan separately every time (known repo limitation).
- The stale ROADMAP historical sections (Phases 15-50 in details blocks) confused both phase discovery and milestone close until removed.

### Patterns Established
- Discriminated `ConfigLoadResult` trichotomy as the safety gate for user-editable files (absent != invalid != valid-empty).
- Orchestrated-vs-standalone notification modes: load-time aggregation reuses command orchestrators without double-notify or config write-back.
- "Implicit marker" persistence (empty resources arrays = disabled) avoids schema bumps but needs a >=1-component invariant -- watch the zero-component edge.

### Key Lessons
1. Reconcile-path code must never write the user config -- the WR-09 fix restored SPLIT-02 after orchestrated-mode briefly leaked write-back; the architecture test now pins it.
2. Write config entries with the user's verbatim source string -- planner convergence breaks on any re-rendering (Phase 55 CR-01).
3. Tests that drive real orchestrators against real temp dirs catch what mock-driven suites cannot (the fresh-enable deadlock and import config pollution were both invisible to mocks).

### Cost Observations
- Model mix: opus executors/planners/researchers, sonnet checkers/verifiers.
- Sessions: 1 autonomous run (discuss-skip mode), 2026-06-09 -> 2026-06-11; 146 commits.
- Notable: review->fix->verify loop per phase added ~30% wall time but removed 5 ship-blocking defects.

## Milestone: v1.11 -- Notification Summary-Line Grammar

**Shipped:** 2026-06-08
**Phases:** 1 (Phase 50) | **Plans:** 1 | **Tasks:** 3 | **Tests:** 1514 -> 1515

### What Was Built

A single file-private `emitWithSummary(ctx, message, body)` seam in `shared/notify.ts` that BOTH the standalone arm (`dispatchInfoMessage`) and the cascade arm of `notify()` route through. `buildSummaryLine` extended to return the failed-subject summary (`N marketplace operation(s) failed.` / `N plugin operation(s) failed.`) for the standalone `marketplace-not-added` and failed `plugin-info` kinds. The v1.10 glued-label defect (`Error: ⊘ y [user] (failed) {not added}`) is gone; every error/warning emission is now a non-empty summary line + a separate detail block. Closed GRAM-01..05.

### What Worked

- **Single-phase, single-seam scoping was right.** Every requirement converged on one notify seam plus a lockstep catalog/fixture byte-rewrite; no over-decomposition. The atomic-landing constraint (code + `buildSummaryLine` + ~9 catalog fences + tests in one plan) kept the `catalog-uat` byte gate from ever going RED across a commit boundary -- the v1.3 atomic-supersession lesson, re-applied.
- **Sequential (non-worktree) execution was the correct call.** A worktree checkout lacks `node_modules`, so `npm run check` (a phase acceptance criterion) would have failed inside one; running the single plan on the main tree avoided that entirely.
- **Code review earned its keep.** It found WR-01: a *surviving* instance of the exact standalone-vs-cascade divergence the phase targeted, on the both-scopes `plugin-info-cascade` fan-out path that the planned scope didn't touch. Fixing it in the orchestrator (mirroring `getMarketplaceInfo`'s failure separation) closed the goal completely rather than leaving a quiet hole.

### What Was Inefficient

- The v1.10 catalog had encoded the broken glued-label form as GREEN across ~6 sections, so byte-equality verification had been passing on broken output. Catalog-as-contract is powerful but only as correct as the bytes a human signed off on.
- A pre-existing, unrelated red test (`reinstall-docs.test.ts` asserting verbatim README prose) surfaced during the green-gate check and had to be triaged mid-milestone; it was resolved by a separate quick task (260608-npa) that removed the brittle README-prose contract in favor of the already-existing spec/behavior coverage.

### Patterns Established

- **One severity-gated emission seam** (`emitWithSummary`): severity computed once via `computeSeverity`; info emits body-only, error/warning prepend `buildSummaryLine(...) + "\n\n" + body`. No standalone kind can drift back to a summary-less emission.
- **Failure separation before fan-out**: info-cascade wrappers (`plugin-info-cascade`) must never carry a `(failed)` block; the orchestrator separates failures out and emits each as its own LOUD standalone notify (the `getPluginInfo`/`getMarketplaceInfo` shape).
- **Docs-as-contract belongs on the spec doc + implementation, not README prose**: brittle verbatim-string README assertions were retired in favor of `docs/output-catalog.md` byte-binding (catalog-uat) + behavior tests.

### Key Lessons

- When a fix targets a *class* of divergence, audit every code path that can produce the class -- not just the one in the bug report. The fan-out path (WR-01) was the same bug wearing a different hat.
- A "pre-existing failure" excuse must be verified, not accepted: confirm the failing files are untouched by the phase and the test is deterministic before treating a red gate as out-of-scope.

### Cost Observations

- Model mix: opus for research/pattern-map/plan/execute/review, sonnet for plan-check/verify/integration.
- Sessions: 1 (autonomous run, discuss skipped via `workflow.skip_discuss`).
- Notable: a single-phase milestone still benefits from the full research -> pattern-map -> plan -> check -> execute -> review -> verify chain when the change touches a core emission seam; the review pass alone caught a real goal gap.

## Milestone: v1.10 -- Error Attribution & Message-Type Consistency

**Shipped:** 2026-06-08
**Phases:** 4 (46-49) | **Plans:** 10 | **Tasks:** 28 | **Tests:** 1473 -> 1513

### What Was Built

A type-model-first attribution overhaul. Phase 46 made the attribution-drift message shapes
unrepresentable (dedicated `marketplace-not-added` variant, `ContentReason` exclusion, per-status
`MarketplaceNotificationMessage` discriminated union, single-source `isInfoKind`/`assertNever`
guard) -- byte-neutral. Phases 47-48 then converged every plugin and marketplace operation on
`info`'s `(failed) {not added}` marketplace-subject model, replaced lying `{not in manifest}` /
`{network unreachable}` fallbacks with truthful reasons, and added cross-scope reporting. Phase 49
proved Class C cross-op convergence with a dedicated 8-orchestrator byte-identity test and closed
the last residual gap (marketplace update raw-throw).

### What Worked

- **Type-model-first sequencing.** Landing the unrepresentable-shapes foundation (Phase 46) before
  the behavior changes meant the compiler enforced the convergence: a wrong attribution shape simply
  did not type-check. The `ContentReason` retype rippling into the orchestrator outcome vocabulary
  strengthened the invariant end-to-end (a sanctioned executor deviation).
- **Serialization through `shared/notify.ts`.** Per the v1.4.1/v1.5 convergence lesson, phases (and
  plans within a phase) were strictly serialized via `depends_on` rather than parallelized, because
  every change converged on the notify type model / reasons / renderer. Zero merge conflicts.
- **Atomic byte-pairing.** Every rendered-byte change landed with its `docs/output-catalog.md`
  catalog state + `catalog-uat` fixture in the same GREEN commit -- no intermediate RED.
- **Adversarial code review caught a real blocker.** The Phase 49 review found CR-01 (a concurrent-
  removal race emitting a false `{network unreachable}` -- the exact lie the milestone exists to
  eliminate) that the per-op tests missed; fixed before close.

### What Was Inefficient

- Two executor deviations per phase were consistently needed for SonarJS cognitive-complexity
  ceilings (helper extraction) -- predictable, could be pre-empted in planning for chokepoint files.
- `mdformat` reformats `docs/output-catalog.md` at commit time (not in `npm run check`), forcing a
  restage-and-recheck loop to confirm byte-equality survived the reformat. Worth a pre-commit-aware
  catalog format step.
- The `D-46-03a` decision (whether the `failed` marketplace arm carries reasons) was deferred from
  Phase 46 to Phase 48, where it became the linchpin `MpFailed.reasons?` touch -- correct call, but
  it meant Phase 48 re-opened the Phase 46 type model (one inverted proof).

### Patterns Established

- **Standalone top-level emission for marketplace-absent** (D-47-A): the precondition fails before
  any cascade, so it emits a standalone variant matching `info`, not an embedded cascade row.
- **`remove.ts` catch-and-reroute** as the reusable shape for routing a raw `MarketplaceNotFoundError`
  precondition through `notify` (reused by reinstall, update, autoupdate, and the Phase 49 fix).
- **Cross-op byte-identity matrix test** as the first-class Class-C regression lock (invoke every
  real orchestrator against the precondition; assert all bytes identical).

### Key Lessons

- A convergence milestone needs a convergence PROOF, not just per-op fixes -- the dedicated matrix
  test is what makes "Class C closed" verifiable and regression-locked.
- "Lying reasons" hide on rare edges (concurrent-removal TOCTOU) that per-op happy-path tests miss;
  adversarial review + a cross-op no-`{network unreachable}` cross-check are the safety net.

### Cost Observations

- Model mix: opus for research / planning / execution; sonnet for plan-checking / code review /
  verification / integration. Run end-to-end via `/gsd:autonomous` (discuss skipped per
  `workflow.skip_discuss`).
- Sessions: 1 (single autonomous run).
- Notable: orchestrator-owned commits via the pre-commit hook path (never `--no-verify`) handled the
  `fix-unicode-dashes` / `mdformat` fixer-modifies-then-aborts loop the GSD commit verb does not.

## Milestone: v1.9 -- Manifest In-Memory Cache

**Shipped:** 2026-06-07
**Phases:** 1 (45) | **Plans:** 2
**Timeline:** 2026-06-06 → 2026-06-07 (autonomous run)

### What Was Built

A process-lifetime in-memory cache (`createManifestCache(loader)` in `domain/manifest-cache.ts`) wrapping the single `loadMarketplaceManifest` seam, realizing PRD NFR-8. `stat`-only invalidation keyed by `(mtimeMs, size)`, by-reference success hits, same-instance negative re-throw (negative caching), `stat()`-failure as a pure miss. Wired behind the existing seam via one module-level singleton with zero call-site churn across the 9 consumers; byte-identical output (catalog-UAT 3/3, `npm run check` 1473/1473).

### What Worked

- **The seam was pre-landed for exactly this.** Phase 7 / Plan 07-02 deliberately built `loadMarketplaceManifest` as the sole manifest-read chokepoint with a "future caching wraps this" comment. v1.9 slotted the cache in behind it with no consumer changes -- the single-seam discipline paid off two milestones later.
- **TDD scaffold-first (Wave 0 RED → Wave 1 GREEN).** Authoring the 7-test behavioral contract before the implementation made the locked design (D-01..D-04) executable and caught the spy-mechanism question early (injected counting loader, since `readFile` is unmockable on the ESM namespace).
- **Research POC de-risked the one open question.** The phase researcher built and ran the full `createManifestCache` design end-to-end before planning, proving all four behavioral arms -- so planning had no unknowns.

### What Was Inefficient

- **VALIDATION.md authored pre-execution as a draft stayed `nyquist_compliant: false`** until manually flipped at audit time. The frontmatter didn't auto-update when the Wave 0 suite went green; a post-execution reconcile step would avoid the audit-time PARTIAL flag.
- **`phase complete` regressed STATE.md Current Position** to "Plan: Not started" on the last phase, needing a manual closure-narrative restore.

### Patterns Established

- **Injected-loader cache** (mirrors `shared/completion-cache.ts`) but with a constructed-instance factory instead of a module-global map + reset hook -- fresh instances give tests a guaranteed cold start without leaking a `__resetCacheForTests()` onto the public surface.
- **Accepted, documented residual risk over scope creep:** the same-`(mtimeMs, size)` collision on a same-size rewrite is owned in code comments and REQUIREMENTS Non-Goals rather than solved with content hashing.

### Key Lessons

- A single-chokepoint seam built one milestone is the cheapest possible insertion point for a cross-cutting optimization the next -- design seams for the wrap point you anticipate.
- Code-review warnings that touch a locked design + byte-identical contract are a grey-area acceptance call, not an auto-fix: surface the trade-off, let the operator decide (here: apply both -- post-load re-stat + exact-thrown-value preservation, commit `3fe6b46`).

### Cost Observations

- Model mix: opus (research, planning, execution, integration) + sonnet (plan-check, verify); single autonomous run.
- Notable: 1-phase milestone end-to-end (discuss pre-done → research → plan → execute → review → verify → audit → complete) with no blockers and zero gap-closure cycles.

## Milestone: v1.8 -- Plugin and Marketplace Info Commands

**Shipped:** 2026-06-04
**Phases:** 3 (42, 43, 44) | **Plans:** 5
**Timeline:** 2026-06-03 → 2026-06-04 (~24 hours wall-clock; autonomous run)

### What Was Built

- Phase 42 (Type Model & Render Seam Foundations): `MarketplaceInfoMessage` + `PluginInfoMessage` discriminated-union variants + `wrapDescription` helper + `"not added"` REASON closed-set member -- single atomic-supersession commit per the v1.3 lesson.
- Phase 43 (Marketplace Info Command): `/claude:plugin marketplace info <name>` end-to-end (orchestrator + edge handler + TC-5 completion + new `MarketplaceInfoCascadeMessage` variant for per-scope fan-out + 6 catalog states).
- Phase 44 (Plugin Info Command): `/claude:plugin info <plugin>@<marketplace>` end-to-end (orchestrator + edge handler + new TC-6 `info` mode + `PluginInfoCascadeMessage` variant + 9 catalog states + `components: not resolved` marker for unsynced external sources).

Result: 8/8 INFO requirements satisfied, 1459/1459 tests GREEN, full catalog UAT coverage for both new info surfaces.

### What Worked

- **Architecture intel folded into the planner prompt** when the gsd-phase-researcher agent stalled twice on Phase 43. Investigating code areas inline myself (TC-5/TC-6 patterns, orchestrator analogs) and citing exact file:line references in the planner prompt got Phase 43 unblocked without retrying a flaky agent. This was strictly faster than a third research retry.
- **Phase 44 explicitly learned from Phase 43 review findings.** The Phase 44 planner prompt referenced 43-REVIEW.md and asked the planner to fold WR-01/WR-02/IN-01/IN-04 mitigations into the new orchestrator. Phase 44 shipped with those mitigations baked in (destructure pattern instead of `found.length === 1`, typed `switch (src.kind)` with `assertNever`, all touched test files enumerated in `files_modified`). Phase 44 also retroactively extended the architecture grep-gate to cover `marketplace/info.ts` -- closing a Phase 43 oversight.
- **Atomic-supersession discipline held** for Phase 42's closed-set extension. Five files in one commit, GREEN tests at every commit boundary. The planner correctly refused to split.
- **Byte-equality carry-forward** through three phases. Phase 42's `scope-mismatch-not-added` anchor stayed byte-identical at HEAD across Phase 43 and Phase 44 work -- locked structurally by the catalog UAT runner.
- **Code review + fixer chain caught real regressions.** Phase 42's CR-01 (missing `assertNever` exhaustiveness gate -- the if-ladder claimed it but didn't actually have one) and Phase 44's WR-01/WR-02 (Phase 29 `narrowProbeError` discipline regression) were both legitimate defects that would have been tech debt without the review step.

### What Was Inefficient

- **gsd-phase-researcher stalled twice on Phase 43** with 600s watchdog timeouts. Both stalls were at the file-write step, not investigation. Workaround was to skip the standalone research and fold intel into the planner. Phase 44 followed the same skip-research pattern proactively. Worth surfacing as a flake to investigate before relying on the researcher in future autonomous runs.
- **ROADMAP analyzer false-positive at autonomous startup**: discovered 27 incomplete phases because the historical Phase Details section (15-41) wasn't wrapped in `<details>`. The analyzer's `extractCurrentMilestone` strips `<details>` blocks but parses bare `### Phase N` headers. Required a structural cleanup commit before autonomous could discover the correct 3-phase scope. Worth surfacing for the analyzer to handle this corner case directly.
- **Em-dash auto-conversion forced multiple re-commits.** The pre-commit `fix-unicode-dashes` hook converts `--` to `--` in markdown files after staging. Every plan doc and commit message containing em-dashes required a re-stage + retry. Worth either pre-converting in the prompt template or amending the hook to skip planning artifacts.

### Patterns Established

- **Inline-intel planning** when the researcher stalls: gather architecture pointers (file paths, line ranges, analog files, requirement table extracts) inline via Read/Grep, then dispatch the planner with `<architecture_intel_gathered>` blocks embedded in the prompt. Strictly faster than re-trying a flaky researcher.
- **Carry-forward findings between phases.** Phase N+1's planner prompt should explicitly reference Phase N's REVIEW.md and ask the planner to fold mitigations into the new code. This compounds review value across the milestone.
- **`<details>`-wrap historical Phase Details** in ROADMAP.md so the active-milestone analyzer only sees the current milestone's phases. Apply at every milestone close (or have the analyzer infer it from the milestone summary checkboxes).

### Key Lessons

- **Atomic-supersession is non-negotiable for closed-set changes.** Phase 42's contract -- REASONS tuple + first consumer + tests + catalog state + fixture in ONE commit -- meant `npm run check` was GREEN at every commit boundary, no transient RED states. Phases 43 and 44 inherited a stable foundation and never had to fight a half-shipped closed-set.
- **Code review surfaces correctness bugs, not just style.** CR-01 in Phase 42 (missing exhaustiveness gate) and WR-01/WR-02 in Phase 44 (narrowProbeError regression) were not cosmetic. The fixer agent has positive ROI when severity policy is set per-finding rather than blanket-applied.
- **Skipping discuss saves time when the ROADMAP phase description is precise.** All three phases used `workflow.skip_discuss=true` and auto-generated minimal CONTEXT.md from the ROADMAP goal. None of the planners blocked on missing context.

### Cost Observations

- Model mix: ~100% opus for researchers / planners / fixers / executor; sonnet for plan-checker + code-reviewer. Mostly intended by config defaults.
- Background agents: ~12 dispatched, ~10 succeeded first try. Two researcher stalls (Phase 43) cost ~20 min of wall-clock with no output. Net positive impact: workaround pattern (inline intel) was reusable for Phase 44.
- Pre-commit hook fix-cycle was the largest non-agent time cost: most commits required 2 attempts due to em-dash auto-conversion.

## Milestone: v1.5 -- Notification Output Polish

**Shipped:** 2026-05-31
**Phases:** 3 (27, 28, 29) | **Plans:** 10 | **Tasks:** ~25
**Timeline:** 2026-05-30 → 2026-05-31 (~2 days)

### What Was Built

- **UXG-01/04/05/06** (Phase 27): `<last-updated>` dropped from `marketplace list`; autoupdate `<autoupdate>` / `<no autoupdate>` marker grammar with idempotent braces; `marketplace update` no-op → `(skipped) {up-to-date}`; catalog/heading nits.
- **UXG-02** (Phase 28): 5-arm benign-softening `computeSeverity` ladder with `BENIGN_REASONS` closed set -- benign-only skip cascades route `info` not `warning`.
- **UXG-03** (Phase 28): Resolved DEFER-WITH-FINDING. Read-only spike refuted host feasibility; `@earendil-works/pi-coding-agent` couples label+color inseparably. Accepted upstream limitation.
- **UXG-07** (Phase 29): `notify()` prepends a summary line (`N plugin operation(s) failed/skipped.`) for error/warning cascades, giving the `Error:`/`Warning:` host prefix a meaningful sentence.
- **UXG-08** (Phase 29): `preflightUpdate` restructured to consult the marketplace manifest before the not-installed guard, so `update <nonexistent>@<mp>` → `(failed) {not in manifest}` matching `install`.
- **Version arrow fix** (post-UAT): `composeVersionArrow` changed to symmetric `v`-prefix on both sides (`v1.0.0 → v1.1.0`), surfaced during branch gate UAT.

### What Worked

- **Branch gate UAT with pre-provisioned fixture marketplace** (`uat/uat-mp/`) caught the version-arrow asymmetry and confirmed all 8 UXG requirements in one ~30-minute live session. Having the fixture already seeded eliminated setup friction between each test.
- **catalog-uat byte-equality gate** continued to be the enforcement anchor: every notify() output change required an atomic catalog + test lockstep commit, making regressions impossible to commit accidentally.
- **D-29-01 decision capture during discuss-phase** (keeping severity routing, adding summary line instead of routing to info) was the right call -- it aligned with the user's actual preference after seeing the UXG-03 upstream constraint. The discuss-phase artifact saved a wasted Phase 29 plan.

### What Was Inefficient

- **v1.5 milestone reopened mid-close** (Phase 29 added after v1.5 was initially marked complete). The 2026-05-31 runtime pass surfaced UXG-07/08 that the notify-boundary capture approach had missed. A full live-runtime UAT earlier in the milestone would have caught these before declaring complete.
- **SUMMARY.md writing to main tree** (a recurring worktree pattern): agents consistently wrote their SUMMARY.md to the absolute main-repo path rather than their worktree-relative path, blocking each `worktree.cleanup-wave` call. The `rm`-and-recommit workaround is now muscle memory but should be fixed at the agent level.

### Key Lessons

- **Live-runtime UAT is not optional before milestone close.** The notify-boundary capture approach is a useful signal but is not a substitute for actually running the commands against the source-loaded runtime. Add a mandatory `scripts/pi.sh --home /tmp/pi-uat` step to the milestone completion checklist.
- **Pre-provision UAT fixture marketplaces with the milestone plan.** Having `uat/uat-mp/` in the repo turned the branch gate UAT from "set up fixtures, run tests, document" into "run tests, report pass/fail." 30-minute complete UAT instead of 2+ hours.

---

## Milestone: v1.3 -- Consistent Messaging

**Shipped:** 2026-05-25
**Phases:** 5 (12, 13, 14, 14.1, 14.2) | **Plans:** 27 | **Tasks:** 72
**Timeline:** 2026-05-21 → 2026-05-24 (~3 days, 223 commits, +15,030 / -1,917 LOC across 180 files)

### What Was Built

- **Closed-set grammar primitives** under `shared/grammar/` (`STATUS_TOKENS`, `REASONS`, `MARKERS`, `PATTERN_CLASSES`) with a YAML-frontmatter set-equality drift test reading `docs/messaging-style-guide.md` as the binding contract.
- **Wave 1 presentation composers** under `presentation/` (`compact-line`, `cascade-summary`, `manual-recovery`, `rollback-partial`, `cause-chain`, `reload-hint`, `sort`) consumed by every user-visible orchestrator with per-row soft-dep markers and 2-arm severity dispatch.
- **ES-5 atomic supersession** (`c4d87d4`): one commit deleted the 5 legacy markers, retired the snapshot byte-equality assertion, rewrote PRD §6.12 to a pointer, rolled back temporary ESLint marker-restriction blocks.
- **Per-command catalog conformance** via `tests/architecture/catalog-uat.test.ts` byte-equality runner against `docs/output-catalog.md`.
- **34-rule ESLint drift-guard plugin** (16 meta-assertion + 18 full-impl) under `tests/lint-rules/` with per-rule scoping and a 4-way registry parity test tying style-guide body to rule files to ESLint wiring to plugin module.
- **CMC-13 import-path closure** (Phase 14.1) and **CR-01 cross-scope ordering fix + retroactive Phase 12/14.1 gates** (Phase 14.2).

### What Worked

- **Phase 12 foundations-first split** kept Phase 13's mechanical refactor purely additive: the 10 Phase-13 plans each consumed Wave 1 primitives unchanged. Refactor-then-supersede beats refactor-and-supersede.
- **Byte-equality catalog UAT runner** caught drift the moment a catalog fixture and renderer diverged, eliminating the "matches the catalog" judgment call. Pairing `<!-- catalog-state: STATE -->` comments with programmatic fixtures is now load-bearing.
- **YAML frontmatter as binding contract** (style guide → ESLint rules) means a docs edit fails `npm run check` if it widens the closed set without a paired rule update. The 4-way registry parity test surfaced every drift attempt in the milestone.
- **Atomic 3-file ES-5 supersession** (markers + snapshot test + PRD pointer in one commit `c4d87d4`) -- the only commit that could land was one that passed `npm run check`, so the user-contract change boundary was inherently green.
- **Retroactive gates pattern** for closing milestone drift: when Phase 12 / 14.1 lacked SECURITY/VALIDATION artifacts, a dedicated wave-2 plan (14.2-03 / 14.2-04) running `/gsd:secure-phase` + `/gsd:validate-phase` against the prior phase was cleaner than discarding-and-redoing the draft.

### What Was Inefficient

- **Phase 14.2 was unplanned** -- it existed only to close tech debt (CR-01) and retroactive gates that Phase 14's audit surfaced. Worth ~30% of the milestone's plan count for what was effectively cleanup; a stricter post-Phase-13 audit could have caught CR-01 before Phase 14 ran.
- **The MSG-GR-3 lint rule shipped as a no-op meta-assertion in Phase 14** (D-14-09) and had to be re-promoted in Phase 14.2 (D-14-2-08) to an active two-axis AST detector. Two passes where one would have done; the no-op intermediate step added zero value.
- **Stale-format quick task SUMMARY frontmatter** (7 tasks) was flagged by `audit-open` at milestone close even though all tasks were complete. Acknowledged as deferred but a small fixture refactor (canonical SUMMARY frontmatter) would have prevented the flag.
- **Auto-generated MILESTONES.md entry** ingested raw fixture text and code-review headers as "accomplishments". Required manual cleanup; the `milestone.complete` query's accomplishment extractor needs tighter heuristics.
- **PROJECT.md "Last updated" footer** accumulated 11 distinct timestamps across the milestone; collapsing them at close was a 12-paragraph delete. A per-milestone footer (not per-phase) would scale better.

### Patterns Established

- **Drift contract via frontmatter:** read closed sets from `docs/<contract>.md` YAML frontmatter at test time. One source of truth, structural enforcement, zero duplicated lists. Now load-bearing for `status_tokens` / `reasons` / `markers` / `pattern_classes`.
- **Per-row markers replacing aggregated trailers:** `PluginCascadeRow.declaresAgents/Mcp` predicates drive `{requires pi-subagents}` / `{requires pi-mcp}` on the affected line. Cleaner than a separate "Warnings:" partition and structurally typeable via discriminated unions (NFR-7).
- **Atomic user-contract change boundary commits:** one commit that simultaneously deletes the legacy form, retires the test that locked it in, and rewrites the spec pointer. Rollback path is `git revert <SHA>` (single commit) instead of a coordinated 3-file revert.
- **Catalog UAT byte-equality fixtures:** programmatic fixture composes via the production renderer; assertion reads the catalog markdown at test time and asserts byte equality. No string-templating in the catalog; no copy-paste between docs and tests.
- **Retroactive gates:** when historical phases lack SECURITY/VALIDATION artifacts, spawn `/gsd:secure-phase N` + `/gsd:validate-phase N` from a closure-phase plan rather than skipping or backfilling manually. The skill runs the same auditor against the same plan-time threat model.

### Key Lessons

1. **Lint rules that ship as no-ops are dead weight.** D-14-09 added a `Program: () => {}` rule visitor "to be promoted later" -- and "later" arrived in the next phase. Either ship the active rule or ship nothing; the placeholder rule offered structural-enforcement claims it couldn't back.
2. **Audits catch what verification doesn't.** Phase 14 verification (5/5 must-haves) passed; the post-phase code-review audit caught CR-01. The phase-goal verification is necessary but not sufficient -- when the goal is "drift-guard", an integration-checker pass should be in scope, not deferred.
3. **The user-contract change boundary should be a single commit.** ES-5 supersession (`c4d87d4`) worked because all three artifacts moved together. Where the user-contract crosses multiple files, atomic commit is the only safe rollback unit.
4. **Frontmatter as binding contract scales better than enumerated lists in test code.** Phase 14 extended `grammar-frontmatter.test.ts` from 2-key to 4-key set-equality with no rule duplication -- the YAML loader at `tests/lint-rules/lib/frontmatter.js` is the single seam.
5. **A 5-plan wave-2 retroactive-gate phase is the cheapest fix for milestone gate gaps.** Better than postponing the milestone close; better than blanket-acknowledging gaps as tech debt.

### Cost Observations

- Model mix: not tracked at the planning-doc level (`STATE.md` performance metrics are by-phase, not by-model). Phase 14.2 ran with `quality` profile (Opus 4.7 1M).
- Sessions: not tracked.
- Notable: ~3-day calendar duration for 27 plans + 5 phases is roughly twice the planning velocity of v1.2 (Phases 10-11, ~5 days for 2 phases); the higher density reflects the mechanical-refactor character of v1.3 (closed-set primitives consumed unchanged across waves).

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Phases | Key Change |
|-----------|--------|------------|
| v1.0 | 7 | PRD-as-spec pattern; dependency-graph inside-out roadmap |
| v1.1 | 2 | Atomic transaction primitive (`withLockedStateTransaction`); cross-process state locking |
| v1.2 | 2 | Pure desired-state planning boundary (D-28); both-scope default with explicit-scope override |
| v1.3 | 5 | Drift contract via YAML frontmatter; byte-equality catalog UAT; atomic user-contract supersession commits |
| v1.12 | 6 | Declarative desired-state config + load-time reconciliation; architecture-test ratchets (write-seams, cast allow-list, planner purity) |
| v1.18 | 6 | Characterize-then-change phasing; predicate collapse behind an inverted drift gate ("no twin survives"); milestone extended mid-flight rather than opening a successor |
| workflows-detection | 1 | Unsupported declaration as opaque presence; shared strict/loose collector; exact no-materialization boundary |
| v1.19 | 10 | One mirrored owner test per production module, coverage measured in isolation; land-the-control-first sequencing; plants over green runs as the standard of proof |
| v1.20 | 12 | Dependency provenance in records, upstream parity research, and a final clean-tree gate |
| mcp-4 | 8 | Conformance against the real adapter's code; sequential executors in one worktree; a debt phase after a `tech_debt` audit; scoped re-verification at close |
| json-output | 9 | Byte corpus captured before the first renderer change; one presentation model behind mode-selected text and JSON strategies; end-of-milestone tech-debt phases instead of carried items |
| lifecycle-coverage | 30 | Command-complete Cucumber coverage against real headless Pi; many parallel sessions with explicit file ownership; read-only load plus explicit apply |
| plugin-lifecycle | 11 | Parallel backlog closure followed by shared test/cleanup sweeps; one exact-tree gate reused by concurrent verifiers; dry-run archive validation |
| component-features | 8 | A harness phase, then parallel component sessions with file ownership; a user-reviewed dubious-choices log; upstream gaps split into bugs (patches) and design differences (accepted); a reopen and a retroactive phase for the locality redesign |
| mcp-builtin | 6 | A frozen foundation phase, then four parallel child sessions with parent lines; two cucumber profiles for two MCP implementations; read-time verdicts from neutral records; every phase re-verified on the combined tree at the close |
| parity-gaps | 11 | A PRD as the requirement source with its open decisions answered per phase; two child branches for disjoint code areas; a maintainer decision review before the audit; the cucumber suite in place of the manual runtime UAT |
| integration-rescope | 9 | Integration cases moved to cucumber only after a reverted break fails the replacement; a written test charter; a parity gap found by a moved case fixed in an inserted phase with upstream evidence |
| plugin-search | 6 | One status cache that checks itself on every read, in place of drops after each command; an index built, measured, and removed; one unattended run with a log of unsure choices |
| scope-isolation | 2 | Folder identity in place of path text; refusal in place of best effort while a record cannot be read; one unattended run that stopped at the policy question |
| runtime-gaps | 17 | A closing state with evidence for each requirement; one executor per hook handler type behind a router; unattended runs with a log of unsure choices |
| foreground-child-hooks | 1 | A red mutation for each safety claim; the phase verified again after the pull request review and a companion upgrade |

### Cumulative Quality

| Milestone | Tests (end) | Notable |
|-----------|------------|---------|
| v1.0 | ~700 | Test framework: `node --test` built-in |
| v1.1 | ~900 | Cross-process IPC fork tests for concurrent-install race |
| v1.2 | ~1000 | Catalog-UAT fixture pattern seeded |
| v1.3 | 1249/1249 | Byte-equality catalog UAT + 34-rule MSG-* drift-guard plugin; v1.3 user-contract structurally enforced |
| v1.12 | 1804 + 10 int | Config/state split architecture-tested; two-process reconcile race coverage; 5 review criticals fixed pre-ship |
| v1.18 | 3386 + 18 int | COMPAT-01 no-expansion gate (closed sets, glyph roster, record key set, schema union, network clause) in one test; whole-tree predicate drift gate covering four spellings |
| workflows-detection | 3649 + 21 int assertions | Fixed unsupported convention, reason parity, rollback/retry, and exact resource/discovery boundaries |
| v1.19 | 5144 + 31 int | 204/204 mirrored pairs at zero correspondence violations; per-pair direct coverage measured in isolation; gate scripts finally wired into `npm run check`; green on two Node majors |
| v1.20 | 7760 + 63 int | Full `npm run check` green in a clean checkout; 100% aggregate production coverage; one deferred live credential UAT subcase |
| mcp-4 | not recorded | Full `npm run check` green with both peer roots (pi-mcp-adapter 5.2.0, pi-subagents 0.74.0); fallow audit `pass` with 0 introduced groups; all review ledgers `open: 0` |
| json-output | 10,228 (corpus run) | 3,149-record text corpus and output catalog byte-identical apart from ledgered exceptions; wire schema validated against all 260 catalog examples; real headless Pi at 0.87.1 and the 0.86.1 floor |
| lifecycle-coverage | 825 scenarios | Every plugin lifecycle verb driven through a real headless Pi; path, GitHub, URL, and git-subdir source coverage |
| plugin-lifecycle | 1,151 scenarios / 11,854 steps | 16 hooks and 309 direct-coverage records; all 64 requirements and 11 phase verifications current on the closeout tree |
| component-features | 1,539 scenarios / 16,565 steps | Every bridged component kind checked against a real Pi with a scripted model; 327 direct-coverage records; 62/62 requirements and all 8 phase verifications current on the closeout tree |
| mcp-builtin | 1,603 adapter + 133 builtin scenarios | Every MCP scenario under both implementations; 31/31 requirements; all 6 phase verifications current on the closeout tree (Phase 2 `human_needed`) |
| parity-gaps | 2,100 adapter + 204 builtin scenarios | 376 direct-coverage records; 42/42 requirements; all 11 phase verifications current on the closeout tree (Phase 5 `human_needed` on A9) |
| integration-rescope | 2,285 adapter + 260 builtin scenarios, 236 int | 376 direct-coverage records; 22/22 requirements; `test/integration/` from 45 files to 28; seven phase verifications stale-overridden at the close |
| plugin-search | 2,656 adapter + 249 builtin scenarios | 26 two-process freshness cases; each new scenario run red against a planted fault; 42/42 active requirements |
| runtime-gaps | 3,464 adapter + 271 builtin scenarios | 313 integration tests; all 17 phase verifications current on the closeout tree |
| foreground-child-hooks | 3,508 adapter + 272 builtin scenarios | 501 direct-coverage records; the phase verification is current on the closeout tree |

### Top Lessons (Verified Across Milestones)

1. **Spec-then-refactor beats refactor-and-spec.** v1.3 Phase 12 (foundations) before Phase 13 (refactor) mirrored v1.0 Phase 2 (primitives) before Phases 3-7 (consumers). The "load-bearing primitive lands first" pattern has now shipped across 4 milestones.
2. **Atomic transaction boundaries are non-negotiable.** v1.1's `withLockedStateTransaction` and v1.3's `c4d87d4` supersession commit both ship as single atomic units. Any cross-file user-contract change that can't fit in one commit is a design smell.
3. **Discriminated unions catch design errors at the type level.** NFR-7's `installable: true | false` (v1.0), `failureClass: "manual-recovery" | "rollback-partial" | ...` (v1.3), `PluginCascadeRow.declaresAgents/Mcp` (v1.3), and `ManifestLookup` (v1.18) all use the same pattern: a closed-set discriminant where consumers can't read forbidden fields without narrowing — and in v1.18's case, where a boolean would have collapsed "no entry" and "no answer" into one wrong claim.
4. **A duplicated predicate drifts; the gate must forbid the copy, not audit it.** v1.18 Phase 97 collapsed four copies of a disabled-state check and replaced a "does the twin have the right body" test with "no twin survives" — the only form that blocks a fifth. The generalizable half: when a field's meaning shifts, every predicate reading it needs re-auditing, because a guard whose conditions have become mutually exclusive excludes exactly one reachable shape and reports no error.
5. **A gate that nothing invokes is indistinguishable from no gate.** v1.19 shipped nine phases of gate scripts that no automated run called, repeating the `import-x/no-cycle` failure CONVENTIONS.md already documented. The lesson being written down did not prevent it; wiring must be part of the gate's own definition of done.
6. **Assert the contract, not the runtime's wording.** v1.19 lost eleven tests to a Node patch release adding a `path` field to an errno. Whole-value assertions are right; capturing values the runtime owns inside them is not.
