---
phase: 08-typed-command-refusal
reviewed: 2026-12-19T00:00:00Z
depth: standard
files_reviewed: 34
files_reviewed_list:
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/hooks-compatibility.md
  - docs/prd/parity-gaps-prd.md
  - docs/research/claude-user-invocable.md
  - docs/research/parity-gaps/skills-commands.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/user-invocable.ts
  - extensions/pi-claude-marketplace/edge/fork-output.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/typed-refusal.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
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
  - test/edge/fork-output.test.ts
  - test/edge/skill-aliases.test.ts
  - test/edge/skill-read.test.ts
  - test/edge/typed-refusal.test.ts
  - test/index.test.ts
  - test/orchestrators/run-settings/tool-call-doubles.ts
  - test/orchestrators/skill-alias-state.test.ts
  - test/orchestrators/typed-expansion.test.ts
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
  necessity: 0
status: issues_found
---

# Phase 8: Code Review Report

**Reviewed:** 2026-12-19
**Depth:** standard
**Files Reviewed:** 34
**Status:** issues_found

## Summary

Scope: `git diff a9c58790..HEAD` over the 34 listed files. The changed modules were read whole where they touch shared state (`skill-alias-state.ts`, `typed-expansion.ts`, `skill-aliases.ts`, `fork-output.ts`, `index.ts`). Pi 1.9.1's `prompt`, `_preparePrompt`, `_queueUserInput`, `_expandSkillCommand`, `expandPromptTemplate`, and `parseFrontmatter` were read in `node_modules` to check the token rules. No npm script, test, or linter was run.

What holds:

- NFR-2: the handler in `edge/typed-refusal.ts` cannot throw or reject. `resolve` (which calls `pi.getCommands()` and the table load) is awaited inside the `try`. `postTypedMessage` catches its own throw. Nothing else in the handler can throw.
- `handled` is returned only after a refusal. An `extension` line, a line with no token, an SK-6 token, an unknown token, and an unloadable table all give `continue`.
- The handler is the first `input` registration of the factory. Nothing created before it (`createRunRecord`, `createForkRunner`, `createSubagentBus`, `createMcpStatusTracker`) registers an `input` handler. The resolver reads only `pi.getCommands()` and the cached table, so nothing of the refused item is filled or run.
- Token rules agree. The refusal's `SLASH_TOKEN` (`^\/(\S+)`) matches the alias handler's regex, `splitSlashLine` in `edge/command-invocation.ts`, and Pi's `expandPromptTemplate`. Pi's `_expandSkillCommand` splits only on a space. A tab or a newline after the token therefore makes Pi pass the line through, while the extension's own alias handler still runs it. The refusal refuses that line too, which is correct.
- `createTypedExpansionResolver` behaves the same for every line that is not refused. `namedItem` keeps the old order (template, then a non-`skill:` alias, then a listed `skill:`). `namedExpansion` passes the same `piName` to `listedExpansion` (the token for a template, the token without `skill:` for a skill). The expansion and the refusal share `namedItem`, so one token cannot name two different items.
- The value rule matches D-RG8-03 (`Object.hasOwn`, `true`, 1, the four words in any case, no trimming). When the frontmatter is not a mapping, the rule correctly reads it as "no key".
- The alias menu filter leaves out only the aliases whose target is refused. Pi's own items are passed through unchanged.
- The fork's message, renderer, and status are unchanged. Only its post-failure debug line changed, and the fork test pins the new line.

Concerns: one more fail-open path that the docs do not list (WR-01). Docs and records that call a design choice "cannot fail closed" and claim an abort that a cached table does not give (WR-02). A statement about a skill that sets both fields, which the read path's behavior goes beyond (WR-03).

Point 6 of the brief (the order): see IN-01. The order relative to the hooks bridge is proven by `features/skill/typed-refusal.feature:92`. The order relative to the run settings boundary is not observable today. `inputArrived(false)` only empties the pending starts, and the next idle line empties them again. So a behavior test is not warranted. A cheap structural unit test is possible without a seam, and IN-01 gives its shape.

## Warnings

### WR-01: A scope whose state.json is of another generation (GEN-02) is left out of the table, so its refused `/skill:` and template lines run

**File:** `extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts:285-306` (catch at 297-300), `:441-444`; consumer `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts:253-260`
**Issue:** `readScopes` reads each scope through the strict `loadState`. For a `state.json` of another generation, that call throws `StateGenerationError`. Any other read failure also throws. `readScopes` catches the error and skips the whole scope ("skill aliases skip the state under ..."). The load does not reject, so `createPluginNamesCache` keeps this partial table as a good one for the rest of the session. Resource discovery, however, still offers that scope's staged skills and prompt templates. `offersStagedResources` in `orchestrators/discover.ts:79-86` returns `true` for a `StateGenerationError` (GEN-02), so Pi loads them. A command staged by an earlier release keeps `user-invocable` (RESEARCH Q3).

