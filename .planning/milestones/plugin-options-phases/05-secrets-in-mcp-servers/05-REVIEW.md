---
phase: 05-secrets-in-mcp-servers
reviewed: 2026-12-28T00:50:00Z
depth: standard
files_reviewed: 95
files_reviewed_list:
  - .fallowrc.json
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
  - extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts
  - extensions/pi-claude-marketplace/bridges/agents/index.ts
  - extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/agents/types.ts
  - extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-entry.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts
  - extensions/pi-claude-marketplace/bridges/mcp/adapter-substitution.ts
  - extensions/pi-claude-marketplace/bridges/mcp/builtin-description.ts
  - extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts
  - extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts
  - extensions/pi-claude-marketplace/bridges/mcp/index.ts
  - extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts
  - extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts
  - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
  - extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts
  - extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts
  - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
  - extensions/pi-claude-marketplace/bridges/mcp/substitute.ts
  - extensions/pi-claude-marketplace/bridges/mcp/types.ts
  - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
  - extensions/pi-claude-marketplace/domain/claude-variable-fill.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
  - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
  - extensions/pi-claude-marketplace/domain/option-stores.ts
  - extensions/pi-claude-marketplace/domain/option-values.ts
  - extensions/pi-claude-marketplace/domain/secret-field.ts
  - extensions/pi-claude-marketplace/domain/source-identity.ts
  - extensions/pi-claude-marketplace/domain/user-config.ts
  - extensions/pi-claude-marketplace/edge/secret-results.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/content-options.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/session-materialize.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/taken-names.ts
  - extensions/pi-claude-marketplace/orchestrators/option-sync.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/configure.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/secret-values.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-io.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
  - extensions/pi-claude-marketplace/persistence/config-write-back.ts
  - extensions/pi-claude-marketplace/persistence/option-owner.ts
  - extensions/pi-claude-marketplace/persistence/saved-options.ts
  - extensions/pi-claude-marketplace/persistence/secrets-io.ts
  - extensions/pi-claude-marketplace/platform/mcp-runtime-register.ts
  - extensions/pi-claude-marketplace/print-option.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-mcp.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/option-remedies.ts
  - extensions/pi-claude-marketplace/shared/redact-secrets.ts
  - extensions/pi-claude-marketplace/shared/session-env.ts
  - extensions/pi-claude-marketplace/shared/settles-within.ts
  - rule-packs/architecture.json
  - schema/claude-plugin.schema.json
  - scripts/build-package.mjs
findings:
  critical: 0
  warning: 0
  info: 0
  total: 0
  necessity: 0
status: clean
---

# Phase 5: Code Review Report

Two reviewers read the change. Part A covers the MCP, agents, and hooks bridges. Part B covers the option stores, the program that prints a secret, and the output. IN-01 and B-WR-02 are about the same lines.

