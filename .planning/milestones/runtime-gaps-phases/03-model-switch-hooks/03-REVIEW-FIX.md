---
phase: 03-model-switch-hooks
fixed_at: 2026-12-15T23:45:35Z
review_path: .planning/phases/03-model-switch-hooks/03-REVIEW.md
iteration: 3
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 3: Code Review Fix Report

The frontmatter counts the third round, which fixed the defect and the three wording items of the security audit (T-03-27 and items 2 to 4). The second round fixed the 3 findings of the review's second pass (WR2-01, IN2-01, IN2-02), and the first round fixed all 14 findings of the first pass.

## Iteration 1

**Fixed at:** 2026-12-15T22:36:15Z
**Source review:** .planning/phases/03-model-switch-hooks/03-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 14 (1 Critical, 4 Warning, 9 Info; the orchestrator ruled on each)
- Fixed: 14 (IN-06 is a record-only fix, as ruled)
- Skipped: 0

Every fix ran in the main checkout of the linked worktree `features/runtime-gaps`, with no extra worktree. The red output of each test and scenario is in the session scratch directory, named `03-fix-<finding>-red.txt`. Each commit passed the pre-commit hook, `npm run check:commit` included.

## Fixed Issues

### CR-01: A message typed during the 5-second wait drops the current prompt's UserPromptSubmit context

**Status:** fixed: requires human verification (logic)
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `test/bridges/hooks/event-router.test.ts`
**Commit:** 8bce77e5
**Applied fix:** `before_agent_start` records the run start and drains the prompt contexts before the wait. Only the switch part waits. The switch text still goes first in the message. A registration that goes stale during the wait sends nothing, and the drained prompt contexts are lost with it; the renamed unit case says so.
**Tests:** new unit case "a steer typed during the wait keeps the starting prompt's context in its run" (calls the UserPromptSubmit `input` handler with `streamingBehavior: "steer"` during the wait). The stale-registration case now expects an empty buffer.
**Red evidence:** `03-fix-CR-01-unit-red.txt` (both cases failed before the fix).
**No scenario:** the harness's `PiProcess` allows one RPC request in flight, and Pi answers the prompt only after `before_agent_start` returns (its `preflightResult("started")` fires after the run's messages are prepared). So no steer or `get_state` can go over RPC during the wait. In the terminal, Pi shows no sign of the wait start, so a steer there needs a fixed sleep. The ruling allows the unit case alone in this case.

### WR-01: A switch that starts no run keeps the previous switch's text in the slot

**Status:** fixed: requires human verification (logic)
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts`, `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts`, `features/hook/model-switch.feature`, `test/bridges/hooks/model-switch.test.ts`, `test/bridges/hooks/runtime.test.ts`
**Commit:** b19ffbb7
**Applied fix:** new runtime method `clearModelSwitch()`. `startSwitchRun` calls it first, before the bucket check and before the input builder runs. A restored model still changes nothing.
**Tests:** unit cases "an empty bucket empties the slot of an earlier switch", "a switch whose input fails to build empties the slot of an earlier switch", "a restored model keeps the slot of an earlier switch", and the runtime case for `clearModelSwitch`.
**Scenario:** "A model switch after the plugin is uninstalled drops the hook context of an earlier switch".
**Red evidence:** `03-fix-WR-01-red.txt` (unit) and `03-fix-WR-01-scenario-red.txt` (the request held `PostModelSwitch hook additional context: ctx-opus`).

### WR-02: A hook that does not end makes every later prompt wait 5 seconds

**Status:** fixed: requires human verification (logic)
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts`, `test/bridges/hooks/event-router.test.ts`, `test/bridges/hooks/runtime.test.ts`, `.planning/PROJECT.md`
**Commit:** 25d0bdbd (with WR-03 and IN-03)
**Applied fix:** the slot carries `settled()` and `claimWait()`. The first run start after a switch waits at most 5 seconds. A later run start never waits: it takes the text only when the hooks have settled, so a late text goes with the first run that starts after they end. The D-RG3-05 row of `PROJECT.md` records the amendment.
**Tests:** unit case with mock timers, "a run start after the first one does not wait for model-switch hooks that still run"; runtime cases for `settled()` and `claimWait()`. The existing 5-second case now yields once after the hooks settle, as a real later prompt does.
**Red evidence:** `03-fix-WR-02-WR-03-red.txt`.
**No new scenario:** without the fix the second prompt only waits longer and carries the same text, so only a timing assertion could tell the two apart. The slow-hook scenarios ("A prompt waits at most 5 seconds ...", "A late result of an older model switch is dropped") do not rely on a second wait, and both pass.

