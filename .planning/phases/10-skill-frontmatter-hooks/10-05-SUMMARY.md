---
phase: 10-skill-frontmatter-hooks
plan: 05
subsystem: skills
tags: [skills, hooks, typed-start, fail-closed, concurrency]
status: complete
requires: [10-02, 10-03]
provides:
  - "`orchestrators/skill-hooks.ts`: `createSkillHookStarter`, `NO_SKILL_HOOK_STARTER`, `SkillHooksStart`, `SkillHookStarter`, `SkillHookDependencies`, `skillHooksStartOf` (D-RG10-01)"
  - "the `hooks` member of the `ok` arm of `SkillInvocationOutcome`; the last, defaulted parameter `startHooks` of `registerSkillAliases`; the factory wiring `child ? NO_SKILL_HOOK_STARTER : createSkillHookStarter(hooksRouting)`"
  - "R25: `HooksRuntime.pluginHookDrops` and `countPluginHookDrop`, `HooksRouting.pluginHookDrops`, the required `SkillHooksInput.drops`; `dropPluginSkillHooks` and `dropProjectSkillHooks` count every drop"
  - "`SkillHooksStartOutcome` kind `invalid` (the hooks parser refused the value and wrote its own line); `storeSkillHooks` answers `none` for a start with no value"
affects: [10-06, 10-07, 10-11]
tech-stack:
  added: []
  patterns:
    - "a start takes a token (the drop count) from the routing before its async state read, and the routing refuses a stale token where no caller can skip the compare"
    - "one guard around the whole start; its debug line names the error's class, never its message"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
    - test/orchestrators/skill-hooks.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - test/orchestrators/skill-invocation.test.ts
    - test/edge/skill-aliases.test.ts
    - test/bridges/hooks/skill-hook-overlay.test.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/routing-state.test.ts
    - test/bridges/hooks/event-router.test.ts
    - .planning/phases/10-skill-frontmatter-hooks/10-VALIDATION.md
key-decisions:
  - "D-RG10-01 applied: a typed skill starts its hooks in the alias `input` handler, after the hooks bridge's prompt hooks, only on the branch with no fork; a pi-subagents child gets the no-op starter"
  - "D-RG10-02 / R11 applied: a skill that declares hooks its staged record does not hold registers none, ends its earlier start, and writes one line naming /claude:plugin reinstall <plugin>@<marketplace> or an update"
  - "D-RG10-02 / R25 applied: the hooks runtime counts plugin drops; a start whose count moved during its state read registers none and ends the skill's earlier start, whatever plugin the drop named"
  - "NFR-2 applied: a failed start registers nothing and writes one line naming the error's class; nothing rejects into the typed line's input handler"
requirements-completed: []  # FMRUN-06 stays open until the phase ends
duration: 25min
completed: 2026-12-20
actuals:
  tokens: 19500
  tasks: 2
  commits: 3
plan_head_before: e5e779a5c99cf0e5a5b56120b04a979938cd2481
plan_head_after: 663ec03b0899c136a57251efcfbfbf880530766f
---

# Phase 10 Plan 05: Typed Skill Hooks Start Summary

**A typed `/skill:<name>` now starts its frontmatter hooks through the real hooks routing, after its own line's prompt hooks (D-RG10-01); every start the starter cannot decide registers nothing with one debug line, no failure reaches the typed line (NFR-2), and a plugin drop during the start's state read makes it register nothing (R25).**

## Performance

- **Duration:** about 25 min (Task 1 07:34 to 07:47 UTC; Task 2 07:54 to 08:03 UTC, then this record)
- **Tasks:** 2 of 2, by two executors
- **Files:** 2 created, 13 changed

## Commits

`commits: 3` counts the ledger range `e5e779a5..663ec03b`, which holds the orchestrator's ruling commit b0ae1eac between the two tasks.

| Step | Commit | Title |
|------|--------|-------|
| Task 1 | 84085f7b | feat(skills): start a typed skill's frontmatter hooks |
| (orchestrator) | b0ae1eac | docs(hooks): rule on a plugin drop that overlaps a skill start |
| Task 2 | 663ec03b | feat(skills): refuse a skill hook start that cannot be decided |

Both task commits passed the commit hook's `npm run check:commit` on its first pass.

## Task 1: the typed start (84085f7b)

`orchestrators/skill-hooks.ts` (new):

