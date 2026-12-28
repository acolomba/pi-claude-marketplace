---
phase: 05-secrets-in-mcp-servers
verified: 2026-12-28T18:18:02Z
status: passed
score: 11/11 must-haves verified
covered_files: [".agents/skills/claude-tui-alignment/references/pi-differences.md", ".agents/skills/cucumber/rules/features.md", ".agents/skills/cucumber/rules/steps.md", ".agents/skills/cucumber/rules/world-and-stand-ins.md", ".fallowrc.json", ".planning/phases/05-secrets-in-mcp-servers/05-01-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-01-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-02-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-02-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-03-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-03-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-04-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-04-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-05-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-05-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-06-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-06-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-07-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-07-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-08-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-08-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-09-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-09-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-10-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-10-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-11-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-11-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-12-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-12-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-13-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-13-SUMMARY.md", "AGENTS.md", "CHANGELOG.md", "README.es.md", "README.md", "docs/agents-compatibility.md", "docs/competitive-analysis/README.md", "docs/competitive-analysis/anthara-pi-claude.md", "docs/competitive-analysis/pi-code-areas.md", "docs/competitive-analysis/pi-code.md", "docs/dependency-resolution.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/prd/parity-gaps-prd.md", "docs/prd/pi-claude-marketplace-prd.md", "docs/research/claude-plugin-options-form.md", "docs/research/claude-plugin-options.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/agents/convert.ts", "extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts", "extensions/pi-claude-marketplace/bridges/agents/index.ts", "extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts", "extensions/pi-claude-marketplace/bridges/agents/stage.ts", "extensions/pi-claude-marketplace/bridges/agents/types.ts", "extensions/pi-claude-marketplace/bridges/hooks/call-runs.ts", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/gateway-servers.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts", "extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts", "extensions/pi-claude-marketplace/bridges/hooks/proxied-call.ts", "extensions/pi-claude-marketplace/bridges/hooks/runtime.ts", "extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-description.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/index.ts", "extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts", "extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts", "extensions/pi-claude-marketplace/bridges/mcp/stage.ts", "extensions/pi-claude-marketplace/bridges/mcp/substitute.ts", "extensions/pi-claude-marketplace/bridges/mcp/types.ts", "extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts", "extensions/pi-claude-marketplace/domain/claude-variable-fill.ts", "extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts", "extensions/pi-claude-marketplace/domain/components/hooks/proxied-tool-names.ts", "extensions/pi-claude-marketplace/domain/mcp-implementation.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/secret-field.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/secret-results.ts", "extensions/pi-claude-marketplace/index.ts", "extensions/pi-claude-marketplace/orchestrators/content-options.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/session-materialize.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts", "extensions/pi-claude-marketplace/orchestrators/option-sync.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts", "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/persistence/agents-index-io.ts", "extensions/pi-claude-marketplace/persistence/agents-index-schema.ts", "extensions/pi-claude-marketplace/persistence/config-write-back.ts", "extensions/pi-claude-marketplace/persistence/locations.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/scope-roots.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/platform/mcp-approval.ts", "extensions/pi-claude-marketplace/platform/mcp-runtime-register.ts", "extensions/pi-claude-marketplace/platform/mcp-tool-call.ts", "extensions/pi-claude-marketplace/platform/process-run.ts", "extensions/pi-claude-marketplace/print-option.ts", "extensions/pi-claude-marketplace/shared/github-base-url.ts", "extensions/pi-claude-marketplace/shared/notification-dispatch.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-mcp.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/redact-secrets.ts", "extensions/pi-claude-marketplace/shared/session-env.ts", "extensions/pi-claude-marketplace/shared/settles-within.ts", "features/agent/options.feature", "features/hook/foreground-children.feature", "features/hook/mcp-entry-tools.feature", "features/hook/mcp-reached-tools.feature", "features/hook/mcp-tool-hooks.feature", "features/hook/mcp-tool-names.feature", "features/hook/mcp-tool-sessions.feature", "features/hook/options.feature", "features/hook/process.feature", "features/lib/mcp-call-rewriter.ts", "features/lib/mcp-event-caller.ts", "features/lib/mcp-implementation.ts", "features/lib/mcp-request-answerer.ts", "features/lib/mcp-server-files.ts", "features/lib/mcp-server-http.ts", "features/lib/mcp-stub-server.ts", "features/lib/published-marketplace.ts", "features/lib/real-subagent-child.ts", "features/lib/run-tokens.ts", "features/lib/upstream/index.ts", "features/lib/upstream/mcp.ts", "features/marketplace/remove.feature", "features/mcp-server/agent-grants.feature", "features/mcp-server/builtin-options.feature", "features/mcp-server/implementation-switch.feature", "features/mcp-server/saved-options.feature", "features/mcp-server/secrets.feature", "features/mcp-server/tool-results.feature", "features/plugin/configuration.feature", "features/plugin/configure.feature", "features/plugin/install-options.feature", "features/plugin/options.feature", "features/plugin/prune.feature", "features/plugin/secrets.feature", "features/plugin/shared-scope-roots-components.feature", "features/plugin/subagent-child.feature", "features/plugin/uninstall.feature", "features/skill/fork.feature", "features/skill/hooks.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/skill/run-tool-limits.feature", "features/slash-command/fork-background.feature", "features/slash-command/fork.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/step_definitions/config.steps.ts", "features/step_definitions/hook/mcp-tool-hooks.steps.ts", "features/step_definitions/marketplace/publishing.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/mcp-server/agent-grants.steps.ts", "features/step_definitions/mcp-server/configuration.steps.ts", "features/step_definitions/mcp-server/lifecycle.steps.ts", "features/step_definitions/mcp-server/listing.steps.ts", "features/step_definitions/mcp-server/secrets.steps.ts", "features/step_definitions/mcp-server/tool-results.steps.ts", "features/step_definitions/mcp-server/verdict-fetch.steps.ts", "features/step_definitions/plugin/secrets.steps.ts", "features/step_definitions/plugin/subagent-hooks.steps.ts", "rule-packs/architecture.json", "schema/claude-plugin.schema.json", "scripts/build-package.mjs", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/marketplace-remove.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-prune.ts", "test/architecture/catalog-uat/fixtures/plugin-uninstall.ts", "test/architecture/manifest-read-agreement.test.ts", "test/architecture/mcp-config-notices.test.ts", "test/architecture/run-tokens.test.ts", "test/bridges/agents/agent-grant-seeds.ts", "test/bridges/agents/convert.test.ts", "test/bridges/agents/frontmatter.test.ts", "test/bridges/agents/grant-forms.test.ts", "test/bridges/agents/grant-rewrite.test.ts", "test/bridges/agents/index.test.ts", "test/bridges/agents/memory-grants.test.ts", "test/bridges/agents/stage.test.ts", "test/bridges/agents/target-check.test.ts", "test/bridges/agents/types.test.ts", "test/bridges/hooks/call-runs.test.ts", "test/bridges/hooks/child-lane.test.ts", "test/bridges/hooks/dispatch.test.ts", "test/bridges/hooks/event-adapters.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/hooks/gateway-servers.test.ts", "test/bridges/hooks/mcp-server-table.test.ts", "test/bridges/hooks/mcp-tool-view.test.ts", "test/bridges/hooks/open-calls.test.ts", "test/bridges/hooks/proxied-call.test.ts", "test/bridges/hooks/runtime.test.ts", "test/bridges/hooks/unchecked-calls.test.ts", "test/bridges/mcp/adapter-doc.test.ts", "test/bridges/mcp/adapter-entry.test.ts", "test/bridges/mcp/adapter-substitution.test.ts", "test/bridges/mcp/builtin-description.test.ts", "test/bridges/mcp/builtin-entry.test.ts", "test/bridges/mcp/entry-fields-notice.test.ts", "test/bridges/mcp/index.test.ts", "test/bridges/mcp/memory-route.test.ts", "test/bridges/mcp/option-blocked-notice.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/mcp/runtime-definition.test.ts", "test/bridges/mcp/secret-command.test.ts", "test/bridges/mcp/stage.test.ts", "test/bridges/mcp/substitute.test.ts", "test/domain/claude-mcp-variables.test.ts", "test/domain/claude-variable-fill.test.ts", "test/domain/components/hooks/builtin-mcp-tool-names.test.ts", "test/domain/components/hooks/proxied-tool-names.test.ts", "test/domain/fork-agent.test.ts", "test/domain/mcp-implementation.test.ts", "test/domain/option-stores.test.ts", "test/domain/secret-field.test.ts", "test/domain/source-identity.test.ts", "test/domain/user-config.test.ts", "test/e2e/packaged-extension.test.ts", "test/edge/handlers/plugin/configure.test.ts", "test/edge/handlers/plugin/install.test.ts", "test/edge/secret-results.test.ts", "test/index.test.ts", "test/integration/adapter-expansion-conformance.test.ts", "test/integration/adapter-tool-name-conformance.test.ts", "test/integration/agents-adapter-grant-conformance.test.ts", "test/integration/mcp-adapter-entry-conformance.test.ts", "test/integration/mcp-approval-conformance.test.ts", "test/integration/mcp-approval-probe.ts", "test/integration/mcp-runtime-register-conformance.test.ts", "test/integration/mcp-runtime-register-probe.ts", "test/integration/mcp-tool-call-conformance.test.ts", "test/integration/pi-mcp-adapter-peer.ts", "test/integration/probe-pi.ts", "test/orchestrators/content-options.test.ts", "test/orchestrators/marketplace/remove.test.ts", "test/orchestrators/marketplace/shared.test.ts", "test/orchestrators/mcp/agent-grants-step.test.ts", "test/orchestrators/mcp/builtin-registration-step.test.ts", "test/orchestrators/mcp/enabled-records.test.ts", "test/orchestrators/mcp/recorded-servers.test.ts", "test/orchestrators/mcp/runtime-servers.test.ts", "test/orchestrators/mcp/session-materialize.test.ts", "test/orchestrators/mcp/session-records.ts", "test/orchestrators/mcp/taken-names.test.ts", "test/orchestrators/option-sync.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.messaging.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/enable-disable.test.ts", "test/orchestrators/plugin/info.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/list-flow.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/plugin/prune.test.ts", "test/orchestrators/plugin/reinstall-flow.test.ts", "test/orchestrators/plugin/shared.test.ts", "test/orchestrators/plugin/uninstall.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/delisted-plugins.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/reconcile/read-pass.test.ts", "test/orchestrators/run-settings/mcp-limits.test.ts", "test/orchestrators/run-settings/tool-call-doubles.ts", "test/orchestrators/run-settings/tool-limits.test.ts", "test/orchestrators/scope-state-seeds.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/persistence/agents-index-io.test.ts", "test/persistence/agents-index-schema.test.ts", "test/persistence/config-write-back.test.ts", "test/persistence/locations.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/scope-roots.test.ts", "test/persistence/secrets-io.test.ts", "test/platform/mcp-approval.test.ts", "test/platform/mcp-runtime-register.test.ts", "test/platform/mcp-tool-call.test.ts", "test/platform/process-run.test.ts", "test/print-option.test.ts", "test/shared/github-base-url.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-mcp.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/option-remedies.test.ts", "test/shared/redact-secrets.test.ts", "test/shared/session-env.test.ts", "test/shared/settles-within.test.ts"]
covered_digest: "v5:sha256:076d5ab5fadb95e0d2ccf18f3022fe207504e8d15200ee2b02f8a228249bfba1"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 34
re_verification:
  previous_status: gaps_found
  previous_score: 10/11
  gaps_closed:
    - "SC4 (a): a PostToolUse or PostToolUseFailure hook with a pattern now runs after a call of the model to a server in memory, by the tool that the call reached"
    - "SC4 (b): the user reads a hook notice when another extension takes or locks the approval request, or when the request has an unknown form and a PreToolUse hook can be for such a server"
  gaps_remaining: []
  regressions: []
