---
phase: 08-typed-command-refusal
verified: 2026-12-19T00:00:00Z
status: passed
score: 15/15 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files:
  - .planning/phases/08-typed-command-refusal/08-01-PLAN.md
  - .planning/phases/08-typed-command-refusal/08-01-SUMMARY.md
  - .planning/phases/08-typed-command-refusal/08-02-PLAN.md
  - .planning/phases/08-typed-command-refusal/08-02-SUMMARY.md
  - .planning/phases/08-typed-command-refusal/08-03-PLAN.md
  - .planning/phases/08-typed-command-refusal/08-03-SUMMARY.md
  - .planning/phases/08-typed-command-refusal/08-04-PLAN.md
  - .planning/phases/08-typed-command-refusal/08-04-SUMMARY.md
  - docs/hooks-compatibility.md
  - docs/research/claude-user-invocable.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/domain/user-invocable.ts
  - extensions/pi-claude-marketplace/edge/fork-output.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/typed-refusal.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts
  - features/skill/aliases.feature
  - features/skill/frontmatter.feature
  - features/skill/model-reads.feature
  - features/skill/typed-refusal.feature
  - features/slash-command/aliases.feature
  - features/slash-command/frontmatter.feature
  - features/slash-command/model-runs.feature
  - features/slash-command/typed-refusal.feature
  - features/step_definitions/model.steps.ts
  - features/step_definitions/skill/typed-refusal.steps.ts
  - test/domain/user-invocable.test.ts
  - test/edge/typed-refusal.test.ts
  - test/index.test.ts
  - test/orchestrators/typed-expansion.test.ts
covered_digest: "v4:sha256:d8bfab895a6b1a58fe1eabcbf5eb2b363ac6e9b9c6ee36aef0b7b20968238e66"
---

# Phase 8: Typed Command Refusal Verification Report

**Phase Goal:** If the maintainer accepts it, a typed call of a skill or command with `user-invocable: false` is refused with Claude Code's message, and the model can still run it.
**Verified:** 2026-12-19, HEAD 31c43a83, branch features/runtime-gaps
**Status:** passed
**Re-verification:** No, initial verification

Method: reading only. No npm script, test, cucumber, eslint, tsc, or fallow ran, because the orchestrator's full `npm run check` was running in the worktree. The only command run besides reads was the read-only fingerprint query that produced `covered_digest`. Evidence that a scenario "fails without the change" comes from 08-03-SUMMARY (red runs with the `registerTypedRefusal(` line taken out) and from reading each scenario's steps; this verifier did not re-run them.

Amendments read: the plans' wording on the refusal source (the session's name table, with three accepted fail-open states) is superseded by D-RG8-02 and D-RG8-03 as amended on 2026-12-19. The code at HEAD reads the staged file when the line is typed, and `PROJECT.md` rows D-RG8-01 to D-RG8-06 hold the amended text. Judged against those. `08-CONTEXT.md` D-RG8-02 and D-RG8-03 carry the short pre-amendment text and do not contradict the rows.

## Goal Achievement

### Observable Truths

