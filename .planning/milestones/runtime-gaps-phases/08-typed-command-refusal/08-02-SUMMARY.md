---
phase: 08-typed-command-refusal
plan: 02
subsystem: skills
tags: [skills, commands, user-invocable, typed-refusal, input-handler]
status: complete
requires:
  - phase: 08-typed-command-refusal
    provides: "`PluginNames.notUserInvocable` and `aliasPiName` (08-01)"
  - phase: 06-forked-skills
    provides: "the fork's post helper and renderer, now generalized as `postTypedMessage` and `typedMessageRenderer`"
provides:
  - "`userInvocableRefusal(typedName)` in `domain/user-invocable.ts`: Claude Code's refusal text (D-RG8-01)"
  - "`createTypedRefusalResolver`, `TypedRefusal`, and `TypedRefusalResolver` in `orchestrators/typed-expansion.ts`, on one private lookup shared with the expansion (D-RG8-02)"
  - "`postTypedMessage` and `typedMessageRenderer` in `edge/fork-output.ts`"
  - "`registerTypedRefusal` in `edge/typed-refusal.ts`, registered in `index.ts` before `registerRunSettingsEarly` and the hooks bridge (D-RG8-01)"
  - "the step `the turn calls no model and posts one refusal message with this content:`"
  - "two replaced scenarios and two new feature files: `features/skill/typed-refusal.feature` and `features/slash-command/typed-refusal.feature`"
affects: [08-03 refusal order scenarios, 08-04 records and docs]
tech-stack:
  added: []
  patterns:
    - "One lookup, two readers: the typed expansion and the typed refusal agree on what a typed token names"
    - "A typed line's message under the typed line: one post helper and one renderer for a fork result and a refusal"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/typed-refusal.ts
    - test/edge/typed-refusal.test.ts
    - features/step_definitions/skill/typed-refusal.steps.ts
    - features/skill/typed-refusal.feature
    - features/slash-command/typed-refusal.feature
  modified:
    - extensions/pi-claude-marketplace/domain/user-invocable.ts
    - test/domain/user-invocable.test.ts
    - extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts
    - test/orchestrators/typed-expansion.test.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - test/edge/fork-output.test.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/index.test.ts
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - features/skill/frontmatter.feature
    - features/slash-command/frontmatter.feature
    - docs/skills-commands-compatibility.md
key-decisions:
  - "D-RG8-01 as built: an `input` handler registered before every other `input` handler of the extension posts one `claude-typed-refusal` custom message, `/<typed name>`, an empty line, and Claude Code's text, with `triggerTurn: false`, and returns `handled`"
  - "D-RG8-02 as built: the refusal names the token as typed; a template or `skill:` token is tested as itself, an alias under `aliasPiName(target)`; a line from another extension and an SK-6 name pass; a table that cannot be loaded refuses nothing"
requirements-completed: []
duration: 47min
completed: 2026-12-19
actuals:
  tokens: 12000
  tasks: 3
  commits: 3
plan_head_before: 382662a3de0ab2244287be01b5e7a1314b57328c
plan_head_after: 3ad71861cef4756261b89cbd4e04fdb6995713ce
---

# Phase 8 Plan 02: Typed Refusal Summary

A typed skill or command that the user may not type is now refused with Claude Code's text, under the name as typed, before any other `input` handler of the extension sees the line. The refusal is posted under the typed line, no model turn starts, and the next model call holds the refusal as a user row. Two feature files pin the six typed forms and the terminal display.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 48709287 | feat(skills): refuse a typed skill the user may not type |
| 2 | d4758835 | test(skills): pin every typed form of a skill the user may not type |
| 3 | 3ad71861 | test(commands): refuse a typed command the user may not type |

Task 1 was done by an earlier executor; Tasks 2 and 3 by a second one, which started from 48709287 and did not re-run Task 1's `<verify>`. The commit hook's `npm run check:commit` passed on its first pass for all three commits. The full `npm run check` was not run inside the plan.

`actuals.tokens` is chars/4 over the added and removed lines of the three commits (47,839 characters, about 12,000 tokens). Task 1 was 33,917 characters of that. The plan estimated 180,000. `duration` runs from the base commit 382662a3 to the last task commit.

## Exported names as built

