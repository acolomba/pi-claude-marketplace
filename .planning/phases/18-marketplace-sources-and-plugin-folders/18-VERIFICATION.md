---
phase: 18-marketplace-sources-and-plugin-folders
verified: 2027-01-01T01:24:43Z
status: passed
score: 5/5 must-haves verified
behavior_unverified: 0
overrides_applied: 0
decision_coverage: { honored: 5, total: 5, not_honored: [] }
covered_files: [".planning/phases/18-marketplace-sources-and-plugin-folders/18-01-PLAN.md",".planning/phases/18-marketplace-sources-and-plugin-folders/18-01-SUMMARY.md","README.es.md","README.md","docs/output-catalog.md","docs/parity/README.md","docs/parity/commands.md","docs/parity/marketplaces.md","docs/parity/settings-and-variables.md","extensions/pi-claude-marketplace/domain/clone-key.ts","extensions/pi-claude-marketplace/domain/source-identity.ts","extensions/pi-claude-marketplace/domain/source.ts","extensions/pi-claude-marketplace/edge/flag-catalog.ts","extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts","extensions/pi-claude-marketplace/edge/router.ts","extensions/pi-claude-marketplace/orchestrators/import/execute.ts","extensions/pi-claude-marketplace/orchestrators/import/headers.ts","extensions/pi-claude-marketplace/orchestrators/import/marketplaces.ts","extensions/pi-claude-marketplace/orchestrators/import/settings.ts","extensions/pi-claude-marketplace/orchestrators/import/types.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/submodule-step.ts","extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts","extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts","extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts","extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts","extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/persistence/config-write-back.ts","extensions/pi-claude-marketplace/persistence/secrets-io.ts","extensions/pi-claude-marketplace/persistence/state-io.ts","extensions/pi-claude-marketplace/platform/archive-download.ts","extensions/pi-claude-marketplace/platform/git-process.ts","extensions/pi-claude-marketplace/platform/git.ts","extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts","extensions/pi-claude-marketplace/platform/source-command.ts","features/lib/github-redirect/routing.ts","features/marketplace/add.feature","features/marketplace/autoupdate.feature","features/marketplace/help.feature","features/marketplace/hosted-source-update.feature","features/marketplace/list.feature","features/marketplace/market-alias.feature","features/marketplace/sparse-checkout.feature","features/marketplace/usage-errors.feature","features/plugin/archive-source.feature","features/plugin/import.feature","features/plugin/state-generation-refusal.feature","features/step_definitions/git-host.steps.ts","features/step_definitions/plugin/archive-source.steps.ts","parity/commands.json","parity/marketplaces.json","parity/settings-and-variables.json","test/architecture/flag-catalog-drift.test.ts","test/architecture/no-credential-leak.test.ts","test/domain/clone-key.test.ts","test/domain/source-identity.test.ts","test/domain/source.test.ts","test/edge/completions/provider.test.ts","test/edge/handlers/marketplace/add.test.ts","test/edge/handlers/marketplace/autoupdate.test.ts","test/edge/register.test.ts","test/edge/router.test.ts","test/orchestrators/import/execute.test.ts","test/orchestrators/import/headers.test.ts","test/orchestrators/import/marketplaces.test.ts","test/orchestrators/import/settings.test.ts","test/orchestrators/marketplace/add.test.ts","test/orchestrators/marketplace/autoupdate.test.ts","test/orchestrators/marketplace/background-pass.test.ts","test/orchestrators/marketplace/clone-shape.test.ts","test/orchestrators/marketplace/clone-swap.test.ts","test/orchestrators/marketplace/hosted-catalog.test.ts","test/orchestrators/marketplace/submodule-step.test.ts","test/orchestrators/plugin/clone-cache.test.ts","test/orchestrators/plugin/enable-disable.test.ts","test/orchestrators/plugin/install-flow-ledger.test.ts","test/orchestrators/plugin/shared.test.ts","test/orchestrators/plugin/source-snapshot.test.ts","test/orchestrators/reset/legacy/earlier-state.test.ts","test/persistence/config-merge.test.ts","test/persistence/config-write-back.test.ts","test/persistence/secrets-io.test.ts","test/platform/archive-download.test.ts","test/platform/git-process.test.ts","test/platform/git.test.ts","test/platform/hosted-manifest-fetch.test.ts","test/platform/source-command.test.ts"]
covered_digest: "v5:sha256:2e76643fa2b2b823943bf908ac058f7402685323b00d6afe126e49df76d8bc0f"
---

# Phase 18 verification — Marketplace Sources and Plugin Folders

The roadmap goal is that a marketplace can say where its catalog is and how to reach it, and a user can move, share, or try plugin folders as in Claude Code. Criteria 3 and 4 explicitly accept a recorded decision. The maintainer declined all six folder and session controls.

