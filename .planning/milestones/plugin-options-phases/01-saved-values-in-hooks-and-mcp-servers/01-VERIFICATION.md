---
phase: 01-saved-values-in-hooks-and-mcp-servers
verified: 2026-12-28T18:18:02Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-01-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-01-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-02-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-02-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-03-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-03-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-04-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-04-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-05-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-05-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-06-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-06-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-07-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-07-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-08-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-08-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-09-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-09-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-10-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-10-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-11-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-11-SUMMARY.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-12-PLAN.md", ".planning/phases/01-saved-values-in-hooks-and-mcp-servers/01-12-SUMMARY.md", "CHANGELOG.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/messaging-style-guide.md", "docs/output-catalog.md", "docs/research/claude-plugin-options.md", "extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts", "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts", "extensions/pi-claude-marketplace/bridges/hooks/http-headers.ts", "extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts", "extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts", "extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts", "extensions/pi-claude-marketplace/bridges/hooks/start-error.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/index.ts", "extensions/pi-claude-marketplace/bridges/mcp/marker.ts", "extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts", "extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts", "extensions/pi-claude-marketplace/bridges/mcp/stage.ts", "extensions/pi-claude-marketplace/bridges/mcp/substitute.ts", "extensions/pi-claude-marketplace/bridges/mcp/types.ts", "extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts", "extensions/pi-claude-marketplace/domain/claude-variable-fill.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/option-state.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/secret-field.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts", "extensions/pi-claude-marketplace/edge/completions/data.ts", "extensions/pi-claude-marketplace/edge/completions/provider.ts", "extensions/pi-claude-marketplace/edge/flag-catalog.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts", "extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts", "extensions/pi-claude-marketplace/edge/register.ts", "extensions/pi-claude-marketplace/edge/router.ts", "extensions/pi-claude-marketplace/index.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts", "extensions/pi-claude-marketplace/orchestrators/option-sync.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/README.md", "extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/persistence/config-io.ts", "extensions/pi-claude-marketplace/persistence/config-merge.ts", "extensions/pi-claude-marketplace/persistence/config-write-back.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/scope-roots.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/persistence/state-io.ts", "extensions/pi-claude-marketplace/print-option.ts", "extensions/pi-claude-marketplace/shared/errors-bridges.ts", "extensions/pi-claude-marketplace/shared/errors.ts", "extensions/pi-claude-marketplace/shared/notification-grammar.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-mcp.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/notify-reasons.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/session-env.ts", "features/hook/failures.feature", "features/hook/foreground-children.feature", "features/hook/http-settings.feature", "features/hook/mcp-entry-tools.feature", "features/hook/mcp-reached-tools.feature", "features/hook/mcp-tool-names.feature", "features/hook/options.feature", "features/hook/process.feature", "features/lib/mcp-implementation.ts", "features/mcp-server/builtin-options.feature", "features/mcp-server/lifecycle.feature", "features/mcp-server/options.feature", "features/mcp-server/saved-options.feature", "features/mcp-server/secrets.feature", "features/plugin/autoapply.feature", "features/plugin/command-completion.feature", "features/plugin/configuration.feature", "features/plugin/configure.feature", "features/plugin/help.feature", "features/plugin/install-options.feature", "features/plugin/options.feature", "features/plugin/reset-recovery.feature", "features/plugin/secrets.feature", "features/plugin/shared-scope-roots-components.feature", "features/plugin/shared-scope-roots.feature", "features/plugin/state-generation-refusal.feature", "features/plugin/usage-errors.feature", "features/skill/hooks.feature", "features/step_definitions/command.steps.ts", "features/step_definitions/config.steps.ts", "features/step_definitions/hook/http-settings.steps.ts", "features/step_definitions/hook/mcp-tool-hooks.steps.ts", "features/step_definitions/hook/session.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/mcp-server/configuration.steps.ts", "features/step_definitions/mcp-server/lifecycle.steps.ts", "features/step_definitions/mcp-server/saved-options.steps.ts", "features/support/world.ts", "schema/claude-plugin.schema.json", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixture-maps.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-info.ts", "test/architecture/catalog-uat/fixtures/plugin-list.ts", "test/architecture/catalog-uat/fixtures/plugin-pending.ts", "test/architecture/catalog-uat/fixtures/reconcile-applied.ts", "test/architecture/compat-01-no-expansion.test.ts", "test/architecture/flag-catalog-drift.test.ts", "test/architecture/hooks-lifecycle.test.ts", "test/architecture/mcp-config-notices.test.ts", "test/architecture/notify-closed-set-locks.test.ts", "test/architecture/soft-dep-marker-policy.test.ts", "test/bridges/hooks/async-rewake/registry.test.ts", "test/bridges/hooks/child-lane.test.ts", "test/bridges/hooks/dispatch-exec.test.ts", "test/bridges/hooks/dispatch.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/hooks/hook-env.test.ts", "test/bridges/hooks/http-headers.test.ts", "test/bridges/hooks/idle-notification.test.ts", "test/bridges/hooks/index.test.ts", "test/bridges/hooks/skill-hook-overlay.test.ts", "test/bridges/hooks/spawn-helpers.test.ts", "test/bridges/hooks/start-error.test.ts", "test/bridges/mcp/adapter-doc.test.ts", "test/bridges/mcp/adapter-entry.test.ts", "test/bridges/mcp/adapter-escape.test.ts", "test/bridges/mcp/adapter-substitution.test.ts", "test/bridges/mcp/builtin-entry.test.ts", "test/bridges/mcp/entry-fields-notice.test.ts", "test/bridges/mcp/expansion-cases.ts", "test/bridges/mcp/marker.test.ts", "test/bridges/mcp/memory-route.test.ts", "test/bridges/mcp/option-blocked-notice.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/mcp/runtime-definition.test.ts", "test/bridges/mcp/secret-command.test.ts", "test/bridges/mcp/stage.test.ts", "test/bridges/mcp/substitute.test.ts", "test/domain/claude-mcp-variables.test.ts", "test/domain/claude-variable-fill.test.ts", "test/domain/option-fill.test.ts", "test/domain/option-state.test.ts", "test/domain/option-stores.test.ts", "test/domain/option-values.test.ts", "test/domain/secret-field.test.ts", "test/domain/source-identity.test.ts", "test/domain/user-config.test.ts", "test/edge/browser/plugin-browser.test.ts", "test/edge/completions/data.test.ts", "test/edge/completions/provider.test.ts", "test/edge/flag-catalog.test.ts", "test/edge/handlers/plugin/configure.test.ts", "test/edge/handlers/plugin/option-pairs.test.ts", "test/edge/handlers/plugin/shared.test.ts", "test/edge/register.test.ts", "test/edge/router.test.ts", "test/edge/scope-roots-gate.test.ts", "test/edge/state-generation-gate.test.ts", "test/index.test.ts", "test/integration/adapter-expansion-conformance.test.ts", "test/integration/hooks-dispatch-end-to-end.test.ts", "test/integration/mcp-builtin-encoding-conformance.test.ts", "test/orchestrators/marketplace/shared.test.ts", "test/orchestrators/mcp/builtin-registration-step.test.ts", "test/orchestrators/mcp/enabled-records.test.ts", "test/orchestrators/mcp/recorded-servers.test.ts", "test/orchestrators/mcp/runtime-servers.test.ts", "test/orchestrators/option-sync.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.messaging.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/enable-disable.test.ts", "test/orchestrators/plugin/info.test.ts", "test/orchestrators/plugin/install-cascade.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/list-flow.test.ts", "test/orchestrators/plugin/list-installed-row.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/plugin/shared.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/apply.test.ts", "test/orchestrators/reconcile/autoapply-setting.test.ts", "test/orchestrators/reconcile/config-setting.test.ts", "test/orchestrators/reconcile/delisted-plugins.test.ts", "test/orchestrators/reconcile/load.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/reconcile/pending.test.ts", "test/orchestrators/reconcile/read-pass.test.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/persistence/config-io.test.ts", "test/persistence/config-merge.test.ts", "test/persistence/config-write-back.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/scope-roots.test.ts", "test/persistence/secrets-io.test.ts", "test/persistence/state-io.test.ts", "test/platform/git-process.test.ts", "test/platform/http-hook-request.test.ts", "test/print-option.test.ts", "test/shared/errors-bridges.test.ts", "test/shared/errors.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-grammar.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-mcp.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/notify-reasons.test.ts", "test/shared/option-remedies.test.ts", "test/shared/session-env.test.ts"]
covered_digest: "v5:sha256:380aa7a123b552a52722e75724bace75350fd8f8ee594a95199fac1f2bf2c964"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 16
re_verification:
  previous_status: passed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 1: Saved Values in Hooks and MCP Servers Verification Report

