---
phase: 03-install-values-and-unset-options
verified: 2026-12-28T18:18:02Z
status: passed
score: 13/13 must-haves verified
covered_files: [".agents/skills/claude-tui-alignment/references/pi-differences.md", ".planning/phases/03-install-values-and-unset-options/03-01-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-01-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-02-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-02-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-03-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-03-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-04-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-04-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-05-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-05-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-06-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-06-SUMMARY.md", ".planning/phases/03-install-values-and-unset-options/03-07-PLAN.md", ".planning/phases/03-install-values-and-unset-options/03-07-SUMMARY.md", "CHANGELOG.md", "README.md", "docs/agents-compatibility.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/option-state.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/plugin-resolver.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/completions/data.ts", "extensions/pi-claude-marketplace/edge/completions/provider.ts", "extensions/pi-claude-marketplace/edge/flag-catalog.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts", "extensions/pi-claude-marketplace/edge/router.ts", "extensions/pi-claude-marketplace/edge/scope-roots-gate.ts", "extensions/pi-claude-marketplace/orchestrators/content-fill.ts", "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/scope-roots.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/persistence/state-io.ts", "extensions/pi-claude-marketplace/shared/completion-cache.ts", "extensions/pi-claude-marketplace/shared/errors-bridges.ts", "extensions/pi-claude-marketplace/shared/notification-dispatch.ts", "extensions/pi-claude-marketplace/shared/notification-grammar.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-present.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/notify-context.ts", "extensions/pi-claude-marketplace/shared/notify-reasons.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/probe-classifiers.ts", "features/hook/failures.feature", "features/hook/foreground-children.feature", "features/hook/mcp-entry-tools.feature", "features/hook/mcp-reached-tools.feature", "features/hook/mcp-tool-names.feature", "features/hook/options.feature", "features/lib/mcp-implementation.ts", "features/marketplace/usage-errors.feature", "features/mcp-server/builtin-options.feature", "features/mcp-server/options.feature", "features/mcp-server/saved-options.feature", "features/mcp-server/secrets.feature", "features/plugin/command-completion.feature", "features/plugin/configure.feature", "features/plugin/help.feature", "features/plugin/install-options.feature", "features/plugin/install.feature", "features/plugin/options.feature", "features/plugin/secrets.feature", "features/plugin/shared-scope-roots-components.feature", "features/plugin/shared-scope-roots.feature", "features/plugin/state-generation-refusal.feature", "features/plugin/usage-errors.feature", "features/skill/fork.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/step_definitions/hook/mcp-tool-hooks.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/plugin/installation.steps.ts", "schema/claude-plugin.schema.json", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-info.ts", "test/architecture/catalog-uat/fixtures/plugin-install.ts", "test/architecture/catalog-uat/fixtures/plugin-list.ts", "test/architecture/compat-01-no-expansion.test.ts", "test/architecture/cross-surface-reason-parity.test.ts", "test/architecture/flag-catalog-drift.test.ts", "test/architecture/json-output-docs.test.ts", "test/architecture/notify-closed-set-locks.test.ts", "test/architecture/wire-schema.test.ts", "test/bridges/hooks/child-lane.test.ts", "test/bridges/hooks/dispatch-exec.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/hooks/spawn-helpers.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/domain/option-fill.test.ts", "test/domain/option-state.test.ts", "test/domain/option-stores.test.ts", "test/domain/plugin-resolver.test.ts", "test/domain/source-identity.test.ts", "test/domain/user-config.test.ts", "test/edge/completions/data.test.ts", "test/edge/completions/provider.test.ts", "test/edge/flag-catalog.test.ts", "test/edge/handlers/plugin/configure.test.ts", "test/edge/handlers/plugin/install.test.ts", "test/edge/handlers/plugin/option-pairs.test.ts", "test/edge/register.test.ts", "test/edge/router.test.ts", "test/edge/scope-roots-gate.test.ts", "test/orchestrators/content-fill.test.ts", "test/orchestrators/edge-deps.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/info.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/scope-roots.test.ts", "test/persistence/secrets-io.test.ts", "test/persistence/state-io.test.ts", "test/shared/completion-cache.test.ts", "test/shared/errors-bridges.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-grammar.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-present.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/notify-context.test.ts", "test/shared/notify-reasons.test.ts", "test/shared/probe-classifiers.test.ts"]
covered_digest: "v5:sha256:c12c92ea2fd489db3b7405fbf2a8abbf58f4d04158bab8edd00c3d2fe7b7060f"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 22
re_verification:
  previous_status: passed
  previous_score: 13/13
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 3: Install Values and Unset Options Verification Report

**Verified:** 2026-12-28T18:18:02Z at `a6875744e`. The evidence below from the previous run still applies except where this review updates it.

The install parser, configure command and option display did not change after the audit. The import and project-install scenarios exercise stored values. The missing-value check for an adapter entry now uses the recorded scope. A shared store remains read-only (SHAREDROOTEMPTY-01).

The full `npm run check` passed at `37f59de8` before the handoff. Only Markdown changed since then.

**Phase Goal:** A user can set options while installing a plugin. A plugin with missing values installs, says what is missing, and refuses only the parts that need the value.
**Previous verification:** 2026-12-28T15:25:00Z
**Status:** passed, complete with 22 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** Yes, a regression check on `110f2d6b`. The last report was on `51e15728`. Phases 4 to 6 changed covered files since then, so its digest was stale. It had no open gap

## Goal Achievement

The goal still holds in today's code. No regression was found. Later decisions changed five points, and this report judges by them.

### What later decisions replaced

| Old statement | Now | Decision |
| --- | --- | --- |
| `configure` and `install --config` refuse a sensitive option | They save it in `claude-plugins.secrets.json` | D-PO4-03 |
| Tab leaves out sensitive keys | Tab offers them too | D-PO4-03 |
| Values stand under `<plugin>@<marketplace>` | Values stand under the plugin and the source of its marketplace. The list has one part for each source, and a save for two sources with no scope is refused with `{source mismatch}` | D-PO-06, D-PO5-07 |
| `configure` with no value lists "where no dialog can open" | It lists everywhere. The form is in the backlog (OPTFORM-01) | D-PO-08 |
| A server that names a sensitive option is always held back | It is held back only while a required one is not set or its value cannot be used | D-PO5-01 |

### Observable Truths

Paths without a folder are in `features/plugin/`.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTCMD-01, OPTCMD-02): values from `install --config` reach the plugin after `/reload`; an undeclared key or a refused value saves nothing, the plugin installs, and the result says why | VERIFIED | `edge/handlers/plugin/option-pairs.ts`, `orchestrators/plugin/option-save.ts` (`judgePairs`), `install-flow-results.ts`; `install-options.feature:26`, `:187`, `:210`, `:233`. By D-PO1-09 the result does not repeat an undeclared key |
| 2 | SC2 (OPTREQ-01, OPTREQ-02): a plugin with an unset required option installs without `--partial`, and the result says how many are not set, how many are required, and the command | VERIFIED | `domain/option-state.ts` (`unsetOptionsOf`); `options.feature:80`, `:846`, `:978` |
| 3 | SC3 (OPTREQ-03): a hook or a server that needs an unset required option is refused with the option and `/claude:plugin configure`; the other parts work, and the refused part works after set and `/reload` | VERIFIED | `bridges/hooks/spawn-helpers.ts` (`refuseUnusableOptions`), `domain/user-config.ts` (`unsetOptionError`), `shared/option-remedies.ts`; `options.feature:978`, `features/hook/options.feature:675`. For a sensitive option: `features/mcp-server/secrets.feature:309`, `:1074` |
| 4 | SC4 (OPTCMD-04, OPTCMD-05): `configure` with no value lists each option; `info` shows which are set; Tab offers the plugins with options and their keys | VERIFIED | `orchestrators/plugin/option-list.ts`, `info.ts`, `edge/completions/data.ts`; `configure.feature:662`, `:910`; `options.feature:523`, `:1214`; `command-completion.feature:74`, `:232` |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change | VERIFIED | The last report showed 121 of 151 failing on the old source. Today, with parts of this code broken on purpose in a scratch copy, 94 of 155 `D-PO3` scenarios failed. The other 61 concern parts that were not broken, or guard what must not change |
| 6 | D-PO3-01: a record of an earlier release with the kind `userConfig` reads as fully installed, with no write; other partial kinds stay | VERIFIED | `persistence/state-io.ts` (`forgetUnsetOptionKind`); `options.feature:108`, `:761`, `:820`. The scenarios fail without that function |
| 7 | D-PO3-02: wording and count of the line, no severity change, the named plugin only, also for a plugin already installed | VERIFIED | `options.feature:846` to `:951`; `install-options.feature:323`, `:421` |
| 8 | D-PO3-03: last pair wins, first `=` splits, usage errors repeat nothing, lock and config faults keep the install, no other command repeats what stands after `--config` | VERIFIED | `edge/router.ts` (`upToConfigFlag`); `install-options.feature:83`, `:299`, `:503`, `:530`, `:554` to `:639`; `usage-errors.feature:245`; `features/marketplace/usage-errors.feature:139` |
| 9 | D-PO3-04: a skill and a command are refused on each way to start; an agent keeps the reference; a sensitive option and a saved empty text refuse nothing in content | VERIFIED | `domain/option-fill.ts` (`chooseOption`); `features/skill/options.feature:771`, `:807`; `features/slash-command/options.feature:224`, `features/slash-command/model-runs.feature:308`; `features/skill/model-reads.feature:381`, `features/skill/fork.feature:1334`; `options.feature:1122` |
| 10 | D-PO3-05: three states, declared order, no value or default, no lock, shared roots read once. One list for each source (D-PO-06) | VERIFIED | `orchestrators/plugin/option-list.ts`; `configure.feature:662` to `:910`, `:966`; `shared-scope-roots.feature:255` |
| 11 | D-PO3-06: one `options:` line for installed and not installed plugins, none for a plugin without options | VERIFIED | `orchestrators/plugin/info.ts`; `options.feature:140`, `:1214`, `:1244`, `:1255` |
| 12 | D-PO3-07, as amended by D-PO4-03: keys in declared order, sensitive ones too, without the keys that stand on the line; Enter runs a complete line | VERIFIED | `command-completion.feature:97` to `:263` |
| 13 | Plan 03-07: the documents state the rules and the differences from Claude Code; `PROJECT.md` holds D-PO3-01 to D-PO3-07; cited lines are scenario titles | VERIFIED | Read "Plugin options" in `docs/env-vars.md` against the code, with D-PO-05 to D-PO-08. All 39 `features/...:line` references on lines with an option decision in `docs/` and `CHANGELOG.md` point at a `Scenario` line |

