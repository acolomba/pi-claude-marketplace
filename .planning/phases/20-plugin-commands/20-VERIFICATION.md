---
phase: 20-plugin-commands
verified: 2027-01-01T11:47:16Z
status: gaps_found
score: 6/8 must-haves verified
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
  - docs/parity/marketplaces.md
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
  - parity/marketplaces.json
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
covered_digest: "v5:sha256:4614dee9ea0f90e1a9fc02d5361daf9d595bf15c37881234de25abf63c071f2d"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: { honored: 0, total: 0, not_honored: [] }
re_verification:
  previous_status: gaps_found
  previous_score: 4/8
  gaps_closed:
    - "Each explicit --json request returns one JSON result, including refusals."
    - "Install validates source arguments before adding a marketplace."
  gaps_remaining:
    - "The stats view works alongside manage and errors."
  regressions: []
gaps:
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

The roadmap goal is for users familiar with `claude plugin` to use the same forms and flags in Pi. This re-verification covers the two JSON refusal defects on `features/gaps13` at `e471ce8f221082adce8946c08704c39958b65ae3`. The checkout was clean on entry. The maintainer then closed PCMD-04 by decision. The full gate passed again at `c3199926e` with the updated parity ledger and generated pages. No overrides apply.

## Goal achievement

**Gaps found.** Both JSON refusal defects are closed. The stats command remains open. D-CPL20-04 and D-CPL20-05 settle author commands and explicit reload. Five decisions still require review.

### Observable truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | A bare name selects a unique match or lists the alternatives. A marketplace or Git address works in one command. | VERIFIED | `install-source.feature` checks a persisted install, two qualified choices with no install, project selection and a single-entry Git catalog. Direct Git requires a catalog. |
| 2 | Every supported explicit JSON request yields one result, including refusals. | VERIFIED | All 11 verbs have result paths. Both new refusal scenarios check the single entry and exact payload. Invalid marketplace arguments leave no user marketplace record. |
| 3 | Bulk disable, enabled, disabled, data size, errors, manage and stats all work. | FAILED · BLOCKER | The first six are exercised below. The router and ledger lack an implemented stats view. |
| 4 | An author can start, check and tag a plugin or the maintainer has decided PCMD-04. | VERIFIED | The maintainer declined init, validate and tag under D-CPL20-04 on 2027-01-01. |
| 5 | Install activates without a separate reload or PCMD-05 has a decision. The variables bound the wait and suppress updates. | UNCERTAIN · WARNING | D-CPL20-05 keeps explicit `/reload` and `Reload now`. D-CPL20-06 still awaits review. The deadline bounds marketplace transfers during autoapply. Background suppression and explicit updates have separate scenarios. |
| 6 | A project can hide a user plugin, then restore it without copying it or changing the user record. | VERIFIED | `disable.feature` checks unchanged user bytes, apply, reload and a second project. `enable.feature` verifies restoration without adding a marketplace. This covers resources the extension loads. Independent consumers of shared files remain outside the filter. |
| 7 | List filters and saved sizes reflect the requested plugins (20-02). | VERIFIED | `list-filters.feature` compares complete rows. `json.feature` checks sizes. `list-json.test.ts` supplies known byte counts and links. |
| 8 | Manage starts on Installed, errors repeats the latest load, bulk disable visits holders first and late sources remain pending (20-04). | VERIFIED | Terminal rows, load diagnostics, an app and library in a local marketplace, and timeout followed by explicit apply are checked in the four named scenarios below. |

Five of eight truths verified. The first six follow the roadmap, augmented by the overlapping 20-01 and 20-03 truths and the refusal clause of 20-02. The last two cover additional plan details. Both closed gaps support truth 2, so the score increases by one.

### Closed JSON gaps

1. `features/plugin/json.feature:134` exercises `list --config token=private --json`. In `edge/register.ts:354-360` the original tokens supply a boolean for JSON output. The route stays redacted. `edge/json-command.ts:99-108` honors the boolean even when no JSON token survives. The refusal contains the usage error and omits the secret.
2. `features/plugin/json.feature:141` puts `--json` immediately after `--marketplace` and before a real fixture directory. `edge/json-command.ts:110-119` preserves a missing value following `--marketplace`, `--config` or `--scope`. In `edge/handlers/plugin/install.ts:82-113` the parser rejects the flag as a source before the add at line 173. The scenario checks the specific missing-source refusal and absence of a user marketplace record.