**Verified:** 2026-12-28T18:18:02Z at `a6875744e`. The evidence below from the previous run still applies except where this review updates it.

The session passes its held options to a waiting child for the same source and hook definitions. The foreground child scenarios also cover a changed install. Shared-root scenarios check project hook selection and both kinds of server value. See 05-GAP-A and D.

The full `npm run check` passed at `37f59de8` before the handoff. Only Markdown changed since then.

**Phase Goal:** A user can set a non-secret option of an installed plugin with one command. After `/reload`, the plugin's hooks and MCP servers use the saved value instead of the declared default.
**Previous verification:** 2026-12-28T15:30:00Z
**Status:** passed, complete with 16 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** Yes, regression check at `110f2d6b`, after Phases 2 to 6 changed 191 of the covered files since the report of 2026-12-26 (`d1e02c0c`)

## Goal Achievement

The goal still holds. The code that carries it moved in part, and later decisions changed some details. Every success criterion was found again in today's code and in a scenario that passes today. The scenarios fail in a scratch copy when the saved values are ignored.

The judgment-tier prohibitions below do not stop an autonomous run. Their verdicts are not authoritative, and a person should review them.

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence in today's code |
|---|-------|--------|----------|
| 1 | `configure` saves the value in the user's `claude-plugins.json`; it survives `/reload` and a restart; options left out keep their values | VERIFIED | `orchestrators/plugin/option-save.ts` (`savePluginOptions`, `writePlainValues`) through `config-write-back.ts::writePluginOptions` and `domain/option-stores.ts::changedStore`. `features/plugin/configure.feature:29` (reload and restart), `:66` (other members and options stay). The entry now stands under the plugin and the source of its marketplace (D-PO-06, OPTST-06) |
| 2 | After `/reload`, hooks read the saved value in `CLAUDE_PLUGIN_OPTION_<KEY>` and exec-form `${user_config.KEY}`; MCP servers get it under pi-mcp-adapter and built-in MCP; saved wins over default | VERIFIED | `resolveOptions` (`domain/user-config.ts`), `hook-env.ts`, `spawn-helpers.ts`, `event-router.ts`, `orchestrators/plugin-options.ts`, `option-sync.ts`, `bridges/mcp/builtin-entry.ts`. `features/hook/options.feature:7`, `:46`; `features/mcp-server/saved-options.feature:15`, `:122` under both profiles; `builtin-options.feature:120` |
| 3 | An undeclared key or a refused value saves nothing and gives the reason; a project plugin uses the user's values; project files change nothing | VERIFIED | `judgePairs` judges every pair before the first write; `saved-options.ts` takes the user's locations only. `configure.feature:555`, `:597`, `:204`; `features/hook/options.feature:87`, `:126`, `:899` (a secrets file in a project). Undeclared keys are now counted and not repeated (D-PO1-09 as amended) |
| 4 | An unreadable store or a refused value refuses each hook and MCP server that names the option, with a reason; other parts work; the file stays | VERIFIED | `resolveInto`, `refuseUnusableOptions`, `mcpOptionBlock`, `withHeldBackState`, `reportRefusedOptions`. `features/hook/options.feature:263`, `:490`; `saved-options.feature:687`, `:774`, `:1149`; `configure.feature:508`. An unreadable secrets file refuses only the options that depend on it (D-PO4-02, `options.feature:1036`) |
| 5 | Each behavior has a cucumber scenario that fails without the change | VERIFIED | Three mutations in scratch copies, see Behavioral Spot-Checks |