**Score:** 13/13 truths verified (0 present, behavior-unverified)

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

`gsd-tools query verify.artifacts` on the seven plans: 27 of 27 passed (6, 5, 3, 4, 3, 2, 4).

### Key Link Verification

`gsd-tools query verify.key-links` on the seven plans: 20 of 21 verified. The miss is in 03-06: the pattern `unsavableOptionsOf(` in `orchestrators/edge-deps.ts`. That call left the sensitive keys out of the completion, and D-PO4-03 removed it on purpose. The link itself still works (`command-completion.feature:232`), so it is no gap.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `orchestrators/plugin/install-flow-results.ts` | count of unset options | declared options of the ledger or the record, joined with `readSavedOptions` for the plugin's owner | Yes | FLOWING |
| `orchestrators/plugin/option-list.ts`, `info.ts` | state of each option | the same sources | Yes | FLOWING |
| `orchestrators/plugin/option-save.ts` | typed pairs | the two files of the user scope, through `writeConfigUnderLock` | Yes (values reach hooks, servers, skills, agents after a reload) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Option scenarios of Phases 3 and 4, with D-PO-05 to D-PO-08 and D-PO5-07 | `cucumber-js --profile adapter`, chosen by decision and requirement ID | 251 of 252 passed. `install-options.feature:615` reached a time limit of the harness while the machine was busy, and then passed 3 of 3 runs alone | PASS |
| The same names under Pi's built-in MCP | `--profile builtin` | 15 passed | PASS |
| Broken code | the `D-PO3`, `D-PO4`, and `OPTCMD` scenarios, with 12 deliberate faults in two scratch copies | 133 of 210 failed | PASS |
| Paired unit tests | `node --test` on 80 files of Phases 3 and 4 | 7,945 of 7,945 passed | PASS |

