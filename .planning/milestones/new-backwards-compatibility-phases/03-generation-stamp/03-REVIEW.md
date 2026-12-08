---
phase: 03-generation-stamp
reviewed: 2026-12-06T00:00:00Z
depth: standard
files_reviewed: 38
files_reviewed_list:
  - eslint.config.js
  - rule-packs/architecture.json
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/edge/handlers/tools.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/state-generation-gate.ts
  - extensions/pi-claude-marketplace/orchestrators/discover.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-path.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
  - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/state-generation.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-io.ts
  - extensions/pi-claude-marketplace/persistence/migrate-config.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/shared/debug-log.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/transaction/with-state-guard.ts
  - features/lib/run-tokens.ts
  - features/support/pi-process.ts
findings:
  critical: 0
  warning: 2
  info: 7
  total: 9
  necessity: 1
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-06T00:00:00Z
**Depth:** standard, with cross-file checks along the load, gate, and reset call chains
**Files Reviewed:** 38 (the scope file's production and harness sources; feature files and test-fixture-only stamps were read for lost assertions only)
**Status:** issues_found

## Summary

Phase 3 makes `schemaVersion` 4 the one generation this build reads and writes, removes the state migration, adds a load-time warning per scope of another generation, adds a gate in front of every non-exempt `/claude:plugin` command and both LLM tools, and makes the agent grants step, plugin PATH, and discovery aware of that state.

The core is sound:

- **`loadState` is strict and writes nothing.** `persistence/state-io.ts:610-677` imports no writer. The removed `persistMigratedState` call was the only write. A non-object root is unreadable. Any `schemaVersion` other than 4, an absent one included, throws `StateGenerationError`. `storedGeneration` turns `found` into a closed set (decimal text of a finite number, `none`, or `unknown`), so no text from the file reaches a message. ST-6 source normalization and the `lastReconciledExtensionVersion` carry-through are kept, and both guard against non-object members before the validator runs. `saveState` validates `Type.Literal(4)`, so every writer stamps 4.
- **Exempt routes.** The ids `plugin reset`, `plugin help`, `marketplace help`, and `plugin reload` match `edge/router.ts` (275-405) and its two `help` spellings. Usage-error routes bypass the probe. Refusals come one per scope, project first, and count as command outcomes (`isRawOutcome`). The handler never runs, so nothing changes.
- **Load path.** Each skipped scope gets one warning before any other row (`load.ts:131-145`). The autoapply scope arithmetic in `applyLoadScopes` (`load.ts:184-216`) is correct in all six combinations of trust and skipped scopes. The pi-subagents child path drops skipped scopes too. PATH, discovery, the built-in MCP step, and the agent grants step all handle the typed error as GEN-02 decided.
- **Removal.** No production source, rule pack, ESLint block, or `.fallowrc.json` entry still names `persistMigration`, `persistence/migrate.ts`, `migrate-console-warn-only`, or the IL-3 warn. The only leftovers are stale prose in comments and in AGENTS.md / `.planning/codebase/*` (IN-05).

**Is the startup warning sent twice?** No. The extension sends it once per load:

- `notifyStateGenerationSkipped` has exactly one caller, `load.ts:138`. `loadReconcile` runs once per `prepareResources`, which runs once per `resources_discover`.
- In tui mode, `emitPresentation` makes one `ctx.ui.notify` call (`notification-dispatch.ts:653-672`) and no `appendEntry`.
- Pi emits `resources_discover` once per `bindExtensions` (`agent-session.js:2776-2784`).
- The second copy comes from Pi's TUI layout:
  1. `rebindCurrentSession` awaits `bindExtensions`, and `showWarning` adds the notice to `chatContainer`, right below the header (`interactive-mode.js:1586`, `3933`).
  2. Only after that does `showLoadedResources` fill `loadedResourcesContainer` with the `[Extensions]` list (`interactive-mode.js:1656`). That container sits between the header and the chat (`interactive-mode.js:405-407`), so the warning moves down.
  3. The inline renderer had already flushed the first frame to scrollback. That leaves one copy "under the help text" and one "after the `[Extensions]` list", which is exactly what the executor saw.
- RPC has no such layout and reports it once. Nothing to fix in the extension.

The two Warnings: the remedy is wrong for a scope written by a newer release, and a guard that reset's own reader cannot pass sits behind a remedy that names reset. The Infos cover a fail-open path that leaves one command unguarded, a lock taken in a scope the build should not touch, an inconsistency between the gate's both-scopes rule and the autoapply load, stale prose, and naming.

## Warnings

### WR-01: The remedy names `/claude:plugin reset` for a newer generation, and reset refuses that generation

**File:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1451-1453`, `:1504-1509`; `extensions/pi-claude-marketplace/shared/errors.ts:934-936`; `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts:44`, `:49-55`, `:82-83`

**Issue:** The load warning, the command refusal, the LLM tool error, and the `StateGenerationError` message all say "Run /claude:plugin reset --scope <scope> to rebuild it", whatever `found` is. Reset's tolerant reader accepts only `undefined, 1, 2, 3, STATE_SCHEMA_VERSION`. A newer value (`STATE_SCHEMA_VERSION + 1`, which the refusal scenarios themselves use as `{newer schema version}`), and any `unknown` value, fail with "has an unsupported schema version; move state.json aside, then run /claude:plugin reset again". So the one remedy the extension gives cannot succeed in that case.

**Failure scenario:**
1. A user tries a later release, which stamps the scope with generation 5, then goes back to this build (or two Pi installs share `~/.pi/agent`).
2. Every load warns "Run /claude:plugin reset --scope user", and every command and both tools refuse with the same text.
3. The user runs `/claude:plugin reset --scope user`. It fails with a different remedy that asks them to move a file by hand.

The same happens for `schemaVersion: "4"` (a string, `found: unknown`). An untrusted project can also ship `.pi/pi-claude-marketplace/state.json` with a high version. Every `/claude:plugin` command then refuses (gate rule A, see IN-03) with a remedy that does not work.

**Fix:** Make the text depend on the value, or make reset able to rebuild over a newer file. A minimal wording fix keeps one helper for both kinds:

```ts
function generationRemedy(scope: Scope, found: string): string {
  const n = Number(found);
  return Number.isFinite(n) && n > STATE_SCHEMA_VERSION
    ? `A newer release wrote it: use that release, or move state.json aside and run /claude:plugin reset --scope ${scope}.`
    : `Run /claude:plugin reset --scope ${scope} to rebuild it.`;
}
```

The alternative is to let reset sweep and rebuild over any generation, since it rebuilds from the config anyway. That changes D-NBC-05, so it is a question for the user. Either way, add a scenario in which the newer-generation scope runs reset.

### WR-02: Reset's newer-generation refusal and the GEN-03 gate together leave no in-product way out for a `none`/`unknown`/newer scope

**File:** `extensions/pi-claude-marketplace/edge/state-generation-gate.ts:20-27`; `extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts:49-55`

**Issue:** GEN-03's premise is that reset is "the way out" (gate header, `state-generation-gate.ts:20-21`). For every `found` value outside reset's accepted set (any number above 4, `unknown`, and also `0` or a negative number), the gate refuses every command but reset, help, and reload, and reset refuses as well. The user is locked out of the whole `/claude:plugin` surface, both scopes included, until they find and move the file by hand. No test or scenario covers this, because each refusal scenario stops at the refusal, and the only reset-after scenarios use 0.23.0's value 3.

**Failure scenario:** `state.json` holds `"schemaVersion": 0` (hand-edited or corrupted). `found` is `"0"`. The load warns to run reset, reset refuses with "unsupported schema version", and every other command refuses. Nothing in the extension's output ever says which file to move or where it is: the refusal text names only the scope, and reset's message passes through `redactAbsolutePaths`.

**Fix:** Close the gap in one of two ways. Widen reset to accept any parseable object root and treat an unknown version as "rebuild from config, sweep by markers". Or have the gate and the load warning name the remedy reset will accept for that `found`, including the scope-relative path (`.pi/pi-claude-marketplace/state.json` or `~/.pi/agent/pi-claude-marketplace/state.json`). Add a scenario: a `found` that reset refuses, then reset, then the next step the user is told.

## Info

### IN-01: The gate fails open, and `autoapply --local` reads no state, so the gate is that command's only guard

**File:** `extensions/pi-claude-marketplace/edge/state-generation-gate.ts:46-52`; `extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts:173-211`

**Issue:** If the probe throws, the gate runs the command (NFR-2). Most commands then hit `StateGenerationError` in their own `loadState`, so they are covered twice. `writeUnderLock` for a local file reads no state (`autoapply-setting.ts:176`). It creates the extension root and writes `claude-plugins.local.json` in a scope of another generation. CONTEXT expected "an explicit pre-check only where a command would otherwise act before reading state". The probe can only throw through `locationsFor` or a throwing `ctx.cwd`, so this is hard to reach today.

**Fix:** Fail closed for writes. When the probe throws, refuse with the internal-error outcome instead of dispatching, or add the explicit pre-check to `autoapply`'s local branch.

### IN-02: The factory-time option hold-back takes the state lock of a user scope of another generation

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts:58-75`, `:82-97`; compare `orchestrators/mcp/agent-grants-step.ts:61-69`

**Issue:** `withholdUserOptionServersAtStartup` runs at every extension load. It does not ask the generation probe first, so it takes the user scope's `proper-lockfile` lock (`retries: 0`) before `loadState` throws `StateGenerationError`. The agent grants step asks the probe before locking for exactly this reason (T-03-03). If another release's Pi process runs a command in that scope at the same moment, its command fails with `StateLockHeldError`. The lock directory is also created and removed in a scope that GEN-02 says this build leaves alone.

**Fix:** Ask `otherGenerationScopes(cwd, { scopes: [input.scope] })` before `withLockedStateTransaction` in `withholdUnreadableOptionServers`, as `rewriteScope` does.

### IN-03: The gate refuses on both scopes for every command, but the autoapply load still applies the scope that is left

**File:** `extensions/pi-claude-marketplace/edge/state-generation-gate.ts:3-8`; `extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts:184-206`

**Issue:** Gate rule A (03-RESEARCH assumption A4, not a CONTEXT decision) refuses `/claude:plugin apply --scope project` when only the user scope is stale. Its reason is that commands also read the other scope and would show `{unreadable}` rows. A load with autoapply on and a stale user scope still runs `applyReconcile({ scope: "project" })`, which reaches the user scope on the same paths, such as the D-MF-04 add from a marketplace only the user scope records (`marketplaceInOtherScope` degrades to `{marketplace not added}`). So the load does what the command refuses to do. Both behaviors are defensible, but they rest on opposite premises, and A4 is still only a research assumption.

**Fix:** Record A4 as a decision in CONTEXT, or make the load skip apply whenever any scope is skipped, to match the gate.

### IN-04: `isRecordReadable` now returns `true` for a record it cannot read

**File:** `extensions/pi-claude-marketplace/orchestrators/discover.ts:38`, `:79-86`

**Issue:** After the GEN-02 change, the predicate answers "should this scope's staged files be offered". A reader of line 38 would conclude that a scope of another generation is readable.

**Fix:** Rename it to `offersStagedResources` (or similar).

### IN-05: Stale references to the removed migration in comments and project docs

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts:22-23` ("absence of the field after migration is treated as enabled"); `extensions/pi-claude-marketplace/persistence/state-io.ts:275` ("the transient post-migration shape"); `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:3695-3696` ("without persisting a migration"); `AGENTS.md:63` ("Single sanctioned `console.warn` is the load-time legacy migration save failure (IL-3)"); `.planning/codebase/ARCHITECTURE.md:42,137,237,266`, `CONVENTIONS.md:45,57,68,144`, `STRUCTURE.md:80` (name `persistence/migrate.ts`, `migrate-console-warn-only`, IL-3)

**Issue:** RMV-01 removed the state migration and IL-3's sanctioned warn. AGENTS.md is a checked-in agent instruction file and still tells agents that a `console.warn` exception exists. A later agent following it would add a call the rule pack now rejects, or look for a file that no longer exists.

**Fix:** Delete the migration clauses from the three source comments. Update AGENTS.md's Output channel constraint and the three codebase maps to name only the `debug-log.ts` `console.error` (OBS-01).

### IN-06: Phantom requirement — legacy branches the strict reader now never meets

**File:** `extensions/pi-claude-marketplace/persistence/migrate-config.ts:167-179`; `extensions/pi-claude-marketplace/persistence/state-io.ts:547-550`
**Category:** necessity

**Issue:** `buildConfigFromState` copies a stored marketplace `autoupdate`. `normalizeStoredSource` reclassifies a raw string `source`. Both shapes were written only by releases whose `schemaVersion` was 1 to 3. `loadState` now rejects those documents before either branch runs (`state-io.ts:640-642`). No current writer adds either shape: `MARKETPLACE_RECORD_SCHEMA` has no `autoupdate` (`state-io.ts:443-444`), and the add path stores a `ParsedSource` object. `read-pass.ts` already says "A record of the current generation carries no `autoupdate`". Only a hand-edited generation-4 file reaches these branches. The impossibility rests on the writers, not the type system, so this is Info.

**Fix:** None in this phase. RMV-02 (phase 4) and RMV-06 (phase 6) own these removals. Make sure their plans list both sites.

### IN-07: The exempt command ids are untyped strings, so their tests pin the strings and not the router

**File:** `extensions/pi-claude-marketplace/edge/state-generation-gate.ts:22-27`; `test/edge/state-generation-gate.test.ts:23`

**Issue:** `EXEMPT_COMMAND_IDS` is a `ReadonlySet<string>`, and the unit test builds routes from its own copy of the same literals. If the router renames `plugin reset`, the compiler and the unit tests stay green, and reset (the way out) is gated. The reset-after-generation scenarios would catch this end to end, but only in the cucumber leg.

**Fix:** Export the command-id union from `router.ts` (the `TOP_LEVEL_VERB_ROUTES` values plus the help and marketplace ids). Type the set as `ReadonlySet<CommandId>`, or build the exempt routes in the test through `selectClaudePluginRoute("reset", ...)`.

---

_Reviewed: 2026-12-06T00:00:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes

Applied on 2026-12-06, one commit per fix.

- **WR-01 + WR-02 -- fixed (`8aa0dd46`).** The new leaf `shared/state-generation-remedy.ts` words the remedy once. `isEarlierReleaseGeneration(found)` is true for `none`, `1`, `2`, and `3`. `stateGenerationRemedy(found, scope?)` names the reset for those, and for any other value says "A newer or unknown release wrote it: move state.json aside, then run /claude:plugin reset --scope X to rebuild it." The load warning, the command refusal, the LLM tools (through `stateGenerationRefusalText`), and the `StateGenerationError` message all use it. Reset's reader now accepts the current generation or `isEarlierReleaseGeneration(storedGeneration(document))`, with `storedGeneration` exported from `state-io.ts`, so the reader and the remedy cannot drift. Reset still refuses a newer generation. The run-token projection now maps `schema version <next>` in any text to `{newer schema version}`. Two terminal scenarios, the load warning and a `list` refusal, pin the newer wording and fail without the change. `docs/json-output.md` describes both texts.
- **IN-02 -- fixed (`0cdce2bc`).** `withholdUnreadableOptionServers` asks `otherGenerationScopes` for its scope before `withLockedStateTransaction`, as the agent grants step does, and logs the skip.
- **IN-04 -- fixed (`66743be4`).** `isRecordReadable` is now `offersStagedResources`.
- **IN-05 -- fixed in production code only (`0a1701ab`).** The comments in `plan.ts`, `state-io.ts` (the post-migration shape and three "migrate fill" clauses), `info.ts`, and `load.ts` no longer name the removed migration. `AGENTS.md` and `.planning/codebase/*` are left for the documentation phase.
- **IN-07 -- fixed (`adfa57d1`).** `router.ts` exports a `CommandId` union that types `SelectedCommandRoute.commandId` and the verb-route table. The gate's exempt set and the test's id lists are `CommandId`, so renaming an id fails the typecheck.
- **IN-01, IN-03 -- skipped.** Not in this fix pass. IN-03's both-scopes rule (A4) is still a research assumption.
- **IN-06 -- skipped.** RMV-02 and RMV-06 own those removals.
