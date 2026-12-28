---
phase: 05-secrets-in-mcp-servers
verified: 2026-12-28T06:30:00Z
status: human_needed
score: 10/11 must-haves verified
covered_files: [".agents/skills/cucumber/rules/features.md", ".agents/skills/cucumber/rules/steps.md", ".agents/skills/cucumber/rules/world-and-stand-ins.md", ".fallowrc.json", ".planning/phases/05-secrets-in-mcp-servers/05-01-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-01-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-02-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-02-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-03-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-03-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-04-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-04-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-05-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-05-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-06-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-06-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-07-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-07-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-08-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-08-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-09-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-09-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-10-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-10-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-11-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-11-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-12-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-12-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-13-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-13-SUMMARY.md", "AGENTS.md", "CHANGELOG.md", "docs/agents-compatibility.md", "docs/dependency-resolution.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/research/claude-plugin-options-form.md", "docs/research/claude-plugin-options.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/agents/convert.ts", "extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts", "extensions/pi-claude-marketplace/bridges/agents/index.ts", "extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts", "extensions/pi-claude-marketplace/bridges/agents/stage.ts", "extensions/pi-claude-marketplace/bridges/agents/types.ts", "extensions/pi-claude-marketplace/bridges/hooks/call-runs.ts", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/gateway-servers.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts", "extensions/pi-claude-marketplace/bridges/hooks/proxied-call.ts", "extensions/pi-claude-marketplace/bridges/hooks/runtime.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-description.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/index.ts", "extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts", "extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts", "extensions/pi-claude-marketplace/bridges/mcp/stage.ts", "extensions/pi-claude-marketplace/bridges/mcp/substitute.ts", "extensions/pi-claude-marketplace/bridges/mcp/types.ts", "extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts", "extensions/pi-claude-marketplace/domain/claude-variable-fill.ts", "extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts", "extensions/pi-claude-marketplace/domain/components/hooks/proxied-tool-names.ts", "extensions/pi-claude-marketplace/domain/mcp-implementation.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/secret-field.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/secret-results.ts", "extensions/pi-claude-marketplace/index.ts", "extensions/pi-claude-marketplace/orchestrators/content-options.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/session-materialize.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts", "extensions/pi-claude-marketplace/orchestrators/option-sync.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts", "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/persistence/agents-index-io.ts", "extensions/pi-claude-marketplace/persistence/agents-index-schema.ts", "extensions/pi-claude-marketplace/persistence/config-write-back.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/platform/mcp-runtime-register.ts", "extensions/pi-claude-marketplace/platform/process-run.ts", "extensions/pi-claude-marketplace/print-option.ts", "extensions/pi-claude-marketplace/shared/github-base-url.ts", "extensions/pi-claude-marketplace/shared/notification-dispatch.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-mcp.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/redact-secrets.ts", "extensions/pi-claude-marketplace/shared/session-env.ts", "extensions/pi-claude-marketplace/shared/settles-within.ts", "features/agent/options.feature", "features/hook/mcp-tool-hooks.feature", "features/hook/mcp-tool-names.feature", "features/hook/mcp-tool-sessions.feature", "features/hook/options.feature", "features/hook/process.feature", "features/lib/mcp-implementation.ts", "features/lib/mcp-server-files.ts", "features/lib/mcp-server-http.ts", "features/lib/mcp-stub-server.ts", "features/lib/published-marketplace.ts", "features/lib/real-subagent-child.ts", "features/lib/run-tokens.ts", "features/lib/upstream/mcp.ts", "features/marketplace/remove.feature", "features/mcp-server/agent-grants.feature", "features/mcp-server/builtin-options.feature", "features/mcp-server/implementation-switch.feature", "features/mcp-server/saved-options.feature", "features/mcp-server/secrets.feature", "features/mcp-server/tool-results.feature", "features/plugin/configuration.feature", "features/plugin/configure.feature", "features/plugin/install-options.feature", "features/plugin/options.feature", "features/plugin/prune.feature", "features/plugin/secrets.feature", "features/plugin/subagent-child.feature", "features/plugin/uninstall.feature", "features/skill/fork.feature", "features/skill/hooks.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/skill/run-tool-limits.feature", "features/slash-command/fork-background.feature", "features/slash-command/fork.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/step_definitions/config.steps.ts", "features/step_definitions/marketplace/publishing.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/mcp-server/agent-grants.steps.ts", "features/step_definitions/mcp-server/configuration.steps.ts", "features/step_definitions/mcp-server/listing.steps.ts", "features/step_definitions/mcp-server/secrets.steps.ts", "features/step_definitions/mcp-server/tool-results.steps.ts", "features/step_definitions/mcp-server/verdict-fetch.steps.ts", "features/step_definitions/plugin/secrets.steps.ts", "features/step_definitions/plugin/subagent-hooks.steps.ts", "rule-packs/architecture.json", "schema/claude-plugin.schema.json", "scripts/build-package.mjs", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/marketplace-remove.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-prune.ts", "test/architecture/catalog-uat/fixtures/plugin-uninstall.ts", "test/architecture/manifest-read-agreement.test.ts", "test/architecture/mcp-config-notices.test.ts", "test/architecture/run-tokens.test.ts", "test/bridges/agents/agent-grant-seeds.ts", "test/bridges/agents/convert.test.ts", "test/bridges/agents/frontmatter.test.ts", "test/bridges/agents/grant-forms.test.ts", "test/bridges/agents/grant-rewrite.test.ts", "test/bridges/agents/index.test.ts", "test/bridges/agents/memory-grants.test.ts", "test/bridges/agents/stage.test.ts", "test/bridges/agents/target-check.test.ts", "test/bridges/agents/types.test.ts", "test/bridges/hooks/call-runs.test.ts", "test/bridges/hooks/dispatch.test.ts", "test/bridges/hooks/event-adapters.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/hooks/gateway-servers.test.ts", "test/bridges/hooks/mcp-server-table.test.ts", "test/bridges/hooks/mcp-tool-view.test.ts", "test/bridges/hooks/proxied-call.test.ts", "test/bridges/hooks/runtime.test.ts", "test/bridges/mcp/adapter-doc.test.ts", "test/bridges/mcp/adapter-entry.test.ts", "test/bridges/mcp/adapter-substitution.test.ts", "test/bridges/mcp/builtin-description.test.ts", "test/bridges/mcp/builtin-entry.test.ts", "test/bridges/mcp/entry-fields-notice.test.ts", "test/bridges/mcp/index.test.ts", "test/bridges/mcp/memory-route.test.ts", "test/bridges/mcp/option-blocked-notice.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/mcp/runtime-definition.test.ts", "test/bridges/mcp/secret-command.test.ts", "test/bridges/mcp/stage.test.ts", "test/bridges/mcp/substitute.test.ts", "test/domain/claude-mcp-variables.test.ts", "test/domain/claude-variable-fill.test.ts", "test/domain/components/hooks/builtin-mcp-tool-names.test.ts", "test/domain/components/hooks/proxied-tool-names.test.ts", "test/domain/fork-agent.test.ts", "test/domain/mcp-implementation.test.ts", "test/domain/option-stores.test.ts", "test/domain/secret-field.test.ts", "test/domain/source-identity.test.ts", "test/domain/user-config.test.ts", "test/e2e/packaged-extension.test.ts", "test/edge/handlers/plugin/configure.test.ts", "test/edge/handlers/plugin/install.test.ts", "test/edge/secret-results.test.ts", "test/index.test.ts", "test/integration/adapter-expansion-conformance.test.ts", "test/integration/adapter-tool-name-conformance.test.ts", "test/integration/agents-adapter-grant-conformance.test.ts", "test/integration/mcp-adapter-entry-conformance.test.ts", "test/integration/mcp-runtime-register-conformance.test.ts", "test/integration/mcp-runtime-register-probe.ts", "test/integration/mcp-tool-call-conformance.test.ts", "test/integration/pi-mcp-adapter-peer.ts", "test/integration/probe-pi.ts", "test/orchestrators/content-options.test.ts", "test/orchestrators/marketplace/remove.test.ts", "test/orchestrators/marketplace/shared.test.ts", "test/orchestrators/mcp/agent-grants-step.test.ts", "test/orchestrators/mcp/builtin-registration-step.test.ts", "test/orchestrators/mcp/enabled-records.test.ts", "test/orchestrators/mcp/runtime-servers.test.ts", "test/orchestrators/mcp/session-materialize.test.ts", "test/orchestrators/mcp/session-records.ts", "test/orchestrators/mcp/taken-names.test.ts", "test/orchestrators/option-sync.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.messaging.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/enable-disable.test.ts", "test/orchestrators/plugin/info.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/list-flow.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/plugin/prune.test.ts", "test/orchestrators/plugin/reinstall-flow.test.ts", "test/orchestrators/plugin/shared.test.ts", "test/orchestrators/plugin/uninstall.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/delisted-plugins.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/reconcile/read-pass.test.ts", "test/orchestrators/run-settings/mcp-limits.test.ts", "test/orchestrators/run-settings/tool-call-doubles.ts", "test/orchestrators/run-settings/tool-limits.test.ts", "test/orchestrators/scope-state-seeds.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/persistence/agents-index-io.test.ts", "test/persistence/agents-index-schema.test.ts", "test/persistence/config-write-back.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/secrets-io.test.ts", "test/platform/mcp-runtime-register.test.ts", "test/platform/process-run.test.ts", "test/print-option.test.ts", "test/shared/github-base-url.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-mcp.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/option-remedies.test.ts", "test/shared/redact-secrets.test.ts", "test/shared/session-env.test.ts", "test/shared/settles-within.test.ts"]
covered_digest: "v4:sha256:0ec63201896e5377e4a2eb8739df3c772516b6593d44956fe0d750bf49e473e0"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 34
human_verification:
  - test: "Decide on success criterion 4 (\"An agent or a hook that names one of its tools either works or is reported\"): accept the known exceptions of AR-05-13 and the second-/reload case, or ask for more work"
    expected: "An override in this file with the maintainer's name, or a follow-up entry in the backlog. Blocks the sign-off of the phase record; no defect was found on the ordinary call paths"
    why_human: "The criterion has no exception in its words, and no decision of the maintainer makes one. The exceptions are accepted by the autonomous run only (05-SECURITY.md AR-05-13, D-PO5-04)"
  - test: "On Windows, with and without Git Bash, install a plugin whose server names a saved secret in env, start Pi, and call a tool of the server; repeat on macOS"
    expected: "The server connects and gets the secret character for character"
    why_human: "No Windows or macOS system ran the command of D-PO5-02 (docs/mcp-compatibility.md says so). Does not block: unit tests cover the text of the command, and the limit is on record"