advisory:
  - finding: "The notice about an unreadable request is left out for a PreToolUse matcher that also matches a native tool, such as Write|.*delete.*"
    category: other
    reason: "canNameTool in bridges/hooks/unchecked-calls.ts takes such a pattern for one about native tools only. Only a request form that pi-mcp-adapter 7.0.1 does not send reaches this path. docs/hooks-compatibility.md now states it"
    evidence_status: "probe: uncheckedCallNotice gave no notice for that matcher and one for .*delete.*"
  - finding: "No open call keeps the reached tool when another extension changes the arguments of a call into those of another open call of a different tool"
    category: other
    reason: "keepReached in bridges/hooks/open-calls.ts then looks only at the call with equal arguments. Needs a third extension and two calls open at once. AR-05-13 and docs/hooks-compatibility.md now list the case"
    evidence_status: "probe: createOpenCalls kept no tool for either call"
  - finding: "A generated agent whose frontmatter the user edited keeps its old grant when its server moves to memory, and the load says nothing"
    category: other
    reason: "The extension leaves an edited agent file as it is (D-MB-03). A save that moves the server still names the agent. Not run here"
    evidence_status: "none provided"
human_verification:
  - test: "Review the 34 judgment-tier prohibitions below, the rows D-PO5-01 to D-PO5-07, and the accepted risks of 05-SECURITY.md (AR-05-13 and AR-05-21 among them)"
    expected: "Each is accepted or sent back"
    why_human: "Judgment-tier items get no authoritative verdict from a verifier. No override is needed for criterion 4"
  - test: "On Windows, with and without Git Bash, install a plugin whose server names a saved secret in env, start Pi, and call a tool of the server; repeat on macOS"
    expected: "The server connects and gets the secret character for character"
    why_human: "No Windows or macOS system ran the command of D-PO5-02. Does not block: unit tests cover the text of the command, and the limit is on record"
