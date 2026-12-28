---
phase: 05-secrets-in-mcp-servers
verified: 2026-12-28T12:05:00Z
status: gaps_found
score: 10/11 must-haves verified
covered_files: [".agents/skills/cucumber/rules/features.md", ".agents/skills/cucumber/rules/steps.md", ".agents/skills/cucumber/rules/world-and-stand-ins.md", ".fallowrc.json", ".planning/phases/05-secrets-in-mcp-servers/05-01-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-01-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-02-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-02-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-03-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-03-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-04-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-04-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-05-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-05-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-06-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-06-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-07-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-07-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-08-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-08-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-09-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-09-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-10-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-10-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-11-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-11-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-12-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-12-SUMMARY.md", ".planning/phases/05-secrets-in-mcp-servers/05-13-PLAN.md", ".planning/phases/05-secrets-in-mcp-servers/05-13-SUMMARY.md", "AGENTS.md", "CHANGELOG.md", "docs/agents-compatibility.md", "docs/dependency-resolution.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/json-output.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/research/claude-plugin-options-form.md", "docs/research/claude-plugin-options.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/agents/convert.ts", "extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts", "extensions/pi-claude-marketplace/bridges/agents/index.ts", "extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts", "extensions/pi-claude-marketplace/bridges/agents/stage.ts", "extensions/pi-claude-marketplace/bridges/agents/types.ts", "extensions/pi-claude-marketplace/bridges/hooks/call-runs.ts", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/gateway-servers.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts", "extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts", "extensions/pi-claude-marketplace/bridges/hooks/proxied-call.ts", "extensions/pi-claude-marketplace/bridges/hooks/runtime.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts", "extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-description.ts", "extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts", "extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/index.ts", "extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts", "extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts", "extensions/pi-claude-marketplace/bridges/mcp/stage.ts", "extensions/pi-claude-marketplace/bridges/mcp/substitute.ts", "extensions/pi-claude-marketplace/bridges/mcp/types.ts", "extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts", "extensions/pi-claude-marketplace/domain/claude-variable-fill.ts", "extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts", "extensions/pi-claude-marketplace/domain/components/hooks/proxied-tool-names.ts", "extensions/pi-claude-marketplace/domain/mcp-implementation.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/secret-field.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/secret-results.ts", "extensions/pi-claude-marketplace/index.ts", "extensions/pi-claude-marketplace/orchestrators/content-options.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts", "extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/session-materialize.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts", "extensions/pi-claude-marketplace/orchestrators/option-sync.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts", "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/persistence/agents-index-io.ts", "extensions/pi-claude-marketplace/persistence/agents-index-schema.ts", "extensions/pi-claude-marketplace/persistence/config-write-back.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/platform/mcp-approval.ts", "extensions/pi-claude-marketplace/platform/mcp-runtime-register.ts", "extensions/pi-claude-marketplace/platform/mcp-tool-call.ts", "extensions/pi-claude-marketplace/platform/process-run.ts", "extensions/pi-claude-marketplace/print-option.ts", "extensions/pi-claude-marketplace/shared/github-base-url.ts", "extensions/pi-claude-marketplace/shared/notification-dispatch.ts", "extensions/pi-claude-marketplace/shared/notification-json.ts", "extensions/pi-claude-marketplace/shared/notification-mcp.ts", "extensions/pi-claude-marketplace/shared/notification-resolve.ts", "extensions/pi-claude-marketplace/shared/notification-types.ts", "extensions/pi-claude-marketplace/shared/notification-wire.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/redact-secrets.ts", "extensions/pi-claude-marketplace/shared/session-env.ts", "extensions/pi-claude-marketplace/shared/settles-within.ts", "features/agent/options.feature", "features/hook/mcp-reached-tools.feature", "features/hook/mcp-tool-hooks.feature", "features/hook/mcp-tool-names.feature", "features/hook/mcp-tool-sessions.feature", "features/hook/options.feature", "features/hook/process.feature", "features/lib/mcp-event-caller.ts", "features/lib/mcp-implementation.ts", "features/lib/mcp-server-files.ts", "features/lib/mcp-server-http.ts", "features/lib/mcp-stub-server.ts", "features/lib/published-marketplace.ts", "features/lib/real-subagent-child.ts", "features/lib/run-tokens.ts", "features/lib/upstream/index.ts", "features/lib/upstream/mcp.ts", "features/marketplace/remove.feature", "features/mcp-server/agent-grants.feature", "features/mcp-server/builtin-options.feature", "features/mcp-server/implementation-switch.feature", "features/mcp-server/saved-options.feature", "features/mcp-server/secrets.feature", "features/mcp-server/tool-results.feature", "features/plugin/configuration.feature", "features/plugin/configure.feature", "features/plugin/install-options.feature", "features/plugin/options.feature", "features/plugin/prune.feature", "features/plugin/secrets.feature", "features/plugin/subagent-child.feature", "features/plugin/uninstall.feature", "features/skill/fork.feature", "features/skill/hooks.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/skill/run-tool-limits.feature", "features/slash-command/fork-background.feature", "features/slash-command/fork.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/step_definitions/config.steps.ts", "features/step_definitions/hook/mcp-tool-hooks.steps.ts", "features/step_definitions/marketplace/publishing.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/mcp-server/agent-grants.steps.ts", "features/step_definitions/mcp-server/configuration.steps.ts", "features/step_definitions/mcp-server/lifecycle.steps.ts", "features/step_definitions/mcp-server/listing.steps.ts", "features/step_definitions/mcp-server/secrets.steps.ts", "features/step_definitions/mcp-server/tool-results.steps.ts", "features/step_definitions/mcp-server/verdict-fetch.steps.ts", "features/step_definitions/plugin/secrets.steps.ts", "features/step_definitions/plugin/subagent-hooks.steps.ts", "rule-packs/architecture.json", "schema/claude-plugin.schema.json", "scripts/build-package.mjs", "test/architecture/catalog-uat/catalog-contract.test.ts", "test/architecture/catalog-uat/catalog-parser.test.ts", "test/architecture/catalog-uat/catalog-wire.test.ts", "test/architecture/catalog-uat/fixtures/marketplace-remove.ts", "test/architecture/catalog-uat/fixtures/plugin-configure.ts", "test/architecture/catalog-uat/fixtures/plugin-prune.ts", "test/architecture/catalog-uat/fixtures/plugin-uninstall.ts", "test/architecture/manifest-read-agreement.test.ts", "test/architecture/mcp-config-notices.test.ts", "test/architecture/run-tokens.test.ts", "test/bridges/agents/agent-grant-seeds.ts", "test/bridges/agents/convert.test.ts", "test/bridges/agents/frontmatter.test.ts", "test/bridges/agents/grant-forms.test.ts", "test/bridges/agents/grant-rewrite.test.ts", "test/bridges/agents/index.test.ts", "test/bridges/agents/memory-grants.test.ts", "test/bridges/agents/stage.test.ts", "test/bridges/agents/target-check.test.ts", "test/bridges/agents/types.test.ts", "test/bridges/hooks/call-runs.test.ts", "test/bridges/hooks/dispatch.test.ts", "test/bridges/hooks/event-adapters.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/hooks/gateway-servers.test.ts", "test/bridges/hooks/mcp-server-table.test.ts", "test/bridges/hooks/mcp-tool-view.test.ts", "test/bridges/hooks/open-calls.test.ts", "test/bridges/hooks/proxied-call.test.ts", "test/bridges/hooks/runtime.test.ts", "test/bridges/mcp/adapter-doc.test.ts", "test/bridges/mcp/adapter-entry.test.ts", "test/bridges/mcp/adapter-substitution.test.ts", "test/bridges/mcp/builtin-description.test.ts", "test/bridges/mcp/builtin-entry.test.ts", "test/bridges/mcp/entry-fields-notice.test.ts", "test/bridges/mcp/index.test.ts", "test/bridges/mcp/memory-route.test.ts", "test/bridges/mcp/option-blocked-notice.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/mcp/runtime-definition.test.ts", "test/bridges/mcp/secret-command.test.ts", "test/bridges/mcp/stage.test.ts", "test/bridges/mcp/substitute.test.ts", "test/domain/claude-mcp-variables.test.ts", "test/domain/claude-variable-fill.test.ts", "test/domain/components/hooks/builtin-mcp-tool-names.test.ts", "test/domain/components/hooks/proxied-tool-names.test.ts", "test/domain/fork-agent.test.ts", "test/domain/mcp-implementation.test.ts", "test/domain/option-stores.test.ts", "test/domain/secret-field.test.ts", "test/domain/source-identity.test.ts", "test/domain/user-config.test.ts", "test/e2e/packaged-extension.test.ts", "test/edge/handlers/plugin/configure.test.ts", "test/edge/handlers/plugin/install.test.ts", "test/edge/secret-results.test.ts", "test/index.test.ts", "test/integration/adapter-expansion-conformance.test.ts", "test/integration/adapter-tool-name-conformance.test.ts", "test/integration/agents-adapter-grant-conformance.test.ts", "test/integration/mcp-adapter-entry-conformance.test.ts", "test/integration/mcp-approval-conformance.test.ts", "test/integration/mcp-approval-probe.ts", "test/integration/mcp-runtime-register-conformance.test.ts", "test/integration/mcp-runtime-register-probe.ts", "test/integration/mcp-tool-call-conformance.test.ts", "test/integration/pi-mcp-adapter-peer.ts", "test/integration/probe-pi.ts", "test/orchestrators/content-options.test.ts", "test/orchestrators/marketplace/remove.test.ts", "test/orchestrators/marketplace/shared.test.ts", "test/orchestrators/mcp/agent-grants-step.test.ts", "test/orchestrators/mcp/builtin-registration-step.test.ts", "test/orchestrators/mcp/enabled-records.test.ts", "test/orchestrators/mcp/runtime-servers.test.ts", "test/orchestrators/mcp/session-materialize.test.ts", "test/orchestrators/mcp/session-records.ts", "test/orchestrators/mcp/taken-names.test.ts", "test/orchestrators/option-sync.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/configure.messaging.test.ts", "test/orchestrators/plugin/configure.test.ts", "test/orchestrators/plugin/enable-disable.test.ts", "test/orchestrators/plugin/info.test.ts", "test/orchestrators/plugin/install-flow-ledger.test.ts", "test/orchestrators/plugin/install-flow-results.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/install.messaging.test.ts", "test/orchestrators/plugin/list-flow.test.ts", "test/orchestrators/plugin/option-list.test.ts", "test/orchestrators/plugin/option-save.test.ts", "test/orchestrators/plugin/prune.test.ts", "test/orchestrators/plugin/reinstall-flow.test.ts", "test/orchestrators/plugin/shared.test.ts", "test/orchestrators/plugin/uninstall.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/delisted-plugins.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/reconcile/read-pass.test.ts", "test/orchestrators/run-settings/mcp-limits.test.ts", "test/orchestrators/run-settings/tool-call-doubles.ts", "test/orchestrators/run-settings/tool-limits.test.ts", "test/orchestrators/scope-state-seeds.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/persistence/agents-index-io.test.ts", "test/persistence/agents-index-schema.test.ts", "test/persistence/config-write-back.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/secrets-io.test.ts", "test/platform/mcp-approval.test.ts", "test/platform/mcp-runtime-register.test.ts", "test/platform/mcp-tool-call.test.ts", "test/platform/process-run.test.ts", "test/print-option.test.ts", "test/shared/github-base-url.test.ts", "test/shared/notification-dispatch.test.ts", "test/shared/notification-json.test.ts", "test/shared/notification-mcp.test.ts", "test/shared/notification-resolve.test.ts", "test/shared/notification-types.test.ts", "test/shared/notification-wire.test.ts", "test/shared/option-remedies.test.ts", "test/shared/redact-secrets.test.ts", "test/shared/session-env.test.ts", "test/shared/settles-within.test.ts"]
covered_digest: "v4:sha256:30949b18fe91c5475bf2cf5c6198f65dded464796d8119b82e43026f3b9fd7f9"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 34
re_verification:
  previous_status: human_needed
  previous_score: 10/11
  gaps_closed:
    - "AR-05-13 cases 1 to 6, for PreToolUse hooks on a server in memory"
    - "An agent that failed to start until a second /reload after a change by hand"
  gaps_remaining:
    - "Success criterion 4: some hooks still neither run nor are reported (two cases below)"
  regressions: []
gaps:
  - truth: "SC4 (OPTSEC-04): an agent or a hook that names a tool of a server in memory either works or is reported"
    status: partial
    reason: "Two cases are left in which a hook neither runs nor is reported, and the code can close both. (a) A PostToolUseFailure hook with a pattern does not run on a failed call, although pi-mcp-adapter gave the tool's own name in the approval request before the call. (b) When another extension claims or locks that request, or the request has an unknown shape, the only trace is one debug line"
    artifacts:
      - path: "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts"
        issue: "reachedToolCheckFor does not keep the reached tool for the open call, so toolResultCompositeHandler judges a failed result (directToolIdentity, or the proxy's spelling) by the folded name only"
      - path: "extensions/pi-claude-marketplace/platform/mcp-approval.ts"
        issue: "`if (!claimed)` and the unknown-shape branch call hookDebugLog only; no notice, although a hook that had to judge the call did not"
    missing:
      - "Keep the tool that the approval request names for its open call, and judge the PostToolUse and PostToolUseFailure hooks of that call by it, with a cucumber scenario that fails without the change"
      - "A notice to the user when the check of a call that a hook had to judge could not run, and when a request has an unknown shape, with a scenario"
      - "Then correct 'Calls that a hook can miss' in docs/hooks-compatibility.md and AR-05-13/AR-05-21"
advisory:
  - finding: "A generated agent whose frontmatter the user edited keeps its old grant when its server moves to memory, and no load or command of this extension says so at that time (docs/output-catalog.md)"
    category: other
    reason: "The extension leaves an edited agent file as it is (D-MB-03). Not run here, and info was not checked for this case. Decide together with the gap whether info or a notice must name it"
    evidence_status: "none provided"
human_verification:
  - test: "Only if the maintainer prefers not to fix the gap: accept, under his name, that (a) a PostToolUseFailure hook with a pattern can miss a failed call, and (b) no notice shows when another extension takes the approval request"
    expected: "Either the fix (covered by 'Fix what we can first', no new decision), or an override in this file for success criterion 4"
    why_human: "Criterion 4 has no exception in its words, and no decision of the maintainer makes one"
  - test: "On Windows, with and without Git Bash, install a plugin whose server names a saved secret in env, start Pi, and call a tool of the server; repeat on macOS"
    expected: "The server connects and gets the secret character for character"
    why_human: "No Windows or macOS system ran the command of D-PO5-02. Does not block: unit tests cover the text of the command, and the limit is on record"
---

# Phase 5: Secrets in MCP Servers Verification Report

**Phase Goal:** An MCP server that needs a secret connects with it under pi-mcp-adapter and under Pi's built-in MCP. No other process that Pi starts can read the secret from its environment.
**Verified:** 2026-12-28T12:05:00Z, at `f275a986`
**Status:** gaps_found. The six old cases and the old agent case are closed. Criterion 4 still has two narrow cases that the code can close. 34 judgment-tier prohibitions stay flagged (unverified-prohibition, human review recommended)
**Re-verification:** Yes, of the report at `061e9cdd` (human_needed, 10/11)

## Goal Achievement

### The six old cases and the agent

"Server in memory" is a server without an entry in `mcp-adapter.json`. One mechanism closes the six cases: pi-mcp-adapter 7.0.1 names the server and the tool in an approval request before each call (`ensureToolCallApproved` calls `requestBrokerApproval` first; read in the installed source), and `reachedToolCheckFor` runs the `PreToolUse` hooks that did not run yet.

| Old case | Closed for `PreToolUse`? | Test |
| --- | --- | --- |
| 1. A tool whose own name starts with the full name of another server | Yes | `mcp-reached-tools.feature:9`; `dispatch.test.ts`, "a hook stops a call of a tool whose own name starts with ..." |
| 2. `-` in a name with more than six `_`, or a part cut from a long name | Yes. The request gives the whole name, so nothing is cut at the check | `mcp-reached-tools.feature:113`, `:155`; unit "... more than six separators" |
| 3. Other characters in the tool's own name | Yes | `mcp-reached-tools.feature:155`; unit "... other characters and a hash in Pi"; `adapter-tool-name-conformance.test.ts` |
| 4. Another extension sends the call over the adapter's event | Yes, except from inside a running `mcp_tool` hook call (AR-05-21) | `mcp-reached-tools.feature:197`, `:228`; unit "a hook runs for another extension's call ..." |
| 5. Pi still lists a tool of a server that is off | Yes, by unit test only | `dispatch.test.ts`, "a hook stops a call by the name that Pi still lists for a tool of a server that is off". No scenario: the harness cannot build the state |
| 6. `(?!get_).*` and a tool `get-issue` | Yes | `mcp-reached-tools.feature:269`; unit "... a pattern leaves out only as Pi shows it" |
| Agent after a change by hand | Yes: one `/reload`, or a notice | `agent-grants.feature:1174`, `:1218`, `:1255`; `agent-grants-step.test.ts` |

With the subscription of the check switched off in a scratch copy, 7 of the 8 scenarios of `mcp-reached-tools.feature` failed (the eighth is the server with an entry, which the name rules cover). With `agentGrantsAfterLoad` switched off, the three agent scenarios failed.

### What is left, judged against criterion 4

| What is left | Breaks criterion 4 for a server in memory? | Why |
| --- | --- | --- |
| A `PostToolUseFailure` hook with a pattern misses a failed call | **Yes** (narrow) | Nothing runs and nothing reports it. The extension had the tool's own name from the approval request. Shown by a probe, see below. Such a hook cannot block a call |
| Another extension claims or locks the approval request first; or the request has an unknown shape | **Yes, as to "reported"** | The hook cannot run or deny at the check, which is a limit of the adapter (one claimant). But the extension knows it and writes a debug line only. Ordinary calls are still judged before the call. A notice would meet the criterion |
| A call that another extension sends from inside a running `mcp_tool` hook call | No (judged outside) | Needs a third extension that acts inside this extension's own call |
| `PostToolUse` hooks on calls from another extension or from an MCP app page | No | Pi reports no result of such a call. No plugin server gets them. Claude Code has no such calls |
| Servers with an entry: calls from another extension or a page, calls inside the proxy, a name over 64 characters with `/` | No | Not servers in memory. These servers behave as every plugin server did before this phase |
| Pi's built-in MCP name limits; HOOKDASHKEY-01 (the user's own server) | No | Older than the milestone, not about a server that this phase put in memory |
| At the check: a changed input stops the call, `continue: false` does not end the turn | No | The model or the user is told |
| An agent loses a grant for a single tool after a change by hand | No | `info` names it |
| The server can need a second `/reload` after the load removed its entry | No | The notice `MCP server name taken.` says so |