### WR-03: The rule that a slot run never rejects is not stated and not enforced

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts`, `test/bridges/hooks/runtime.test.ts`, `test/bridges/hooks/event-router.test.ts`
**Commit:** 25d0bdbd
**Applied fix:** `beginModelSwitch` stores `run.then(settle, () => settle([]))`, so the slot's run never rejects, and its doc comment states the rule.
**Tests:** runtime case "gives a rejected model-switch run no context values and leaves no rejection unhandled" (listens for `unhandledRejection`); router case "a rejected model-switch run gives a run start no switch text and no error".
**Red evidence:** `03-fix-WR-02-WR-03-red.txt`.

### WR-04: A plugin's PostModelSwitch regular expression runs at every hooks parse

**Status:** fixed: requires human verification (logic)
**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts`, `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`, `extensions/pi-claude-marketplace/domain/components/hooks.ts`, `extensions/pi-claude-marketplace/domain/hooks-composition.ts`, `docs/hooks-compatibility.md`, `features/hook/model-switch.feature`, `test/domain/components/hooks/claude-model-names.test.ts`, `test/domain/components/hooks/partition.test.ts`, `test/domain/components/hooks.test.ts`, `test/architecture/hooks-foundation.test.ts`
**Commit:** 4beef5ab
**Applied fix:**

- `partitionHooks` and the bridge's `parseHooksConfig` no longer test any plugin pattern, and their results lost the `matcherMismatched` field. The new `matcherMismatchedHooks(supported)` lists the mismatches, and only `composeHooks` (the resolver path) calls it.
- On that path, a regular-expression matcher is tested against the 28 names in a `node:vm` context of its own (one `Script` compiled once at module load), with a 100 ms limit. When the limit passes, the result is unknown and no mismatch is reported. An exact or list matcher does not use `vm`. No repository gate forbids `node:vm` in `domain/`. A `runInNewContext(code, sandbox)` call tripped `sonarjs/code-eval` (S1523), because the sandbox is a non-literal argument. A module-level `new Script("<literal>")` with `script.runInNewContext(...)` does not trip it.
- `docs/hooks-compatibility.md` states the limit, and that the match at a switch runs the author's pattern with no limit, as Claude Code does and as tool matchers do.

**Cost:** about 1.3 to 1.7 ms per regex matcher (one context per pattern; measured over 200 calls each for `^claude-(opus|sonnet)`, `gpt-5.*`, and `claude-opus-4-[0-9]`). An exact matcher costs about 0.008 ms. `(.*.*)*X` returns `false` after about 101 ms.
**Tests:** the limit case asserts the result (`false`) for `(.*.*)*X`, not a duration. `matcherMismatchedHooks` has its own `describe` block. The parse case now uses `(.*.*)*X` and expects a result with no `matcherMismatched` field.
**Scenario:** "A plugin whose PostModelSwitch regular expression takes too long to test installs with no hook matcher mismatch".
**Red evidence:** `03-fix-WR-04-red.txt` (the time-limit case hung until `timeout 60` killed it; the parse case hung for more than 180 s and was killed by hand), `03-fix-WR-04-scenario-red.txt` (the install step timed out after 30 s).

