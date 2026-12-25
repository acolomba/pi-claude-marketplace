---
phase: 02-hook-sources
fixed_at: 2026-12-15T09:58:23Z
review_path: .planning/phases/02-hook-sources/02-REVIEW.md
iteration: 2
findings_in_scope: 15
fixed: 14
skipped: 0
status: all_fixed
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

## Iteration 2

**Source review:** `.planning/phases/02-hook-sources/02-REVIEW.md` (iteration 2)
**Base commit:** `70e725ac`
**Fixed at:** 2026-12-15T09:58:23Z

**Summary:**

- Findings in scope: 6 (WR-01, WR-02, WR-03, IN-01, IN-02, and the review's note on hook event keys, to check)
- Fixed: 6. The event key note showed a key raw to the user, so it was fixed as part of WR-03, and no BACKLOG entry was added.
- Skipped: 0
- Iteration 1's skipped IN-03 is now fixed by WR-02 below. So over both iterations, 14 of the 15 findings are fixed and 1 is recorded (HOOKSRCCASE-01).

Every fix was made and checked in the `features/runtime-gaps` worktree checkout, the one the commits land in. No separate worktree was used. The red evidence files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

### WR-01: A named hooks file that fails the schema or is not JSON

**Status:** fixed
**Commit:** `a086b8bd` fix(hooks): name the named hooks file in its refusal reason
**Files:** `domain/components/hooks.ts`, `domain/hooks-composition.ts`, `docs/hooks-compatibility.md`, `docs/output-catalog.md`, `features/hook/sources.feature`, unit tests
**Change:** Each reason about a file that a `plugin.json` path names now starts with the path as the manifest writes it. Examples: `./extra/lib.json: Stop: must be array`, `./extra/lib.json: <JSON parser message>`, and ``./extra/hooks.json: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both``. The wrapper case keeps Claude Code's sentence word for word after the path. The schema location of a named file is the place in its event map (`Stop`), as for `hooks/hooks.json`, and it is `<root>` when the `hooks` value itself is wrong. `parseHooksValue` now takes a `HooksValueForm`. The `note` keeps its `malformed hooks.json:` prefix. The composer comment and the two docs say what each reason names. The `hooksRefusal` comment was already right once the code changed.
**Tests:** composer cases for a named file that is not JSON, is a bare map, is an empty object, is an array, or fails the schema, each now with the path; `parseHooksValue` cases for the named-file location and `<root>`; an info case for a named file that fails the schema. The scenario "Info on a plugin whose named hooks file fails the hook schema names the file" is new, and "Info on a plugin whose named hooks file has no hooks wrapper shows Claude Code's reason" now expects the path in front.
**Red evidence:** `02-fix2-WR-01-red.txt` (both scenarios failed on the old reasons).

### IN-01: JSON Pointer escapes in the dotted location

**Status:** fixed, in the WR-01 commit `a086b8bd`
**Change:** `hookValidationReason` splits the pointer and decodes `~1` to `/` and `~0` to `~` in each key, so the key `a/b~c` reads `a/b~c`.
**Tests:** one `parseHooksValue` case for each of the three forms.

### WR-02: The failed enable row showed absolute paths

**Status:** fixed
**Commit:** `5c09a7dc` fix(plugin): redact absolute paths in the cause of a failed enable
**Files:** `orchestrators/plugin/enable-disable.ts`, `orchestrators/plugin/install.messaging.ts`, `test/orchestrators/plugin/enable-disable.test.ts`, `features/plugin/enable.feature`
**Change:** `enableFailedRow` and the orchestrated typed result now show the cause through `installDisplayCause`, the function install uses. It runs `redactCauseChain`, so every absolute path in the chain is cut to its last segment, and it keeps a `StateLockHeldError` whole, because its lock path is the recovery hint. `installDisplayCause` is now exported, with an overload for `Error`. The typed result's `error` stays the raw error: import and apply read its class, and both redact what they render (traced: `import/execute.ts` `dispatchFailedOutcome` rebuilds a not-installable cause from its reason tokens; `reconcile/apply.ts` `enableFailureFields` redacts). This also fixes the older `source dir does not exist: <pluginRoot>` cause, which now names only the last segment.
**Tests:** three new cases in `enable-disable.test.ts`: the row with an absolute hooks path, the orchestrated typed `cause` with that path, and a missing source directory. All three failed on the old source (`02-fix2-WR-02-red-unit.txt`). The case near the old line 3461 pins `contains lspServers`, which holds no path. It passes unchanged, so it was left as it is. `docs/output-catalog.md` pins one enable row with a cause (`contains lspServers`), which holds no path, so the catalog did not change.
**Scenario:** "Enabling a disabled plugin whose plugin.json now names an absolute hooks path shows only the last segment of the path" in `features/plugin/enable.feature`.
**Red evidence:** `02-fix2-WR-02-red.txt` (the cause chain showed `/opt/author/x.json`).

### WR-03: Control characters in the hooks refusal

**Status:** fixed
**Commit:** `fb9c8502` fix(hooks): escape control characters in a hooks source refusal
**Files:** `domain/hooks-composition.ts`, `docs/output-catalog.md`, `features/hook/sources.feature`, unit tests
**Change:** `refused()` passes the reason through `forMessage`, the escape that a refused skills path gets (`component-paths.ts`), before it builds `note` and `refusal`. Info still runs `redactAbsolutePaths` after it, as for the skills paths. Because the escape sits in the composer, it covers the info note and the failed row's cause, which carries the same note. The debug line keeps the raw text, as `parseHooksConfig` writes it.
**Tests:** composer cases for the three ways in: escape sequences in an event key, a line break that the JSON parser quotes from the file, and a line break in a manifest path. There are also two info cases (an event key with escape sequences, and a manifest path with a line break shown on one note line). All five failed on the old source (`02-fix2-WR-03-red-unit.txt`).
**Scenario:** "Info on a plugin whose manifest hooks path holds a line break shows the line break escaped in one note". The harness can publish such a `plugin.json`, because the JSON string holds `\n`.
**Red evidence:** `02-fix2-WR-03-red.txt` (the note held a raw line break).

### The review's note on hook event keys (fixed as part of WR-03)

**Status:** fixed
**Commit:** `3ced13a3` fix(hooks): check and escape hook event names and matchers
**Files:** `domain/components/hooks/schema.ts`, `domain/components/hooks.ts` (header comment), `orchestrators/plugin/info.ts`, `orchestrators/plugin/shared.ts`, `features/hook/sources.feature`, unit tests
**What the check found:**

- A key that holds a line break, a carriage return, U+2028, or U+2029 skipped the schema, because the record key pattern `^.*$` does not match those characters. With a list as its value, `partitionHooks` drops the key as an unknown event. With a value that is not a list (`{"Foo\nBar": 5}`), `mergeEvents` threw `TypeError: groups is not iterable`, and info read the plugin as `{unreadable}`.
- Info showed such a key raw in its `hooks:` lines, through the declared events and the dropped hooks, so a key with a line break started a line of its own. A matcher had the same problem in the `hooks:` lines and in the hook type mismatch note.

**Change:** The record key pattern is now `^[\s\S]*$`, so every key's groups are checked, and the value above gives the schema reason `hooks.Foo\u{a}Bar: must be array`. `info.ts` passes each event name and matcher of a row's `hooks:` lines through `forMessage` (`shownHookEntries`, for the resolved and the installed rows). `hookTypeMismatchText` escapes its matcher. The JSON result carries the escaped text too, as it does for the refusal note.
**Tests:** `parseHooksValue` cases for the four line-break characters; a composer case for `{"Foo\nBar": 5}`; an info case for an event name and a matcher with line breaks; a `hookTypeMismatchText` case. All failed on the old source (`02-fix2-WR-03-keys-red-unit.txt`).
**Scenarios:** "Info on a plugin whose hook event names and matchers hold line breaks lists each on one line" (red: `02-fix2-WR-03-keys-red.txt`) and "Info on a plugin whose hook event name holds a line break and whose groups are not a list shows the schema reason" (red: `02-fix2-WR-03-schema-red.txt`, where the plugin read `{unreadable}`).

### IN-02: The entry-form note on the warm git stand-in

**Status:** fixed (test only)
**Commit:** `778aa621` test(hooks): cover the entry hooks form note on a warm git plugin
**Change:** The info case "D-NSC-01 / D-CF5-20: info notes an entry hooks path of a warm git plugin with nothing else to install" asserts the `ENTRY_HOOKS_FORM_NOTE` line.
**Evidence:** with `...unavailableHookFields(resolved)` removed from the warm git call site, the case fails (`02-fix2-IN-02-mutation.txt`). The file was restored and `cmp` confirmed it.

### Verification (iteration 2)

All checks ran in the `features/runtime-gaps` worktree checkout.

- Focused unit runs with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`: `test/domain/components/hooks.test.ts`, `test/domain/hooks-composition.test.ts`, `test/domain/hooks-resolution.test.ts`, `test/domain/plugin-resolver.test.ts`, `test/orchestrators/plugin/info.test.ts`, `test/orchestrators/plugin/enable-disable.test.ts`, `test/orchestrators/plugin/install.messaging.test.ts`, `test/orchestrators/plugin/shared.test.ts`, `test/orchestrators/plugin/install-outcome.test.ts`, `test/shared/concerns/hooks.test.ts`, `test/architecture/catalog-uat/*.test.ts`, `test/architecture/cross-surface-reason-parity.test.ts`: all pass.
- The pre-commit hook, with `npm run check:commit` (lint and fallow included), passed on every commit. The first WR-01 attempts failed on `sonarjs/use-type-alias` and then on fallow's `private-type-leak`. Both were fixed with the exported `HooksValueForm` type before the commit landed.
- Final `npm run check:static`: pass.
- Final cucumber run, adapter profile: `features/hook`, `features/plugin/enable.feature`, `features/plugin/disable.feature`, `features/skill/root-source-entries.feature`, and `features/plugin/install-dependencies.feature`: 479 scenarios pass.

The full `npm run check` was not run, as instructed.

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
