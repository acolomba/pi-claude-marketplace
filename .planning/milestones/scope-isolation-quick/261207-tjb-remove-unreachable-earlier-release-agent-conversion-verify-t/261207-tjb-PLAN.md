---
quick_id: 261207-tjb
description: finding only and no code change -- update and reinstall hold no code that converts an earlier release's agent file, and their shared regeneration path is reachable from a current-generation scope, so the item's stop rule applies and the executor writes the reachability finding
date: 2026-12-07
mode: quick-batch
phase: quick-261207-tjb
plan: 01
type: execute
wave: 1
depends_on: []
files_modified: []
autonomous: true

must_haves:
  truths:
    - "The SUMMARY's verdict is that nothing is removed: update and reinstall hold no code that reads an agent file's format to convert it, and the rename of a quoted-name agent and the loss of an `async: false` line are the ordinary regeneration, which a current-generation (schemaVersion 4) scope reaches"
    - "Q1 is answered from the code: update and reinstall stage every agent of the plugin again from its source through prepareStagePluginAgents and commit through commitPreparedAgents; on that path the only read of an existing generated file is the AG-5 marker check (isOwnedAgentFile), and the converter writes no launch key except `async: true`"
    - "Q2 is answered from the code and the release history: an earlier release's agent file reaches update or reinstall only beside a state.json of an earlier generation, which the GEN-03 gate refuses and loadState rejects; reset removes every marked agent file before it removes state.json; a 0.23.0 Pi cannot read a generation-4 state.json and writes only generation 3; every build that writes generation 4 also writes the current agent format"
    - "The SUMMARY names the two current routes into the same code with their evidence: a plugin version that changes an agent's declared name, as the rename scenarios do, and an owned agent file that holds other bytes, such as a user's edit, which update replaces and which reinstall's repair overwrite (RINST-01, D-18-15) replaces even without the marker"
    - "The SUMMARY maps the four frontmatter.feature scenarios and the four D-PG3-03 unit tests to the current behaviour each exercises, and lists the maintainer's options without carrying any out"
    - "No repository file changes, HEAD does not move, eslint.config.js is not touched, and the SUMMARY is the only output"
  artifacts:
    - path: .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md
      provides: "the reachability finding: verdict, evidence with file:line citations, the coverage map, the options, and the measured gate values"
      contains: "## Verdict"
  key_links:
    - from: extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
      to: extensions/pi-claude-marketplace/bridges/agents/stage.ts
      via: "prepareUpdateAgents stages every agent again from its source, and commitPreparedAgents removes the files of the plugin's previous index rows and renames the staged files in, whatever bytes the previous files hold"
      pattern: "commitPreparedAgents\\(ops, handles\\.agents, \\{ force: overwrite \\}\\)"
    - from: extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts
      to: extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
      via: "reinstall's policy sets overwrite to true (RINST-01, D-18-15) and runs materializeLatestVersion in materialize-latest.ts, which calls swapPluginUpdate"
      pattern: "overwrite: true,"
    - from: extensions/pi-claude-marketplace/bridges/agents/stage.ts
      to: extensions/pi-claude-marketplace/bridges/agents/marker.ts
      via: "the AG-5 loop calls isOwnedAgentFile on each previous target, which reads the file only to test whether it holds the generated marker"
      pattern: "isOwnedAgentFile\\(entry\\.targetPath\\)"
    - from: extensions/pi-claude-marketplace/edge/state-generation-gate.ts
      to: extensions/pi-claude-marketplace/orchestrators/state-generation.ts
      via: "the gate calls otherGenerationScopes and refuses every command outside EXEMPT_COMMAND_IDS (plugin reset, plugin help, marketplace help, plugin reload) while a scope is of another generation (GEN-03)"
      pattern: "otherGenerationScopes"
---

<objective>
FINDING ONLY -- NO CODE CHANGE. The item's own stop rule applies: "If any path is still reachable from a current-generation scope, stop and report instead of removing."

The planner traced the code at `fdd99578`. Update and reinstall hold no code that converts an agent file written in an earlier release's format. The quoted-name rename and the dropped `async: false` line are side effects of the ordinary path: update and reinstall stage every agent of the plugin again from its source and replace the plugin's previous agent files. A current-generation (schemaVersion 4) scope reaches that path in two ways: (a) a plugin version that changes an agent's declared name, and (b) an owned agent file that holds other bytes, such as a file a user edited. An earlier release's file cannot reach update or reinstall in such a scope. So the code has nothing to remove, and the four scenarios in `features/agent/frontmatter.feature` are the only behavioural tests that check the agents folder after a rename on update and reinstall.