Initial verification at 2026-12-31T03:03:14Z on `features/gaps9`, commit `3543a38a010bad50b2a1699a82aeed435427c4cc`. All four roadmap criteria and the added apply and refresh invariant passed. No previous report, overrides, prohibitions or deferred human checks were present.

## Goal achievement

### Observable truths

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | A marketplace installs with a custom catalog path, sparse checkout, request headers or an inline catalog. Import brings over each form and accepts a single file. | VERIFIED | `sparse-checkout.feature` installs demo 1.0.0 from the selected git folders and refreshes a GitHub catalog. `add.feature` excludes an unrelated directory. `plugin/import.feature` installs from a file and adds settings offline. `hosted-source-update.feature` verifies the actual request and offline refresh. |
| 2 | No output shows a request header that holds a secret. | VERIFIED | The hosted scenario compares both request headers and excludes both marker strings from results. Malformed settings have a fixed diagnostic. The parser and transport tests inspect messages and causes, including a reflected marker. |
| 3 | Seed and cache directories work or have a decision ID. | VERIFIED | D-CPL18-01 declines CLAUDE_CODE_PLUGIN_SEED_DIR and CLAUDE_CODE_PLUGIN_CACHE_DIR in PROJECT.md and `parity/settings-and-variables.json`. |
| 4 | Session folders work without a record or have a decision ID. | VERIFIED | The same decision covers CLAUDE_CODE_PLUGIN_DIRS, CLAUDE_CODE_PLUGIN_DIR_WATCH, --plugin-dir and --plugin-url in the settings and commands ledgers. |
| 5 | Import, apply and refresh preserve source choices without exposing header values. | VERIFIED | Named tests below cover import write-back, repeat apply and failed refresh. Direct reconciliation checks exercised all three option shapes. The sparse and hosted scenarios verify persistence through a second command. |

### Required artifacts and key links

The artifact and key-link queries each returned 66 because plan 18-01 declares truths only. The following checks trace the implementation directly. Source paths are relative to `extensions/pi-claude-marketplace/`.

| Artifact | Verified implementation and consumer | Status |
|---|---|---|
| `domain/source.ts:33–92,1171–1189` | Validates relative paths, separates import-only headers and compares options. Both import and reconciliation use the comparison. | VERIFIED |
| `orchestrators/import/marketplaces.ts:39–111`, `headers.ts:11–43` | Maps nested declarations. `execute.ts:1946–1952` prepares a safe plan and saves credentials only after the read pass succeeds. | VERIFIED |
| `persistence/secrets-io.ts:75–117` | Writes under the user lock with atomic secret storage. Reads require the marker, scope, root and exact URL. | VERIFIED |
| `orchestrators/marketplace/add.ts:898–913,2032–2083` | Checks source-specific options, reads the selected staged catalog and records its final path. | VERIFIED |
| `orchestrators/marketplace/hosted-catalog.ts:65–238` | Add and update share catalog construction. Inline entries bypass fetch. Trusted helper results overlay stored headers. Validation precedes refresh rename. | VERIFIED |
| `parity/{marketplaces,settings-and-variables,commands}.json` | The parity check resolves cited scenarios, decisions and generated pages. Neither phase ID remains open. | VERIFIED |

### Key link verification

| From | To | Via | Status |
|---|---|---|---|
| Settings and CLI | Marketplace add | Import execute passes options at line 1509. The add handler passes --sparse at line 82. | WIRED |
| Config and state | Reconciliation and reset | `config-merge.ts:114–122` drops stale options on replacement. `state-io.ts:579–586` restores options. Reconcile plan, read-pass and apply pass them to add. Reset recovers them in `earlier-state.ts:125–131,220–225`. | WIRED |
| Git add and refresh | Selected working tree | `clone-swap.ts:122–128` selects the live marker. `clone-shape.ts:61–90` checks containment. `platform/git.ts:621–651` selects the cone before checkout. Sparse trees skip submodules and same-repository mirror seeding. | WIRED |
| Hosted add and refresh | HTTPS and diagnostics | `platform/hosted-manifest-fetch.ts:159–200,279–307` removes headers permanently on an origin change and sanitizes failures. `import/settings.ts:79–94` removes JSON excerpts. | WIRED |

### Data-flow trace (Level 4)

| Input | Observed destination | Status |
|---|---|---|
| Git path and sparse directories | Staged checkout, saved manifest path, exact post-refresh file list and installed plugin version | FLOWING |
| File and settings declarations | Local manifest or serialized inline name, owner and plugins. The reserved settings.invalid address identifies the record. The inline refresh test compares a nonempty catalog byte for byte and sees zero calls. | FLOWING |
| Literal and computed headers | User secrets and in-memory helper output reach the catalog request. Config and state retain the marker and helper command. The test host sees the replacement Authorization and original X-Registry values. | FLOWING |

### Behavioral spot-checks