- `domain/user-invocable.ts`: `isUserInvocable` (08-01) and `userInvocableRefusal(typedName: string): string`, which returns `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<typedName>" skill for you.`
- `orchestrators/typed-expansion.ts`:
  - `createTypedExpansionResolver`: behavior unchanged.
  - `interface TypedRefusal { readonly typedName: string }`.
  - `type TypedRefusalResolver = (text: string, ctx: ExtensionContext) => Promise<TypedRefusal | undefined>`.
  - `createTypedRefusalResolver(pi, names: PluginNamesCache): TypedRefusalResolver`.
  - Private helpers: `typedToken(pi, text)` (the token plus the SK-6 check, giving `{ token, commands }` or undefined); `namedItem(token, commands, names)` (the union `{ kind: "listed", command }` or `{ kind: "alias", target, names }`, in the old precedence: template, then a non-`skill:` alias, then a listed skill); `aliasExpansion(target, args, names)`; and `loadNames(names, ctx, label)`. The expansion passes the label `typed expansion`, the refusal `typed refusal`.
- `edge/fork-output.ts`: `postTypedMessage(pi, customType, { typed, text, status }): void`, which logs `[skills] <customType> message not posted: <message>` on a throw, and `typedMessageRenderer(message: unknown): Text`. `postForkMessage` is gone; both fork call sites pass `FORK_RESULT_CUSTOM_TYPE`, and `registerForkOutput` registers the renderer by reference.
- `edge/typed-refusal.ts`: `registerTypedRefusal(pi, resolve: TypedRefusalResolver): void` is the only export. It registers the renderer first, then one `input` handler. The private `TYPED_REFUSAL_CUSTOM_TYPE` is `"claude-typed-refusal"`. Its debug lines are `[skills] typed refusal skipped: <message>` and `[skills] claude-typed-refusal message not posted: <message>`.
- `index.ts`: `registerTypedRefusal(pi, createTypedRefusalResolver(pi, pluginNames));` comes right after the `pluginNames` line and before `createToolLimitJudge` and `registerRunSettingsEarly`.
- `features/step_definitions/skill/typed-refusal.steps.ts`: `Then the turn calls no model and posts one refusal message with this content:` (doc string). It projects every `message_end` record with a `custom` role, whatever its custom type, to `{ customType, content, details }`, and compares `{ calls, messages }` with `{ calls: 0, messages: [{ customType: "claude-typed-refusal", content, details: { status: "refused" } }] }` in one `deepStrictEqual`, then calls `this.markTurnCompared()`.
- `domain/invocation-frontmatter.ts`: the last sentence of the comment above `invocationFieldWarnings` now reads "`user-invocable` is honored: a typed call is refused (D-RG8-01)." Nothing else in the file changed.

## Red step for each scenario

Every scenario run was under the adapter profile. For each red run, the `registerTypedRefusal(...)` line of `index.ts` was replaced by `void createTypedRefusalResolver; void registerTypedRefusal;`, the scenarios ran, and the line was restored with an edit. `cmp` against a copy, `git diff --quiet HEAD -- extensions/pi-claude-marketplace/index.ts`, and `grep -cF 'registerTypedRefusal('` (1) confirmed the restore each time, before the task's `<verify>`.

- `A skill that is not user-invocable is refused when the user types it, and the next model call holds the refusal` (features/skill/frontmatter.feature:328, replaced, Task 1): red at `Then the turn calls no model and posts one refusal message with this content:` with actual `{ calls: 1, messages: [] }`: the typed `/skill:demo-quiet` ran the skill body in a model call. Green: 1 scenario, 15 steps. The red run came after step 5 had landed (see Deviations).
- `Typing <typed line> for a skill that the user may not type is refused under the name <typed name>` (features/skill/typed-refusal.feature:13, Task 2), all three rows (`/skill:demo-quiet a b`, `/demo:quiet`, `/quiet`): red at `When the user prompts "<typed line>"` with `the model was called past the end of its script` (actual `['call 1']`): each typed form ran the skill in a model call, and the scenario has no model script.
- `In pi's terminal, a skill that the user may not type shows the refusal when typed` (features/skill/typed-refusal.feature:42, Task 2): red at `Then pi's terminal shows this result of the command:` with `the notice /skill:demo-quiet timed out after 20000 ms`: the screen showed no refusal block.
- `A command that is not user-invocable is refused when the user types it, and the next model call holds the refusal` (features/slash-command/frontmatter.feature:139, replaced, Task 3): red at `Then the turn calls no model and posts one refusal message with this content:` with actual `{ calls: 1, messages: [] }`: the typed `/demo:hidden` ran the command body.
- `Typing <typed line> for a command that the user may not type is refused under the name <typed name>` (features/slash-command/typed-refusal.feature:13, Task 3), all three rows (`/demo:hidden x`, `/demo:hush`, `/hush`): red at `When the user prompts "<typed line>"` with `the model was called past the end of its script`.

