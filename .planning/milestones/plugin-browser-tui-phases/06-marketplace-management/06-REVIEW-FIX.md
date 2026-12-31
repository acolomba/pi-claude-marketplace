---
phase: 06-marketplace-management
fixed_at: 2026-12-28T13:05:35Z
review_path: .planning/phases/06-marketplace-management/06-REVIEW.md
iteration: 3
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 6 code review fixes

The third pass addressed seven blockers and one warning in [the review](06-REVIEW.md). Each fix has its own commit. All eight behavior changes still need human verification.

## Fixed Issues

### CR-14: Hosted errors expose query credentials in Add and Update messages

**Commit:** 8c91dd617

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts`, `extensions/pi-claude-marketplace/platform/hosted-manifest-fetch.ts`, `extensions/pi-claude-marketplace/shared/errors.ts`, `extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts`, `extensions/pi-claude-marketplace/shared/redact-credentials.ts`, `features/marketplace/hosted-source-update.feature`, `test/edge/browser/market-outcome.test.ts`, `test/orchestrators/marketplace/update.test.ts`, `test/shared/redact-credentials.test.ts`

The request URL now loses query values before the status and HTTP explanation are built. The same masking covers hosted Add, named Update and bulk Update. Regression tests use a quote in the path, a second question mark in the token and a fragment that the request omits.

### CR-15: An extra slash in the source exposes a password even when Add is refused

**Commit:** 4437db8de

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts`, `features/plugin/tui/add-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/marketplace-source.test.ts`, `test/edge/browser/plugin-browser.test.ts`

An ambiguous remote address with possible user information now displays `[redacted source]`. The original stays in the field. Progress and Messages tests cover three and four slashes. AD11-slash exercises the refused Add in Pi.

### CR-16: Retry treats a Git repository and a hosted catalog as the same source

**Commit:** 24061a8dd

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/domain/source.ts`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `features/plugin/tui/add-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-command.test.ts`, `test/edge/browser/retry.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`

Retry and the locked checks now use source kind, repository and ref. GitHub aliases share the typed comparison. Hosted catalogs stay distinct from Git URLs, and relative paths keep their recorded root. AD8-alias checks that Retry skips a repository already added under its short name.

### CR-17: Named autoupdate changes a replacement declaration when the state record is unchanged

**Commit:** 570338c07

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `extensions/pi-claude-marketplace/edge/browser/market-forms.ts`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `extensions/pi-claude-marketplace/edge/browser/retry.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-command.test.ts`, `test/edge/browser/market-forms.test.ts`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/browser/retry.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`, `test/orchestrators/marketplace/autoupdate.test.ts`

The browser stores a digest of each configuration’s declared source. Retry compares the selected layer, and the locked handler checks its loaded value before writing. AU6-declaration changes only the configuration. The transaction tests cover both Base and Local.

### CR-18: Removal can delete a new marketplace's data after releasing the scope lock

**Commit:** 9930cffa2

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts`, `test/orchestrators/marketplace/remove.test.ts`

After saving state, removal cleans the approved data and checkout before releasing the scope lock. A missing record leaves the data alone. Cache invalidation runs after release, and plugin clone collection still takes a fresh lock. The regression test adds a new marketplace with the same name during invalidation and verifies its file survives.

### CR-19: A now-unreadable configuration is treated as an empty layer during removal

**Commit:** 4250991ec

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts`, `test/orchestrators/marketplace/remove.test.ts`

Confirmed removal now checks both files after the uninstall cascade and rechecks each file before changing it. An invalid file or an expanded sweep leaves the marketplace registered and reports completed uninstalls. Missing files and narrower sweeps remain valid. The typed command keeps its existing handling of invalid non-target layers.

### CR-20: Valid marketplace names cannot be managed through the browser

**Commit:** bbab4d136

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-command.test.ts`, `test/edge/browser/shown-command.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`

Named marketplace actions and Messages quote one argument using the parser’s quote rules. The handler still refuses empty names, leading flags, controls and bidirectional formatting characters. AU1-quoted checks a two-word name in Pi. Parser tests include both kinds of quote and `@`.

### WR-10: Marketplace results discard staging and MCP configuration warnings

**Commit:** 13db4b669

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `docs/interactive-tui-harness.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `features/plugin/tui/update-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-case-proof.mjs`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-outcome.test.ts`

The browser keeps diagnostic and MCP notices in emission order after the operation’s causes, using the same redaction and preserving the result and Retry flags. MU5-notices updates a plugin with a real staging warning and a commented MCP configuration. Both MCP implementations show the dropped field and the file notice.

## Verification

Every implementation commit passed the repository hooks in the isolated worktree. The checks covered type checking, lint, Fallow, formatting, feature checks, unpaired tests and direct coverage for the staged pairs.

- The focused adapter run covered Add, autoupdate, Update, Remove and hosted sources. All 106 scenarios and 1,940 steps passed. The isolated test copy matched the final content of all 40 changed files.
- AD11-slash, AD8-alias, AU6-declaration, AU1-quoted and MU5-notices each failed at the intended assertion with the injected fault and passed on a clean run. MU5-notices passed both profiles. The evidence audit counted 486 adapter and 23 built-in results. All six audit self-tests passed.
- The removal transaction tests reproduced the race and both configuration changes before the fixes. These tests change the files inside the command's callbacks, which a terminal scenario cannot target.
- The inventory contains 474 cases and 7,594 distinct folders including the 16 restored siblings.
- Both terminal smoke tests, 277 shared scenarios and 39 comparison self-tests passed. The five new cases matched all 106 transitions across ten dark terminal comparisons at 120×40 and 60×20.

The phase workflow still owns the complete comparison matrix, full production fault and clean runs, and `npm run check` on the combined checkout.

## Decisions to revisit

- Cleanup holds the scope lock until deletion finishes. This keeps a new Add from reusing the paths and avoids leaving temporary copies. A large checkout can hold the lock longer.
- A named autoupdate compares the selected configuration's declared source text exactly. Rewriting the same source under a different spelling requires a fresh selection. Retry of Add still accepts equivalent GitHub spellings.
- The two configuration writes remain separate atomic operations. The new checks catch changes during the cascade and before each write. An external editor can still change a file between the two writes.