- `SkillHooksStart { skill, file, hooks, declared }`; `SkillHookStarter { start(start, ctx: Pick<ExtensionContext, "cwd" | "isProjectTrusted">): Promise<void> }` (a property, so tests read it as a value); `NO_SKILL_HOOK_STARTER`, which does nothing; `SkillHookDependencies { loadState, getAgentDir }`, whose `loadState` returns a narrow structural state view that the real `loadState` fits.
- `skillHooksStartOf(skill, file, frontmatter)`, the one start reader of every path: `undefined` for a forking frontmatter (D-RG10-01, R10) and for no `hooks` key with no record member; else the generated name, the staged file, the record's raw value, and `declared`.
- `createSkillHookStarter(routing, dependencies)`: finds the scope whose staged skills directory holds exactly `<skill>/SKILL.md`, reads that scope's state, finds the record of that scope whose `resources.skills` lists the skill, skips a disabled record, and calls `routing.startSkillHooks` with `asAbsolutePluginRoot(resolvedSource)` and `recordedOptionsOf(record)`, as `tryHydrateOnePlugin` builds them.

`orchestrators/skill-invocation.ts`: the `ok` arm gains `readonly hooks: SkillHooksStart | undefined`, set by `fillSkill` from `skillHooksStartOf(skill.name, skill.location, parsed.frontmatter)`.

`edge/skill-aliases.ts`: `registerSkillAliases(..., startHooks: SkillHookStarter = NO_SKILL_HOOK_STARTER)`. `invoke` awaits `startHooks.start(outcome.hooks, ctx)` right before `return inline(model)`, on the `fork === undefined` branch only; the fork path, its inline fallback, and an abort start none.

`index.ts`: `const skillHookStarter = child ? NO_SKILL_HOOK_STARTER : createSkillHookStarter(hooksRouting);`, passed last to `registerSkillAliases` with `invokeBridgedSkill` and `randomUUID` before it. No `pi.on` site was added; `test/index.test.ts` passed unchanged.

### Red run (Task 1)

157 tests, 27 failed, on the source of e5e779a5:

- `test/orchestrators/skill-hooks.test.ts`: the whole file, `ERR_MODULE_NOT_FOUND`.
- `test/orchestrators/skill-invocation.test.ts`: 25 cases with an `ok` outcome, each for the missing `hooks` member, among them `D-RG10-01: a typed skill whose record holds hooks carries their start with its staged file`, `D-RG10-01: a typed skill whose frontmatter forks carries no hooks start, whatever hooks it holds`, `D-RG10-01: a typed skill with no hooks key and no record member carries no hooks start`.
- `test/edge/skill-aliases.test.ts`: `D-RG10-01: a typed skill starts its hooks once and waits for the start before its run settings and text` (the starter was never called).

Green: 237 of 237 over the four files.

### Guard mutations (Task 1)

| # | Mutation | Cases that failed |
|---|----------|-------------------|
| M1 | the typed path does not call the starter | the order case |
| M2 | the start runs after the transform | the order case |
| M3 | the start is not awaited | the order case |
| M4 | the start also runs on the fork path | the order case, `FMRUN-04 / D-RG10-01`, both `HTYP-08 / D-RG10-01` rows |
| M5 | the start reader ignores a fork | the reader fork case, the invocation fork case |
| M6 | the start reader drops the record member | the reader full case, the invocation record case |
| M7 | the start reader gives a start for no key and no member | the reader none case and 21 invocation cases |
| M8 | the starter reads the project scope without trust | the untrusted case |
| M9 | the starter starts a disabled plugin's skill | the disabled row |
| M10 | the starter ignores the marketplace scope | the other-scope row |
| M11 | the starter drops the recorded options | the trusted project case |
| M12 | the `ok` outcome carries no hooks start | the invocation record case |
| M13 | the factory gives a child the real starter | none: survives (see Deviations 7) |
| M14 | the factory gives the main session the no-op starter | none: survives; the typed scenarios of 10-06 catch it |

## Task 2: fail closed, NFR-2, and R25 (663ec03b)

`orchestrators/skill-hooks.ts`:

