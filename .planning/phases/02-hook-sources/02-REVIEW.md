---
phase: 02-hook-sources
reviewed: 2026-12-15T08:05:24Z
depth: standard
iteration: 1
files_reviewed: 62
files_reviewed_list:
  - docs/competitive-analysis/pi-code-areas.md
  - docs/hooks-compatibility.md
  - docs/output-catalog.md
  - docs/prd/parity-gaps-prd.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/research/claude-hook-sources.md
  - docs/research/parity-gaps/hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/stage.ts
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/domain/hooks-composition.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/manifest.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/unsupported-components.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
  - features/hook/configuration.feature
  - features/hook/sources.feature
  - features/lib/hook-files.ts
  - features/lib/mcp-server-files.ts
  - features/lib/published-marketplace.ts
  - features/mcp-server/invalid-configs.feature
  - features/mcp-server/sources.feature
  - features/plugin/install-dependencies.feature
  - features/step_definitions/hook/sources.steps.ts
  - features/step_definitions/mcp-server/sources.steps.ts
  - features/step_definitions/plugin/publishing.steps.ts
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/plugin-info.ts
  - test/architecture/cross-surface-reason-parity.test.ts
  - test/architecture/hooks-foundation.test.ts
  - test/bridges/hooks/index.test.ts
  - test/bridges/hooks/stage.test.ts
  - test/domain/components/hooks.test.ts
  - test/domain/hooks-composition.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/install.messaging.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/shared/probe-classifiers.test.ts
findings:
  critical: 0
  warning: 4
  info: 5
  total: 9
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-15T08:05:24Z
**Depth:** standard
**Files Reviewed:** 62
**Status:** issues_found

## Summary

I reviewed the change `1c822565..HEAD` on `features/runtime-gaps`: the hook composer (`domain/hooks-composition.ts`), the split of `parseHooksValue` out of `parseHooksConfig`, the resolver fields (`hooksValue`, `hooksDeclaredEvents`, `hooksNamedFiles`, `hooksEntryFormRefused`, `refusal`), the `strict: false` preflight, the reason classifiers, the router fills from the staged copy (`stagedHooksPath`), `info`, the stage-time named-file check, the cucumber harness and scenarios, and the unit tests. I checked the code against `02-CONTEXT.md` and `02-UPSTREAM-PROBE.md`, and I ran one throwaway probe of `composeHooks` on edge inputs: nested arrays, numbers, booleans, a blank path, and `.`.

What holds:

- **Order.** The composition order matches the probe: standard file, then each manifest element in order, then the entry's per-event replacement, where `[]` clears an event and `{}` changes nothing.
- **No `plugin.json`.** The rule is implemented, and the standard file is still read.
- **D-CF5-27 skip.** A manifest path that names `hooks/hooks.json` is skipped under any `path.resolve` spelling.
- **`strict: false` conflict.** It checks the six keys as own properties, needs `=== false`, and counts an empty value. Both classifiers check it before every substring arm.
- **Event maps.** They go through `Map` and `Object.fromEntries`, so `__proto__` stays an own key and drops as an unknown event.
- **Removed names.** No reader still joins `pluginRoot` with a hooks path. `hooksConfigPath` and `standardFileRead` are gone, and so is every removed function name.
- **Generation.** `persistence/state-io.ts` is unchanged, so `STATE_SCHEMA_VERSION` stays 4.
- **Unit tests.** They use `withHermeticHome`, `withTempScopes`, or `os.tmpdir()`. None touches the real home directory.
- **Recorded divergences.** I did not report any divergence that 02-CONTEXT.md or the BACKLOG entries record.

What is wrong:

- **WR-01.** One refused case shows no Claude Code note in `info`: the entry path or array form on a plugin that has nothing else to install.
- **WR-02.** The refusal text for an inline source names a file that does not exist and gives no element index.
- **WR-03.** The cucumber scenario for the no-`plugin.json` rule cannot tell that rule from the entry's per-event replace.
- **WR-04.** Several comments this phase left behind now describe the old single-file reader.

I found no Critical defect.

## Warnings

### WR-01: The entry path or array form shows no note when the plugin has nothing else to install

**File:** `extensions/pi-claude-marketplace/domain/plugin-resolver.ts:1031`, `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:2373-2380`
**Issue:**

