---
phase: 20-plugin-commands
verified: 2027-01-01T07:51:40Z
status: gaps_found
score: 4/8 must-haves verified
covered_files:
  - .planning/phases/20-plugin-commands/20-01-PLAN.md
  - .planning/phases/20-plugin-commands/20-01-SUMMARY.md
  - .planning/phases/20-plugin-commands/20-02-PLAN.md
  - .planning/phases/20-plugin-commands/20-02-SUMMARY.md
  - .planning/phases/20-plugin-commands/20-03-PLAN.md
  - .planning/phases/20-plugin-commands/20-03-SUMMARY.md
  - .planning/phases/20-plugin-commands/20-04-PLAN.md
  - .planning/phases/20-plugin-commands/20-04-SUMMARY.md
  - README.commands.es.md
  - README.commands.md
  - README.es.md
  - README.md
  - docs/parity/README.md
  - docs/parity/commands.md
  - docs/parity/settings-and-variables.md
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/edge/browser/command-help.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts
  - extensions/pi-claude-marketplace/edge/json-command.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
  - extensions/pi-claude-marketplace/edge/state-generation-gate.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/qualified-skills.ts
  - extensions/pi-claude-marketplace/orchestrators/content-options.ts
  - extensions/pi-claude-marketplace/orchestrators/discover.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/list.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-path.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-catalog.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-json.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/persistence/project-disables.ts
  - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-run.ts
  - features/plugin/autoapply.feature
  - features/plugin/browse.feature
  - features/plugin/disable.feature
  - features/plugin/enable.feature
  - features/plugin/errors.feature
  - features/plugin/help.feature
  - features/plugin/install-options.feature
  - features/plugin/install-source.feature
  - features/plugin/install.feature
  - features/plugin/json.feature
  - features/plugin/list-filters.feature
  - features/plugin/state-generation-refusal.feature
  - features/plugin/tui/help.feature
  - features/plugin/usage-errors.feature
  - features/step_definitions/plugin/json.steps.ts
  - features/support/world.ts
  - parity/commands.json
  - parity/settings-and-variables.json
  - test/architecture/flag-catalog-drift.test.ts
  - test/architecture/no-credential-leak.test.ts
  - test/architecture/presentation-sink.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/edge/browser/command-help.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/flag-catalog.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/configure.test.ts
  - test/edge/handlers/plugin/enable-disable.test.ts
  - test/edge/handlers/plugin/install.test.ts
  - test/edge/handlers/plugin/list.test.ts
  - test/edge/handlers/plugin/option-pairs.test.ts
  - test/edge/json-command.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/edge/scope-roots-gate.test.ts
  - test/edge/state-generation-gate.test.ts
  - test/orchestrators/discover.test.ts
  - test/orchestrators/marketplace/list.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/install-catalog.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/list-json.test.ts
  - test/orchestrators/plugin/removal-preview.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/load.test.ts
  - test/orchestrators/reconcile/plan.test.ts
  - test/persistence/config-merge.test.ts
  - test/persistence/project-disables.test.ts
  - test/platform/hosted-manifest-fetch.test.ts
  - test/shared/notification-dispatch.test.ts
  - test/shared/notification-grammar.test.ts
covered_digest: "v5:sha256:ba0b3e0faf5209b1d651b92a17668b63c64da8a550ba0045cdea2d202a15e639"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: { honored: 0, total: 0, not_honored: [] }
gaps:
  - truth: "Each explicit --json request returns one JSON result, including refusals."
    status: failed
    reason: "The router drops a trailing --json when it suppresses prohibited --config values. A rejected list can return the ordinary usage payload."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/router.ts
        issue: "upToConfigFlag discards the JSON request before runJsonCommand inspects the route."
      - path: extensions/pi-claude-marketplace/edge/register.ts
        issue: "The wrapper receives only the sanitized route."
    missing:
      - "Retain the explicit output request independently of the suppressed values. Cover list --config key=secret --json with one failed result and no secret."
  - truth: "Install validates source arguments before adding a marketplace."
    status: failed
    reason: "Removing --json can turn the next positional into the missing --marketplace argument and reach marketplace add."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/json-command.ts
        issue: "Flag removal preserves a missing --config argument only."
      - path: extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
        issue: "extractMarketplace sees the shifted source and accepts it."
    missing:
      - "Reject install demo --marketplace --json acme/tools before any marketplace access. Check that both scopes stay unchanged and that one JSON failure is returned."
  - truth: "The stats view works alongside manage and errors."
    status: failed
    reason: "stats has no command route. D-CPL20-03 proposes deferring it and is pending review."
    artifacts:
      - path: extensions/pi-claude-marketplace/edge/router.ts
        issue: "No stats route is registered."
      - path: parity/commands.json
        issue: "cli.plugin.stats is open under PCMD-03."
    missing:
      - "Resolve the IL-4 question with the maintainer. Record an accepted scope change or deliver an approved stats view with a scenario."
