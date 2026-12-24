---
phase: "10"
slug: "skill-frontmatter-hooks"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-19"
---

# Phase 10 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, integration), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` (the preload gives every unit run a hermetic Pi home, so no test touches the real `~/.pi/agent` or `~/.claude`) |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile adapter --format-options '{"colorsEnabled":false}' --name '^<title>$'`, read as passed only when it prints the line `1 scenario (1 passed)` |
| **Scenarios of one feature** | `npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature` |
| **Feature lint** | `npm run check:features` |
| **Static checks** | `npm run typecheck`, `npm run lint`, `npm run fallow`, `npm run test:corresponding` |
| **Docs citations** | the citation loop of the plans: every `features/<dir>/<file>.feature:<line>` in `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md` names a Scenario line |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | one unit test file: under 30 seconds; one scenario: about 10 seconds once Pi's compile cache is warm; `features/skill/hooks.feature` (about 28 scenarios): several minutes; `npm run check`: about 25 minutes on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the task's `<verify>`: the owner test of each changed source file with the quick run command, then its direct coverage; for a task with scenarios, each new scenario by its anchored title or its feature file; for a task that edits a feature file, the citation loop; for a docs task, its grep gates and the citation loop
- **After every plan:** `npm run check` on the combined tree (the orchestrator runs it; a task never does)
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** about 30 seconds for a task whose `<verify>` runs unit tests only; a task with scenarios takes minutes
- **Behavioral shard time (D-CF1-16):** the phase adds about 32 scenarios to the components shard (31 in `features/skill/`, one terminal scenario in `features/hook/idle-notification.feature`); the timeout of that shard is reviewed at the pull request

---

## Per-Task Verification Map

Each row is one task. A Task ID is `<plan>-T<task number>`. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios by title. Unless a row names another file, every scenario is in `features/skill/hooks.feature`. The checks passed at `e55f7c15`. The plan summaries record the documentation checks and catalog timings.