Between the Task 1 commit and the Task 3 commit, the old command scenario `A command that is not user-invocable runs when the user types it` (features/slash-command/frontmatter.feature:139) failed as expected at `Then the model receives these calls:`, because the typed `/demo:hidden` was already refused. Task 3 replaced it, and the four slash-command feature files pass at 3ad71861.

The terminal wrap that Pi drew at 120 columns, copied into the doc string after the green run, breaks before the last word:

```
/skill:demo-quiet

This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for
you.
```

Unit red runs (Task 1): `test/domain/user-invocable.test.ts` failed before `userInvocableRefusal` existed (missing export), and `test/edge/typed-refusal.test.ts` failed before the module existed (`ERR_MODULE_NOT_FOUND`). The `test/orchestrators/typed-expansion.test.ts` cases were written first but not run red on their own; guard mutations A and D show that they discriminate.

## Guard mutations

Each mutation was applied, the named check run, and the file restored and checked with `cmp`.

| Mutation | Check that failed |
|----------|-------------------|
| A: the alias is tested under its token (`typed.token`), not under `aliasPiName(target)` | 3 resolver cases (`/demo:quiet`, `/quiet`, `/demo:hush`) |
| D: the refusal names the Pi name (`typedName: piName`), not the typed token | the same 3 alias cases |
| B: the handler no longer passes an `extension` line | `D-RG8-02: a line from another extension passes and asks no resolver` |
| E: a rejecting resolver rethrows | `NFR-2: a resolver that rejects gives one debug line and passes the line on` |
| C2: the registration line is removed from `index.ts` | `test/index.test.ts`: 62 of 65 cases fail |
| C: the registration moves after `registerRunSettingsEarly` | `test/index.test.ts` still passes (65/65); only the static order grep of Task 1's `<verify>` failed. See Questionable decisions |
| the registration line taken out | every scenario above (the red runs) |

## Citations re-pointed

- Task 1, `docs/skills-commands-compatibility.md:377`, all in `features/skill/frontmatter.feature`: 351 to 359, 369 to 377, 397 to 405, 420 to 428.
- Task 3, `docs/skills-commands-compatibility.md:380` and `:395`: `features/slash-command/frontmatter.feature:193` to `:201` (the menu scenario `A command's argument hint is shown in pi's terminal menu`). The replaced scenario is eight lines longer, and line 193 now holds a `When` step.
- `docs/hooks-compatibility.md` cites no line of the two frontmatter files and was not changed.
- The citations of `features/skill/frontmatter.feature:328` (`docs/skills-commands-compatibility.md:397`) and of `features/slash-command/frontmatter.feature:139` (`:397` and `:412`) still point at Scenario lines, the replaced ones. Their prose ("runs when you type it") is for 08-04 to rewrite.

## Verification

- Task 1 `<verify>` (earlier executor, on the final tree before its commit): the five unit files passed (176 cases); direct coverage exited 0 for each of the five pairs; the twelve grep gates held; `npm run typecheck`, `npm run lint`, `npm run fallow`, and `npm run check:features` exited 0; the anchored run printed `1 scenario (1 passed)`; the citation loop found no stale citation; the four skill feature files passed under the adapter profile (89 scenarios, 1,088 steps).
- Task 2 `<verify>`: the whole block exited 0. `npm run check:features` exited 0; the Outline run printed `3 scenarios (3 passed)`; the terminal run printed `1 scenario (1 passed)`; the two skill feature files passed under the adapter profile (20 scenarios, 255 steps).
- Task 3 `<verify>`: the whole block exited 0. `test/domain/invocation-frontmatter.test.ts` passed and its direct coverage exited 0; the two comment greps held; `npm run check:features` exited 0; the anchored run printed `1 scenario (1 passed)`; the Outline run printed `3 scenarios (3 passed)`; the citation loop found no stale citation; the four slash-command feature files passed under the adapter profile (50 scenarios, 632 steps).
- The builtin profile was not run here. The orchestrator's `npm run check` runs both profiles.

## Deviations from Plan

