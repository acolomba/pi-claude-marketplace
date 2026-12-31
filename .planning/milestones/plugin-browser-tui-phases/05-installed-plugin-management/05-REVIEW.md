---
phase: 05-installed-plugin-management
reviewed: 2026-12-27T13:30:00Z
depth: standard
files_reviewed: 21
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/omitted-parts.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/uninstall.test.ts
  - test/edge/handlers/plugin/update.test.ts
  - test/orchestrators/plugin/dependency-index.test.ts
  - test/orchestrators/plugin/dependency-move.test.ts
  - test/orchestrators/plugin/omitted-parts.test.ts
  - test/orchestrators/plugin/removal-preview.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
findings:
  critical: 0
  warning: 3
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-27T13:30:00Z
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

This review covers the command side of Phase 5: `git diff c58db3405..HEAD` for the 21 files above. The browser files were read as callers only. The test files were read for assertions that can pass without proof, not line by line.

No path was found that deletes saved data, a plugin or a dependency that the question did not name. No path was found that lets an update of one plugin leave out a part that its form did not show, beyond the limits that `05-CASES.md` already lists.

Two results of the browser disagree with the disk. Both need an error that ends a command on several plugins after some plugins already changed. Both were reproduced with the real update and reinstall operations. The third finding is about two comments that forbid what the code now does.

What was traced and found correct:

- **Removal.** `decideRemoval` compares scope, layer, declarations, needers, `--keep-data` and `--prune` under the state lock. The sweep makes the same `pruneOrphans` call over the same snapshot, so it can take only what the question named.
- **Consent of one update.** `declineUnshownOmissions` runs before the disabled-record write and before any dependency moves. A missing offer counts as "nothing was shown". The parts are compared under the same names that Info prints.
- **Typed commands.** Without the options of the browser, `shownOffer` and `onProgress` have no effect. The hook helpers in `omitted-parts.ts` equal the code that left `info.ts`, and `declaredNeeders` equals the code that left `uninstall.ts`.
- **Retry.** `changeRest` runs one command at a time, holds no lock between them, and passes the gates again for each one. A sync failure stops only its own marketplace.
- **Project rules.** `readDependents`, Info and the removal question use no network and take no lock. No new module writes to the disk or prints outside the one output channel.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: An update that an error ends hides the plugins that it already updated

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:763-773`
**Classification:** WARNING
**Confidence:** high. Reproduced with the real update operation and a temporary home.

**Issue:** `reinstallResult` handles a command that an error ended (`hasThrown`). `updateResult` has no such branch. `updatePluginsWith` can throw after it changed plugins: it rethrows an invalid GitHub base URL (`update-flow.ts:573` and `:632`) before it prints the rows of the plugins that are done. The browser then shows only the text of the error. It names no updated plugin and marks no reload as due, although the events already say `settled … updated`.

**Sequence:**

1. `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` is `https://example.invalid/a=b`.
2. A marketplace in a local folder has `alpha` (1.0.0 installed, 2.0.0 offered) and `beta` with a GitHub source.
3. The user runs `Plugin actions`, `Update plugins`, `All`.

| | Observed |
| --- | --- |
| Record of `alpha` | 2.0.0, with the skill `alpha-hello` staged |
| Message | `Command failed unexpectedly.` and nothing else |
| Reload due | No |

With a valid base URL that nobody answers, the same run says `Updated 1 plugin. Failed: beta.` and marks a reload as due.

The user reads a complete failure, while Pi has new files that it did not load. A second attempt fails in the same way. After the variable is corrected, `alpha` counts as current, so nothing ever names its update.

**Fix:** Say it as the reinstall does, and take the reload from the events.

```ts
const moved = events.filter(
  (event) => event.kind === "settled" && event.outcome === "updated",
);
const reload = needsReload(items) || moved.length > 0;
if (hasThrown(items) && moved.length > 0) {
  const text = textOf(items) + " Some plugins are updated already. Reload Pi to use them.";
  return { text, info: undefined, success: false, reload };
}
```

The events hold the names, so the sentence can also list them. The unit test "is the text of the command when its rows leave out a plugin that moved" expects `reload: false` for a settled `updated` event and has to change with this.

### WR-02: A reinstall that an error ends asks for a reload that the browser does not offer

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:784-789`
**Classification:** WARNING
**Confidence:** high. Reproduced with the real reinstall operation and a temporary home.

**Issue:** The result says `Some plugins may be reinstalled already. Reload Pi to use them.`, but `reload` comes from `needsReload(items)`. An `internal-error` takes that value from the rows that the command printed before, and a reinstall prints its rows only at its end. So the value is false unless an earlier command of the same browser printed a row that needs a reload. The sentence itself is a decision of plan 05-07 and is not the finding. The finding is that no reload becomes due.

**Sequence:** The setup of WR-01, then `Reinstall plugins` for `All`. `alpha` was replaced on the disk, and its record says 2.0.0. The message has the sentence above. The notice `Changes applied. Reload now ^R` does not appear, and `Ctrl+R` does nothing, because `session.reloadDue` is false. When a user closes the browser, nothing reminds them.

**Fix:** The command has no events, so treat the reload as due whenever an error ended it. A reload without need does no harm.

```ts
if (hasThrown(items)) {
  const rest = "Some plugins may be reinstalled already. Reload Pi to use them.";
  return { text: textOf(items) + " " + rest, info: undefined, success: false, reload: true };
}
```

The unit test "says that plugins can be missing from an error that ended the command" expects `reload: false` and so protects the fault. It has to change too.

### WR-03: Two comments forbid what `finishPreflight` now does

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts:995-999`, `:1399-1401`, `:1420`
**Classification:** WARNING
**Confidence:** high. This is a reading of the code. No wrong behavior exists today.

**Issue:** `finishPreflight` passes `prepared.constraint` to `finishDisabledPreflight`. Before this phase the caller passed `constraintFromVerdict(verdict)`. Two comments still state the old rule under D-10-13 and D-10-17a:

- Line 996: the caller passes its own result, "never `preflight.constraint`, which would make the prepared slot a second consumer and re-open D-10-17a".
- Line 1399: "the ONE consumer of this slot is `update-swap.ts`'s `updated`-outcome literal".

Both are false now. The two values are equal, so the output is the same.

**Sequence:** Someone later changes what `prepared.constraint` holds for the swap alone and trusts line 1399. The row of a disabled plugin then changes with it, and no comment warns about that.

**Fix:** Keep the rule and pass the verdict's own result again.

```ts
return finishPreflight(options, prepared, constraintFromVerdict(verdict));

async function finishPreflight(
  options: PreparePluginUpdateOptions,
  prepared: PreparedPluginUpdate,
  constraint: UpdateConstraintDisclosure | undefined,
): Promise<PreparedPluginUpdate | UpdatePreflightOutcome> {
  // ...
  return isRecordedButDisabled(prepared.record) && options.judgeOnly !== true
    ? finishDisabledPreflight(options, prepared, constraint)
    : prepared;
}
```

If the second consumer is wanted, correct both comments instead, and the one at `update-swap.ts:1945`, which also calls the swap the only justified consumer.

---

_Reviewed: 2026-12-27T13:30:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
