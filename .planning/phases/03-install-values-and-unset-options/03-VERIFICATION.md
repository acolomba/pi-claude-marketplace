---
phase: 03-install-values-and-unset-options
verified: 2026-12-27T05:06:40Z
status: passed
score: 13/13 must-haves verified
covered_files: [".agents/skills/claude-tui-alignment/references/pi-differences.md", ".planning/phases/03-install-values-and-unset-options/03-01-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-01-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-02-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-02-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-03-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-03-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-04-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-04-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-05-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-05-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-06-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-06-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-07-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-07-SUMMARY.md", "CHANGELOG.md", "docs/agents-compatibility.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/option-state.ts", "extensions/pi-claude-marketplace/domain/plugin-resolver.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/completions/data.ts", "extensions/pi-claude-marketplace/edge/completions/provider.ts", "extensions/pi-claude-marketplace/edge/flag-catalog.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts", "extensions/pi-claude-marketplace/edge/router.ts", "extensions/pi-claude-marketplace/edge/scope-roots-gate.ts", "extensions/pi-claude-marketplace/orchestrators/content-fill.ts", "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/persistence/state-io.ts", "extensions/pi-claude-marketplace/shared/completion-cache.ts", "extensions/pi-claude-marketplace/shared/errors-bridges.ts", "extensions/pi-claude-marketplace/shared/notification-dispatch.ts", "extensions/pi-claude-marketplace/shared/notification-grammar.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-present.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/notify-context.ts", "extensions/pi-claude-marketplace/shared/notify-reasons.ts", "extensions/pi-claude-marketplace/shared/probe-classifiers.ts", "features/hook/failures.feature", "features/hook/options.feature", "features/marketplace/usage-errors.feature", "features/mcp-server/builtin-options.feature", "features/mcp-server/options.feature", "features/mcp-server/saved-options.feature", "features/plugin/command-completion.feature", "features/plugin/configure.feature", "features/plugin/help.feature", "features/plugin/install-options.feature", "features/plugin/install.feature", "features/plugin/options.feature", "features/plugin/shared-scope-roots.feature", "features/plugin/state-generation-refusal.feature", "features/plugin/usage-errors.feature", "features/skill/fork.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/step_definitions/plugin/installation.steps.ts", "schema/claude-plugin.schema.json", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-info.ts", "test/architecture/catalog-uat/fixtures/plugin-install.ts", "test/architecture/catalog-uat/fixtures/plugin-list.ts", "test/architecture/compat-01-no-expansion.test.ts", "test/architecture/cross-surface-reason-parity.test.ts", "test/architecture/flag-catalog-drift.test.ts", "test/architecture/json-output-docs.test.ts", "test/architecture/notify-closed-set-locks.test.ts", "test/architecture/wire-schema.test.ts", "test/bridges/hooks/dispatch-exec.test.ts", "test/bridges/hooks/spawn-helpers.test.ts", "test/domain/option-fill.test.ts", "test/domain/option-state.test.ts", "test/domain/plugin-resolver.test.ts", "test/domain/user-config.test.ts", "test/edge/completions/data.test.ts", "test/edge/completions/provider.test.ts", "test/edge/flag-catalog.test.ts", "test/edge/handlers/plugin/configure.test.ts", "test/edge/handlers/plugin/install.test.ts", "test/edge/handlers/plugin/option-pairs.test.ts", "test/edge/register.test.ts", "test/edge/router.test.ts", "test/edge/scope-roots-gate.test.ts", "test/orchestrators/content-fill.test.ts", "test/orchestrators/edge-deps.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/info.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/persistence/state-io.test.ts", "test/shared/completion-cache.test.ts", "test/shared/errors-bridges.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-grammar.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-present.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/notify-context.test.ts", "test/shared/notify-reasons.test.ts", "test/shared/probe-classifiers.test.ts"]
covered_digest: "v4:sha256:86e197efcb785050f7984235acdefcdb1dd749821b6534bd08a6c1766bf841c0"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 22
---

# Phase 3: Install Values and Unset Options Verification Report

**Phase Goal:** A user can set options while installing a plugin. A plugin with missing values installs, says what is missing, and refuses only the parts that need the value.
**Verified:** 2026-12-27T05:06:40Z
**Status:** passed, complete with 22 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** No gaps were open. After the first report, `a58c07d` corrected the two wrong statements that it named, in `docs/output-catalog.md` and `CHANGELOG.md`. Only these two changes were checked again

## Goal Achievement

The goal holds. A plugin with an unset required option installed without `--partial`, said what was missing, refused the hook, the server, the skill and the command that name the option, and ran them all after `configure` and one `/reload`. The two wrong statements in `docs/output-catalog.md` and `CHANGELOG.md` are corrected in `a58c07d`.

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTCMD-01, OPTCMD-02): values from `install --config` reach the plugin after `/reload`; an undeclared key or a refused value saves nothing, the plugin installs, and the result names each one with its reason | VERIFIED | `edge/handlers/plugin/option-pairs.ts` (`takeConfigPairs`), `install.ts`, `orchestrators/plugin/option-save.ts`, `install-flow-results.ts` (`reportInstallOptions`); `features/plugin/install-options.feature:26`, `:186`, `:209`, `:232` |
| 2 | SC2 (OPTREQ-01, OPTREQ-02): a plugin with an unset required option installs without `--partial`, and the result says how many are not set, how many are required, and the command | VERIFIED | No unsupported kind for an unset option is left in `domain/plugin-resolver.ts`; `domain/option-state.ts` (`unsetOptionsOf`); `features/plugin/options.feature:80`, `:846`, `:978` |
| 3 | SC3 (OPTREQ-03): a hook or a server that needs an unset required option is refused with the option and `/claude:plugin configure`; the other parts work, and the refused part works after set and `/reload` | VERIFIED | `bridges/hooks/spawn-helpers.ts` and `domain/user-config.ts` (`unsetOptionError`); `bridges/mcp/option-blocked-notice.ts`, `shared/option-remedies.ts`; `features/plugin/options.feature:978`, `features/hook/options.feature:675` |
| 4 | SC4 (OPTCMD-04, OPTCMD-05): `configure` with no value lists each option; `info` shows which are set; Tab offers the plugins with options and their keys | VERIFIED | `orchestrators/plugin/option-list.ts`, `info.ts`, `orchestrators/edge-deps.ts` (`configurableOptions`); `features/plugin/configure.feature:593`, `:626`; `features/plugin/options.feature:523`, `:1214`; `features/plugin/command-completion.feature:74`, `:232` |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change | VERIFIED | All `D-PO3-0` scenarios ran against the `extensions/` tree of `bd14c6f`: 121 of 151 failed. The 30 that passed guard behavior that must not change (a plugin without options has no `options:` line; 29 commands that already refused `--config` without repeating the value) |
| 6 | D-PO3-01: a record of an earlier release with the kind `userConfig` reads as fully installed, with no write; other partial kinds stay; the reason is out of the closed lists | VERIFIED | `persistence/state-io.ts` (`forgetUnsetOptionKind`); `features/plugin/options.feature:108`, `:761`, `:820`; no `options not set` is left in `extensions/`, `schema/`, `docs/` |
| 7 | D-PO3-02: wording and count of the line, its two JSON numbers, no severity change, named plugin only, also for a plugin already installed | VERIFIED | `features/plugin/options.feature:846` to `:951`, `features/plugin/install-options.feature:322`, `:394` |
| 8 | D-PO3-03: last pair wins, first `=` splits, usage errors repeat nothing, lock and config faults keep the install, no other command repeats what stands after `--config` | VERIFIED | `edge/router.ts` (`upToConfigFlag`); `features/plugin/install-options.feature:83`, `:452`, `:479`, `:503` to `:570`; both `usage-errors.feature` files. The save runs after the install lock is released (`install-flow-ledger.test.ts`) |
| 9 | D-PO3-04: a skill and a command are refused on each way to start; an agent keeps the reference; a sensitive option and a saved empty text refuse nothing in content | VERIFIED | `domain/option-fill.ts` (`chooseOption`); `features/skill/options.feature:771`, `:807`, `features/slash-command/options.feature:224`, `model-runs.feature:308`, `features/skill/model-reads.feature:381`, `features/skill/fork.feature:1334`, `features/plugin/options.feature:1122` |
| 10 | D-PO3-05: three states, declared order, no value or default, one or two lists by scope, no lock, shared roots read once | VERIFIED | `orchestrators/plugin/option-list.ts`; `features/plugin/configure.feature:593` to `:842`, `features/plugin/shared-scope-roots.feature:255` |
| 11 | D-PO3-06: one `options:` line for installed and not installed plugins, saved values count, none for a plugin without options | VERIFIED | `orchestrators/plugin/info.ts`; `features/plugin/options.feature:140`, `:1214`, `:1244`, `:1255` |
| 12 | D-PO3-07: keys in declared order without sensitive ones and without keys on the line; Enter runs a complete line | VERIFIED | `features/plugin/command-completion.feature:97` to `:258` |
| 13 | Plan 03-07: the documents state the rules and the differences from Claude Code; `PROJECT.md` holds D-PO3-01 to D-PO3-07; cited lines are scenario titles | VERIFIED | Read the diff of the five compatibility documents, `CHANGELOG.md` and the TUI reference against the code. All 32 `features/...:line` references added in `docs/` and `PROJECT.md` point at a `Scenario` line |