| #   | Truth                                                                                                  | Status     | Evidence |
| --- | ------------------------------------------------------------------------------------------------------ | ---------- | -------- |
| SC1 | The decision is recorded with an ID before the plan, and FMRUN-07 closes in one of the three states   | ✓ VERIFIED | D-RG8-01 to D-RG8-05 are in `08-CONTEXT.md` (commit 986b0e6c, before the first plan a9c58790) and as rows in `.planning/PROJECT.md` (D-RG8-06 added after review). The capability ships, so FMRUN-07 closes as shipped; the orchestrator ticks the box after this report. The rows say "settled autonomously, pending the maintainer's review"; that wait is recorded, not a gap of this phase. |
| SC2 | A typed `user-invocable: false` skill or command shows Claude Code's refusal and its body is not sent | ✓ VERIFIED | See check 1. |
| SC3 | The model still runs the same command through `run_plugin_command`                                      | ✓ VERIFIED | See check 5. |
| SC4 | Each behavior has a cucumber scenario that fails without the change                                    | ✓ VERIFIED | See check 10. |
| 1   | Every typed form (`/<plugin>:<name>`, `/skill:<plugin>-<name>`, bare alias) of a skill and of a command refuses with the text and the typed name, calls no model, sends no body | ✓ VERIFIED | Text and rule: `domain/user-invocable.ts` (`userInvocableRefusal`, `isUserInvocable`). Resolver: `createTypedRefusalResolver` in `orchestrators/typed-expansion.ts` (template or `skill:` token via `namedItem`, alias via `startedCommand(aliasPiName(target))`). Handler: `edge/typed-refusal.ts` posts one `claude-typed-refusal` message (`triggerTurn: false`, `details.status: refused`) and returns `handled`. Scenarios: `features/skill/typed-refusal.feature:13` (Outline: `/skill:demo-quiet a b`, `/demo:quiet`, `/quiet`), `features/slash-command/typed-refusal.feature:13` (`/demo:hidden x`, `/demo:hush`, `/hush`). Their Then step (`typed-refusal.steps.ts`) asserts 0 model calls, exactly one custom message with the exact content and details, and no plugin notice. The real-terminal scenario (`typed-refusal.feature:42`) drives Pi's TUI through a pty (`startTuiSession`, `screenLines`) and reads the refusal rows from the screen; no person is needed. |
| 2   | The refusal comes before every other `input` handler: no `!` command, body fill, model or effort change, fork, `UserPromptSubmit`, or `UserPromptExpansion` | ✓ VERIFIED | `index.ts:207` registers `registerTypedRefusal` right after `createPluginNamesCache` and before `registerRunSettingsEarly` (212), the hooks bridge (282), the background update `input` (461), the alias handler (492), and the command handler (499). A grep of every `pi.on("input"` site finds no earlier one. `test/index.test.ts:3120` captures the first `input` listener and proves it is the refusal's (mock expectations are ordered, the refusal's first). Scenarios: hooks (`typed-refusal.feature:92`, plugin hooks that record each run, `Then the hooks record no runs`), model and thinking level (`:120`, `claude-run-settings` entry absent, model and level unchanged), `!` command (`:149`, no file after the refusal), fork (`:173`, a fork would add a `claude-fork-result` message, which the one-message assertion rejects). 08-03-SUMMARY records each failing step with the registration removed, and that moving it after the hooks bridge fails the hook scenario. Limit, stated by the summary and the D-RG8-01 row: nothing behavioral shows the order against the run settings boundary, because a refused line posts no user message; the unit order test and the code comment hold it. |
| 3   | A refused line typed during a run is refused at once                                                    | ✓ VERIFIED | `typed-refusal.feature:64`: the step "which pi handles at once" requires Pi's RPC disposition `handled` (not `queued`); call 2 of the scripted model holds the user row, the tool call, the tool result, then the refusal, and no skill body. 08-03-SUMMARY: without the handler the disposition was `queued`. The Pi behavior (input handlers run before the queue; custom message appended at `turn_end`) is in `docs/research/claude-user-invocable.md` section 5 and named as a departure from Claude Code, with the reason recorded in D-RG8-01. |
| 4   | The value rule of D-RG8-03, one reader for skills and commands                                          | ✓ VERIFIED | `isUserInvocable` is the only reader. It is applied in `skill-alias-state.ts` (`entryClaim`, for both `SKILL_KIND` and `COMMAND_KIND`) and in `typed-expansion.ts` (`stagedFileRefuses`, for both kinds). `test/domain/user-invocable.test.ts` pins 32 written values parsed through Pi's YAML reader, plus no key, inherited key, and a non-mapping frontmatter. Scenarios: refusing values (`typed-refusal.feature:197`: `false`, `no`, `"false"`, `0`, empty) and running values (`:252`: `true`, `yes`, `on`, `1`, `TRUE`, with the model receiving the body). The command side has unit proof only; no command scenario varies the value. |
| 5   | The model still starts the item: a read of `SKILL.md` and `run_plugin_command`                          | ✓ VERIFIED | `readSkill`/`filledRead` in `orchestrators/skill-invocation.ts` and `expandStagedCommand` in `orchestrators/command-invocation.ts` check only `disable-model-invocation`, never `user-invocable`. Scenarios: `features/skill/model-reads.feature:141` (refused when typed, then the model's read returns the file with `Session {uuid}` filled) and `features/slash-command/model-runs.feature:145` (refused, then `run_plugin_command {"command":"demo:hidden"}` returns the body). |
| 6   | The alias menu leaves out a refused item; Pi's own rows stay                                            | ✓ VERIFIED | `aliasProvider` in `edge/skill-aliases.ts:116-120` drops each alias whose `aliasPiName(target)` is in `PluginNames.notUserInvocable`; the alias stays in the table so the refusal can name it. Scenarios `features/skill/aliases.feature:291` (offers `demo:quick`, not `demo:quiet`) and `features/slash-command/aliases.feature:176` (offers Pi's `demo:hidden` template row, not the `demo:hush` alias); Pi's own rows are pinned by `features/skill/frontmatter.feature:309` and `features/slash-command/frontmatter.feature:116`. Unit: `test/edge/skill-aliases.test.ts:2093, 2115`, `test/orchestrators/skill-alias-state.test.ts:1059, 1118`. |
| 7   | An item with both fields starts for nobody: a skill (D-RG8-06) and a command                             | ✓ VERIFIED | Skill: `modelMayStart` guards `fillSkillRead`, `stagedSkillFork`, and `stagedSkillSettings`; the typed start does not pass through it (`skill-invocation.test.ts:197`). Scenario `features/skill/model-reads.feature:176`: refused when typed; the model's read returns the file as written (`${CLAUDE_SESSION_ID}` unfilled) and a later `write` is not blocked by the file's `disallowed-tools: Write`, so no run setting opened. Command: `features/slash-command/model-runs.feature:179`: refused when typed, and `run_plugin_command` fails with the `disable-model-invocation` text. A skill with both fields leaving the model's skill list is Pi's own filter (unchanged). |
| 8   | Input from another extension is not refused                                                             | ✓ VERIFIED | `edge/typed-refusal.ts` returns `continue` for `event.source === "extension"` before it calls the resolver. Unit only (`test/edge/typed-refusal.test.ts:100`: passes and asks no resolver). No scenario, because no harness extension sends a line through Pi's `input` event (08-VALIDATION, "Behaviors with no scenario"). A Pi command of another source that keeps the token passes too (`typedToken`, SK-6; `typed-expansion.test.ts:695`). |
| 9   | Docs: pages state what the code does; each Status citation is a `Scenario` title line; each difference from Claude Code is named with its reason; D-CF1-09, D-CF2-09, D-CF3-02 carry the amendment | ✓ VERIFIED | All 23 `file:line` citations of the compatibility page (the Status row and the section) and of the hooks page point at a `Scenario` or `Scenario Outline` title line (checked one by one). The section "Skills and commands that you may not type" and `docs/research/claude-user-invocable.md` match the code: text, forms, value rule, menu, both fields, during-run timing, print mode, staged-file read, two races, table dependence of an alias. Differences with reasons: Pi's own rows stay (Pi gap), print mode (Pi gap), during-run timing and no wrapper tags (D-RG8-01, `deliverAs: "nextTurn"` weighed), races and menu staleness (D-RG8-02, D-RG8-04). PROJECT.md rows D-CF1-09, D-CF2-09, and D-CF3-02 each end with an "Amended by D-RG8-01" sentence. The evidence page ends with `## Not verified` and holds no machine path. Parity research, PRD, both competitive pages, and the codebase maps name the new files and the built half. |
| 10  | Each user-visible behavior has a cucumber scenario that would fail without the change                   | ✓ VERIFIED | Each behavior of checks 1 to 7 has a scenario (see rows above). 08-03-SUMMARY has a red-step table for the 9 scenarios of its plan with the `registerTypedRefusal(` line removed, each failing at a named step; the order mutation is recorded too. Behaviors that have unit tests only, with a stated reason in 08-VALIDATION: another extension's line (check 8), a resolver that rejects, a post that throws, a table that cannot be loaded, a file rewritten after the table, the Windows-drive case (cucumber does not run on Windows here). The two features that pin the old listing keep their listing scenarios, retitled to name Pi's own list. Success criterion 4 is met for every user-visible behavior; the unit-only items are failure paths, not behaviors a user can see. |
| 11  | The states in which a refused line still runs are the ones the docs and 08-SECURITY.md name, and no other | ✓ VERIFIED | Traced each route to a start: the refusal and the three starters (`skill-aliases.ts`, `command-invocation.ts`, Pi's own expansion) use the same token rule and the same name lookup (template first, then `skill:`, then alias); the refusal's file test is looser than the start's (`isPathInside` against the staged dir, where the start needs the exact staged path), so it never refuses less than the start expands. Named states: source `extension` (AR-08-02); resolver rejects, Pi's `getCommands()` or `ctx.cwd` throws (AR-08-06, D-RG8-02 row); race 1, refusal's read fails and the start's read succeeds (AR-08-03, docs); race 2, file rewritten between the two reads (AR-08-04, docs); a template file named `skill:<plugin>-<name>.md` supplied by the user (AR-08-07, SECURITY only). A table that cannot be loaded only blocks aliases, and then the alias handler expands nothing either. No other path found. |

**Score:** 15/15 truths verified (0 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `extensions/pi-claude-marketplace/domain/user-invocable.ts` | `isUserInvocable`, `userInvocableRefusal` | ✓ VERIFIED | Substantive, wired from `skill-alias-state.ts`, `typed-expansion.ts`, `typed-refusal.ts`. |
| `extensions/pi-claude-marketplace/edge/typed-refusal.ts` | `registerTypedRefusal` | ✓ VERIFIED | Wired at `index.ts:207`. |
| `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts` | `createTypedRefusalResolver` | ✓ VERIFIED | Wired at `index.ts:207`; reads the staged file now. |
| `extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts` | `notUserInvocable`, `aliasPiName`, `stagedResourcesDir` | ✓ VERIFIED | Read by the alias menu and the resolver. |
| `extensions/pi-claude-marketplace/edge/fork-output.ts` | `postTypedMessage`, `typedMessageRenderer` | ✓ VERIFIED | Shared by the fork result and the refusal; renderer sanitizes through `terminalSafeHookNotice`. |
| `features/skill/typed-refusal.feature`, `features/slash-command/typed-refusal.feature` | the scenarios | ✓ VERIFIED | Read in full. |
| `docs/research/claude-user-invocable.md` | evidence page | ✓ VERIFIED | Has Source, nine sections ending in "What this extension does", "Where this extension departs", "Not verified". |

### Key Link Verification

| From | To | Via | Status |
| ---- | -- | --- | ------ |
| `index.ts` | `edge/typed-refusal.ts` | `registerTypedRefusal(pi, createTypedRefusalResolver(pi, pluginNames))` before `registerRunSettingsEarly` | WIRED |
| `edge/typed-refusal.ts` | `edge/fork-output.ts` | `postTypedMessage`, `typedMessageRenderer` | WIRED |
| `edge/typed-refusal.ts` | `orchestrators/typed-expansion.ts` | injected `TypedRefusalResolver` | WIRED |
| `typed-expansion.ts` | `skill-alias-state.ts` | `aliasPiName`, `stagedResourcesDir` | WIRED |
| `skill-alias-state.ts` | `domain/user-invocable.ts` | `entryClaim` calls `isUserInvocable` | WIRED |
| `edge/skill-aliases.ts` | `skill-alias-state.ts` | `aliasProvider` filters on `notUserInvocable` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| -------- | ---- | ------ | --------- | ------ |
| `stagedFileRefuses` | frontmatter of the item | `readFile` of `sourceInfo.path` of the command Pi lists, parsed by Pi's `parseFrontmatter` | yes (the file on disk when the line is typed) | ✓ FLOWING |
| `aliasProvider` | `notUserInvocable` | `loadPluginNames`, which parses each staged file of each loaded entry | yes | ✓ FLOWING |

### Behavioral Spot-Checks and Probes

Step 7b and 7c: SKIPPED by instruction (a full check is running; no test, scenario, or probe may run). The phase declares no probe script. Behavioral evidence is the scenario text read above plus the recorded red runs and the orchestrator's green `npm run check` after each plan and each fix pass. Added by the orchestrator: the full `npm run check` of the tree at `31c43a83`, which holds commit c0b03bdc, ended with exit code 0 (2,865 scenarios under the adapter profile and 257 under the builtin profile, all passed).

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| FMRUN-07 | 08-01 to 08-04 | A typed call of a skill or command with `user-invocable: false` is refused with Claude Code's message, and the model can still run it | ✓ SATISFIED | Truths 1 to 11. Its open checkbox in REQUIREMENTS.md is for the orchestrator to close; no other requirement maps to Phase 8 (no orphan). |

### Anti-Patterns Found

None blocking. No `TBD`, `FIXME`, or `XXX` in the phase's source files (the only `TODO`-class text is absent in `user-invocable.ts`, `typed-refusal.ts`, the changed parts of `typed-expansion.ts`). The `=> {}` and empty-set matches in `skill-alias-state.ts` are initial states that the loader overwrites.

### Human Verification Required

None. The terminal scenario is automated through a pty.

### Observations (not gaps, no deferral needed)

1. The order of the refusal against the run settings boundary has no behavioral scenario, by construction (a refused line posts no user message). It is held by the registration order in `index.ts`, its comment, and `test/index.test.ts:3120`. Recorded by 08-03-SUMMARY and the D-RG8-01 row.
2. The user-facing compatibility page names the two races and the table-dependent alias, but not the resolver-rejects state (AR-08-06, in the D-RG8-02 row and SECURITY) or the user-supplied `skill:<plugin>-<name>.md` template (AR-08-07, SECURITY only). Both are named in a record the rule accepts; adding them to the page would make it complete. Not required. Added by the orchestrator after this report: the page and the evidence page now name both states.
3. The command side of the value rule (D-RG8-03) is proved by the shared unit reader and the skill value Outlines; no command scenario varies the value, and none shows a command that still runs with `true`. The code path is the same reader.
4. The pending decisions: D-RG8-01 to D-RG8-06 and the seven accepted risks (AR-08-01 to AR-08-07) wait for the maintainer's review. The undo for D-RG8-06 is commit `9233674e`.

### Gaps Summary

No gaps. The refusal exists, is wired first among the extension's `input` handlers, reads the staged file as typed, refuses every typed form of a skill and a command with Claude Code's text and the typed name, starts no model, hook, run setting, shell command, or fork, and leaves the model's own starts working. The alias menu, the both-fields case, the docs, and the decision rows match the code.

---

_Verified: 2026-12-19_
_Verifier: Claude (gsd-verifier)_
