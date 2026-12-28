---
phase: 04-secrets-file-and-lifecycle
verified: 2026-12-28T18:18:02Z
status: passed
score: 12/12 must-haves verified
covered_files: [".agents/skills/claude-tui-alignment/references/pi-differences.md", ".agents/skills/cucumber/rules/steps.md", ".planning/phases/04-secrets-file-and-lifecycle/04-01-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-01-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-02-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-02-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-03-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-03-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-04-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-04-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-05-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-05-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-06-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-06-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-07-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-07-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-08-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-08-SUMMARY.md", ".planning/phases/04-secrets-file-and-lifecycle/04-09-PLAN.md", ".planning/phases/04-secrets-file-and-lifecycle/04-09-SUMMARY.md", "AGENTS.md", "CHANGELOG.md", "README.md", "docs/agents-compatibility.md", "docs/dependency-resolution.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts", "extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts", "extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts", "extensions/pi-claude-marketplace/domain/claude-variable-fill.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/option-state.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/secret-field.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/completions/data.ts", "extensions/pi-claude-marketplace/edge/secret-results.ts", "extensions/pi-claude-marketplace/orchestrators/edge-deps.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/persistence/config-write-back.ts", "extensions/pi-claude-marketplace/persistence/locations.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/scope-roots.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/print-option.ts", "extensions/pi-claude-marketplace/shared/atomic-json.ts", "extensions/pi-claude-marketplace/shared/notification-grammar.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-mcp.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/redact-secrets.ts", "features/agent/options.feature", "features/hook/foreground-children.feature", "features/hook/mcp-entry-tools.feature", "features/hook/mcp-reached-tools.feature", "features/hook/mcp-tool-names.feature", "features/hook/options.feature", "features/lib/mcp-implementation.ts", "features/marketplace/remove.feature", "features/mcp-server/saved-options.feature", "features/mcp-server/secrets.feature", "features/mcp-server/tool-results.feature", "features/plugin/command-completion.feature", "features/plugin/configuration.feature", "features/plugin/configure.feature", "features/plugin/install-options.feature", "features/plugin/options.feature", "features/plugin/prune.feature", "features/plugin/secrets.feature", "features/plugin/shared-scope-roots-components.feature", "features/plugin/uninstall.feature", "features/skill/options.feature", "features/step_definitions/command.steps.ts", "features/step_definitions/companion.steps.ts", "features/step_definitions/hook/mcp-tool-hooks.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/plugin/secrets.steps.ts", "features/support/world.ts", "schema/claude-plugin.schema.json", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/marketplace-remove.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-install.ts", "test/architecture/catalog-uat/fixtures/plugin-prune.ts", "test/architecture/catalog-uat/fixtures/plugin-uninstall.ts", "test/architecture/catalog-uat/fixtures/reconcile-applied.ts", "test/architecture/config-state-write-seams.test.ts", "test/architecture/flag-catalog-drift.test.ts", "test/architecture/gate-targets.ts", "test/architecture/mcp-config-notices.test.ts", "test/bridges/hooks/child-lane.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/mcp/builtin-entry.test.ts", "test/bridges/mcp/memory-route.test.ts", "test/bridges/mcp/option-blocked-notice.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/mcp/secret-command.test.ts", "test/bridges/mcp/stage.test.ts", "test/domain/claude-mcp-variables.test.ts", "test/domain/option-fill.test.ts", "test/domain/option-state.test.ts", "test/domain/option-stores.test.ts", "test/domain/option-values.test.ts", "test/domain/secret-field.test.ts", "test/domain/source-identity.test.ts", "test/domain/user-config.test.ts", "test/edge/completions/data.test.ts", "test/edge/completions/provider.test.ts", "test/edge/secret-results.test.ts", "test/orchestrators/edge-deps.test.ts", "test/orchestrators/marketplace/remove.test.ts", "test/orchestrators/mcp/runtime-servers.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.messaging.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/plugin/prune.test.ts", "test/orchestrators/plugin/uninstall.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/config-setting.test.ts", "test/orchestrators/reconcile/delisted-plugins.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/persistence/config-write-back.test.ts", "test/persistence/locations.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/scope-roots.test.ts", "test/persistence/secrets-io.test.ts", "test/print-option.test.ts", "test/shared/atomic-json.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-grammar.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-mcp.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/option-remedies.test.ts", "test/shared/redact-secrets.test.ts"]
covered_digest: "v5:sha256:999ad8ec26ec0644695e7acb77ce1e9564afe698cfdaa627f516e8e052487e9d"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 15
re_verification:
  previous_status: passed
  previous_score: 12/12
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 4: Secrets File and Lifecycle Verification Report

**Verified:** 2026-12-28T18:18:02Z at `a6875744e`. The evidence below from the previous run still applies except where this review updates it.

The save and retention paths did not change. The import and project-install scenarios reuse a saved secret. The shared-store result scenario verifies that redaction follows the files named by the adapter command after a move.

The full `npm run check` passed at `37f59de8` before the handoff. Only Markdown changed since then.

**Phase Goal:** A secret is saved in a file that only the user can read, reaches the plugin's hooks, and shows in no output. The values and the secrets of a plugin survive every command, also its last uninstall (D-PO-05).
**Previous verification:** 2026-12-28T15:25:00Z
**Status:** passed, complete with 15 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** Yes, a regression check on `110f2d6b`. The last report was on `8fbf9497`. Later work changed covered files and deleted six of them, so its digest was stale. It had no open gap

## Goal Achievement

The goal holds as the roadmap states it today. No regression was found. The last report proved that the last uninstall deletes the values. The user reversed that rule on 2026-12-27, so this report proves the opposite.

### What later decisions replaced

| Old statement | Now | Decision |
| --- | --- | --- |
| The last uninstall deletes values and secrets (D-PO4-06) | No command deletes them, and a later install uses them again. `option-delete.ts`, `option-delete.messaging.ts`, and `file-secrets.ts` are gone | D-PO-05 |
| Values and secrets belong to `<plugin>@<marketplace>` | They belong to the plugin and the source of its marketplace, with one entry form in both files | D-PO-06, D-PO5-07 |
| A project that Pi does not trust cannot decide that an option is not sensitive | The plugin's own mark decides the file everywhere. One of two installed versions is enough | D-PO-07 |
| Hooks get a secret, and nothing else does (D-PO4-04) | MCP servers get it too. No entry of `mcp-adapter.json` and no process variable holds it | D-PO5-01 to D-PO5-05 |
| No output shows a secret (D-PO4-05) | Also in the result of an MCP tool, a saved secret of 8 or more characters becomes `[secret]` | D-PO5-06 |
| One reader of the secrets file | `print-option.ts` reads it too, and the one writer stays `persistence/secrets-io.ts` | D-PO5-02 |

### Observable Truths

Paths without a folder are in `features/plugin/`.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTST-02): a saved secret is only in the secrets file, mode 0600, and the plugin's hooks read it | VERIFIED | `shared/atomic-json.ts` (`atomicWriteSecretJson`), `persistence/secrets-io.ts`, `persistence/saved-options.ts`; `secrets.feature:325` fails when the mode is 0644 or the reader finds no file; `features/hook/options.feature:809` |
| 2 | SC2 (OPTST-04): no output, error, or debug line shows a secret, also when a command that carries one fails | VERIFIED | `secrets.feature:662` runs more than 20 commands, some of them wrong on purpose, and searches the results, the debug log, the environment, and every file. `configure.feature:997` to `:1125`, `install-options.feature:653`, `:705`. MCP results: `features/mcp-server/tool-results.feature:27`, `features/mcp-server/secrets.feature:751`, `:866` |
| 3 | SC3 (OPTCMD-06): `configure` and `install --config` save a sensitive option, and the typed-line check is on record | VERIFIED | `orchestrators/plugin/option-save.ts` (`fileOf`); `.planning/spikes/029-typed-line-on-disk/README.md`; `secrets.feature:325`, `install-options.feature:653`, `:705`; D-PO-07 at `secrets.feature:478`, `:521` |
| 4 | SC4 (OPTLIFE-01, OPTLIFE-02), as changed by D-PO-05: `uninstall`, `prune`, and `marketplace remove` keep values and secrets, also for the last installation, and a later install uses them again; the other commands keep them | VERIFIED | The only callers of the two writers are in `option-save.ts`. `uninstall.feature:446` to `:618`, `prune.feature:669`, `:701`, `:735`, `features/marketplace/remove.feature:1075`, `:1108`, `:1143`, `secrets.feature:35` to `:172` |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change, and one scenario searches Pi's environment and each written file | VERIFIED | With a fault that deletes the saved entries at each save of `state.json`, 26 of 29 chosen scenarios failed. The three that passed save no state after the values are written, or hold a file that the fault could not read. On the source of the last report, 28 scenarios on D-PO-05 to D-PO-07 and D-PO5-07 failed. The search is `secrets.feature:662` |
| 6 | D-PO4-01: the file's place, shape, and mode; a write under the user scope's lock; a broken file is never replaced; no load changes it. The shape is that of D-PO5-07 | VERIFIED | `secrets-io.ts`, `domain/option-stores.ts`; `secrets.feature:261`, `:325`; `uninstall.feature:618`; `features/hook/options.feature:899` |
| 7 | D-PO4-02: the secrets file wins; a value from it, or of a sensitive option, is a secret; an unreadable file refuses only what needs it | VERIFIED | `domain/user-config.ts` (`resolveOptions`); `features/hook/options.feature:856`, `:944`, `:1036`; `options.feature:1338`, `:1397`, `:1554` |
| 8 | D-PO4-03: one command saves both kinds, secrets first; a save that stops halfway says what is saved | VERIFIED | `option-save.ts` (`writeValues`, `partialSaveSentence`); `configure.feature:626`, `secrets.feature:596`; `test/orchestrators/plugin/option-save.test.ts` |
| 9 | D-PO4-04, as amended by D-PO5-01 to D-PO5-05: hooks and MCP servers get the secret; content gets the fixed text; no `mcp-adapter.json` entry and no process variable holds it | VERIFIED | `bridges/mcp/memory-route.ts`, `secret-command.ts`, `builtin-entry.ts`; `features/mcp-server/secrets.feature:18`, `:90`, `:678`, `:827`, `:1121`; `features/skill/options.feature:843`, `features/agent/options.feature:566` |
| 10 | D-PO4-06, reversed by D-PO-05: the old truth was the wording of a deletion. Now an uninstall says nothing about saved values, with `--keep-data` and `--prune` too, and needs no lock of the user scope for a project plugin | VERIFIED | No text or code of the deletion is left in `extensions/`, `features/`, `test/`, `schema/`, `docs/`; `uninstall.feature:499`, `:531`, `:599` |
| 11 | D-PO4-07: an uninstall by `apply` or a load, and a failed uninstall, delete nothing | VERIFIED | `secrets.feature:120`, `:146`, `:172` |
| 12 | Plan 04-09: documents, catalog, decision rows, and NFR-10 say what the code does | VERIFIED | `docs/env-vars.md` parts "Secrets" and "Saved options after an uninstall"; the seven `D-PO4` rows, with D-PO4-04 marked as amended and D-PO4-06 as reversed; NFR-10 in `AGENTS.md` and `PROJECT.md`; `CHANGELOG.md`. One old line in `04-SECURITY.md`, see Notes |