**Score:** 13/13 truths verified (0 present, behavior-unverified)

### Required Artifacts

`gsd-tools query verify.artifacts` on the seven plans: 6/6, 5/5, 3/3, 4/4, 3/3, 2/2, 4/4 passed.

### Key Link Verification

`gsd-tools query verify.key-links` on the seven plans: 3/3, 6/6, 3/3, 3/3, 1/1, 2/2, 3/3 verified.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `orchestrators/plugin/install-flow-results.ts` | count of unset options | declared options of the ledger or the record, joined with `readSavedOptions` | Yes | FLOWING |
| `orchestrators/plugin/option-list.ts`, `info.ts` | state of each option | the same two sources | Yes | FLOWING |
| `orchestrators/plugin/option-save.ts` | typed pairs | user scope `claude-plugins.json` through `writeConfigUnderLock` | Yes (values reach hooks, servers, skills, agents after reload) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Install, configure, info, list, completion, hooks | `cucumber-js --profile adapter` on five feature files | 146 scenarios passed | PASS |
| Refusals of skills, commands, forks, and `--config` on other commands | the same, filtered by name, nine feature files | 76 scenarios passed | PASS |
| The whole path and the MCP parts under Pi's built-in MCP | `--profile builtin`, `options.feature` and `install-options.feature` | 7 scenarios passed | PASS |
| Old source | the `D-PO3-0` scenarios on the tree of `bd14c6f`, in a scratch copy | 121 failed, 30 passed (guards) | PASS |
| Paired unit tests | `node --test` on `option-state`, `state-io`, `option-save`, `install-flow-ledger` | 584 of 586 passed; the 2 that failed are source-transport tests that pass (356/356 in their file) without the `insteadOf` rules that this session injects through `GIT_CONFIG_*` | PASS |
| Plugin with one required sensitive option | throwaway feature file in a scratch copy, in pi's terminal | see Notes | INFO |