---

# Phase 5: Secrets in MCP Servers Verification Report

**Verified:** 2026-12-28T18:18:02Z at `a6875744e`. The evidence below from the previous run still applies except where this review updates it.

The adapter check uses the exact server and call origin. The entry-tool scenarios cover renamed tools, changed arguments, 10,001 values and proxy failures. The shared-store scenarios cover redaction and variable names. AR-05-13 and AR-05-21 in 05-SECURITY.md supersede earlier limits below. See 05-GAP-A through D.

The full `npm run check` passed at `37f59de8` before the handoff. Only Markdown changed since then.

**Phase Goal:** An MCP server that needs a secret connects with it under pi-mcp-adapter and under Pi's built-in MCP. No other process that Pi starts can read the secret from its environment.
**Previous verification:** 2026-12-28T15:25:40Z, at `110f2d6b`. The code was verified at `d418398f`; only documents and `.planning/` changed since.
**Status:** passed. Criterion 4 holds, and the maintainer accepted the phase on 2026-12-28 with its decisions and known risks. The run on Windows and macOS is still to do and does not block.
**Re-verification:** Yes, of the report at `f275a986` (gaps_found, 10/11). Commits `a572dc4b` and `cb3b4545` were read and tested.

## Goal Achievement

### The two gaps of the last report