**Score:** 12/12 truths verified (0 present, behavior-unverified)

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

`gsd-tools query verify.artifacts` on the nine plans: 21 of 30 passed. The nine misses are no gaps:

| Plans | Missing | Why |
| --- | --- | --- |
| 04-02, 04-04, 04-06, 04-09 | the deletion code, its texts, tests, and catalog entry (8) | D-PO-05 reversed the deletion |
| 04-01 | the catalog state `mcp-option-blocked-secret` (1) | D-PO5-01 removed the reason `secret` |

### Key Link Verification

`gsd-tools query verify.key-links` on the nine plans: 15 of 22 verified. The seven misses are the links of the same deletion (3 in 04-02, 2 in 04-04, 1 in 04-06, 1 in 04-09), so they are no gaps.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `persistence/saved-options.ts` | secrets of a plugin | `loadSecretsFile`, by `optionOwnerOf` | Yes (the hook gets the typed value) | FLOWING |
| `orchestrators/plugin/option-save.ts` | typed pairs | the secrets file and `claude-plugins.json` | Yes | FLOWING |
| `print-option.ts`, `orchestrators/mcp/runtime-servers.ts` | secret of a server | the secrets file | Yes (the server gets it) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Option scenarios of Phases 3 and 4, with D-PO-05 to D-PO-08 and D-PO5-07 | `cucumber-js --profile adapter`, chosen by decision and requirement ID | 251 of 252 passed. `install-options.feature:615` (Phase 3) reached a time limit of the harness while the machine was busy, and then passed 3 of 3 runs alone | PASS |
| The same names under Pi's built-in MCP | `--profile builtin` | 15 passed | PASS |
| Values deleted on purpose | the `D-PO-05`, `D-PO4-05`, and `D-PO4-07` scenarios in a scratch copy | 26 of 29 failed | PASS |
| Broken reader, mode 0644, sensitive mark ignored | the `D-PO3`, `D-PO4`, and `OPTCMD` scenarios in two scratch copies | 43 of the 59 scenarios on `D-PO4` or OPTCMD-06 failed. Most of the others are the keeps, which the row above covers | PASS |
| Source of the last report | the scenarios on D-PO-05 to D-PO-07, D-PO5-07, and D-PO4-07 | 28 failed. The keeps passed there, because the old deletion searched under another key. The row above proves them | PASS |
| Paired unit tests | `node --test` on 80 files of Phases 3 and 4 | 7,945 of 7,945 passed | PASS |

