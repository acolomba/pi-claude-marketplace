---
phase: 04-secrets-file-and-lifecycle
reviewed: 2026-12-27T09:39:03Z
depth: standard
files_reviewed: 39
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts
  - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
  - extensions/pi-claude-marketplace/domain/option-fill.ts
  - extensions/pi-claude-marketplace/domain/option-state.ts
  - extensions/pi-claude-marketplace/domain/option-values.ts
  - extensions/pi-claude-marketplace/domain/user-config.ts
  - extensions/pi-claude-marketplace/edge/completions/data.ts
  - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
  - extensions/pi-claude-marketplace/orchestrators/file-secrets.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-delete.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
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
  warning: 0
  info: 0
  total: 0
  necessity: 0
status: clean
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-27T09:39:03Z
**Depth:** standard
**Files Reviewed:** 39
**Status:** clean. IN-04 of the third review is resolved by `4ff7b50`. WR-01 is resolved by `9d054bd`, WR-02 by `bbae351`, IN-01 by `c1a398d`, and IN-02 by `8c77a21`. IN-03 is accepted.

## Summary

The diff `17179d0a..83b243e3` of the 33 source files was reviewed against D-PO4-01 to D-PO4-07. No path was found that puts a stored secret into a result, a debug line, a process variable, `mcp-adapter.json`, an agent file, the index, or the state file. At the first review, a refusal could still repeat one typed secret (WR-01).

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

**Status:** Resolved by `bbae351`. See [Third review](#third-review).

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts:236-245`, `extensions/pi-claude-marketplace/shared/notification-mcp.ts:119-129`
**Issue:** When only a project that Pi does not trust records a plugin, `fileOf` sends every value to the secrets file. The value stays there after the project becomes trusted, because only the next save of that key moves it. Until then, D-PO4-02 makes it a secret. Probe, with a `title` option that is not sensitive and an MCP server that names it:

1. Without trust, `install demo@fixtures --scope project --config title=X` says `Configuration saved.`, and `title` is in `claude-plugins.secrets.json`.
2. After the trust, the load sets `disabled: true` on the server's entry and sends nothing. `configure demo@fixtures` shows `title (optional, set)`.
3. `reinstall`, and `configure demo@fixtures token=Y`, say that the server `names secret plugin options, and this server cannot get a secret yet: title`.

The notice is wrong for this case: `configure demo@fixtures title=X` moves the value and releases the server. A skill or command also gets the placeholder for `title` in place of the value (`option-fill.ts:150`). The same `configure` without trust also takes an old plain value of the key out of `claude-plugins.json`, so it holds back the server in every other project that has the plugin.
**Fix:** Keep the rule of `05ccd31`, and name the way out. Let the resolver say which secrets come from the file only (the plugin does not mark them sensitive), pass those keys in the notice, and add for them `Run /claude:plugin configure <id> KEY=VALUE to save the value again, and then run /reload.` Also say in the result of the save that the value went into the secrets file because Pi does not trust the project. Correct the comment `No step of the user starts a server that names a secret yet`.

Seen, not counted: a `state.json` of an untrusted project that is not JSON makes `configure` refuse with a row labeled `[user]` and the cause `state.json at state.json is not valid JSON`. The label is older than this phase, and the refusal is accepted (AR-04-06).

Not checked in this round: no suite and no type check were run. The test and feature diffs were not reviewed, and of the `docs/output-catalog.md` diff only a part was read. Pi's built-in MCP and Windows were not probed.

## Third review

The review covered `git show bbae351`, the fix of WR-02. Probes ran the extension factory with a stub Pi host, a throwaway home, and dummy values.

**WR-02, closed.** In the first probe, the save without trust now says that `title` is saved as a secret because Pi does not trust the project. After the trust, `reinstall` and `configure ... token=` name `title`, the file, the trust, and the command. `configure ... title=` then moves the value and releases the server.

Also checked:

- A sensitive and a file-only option in one notice: only the file-only key is named for a new save, and the save drops it from the notice. The user-scope notice names no trust.
- A record of the other scope that marks the option, or a project `state.json` that is not JSON: the notice gives no command. No case was found in which following the text puts the value into the secrets file again.
- A save that stops halfway, with and without an untrusted key: the sentences match both files.
- Built-in MCP: the notice names the step, and after it and a reload the server is registered.
- Text and JSON output, `resavable` and `advisories` included, showed option keys and no value.
- The read in `orchestrators/file-secrets.ts` writes nothing, catches every failure, and fails toward no command. The save judges again under its lock, so a stale read changes only the text.

Seen, not counted: the load that holds the server back after the trust still sends no notice, as for every other secret.

### IN-04: Two new document sentences are not true in every case

**Status:** resolved by `4ff7b50`. The orchestrator corrected both sentences, and no further review was run.

**File:** `docs/mcp-compatibility.md:650`, `docs/skills-commands-compatibility.md:65`
**Issue:** The first file now says that no step starts a server that names a sensitive option `with a saved value`, and then `To start any other server that is held back, save a value for its option`. A server that names a required sensitive option with no value is such an "other" server, and a saved value does not start it. Probe: `configure demo@fixtures key=X` still says `this server cannot get a secret yet: key`. The second file says that a new `configure` moves a file-only value out of the secrets file. That is not so for a project that Pi does not trust, or when another installed version marks the option.
**Fix:** In the first file, say `If a server names a sensitive option, no step starts it while the server needs a value of it`, and keep the sentence on the default and the empty text. In the second file, add the two conditions or leave the sentence to `env-vars.md`.

Not checked in this round: no suite and no type check were run. The test and feature diffs were not reviewed. Windows was not probed.

---

_Reviewed: 2026-12-27T09:39:03Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