The complete `npm run check` passed on `72b2b70`. The later commit `a58c07d` changes one prose sentence in `docs/output-catalog.md`, which is a build input, and one line of `CHANGELOG.md`. No suite was run again for this renewal.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**.

| Plan | Prohibition (short) | Verdict | Basis |
| --- | --- | --- | --- |
| 03-01 | No write only because the read left the old kind out; generation unchanged | held | `loadState` writes nothing; `options.feature:761`, `:820` |
| 03-01 | The line never raises severity | held | `options.feature:978` shows `info` |
| 03-01 | The line never covers a dependency | held | `options.feature:951` |
| 03-01 | The line never shows a value | held | only counts and the id go into it |
| 03-02 | No text, field, or debug line of an install shows a value | held | `install-options.feature:530` to `:570`; unit tests |
| 03-02 | A failed install saves nothing, except "already installed" | held | `install-options.feature:298`, `:338` |
| 03-02 | The two locks are never held together | held | code order; unit tests |
| 03-02 | A refused pair leaves no other pair saved | held | `install-options.feature:186` to `:232` |
| 03-02 | No other command shows what follows `--config` | held | `upToConfigFlag`; usage-error outlines |
| 03-02 | `update`, `reinstall`, `import`, LLM tools never take `--config` | held | flag catalog and the same outlines |
| 03-03 | A saved empty text refuses nothing | held | `options.feature:1122` |
| 03-03 | No text says that `configure` saves a sensitive or undeclared key | held, with a caveat | the refusal texts use the sensitive sentence; the generic count line and list footer do point at `configure` (see Notes) |
| 03-03 | A refusal never holds a value | held | the error takes a key and remedies only |
| 03-03 | No start is refused for a sensitive option | held | `chooseOption` order; `skill/options.feature:807` |
| 03-04 | The list and its JSON hold no value and no default | held | `optionStatesOf`; `configure.feature:593`, `:626` |
| 03-04 | The list takes no lock, writes nothing, no network | held | `option-list.ts`; `configure.feature:842` |
| 03-04 | `configure` with a pair never passes the scope-roots gate as a read | held | `edge/scope-roots-gate.ts`; `shared-scope-roots.feature` |
| 03-05 | `info` holds no value and no default | held | same state function |
| 03-06 | Completion never offers a sensitive key | held | `command-completion.feature:232` |
| 03-06 | Completion never changes typed text | held | `command-completion.feature:215`, `:258` |
| 03-07 | No document promises a behavior that nothing shows | held | the stale sentence in `docs/output-catalog.md` is corrected in `a58c07d` and agrees with `options.feature:978`; see Notes on `CHANGELOG.md` |
| 03-07 | No unverified point is shown as Claude Code's behavior | held | claims read; unmeasured points say "not measured" |