### IN-01: Comments that no longer match the code

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts`, `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`
**Commit:** c56645f3
**Applied fix:** the `plainStdoutResult` and `routedMatcher` comments were corrected. The install row now builds its hook reasons with `ledgerHookReasons`, with the same conditions and order, so its output does not change. The update row keeps its own copy, because `update-row.ts` must stay a leaf with no edge to `plugin/shared.ts`, which imports the declaration index (the header of `update-row.ts` forbids that edge). The `ledgerHookReasons` doc now says so. The `installedRowDegradation` doc block sits above its function again.

### IN-02: Test titles cite the wrong requirement

**Status:** fixed
**Files modified:** `test/bridges/hooks/model-switch.test.ts`
**Commit:** d0573432
**Applied fix:** both titles now cite D-RG3-03.

### IN-03: `docs/hooks-compatibility.md` says the second run "carries the text" without a condition

**Status:** fixed
**Files modified:** `docs/hooks-compatibility.md`, `docs/research/claude-model-switch-hooks.md`
**Commit:** 25d0bdbd
**Applied fix:** the document now describes the single wait: one run waits, the first after the switch, for at most 5 seconds, and the text goes with the first run that starts after the hooks end. The evidence file's A4 line says the same.

### IN-04: `claude-hooks-vs-pi-events.md` contradicts itself about `model_select`

**Status:** fixed
**Files modified:** `docs/research/claude-hooks-vs-pi-events.md`
**Commit:** f373c20a
**Applied fix:** row 25 says that Pi declares `restore` but never emits it. Moving the `model_select` row into the cross-mapping would change that table's event list and its bucket counts, so the section is renamed "Pi events outside the cross-mapping". Its intro names the exception, and the column reads "Its Claude analog, or why it has none".

### IN-05: `promptCacheWarm` gives a definite answer from a timestamp it cannot read

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch-cost.ts`, `test/bridges/hooks/model-switch-cost.test.ts`, `docs/hooks-compatibility.md`
**Commits:** db1f8022 (code), 45698514 (field table)
**Applied fix:** a timestamp that does not parse, or one after the switch, leaves `prompt_cache_warm` out. An age of zero reads warm.
**Tests:** unit cases for an unparseable timestamp, a future timestamp, and an age of zero.
**Red evidence:** `03-fix-IN-05-red.txt`.
**No scenario:** Pi writes every branch timestamp itself, so a scenario cannot give the bridge one that does not parse or that lies after the switch.

### IN-06: On a resume, `prompt_cache_warm` reads the startup-default model

**Status:** fixed (record only, as ruled)
**Files modified:** `docs/research/claude-model-switch-hooks.md`
**Commit:** 74989577
**Applied fix:** one sentence beside assumption A8: probe 7 reported `true` on a resume, but the probe did not record which model answered last, so the model whose cache is meant is not settled. No code change.

### IN-07: The `closed-set` rule and the key set of `NON_TOOL_EVENT_CLOSED_SETS` are linked only by a cast

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/domain/components/hook-events.ts`, `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`
**Commit:** 5d73e878
**Applied fix:** `ClosedSetEvent` is derived from `MATCHER_RULES`, and the table satisfies `Record<ClosedSetEvent, ReadonlySet<string>>`. `partition.ts` narrows the event with a type guard on the same rule (`isClosedSetEvent`). The cast is gone, and the matcher switch no longer has a `closed-set` arm. TypeScript accepted it with no other cast. No behavior change: the existing value test of the table and the partition tests pass unchanged.

### IN-08: `MatcherMismatchedHook["event"]` is a mapped type over one event

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`
**Commit:** 195aa1f8
**Applied fix:** the simpler fix: the field is the literal `"PostModelSwitch"`, the `isModelNameEvent` guard is gone, and `matcherMismatchedHooks` reads the `PostModelSwitch` groups directly.

