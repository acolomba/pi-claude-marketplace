---
phase: 04-secrets-file-and-lifecycle
reviewed: 2026-12-27T09:08:34Z
depth: standard
files_reviewed: 35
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
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts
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
  info: 0
  total: 1
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-27T09:08:34Z
**Depth:** standard
**Files Reviewed:** 35
**Status:** issues_found. One warning is open (WR-02, new in the second review). WR-01 is resolved by `9d054bd`, IN-01 by `c1a398d`, and IN-02 by `8c77a21`. IN-03 is accepted.

## Summary

The diff `17179d0a..83b243e3` of the 33 source files was reviewed against D-PO4-01 to D-PO4-07. No path was found that puts a stored secret into a result, a debug line, a process variable, `mcp-adapter.json`, an agent file, the index, or the state file. One typed secret can still be repeated by a refusal (WR-01).

Clean areas:

- **Secrets file write.** A probe with umask 0 and an old file of mode 0666 gave mode 0600. `write-file-atomic` opens its temporary file with that mode. A link at the file is refused, an unreadable file is never replaced, and other members and plugins stay. `__proto__` keys stay own properties.
- **Parser text.** No error or debug line carries the JSON parser's message of either file.
- **Who gets a secret.** A secret never enters `mcpValues`, so no MCP entry, built-in registration, or `PI_CLAUDE_MARKETPLACE_OPTION_*` variable gets it. The variable of an option that became secret is removed. Content gets the fixed text.
- **Deletion.** It runs after the save, outside the other scope's lock, takes the user lock once, and judges again under it. `apply` and a load return before it. An unreadable record or config of the other scope keeps both entries.

Not findings: with a broken secrets file, an option that stopped being sensitive takes its default (locked, D-PO4-02). A process that is killed during a write can leave a mode-0600 temporary file of `write-file-atomic` beside the secrets file, as for every atomic write here.

Not checked: tests, scenarios, and documents were not reviewed, and no suite was run. Windows behavior and JSON or RPC output were judged from the code only.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: A secret typed without `KEY=` is repeated by the unknown-option refusal

**Status:** Resolved by `9d054bd`. See [Second review](#second-review).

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

**Status:** Resolved by `c1a398d`.

**File:** `extensions/pi-claude-marketplace/domain/option-values.ts:207-216`
**Issue:** `emptyTextSentence` chooses the file from the `sensitive` mark of the option, not from where the value stands. Save a token while it is sensitive, update to a version that drops the mark, and run `configure demo@m token=`. The text says to delete the key from `"pluginConfigs" in claude-plugins.json`, but the value is in `claude-plugins.secrets.json`. The reverse happens for a value of a now sensitive option that is still in `claude-plugins.json`.
**Fix:** Name both places ("from `pluginConfigs` in claude-plugins.json or `pluginSecrets` in claude-plugins.secrets.json"), or let `option-save.ts` pass the file that holds the key.

### IN-02: Some texts advise `configure` while a broken secrets file makes it refuse

**Status:** Resolved by `8c77a21`.

**File:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1561-1572`, `extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts:417-427`
**Issue:** `saveOptions` refuses every pair while `claude-plugins.secrets.json` cannot be read (`option-save.ts:448-451`). A plugin with no sensitive option has no state that waits for that file. So `configure demo@m` says `Set values with /claude:plugin configure demo@m KEY=VALUE.`, the load row for a refused plain value says the same, and the command then refuses with `{unreadable}`. The refusal names the file, so the user can recover.
**Fix:** When `saved.secrets?.kind === "unreadable"`, add `correctSavedOptions("claude-plugins.secrets.json")` to both texts.

### IN-03: A save that stops between the two files can drop a moved value

**Status:** Accepted, not open (AR-04-05 in `04-SECURITY.md`, and 4.24 in `tmp/plugin-options-questionable-decisions.md`).

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts:358-427`
**Issue:** For an option that is no longer sensitive, the first write removes the old secret and the second write stores the new plain value. A failed second write is reported. A killed process reports nothing, and the next hook then gets the declared default in the place of the user's value. The same command run again repairs it.
**Fix:** Keep "secrets first" for new secrets, but remove the moved keys from the secrets file in a third write, after `claude-plugins.json` is saved. Until then the old secret still wins, so a stop changes nothing for that option.

## Second review

The review covered `git diff 6b6c1b6 19b7260` over the changed source files, `docs/env-vars.md`, and the fixes of the three findings and of the security audit (`05ccd31`). Probes ran the extension factory with a stub Pi host, a throwaway home, and dummy values.

- **WR-01, closed.** The two failing inputs now give `This plugin has no option with a name that you typed. Known options: token, title.` The same holds for `install --config`, a key given twice, two keys (`with 2 of the names`), `p@ss=word`, a quoted pair, and JSON mode. A case-only match (`TOKEN`) is still named, as the fix intends. Refused flags, a missing reference, and the `install` usage errors repeated nothing.
- **IN-01, closed.** An empty value names the file that holds the value, both files when both hold one, and the file of a new value when neither does.
- **IN-02, closed.** With a broken secrets file, a broken `claude-plugins.json`, or a plugin entry in it that is no object, the option list, the load row, the MCP notice, the two install lines, and the uninstall sentence each say to correct the file. The hook, skill, and command errors pass the same list to `optionRemedies` (read, not probed). No fault was hidden.
- **`05ccd31`, closes the audit finding, with WR-02 as its result.** A project that Pi does not trust, alone or beside the user scope, never put a value into `claude-plugins.json` on its own. No value was lost.

### WR-02: A plain option saved under no trust stays a secret, and no text gives the way out

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts:236-245`, `extensions/pi-claude-marketplace/shared/notification-mcp.ts:119-129`
**Issue:** When only a project that Pi does not trust records a plugin, `fileOf` sends every value to the secrets file. The value stays there after the project becomes trusted, because only the next save of that key moves it. Until then, D-PO4-02 makes it a secret. Probe, with a `title` option that is not sensitive and an MCP server that names it:

1. Without trust, `install demo@fixtures --scope project --config title=X` says `Configuration saved.`, and `title` is in `claude-plugins.secrets.json`.
2. After the trust, the load sets `disabled: true` on the server's entry and sends nothing. `configure demo@fixtures` shows `title (optional, set)`.
3. `reinstall`, and `configure demo@fixtures token=Y`, say that the server `names secret plugin options, and this server cannot get a secret yet: title`.

The notice is wrong for this case: `configure demo@fixtures title=X` moves the value and releases the server. A skill or command also gets the placeholder for `title` in place of the value (`option-fill.ts:150`). The same `configure` without trust also takes an old plain value of the key out of `claude-plugins.json`, so it holds back the server in every other project that has the plugin.
**Fix:** Keep the rule of `05ccd31`, and name the way out. Let the resolver say which secrets come from the file only (the plugin does not mark them sensitive), pass those keys in the notice, and add for them `Run /claude:plugin configure <id> KEY=VALUE to save the value again, and then run /reload.` Also say in the result of the save that the value went into the secrets file because Pi does not trust the project. Correct the comment `No step of the user starts a server that names a secret yet`.

Seen, not counted: a `state.json` of an untrusted project that is not JSON makes `configure` refuse with a row labeled `[user]` and the cause `state.json at state.json is not valid JSON`. The label is older than this phase, and the refusal is accepted (AR-04-06).

Not checked in this round: no suite and no type check were run. The test and feature diffs were not reviewed, and of the `docs/output-catalog.md` diff only a part was read. Pi's built-in MCP and Windows were not probed.

---

_Reviewed: 2026-12-27T09:08:34Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