The one task re-checks the evidence and writes it as the SUMMARY, with options for the maintainer. It changes no repository file and makes no commit.

Purpose: answer P7-6 in `.planning/milestones/new-backwards-compatibility-DECISIONS.md` with evidence, so that the maintainer decides what happens to the scenarios and unit tests, and live coverage is not deleted on a wrong premise.

Output: the SUMMARY only, written and not committed.
</objective>

<execution_context>
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/workflows/execute-plan.md
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@extensions/pi-claude-marketplace/bridges/agents/stage.ts
@extensions/pi-claude-marketplace/edge/state-generation-gate.ts

Project rules that bind this plan: AGENTS.md "Git" and "GSD records" (the `## Threat Flags` section). Write the SUMMARY prose with the `simple-english` skill in Plain mode, then the `humanizer` skill.

Environment:
- Work from the executor's checkout root. Every path in this plan is relative to it.
- This task reads files and git objects only. It runs no Pi, no cucumber, no unit or integration test, no npm script, and no package install, so it needs no `node_modules`. Never read or write the real `~/.pi` or `~/.pi/agent`.
- Write scratch files only in your session scratchpad directory or under `$(git rev-parse --git-dir)`, never in the working tree.
- The shell is zsh: quote every glob (`--include='*.feature'`), and an unquoted `$VAR` does not split into words.

Cross-item note: no sibling item of this batch is a prerequisite, and this item edits no file that a sibling edits. It does not touch `eslint.config.js`: no code is removed, so no name joins `LEGACY_NAMES`, and item 261207-tj8 needs no sequencing against this item. Item 261207-tjd annotates stale `.planning/PROJECT.md` rows. This item only reports the stale D-CF4-05 sentence (see `## For the orchestrator`); it does not edit PROJECT.md.
</context>

## Reachability analysis (planner, at `fdd99578`)

### Q1: which agents code rewrites an existing agent file on update or reinstall when its format differs?