**Status after the later reviews:** clean. The counts in the header are those that are open now. The two parts below are the first review and stand as they were written: 1 critical, 5 warnings, and 2 info findings. [Later reviews](#later-reviews) says how each finding ended.

## Part A

**Reviewed:** 2026-12-28T00:50:00Z
**Depth:** standard, with cross-module checks
**Files Reviewed in part A:** 44
**Status:** issues_found

### Summary

Part A of `git diff 322600a..150e32f7`: the MCP, agents, and hooks bridges, the MCP orchestrators, the option sync, the tool limits, and the factory wiring. Changed files were read as diffs or in full. Calls into pi-mcp-adapter 7.0.1, pi-subagents 0.91.0, and Pi 1.11.0 were checked in the installed sources.

One finding is a blocker: an agent that gets a server's own proxy tool calls that server with no plugin hook. Two warnings concern a server in memory that runs when the project's record blocks it, and a `disabled` choice that the adapter's command cannot undo.

No path was found by which part A writes a secret to a file, a process variable, a notice, a debug line, or an error text. No lock or rollback gap was found in the stage, and no throw that reaches `resources_discover` or `session_start`. All findings come from reading the source. No test or live session was run.

### Narrative Findings (AI reviewer)

### Critical Issues

#### CR-01: A call through a server's own proxy tool from an agent runs no plugin hook

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1982` (skip), `extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts:122-124` (grant)

**Issue:** `memoryGrantForm` gives an agent only `mcp__<key>` for a server that runs from memory. For such a call, `toolEventView` returns no view, on the assumption that a nested call follows. In this child no nested call can follow, for two independent reasons:

1. The agent's `tools` list has no `mcp:` selector for the server, so pi-subagents sets `MCP_DIRECT_TOOLS=__none__` (`child-launch.js:53-62`) when the list has no other selector. pi-mcp-adapter then sets `deferredRegistryLive = false` (`index.ts:451`) and never hands off.
2. With other selectors, the allowlist names an `mcp__` tool, so Pi drops every MCP tool that the list does not name (`agent-session.js:1265-1270`). `createProxyHandOff` finds no tool in `ctx.tools` and runs the call inside the proxy (`index.ts:992`).

So every call of that server from the agent runs without `PreToolUse`, `PostToolUse`, and `PostToolUseFailure`. 05-11-SUMMARY records this and asks for a review. Its consequence is wider than the text says:

- It is not only a deny hook on one tool. A catch-all guard (`*`, `mcp__.*`) does not run either, and no audit or post-processing hook runs.
- The phase opens the path. Before it, such a server did not run (D-PO4-04), so no call of it could miss a hook.
- The plugin selects the route: a sensitive option in `command`, `args`, or `url` is enough, once the user saves a value.
- The same happens in the main session under the adapter setting `freezeDirectTools`: a server in memory is never in the first tool sync, so no deferred tool is registered for it.

The tool limits of `disallowed-tools` do judge these calls, so only the hooks are bypassed.

**Fix:** Judge the own proxy call of a server in memory on the outer call, and skip the nested call that belongs to it. See "Hook gap" below.

### Warnings

#### WR-01: The user's server starts in a project whose record blocks that server

**File:** `extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts:199` and `:308-327`, `:407`

**Issue:** `chosenServers` sees only runnable servers (`plans.flatMap(({ servers }) => servers)`). A project record whose server is blocked puts its key into `blockedKeys`, which `chosenServers` never reads. So a user-scope server with the same key is registered and runs in that project.

This happens when the project's server has no entry, because it ran from memory earlier, and is now blocked. An example is a newer project version that requires an option which has no value. With entries, the project's held-back entry (`disabled: true`) overrode the user's entry and the server stayed off. D-PO5-03 says "the project's record decides, as today". Here the other version, possibly with another command, starts with the user's secret, and no notice appears.

**Fix:** Let a blocked project server hold its namespace.

```ts
// pass the plans, not only their runnable servers
const blocked = new Set(
  plans
    .filter(({ scope }) => scope === "project")
    .flatMap(({ blockedKeys }) => blockedKeys.map(foldedMcpServerKey)),
);
// in chosenServers, before a user server is kept
if (server.scope === "user" && blocked.has(foldedMcpServerKey(server.key))) {
  continue;
}
```

Add a test with the same key in both scopes, where the project's version requires an unset option.

#### WR-02: A `disabled` choice that moves into memory cannot be undone with `/mcp-adapter enable`

**File:** `extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts:685` (capture into `serverChoices`), `extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts` (`previous: input.choices`)

**Issue:** `withoutMemoryServers` moves every carried field, `disabled` included, from the entry into `_piClaudeMarketplace.serverChoices`, and the registration takes it from there. One path: a server with an optional sensitive option has an entry while the option has no value; the user disables it, and later saves the secret. For a project-scope server, `/mcp-adapter disable` writes `disabled: true` into the plugin's own entry, because both live in `<project>/.pi/mcp-adapter.json`. After that entry moves into memory, the server is registered with `disabled: true`.

`/mcp-adapter enable` then runs `writeProjectServerDisabledOverride`. It finds no entry in the file and no disabled lower source (it does not see runtime registrations), writes nothing, and reports that the server is already enabled. The server stays off through reloads, reinstalls, and disable and enable of the plugin. The only way out is a hand edit of `serverChoices`. D-PO5-03 states that `disabled` goes into the registration, but not that the user can no longer change it. The same holds for a hand-written `disabled: true` on a user-scope entry.

**Fix:** Keep the off state in a form that the adapter's command can remove. One way: when a leaving entry has `disabled: true`, `withoutMemoryServers` leaves an unmarked stub `{ "disabled": true }` under the key and stores the other fields. `takenNameNotice` already stays silent for such a stub, and `enable` deletes it. At the least, name the file and the member to edit in a notice and in `info`.

### Info

#### IN-01: The Windows quoting of the secret command assumes a POSIX shell

**File:** `extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts:42-44`

**Issue:** `$` and the backtick get a backslash. Git Bash removes it, but `cmd.exe`, the adapter's fallback (D-PO5-02), keeps it. A Node or package path that holds `$` or a backtick then points to no file, and the server does not connect. A `%NAME%` part of a path is also expanded by `cmd.exe`. Such paths are rare, and Windows was not run.

**Fix:** Say this limit next to the other Windows limits, or refuse such a path with a clear reason.

### Hook gap

**Question:** can the hooks bridge of the child judge a call of `mcp__<key>` itself, under the tool's Claude name, without a second run where a nested call does happen?

**Verdict:** yes. It cannot predict whether the adapter will hand off, but it does not need to. The outer `tool_call` always comes first, and a nested call carries `parentToolCallId` equal to the outer id (Pi's `ExtensionToolContext.executeTool`). So the bridge can judge the outer call every time and skip the nested one.

Predicting the hand-off will not work. It depends on state inside the adapter (`deferredRegistryLive`, the frozen tool surface, `registeredToolNames`, the schema check, `ctx.tools`), and an extension event cannot read it. Waiting for a nested call does not work either, because `PreToolUse` must answer before the outer tool runs.

**Code to change:**

1. `bridges/hooks/dispatch.ts`, `toolEventView` (near line 1975). Before the `isMcpProxyCall` skip, handle the case where `memoryProxyKey(event.toolName, tools.memoryServers)` is defined and `input.tool` is a non-empty string. Return a view with:
   - `toolName` = `mcp__<key without its last _>__<tool>`
   - `input` = `event.input.args`, the same object. Create `args = {}` on the event first when it is absent, so that `updatedInput` reaches the adapter, which reads `params.args` after the hooks.
   - identity `{ piName: <adapterProxyName(key)>__<tool, each other character as _>, memoryServer: key }`, so that `toolLiteralNames` and `serverPrefixNames` work unchanged.
2. The same function serves `tool_result`, so `PostToolUse` and `PostToolUseFailure` run on the outer result. Check that an `updatedToolOutput` or `updatedMCPToolOutput` rewrite applies to the proxy's result.
3. `bridges/hooks/runtime.ts`: keep the set of outer ids that were judged this way. A tool event whose `parentToolCallId` is in the set gets no view. Remove an id at its `tool_execution_end`, and clear the set at `agent_end`.
4. `domain/components/hooks/builtin-mcp-tool-names.ts`: derive `<tool>` from `input.tool`. The adapter accepts the raw name, `<key>_<tool>`, `mcp__<key>_<tool>`, and `-` written as `_` (`findToolByName`). Strip the server prefixes, and pass both the `-` and `_` spellings as match candidates. Without this, a model can pass a deny matcher by spelling the tool another way.

**Limits of this design:**

- The hook also runs for a call that the adapter then refuses (unknown tool, bad arguments).
- For a tool whose name holds `-` or `_`, matching both spellings can run a hook for a sibling tool. This errs toward running the guard.
- In the main session, the hooks of such a call then see the Claude name from `input.tool` and not the nested Pi name.

A child in Pi's own process needs no change, because it has no MCP server.

Add a cucumber scenario with a background agent that holds `mcp__plugin_<p>_<s>_` and a `PreToolUse` hook that denies one tool, and one main-session scenario that counts exactly one hook run when a nested call happens.

---

_Reviewed: 2026-12-28T00:50:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Part B

**Reviewed:** 2026-12-28T00:47:11Z
**Depth:** standard, with cross-file checks
**Files Reviewed:** 53
**Status:** issues_found

### Summary

The range `322600a..150e32f7` was reviewed for the part B files, plus `bridges/mcp/secret-command.ts`, which the request names. No blocker was found. The three warnings are: some forms of a secret pass the tool-result redaction, the printing command is probably wrong on Windows without Git Bash, and one GitHub repository can get several option keys.

What was checked and gave no finding:

- `print-option.ts` with a missing and with a broken secrets file ends with exit code 1 and no output (run here). The argument decoding is strict.
- The stores read and write `__proto__`-like keys as own properties.
- No path was found by which one plugin's saved values reach another through the key text `plugin@identity`.
- A save writes the secrets file first. When the second write fails, the message names what is saved, not saved, and removed, and the same command completes the save.
- A literal `env` or `headers` text that starts with `!` is doubled by `adapter-escape.ts`, so a plugin's text does not become a command.
- The new notice kinds carry names only, and the JSON form, the schema, and the redaction pass agree on them.
- No necessity finding.

Limits of this review: the test files were not reviewed line by line, no test suite was run (as requested), and nothing was run on Windows.

### Warnings

#### B-WR-01: The redaction misses common forms of a secret

**File:** `extensions/pi-claude-marketplace/shared/redact-secrets.ts:32-40`

**Issue:** `formsOf` looks for four forms: the raw text, `JSON.stringify`, `encodeURI`, and `encodeURIComponent`. A server that prints its secret in another common form puts it into the model's context, the session file, and the `PostToolUse` hooks. A probe with dummy secrets confirmed that each of these stays unchanged:

| Secret | Text that is not redacted | Where this form comes from |
|--------|---------------------------|----------------------------|
| `pass'word-1234` | `?key=pass%27word-1234` | `new URL(...).href` in an HTTP client error |
| `ab\|cd efgh` | `?key=ab\|cd%20efgh` | the same (`\|`, `{`, `}` stay raw in a WHATWG query) |
| `tok{en} 12345` | `?key=tok{en}%2012345` | the same |
| `abc def ghij` | `k=abc+def+ghij` | form encoding (`URLSearchParams`) |
| `abc/def+ghij==` | `abc\/def+ghij==` | PHP `json_encode` |
| `abc&def<ghij>` | `abc\u0026def\u003cghij\u003e` | Go `encoding/json` |
| `abc/defghij` | `abc%2fdefghij` | lower-case percent hex |
| `abcdefgh:ij` | `Basic dXNlcjphYmNkZWZnaDppag==` | base64 in a Basic header that the server builds |

The URL forms matter most, because a secret in `url` is a supported path (the in-memory registration), and a failed connection usually prints the URL. Ordinary alphanumeric and base64 tokens are not affected.

**Fix:** Add the forms that can be derived without guessing, and keep the length limit on each derived form. The limit matters, because an empty derived form would put `[secret]` between all characters.

```ts
function formsOf(secret: string): readonly string[] {
  const json = JSON.stringify(secret).slice(1, -1);
  const hidden = secret.replaceAll("#", "%23");
  const inAddress = [
    ...addressForm(secret, encodeURI),
    ...addressForm(secret, encodeURIComponent),
    // As the URL parser of an HTTP client writes it.
    ...addressForm(secret, () => new URL(`http://h/?${hidden}`).search.slice(1)),
    ...addressForm(secret, () => new URL(`http://h/${hidden.replaceAll("?", "%3F")}`).pathname.slice(1)),
    // Form encoding.
    ...addressForm(secret, (text) => new URLSearchParams({ k: text }).toString().slice(2)),
  ];
  const lowerHex = inAddress.map((form) =>
    form.replaceAll(/%[0-9A-F]{2}/g, (hex) => hex.toLowerCase()),
  );
  const jsonVariants = [
    json.replaceAll("/", String.raw`\/`),
    json.replaceAll(/[&<>]/g, (c) => `\\u00${c.charCodeAt(0).toString(16).padStart(2, "0")}`),
  ];
  return [secret, json, ...jsonVariants, ...inAddress, ...lowerHex].filter(
    (form) => form.length >= SHORTEST_SECRET,
  );
}
```

Base64 of a combination such as `user:secret` cannot be found this way. Write it down as a limit of D-PO5-06.

#### B-WR-02: The command quoting is wrong under `cmd.exe`

**File:** `extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts:42-45`

**Issue:** On Windows, `quotedPath` puts a backslash before `$` and before a backquote. The backslash is right for Git Bash only. pi-mcp-adapter uses `cmd.exe` when it finds no Git Bash (`utils.ts:245-247` of the installed adapter, `spawnSync(..., { shell: true })`), and D-PO5-02 says that the double quotes and forward slashes are chosen for that case. In `cmd.exe` the backslash stays in the text, so `C:/Users/svc$/...` becomes `C:/Users/svc\$/...`, which names another path. `cmd.exe` also expands `%NAME%` inside double quotes, and nothing handles `%`. In both cases the program does not start, and every server with a secret in `env` or `headers` fails to connect. The adapter drops the program's error output, so the user gets no cause.

The paths are the Node executable and the program's install folder. `$`, backquote, and `%` are rare in them. This result comes from reading the code, not from a run on Windows.

**Fix:** One text cannot serve both shells for these characters. On Windows, do not write a command for such a path. Use the in-memory registration of D-PO5-03, or hold the server back with a notice.

```ts
/** Whether one quoting of `file` works in Git Bash and in cmd.exe. */
export function quotableOnWindows(file: string): boolean {
  return !/[$`%]/.test(file);
}

function quotedPath(file: string, windows: boolean): string {
  if (windows) {
    return `"${file.replaceAll("\\", "/")}"`;
  }
  ...
}
```

#### B-WR-03: One GitHub repository can get five option keys

**File:** `extensions/pi-claude-marketplace/domain/source-identity.ts:89-91` (cause: `extensions/pi-claude-marketplace/shared/github-base-url.ts:126`)

**Issue:** `gitHubRepositoryOf` folds a spelling only when the owner matches `OWNER_REPOSITORY`, which refuses `_` and a trailing `-`. The account names of GitHub Enterprise Managed Users have `_` (`name_shortcode`). For such an owner, `sourceIdentityOf` keeps the case and the `.git` suffix. A run here gave:

| Typed source | Identity |
|--------------|----------|
| `acme_corp/tools` | `github.com/acme_corp/tools` |
| `Acme_corp/tools` | `github.com/Acme_corp/tools` |
| `https://github.com/Acme_corp/Tools.git` | `github.com/Acme_corp/Tools` |
| `git@github.com:acme_corp/tools.git` | `github.com:acme_corp/tools` |
| `acme_corp/tools.git` | `github.com/acme_corp/tools.git` |

This breaks the module's own rule that each spelling of one source gives one text (D-PO-06). The effect is fail-closed. After the user adds the marketplace again with another spelling, the plugin finds no saved values or secrets. With two spellings in the two scopes, `configure` refuses with "source mismatch".

**Fix:** Fold these owners for the identity only, so that the D-SG-23 comparison keeps Claude Code's pattern.

```ts
case "github":
  // GitHub names have no case, also an owner that Claude Code's pattern
  // refuses, such as `name_shortcode`.
  return `${GITHUB_HOST}/${`${source.owner}/${source.repo.replace(/\.git$/i, "")}`.toLowerCase()}`;
```

This covers the `owner/repo` and `https` spellings. The `git@github.com:` spelling needs the same fold in the `url` case (give `gitHubAddressOf` a wider owner pattern for this caller).

### Info

#### B-IN-01: Two different addresses can get one key through the `.git` strip

**File:** `extensions/pi-claude-marketplace/domain/source-identity.ts:94-97` (the strip is `urlPathIdentity`, `extensions/pi-claude-marketplace/domain/source.ts:650-652`)

**Issue:** `source.url` of a `url` source has no `.git` suffix, while `raw` keeps it. So `file:///srv/x` and `file:///srv/x.git` get one identity although they can be two folders. The git source `https://h.example/m.json.git` and the hosted catalog `https://h.example/m.json` also get one identity. A plugin with the same name from the second source then gets the first one's secrets. The module says that two sources must never give the same text. It is Info because one machine or one host owner controls both addresses in each case, and most git hosts treat `repo` and `repo.git` as one repository.

**Fix:** Keep the suffix for `file:` addresses, and mark a hosted identity so that it cannot equal a git one (for example `hosted:https://...`).

---

_Reviewed: 2026-12-28T00:47:11Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Later reviews

The same two reviewers read each fix. Part A took six looks and part B three. The fixes and their evidence are in `05-REVIEW-FIX-A.md` to `05-REVIEW-FIX-H.md` and in `05-REVIEW-FIX-K.md`.

| Finding | Severity | About | End |
|---|---|---|---|
| CR-01 | critical | an agent's call through a server's own proxy tool runs no hook | fixed, `383a286d`, `9f4738af`, `a6dc35da` |
| WR-01 | warning | the user's server starts beside a blocked project server | fixed, `0128f2e9` |
| WR-02 | warning | `/mcp-adapter enable` cannot undo an off switch | fixed, `44052f55`. At the user scope, a documented limit |
| IN-01, B-WR-02 | warning | quoting of the command on Windows | fixed, `7f98985e`. Not run on Windows |
| B-WR-01 | warning | forms of a secret that the replacement misses | fixed, `25191967`, `87652728` |
| B-WR-03 | warning | one GitHub repository with several keys | fixed, `916ce38c` |
| B-IN-01 | info | two addresses with one key | fixed, `c3ed3cea` |
| A2-WR-01 | warning | a cut tool name is not read back | fixed, `9f4738af` |
| A2-WR-02, A3-WR-01 | warning | a hook reads `_` for a `-` | a proxy call shows the `-`, `9f4738af`. On a direct call, a documented limit of Pi |
| A2-IN-01 | info | a user server with an entry starts beside a blocked project server | accepted, T-05-69, documented |
| A2-IN-02 | info | the notice about an off switch names the wrong file | fixed, `10077f09` |
| B2-WR-01 | warning | `cmd.exe` takes a bare `node` from the current folder | fixed, `7f38a0c7` |
| B2-WR-02 | warning | a scope that cannot be read counts as having no secret | fixed, `a16de69b` |
| B2-IN-01 | info | the JSON escapes of .NET | fixed, `641cdc6f` |
| B3-IN-01 | info | a damaged install record hides a secret from the check | fixed, `f02a6969` |
| A3-WR-02, A3-IN-01 | warning, info | a hook for every tool runs once for each server, or stops a call | accepted, T-05-68, documented |
| A3-IN-02, A3-IN-03 | info | matching of cut and shown names | fixed, `567fa336`, `a6dc35da` |
| A4-WR-01 | warning | one hook changes the input several times | fixed, `10426a21` |
| A4-WR-02, A4-IN-01 | warning, info | the documents promise too much for a full name | corrected, `02c81a59` |
| A4-WR-03 | warning | a pattern with a `-` misses a direct call | fixed, `10426a21` |
| A4-IN-02 | info | a non-capturing list fires for a cut name | accepted, it fails to the safe side |
| A5-WR-01, A5-WR-02 | warning | a pattern that leaves tools out runs for such a tool | fixed, `2cf5cd90`, `d83b8412` |
| A5-IN-01 | info | four rare cases, each with several conditions | accepted, T-05-71 for the one with two servers |

The orchestrator wrote `f02a6969` and `2cf5cd90` itself, and the reviewer of part A read both. It also wrote `d83b8412` with the change that the reviewer gave for A5-WR-02, and no further look followed. Nothing ran on Windows or macOS.

## Review of the fixes that the maintainer asked for

The maintainer chose to fix the missed hook calls and the second `/reload` of an agent before the phase closes. A reviewer read `48e2972b..fd2b499c` (agents) and another one `48e2972b..d8de678d` (hooks). The evidence is in the sections "After the review" of `05-REVIEW-FIX-G.md` and `05-REVIEW-FIX-H.md`.

| Finding | Severity | About | End |
|---|---|---|---|
| H-WR-01 | warning | the notice `Agent not updated.` shows when nothing is wrong | fixed, `fbcdf8fc` |
| H-IN-01 to H-IN-04 | info | needless work, and two documents | fixed, `fbcdf8fc` |
| G-WR-01 | warning | work that an own call starts counts as own for good | fixed, `c607b119` |
| G-WR-02 | warning | a hook gets the id of another call with equal arguments | fixed, `c607b119` |
| G-WR-03 | warning | the changelog does not say that `tool_name` changed | fixed, `d67d5f1d` |
| G-IN-01 to G-IN-03 | info | changed arguments, `duration_ms`, a gap in the document | fixed, `c607b119`, `d67d5f1d` |

The security auditor read `c607b119` and `d67d5f1d` again. `6e51d040` holds the change that the auditor tested, and no further look followed.

The verification then found two more gaps: hooks after a failed call, and a check that does not run with no notice. `a572dc4b` closes both. The auditor read it as the code reviewer too and found two small cases and one point on error handling, K-WR-01 (an agent loses a tool with no notice), K-WR-02 (a failed call with changed arguments), and K-IN-01. `cb3b4545` closes the three. The orchestrator read that commit, and no other reviewer did.
