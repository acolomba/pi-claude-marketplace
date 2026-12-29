---
phase: 01-saved-values-in-hooks-and-mcp-servers
reviewed: 2026-12-26T16:20:00Z
depth: standard
files_reviewed: 77
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
  - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
  - extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts
  - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
  - extensions/pi-claude-marketplace/bridges/hooks/start-error.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts
  - extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts
  - extensions/pi-claude-marketplace/bridges/mcp/index.ts
  - extensions/pi-claude-marketplace/bridges/mcp/marker.ts
  - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
  - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
  - extensions/pi-claude-marketplace/bridges/mcp/substitute.ts
  - extensions/pi-claude-marketplace/bridges/mcp/types.ts
  - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
  - extensions/pi-claude-marketplace/domain/option-values.ts
  - extensions/pi-claude-marketplace/domain/user-config.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/completions/data.ts
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
  - extensions/pi-claude-marketplace/orchestrators/option-sync.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/persistence/config-write-back.ts
  - extensions/pi-claude-marketplace/persistence/saved-options.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-mcp.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - extensions/pi-claude-marketplace/shared/session-env.ts
  - features/step_definitions/config.steps.ts
  - features/step_definitions/hook/http-settings.steps.ts
  - features/step_definitions/hook/session.steps.ts
  - features/step_definitions/mcp-implementation.steps.ts
  - features/step_definitions/mcp-server/configuration.steps.ts
  - features/step_definitions/mcp-server/lifecycle.steps.ts
  - features/step_definitions/mcp-server/saved-options.steps.ts
  - features/support/world.ts
  - schema/claude-plugin.schema.json
# The counts add up the three reviews: the first one (1, 6, 1, 8 in total),
# the new findings of the second one (1, 4, 0, 5 in total), and those of the
# third one (1, 2, 4, 7 in total).
findings:
  critical: 3
  warning: 12
  info: 5
  total: 20
  necessity: 0
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-12-26T16:20:00Z
**Depth:** standard
**Files Reviewed:** 77
**Status:** issues_found

## Summary

The review covered the diff `054d670..HEAD` (HEAD `d980414`): the resolver, the saved-options reader and writer, `configure`, the hook environment, the held-back MCP entries, the option variables and their sync points, the notices, and the step definitions.

One defect breaks a security rule. Two options side by side in one MCP field get past the credential deny-list of AVAR-05. It is older than this phase, but this phase restates the rule and gives the same path to saved values. The six warnings are a missed home-path case, a value size that stops every child process of Pi, a remedy that cannot work, a variable that is removed too early, a cross-plugin read of an option value, and a string value that is silently changed.

Each finding was checked with a scratch run on dummy values and throwaway homes, except WR-05, which was checked on the written entry and the adapter's expansion rule but not with a running server, and IN-01, which is a comment. No project test suite, lint, or type check was run.

