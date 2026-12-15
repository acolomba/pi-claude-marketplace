---
phase: 02-hook-sources
fixed_at: 2026-12-15T09:02:27Z
review_path: .planning/phases/02-hook-sources/02-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 7
skipped: 1
status: partial
---

# Phase 02: Code Review Fix Report

**Source review:** `.planning/phases/02-hook-sources/02-REVIEW.md`
**Base commit:** `da475565`
**Iteration:** 1

**Summary:**

- Findings in scope: 9 (8 to fix, 1 to record)
- Fixed: 7 (WR-01, WR-02, WR-03, WR-04, IN-01, IN-04, IN-05)
- Recorded: 1 (IN-02, as BACKLOG `HOOKSRCCASE-01`)
- Skipped: 1 (IN-03; the finding does not hold against the code)

Every fix was made and checked in the main checkout of the `features/runtime-gaps` worktree (`workflow.use_worktrees` was not used; the orchestrator ran this fixer in that worktree directly). The red evidence files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

## Fixed Issues

### WR-01: A refused entry hooks form on a plugin with nothing else to install

**Status:** fixed
**Commit:** `052c6a9c` fix(hooks): explain a refused entry hooks form on an unavailable plugin
**Files:** `domain/resolver-types.ts`, `domain/plugin-resolver.ts`, `orchestrators/plugin/info.ts`, `docs/output-catalog.md`, `docs/hooks-compatibility.md`, the catalog fixture and pins, unit tests, `features/hook/sources.feature`
**Change:** The resolver's D-NSC-01 unavailable arm carries `hooksEntryFormRefused`, and `unavailableHookFields` and `nonInstallablePathFacts` pass it on, so `info` shows the entry-form note on a plugin whose only hooks are a file its marketplace entry names, installed or not.
**Tests:** a resolver case; two info cases (not installed, and installed with nothing else to install); the scenario "Info on a plugin whose only hooks are a file its marketplace entry names shows the forms an entry accepts". New catalog state `unavailable-with-entry-hooks-form-note` (state count 351 to 352, presented 365 to 366, UTF-8 bytes 65,169 to 65,539).
**Red evidence:** `02-fix-WR-01-red.txt` (the plugin notes row was missing).

### IN-04: `unavailable()` received the whole accumulator

**Status:** fixed, in the WR-01 commit `052c6a9c`
**Change:** The D-NSC-01 call passes conditional spreads of `hooksDeclaredEvents` and `hooksEntryFormRefused` instead of the mutable `partial`.

### WR-02: The reason of a refused inline source, and a malformed hooks/hooks.json in info

**Status:** fixed
**Commit:** `10f17e80` fix(hooks): name each refused hooks source in the info note
**Files:** `domain/components/hooks.ts`, `domain/hooks-composition.ts`, `domain/hooks-resolution.ts`, comments in `domain/plugin-resolver.ts`, `domain/resolver-types.ts`, `orchestrators/plugin/info.ts`; `docs/output-catalog.md`, `docs/hooks-compatibility.md`; `features/hook/sources.feature`, `features/hook/handler-types.feature`, `features/skill/root-source-entries.feature`; unit tests.
**Change:**

- An inline source's refusal names the source as Claude Code does: `hooks.<index>` for a manifest array element, `hooks` for a lone manifest object, and `marketplace entry hooks` for the entry, then the failed place in dots, for example `hooks.1.SessionStart: must be array`. The note keeps its `malformed hooks.json:` prefix.
- A `hooks/hooks.json` that is not valid JSON or fails the schema now sets `refusal`, so `info` shows the first `note:` line for it too.
- A file's schema reason names the failed place in dots (`hooks.json failed schema validation: Stop: must be array`). Before this, `info`'s path redaction read a JSON pointer such as `/UserPromptSubmit/0/hooks/0` as an absolute path and cut it to `0`.
- The `hooksRefusal` comment and the related comments say "refused hooks source".

**Tests:** unit cases for an inline element, a lone object, an entry object, an array element that is not an object, and the standard file (JSON and schema); 19 info expectations gain the note line, and two new info cases cover the inline element and the entry object. The info test computes the JSON parse message at run time, because Node majors word it differently. Two new scenarios: "Info on a plugin whose plugin.json lists an inline hooks object that fails the hook schema names the element" and "Info on a plugin whose hooks/hooks.json fails the hook schema shows the reason". Outside `features/hook/`, the two `root-source-entries.feature` scenarios with a broken `hooks/hooks.json` gain a notes row, and their fixture moved from `{ not valid json` to a schema-invalid file so the note text does not depend on the Node version (3 scenario edits outside `features/hook/`, under the limit of about six).
**Red evidence:** `02-fix-WR-02-red.txt` (both new scenarios fail on the pre-fix source: the element note read `hooks.json failed schema validation: /SessionStart: must be array`, and the standard-file scenario had no notes row).

### WR-03: The no-plugin.json scenario did not prove the replace

**Status:** fixed
**Commit:** `ddc8af09` test(hooks): prove a manifestless plugin drops its other hook events
**Files:** `features/hook/sources.feature`
**Change:** "A plugin with no plugin.json runs the hooks its marketplace entry declares" gives `hooks/hooks.json` a second hook, `f-pre` on `PreToolUse` `Bash`, which the entry does not name, and the scripted model runs bash. Only `e-guard` runs. The title is kept.
**Red evidence:** `02-fix-WR-03-red.txt`. Mutation: `composeHooks` called `applyEntryEvents(..., true)` (the plugin treated as having a plugin.json); the scenario failed with an extra `f-pre` run. The file was restored and `cmp` confirmed it.

