---
phase: 07-skill-and-command-model
verified: 2026-12-19T00:00:00Z
status: passed
score: 11/11 must-haves verified
covered_files:
  - ".planning/phases/07-skill-and-command-model/07-01-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-01-SUMMARY.md"
  - ".planning/phases/07-skill-and-command-model/07-02-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-02-SUMMARY.md"
  - ".planning/phases/07-skill-and-command-model/07-03-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-03-SUMMARY.md"
  - ".planning/phases/07-skill-and-command-model/07-04-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-04-SUMMARY.md"
  - ".planning/phases/07-skill-and-command-model/07-05-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-05-SUMMARY.md"
  - ".planning/phases/07-skill-and-command-model/07-06-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-06-SUMMARY.md"
  - ".planning/phases/07-skill-and-command-model/07-07-PLAN.md"
  - ".planning/phases/07-skill-and-command-model/07-07-SUMMARY.md"
  - "docs/hooks-compatibility.md"
  - "docs/research/claude-skill-model.md"
  - "docs/skills-commands-compatibility.md"
  - "extensions/pi-claude-marketplace/bridges/agents/convert.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/discover.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/types.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts"
  - "extensions/pi-claude-marketplace/domain/claude-model.ts"
  - "extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/run-settings.ts"
  - "extensions/pi-claude-marketplace/edge/command-invocation.ts"
  - "extensions/pi-claude-marketplace/edge/command-tool.ts"
  - "extensions/pi-claude-marketplace/edge/run-model.ts"
  - "extensions/pi-claude-marketplace/edge/run-settings.ts"
  - "extensions/pi-claude-marketplace/edge/skill-aliases.ts"
  - "extensions/pi-claude-marketplace/edge/skill-read.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts"
  - "extensions/pi-claude-marketplace/shared/own-model-switch.ts"
  - "features/hook/model-switch.feature"
  - "features/skill/frontmatter.feature"
  - "features/skill/run-model.feature"
  - "features/slash-command/frontmatter.feature"
  - "features/slash-command/manifest-forms.feature"
  - "features/slash-command/run-model.feature"
  - "test/bridges/hooks/model-switch.test.ts"
  - "test/domain/claude-model.test.ts"
  - "test/edge/run-model.test.ts"
  - "test/orchestrators/run-settings/run-entry.test.ts"
  - "test/orchestrators/run-settings/run-record.test.ts"
  - "test/shared/own-model-switch.test.ts"
covered_digest: "v4:sha256:39cf7956c92c8bd084b94ff30329738a0a97d3aa41e9ca1f0afbbb2c627b478d"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 7: Skill and Command Model Verification Report

**Phase Goal:** If the maintainer accepts it, a skill or command that the user types and whose frontmatter sets `model` runs on that model, and the session gets its own model back when the run ends.
**Verified:** 2026-12-19, at HEAD 8d2c0c4d of `features/runtime-gaps`
**Status:** passed
**Re-verification:** No, initial verification

How this was verified: by reading the code, the scenarios' steps, the unit case titles, and the docs, and by `git diff`. No npm script, test, cucumber run, eslint, tsc, or fallow ran, because the orchestrator's full check was running in this worktree. The runtime evidence is therefore the orchestrator's: a full `npm run check` at rc 0 after plan 07-07, after the first fix pass, and after the second fix pass (2,836 adapter and 257 builtin scenarios, 448 direct coverage records); and the fixer's runs at code commit e9f63894 (259 of 259 unit cases, 59 of 59 scenarios of the three model feature files). `git diff e9f63894 HEAD` over `extensions`, `test`, and `features` touches only comment lines (3 files, 13 insertions, 6 deletions). The full check of the tree after the third fix pass was not finished when this report was written and is not claimed here.

## Goal Achievement