### IN-09: The model-switch module reads `process.env` directly

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts`, `test/bridges/hooks/model-switch.test.ts`
**Commit:** f24b5a32
**Applied fix:** `modelSelectHandlerFor` and `resumeModelSwitchFor` take an options object `{ clock?, env? }`, each defaulted to the process's own. Six positional parameters would have been too many, so the clock moved into the same object. The tests pass their environment, and the `useRetention` helper that changed `process.env` is gone.

## Verification

All checks ran in the main checkout of the `features/runtime-gaps` worktree, the tree these commits are on.

- `npm run check:static`: passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features).
- `npm run test:modules` (every paired unit test plus `test/index.test.ts`): passed.
- `npm run test:cucumber:profile -- --profile adapter features/hook`: passed, 403 scenarios and 5491 steps.
- The pre-commit hook (`npm run check:commit`, direct coverage for the staged pairs) passed on every commit.
- The full `npm run check` was not run, as instructed. The orchestrator runs it.

## Iteration 2

**Fixed at:** 2026-12-15T23:15:54Z
**Source review:** the `## Second pass` section of .planning/phases/03-model-switch-hooks/03-REVIEW.md
**Summary:** 3 findings in scope, 3 fixed, 0 skipped.

### WR2-01: The load still tests every installed plugin's PostModelSwitch patterns, with no limit on the total time

**Status:** fixed: requires human verification (logic)
**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts`, `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts`, `test/domain/components/hooks/claude-model-names.test.ts`, `test/domain/components/hooks/partition.test.ts`, `features/hook/model-switch.feature`, `docs/hooks-compatibility.md`, `.planning/codebase/ARCHITECTURE.md`
**Commit:** 3c8d5a62 (with IN2-01)
**Applied fix:**

- `matcherMatchesNoModelName(raw)` became `matchersMatchingNoModelName(rawMatchers, limitMs = 500)`. It returns the set of matchers that select no name.
- All distinct regular-expression matchers of one plugin go to one `node:vm` run in one context. The fixed script tests them in order and pushes each verdict as it goes. When the limit ends the run, the verdicts already pushed count, and a matcher with no verdict is unknown, so it gets no reason. The limit is 500 ms for the whole plugin.
- An exact or list matcher and an invalid pattern use no vm run. A plugin with no regular expression starts no run. There is no cache.
- `matcherMismatchedHooks` calls it once for the plugin's `PostModelSwitch` groups. `composeHooks`, which handles one plugin, calls `matcherMismatchedHooks` once.

**Measurements** (through `matchersMatchingNoModelName`, 5 runs each, this machine):

| Case | Time |
|------|------|
| 200 ordinary patterns (100 of them match no name) | 17.3 ms for the first run, then 2.3 to 2.5 ms |
| 20 patterns that never end (`(.*.*)*X<n>`) | 501.7 to 502.6 ms |
| 1 ordinary pattern | 1.4 to 2.8 ms |

**Tests:**

- A pattern that never ends, then one that matches no name: the second has no verdict, so the set is empty.
- A mismatch, then a pattern that never ends: the mismatch is still listed.
- An exact matcher and an invalid pattern after a pattern that never ends are still listed.
- 200 ordinary patterns each get the right verdict.
- The old one-matcher table now runs through the set.
- A partition case shows that the time limit is per plugin: the matcher after the slow one is not listed, and a repeated decided matcher is listed for each of its handlers.
- The tests check results only, never a duration.

**Scenario:** "A PostModelSwitch regular expression after one that takes too long to test gives no hook matcher mismatch".

**Red evidence:** `03-fix-WR2-01-red.txt` (the new export was missing, and the partition case listed `gemini-.*`). `03-fix-WR2-01-scenario-red.txt` (on the old code, the scenario's row carried `hook matcher mismatch`). The scenario was run red by putting the two `HEAD` source files back for one run, then restoring the new ones.

**Documents:**

- `docs/hooks-compatibility.md` now says that a start and a `/reload` test the patterns of each enabled installed plugin. It also says that `pending` and `apply` resolve plugins too, that the limit is 500 ms for each plugin, and that a pattern with no verdict when the time is up gets no reason.
- The `partitionHooks` comment now says only that the bridge's parse of the staged hooks tests no pattern.
- `ARCHITECTURE.md` named the old function, so its sentence now names the new one and the limit.
- I searched `docs/`, `.planning/codebase/`, and the D-RG3 rows of `.planning/PROJECT.md`. No D-RG3 row claims that a load tests no pattern, and no row mentions a time limit, so I left `PROJECT.md` unchanged.

### IN2-01: Whether a regular-expression matcher gets its reason now depends on wall-clock time

**Status:** fixed
**Commit:** 3c8d5a62
**Applied fix:** the `catch` treats only `ERR_SCRIPT_EXECUTION_TIMEOUT` as "no verdict" and throws every other error. The timeout error comes from another realm, so the check reads `code` and does not use `instanceof Error`. The 500 ms limit for each plugin, the ruling's limit, lowers the wall-clock risk that the finding names.

**Where a throw goes:**

- At a start or a `/reload`, the resolve runs in `recordMoveIsolated` (`orchestrators/reconcile/convergence.ts`) and in `resolvePendingForceInstalls` (`orchestrators/reconcile/notify.ts`). Both catch the error, write one `reconcile` debug line, and go on. The load does not break (NFR-2). Only that plugin's catalog move, or its `will partially install` marker, is left out of the pending report.
- For `install`, `update`, `info`, `list`, and `apply`, the error fails the command for that plugin, as any resolver error does.

**Test:** the case "an error other than the time limit is thrown" passes a limit of 0. `vm` refuses that limit with `ERR_OUT_OF_RANGE`, and the case checks that this error is thrown. The `limitMs` parameter exists only for this case, because no valid pattern makes the script throw. I tried patterns that compile but exceed the size limit of V8's code generation, and none failed at test time.

### IN2-02: The options type of the model-switch handlers is written out three times

**Status:** fixed
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts`
**Commit:** ffd3904e
**Applied fix:** the exported `ModelSwitchOptions` holds the fields, documented once. `SwitchSurroundings` is `Required<ModelSwitchOptions>`. `surroundingsOf`, `modelSelectHandlerFor`, and `resumeModelSwitchFor` all take it. No behavior changes, and the 48 model-switch tests pass unchanged.

