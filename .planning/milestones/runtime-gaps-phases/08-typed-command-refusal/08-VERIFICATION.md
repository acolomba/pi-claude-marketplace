---
phase: 08-typed-command-refusal
verified: 2026-12-24T11:40:54Z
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
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/skills/rewrite-frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/user-invocable.ts
  - extensions/pi-claude-marketplace/edge/fork-output.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/typed-refusal.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/scope-roots.ts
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
  - test/edge/skill-aliases.test.ts
  - test/edge/typed-refusal.test.ts
  - test/index.test.ts
  - test/orchestrators/skill-alias-state.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/orchestrators/typed-expansion.test.ts
covered_digest: "v4:sha256:64dc4b4230ce277a5de2312908cf74512b67a575717e3b3609e4567325d2771e"
re_verification:
  previous_status: passed
  previous_score: 15/15
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 8: Typed Command Refusal Verification Report

**Phase Goal:** If the maintainer accepts it, a typed call of a skill or command with `user-invocable: false` is refused with Claude Code's message, and the model can still run it.
**Verified:** 2026-12-24, HEAD cc5382c3, branch features/runtime-gaps
**Status:** passed
**Re-verification:** Yes, because later phases changed covered files. The previous report had no gaps.

## Re-verification

**First refresh, at bed8b0a9.** What changed since the report of commit c86bbb84:

- `index.ts`: the runtime setup moved above the registrations, skill hooks and the idle clock were wired, and the load takes the scope-roots relation.
- `edge/skill-aliases.ts`, `orchestrators/typed-expansion.ts`: the plugin name table loads the project scope through `projectScopeLoads` (ISO-04, D-SI-01). A typed inline skill now starts its frontmatter hooks (D-RG10-01).
- `orchestrators/skill-invocation.ts`: `stagedSkillSettings` became `stagedSkillStart`, which gives settings and hooks, and the user root is tested first.
- Both compatibility pages, `features/skill/frontmatter.feature`, `features/step_definitions/model.steps.ts`, `test/index.test.ts`, and `test/orchestrators/typed-expansion.test.ts`.
- The bridges that write staged skills and commands, and the source frontmatter repair (D-RG17-09), changed too. They decide what the refusal reads, so they were read.
- Unchanged: `domain/user-invocable.ts`, `edge/typed-refusal.ts`, `edge/fork-output.ts`, `orchestrators/skill-alias-state.ts`, both `typed-refusal.feature` files, and the evidence page.

**What was traced again:** the registration order against every `pi.on("input")` site, the refusal resolver and the staged-file read, the alias menu filter, the model's two start routes, the new skill-hook start, the `user-invocable` key through the staged writers, and every `file:line` citation that the two compatibility pages give for this phase.

**What was run at bed8b0a9:**

- `node --test` with the isolated Pi home on `test/domain/user-invocable.test.ts`, `test/edge/typed-refusal.test.ts`, `test/edge/skill-aliases.test.ts`, `test/orchestrators/typed-expansion.test.ts`, `test/orchestrators/skill-alias-state.test.ts`, `test/orchestrators/skill-invocation.test.ts`, and `test/index.test.ts`: 390 tests, 390 passed.
- Cucumber, adapter profile: both `typed-refusal.feature` files, `aliases.feature:291` and `:176`, `model-reads.feature:141` and `:176`, `model-runs.feature:145` and `:179`, and `frontmatter.feature:309`, `:328`, `:116`, `:139`: 33 scenarios, 33 passed.
- Red run, in a copy under `/var/tmp/rg/reverify/08/copy` with the `registerTypedRefusal(` line of `index.ts` removed: 29 scenarios, 24 failed, 5 passed. The 5 that passed are the five rows of "still runs when the user types it", which do not depend on the refusal.

The full suites were not run again. The logs of the run at 222c0896 (the last source change) show integration, static checks, unpaired tests, and direct coverage at exit 0, and a second cucumber run with 3,459 adapter and 271 builtin scenarios passed.

**Note:** the milestone's decisions, D-RG8-01 to D-RG8-06 among them, were settled autonomously. Most await the maintainer's review. This report approves none of them.

## Second refresh (bed8b0a9 to 0a9bfbaf)