| Gap | Closed? | Evidence |
| --- | --- | --- |
| (a) A hook with a pattern missed a failed call | Yes | `keepReached` and `reachedBy` in `bridges/hooks/open-calls.ts`, read in `toolResultCompositeHandler` before the call is dropped. `mcp-reached-tools.feature:312` (direct failed call) and `:352` (arguments changed by another extension). Unit cases in `open-calls.test.ts` and `dispatch.test.ts` |
| (b) A skipped check left only a debug line | Yes | `onUnchecked` in `platform/mcp-approval.ts`, `bridges/hooks/unchecked-calls.ts`, subscribed in `event-router.ts`. `mcp-reached-tools.feature:392` (another extension answers first) and `:434` (unknown form) |
| An agent that loses a tool at a load (found after the report) | Yes | `newLeftOutNotices`, `toldLeftOut`, `earlier` in `agentGrantsAfterLoad`. `agent-grants.feature:1255`, `:1447`, `:1491`, `:1557` |

With `extensions/` at `f55686d8` in a scratch copy and the new scenarios, 4 of 12 reached-tools scenarios and 2 of 34 agent-grants scenarios failed.

### Criterion 4: what AR-05-13 and AR-05-21 leave open

The criterion: "An agent or a hook that names one of its tools either works or is reported."