The sequence: a scope holds an earlier-generation `state.json` → the load warns and skips it, and discovery still offers its files → the user types `/skill:<plugin>-<name>` or `/<plugin>:<cmd>` → `namedItem` finds the listed command → `notUserInvocable` lacks it → `continue` → the alias handler or the command handler (or Pi's own expansion) sends the body to the model. The generation gate refuses only `/claude:plugin` commands, so typed skills still run in that state. This path is not one of the three fail-open states in the docs (`docs/skills-commands-compatibility.md:385-391`, `docs/research/claude-user-invocable.md:120`) or in the D-RG8-02 row. A transient state-read error (a lock or `EACCES` at the first typed slash line) gives the same session-long fail-open for a scope that Pi loaded earlier.
**Fix:** Build `notUserInvocable` without the state record. Every loaded Pi command whose `sourceInfo.path` lies under a scope's `pi-claude-marketplace/resources/skills/` or `resources/prompts/` is a bridged item. Read its frontmatter in `kindClaims` whether or not a record lists it. The aliases still need the records, but the `/skill:` and template forms do not. This also closes the first documented state ("a staged file that no state record lists"). At the least, make a skipped scope reject the load, so the table is not cached, and add this state to the docs and to D-RG8-02.

### WR-02: The docs and D-RG8-02/D-RG8-03 present a choice as "cannot fail closed", and claim an abort that the session-cached table does not give

**File:** `docs/skills-commands-compatibility.md:385-391`, `docs/research/claude-user-invocable.md:120`, `.planning/PROJECT.md` D-RG8-02 and D-RG8-03 rows; code `extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts:237-244`, `:466-483`
**Issue:**
1. The docs say: "The refusal cannot fail closed in these states. Without the table, a plugin's line cannot be told from any other slash line." That is false for two of the three states:
   - "A staged file that no state record lists": a bridged item can be told by its path under the staged resources directory (WR-01).
   - "A staged file that `update` rewrote before `/reload`": the table lists the entry, so the resolver can re-read that one staged file at refusal time. Both invocation paths read it again right after.

   RESEARCH "Alternatives Considered" records exactly this direct read as the option that "closes two narrow fail-open cases". So this is a recorded choice (T-08-08, A4), not an impossibility. The brief's rule that "a limit must fail closed where it can" is not met, and the docs give the wrong reason.
2. The D-RG8-03 row says: "A staged file that cannot be read is not listed, so its typed start still aborts with the unreadable message before any body is filled." That is true only when the failure lasts. `entryClaim` returns `userInvocable: true` on a read or parse error. `loadPluginNames` does not reject on it, and `createPluginNamesCache` drops only a rejected load, so the result stays cached until the next `session_start`. Sequence: the first typed slash line loads the table, and one staged file read fails transiently (`EMFILE` under `Promise.all` over every staged file, or `EACCES`) → that item is "invocable" for the whole session → a later typed `/skill:demo-quiet` reads the file successfully in `invokeBridgedSkill` → the body runs.
**Fix:** Either fail closed where the table knows the entry: when a token names a listed template or `skill:` whose claim had a read failure, or whose file is newer than the table, re-read that one staged file in the resolver and apply `isUserInvocable`. Also do not cache a table built with a claim read failure. Or, if the choice stays, reword both docs and the D-RG8-02/D-RG8-03 rows to say the refusal does not fail closed there by choice (T-08-08). State that a transient read failure lasts until the next `/reload`, and drop the claim that the start "still aborts".

### WR-03: The docs say the model "can still read its file" for a skill that sets both fields, but that read also starts the skill's run settings and, with `context: fork`, a fork

**File:** `docs/skills-commands-compatibility.md:379`, `docs/research/claude-user-invocable.md:112`, `.planning/PROJECT.md` D-RG8-04 row; code `extensions/pi-claude-marketplace/edge/skill-read.ts:94-96`, `:144`, `:199`
**Issue:** On brief point 7: the fill itself matches the docs. `fillSkillRead` does not read `disable-model-invocation`, so a model's read of a skill that sets both `user-invocable: false` and `disable-model-invocation: true` gets the filled body (T-08-13). The docs and D-RG8-04 understate what the read does, though. The same `tool_result` handler calls `settingsOf(request)` and `record.start(settings, ctx.model)`, which opens the skill's effort and `disallowed-tools` limits for the run (D-RG5-05). It also calls `forkOf(request)` and `forks.run(...)`, which starts a forked child that runs the skill's body when the skill has `context: fork` (D-RG6-01). Neither `stagedSkillSettings` nor `stagedSkillFork` checks `disable-model-invocation` (grep: the field is read only in `command-invocation.ts`, `skill-preload.ts`, and the staging code). So the model does more than "read its file": it can start and run a skill that Claude Code refuses to both the user and the model (section 4 of the evidence page). The sentence "neither the user nor the model can start it, as in Claude Code, as far as the existing code for the second field goes" in D-RG8-04 hides this.
**Fix:** State it in the three places: "a model that reads the `SKILL.md` of a skill with both fields gets the filled file, opens its run settings, and starts its fork if it has `context: fork` (D-RG5-05, D-RG6-01); Claude Code refuses that start." Or, to match Claude Code, have `stagedSkillSettings` and `stagedSkillFork` return `undefined` for `disable-model-invocation: true`. That second option is a behavior change and needs its own decision row.

## Info

### IN-01: The order relative to the run settings boundary is held only by code order; the unit test that would hold it needs no seam

**File:** `test/index.test.ts:444-458`; `extensions/pi-claude-marketplace/index.ts:203-212`
**Issue:** Both `input` expectations in `loadExtension` accept any function. strong-mock then hands the first registered listener to the "typed refusal input" capture, whatever it is (mutation C passed, 08-02-SUMMARY). Today no behavior shows the order. `inputArrived(false)` (`run-record.ts:580-584`) only empties the pending starts, and the next idle input empties them again, so a scenario is not warranted. The order is still the mechanism behind D-RG8-01's "no run setting", and the `index.ts` comment states it as a fact.
**Fix:** Add one case to `test/index.test.ts` that discriminates by behavior, not by a seam. Call the listener captured as `"typed refusal input"` with `{ type: "input", source: "interactive", text: "/x" }`, and expect exactly one `pi.getCommands()` call that returns a command `{ name: "x", source: "extension" }` (SK-6, so the table is never loaded) and a `{ action: "continue" }` result. The run settings listener never calls `getCommands`, so `verify(pi)` fails if the refusal is registered after it.

### IN-02: The refusal step does not check the turn's notices

**File:** `features/step_definitions/skill/typed-refusal.steps.ts:33-56`
**Issue:** RESEARCH Wave 0 asked the step to assert that the turn appended no `claude-plugin` entry, so that a D-RG7-03 model warning or a `notifyUsageError` fails it. The step compares only `message_end` records with the role `custom` and the model call count. A refused turn that also emitted a usage-error notice would pass. The comment ("a fork result or a hook's message in the turn fails the step") is accurate, but the requested check is missing. Today the refusal's `handled` keeps every notice source from running, so no current behavior slips through.
**Fix:** Also compare the turn's `claude-plugin` entries with an empty list, or record in 08-VALIDATION.md that the check was dropped.

### IN-03: The fork's post-failure debug line moved from `[fork]` to `[skills]`, while the other fork lines of the same module stay `[fork]`

**File:** `extensions/pi-claude-marketplace/edge/fork-output.ts:77`, `:128`
**Issue:** `postTypedMessage` logs `[skills] claude-fork-result message not posted: ...`. `notifyPrintResult` in the same module still logs `[fork] fork result not shown: ...`, as do `skill-read.ts`, `fork-wait-ui.ts`, and `run-fork.ts`. Someone who filters `PI_CLAUDE_MARKETPLACE_DEBUG` output by `[fork]` no longer sees a lost fork result. The plan asked for this change, but nothing records the split.
**Fix:** Pass the tag in from the caller (`"fork"` for the fork, `"skills"` for the refusal), or note the split in the module header.

### IN-04: A refusal whose post throws is handled silently

**File:** `extensions/pi-claude-marketplace/edge/typed-refusal.ts:51-56`
**Issue:** When `pi.sendMessage` throws, `postTypedMessage` writes one debug line, and the handler still returns `handled`. The refusal fails closed, which is correct, but the user sees nothing: no message and no notice, unless `PI_CLAUDE_MARKETPLACE_DEBUG=1` is set. The typed line just disappears. The unit test pins this (`test/edge/typed-refusal.test.ts:176-215`), so it is a deliberate choice, but no doc states it.
**Fix:** In the failure branch, also send the refusal text as a notice through `notifyUsageError` (the alias handler's abort path), or note the silent case in the compatibility section.

---

_Reviewed: 2026-12-19_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