Each named test ran separately under Node v26.15.1 with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-isolation=none --test-name-pattern '<pattern>' <file>`. Each selected one test, with zero skips and exit 0.

| File under test/ | Pattern | Result |
|---|---|---|
| `orchestrators/import/execute.test.ts` | keeps checkout options when adding one marketplace and repairing another | PASS |
| `orchestrators/reconcile/apply.test.ts` | a local-layer source change re-adds the marketplace in place and converges | PASS |
| `orchestrators/marketplace/hosted-catalog.test.ts` | masks a reflected credential in an invalid catalog and keeps the previous copy | PASS |
| `platform/hosted-manifest-fetch.test.ts` | drops all headers once a redirect leaves the origin | PASS |

An independent in-memory call to `planReconcile` checked custom sparse GitHub, authenticated HTTPS and nonempty settings declarations. Each planned add carried the supplied options, matching JSON-round-tripped records stayed idle, and stripping the options produced one mismatch. `npm run check:parity` and `git diff --check 84f02bac5 HEAD` exited 0.

### Recorded gates

All review groups are complete. Clean commit 0786fc16f57ee3b96351c6ab5d189389a0e345d2 passed npm run check on Node v26.15.1. The shared lock serialized all full and behavioral runs.

| Command | Exit | Evidence |
|---|---|---|
| npm run check:commit | 0 | tmp/commit14.log through tmp/commit17.log cover implementation and regression tests. |
| Focused adapter scenarios | 0 | tmp/layers-focus.log and tmp/layers-list.log cover 66 scenarios in four feature files. |
| npm run check | 0 | tmp/layers-verified.log covers static checks, unpaired and integration tests, 583 direct coverage records, adapter 4,544 scenarios and 62,032 steps, builtin 359 scenarios and 5,144 steps. |

### Probe execution

No declared or conventional shell probes. The phase uses Node tests and local Git and HTTPS fixtures.

### Requirements coverage

| Requirement | Plan | Description | Status | Evidence |
|---|---|---|---|---|
| PSRK-04 | 18-01 | Alternate path, sparse checkout, headers, inline and single-file imports | SATISFIED | Truths 1, 2 and 5 |
| PSRK-05 | 18-01 | Decisions on plugin storage and session loading | SATISFIED | Truths 3 and 4 |

No orphaned requirement or gap deferred to phases 19–24.

### Decision Coverage

The decision checker verified all five entries. D-CPL18-01 and D-CPL18-02 record the six declines and the user secrets implementation. The maintainer approved D-CPL18-03. Catalog helpers receive the catalog URL and known name and require Pi trust for a project before cache access or execution. Archive credentials require the same origin. Entry headers take precedence and entry helpers retain separate approval. The maintainer approved skipping submodules in sparse checkouts (D-CPL18-04) and whole-entry marketplace replacement (D-CPL18-05). Local declarations omit base credentials and use independent autoupdate defaults. Plugin entries still inherit omitted fields.

### Test quality audit

| File | Requirement | Active phase scenarios | Skipped | Circular | Strongest assertion | Verdict |
|---|---|---:|---:|---:|---|---|
| `marketplace/sparse-checkout.feature` | PSRK-04 | 2 | 0 | 0 | Installed version and exact checkout contents before or after update | PASS |
| `marketplace/add.feature` | PSRK-04 | 1 | 0 | 0 | Exact selected files | PASS |
| `marketplace/hosted-source-update.feature` | PSRK-04 | 2 | 0 | 0 | Server request values, result exclusions and offline refresh | PASS |
| marketplace/autoupdate.feature | PSRK-04 | 1 | 0 | 0 | A local entry with no setting uses the default despite a base entry enabling updates | PASS |
| plugin/archive-source.feature | PSRK-04 | 1 | 0 | 0 | ZIP request receives stored and helper headers, results exclude both | PASS |
| `plugin/import.feature` | PSRK-04 | 3 | 0 | 0 | Plugin version, persisted file path, offline catalog and fixed diagnostic | PASS |

The inline import scenario uses an empty plugin list. The hosted-catalog refresh test separately checks the owner and a nonempty plugin entry against fixture values. No disabled requirement tests, circular expectations or insufficient assertion sets were found. PSRK-05 is a documented decision.

### Anti-patterns found

No unresolved debt markers, production stubs or disconnected data paths. The earlier review's seven critical findings and two warnings have corresponding changes in layer merging, error masking, delayed credential writes, source validation, sparse cache exclusion, reset recovery, nonthrowing parsing, reuse comparison and conflicting-header checks.

### Human verification required

None for these acceptance criteria. Local protocol fixtures and command assertions cover the specified behavior. Live third-party availability and visual design were outside these checks. The maintainer completed all review groups in tmp/gaps9-review.md.

### Gaps summary

No blocking gaps or unverified transitions found. The two folder criteria are satisfied through the decision route. No new folder or session options were enabled.