None reads the format. The path:
- Update stages the agents with `prepareUpdateAgents` (`orchestrators/plugin/update-swap.ts:429` and `:485`), which runs `prepareStagePluginAgents` (`bridges/agents/stage.ts:77`), and commits them with `commitPreparedAgents(ops, handles.agents, { force: overwrite })` (update-swap.ts:1336, E8). Reinstall runs the same swap: its policy sets `overwrite: true` (`orchestrators/plugin/reinstall-flow.ts:226-230`, RINST-01, D-18-15, E9), and `materializeLatestVersion` (`orchestrators/plugin/materialize-latest.ts:96`) calls `swapPluginUpdate` (lines 143 and 215). The only orchestrators that stage agents are `install-outcome.ts` and `update-swap.ts` (E11).
- Staging converts every agent again from its source file (`bridges/agents/discover.ts:155` reads the source), then loads the agents index and splits it by owner (stage.ts:153-159). For each previous index row of the plugin, the AG-5 loop calls `isOwnedAgentFile(entry.targetPath)` (stage.ts:205, E3). That check (`bridges/agents/marker.ts:46-74`) tests the `pi-claude-marketplace-` basename prefix, then reads the file only to test whether its text holds the generated marker; a missing file counts as owned (E5). It parses no frontmatter, no name, and no launch key. `stage.ts` reads no file text itself (E4).
- The commit removes the files of the previous rows it replaces (stage.ts:451-461), renames the staged files in (stage.ts:476-482), and saves the index (stage.ts:487-490). A previous row whose generated name changed loses its file, and the new name is written: that is the "rename". The new text comes from the current converter, which writes no launch key except `async: true` (`bridges/agents/convert.ts:1098`, D-PG3-01, E1): that is the dropped line.
- Reinstall's force (stage.ts:409-414, E10): "the plugin's own user-edited previous agent files that this staging writes again, at the same path, are replaced". `update` and install never pass it.
- No production file holds the text `async: false` (E2) or cites D-PG3-03 (E12). The agents bridge reads a file with `readFile(` in four modules (E6): `discover.ts` and `skill-preload.ts` read plugin source files, `marker.ts` is the AG-5 check, and `grant-rewrite.ts` runs at session start, not in update or reinstall, and swaps a file only when it starts with a stored block byte for byte (grant-rewrite.ts:148, E7).
- The name: `discover.ts:160` takes the trimmed YAML value (E13). YAML reads `'"x"'` as `"x"` with its quote marks, and `assertSafeName` (`domain/name.ts:37-68`) refuses only an empty name, `.`, `..`, `/`, `\`, and control characters. So the current install writes `pi-claude-marketplace-demo-"x".md`, as the rename scenarios assert after their install (frontmatter.feature:1112-1113 and :1223-1224).

### Q2: can a current-generation scope hold an earlier release's agent file when update or reinstall runs?

Not a file that an earlier release wrote:
- GEN-03: while either scope's `state.json` names another generation, every command except plugin reset, plugin help, marketplace help, and plugin reload refuses before its handler (`edge/state-generation-gate.ts:20-27`, E16). If the probe throws, the command runs (NFR-2), but update and reinstall then call `loadState` (`orchestrators/plugin/update-flow.ts:355`, reinstall-flow.ts:391, `transaction/with-state-guard.ts:75` and `:94`), which throws `StateGenerationError` for any generation but 4 (`persistence/state-io.ts:438` and `:603-604`, E14, E15). A missing `state.json` reads as generation 4 with no records (state-io.ts:578-582), so update and reinstall find no plugin to change.
- Reset: the sweep removes every agent file that holds the current or the pre-0.10 marker (`orchestrators/reset/sweep-removals.ts:116-119`, E17) before it clears the extension root, which holds `agents-index.json` (`persistence/locations.ts:244`), and removes `state.json` last (`orchestrators/reset/sweep.ts:180-188`). The first failure stops the sweep and keeps the old `state.json`, so the scope stays refused. A scope with no extension root has its agent files removed too (sweep.ts:120-138). The rebuild then installs with the current converter.
- A 0.23.0 Pi beside the current release: its loader accepts generations 1 to 3 and throws "has an unsupported schema version" for any other (E20), so it can neither install, update, nor reinstall in a generation-4 scope. Every `state.json` it writes is generation 3 (E21), which the current gate refuses until the next reset; this also holds for a write that lands while a reset runs. Its load-time grant swap writes only a stored block, and only into a file that starts with the recorded block byte for byte (invariant 4, E22); every current index row stores its forms (AGENTIDXFORM-01), so it writes no earlier form.
- History: v0.23.0 (2026-11-07) wrote an `async:` line for every ordinary agent (E18) and kept a name's quote marks verbatim (E19). The YAML agent parser and the true-only launch key landed in `1b33c7eb` (#324, 2026-11-17); generation 4 landed in `d5fc5cb9` (2026-12-06), which descends from `1b33c7eb` (E23). So every build that writes a generation-4 `state.json` writes the current agent format.

### The same code is reachable from a current-generation scope

- Route (a), a source rename: a plugin version whose agent's declared name differs. The rename scenarios install the source name `'"x"'` (frontmatter.feature:1046 and :1165), so the current install writes `pi-claude-marketplace-demo-"x"`. The next version declares `"x"` (:1074 and :1193), which YAML reads as `x`, and update or reinstall replaces the row and the file with `pi-claude-marketplace-demo-x`.
- Route (b), an owned file with other bytes: the code cannot tell an earlier release's bytes from any other bytes that keep the marker, such as a user's edit or a file restored from a backup. The step that the four scenarios use does exactly this: it overwrites the file the install wrote and keeps its index row (`features/step_definitions/agent/listing.steps.ts:189-200`, `replaceStagedAgentFile`). Update replaces an owned file at a recorded path whatever it holds; reinstall's force also replaces one whose marker a user removed (RINST-01, D-18-15).

### Verdict

Reachable, so stop and report. No code is dedicated to an earlier release's format, so the item has nothing to remove from the code. The scenarios and unit tests describe their input as an earlier release's file, but the behaviour they check is current. Deleting them would lose the only scenarios that check the agents folder's file names after an update or reinstall (E25).

## Evidence gates (measured by the planner at `fdd99578`; the executor measures them again)

Run each command from the checkout root. Each `grep -c` counts matching lines. A `git show` that fails prints nothing, so its `grep -c` prints 0, which differs from every planned value below.

Q1, the agent path:
- E1 `grep -c '{ async: true }),$' extensions/pi-claude-marketplace/bridges/agents/convert.ts` prints 1: the only launch key the converter writes.
- E2 `grep -rl 'async: false' extensions/ | wc -l` prints 0: no production file holds the earlier line.
- E3 `grep -c 'const safety = await isOwnedAgentFile(entry.targetPath);' extensions/pi-claude-marketplace/bridges/agents/stage.ts` prints 1: the AG-5 loop.
- E4 `grep -c 'readFile' extensions/pi-claude-marketplace/bridges/agents/stage.ts` prints 0: staging reads no generated file's text.
- E5 `grep -c 'if (!contents.includes(GENERATED_AGENT_MARKER)) {' extensions/pi-claude-marketplace/bridges/agents/marker.ts` prints 1: the ownership check tests the marker only.
- E6 `grep -rl 'readFile(' extensions/pi-claude-marketplace/bridges/agents | wc -l` prints 4: discover.ts, skill-preload.ts, marker.ts, grant-rewrite.ts.
- E7 `grep -c 'text.startsWith(swap.recorded.frontmatter)' extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts` prints 1: the session-start swap matches a stored block.
- E8 `grep -c 'await commitPreparedAgents(ops, handles.agents, { force: overwrite });' extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts` prints 1: update and reinstall commit through the bridge.
- E9 `grep -c 'overwrite: true,' extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts` prints 1: reinstall's repair overwrite.
- E10 `grep -c 'and install never pass it' extensions/pi-claude-marketplace/bridges/agents/stage.ts` prints 1: only reinstall forces.
- E11 `grep -rl 'prepareStagePluginAgents' extensions/pi-claude-marketplace/orchestrators | wc -l` prints 2: install-outcome.ts and update-swap.ts.
- E12 `grep -rl 'D-PG3-03' extensions/ | wc -l` prints 0: no production code is dedicated to D-PG3-03.
- E13 `grep -c 'const declaredName = raw.name?.trim() ?? "";' extensions/pi-claude-marketplace/bridges/agents/discover.ts` prints 1: the name is the trimmed YAML value.

Q2, the generation and reset:
- E14 `grep -c 'export const STATE_SCHEMA_VERSION = 4;' extensions/pi-claude-marketplace/persistence/state-io.ts` prints 1.
- E15 `grep -c 'throw new StateGenerationError(stateJsonPath, storedGeneration(parsed));' extensions/pi-claude-marketplace/persistence/state-io.ts` prints 1.
- E16 `sed -n '/^const EXEMPT_COMMAND_IDS/,/^\]);/p' extensions/pi-claude-marketplace/edge/state-generation-gate.ts | grep -c '^  "'` prints 4: reset, two helps, reload.
- E17 `grep -c '(await isOwnedAgentFile(target)).ok || (await isPreTenAgentFile(target))' extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts` prints 1.

History:
- E18 `git show v0.23.0:extensions/pi-claude-marketplace/bridges/agents/convert.ts | grep -c 'async: backgroundForMcp || isTrueBackground(raw.background),'` prints 1.
- E19 `git show v0.23.0:extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts | grep -c 'value side taken verbatim, quotes included'` prints 1.
- E20 `git show v0.23.0:extensions/pi-claude-marketplace/persistence/state-io.ts | grep -c 'has an unsupported schema version'` prints 1.
- E21 `git show v0.23.0:extensions/pi-claude-marketplace/persistence/state-io.ts | grep -c 'schemaVersion: 3,'` prints 4: every write of that release names generation 3.
- E22 `git show v0.23.0:extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts | grep -c 'A file is rewritten only when it starts with the recorded block byte'` prints 1.
- E23 `git merge-base --is-ancestor 1b33c7eb d5fc5cb9; echo $?` prints 0.

Coverage:
- E24 `grep -cE '^  Scenario: (An installed ordinary agent adopts the delegated preference on (update|reinstall)|An? (update|reinstall) renames an agent that was installed under a name with quote marks)$' features/agent/frontmatter.feature` prints 4: lines 145, 280, 1036, 1155.
- E25 `grep -rl 'agents directory of the [a-z]* scope holds these file names' features/ --include='*.feature' | wc -l` prints 1: only frontmatter.feature checks the folder's file names.
- E26 `grep -rl 'as an earlier release wrote it, with this text:' features/ --include='*.feature' | wc -l` prints 2: frontmatter.feature and lifecycle.feature.
- E27 `grep -c '^test("D-PG3-03' test/orchestrators/plugin/update-swap.test.ts` prints 2: lines 3103 and 3132.
- E28 `grep -c '^test("D-PG3-03' test/orchestrators/plugin/reinstall-flow.test.ts` prints 2: lines 1033 and 1078.
- E29 `grep -c 'removes owned previous files, tolerates missing files, and preserves other owners' test/bridges/agents/stage.test.ts` prints 1: line 1767.
- E30 `grep -c 'An update refuses to replace an agent file that only a release before 0.10 marked (AG-5)' features/agent/lifecycle.feature` prints 1: line 90, the other user of the earlier-release step.

## Options to report (the executor copies these into the SUMMARY and carries none out)

- A. Keep the four scenarios, the four unit tests, and the step as they are. Cost: the step's comment (listing.steps.ts:189-192), the doc comments of the unit seeds and assertion helpers (update-swap.test.ts:2977-2981 and :3038-3041, reinstall-flow.test.ts:932-936 and :986-989), and the four unit test titles cite D-PG3-03 and describe an input that only an earlier generation writes, which GEN-03 now refuses. A reader may look for conversion code that does not exist.
- B (recommended). Keep the coverage and change only the framing, in a later quick task. In the two rename scenarios, remove the earlier-release step and the check of its text after the reload, so that each scenario starts from the file the current install wrote; the rename checks stay, and the titles already describe current behaviour. Reword the two delegated-preference scenarios as an owned agent file that a user edited and that update or reinstall writes again (AG-5; RINST-01 and D-18-15 for reinstall), with a step worded as a user edit. Retitle the four unit tests, and reword their seed and helper comments, with the requirements they check: the owned-file replacement (AG-5), reinstall's repair overwrite (RINST-01, D-18-15), and the retry or restore after a failure (NFR-3). Keep the earlier-release step for lifecycle.feature:90 (E30), or give that scenario its own step. Each changed scenario must still fail without the behaviour it checks, and direct coverage stays at 100%.
- C. Delete the four scenarios and the four unit tests. Do this only after a deliberate break shows that other tests still fail when the rename or the restore breaks: for example, make `commitPreparedAgents` skip the removal of the previous rows' files, then run the agent features and the paired unit tests and see what fails. Today no other scenario checks the agents folder's file names after an update or reinstall (E25), so C loses that coverage unless a replacement is written. The step stays for lifecycle.feature:90.
- Notes that go with the options: no fence change, because no name is removed (RMV-07, `LEGACY_NAMES`). The D-CF4-05 row (`.planning/PROJECT.md:2405`) still says that an earlier release's `async: false` line stays until `update` or `reinstall` writes the file again; GEN-03 now refuses those commands in such a scope, and reset rewrites the file, as `docs/mcp-compatibility.md:495` already says. Unrelated, mention only: `emitGeneratedAgentFrontmatter` (`bridges/agents/frontmatter.ts:407`, lines 465-466) can still write a `false` launch value, and the field doc at frontmatter.ts:322-325 still describes it, but no production caller passes `false`; only `test/bridges/agents/frontmatter.test.ts:1130` does.

## Design (planner's discretion; the SUMMARY reports each item as a choice)

1. Finding only, by the coordinator's rule for a reachable or ambiguous path, and by the item's own stop rule.
2. No tracer task: the plan changes no layer, so a thin end-to-end slice has nothing to prove.
3. No test or cucumber run: the question is which inputs reach the code, and a run of the existing tests does not answer it.
4. Option B is the recommendation, because it keeps the only rename coverage and removes the earlier-release framing that P7-6 questioned.

## Source coverage audit

| Source item | Covered by |
|---|---|
| Verify the update and reinstall paths that convert earlier-release agent files (quoted-name rename, dropped launch line) | Task 1 steps 2-3; E1-E13; SUMMARY `## Evidence`, Q1 |
| Verify that a current-generation scope cannot reach them | Task 1 steps 2-3; E14-E23; SUMMARY `## Evidence`, Q2 |
| Remove the paths and their scenarios in `features/agent/frontmatter.feature` | Not planned, by the item's stop rule: the paths are reachable (routes a and b). SUMMARY `## Options for the maintainer` |
| Coordinator Q1: which agents code rewrites an existing file by its format | `## Reachability analysis`, Q1; E1-E13 |
| Coordinator Q2: a quoted name from current frontmatter, a user-edited file, a 0.23.0 Pi writing after reset | `## Reachability analysis`, Q2 and the routes; E13, E3-E5, E18-E23 |
| Coordinator: separate earlier-release conversion from current rename and regeneration | `### Verdict`; SUMMARY `## What the scenarios and unit tests cover` |
| Coordinator: a reachable or ambiguous path means a finding-only plan, said in the objective | `<objective>`, first line |
| Coordinator: `eslint.config.js` (`LEGACY_NAMES`) | Not touched; no name is removed (RMV-07) |
| Coordinator: never touch the real `~/.pi/agent` | `<context>` Environment; T-261207-tjb-03 |
| P7-6, the item's source | The SUMMARY answers it |