- **What the decision says.** 02-CONTEXT.md ("A source that is refused", first bullet, and "What the user sees") says Claude Code's sentence for the entry's path or array form reaches the user as an `info` `note:` line.
- **What the code does.** `hooksEntryFormRefused` rides only on the materializable arms (`materializableFields`). Take a plugin whose only declared component is an entry `hooks: "./x.json"`: no `hooks/hooks.json`, and no skills or other components. It resolves through the D-NSC-01 branch, `unavailable(name, unsupportedKindNotes(partial), partial)`. That arm carries `hooksDeclaredEvents` and `refusal` only, so the flag is lost.
- **Result in `info`.** `unavailableHookFields` sets `lenientHooksFile`, and `previewFileAdvisories` never sees `hooksEntryFormRefused`. `info` shows `(unavailable) {unsupported hooks}` with no explanation.
- **Proof.** The resolver test at `test/domain/plugin-resolver.test.ts:775-789` pins this arm as `{ state, installable, name, notes: ["contains hooks"] }`.

So the one refused case that D-CF5-20 still covers gets its sentence only when the plugin also has something installable.

**Fix:**

1. Carry the flag on the unavailable arm, and read it in each unavailable stand-in.

   ```ts
   // resolver-types.ts, ResolvedPluginUnavailableSchema
   hooksEntryFormRefused: Type.TOptional<Type.TLiteral<true>>;

   // plugin-resolver.ts, unavailable() extras
   ...(extras?.hooksEntryFormRefused === true && { hooksEntryFormRefused: true }),

   // info.ts, unavailableHookFields and nonInstallablePathFacts
   ...(resolved.hooksEntryFormRefused === true && { hooksEntryFormRefused: true }),
   ```

2. Add `hooksEntryFormRefused` to `ResolvedHookFields`.
3. Add an `info` unit case, and a scenario whose plugin has only an entry hooks path.

### WR-02: The refusal of an inline source names `hooks.json` and gives no element index