**Probe for the first row** (a scratch copy of `dispatch.test.ts` with added cases, the repository unchanged). A direct call of a tool of a server in memory, the check run with its own name, then a failed result:

| Hook matcher | Tool | `PostToolUse` on success | `PostToolUseFailure` on failure |
| --- | --- | --- | --- |
| `mcp__.*__(?!get_).*` | `get-issue` | runs | **does not run** |
| `mcp__.*__drop-a_b-c.*` | `drop-a_b-c_d-e_f-g_h` | runs | **does not run** |
| `mcp__.*__(?!get_).*`, call through `mcp` spelled `get_issue` | `get-issue` | runs | **does not run** |
| `mcp__.*__drop-.*`, and the full literal with `-` | | runs | runs |

The third row also shows that the sentence in `docs/hooks-compatibility.md` ("can miss a direct call") says too little: a call through `mcp` can miss too.

### Is a decision of the maintainer still needed?

- **To close the gap: no.** Both parts are work that his answer "Fix what we can first" already asks for.
- **Only if he would rather not fix them:** he must accept, in his name, exactly these two: (a) a `PostToolUseFailure` hook with a pattern can miss a failed call to a server in memory, and (b) no notice shows when another extension takes the approval request. No acceptance is needed for the rest of AR-05-13.
- **After a fix:** no decision is needed for criterion 4. That another extension can take the request stays, and a notice reports it.
- The rows D-PO5-01 to D-PO5-07 and the accepted risks still wait for his review. That is separate from this verdict.