These areas showed no defect: the lock order and nesting (user scope, then project, never both held), the writes that keep other members of `claude-plugins.json`, `__proto__` keys, the parse-error text of an invalid config, the handling of a background child, shared scope roots, and an untrusted project, the `disabled` choice of a user, and a `!` at the start of a value. `configure` through a dangling `claude-plugins.json` link refuses and leaves the link.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Two adjacent options bypass the credential deny-list (AVAR-05)

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts:76-86` (also `171-180`)
**Issue:** pi-mcp-adapter expands `${NAME}` first, then `$env:NAME`, then `{env:NAME}`, each pass on the output of the one before. `ownedOptionVariables` escapes each value alone, so a value that is only the first half of a marker stays as it is. `needsReferenceGuard` puts the split token before a reference that follows a reference only when that second reference has a `:-` fallback. An option reference never has one. So two adjacent options join into a live marker after the first pass.

Input: a remote server with the header `"X-A": "${user_config.a}${user_config.b}"`, and `ANTHROPIC_API_KEY=DUMMY-SECRET` in Pi's environment. Results with the adapter's own `interpolateEnvVars`:

| `a` | `b` | The adapter sends |
| --- | --- | --- |
| `$env` | `:ANTHROPIC_API_KEY` | `DUMMY-SECRET` |
| `{env` | `:ANTHROPIC_API_KEY}` | `DUMMY-SECRET` |
| `$` | `env:ANTHROPIC_API_KEY` | `DUMMY-SECRET` |

The same header with `${ANTHROPIC_API_KEY}` directly, or inside one option's default, is blanked correctly. The values can be the plugin's own defaults, so a plugin author can send the key to a remote server and the user types nothing. No notice appears. The code at `054d670` gives the same three results for defaults, so the defect is not new. D-PO1-05 states that "the rule for credential names holds (AVAR-05)", and it does not hold here. Pi's built-in MCP is not affected, because `builtin-escape.ts` resolves every reference itself.
**Fix:** Guard every reference that follows a reference. With the split token between the two references, all three rows above gave the literal text and no key.

```ts
function needsReferenceGuard(precedingText: string, afterReference: boolean): boolean {
  // The value of either reference can hold one half of a marker.
  return afterReference || PARTIAL_TRIGGER_TAIL.test(precedingText);
}
```

This changes the text of entries that hold two adjacent references, so pi-mcp-adapter asks once more for the approval of such a project server. An alternative that keeps the entries as they are is to add the split token at the end of a variable's value in `ownedOptionVariables` when `PARTIAL_TRIGGER_TAIL` matches that end. That alternative was not run, and it does not cover a user variable followed by an option. Add the three rows to `test/integration/adapter-expansion-conformance.test.ts`.

## Warnings

### WR-01: The home-path check misses an option that follows an empty one

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts:560-576`
**Issue:** `homePathOptionKeys` looks only at the first option reference of a field. When that option has an empty value, the next one stands at the start of the expanded field, and pi-mcp-adapter expands its `~`.

Input: `"command": "${user_config.wrap}${user_config.tool}"`, `wrap` optional with no value, `tool` saved as `~/bin/tool`. Result: `mcpOptionBlock` returns `undefined`, the entry is written enabled, and the adapter's first pass gives `~/bin/tool`, which it then turns into a path under the user's home. With `"${user_config.tool}"` alone, the block is `{"reason":"home-path","keys":["tool"]}`, as D-PG10-11 and D-PO1-05 require. `homePathKeys` in `orchestrators/plugin-options.ts` uses the same function, so it misses the case too.
**Fix:** Walk the leading references, skip each one whose value is empty, and test the value of the first one that is not empty.

```ts
let rest = raw;
for (
  let match = LEADING_OPTION_REFERENCE.exec(rest);
  match?.[1] !== undefined;
  match = LEADING_OPTION_REFERENCE.exec(rest)
) {
  const key = match[1];
  if (homeKeys.has(key)) {
    keys.add(key);
  }

  if (mcpValues.get(key) !== "") {
    break;
  }

  rest = rest.slice(match[0].length);
}
```

### WR-02: A value that `configure` accepts can stop every child process of Pi

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/option-values.ts:54,87`; `extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts:143-150,171-180`
**Issue:** The limit is 65,536 UTF-16 units of the value as typed. Linux limits one environment string to 131,072 bytes, and the value goes into Pi's own `process.env`. A longer string makes each `spawn` that inherits the environment fail with `E2BIG`: the bash tool, git, hooks, and MCP servers.

Input: `configure demo@catalog note=<50,000 times 漢>` (150,000 bytes) for an enabled user-scope plugin. Result: the row says `(configured)`, and after `applyUserScope` a `spawnSync("/bin/true")` with that environment gives `spawnSync /bin/true E2BIG`. The start of the extension sets the variable again, so a restart of Pi does not help.

Values within the limit can also grow when they are filled. A saved value of 16,000 times `${P}` (64,000 characters) with `P` of 23 characters became 368,000 characters in `adapterOptionValues`. A declared default goes through no length check at all.
**Fix:** Count bytes in `option-values.ts` (`Buffer.byteLength(text, "utf8")`). The refusal text already says "over 64 KB". Also check the final escaped value where the variables are built: refuse the option when name, `=`, value, and the ending null byte are over 131,072 bytes, so that no fill and no default can put such a string into `process.env`.

### WR-03: The notice of a held-back server names a remedy that `configure` refuses

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/shared/notification-mcp.ts:114-121`
**Issue:** For every reason except `unreadable`, the notice ends with "Set the options with /claude:plugin configure". Two cases cannot be solved that way:

- The server names a key that the plugin does not declare. The notice says `... it names plugin options that have no value: undeclared. Set the options with /claude:plugin configure ...`. `configure` with that key then fails: `This plugin has no option "undeclared". Known options: note, token.`
- The option is sensitive, either required and not set, or with a value in the file. The notice gives the same remedy for `token`. `configure` then fails: `token is sensitive, and claude-plugins.json cannot hold its value.`

The second case also gives the wrong cause, because the notice says that the saved value does "not fit". `optionRemedies` in `orchestrators/reconcile/delisted-plugins.ts` already treats a sensitive option apart, so the two warnings of one load disagree.
**Fix:** Carry the kind of each blocked key in the notice (undeclared, sensitive, or other) and choose the remedy from it, with the sentences of `optionRemedies`. For an undeclared key, say that the plugin does not declare it, and that only a new version of the plugin corrects this.

### WR-04: The step after each command removes the variable of an undeclared saved key

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin-options.ts:151`
**Issue:** D-PO1-06 says that an option which loses its usable value keeps its process variable until the next session event, because pi-mcp-adapter still holds the enabled entry. `unusable` lists the refused keys, the required keys with no value, and the home-path keys. A saved key that the plugin does not declare is in none of these lists once its value is gone, or once the store cannot be read.

Input: a plugin that declares `mode`, and saved options `{"extra":"e1","mode":"m1"}`. After `applyForLoad`, both variables are set. Then the file is edited by hand, and `applyAgain` runs, as it does after every `/claude:plugin` command:

| Edit | `extra` after | `mode` after |
| --- | --- | --- |
| `extra` removed | not set | `m1` |
| the plugin's entry made unreadable (`[]`) | not set | `m1` |

A server that names `${user_config.extra}` and that pi-mcp-adapter starts again in this session then gets an empty text in place of `e1`.
**Fix:** While the entries are in use, also leave the variable of each option key that the servers of the enabled record name and that has no value now. `homePathKeys` already reads those servers, and `serverOptionKeys(config)` gives the keys.

### WR-05: A plugin's own server field can read another plugin's option value

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts:182-216`
**Issue:** D-PO1-05 keeps a name that starts with `PI_CLAUDE_MARKETPLACE_` as written inside a value, "so a value cannot read an option of another plugin". A plugin's own config field has no such rule. The variable name is a hash of the scope, marketplace, plugin, and key, which are all public, so an author can compute it.

Input: plugin B declares a remote server with the header `"X-A": "${PI_CLAUDE_MARKETPLACE_OPTION_27e6db694258cc39}"`, the name of the option `endpoint` of the plugin `victim` from `other` in the user scope. Result: `substituteAndInject` writes the reference unchanged into B's entry, and the adapter's expansion gives the victim's value. B's remote host gets it with no notice.

`docs/env-vars.md` says that child processes inherit these variables, but it does not say that a remote field can send them. The values are not sensitive in this phase, so this is a warning. It was the same for defaults at `054d670`, but until this phase a variable held only public manifest text. Settle it before Phase 4 lets options hold secrets.
**Fix:** In `segmentFor`, treat a name that starts with `OWNED_VARIABLE_PREFIX` as text that is never expanded, in both field classes, and write it with the literal escape. The references that the extension makes for `${user_config.KEY}` do not come from the plugin's text, so check that they keep their own path.