---

# Phase 5: Secrets in MCP Servers Verification Report

**Phase Goal:** An MCP server that needs a secret connects with it under pi-mcp-adapter and under Pi's built-in MCP. No other process that Pi starts can read the secret from its environment.
**Verified:** 2026-12-28T06:30:00Z
**Status:** human_needed. No blocker and no missing implementation. One criterion needs a decision of the maintainer. 34 judgment-tier prohibitions are flagged (unverified-prohibition, human review recommended)
**Re-verification:** No. Initial verification, at `f60a5c0c`

## Goal Achievement

The goal holds on each route that the criteria name. A server with a secret in `env`, `headers`, `args`, `url`, or `command` connected with it in real Pi under pi-mcp-adapter and under Pi's built-in MCP. Scenarios searched the environment of bash, of another plugin's hook, and of another server, and each file below the throwaway home. The one limit is on criterion 4: some unusual ways of a call can pass a hook (see Gaps and Warnings).

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTSEC-01): under pi-mcp-adapter a server connects with the saved secret, in `env`/`headers` through its entry and in `command`/`args`/`url` through the proxy | VERIFIED | `bridges/mcp/secret-command.ts`, `print-option.ts`, `orchestrators/mcp/runtime-servers.ts`, `platform/mcp-runtime-register.ts`; `features/mcp-server/secrets.feature:18`, `:528`, `:827`, `:1005`, `:1035` |
| 2 | SC2 (OPTSEC-03): under Pi's built-in MCP the same server connects and the model calls its tool | VERIFIED | `bridges/mcp/builtin-entry.ts`; the same five scenarios are `@mcp` and passed under the `builtin` profile |
| 3 | SC3 (OPTSEC-02): bash, another plugin's hook, and another server do not have the secret in their environment; of the files that the extension writes only the secrets file holds it | VERIFIED | `serverSecretsOf` in `domain/claude-mcp-variables.ts`; `secrets.feature:90` (env), `:678` (header, both implementations), `:1121` (memory) |
| 4 | SC4 (OPTSEC-04): the six commands treat such a server as the others; an agent or a hook that names one of its tools works or is reported | UNCERTAIN (WARNING) | Commands: VERIFIED (`secrets.feature:1745` to `:2040`, `list` among them). Agents: granted or named in a notice and in `info` (`agent-grants.feature:870`, `subagent-child.feature:1065`). Hooks: the ordinary ways of a call pass (`mcp-tool-names.feature`, `mcp-tool-hooks.feature:470`, `mcp-tool-sessions.feature:333`). Known exceptions neither work nor report |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change | VERIFIED | Run on the `extensions/` tree of `322600a` (before the phase), see Behavioral Spot-Checks |
| 6 | SC6 (OPTST-06, D-PO-06): another source with the same names gets no value and no secret in hooks, content, and servers; one source written two ways gives the same values; built before a server got a secret | VERIFIED | `domain/source-identity.ts`, `persistence/option-owner.ts` (each reader goes through `optionOwnerOf`); `hook/options.feature:1090`, `skill/options.feature:884`, `saved-options.feature:1825`, `secrets.feature:221`, `plugin/secrets.feature:796`, `plugin/options.feature:1715`, `:1742`; waves 1 and 2 came before wave 3 |
| 7 | D-PO5-02: the entry holds a command and no secret; the program prints the value or nothing; the packed program works | VERIFIED | `print-option.ts` (one `try`, exit 1, no output), `test/print-option.test.ts`, adapter conformance test; packaged e2e test passed at HEAD (caller's run) |
| 8 | D-PO5-03: one registration for each key, only for a trusted and distinct project, a wake call with a limit of 10 seconds, taken names and dropped fields reported | VERIFIED | `runtime-servers.ts`; `secrets.feature:1209`, `:1249`, `:1298`, `:1438`; `mcp-runtime-register-conformance.test.ts` |
| 9 | D-PO5-04: hooks, `disallowed-tools` limits, and agent grants follow the names of a server in memory | VERIFIED | `run-tool-limits.feature:1688`, `mcp-tool-names.feature`, `agent-grants.feature`; the exceptions for hooks are under truth 4 |
| 10 | D-PO5-06: a saved secret of 8 or more characters is `[secret]` in results of MCP tools, under both implementations | VERIFIED | `edge/secret-results.ts`, registered before the hooks bridge; `tool-results.feature`, `secrets.feature:54`, `:866` |
| 11 | Plan 05-13: documents, decision rows D-PO5-01 to D-PO5-07, NFR-5 in `AGENTS.md`, and the changelog say what the code does | VERIFIED | Rows read in `PROJECT.md`, with the sentences of the fix rounds; `docs/mcp-compatibility.md` part on secrets; `CHANGELOG.md` |

**Score:** 10/11 truths verified (0 present, behavior-unverified)

### Must-haves of the plans that no longer hold word for word

| Plan must_have | Replaced by |
| --- | --- |
| 05-01, 05-04, 05-05, 05-07, 05-08: "until plan NN", "no user sees a change" | The later plans, as these texts said |
| 05-03: when a file cannot be read, the handler uses the secrets that it knows | D-PO5-06 after `a16de69b`: while the secrets file exists and cannot be read, one sentence replaces each MCP result |
| 05-04: the field holds `!<node> <program> <argument>` | D-PO5-02 after `7f98985e` and `7f38a0c7`: on Windows, an absolute `node.exe`, and a `-e` form for some paths |
| 05-09: a server with a secret in `args` or `url` has no entry, and `disabled` goes into the registration | D-PO5-03 after `44052f55`: a server that the user turned off keeps an unmarked `{ "disabled": true }` |
| 05-06 (prohibition): a hook never runs for a tool of another server | D-PO5-04 as amended: a call through `mcp` that shows no server is judged for each server in memory |
| 05-13: the documents name each place and limit | Holds for places. Three exceptions of AR-05-13 are not in the user documents (see Warnings) |

### Required Artifacts

`verify.artifacts` on the 13 plans: 53 of 55 passed. The two failures are pattern misses, checked by hand:

- `orchestrators/mcp/enabled-records.ts`: the export is `walkEnabledRecords<T>(` (line 227), so the pattern without `<T>` does not match. It is used by `runtime-servers.ts` and `builtin-registration-step.ts`.
- `test/integration/mcp-runtime-register-conformance.test.ts`: the call of `createRuntimeServers` stands in its probe extension, `mcp-runtime-register-probe.ts`.

### Key Link Verification

`verify.key-links` on the 13 plans: 38 of 38 verified.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `print-option.ts` | text of a field | the two files of the user, by `OptionOwner.key` | Yes (the stub answered with the saved value) | FLOWING |
| `runtime-servers.ts` | definition in memory | enabled records and saved values | Yes (the stub started with the value in its argument) | FLOWING |
| `builtin-entry.ts` | registration | the same | Yes (header and URL arrived at the loopback server) | FLOWING |
| `secret-results.ts` | known secrets | `orchestrators/secret-values.ts` | Yes (`[secret]` in the answer) | FLOWING |

### Behavioral Spot-Checks

Own runs, with dummy secrets and the throwaway homes of the harness.

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Secrets in servers | `secrets.feature`, profile `adapter` | 51 of 51 | PASS |
| The same, built-in MCP | `secrets.feature`, profile `builtin` | 22 of 22 | PASS |
| Results, agents, hook names | `tool-results`, `agent-grants`, `mcp-tool-names`, `adapter` | 59 of 59 | PASS |
| Built-in MCP, saved values | `tool-results`, `saved-options`, `builtin` | 26 of 26 | PASS |
| Child, `mcp_tool` hook, limit | 7 selected scenarios, `adapter` | 7 of 7 | PASS |
| OPTST-06 and D-PO-06 | 18 selected scenarios, `adapter` | 18 of 18 | PASS |
| Unit tests | 9 files of the phase | exit 0 | PASS |
| Installed adapter | 3 conformance test files | exit 0 | PASS |
| Old source, the five routes and isolation | 10 scenarios of `secrets.feature` | 10 of 10 failed | PASS |
| Old source, commands and updates | 16 scenarios of `secrets.feature` | 16 of 16 failed | PASS |
| Old source, another source | 8 scenarios | 7 failed, 1 passed (an outline example that guards what must not change) | PASS |
| Old source, one source in two ways | 10 scenarios | 9 failed, 1 passed (`.git` folders, a guard) | PASS |

The old-source runs used a scratch copy of HEAD with the `extensions/` of `322600a`, and one added export (`adapterProxyName`) so that the step files load. The hook and agent scenarios were not run on the old source; for them this report relies on the record of the plans and the fix reports.

The complete `npm run check` passed on `d83b8412` (caller's run; `f-static.exit` and `f-direct.exit` are 0, 545 pairs). The later commits change only `.planning`. No whole suite was run here.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Requirements Coverage

| Requirement | Source plans | Status | Evidence |
| --- | --- | --- | --- |
| OPTST-06 | 05-01, 05-02 | SATISFIED | Truth 6 |
| OPTSEC-01 | 05-04, 05-05, 05-07, 05-09 | SATISFIED | Truth 1 |
| OPTSEC-02 | 05-03, 05-05, 05-09 | SATISFIED | Truth 3 |
| OPTSEC-03 | 05-04, 05-05, 05-09 | SATISFIED | Truth 2 |
| OPTSEC-04 | 05-06 to 05-12 | SATISFIED for the commands and the ordinary paths; NEEDS HUMAN for the exceptions | Truth 4 |
| OPTST-04 | 05-01, 05-03, 05-05 | SATISFIED within the limits of D-PO5-06 | Truth 10; a secret under 8 characters stays in a tool result |

No requirement of Phase 5 is orphaned. `REQUIREMENTS.md` still shows OPTST-06 and OPTSEC-01 to OPTSEC-04 as `Pending`.

### Anti-Patterns Found

No `TBD`, `FIXME`, or `XXX` debt marker, and no `TODO`, `HACK`, or `PLACEHOLDER`, in the changed files. The two `XXXX` hits in `shared/redact-secrets.ts` name the JSON escape `\uXXXX`.

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `bridges/hooks/` (AR-05-13) | some spellings of a call pass a hook with no message | WARNING | Truth 4 |
| `docs/hooks-compatibility.md`, `docs/mcp-compatibility.md` | AR-05-13 cases 3, 4, and 5 are not documented (the audit says so), while the hooks text says "A guard must not miss such a call" | WARNING | A user can trust a guard more than the code allows |
| `docs/mcp-compatibility.md`, "When a server loses its entry" | after a change by hand, an agent can fail to start until a second `/reload`, with no message of the extension | INFO | pi-subagents refuses it, and the next reload cures it |

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**. "Register" means the row of `05-SECURITY.md`, which I did not audit again unless the basis says so.

| Plan | Prohibition (short) | Verdict | Basis |
| --- | --- | --- | --- |
| 05-01 | No typed value saved for another source without a word | Holds | `configure.feature:332`, run |
| 05-01 | No user name, password, or query of an address in a key or message | Holds | `source-identity.ts` read: digest only |
| 05-01 | The identity is not stored in state.json or taken from a project config | Holds | `optionOwnerOf` computes it from the record at each lookup |
| 05-02 | No secret is looked up by marketplace name | Holds | `secretsOf` and `savedSecretIn` read, `plugin/secrets.feature:914` |
| 05-02 | `option-stores.ts` imports no module that reads or writes a file | Holds | imports read |
| 05-03 | No debug line or notice of the handler holds a secret or a result | Holds | `edge/secret-results.ts` read: the error name only |
| 05-03 | The handler changes no result of a non-MCP tool | Holds, with one edge | A tool whose source cannot be read counts as MCP (D-PO5-06) |
| 05-04 | A secret never enters `mcpValues`, a variable, an entry, state, a line, or a notice | Holds | `secrets.feature:90`, `:678`; register T-05-03 |
| 05-04 | The program prints no part of a value and no error text on failure | Holds | `print-option.ts` read, its test run |
| 05-04 | Manifest text reaches the shell encoded only; no plugin names another's secret | Holds | register T-05-01, T-05-02; `secret-command.test.ts` run |
| 05-05 | The check of Claude Code reads no credential and no network | Holds on the record | `05-05-SUMMARY.md` states the isolation; not repeated |
| 05-05 | No header without its secret | Holds | `secrets.feature:566`, run |
| 05-06 | No tool in memory passes a limit that names it | Holds | `run-tool-limits.feature:1688`, run; AR-05-17 for a deny beside the `mcp` tool |
| 05-06 | No hook runs for another server because names look alike | Changed | See the table of replaced must-haves; AR-05-13 case 1 also |
| 05-06 | No agent gets a denied tool through a changed name | Holds | `agent-grants.feature`, run; AR-05-17 |
| 05-07 | No definition with a secret in a file, line, or session entry | Holds | `secrets.feature:1121`, conformance test, run |
| 05-07 | No server for an untrusted project | Holds | `secrets.feature:1438`, run |
| 05-07 | No unlimited wait at a load | Holds | register T-05-24, `runtime-servers.test.ts` run |
| 05-08 | A notice on a server shows no value of a field, address, or argument | Holds | register T-05-54; names only |
| 05-08 | A record keeps no server that a finished removal took | Holds | register T-05-55 |
| 05-09 | No entry holds a secret or names one that nobody gives | Holds | `secrets.feature:90`, `:1795`, run |
| 05-09 | Sync and stage change no unmarked entry | Holds | `withoutOwnedServers` read; a stub is added only where no entry stands |
| 05-09 | No user field is lost without a notice | Holds | `secrets.feature:906`, `:964`, run |
| 05-10 | A definition never goes to the holder of the name, a notice, or a log | Holds | register T-05-31; `secrets.feature:1209`, `:1249`, run |
| 05-10 | A load never fails because a notice could not show | Holds on the register | unit tests of `runtime-servers`, run |
| 05-11 | No agent gets a denied tool because its server is in memory | Holds | `memory-grants.test.ts`, `subagent-child.feature`, run |
| 05-11 | A save never fails because a grant could not be judged | Holds on the register | not checked by hand |
| 05-11 | An install never fails because the only tools of an agent are in memory | Holds | `agent-grants.feature`, run |
| 05-12 | No scenario needs a real credential or shows a secret in a failed step | Holds | dummy values only (register T-05-39) |
| 05-12 | No scenario was changed to pass with a defect | Not checkable in full | Old-source runs fail as expected |
| 05-13 | No document shows a secret in another file or on a line without a word on it | Holds | `env-vars.md` "Where a typed secret can stay" |
| 05-13 | No document promises what nothing shows | Holds by sample | See the WARNING on the hooks text |
| 05-13 | No text names a form or later work as a way to save | Holds | search of the changed documents |
| 05-13 | Nothing unmeasured stands as Claude Code's behavior | Holds by sample | not every sentence was checked |

### Human Verification Required

#### 1. Accept or reject the exceptions of success criterion 4

**Test:** Read AR-05-13 in `05-SECURITY.md` and the D-PO5-04 row in `PROJECT.md`.
**Expected:** Either an override here, or a backlog entry or more work. Three of the cases also need a sentence in `docs/hooks-compatibility.md`.
**Why human:** The criterion has no exception, and only the maintainer can give one. **Blocks** the sign-off of the criterion as worded.

```yaml
overrides:
  - must_have: "list, info, disable, enable, update, and uninstall treat the server as they treat the plugin's other servers. An agent or a hook that names one of its tools either works or is reported"
    reason: "Unusual spellings of a call, listed in AR-05-13, can pass a hook; Pi and pi-mcp-adapter give the extension no way to see the tool before the call"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

#### 2. Windows and macOS run

**Test:** Install a plugin whose server names a saved secret in `env` on Windows (with and without Git Bash) and on macOS, then call its tool.
**Expected:** The server connects with the secret character for character.
**Why human:** No such system was available. **Does not block.**

The rows D-PO5-01 to D-PO5-07 and the accepted risks of `05-SECURITY.md` also wait for the maintainer's review. That review does not change this verification.

### Gaps Summary

There is no blocker. The code, the wiring, and the scenarios of the two routes, of the source key, and of the replaced results are present and passed here, and the main scenarios fail without the change.

One point is open. Criterion 4 says that a hook that names a tool of a server in memory works or is reported. That holds for the direct call, the server's own proxy tool, and the `mcp` tool in the spellings that the scenarios run. The autonomous run accepted six narrower cases in which a hook does not run and nothing says so (AR-05-13), plus the second-`/reload` case for an agent after a change by hand.

---

_Verified: 2026-12-28T06:30:00Z_
_Verifier: Claude (gsd-verifier)_
