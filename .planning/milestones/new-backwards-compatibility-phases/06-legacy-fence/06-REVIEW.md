---
phase: 06-legacy-fence
reviewed: 2026-12-07T18:06:35Z
depth: standard
files_reviewed: 52
files_reviewed_list:
  - docs/dependency-resolution.md
  - docs/env-vars.md
  - docs/mcp-compatibility.md
  - docs/output-catalog.md
  - docs/workflows-compatibility.md
  - eslint.config.js
  - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/mcp/marker.ts
  - extensions/pi-claude-marketplace/bridges/workflows/stage.ts
  - extensions/pi-claude-marketplace/bridges/workflows/unstage.ts
  - extensions/pi-claude-marketplace/domain/mcp-server-features.ts
  - extensions/pi-claude-marketplace/domain/version.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/orchestrators/types.ts
  - extensions/pi-claude-marketplace/persistence/locations.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-mcp.ts
  - extensions/pi-claude-marketplace/shared/session-env.ts
  - features/lib/earlier-version-state.ts
  - features/lib/mcp-server-files.ts
  - features/marketplace/url-source-update.feature
  - features/mcp-server/configuration.feature
  - features/mcp-server/lifecycle.feature
  - features/plugin/git-source-update.feature
  - features/plugin/update-dependencies.feature
  - features/step_definitions/companion.steps.ts
  - features/step_definitions/marketplace/publishing.steps.ts
  - features/step_definitions/mcp-server/lifecycle.steps.ts
  - features/support/world.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/workflows/stage.test.ts
  - test/bridges/workflows/unstage.test.ts
  - test/domain/version.test.ts
  - test/orchestrators/marketplace/clone-swap.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/reset/legacy/former-workflows.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/orchestrators/reset/sweep-removals.test.ts
  - test/persistence/locations.test.ts
  - test/persistence/state-io.test.ts
  - test/shared/session-env.test.ts
findings:
  critical: 2
  warning: 3
  info: 4
  total: 9
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-07T18:06:35Z
**Depth:** standard
**Files Reviewed:** 52
**Status:** issues_found

## Summary

Scope: `git diff 0852c7d4 HEAD -- extensions eslint.config.js features scripts docs test`. I read every production, lint, harness, and docs change. Of the test changes, I read the deletions and the ones that touch a removed branch (registry, workflows stage/unstage, version, clone-swap, marketplace update, state-io, locations, session-env, reset legacy). `scripts/` has no change. I probed the new `local/no-legacy-name` rule with `eslint --stdin` against a real filename. It catches imports, re-exports, `import()`, `import("x").T`, string literals, template text, and identifiers as it claims.

Most removals are clean and fail closed. A missing `lastSuccessfulManifest` and a string marketplace source both fail `loadState` with a schema or source error, after the generation check, so an earlier-release file still gets `StateGenerationError` and the reset remedy. Moving the former-workflows path into `reset/legacy/` keeps the NFR-10 checks, and the reset tests cover symlinks, unsafe names, directories, and stop-at-first-failure.

Two removals are not dead code:

1. **Directory pin (CR-01).** Dropping `versionNamesCommit` from `unchangedDirectoryPin` creates a state that commands in this release can reach. `update` then calls the plugin up to date, while `list` calls it upgradable and `pending`/load show a move. `apply` can never clear that move. The phase's own new scenario creates this state.
2. **CLAUDE_PROJECT_DIR tail guard (CR-02).** The guard protected `mcp.json` entries from before 0.20.0. Those entries stay on disk until reset, and pi-mcp-adapter (and Pi's built-in MCP) read them whatever generation `state.json` has. So the RMV-06 premise ("only a generation-4 scope reaches this code") does not hold for this guard.

The fence also has three exemptions that cover files holding no fenced name.

## Critical Issues

### CR-01: A plugin-directory plugin installed unpinned and later pinned at the same commit stays "upgradable" and "pending" forever, but `update` and `apply` never move it

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts:1111` (with `orchestrators/plugin/list-installed-row.ts:140`, `orchestrators/reconcile/convergence.ts:380` and `:412`)
**Issue:** `unchangedDirectoryPin` used to require `versionNamesCommit(record.version, pin)`. The phase removed that check as GV-02 legacy. A current record can still reach the state that check guarded. The new scenario in `features/plugin/git-source-update.feature:347` gets there with current commands only: install `dirp@anthropic-plugin-directory` while the catalog lists it unpinned (record `version: "1.0.0"`, `resolvedSha: <HEAD>`), then the catalog pins the same commit. Now:
- `update` returns `unchanged` because `pin === record.resolvedSha` (line 1111), so the record keeps `1.0.0`.
- `list` compares `isSameVersion("1.0.0", declaredVersionWithPin("1.0.0", …))`, which is `isSameVersion("1.0.0", "1.0.0-0123456789ab")`, and that is `false`. I checked this with a node one-liner against `domain/version.ts`. The row says upgradable.
- `planConvergence`: `coldGitOffer` (line 380) and `gitOffer` (`isSameRevision`, line 412) both see a version change at the same commit and offer a move. `apply` runs it through `CONVERGE_MATERIALIZATION` (`skipSameRevision: true`), which goes back into `unchangedDirectoryPin` and changes nothing. So every load prints the pending block with the `/claude:plugin apply` trailer, and `apply` never clears it.

Before the change, the first `update` or `apply` moved the record once to `1.0.0-<pin12>`, and every surface then agreed. The new scenario checks only `update`'s result, so it does not catch the loop.
**Fix:** Make the three surfaces read the same rule. Either:
1. Bring back the one-time move under a current name and reason, not GV-02. For example:
   ```ts
   // GV-01: a record installed while the catalog listed the plugin unpinned
   // lacks the pin in its version; it moves once to the pinned form, so list
   // and pending, which compare version strings, agree with update.
   if (!options.policy.skipSameRevision || pin === undefined || pin !== record.resolvedSha ||
       !record.version.includes(pin.slice(0, 12))) {
     return undefined;
   }
   ```
2. Or apply the same "pin equals `resolvedSha`" short-circuit in `upgradeCandidate` (list), `coldGitOffer`, and `gitOffer` before the version comparison.

In both cases, extend the `git-source-update.feature` scenario with `list` (not upgradable) and `pending` (nothing to apply) assertions that fail on the current tree.

### CR-02: Removing the partial-marker tail guard re-exposes withheld credentials through `mcp.json` entries from before 0.20.0, which stay until reset

**File:** `extensions/pi-claude-marketplace/shared/session-env.ts:123` (docs: `docs/mcp-compatibility.md:601`, `docs/env-vars.md:11`)
**Issue:** The removed `PARTIAL_MARKER_TAIL` guard was added in 0.20.0 (`94160614`), the release that moved plugin servers into `mcp-adapter.json`. Its own comment at the base says what it protected: "legacy `mcp.json` entries an earlier release wrote, which stay until `/claude:plugin reset` removes them (RMV-03)". The AMIG-01 move is gone (no `orchestrators/reconcile/mcp-migration`; only `reset/legacy/mcp-json.ts` reads that file). So a user who goes straight from a release before 0.20.0 to this one keeps unescaped user-scope entries in `~/.pi/agent/mcp.json` until they run reset. `state.json` generation gating does not stop pi-mcp-adapter: it reads Pi's `mcp.json` files by default (`docs/mcp-compatibility.md:197`), and so does Pi's built-in MCP (`:235`, `:260`). `applyMcpAdapterEnv` runs at every load and `session_start` whatever generation the scope has. Now a cwd that ends in `$`, `{`, `$e`, `{en`, and so on is exported, and an old entry such as `${CLAUDE_PROJECT_DIR}env:GITHUB_TOKEN}` in a remote server's `headers` expands into `{env:GITHUB_TOKEN}`. The server then receives the credential. CONTEXT's premise for RMV-06 ("a branch that only an earlier release's file can reach is dead") does not hold here: the file is live input to a third-party reader, not to this extension's loader. The new doc sentence at `mcp-compatibility.md:601` ("the split token … keeps the plugin text … from completing that ending") is false for those entries. Exploiting this needs a malicious or unlucky plugin entry and an unusual cwd name, but it reverses a defense that this same milestone kept on purpose.
**Fix:** Restore the guard (revert `9102faa0`, the `session-env.test.ts` and `index.ts` hunks, and the `@adapter-only` outline rows that expect the export) and keep its comment. If you want it gone, remove it only when the files it guards can no longer exist. For example, `reset` could be forced before Pi's MCP readers run, or the guard could apply only while either scope's `mcp.json` holds an `_piClaudeMarketplace` entry. `shared/` cannot import `reset/legacy/`, so that check would need to be a small leaf reader. Revert the doc sentences at `mcp-compatibility.md:601` and `env-vars.md:11` together with the code.

## Warnings

### WR-01: The fence exempts three files that hold no fenced name, so it is open there for no reason

**File:** `eslint.config.js:825`, `:827`, `:829`
**Issue:** `features/lib/earlier-version-state.ts`, `features/step_definitions/plugin/reset.steps.ts`, and `features/step_definitions/plugin/installation.steps.ts` contain no entry of `LEGACY_NAMES`, `LEGACY_TEXTS`, or `LEGACY_MODULES`. I grepped every name, text, and module path; none appears. The rule is still turned off for them. `installation.steps.ts` is a general step file for install scenarios, so any legacy name added to it later passes lint silently. That defeats the RMV-07 purpose ("a later change cannot bring a legacy branch back unnoticed"). The reason given for it ("the steps that rewrite a record as an earlier release wrote it") also cites no requirement ID, unlike every other entry.
**Fix:** Remove the three paths from the permitted list. If `npm run lint` stays green, the exemption was never needed. Add an entry back only when a file actually needs a fenced name, with the name in its reason line:
```js
// RST-05: seeds the former saved-workflow directory under the engine's project key.
"test/orchestrators/reset/sweep.test.ts",
// RST-05: seeds pre-0.10 agent files whose header is the old marker.
"test/orchestrators/reset/sweep-removals.test.ts",
```

### WR-02: `docs/mcp-compatibility.md` still describes the removed AMIG-01 move, including in a line this phase edited

**File:** `docs/mcp-compatibility.md:151` (also `:13`, `:258-260`, `:671-691`, `:803-814`; `docs/output-catalog.md:5486-5610`)
**Issue:** This phase edited line 151 but kept "A load writes no entry, except the AMIG-01 move of a legacy entry from `mcp.json`", and that move no longer exists in production. The same paragraph's advice "run `/claude:plugin reinstall` once to give an installed plugin the default" only applies to entries from an earlier release. The phase deleted the 0.23.0 scenario behind it, and a current scope must be reset first anyway. Line 13 ("`/reload` moves them into `mcp-adapter.json`"), the "Legacy mcp.json entries" section, the Upgrading section, and the output-catalog AMIG notices describe behavior that a user of this release will never see. Users who upgrade from before 0.20 will expect `/reload` to move their servers, and it will not.
**Fix:** Rewrite line 151 to end at "A load writes no entry." Drop the reinstall advice. Replace the Upgrading/AMIG text with the current path: a scope from an earlier release needs `/claude:plugin reset`, which removes the marked `mcp.json` entries (RST-05/AFILE-04). Remove the AMIG output-catalog sections, or mark them as removed.

### WR-03: The doc of `killOrphanGroup` states an invariant that the code right before it contradicts

**File:** `extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts:962-971` (callers `:955`, `:1241-1246`)
**Issue:** The new doc says "A pid that leads no group is not one this extension started and is not killed, since it may name a process that reused the pid". Both callers kill only after `readProcEnvironMarker(pid) === dispatchId`, so the process is proven to be ours, not a reused pid. A pid that matches the marker but leads no group is a hook of this release that left its process group (`setpgid`), or a process that inherited the marker. "Every async hook is spawned `detached`" is also false on Windows (`detached: process.platform !== "win32"`, `registry.ts:399`). It does no harm only because the reap is Linux-only. As a result, a current-release orphan that changed its group is never reaped, and `recoverChildRow` returns `false` for it on every load, so its journal row stays unresolved until the process exits. The decision accepts this trade-off, but the comment gives a false reason, and future maintainers will rely on it.
**Fix:** State the real trade-off:
```ts
/**
 * SIGKILLs the process group an orphan leads, so the kill also reaches what
 * the hook's shell started (../process-group.ts). Off Windows every async hook
 * is spawned `detached` and starts as a group leader; a marked process that
 * no longer leads a group (one that moved itself with setpgid) is left alone,
 * and its row stays until it exits (RMV-06 decision).
 */
```

## Info

### IN-01: Production comments cite the removal requirement RMV-06 as the reason for current behavior

**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts:18`, `:106`; `persistence/state-io.ts:425`; `bridges/hooks/async-rewake/registry.ts:967`
**Issue:** RMV-06 is the milestone requirement "remove the legacy branches". Citing it in a comment that describes current behavior ("the checkout's recorded origin picks none (RMV-06)") is a reference to removed code, which the comment policy forbids. Once the milestone is archived, the ID will mean nothing to a reader.
**Fix:** Cite the behavior's own decision instead: SG-SSH-02 for the refresh plan, GEN-05 or ST-1 for the required baseline (or "every `marketplace add` and refresh writes it"), and the async-rewake decision for the kill. Or drop the ID.

### IN-02: Generic entries in `LEGACY_NAMES` can match unrelated new code; module matching misses index forms

**File:** `eslint.config.js:116-144`, `:166-174`
**Issue:** `persistMigration`, `manifestContentKey`, and `RefreshCheckout` are plain names that a future current helper could use, for example a manifest content key in a cache. The rule would then report it as legacy, and the only fix would be to rename it, because inline disables are banned. The module check compares the exact resolved path without its extension, so a re-added `persistence/migrate/index.ts` (imported as `../persistence/migrate/index.ts`) or a `new URL("../persistence/migrate.ts", import.meta.url)` reference passes.
**Fix:** Accept this as a documented limit in the rule comment, or prefix-match `LEGACY_MODULES` (`modulePath === m || modulePath.startsWith(`${m}/`)`).

### IN-03: `unlinkIfPresent` was rewritten from `async`/`await` to a `.then` chain beyond what the removal needed

**File:** `extensions/pi-claude-marketplace/bridges/workflows/unstage.ts:45-57`
**Issue:** The removal needed only the `target === undefined` arm to go. Changing the body to `unlink(target).then(...)` changes the style of a helper that was otherwise untouched (AGENTS.md: surgical changes) and diverges from the `try`/`await` form used in the sibling bridges.
**Fix:** Keep `async function unlinkIfPresent(target: string): Promise<boolean>` with the original `try { await unlink(target); return true; } catch …` body.

### IN-04: The "earlier version recorded the marketplace" fixture now writes a current-generation record

**File:** `features/lib/earlier-version-state.ts:55-93`; `features/step_definitions/marketplace/publishing.steps.ts:370`
**Issue:** `recordEarlierVersionMarketplace` says it writes a record "the way an earlier version's `marketplace add` recorded it". It now stamps `STATE_SCHEMA_VERSION` and adds `lastSuccessfulManifest`, which no earlier release wrote. The `refused-name.feature` and `apply.feature:196` scenarios built on it therefore model a generation-4 file edited by hand, while their titles say "an earlier version recorded". An earlier release's file would get `StateGenerationError` instead.
**Fix:** Rename the step and helper to say what they write (for example "the project scope records the marketplace … under a reserved name"), and update the scenario titles. Or move the reserved-name cases onto `reset` of a real earlier-release fixture.

---

_Reviewed: 2026-12-07T18:06:35Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes

Fixed on 2026-12-07. `npm run check` passed on the combined tree in the worktree after the last fix: static checks, unpaired tests, integration tests, cucumber under both profiles (2577 adapter and 249 builtin scenarios), and direct coverage.

| Finding | Result | Commit | Notes |
| ------- | ------ | ------ | ----- |
| CR-01 | fixed (logic; needs human verification) | `4aa5033b` | One predicate, `holdsListedDirectoryPin` in `domain/version.ts`, now serves `update` (`unchangedDirectoryPin`), the list row (`upgradeCandidate`), and the convergence plan (`gitOffer`, cold and cached). The removed one-time move stays removed. A held pin still lets a grown supported set move the plugin, through the re-materialization that skips no revision. Two new scenarios in `features/plugin/git-source-update.feature` check that `list` shows the plugin installed at `1.0.0` and that `pending` reports `reconcile-pending-empty`. Both fail without the fix. Unit tests cover the predicate and the list and convergence sites. The update-preflight test "unchanged whatever its version string" already covers the update site. `listedDirectoryPin` is no longer exported, and its tests now test the predicate. |
| CR-02 | fixed | `9365bfc9` | Reverts `9102faa0` with no conflicts. The fence no longer lists `PARTIAL_MARKER_TAIL`; the reason is in the `eslint.config.js` list comment. The restored doc sentence at `docs/mcp-compatibility.md:601` now says that reset removes those entries, not the removed move on `/reload`. The restored adapter-only outline now has rows `$`, `$en`, `{`, `{env` and checks that the server does not get the directory (`mcp returned: echo:ping`, as the run showed). It fails without the guard. The old title described the reverse, and its only row was `q`. |
| WR-01 | fixed | `ae20b9c2` | Removed the three exemptions. `npm run lint` passes. |
| WR-02 | partially fixed; rest deferred to the documentation phase | `fccbeb01` | Line 151 now ends at "A load writes no entry.", and the reinstall advice is gone. The other stale sections and the AMIG notices in the output catalog are left for the documentation phase. |
| WR-03 | fixed | `5414cef5` | The comment on `killOrphanGroup` now gives the real trade-off and cites D-62-05. |
| IN-01 | fixed | `1fe0af2f` | Dropped the RMV-06 citations at `clone-swap.ts` (two sites) and `state-io.ts`. The text around each one already states the current behavior. The `registry.ts` site was reworded in `5414cef5`. |
| IN-02 | skipped | n/a | Accepted limit. The lists are closed. A future current name that collides with an entry is resolved by renaming it. A removed module that is re-added in an index form is a possible bypass, not a regression in this tree. It does not justify widening the rule now. |
| IN-03 | skipped | n/a | The `.then` form behaves the same and is already committed. Restoring the `async`/`await` form would be style-only churn in a separate change. |
| IN-04 | fixed | `55ded1cd` | The step is now "the installation record of the {word} scope holds the marketplace {string} from its local directory". The helper is now `recordLocalMarketplace`, its doc says it writes a current-generation record, and the `refused-name.feature` titles and description match. The `apply.feature` scenario uses the new step. |
