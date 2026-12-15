---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Codebase Concerns

**Analysis Date:** 2026-12-15

## Tech Debt

**`.planning/` markdown has no automated formatting or lint gate:**
- Issue: `.pre-commit-config.yaml` excludes `.planning/` from `mdformat` and `markdownlint-cli2` (`exclude: ^(test/fixtures/|test/bridges/_fixtures/|\.planning/)`), and also from the smartquote/dash/ligature fixers. `npm run format:check` globs only `{extensions,features,rule-packs,test}/**/*.{js,json,ts}`, `scripts/**/*.mjs`, and a few root files, so Prettier never touches `.planning/`.
- Files: `.pre-commit-config.yaml`, `.planning/codebase/*.md`, `.planning/BACKLOG.md`, all phase/plan artifacts under `.planning/`
- Impact: generated docs are point-in-time snapshots with no verification loop. They drift silently as code lands.
- Fix approach: none proposed; a periodic `/gsd-map-codebase` re-run is the only refresh.

**`fallow` production scoping leaves `test/` and `scripts/` outside the dead-code classes:**
- Issue: `.fallowrc.json` sets `production: { deadCode: true, health: false, dupes: false }`, so the first `fallow dead-code` run reads only the production entry graph. The second run, `fallow dead-code --no-production --circular-deps --re-export-cycles`, carries the two cycle classes across `test/` and `scripts/` and nothing else.
- Files: `.fallowrc.json`, `package.json` (`fallow` script)
- Impact: an unused file or an unused export under `test/` or `scripts/` is reported by no fallow run. Boundary, coverage, and cycle enforcement are unaffected, and an export that only a test uses is reported as dead in production code.
- Fix approach: none; documented trade-off (see CONVENTIONS.md, Fallow). Re-read `.fallowrc.json` `production` before relying on it.

**Rule pack `rule-packs/architecture.json` has known gaps:**
- Issue: the pack enforces output discipline (`no-stdio`, `no-console`, `debug-log-console-error-only`) and import chokepoints (`write-file-atomic-chokepoint`, `no-network-modules`, `fetch-chokepoint`). It does not catch a dynamic `import()` of a banned module or an aliased `fetch` (`const f = fetch; f(...)`).
- Files: `rule-packs/architecture.json`
- Impact: a new network or atomic-write path can bypass the pack by either route with no gate reporting it.
- Fix approach: both need a fallow capability or an ESLint selector.

**`npm run fallow` empty-glob check depends on fallow's WARN text:**
- Issue: the `fallow` script in `package.json` runs `fallow rule-pack test --quiet 2>&1 | grep 'WARN.*rule pack'` and fails when it matches, to catch a rule whose `files` glob matches nothing. It relies on the exact warning wording.
- Files: `package.json` (`fallow` script), `rule-packs/architecture.json`
- Impact: if a fallow upgrade rewords the warning, the check passes vacuously and a dead rule goes unnoticed.
- Fix approach: after every fallow upgrade, re-prove the check against a deliberately empty glob (do not commit the control); see the fallow upgrade checklist.

**`write-file-atomic` has excluded direct callers:**
- Issue: `write-file-atomic-chokepoint` excludes `shared/atomic-json.ts` (the chokepoint) plus `bridges/mcp/stage.ts` and `orchestrators/plugin/prune-rollback.ts`, which restore saved bytes on rollback and import `write-file-atomic` directly.
- Files: `extensions/pi-claude-marketplace/bridges/mcp/stage.ts`, `extensions/pi-claude-marketplace/orchestrators/plugin/prune-rollback.ts`
- Impact: NFR-1 atomicity is enforced by convention in these files; any new exclusion widens the hole silently.
- Fix approach: add no caller to the list. Route new writes through `atomicWriteJson` or `atomicWriteText`.

**D-v1.0-01-11 ledger path lists in `eslint.config.js` are literal and fail open on rename:**
- Issue: `PLUGIN_LEDGERS` and `MARKETPLACE_LEDGERS` (`eslint.config.js`, BLOCK C) are hand-written file paths feeding `import-x/no-restricted-paths` zones. Renaming or splitting a ledger leaves a stale entry and the zone stops covering it, with no error.
- Files: `eslint.config.js`
- Impact: the plugin/marketplace ledger separation silently stops being enforced for the renamed file.
- Fix approach: when renaming a ledger, update the lists in the same change; a path-existence assertion in a gate test would close the gap.

## Known Bugs / Silent-Failure Surfaces

**Hook dispatch failures are silent by design (`dispatch-exec.ts`):**
- Symptoms: a hook command that is missing (ENOENT), a `CLAUDE_PLUGIN_DATA` path failing the NFR-10 containment assert, or stdout/stderr over the caps resolves to `{ kind: "noop" }` with only a `hookDebugLog` trace. Nothing reaches `ctx.ui.notify`.
- Files: `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts` (never-throws contract in the file header; `STDOUT_MAX_BYTES` 1 MB, `STDERR_MAX_BYTES` 64 KB)
- Trigger: spawn-time error, output overflow, or EPIPE on stdin write of a fast-exiting child
- Workaround: `hookDebugLog` output is the only trace. This is the largest silent-failure surface in the codebase.

