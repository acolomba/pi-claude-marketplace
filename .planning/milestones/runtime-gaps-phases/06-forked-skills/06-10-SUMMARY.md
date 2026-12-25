---
phase: 06-forked-skills
plan: 10
subsystem: fork
status: complete
tags: [fork, skills, pi-subagents, background, run-settings, FMRUN-04, D-RG6-04]
requires: [06-06]
provides:
  - a background fork with a rule names the child entry `fork-child.ts` in its agent's `subagentOnlyExtensions`; one with no rule names none
  - a fork with a rule fails with `ENTRY_MISSING` in both lanes when the entry file is missing, before anything registers
  - the mark `fork-binding-judged` on `globalThis`, which the whole extension sets last in a pi-subagents child
  - in a background child whose binding holds a rule or cannot be read, the child entry refuses every tool call until the mark is set, and blocks nothing after
  - a profile Pi option of the cucumber harness that loads the child entry in place of the real extension
affects: [06-07, 06-08, 06-09]
tech-stack:
  added: []
  patterns:
    - the whole extension marks a child as judged at the end of its factory, so a factory that throws leaves the entry refusing
    - the child entry's guard reads the mark at each call, so the load order of the entry and the whole extension does not matter
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/fork-child.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - features/lib/pi-rpc.ts
    - features/support/world.ts
    - features/step_definitions/companion.steps.ts
    - features/skill/fork.feature
    - test/fork-child.test.ts
    - test/index.test.ts
    - test/orchestrators/fork/fork-launch.test.ts
    - test/orchestrators/fork/run-fork.test.ts
decisions:
  - "A limited background fork's agent names the child entry, which refuses every tool call in a child where the whole extension did not mark that it judges; the mark is set last in the factory of a pi-subagents child (D-RG6-04)."
  - "The fork runner reads the entry file's existence for every fork, background ones with no rule too; only a fork with a rule fails when it is missing."
