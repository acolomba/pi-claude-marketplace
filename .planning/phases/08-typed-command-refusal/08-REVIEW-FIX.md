---
phase: 08-typed-command-refusal
fixed_at: 2026-12-19T00:00:00Z
review_path: .planning/phases/08-typed-command-refusal/08-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 5
skipped: 2
status: partial
---

# Phase 08: Code Review Fix Report

**Fixed at:** 2026-12-19
**Source review:** .planning/phases/08-typed-command-refusal/08-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 7 (WR-01, WR-02, WR-03, IN-01, IN-02, IN-03, IN-04)
- Fixed: 5 (WR-01, WR-02, WR-03, IN-01, IN-02)
- Skipped: 2 (IN-03 and IN-04, by the orchestrator's ruling)

The fixer worked in the main checkout of the worktree on `features/runtime-gaps`, as the brief directs. It made no nested git worktree and no recovery sentinel, although `.planning/config.json` sets `use_worktrees` to true. Every check below ran in that checkout. The orchestrator runs `npm run check` after the fixer returns.

## Fixed Issues

### WR-01: A scope whose state.json is of another generation (GEN-02) is left out of the table, so its refused `/skill:` and template lines run

**Disposition:** fixed: requires human verification (the refusal now decides from a different source).
**Commit:** `b633ae99` (code, unit cases, scenario), `f90d25f5` (docs and records, shared with WR-02).
**Files:** `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts`, `extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts`, `test/orchestrators/typed-expansion.test.ts`, `features/skill/typed-refusal.feature`.
**Applied fix:** The refusal resolver no longer reads `notUserInvocable` from the session table. When a line is typed, it finds the item that the line starts: the listed skill or template, or for an alias the command that the alias names, with the source of the target's kind. It checks that the item's file lies under the staged `resources/skills` or `resources/prompts` of the user scope or of the project scope (`liesUnder` over `stagedResourcesDir`). Then it reads the file with the injected `readFile`, parses it with `parseFrontmatter`, and refuses when `isUserInvocable` is false. A file that cannot be read refuses nothing and writes one debug line, tag `skills`. The table is still read for the alias names. `notUserInvocable` stays in the table for the alias menu.
**Proof:** the unit cases in `test/orchestrators/typed-expansion.test.ts` (46 pass, direct coverage 100%), and the scenario `features/skill/typed-refusal.feature:228`. Red record on the old code: the scenario failed at `When the user prompts "/skill:demo-quiet"` with `the model was called past the end of its script` (actual `['call 1']`), so the refused line ran. Green on the new code: the adapter profile ran `features/skill/typed-refusal.feature`, `features/skill/aliases.feature`, `features/skill/frontmatter.feature`, `features/slash-command/typed-refusal.feature`, and `features/slash-command/aliases.feature`, 73 scenarios passed. The builtin profile runs none of these scenarios, because of its tag filter.
**Alias check (ruling e):** with no table, the alias handler returns `continue`, and the command handler acts only on a template that Pi lists under the exact token name. So an alias token starts nothing when the table is missing, and Pi sends the line to the model as text. This is not a new finding.

### WR-02: The docs and D-RG8-02/D-RG8-03 present a choice as "cannot fail closed", and claim an abort that the session-cached table does not give

**Disposition:** fixed.
**Commit:** `f90d25f5`.
**Files:** `docs/skills-commands-compatibility.md`, `docs/research/claude-user-invocable.md`, `.planning/PROJECT.md` (D-RG8-02 amended "(amended 2026-12-19 after the code review: the refusal reads the staged file)", D-RG8-03 sentence on the abort rewritten), `.planning/codebase/ARCHITECTURE.md`.
**Applied fix:** The docs and rows now say that the refusal reads the staged file when the line is typed, name the one state in which a refused line still runs (below), and say that the alias menu follows the table until `/reload`. The guide cites `features/skill/typed-refusal.feature:228`.
**Proof:** documentation only. The cited scenario is the WR-01 scenario above.

### WR-03: The docs say the model "can still read its file" for a skill that sets both fields, but that read also starts the skill's run settings and, with `context: fork`, a fork

**Disposition:** fixed: requires human verification (a new decision, D-RG8-06, settled autonomously).
**Commit:** `9233674e` (code, unit cases, scenario), `2fb27ffe` (docs and records).
**Files:** `extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts`, `test/orchestrators/skill-invocation.test.ts`, `features/skill/model-reads.feature`, `docs/skills-commands-compatibility.md`, `docs/research/claude-user-invocable.md`, `.planning/PROJECT.md` (D-RG8-04 row, new D-RG8-06 row, footer), `.planning/phases/08-typed-command-refusal/08-CONTEXT.md` (D-RG8-06), `.planning/codebase/ARCHITECTURE.md`.
**Pre-check (ruling a):** no scenario, unit test, or decision row pins a filled read, run settings, or a fork for a model's read of a skill with `disable-model-invocation: true`. The degraded skill that install writes for a frontmatter it cannot parse (SKILL-01, D-86-02) carries `disable-model-invocation: true`. No scenario pins a filled read of such a skill, so the change goes ahead. Its effect: a model's read of a degraded skill now gets the plain file.
**Applied fix:** A private `modelMayStart` (`frontmatter["disable-model-invocation"] !== true`) guards `fillSkillRead` and `stagedSkillFork`, through their shared `filledRead`, and `stagedSkillSettings`. The change could not sit in the one test `stagedSkillName`: that test is synchronous and reads only the path, and `judgeSkillCall` in `start-limits.ts` uses it for the `Skill` tool limit. So the three readers each apply the guard to the frontmatter they already read. A typed start of a skill with only `disable-model-invocation: true` runs as before.
**Proof:** unit cases in `test/orchestrators/skill-invocation.test.ts` (106 pass, direct coverage 100%): the fill keeps the plain file for `true` and fills for the string `"true"`, the fork and the settings give nothing, and a typed start still runs with its settings and its fork. Scenario `features/skill/model-reads.feature:176`. Red record on the old code: the read result showed `Session {uuid}.` where the scenario expects `Session ${CLAUDE_SESSION_ID}.`, and the write gave `write failed: Permission to use Write has been denied.` where the scenario expects `write returned: Successfully wrote to notes.txt`. So the old read filled the file and opened the skill's `disallowed-tools` limit. Green on the new code, and the adapter profile ran `features/skill/model-reads.feature`, `frontmatter.feature`, `fork.feature`, `run-effort.feature`, `run-tool-limits.feature`, `run-model.feature`, and `invocation.feature`: 143 scenarios passed. `features/skill/frontmatter.feature:278` keeps the guard that a typed start with only `disable-model-invocation: true` runs.

### IN-01: The order relative to the run settings boundary is held only by code order; the unit test that would hold it needs no seam

**Disposition:** fixed.
**Commit:** `2afe7a02`.
**Files:** `test/index.test.ts`.
**Applied fix:** `loadExtension` returns the capture of the `input` listener registered first ("typed refusal input"). The new case calls it with `{ type: "input", source: "interactive", text: "/x" }`, expects exactly one `pi.getCommands()` call that returns `{ name: "x", source: "extension" }`, and expects `{ action: "continue" }`. The capture is returned whole, and the case checks it, because one more `undefined` test in `loadExtension` raised its cyclomatic complexity to 21, above fallow's limit of 20 (the first commit attempt failed the hook on it).
**Proof:** the case passes. Red record: with `registerTypedRefusal` moved after `registerRunSettingsEarly` in `index.ts` (temporarily, then restored), the case failed with `There are unmet expectations: ... getCommands()`. Direct coverage of the `index.ts` pair is 100%.

### IN-02: The refusal step does not check the turn's notices

**Disposition:** fixed.
**Commit:** `d7cc18b1`.
**Files:** `features/step_definitions/skill/typed-refusal.steps.ts`.
**Applied fix:** The step also collects the `claude-plugin` entries that the turn appended and compares them with an empty list, in the same `deepStrictEqual` as the model calls and the messages.
**Proof:** all 14 scenarios that use the step pass on the adapter profile (the 14 scenario lines, some of them outlines, gave 22 scenarios, all passed). No red record: the step is a stricter check, and no scenario gave a notice in a refused turn.

## Skipped Issues

### IN-03: The fork's post-failure debug line moved from `[fork]` to `[skills]`

**File:** `extensions/pi-claude-marketplace/edge/fork-output.ts:77`, `:128`
**Reason:** skipped by the orchestrator's ruling: the debug tag is recorded (scratchpad 8.13).
**Original issue:** the fork's post-failure debug line uses `[skills]` while the other fork lines of the module use `[fork]`.

### IN-04: A refusal whose post throws is handled silently

**File:** `extensions/pi-claude-marketplace/edge/typed-refusal.ts:51-56`
**Reason:** skipped by the orchestrator's ruling: a post that throws means the session is gone, and handling the line silently is the fail-closed answer.
**Original issue:** when the refusal message post throws, the line is handled with no message.

## Questionable decisions

- The project scope's staged files are judged whether or not Pi trusts the project, so an untrusted project's refused skill now gets the refusal text rather than Pi's untrusted-project answer.
- `liesUnder`, reused from `orchestrators/plugin/dependency-declaration-read.ts`, does not test for an absolute relative path; on Windows a file on another drive reads as inside the root, so its file is read and judged. That can only add a refusal (fails closed).
- The plugin names table is still loaded for a token that is not an alias, because the resolver reads it before it knows the token's kind.
- The alias target lookup asks for the command with the source of the target's kind (`skill` or `prompt`), stricter than "source skill or prompt".
- The `Skill` tool limit (`judgeSkillCall`) still judges a read of a skill with `disable-model-invocation: true` as a skill start, because `stagedSkillName` reads no file; it refuses more, never less.
- A model's read of the degraded skill that install writes for a frontmatter it cannot parse now gets the plain file, because that skill carries `disable-model-invocation: true`.
- The WR-03 scenario has two `When` steps (the refused typed line, then the model's read), as `features/skill/model-reads.feature:141` does.
- D-RG8-06 is a new decision row, settled autonomously after the code review and pending the maintainer's review.

## Paths on which a refused line still runs

- The refusal's read of the staged file fails at the moment the line is typed (the file is missing or cannot be read), and the start's own read a moment later succeeds. The refusal writes one `skills` debug line in that case.
- No other path was found. Two related states refuse the line but show it: an alias whose file changed to not user-invocable still shows in the alias menu until `/reload` (the menu follows the table), and print mode shows no refusal text (a Pi gap), though the line is still refused.

---

_Fixed: 2026-12-19_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