Both scenarios go through Pi. `features/step_definitions/plugin/json.steps.ts:11-29` requires exactly one `claude-plugin-result`, no dialog or extension error, and deep equality with the expected JSON. `test/edge/json-command.test.ts:104-164` covers preserved argument order and the boolean sent after redaction.

### Remaining blocker

`edge/router.ts` registers manage and errors. The stats route is absent and `docs/parity/commands.md:20` still lists it as open. The proposal to defer usage counts depends on IL-4 review. No later phase explicitly covers it.

### Advisory (new scope, unevidenced)

None.

### Required artifacts, key links and data flow

Each plan declares truths only. `verify.artifacts` and `verify.key-links` returned 66 for each plan, so the table traces the actual production links. Paths below start at `extensions/pi-claude-marketplace/`.

| Artifacts | Source and consumer | Status |
|---|---|---|
| `edge/handlers/plugin/install.ts`, `orchestrators/plugin/install-catalog.ts` | Reads scoped state and manifests, sorts matches and calls add and install. `install-flow-ledger.ts` rechecks the expected source using `install-outcome.ts` under lock. | WIRED, FLOWING for valid inputs |
| `edge/register.ts`, `edge/json-command.ts`, `shared/notification-dispatch.ts` | Routes through scope and generation gates. Captured notices or inventory reach one notification or `claude-plugin-result` entry. | WIRED, FLOWING |
| `edge/handlers/plugin/list.ts`, `orchestrators/plugin/list-flow.ts`, `list-json.ts` | Filtered scoped records supply IDs, versions and enabled state. Directory entries and lstat supply sizes. `orchestrators/marketplace/list.ts` maps records to source kinds and paths. | WIRED, FLOWING |
| `orchestrators/plugin/enable-disable.ts:2251-2325`, `persistence/project-disables.ts` | Writes or removes a project declaration, verifies dependencies, filters a cloned state. Discovery, hooks, option data, PATH, qualified skills, MCP and combined list consume the effective view. | WIRED, FLOWING |
| `edge/handlers/plugin/enable-disable.ts`, `orchestrators/plugin/removal-preview.ts:105-165` | Computes both scopes before writes. Recursion visits dependents first and each mutation is awaited. | WIRED, FLOWING |
| `edge/handlers/plugin/browse.ts:2023`, `edge/browser/plugin-browser.ts:1534`, `index.ts:618` | Manage selects Installed. Load resets diagnostics. Notification dispatch collects load issues and register reads the same array. No usage data or stats handler. | WIRED for manage and errors, MISSING for stats |
| `orchestrators/reconcile/load.ts:422-440`, `apply.ts:424-519,1650` | Non-TUI sync mode and a valid timeout supply the same abort signal to Git and hosted downloads. The operation is awaited. `orchestrators/marketplace/background-update.ts:62` checks DISABLE_UPDATES. | WIRED, FLOWING for marketplace acquisition |

### Behavioral spot-checks and probe execution

The clean reference used Node v26.15.1. The locked `npm run check` exited 0. `tmp/full4.log` records the combined gate including parity, 636 direct coverage records, adapter seed 291860 (5,464 passed, five Windows cases skipped) and builtin seed 579547 (399 passed). `tmp/commit9.log` records a passing `check:commit` for `b50b6cfb3`. The fingerprint was regenerated for the reviewed files and matches the previous digest, which already covered the follow-up edits.

