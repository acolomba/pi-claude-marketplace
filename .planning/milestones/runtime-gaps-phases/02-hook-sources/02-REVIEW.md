---
phase: 02-hook-sources
reviewed: 2026-12-15T09:12:06Z
depth: standard
iteration: 2
files_reviewed: 23
files_reviewed_list:
  - .planning/BACKLOG.md
  - .planning/phases/02-hook-sources/02-REVIEW-FIX.md
  - docs/hooks-compatibility.md
  - docs/output-catalog.md
  - extensions/pi-claude-marketplace/bridges/hooks/stage.ts
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/domain/hooks-composition.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - features/hook/handler-types.feature
  - features/hook/sources.feature
  - features/skill/root-source-entries.feature
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/plugin-info.ts
  - test/domain/components/hooks.test.ts
  - test/domain/hooks-composition.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/orchestrators/plugin/info.test.ts
findings:
  critical: 0
  warning: 3
  info: 2
  total: 5
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report (iteration 2)

**Reviewed:** 2026-12-15T09:12:06Z
**Depth:** standard
**Files Reviewed:** 23
**Status:** issues_found

## Summary

I reviewed the fixes to the iteration 1 findings: `git diff da475565..HEAD`, 7 commits and 23 files. I checked each claim in 02-REVIEW-FIX.md against the code. I did not take the report's word for any of them.

How I checked:

- **Probe scripts.** Three probe scripts under the scratchpad, run with `node --import scripts/isolated-pi-home.mjs`. They called `composeHooks` and `parseHooksValue` with in-memory and real temporary trees, and ran `redactAbsolutePaths` on each refusal.
- **Redaction surfaces.** I read every redaction site that the IN-03 question names, and the row builders that hold a resolver error as a cause.
- **Upstream text.** I matched the D-CF5-27 debug sentence against the Claude Code 2.1.346 binary. It is the same: `names the standard hooks/hooks.json, which loads on its own; loaded once`.

I ran no cucumber, no `npm run check`, and no unit test file.

What holds:

- **WR-01.** The flag is on the unavailable arm. All three unavailable stand-ins in info carry it: the path source (`info.ts:2431`), the installed row (`info.ts:2889`), and the warm git row (`info.ts:3171`). The catalog pins moved by one in all four places. Nothing saves the field: `hooksEntryFormRefused` appears only in the resolver, the resolver types, and info.
- **WR-03, WR-04, IN-01, IN-04.** Fixed as claimed. The WR-03 scenario now fails if `hasManifest` is wired wrong: the run table is an exact match, and `f-pre` would add a `PreToolUse` row.
- **IN-05.** The early skip is safe. It takes `./hooks/hooks.json/`, `hooks//hooks.json`, `./hooks/./hooks.json`, and `../<plugin>/hooks/hooks.json` (probe). Each of these spellings also took the skip before the fix: the lexical containment check passed and then the standard-file check matched. So the only change is for a link inside the plugin, which is what the fix intended. A path that leaves the plugin and comes back loads nothing extra, because the standard file loads once anyway. An absolute path is still refused. A different case does not take the skip, which BACKLOG HOOKSRCCASE-01 records.
- **WR-02, inline sources.** These are fixed. No classifier, debug consumer, or catalog fixture reads the old `/pointer` text. The remaining `/description: expected array` and `/hooks expected object` strings in `test/architecture/cross-surface-reason-parity.test.ts` and `install.messaging.test.ts` are made-up notes for the classifiers, which read only the `malformed hooks.json:` prefix. `<root>` appears only for a file. An inline root failure reads `hooks.0: must be object` or `marketplace entry hooks: must be object`, which is correct. `redactAbsolutePaths` no longer cuts a location, because a dotted location has no `/`.
- **WR-02, side effects.** A plugin that is unavailable for another reason, with a healthy `hooks/hooks.json`, gets no hooks note: the composer sets `hooksRefusal` only when a hooks source fails. `list` and the row reasons do not change, because every note still starts with `malformed hooks.json:`.

