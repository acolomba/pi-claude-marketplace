---
phase: 03-generation-stamp
plan: 04
subsystem: edge
tags: [edge, commands, llm-tools, generation, gen-03]
status: complete
requires:
  - "otherGenerationScopes (orchestrators/state-generation.ts)"
  - "notifyStateGenerationRefused (shared/notification-dispatch.ts)"
  - "stateGenerationRefusalText (shared/notification-grammar.ts)"
  - "the {newer schema version} run token (features/lib/run-tokens.ts, merged in from 7fc8665f)"
provides:
  - "runThroughStateGenerationGate(route, ctx, run, dispatch, probe?) (edge/state-generation-gate.ts) with the exempt set plugin reset, plugin help, marketplace help, plugin reload"
  - "the registered /claude:plugin command runs every route through the gate inside its notification run"
  - "both LLM tools return the refusal text as an isError result; registerListMarketplacesTool and registerListPluginsTool take an optional probe"
  - "features/plugin/state-generation-refusal.feature (27 scenarios)"
affects: [the late plan, which adds the 0.23.0-scope scenarios and the list tool's scenario to state-generation-refusal.feature]
tech-stack:
  added: []
  patterns: ["a defaulted last probe parameter for dependency injection, in the gate and in the two tool registrations"]
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/state-generation-gate.ts
    - test/edge/state-generation-gate.test.ts
    - features/plugin/state-generation-refusal.feature
  modified:
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/handlers/tools.ts
    - test/edge/register.test.ts
    - test/edge/handlers/tools.test.ts
    - test/index.test.ts
    - features/plugin/import.feature
key-decisions:
  - "GEN-03: the gate probes both scopes for every gated command, whatever --scope says, and a command whose handler later rejects its arguments is gated too; only a router usage error (unknown subcommand, marketplace with no verb, marketplace help with arguments) skips the probe"
  - "GEN-03: the tools reuse the gate's probe and the command's refusal text, one line per scope, project first; a probe that throws falls through to the load (NFR-2)"
  - "The tests that run a gated command through the registered handler state one more ctx.cwd read; exempt commands state none"
actuals:
  tokens: 10000
  tasks: 3
  commits: 5  # first-parent count bbe1dabb..78e90be6; 16 with the merged 03-03 commits
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: 78e90be6
duration: about 3 h
completed: 2026-12-06
---

# Phase 3 Plan 04: Command Generation Gate Summary

**Every `/claude:plugin` command except reset, help, and reload now checks both scopes before its handler runs and, when either scope is of another generation, emits one `state-generation-refused` error per such scope, project first, as the command's outcome and changes nothing; both LLM tools return the same text as an `isError` result.**

## Task Commits

1. **Task 1: A command refuses while a scope is of another generation, and changes nothing** - `370583f3` (feat)
2. **Task 2: Every command, both scopes, help, and the LLM tools** - `9743d1b6` (feat)
3. **Task 3: Stamp this plan's test fixtures with the current generation** - `6591cff6` (test)
4. Merge of 03-03 (`7fc8665f`) for the `{newer schema version}` token - `189c308a`
5. **Refusal tables state `found` through the token** - `78e90be6` (test)

## Verification

- Unit: `state-generation-gate.test.ts`, `register.test.ts`, `tools.test.ts`, and `index.test.ts` pass (487 tests on the merged tree). Direct coverage of `edge/state-generation-gate.ts`, `edge/register.ts`, and `edge/handlers/tools.ts` passes. `tsc --noEmit` passes.
- Behavioral: `state-generation-refusal.feature` and `import.feature` pass under the adapter profile (62 scenarios). The builtin profile runs 0 scenarios of the refusal file, because none is an MCP scenario. `npm run check:features` passes.
- Every commit passed the commit hook (`check:commit`). The Task 3 commit and the token commit each failed once only on the known load flake, `ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs". The retry passed.
- Not run here: `npm run check` on the combined wave-2 tree (the wave gate).
- Timing: the 26 new scenarios take about 10 s of wall clock (40 s of worker time) under the adapter profile. This is under a minute, so the D-CF1-16 behavioral leg timeouts were not compared.

## Failing without the change

The gate was turned off (every route dispatched straight through), and both feature files were run under the adapter profile: 27 scenarios failed, all at `Then the command reports these results:`.

- `state-generation-refusal.feature`, "Listing refuses while the project scope is of another generation and changes nothing (GEN-03)": `list` reports a `cascade` with `A plugin operation has failed.` (the unreadable record) instead of the refusal.
- Every row of the Outline "The command \"<command>\" refuses while the project scope is of another generation and changes nothing (GEN-03)" (23 rows) fails at the same step.
- "A project command refuses while the user scope is of another generation and names the user scope (GEN-03)" and "A command refuses once for each scope of another generation, project first (GEN-03)" fail at the same step.
- `import.feature`, "Importing refuses while the user scope's installation record is of another generation and shows no state file path (GEN-03)": `import` reports a `cascade` and a `diagnostic` (`Cannot read user scope state: ...`) instead of the refusal.
- "Help still answers while the project scope is of another generation (GEN-03)" passes without the gate, as expected. It guards against gating help.
- The unit cases in `state-generation-gate.test.ts` and the GEN-03 block of `tools.test.ts` fail without the code: they assert the refusal results.

## Outline rows dropped

None. All 23 rows the plan lists run.

## Migration tests left for the removal

None. No test in the three files has a migration as its subject.

## Strict probe residue

None. The strict-reader probe ran in a scratch copy of HEAD with this plan's converted test files. In that copy, `loadState` refuses a non-object root as `failed schema validation`, throws `StateGenerationError` for any `schemaVersion` other than `STATE_SCHEMA_VERSION`, uses the parsed `marketplaces` member as it is, and persists nothing. All 456 tests of the three files passed there. With the test files of HEAD before this task, 64 tests failed there. The copy is deleted.

## Deviations from Plan

**1. [Rule 3 - Blocking] The results steps compare every field, so `found` must be stated.**
The plan's interface notes said `the command reports these results:` compares only the stated columns. It compares every field a result has (`namesLike` in `features/lib/field-rows.ts`), so a refusal table must state `needs reload` and `found`. Before the merge, the refusal tables pinned `found` as `4`. That broke the prohibition on pinning the newer-schema value, and the summary was going to flag it. After the orchestrator's heads-up, 7fc8665f was merged (it adds the `{newer schema version}` token from 03-03), and the tables now state the token. The import scenario states `999`, which its Given writes, as the plan says.

**2. [Rule 3 - Blocking] The feature title follows the layout gate.**
`check:features` requires `Feature: <Function> <capability>` from the file name, so the title is "Plugin state generation refusal", not "Commands on an installation record of another generation". The Outline title starts with an upper-case letter as the gate requires: "The command \"<command>\" refuses while ...".

**3. Registered-command tests that changed beyond a count.**
- The two "awaits delayed ... output before registered settlement" and "keeps overlapping import runs ... ordered" families waited one microtask for the handler's first output. With the gate's asynchronous probe in front of the handler, each case now waits on a promise that the handler resolves after its first output. What they assert is unchanged.
- "registered ... refuses each browse invocation in json/rpc" used a `cwd` getter that threw ("must not load marketplace state"). The gate swallowed that throw through its NFR-2 path, so the case passed without checking anything. The getter now counts its reads and returns a hermetic directory. The case asserts two reads (the gate's, one per invocation) and an empty tree. It is retitled "... without UI access, reading state only for the generation check".
- The argument-rejection families now state one `cwd` read for gated verbs and none for exempt verbs (`generationCheckCwd`). "rejects <kind> before reading runtime context" is retitled "... before its handler reads runtime context".
- In `tools.test.ts`, the old "reports a tool error when the recorded state declares an unknown schema" case is gone. The gate now answers that state, and the new GEN-03 block covers it for both tools and three scope sets, with `STATE_SCHEMA_VERSION + 1`.

**4. Strong-mock `cwd` overruns are not caught by `verify`.**
A read past a promised `times(n)` returns a proxy instead of failing. To find every site that needed one more read, a temporary type check in the gate was used during the edit. It is not committed.

**5. Strict probe ran before the Task 3 commit.**
The probe ran on HEAD plus the three converted files, not on a committed HEAD. The result is the same, and it saved one hook round under heavy load.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The tools now read both scopes' `state.json` before they load, through the same read-only probe the gate uses. The text they return holds only the scope name and the closed `found` rendering (T-03-08, T-03-09).

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/edge/state-generation-gate.ts, test/edge/state-generation-gate.test.ts, features/plugin/state-generation-refusal.feature
- FOUND: commits 370583f3, 9743d1b6, 6591cff6, 189c308a, 78e90be6 on HEAD