- `start` runs the whole start (`startOnce`) in one try and catch. A start that registers nothing writes one line, `[skill-hooks] skill <skill> starts no hooks: <reason>`. The reasons: `its file lies under no scope's staged skills directory`; `Pi does not trust the project`; `no plugin of the <scope> scope lists it`; `its plugin <plugin>@<marketplace> is disabled`; the routing's `none` reason; R11's text, `the skill declares hooks that its staged copy does not hold; run /claude:plugin reinstall <plugin>@<marketplace>, or update the plugin to a new version, to stage them`; and for a throw, `the start failed (<error class>)`, or `(not an Error)`. A registered start writes no line.
- `scopeOf` matches the file against both scope roots by path alone; `startOnce` then refuses a project-scope file when `ctx.isProjectTrusted()` is false, before any state read. The two paths thus get their own lines.
- R25: `startOnce` takes `routing.pluginHookDrops()` right before `loadState` and passes it as `drops` to `startSkillHooks`.
- R11 with R21: a start with no record value still goes to the routing, so the overlay ends the skill's earlier share and rebuilds; the starter writes the R11 line when the frontmatter declares `hooks`, and none when it does not.
- A value the hooks parser refuses (`invalid`) gets no line from the starter: the parser already wrote `[hooks] : must be object`, so the outcome has one line.

`bridges/hooks/`:

- `runtime.ts`: `pluginHookDrops(): number` and `countPluginHookDrop(): void`, a counter per runtime.
- `routing-state.ts`: `RoutingStateOperations` picks and binds both.
- `skill-hook-overlay.ts`: `SkillHooksInput.drops: number` (required). `storeSkillHooks` deletes the skill's earlier share first, as before, then answers `none` (`a plugin's hooks were dropped while the start read its state`) when `drops` differs from the count, then the trust check, then `none` (`the skill's record holds no hooks`) for an `undefined` value, then `invalid` for a value the parser refuses. `dropPluginSkillHooks` counts a drop on every call, also for a plugin with no share, as the plugin's own hooks leave too; `dropProjectSkillHooks` counts one drop on every call, also when no project share exists.
- `event-router.ts`: `EventRouterRoutingState` picks both members; `HooksRouting.pluginHookDrops` is the runtime's own function. `removePluginConfigFromCache` reaches the count through `dropPluginSkillHooks`, and the untrusted project hydrate through `dropProjectSkillHooks`. Every production drop path goes through `removePluginConfigFromCache` (disable, uninstall, update swap, reinstall, the install disable cascade, marketplace remove, reset), so each moves the count. The trusted project hydrate's refill of the plugin cache does not count: it changes no plugin record. Complexity of `event-router.ts` is unchanged (both ceilings pass).

`10-VALIDATION.md`: the row "A start inside a pi-subagents child registers nothing" now says that no case of `test/index.test.ts` types a skill line and why, and names only `test/orchestrators/skill-hooks.test.ts` as its unit test (see Deviations 7).

### Red run (Task 2)

Red (tests written, source of b0ae1eac):