What is wrong:

1. **Named-file reasons (WR-01).** The WR-02 fix names inline sources only. A file that a manifest path names, and that fails the schema or is not JSON, still gets a reason that names `hooks.json` or nothing. The new comments and both docs say that every reason names its source.
2. **IN-03 (WR-02).** The fixer skipped IN-03 because every row cause goes through `redactCauseChain`. That is not true. The direct `enable` row shows the resolver's reasons as its cause, and it removes no path. This is my answer to the coordinator's question.
3. **Control characters (WR-03).** The refusal reaches `info` with control characters intact. WR-02 added the standard file's JSON parser text and its raw event keys to this surface.

## Warnings

### WR-01: A named hooks file that fails the schema or is not JSON still gets a reason that does not name it

**File:** `extensions/pi-claude-marketplace/domain/components/hooks.ts:180-191`, `extensions/pi-claude-marketplace/domain/hooks-composition.ts:202-206`, `extensions/pi-claude-marketplace/domain/hooks-resolution.ts:28-33`, `docs/hooks-compatibility.md:628`, `docs/output-catalog.md:3369`

**Issue:** `hookValidationReason` words every non-inline failure as `hooks.json failed schema validation: <location>`. `loadNamedFile` passes `(message) => message`, so a JSON failure gives V8's bare text. The probe used `plugin.json` with `"hooks": "./extra/lib.json"`:

| `extra/lib.json` holds | `refusal` (the first `note:` in info) |
| --- | --- |
| `{"hooks":{"Stop":"x"}}` | `hooks.json failed schema validation: Stop: must be array` |
| `not-json` | `Unexpected token 'o', "not-json" is not valid JSON` |
| a command handler with no `command` | `hooks.json failed schema validation: Stop.0.hooks.0: must match "then" schema` |

Three problems follow:

- **Wrong file.** The first and third rows match a broken `hooks/hooks.json` byte for byte, so the user looks in the wrong file. The plugin may have no `hooks/hooks.json` at all.
- **Wrong location.** The location also leaves out the file's own `hooks.` key, because the check runs on the unwrapped value.
- **No source.** The second row names no source.

This iteration's text states the opposite:

- The `hooksRefusal` comment says "It names the source: `hooks/hooks.json`, a file that a manifest path names, ...".
- `docs/hooks-compatibility.md` says "the reason names the source ... A broken `hooks/hooks.json` gives a reason that starts with `hooks.json`".
- `docs/output-catalog.md` says "it names the source".

**Fix:** Name the file as the manifest writes it in the named-file reasons, the same way the `Path not found` and `Path escapes` reasons already do. Keep the `malformed hooks.json:` note prefix. For example:

```ts
// hooks-composition.ts, loadNamedFile
const parsed = parseFileText(
  text,
  "named-file",
  (message) => `${raw}: ${message}`,
  context.debug,
  (reason) => `${raw}: ${reason}`, // schema reasons, located from the file root: hooks.Stop
);
```

If `parseHooksValue` gives a located reason for the `named-file` form, the location should start at the file root (`hooks.Stop`), as in Claude Code. Add a composer case and an info case for a named file that fails the schema. If the reason stays as it is, correct the comment and the two docs instead.