**File:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts:238-241,305-306`, `extensions/pi-claude-marketplace/domain/components/hooks.ts:316-320`
**Issue:**

- **Where the text comes from.** `parseHooksValue` always words a schema failure as `hooks.json failed schema validation: <instancePath>: <message>`. The composer copies it into `refusal` for a refused inline element of `plugin.json` and for a refused inline `hooks` object of the marketplace entry. `info` then shows it as the first `note:` line.
- **What the probe gave.** A manifest `hooks: [{ SessionStart: [[...]] }]` gave `hooks.json failed schema validation: /SessionStart/0: must be object`. A manifest `hooks: [[]]` or an entry `hooks: 5` gave `hooks.json failed schema validation: <root>: must be object`.
- **What the user sees.** The plugin may have no `hooks.json` at all, and the note does not say which array element or which file is wrong. Claude Code words the same defect as `hooks.0.SessionStart: ...` (probe section 3).
- **Inconsistent with the standard file.** A malformed `hooks/hooks.json` itself gets no `refusal` and no note. So the one source that is named `hooks.json` is the one that shows no note.
- **Comment.** The field comment on `hooksRefusal` (`hooks-resolution.ts:28-33`) says it holds "Claude Code's reason for a manifest hooks element". It also holds the entry's schema failure, which is neither a manifest element nor Claude Code's text.

**Fix:**

- Keep the `malformed hooks.json:` prefix on `note`, because both classifiers read it.
- Word `refusal` by its source, for example `hooks.<index><instancePath>: <message>` for a manifest array element (and `hooks<instancePath>` for a lone object), and `marketplace entry hooks<instancePath>: <message>` for the entry.
- One way: pass a label to a small wrapper in the composer instead of reusing `checked.reason` verbatim.
- Update the `hooksRefusal` comment, and add `info` cases for an inline manifest element and for an entry object.

### WR-03: The no-`plugin.json` scenario cannot tell HSRC-04 from HSRC-03

**File:** `features/hook/sources.feature:461-483`
**Issue:**

- **The scenario.** "A plugin with no plugin.json runs the hooks its marketplace entry declares" gives `hooks/hooks.json` one `UserPromptSubmit` hook (`f-guard`) and gives the entry one `UserPromptSubmit` hook (`e-guard`).
- **What the rule adds.** HSRC-04 differs from the per-event replace of HSRC-03 in one way: with no `plugin.json`, the events the entry does not name are dropped too (probe section 5: "The hooks of F did not run, even for events the entry does not name").
- **The gap.** Both files hook only the one event, so a plausible wrong implementation passes. For example, `applyEntryEvents(..., hasManifest)` always called with `true` still runs only `e-guard`.
- **Where it is covered.** The behavior is covered only by the unit case `HSRC-04: with no plugin.json, the entry's hooks are the plugin's hooks...` in `test/domain/hooks-composition.test.ts:737`.
- **Why that is not enough.** 02-CONTEXT.md lists "an entry with no `plugin.json`" among the scenarios that must each fail without the change. The cucumber skill requires a user-visible behavior to be a scenario that a wrong implementation fails.

**Fix:** Give `hooks/hooks.json` a second event that the entry does not name, such as a `PreToolUse` `Bash` `f-pre` hook. Then have the scripted model call `bash`, and assert with `the hooks record these runs in any order:` that only `e-guard` runs. Or add an `info` scenario that shows the hooks line holds only the entry's event.

### WR-04: Comments describe the single-file reader that this phase removed

**File:**

- `extensions/pi-claude-marketplace/domain/plugin-resolver.ts:23-30`
- `extensions/pi-claude-marketplace/domain/components/hooks.ts:3-8`, `:361-365`
- `extensions/pi-claude-marketplace/bridges/hooks/stage.ts:36-49`

**Issue:** Each comment states something that is no longer true:

- **`plugin-resolver.ts:23-30`.** The header says "the discovery path is the convention file `<pluginRoot>/hooks/hooks.json`, parsed through `parseHooksConfig`". The resolver now composes three sources through `composeHooks` and `parseHooksValue`, and it never calls `parseHooksConfig`.
- **`components/hooks.ts:3-8`.** The file header says `parseHooksConfig` is "Consumed by `domain/plugin-resolver.ts`". Its only callers are now the two sites in `bridges/hooks/event-router.ts`.
- **`components/hooks.ts:361-365`.** The `skipIfMap` JSDoc names "callers that only need the installable verdict (resolver `list`/`info` probe)". No such caller exists any more. BACKLOG HOOKSKIPIFMAP-01 records the dead option, but not the false comment.
- **`stage.ts:36-49`.** The `hookConfigPathFor` JSDoc lists the read sites that "compose the same one-line join inline": `event-router.ts` and "the summary read in `orchestrators/plugin/info.ts`". It ends "The three stay in step". `info.ts` does not read the staged copy. This phase added a new read site with the same join, `stagedHooksPath` in `orchestrators/plugin/shared.ts:237-242`, and the comment does not name it.

The typescript-style rules class comment findings as Warning.

**Fix:** Rewrite the three passages as present-tense facts:

- The resolver composes the hooks of every source through `domain/hooks-composition.ts`.
- `parseHooksConfig` serves the event router's load of the staged copy.
- The bridge's write path and its readers are `event-router.ts` and `orchestrators/plugin/shared.ts::stagedHooksPath`.

Drop the `info.ts` claim and the count. Fix the `skipIfMap` sentence now, or point it at HOOKSKIPIFMAP-01.

## Info

### IN-01: The resolve-time containment check and the read of a named file are separate steps

**File:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts:150-197`, `extensions/pi-claude-marketplace/bridges/hooks/stage.ts:244-253`
**Issue:**

- **The gap.** `containedNamedPath` runs `assertPathInside`, which refuses links. Then `loadNamedFile` calls `statKind`, which is `stat` and follows links, and then `readFileText`, which also follows links. A path segment swapped for a link between the check and the read is read through the link.
- **What the stage check covers.** The stage-time `assertNamedFilesContained` checks the path again, but the staged bytes are the in-memory value from the resolve-time read. So the stage check cannot catch a swap that happened before the read and was undone after it. It also refuses a later swap that changed nothing that is staged.
- **Risk.** It is low, because the plugin tree is the user's own clone or directory. But the stage check reads as a guard on the staged content, and it is not one.

**Fix:** Do one of these:

