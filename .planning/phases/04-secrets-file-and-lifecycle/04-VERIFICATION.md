---
phase: 04-secrets-file-and-lifecycle
verified: 2026-12-27T10:28:42Z
status: passed
score: 12/12 must-haves verified
covered_files: [".agents/skills/claude-tui-alignment/references/pi-differences.md", ".agents/skills/cucumber/rules/steps.md", ".planning/phases/04-secrets-file-and-lifecycle/04-01-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-01-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-02-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-02-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-03-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-03-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-04-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-04-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-05-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-05-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-06-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-06-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-07-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-07-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-08-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-08-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-09-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-09-SUMMARY.md", "AGENTS.md", "CHANGELOG.md", "docs/agents-compatibility.md", "docs/dependency-resolution.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/option-state.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/completions/data.ts", "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts", "extensions/pi-claude-marketplace/orchestrators/file-secrets.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/persistence/config-write-back.ts", "extensions/pi-claude-marketplace/persistence/locations.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/shared/atomic-json.ts", "extensions/pi-claude-marketplace/shared/notification-grammar.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-mcp.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "features/agent/options.feature", "features/hook/options.feature", "features/marketplace/remove.feature", "features/mcp-server/saved-options.feature", "features/plugin/command-completion.feature", "features/plugin/configuration.feature", "features/plugin/configure.feature", "features/plugin/install-options.feature", "features/plugin/options.feature", "features/plugin/prune.feature", "features/plugin/secrets.feature", "features/plugin/uninstall.feature", "features/skill/options.feature", "features/step_definitions/command.steps.ts", "features/step_definitions/companion.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/plugin/secrets.steps.ts", "features/support/world.ts", "schema/claude-plugin.schema.json", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/marketplace-remove.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-install.ts", "test/architecture/catalog-uat/fixtures/plugin-prune.ts", "test/architecture/catalog-uat/fixtures/plugin-uninstall.ts", "test/architecture/catalog-uat/fixtures/reconcile-applied.ts", "test/architecture/config-state-write-seams.test.ts", "test/architecture/flag-catalog-drift.test.ts", "test/architecture/gate-targets.ts", "test/architecture/mcp-config-notices.test.ts", "test/bridges/mcp/builtin-entry.test.ts", "test/bridges/mcp/option-blocked-notice.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/mcp/stage.test.ts", "test/domain/claude-mcp-variables.test.ts", "test/domain/option-fill.test.ts", "test/domain/option-state.test.ts", "test/domain/option-values.test.ts", "test/domain/user-config.test.ts", "test/edge/completions/data.test.ts", "test/edge/completions/provider.test.ts", "test/orchestrators/edge-deps.test.ts", "test/orchestrators/file-secrets.test.ts", "test/orchestrators/marketplace/remove.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.messaging.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/option-delete.messaging.test.ts", "test/orchestrators/plugin/option-delete.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/plugin/prune.test.ts", "test/orchestrators/plugin/uninstall.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/config-setting.test.ts", "test/orchestrators/reconcile/delisted-plugins.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/persistence/config-write-back.test.ts", "test/persistence/locations.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/secrets-io.test.ts", "test/shared/atomic-json.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-grammar.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-mcp.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/option-remedies.test.ts"]
covered_digest: "v4:sha256:af3f0cb6c9b0baf98e02c95ed32f5348229710018e8e0e592b9c4a6acd01d38c"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 15
---

# Phase 4: Secrets File and Lifecycle Verification Report

**Phase Goal:** A secret is saved in a file that only the user can read, reaches the plugin's hooks, and shows in no output. The values and the secrets of a plugin go away with its last installation and survive everything else.
**Verified:** 2026-12-27T10:28:42Z
**Status:** passed, complete with 15 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** No. Initial verification, on `9c6cedb`

## Goal Achievement