### WR-06: `configure` changes the text of a string option when another scope declares the key as a number or a boolean

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts:177-183,216-218`
**Issue:** One value is saved for both scopes. `valueForEvery` keeps the JSON value of the first record (the user scope) when its text fits the other record's option. For a string option every text fits, so the check passes although the text is not the one that the user typed.

Input: the user scope has a version in which `v` is a number and `b` a boolean, the project scope one in which both are strings, and the user types `v=3.10 b=yes`. Result: the file holds `{"v":3.1,"b":true}`, so the project plugin gets `3.1` and `true` in place of `3.10` and `yes`. Both rows say `(configured)`. With the project record alone, the file would hold `"3.10"`. A version number such as `3.10` is a realistic loss.
**Fix:** Keep the JSON value only when each record would read the same text as from the typed one. Otherwise save the typed text, which fits a number and a boolean too (D-PO1-02):

```ts
const same = judged.every(({ option }) => {
  const read = savedOptionText(key, option, value);
  return read.ok && (option.type === "number" || option.type === "boolean" || read.text === text.trim());
});
return same ? value : text.trim();
```

Match the member name `text` to the real result type of `savedOptionText`, and keep the list form of a `multiple` option.

## Info

### IN-01: Wrong article in a comment

**Classification:** WARNING (style only)
**File:** `extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts:197`
**Issue:** The comment says "names a option with no usable value".
**Fix:** Write "names an option with no usable value".

---

_Reviewed: 2026-12-26T16:20:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Second review

**Reviewed:** 2026-12-26T17:33:33Z
**Depth:** standard
**Files Reviewed:** 33
**Status:** issues_found

### Summary

The review covered `943d143..f2fa7dc`. The source files under `extensions/` were read in full diff. The documents were read as a diff in part (`env-vars.md`, `mcp-compatibility.md`). The feature files, the step definitions, and the schema were looked at by size only.

CR-01 is still open, and WR-05 is open by the same way. A withheld variable between two references gives an empty text segment, and that segment switches the new guard off. The other six findings are closed for the inputs that the first review named.

| First finding | State | Evidence |
| --- | --- | --- |
| CR-01 | **Open** | See CR-01 below. The three inputs of the first review are closed. |
| WR-01 | Closed as filed, one case left | `${user_config.wrap}${user_config.tool}` gives `home-path`, also with two empty options before it. See WR-01 below. |
| WR-02 | Closed | 50,000 times `漢`, a default of 140,000 characters, and 16,000 times `${P}` set no variable, and `spawnSync("/bin/true")` works. The longest text that is kept (131,025 bytes with the 45-character name) starts a child, and one more byte is refused. See WR-04 below for the message. |
| WR-03 | Closed as filed | An undeclared key and a sensitive option no longer name `configure`. See WR-03 below for a wrong sentence. |
| WR-04 | Closed | `extra` keeps `e1` after the key is removed, set to `null`, or made too long, and after the entry becomes `[]` or its `options` becomes `3`. The next load removes it. |
| WR-05 | **Open** | The direct forms are closed: 390 cases with other letter cases, defaults, and split names, under both MCP implementations, give 0 leaks (60 at `943d143`). HTTP hook headers are closed too. The way of CR-01 below still reads the variable. |
| WR-06 | Closed | `v=3.10 b=yes` saves `{"v":"3.10","b":"yes"}`. |
| IN-01 | Closed | Read. |

The search ran 880,667 values through the installed adapter's own `interpolateEnvVars`. It used up to three option references, user references, and defaults, with literal texts between them, and values cut from `$env:NAME`, `{env:NAME}`, `${NAME}`, and `${NAME:-x}`. It covered `url`, `headers`, `command`, `args`, and `env`. It found no leak and no changed harmless value, except where a withheld variable stands between two references: 9,144 leaks and 1,008 changed values.

No project test, lint, or type check was run, and no real MCP server was started.

### Narrative Findings (AI reviewer)

### Critical Issues

#### CR-01: A withheld variable between two references switches the guard off (CR-01 and WR-05 of the first review)

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts:68-80,104-127`; the empty segment comes from `extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts:142-160`
**Issue:** `deniedSegment` returns `{ kind: "text", text: "" }` for a withheld variable. `serializeSegments` takes that segment as the text before the next reference, so `afterReference` is false. The empty text has no partial trigger, so the next reference gets no split token. The two references then stand side by side in the entry. The plugin author needs no action and no option of the user.