- `test/orchestrators/skill-hooks.test.ts`: 16 of 25 failed. The line cases (untrusted project, no staged directory, the four rows `D-RG10-03: a start routes nothing and says why when ...`, the routing's reason) failed on `[]` lines; `NFR-2: a start whose state read fails does not reject, routes nothing, and says why` and both `NFR-2 / T-10-12: a start whose routing throws ...` rows failed with `Got unwanted rejection`; the R11 case, the R11-without-declaration case, and the parser case found the extra parser line `[hooks] : must be object` (the old code passed `undefined` to the parser); both R25 cases (`D-RG10-02: a start whose plugin's hooks are dropped during its state read routes nothing and says why`, `D-RG10-02: a drop of another plugin during the state read also refuses the start, which ends the skill's earlier start`) found the skill's hook routed; `T-10-12: no line of the starter holds a hook's command` failed. `FMRUN-06: two overlapping starts of two skills of one plugin both register, in the order their state reads finish` passed in the red run, as an edge guard of what Task 1 built.
- the four `bridges/hooks` test files: 10 of 469 failed: the counter cases of `runtime.test.ts` and `routing-state.test.ts`, the new `storeSkillHooks` drop and no-value cases, the `invalid` row, the two count cases of the drop functions, and the two `event-router.test.ts` cases (`D-RG10-02: a plugin removal moves the drop count, so a start that read the count before it registers none`, `D-RG10-02: a project hydrate in a project that Pi does not trust moves the drop count`).

Green: 494 of 494 over the five files; 100% direct coverage of each of the five pairs.

### Guard mutations (Task 2)

Each source was copied to `tmp/red-run/10-05b-mut-<name>` first, mutated, tested over `skill-hooks.test.ts`, `skill-hook-overlay.test.ts`, and `event-router.test.ts`, restored from the copy, and compared with `cmp` (script: `/tmp/claude-1000/s/097340913929/scratchpad/10-05b-mutate.py`). Every mutation turned cases red:

| # | Mutation | Cases that failed |
|---|----------|-------------------|
| G1 | no guard around the start | the state-read case, both routing-throw rows, the bad-source row, the marker case |
| G2 | the overlay skips the drop compare | both starter R25 cases, the overlay drop case, the router removal case |
| G3 | the starter takes the count after its read | both starter R25 cases |
| G4 | a plugin drop is not counted | both starter R25 cases, the router removal case, the no-share count case |
| G5 | the untrusted project drop is not counted | the hydrate count case, the no-share project count case |
| G6 | an R11 start returns before the routing | the R11 case, the no-declaration case (the earlier share stayed) |
| G7 | the guard's line holds the error message | the four throw rows, the marker case |
| G8 | the starter writes a line for `invalid` | the parser case |
| G9 | the starter's trust gate removed | the untrusted project case |

## Verification

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/skill-hooks.test.ts`: 25 of 25 (with the four bridge files: 494 of 494; with `skill-invocation.test.ts` and `skill-aliases.test.ts` too: exit 0).
- `npm run test:coverage:direct -- <file>`: exit 0 for each of the five pairs that Task 2 touched.
- `npm run typecheck`, `npm run lint`, `npm run fallow`: exit 0.
- The commit hook's `npm run check:commit`: passed.

No scenario is part of this plan (rule 12 puts them in 10-06), so no five-run check applied.

## Deviations from Plan

**1. [Plan detail] The starter's context and state types are narrow** (Task 1, questionable 10.38)
- `ctx` is `Pick<ExtensionContext, "cwd" | "isProjectTrusted">`, `start` is a property, and `SkillHookDependencies.loadState` returns a structural view. `SkillHookDependencies` is exported because the exported `createSkillHookStarter` names it (fallow `private-type-leak`).

**2. [Coverage - Rule 3] The fail-closed branches came with Task 1, without their lines** (questionable 10.39)
- Each commit needs 100% direct coverage of `skill-hooks.ts`, so Task 1 had the branches (no scope, untrusted project, no record, other-scope marketplace, disabled plugin) with "routes nothing" cases; Task 2 added the line of each.

**3. [Added case] Task 1 added the other-scope marketplace row and the exact-file match** (questionable 10.37, 10.40).

**4. [fallow dupes, lint] Test shape in Task 1**
- The no-start checks of the fork, inline-fallback, not-bridged, and abort paths extend existing `skill-aliases.test.ts` cases (retitled with D-RG10-01) instead of copying them; the starter tests assert the real routing table, as `sonarjs/assertions-in-tests` does not count a strong-mock `verify`.

**5. [Orchestrator note - R25] The plugin drop count, outside the plan's files**
- Ruling R25 came after Task 1. Task 2 changed `runtime.ts`, `routing-state.ts`, `skill-hook-overlay.ts`, and `event-router.ts` and their tests, which the plan's `files_modified` does not name. The compare sits in `storeSkillHooks`, behind a required `drops` field, so no caller can skip it.

**6. [Orchestrator note - R11 with R21, one line per outcome] Two overlay outcomes**
- `storeSkillHooks` answers `none` for an `undefined` value without calling the parser (the old path wrote the parser's schema line and the reason `hooks: must be object`), and answers the new kind `invalid` for a value the parser refuses, so the starter writes no second line. The overlay row `a value that is not a mapping` now expects `invalid`.

**7. [Orchestrator note - the factory's child arm] No case in `test/index.test.ts`**
- Guard M13 (a child gets the real starter) survives `test/index.test.ts`. That file's harness keeps the skill alias `input` listener to itself (`It.willCapture` with no returned handle), and a typed skill there would need Pi's command list, a staged file, the run record, and more expectations on strict mocks; no existing child case reaches the alias handler. So the row of `10-VALIDATION.md` for a start inside a child now gives that reason and names `test/orchestrators/skill-hooks.test.ts` (the no-op starter routes nothing) as its unit test.

**8. [Changed Task 1 code] `scopeOf` matches both roots by path; the trust check follows**
- Task 1's `scopeOf` left the project root out when Pi did not trust the project, so an untrusted project file got the same answer as a file under no staged directory. Task 2 gives each its own line. No state is read for an untrusted project in either form (guard G9).

**9. [Orchestrator note - one line per outcome] Not the plan's "an overlay outcome none writes one line"**
- For a value that the parser refuses, the one line is the parser's own (`[hooks] : must be object`), which does not name the skill.

**10. [Lint] A reasoned `eslint-disable-next-line @typescript-eslint/only-throw-error`** in `skill-hooks.test.ts`, for the row whose routing throws a value that is not an Error.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: race | `orchestrators/skill-hooks.ts`, `bridges/hooks/skill-hook-overlay.ts` | R25: a disable, uninstall, update, marketplace remove, reset, or the background autoupdate (D-PL8-01) can drop a plugin's hooks while a start awaits its `state.json` read; without a check the start registered the plugin's old hooks after the drop. Mitigated: the runtime counts plugin drops, the start takes the count before its read, and `storeSkillHooks` refuses a start whose count moved, ending the skill's earlier share. Cases: both starter R25 cases, the overlay drop case, the router removal and hydrate cases; guards G2 to G5. |

T-10-10: the untrusted project case and the disabled row (guards M8, M9, G9). T-10-11: the no-op starter case; the wiring has no case in `test/index.test.ts` (Deviations 7). T-10-12: `T-10-12: no line of the starter holds a hook's command` and the two routing-throw rows (guard G7). T-10-13: the NFR-2 cases (guard G1).

## Questionable decisions

From Task 1:

- **10.35** The starter is the last, defaulted parameter of `registerSkillAliases`.
- **10.36** The typed line awaits the start inside the `input` handler.
- **10.37** The starter matches the skill's own staged file exactly.
- **10.38** The starter takes only `cwd` and `isProjectTrusted`, and a narrow state view.
- **10.39** The fail-closed branches came with Task 1, without their debug lines.
- **10.40** A record in a marketplace of the other scope starts nothing.

From Task 2:

- **10.41** A drop of any plugin during a start's state read refuses the start, not only a drop of the start's own plugin; other option: count drops per plugin.
- **10.42** The guard's line names the error's class only, never its message; other option: the message, which a routing error could fill with a hook's command.
- **10.43** A value the hooks parser refuses gets only the parser's line, which does not name the skill; other option: a second line from the starter.
- **10.44** The drop count is a required field of the routing input, so the replay at `/reload` must take one too; other option: an optional field.
- **10.45** A start with no record value goes through the routing so that it ends the earlier start, and the R11 line wins over any other reason of that start; other option: a separate end operation of the routing.
- **10.46** A start that stops before the routing (no staged directory, an untrusted project, no record, a disabled record, a failed read, a throw) leaves an earlier share of the skill in memory as it was; other option: end it, at least on the disabled path, where the plugin is known.
- **10.47** The untrusted project hydrate counts a drop on every call; the trusted hydrate's refill counts none.
- **10.48** The child arm of the factory has no case in `test/index.test.ts`; the validation row gives the reason.

## What the next plans must know

- 10-06: guard M14 (the factory gives the main session the no-op starter) is the red run of the typed scenarios. A debug line now exists for every refused start: `[skill-hooks] skill <name> starts no hooks: <reason>`, under `PI_CLAUDE_MARKETPLACE_DEBUG=1`.
- 10-07 and 10-11: `startSkillHooks` requires `drops`. Take `routing.pluginHookDrops()` before any await that precedes the registration (the replay's state read included); a stale value refuses the start and ends the skill's earlier share.
- 10-11 (R21 in the session file): the in-memory share is ended by the overlay on every routing call, but a start that stops before the routing (decision 10.46) ends nothing in memory. Its session entry must still record the end, as R21 says.
- A plugin disabled or removed by ANOTHER Pi process leaves this runtime's shares of its skills in place until the next drop or `/reload`; a start that then reads the disabled record writes its line and keeps the earlier share (10.46). R21 names the cross-process limit; this is one more instance of it.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts (exports `createSkillHookStarter`, `NO_SKILL_HOOK_STARTER`, `skillHooksStartOf`)
- FOUND: test/orchestrators/skill-hooks.test.ts
- FOUND: `skillHooksStartOf` in `orchestrators/skill-invocation.ts`; `startHooks` in `edge/skill-aliases.ts`
- FOUND: commits 84085f7b and 663ec03b are ancestors of HEAD