metrics:
  duration: 13m (from the plan's base commit at 10:59 to the task commit at 11:11, local time)
  completed: 2026-12-18
actuals:
  tokens: 7421
  tasks: 1
  commits: 1
plan_head_before: 984f8daa681d6503e0fb49f8e6f172f3f345d18e
plan_head_after: d0043ed5ef8cd0df1e916e77288d3914452967d6
---

# Phase 06 Plan 10: The child entry guards a limited background fork Summary

A background fork whose skill has a tool limit now carries this extension's child entry into its child. When the child loads the whole extension, the whole extension judges each tool call as before, hooks included. When it does not, as for a user who loads the extension only with Pi's `--extension` flag, the entry refuses every tool call with `This extension did not load in the child of this fork, so every tool call is refused.` (FMRUN-04, D-RG6-04).

## Commits

| Task | Commit   | Title                                                                  |
| ---- | -------- | ---------------------------------------------------------------------- |
| 1    | d0043ed5 | fix(skills): refuse tools in a fork child the extension does not judge |

## What changed

- `orchestrators/fork/fork-launch.ts`: `markForkBindingJudged(slot = globalThis)` sets `true` under `Symbol.for("pi-claude-marketplace.fork-binding-judged.v1")`. `forkBindingJudged(slot = globalThis)` is true only for that value and false for any other value or a read that throws.
- `index.ts`: in a pi-subagents child, the factory calls `markForkBindingJudged()` as its last statement, after `registerRunSettings`. The factory has no early return, so a throw anywhere before leaves no mark, and the mark never comes before the judge.
- `fork-child.ts`: a third parameter `env = process.env`. Under `PI_SUBAGENT_CHILD=1` it reads `readForkBinding(env)` once at load. With no binding or no rule it registers nothing. With a rule or an unreadable binding it registers one `tool_call` handler, which gives `undefined` once the mark is set and the refusal before. The waiting-child branch is unchanged.
- `orchestrators/fork/run-fork.ts`: `entryExists()` runs for every fork. A fork with a rule and no entry file ends with `ENTRY_MISSING` in both lanes, after the shutdown and stop checks and before the size check, the registration, and the spawn. A background fork names `FORK_CHILD_ENTRY` in `subagentOnlyExtensions` when its launch rules are not empty.
- Harness: `RpcProfile.realExtension` and `PiArgumentOptions.realExtension` in `features/lib/pi-rpc.ts` replace the real extension in the load order. `PiProfile.forkChildEntryOnly` in `features/support/world.ts` sets it to the child entry. There is one new Given step and one new scenario in `features/skill/fork.feature`.

## What pi-subagents 0.89.2 does, as read

- `src/runs/shared/child-tool-plan.js:274-316`: `subagentOnlyExtensions` go into `ordinaryExtensionArgs` both when ambient extensions are on and when they are off. Only `capabilityCeiling.denyExtensions` removes them (`configuredExtensions` is `[]`, and `disableAmbientExtensions` is true).
- `src/runs/shared/child-session.js:456-467`: the child's `DefaultResourceLoader` gets `noExtensions: !launch.ambientExtensions` and `additionalExtensionPaths: launch.extensionPaths`. So the entry loads whether or not the whole extension is in Pi's settings.
- `src/runs/background/async-execution.js:1843,1998` and `subagent-runner.js:509,859`: a runtime agent's `subagentOnlyExtensions` (accepted by `runtime-agent-registry.js:197,231`) reach the runner step of an RPC `spawn`.
- The guard mutation below proves the entry loads in a real runner child. With the entry blocking every call, the `PreToolUse` row of the real child's hooks went away.

## Red records

All observed by this executor on 2026-12-18, Node v26.15.1.

- **fork-launch unit cases:** the file failed to load with `SyntaxError: ... does not provide an export named 'forkBindingJudged'`.
- **fork-child unit cases:** first the file failed to load on the missing `markForkBindingJudged` export. With the export in place and the entry unchanged, all five new cases failed. The entry ignored the `env` argument and took the waiting-child branch. For no binding and for a binding with no rule, the strict mock reported `Didn't expect extension API.on("tool_call", ...)`. For a rule, an unreadable binding, and the marked child, it reported `Didn't expect extension API.on("before_agent_start", ...)`.
- **run-fork unit cases:** two failed. The limited background fork's definition lacked `subagentOnlyExtensions: [<repo>/extensions/pi-claude-marketplace/fork-child.ts]`. The limited background fork with a missing entry ended `{ kind: "launched", asyncId: "run-7" }` where `ENTRY_MISSING` was expected. The no-rule case passed at once, because it pins the old shape.
- **index unit cases:** `a factory in a pi-subagents child sets the mark ...` failed with `expected: true` and actual `undefined`. The main-session case passed at once, because it pins the absence.
- **Scenario** "A fork's background child that loads only the child entry refuses every tool call" (adapter, before the source change): it failed at `Then the model receives these calls:`. The tool result was `read returned: kept` where the refusal was expected. The entry loaded alone and let the read through.

## Guard mutation

With the background guard in `fork-child.ts` changed to return the refusal whether or not the mark is set, the 06-06 real-child scenario ("A typed skill that forks in the background runs in a real child under its Claude agent's name, keeps its limits, and wakes the model with pi-subagents' notice", adapter) failed at `Then the hooks of the real fork's child record these runs:`. The `PreToolUse | Bash | Explore` row was missing, because the entry's block came before the plugin's hooks. The file was restored from a copy, and `diff` was empty. Unchanged, that scenario passed (about 41 s).

## Verification

- The plan's `<verify>` block: `npm run test:coverage:direct` passed for `test/fork-child.test.ts`, `test/orchestrators/fork/fork-launch.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, and `test/index.test.ts`, each at 100 percent. The refusal text appears once in `features/skill/fork.feature`.
- `grep -c subagentOnlyExtensions extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts` prints 1.
- `npm run test:cucumber:profile -- --profile adapter features/skill/fork.feature`: 25 scenarios passed (320 steps), the new one included.
- `npm run test:cucumber:profile -- --profile builtin features/skill/fork.feature`: 1 scenario passed. The builtin profile runs only `@mcp` and `@builtin-only` scenarios, so the new scenario, which has no tag, ran under builtin by name with `--world-parameters '{"mcpImplementation":"builtin"}'` and passed.
- After the last edit of `world.ts`, the new scenario passed again under adapter.
- `npm run fallow` passed. The commit hook (`npm run check:commit`) passed. The full `npm run check` has not run; the orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The harness could not start Pi without the real extension**
- **Issue:** `piArguments` in `features/lib/pi-rpc.ts` always loads `extensions/pi-claude-marketplace/index.ts`, so `world.ts` alone could not replace it.
- **Fix:** a `realExtension` option in `RpcProfile` and `PiArgumentOptions`, which `startRpcPi` passes on, and a `forkChildEntryOnly` profile flag in `world.ts`. `features/lib/pi-rpc.ts` is outside the plan's file list.
- **Commit:** d0043ed5

**2. [Rule 3 - Blocking] A `new URL(...)` path in the harness made fallow see an import of `fork-child.ts`**
- **Issue:** fallow reads `new URL("<file>", import.meta.url)` as a reference. The first commit attempt failed on a stale `unused-export` suppression on the entry's default export.
- **Fix:** `world.ts` builds the path with `path.join` from the repository root, as `features/lib/real-subagent-child.ts` does. The marker stays, because pi-subagents loads that default and no module imports it.
- **Commit:** d0043ed5

**3. [Code shape] The entry takes `env` as a parameter**
- The plan allows it. The new unit cases pass the child's environment and do not touch `process.env`. The old case "D-MB-12: under PI_SUBAGENT_CHILD=1 the entry registers nothing" became the two "registers nothing" cases for no binding and for a binding with no rule.

**4. [Code shape] Entry-file read for a background fork with no rule**
- The runner reads the entry file's existence for every fork, as the plan allows. A missing file fails only a fork with a rule.

**5. [Acceptance wording] The builtin run of the new scenario**
- The suite's builtin profile filters out untagged scenarios, so "passes under the builtin profile" was checked by name, with the builtin world parameter (see Verification). No tag was added.

## Fail-open paths that stay

1. **A capability ceiling that denies extensions.** `denyExtensions: true`, which only a host integration can register through pi-subagents' API, removes the ambient extensions and the `subagentOnlyExtensions` (`child-tool-plan.js:274-306`). No code of this extension runs in that child (T-06-42).
2. **A background child that the model starts with pi-subagents' own `subagent` tool.** It has no runtime agent of this extension, so no entry goes with it. In a Pi that loads this extension only with `--extension`, the inherited limits of D-RG5-07 do not reach that child.
3. **A child entry that does not load in a child without the whole extension** (found by this executor). pi-subagents skips a `subagentOnlyExtensions` file that fails to load, with no error (R13). The waiting lane checks the entry's own mark (R13). The background lane cannot, because the child is another process. A file that exists but throws when it loads, such as a broken install, together with a child that does not load the whole extension, lets the body run with no limits. The plan's prohibition is scoped to "when the child entry can load". The whole extension imports the same judge modules, so a break that stops the entry usually stops the whole extension too.

No other path that I found lets a limited background fork's body reach a model with no judge. A missing entry file fails the fork before anything registers. A whole extension whose factory throws leaves no mark, so the entry refuses every call. A child whose bindings cannot be read gets refusals from both the entry and the whole extension.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The mark is process-wide.** It lives on `globalThis` of the child's process. If one runner process hosted two children, the first child's whole extension would mark the second child too. A fork's agent never sets `extensions`, so in one runner the whole extension loads for every child or for none, and the case did not arise in the code I read.
- **A mismatched whole extension refuses every call.** A child that loads an older copy of the whole extension, one without the mark, next to a newer entry refuses every tool call of a limited fork. It fails closed, and the fork's body cannot use tools until the copies match.
- **The refusal text names this extension and not the reason a user can act on.** It does not say "load the extension through Pi's settings". I kept the plan's text. 06-09's documents can name the remedy.
- **Background forks with no rule also read the entry file.** This costs one `stat` for each fork, and the code has one branch fewer.

## For 06-07 to 06-09

- The real-child scenario now runs with the entry in the child. Any change to the background guard in `fork-child.ts` must keep returning `undefined` once the mark is set, or the plugin's `PreToolUse` hooks in a background child stop running.
- 06-09's compatibility document should name fail-open paths 1 to 3 above, and the remedy for the refusal text (load the extension through Pi's settings, not only with `--extension`).
- The harness can start a profile Pi with the child entry alone through `forkChildEntryOnly: true`.

## Self-Check: PASSED