**Score:** 5/5 success criteria verified (0 present, behavior-unverified)

### Must-haves that a later decision replaced

These parts of the 75 plan truths are judged by the later decision. Each has a successor scenario, and none is a regression.

| Plan truth of Phase 1 | Later decision | What holds today |
|---|---|---|
| 01-01: the entry stands under `<plugin>@<marketplace>` | D-PO-06, D-PO5-07 | Key is `<plugin>@<source>`; `marketplace` is information only. `features/plugin/options.feature:1647`, `:1680`; `features/hook/options.feature:1090` |
| 01-01, 01-03: an unreadable store refuses every declared option; of two keys with one variable the later one wins | D-PO4-02, D-PO4-04 | An option with a readable secret keeps it. A secret wins the variable; between two plain values the later key still wins (`options.feature:223`, `:991`) |
| 01-04: a value for a sensitive option is refused | D-PO4-01 to D-PO4-03, D-PO-07 | It is saved in `claude-plugins.secrets.json`, by the plugin's own mark (`configure.feature:626`) |
| 01-04: a call with no pair is a usage error; the row names all undeclared keys | D-PO3-05, D-PO1-09 | It lists the options (`configure.feature:662`). Keys are counted (`:555`, `:1088`) |
| 01-05: one value for both scopes; Enter after the plugin runs nothing | D-PO-06, D-PO3-05, D-PO3-07 | One value for each source, `source mismatch` for two (`configure.feature:332`). Enter lists the options (`command-completion.feature:97`) |
| 01-05: `uninstall` keeps the saved values | D-PO4-06, then reversed by D-PO-05 | Holds again as written |
| 01-06: skills, commands, and agents still get the defaults | D-PO2-01 | They get the saved value (Phase 2) |
| 01-08: an option without a value holds the server back, whatever the kind of value | D-PO5-01 to D-PO5-05 | Unchanged for plain values. A saved secret reaches the server through a command, the adapter's memory, or the built-in registration |