| Task ID | Requirement | Secure Behavior | Test Type | Automated Command | Status |
|---------|-------------|-----------------|-----------|-------------------|--------|
| 10-01-T1 | FMRUN-06 | Every routed hook entry carries a required `origin`, set to the plugin origin on every existing path, so no entry can lose its source (D-RG10-03) | unit | `test/bridges/hooks/*.test.ts`, `test/bridges/hooks/async-rewake/registry.test.ts`, the two hooks architecture tests; `npm run typecheck` names any entry without `origin` | passed |
| 10-02-T1 | FMRUN-06 | Install, update, and reinstall store a skill's own `hooks` value in its record; a record without it reads back without it (D-RG10-02) | unit | `test/bridges/skills/skill-names.test.ts`, `test/bridges/skills/stage.test.ts`; the model-read, root-source, and sibling-link feature files stay green | passed |
| 10-03-T1 | FMRUN-06 | A skill's hooks route after the plugin's own; only names in the pinned 35-event table survive, through `Object.fromEntries`; a second start leaves one share (edge FMRUN-06 idempotency); each registered start gives its share a new identity from the runtime's start counter, carried as `origin.start` (R20); every `none` answer, the trust refusal included, removes the skill's earlier share (R21); two runtimes share no share, so no child load sees the main session's skill hooks (R22); `PLUGIN_HOOK_ORIGIN` keeps its narrow type through `satisfies`; a start never touches the plugin cache or its generation (D-RG10-01, D-RG10-03, D-RG10-04) | unit | `test/domain/components/hooks/claude-hook-events.test.ts`, `test/domain/skill-hooks.test.ts`, `test/domain/components/hooks.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts`, `test/bridges/hooks/event-router.test.ts`, `test/bridges/hooks/runtime.test.ts`, `test/bridges/hooks/routing-state.test.ts` | passed |
| 10-03-T2 | FMRUN-06 | A skill's `SessionStart`, `SubagentStart`, `SubagentStop`, and `Notification` hooks never enter a bucket, so the idle clock never sees a skill hook; a disable, an uninstall, or an update drops the plugin's shares at once (D-RG10-02, D-RG10-03, rule 16) | unit | `test/bridges/hooks/skill-hook-overlay.test.ts`, `test/bridges/hooks/event-router.test.ts`, `test/bridges/hooks/idle-notification.test.ts` | passed |
| 10-04-T1 | FMRUN-08 | Skill discovery and the source frontmatter reader move to `domain/` unchanged, so the resolver and staging see the same skills; the skills barrel test drops the export the barrel no longer has (D-RG10-05) | unit + cucumber | `test/domain/skill-discovery.test.ts`, `test/domain/skill-source-frontmatter.test.ts`, `test/bridges/skills/*.test.ts` (the barrel test `test/bridges/skills/index.test.ts` included), `test/orchestrators/plugin/discover-names.test.ts`, `test/architecture/declared-component-path-overlap.test.ts`; `features/skill/collisions.feature`, `features/skill/listing.feature` | passed |
| 10-05-T1 | FMRUN-06 | A typed skill's hooks start after its own line's prompt hooks, through the real routing; a fork starts none (D-RG10-01) | unit | `test/orchestrators/skill-hooks.test.ts`, `test/orchestrators/skill-invocation.test.ts`, `test/edge/skill-aliases.test.ts`, `test/index.test.ts` | passed |
| 10-05-T2 | FMRUN-06 | Every start the starter cannot decide registers nothing, with one debug line: an untrusted project, a disabled or missing plugin, a record that does not read, a throw (NFR-2); an old record names `/claude:plugin reinstall`; two overlapping starts both register, in read order (edge FMRUN-06 concurrency); a pi-subagents child gets the no-op starter (D-RG10-01) | unit | `test/orchestrators/skill-hooks.test.ts`, `test/index.test.ts` | passed |
| 10-06-T1 | FMRUN-06 | A typed skill's `PreToolUse` hook runs for a tool call after the skill starts (D-RG10-01) | cucumber | scenario "A typed skill's hook runs for a tool call after the skill starts" | passed |
| 10-06-T2 | FMRUN-06 | The starting line's `UserPromptSubmit` and `UserPromptExpansion` hooks do not see the line, and both run for the next typed line of the skill; the skill's hooks run after the plugin's; they stay over a later prompt (D-RG10-01, D-RG10-02) | cucumber | scenarios "A skill's prompt hooks do not see the line that starts it", "A skill's hooks run after its plugin's hooks", "A skill's hooks stay active over a later prompt" | passed |
| 10-07-T1 | FMRUN-06, FMRUN-08 | The model's read of a staged `SKILL.md` starts the skill's hooks for the next message (D-RG10-01) | unit + cucumber | Unit: `test/orchestrators/skill-invocation.test.ts`, `test/edge/skill-read.test.ts`, `test/index.test.ts`; scenario "The model's read of a skill file starts its hooks for the next message" | passed |
| 10-07-T2 | FMRUN-06, FMRUN-08 | A read of a forking skill, or of a skill the model may not start, starts no hooks, and a typed skill that forks starts none even when the fork runs in the session; its red run removes both guards of R10 (D-RG10-01, R22) | unit + cucumber | Unit: `test/orchestrators/skill-invocation.test.ts`; scenarios "The model's read of a skill that forks starts no hooks", "The model's read of a skill it may not start starts no hooks", "A typed skill that forks starts no hooks" | passed |
| 10-08-T1 | FMRUN-06 | A skill hook gets `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` and no `CLAUDE_PLUGIN_DATA`; one that names `${CLAUDE_PLUGIN_DATA}` is refused with Claude Code's text as a run failure (D-RG10-03) | unit + cucumber | Unit: `test/bridges/hooks/hook-env.test.ts`, `test/bridges/hooks/spawn-helpers.test.ts`, `test/shared/errors-bridges.test.ts`, `test/bridges/hooks/dispatch-exec.test.ts`, `test/bridges/hooks/async-rewake/registry.test.ts`; scenarios "A skill hook gets the plugin root and the project directory but not the plugin data directory", "A skill hook that names the plugin data directory does not run" | passed |
| 10-08-T2 | FMRUN-06 | A command that the plugin's hooks and the skill both declare runs once, with the skill's environment (D-RG10-03, D-CF5-10) | unit + cucumber | Unit: `test/bridges/hooks/dispatch.test.ts`; scenario "A command that the plugin's hooks and the skill both declare runs once, as the skill's hook" | passed |
| 10-09-T1 | FMRUN-06 | A skill's `once` hook is removed after its first run that started, ended in time with exit 0, and did not block; a spend reaches only the start whose hook ran: a run that ends after a later start, or after a drop and a new start, spends nothing, and a rebuild that kept the share still spends (D-RG10-03, R20) | unit + cucumber | Unit: `test/bridges/hooks/dispatch-exec.test.ts`, `test/bridges/hooks/dispatch.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts`; scenario "A skill's once hook runs for the first tool call only" | passed |
| 10-09-T2 | FMRUN-06 | A failed, blocked, stopped, timed-out, or unstarted run keeps the hook; a plugin hook never spends; a merged entry spends only its copies that set `once`, so of two skills of one plugin that declare one command, only the one with `once` stops and the other's copy runs once per event; a second start arms it again (D-RG10-03, D-CF5-10) | unit + cucumber | Unit: the three files of 10-09-T1; scenarios "A skill's once hook that fails stays for the next tool call", "A skill's once hook that blocks stays for the next tool call", "A second start of a skill arms its once hook again" | passed |
| 10-09-T3 | FMRUN-06 | Each spent slot, and every drop of a plugin's skill hooks whether or not a share was held (R21), reaches the one listener; a listener that throws gives one debug line (D-RG10-02, D-RG10-03) | unit | `test/bridges/hooks/runtime.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts`, `test/bridges/hooks/event-router.test.ts` | passed |
| 10-10-T1 | FMRUN-06 | A skill whose start would pass its plugin's 1,024 hooks or 16,384 matcher characters registers none of its hooks (D-RG10-03) | unit + cucumber | Unit: `test/domain/skill-hooks.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts`; scenario "A skill whose hooks pass its plugin's matcher limit registers none of its hooks" | passed |
| 10-10-T2 | FMRUN-06 | Exactly 1,024 hooks and exactly 16,384 characters pass, one more fails, and a matcher counts once for each hook under it (D-RG10-03) | unit | `test/domain/skill-hooks.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts` | passed |
| 10-11-T1 | FMRUN-06 | Each start that registers hooks appends a `claude-skill-hooks` entry with the digest of its `hooks` value; at `/reload` the replay folds the entries with `liveSkillStarts`, finds each skill by its path under the staged skills directory, after `assertSafeName` and `assertPathInside` (NFR-10), and starts it again only when the digest matches (D-RG10-02, R20) | unit + cucumber | Unit: `test/orchestrators/skill-hooks-entry.test.ts`, `test/orchestrators/skill-hooks.test.ts`, `test/edge/skill-hooks.test.ts`, `test/index.test.ts`; scenario "A skill's hooks stay active over a reload" | passed |
| 10-11-T2 | FMRUN-06 | Spent and removed entries apply at the replay: a spent `once` hook stays removed, only with a matching digest; a start that registers nothing, and a drop of the plugin, end every earlier start in the session file, also one whose replay registered none; the fold's cases and the R20 and R21 session cases pass (D-RG10-02, D-RG10-03, R20, R21) | unit + cucumber | Unit: `test/orchestrators/skill-hooks-entry.test.ts`, `test/orchestrators/skill-hooks.test.ts`; scenario "A spent once hook stays removed over a reload" | passed |
| 10-11-T3 | FMRUN-06 | A boundary closes the record at every other session start after a start; a forged, malformed, or escaping entry starts nothing, with one debug line (D-RG10-02) | unit | `test/orchestrators/skill-hooks.test.ts` | passed |
| 10-12-T1 | FMRUN-06 | The hooks stay after a compaction and are gone in a continued, forked, or new session, also after a reload (D-RG10-02) | cucumber | scenarios "A skill's hooks stay active after a compaction", "A continued session starts without the skill's hooks, also after a reload", "A forked session starts without the skill's hooks, also after a reload", "A new session starts without the skill's hooks" | passed |
| 10-12-T2 | FMRUN-06 | A disable and an uninstall stop the skill's hooks at once and over a reload; an update stops them until the skill starts again (D-RG10-02) | cucumber | scenarios "Disabling a plugin stops its skill's hooks at once and over a reload", "Uninstalling a plugin stops its skill's hooks at once", "Updating a plugin stops its skill's hooks until the skill starts again" | passed |
| 10-12-T3 | FMRUN-06 | A skill's `Notification` hook for `idle_prompt` never runs, while the plugin's runs once (D-RG10-03, rule 16) | cucumber | scenario "A skill's Notification hook for idle_prompt does not run" (`features/hook/idle-notification.feature`) | passed |
| 10-13-T1 | FMRUN-06, FMRUN-08 | A skill hook that Claude Code would run and pi cannot makes the plugin need `--partial`; no other class degrades; a skipped duplicate skill or an unreadable skill file changes nothing (D-RG10-05) | unit + cucumber | Unit: `test/domain/skill-hooks-resolution.test.ts`, `test/domain/plugin-resolver.test.ts`, `test/domain/skill-discovery.test.ts`, `test/domain/hooks-resolution.test.ts`; scenario "Installing a plugin whose skill declares a hook pi cannot run needs --partial" | passed |
| 10-13-T2 | FMRUN-06, FMRUN-08 | `info` lists the dropped skill hook; an update to such a version is held without `--partial`; an unknown event does not degrade (D-RG10-05) | cucumber | scenarios "Info on a plugin whose skill declares a hook pi cannot run lists that hook", "Updating to a version whose skill declares a hook pi cannot run is held without --partial", "A skill hook for an event that Claude Code does not know does not make its plugin partial" | passed |
| 10-13-T3 | FMRUN-08 | `list` over 200 plugins with 10 skills each is timed before and after the resolver stage (D-RG10-05) | measurement | the throwaway timing script under `tmp/`; the SUMMARY records both medians | passed |
| 10-14-T1 | FMRUN-08 | A skill's `hooks` is no longer named as dropped, a command's still is; events that do not run are named in one line, an unknown name through `shownValue` (D-RG10-04, D-RG10-05) | unit + cucumber | Unit: `test/domain/skill-hooks.test.ts`, `test/domain/invocation-frontmatter.test.ts`, `test/bridges/skills/stage.test.ts`, `test/bridges/commands/staged-command.test.ts`; `features/skill/frontmatter.feature` (the changed `audit` pin and the scenario "A skill whose hooks name events that do not run from a skill installs with a note naming them"), `features/slash-command/frontmatter.feature` | passed |
| 10-14-T2 | FMRUN-08 | A bad `hooks` value gets the parser's reason; the FMRUN-08 edges (empty, ordering, adjacency, idempotency) hold; a bad value keeps the effort (D-RG10-04) | unit + cucumber | Unit: `test/domain/invocation-frontmatter.test.ts`, `test/domain/skill-hooks.test.ts`; scenarios "A skill whose hooks value is not a mapping installs with a note giving the reason" (`features/skill/frontmatter.feature`), "A typed skill whose hooks value is not a mapping still runs at its effort" (`features/skill/run-effort.feature`) | passed |
| 10-15-T1 | FMRUN-06, FMRUN-08 | The evidence file and the hooks page state the behavior, the differences with reasons, and what is not verified, with no machine path or planning name; one sentence each for a child's events and an agent's preloaded skill (R22), and the limit of a change by another Pi process (R21); the gates read the working tree and the new evidence file whole | docs | the grep gates and the citation loop of the plan | passed |
| 10-15-T2 | FMRUN-06, FMRUN-08 | The skills page, the parity gap, and the variables page agree with the code and cite the scenarios | docs | the grep gates and the citation loop of the plan | passed |
| 10-15-T3 | FMRUN-06, FMRUN-08 | D-RG10-01 to D-RG10-05 are recorded pending the maintainer's review; FMRUN-06 and the roadmap carry the new start wording; no changelog or version change | docs | the grep gates of the plan | passed |

