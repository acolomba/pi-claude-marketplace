---
last_mapped_commit: 5960d1c02ed242faa6accd4c1ff5da8c84f2accd
last_mapped_at: 2026-10-05
---
# Codebase Concerns

**Analysis Date:** 2026-12-27

## Tech Debt

**`.planning/` markdown has no automated formatting or lint gate:**
- Issue: `.pre-commit-config.yaml` excludes `.planning/` from `mdformat` and `markdownlint-cli2` (`exclude: ^(test/fixtures/|test/bridges/_fixtures/|docs/parity/|\.planning/)`), and also from the smartquote/dash/ligature fixers. `npm run format:check` globs only `{extensions,features,parity,rule-packs,test}/**/*.{js,json,ts}`, `scripts/**/*.{json,mjs}`, and a few root files, so Prettier never touches `.planning/`.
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
- Fix approach: add no caller to the list. Route new writes through `atomicWriteJson` or `atomicWriteText`, through `atomicWriteSecretJson` for a file that holds secrets, or through `writeCacheJson` for a file that can be rebuilt.

**The temporary name of an atomic write can be computed, and the write follows a link there:**
- Issue: `write-file-atomic` opens `<file>.<number>` in the target folder with the flag `w`, which follows a link. The number is a hash of the module's path, the process ID, the thread ID, and a counter. The path checks (NFR-10) see the final name only. So a link planted at that name sends the write outside the scope.
- Files: `extensions/pi-claude-marketplace/shared/atomic-json.ts` (`atomicWriteJson`, `atomicWriteSecretJson`, `atomicWriteText`), and the rollback paths `extensions/pi-claude-marketplace/bridges/mcp/stage.ts` and `extensions/pi-claude-marketplace/orchestrators/plugin/prune-rollback.ts`
- Impact: every file that these write, `state.json` included. A project can ship such links, but whoever makes them must guess the install path and the process ID. The security audit of the status cache reproduced it for `state.json` with `marketplace add` (06-SECURITY.md, F-06-02). The status cache no longer has this: `writeCacheJson` uses a random name. For `atomicWriteSecretJson`, a link at that name would send the user's plugin secrets to another place. Its file stands in the user's Pi folder, and whoever can make a link there can also load code into Pi (D-PO4-01).
- Fix approach: write to a name with random parts, opened with `wx`, then rename. Keep what these files need from the library: the flush, the owner and the mode, and a target that is a link. Open as ATOMICTMP-01 in `.planning/BACKLOG.md`.

**D-v1.0-01-11 ledger path lists in `eslint.config.js` are literal and fail open on rename:**
- Issue: `PLUGIN_LEDGERS` and `MARKETPLACE_LEDGERS` (`eslint.config.js`, BLOCK C) are hand-written file paths feeding `import-x/no-restricted-paths` zones. Renaming or splitting a ledger leaves a stale entry and the zone stops covering it, with no error.
- Files: `eslint.config.js`
- Impact: the plugin/marketplace ledger separation silently stops being enforced for the renamed file.
- Fix approach: when renaming a ledger, update the lists in the same change; a path-existence assertion in a gate test would close the gap.

## Known Bugs / Silent-Failure Surfaces

**Some hook failures show no notice:**
- Symptoms: a hook that fails shows a `hook error:` notice (D-PG5-10, D-PG5-11). These failures leave only a `hookDebugLog` line: a command hook that its own timeout ends, a background (`async`) hook, and any hook on `SessionEnd`, `StopFailure` or `Notification`. A failed `PostCompact` hook gets no notice either, but the line after `/compact` reports it.
- Files: under `extensions/pi-claude-marketplace/bridges/hooks/`, `dispatch.ts` (`showsFailures`), `dispatch-exec.ts` (the timeout), `settle.ts`, `idle-notification.ts` and `async-rewake/registry.ts`
- Impact: the plugin's author sees nothing unless Pi starts with `PI_CLAUDE_MARKETPLACE_DEBUG=1`. A command hook with `onFailure: "block"` blocks after its timeout too, on the events that can block.

**Orchestrated-mode install failures lose rollback detail across the outcome boundary:**
- Symptoms: `classifyInstallFailure` (`extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts`, called from `orchestrators/plugin/install-flow-results.ts`) collapses every failure to `{ status: "failed", error, cause }`. Per-phase `RollbackPartial[]` children (from `transaction/phase-ledger.ts`) attached to `PluginFailedMessage` in the standalone path are dropped.
- Trigger: any install driven through a cascade (reconcile install/update, bulk `import`) that fails mid-ledger
- Impact: reconcile- or import-driven failures render a bare `(failed)` row where `/claude:plugin install` shows rollback detail.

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
- Note: `docs/output-catalog.md` and `docs/json-output.md` are listed in both the CI `paths` build inputs (`.github/workflows/ci.yml`) and the hook pattern, because tests under `test/architecture/` read them. An edit to either one runs the checks. `parity/**` and `docs/parity/**` are in both lists too, because `npm run check:parity` reads them. The other files under `docs/` are no build inputs.

**A merge that changes only a planning file does not run the parity gate (accepted, D-CPL1-07):**
- Issue: `npm run check:parity` reads `.planning/PROJECT.md` and `.planning/REQUIREMENTS.md`. A commit that changes one of them runs the gate through the `parity` hook. A merge runs no pre-commit hook, the two files are no build inputs of CI, and the Lint workflow skips the `parity` hook. So a merge that changes only these two files does not run the gate.
- Impact: a row of the ledger can be untrue on the branch, for example when the merge checks off the requirement of an `open` row. The next commit or pull request that runs the gate finds the fault.
- Note: the two files stay out of the build inputs, because every planning commit would then run the whole commit check. Run `npm run check:parity` after such a merge.

## Open Backlog Items (from `.planning/BACKLOG.md`)

**UAT-02 - reconcile cascade invisible on `/reload` (host TUI limitation, open):**
- `@earendil-works/pi-coding-agent`'s `handleReloadCommand` calls `rebuildChatFromMessages()` after `session.reload()`, erasing any `ctx.ui.notify` output emitted during reload, including the reconcile cascade (RECON-04). Not our code; no upstream issue filed per operator decision. Workaround: run `/claude:plugin pending` before reload, or `list` after.

---

*Concerns audit: 2026-12-27*
