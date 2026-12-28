---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 06
subsystem: mcp
tags: [user-config, saved-options, pi-mcp-adapter, builtin-mcp, credentials, process-env]

requires:
  - "01-01: the store in pluginConfigs, the option rules, and readSavedOptions"
  - "01-04: /claude:plugin configure, which saves the values that the scenarios use"
provides:
  - "The option variables of pi-mcp-adapter, the built-in registration, the MCP phase of an install, and the MCP stage of an update read the user's saved values"
  - "fillOptionValue(text, env, fieldClasses): one fill of the variable names inside an option value (held)"
  - "adapterOptionValues(mcpValues, env): the values of one plugin as pi-mcp-adapter's servers get them (held)"
  - "OptionScopeOutcome.leave: the option variables that an apply after a command does not touch (held)"
affects: [held-back servers, load rows, info, documentation of plugin options]

actuals:
  tokens: 33600
  tasks: 3
  commits: 1
plan_head_before: 71747a79792e4482b40c0a938fe9e487617e9ad3
plan_head_after: bb1bbe2bf0558346b77030ec6fcfe6b6c6648631

tech-stack:
  added: []
  patterns:
    - "The code below the orchestrators gets resolved options; only orchestrators and the entry point read the saved values"
    - "An option value is filled before anything judges it, and the judge and the writer use the same filled text"

key-files:
  created:
    - features/mcp-server/saved-options.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/substitute.ts
    - extensions/pi-claude-marketplace/shared/session-env.ts
    - test/bridges/mcp/expansion-cases.ts

key-decisions:
  - "Under Pi's built-in MCP a name inside a value is withheld by the rule of its own field; under pi-mcp-adapter by the rules of both field classes"
  - "A lower-case spelling of a CLAUDE_ or PI_CLAUDE_MARKETPLACE_ name also stays as written"
  - "The apply after a command leaves the variable of an option with no usable value; a start and a load remove it"

patterns-established:
  - "The option rows of expansion-cases.ts share OPTION_ENVIRONMENT, so a marker that an implementation expands shows in the output"

requirements-completed: [OPTUSE-04, OPTST-03]

coverage:
  - id: D1
    description: "A plugin's MCP server gets the saved value after one reload, under both MCP implementations"
    requirement: "OPTUSE-04"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A stdio server gets a changed option value after one reload (D-PO1-05)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A server of a project plugin gets the value of the user's file"
    requirement: "OPTST-03"
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin-options.test.ts#D-PO1-01: a load gives the variables of both scopes the values of the user's file, from one read"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A server of a project plugin gets the value that the user saved (D-PO1-01)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Variable names inside a value are filled once, and never with a withheld name (held)"
    requirement: "OPTUSE-04"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A variable name inside an option value is filled from Pi's environment (D-PO1-05)"
        status: pass
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#An option value cannot read a credential or the option of another plugin (D-PO1-05, AVAR-05)"
        status: pass
    human_judgment: true
    rationale: "The plan sets the verification of its prohibition to judgment. See the first questionable decision."
  - id: D4
    description: "A command does not take a value away from a server that still uses it (held)"
    requirement: "OPTUSE-04"
    verification:
      - kind: e2e
        ref: "features/mcp-server/saved-options.feature#A server keeps the old option value until the reload when the new one does not fit (D-PO1-06)"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 06: Saved values in MCP servers Summary

> **Update:** Nothing of this plan is held any more. On 2026-12-26 the maintainer approved that the two IPv6 cases skip themselves on a machine without IPv6 (`65ca5d6`). After that, task 2 is committed as `c85748f` and task 3 as `f5a01d5`, each through the full commit hook. Where the text below says "held" or "not committed", it describes the state before that.

**A plugin's MCP server gets the saved value of each option it names after one `/reload`, under pi-mcp-adapter and under Pi's built-in MCP, with the variable names inside a value filled once and never with a withheld credential.**

## Performance

- **Duration:** about 45 min
- **Completed:** 2026-12-26
- **Tasks:** 3, of which 2 are held as patches
- **Files modified:** 28 with the held patches, this file not counted

## Accomplishments

- The option variables, the built-in registration, the MCP phase of an install, and the MCP stage of an update read the saved values. Skills, commands, and agents still get the defaults.
- `mcp-adapter.json` holds no saved value. A scenario compares the entry before and after a change.
- `${NAME}` and `${NAME:-text}` inside a value are filled once, before a server is judged. Names of Claude Code and of this extension stay as written. No notice names a variable from inside a value.
- After a hand edit, a command leaves the variable of an option whose new value does not fit. The next load or start removes it.

## Task Commits

1. **Task 1: saved values reach the servers** - `bb1bbe2` (feat). Its checks passed end to end, so the work went on.
2. **Task 2: variable names inside a value** - held, `1.patch` with `1-message.txt`
3. **Task 3: the old value stays until the reload** - held, `2.patch` with `2-message.txt`