### WR-02: The IN-03 skip rests on a false claim: the `enable` row shows the resolver's reasons with no path removed

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts:3340-3370` (`enableFailedRow`, `cause: outcome.cause`), `:3102-3108`; `extensions/pi-claude-marketplace/shared/notification-resolve.ts:594-599`

**Issue:** 02-REVIEW-FIX.md skips IN-03 because "every row cause is rebuilt through `redactCauseChain`". It cites `dependency-move.ts:423`, `install.messaging.ts:384`, and `reconcile/apply-outcomes.ts`. Those three sites do redact. The direct `enable` row does not:

- **How the path gets in.** Enabling a disabled plugin rebuilds it through `runInstallLedger`, and that path runs `requireInstallable(..., "install")`. A refused hooks source therefore throws `PluginShapeError` (`not-installable`, not partialable). Its message joins the resolver notes.
- **Why the brace is empty.** `enableFailureReasons` returns `[]` for that shape. The comment at `enable-disable.messaging.ts:279` says so: "surfacing the cause via the 4-space-indent trailer".
- **Why nothing redacts it.** `enableFailedRow` sets `cause: outcome.cause` raw. `resolveFailure` runs only `serializeCauseChain`, which removes credentials and leaves paths. Nothing in `notification-resolve.ts` or `notification-present.ts` redacts a `PluginFailedMessage` cause.
- **What the user sees.** The existing test `WR-02: an enable whose persisted installable gate is stale ...` (`test/orchestrators/plugin/enable-disable.test.ts:3461`) pins exactly this shape: `cause: Plugin "foo-plugin" is not installable: contains lspServers`. With `"hooks": "/opt/author/x.json"` in the plugin's `plugin.json`, the same row reads `cause: Plugin "p" is not installable: malformed hooks.json: Path escapes plugin directory: /opt/author/x.json (hooks)`. `info` reduces that path to `x.json` (T-02-13).
- **A path of the user's machine.** The same trailer also shows `source dir does not exist: <pluginRoot>` (`plugin-resolver.ts:710`) for a missing clone. That note is the user's own absolute path. It is older than this phase, and the D-07 and T-55-02-02 policy covers it.
- **The orchestrated path.** The typed result at `enable-disable.ts:3106` carries `cause: errorMessage(outcome.cause)`, also unredacted. Import redacts the partials it renders. I did not trace whether it renders this string.

What I checked and found safe:

- **`update`.** Preflight's `candidateFailure` catches every resolver error. A `no-longer-installable` skip keeps its message only in `notes`, and the update row shows `notes` only for `dependents constrain`. Its raw-cause branches (`update-flow.ts:1100`, `:1315`) cannot receive this error.
- **`install`.** It gives an entity row with closed reasons and no cause.
- **`reinstall`.** It shows a cause only for layer refusals, a held lock, and unreadable declarations (`isRenderedCause`).
- **`import`.** It rebuilds the message from the narrowed reason tokens.
- **Dependency moves and `apply`.** They go through `redactCauseChain`.
- **JSON mode.** It carries the same serialized cause as text mode, so it shares the `enable` gap and has no other.

**Fix:** Redact the `enable` row's cause the way install does with `installDisplayCause`:

```ts
// enable-disable.ts, enableFailedRow
cause: redactCauseChain(outcome.cause),
```

Do the same for the typed result's `cause` string. Or redact once where `PluginShapeError` builds its message. Add an `enable` test whose plugin's `plugin.json` names an absolute hooks path, and assert that the cause shows `x.json`.

### WR-03: The hooks refusal reaches `info` with raw control characters, now including text from `hooks/hooks.json`

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:1094`, `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1019-1021`, `extensions/pi-claude-marketplace/domain/hooks-composition.ts:103-106`

**Issue:** `previewFileAdvisories` passes the refusal through `redactAbsolutePaths` only. The renderer writes `    note: ${note}`, and `redactPluginInfo` removes credentials only. In the same list, a refused skill path goes through `forMessage`, which escapes `\p{Cc}` and `\p{Cf}` (`component-paths.ts:96`). The hooks refusal does not. The probe showed what passes through unchanged:

- **Event keys.** A `hooks/hooks.json` of `{"hooks":{"\u001b[2J\u001b[31mX":5}}` gives `hooks.json failed schema validation: \u001b[2J\u001b[31mX: must be array`. The escape sequences reach the terminal and can clear the screen or recolor text. WR-02 made this text an `info` note for the first time. In iteration 1, the standard file's refusal was not shown.
- **JSON parser text.** `{"hooks": tru` followed by a newline and `  ✓ fake-row v9 (installed)` gives `hooks.json is not valid JSON: Unexpected token '\n', ..."ooks": tru\n  ✓ fake-...`. V8 quotes a window of the file with its line breaks, so a plugin can start a new line in `info` output that looks like a row. This text is also new to `info` in this iteration.
- **Manifest paths.** `"hooks": "./a\n    note: fake.json"` gives `Path not found: ./a\n    note: fake.json (hooks)`, which forges a `note:` line. This surface dates from iteration 1, where I did not report it.