| Evidence from the saved runs | Observation | Result |
|---|---|---|
| `features/plugin/install-source.feature` and `json.feature` | One install, two-way ambiguity, installation state and strict JSON payload comparisons | PASS |
| `A project hides a user plugin only in that project` and `A project restores a user plugin without adding its marketplace` | Reload changes skill availability. User config and installation bytes remain identical. | PASS |
| `Manage opens the installed plugins without showing available plugins`, `Errors reports the invalid config from the last load`, `Disable all also turns off a dependency from a local marketplace` | Exact terminal rows, previous diagnostic, both disabled records and correct order | PASS |
| `A synchronous headless load leaves a late marketplace for the next apply`, `timing out during the download reports the same deadline as a pending add` | No committed record after timeout, correct cause, explicit retry succeeds. Background-update outlines check suppression and manual updates. | PASS |
| `tmp/json-refusal-red.log`, adapter seed 796686, before `b50b6cfb3` | Wrong entry type and a user marketplace added during an invalid install | Both defects reproduced |
| `tmp/json-refusal-green.log`, adapter seed 616529, after the fix | All 195 JSON and usage-error scenarios passed, including both regressions. `tmp/full4.log` includes both cases on the clean reference. | PASS |

No documented or conventional shell probes were present. No new tests, services or gate runs were started by the verifier.

### Requirements coverage

| Requirement | Plan | Result | Scope |
|---|---|---|---|
| PCMD-01 | 01 | SATISFIED for catalog installs | Bare, marketplace and Git catalog installs work. Missing marketplace arguments fail before add. D-CPL20-01 awaits review. |
| PCMD-02 | 02 | SATISFIED for Pi output | Both refusals yield one JSON result. D-CPL20-02 covers Pi transports and metadata limits. |
| PCMD-03 | 02, 04 | BLOCKED | Stats absent. Other filters, sizes, errors, manage and bulk disable have behavior evidence. |
| PCMD-04 | 04 | SATISFIED by decision | D-CPL20-04 excludes init, validate and tag. |
| PCMD-05 | 04 | SATISFIED by decision | D-CPL20-05 declines automatic reload on panel close. |
| PCMD-06 | 04 | NEEDS HUMAN | D-CPL20-06 retains autoapply consent. The deadline covers marketplace acquisition only. |
| PCMD-07 | 03 | SATISFIED for extension-managed resources | D-CPL-09 requires the project override. Review D-CPL20-07 for independently loaded resources. |

All seven phase requirements have a plan. No orphans.

### Decision coverage

No trackable decisions in CONTEXT.md.

The automated decision check found no structured decisions. The maintainer approved D-CPL20-04 and D-CPL20-05. Five pending rows in PROJECT.md require separate review.

### Test quality audit and anti-patterns

| Files | Linked requirements | Active checks | Skipped in reviewed cases | Circular | Assertion strength |
|---|---|---|---|---|---|
| install-source, json, list-filters, json.steps | 01–03 | Yes | 0 | No | Persisted records, complete tables, exactly one entry, literal JSON deep equality |
| disable, enable, browse, errors | 03, 07 | Yes | 0 | No | State, byte comparisons, second project and terminal rows |
| autoapply, background-update, reconcile/apply.test | 06 | Yes | 0 | No | Cancellation, recorded state, retry, update controls |

The two additional JSON scenarios now cover both previously missing argument orders. No disabled tests, generated expected values, unresolved debt markers or placeholder implementations were found in the changed implementation and test files. Empty arrays accumulate real results. Remaining roadmap schedule placeholders belong to other phases.

### Human verification required

1. Review D-CPL20-01 and D-CPL20-02 against the catalog requirement, scope selection and Pi output modes. Confirm that the delivered fields and transport suffice for scripts. Print mode does not expose notifications on stdout.
2. Review D-CPL20-03 in the terminal. Check Installed and the readability of the latest load error. Decide whether to defer usage counts under IL-4 or approve a specific counting design.
3. Review D-CPL20-06 and D-CPL20-07 against the timeout scope and independently loaded shared files. Test a slow marketplace and a user plugin with a shared agent from two trusted projects. A timed-out transfer should remain retryable and project masking should leave other projects intact.

### Gaps summary

Both JSON defects are closed and the corrected tree passed the full gate. Stats remains blocked pending a decision on usage counts. Five compatibility decisions await review. No override has been applied.

_Verified 2027-01-01T08:53:43Z by gsd-verifier._