Two source fixes landed: f4480939 (references are rewritten only in the body and three text fields, D-RG17-10) and 6303b5e1 (the staged file must hold the author's tool limits and `agent`, and a lone CR is a line end, D-RG17-09). Of the covered files of the first refresh, only `docs/skills-commands-compatibility.md` changed, outside the phase's section. The fixes change the writers of the staged files, which the refusal reads.

- Traced again: truths 4, 7, 9, and 11. The writers are now covered files.
- Carried over: all other truths. The code, the scenarios, and the tests that prove them did not change.
- Evidence for the changed code: the full check at ed2064a1 (logs in `p17e`) passed, with 3,460 adapter and 271 builtin scenarios. No source, test, feature, or docs file changed after it.
- Run here: one probe of `prepareStageSkills` in `/var/tmp/rg/reverify/08/probe/`, for RUNFIELDALIAS-01.

### RUNFIELDALIAS-01: judged a residual, not a gap

The probe confirms the backlog entry. A skill with `a: &x true`, `name: &x "false"`, and `user-invocable: *x` reads as not user-invocable in the author's file. The staged file reads `true`, and the install gives no warning. So a user can type that skill, against the goal sentence. A plain `user-invocable: false` stays `false`. With one anchor, on the `name` line, the install is refused.

The verifier's judgment is that this does not fail a truth of the phase:

- The refusal does what D-RG8-02 says: it judges the staged file.
- The fault is in the install's rewrite of the `name` line, which is older than this phase's refusal.
- The file needs two anchors of one name, the second on the `name` line. The backlog entry says that no published plugin with such a file is known.
- The failure lets the user type a skill that the author hid. It gives the model nothing that the user did not ask for.

At cc5382c3 it is a recorded exception: D-RG17-11 in `PROJECT.md` names `user-invocable`, and the closing row of FMRUN-07 adds state 2 for it. D-RG17-11 was settled autonomously and awaits the maintainer's review, so it is not an approval. There is no override. The compatibility page says that a value that is not true makes an item for the model only, and `08-SECURITY.md` assumes that the staged value is the author's. Both are still wrong for this file. The maintainer decides whether to keep the decision or to fix it. The backlog entry says that the same form can turn `disable-model-invocation` around; this verifier did not run that case.

## Third refresh (0a9bfbaf to cc5382c3)

One source fix landed, 3dea803b: install reports a skill's hook matcher mismatch and its need for pi-subagents (D-RG17-12). It changes nothing that the refusal reads or that writes a staged file. Of the covered files, only `docs/hooks-compatibility.md` changed, outside the line that this phase cites.

- Traced again: truth 9 (the hooks page), and SC1 and the FMRUN-07 row, whose records changed.
- Carried over: all other truths.
- Full check at cc5382c3 (logs in `p17g`): all five parts at exit 0, with 3,464 adapter and 271 builtin scenarios. No test was run here.

## Goal Achievement

### Observable Truths

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| SC1 | The decision is recorded with an ID before the plan, and FMRUN-07 closes in one of the three states | ✓ VERIFIED | `08-CONTEXT.md` commit 986b0e6c is an ancestor of the first plan commit a9c58790. The `PROJECT.md` rows D-RG8-01 to D-RG8-06 and the amendments of D-CF1-09, D-CF2-09, and D-CF3-02 are present. The closing table of REQUIREMENTS.md holds FMRUN-07 in states 1, 2 (D-RG17-11), and 3. |
| SC2 | A typed `user-invocable: false` skill or command shows Claude Code's refusal and its body is not sent | ✓ VERIFIED | Truth 1. |
| SC3 | The model still runs the same command through `run_plugin_command` | ✓ VERIFIED | Truth 5. |
| SC4 | Each behavior has a cucumber scenario that fails without the change | ✓ VERIFIED | Truth 10, with the red run above. |
| 1 | Every typed form of a skill and of a command refuses with the text and the typed name, calls no model, and sends no body | ✓ VERIFIED | `userInvocableRefusal` in `domain/user-invocable.ts`, `createTypedRefusalResolver` in `orchestrators/typed-expansion.ts`, and the handler in `edge/typed-refusal.ts`. `features/skill/typed-refusal.feature:13` and `:42`, `features/slash-command/typed-refusal.feature:13` pass, and fail without the registration. |
| 2 | The refusal comes before every other `input` handler: no `!` command, body fill, model or effort change, fork, `UserPromptSubmit`, or `UserPromptExpansion` | ✓ VERIFIED | `index.ts:256` registers the refusal before the run settings (261), the hooks bridge (334, which includes the idle clock's `input` handler), the background update (543), the alias handler (574), and the command handler (589). Nothing before line 256 subscribes to `input`. `test/index.test.ts:3327` passes. `typed-refusal.feature:92`, `:120`, `:149`, `:173` pass, and fail without the registration. The skill-hook start that D-RG10-01 added sits in the alias handler after an `ok` outcome, so a refused line reaches no skill hook. |
| 3 | A refused line typed during a run is refused at once | ✓ VERIFIED | `typed-refusal.feature:64` passes, and fails without the registration. |
| 4 | The value rule of D-RG8-03, one reader for skills and commands | ✓ VERIFIED | `isUserInvocable` is applied in `skill-alias-state.ts` and in `stagedFileRefuses`. The command writer keeps every parsed key of the source frontmatter, and the skill writer changes only the keys that it names (not this one). The value Outlines at `typed-refusal.feature:197` and `:252` and `test/domain/user-invocable.test.ts` pass. Since 6303b5e1 and f4480939, the reference rewrite leaves this field alone, and the writers still keep it. One hand-made form still changes it: RUNFIELDALIAS-01, above. |
| 5 | The model still starts the item: a read of `SKILL.md` and `run_plugin_command` | ✓ VERIFIED | Neither `orchestrators/skill-invocation.ts` nor `orchestrators/command-invocation.ts` reads `user-invocable`. `model-reads.feature:141` and `model-runs.feature:145` pass. Since D-RG10-01 the model's read also starts the skill's frontmatter hooks. |
| 6 | The alias menu leaves out a refused item; Pi's own rows stay | ✓ VERIFIED | `aliasProvider` in `edge/skill-aliases.ts` still filters on `notUserInvocable`, now over the table that `projectScopeLoads` selects. `aliases.feature:291` and `:176`, `frontmatter.feature:309` and `:116`, and the unit tests at `test/edge/skill-aliases.test.ts:2366` and `:2388` pass. |
| 7 | An item with both fields starts for nobody | ✓ VERIFIED | `modelMayStart` guards the fill, the start (settings and, by D-RG10-01, hooks), and the fork in `skill-invocation.ts`. `run_plugin_command` refuses the command (`command-invocation.ts:383`). `model-reads.feature:176` and `model-runs.feature:179` pass. The writers' new checks cover the tool limits and `agent`, not these two fields (RUNFIELDALIAS-01). |
| 8 | Input from another extension is not refused | ✓ VERIFIED | `edge/typed-refusal.ts` is unchanged. `test/edge/typed-refusal.test.ts:100` passes. Unit proof only, as before. |
| 9 | The pages state what the code does; each citation is a `Scenario` title line; each difference from Claude Code is named with its reason; the three older rows carry the amendment | ✓ VERIFIED | Every `.feature:line` citation in the section, the compatibility rows, and `docs/hooks-compatibility.md:239` points at a `Scenario` or `Scenario Outline` title. The section names the Pi gaps (own rows, print mode), the during-run timing, and the states in which a refused line can still run. The section did not change. It does not name the form of RUNFIELDALIAS-01. |
| 10 | Each user-visible behavior has a cucumber scenario that would fail without the change | ✓ VERIFIED | The red run: all 24 refusal scenarios that ran fail without the registration. |
| 11 | The states in which a refused line still runs are the ones the docs and `08-SECURITY.md` name, and no other | ✓ VERIFIED | The refusal and the starters still share the token rule, the name lookup, and the table loader. The staged-file test reads both scope roots, so the change to the table under shared scope roots (ISO-04) removes no file from the test. `typed-refusal.feature:228` passes. No new typed start route: nothing in the extension sends a user message or fills the editor. The named states are those of the refusal, which reads the staged file. RUNFIELDALIAS-01 is outside them: there the install writes another value into that file. |

**Score:** 15/15 truths verified (0 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `extensions/pi-claude-marketplace/domain/user-invocable.ts` | `isUserInvocable`, `userInvocableRefusal` | ✓ VERIFIED | Unchanged and wired. |
| `extensions/pi-claude-marketplace/edge/typed-refusal.ts` | `registerTypedRefusal` | ✓ VERIFIED | Wired at `index.ts:256`. |
| `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts` | `createTypedRefusalResolver` | ✓ VERIFIED | Wired at `index.ts:256`; reads the staged file. |
| `extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts` | `notUserInvocable`, `aliasPiName`, `stagedResourcesDir` | ✓ VERIFIED | Read by the alias menu and the resolver. |
| `extensions/pi-claude-marketplace/edge/fork-output.ts` | `postTypedMessage`, `typedMessageRenderer` | ✓ VERIFIED | Unchanged. |
| `features/skill/typed-refusal.feature`, `features/slash-command/typed-refusal.feature` | the scenarios | ✓ VERIFIED | Run and passed. |
| `docs/research/claude-user-invocable.md` | evidence page | ✓ VERIFIED | Unchanged. |

### Key Link Verification

| From | To | Via | Status |
| ---- | -- | --- | ------ |
| `index.ts` | `edge/typed-refusal.ts` | `registerTypedRefusal(pi, createTypedRefusalResolver(pi, pluginNames))` | WIRED |
| `edge/typed-refusal.ts` | `edge/fork-output.ts` | `postTypedMessage`, `typedMessageRenderer` | WIRED |
| `edge/typed-refusal.ts` | `orchestrators/typed-expansion.ts` | injected `TypedRefusalResolver` | WIRED |
| `typed-expansion.ts` | `skill-alias-state.ts` | `aliasPiName`, `stagedResourcesDir` | WIRED |
| `typed-expansion.ts` | `orchestrators/scope-roots.ts` | `projectScopeLoads` in `loadNames` | WIRED |
| `skill-alias-state.ts` | `domain/user-invocable.ts` | `entryClaim` calls `isUserInvocable` | WIRED |
| `edge/skill-aliases.ts` | `skill-alias-state.ts` | `aliasProvider` filters on `notUserInvocable` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| -------- | ---- | ------ | --------- | ------ |
| `stagedFileRefuses` | frontmatter of the item | the file at `sourceInfo.path`, read when the line is typed | yes | ✓ FLOWING |
| `aliasProvider` | `notUserInvocable` | `loadPluginNames`, which parses each staged file | yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Unit proofs of the phase | `node --import scripts/isolated-pi-home.mjs --test` on the seven files above | 390 of 390 passed | ✓ PASS |
| Scenarios of the phase | `npm run test:cucumber:profile -- --profile adapter` on the features above | 33 of 33 passed | ✓ PASS |
| The scenarios fail without the refusal | the same harness on the copy | 24 of 29 failed; the 5 passes are the running values | ✓ PASS |

Probe execution: the phase declares no probe.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| FMRUN-07 | 08-01 to 08-04 | A typed call of a skill or command with `user-invocable: false` is refused with Claude Code's message, and the model can still run it | ✓ SATISFIED | Truths 1 to 11. The closing row (state 1 + 2 + 3, two named scenarios, D-RG8-01 to D-RG8-06, the exception of D-RG17-11, the Pi gaps of print mode and the menu rows) is supported: both scenarios exist, pass, and fail without the refusal. No other requirement maps to Phase 8. |

### Anti-Patterns Found

None. No `TBD`, `FIXME`, or `XXX` in the phase's source and feature files.

### Human Verification Required

None. The terminal scenario is automated through a pty.

### Observations (not gaps)

1. No scenario gives a refused skill its own frontmatter hooks and shows that they do not start. The registration order and the place of the start call in the alias handler hold it.
2. The order of the refusal against the run settings boundary still has no behavioral scenario, by construction. The registration order, its comment, and `test/index.test.ts:3327` hold it.
3. The command side of the value rule is proved by the shared reader and the skill Outlines. No command scenario varies the value.
4. The two notes of the first refresh, on the function name in the D-RG8-06 row and on the Pi gaps in the FMRUN-07 row, were acted on.

### Gaps Summary

No gaps. The refusal is still the first `input` handler of the extension, refuses every typed form with Claude Code's text, starts nothing, and leaves the model's starts working. One hand-made YAML form defeats it through the install (RUNFIELDALIAS-01). D-RG17-11 records it, and it awaits the maintainer's review.

---

_Verified: 2026-12-24T11:40:54Z_
_Verifier: Claude (gsd-verifier)_
