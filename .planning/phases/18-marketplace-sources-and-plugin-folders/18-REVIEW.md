---
phase: 18-marketplace-sources-and-plugin-folders
reviewed: 2026-12-30T22:50:42Z
depth: standard
files_reviewed: 72
files_reviewed_list:
  - extensions/pi-claude-marketplace/domain/clone-key.ts
  - extensions/pi-claude-marketplace/domain/source-identity.ts
  - extensions/pi-claude-marketplace/domain/source.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/import/headers.ts
  - extensions/pi-claude-marketplace/orchestrators/import/marketplaces.ts
  - extensions/pi-claude-marketplace/orchestrators/import/settings.ts
  - extensions/pi-claude-marketplace/orchestrators/import/types.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/submodule-step.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/persistence/config-write-back.ts
  - extensions/pi-claude-marketplace/persistence/secrets-io.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/git-process.ts
  - extensions/pi-claude-marketplace/platform/git.ts
  - extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts
  - extensions/pi-claude-marketplace/platform/source-command.ts
  - features/marketplace/add.feature
  - features/marketplace/help.feature
  - features/marketplace/hosted-source-update.feature
  - features/marketplace/market-alias.feature
  - features/marketplace/sparse-checkout.feature
  - features/marketplace/usage-errors.feature
  - features/plugin/import.feature
  - features/plugin/state-generation-refusal.feature
  - features/step_definitions/git-host.steps.ts
  - parity/commands.json
  - parity/marketplaces.json
  - parity/settings-and-variables.json
  - test/architecture/flag-catalog-drift.test.ts
  - test/domain/clone-key.test.ts
  - test/domain/source-identity.test.ts
  - test/domain/source.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/handlers/marketplace/add.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/import/headers.test.ts
  - test/orchestrators/import/marketplaces.test.ts
  - test/orchestrators/import/settings.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/background-pass.test.ts
  - test/orchestrators/marketplace/clone-shape.test.ts
  - test/orchestrators/marketplace/clone-swap.test.ts
  - test/orchestrators/marketplace/hosted-catalog.test.ts
  - test/orchestrators/marketplace/submodule-step.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/persistence/config-write-back.test.ts
  - test/persistence/secrets-io.test.ts
  - test/platform/git-process.test.ts
  - test/platform/git.test.ts
  - test/platform/hosted-manifest-fetch.test.ts
  - test/platform/source-command.test.ts
findings:
  critical: 7
  warning: 2
  info: 0
  total: 9
  necessity: 0
status: issues_found
---

# Phase 18 Code Review Report

**Reviewed:** 2026-12-30T22:50:42Z
**Depth:** standard
**Files Reviewed:** 72
**Status:** issues_found

## Summary

I reviewed the working tree against `84f02bac5` in extensions, features, test and parity. The most serious issue is that a local catalog URL can inherit a different host's header helper. Recovery and cache paths also lose the distinction between a complete repository and a selected catalog or sparse checkout. This was a static review. The phase runner owns the checks. I treated D-CPL18-01 and D-CPL18-02 as settled and kept credentials limited to catalog requests.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A local URL can inherit another host's credential helper

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/persistence/config-io.ts:46-49`, `extensions/pi-claude-marketplace/persistence/config-merge.ts:113-115`, `extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts:106-136`
**Issue:** The local layer can replace a base marketplace URL and omit options. The shallow merge retains the base helper. Apply then runs that command and sends its output to the local URL, even across origins. Redirect protection never sees this change of destination. The same merge can select the wrong inline catalog or git path. The write-back cleanup covers only edits to a single file.
**Fix:** Merge the source and its options as one declaration while retaining the existing autoupdate inheritance. Add a test with two origins and assert that the local URL receives no base credentials and that the base helper never runs.

### CR-02: A malformed response can expose a credential in the error chain

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/hosted-catalog.ts:149-154,181-187`, `extensions/pi-claude-marketplace/domain/manifest.ts:228-235`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1573-1582`
**Issue:** The fetch wrapper sanitizes transport failures. A server can also return a successful HTTP response with a diagnostic body that quotes a request header. JSON parsing then runs outside that wrapper. The manifest reader includes the parser's excerpt in its message and keeps the original cause, which import and refresh can display.
**Fix:** For authenticated catalog reads, replace parse errors and their causes with a generic typed parse failure before rendering. Keep the unparseable classification. Test a successful HTTP response with malformed text containing a synthetic header marker and check both messages and causes.

### CR-03: Import modifies credentials before the target scope accepts the operation

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1945-1976`, `extensions/pi-claude-marketplace/orchestrators/import/headers.ts:24-31`
**Issue:** A project import replaces the user secrets entry before attempting the project read lock. With another process holding that lock, import reports a lock failure but the existing project catalog will now use the replacement credential. An unreadable project state has the same effect. A held user lock in the header step also bypasses the normal lock-held outcome.
**Fix:** Separate extraction of the safe plan from the credential write. Complete the target read pass first, handle lock failures consistently and save under the user lock only for accepted declarations. Verify the previous secrets file stays byte-identical when the project lock is held.