### Verification (iteration 2)

Every check ran in the main checkout of the `features/runtime-gaps` worktree.

- `npm run check:static`: passed.
- `npm run test:modules` (every paired unit test plus `test/index.test.ts`): passed.
- `npm run test:cucumber:profile -- --profile adapter features/hook`: passed, 404 scenarios and 5501 steps.
- Direct coverage of `claude-model-names.ts`, `partition.ts`, and `model-switch.ts`: passed.
- The pre-commit hook passed on both commits.
- The full `npm run check` was not run, as instructed.

## Iteration 3

**Fixed at:** 2026-12-15T23:45:35Z
**Source:** the phase 3 security audit, through the orchestrator's rulings for a third round.
**Summary:** 4 items in scope (1 defect, 3 wording items), 4 fixed, 0 skipped.

### T-03-27: A pattern that compiles but throws when tested fails every resolve of its plugin

**Status:** fixed: requires human verification (logic)
**Files modified:** `extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts`, `test/domain/components/hooks/claude-model-names.test.ts`, `test/domain/hooks-composition.test.ts`, `docs/hooks-compatibility.md`, `.planning/codebase/ARCHITECTURE.md`
**Commit:** 443f0096
**Applied fix:**

- The fixed script now catches the failure of each pattern. A pattern whose test throws has no verdict and gives no `{hook matcher mismatch}`, and the patterns after it are still tested.
- A `catch` inside the script cannot stop the vm time limit (V8 ends the run, and the catch does not see it). So the outer `catch` handles only the time limit, needs no test of the error code, and no failure of the run fails a resolve.
- This reverses the IN2-01 rule that any other error is thrown. `limitMs` and `isTimeLimitError` had no other use, so both are gone.
- The comments and the doc sentence on the limit now name a pattern whose test fails.

**Tests:**

- A unit case puts a 50,000-character literal (`"a" × 50,000` + `.`) between ordinary patterns. Both ordinary mismatches are listed, and the ordinary pattern that matches a name is not.
- A `composeHooks` case runs the same pattern between two groups, and the plugin composes with both ordinary mismatches.
- The cases for a pattern that never ends still pass, which shows that the catch in the script does not swallow the time limit.