The other truths were compared with the code and the scenarios above. No counterexample was found.

### Prohibitions

These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**.

| Plan | Prohibition (short) | Verdict | Basis today |
|------|---------------------|---------|-------|
| 01-01 | No silent default for a refused value | Held | `takeSaved` records the refusal; mutation B below makes 16 scenarios fail |
| 01-01 | Project files never supply a value | Held | `readSavedOptions` and `loadSecretsFile` take the user locations only |
| 01-02 | Invalid-config row never quotes the file | Held | `jsonParseFailure`; `configuration.feature:324` |
| 01-03 | No hook runs with an empty value for a refused one | Held | `refuseUnusableOptions` runs before any fill, both forms |
| 01-04 | `configure` never saves a part of the typed pairs | Held for every refusal; amended for a failed write | All pairs are judged before the first write (mutation C). With two files, a failed second write can leave the secrets saved. The answer then names what is saved and what is not (D-PO4-03) |
| 01-04 | No text holds a typed or saved value | Held | Fixed sentences; undeclared keys are no longer repeated. `configure.feature:1072`, `:1088`, `:1110` |
| 01-05 | Never replace or drop unreadable user text | Held | `changedStore` throws on a level that is no object; `configure.feature:508` |
| 01-06 | No credential or other plugin's option through a value or field | Held | `fillOptionValue`, `adapter-escape.ts`; `saved-options.feature:313`, `:371`. Entries of an earlier release until reinstall: AR-01-11 |
| 01-07 | A refused plugin never looks healthy | Held | `reportRefusedOptions`; `features/plugin/options.feature:296`, `:409`, `:484` |
| 01-08 | Start and load never enable a user-disabled server or add an entry | Held | `withHeldBackState`; `features/mcp-server/options.feature:1340` |
| 01-09 | A failure after the save never gives `failed` | Held | `syncSavedScopes` in `option-save.ts`; `saved-options.feature:1549` |
| 01-09 | An untrusted project sets no variable and changes no file at a session point | Held | `atSessionPoint`; `saved-options.feature:1315` |
| 01-10 | A sync changes no field of the user's without cause | Held | `withOAuthSetting`, `authLeftOut`; `options.feature:1448` |
| 01-11 | Documents promise nothing unshown | Held (sampled) | `docs/env-vars.md`, `docs/mcp-compatibility.md` read against the code; each cited feature line in them is a scenario title |
| 01-11 | No unverified point shown as Claude Code behavior | Held (sampled) | The list of differences marks what was not measured |
| 01-12 | Start-error text holds no saved value | Held | `startErrorText`; `features/hook/process.feature:64`, `:110` |

### Required Artifacts and Key Links

`verify.artifacts` and `verify.key-links` over all 12 plans at HEAD: every key link verified. Three artifacts miss a text pattern, and none is a stub.

| Artifact | Status | Details |
|----------|--------|---------|
| `bridges/hooks/hook-env.ts` ("refused") | VERIFIED | Known since the last report: the logic is in `hookVariableRefusals`, which it calls |
| `orchestrators/plugin/configure.ts` ("writePluginOptions", "savedOptionsIn") | VERIFIED | Phase 3 moved the save to `orchestrators/plugin/option-save.ts`, which has both and which `configure` and `install --config` call |
| All other declared artifacts | VERIFIED | Exist, substantive, wired |