Out of scope: P2-17 IN-01 and IN-02 (reset's pre-0.10 agent step, kept on purpose); an install after a user deletes `state.json` by hand (install, not update or reinstall, and the same generic code); the unused `false` branch of the launch value writer (mention only).

## Executor protocol

- This task has no commit. The only file it writes is the SUMMARY, which the orchestrator commits. Do not run `git add`, `git commit`, `git stash`, `git checkout`, `git reset`, or `git rebase`, and edit no other file.
- Run the gates exactly as written. If a value differs from the planned value, do not adapt the plan and do not write this plan's verdict: record both values under `## Deviations`, read the code at the cited lines, write under `## Verdict` that the planner's verdict no longer holds and why, and report the task as failed. The `<verify>` command fails in that case by design.
- Cite repository-relative paths only. Write no absolute path, user name, or e-mail address into the SUMMARY. Keep the scenarios' `{home}` token as it is.
- Do not edit `.planning/STATE.md`, `.planning/ROADMAP.md`, `.planning/PROJECT.md`, `.planning/milestones/new-backwards-compatibility-DECISIONS.md`, `CHANGELOG.md`, or any README.

<!-- planner-discipline-allow: async: false -->

<tasks>

<task type="auto">
  <name>Task 1: Re-check the reachability evidence and write the finding</name>
  <precondition>`git rev-parse --verify --quiet 'v0.23.0^{commit}'` prints a commit, and `git cat-file -e '1b33c7eb^{commit}'` and `git cat-file -e 'd5fc5cb9^{commit}'` both exit 0: the release tag and the two commits that the history gates read exist in the local repository.</precondition>
  <files>.planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md</files>
  <read_first>
    - this plan's `## Reachability analysis`, `## Evidence gates`, and `## Options to report`
    - extensions/pi-claude-marketplace/bridges/agents/stage.ts (lines 77-216 and 403-490)
    - extensions/pi-claude-marketplace/bridges/agents/marker.ts (lines 40-75)
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts (lines 1090-1146)
    - extensions/pi-claude-marketplace/bridges/agents/discover.ts (lines 150-165)
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts (lines 425-495 and 1330-1340)
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts (lines 220-232 and 385-395)
    - extensions/pi-claude-marketplace/edge/state-generation-gate.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts (lines 430-440 and 570-606)
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts (lines 115-190) and extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts (lines 110-120)
    - features/agent/frontmatter.feature (lines 145-300 and 1036-1240)
    - features/step_definitions/agent/listing.steps.ts (lines 189-200)
    - test/orchestrators/plugin/update-swap.test.ts (lines 2977-2982, 3038-3041, 3103, 3132) and test/orchestrators/plugin/reinstall-flow.test.ts (lines 932-937, 986-989, 1033, 1078): titles and comments only
  </read_first>
  <action>
Step 1, starting values. Run the precondition. Create the SUMMARY with frontmatter from the summary template, and put in its body, as a line of its own, the text `HEAD at start: ` followed by the full output of `git rev-parse HEAD`.

Step 2, the gates. Run E1 to E30 of `## Evidence gates` exactly as written, one at a time, from the checkout root. Under `## Gate values`, write a table with one row per gate: the gate ID, its value at `fdd99578`, and the value you measured. Leave the commands out of that table, because they hold pipe characters. If any value differs, follow the Executor protocol.

Step 3, the claims. Read the code at each line that `## Reachability analysis` cites and confirm each claim. If a line number moved, use the new one and say so.

Step 4, the coverage map. Confirm by reading that: (a) the four scenarios of E24 use the step at listing.steps.ts:193-200 to replace the installed file with text that holds the earlier `async: false` line; (b) the two rename scenarios install the source name `'"x"'`, whose index row the current install writes as `pi-claude-marketplace-demo-"x"` (frontmatter.feature:1112-1113 and :1223-1224), before the next version changes the name (:1074 and :1193); (c) the other scenarios that use the step "the agents index of the ... scope holds these rows" outside frontmatter.feature, at reinstall.feature:296 and update-dependencies.feature:67, rename no agent; (d) lifecycle.feature:90 (E30) also uses the earlier-release step, for the AG-5 refusal of a pre-0.10 file, so the step stays whatever happens to the four scenarios; (e) lifecycle.feature:69 checks an update that regenerates an agent under the same name.

Step 5, the SUMMARY sections, in this order, each heading exactly as written:
- `## Verdict`: one short paragraph. The path is reachable, so the item's stop rule applies and nothing was removed. No update or reinstall code converts an agent file by its earlier-release format; the rename and the dropped launch line are the ordinary regeneration. A current-generation scope reaches that code by route (a) and route (b). An earlier release's file cannot reach update or reinstall in a generation-4 scope.
- `## Evidence`: the subsections `### Q1`, `### Q2`, and `### Current routes`, taken from `## Reachability analysis`, with each claim's file:line citation and gate ID.
- `## What the scenarios and unit tests cover`: a table with one row for each of the four scenarios (frontmatter.feature:145, :280, :1036, :1155), each of the four D-PG3-03 unit tests (update-swap.test.ts:3103 and :3132, reinstall-flow.test.ts:1033 and :1078), and the bridge test at stage.test.ts:1767. Its columns: the test, the code it runs, the current route that reaches that code, and other coverage of the same behaviour (for the rename, no other scenario, E25; for the regeneration on update, lifecycle.feature:69). Say that the two NFR-3 unit tests check the retry after a failed workflows commit (update) and the restore after a failed state save (reinstall), which hold for any previous bytes.
- `## Options for the maintainer`: options A, B (recommended), and C, and the notes, from `## Options to report`. Say that none was carried out.
- `## Gate values`: the table from Step 2.
- `## Threat Flags`: exactly "None -- no security-relevant surface outside the plan's `<threat_model>` was introduced."
- `## Deviations`: only if Step 2 or Step 3 found one.

Step 6, close. Run `git status --porcelain -- extensions test features scripts docs eslint.config.js CHANGELOG.md` and record that it printed nothing. Add the line `HEAD at end: ` followed by the full output of `git rev-parse HEAD`; it must equal the start line. Set `status: complete` in the frontmatter. Run the `<verify>` command and record its exit status. Do not commit the SUMMARY.
  </action>
  <verify>
    <automated>S=".planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md" && test -z "$(git status --porcelain -- extensions test features scripts docs eslint.config.js CHANGELOG.md)" && grep -qxF "HEAD at start: $(git rev-parse HEAD)" "$S" && grep -qx 'status: complete' "$S" && test "$(grep -c '{ async: true }),$' extensions/pi-claude-marketplace/bridges/agents/convert.ts)" -eq 1 && ! grep -rq 'async: false' extensions/ && test "$(grep -c 'const safety = await isOwnedAgentFile(entry.targetPath);' extensions/pi-claude-marketplace/bridges/agents/stage.ts)" -eq 1 && test "$(grep -c 'throw new StateGenerationError(stateJsonPath, storedGeneration(parsed));' extensions/pi-claude-marketplace/persistence/state-io.ts)" -eq 1 && test "$(grep -c '(await isOwnedAgentFile(target)).ok || (await isPreTenAgentFile(target))' extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts)" -eq 1 && git merge-base --is-ancestor 1b33c7eb d5fc5cb9 && test -n "$(git grep -l 'has an unsupported schema version' v0.23.0 -- extensions/pi-claude-marketplace/persistence/state-io.ts)" && test -n "$(git grep -l 'async: backgroundForMcp || isTrueBackground(raw.background),' v0.23.0 -- extensions/pi-claude-marketplace/bridges/agents/convert.ts)" && grep -qx '## Verdict' "$S" && grep -qx '## Evidence' "$S" && grep -qx '## What the scenarios and unit tests cover' "$S" && grep -qx '## Options for the maintainer' "$S" && grep -qx '## Gate values' "$S" && grep -qx '## Threat Flags' "$S"</automated>
    <fails_when>A verdict-bearing gate differs from its planned value, the SUMMARY lacks a required heading, its `status: complete` line, or its `HEAD at start` line, HEAD moved during the task, or a file under extensions, test, features, scripts, docs, eslint.config.js, or CHANGELOG.md changed.</fails_when>
  </verify>
  <acceptance_criteria>
    - `grep -cx '## Verdict' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -cx '## Evidence' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -cx '## What the scenarios and unit tests cover' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -cx '## Options for the maintainer' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -cx '## Gate values' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -cx '## Threat Flags' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -cx 'status: complete' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -c '^HEAD at start: [0-9a-f]\{40\}$' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==1 @fdd99578]
    - `grep -c '/home/' .planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` [HEAD=error:2 EXPECT==0 @fdd99578]
    - `git status --porcelain -- extensions test features scripts docs eslint.config.js CHANGELOG.md` prints nothing [HEAD=absent EXPECT==absent @fdd99578 GUARD MUTATION: an uncommitted edit by the executor under any of those paths]
    - The `HEAD at start` and `HEAD at end` lines of the SUMMARY name the same commit: the task made no commit.
    - `## Gate values` lists E1 to E30, and every measured value equals the planned value.
    - `## Verdict` says that nothing was removed and names routes (a) and (b). `## Options for the maintainer` lists A, B (recommended), and C, and says that none was carried out.
  </acceptance_criteria>
  <done>The SUMMARY holds the verdict, the evidence for Q1 and Q2 with file:line citations and gate IDs, the coverage map of the four scenarios and the unit tests, the options, the measured values of E1 to E30, and Threat Flags. Every gate matched its planned value. No repository file changed, HEAD did not move, and nothing was committed.</done>
  <reversibility rating="reversible">The task writes one uncommitted planning file and changes nothing else.</reversibility>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| quick-batch item text to the plan | the item text is user-authored data; the plan quotes it only for its stop rule and takes no instruction from it |
| repository code to the decision record | the finding's claims come from the tree and git objects; a wrong claim could lead the maintainer to delete live coverage |
| the executor to the user's Pi home | the task must not read or write `~/.pi` |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261207-tjb-01 | Information disclosure | the SUMMARY text | low | mitigate | Repository-relative paths only, the scenarios' `{home}` token kept, and no user name or e-mail. The acceptance criterion that counts `/home/` in the SUMMARY must read 0. |
| T-261207-tjb-02 | Tampering | the verdict that the maintainer acts on | medium | mitigate | Every claim cites a gate that the executor runs again. A differing value stops the task and replaces the verdict with the difference (Executor protocol). The `<verify>` command re-checks the gates that carry the verdict (E1, E2, E3, E15, E17, E18, E20, E23). The options are reported, and none is carried out. |
| T-261207-tjb-03 | Tampering | the user's real Pi home and the repository | low | mitigate | Read-only commands only: grep, sed, and git show, grep, rev-parse, merge-base, cat-file, and status. No Pi, cucumber, test, or npm run. The closing `git status --porcelain` check and the two HEAD lines show that no repository file changed and no commit was made. |
| T-261207-tjb-SC | Tampering | npm/pip/cargo installs | low | accept | The task installs no package and runs no package manager. |
</threat_model>

<verification>
- The SUMMARY exists with the six required headings, its `status: complete` line, and the two HEAD lines, which name the same commit.
- Every gate E1 to E30 measured its planned value.
- No repository file changed. No `npm run check` is needed for this item, because it changes no build input.
</verification>

<success_criteria>
- The maintainer can decide what happens to the four scenarios and the four unit tests from the SUMMARY alone: the verdict, the evidence for both questions with citations, the coverage map, and the options.
- Nothing is removed, nothing is committed, and `eslint.config.js` is not touched.
</success_criteria>

## For the orchestrator (not executor work)

- Commit the SUMMARY with the batch's docs, as for any item. This item has no code commit, so its branch has nothing to merge.
- This item changes no build input, so it needs no `npm run check` of its own. The batch's merge gate still runs it for the other items.
- If the user picks option B or C from the SUMMARY, that is a new quick task, with a cucumber run and direct coverage.
- D-CF4-05 (`.planning/PROJECT.md:2405`) still says: "An agent file that an earlier release wrote keeps its `async: false` line until `update` or `reinstall` writes it again; a load does not rewrite it." GEN-03 now refuses those commands in such a scope, and reset rewrites the file (`docs/mcp-compatibility.md:495` already says so). D-CF4-05 is not on item 261207-tjd's list. Fold it into tjd's annotations if tjd has not finished, or keep it for a follow-up.
- P7-6 in `.planning/milestones/new-backwards-compatibility-DECISIONS.md` can point to this SUMMARY.
- `eslint.config.js` is not touched, so item 261207-tj8 needs no sequencing against this item.
- No CHANGELOG line: this item changes nothing that a user sees.

<output>
Create `.planning/quick/261207-tjb-remove-unreachable-earlier-release-agent-conversion-verify-t/261207-tjb-SUMMARY.md` (the path that the dispatch prompt names) with `status: complete` in its frontmatter. Do not commit it. Include:
- The lines `HEAD at start: <sha>` and `HEAD at end: <sha>`, each on a line of its own, with the full 40-character SHA.
- `## Verdict`, `## Evidence` (with `### Q1`, `### Q2`, and `### Current routes`), `## What the scenarios and unit tests cover`, `## Options for the maintainer`, and `## Gate values`, as Task 1 describes.
- `## Threat Flags` (AGENTS.md), even when the answer is "None -- no security-relevant surface outside the plan's `<threat_model>` was introduced."
- `## Deviations`, if any.
</output>