The complete check passed on `b43dbb35`, and only documents changed since then. It was not repeated.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**.

| Plan | Prohibition (short) | Verdict | Basis |
| --- | --- | --- | --- |
| 04-01 | No process variable or `mcp-adapter.json` entry holds a sensitive value | held | `mcpValues` never holds a secret; `features/mcp-server/secrets.feature:90`, `:678`, `:1121` |
| 04-02 | No deletion of options that another installation can still use | held | nothing is deleted (D-PO-05), also for a project of another folder |
| 04-02 | No deletion text holds a value or key | held | no such text is left |
| 04-03 | No reason, error, or debug line holds text of the secrets file | held | the reader drops the caught error; `secrets.feature:261` |
| 04-03 | No project file gives, changes, or hides a secret | held | `saved-options.ts` reads user files only; `features/hook/options.feature:899`. By D-PO-07 a project's plugin can still mark an option as not sensitive |
| 04-04 | A removal deletes only for plugins it uninstalled or took out of the config | held | nothing is deleted |
| 04-05 | No fault text holds a value or parser message | held | fixed reasons |
| 04-06 | A broken secrets file is never replaced; no other plugin's secret is lost | held | `secrets.feature:261`, `uninstall.feature:618`; `secrets-io.test.ts` |
| 04-06 | Only a save, an uninstall, a prune, and `marketplace remove` change the file | held, and narrower | only a save changes it now |
| 04-07 | A typed secret reaches no other file, result, or log | held | `secrets.feature:662`. A line that Pi does not take as a command goes to the model (see Notes) |
| 04-08 | No text tells a user to write a secret into `claude-plugins.json` | held | `shared/option-remedies.ts` and its tests |
| 04-09 | No secret on a command line without saying where it can stay | held | `docs/env-vars.md`, "Where a typed secret can stay" |
| 04-09 | No promise that nothing shows | held | unproven points say so |
| 04-09 | No unverified point shown as Claude Code's behavior | held | unmeasured points say "not measured" |
| 04-09 | The containment rule names only the one new file | held | `AGENTS.md`, `PROJECT.md` |

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| OPTST-02 | SATISFIED | truths 1, 6 |
| OPTST-04 | SATISFIED | truth 2 |
| OPTCMD-06 | SATISFIED | truth 3 |
| OPTLIFE-01 (reworded for D-PO-05) | SATISFIED | truths 4, 10 |
| OPTLIFE-02 | SATISFIED | truths 4, 11 |

