---
phase: 17-plugin-sources
reviewed: 2026-12-30T16:11:03Z
depth: standard
files_reviewed: 94
files_reviewed_list:
  - eslint.config.js
  - extensions/pi-claude-marketplace/domain/clone-key.ts
  - extensions/pi-claude-marketplace/domain/components/plugin.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/source.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-version.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/source-consent.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/persistence/source-approvals.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/archive-download.ts
  - extensions/pi-claude-marketplace/platform/archive-writer.ts
  - extensions/pi-claude-marketplace/platform/archive-zip.ts
  - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
  - extensions/pi-claude-marketplace/platform/npm-source.ts
  - extensions/pi-claude-marketplace/platform/package-tar.ts
  - extensions/pi-claude-marketplace/platform/source-command.ts
  - extensions/pi-claude-marketplace/platform/source-directory.ts
  - features/lib/npm-registry.ts
  - features/lib/plugin-archive.ts
  - features/plugin/archive-source.feature
  - features/plugin/command-source.feature
  - features/plugin/info.feature
  - features/plugin/install-dependencies.feature
  - features/plugin/list-filters.feature
  - features/plugin/list.feature
  - features/plugin/model-tools.feature
  - features/plugin/npm-source.feature
  - features/plugin/search.feature
  - features/plugin/source-metadata.feature
  - features/step_definitions/plugin/archive-source.steps.ts
  - features/step_definitions/plugin/command-source.steps.ts
  - features/step_definitions/plugin/npm-source.steps.ts
  - features/step_definitions/plugin/source-metadata.steps.ts
  - package.json
  - parity/commands.json
  - parity/marketplaces.json
  - parity/plugin-components.json
  - rule-packs/architecture.json
  - test/architecture/compat-01-no-expansion.test.ts
  - test/domain/clone-key.test.ts
  - test/domain/components/plugin.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/source.test.ts
  - test/edge/handlers/plugin/install.test.ts
  - test/edge/handlers/plugin/update.test.ts
  - test/edge/register.test.ts
  - test/orchestrators/mcp/recorded-servers.test.ts
  - test/orchestrators/plugin/candidate-facts.test.ts
  - test/orchestrators/plugin/clone-gc.test.ts
  - test/orchestrators/plugin/dependency-declaration-read.test.ts
  - test/orchestrators/plugin/dependency-index.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-candidate-version.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/own-manifest-read.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/source-consent.test.ts
  - test/orchestrators/plugin/source-snapshot.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/persistence/source-approvals.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/archive-download.test.ts
  - test/platform/archive-writer.test.ts
  - test/platform/archive-zip.test.ts
  - test/platform/hosted-manifest-fetch.test.ts
  - test/platform/npm-source.test.ts
  - test/platform/package-tar.test.ts
  - test/platform/source-command.test.ts
  - test/platform/source-directory.test.ts
findings:
  critical: 6
  warning: 1
  info: 0
  total: 7
  necessity: 0
status: issues_found
---

# Phase 17: Code Review Report

**Reviewed:** 2026-12-30T16:11:03Z
**Depth:** standard
**Files Reviewed:** 94
**Status:** issues_found

## Summary

The phase diff from `3c2ecf1d9` includes npm, archive and command providers, lifecycle integration, tests and parity records. The main risks affect dependency removal, concurrent cleanup and recovery of installed copies. This was a static review of the submitted working tree. The phase owner runs the suites separately.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Prune can remove a required dependency of an installed snapshot

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts:319-348,373-379,513-516,565-576`
**Issue:** The new branch at lines 417–438 covers enable and update. Prune and disable still call `readRecordDeclarations`. For a listed snapshot, that path calls `readDependencyDeclaration`. Its offered boundary is undefined for npm and unknown sources, including archive and command. When only the installed manifest declares a dependency, the index loses the edge. The ZIP scenario in `features/plugin/install-dependencies.feature` installs a required library which a subsequent prune can treat as orphaned.
**Fix:** Read a listed snapshot's verified installed copy when building the required dependency index. Preserve entry fallback on absence and fail closed on invalid ownership. Extend that scenario with prune and attempted disable of the required library.

### CR-02: Concurrent cleanup can delete a pending update

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts:168-177`, `extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts:125-153,166-182`
**Issue:** Acquisition renames the candidate into the live clone directory before the update transaction saves it. The deferred collection belongs to one async context. Another Pi process can run a full sweep during dependency settlement or staging. The new key has no live record yet, so the sweep can remove it. The update can fail during staging or commit a path that no longer exists.
**Fix:** Keep provisional copies protected through the durable save. Use a reservation visible to other processes under the scope lock, or defer final promotion until the locked commit. Recheck the candidate under the lock. Cover a full sweep from another context between preparation and commit.