---

# Phase 20 Plugin Commands verification

The roadmap goal is for users familiar with `claude plugin` to use the same forms and flags in Pi. This initial verification covers `features/gaps13` at `11129285de9ce0b39f8c8b90bb97d544096e083f`. No earlier report, overrides, prohibitions or deferred human-check blocks were present.

## Goal achievement

**Gaps found.** Two command parsing paths violate the planned refusal behavior. The stats command remains open. D-CPL20-01 through D-CPL20-07 still require review. No proposed decision counts as approval.

### Observable truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | A bare name selects a unique match or lists the alternatives. A marketplace or Git address works in one command. | VERIFIED | `install-source.feature` checks a persisted install, two qualified choices with no install, project selection and a single-entry Git catalog. Direct Git requires a catalog. |
| 2 | Every supported explicit JSON request yields one result, including refusals. | FAILED · BLOCKER | All 11 supported verbs have normal result paths. The router loses a trailing JSON request after prohibited configuration arguments. The same token handling can change the action requested. |
| 3 | Bulk disable, enabled, disabled, data size, errors, manage and stats all work. | FAILED · BLOCKER | The first six are exercised below. The router and ledger lack an implemented stats view. |
| 4 | An author can start, check and tag a plugin or the maintainer has decided PCMD-04. | UNCERTAIN · WARNING | No init, validate or tag route. D-CPL20-04 exists as a proposal. These commands are open in the ledger. |
| 5 | Install activates without a separate reload or PCMD-05 has a decision. The variables bound the wait and suppress updates. | UNCERTAIN · WARNING | Installation still reports a reload requirement. D-CPL20-05 and D-CPL20-06 are pending. The deadline bounds marketplace transfers during autoapply. Background suppression and explicit updates have separate scenarios. |
| 6 | A project can hide a user plugin, then restore it without copying it or changing the user record. | VERIFIED | `disable.feature` checks unchanged user bytes, apply, reload and a second project. `enable.feature` verifies restoration without adding a marketplace. This covers resources the extension loads. Independent consumers of shared files remain outside the filter. |
| 7 | List filters and saved sizes reflect the requested plugins (20-02). | VERIFIED | `list-filters.feature` compares complete rows. `json.feature` checks sizes. `list-json.test.ts` supplies known byte counts and links. |
| 8 | Manage starts on Installed, errors repeats the latest load, bulk disable visits holders first and late sources remain pending (20-04). | VERIFIED | Terminal rows, load diagnostics, an app and library in a local marketplace, and timeout followed by explicit apply are checked in the four named scenarios below. |

Four of eight truths verified. The first six follow the roadmap, augmented by the overlapping 20-01 and 20-03 truths and the refusal clause of 20-02. The last two cover additional plan details. Both argument defects fall under the JSON refusal and preflight requirements.

### Reproducible blockers

1. `/claude:plugin list --config key=secret --json` reaches `edge/router.ts:388-410`. The secret guard correctly discards the tail and leaves `list --config`. At `edge/register.ts:323-354` only that route reaches `runJsonCommand`. Its no-flag branch at `edge/json-command.ts:102-108` skips JSON capture. The list parser then sends an ordinary usage error. Preserve the output selection while keeping the secret out of the handler and the result.
2. `/claude:plugin install demo --marketplace --json acme/tools` loses the JSON token at `edge/json-command.ts:110-119`. Only a preceding `--config` is protected. The source parser at `edge/handlers/plugin/install.ts:82-102` now sees `acme/tools` as the source. With a valid bare name the command reaches user-scope `addMarketplace` at line 173. Reject the missing argument before any network or config operation.
3. `edge/router.ts` registers manage and errors. The stats route is absent and `docs/parity/commands.md:20` still lists it as open. The proposal to defer usage counts depends on IL-4 review.