```yaml
# Only for the maintainer to fill in, if he chooses not to fix:
overrides:
  - must_have: "list, info, disable, enable, update, and uninstall treat the server as they treat the plugin's other servers. An agent or a hook that names one of its tools either works or is reported"
    reason: "A PostToolUseFailure pattern can miss a failed call, and no notice shows when another extension takes the adapter's approval request"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTSEC-01): under pi-mcp-adapter a server connects with the saved secret | VERIFIED | Regression check: `secrets.feature` and its artifacts are present; full check on `6e51d040` (caller's run) |
| 2 | SC2 (OPTSEC-03): the same under Pi's built-in MCP | VERIFIED | Same |
| 3 | SC3 (OPTSEC-02): no other process or file has the secret | VERIFIED | Same. The only new paths since then are the approval request and the agent notice, which show names only |
| 4 | SC4 (OPTSEC-04): the six commands treat such a server as the others; an agent or a hook that names one of its tools works or is reported | FAILED (partial, BLOCKER for the sign-off) | Commands and agents hold. `PreToolUse` holds for every case above. The two cases under "What is left" do not |
| 5 | SC5: each behavior has a cucumber scenario that fails without the change | VERIFIED | The two switch-off runs above. Old case 5 has a unit test only; its mechanism is the one that the scenarios hold |
| 6 | SC6 (OPTST-06, D-PO-06): another source gets no value and no secret | VERIFIED | Regression check: no file of the source key or of the saved values changed since `061e9cdd`; full check on `6e51d040` |
| 7 | D-PO5-02: the entry holds a command and no secret | VERIFIED | Regression check |
| 8 | D-PO5-03: one registration for each key, only for a trusted and distinct project | VERIFIED | Regression check |
| 9 | D-PO5-04: hooks, limits, and agent grants follow the names of a server in memory | VERIFIED | As amended; `agent-grants.feature` 32 of 32. The hook exceptions count under truth 4 |
| 10 | D-PO5-06: a saved secret is `[secret]` in results of MCP tools | VERIFIED | Regression check |
| 11 | Plan 05-13: documents, decision rows, NFR-5, changelog say what the code does | VERIFIED | "Calls that a hook can miss" now names the cases. One sentence says too little (see Anti-Patterns) |

**Score:** 10/11 truths verified (0 present, behavior-unverified)

### Advisory (New Scope, Unevidenced)

| # | Finding | Category | Why Advisory |
| --- | --- | --- | --- |
| 1 | An agent with a frontmatter that the user edited keeps its old grant when its server moves to memory, with no line from this extension | other | Documented behavior (D-MB-03); not run here |

### Required Artifacts

| Artifact | Status | Details |
| --- | --- | --- |
| `platform/mcp-approval.ts`, `bridges/hooks/open-calls.ts`, `reachedToolCheckFor` | VERIFIED, WIRED | `event-router.ts` subscribes when `memoryServers` is given, and `index.ts` gives it. Data flows: the stub server got no call in the scenarios |
| `orchestrators/mcp/agent-grants-step.ts` (`agentGrantsAfterLoad`), notice `agent-not-updated` | VERIFIED, WIRED | Called in `index.ts` after `runtimeServers.afterLoad` |
| The artifacts of the 13 plans | Not checked again one by one | 53 of 55 and 38 of 38 key links at the first verification |

The hooks of a foreground child in Pi's own process register without `memoryServers` (`child-lane.ts`). This is no gap on the evidence that such a child loads no pi-mcp-adapter of the main session; no run here tried a child that lists the adapter in its own `extensions`.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Reached tools | `cucumber-js --profile adapter features/hook/mcp-reached-tools.feature` | 8 of 8 | PASS |
| Agent grants | the same, `features/mcp-server/agent-grants.feature` | 32 of 32 | PASS |
| Approval reader, open calls, dispatch | `mcp-approval`, `open-calls`, `dispatch` tests | 35, 22, 508 pass | PASS |
| Agent step, grant rewrite, tool call | 3 test files | 43, 85, 42 pass | PASS |
| Installed adapter | `mcp-approval-conformance`, `adapter-tool-name-conformance` | 1, 55 pass | PASS |
| Check switched off | `mcp-reached-tools.feature` in a scratch copy | 7 failed, 1 passed | PASS |
| Agent step at load end switched off | `agent-grants.feature:1174`, `:1218`, `:1255` | 3 failed | PASS |
| Failed calls and patterns | probe cases | 3 misses, see above | FAIL |

The complete `npm run check` passed on `6e51d040` (caller's run, not repeated). `git diff 6e51d040..HEAD` changes only `.planning/`.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| OPTST-06 | SATISFIED | Truth 6 |
| OPTSEC-01 | SATISFIED | Truth 1 |
| OPTSEC-02 | SATISFIED | Truth 3 |
| OPTSEC-03 | SATISFIED | Truth 2 |
| OPTSEC-04 | BLOCKED in part | Truth 4 |
| OPTST-04 | SATISFIED within the limits of D-PO5-06 | Truth 10 |

`REQUIREMENTS.md` still shows OPTST-06 and OPTSEC-01 to OPTSEC-04 as `Pending`.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in the files changed since `061e9cdd` (outside `.planning` and `CHANGELOG.md`).

| File | Pattern | Severity | Impact |
| --- | --- | --- | --- |
| `bridges/hooks/dispatch.ts` | a failed result is judged without the name that the approval request gave | BLOCKER (truth 4) | A failure hook can stay silent |
| `platform/mcp-approval.ts` | a skipped check goes to the debug log only | BLOCKER (truth 4) | The user does not learn that a guard did not run at the check |
| `docs/hooks-compatibility.md` | "can miss a direct call" leaves out calls through `mcp` | WARNING | Falls away with the fix |

### Prohibitions

All are judgment tier. The table is carried from the first verification (at `f60a5c0c`); this re-verification did not judge it again, except the row of 05-06 on look-alike names. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**. "Register" means the row of `05-SECURITY.md`, which I did not audit again unless the basis says so.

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
| 05-13 | No document promises what nothing shows | Holds by sample | See the WARNING on the hooks text |
| 05-13 | No text names a form or later work as a way to save | Holds | search of the changed documents |
| 05-13 | Nothing unmeasured stands as Claude Code's behavior | Holds by sample | not every sentence was checked |

### Human Verification Required

#### 1. Only if the gap is not to be fixed: accept the two exceptions

**Test:** Read "What is left" above.
**Expected:** The fix, or an override with the maintainer's name.
**Why human:** Only the maintainer can give an exception to the criterion.

#### 2. Windows and macOS run

**Test:** Install a plugin whose server names a saved secret in `env` on Windows (with and without Git Bash) and on macOS, then call its tool.
**Expected:** The server connects with the secret character for character.
**Why human:** No such system was available. **Does not block.**

### Gaps Summary

The work since the last report does what it says for `PreToolUse`: a hook that guards a tool of a server in memory now judges the tool that the call reaches, and an agent follows its server in the same `/reload`. Scenarios in real Pi fail without both changes.

Criterion 4 is not yet met word for word. Both remaining cases come from what the extension does with the approval request: it does not use the request's tool name for the hooks after the call, and it does not tell the user when it cannot use the request at all.

---

_Verified: 2026-12-28T12:05:00Z_
_Verifier: Claude (gsd-verifier)_