- Read the named file through a handle: open with `O_NOFOLLOW` and compare `fstat` with the `lstat` of the checked path.
- Document in `assertNamedFilesContained` that it is a path-shape recheck (defense in depth, NFR-10) and does not cover the bytes read at resolve time.

### IN-02: A duplicate file is detected by exact path text, so a case-insensitive filesystem loads one file twice

**File:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts:162-184`
**Issue:**

- **The comparison.** `namesStandardFile` and `namesLoadedFile` compare `path.resolve` strings byte for byte. The test `HSRC-02: tells two spellings that differ in case apart` pins this.
- **The effect.** On a case-insensitive filesystem (the default on macOS and Windows), `./Extra.json` and `./extra.json` load one file twice. `./Hooks/hooks.json` loads the standard file a second time instead of taking the D-CF5-27 skip. Its groups are then composed and listed twice in `info`.
- **Upstream.** Claude Code decides "the same file" after resolving the path (probe section 2).
- **Run-time effect.** The run-time dedupe (D-CF5-10) hides the doubled command handlers when hooks run, but not on the `info` hooks line or in other handler types.

**Fix:** Compare a `realpath` or an `(dev, ino)` pair from `stat` once containment has passed. Containment already refuses every link, so this adds only the case and normalization fold. Or record the choice as a decision.

### IN-03: An author-written absolute hooks path reaches a row's cause text unredacted

**File:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts:157`, `extensions/pi-claude-marketplace/shared/errors.ts:1229-1231`
**Issue:**

- **`info` redacts it.** It runs `redactAbsolutePaths` on `refusal` (T-02-13).
- **The other path does not.** The same text also goes into `notes`, for example `malformed hooks.json: Path escapes plugin directory: /abs/x.json (hooks)`. `PluginShapeError` joins those notes into its message (`Plugin "<p>" is no longer installable: ...`). That message reaches the dependency-move cause text that `features/plugin/install-dependencies.feature` shows, and `serializeCauseChain` redacts credentials only.
- **Risk.** The path is the plugin author's text, not a path the extension derived from the user's machine, so the exposure is small. But the two surfaces are inconsistent.

**Fix:** Run `redactAbsolutePaths` on the reasons where `PluginShapeError` builds its message. Or word the escape note with the redacted path when it is built, and keep the raw text only for the debug line.

### IN-04: `unavailable()` receives the whole mutable accumulator as its options bag

**File:** `extensions/pi-claude-marketplace/domain/plugin-resolver.ts:1031`
**Issue:**

- **The call.** `unavailable(name, unsupportedKindNotes(partial), partial)` passes `PartialResolution` where the parameter type is `{ hooksDeclaredEvents?; refusal? }`.
- **Why it is fragile.** It works only because `PartialResolution` has no `refusal` key; it has `hooksRefusal`. If someone later adds a `refusal` field to the accumulator, or renames `hooksRefusal` to `refusal` as 02-07 did for the private key, a refusal would leak into the D-NSC-01 arm silently.
- **Record.** 02-02's questionable decision 5 notes the `exactOptionalPropertyTypes` reason.

**Fix:** Pass a conditional spread: `...(partial.hooksDeclaredEvents !== undefined && { hooksDeclaredEvents: partial.hooksDeclaredEvents })`. It satisfies `exactOptionalPropertyTypes`.

### IN-05: The containment check runs before the D-CF5-27 skip, so naming the standard file can refuse a plugin

**File:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts:210-222`
**Issue:**

- **Unnamed standard file.** `hooks/hooks.json` is read through `stat` and `readFile`, which follow links, and the stage walk refuses only a link that leaves the plugin. So a plugin whose `hooks/` directory, or `hooks/hooks.json`, is a link inside the plugin root loads.
- **Named standard file.** When `plugin.json` also names `./hooks/hooks.json`, `namedFileElement` runs `resolveContainedComponentPath` first. That check refuses every link, so the plugin becomes `unavailable` with `Path escapes plugin directory: ./hooks/hooks.json (hooks)`.
- **Why that is wrong.** D-CF5-27 says that naming the standard file changes nothing.

**Fix:** Compare the lexical `path.resolve(pluginRoot, raw)` with `standardPath` before the containment check, and skip with the D-CF5-27 debug line when they are equal. Keep the containment check for every other path.

---

_Reviewed: 2026-12-15T08:05:24Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