### CR-04: One unsupported header source cancels unrelated imports

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/import/marketplaces.ts:39-48,72-79`, `extensions/pi-claude-marketplace/orchestrators/import/headers.ts:14-22`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1947-1956`
**Issue:** The planner checks the header object but accepts a URL that the parser classifies as git or unknown. For example, an extensionless HTTPS address with headers passes planning. The header step throws for the entire scope, so a valid file marketplace alongside it is skipped with a misleading state-read diagnostic.
**Fix:** Check the source kind when mapping each declaration that requests headers or a helper. Report only the unsupported entry as unmappable and continue with the others. Cover a mixed settings file.

### CR-05: Sparse marketplace files populate a full plugin cache key

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts:1169-1197,1257-1288`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:1428-1438`
**Issue:** After add, the same-repository seed copies a sparse checkout, including its git metadata, into a normal URL or commit cache key. A git-subdir plugin outside the selected directories then finds a warm cache missing its files. The same key is shared by other marketplaces using the repository. The new tag-copy key does not cover this separate cache.
**Fix:** Skip same-repository seeding for sparse marketplace checkouts. Exercise a marketplace that checks out only its catalog and offers a git-subdir plugin elsewhere in the repository. Installing it should materialize a complete plugin checkout.

### CR-06: Reset loses source options when recovering missing config

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/persistence/state-io.ts:577-584`, `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts:56-60,123-127,215-227`, `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:364-372`
**Issue:** Reset accepts current state and recreates a missing base config using only the source's raw string. An inline catalog becomes a network request for settings.invalid. A custom git catalog can silently switch to the default catalog, and an authenticated one loses its marker and helper. The sweep then removes the previous installation before rebuilding.
**Fix:** Preserve validated nonliteral options from current records through the reset projection. Keep earlier text-only records compatible. Exercise reset without a base config for an inline catalog and a custom git catalog.

### CR-07: An invalid marketplace field can throw while parsing a plugin entry

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/domain/source.ts:74-86,594-599,759-765,793-796`, `extensions/pi-claude-marketplace/domain/components/plugin.ts:78-81,321-330`, `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:1559-1563`
**Issue:** Plugin source objects can carry arbitrary fields. An otherwise parsed object with kind github, raw acme/tools and path ../bad now reaches the throwing marketplace option validator. This breaks both parsers' no-throw contract. Info parses the object even before checking the entry defect.
**Fix:** Validate stored marketplace options at the persistence boundary and keep the shared parser nonthrowing. Return an unknown source for invalid options or ignore marketplace-only fields on plugin entries. Add a regression case for the object form.

## Warnings

### WR-01: Standalone reuse ignores the target declaration's options

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:655-681`
**Issue:** The record match checks the requested options. The comparison against the target config then checks only the source text. After a manual change to sparse paths, re-adding the old selection reports unchanged even though the next apply will replace it.
**Fix:** Compare the target declaration's options to the requested options alongside the normalized source. Cover an intact record with a conflicting layer declaration.

### WR-02: Duplicate URLs silently overwrite an earlier credential

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/import/headers.ts:13-26`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1857-1874`
**Issue:** Two entries in one scope with the same fragment-free URL and different headers collapse into one map entry. The last header set wins before import decides which marketplace to reuse. The first declaration may therefore request a catalog with the second declaration's credentials.
**Fix:** Coalesce identical values and reject conflicting declarations for the same storage key with a diagnostic that includes no header values. Preserve the previous secret on conflict.

---

_Reviewed: 2026-12-30T22:50:42Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