The complete check passed on `b43dbb35`, and only documents changed since then. It was not repeated.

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
| 03-02 | No text, field, or debug line of an install shows a value | held | `install-options.feature:554` to `:653`; unit tests |
| 03-02 | A failed install saves nothing, except "already installed" | held | `install-options.feature:299`, `:339` |
| 03-02 | The two locks are never held together | held | code order; unit tests |
| 03-02 | A refused pair leaves no other pair saved | held | `install-options.feature:187` to `:233` |
| 03-02 | No other command shows what follows `--config` | held | `upToConfigFlag`; usage-error outlines |
| 03-02 | `update`, `reinstall`, `import`, LLM tools never take `--config` | held | flag catalog and the same outlines |
| 03-03 | A saved empty text refuses nothing | held | `options.feature:1122` |
| 03-03 | No text says that `configure` saves a sensitive or undeclared key | held for an undeclared key | D-PO4-03 replaced the part on sensitive options: `configure` saves them now |
| 03-03 | A refusal never holds a value | held | the error takes a key and remedies only |
| 03-03 | No start is refused for a sensitive option | held for skills and commands | `chooseOption` order; `features/skill/options.feature:807` |
| 03-04 | The list and its JSON hold no value and no default | held | `optionStatesOf`; `configure.feature:662`, `:695` |
| 03-04 | The list takes no lock, writes nothing, no network | held | `option-list.ts`; `configure.feature:966` |
| 03-04 | `configure` with a pair never passes the scope-roots gate as a read | held | `edge/scope-roots-gate.ts`; `shared-scope-roots.feature:255` |
| 03-05 | `info` holds no value and no default | held | the same state function |
| 03-06 | Completion never offers a sensitive key | replaced | D-PO4-03 reversed it. A key is offered, never a value (`command-completion.feature:232`) |
| 03-06 | Completion never changes typed text | held | `command-completion.feature:215`, `:222`, `:263` |
| 03-07 | No document promises a behavior that nothing shows | held | `docs/env-vars.md` read against the code and the scenarios |
| 03-07 | No unverified point is shown as Claude Code's behavior | held | unmeasured points say "not measured" |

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

`REQUIREMENTS.md` marks the seven as complete.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in the lines of code and documents added since the last report.

### Notes (not blocking)

| Item | Severity | Detail |
| --- | --- | --- |
| Required sensitive option | Closed | The old dead end is gone: `configure` saves the secret (D-PO4-03), and hooks and servers get it (D-PO4-04, D-PO5-01) |
| `README.md` | Closed | It names `configure`, `--config`, and the secrets file since Phase 6 |
| `CHANGELOG.md` on the command in the message | Closed | The message names `configure` for a sensitive option too |
| Long names | Info | The last report measured that the hook notice cuts its failure line at 200 characters, so a long key and plugin name can lose the end of the sentence. Not measured again |

### Human Verification Required

None. The maintainer's review of D-PO3-01 to D-PO3-07 and of the accepted risks AR-03-01 to AR-03-10 (`03-SECURITY.md`) is still open.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-28T15:25:00Z_
_Verifier: Claude (gsd-verifier)_