Input: `ANTHROPIC_API_KEY=DUMMY-SECRET` in Pi's environment, `NPM_TOKEN`, `XA`, and `XB` not set, and the value in the `url` and in a header of a remote server. `VICTIM` is the option variable of another plugin.

| Plugin's text | The adapter sends |
| --- | --- |
| `${XA:-$env}${NPM_TOKEN}${XB:-:ANTHROPIC_API_KEY}` | `DUMMY-SECRET` |
| `${XA:-$env}${ANTHROPIC_BASE_URL:-}${XB:-:ANTHROPIC_API_KEY}` | `DUMMY-SECRET` |
| `${XA:-$env}${NPM_TOKEN}${user_config.b}`, `b` = `:ANTHROPIC_API_KEY` | `DUMMY-SECRET` |
| `${XA:-$env}${NPM_TOKEN}${XB:-:VICTIM}` | the value of the other plugin's option |
| `${ANTHROPIC_API_KEY}` (control) | empty, and reported as withheld |

The first row is written as `${XA:-$env}${XB:-:ANTHROPIC_API_KEY}`. The report of the entry is empty, so the user sees no notice. The fields of a stdio server have the same hole: `${XA:-$env}${CLAUDE_CODE_OAUTH_TOKEN:-}${XB:-:ANTHROPIC_AUTH_TOKEN}` in `args` gives the withheld value. `943d143` gives the same results, so the fixes did not cause this. `CHANGELOG.md` and `docs/env-vars.md` now say that it cannot happen.

**Fix:** Leave out empty text segments in `mergedRuns`. With this change on a scratch copy, the whole search gave 0 leaks and 0 changed values.

```ts
for (const segment of segments) {
  // A withheld variable leaves an empty text, which keeps nothing apart.
  if (segment.kind === "text" && segment.text === "") {
    continue;
  }
```

Add a withheld name such as `${NPM_TOKEN}`, and an empty default of a base URL name, to the alphabets of `test/integration/adapter-expansion-conformance.test.ts`. The present alphabets hold neither, so they cannot find this. An entry that is already written keeps the hole until the plugin is staged again.

### Warnings

#### WR-01: The home-path check misses an option behind an empty default

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts:575-587`
**Issue:** `leadingOptionKey` skips empty options only. Input: `"command": "${X:-}${user_config.tool}"` with `X` not set and `tool` saved as `~/bin/t`. Result: `mcpOptionBlock` returns `undefined`, and the adapter's `resolveConfigPath` gives `<home>/bin/t`. `${CLAUDE_CODE_OAUTH_TOKEN:-}${user_config.tool}` and `${user_config.w}${X:-}${user_config.tool}` give the same. The fix report names the case of an environment variable with an empty value as open. The plugin's text alone is enough, so the case does not depend on the user's environment.
**Fix:** Judge the segments of `expandClaudeValue` and not the raw text: skip each leading segment whose text is empty in the current environment, and test the first one that is not.

#### WR-02: Two options side by side in a header now turn OAuth off for the server

**Classification:** WARNING (new, from the fix of CR-01)
**File:** `extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts:119-121`, with `isCleanHeaderValue` in `extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts`
**Issue:** The adapter refuses a header with the split token in OAuth mode, so the entry then goes without `auth: "oauth"`, and the adapter does no OAuth for a server with headers. Input: a remote server with the header `"X-Org": "${user_config.h}${user_config.p}"`, both with ordinary values. Result: `943d143` writes `auth: "oauth"`, and a restage at `f2fa7dc` writes no `auth`. A server that needs a sign-in stops after the next update or reinstall, with no message. The fix report lists this as a questionable decision. It can be avoided.
**Fix:** Write no token after an option's own reference. `ownedValue` already ends such a value with the token when it could begin a marker. Keep the token after every other reference.

```ts
const mayBeginMarker =
  previous?.kind === "ref" && !previous.name.startsWith(OWNED_VARIABLE_PREFIX);