---

## Behaviors with no scenario

Each behavior below has unit tests only, or a docs line only. The reason is a limit of Pi or of the harness, a scenario that already runs the same user-visible path, no user-visible change, or an item of the probe's "Not verified" list.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| Every routed entry carries `origin` | 10-01-T1 | No user-visible change; the typecheck and the hooks tests prove it | `test/bridges/hooks/*.test.ts` |
| A skill's record holds its raw `hooks` value | 10-02-T1 | No user-visible change until the start, whose scenarios prove the member is read | `test/bridges/skills/skill-names.test.ts`, `test/bridges/skills/stage.test.ts` |
| Skill discovery and the source frontmatter reader live in `domain/` | 10-04-T1 | A move; the collision and listing scenarios show nothing changed for a user | `test/domain/skill-discovery.test.ts`, `test/domain/skill-source-frontmatter.test.ts` |
| A skill's `SessionStart`, `SubagentStart`, and `SubagentStop` hooks never enter a bucket | 10-03-T2 | The terminal scenario of 10-12-T3 proves the same filter end to end for `Notification`; the other three are entries of the same set | `test/bridges/hooks/skill-hook-overlay.test.ts`, `test/domain/skill-hooks.test.ts` |
| A command never starts hooks | 10-07 | No code path hands a command's frontmatter to the starter, so no mutation of an existing line can turn a scenario red; `features/slash-command/frontmatter.feature:81` pins that install still names a command's `hooks` as dropped | `test/orchestrators/skill-invocation.test.ts` |
| A tool call in the same model message as the read is not covered | 10-07-T1 | A named Pi limit (no event between the calls of one message); a scenario would pin the gap | none; the docs state it |
| A project-scope plugin's skill in a project Pi does not trust starts no hooks | 10-05-T2 | Pi offers no such skill to type or read (`features/skill/project-trust.feature`), so no scenario can start it | `test/orchestrators/skill-hooks.test.ts` |
| A start the starter cannot decide registers nothing, with one debug line, and an old record's line names `/claude:plugin reinstall` | 10-05-T2 | No scenario can install a record with an earlier release; the other paths need a broken state file or a throw | `test/orchestrators/skill-hooks.test.ts` |
| Two overlapping starts both register, in read order | 10-05-T2 | A scenario cannot order two state reads | `test/orchestrators/skill-hooks.test.ts` |
| A start inside a pi-subagents child registers nothing | 10-05-T2, 10-11-T1 | The scenario harness cannot type a line in a background child. The factory tests send the same staged skill read to a parent and a child. Only the parent records the start. | `test/index.test.ts`, `test/orchestrators/skill-hooks.test.ts` |
| The active hooks do not run for a child's events (D-RG10-01, R22) | 10-03-T1 | A waiting pi-subagents child never loads the parent's extensions (`features/hook/agent-tool.feature:94`), and a background child is another Pi process, whose load has the no-op starter and its own runtime; no change of this extension's code makes a child run the main session's hooks, so no red run exists. This assumes that the only children that load extensions are pi-subagents children; an in-process workflow child is not covered by this evidence. The unit case proves that two runtimes share no skill hook share; the docs state it | `test/bridges/hooks/event-router.test.ts` |
| A skill that an agent preloads registers none of its hooks (D-RG10-01, R22) | 10-07 | The agent bridge writes the preloaded skill's text into the agent file at install (D-CF4-04), or pi-subagents reads the skill file itself; neither reaches the typed path, the model's read of the staged file, or the starter, so no code of this extension decides it and no red run exists; the docs state it | none; the docs state it |
| The starting line's prompt hooks run before the start | 10-06-T2 | The scenario proves the order, but no red run can move the start before the bridge's prompt dispatch: the order is Pi's registration order of `input` handlers, the hooks bridge before the skill alias handler in `index.ts`, which this phase does not change, and `test/index.test.ts` declares every `pi.on` call in that order. Its red run comments out the start, which empties every row | `test/index.test.ts` |
| A run that ends after a later start of the skill, after a drop and a new start, or after a rebuild spends only the start that ran (R20) | 10-09-T1 | The harness cannot hold one hook's run open while the same skill starts again or its plugin is dropped; the identity compare is one branch of `spendOnceHooks` | `test/bridges/hooks/skill-hook-overlay.test.ts`, `test/bridges/hooks/dispatch.test.ts` |
| Two skills of one plugin declare one command and only one sets `once` | 10-09-T2 | The merge rule is one branch of `dedupeHooks` and `spendOnceHooks`; the merge scenario of 10-08-T2 already runs the same dedupe path | `test/bridges/hooks/dispatch.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts` |
| A replay whose staged record holds a changed `hooks` value registers none and applies no spent mark (R20) | 10-11-T1, 10-11-T2 | A scenario cannot change a staged record behind the session without a plugin command, and every plugin command ends the start first; the digest compare is one branch of the replay | `test/orchestrators/skill-hooks.test.ts`, `test/orchestrators/skill-hooks-entry.test.ts` |
| A start that registers nothing, or a drop of the plugin, ends every earlier start in the session file, also one whose replay registered none (R21) | 10-11-T2 | The sequences that differ from the disable, uninstall, and update scenarios of 10-12-T2 need a start the overlay refuses after one it took, or a record changed by another Pi process; the fold and the session's memory are pure code with unit cases | `test/orchestrators/skill-hooks-entry.test.ts`, `test/orchestrators/skill-hooks.test.ts` |
| A change that another Pi process makes to the plugin is seen only at the next `/reload` (R21) | 10-11 | A named limit: this session's entries record only its own changes; the harness runs one Pi per scenario turn | none; the docs state it |
| A `once` hook that times out stays | 10-09-T2 | A scenario would wait for the hook's timeout; the success rule is one branch of `endedResult` | `test/bridges/hooks/dispatch-exec.test.ts` |
| A background `once` hook is removed when its process starts | 10-09-T2 | Not verified in Claude Code; a unit case pins the extension's reading | `test/bridges/hooks/dispatch-exec.test.ts`, `test/bridges/hooks/dispatch.test.ts` |
| The 1,024-hook limit | 10-10-T2 | The matcher-character scenario proves the same refusal path; a scenario would publish 1,025 hooks | `test/domain/skill-hooks.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts` |
| A forged, malformed, or escaping `claude-skill-hooks` entry starts nothing at `/reload` | 10-11-T3 | The harness has no step that writes a forged session entry | `test/orchestrators/skill-hooks.test.ts`, `test/orchestrators/skill-hooks-entry.test.ts` |
| A plugin installed before this change keeps its state at a load | 10-13 | No scenario can install a plugin with the code before this change, and a load resolves no installed plugin | none; the update scenario of 10-13-T2 proves the next resolve |
| The FMRUN-08 edges: a `null` value, a capped list of names, the line order, two calls giving equal lines | 10-14-T2 | The scenarios prove the two lines; each edge is one branch of a pure function | `test/domain/invocation-frontmatter.test.ts` |