**Held:** both patches are in `/tmp/claude-0/s/747546746061/scratchpad/held-01-06/` and apply in order on `bb1bbe2`. Task 2 changes `test/bridges/mcp/expansion-cases.ts`. A commit with that file runs every coverage pair, and two cases of `test/platform/http-hook-request.test.ts` need IPv6, which this machine does not have. Task 3 changes the same functions as task 2. Applying both patches to `bb1bbe2` gives the exact tree that the checks below ran on.

The commit passed the hook (`npm run check:commit`). The environment sets `SKIP=trufflehog`, so the hook left out its TruffleHog step.

## Checks

| Check | Result |
| ----- | ------ |
| Each new scenario before its code | failed for the expected reason |
| `saved-options` and `options` (adapter), both patches applied | passed, 22 scenarios |
| `saved-options` and `builtin-options` (builtin), both patches applied | passed, 14 scenarios |
| `saved-options`, only the first patch applied | passed under both profiles, 7 scenarios each |
| Regression of the plan with `lifecycle`, `invocation`, and `hook/options` (adapter) | passed, 124 scenarios |
| Regression of the plan with `lifecycle` and `invocation` (builtin) | passed, 69 scenarios |
| The two conformance tests against the installed adapter and Pi | passed, 138 tests |
| `npm run check:static` (types, ESLint, fallow, and more), both patches applied | exit 0 |
| `npm run test:unpaired`, both patches applied | exit 0 |
| Direct coverage of every changed source module | exit 0 |
| `npm run check`, `npm run check:merge`, a whole cucumber profile | not run, left to the phase |

## Deviations from Plan

**1. [Rule 3 - Blocking] `features/step_definitions/mcp-implementation.steps.ts` changed.** The step that starts Pi with a variable set it after this extension had loaded, so the first start did not see it. A variable from the user's shell is there from the start. The step now loads the extension that sets the variable first. The five other scenarios that use the step pass. Held with task 2.

**2. The credential in the scenario is `MCP_CLIENT_SECRET`, not `AWS_SECRET_ACCESS_KEY`.** The scenario uses a stdio server, and AVAR-05 withholds the AWS name only from a remote field. Unit and conformance rows cover the AWS name in `url` and `headers`. See the first questionable decision.

**3. `bridges/mcp/builtin-entry.ts` did not change.** The built-in fill sits in `optionSegment` of `domain/claude-mcp-variables.ts`, which writes the text of an option into a field.

**4. Tasks 2 and 3 are not committed.** See Task Commits.

## Issues Encountered

- **A tool list can stay old under pi-mcp-adapter.** The adapter saves its tool list at the end of a session, under a hash of the entry with the variables of that moment. After `configure`, the old list is saved under the new hash. The server itself starts with the new value, but a tool name or description that depends on an option value is old until the server first connects. The scenarios check answers and arguments and not tool names.
- At the first start in a trusted project, the adapter gives a project server an empty text for each option until one `/reload`. The context file of this phase already records this.

## Questionable decisions

- **A remote credential name is filled in a stdio field under the built-in MCP.** The plan says two things: `${AWS_SECRET_ACCESS_KEY}` gives an empty text "under each implementation", and the built-in fill uses "the field's own class". I followed the second, which is the exact AVAR-05 rule: Claude Code also gives this name to a stdio server that names it in its own `env`. So a user who saves this name in a value gives the credential to a stdio server. Under pi-mcp-adapter the text is empty. Alternative: both classes under the built-in MCP too. Cost to change: one argument in `optionSegment` and three test rows.
- **A lower-case spelling of a reserved name stays as written too.** Windows reads variable names without case, so `${pi_claude_marketplace_option_…}` could read another plugin's option there. Alternative: the exact prefixes only. Cost to change: one call.
- **An unset credential name gives its default text**, as the plan says. In a plugin's own remote field, Claude Code writes an empty text even then. Cost to change: small.
- **An install with a required option that has only a saved value still needs `--partial`.** The resolver (`domain/plugin-resolver.ts`) does not read saved values and reports `options not set`. The server is written with the saved value all the same. Alternative: give the resolver the saved values, in another plan. Cost to change: medium.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- **A home path is judged only when a plugin is staged.** Under pi-mcp-adapter, a value that changes to `~/...` after the install goes into the process variable at the next command or load, and the adapter then starts a program under the user's home. Plan 08 must judge it at the load, and also in the apply after a command, where the entry is still enabled. The built-in MCP judges it at each registration.
- `mcpOptionBlock` judges the values that it gets. Pass it the result of `adapterOptionValues` under pi-mcp-adapter.
- `stateVariables` in `orchestrators/plugin-options.ts` gives the names of options with no usable value. A new reason to hold a server back belongs there too.
- The step `the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin ...` replaces `pluginConfigs` and keeps the rest of the file.
- After the first reload with a value that does not fit, a server under pi-mcp-adapter still starts with an empty text. Plan 08 holds it back.

---

_Completed: 2026-12-26_

## Self-Check: PASSED

The commit is on the branch, each file under `key-files` exists, and both patches apply in order on it.
