---
phase: 03-install-values-and-unset-options
reviewed: 2026-12-27T03:40:00Z
depth: standard
files_reviewed: 36
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
  - extensions/pi-claude-marketplace/domain/option-fill.ts
  - extensions/pi-claude-marketplace/domain/option-state.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/user-config.ts
  - extensions/pi-claude-marketplace/edge/completions/data.ts
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
  - extensions/pi-claude-marketplace/orchestrators/content-fill.ts
  - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/shared/completion-cache.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-present.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-context.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
findings:
  critical: 0
  warning: 1
  info: 5
  total: 6
  necessity: 0
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-27T03:40:00Z
**Depth:** standard
**Files Reviewed:** 36
**Status:** issues_found

## Summary

The review covered `git diff bd14c6fb3fb609123ed3fc982413510f65b7a50b 7e462c1743bc8b8130a63de67f8caef8327c32a5` over the 36 source files. One warning: tab completion can change a value that the user typed after `install --config`, and the changed value is then saved. Five smaller points follow.

Probes ran the extension with a stub Pi host, a throwaway home, and dummy values. The first two areas below were checked by probe and by reading, the other three by reading only. All are clean:

- **`install --config`:** a refused pair, a plugin with no options, a plugin already installed or disabled, a second scope, and `--local` behaved as D-PO3-03 says. The notice of a held-back server stayed after a save that did not set its option. An orchestrated install saves and reports nothing.
- **Typed values:** 510 lines that put `--config` on each command, in several forms, echoed a value only when a quote joined the whole argument (IN-02). The `install` and `configure` usage errors repeated nothing.
- **Locks:** the save runs after the install lock is released, and the scopes sync one after the other. No path takes a lock twice, and no write runs outside a lock.
- **Option states:** the list, `info`, the install line, hooks, content, and MCP agree about set, not set, and not usable within the rules of D-PO3-02 and D-PO3-04.
- **State migration and status cache:** `loadState` removes the old kind without a write, a second run changes nothing, and the old note text matches the one that earlier code wrote. A status cache of the earlier format is not read.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Completion after `install --config` rewrites the typed value

**File:** `extensions/pi-claude-marketplace/edge/completions/provider.ts:406-443`

**Issue:** The `install` completions rebuild the argument text from its words, joined by one space (`argumentTextPrefix`). A quoted value can hold two spaces, a tab, or a line end. An accepted item then replaces the whole argument text and changes the value.

```text
typed:     install demo@fx --config url="a  b" --pa
offered:   install demo@fx --config url="a b" --partial
```

The install then saves `a b`, and nothing tells the user. `--scope <Tab>` does the same. Flags are also offered inside an open quote: `install demo@fx --config url="a -` gives `... url="a --scope `. The `configure` branch keeps the typed bytes (`provider.ts:384-392`), so only `install` is affected.

**Fix:** Keep the text before the current word as typed, and offer nothing inside an open quote.

```ts
// after `verb` is known
const holdsValue = verb === "install" && tokens.includes(CONFIG_FLAG);
const head = holdsValue ? prefix.slice(0, prefix.length - current.length) : headPrefix;
if (holdsValue && !quotesEncloseWholeValues(head)) {
  return [];
}
```

Use `head` for every `install` item, the plugin reference items too. Add a unit row with two spaces inside a quoted value.

## Info

### IN-01: A pair before the plugin reference stops plugin completion

**File:** `extensions/pi-claude-marketplace/edge/completions/provider.ts:421-423`

**Issue:** D-PO3-03 lets `--config` stand anywhere after `install`. `extractPositionals` drops the flag but keeps its pair as a positional, so `install --config url=1 de<Tab>` offers nothing. `install --partial de<Tab>` offers `demo@fx`.

**Fix:** For `install`, remove each `--config` and the word after it before the positionals are counted.

### IN-02: A quoted whole argument is echoed by the commands that refuse `--config`

**File:** `extensions/pi-claude-marketplace/edge/router.ts:375-378`

**Issue:** `upToConfigFlag` looks for a token that is `--config` or starts with it. A quote around the reference and the flag makes one token that starts with the reference, so the line is not cut. `uninstall "demo@fx --config url=DUMMY"` prints `⊘ fx --config url=DUMMY (failed) {marketplace not added}`, and JSON mode records the same. An open quote does this too: `uninstall 'demo@fx --config url=DUMMY`. `list`, `info`, `update`, `enable`, `disable`, `reinstall`, and the `marketplace` verbs behave the same. D-PO3-03 says that a refusing command never repeats the text after the flag. It needs two user errors, so the risk is low.

**Fix:** Also cut at the first `--config` in the raw line that follows a space or a quote, and take the earlier of the two places.

### IN-03: A line without `--config` gets the `--config` sentence

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts:106` and `:139`

**Issue:** Any `install` line that holds `=` goes through `isPlainInstallLine`. `install demo@fx --scope=user` now says `install takes one <plugin>@<marketplace> reference and its flags. Put quotes around a --config value with spaces.` Before this phase it said `Unknown flag: "--scope=user".` The new text does not name the fault.

**Fix:** Drop the second sentence when the line holds no `--config`. The first sentence repeats nothing of the line, so D-PO1-09 still holds.

### IN-04: Format characters in an option title reach the list

**File:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1517-1519`

**Issue:** `onOneLine` removes white space and control characters (`\p{Cc}`) but not format characters (`\p{Cf}`). A title that holds U+202E reaches `configure <plugin>@<marketplace>` as written and can reverse the rest of the row, the state words included.

**Fix:** `text.replaceAll(/[\s\p{Cc}\p{Cf}]+/gu, " ").trim()`. This also splits emoji that use U+200D, so limit the class to the direction marks if titles must keep them.

### IN-05: A doc comment stands on the wrong declaration

**File:** `extensions/pi-claude-marketplace/edge/completions/provider.ts:317-324`

**Issue:** The block that describes `flagValueCompletions` now stands above `FLAGS_WITH_TYPED_VALUE`, and the function has no comment.

**Fix:** Move the constant above the block.

---

_Reviewed: 2026-12-27T03:40:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