### CR-03: An unchanged update discards the replacement for a missing copy

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:1598-1605`, `extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts:1373-1378`, `extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts:200-209`
**Issue:** The equality check trusts the saved revision, identity and version. Delete the installed snapshot and run an individual update against unchanged upstream content. The freshly acquired copy is classified as unchanged and collected. The record still points to the missing tree. Offline reuse also accepts a missing directory because the containment guard permits absent paths.
**Fix:** Check the exact scoped owner and require a physical directory before skipping or reusing a copy. When it is missing, let an authorized update publish the newly prepared candidate. Refuse offline reuse with an actionable repair message. Test both enabled and disabled records.

### CR-04: A change to executable permissions can be skipped

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts:168-171`, `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:1598-1605`
**Issue:** Snapshot equality uses the public version hash. `extensions/pi-claude-marketplace/domain/version.ts:193-218` omits file modes and link targets, skips bundled node_modules and normalizes file bytes. If a producer fixes only the executable bit of a hook script, an update against the same command and version discards the working script.
**Fix:** Compute a separate snapshot revision using entry type, relative path, executable permissions, link text and raw content with unambiguous field boundaries. Leave the public version algorithm intact. Add same-version tests for mode and link changes.

### CR-05: The helper inherits credentials under common environment names

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/platform/source-command.ts:81-91`
**Issue:** Filtering variable names by substring still forwards `DATABASE_URL` and `REDIS_URL` with embedded credentials, as well as `GH_PAT`. This contradicts the helper environment restriction in D-CPL17-02. Those values reach the child before any output filtering.
**Fix:** Construct the helper environment from an explicit set of required process and platform variables plus the two plugin fields. Retain any documented non-secret helper inputs. Test credential-bearing connection strings and abbreviated token names against the captured child environment.

### CR-06: The matching info fixture cannot pass the owner check

**Severity:** BLOCKER
**File:** `test/orchestrators/plugin/info.test.ts:16157-16184`, `test/orchestrators/plugin/update-swap.test.ts:5198-5211`
**Issue:** The matching info key ends in twelve a characters while the revision ends in 123456789abc. `extensions/pi-claude-marketplace/domain/clone-key.ts:42-49` requires the suffixes to match. The valid case cannot read the local dependency, while the forged and absent cases can pass for the wrong reason. The swap fixture also saves keys that disagree with their revision and never checks that the replacement is readable as a live snapshot.
**Fix:** Give each key a distinct 20-digit prefix and the exact revision suffix. Keep only the intended defect in each negative fixture. Verify the new tree survives a full collection after the swap.

## Warnings

### WR-01: Ordinary large npm packages exceed the diagnostic output limit

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/platform/npm-source.ts:64-75,141-149`
**Issue:** The runner in `extensions/pi-claude-marketplace/platform/package-manager.ts:98-122` captures only 65,536 bytes per stream. The installed npm CLI includes one files-array record per package member in pack JSON. A valid package with around a thousand small files can exceed this cap and fail as an invalid npm source before extraction.
**Fix:** Give pack a separate bounded protocol capture or stream its result while retaining only the necessary metadata. Keep rejection of truly truncated JSON. Test a valid result larger than 64 KiB.

---

_Reviewed: 2026-12-30T16:11:03Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