**Scenario:** none. The published-hooks step takes its file as a doc string, so it could carry the pattern only as a single line of about 50 KB in the feature file. No short pattern throws: I tried twelve short patterns with large counts, nesting, and lookarounds, and all of them tested without error.

**Red evidence:** `03-fix-T-03-27-red.txt` (both cases failed with `SyntaxError: Invalid regular expression`).

**Probe after the fix** (`03-fix-T-03-27-probe.ts`): with `["gpt-5.*", <pattern>, "gemini-.*"]`, each of these lists the two ordinary mismatches:

| Pattern | Time |
|---------|------|
| a 50,000-character literal | 5.6 ms |
| a 5,000,000-character literal | 323.9 ms |
| 30,000 back-references | 56.5 ms |

### The match at switch time (document and record only)

**Status:** fixed (record only, no code change)
**Files modified:** `docs/hooks-compatibility.md`, `.planning/BACKLOG.md`
**Commit:** a7afd1a3
**What happens today** (traced through the code; I ran no probe):

- **PostModelSwitch.** The matcher runs inside the async `collectBucketOutcomes` (`matchingHooks` filters the bucket). A throw there rejects the run, and the `.catch` in `startSwitchRun` writes one debug line and leaves the slot with no values. So for a switch to a named model, no `PostModelSwitch` hook of that switch runs, from any plugin. A switch to a model with no name tests no matcher.
- **PreToolUse.** The `tool_call` composite handler rejects. Pi's `emitToolCall` has no catch, `_beforeToolCall` rethrows, and the agent loop's catch turns the error into an error tool result. So every tool call fails with the regular-expression error while the matcher is routed, because a regular-expression tool matcher is tested for every tool.
- **PostToolUse and PostToolUseFailure.** Pi's `emitToolResult` catches the rejection and reports an extension error. The result stays unchanged, and no hook of that event runs for that call.

**BACKLOG HOOKMATCHRUN-01** records these cases, together with the unbounded dispatch-time match (the audit measured 39 seconds for `(.*.*)*X` against `claude-sonnet-4`). The fix it names gives the shared match one bounded path that never throws.

### `docs/hooks-compatibility.md` claimed that Claude Code also tests a pattern with no limit

**Status:** fixed
**Commit:** a7afd1a3
**Applied fix:** the paragraph now says only what this extension does. The switch matcher and tool matchers run with no time limit, so a pattern that backtracks without end holds Pi. A pattern whose test fails at a switch stops every `PostModelSwitch` hook of that switch (HOOKMATCHRUN-01).

### Absolute home path in `docs/research/claude-hooks-vs-pi-events.md`

**Status:** fixed
**Commit:** b02c4393
**Applied fix:** lines 36 and 422 now read `~/.npm-global/lib/node_modules/`. mdformat re-padded the table that holds line 36.

**Other paths found in `docs/` (reported only, not changed):**

- `docs/research/claude-hook-config-syntax.md:725-727`: three `file:///home/<maintainer>/pi-claude-marketplace/...` links.
- `docs/mcp-compatibility.md:515`: a `/tmp/pi-cm-features-WgqB8o/home/tmp/pi-subagents-uid-1000/...` artifact path. It names a uid and holds no user name.
- `docs/output-catalog.md:3104`, `:3152`, `:3163`: `/home/user/...` placeholder paths. They name no real user.

### Verification (iteration 3)

Every check ran in the main checkout of the `features/runtime-gaps` worktree.

- `npm run check:static`: passed.
- `npm run test:modules` (every paired unit test plus `test/index.test.ts`): passed.
- `npm run test:cucumber:profile -- --profile adapter features/hook`: passed, 404 scenarios and 5501 steps.
- Direct coverage of `claude-model-names.ts` and `hooks-composition.ts`: passed.
- The pre-commit hook passed on all three commits.
- The full `npm run check` was not run, as instructed.

---

_Fixed: 2026-12-15T22:36:15Z (iteration 1), 2026-12-15T23:15:54Z (iteration 2), 2026-12-15T23:45:35Z (iteration 3)_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