The plugin's files are untrusted input. The rest of the extension escapes control characters in author text before showing it: `forMessage`, `terminalSafeHookNotice`, and `compactOutput`.

**Fix:** Escape the refusal where info shows it, as for the skill paths:

```ts
...(resolved.refusal === undefined ? [] : [forMessage(redactAbsolutePaths(resolved.refusal))]),
```

Or escape in `refused()` for the `refusal` and `note` fields, and keep the raw text for the debug line, which `hookDebugLog` already makes safe. Add an info case with an escape sequence in an event key, and one with a line break in a manifest path.

## Info

### IN-01: The dotted location keeps JSON Pointer escapes

**File:** `extensions/pi-claude-marketplace/domain/components/hooks.ts:187`

**Issue:** `first.instancePath.replaceAll("/", ".")` turns the pointer into dots, but it does not decode `~1` (`/`) or `~0` (`~`) in a segment. The probe used an event key `a/b~c` with a bad value and got `hooks.a~1b~0c: must be array`. Claude Code joins the raw keys and shows `hooks.a/b~c`. 02-REVIEW-FIX.md mentions this choice, but no decision records it.

**Fix:** `instancePath.split("/").slice(1).map((s) => s.replaceAll("~1", "/").replaceAll("~0", "~")).join(".")`, with the empty-root case kept. Or record the choice beside HOOKSRCCASE-01.

### IN-02: No test covers the entry-form note on the warm git stand-in

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:3160-3172`, `test/orchestrators/plugin/info.test.ts:11798-11853`

**Issue:** Commit 052c6a9c says the flag reaches "not installed, installed, and warm git". The new info tests cover the path-source row and the installed row. The new scenario covers a path source. The warm git row gets the flag through the same `unavailableHookFields` spread, so it works by reading the code. But no test fails if the spread is removed from that one call site, and direct coverage does not notice, because the spread line also runs for other warm git rows.

**Fix:** Add one info case for a warm git plugin whose entry gives `hooks` as a path and that has nothing else to install, and assert the `ENTRY_HOOKS_FORM_NOTE` line.

## Iteration 1 findings, as verified

| ID | Title | Status |
| --- | --- | --- |
| WR-01 | The entry path or array form shows no note when the plugin has nothing else to install | Fixed. The arm, the three stand-ins, the catalog state, and a scenario are in place. The warm git stand-in has no test (IN-02). |
| WR-02 | The refusal of an inline source names `hooks.json` and gives no element index | Fixed for inline sources and for the standard file. Still open for named files (WR-01). The new note text adds control characters to `info` (WR-03). |
| WR-03 | The no-`plugin.json` scenario cannot tell HSRC-04 from HSRC-03 | Fixed. |
| WR-04 | Comments describe the single-file reader that this phase removed | Fixed. |
| IN-01 | The resolve-time containment check and the read of a named file are separate steps | Fixed as documentation. The stage check is now described as a path-shape recheck. |
| IN-02 | A duplicate file is detected by exact path text | Recorded as BACKLOG HOOKSRCCASE-01. Not reviewed again. |
| IN-03 | An author-written absolute hooks path reaches a row's cause text unredacted | Not fixed. The reason for the skip is false for `enable` (WR-02). |
| IN-04 | `unavailable()` receives the whole mutable accumulator as its options bag | Fixed. |
| IN-05 | The containment check runs before the D-CF5-27 skip | Fixed. Edge spellings checked; no change except for links. |

---

_Reviewed: 2026-12-15T09:12:06Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