### Observable Truths

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1 | A typed skill and a typed command with `model` run every model call of the run on the mapped model, and the next prompt runs on the session's model (ROADMAP SC2, check 1) | VERIFIED | Typed paths pass the resolved target to `record.expect` (`edge/skill-aliases.ts:235-256`, `edge/command-invocation.ts:135-150`). `messageStarted` matches the pending start at `message_start` and awaits `typedStart` (`run-record.ts:387-429, 568-575`), which reads model and level first, appends the open entry, switches through the guarded `switchModel`, then applies the effort clamped against the target. `settle` at `agent_settled` awaits `closeRecord` and `switchBack`, then sets the level (`run-record.ts:485-498, 545-562`). Scenarios: `features/skill/run-model.feature:7` (calls 1 and 2 on `faux/claude-haiku-5-5`, a tool round trip between), `:36` (call 3 on `faux/faux-1`), `:66` (model plus effort the model lacks: nearest lower level, level back), `:349` (line rewritten by another extension, opened at `before_agent_start`); `features/slash-command/run-model.feature:35` (typed command, two calls). The unit cases of `run-record.test.ts` (96 cases; e.g. lines 1207, 1224, 1321, 1339) pin order: model before level, back before level. |
| 2 | A skill or command that the model starts never switches the session (SC3, check 2) | VERIFIED | `registerSkillReadFill` and `registerCommandTool` take `Pick<RunRecord, "start">`, which ignores `settings.model` (`run-record.ts:285-319`: `start` never calls `setModel`); `resolveRunModel` runs there only for a fork (`edge/skill-read.ts:143`, `edge/command-tool.ts:166`). Scenarios: `features/skill/run-model.feature:99` (model reads a skill with `model: haiku`: calls 1 and 2 on `faux/faux-1`), `features/slash-command/run-model.feature:7` (`run_plugin_command`: both calls on `faux/faux-1`). Fork cases that the model starts: `run-model.feature:552` (child on haiku, session unchanged), `slash-command/run-model.feature:124`. |
| 3 | The name rule of D-RG7-02 and the warning for a value that cannot run (SC2, check 3) | VERIFIED | `domain/claude-model.ts:202-231`: trims; `inherit`/empty/non-string give no model; exact `provider/id` first; `[1m]` strip; the alias table and `claude-` ids; only candidates with a key count, ranked by session provider, exact id, id ending in the name, session id prefix, registry order; `default` and unknown give `unknown`; keyless-only gives `no-key`. The resolver reads only `ctx.model`, `getAll()`, `getAvailable()` (`edge/run-model.ts:56-60`; no key read, no network). The warning is one `diagnostic` notice through `notifyDiagnostic`, header `The skill|command <typed> runs on this session's model.`, line from `shownValue` (JSON-quoted, cut at 64, control characters as code points) (`edge/run-model.ts:28-32, 68-81`). Scenarios: `skill/run-model.feature:376` (`banana`, effort `high` still applies, call on `faux/faux-1`), `:410` (keyless provider: "No provider with a key offers the model "opus"."), `slash-command/run-model.feature:63`. Unit-only and recorded as such in `07-VALIDATION.md` with reasons: the rank order across providers, the 64-character cut, `default`. |
| 4 | The ends: Escape, a failed run, a crash and the next start, a user's pick during the run (the pick stays), a second typed start (check 4, SC2 "every way the run can end") | VERIFIED | Escape and failed run go through the same `agent_settled` `settle`. Crash: the open entry names `restoreModel` and `model` before the switch (`run-record.ts:189-202, 404`), `sessionStarted` heals the model first through the keyed lookup and then the level (`run-record.ts:638-655`, `edge/run-settings.ts:112-119`, registered before the hooks bridge); `run-entry.ts` validates the entry with typebox and takes only the last entry. User's pick: `modelSelected` marks `modelLeft` and `lastPick`, `closeRecord` switches nothing back (`run-record.ts:603-635, 551`), and a pick that lands inside a switch is followed (`followPicks`). Second typed start: `restoreModel` stays `lastPick ?? first restore model` (`run-record.ts:399-402`). Scenarios: `:128` (second skill steered in: ends on `faux/faux-1`), `:168` (pick of opus stays, level back to `low`), `:205` (user's level stays), `:237` (pick, then the skill's model: the skill's model stays), `:267` (killed Pi: continues on `faux/faux-1`), `:293` (Escape), `:321` (400 error). Unit-only with reasons in `07-VALIDATION.md`: picks that land inside Pi's own `setModel`, failed switches, `/new`, a heal whose model is gone, a close that fails at the run start. |
| 5 | The extension's own switches run no `PostModelSwitch` hook, and a user's switch still does (SC3, check 5) | VERIFIED | One `OwnModelSwitches` per load, made in `index.ts:182-183`, passed to `createRunRecord` and to `registerHooksBridge` as `ownModelSwitches` (`index.ts:277`, `event-router.ts:988, 2091`). Every `pi.setModel` of the record (start, return, heal, follow of a pick) goes through `switchModel`, which holds the target in the mark from before the call to a `finally` (`run-record.ts:324-340`). `modelSelectHandlerFor` returns before it empties the hook slot when `isOwn(event.model)` (`bridges/hooks/model-switch.ts:278-280`). The mark holds targets, not a flag (`shared/own-model-switch.ts`). Scenarios: `features/hook/model-switch.feature:253` (no hook context reaches the next request; the call after is on `faux-1`), `:286` (a user's switch to opus during the run still records a `PostModelSwitch` run with `from`/`to` models and source `sdk`). Unit: `test/bridges/hooks/model-switch.test.ts:868` (own switch keeps the user's slot). |
| 6 | A fork's child runs on the skill's model in both lanes, and the session's model does not change (check 6) | VERIFIED | `childDefinition` writes `<provider>/<id>` of the resolved model into the fork's own runtime agent definition for both the waiting and the background lane (`orchestrators/fork/run-fork.ts:266-278, 621, 642`); only a model of Pi's registry with a key reaches it, never the author's text. Typed forks pass `model` through `runTypedFork` and resolve once (`skill-aliases.ts:254-274`, `command-invocation.ts:148-168`); a fork that ends in the session runs the inline callback with the same target (R9). Scenarios: `skill/run-model.feature:440` (waiting child on `faux/claude-haiku-5-5`, session on `faux-1`, no `claude-run-settings` entry), `:473` (no pi-subagents: runs in the session on haiku, session back on `faux-1`), `:505` (background launch: the stand-in received the model), `:535` (`@mcp`, a real pi-subagents background child: its provider requests name `claude-haiku-5-5`, the main pi `scripted`; `features/lib/real-subagent-child.ts` answers 400 to any undeclared model; `07-VALIDATION.md:117` records the path `scenario`), `:552` (the model's read of a forking skill), `slash-command/run-model.feature:92, 124`. |
| 7 | A command map entry's `model` is staged and runs the command (check 7, R10) | VERIFIED | `bridges/commands/discover.ts:522-526` carries `model` from the map entry; `staged-command.ts:211-216` writes it over the source's `model` in the staged frontmatter; `frontmatterWithManifestModel` has no match in `extensions/`. Scenario `features/slash-command/manifest-forms.feature:699` (map `model: opus`, call 1 on `faux/claude-opus-5-5`). The docs state the limit for a command that an earlier release installed (reinstall or update; `docs/skills-commands-compatibility.md:278`). |
| 8 | The docs state what the code does, each Status citation points at a scenario, each difference is named with its reason (check 8, plan 07-07) | VERIFIED | Every `features/...feature:N` citation of `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md` was checked by reading line N of the cited file: each is a `Scenario:` title line, none is missing a file. All 19 scenarios of `skill/run-model.feature` and all 5 of `slash-command/run-model.feature` are cited by the `model` Status row, plus `manifest-forms.feature:699`, `hook/model-switch.feature:253, 286`, `skill/frontmatter.feature:76`, `slash-command/frontmatter.feature:55`. The Model section matches the code (names rule, warning text, costs, second typed start, pick of the current model, fork, hooks, earlier-release commands). Differences carry a reason: second typed start = Pi gap (D-RG7-04); a pick of the current model not seen = Pi gap (D-RG7-05); a value that cannot run = project decision (D-RG7-03); `default` and the fork rules = D-RG7-02 and D-RG7-06. No machine path in the three docs. `docs/research/claude-skill-model.md` exists with sections "What this extension does", "Where this extension departs", "Not verified". The `Not proven by a scenario` list matches `07-VALIDATION.md`'s "Behaviors with no scenario" table, which gives a reason per row. |
| 9 | FMRUN-05 is complete in REQUIREMENTS.md and nothing of it is silently left out (check 9, SC1) | VERIFIED | `.planning/REQUIREMENTS.md` marks `FMRUN-05` `[x]` and its traceability row `Phase 7 / Complete`; `FMRUN-08` stays `[ ]` and `Phase 17 / Pending`. The three parts of FMRUN-05 are each decided and recorded: the rule from Claude Code's names to Pi models (D-RG7-02), the return of the session's model (D-RG7-04), and "whether the extension's own switch fires PostModelSwitch" (D-RG7-05, no). `.planning/PROJECT.md` holds D-RG7-01 to D-RG7-07, each marked settled autonomously and pending the maintainer's review, with the rulings folded in (D-RG7-04 carries the CR-01 and WR-06 amendments) and four `Amended by D-RG7-07` notes (D-CF1-05, D-CF3-09, D-RG5-06, D-RG6-07). The decision is recorded before the plans, as SC1 asks. |
| 10 | Install no longer warns that `model` is dropped, and nothing else about install changed beyond that (SC4 first half, FMRUN-08 install part) | VERIFIED | `domain/invocation-frontmatter.ts:15-21`: `UNHONORED_FIELDS` is `hooks`, `paths` only. Scenarios `features/skill/frontmatter.feature:76` and `slash-command/frontmatter.feature:55` set `model: opus` among the unhonored fields and expect the line `dropped fields: paths, hooks`. Install says nothing about a value the user cannot run (the warning is at the run). FMRUN-08 stays open for Phase 17, as ROADMAP and REQUIREMENTS say. |
| 11 | Each behavior of the phase has a scenario that fails without the change, or a recorded reason why only unit tests can prove it (SC4 second half) | VERIFIED | The scenarios named in truths 1 to 10 cover the typed switch and return, the model's start, the warning (unknown and keyless), the ends (Escape, error, crash, pick, level pick, second start, rewritten line), the hooks pair, the fork in the three lanes, the command map, and install. Each unit-only behavior is listed in `07-VALIDATION.md` with a harness limit or a duplicate-path reason. |

**Score:** 11/11 truths verified (0 present, behavior-unverified).

ROADMAP success criteria map: SC1 = truth 9; SC2 = truths 1, 3, 4; SC3 = truths 2, 5; SC4 = truths 10, 11.

### Amendments between the plans' words and the code

The code at HEAD follows `07-CONTEXT.md` as amended on 2026-12-19, and these must-have words of the plans differ from it for that reason:

- 07-01 truth R4 ("the level from before the run when the current level is still the one the record set, else the level the user chose") is amended by CR-01: after a user's pick of another model, Pi sets a level for the picked model, the record takes that level as the level it set, and the level from before the run comes back while the level is still that one (`run-record.ts:496`, `followPicks`). Scenario `skill/run-model.feature:168` pins it.
- 07-02 truth "the session ends on the model from before the run" is amended by WR-06: the model to give back is the session's model as the user last set it, the model from before the run or the user's last pick (`run-record.ts:399-402`). Scenario `:237` pins it.
- 07-01 truth "in the tree of this plan ... " statements (no warning yet, no heal of the model yet) were true only inside their wave and are superseded by 07-02 and 07-04.
- The third fix pass removed `record.opened` and `closing.clear()` (IN-15, IN-11); the first typed start's current model is now the base for the model to give back, which differs from the plan text "the model that the session had when the record opened" only in a state that Pi 1.9.1 cannot produce (`07-REVIEW-FIX.md`).

### Required Artifacts

| Artifact | Status | Details |
| -------- | ------ | ------- |
| `domain/claude-model.ts` | VERIFIED | 231 lines; exports `aliasModel`, `fullModelId`, `resolveClaudeModel`, `ModelSnapshot`, `ModelChoice`, `ModelRef`; the agents bridge imports `aliasModel` and `fullModelId` (`bridges/agents/convert.ts:15, 267`); `MODEL_MAP` has no other reader. |
| `shared/own-model-switch.ts` | VERIFIED | `createOwnModelSwitches` made once in `index.ts`, read by the record and the hooks bridge; no module-level mark. |
| `edge/run-model.ts` | VERIFIED | `resolveRunModel` called from the four start edges (typed skill, typed command, model's read, `run_plugin_command`). |
| `orchestrators/run-settings/run-record.ts` | VERIFIED | 657 lines; typed start, return, heal, pick follow. |
| `orchestrators/run-settings/run-entry.ts` | VERIFIED | optional `restoreModel` and `model`, `additionalProperties: false`, last entry only. |
| `bridges/hooks/model-switch.ts` | VERIFIED | `isOwn` skip after the generation check, before the slot is emptied. |
| `features/skill/run-model.feature`, `features/slash-command/run-model.feature` | VERIFIED | 19 and 5 scenarios, steps read, none a title-only stub. |
| `docs/research/claude-skill-model.md`, `docs/skills-commands-compatibility.md#model`, `docs/hooks-compatibility.md` | VERIFIED | see truth 8. |
| Unit pairs `claude-model`, `own-model-switch`, `run-model`, `run-record`, `run-entry`, `model-switch` | VERIFIED | exist; `run-record.test.ts` has 96 cases whose titles cover the picks, closes, heal, and run-start orders. |

### Key Link Verification

| From | To | Status | Details |
| ---- | -- | ------ | ------- |
| `edge/skill-aliases.ts`, `edge/command-invocation.ts` | `edge/run-model.ts` -> `record.expect(text, settings, target)` | WIRED | lines 254 and 148; the target travels in `inline(model)`. |
| `edge/run-settings.ts` | `run-record.ts` | WIRED | awaited `messageStarted`, `runStarting`, `settle(ctx.model)`, `sessionStarted(..., keyedModel)`; `modelSelected(event.model)`. |
| `index.ts` | own mark -> record and hooks bridge | WIRED | `index.ts:182-183, 277`. |
| `edge/run-model.ts` | `run-fork.ts` `ForkStart.model` | WIRED | `run-fork.ts:131, 274`. |
| `edge/command-invocation` / `bridges/commands/staged-command.ts` | map `model` -> staged frontmatter -> run settings | WIRED | `discover.ts:522`, `staged-command.ts:211`, `domain/run-settings.ts` reads `model`. |

### Data-Flow Trace (Level 4)

`settings.model` flows from the staged frontmatter (`runSettingsOf`, trimmed string) to `resolveRunModel`, which reads the live registry, to `PendingStart.target`, to `pi.setModel`; for a fork it flows to the registered definition's `model` (`<provider>/<id>`). The scenario steps read the model of each provider call (`the model calls run on these models`), so the flow is observed at the provider, not only in memory. FLOWING.

### Behavioral Spot-Checks and Probes

Skipped by rule: no test, cucumber, or npm script may run while the orchestrator's check runs. The evidence is the orchestrator's check results and the fixer's runs named above. No probe is declared by the phase.

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
| ----------- | ------------ | ------ | -------- |
| FMRUN-05 | 07-01 to 07-07 | SATISFIED | truths 1 to 11; marked complete in REQUIREMENTS.md |
| FMRUN-08 (install part) | 07-07 | PART DONE, stays open on purpose | truth 10; the rest closes in Phase 17 (ROADMAP and REQUIREMENTS carry it) |

No orphaned requirement: REQUIREMENTS.md maps only FMRUN-05 to Phase 7.

### Anti-Patterns Found

No `TBD`, `FIXME`, or `XXX` marker in the phase's source files (the files above were read; the record, resolver, and edge code have none). No stub, empty handler, or hardcoded empty data on a rendered path. No `console.*` or direct notify call: the warning goes through `notifyDiagnostic`.

### Notes that block nothing

- INFO (added by the orchestrator after the report): the full `npm run check` of the tree after the third fix pass, at 8d2c0c4d, ended with exit code 0: 2,836 scenarios under the adapter profile, 257 under the builtin profile, and 448 direct coverage records.
- INFO: `07-REVIEW-FIX.md` leaves one refactor idea (IN-16, a `giveBack` field) undone on purpose; no behavior depends on it.
- INFO: a switch of the user to the very model that the extension's own switch is going to, during that switch, cannot be told from the own switch and runs no hook. This is recorded in `docs/skills-commands-compatibility.md` ("Not proven by a scenario") and D-RG7-05 as a Pi gap.
- INFO: since the third fix pass, `sessionStarted` no longer clears `closing`, so a close that never ends (a `pi.setModel` that never resolves) would hold up the next run's close. This needs a hung Pi call; the unit and docs treat Pi 1.9.1 as not producing it. Not a goal gap.
- INFO: the line of the docs on a fork with no skill model (the agent's model, then `subagents.defaultModel`, then the session's) has no "Reason:" label of its own; the recorded decision D-RG7-06 covers it and the `A fork` heading cites it.
- The five accepted risks of `07-SECURITY.md` and decisions D-RG7-01 to D-RG7-07 wait for the maintainer's review. That is recorded in PROJECT.md and is not a gap of this phase.

### Human Verification Required

None. Every behavior has a scenario that runs the real extension under Pi's real loader with a scripted provider, or a unit case with a recorded reason. The background child is proven by a scenario with a real pi-subagents child, so no manual check and no ROADMAP line is needed.

### Gaps Summary

None. Deferrals: none created by this phase. FMRUN-08 was already carried by Phase 17 in ROADMAP.md and REQUIREMENTS.md before this phase and stays there.

---

_Verified: 2026-12-19_
_Verifier: Claude (gsd-verifier)_