| Case | Judgement | Why |
| --- | --- | --- |
| Another extension answers the request first or locks it | Inside, and met | A notice names the server, once for each server in a load |
| The request has an unknown form, with a `PreToolUse` hook | Inside, and met for the supported release | A notice, once in a load. See Defect 1 |
| The request has an unknown form, with only `PostToolUse` or `PostToolUseFailure` hooks | Outside | Needs an adapter release that this extension does not know. The hooks still run by the name that Pi shows. The conformance test holds the installed release |
| At the check: a changed input stops the call, `continue: false` does not end the turn | Inside, and met | The hook acts, and the model or the user is told why |
| A call sent from inside a running `mcp_tool` hook call | Outside | A third extension must act inside this extension's own call. No call of the model is concerned |
| `PostToolUse` hooks on calls from another extension or from an app page | Outside | Pi reports no result of such a call, for any server. Claude Code has no such calls |
| Equal calls at once that ask for different tools | Outside | The adapter's request holds no id of Pi's call, so the tool cannot be told. The `PreToolUse` check still runs, and a full name or `*` still selects |
| Changed arguments, or over 10,000 values or 256 levels, with a second open call for the same tool | Outside | Needs three things at once. The code is stricter than needed here: two direct calls of one name reach one tool |
| A resource tool whose name in Pi ends in a hash | Outside | Claude Code has no tool for one resource, so no plugin hook names it |
| A script that compares `tool_name` | Outside | The hook runs. Pi shows `_` for `-` in a direct call for every server (`docs/hooks-compatibility.md`, "Pi gap") |
| Servers with an entry; built-in MCP name limits | Outside | Not servers in memory |