**Orchestrated-mode install failures lose rollback detail across the outcome boundary:**
- Symptoms: `classifyInstallFailure` (`extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts`, called from `orchestrators/plugin/install-flow-results.ts`) collapses every failure to `{ status: "failed", error, cause }`. Per-phase `RollbackPartial[]` children (from `transaction/phase-ledger.ts`) attached to `PluginFailedMessage` in the standalone path are dropped.
- Trigger: any install driven through a cascade (reconcile install/update, bulk `import`) that fails mid-ledger
- Impact: reconcile- or import-driven failures render a bare `(failed)` row where `/claude:plugin install` shows rollback detail.

**A symlinked `cache/` directory sends the completion cache files outside the scope (T-01-02 of the plugin-search milestone, medium, open):**
- Symptoms: `pluginCacheFile` refuses a symlink at `cache/plugins/` but follows one at `cache/`, because its `assertPathInside` check starts its walk at the cache directory and does not check that directory itself. `marketplaceNamesCacheFile` is a plain path in the same directory with no check.
- Files: `extensions/pi-claude-marketplace/persistence/locations.ts` (`pluginCacheFile`, `marketplaceNamesCacheFile`), `extensions/pi-claude-marketplace/shared/completion-cache.ts`
- Trigger: a writer of the extension root plants the link. For the project scope, that root is `<cwd>/.pi/pi-claude-marketplace/`, so a cloned repository can ship the link with a `state.json`.
- Impact: tab completion rebuilds a marketplace's plugin list and writes `plugins/<marketplace>.json` through the link, outside the scope (`getPluginIndex`, called from `edge/completions/data.ts`). `dropMarketplaceCache` deletes the same file through the link, and `invalidateMarketplaceNames` deletes `marketplace-names.json`. The direct callers of the two drops are `orchestrators/marketplace/{add,update,remove}.ts` (the settle step of every marketplace add, a marketplace update that changed the catalog, and the cleanup step of every marketplace removal), `orchestrators/plugin/install-flow-results.ts`, `orchestrators/plugin/uninstall.ts`, `orchestrators/plugin/update-swap.ts`, and `orchestrators/reset/reset.ts`. So every command that runs one of these steps reaches the files: `install`, `uninstall`, `update`, the marketplace commands, `apply`, a load with `autoapply` on in a trusted project, `import`, `bootstrap`, and the background autoupdate pass. `reset` drops the files only after its sweep has removed the extension root, link included, so it deletes nothing outside. Each call reaches one file under the link target. D-PS-10 removed the search's part of this risk: a search writes no file.
- Fix approach: none accepted yet. Either the operator accepts the risk, or the cache getters start the containment walk at the extension root, and `marketplaceNamesCacheFile` gets the same check. That changes a pattern that the cache paths share. It covers the write and the deletes, because all of them take their path from these getters. Sources: `.planning/phases/01-*/01-SECURITY.md` (T-01-02), `.planning/phases/03-filters-limit-and-speed/03-SECURITY.md`, and `.planning/phases/04-documentation/04-SECURITY.md` (F-04-01).

## Reconciliation Model Limits

**`apply` is config-to-record and record-to-catalog, not a deep diff against disk:**
- Problem: `applyReconcile` (`extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`) diffs declared config against `state.json` records. It does not re-verify that recorded artifacts exist on disk.
- Files: `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `orchestrators/reconcile/plan.ts`
- Impact: an artifact deleted underneath an intact record is not detected or repaired by `/claude:plugin apply` or `/reload`.
- Fix approach: `/claude:plugin reset` deletes the derived files of a scope and rebuilds them from its config (D-NBC-01), so it repairs an artifact deleted under an intact record. `apply` itself still does not detect one.

## CI Coverage Gaps

**Staged deletions of build inputs do not trigger the commit hook (accepted):**
- Issue: the `npm-check` hook in `.pre-commit-config.yaml` runs only when a staged file matches its `files:` pattern; a pure deletion of a build input (for example a file under `extensions/` or `rule-packs/`) does not run `npm run check:commit`.
- Impact: a deletion that breaks an import or a pair is caught only by PR CI. Accepted by the operator.
- Note: `docs/output-catalog.md` and `docs/json-output.md` are listed in both the CI `paths` build inputs (`.github/workflows/ci.yml`) and the hook pattern, because tests under `test/architecture/` read them. An edit to either one runs the checks. Other `docs/**` files remain outside the build inputs.

## Open Backlog Items (from `.planning/BACKLOG.md`)

**UAT-02 - reconcile cascade invisible on `/reload` (host TUI limitation, open):**
- `@earendil-works/pi-coding-agent`'s `handleReloadCommand` calls `rebuildChatFromMessages()` after `session.reload()`, erasing any `ctx.ui.notify` output emitted during reload, including the reconcile cascade (RECON-04). Not our code; no upstream issue filed per operator decision. Workaround: run `/claude:plugin pending` before reload, or `list` after.

---

*Concerns audit: 2026-12-15*