`REQUIREMENTS.md` marks the five as complete.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in the lines of code and documents added since the last report. No package changed. `.fallowrc.json` and `rule-packs/architecture.json` changed in Phase 5 for `print-option.ts` (D-PO5-02).

### Notes (not blocking)

| Item | Severity | Detail |
| --- | --- | --- |
| Secrets stay after an uninstall | Decided, D-PO-05; documented | No command deletes a secret. `docs/env-vars.md` says how to remove it by hand. A command for it is in the backlog (SECRETSCMD-01) |
| Token in an untrusted project | Decided, D-PO-07; documented | A token for an option that the plugin does not mark as sensitive stands in `claude-plugins.json` |
| Accepted risk AR-04-07 | Info, old text | `04-SECURITY.md` still says that values belong to `<plugin>@<marketplace>`, so that a marketplace of the same name from another source gets them. D-PO-06 closed that risk (`secrets.feature:796`, `:914`). The row can say so |
| Line that is no command | Pi's behavior; documented | A mistyped command name, or a blank before the slash in RPC mode, sends the line with the secret to the model and saves it in the session file (spike 029) |
| Uninstall and other projects | Closed | The old side effect on a project in another folder is gone with D-PO-05 |
| MCP servers held back | Closed | Phase 5 gives them the secret |
| Not tested | Info | Windows |

### Human Verification Required

None for the must-haves. The maintainer's review of D-PO4-01 to D-PO4-05, of D-PO4-07, and of the D-PO5 decisions used here is still open. So is the review of the accepted risks AR-04-01 to AR-04-08 in `04-SECURITY.md`. D-PO4-06 is settled by D-PO-05, and AR-04-09 and AR-04-10 follow user decisions.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-28T15:25:00Z_
_Verifier: Claude (gsd-verifier)_