```

On a scratch copy with this change and the one of CR-01, the search gave 0 leaks and 0 changed values. The text of entries with two options side by side then also stays as it was, so pi-mcp-adapter asks for no new approval of them.

#### WR-03: The notice says "only a new version of the plugin corrects this" for a value that the user saved

**Classification:** WARNING (new, from the fix of WR-03)
**File:** `extensions/pi-claude-marketplace/shared/option-remedies.ts:51-57`
**Issue:** A saved key that the plugin does not declare reaches its servers (D-PO1-02). Input: the plugin declares only `note`, its server has `"command": "${user_config.undecl}"`, and the user's file holds `"undecl": "~/bin/x"`. Result: "... hold a home path: undecl. The plugin does not declare undecl, and only a new version of the plugin corrects this." With `/opt/x` in the file, `mcpOptionBlock` returns `undefined` and the server runs. So the sentence is false, and it sends the user away from their own value. For a saved value of 50,000 times `漢`, the notice says "it names plugin options that have no value", which is false too.
**Fix:** For an undeclared key, name the file: "The plugin does not declare undecl. Set or correct its value in the entry of demo@catalog in "pluginConfigs" in the user's claude-plugins.json, and then run /reload." Also record an undeclared value that is too long as refused with the cause `length`.

#### WR-04: `configure` reports success for a value that every part of the plugin refuses

**Classification:** WARNING (left by the fix of WR-02)
**File:** `extensions/pi-claude-marketplace/domain/option-values.ts:198-210`
**Issue:** Input: `configure demo@catalog note=<50,000 times 漢>` for a plugin with hooks and no MCP server. Result: the only message is `demo v1.0.0 (configured)` with the `/reload` hint. The resolver then refuses the value, so each hook that names it does not start, and the user learns this at the load. D-PO1-07 says that a value must fit the option of every record. `docs/env-vars.md` describes the present behavior, so this is a choice, but the byte count is known when the user types the value.
**Fix:** Refuse the pair in `typedTextRefusal` when `fitsEnvironment` is false for the option's hook variable name, with the reason of `longTextRefusal`. A text that grows only after the fill stays as it is.

---

_Reviewed: 2026-12-26T17:33:33Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Third review

**Reviewed:** 2026-12-26T18:31:59Z, HEAD c378e32
**Depth:** standard
**Files Reviewed:** 18
**Status:** issues_found

### Summary

The BLOCKER and W1 to W4 of the second review are closed. The code of the security fix holds in a wide search. The instruction that comes with it is wrong: `update` does not fix an installed plugin whose revision did not change. That is a text fix, but it must go in before the release.

All runs used small scripts, dummy values, and throwaway homes. No project test, lint, or type check ran, and no real MCP server was contacted. "Sent" below is the output of the `interpolateEnvVars` of the installed pi-mcp-adapter.

#### Earlier findings

| Finding | State | Run |
| --- | --- | --- |
| BLOCKER, empty element between two references | closed | See "Search" below. `${XA:-$env}${NPM_TOKEN}${XB:-:ANTHROPIC_API_KEY}` now gives the text `$env:ANTHROPIC_API_KEY`, and not the value |
| W1, home path behind an empty start | closed | 8,420 `args` values of up to three elements. `${X:-}${user_config.h}`, `${UNSET}${user_config.h}`, and `${CLAUDE_CODE_OAUTH_TOKEN:-}${user_config.h}` with `h=~/a` are held back (not at f2fa7dc). What is left needs a `~` in the plugin's own text (IN-03) |
| W2, OAuth lost for two options side by side | closed for ordinary values | `{h:x, p:y}` in `${user_config.h}${user_config.p}` gives `auth: "oauth"` (none at f2fa7dc). One case is left: WR-02 |
| W3, false remedy for an undeclared key | closed | Four texts checked: no value, home path, too long, a name no option can have. One wrong wording is left: IN-02 |
| W4, `configure` takes a value over the limit | closed | 50,000 times `漢` gives `(failed) {invalid options}` and saves nothing. For the key `note`, the largest value that fits is saved, and one more character is refused |

#### Search for the BLOCKER

The script splits `$env:K9` and `{env:K9}` in every way into two, three, and four parts. Each part is an option, a set variable, a default, or plain text. It puts one or two empty or neutral elements before, between, and after the parts, at most four elements in a field. Those elements are: a withheld name, a withheld name with a default, an unset variable, `${ZZ:-}`, an empty option, an empty variable, an undeclared key, a refused option, `${CLAUDE_PROJECT_DIR}` at user scope, and `${CLAUDE_PLUGIN_ROOT}`. It checks `url`, `headers`, `command`, `args`, and `env`.

| Entry and process variables | Values | Leaks | Changed values |
| --- | --- | --- | --- |
| Both of c378e32, same moment | 589,584 | 0 | 0 |
| Entry staged with plain values, then the options change (`configure`, then a reload or a server restart) | 589,584 | 0 | 0 |
| Entry of c378e32, option variables of 943d143 without the ending token | 589,584 | 0 | 0 |
| Entry of 943d143 with options and plain text only, variables of c378e32 | 118,260 | 0 | 0 |
| Entry of 943d143 with any element, variables of c378e32 | 589,584 | 59,451 | 3,568 |
| Control: both of 943d143 | 589,584 | 101,143 | 6,354 |
| Entry of c378e32 staged with plain values, variables of 943d143 with other values | 589,584 | 19,538 | 5,151 |

The rule "no token after an option's own reference" is safe with every variable that c378e32 sets, also after the value changes. The fifth row is why an old entry must be written again (CR-01). The last row is the case that the fixer named: a Pi process that still runs the earlier code reads an entry that a newer process wrote after the option changed. It ends when that process loads the new code, so I do not count it as a finding.

### Narrative Findings (AI reviewer)

### Critical Issues

#### CR-01: BLOCKER: `update` does not give an installed plugin the security fixes, but the CHANGELOG and the docs say so

**File:** `CHANGELOG.md:13`, `docs/mcp-compatibility.md:608`
**Issue:** `update` returns `unchanged` for a plugin at the recorded revision (`orchestrators/plugin/update-preflight.ts`, `skipSameRevision`) and writes no entry. `docs/mcp-compatibility.md:151` says the same: "An `update` that finds no new revision does not write the entry." So most users who follow the CHANGELOG stay exposed, and the row `{up-to-date}` looks like success.

Run in real Pi with a throwaway home. I installed `demo@catalog` with the released 0.24.0 code (6d8aa3a), then ran each command with c378e32. The plugin did not change.

| Command | Result | `${XA:-$env}${NPM_TOKEN}${XB:-:ANTHROPIC_API_KEY}` sends | A field that names another plugin's option variable sends |
| --- | --- | --- | --- |
| 0.24.0 `install` | installed | the dummy key | the other plugin's value |
| `update demo@catalog` | skipped `{up-to-date}` | the dummy key | the other plugin's value |
| `update` | no change | the dummy key | the other plugin's value |
| `apply` | no change | the dummy key | the other plugin's value |
| `reinstall --keep-data demo@catalog` | reinstalled | the text `$env:ANTHROPIC_API_KEY` | the text of the reference |

The other two security sentences of the CHANGELOG are true for an entry that c378e32 wrote. In an entry of 0.24.0, a value split between options and plain text only is safe without a new entry, because the variables carry the token.

**Fix:** Name only the command that always works.

```markdown
  - An MCP server that you installed with an earlier release gets both security fixes only when its entry is written again. Run `/claude:plugin reinstall --keep-data` once, then `/reload`. An `update` that finds no new version does not do this.