The new-session scenario of 10-12-T1 has no red run: Pi builds every extension again at `/new`, so no line of this extension keeps the hooks there. Its SUMMARY records the reason.

---

## Wave 0 Requirements

No task installs a framework. Each item lands with the task that first needs it:

- [x] `test/domain/components/hooks/claude-hook-events.test.ts`, `test/domain/skill-hooks.test.ts`, `test/bridges/hooks/skill-hook-overlay.test.ts` (10-03-T1)
- [x] `test/domain/skill-discovery.test.ts`, `test/domain/skill-source-frontmatter.test.ts`, moved from the bridge tests (10-04-T1)
- [x] `test/orchestrators/skill-hooks.test.ts` (10-05-T1)
- [x] `features/skill/hooks.feature`, `features/step_definitions/skill/frontmatter-hooks.steps.ts`, and `publishSkillRecordingHooks` in `features/lib/hook-files.ts` (10-06-T1)
- [x] `test/orchestrators/skill-hooks-entry.test.ts`, `test/edge/skill-hooks.test.ts` (10-11-T1)
- [x] `test/domain/skill-hooks-resolution.test.ts` (10-13-T1)
- [x] `docs/research/claude-skill-hooks.md`, the evidence page (10-15-T1)

---

## Manual-Only Verifications

