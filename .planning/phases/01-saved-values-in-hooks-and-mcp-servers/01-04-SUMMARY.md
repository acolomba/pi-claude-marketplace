---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 04
subsystem: orchestrators
tags: [configure, user-config, config-write-back, notifications, output-catalog]

requires:
  - "01-01: the store in pluginConfigs, the option rules, and readSavedOptions"
  - "01-02: the plugin status configured, the reason invalid options, and the parse error with a position only"
provides:
  - "/claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...] saves option values in the user scope's claude-plugins.json"
  - "typedOptionValue(key, option, text): one typed text as its JSON value, or a sentence that names the key and the rule"
  - "writePluginOptions: the write of one plugin's options that keeps every other member of the file"
  - "writeConfigUnderLock: the locked write of one config setting, which autoapply and configure share"
  - "CauseListError: a failure with several causes, one cause line for each"
affects: [configure in both scopes, reload hint, tab completion, load rows, output catalog]

actuals:
  tokens: 57600
  tasks: 3
  commits: 4
plan_head_before: ab8e1ed183a9082ea37bf8bdae36c9e568c38965
plan_head_after: 24ca1671d1443744aa68803ab5221b048923de08

tech-stack:
  added: []
  patterns:
    - "A command that can receive a secret checks its own arguments, and its usage errors are fixed sentences that repeat no argument"
    - "A row with several causes carries one CauseListError, which the text prints as one line for each cause"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
    - features/plugin/configure.feature
    - test/architecture/catalog-uat/fixtures/plugin-configure.ts
  modified:
    - extensions/pi-claude-marketplace/domain/option-values.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - docs/output-catalog.md
    - docs/json-output.md

key-decisions:
  - "The check of the pairs, the load of the file, and the write run as one step under the user scope's lock"
  - "A plugin that is not installed, a held lock, and a folder that cannot be made give a row in the user scope; every other refusal stands in the scope of the record"
  - "configure checks its own arguments, because the shared parser repeats a wrong argument"

patterns-established:
  - "autoapply and configure write one config setting through writeConfigUnderLock and report a refused write through notifyWriteRefusal"

requirements-completed: [OPTST-01, OPTST-03, OPTCMD-03]

coverage:
  - id: D1
    description: "Saved values outlive a reload and a restart, and everything else in the file stays"
    requirement: "OPTST-01"
    verification:
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure saves option values that a hook reads after a reload and after a restart (D-PO1-07)"
        status: pass
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure keeps everything else in the user's config file (D-PO1-01)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The values of a project plugin go to the user's file"
    requirement: "OPTST-03"
    verification:
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure of a plugin of the project saves in the user's file and leaves the project's files alone (D-PO1-01)"
        status: pass
    human_judgment: false
  - id: D3
    description: "An undeclared key, a refused value, or a sensitive option saves nothing and says why"
    requirement: "OPTCMD-03"
    verification:
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure names every undeclared key and every refused value, and saves nothing (D-PO1-07)"
        status: pass
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure refuses a value outside the rule of its option (D-PO1-02)"
        status: pass
      - kind: e2e
        ref: "features/plugin/configure.feature#Configure refuses a sensitive option (D-PO1-07)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The output catalog pins the text of each row of configure"
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 04: The configure command Summary

> **Update:** Nothing of this plan is held any more. On 2026-12-26 the maintainer approved that the two IPv6 cases skip themselves on a machine without IPv6 (`65ca5d6`). After that, task 3 is committed as `d338f7b` and `541bf27`, each through the full commit hook. Where the text below says "held" or "not committed", it describes the state before that.

**`/claude:plugin configure <plugin>@<marketplace> KEY=VALUE ...` checks every pair against the options of the installed plugin and saves all of them, or none, in the user's `claude-plugins.json`.**

## Performance

- **Duration:** about 40 min
- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 47, this file not counted

## Accomplishments

- `configure` saves strings, numbers, booleans, and lists as their JSON types. Options that the line does not name, and every other member of the file, stay.
- One refused pair saves nothing. The row names every undeclared key in one line and gives each refused value its own line. JSON has one `causeChain` entry for each.
- The command stops, with the block that `pending` prints, while a config is invalid or while a missing base config protects installed plugins.
- No row, cause, usage error, or debug line repeats a typed or saved value.
- `autoapply on|off` and `configure` share one locked write.

## Task Commits

1. **Task 1: `configure` saves values**
   - `5ed3c50` (fix): the error of `autoapply` that deviation 1 describes
   - `c9d46f4` (refactor): the shared locked write
   - `070e5f3` (feat): the command
2. **Task 2: every refusal on its own line** - `24ca167` (feat)
3. **Task 3: the output catalog** - held. The commit hook runs every coverage pair when a commit stages a fixture under `test/`, and two cases of `test/platform/http-hook-request.test.ts` need IPv6, which this machine does not have. The change is in the patches that went to the orchestrator: the sample that plan 02 held, the `configure` section, and this file.

The four commits passed the hook (`npm run check:commit`). The environment sets `SKIP=trufflehog`, so the hook left out its TruffleHog step.

## Checks