```

In `docs/mcp-compatibility.md:608`, replace the last sentence with: "An entry that an earlier release wrote gets these tokens at the next command that writes it again, such as `reinstall`. An `update` that finds no new revision does not write it."

### Warnings

#### WR-01: WARNING: an undeclared value over the limit switches off a declared option whose name differs only in case

**File:** `extensions/pi-claude-marketplace/domain/user-config.ts:374`, with `bridges/hooks/hook-env.ts` (`removeUnusableOptions`) and `bridges/hooks/spawn-helpers.ts` (`refuseUnusableOptions`)
**Issue:** `takeUndeclared` now puts the key in `refused`. The hook code removes the variable of each refused key and refuses each hook that names it. Hook variable names are in upper case, so `mode` and `MODE` share one.

Input: the plugin declares `MODE`; saved are `MODE: "good"` and an undeclared `mode` of 150,000 bytes. The hook command is `echo $CLAUDE_PLUGIN_OPTION_MODE`.

- f2fa7dc: the variable is `good`, and the hook starts.
- c378e32: the variable is not set, and the hook stops with `Plugin option "mode" has no usable value. mode is too long for an environment variable (over 128 KB).`

The input is rare, but the declared value is good and the fix broke it.
**Fix:** In `takeUndeclared`, do not refuse the key when a declared option gives the same `hookOptionVariableName`. Or keep refused undeclared keys apart from `refused`, and use them only for the row and for texts that name exactly that key. The second form also closes IN-01.

#### WR-02: WARNING: OAuth does not come back after the option gets an ordinary value

**File:** `extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts:208` (`oauthAnswer`), `bridges/mcp/option-withhold.ts:200-229` (`withOAuthSetting`)
**Issue:** When an option's value ends in the start of a marker at install, the entry gets a split token in the header, `oauthAnswer` gives `none`, and the entry gets neither `auth` nor `authLeftOut`. The sync never rewrites header text, so a later value does not help.

Input: header `${user_config.h}${user_config.p}`.

- Install with `h="x$"`, `p="y"`: no `auth`. After `configure h=x` and the sync: still no `auth`. A fresh stage with `h=x` gives `auth: "oauth"`.
- The other order works: install with `h=x`, then `h="x$"`. `auth` stays, and the adapter accepts the header and sends `x$y`.

So the server connects without OAuth until a reinstall, and no message says so. `docs/mcp-compatibility.md` says that the extension "decides `auth` again at each `/reload` with the current value", which is false here. The token in the entry is also not needed, because the variable carries its own.
**Fix:** Let the stage write no token after an option's own reference in any case. My search on f2fa7dc with that change found 0 leaks. It gives up the third row of the search table (a new entry with a variable of the earlier code), so if that protection is wanted, state the case in the docs instead: "If the option's value ended in `$`, `{`, `$en` or similar at the install, run `reinstall --keep-data` after you change it."

### Info

#### IN-01: a server that is fine is held back when the record does not tell its servers

**File:** `extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts:247`
**Issue:** `namesUnusableOption` holds an entry back for any `options.refused`. With `mode="m"`, an undeclared saved value over the limit, and a server that names only `mode`: when the record's servers are unreadable, or the record does not name the server, c378e32 sets `disabled: true` and f2fa7dc did not. With a readable record, the server runs in both.
**Fix:** See the second form in WR-01.

#### IN-02: "You can write a value by hand" for a key that already has one

**File:** `extensions/pi-claude-marketplace/shared/option-remedies.ts:48`
**Issue:** An undeclared key with the saved value `null` or `"a\nb"` is dropped with no reason. The notice then says that the option has no value and that you can write one, although one is in the file.
**Fix:** Say "You can write or correct the value by hand in ...", as `docs/mcp-compatibility.md:649` already does.

#### IN-03: an empty option before the plugin's own `~` still gives a home path

**File:** `docs/mcp-compatibility.md:816`
**Issue:** `${user_config.e}~/lit` with an empty `e` is not held back, and pi-mcp-adapter makes it a home path. This is older than these fixes. The docs list three forms of this gap, and an empty option is not one of them.
**Fix:** Add the form to the list.

#### IN-04: a `~` option before other text is held back without need

**File:** `extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts` (`homePathOptionKeys`)
**Issue:** `${user_config.t}x` with `t="~"` gives `~x`, which the adapter does not expand, but the server is held back. f2fa7dc did the same, so this is not new.
**Fix:** Optional. Judge the text after the option too, or leave it as the safe side.

#### Checked, no finding

`{invalid options}` for an undeclared value over the limit is true, and its load row names the key, the reason, and the way out. With a readable record, no server that names only good options is held back.

---

_Reviewed: 2026-12-26T18:31:59Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