The words of the criterion have no exception. The rows "Outside" for `PostToolUse` and for equal calls are my judgement: in both, a hook can miss a call with no notice, and the information to do better does not exist.

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTSEC-01): under pi-mcp-adapter a server connects with the saved secret | VERIFIED | Regression check: artifacts present, not touched by the diff; full check on `dedd465d` (caller's run) |
| 2 | SC2 (OPTSEC-03): the same under Pi's built-in MCP | VERIFIED | Same |
| 3 | SC3 (OPTSEC-02): no other process or file has the secret | VERIFIED | Same. The new notices and `toldLeftOut` hold server and tool names, no value (read) |
| 4 | SC4 (OPTSEC-04): the six commands treat such a server as the others; an agent or a hook that names one of its tools works or is reported | VERIFIED | The two tables above; reached tools 12 of 12, agent grants 34 of 34 |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change | VERIFIED | The old-source run above. The tool of a server that is off has a unit test only |
| 6 | SC6 (OPTST-06, D-PO-06): another source gets no value and no secret | VERIFIED | Regression check: no file of the source key or of the saved values is in the diff |
| 7 | D-PO5-02: the entry holds a command and no secret | VERIFIED | Regression check |
| 8 | D-PO5-03: one registration for each key, only for a trusted and distinct project | VERIFIED | Regression check |
| 9 | D-PO5-04: hooks, limits, and agent grants follow the names of a server in memory | VERIFIED | As truth 4 |
| 10 | D-PO5-06: a saved secret is `[secret]` in results of MCP tools | VERIFIED | Regression check |
| 11 | Plan 05-13: documents, decision rows, NFR-5, changelog say what the code does | VERIFIED | The changed documents were read against the criteria, with the rewritten "Calls that a hook can miss": no contradiction found. It now states the cases of Defects 1 and 2 and the nested `mcp_tool` call |

**Score:** 11/11 truths verified (0 present, behavior-unverified)

### Defects (none blocks)

The two below are in the code and are stated in the document. A third, the missing nested-call case in the document, is closed.

| # | File | Defect | Severity |
| --- | --- | --- | --- |
| 1 | `bridges/hooks/unchecked-calls.ts` (`canNameTool`) | No notice about an unreadable request for a matcher such as `Write\|.*delete.*`, although it can name a tool of the server. Probe | WARNING |
| 2 | `bridges/hooks/open-calls.ts` (`keepReached`) | Arguments changed into those of another open call of a different tool: no call keeps the tool. AR-05-13 and the document now list it. Probe | INFO |

No other defect found in the read of `cb3b4545`. No `TBD`, `FIXME`, `XXX`, `TODO`, or `HACK` in the added source lines.

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `bridges/hooks/unchecked-calls.ts` | VERIFIED, WIRED | Used by `uncheckedCallReporterFor`, subscribed in `event-router.ts` |
| `bridges/hooks/open-calls.ts` (`keepReached`, `reachedBy`) | VERIFIED, WIRED | Written by `reachedToolCheckFor`, read by the result handler |
| Agent notices: `grant-rewrite.ts`, `agent-grants-step.ts`, `index.ts`, `option-withhold.ts` | VERIFIED, WIRED | The run at `session_start` keeps its notices, the run at the end of the load shows them |
| The artifacts of the 13 plans | Not checked again one by one | 53 of 55 and 38 of 38 key links at the first verification |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Reached tools | `cucumber-js --profile adapter features/hook/mcp-reached-tools.feature` | 12 of 12 | PASS |
| Agent grants | the same, `features/mcp-server/agent-grants.feature` | 34 of 34 | PASS |
| 13 changed unit test files | `node --test`, each file | all pass | PASS |
| New scenarios against the old source | scratch copy | 4 and 2 failed | PASS |

The complete check passed on `dedd465d` (caller's run, not repeated). No file under `extensions/`, `test/`, `features/`, or `scripts/` changed from `dedd465d` to `110f2d6b`. The 8 architecture test files that read documents pass at `110f2d6b`.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| OPTST-06 | SATISFIED | Truth 6 |
| OPTSEC-01 | SATISFIED | Truth 1 |
| OPTSEC-02 | SATISFIED | Truth 3 |
| OPTSEC-03 | SATISFIED | Truth 2 |
| OPTSEC-04 | SATISFIED | Truth 4 |
| OPTST-04 | SATISFIED within the limits of D-PO5-06 | Truth 10 |

`REQUIREMENTS.md` shows OPTST-06 and OPTSEC-01 to OPTSEC-04 as `Complete`.

### Prohibitions

All are judgment tier. The table is carried from the first verification (at `f60a5c0c`); the later re-verifications did not judge it again, except the row of 05-06 on look-alike names. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**. "Register" means the row of `05-SECURITY.md`, which I did not audit again unless the basis says so.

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
| 05-06 | No hook runs for another server because names look alike | Changed | See the table of replaced must-haves. The check before a server gets a call now judges the server that the call reaches (`mcp-reached-tools.feature:9`) |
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
| 05-13 | No document promises what nothing shows | Holds by sample | The hooks text marks what was read in the source and not run |
| 05-13 | No text names a form or later work as a way to save | Holds | search of the changed documents |
| 05-13 | Nothing unmeasured stands as Claude Code's behavior | Holds by sample | not every sentence was checked |

### Human Verification Required

#### 1. Review of judgment items

**Test:** Read the prohibitions above, the rows D-PO5-01 to D-PO5-07, and the accepted risks.
**Expected:** Each is accepted or sent back. Criterion 4 needs no override.
**Why human:** A verifier gives no authoritative verdict on judgment-tier items.

#### 2. Windows and macOS run

**Test:** Install a plugin whose server names a saved secret in `env` on Windows (with and without Git Bash) and on macOS, then call its tool.
**Expected:** The server connects with the secret character for character.
**Why human:** No such system was available. **Does not block.**

**Result:** On 2026-12-28 the maintainer accepted the phase with its decisions and known risks, so the status is `passed`. The run on Windows and macOS is still to do and does not block.

### Gaps Summary

No gap. Both gaps of the last report are closed in code and by scenarios that fail on the old source. Two small defects are listed above; neither breaks criterion 4 with the supported adapter release.

---

_Verified: 2026-12-28T15:25:40Z_
_Verifier: Claude (gsd-verifier)_