### Requirements Coverage

| Requirement | Source plans | Status | Evidence |
| --- | --- | --- | --- |
| OPTCMD-01 | 03-02, 03-07 | SATISFIED | truths 1, 8 |
| OPTCMD-02 | 03-02, 03-07 | SATISFIED | truth 1 |
| OPTCMD-04 | 03-04, 03-07 | SATISFIED | truths 4, 10 |
| OPTCMD-05 | 03-05, 03-06, 03-07 | SATISFIED | truths 4, 11, 12 |
| OPTREQ-01 | 03-01, 03-07 | SATISFIED | truths 2, 6 |
| OPTREQ-02 | 03-01, 03-02, 03-07 | SATISFIED | truths 2, 7 |
| OPTREQ-03 | 03-03, 03-07 | SATISFIED | truths 3, 9 |

`REQUIREMENTS.md` maps no other ID to Phase 3. The seven still read "Pending" there.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in added lines. Two `eslint-disable-next-line no-await-in-loop` and one `fallow-ignore-next-line code-duplication`, each with a reason. No package or gate configuration changed.

### Corrected since the first report

Both were checked against the code in `a58c07d`.

| Item | Now says |
| --- | --- |
| `docs/output-catalog.md:6649` | a plugin with a required option that is not set, or a reference to an undeclared key, reaches the notice; `--partial` is gone |
| `CHANGELOG.md`, the line on required options | in a skill or command, a sensitive option does not count, because a fixed text stands in its place (`chooseOption` in `domain/option-fill.ts`) |

### Notes (not blocking)

| Item | Severity | Detail |
| --- | --- | --- |
| Required sensitive option | Info, by design until Phase 4 | `install` says `1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.`, and `configure` then refuses the value. After `--config token=...` the result says "To save the values, run /claude:plugin configure" followed by "token is sensitive, and claude-plugins.json cannot hold its value." The user cannot complete this path until Phase 4 saves secrets, so a release without Phase 4 ships this dead end |
| `CHANGELOG.md` | Info | The same line ends "The message names the option and the command to run". For a required sensitive option, the message of a hook or a server names no command, because none can save the value (`features/hook/options.feature:728`) |
| Long names | Info | The hook notice cuts the failure line at 200 characters. The refusal fits while the option key and `plugin@marketplace` together stay under about 75 characters; beyond that the end (`run /reload.`) is cut |
| `README.md` | Info | It names neither `configure` nor `--config`. No plan listed it |

### Human Verification Required

None. Each must-have can be shown by a command or by reading. The accepted risks in `03-SECURITY.md` still wait for the maintainer's review.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-27T05:06:40Z_
_Verifier: Claude (gsd-verifier)_