The orchestrator reproduced both failures against the submitted implementation using a local fixture. Phases 21–24 cover MCP, workflows, monitors and milestone closure. None takes responsibility for these gaps.

### Required artifacts, key links and data flow

Each plan declares truths only. `verify.artifacts` and `verify.key-links` returned 66 for each plan, so the table traces the actual production links. Paths below start at `extensions/pi-claude-marketplace/`.

| Artifacts | Source and consumer | Status |
|---|---|---|
| `edge/handlers/plugin/install.ts`, `orchestrators/plugin/install-catalog.ts` | Reads scoped state and manifests, sorts matches and calls add and install. `install-flow-ledger.ts` rechecks the expected source using `install-outcome.ts` under lock. | WIRED, FLOWING for valid inputs |
| `edge/register.ts`, `edge/json-command.ts`, `shared/notification-dispatch.ts` | Routes through scope and generation gates. Captured notices or inventory reach one notification or `claude-plugin-result` entry. | PARTIAL at the two boundaries above |
| `edge/handlers/plugin/list.ts`, `orchestrators/plugin/list-flow.ts`, `list-json.ts` | Filtered scoped records supply IDs, versions and enabled state. Directory entries and lstat supply sizes. `orchestrators/marketplace/list.ts` maps records to source kinds and paths. | WIRED, FLOWING |
| `orchestrators/plugin/enable-disable.ts:2251-2325`, `persistence/project-disables.ts` | Writes or removes a project declaration, verifies dependencies, filters a cloned state. Discovery, hooks, option data, PATH, qualified skills, MCP and combined list consume the effective view. | WIRED, FLOWING |
| `edge/handlers/plugin/enable-disable.ts`, `orchestrators/plugin/removal-preview.ts:105-165` | Computes both scopes before writes. Recursion visits dependents first and each mutation is awaited. | WIRED, FLOWING |
| `edge/handlers/plugin/browse.ts:2023`, `edge/browser/plugin-browser.ts:1534`, `index.ts:618` | Manage selects Installed. Load resets diagnostics. Notification dispatch collects load issues and register reads the same array. No usage data or stats handler. | WIRED for manage and errors, MISSING for stats |
| `orchestrators/reconcile/load.ts:422-440`, `apply.ts:424-519,1650` | Non-TUI sync mode and a valid timeout supply the same abort signal to Git and hosted downloads. The operation is awaited. `orchestrators/marketplace/background-update.ts:62` checks DISABLE_UPDATES. | WIRED, FLOWING for marketplace acquisition |

### Behavioral spot-checks and probe execution

The orchestrator requested reuse of existing evidence only. The clean reference used Node 26.15.1 with a 6144 MiB heap and `npm run check` under the shared lock, exit 0. `tmp/full3.log` records static checks including parity, 636 direct coverage records, adapter seed 154890 (5,462 passed, five skipped) and builtin seed 770085 (399 passed). The skipped count is aggregate. No Phase 20 scenario reviewed here contains a platform skip. Commit logs 5, 7 and 8 record passing hooks. The full gate applies to the submitted reference only.

| Evidence from the saved runs | Observation | Result |
|---|---|---|
| `features/plugin/install-source.feature` and `json.feature` | One install, two-way ambiguity, installation state and strict JSON payload comparisons | PASS on reference for the original scenarios |
| `A project hides a user plugin only in that project` and `A project restores a user plugin without adding its marketplace` | Reload changes skill availability. User config and installation bytes remain identical. | PASS |
| `Manage opens the installed plugins without showing available plugins`, `Errors reports the invalid config from the last load`, `Disable all also turns off a dependency from a local marketplace` | Exact terminal rows, previous diagnostic, both disabled records and correct order | PASS |
| `A synchronous headless load leaves a late marketplace for the next apply`, `timing out during the download reports the same deadline as a pending add` | No committed record after timeout, correct cause, explicit retry succeeds. Background-update outlines check suppression and manual updates. | PASS |
| `tmp/json-refusal-red.log`, adapter seed 796686, two new cases against submitted implementation | Ordinary `claude-plugin` instead of `claude-plugin-result`, then `tools [user] (added)` before the missing-plugin failure | FAILED, both cases |

