---
phase: "17"
slug: "plugin-sources"
status: complete
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-30"
---

# Phase 17 validation strategy

## Test Infrastructure

| Property | Value |
|---|---|
| Framework | Node 26.15.1 with node:test, paired direct coverage and Cucumber |
| Config file | `package.json` and `cucumber.json` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/source.test.ts` |
| Full suite command | `npm run check` |
| Estimated runtime | Allow 2,400 seconds for the combined code gate. The behavioral suite runs separately. |

## Sampling Rate

- For each task, run the mapped command. Aim for a first owner-test result within 60 seconds. Record the failing case or an isolated regression, the fix, and the green result. A timeout, an empty selection or a skipped case cannot prove a pass.
- For 17-01 and 17-02, record the new install scenarios failing for missing source support. Require green adapter, fixture and step checks. The first green command-level install check is 17-04-03 after all three providers exist.
- After each combined wave, run the affected scenarios under every selecting profile and `npm run check:merge`. Preserve all hooks, including Fallow production reachability. If a production adapter is unreachable, fix its actual call path before claiming a pass. Run the MCP scenarios under both profiles.
- Before verification, require `npm run check`. A passing `npm run check:merge` for identical inputs and `npm run test:cucumber` on that tree satisfy the full gate. Record the command, exit, revision, runtime and scope. No hook result substitutes for a gate.

## Per-Task Verification Map

The full checks cover the mapped tests below. The commands document how to repeat individual checks. A W0 reference names the task that creates a missing target. The plan records the failure conditions and the distinction between syntax validation and a runnable target.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---|---|---|---|---|---|---|---|---|---|
| 17-01-01 | [01](17-01-PLAN.md) | 1 | PSRK-01 | T-17-01, T-17-03, T-17-SC | Pack one real plugin from an isolated registry | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/platform/npm-source.test.ts` | ✅ W0 17-01-01 | ✅ passed |
| 17-01-02 | [01](17-01-PLAN.md) | 1 | PSRK-01, PSRK-02 | T-17-02, T-17-03 | Extract only the bounded package tree | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/platform/archive-writer.ts extensions/pi-claude-marketplace/platform/package-tar.ts` | ✅ W0 17-01-02 | ✅ passed |
| 17-01-03 | [01](17-01-PLAN.md) | 1 | PSRK-01 | T-17-01 | Define the registry install scenario and record the initial refusal | Cucumber + Steps | `CI=1 npm run --silent check:features && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/package-dependencies.feature` | ✅ | ✅ passed |
| 17-02-01 | [02](17-02-PLAN.md) | 2 | PSRK-02 | T-17-04, T-17-06 | Download a verified archive without disclosing credentials | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/platform/archive-download.test.ts test/platform/hosted-manifest-fetch.test.ts test/architecture/no-credential-leak.test.ts` | ✅ W0 17-02-01 | ✅ passed |
| 17-02-02 | [02](17-02-PLAN.md) | 2 | PSRK-02 | T-17-05, T-17-06 | Extract exactly one contained plugin | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/platform/archive-zip.ts` | ✅ W0 17-02-02 | ✅ passed |
| 17-02-03 | [02](17-02-PLAN.md) | 2 | PSRK-02 | T-17-04, T-17-05 | Define the archive scenarios and check their local fixtures | Node + Steps | `CI=1 npm run --silent check:features && node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/platform/archive-download.test.ts test/platform/archive-zip.test.ts` | ✅ W0 17-02-01, 17-02-02 | ✅ passed |
| 17-03-01 | [03](17-03-PLAN.md) | 1 | PSRK-02, PSRK-03 | T-17-09 | Run one accepted producer and copy its directory | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/platform/source-command.ts extensions/pi-claude-marketplace/platform/source-directory.ts` | ✅ W0 17-03-01 | ✅ passed |
| 17-03-02 | [03](17-03-PLAN.md) | 1 | PSRK-02, PSRK-03 | T-17-07, T-17-08 | Remember only an exact producer decision | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/persistence/source-approvals.ts extensions/pi-claude-marketplace/orchestrators/plugin/source-consent.ts` | ✅ W0 17-03-02 | ✅ passed |
| 17-03-03 | [03](17-03-PLAN.md) | 1 | PSRK-02, PSRK-03 | T-17-07 | Offer confirmation to an individual install only | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/edge/register.test.ts test/edge/handlers/plugin/install.test.ts test/orchestrators/plugin/install-flow-ledger.test.ts test/architecture/no-shell-out.test.ts` | ✅ | ✅ passed |
| 17-04-01 | [04](17-04-PLAN.md) | 3 | PSRK-01, PSRK-02, PSRK-03 | T-17-11, T-17-12 | Read one source from the catalog through the strict entry gate | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/domain/source.test.ts test/domain/components/plugin.test.ts test/domain/manifest.test.ts` | ✅ | ✅ passed |
| 17-04-02 | [04](17-04-PLAN.md) | 3 | PSRK-01, PSRK-02, PSRK-03 | T-17-10 | Resolve a verified tree through the normal manifest path | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/domain/resolver-types.ts extensions/pi-claude-marketplace/domain/plugin-resolver.ts` | ✅ | ✅ passed |
| 17-04-03 | [04](17-04-PLAN.md) | 3 | PSRK-01, PSRK-02, PSRK-03 | T-17-10, T-17-11 | Install a real prepared candidate through the ledger | Node + Cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/orchestrators/plugin/source-snapshot.test.ts test/orchestrators/plugin/install-outcome.test.ts test/orchestrators/plugin/install-flow-ledger.test.ts && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/npm-source.feature features/plugin/archive-source.feature` | ✅ W0 17-04-03, 17-01-03, 17-02-03 | ✅ passed |
| 17-05-01 | [05](17-05-PLAN.md) | 4 | PSRK-01, PSRK-02, PSRK-03 | T-17-13 | Reload one owned snapshot record | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/persistence/state-io.test.ts test/domain/clone-key.test.ts test/architecture/compat-01-no-expansion.test.ts` | ✅ | ✅ passed |
| 17-05-02 | [05](17-05-PLAN.md) | 4 | PSRK-01, PSRK-02, PSRK-03 | T-17-13, T-17-15 | Remove only the last unreferenced copy | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts` | ✅ | ✅ passed |
| 17-05-03 | [05](17-05-PLAN.md) | 4 | PSRK-01, PSRK-02, PSRK-03 | T-17-13, T-17-14 | Read dependencies and MCP servers from the installed copy | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts` | ✅ | ✅ passed |
| 17-06-01 | [06](17-06-PLAN.md) | 5 | PSRK-01, PSRK-02, PSRK-03 | T-17-16, T-17-18 | Carry a single preview into the durable install | Node + Cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/orchestrators/plugin/install-flow-ledger.test.ts test/orchestrators/plugin/install-outcome.test.ts && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/npm-source.feature features/plugin/archive-source.feature` | ✅ W0 17-01-03, 17-02-03 | ✅ passed |
| 17-06-02 | [06](17-06-PLAN.md) | 5 | PSRK-01, PSRK-02, PSRK-03 | T-17-17 | Resolve declarations in the prepared manifest | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts` | ✅ | ✅ passed |
| 17-06-03 | [06](17-06-PLAN.md) | 5 | PSRK-01, PSRK-02, PSRK-03 | T-17-16, T-17-17, T-17-18 | Protect rollback and cached reactivation | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts` | ✅ W0 17-04-03 | ✅ passed |
| 17-07-01 | [07](17-07-PLAN.md) | 5 | PSRK-01, PSRK-02, PSRK-03 | T-17-19 | Prepare one named update with the same consent as install | Node | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/edge/register.test.ts test/edge/handlers/plugin/update.test.ts test/orchestrators/plugin/update-preflight.test.ts` | ✅ | ✅ passed |
| 17-07-02 | [07](17-07-PLAN.md) | 5 | PSRK-01, PSRK-02, PSRK-03 | T-17-20 | Swap a changed revision and keep identical content stable | Node | `npm run --silent test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts` | ✅ | ✅ passed |
| 17-07-03 | [07](17-07-PLAN.md) | 5 | PSRK-01, PSRK-02, PSRK-03 | T-17-19, T-17-21 | Retire every unused candidate on early exits and rollback | Node + Cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/edge/register.test.ts test/orchestrators/plugin/update-flow.test.ts test/orchestrators/plugin/update-cascade.test.ts test/orchestrators/plugin/update-constraint-gate.test.ts && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/update.feature features/plugin/update-rollback.feature features/plugin/update-dependencies.feature` | ✅ | ✅ passed |
| 17-08-01 | [08](17-08-PLAN.md) | 6 | PSRK-01, PSRK-02, PSRK-03 | T-17-22, T-17-23 | Show metadata for a cold and an installed source | Node + Cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/orchestrators/plugin/list-candidate-version.test.ts test/orchestrators/plugin/info.test.ts && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/source-metadata.feature` | ✅ W0 17-08-01 | ✅ passed |
| 17-08-02 | [08](17-08-PLAN.md) | 6 | PSRK-01, PSRK-02, PSRK-03 | T-17-23 | Prove offline operations and dependency isolation | Cucumber + Steps | `CI=1 npm run --silent check:features && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/source-metadata.feature features/plugin/install-dependencies.feature` | ✅ W0 17-08-01 | ✅ passed |
| 17-08-03 | [08](17-08-PLAN.md) | 6 | PSRK-01, PSRK-02, PSRK-03 | T-17-22, T-17-23 | Keep installed versions and cached rows local | Node + Cucumber | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=./scripts/test-reporter.mjs test/orchestrators/plugin/list-installed-row.test.ts test/orchestrators/plugin/candidate-facts.test.ts test/orchestrators/plugin/list-flow.test.ts && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/status-freshness.feature features/plugin/linked-cache.feature` | ✅ | ✅ passed |
| 17-09-01 | [09](17-09-PLAN.md) | 7 | PSRK-03 | T-17-25, T-17-26 | Accept a producer in Pi’s real terminal | Cucumber | `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/command-source.feature` | ✅ W0 17-09-01 | ✅ passed |
| 17-09-02 | [09](17-09-PLAN.md) | 7 | PSRK-01, PSRK-02, PSRK-03 | T-17-25 | Verify package upgrades and archive credentials | Cucumber | `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/npm-source.feature features/plugin/archive-source.feature` | ✅ W0 17-01-03, 17-02-03 | ✅ passed |
| 17-09-03 | [09](17-09-PLAN.md) | 7 | PSRK-01, PSRK-02, PSRK-03 | T-17-26 | Keep unsupported-source coverage accurate | Cucumber | `env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/list.feature features/plugin/list-filters.feature features/plugin/info.feature features/plugin/search.feature features/plugin/model-tools.feature` | ✅ | ✅ passed |
| 17-10-01 | [10](17-10-PLAN.md) | 8 | PSRK-01, PSRK-02, PSRK-03 | T-17-28 | Trace the registry, ZIP and producer rows to real scenarios | Cucumber + Parity | `CI=1 npm run --silent check:parity && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/npm-source.feature features/plugin/archive-source.feature features/plugin/command-source.feature` | ✅ W0 17-01-03, 17-02-03, 17-09-01 | ✅ passed |
| 17-10-02 | [10](17-10-PLAN.md) | 8 | PSRK-01, PSRK-02, PSRK-03 | T-17-28, T-17-29 | Publish consent limits and verify the complete phase | Cucumber + Steps + Parity | `CI=1 npm run --silent check:parity && CI=1 npm run --silent check:features && env -u ANTHROPIC_API_KEY -u ANTHROPIC_AUTH_TOKEN -u AWS_ACCESS_KEY_ID -u AWS_SECRET_ACCESS_KEY -u AWS_SESSION_TOKEN npm run --silent test:cucumber:profile -- --profile adapter features/plugin/install-dependencies.feature features/plugin/source-metadata.feature` | ✅ W0 17-08-01 | ✅ passed |

## Wave 0 Requirements

The runner and harness already exist. Create the following cases at the start of their owning tasks, before changing the behavior they check.

- [x] 17-01-01 through 17-01-03 create the npm client, package TAR and shared writer test pairs, then the isolated registry scenario and steps.
- [x] 17-02-01 through 17-02-03 create the transport and ZIP pairs and the HTTPS stand-in and archive scenarios.
- [x] 17-03-01 and 17-03-02 create the process, copy, approval-store and consent tests. Exercise direct and indirect callers with the same TUI and saved grant in 17-03-03 and 17-07-01.
- [x] 17-04-03 creates `test/orchestrators/plugin/source-snapshot.test.ts` and reruns both providers through the real command.
- [x] 17-08-01 and 17-08-02 create the offline scenarios and their steps. 17-09-01 creates the producer feature and terminal fixture.

## Manual-Only Verifications

All phase behaviors have automated verification. Use the actual terminal harness for consent and local stand-ins for every external service. A supplied digest, UI mode or existing grant cannot authenticate a caller. Only an eligible individual terminal install or update may reuse an exact saved producer authorization. Verify a fresh answer for each helper and each changed command.

## Validation Sign-Off

- [x] Every task has an automated command and an observable failure condition.
- [x] Every wave has checks and every new target has a named owner.
- [x] No watch-mode command is required.
- [x] Record actual test outcomes, durations and both behavioral profiles.
- [x] Set the final validation state only after the executed checks pass.

## Final verification

Verified `84fbadaa4575a47212cb1a6d12cf38cc34ec3a46` on Node 26.15.1 in the gaps5 worktree. The maintainer selected persistent authorization for matching producer commands and a fresh confirmation for each archive helper. The direct terminal regression failed before the change and passed afterward. All 17 focused scenarios passed.

| Command | Exit | Scope |
|---|---|---|
| `npm run check:parity` | 0 | Rendered pages, source and command rows, decision IDs and scenario references |
| `npm run check:merge` | 0 | Static checks, unpaired tests, integration and direct coverage for every pair. 37 min 33 s, 582 records. |
| `npm run test:cucumber` | 0 | Adapter 4535 scenarios and 61935 steps in 38m 15.880s. Builtin 359 scenarios and 5144 steps in 3m 55.683s. |

Both parts of the full check ran on tree `d478735b181220f70cdbcac4c47615759e42cd6b`. An earlier adapter run saw the no-models warning during two reloads. Both cases passed in isolation and in the full rerun without changes.