### Data-Flow Trace

| Value | Source | Flows to | Status |
|-------|--------|----------|--------|
| Saved option | `pluginConfigs` of the user's `claude-plugins.json` through `readSavedOptions` and `optionOwnerOf` | Hook variables and arguments, process variables of adapter entries, built-in registration, `list`, `info`, load rows | FLOWING |

### Behavioral Spot-Checks

All runs are from this check, at `110f2d6b`, in copies outside the repository.

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| The option scenarios of Phases 1 and 2 (adapter) | `npx cucumber-js --profile adapter` over 20 feature files | 415 of 415 passed | PASS |
| The same files (built-in MCP) | `npx cucumber-js --profile builtin` | 42 of 42 passed | PASS |
| Mutation A: `readSavedOptions` gives nothing | hook/options, configure, saved-options, plugin/options (adapter) | 23, 9, 31, and 29 scenarios failed | PASS |
| Mutation A (built-in MCP) | 4 feature files | 22 of 40 failed | PASS |
| Mutation B: a refused saved value is dropped without a refusal | hook/options, saved-options, plugin/options, skill/options | 16 of 134 failed, in all four files | PASS |
| Mutation C: `configure` saves the good pairs beside a refused one | `configure.feature` | 7 of 49 failed | PASS |
| Focused unit tests | `node --test` over 45 test files | 2547 of 2548 passed, see Notes | PASS |
| Quote rule after its move to `option-pairs.ts` | 337,257 generated lines | 40,972 accepted, 0 lost a quote other than one enclosing pair | PASS |
| Complete check | `npm run check` on `b43dbb35` (reused) | 4,031 adapter and 337 built-in scenarios, 548 pairs. `git diff b43dbb35 HEAD` shows only `.planning/` and two lines in `docs/prd/` | PASS |

### Probe Execution

SKIPPED. The phase declares no `probe-*.sh` scripts.

### Requirements Coverage

| Requirement | Source plans | Status | Evidence |
|-------------|--------------|--------|----------|
| OPTST-01 | 01-01, 01-04, 01-09, 01-11 | SATISFIED | Truth 1, with the source as part of the key (OPTST-06) |
| OPTST-03 | 01-01, 01-04, 01-05, 01-06, 01-11 | SATISFIED | Truth 3 |
| OPTST-05 | 01-01 to 01-03, 01-05, 01-07 to 01-11 | SATISFIED | Truth 4 |
| OPTUSE-01 | 01-01, 01-03, 01-11, 01-12 | SATISFIED | Truth 2 |
| OPTUSE-04 | 01-06, 01-08 to 01-11 | SATISFIED | Truth 2 |
| OPTCMD-03 | 01-02, 01-04, 01-05, 01-09, 01-11 | SATISFIED | Truths 1 and 3 |

`REQUIREMENTS.md` maps these six IDs to Phase 1 and marks them "Complete". No ID is orphaned.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER`, and no skipped scenario or test, in the lines added since `d1e02c0c` under `extensions/`, `features/`, `test/`, and `scripts/`.

### Advisory (New Scope, Unevidenced)

None.

### Notes (not gaps)

- **Open maintainer reviews:** D-PO1-01 to D-PO1-09 still say "waits for the maintainer's review" in `.planning/PROJECT.md`, and so do the rows of Phases 3 to 5 that amend them. Accepted risks AR-01-01 to AR-01-08 and AR-01-10 to AR-01-12 rest on them (`01-SECURITY.md`). D-PO-05 to D-PO-08 are the user's own decisions.
- When pi-mcp-adapter loads before this extension, a project server gets empty option texts at a fresh start of Pi until one `/reload`. `docs/mcp-compatibility.md` states this known gap (D-PO1-06). It does not concern secrets.
- One unit test failed once while other work loaded the machine: T-05-25 in `test/orchestrators/mcp/runtime-servers.test.ts`. Its `waitFor` counts 10,000 turns of the event loop, not time. Alone, the file passed three times of three (104 tests). It belongs to Phase 5 and shows no fault in the product.
- Review finding R3-IN-04 is deferred; it errs on the safe side.

### Human Verification Required

None. Nothing new needs a person's judgment first.

### Gaps Summary

No gaps and no regressions.

---

_Verified: 2026-12-28T15:30:00Z_
_Verifier: Claude (gsd-verifier)_