### WR-04: Comments describing the removed single-file reader

**Status:** fixed
**Commit:** `7b41ce25` docs(hooks): describe the composed hooks readers in source comments
**Files:** `domain/plugin-resolver.ts`, `domain/components/hooks.ts`, `bridges/hooks/stage.ts`
**Change:** The resolver header says the resolver composes every source through `domain/hooks-composition.ts`. The hooks component header says `parseHooksConfig` serves the event router's load of the staged copy. The `skipIfMap` JSDoc and inline comment point at BACKLOG `HOOKSKIPIFMAP-01`; the option stays. The `hookConfigPathFor` JSDoc names `event-router.ts` and `orchestrators/plugin/shared.ts::stagedHooksPath`, without the `info.ts` claim or the count. Two more comments in `components/hooks.ts` said the resolver supplies a no-op `compileIf`; it no longer calls `parseHooksConfig`, so they were rewritten too.

### IN-01: The staged recheck of a named file

**Status:** fixed (comment only)
**Commit:** `078197ca` docs(hooks): state what the staged named-file recheck covers
**Files:** `bridges/hooks/stage.ts`
**Change:** The `assertNamedFilesContained` comment says it is a path-shape recheck as defense in depth (NFR-10) and does not tie the staged hooks to the bytes that the resolver read.

### IN-05: The containment check ran before the D-CF5-27 skip

**Status:** fixed
**Commit:** `6e0092fd` fix(hooks): skip a manifest path to hooks/hooks.json before containment
**Files:** `domain/hooks-composition.ts`, `test/domain/hooks-composition.test.ts`, `features/hook/sources.feature`, `docs/hooks-compatibility.md`
**Change:** `namedFileElement` compares the lexical `path.resolve(pluginRoot, raw)` with the standard path before the containment check and takes the D-CF5-27 skip when they are equal. An absolute path is never the standard file and still fails the containment check, as Claude Code refuses it. Every other path keeps the containment check.
**Tests:** a unit case with a real `hooks/hooks.json` that links to a file inside the plugin, and a unit case for an absolute path that names the standard file. The scenario "A plugin whose plugin.json names its hooks/hooks.json, a symbolic link inside the plugin, installs and runs its hooks once" builds the link with the existing symlink step.
**Red evidence:** `02-fix-IN-05-red.txt` (the install reported `unavailable {unsupported hooks}`) and `02-fix-IN-05-red-unit.txt`.

## Recorded

### IN-02: Case-insensitive duplicates

**Status:** recorded
**Commit:** the commit of this report
**Change:** BACKLOG entry `HOOKSRCCASE-01` beside `HOOKSRCSYMLINK-01`: compare a file identity, the `(dev, ino)` pair, once containment has passed, for the loaded files and for the standard file; the lexical D-CF5-27 skip stays before containment.

## Skipped Issues

### IN-03: An author-written absolute hooks path in a row's cause text

**File:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts:157`, `extensions/pi-claude-marketplace/shared/errors.ts:1229-1231`
**Status:** skipped: the finding does not hold against the code
**Original issue:** the escape note keeps an absolute path, `PluginShapeError` joins it into its message, and that message reaches the dependency cause text unredacted.
**Evidence:** every user-visible row cause is rebuilt through `redactCauseChain` (`shared/redact-absolute-paths.ts`), which runs `redactAbsolutePaths` on each link before the row is shown: `orchestrators/plugin/dependency-move.ts:423`, `orchestrators/plugin/install.messaging.ts:384`, `orchestrators/reconcile/apply-outcomes.ts`. Two scenarios run on the pre-fix source with `"hooks": "/opt/author/lib-hooks.json"` both showed `Path escapes plugin directory: lib-hooks.json (hooks)`:

- a fresh dependency's cause chain, `Plugin "lib" is not installable: malformed hooks.json: Path escapes plugin directory: lib-hooks.json (hooks)` (`02-fix-IN-03-red.txt`, which passed);
- the dependency-move refusal, `... cannot move: Plugin "lib" is no longer installable: malformed hooks.json: Path escapes plugin directory: lib-hooks.json (hooks). ...` (`02-fix-IN-03-evidence-move.txt`).

`info` redacts `refusal` itself, and `hookDebugLog` redacts every line. The draft change and its tests were reverted (`02-fix-IN-03-reverted.diff`); nothing was committed.

## Verification

All checks ran in the `features/runtime-gaps` worktree checkout, the one the commits land in.

- Focused unit tests with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`: `test/domain/hooks-composition.test.ts`, `test/domain/components/hooks.test.ts`, `test/domain/hooks-resolution.test.ts`, `test/domain/plugin-resolver.test.ts`, `test/orchestrators/plugin/info.test.ts`, `test/architecture/cross-surface-reason-parity.test.ts`, `test/architecture/catalog-uat/*.test.ts`: all pass.
- `npm run lint` and `npm run fallow` after each change to the composer, the resolver, or `info.ts`: pass.
- The pre-commit hook, with `npm run check:commit`, passed on every commit.
- Final `npm run check:static` (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features): pass.
- Final cucumber run, adapter profile: `features/hook/sources.feature`, `features/hook/configuration.feature`, `features/hook/handler-types.feature`, `features/skill/root-source-entries.feature`, `features/plugin/install-dependencies.feature`: 144 scenarios pass.

The full `npm run check` was not run, as instructed.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