None. Every behavior has an automated test, a docs line, or both.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] The factory suite ran in under 30 seconds (70 tests in 1.82 seconds)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** Automated validation passed on 2026-12-21.


## Child starter regression

At `5c2c7e01`, all 68 factory tests passed when the factory gave a child the real starter.
At `b26497f1`, that change made only the child case fail. It recorded a `started` entry.
After restoring the source byte for byte, all 70 factory tests passed.
The full `npm run check` passed on Node v26.15.1 with 2,913 adapter scenarios,
257 built-in scenarios and 462 direct coverage records.

## Refused restart regression

Two replay cases in `test/orchestrators/skill-hooks.test.ts` failed before
`e55f7c15`. A disabled owner and an unreadable state file each left an earlier
start in the session. Both tests now verify the removal entry and the next
reload. All 62 tests in the module and the full repository check passed.

## Validation Audit 2026-12-21

| Metric | Count |
|---|---|
| Gaps found | 1 |
| Resolved | 1 |
| Escalated | 0 |

## Validation Audit 2026-12-21

| Metric | Count |
|---|---|
| Gaps found | 2 |
| Resolved | 2 |
| Escalated | 0 |

## Review regressions

Five tests with Pi's session manager cover tree navigation across starts,
spends, removals and resume boundaries. A mixed-plugin test and an install
scenario cover forked skills and partial consent. Each regression failed
before its fix. The combined check passed at `9e1af396` with 2,914 adapter
scenarios, 257 builtin scenarios and 462 direct coverage records.

## Invalid hook starts

At `f77b9ad1`, only a registered hook writes a start. An invalid restart
retires the prior identity. The independent session probe recorded one
start and one removal. Both regression tests failed before the change.
All 69 session tests and the combined `npm run check` passed.