1. [Task 1] The red run of the replaced skill scenario took the registration line out after step 5 had landed; the plan asked for the run before step 5. The effect is the same, and the line was restored byte for byte.
2. [Task 1] `test/orchestrators/typed-expansion.test.ts` had no separate red run; its cases were written first (see Red step).
3. [Task 1] `test/edge/fork-output.test.ts` got no direct `typedMessageRenderer` case. `registerForkOutput` registers the export by reference, so the existing renderer cases reach both branches through it, and direct coverage is 100 percent. `test/edge/typed-refusal.test.ts` also draws a refusal, escape sequence included, through the renderer that `registerTypedRefusal` registers.
4. [Task 1] `test/edge/typed-refusal.test.ts` also covers a refused interactive line, a refused RPC line, and a refused RPC line with `streamingBehavior: "steer"`: the same post and `handled`, because the handler has no `streamingBehavior` branch.
5. [Task 1] Every `PluginNames` member of the refusal table double sits in a new `REFUSING_NAMES` constant that spreads the existing `NAMES`, so the expansion cases keep their table unchanged.
6. [Task 1] `features/lib/typed-messages.ts` was not created and `features/step_definitions/skill/fork.steps.ts` was not touched: `npm run fallow`, dupes included, exited 0 and reported no clone group.
7. [Task 2] The terminal scenario was kept: the existing step reads the refusal block, so the fallback (a row in `08-VALIDATION.md` "Behaviors with no scenario") was not needed, and `08-VALIDATION.md` was not changed.

## Questionable decisions

- T-08-05: `test/index.test.ts` does not hold the order of the refusal against the run settings. Both `input` expectations capture any function, so a registration moved after `registerRunSettingsEarly` still passes the index test (mutation C). Only the static order grep of Task 1's `<verify>` holds the order now; the threat register's claim that the index test's declaration order also holds it is true only for the count. The test was left unchanged on purpose: the scenarios of 08-03 (hook, model, `!`, fork) prove the order by behavior.
- The refusal resolver loads the plugin name table for every typed slash line that SK-6 lets through, before it knows whether the token names a listed item. The table is cached per directory and trust state, so no file is read after the first load. When the table cannot be loaded, the debug line `typed refusal without the plugin names: ...` is written once per line, beside the expansion's own line.
- The private `NamedItem` alias variant carries the table (`names`), so `aliasExpansion` gets a table that TypeScript knows is defined, with no assertion.
- The refusal step's record check types `content` and `details` as optional unknown, so every custom message of the turn counts and is projected as it is. A message with no `details` projects `details: undefined` and fails the comparison.
- The fork post-failure debug line moved from the tag `fork` to `skills` (`[skills] claude-fork-result message not posted: ...`), as the plan's must-have says.
- The refusal header shows `/` and the typed token, never the arguments (`/skill:demo-quiet a b` shows `/skill:demo-quiet`), as D-RG8-01 says.
- The two new feature files keep `pi runs with the scripted model` in the Outline and out of the Background, because the terminal scenario starts its own terminal Pi with no model. A refused turn uses no model script, so the Outlines have none.
- The terminal scenario's doc string pins Pi's 120-column wrap (a break before `you.`). A change to Pi's terminal width or wrap rule would fail it with no change in the extension.
- The Task 3 commit uses the type `test` although it also changes one comment sentence in `domain/invocation-frontmatter.ts`; the behavior it pins landed in the Task 1 `feat` commit.
- D-RG8-01 to D-RG8-05 were settled autonomously and wait for the maintainer's review.

## Paths on which a refused line still starts something

- The table's fail-open states, accepted in T-08-08 (rule 13d): a staged file that Pi loaded but no state record lists; a staged file that `update` rewrote before `/reload`; a table that cannot be loaded. In each, the line runs as before.
- Print mode posts the refusal but shows nothing (a Pi gap, named in the module header).
- No other path was found. The handler registers before every other `input` handler of the extension, and `handled` stops Pi's chain. The six typed forms of the two Outlines (`/skill:<name>`, the plugin-qualified alias, and the bare alias of a skill; the template name, the plugin-qualified alias, and the bare alias of a command) are all refused. The bare alias `/hush` of a command with `name: hush`, which Task 1 had not checked in a scenario, is refused under `hush`.

## Notes for the next plan

- The step `the turn calls no model and posts one refusal message with this content:` is used in four places: the two replaced scenarios and the two Outlines. It fails on any other custom message in the turn.
- In a `the model receives these calls:` table, the refusal is one `user` row with `\n\n` between its two parts.
- A command alias is tested under the template name of its target (`aliasPiName(target)`), and the refusal names the alias as typed.
- `docs/skills-commands-compatibility.md:397` still says the field is "still listed, and runs when you type it"; 08-04 rewrites it.
- FMRUN-07 stays open. No `requirements.mark-complete` was run.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/edge/typed-refusal.ts
- FOUND: test/edge/typed-refusal.test.ts
- FOUND: features/step_definitions/skill/typed-refusal.steps.ts
- FOUND: features/skill/typed-refusal.feature
- FOUND: features/slash-command/typed-refusal.feature
- FOUND: 48709287
- FOUND: d4758835
- FOUND: 3ad71861