| Check | Result |
| ----- | ------ |
| The new scenarios of task 1 before the code | all failed with `Unknown subcommand: "configure"` |
| The scenario with several causes before the code of task 2 | failed: the row had only the first cause |
| `configure`, `help`, `usage-errors`, `state-generation-refusal`, `autoapply` (adapter), after the last code change | passed, 225 scenarios |
| Regression: `configuration`, `failure-messages`, `command-completion`, `shared-scope-roots`, `state-lock` (adapter) | passed, 87 scenarios |
| Catalog, wire schema, JSON docs, grammar, and write-seam tests | passed |
| `npm run check:static` with the held parts | exit 0 |
| `npm run test:unpaired` with the held parts | exit 0 |
| Direct coverage of every changed source module | exit 0 |
| `npm run check`, `npm run check:merge`, the `builtin` profile | not run, as the plan leaves them to the phase |

Two of the three new scenarios of task 2 (a value outside the rule, a sensitive option) passed before the code of task 2, because task 1 already refused them. They are guards.

## Deviations from Plan

**1. [Rule 1 - Bug] `autoapply on|off` reported success for a write that did not run.** In a project that Pi does not trust, an invalid project config stopped the write, but the command printed its usual status. The shared write needs the same answer, so the fix came first, with a scenario and a unit test. Committed in `5ed3c50`.

**2. [Rule 3 - Blocking] `orchestrators/reconcile/delisted-plugins.ts` and its test changed.** The plan does not name them. `configure` shows the cause that the load shows for a record whose options do not parse (D-PG10-25), and fallow fails on a clone, so `unreadableOptionsCause` is now an exported function there. One line of `orchestrators/reconcile/README.md` now names `configure` beside `autoapply` for the D-NBC-06 check. Committed in `070e5f3`.

**3. [Rule 3 - Blocking] `catalog-wire.test.ts` and `catalog-parser.test.ts` changed.** The plan names only `catalog-contract.test.ts`, but the other two pin the same counts, and the first needs the command id of each section. The numbers rose by the nine new states and the one new section. Held.

**4. No `features/step_definitions/plugin/configure.steps.ts`.** No step was missing.

**5. Task 3 is not committed.** See Task Commits.

## Issues Encountered

- An option with `options` in `userConfig` needs a default or `required: true`. A required option with no value makes the install fail, so the feature gives its option a default.
- A yes/no word was converted for a string option at first. The unit cases found it, and only a boolean option converts now.

## Questionable decisions

- **The scope of a failed row.** Not installed, a held lock, and a folder that cannot be made stand in the user scope, whose file and lock it is. Other refusals stand in the scope of the record. Alternative: always the user scope. Cost to change: small, with the catalog and scenarios.
- **A project `state.json` that cannot be read gives the plugin's own `{unreadable}` row in the user scope**, while the user's gives a row named `state.json`. Alternative: the same row for both. Cost to change: small.
- **A value that is saved already is written again**, so the file can change its layout, as after every other command that writes it. Cost to change: one comparison.
- **The sentences for an empty value and for a sensitive option are this project's words**, because Claude Code's `configure` accepts both. Cost to change: two strings and their pins.
- **The usage sentences are fixed and this project's own**: a missing reference, a first argument that is no reference, no pair, an argument that is no pair, and a flag. They do not say which argument is wrong. Alternative: name its position. Cost to change: small.
- **A first argument that holds `=` is a bad reference**, so a pair in the wrong place is not repeated. A marketplace whose name holds `=` cannot be configured. Cost to change: one check.
- **An argument that starts with `-` is a flag**, so a key cannot start with `-`. Cost to change: one check.
- **An undeclared key is shown**, as in Claude Code's sentence. When a user types an unquoted secret that holds a space and then an `=`, the part before that `=` can appear as a key. Alternative: do not name undeclared keys. Cost to change: small, but the row then does not say what to correct.
- **Keys are printed with `JSON.stringify`**, so a key with a line end stays on one line. Cost to change: one call.
- **Two pairs of one key that fail for the same reason give one line.** Cost to change: a list in place of a set.
- **The catalog describes three states before their code exists**, as the plan says: both scopes, a disabled plugin, and saved values that cannot be read. Until plan 05 lands, the command prints one row for a plugin in both scopes and the `/reload` line for a disabled plugin.

## Known Stubs

None. The three states of the last point above are plan 05's work.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-12 to T-01-15 are mitigated as the plan says. The usage errors repeat no argument, and tests put a marked value into each position and find no trace of it. The store is read and written with own keys only, and a level that is no object is never replaced. The check and the write run under the user scope's lock. A missing base config that protects plugins stops the write.

## Next Phase Readiness

- `installedPlugin` in `orchestrators/plugin/configure.ts` takes the user scope's record first, then the project's. Plan 05 needs both records, one row for each scope, and a value that fits every record that declares the key.
- `configuredRow` always sets `needsReload: true`. Plan 05 sets `false` for a disabled plugin. The catalog fixture overrides the member by hand today and can then use the function.
- Saved values that cannot be read reach the row through the error of `writePluginOptions`, after the check of the pairs. Plan 05 checks them first.
- `configure` has no completion of its plugin reference yet.
- `CauseListError` in `shared/errors.ts` takes sentences and prints one `cause:` line for each. In JSON the row's cause has `causeChain` and `truncated` only.
- The catalog pins 386 states in 30 sections in three tests under `test/architecture/catalog-uat/`: contract, parser, and wire. A new state changes all three.

---

_Completed: 2026-12-26_

## Self-Check: PASSED

The four commits are on the branch, and each file under `key-files` exists. The catalog section and its fixture are in the held patches.