The goal holds within the limits that the phase decided (see Notes). In throwaway homes, with Pi 1.11.0 and dummy values, a secret typed into `configure` or `install --config` stood in `claude-plugins.secrets.json` with mode 0600 and in no other file below the home or the project. A SessionStart hook of the plugin read it. `update`, `reinstall`, `disable`, `enable`, `apply`, and `reset` kept it. With two installations, one uninstall kept it and the last one deleted it, in both orders. No command output held it.

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTST-02): a saved secret is only in the secrets file, mode 0600, and the plugin's hooks read it | VERIFIED | `shared/atomic-json.ts` (`atomicWriteSecretJson`), `persistence/secrets-io.ts`, `persistence/saved-options.ts`; `features/plugin/secrets.feature`, `features/hook/options.feature`; own run: mode 600, the search found the one file, the hook got the value |
| 2 | SC2 (OPTST-04): no output, error, or debug line shows a secret, also when a command that carries one fails | VERIFIED | The long scenario of `secrets.feature` searches results, debug log, session, environment, and files. Own run: 0 hits in all command output; 24 mistyped or wrong command lines repeated nothing; with a broken secrets file, `configure` refused, `info` and `uninstall` showed no piece of it, and the file did not change |
| 3 | SC3 (OPTCMD-06): `configure` and `install --config` save a sensitive option, and the typed-line check is on record | VERIFIED | `orchestrators/plugin/option-save.ts`; `.planning/spikes/029-typed-line-on-disk/README.md`; `features/plugin/configure.feature`, `install-options.feature`; own run of both commands |
| 4 | SC4 (OPTLIFE-01, OPTLIFE-02): the last uninstall deletes values and secrets; another installation or an unreadable record keeps them; the other commands keep them | VERIFIED | `orchestrators/plugin/option-delete.ts`, called from `uninstall.ts`, `prune.ts`, `marketplace/remove.ts` only; `features/plugin/uninstall.feature`, `secrets.feature`, `features/marketplace/remove.feature`; own run |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change, and one scenario searches Pi's environment and each written file | VERIFIED | The 81 `D-PO4`, `OPTCMD-06`, `OPTLIFE` scenarios pass. On the `extensions/` tree of `17179d0a`, 65 failed. The 16 that passed guard what must not change (values kept, no byte changed, a project's secrets file ignored), so they cannot fail on a source that never deleted |
| 6 | D-PO4-01: the file's place, shape, and mode; a write under the user scope's lock; a broken file is never replaced; no load changes it | VERIFIED | `secrets-io.ts`, `option-save.ts`, `option-delete.ts`; own run with the broken file |
| 7 | D-PO4-02: the secrets file wins; a value from it, or of a sensitive option, is a secret; an unreadable file refuses only what needs it | VERIFIED | `domain/user-config.ts`; `features/hook/options.feature`, `features/plugin/options.feature` |
| 8 | D-PO4-03: one command saves both kinds, secrets first; a save that stops halfway says what is saved; a second save at once is refused | VERIFIED | `option-save.ts` (`writeValues`, `partialSaveSentence`); `secrets.feature`, `test/orchestrators/plugin/option-save.test.ts` (ran) |
| 9 | D-PO4-04: hooks get the secret; content gets the placeholder; no MCP entry, registration, or process variable gets it | VERIFIED | `domain/claude-mcp-variables.ts` (`isServerSecret`); `features/skill/options.feature`, `agent/options.feature`, `mcp-server/saved-options.feature`, also under the builtin profile |
| 10 | D-PO4-06: rows and warnings of a deletion; `--keep-data` keeps the data only; a failed deletion leaves the uninstall a success with the way out | VERIFIED | `option-delete.messaging.ts`; `uninstall.feature:446` to `:783`, `remove.feature:1075` to `:1232`; own run of the warning with a broken file |
| 11 | D-PO4-07: an uninstall by `apply` or a load, and a failed uninstall, delete nothing | VERIFIED | `uninstall.ts` returns in orchestrated mode before the deletion; `secrets.feature` |
| 12 | Plan 04-09: documents, catalog, decision rows, and NFR-10 say what the code does | VERIFIED | `docs/env-vars.md` part Secrets; seven `D-PO4` rows in `PROJECT.md`; `AGENTS.md`; `CHANGELOG.md`; the two `features/...:line` references added in this phase are scenario titles |

**Score:** 12/12 truths verified (0 present, behavior-unverified)

### Required Artifacts

`gsd-tools query verify.artifacts` on the nine plans: 30 of 30 passed.

### Key Link Verification