No documented or conventional shell probes were present. No new tests, services or gate runs were started by the verifier.

### Requirements coverage

| Requirement | Plan | Result | Scope |
|---|---|---|---|
| PCMD-01 | 01 | BLOCKED on invalid input | Bare, marketplace and Git catalog installs work. Missing address can mutate user state. D-CPL20-01 awaits review. |
| PCMD-02 | 02 | BLOCKED | One JSON result for valid requests, with the refusal defect above. D-CPL20-02 covers Pi transports and metadata limits. |
| PCMD-03 | 02, 04 | BLOCKED | Stats absent. Other filters, sizes, errors, manage and bulk disable have behavior evidence. |
| PCMD-04 | 04 | NEEDS HUMAN | Decide D-CPL20-04 for init, validate and tag. |
| PCMD-05 | 04 | NEEDS HUMAN | Decide D-CPL20-05 for explicit reload. |
| PCMD-06 | 04 | NEEDS HUMAN | D-CPL20-06 retains autoapply consent. The deadline covers marketplace acquisition only. |
| PCMD-07 | 03 | SATISFIED for extension-managed resources | D-CPL-09 requires the project override. Review D-CPL20-07 for independently loaded resources. |

All seven phase requirements have a plan. No orphans.

### Decision coverage

No trackable decisions in CONTEXT.md.

The automated decision check found no structured decisions. The seven pending rows in PROJECT.md require separate review.

### Test quality audit and anti-patterns

| Files | Linked requirements | Active checks | Skipped in reviewed cases | Circular | Assertion strength |
|---|---|---|---|---|---|
| install-source, json, list-filters, json.steps | 01–03 | Yes | 0 | No | Persisted records, complete tables, exactly one entry, literal JSON deep equality |
| disable, enable, browse, errors | 03, 07 | Yes | 0 | No | State, byte comparisons, second project and terminal rows |
| autoapply, background-update, reconcile/apply.test | 06 | Yes | 0 | No | Cancellation, recorded state, retry, update controls |

The original JSON scenarios covered a missing config pair and a broken catalog. Neither exercised the two newly reproduced argument orders. No disabled tests, generated expected values, unresolved debt markers or placeholder implementations were found in the changed implementation and test files. Empty arrays accumulate real results. Remaining roadmap schedule placeholders belong to other phases.

### Follow-up during verification

The phase owner added two regression scenarios after the submitted gate. The working copy now preserves the explicit JSON request separately and guards missing marketplace and scope values. The focused adapter run recorded in `tmp/json-refusal-green.log` passed all 195 JSON and usage-error scenarios (seed 616529). This is evidence for the correction. The initial score and gap records above describe `11129285d`. The fingerprint covers the files at report generation, including the follow-up edits. The earlier full run cannot certify changed inputs.

### Human verification required

1. Review D-CPL20-01 and D-CPL20-02 against the catalog requirement, scope selection and Pi output modes. Confirm that the delivered fields and transport suffice for scripts. Print mode does not expose notifications on stdout.
2. Review D-CPL20-03 in the terminal. Check Installed and the readability of the latest load error. Decide whether to defer usage counts under IL-4 or approve a specific counting design.
3. Resolve D-CPL20-04 and D-CPL20-05 separately. The author tools are absent and an install still requests reload. Decide whether these constraints are acceptable.
4. Review D-CPL20-06 and D-CPL20-07 against the timeout scope and independently loaded shared files. Test a slow marketplace and a user plugin with a shared agent from two trusted projects. A timed-out transfer should remain retryable and project masking should leave other projects intact.

### Gaps summary

Complete the required gates on the corrected tree and record the new verification. Resolve the pending compatibility decisions before closing the phase. No override has been applied.

_Verified 2027-01-01T07:51:40Z by gsd-verifier._
