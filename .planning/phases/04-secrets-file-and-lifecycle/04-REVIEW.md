---
phase: 04-secrets-file-and-lifecycle
reviewed: 2026-12-27T07:57:39Z
depth: standard
files_reviewed: 33
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts
  - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
  - extensions/pi-claude-marketplace/domain/option-fill.ts
  - extensions/pi-claude-marketplace/domain/option-state.ts
  - extensions/pi-claude-marketplace/domain/option-values.ts
  - extensions/pi-claude-marketplace/domain/user-config.ts
  - extensions/pi-claude-marketplace/edge/completions/data.ts
  - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
  - extensions/pi-claude-marketplace/persistence/config-write-back.ts
  - extensions/pi-claude-marketplace/persistence/locations.ts
  - extensions/pi-claude-marketplace/persistence/saved-options.ts
  - extensions/pi-claude-marketplace/persistence/secrets-io.ts
  - extensions/pi-claude-marketplace/shared/atomic-json.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-mcp.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/option-remedies.ts
findings:
  critical: 0
  warning: 1
  info: 3
  total: 4
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-27T07:57:39Z
**Depth:** standard
**Files Reviewed:** 33
**Status:** issues_found

## Summary

The diff `17179d0a..83b243e3` of the 33 source files was reviewed against D-PO4-01 to D-PO4-07. No path was found that puts a stored secret into a result, a debug line, a process variable, `mcp-adapter.json`, an agent file, the index, or the state file. One typed secret can still be repeated by a refusal (WR-01).

Clean areas:

- **Secrets file write.** A probe with umask 0 and an old file of mode 0666 gave mode 0600. `write-file-atomic` opens its temporary file with that mode. A link at the file is refused, an unreadable file is never replaced, and other members and plugins stay. `__proto__` keys stay own properties.
- **Parser text.** No error or debug line carries the JSON parser's message of either file.
- **Who gets a secret.** A secret never enters `mcpValues`, so no MCP entry, built-in registration, or `PI_CLAUDE_MARKETPLACE_OPTION_*` variable gets it. The variable of an option that became secret is removed. Content gets the fixed text.
- **Deletion.** It runs after the save, outside the other scope's lock, takes the user lock once, and judges again under it. `apply` and a load return before it. An unreadable record or config of the other scope keeps both entries.

Not findings: with a broken secrets file, an option that stopped being sensitive takes its default (locked, D-PO4-02). A process that is killed during a write can leave a mode-0600 temporary file of `write-file-atomic` beside the secrets file, as for every atomic write here.

Not checked: tests, scenarios, and documents were not reviewed, and no suite was run. Windows behavior and JSON or RPC output were judged from the code only.

## Warnings

### WR-01: A secret typed without `KEY=` is repeated by the unknown-option refusal

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts:302-324`, `extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts:99-105`
**Issue:** `splitOptionPair` takes everything before the first `=` as the key, and `undeclaredKeysSentence` repeats an undeclared key. A token with `=` padding that the user types without `token=` is therefore shown, without the padding. A probe of `savePluginOptions` gave these results:

- `dGhpcy1pcy1hLWR1bW15LXNlY3JldA=` gives `This plugin has no option "dGhpcy1pcy1hLWR1bW15LXNlY3JldA". Known options: token.`
- `horse=battery`, the second word of an unquoted `token=correct horse=battery`, gives `This plugin has no option "horse".`

`install --config` shows the same sentence. In JSON and RPC mode the text goes through `pi.appendEntry`, so it also reaches the session file. D-PO1-09 and OPTST-04 say that no output repeats a typed value, and `option-pairs.ts` states the same risk for other refusals. The sentence predates this phase, but this phase makes a typed secret a supported input.
**Fix:** Repeat an undeclared key only when it is clearly a mistyped option name, for example when it equals a declared key without regard to letter case. Otherwise count the arguments:

```ts
const near = undeclared.filter((key) => known.some((k) => k.toLowerCase() === key.toLowerCase()));
const names =
  near.length === undeclared.length
    ? near.map((key) => JSON.stringify(key)).join(", ")
    : "with a name that you typed";
```

A test of the shape of the key is not enough, because many tokens match `OPTION_KEY`.

## Info

### IN-01: The refusal of an empty value can name the wrong file

**File:** `extensions/pi-claude-marketplace/domain/option-values.ts:207-216`
**Issue:** `emptyTextSentence` chooses the file from the `sensitive` mark of the option, not from where the value stands. Save a token while it is sensitive, update to a version that drops the mark, and run `configure demo@m token=`. The text says to delete the key from `"pluginConfigs" in claude-plugins.json`, but the value is in `claude-plugins.secrets.json`. The reverse happens for a value of a now sensitive option that is still in `claude-plugins.json`.
**Fix:** Name both places ("from `pluginConfigs` in claude-plugins.json or `pluginSecrets` in claude-plugins.secrets.json"), or let `option-save.ts` pass the file that holds the key.

### IN-02: Some texts advise `configure` while a broken secrets file makes it refuse

**File:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1561-1572`, `extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts:417-427`
**Issue:** `saveOptions` refuses every pair while `claude-plugins.secrets.json` cannot be read (`option-save.ts:448-451`). A plugin with no sensitive option has no state that waits for that file. So `configure demo@m` says `Set values with /claude:plugin configure demo@m KEY=VALUE.`, the load row for a refused plain value says the same, and the command then refuses with `{unreadable}`. The refusal names the file, so the user can recover.
**Fix:** When `saved.secrets?.kind === "unreadable"`, add `correctSavedOptions("claude-plugins.secrets.json")` to both texts.

### IN-03: A save that stops between the two files can drop a moved value

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts:358-427`
**Issue:** For an option that is no longer sensitive, the first write removes the old secret and the second write stores the new plain value. A failed second write is reported. A killed process reports nothing, and the next hook then gets the declared default in the place of the user's value. The same command run again repairs it.
**Fix:** Keep "secrets first" for new secrets, but remove the moved keys from the secrets file in a third write, after `claude-plugins.json` is saved. Until then the old secret still wins, so a stop changes nothing for that option.

---

_Reviewed: 2026-12-27T07:57:39Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