`gsd-tools query verify.key-links` on the nine plans: 22 of 22 verified.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `persistence/saved-options.ts` | secrets of a plugin | `loadSecretsFile` and `secretsOf` | Yes (the hook printed the typed value) | FLOWING |
| `option-save.ts` | typed pairs | secrets file and `claude-plugins.json` | Yes | FLOWING |
| `option-delete.ts` | installations left | state and both configs of both scopes | Yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Secrets file, keeps | `cucumber-js --profile adapter features/plugin/secrets.feature` | 27 passed | PASS |
| Other Phase 4 scenarios | the same on ten feature files, `--name 'D-PO4\|OPTCMD-06\|OPTLIFE'` | 54 passed | PASS |
| Built-in MCP | `--profile builtin`, three feature files, `--name D-PO4` | 3 passed | PASS |
| Old source | the 81 scenarios on the tree of `17179d0a`, in a scratch copy | 65 failed, 16 passed (guards) | PASS |
| Unit tests | `node --test` on 12 files of the secrets code, without the session's `GIT_CONFIG_*` | 788 of 788 passed | PASS |
| Whole path in real Pi, json mode | own script: configure, hook, lifecycle commands, both uninstall orders, wrong lines, broken file | as in Goal Achievement | PASS |

The complete check passed in two parts (`04-VALIDATION.md`). No whole suite was run here.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**.

| Plan | Prohibition (short) | Verdict | Basis |
| --- | --- | --- | --- |
| 04-01 | No process variable or `mcp-adapter.json` entry holds a sensitive value | held | `isServerSecret`; scenarios |
| 04-02 | No deletion of options that another installation can still use | held for the two scopes of the current folder only | A project of another folder is not seen (decided, D-PO4-06; see Notes) |
| 04-02 | No deletion text holds a value or key | held | `option-delete.messaging.ts` takes plugin ids only |
| 04-03 | No reason, error, or debug line holds text of the secrets file | held | the reader drops the caught error; broken-file run |
| 04-03 | No project file gives, changes, or hides a secret | held | `saved-options.ts` reads user files only; `hook/options.feature:899` |
| 04-04 | A removal deletes only for plugins it uninstalled or took out of the config | held | `remove.ts`; `remove.feature` |
| 04-05 | No fault text holds a value or parser message | held | fixed reasons |
| 04-06 | A broken secrets file is never replaced; no other plugin's secret is lost | held | broken-file run: unchanged; `secrets-io.test.ts` |
| 04-06 | Only a save, an uninstall, a prune, and `marketplace remove` change the file | held | the writers have no other caller |
| 04-07 | A typed secret reaches no other file, result, or log | held | wrong-line runs; long scenario. A line that Pi does not take as a command goes to the model (see Notes) |
| 04-08 | No text tells a user to write a secret into `claude-plugins.json` | held | `option-remedies.ts` and its tests |
| 04-09 | No secret on a command line without saying where it can stay | held | `env-vars.md`, "Where a typed secret can stay" |
| 04-09 | No promise that nothing shows | held | unproven points are marked "no scenario", "not tested" |
| 04-09 | No unverified point shown as Claude Code's behavior | held | spot check of the added claims against `01-UPSTREAM-PROBE.md`, not each one |
| 04-09 | The containment rule names only the one new file | held | `AGENTS.md`, `PROJECT.md` |

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| OPTST-02 | SATISFIED | truths 1, 6 |
| OPTST-04 | SATISFIED | truth 2 |
| OPTCMD-06 | SATISFIED | truth 3 |
| OPTLIFE-01 | SATISFIED | truths 4, 10 |
| OPTLIFE-02 | SATISFIED | truths 4, 11 |

`REQUIREMENTS.md` maps no other ID to Phase 4. The five still read "Pending" there.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in added lines. Two `eslint-disable-next-line no-await-in-loop`, each with a reason. No package, script, workflow, or gate configuration changed.

### Notes (not blocking)

| Item | Severity | Detail |
| --- | --- | --- |
| Uninstall and other projects | Decided, D-PO4-06 | An uninstall in user scope, run from a folder that has no installation, deletes the secrets that a project-scope installation in another folder uses, and says nothing. In project scope the row says it |
| Uninstall by `apply` or `autoapply` | Decided, D-PO4-07; documented | The secret outlives the last installation. No command deletes it unless the user installs the plugin again and uninstalls it |
| Line that is no command | Pi's behavior; documented | A mistyped command name, or a blank before the slash in RPC mode, sends the line with the secret to the model and saves it in the session file (spike 029) |
| MCP servers | Phase 5 | A server that names a secret is held back |
| Not tested | Info | Windows. README is Phase 6 |

### Human Verification Required

None for the must-haves. The maintainer's review of D-PO4-01 to D-PO4-07 and of the accepted risks AR-04-01 to AR-04-08 (`04-SECURITY.md`) is still open.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-27T10:28:42Z_
_Verifier: Claude (gsd-verifier)_
